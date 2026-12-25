// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   ESIK OF THE LAND — 3D models built from the creator's answers.
   All sizes are real-life metres, standing on y = 0, facing +z.
   Every builder returns { root, animate(dt, st), flash(v), mats }.

   PUNKS — a pumpkin with NO eyes and NO mouth. All of their vines
            grow from the top, around the stem, and drape down; any
            vine can be a leg or an arm (5–9 of them). Curled tips,
            a few leaves, a fine water-breath mist when they strike.
     DOMESTIC PUNK — horse-sized (body ~2 m across), orange, gentle;
            may wear a blanket and saddle (the stem is the pommel).
     WILD PUNK — smaller, quicker, leaner, darker, with long spidery
            vine-legs.
     MALSTI PUNK — hand-sized, violet with near-black vines and Duat
            cracks on the rind that flare when it blinks. A gremlin.
     SKOR'THAL — the Old Punk: a huge scarred wild Punk with thorny,
            overgrown vines; its stem was cut off flat long ago, so
            the tree rings show, and bioluminescence runs through
            the rings and the rind.
   KIPSU   — fox/weasel: weasel face, big paws, cute short ears, a
            very fluffy plume tail, whiskers; fur mostly brown, and
            glowing patterns anywhere, in a colour of its own.
   RODAK   — wolf-like scavenger: lean, tall, short oily dark fur,
            long thin tail, yellow slit eyes, head held low.
   KOFI GALTA — a long, crescent-shaped furry body (both ends curving
            up), blade-like spines along the top, a fluffy dark tail
            tuft trailing whisker-hairs, two little horns on the head
            and lots of tiny legs.
   BIG MOMMA KOFI — a plumper Kofi with babies clinging on.
   SRU VORN — a hairy, active komodo: a long, low, heavy body under
            matted fur armour, splayed legs, two tusks, a spiked
            mace-ball tail and green acid drool.
   ULAR NAGA — a huge earth hydra: four sturdy legs, armoured body,
            long necks with rounded heads, tendrils where eyes would
            be, a sail behind each head, and a spike-club tail.
   GYNGE   — living rock with no eyes; a craggy dome whose cave-maw
            yawns open with stone teeth over a pale fleshy belly.
   STRYX   — a wide, flat body of stepped stone armour with whipping
            vine weapons draped over it; no horns; rooted, eyeless.
   TONGUATJIS — a domed turtle with craggy alligator jaws, a neck as
            long as its shell, and a pink tongue twice its length.
   MIKOLO MOKO — a long ferret with kangaroo hind legs, long squiggly
            front legs, an Arlo-like furry head, a fun hairdo, and
            three eyes on each side of its face.
   UFF     — a walking rose-plant: a thorny stalk, two leaf feet,
            long thorny leaf arms and an eyeless flower head.
   ============================================================ */
import { sculpt, beastsOn } from './beasts.js';
import * as THREE from 'three';
import { toon, ramp, glowSprite, outlineAll } from './gfx.js';
import { noSolid } from './solid.js';
import { hull, on, limb, paw, join, weld } from './forms.js';
import { Walker } from './gait.js';

const TAU = Math.PI * 2;
/* lateral-sequence walk phase offsets for legs [front L, front R, hind L, hind R] */
const GAIT4 = [0.5 * Math.PI, 1.5 * Math.PI, 0, Math.PI];
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ---------------- shared helpers ---------------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* a seeded generator, or null when the canonical look is wanted */
const seeded = opts => (opts.seed === undefined || opts.seed === null ? null : mulberry32((opts.seed * 2654435761) >>> 0));

const M = (c, o = {}) => toon(c, o);
const basic = c => new THREE.MeshBasicMaterial({ color: c });
function noOut(m) { m.userData.noOutline = true; return m; }
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
function finish(root, thick) {
  sculpt(root);   // the full game: one skin over all its parts (beasts.js)
  outlineAll(root, thick);
  root.traverse(m => { if (m.isMesh && m.name !== 'outline' && !(m.material && m.material.transparent)) m.castShadow = true; });
}
/* hit flash that respects a material's own base emissive */
function makeFlash(mats) {
  mats.forEach(m => { m.userData.e0 = m.emissive.clone(); });
  return v => mats.forEach(m => { const e = m.userData.e0; m.emissive.setRGB(e.r + v, e.g + v * 0.9, e.b + v * 0.8); });
}

/* ---------------- BIOLUMINESCENCE ----------------
   Every living thing on the Mbaru Tatu glows a little. Pattern materials
   come from bioKit(): pale, skin-tinted marks by day that shine at night.
   glow(v) — v = 0 bright day .. 1 full night — sets them all. It touches
   only these materials (never the flash() ones) and allocates nothing. */
function bioKit() {
  const tm = [], bm = [], sp = [];
  const k = {
    v: 0,
    /* a pattern material: skin-tinted by day, shining colour c at night */
    mat(c, skin = c, mix = 0.5, lo = 0.12, hi = 1.6) {
      return k.reg(toon(new THREE.Color(skin).lerp(new THREE.Color(c), mix), { emissive: c }), lo, hi);
    },
    /* an existing lit material whose emissive rises at night */
    reg(m, lo, hi) { m.userData.bio = [lo, hi]; m.emissiveIntensity = lo; tm.push(m); return m; },
    /* an existing unlit glow: dimmer by day (lo), full (or `night`) at night */
    basic(m, lo = 0.5, night) {
      m.userData.c0 = m.color.clone(); m.userData.c1 = night !== undefined ? new THREE.Color(night) : m.color.clone(); m.userData.lo = lo; bm.push(m); return m;
    },
    /* a glow sprite: `day` fraction of its opacity by day, all of it at night */
    sprite(s, op, day = 0) { s.userData.op = op ?? s.material.opacity; s.userData.day = day; sp.push(s); return s; },
    glow(v) {
      v = v < 0 ? 0 : v > 1 ? 1 : v; k.v = v;
      for (let i = 0; i < tm.length; i++) { const b = tm[i].userData.bio; tm[i].emissiveIntensity = b[0] + (b[1] - b[0]) * v; }
      for (let i = 0; i < bm.length; i++) { const u = bm[i].userData; bm[i].color.copy(u.c0).multiplyScalar(u.lo).lerp(u.c1, v); }
      for (let i = 0; i < sp.length; i++) { const s = sp[i], o = s.userData.op * (s.userData.day + (1 - s.userData.day) * v); s.material.opacity = o; s.visible = o > 0.01; }
    },
  };
  return k;
}
/* glowing dots merged into one geometry. Each entry is either
   [dx, dy, dz, r, flat]                — a direction on an ellipsoid part of radii
                                          (sx, sy, sz); the geometry is in the part's
                                          unit space (add it to a sphere scaled sx,sy,sz)
   [px, py, pz, nx, ny, nz, r, flat]    — an explicit surface point and normal. */
const _bq = new THREE.Quaternion(), _bn = new THREE.Vector3(), _bp = new THREE.Vector3(), _bsc = new THREE.Vector3(), _bm4 = new THREE.Matrix4(), _bS = new THREE.Matrix4();
function bioDots(list, sx = 1, sy = 1, sz = 1, seg = 6) {
  const unit = new THREE.SphereGeometry(1, seg, Math.max(3, seg - 2)).toNonIndexed();
  const n = unit.attributes.position.count, pos = new Float32Array(n * 3 * list.length), nor = new Float32Array(n * 3 * list.length);
  _bS.makeScale(1 / sx, 1 / sy, 1 / sz);
  list.forEach((e, i) => {
    let r, fl;
    if (e.length >= 6) { _bp.set(e[0], e[1], e[2]); _bn.set(e[3], e[4], e[5]).normalize(); r = e[6] ?? 0.02; fl = e[7] ?? 0.4; }
    else { _bn.set(e[0], e[1], e[2]).normalize(); _bp.set(_bn.x * sx, _bn.y * sy, _bn.z * sz); _bn.set(_bn.x / sx, _bn.y / sy, _bn.z / sz).normalize(); r = e[3]; fl = e[4] ?? 0.4; }
    _bm4.compose(_bp, _bq.setFromUnitVectors(UP, _bn), _bsc.set(r, r * fl, r)).premultiply(_bS);
    const g = unit.clone().applyMatrix4(_bm4);
    pos.set(g.attributes.position.array, i * n * 3); nor.set(g.attributes.normal.array, i * n * 3);
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
/* n dots evenly from entry a to entry b (same form), radius r0 → r1 */
function dotRun(a, b, n, r0, r1 = r0, flat) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0, e = a.map((v, j) => v + (b[j] - v) * t);
    e.push(r0 + (r1 - r0) * t); if (flat !== undefined) e.push(flat); out.push(e);
  }
  return out;
}
/* dots on a geometry's own vertices where a noise field is high (lichen,
   mineral patches): pick(x, y, z, nx, ny, nz) filters candidates */
function patchDots(geo, rnd, max, r, thr, freq, pick) {
  const p = geo.attributes.position, nm = geo.attributes.normal, out = [], seen = new Set();
  for (let i = 0; i < p.count && out.length < max * 4; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = (x * 97 | 0) + ',' + (y * 97 | 0) + ',' + (z * 97 | 0);
    if (seen.has(key)) continue; seen.add(key);
    if (noise3(x * freq + 7.1, y * freq, z * freq - 3.3) < thr) continue;
    if (pick && !pick(x, y, z, nm.getX(i), nm.getY(i), nm.getZ(i))) continue;
    out.push([x, y, z, nm.getX(i), nm.getY(i), nm.getZ(i), r * (0.6 + rnd() * 0.7), 0.45]);
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
  return out.slice(0, max);
}
const bioMesh = (geo, mat, parent, x = 0, y = 0, z = 0) => noOut(mesh(geo, mat, parent, x, y, z));

/* smooth 3D value noise in [0,1] (deterministic) */
function h3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => h3(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
/* push vertices in/out along their direction from the origin: craggy rock, shaggy fur */
function displace(geo, amp, freq, off = 0, sharp = 1) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let n = noise3(v.x * freq + off, v.y * freq + off * 1.7, v.z * freq - off) * 0.7
      + noise3(v.x * freq * 2.3 - off, v.y * freq * 2.3, v.z * freq * 2.3 + off) * 0.3;
    n = Math.sign(n - 0.5) * Math.pow(Math.abs(n - 0.5) * 2, sharp);
    v.multiplyScalar(1 + amp * n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
/* bend a +y geometry (base at y=0) into an arc curling toward +z; k = radians per metre */
function bendGeo(geo, k) {
  if (!k) return geo;
  const p = geo.attributes.position, R = 1 / k;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const th = y * k, r = R - z;
    p.setXYZ(i, x, r * Math.sin(th), R - r * Math.cos(th));
  }
  geo.computeVertexNormals();
  return geo;
}
/* tapered horn/claw/thorn: cone from base (y=0) to tip, curled */
function hornGeo(len, r, curl = 0, seg = 6) {
  const g = new THREE.CylinderGeometry(0, r, len, seg, 6); g.translate(0, len / 2, 0);
  return bendGeo(g, curl / len);
}
/* merge several geometries into one (positions + normals) */
function merge(geos) {
  let n = 0; const list = geos.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    if (!g.attributes.normal) g.computeVertexNormals();
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
/* copy of a geometry, placed (position, euler rotation, scale) */
function placed(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _m4.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  return geo.clone().applyMatrix4(_m4);
}
/* copy of a geometry with its +y axis turned to point along dir, base at p */
function along(geo, p, dir, s = 1) {
  _q.setFromUnitVectors(UP, dir.clone().normalize());
  _m4.compose(p, _q, _s.set(s, s, s));
  return geo.clone().applyMatrix4(_m4);
}
/* a flat-ish leaf pointing +y, lying in the xy plane */
function leafGeo(len, wid) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(wid, len * 0.35, 0, len); s.quadraticCurveTo(-wid, len * 0.35, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: wid * 0.12, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -wid * 0.06);
  return g;
}

/* ---------------- ROPE: a chain of capsules laid along a cubic Bézier ----------------
   Used for Punk/Stryx vines: the animation moves the four control points
   every frame (no allocation) and the segments follow. */
class Rope {
  constructor(parent, n, r0, r1, mat, extra) {
    this.n = n; this.segs = []; this.pts = [];
    for (let i = 0; i <= n; i++) this.pts.push(new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      const r = lerp(r0, r1, (i + 0.5) / n);
      const g = extra ? extra(i, r) : new THREE.CapsuleGeometry(r, 1, 2, 6);
      const m = new THREE.Mesh(g, mat); parent.add(m); this.segs.push(m);
    }
    this.dir = new THREE.Vector3(); this._d = new THREE.Vector3();
    this.end = this.pts[n]; this.push = null; this.over = 0;   // over: how far each piece runs into the next
  }
  set(p0, p1, p2, p3) {
    const n = this.n;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      this.pts[i].set(
        a * p0.x + b * p1.x + c * p2.x + d * p3.x,
        a * p0.y + b * p1.y + c * p2.y + d * p3.y,
        a * p0.z + b * p1.z + c * p2.z + d * p3.z);
    }
    if (this.push) for (let i = 1; i <= n; i++) this.push(this.pts[i]);   // e.g. keep out of the body it grows from
    for (let i = 0; i < n; i++) {
      const s = this.segs[i], A = this.pts[i], B = this.pts[i + 1];
      const d = this._d.subVectors(B, A); const len = d.length() || 1e-4;
      s.position.addVectors(A, B).multiplyScalar(0.5);
      s.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
      s.scale.set(1, len + this.over, 1);
    }
    this.dir.copy(this._d);
  }
}
/* orient obj so local +y follows dir and its local -x leans toward `toward` (for curls) */
const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3(), _bm = new THREE.Matrix4();
function orientCurl(obj, dir, toward) {
  _by.copy(dir).normalize();
  _bx.copy(toward).addScaledVector(_by, -toward.dot(_by));
  if (_bx.lengthSq() < 1e-6) _bx.set(1, 0, 0);
  _bx.normalize().multiplyScalar(-1);
  _bz.crossVectors(_bx, _by);
  _bm.makeBasis(_bx, _by, _bz);
  obj.quaternion.setFromRotationMatrix(_bm);
}
/* a curled vine tip: an arc that starts at the origin heading +y and curls toward -x */
function curlGeo(R, tube, arc = Math.PI * 1.6) {
  const g = new THREE.TorusGeometry(R, tube, 5, 12, arc);
  g.translate(-R, 0, 0);
  return g;
}

/* ================================================================
   PUNKS
   ================================================================ */
/* ribbed pumpkin, deep creases, dimpled top and bottom (unit radius) */
function pumpkinGeo(ribs = 8, sq = 0.78, depth = 0.13) {
  const g = new THREE.SphereGeometry(1, 40, 22);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x), s = Math.abs(Math.sin(a * ribs / 2));
    const k = 1 - depth + depth * Math.sqrt(s);
    const rxz = Math.sqrt(v.x * v.x + v.z * v.z);
    v.x *= k; v.z *= k;
    v.y = v.y * sq - Math.sign(v.y) * 0.13 * Math.pow(1 - rxz, 3);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/* concentric tree rings (with glowing rings) for Skor'Thal's cut stem */
function ringTextures() {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 128; return c; };
  const a = mk(), b = mk(), g = a.getContext('2d'), e = b.getContext('2d');
  g.fillStyle = '#c9a46a'; g.fillRect(0, 0, 128, 128); e.fillStyle = '#000'; e.fillRect(0, 0, 128, 128);
  for (let r = 60, i = 0; r > 2; r -= 4 + (i % 3), i++) {
    g.strokeStyle = i % 2 ? 'rgba(90,55,25,0.85)' : 'rgba(150,105,55,0.7)'; g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(64 + Math.sin(i) * 1.5, 64, r, r * 0.96, 0, 0, TAU); g.stroke();
    if (i % 3 === 1) { e.strokeStyle = i % 2 ? '#3fe6c8' : '#ffc94a'; e.lineWidth = 3; e.beginPath(); e.ellipse(64 + Math.sin(i) * 1.5, 64, r, r * 0.96, 0, 0.3 * i, 0.3 * i + 4.2); e.stroke(); }
  }
  g.fillStyle = '#5a3a1e'; g.beginPath(); g.arc(64, 64, 3, 0, TAU); g.fill();
  // a crack from the heart
  g.strokeStyle = 'rgba(50,30,12,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 64); g.lineTo(90, 80); g.lineTo(104, 108); g.stroke();
  const t1 = new THREE.CanvasTexture(a), t2 = new THREE.CanvasTexture(b);
  t1.colorSpace = t2.colorSpace = THREE.SRGBColorSpace;
  return [t1, t2];
}

/* polyline crack/vein on the pumpkin surface: a thin tube following the rind */
function rindLine(R, sq, pts, tube) {
  const v = pts.map(([lon, lat]) => {
    const rx = Math.cos(lat), y = Math.sin(lat) * sq;
    return new THREE.Vector3(Math.cos(lon) * rx * R * 1.01, y * R * 1.01, Math.sin(lon) * rx * R * 1.01);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), pts.length * 6, tube, 4, false);
}

/* the shared Punk body + vines. cfg describes one kind of Punk. */
function buildPunkKind(cfg, opts) {
  const rnd = seeded(opts);
  const R = cfg.R, sq = cfg.sq, bodyY = cfg.bodyY;
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  // bioluminescence: glowing vine tips, and (most Punks) glowing rib stripes or spots
  const bio = bioKit();
  const bioPal = cfg.bioPal || [0xd8ff6a];
  const bioC = rnd ? bioPal[Math.floor(rnd() * bioPal.length)] : bioPal[0];
  const tipM = bio.mat(bioC, cfg.vine, 0.25, 0.08, 1.8);
  const rind = M(cfg.rind, cfg.rindOpts || {}), vineM = M(cfg.vine), stemM = M(cfg.stem), leafM = M(cfg.leaf || cfg.vine);
  leafM.side = THREE.DoubleSide;
  const body = new THREE.Group(); body.position.y = bodyY; root.add(body);
  const pump = mesh(pumpkinGeo(cfg.ribs, sq), rind, body); pump.scale.setScalar(R);
  const top = R * (sq - 0.13);

  // the stem — curved and ribbed (or cut flat, for the Old Punk)
  const stemZ = cfg.stemZ || 0;
  let stem;
  if (cfg.cutStem) {
    const [map, emap] = ringTextures();
    const capM = new THREE.MeshToonMaterial({ color: 0xffffff, map, gradientMap: ramp(), emissive: 0xffffff, emissiveMap: emap, emissiveIntensity: 0.9 });
    const sg = new THREE.CylinderGeometry(cfg.stemR, cfg.stemR * 1.35, cfg.stemH, 9, 1);
    stem = new THREE.Mesh(sg, [stemM, capM, stemM]); stem.position.set(0, top + cfg.stemH / 2 - R * 0.04, stemZ); body.add(stem);
    stem.rotation.x = 0.25; // a slight tilt so the cut face reads from the front
    cfg.capM = capM;
  } else {
    const sg = hornGeo(cfg.stemH, cfg.stemR, -1.1, 7); sg.scale(1, 1, 1);
    const g2 = new THREE.CylinderGeometry(cfg.stemR * 0.55, cfg.stemR, cfg.stemH, 7, 6); g2.translate(0, cfg.stemH / 2, 0); bendGeo(g2, -1.0 / cfg.stemH);
    stem = mesh(g2, stemM, body, 0, top - R * 0.05, stemZ);
    const cap = mesh(new THREE.SphereGeometry(cfg.stemR * 0.62, 7, 5), stemM, stem);
    cap.position.set(0, cfg.stemH * 0.86, -cfg.stemH * 0.42);
  }
  // leaves around the stem
  const lg = leafGeo(R * 0.42, R * 0.36);
  const nLeaves = cfg.leaves ?? 3;
  for (let i = 0; i < nLeaves; i++) {
    const a = i / nLeaves * TAU + 0.6;
    const l = mesh(lg, leafM, body, Math.sin(a) * R * 0.18, top + R * 0.02, stemZ + Math.cos(a) * R * 0.18);
    l.rotation.set(0, a, 0, 'YXZ'); l.rotateX(1.15);
  }

  // vines: n of them, evenly around the stem; the two nearest the front are arms
  const n = Math.max(6, cfg.nVines ?? (rnd ? 6 + Math.floor(rnd() * 4) : 7));   // two arms and never fewer than four legs
  const vines = [], riders = [];
  const thornGeo = cfg.thorns ? hornGeo(cfg.vineR * 1.6, cfg.vineR * 0.55, 0.4, 4) : null;
  const curlG = curlGeo(cfg.vineR * 2.2, cfg.vineR * 0.55);
  const footCurlG = curlGeo(cfg.vineR * 1.5, cfg.vineR * 0.5, Math.PI * 1.4);
  const tendrilG = curlGeo(cfg.vineR * 1.6, cfg.vineR * 0.3, Math.PI * 1.9);
  const order = [];
  for (let i = 0; i < n; i++) {
    let th = (i + 0.5) / n * TAU; if (th > Math.PI) th -= TAU;
    order.push({ i, th });
  }
  const sorted = order.slice().sort((a, b) => Math.abs(a.th) - Math.abs(b.th));
  const armSet = new Set([sorted[0].i, sorted[1].i]);
  let legK = 0;
  for (const { i, th } of order) {
    const arm = armSet.has(i);
    const radial = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
    const segExtra = cfg.thorns ? (k, r) => {
      const parts = [new THREE.CapsuleGeometry(r, 1, 2, 6)];
      for (let j = 0; j < 3; j++) { const a = j * 2.1 + k; parts.push(placed(thornGeo, Math.cos(a) * r * 0.8, -0.3 + j * 0.3, Math.sin(a) * r * 0.8, Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3)); }
      return merge(parts);
    } : null;
    const rope = new Rope(root, cfg.segs || 6, cfg.vineR, cfg.vineR * 0.55, vineM, segExtra);
    rope.push = keepOut;
    const tip = noOut(mesh(arm ? curlG : footCurlG, tipM, root));
    const v = {
      arm, th, radial, rope, tip,
      side: Math.sign(Math.sin(th)) || 1,
      group: arm ? 0 : (legK++ % 2),
      attach: new THREE.Vector3(Math.sin(th) * cfg.ring, top + R * 0.04, stemZ + Math.cos(th) * cfg.ring),
      jitter: rnd ? rnd() : (i * 0.37) % 1,
      // foot curls lie mostly flat, rolling sideways and a little up
      curlTo: new THREE.Vector3(Math.cos(th), 0.5, -Math.sin(th)).normalize(),
    };
    // a little tendril curl and an occasional leaf partway down (they ride on
    // the segments but are not parented to them, so the stretch does not skew them)
    const tz = mesh(tendrilG, vineM, root);
    riders.push({ obj: tz, seg: rope.segs[3], off: new THREE.Vector3(cfg.vineR * 0.8, 0, 0), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.6)) });
    if (i % 2 === 0) {
      const lf = mesh(lg, leafM, root); lf.scale.setScalar(0.9);
      riders.push({ obj: lf, seg: rope.segs[2], off: new THREE.Vector3(cfg.vineR, 0, 0), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0, -0.9)) });
    }
    // water-breath mist from the arm tips
    if (arm) {
      const mg = new THREE.ConeGeometry(R * 0.35, R * 1.2, 10, 1, true); mg.translate(0, -R * 0.6, 0); mg.rotateX(Math.PI);
      v.mist = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      v.mist.visible = false; root.add(v.mist);
    }
    vines.push(v);
  }
  const nLegs = legK;

  // where its legs stand: each foot stays put until it is lifted (gait.js); the vines are strung between the stem and the feet
  const legV = vines.filter(v => !v.arm), walk = new Walker(root, legV.map(v => { const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(v.attach.x, bodyY, v.attach.z); hip.add(knee); root.add(hip); return v.leg = { hip, knee, a: R * 2, b: R * 2, x: v.radial.x * R * cfg.footR, z: v.radial.z * R * cfg.footR, off: v.group * 0.5 + (v.jitter - 0.5) * 0.08 }; }),
    { stride: R * cfg.stride * 2.1, run: cfg.runSpeed * 1.6, duty: 0.62, runDuty: 0.4, lift: R * cfg.lift, most: cfg.most || 2.6, least: 0.1 });

  // optional blanket + saddle (domestic); the stem stands in for the pommel
  if (opts.saddle) {
    const bl = M(opts.blanket ?? 0x2f6f8a), trim = M(0xe8c060), leather = M(0x6a3a1e), dark = M(0x3a2414);
    const wrap = (w, d, zc, lift) => {
      const g = new THREE.PlaneGeometry(1, 1, 14, 6); const p = g.attributes.position, d3 = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) {
        const al = p.getX(k) * w, zz = zc + p.getY(k) * d;
        d3.set(Math.sin(al), Math.cos(al), zz / R).normalize();
        p.setXYZ(k, d3.x * R * lift, d3.y * R * sq * lift + R * 0.02, d3.z * R * lift);
      }
      g.computeVertexNormals(); return g;
    };
    const blanket = mesh(wrap(2.0, R * 0.8, -R * 0.15, 1.03), bl, body); blanket.material.side = THREE.DoubleSide;
    mesh(wrap(2.04, R * 0.12, -R * 0.55, 1.035), trim, body).material.side = THREE.DoubleSide;
    mesh(wrap(2.04, R * 0.12, R * 0.25, 1.035), trim, body);
    const seat = mesh(new THREE.SphereGeometry(1, 14, 8), leather, body, 0, R * sq * 1.0, -R * 0.15); seat.scale.set(R * 0.3, R * 0.08, R * 0.38);
    const cantle = mesh(new THREE.TorusGeometry(R * 0.2, R * 0.05, 6, 12, Math.PI), leather, body, 0, R * sq * 1.02, -R * 0.45); cantle.rotation.x = -0.3;
    for (const s of [-1, 1]) {
      const strap = mesh(new THREE.BoxGeometry(R * 0.04, R * 0.7, R * 0.08), dark, body, s * R * 0.62, R * sq * 0.45, -R * 0.15); strap.rotation.z = s * 0.75;
      const st = mesh(new THREE.TorusGeometry(R * 0.07, R * 0.018, 4, 10), dark, body, s * R * 0.92, R * 0.05, -R * 0.15); st.rotation.y = Math.PI / 2;
    }
  }

  // bioluminescent patterns on the rind: stripes along rib crowns, or spots
  if (cfg.bioRibs) {
    const ribM = bio.mat(bioC, cfg.rind, 0.3, 0.08, 2.4);
    const style = rnd ? Math.floor(rnd() * 3) : 0, nr = cfg.ribs;
    const crown = k => ((2 * k + 1) * Math.PI) / nr;
    if (style < 2) {
      // stripes down some rib crowns (style 1: broken into dashes)
      const lines = [];
      for (let k = 0; k < nr; k++) {
        if (rnd ? rnd() > 0.55 : k % 2) continue;
        const a = crown(k), top0 = 0.55 + (rnd ? rnd() * 0.2 : 0.1), bot = -0.45 - (rnd ? rnd() * 0.2 : 0.1);
        const segsL = style === 1 ? [[top0, 0.15], [0.05, bot]] : [[top0, bot]];
        for (const [l0, l1] of segsL) lines.push(rindLine(R * 1.005, sq, [[a, l0], [a + 0.03, (l0 + l1) / 2], [a, l1]], cfg.bioTube ?? R * 0.032));
      }
      if (lines.length) bioMesh(merge(lines), ribM, body);
    } else {
      // spots in a ring around the shoulders of the rind
      const pts = [];
      for (let k = 0; k < nr; k++) {
        const a = crown(k);
        for (const lat of [0.42, 0.05, -0.32]) {
          if (rnd() < 0.45) continue;
          const rx = Math.cos(lat), y = Math.sin(lat) * sq;
          pts.push([Math.cos(a) * rx * R, y * R, Math.sin(a) * rx * R, Math.cos(a) * rx, Math.sin(lat) / sq, Math.sin(a) * rx, R * (0.045 + rnd() * 0.04), 0.35]);
        }
      }
      if (pts.length) bioMesh(bioDots(pts), ribM, body);
    }
  }
  // glow (Duat for the Malsti, bioluminescence for the Old Punk)
  const glows = [];
  if (cfg.lines) {
    const lm = new THREE.MeshBasicMaterial({ color: cfg.lineColor });
    for (const L of cfg.lines) glows.push(noOut(mesh(rindLine(R, sq, L, cfg.lineTube), lm, body)));
    cfg.lineMat = lm;
  }
  if (cfg.scars) {
    const sm = M(cfg.scarColor);
    for (const L of cfg.scars) mesh(rindLine(R * 1.01, sq, L, cfg.scarTube), sm, body);
  }
  let aura = null;
  if (cfg.aura) { aura = glowSprite(cfg.aura, R * 4, 0.25); aura.position.y = bodyY; root.add(aura); }

  finish(root, cfg.outline);

  // ------------ animation ------------
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3();
  const bodyInv = new THREE.Matrix4(), kp = new THREE.Vector3();
  const tmp = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  walk.ph = Math.random(); let ph = 0, walkW = 0, t0 = Math.random() * 10;
  const lastGrab = [];
  const kneeH = cfg.kneeH;

  /* the vines never pass through the pumpkin: any point of a vine that ends up inside the rind is pushed
     back out along the body's own curve, so a leg reaching across the far side wraps round it */
  const margin = 1.03 + cfg.vineR / R;
  function keepOut(p) {
    kp.copy(p).applyMatrix4(bodyInv).multiplyScalar(1 / R);
    const r = Math.hypot(kp.x, kp.z); if (r >= 1) return;
    const ytop = sq * Math.sqrt(1 - r * r) - 0.13 * Math.pow(1 - r, 3);   // the rind's height here (pumpkinGeo's shape)
    if (Math.abs(kp.y) >= ytop + cfg.vineR / R) return;
    const ey = kp.y / sq, l = Math.hypot(kp.x, ey, kp.z) || 1e-4;
    const f = margin / l; kp.set(kp.x * f, ey * f * sq, kp.z * f);
    p.copy(kp.multiplyScalar(R)).applyMatrix4(body.matrix);
  }
  let bodyLift = 0;
  function animate(dt, st) {
    const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = (st.t || 0) + t0;
    walk.step(dt, sp); walkW = walk.w; ph = walk.ph * TAU;
    // body: a soft rise and fall twice a cycle (smaller the faster she goes), a little sway, breathing, squash on wind-up
    const fast = clamp((sp - cfg.runSpeed) / (cfg.runSpeed * 2), 0, 1);
    const bob = walkW * (0.5 - 0.5 * Math.cos(2 * ph)) * R * 0.05 * (1 - 0.5 * fast);
    bodyLift += (bob - bodyLift) * Math.min(1, dt * 14);
    const breathe = Math.sin(t * 1.6) * R * 0.015;
    body.position.y = bodyY + bodyLift + breathe - wind * R * 0.12 * (1 - atk);
    body.rotation.z = walkW * Math.sin(ph) * 0.035;
    body.rotation.x = walkW * 0.06 - wind * 0.15 * (1 - atk) + atk * 0.12;
    const s = 1 + (wind * (1 - atk)) * 0.06;
    body.scale.set(s, 1 / s, s);
    body.updateMatrix(); bodyInv.copy(body.matrix).invert();
    // leg-vines reaching out to grab something (st.grabs: up to two, one a side, each { p: point in root space, k: 0..1
    // how far it has shot out }; st.grab for just one) — the leg nearest each target goes; the rest tuck up while she's off the ground
    const grabs = st.grabs || (st.grab ? [st.grab] : []), air = clamp(st.air || 0, 0, 1);
    const held = new Map();
    grabs.forEach((g, i) => {
      let bd = -9, gv = null; tmp.set(g.p.x, 0, g.p.z).normalize();
      for (const v of vines) if (!v.arm && !held.has(v)) { const d = v.radial.dot(tmp) + (v === lastGrab[i] ? 0.25 : 0); if (d > bd) { bd = d; gv = v; } }
      if (gv) { held.set(gv, g); lastGrab[i] = gv; }
    });
    for (const v of vines) {
      P0.copy(v.attach).applyMatrix4(body.matrix);
      const grab = held.get(v);
      if (grab) {
        const k = clamp(grab.k, 0, 1), e = 1 - Math.pow(1 - k, 3);
        tmp.subVectors(grab.p, P0); const L = tmp.length() || 1;
        P3.copy(P0).addScaledVector(tmp, e);
        // while it is still flying out the vine whips in an S; once it holds it pulls nearly straight, sagging a touch
        const wob = (1 - e) * L * 0.18 * Math.sin(t * 30);
        P1.copy(v.radial).multiplyScalar(R * 0.9).add(P0); P1.y += R * 0.6;
        P2.copy(P0).addScaledVector(tmp, e * 0.66); P2.x += v.radial.z * wob; P2.z -= v.radial.x * wob; P2.y -= (k >= 1 ? L * 0.04 : -wob * 0.5);
        P1.lerp(tmp.copy(P0).addScaledVector(grab.p.clone().sub(P0), e * 0.33), 0.6);
        v.rope.set(P0, P1, P2, P3);
        v.tip.position.copy(v.rope.end); orientCurl(v.tip, v.rope.dir, v.curlTo);
        v.tip.scale.setScalar(1 + k * 0.6);   // the curl clenches round what it caught
        continue;
      }
      if (!v.arm && air > 0) {
        // off the ground: legs trail and curl up under the rind
        const sway = Math.sin(t * 5 + v.jitter * 6) * R * 0.15;
        P3.copy(v.radial).multiplyScalar(R * (0.8 + 0.3 * (1 - air))); P3.y = bodyY * (0.25 + 0.35 * air) + sway; P3.z -= R * 0.6 * air;
        P1.copy(v.radial).multiplyScalar(R * cfg.shoulder).add(P0); P1.y = P0.y + R * 0.2;
        P2.copy(v.radial).multiplyScalar(R * 1.2); P2.y = P3.y - R * 0.3; P2.z -= R * 0.5 * air;
        tmp.copy(P3);
        // blend from the walking pose so landing isn't a snap
        P3.copy(v.leg.now); P3.y += R * 0.03; P3.lerp(tmp, air);
        v.rope.set(P0, P1, P2, P3);
        v.tip.position.copy(v.rope.end); orientCurl(v.tip, v.radial, v.curlTo); v.tip.scale.setScalar(1);
        continue;
      }
      v.tip.scale.setScalar(v.arm ? v.tip.scale.x : 1);
      if (!v.arm) {
        // gait: stance slides back under the body, swing lifts forward
        P3.copy(v.leg.now); P3.y += R * 0.03;
        P1.copy(v.radial).multiplyScalar(R * cfg.shoulder).add(P0); P1.y = P0.y + R * (0.25 + kneeH);
        P2.copy(v.radial).multiplyScalar(-R * 0.25).add(P3); P2.y = P3.y + bodyY * 0.55 + R * kneeH;
        v.rope.set(P0, P1, P2, P3);
        v.tip.position.copy(v.rope.end); orientCurl(v.tip, v.radial, v.curlTo);
      } else {
        // arms: hang forward, cock up and back on wind-up, lash forward on attack
        const a = clamp(atk * 1.25 - (v.side > 0 ? 0 : 0.2), 0, 1);
        const sway = Math.sin(t * 1.7 + v.jitter * 5) * R * 0.08 + walkW * Math.sin(ph + (v.side > 0 ? 0 : Math.PI)) * R * 0.15;
        P3.set(v.side * R * 0.6, bodyY + R * 0.15 + sway, R * 1.5 + sway * 0.5);
        tmp.set(v.side * R * 0.9, bodyY + R * 1.25, -R * 0.1); P3.lerp(tmp, wind * (1 - a));
        tmp.set(v.side * R * 0.3, bodyY * 0.75, R * cfg.reach); P3.lerp(tmp, a);
        P1.copy(v.radial).multiplyScalar(R * 0.7).add(P0); P1.y = P0.y + R * 0.45;
        P2.set(P3.x * 0.8, P3.y + R * (0.5 - a * 0.4), P3.z - R * (0.4 + a * 0.6));
        v.rope.set(P0, P1, P2, P3);
        v.tip.position.copy(v.rope.end); orientCurl(v.tip, v.rope.dir, UP);
        v.tip.scale.setScalar(1 - a * 0.5);
        if (v.mist) {
          v.mist.visible = a > 0.3;
          v.mist.material.opacity = (a - 0.3) * 0.6;
          v.mist.position.copy(P3); v.mist.quaternion.copy(v.rope.segs[v.rope.n - 1].quaternion);
          v.mist.scale.setScalar(0.5 + a * 0.8);
        }
      }
    }
    for (const r of riders) {
      r.obj.position.copy(r.off).applyQuaternion(r.seg.quaternion).add(r.seg.position);
      r.obj.quaternion.multiplyQuaternions(r.seg.quaternion, r.q);
    }
    if (aura) aura.material.opacity = 0.18 + Math.sin(t * 2) * 0.06;
    if (cfg.capM) cfg.capM.emissiveIntensity = (0.7 + Math.sin(t * 1.4) * 0.25) * (0.6 + 0.7 * bio.v);
  }
  animate(0, { speed: 0, t: 0 });
  const flash = makeFlash([rind]);
  bio.glow(0);
  return { root, animate, flash, walk, glow: bio.glow, bio, mats: [rind], body, vines, nVines: n, nLegs, cfg };
}

/* ---------------- DOMESTIC PUNK ---------------- */
export function buildDomesticPunk(opts = {}) {
  return buildPunkKind({
    R: 1.0, sq: 0.74, bodyY: 1.35, ribs: 10,
    rind: 0xd97c2b, vine: 0x3f7d3a, stem: 0x5c6b2a, leaf: 0x4f8f3e,
    stemR: 0.11, stemH: 0.42, stemZ: opts.saddle ? 0.3 : 0, ring: 0.2,
    vineR: 0.09, segs: 7, footR: 1.55, shoulder: 1.1, kneeH: -0.05, lift: 0.3, stride: 0.75, runSpeed: 4, reach: 2.6,
    outline: 0.03, bioRibs: true, bioPal: [0xffe27a, 0xd8ff6a, 0x8affd0, 0xffb86a],
  }, opts);
}

/* ---------------- WILD PUNK ---------------- */
export function buildWildPunk(opts = {}) {
  return buildPunkKind({
    R: 0.7, sq: 0.86, bodyY: 1.25, ribs: 8,
    rind: 0xb8641f, vine: 0x2e5c2a, stem: 0x3a4a1a, leaf: 0x386a30,
    stemR: 0.07, stemH: 0.32, ring: 0.14,
    vineR: 0.045, segs: 8, footR: 2.4, shoulder: 1.5, kneeH: 0.9, lift: 0.5, stride: 1.1, runSpeed: 6, reach: 3.2,
    leaves: 2, outline: 0.025, bioRibs: true, bioPal: [0x9aff5a, 0x5affc8, 0xffd84a, 0xff8a4a],
  }, opts);
}

/* ---------------- MALSTI PUNK ---------------- */
export function buildMalstiPunk(opts = {}) {
  // Duat cracks: thin zig-zags across the rind (lon, lat pairs)
  const cracks = [
    [[0.2, 0.5], [0.35, 0.2], [0.25, -0.1], [0.45, -0.35]],
    [[2.0, 0.6], [2.2, 0.3], [1.95, 0.0], [2.15, -0.3]],
    [[4.0, 0.4], [3.8, 0.1], [4.1, -0.2]],
    [[5.2, 0.55], [5.35, 0.15], [5.1, -0.15], [5.3, -0.45]],
    [[1.2, -0.1], [1.4, -0.4]],
    [[3.0, 0.2], [3.2, -0.05], [3.0, -0.3]],
  ];
  const k = buildPunkKind({
    R: 0.05, sq: 0.8, bodyY: 0.085, ribs: 6,
    rind: 0x5a3a75, rindOpts: { emissive: 0x1a0830 }, vine: 0x1c1424, stem: 0x241830, leaf: 0x2a1c36,
    stemR: 0.007, stemH: 0.035, ring: 0.012,
    vineR: 0.0036, segs: 6, most: 7, footR: 1.55, shoulder: 1.15, kneeH: 0.3, lift: 0.4, stride: 0.9, runSpeed: 0.6, reach: 2.4,
    leaves: 1, outline: 0.0025,
    lines: cracks, lineColor: 0x8a52c0, lineTube: 0.0012, aura: 0x9a4aff, bioPal: [0xff7ae8, 0xc88aff, 0x7ab8ff],
  }, opts);
  const lm = k.cfg.lineMat, dim0 = new THREE.Color(0x8a52c0), dim = dim0.clone(), hot = new THREE.Color(0xe6b0ff);
  const base = k.flash, baseGlow = k.glow;
  let bl = 0;
  k.blink = v => { bl = clamp(v, 0, 1); lm.color.copy(dim).lerp(hot, bl); };
  k.flash = v => { base(v); lm.color.copy(dim).lerp(hot, Math.max(bl, v)); };
  // by day the cracks are a dull violet; at night they smoulder brighter even unblinking
  k.glow = v => { baseGlow(v); dim.copy(dim0).multiplyScalar(0.55 + 0.6 * clamp(v, 0, 1)); lm.color.copy(dim).lerp(hot, bl); };
  k.glow(0);
  return k;
}

/* ---------------- SKOR'THAL, the Old Punk ---------------- */
export function buildSkorThal(opts = {}) {
  // bioluminescent veins over the rind, and old scars
  const veins = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + 0.3;
    veins.push([[a, 0.75], [a + 0.12, 0.4], [a - 0.05, 0.1], [a + 0.15, -0.2], [a + 0.05, -0.5]]);
  }
  const scars = [
    [[0.1, 0.35], [0.5, 0.1], [0.8, -0.15]],
    [[2.6, 0.5], [2.9, 0.3], [3.3, 0.25]],
    [[4.4, -0.1], [4.7, 0.1], [4.9, 0.4]],
  ];
  const k = buildPunkKind({
    R: 2.0, sq: 0.8, bodyY: 2.55, ribs: 10,
    rind: 0xa85a22, vine: 0x2f4a22, stem: 0x5a4a2a, leaf: 0x3d5c2a,
    stemR: 0.55, stemH: 0.9, cutStem: true, ring: 0.62,
    vineR: 0.17, segs: 7, footR: 1.55, shoulder: 1.1, kneeH: 0.25, lift: 0.3, stride: 0.6, runSpeed: 4, reach: 2.3,
    nVines: opts.nVines ?? 9, thorns: true, leaves: 4, outline: 0.06, bioPal: [0x5ff0c8, 0xffc94a],
    lines: veins, lineColor: 0x5ff0c8, lineTube: 0.03,
    scars, scarColor: 0xe0b070, scarTube: 0.045,
  }, opts);
  // the cut face glows softly
  const cg = glowSprite(0xffd870, 1.6, 0.5); cg.position.set(0, 2.0 * (0.8 - 0.13) + 0.95, 0.2); k.body.add(cg);
  k.bio.sprite(cg, 0.7, 0.55);
  // gold glints along the veins
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + 0.3, g = glowSprite(i % 2 ? 0xffc94a : 0x5ff0c8, 1.2, 0.45);
    g.position.set(Math.cos(a) * 2.0, 0.3, Math.sin(a) * 2.0); k.body.add(g);
    k.bio.sprite(g, 0.6, 0.25);
  }
  // the veins: dimmer by day, blazing teal at night
  k.bio.basic(k.cfg.lineMat, 0.5, 0x7affe0);
  k.glow(0);
  return k;
}

/* ---------------- FK chain: nested joints, each carrying one tapered segment along +y ---------------- */
function chain(parent, n, len, r0, r1, mat, opts = {}) {
  const joints = [];
  let p = parent;
  for (let i = 0; i < n; i++) {
    const j = new THREE.Group();
    if (i > 0) j.position.y = len;
    p.add(j); joints.push(j);
    const ra = lerp(r0, r1, i / n), rb = lerp(r0, r1, (i + 1) / n);
    const g = opts.geo ? opts.geo(i, ra, rb) : new THREE.CylinderGeometry(rb, ra, len, opts.radial || 7, 1);
    if (!opts.geo) g.translate(0, len / 2, 0);
    // a ball at each joint hides the seams between segments
    const m = mesh(g, mat, j);
    if (!opts.noBalls && i > 0) mesh(new THREE.SphereGeometry(ra, opts.radial || 7, 5), mat, j);
    j.userData.seg = m;
    p = j;
  }
  const end = new THREE.Group(); end.position.y = len; p.add(end);
  return { joints, end };
}
/* a jointed leg for a Walker: hip, knee, perhaps a hock, and the foot standing on the ground */
export function beastLeg(body, o) {
  const hip = new THREE.Group(), knee = new THREE.Group(), foot = new THREE.Group(); hip.position.set(o.at[0], o.at[1], o.at[2]); body.add(hip);
  if (o.up) mesh(o.up, o.mat, hip); knee.position.y = -o.a; hip.add(knee); if (o.lo) mesh(o.lo, o.mat2 || o.mat, knee);
  let hock = null; if (o.c) { const node = new THREE.Group(); node.position.y = -o.b; knee.add(node); mesh(o.hk, o.mat2 || o.mat, node); foot.position.y = -o.c; node.add(foot); hock = { node, c: o.c, tilt: o.tilt || 0.4 }; } else { foot.position.y = -o.b; knee.add(foot); }
  if (o.paw) mesh(o.paw, o.matF || o.mat, foot, 0, -(o.sole || 0), o.pawZ || 0);
  let toe, heel; if (o.paw) { o.paw.computeBoundingBox(); toe = o.paw.boundingBox.max.z + (o.pawZ || 0); heel = -(o.paw.boundingBox.min.z + (o.pawZ || 0)); }
  return Object.assign({ hip, knee, foot, hock, toe, heel }, { a: o.a, b: o.b, x: o.x ?? o.at[0], z: o.z ?? o.at[2], sole: o.sole || 0, off: o.off || 0, offRun: o.offRun, bend: o.bend ?? 1, yaw: o.yaw }, o.pole ? { pole: new THREE.Vector3(...o.pole) } : null);
}
/* a long thing of joints (a tail, a neck) with a rounded piece on each, so it bends without steps */
const softChain = (parent, n, len, r0, r1, mat, seg = 10) => chain(parent, n, len, r0, r1, mat, { noBalls: true, geo: (i, ra, rb) => limb(len, ra, rb, { seg, rows: 3 }).rotateX(Math.PI) });
/* a part drawn only when the beast is seen as its parts (the full game's skins have their own fur) */
const plain = m => { m.userData.noSkin = true; if (beastsOn()) m.visible = false; return m; };
/* locks of hair lying along a body, all one mesh: spots [x, y, z, nx, ny, nz], the way they are combed, long and wide */
function locks(spots, comb, long, wide, rnd, flat = 0.5) {
  const g = bendGeo(new THREE.CylinderGeometry(0, wide, long, 4, 2, true).translate(0, long / 2, 0), 0.5 / long), parts = [], d = new THREE.Vector3(), n = new THREE.Vector3();
  for (const q of spots) { n.set(q[3], q[4], q[5]); d.copy(comb).addScaledVector(n, -comb.dot(n)).normalize().addScaledVector(n, flat); parts.push(along(g, new THREE.Vector3(q[0] - q[3] * wide * 0.6, q[1] - q[4] * wide * 0.6, q[2] - q[5] * wide * 0.6), d, 0.7 + rnd() * 0.6)); }
  return join(parts);
}
/* simple glossy eye: dark ball with a white glint */
function eye(parent, r, x, y, z, color = 0x14100c) {
  const e = noOut(mesh(new THREE.SphereGeometry(r, 10, 8), basic(color), parent, x, y, z));
  const g = noOut(mesh(new THREE.SphereGeometry(r * 0.32, 6, 4), basic(0xffffff), e, r * 0.35 * Math.sign(x || 1) * 0.3, r * 0.4, r * 0.65));
  return e;
}
const hsl = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, clamp(s, 0, 1), clamp(l, 0, 1));

/* ================================================================
   KIPSU
   ================================================================ */
const KIPSU_FUR = [
  [0.5, 0x9a6538, 0xf0dcbc], [0.2, 0xc4582a, 0xf6e4cc], [0.12, 0x8c8a90, 0xe4e2e6],
  [0.1, 0xeeeae2, 0xffffff], [0.08, 0x2c2723, 0x7a7068]];
export function buildKipsu(opts = {}) {
  const rnd = seeded(opts);
  let furC = KIPSU_FUR[0][1], bellyC = KIPSU_FUR[0][2], glowC = 0x5ff0e0;
  if (rnd) {
    let r = rnd(), k = 0; while (k < KIPSU_FUR.length - 1 && r > KIPSU_FUR[k][0]) { r -= KIPSU_FUR[k][0]; k++; }
    furC = hsl(0, 0, 0).set(KIPSU_FUR[k][1]).offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.08).getHex();
    bellyC = KIPSU_FUR[k][2];
    glowC = hsl(rnd(), 0.85, 0.62).getHex();
  }
  if (opts.color !== undefined) furC = opts.color;
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const fur = M(furC), belly = M(bellyC), dark = M(0x2a1a12), pink = M(0xe8a0a0);
  const bio = bioKit();
  const glowM = bio.mat(glowC, furC, 0.4, 0.15, 1.9);
  const body = new THREE.Group(); body.position.y = 0.2; root.add(body);
  // a long weasel's body, one piece from the breast to the rump
  const TR = [[0.23, 0.035, 0.05, 0.055, 0.055], [0.17, 0.01, 0.084, 0.085, 0.09], [0.05, 0.0, 0.082, 0.084, 0.078], [-0.07, 0.006, 0.084, 0.088, 0.072], [-0.17, 0.0, 0.088, 0.092, 0.082], [-0.25, -0.004, 0.046, 0.052, 0.05]];
  mesh(hull(TR, { rings: 24, seg: 18 }), fur, body);
  mesh(hull([[0.262, 0.045, 0.036, 0.03, 0.04], [0.2, 0.0, 0.064, 0.035, 0.085], [0.1, -0.02, 0.055, 0.03, 0.062], [-0.05, -0.02, 0.045, 0.03, 0.05]], { rings: 14, seg: 14 }), belly, body);
  mesh(hull([[0.12, 0.03, 0.07, 0.07, 0.07], [0.2, 0.055, 0.062, 0.064, 0.064], [0.27, 0.085, 0.058, 0.055, 0.055]], { rings: 10, seg: 14 }), fur, body);

  // head: a weasel's blunt face with short, cute rounded ears
  const head = new THREE.Group(); head.position.set(0, 0.09, 0.26); body.add(head);
  const HD = [[-0.06, 0.008, 0.05, 0.05, 0.05], [-0.01, 0.012, 0.08, 0.072, 0.066], [0.04, 0.0, 0.07, 0.056, 0.06], [0.082, -0.014, 0.037, 0.032, 0.03], [0.114, -0.018, 0.022, 0.02, 0.018]];
  mesh(hull(HD, { rings: 20, seg: 18 }), fur, head);
  mesh(hull([[0.0, -0.034, 0.066, 0.03, 0.036], [0.05, -0.03, 0.058, 0.03, 0.034], [0.09, -0.024, 0.032, 0.022, 0.024], [0.116, -0.022, 0.0215, 0.014, 0.017]], { rings: 12, seg: 14 }), belly, head);
  const nose = noOut(mesh(new THREE.SphereGeometry(1, 10, 8), dark, head, 0, -0.008, 0.13)); nose.scale.set(0.0125, 0.0095, 0.0095); nose.userData.noSkin = true;
  const jaw = new THREE.Group(); jaw.position.set(0, -0.044, 0.03); head.add(jaw);
  mesh(hull([[0, 0, 0.034, 0.012, 0.016], [0.04, -0.001, 0.028, 0.01, 0.013], [0.074, 0.002, 0.015, 0.007, 0.008]], { rings: 8, seg: 12 }), belly, jaw);
  const whiskG = new THREE.CylinderGeometry(0.0004, 0.0011, 0.1, 4); whiskG.translate(0, 0.05, 0);
  for (const s of [-1, 1]) {
    const E = on(HD, 0.052, s * 0.92, 0); eye(head, 0.0165, E[0] * 0.95, E[1], E[2] - 0.002);
    const ear = mesh(new THREE.SphereGeometry(1, 12, 10), fur, head, s * 0.052, 0.068, -0.012); ear.scale.set(0.03, 0.036, 0.013); ear.rotation.set(-0.15, s * 0.35, -s * 0.42);
    const inner = noOut(mesh(new THREE.SphereGeometry(1, 10, 8), pink, ear, 0, 0.02, 0.45)); inner.scale.set(0.62, 0.68, 0.7); inner.userData.noSkin = true;
    for (let k = 0; k < 3; k++) {
      const w = noOut(mesh(whiskG, dark, head, s * 0.022, -0.014 - k * 0.006, 0.1));
      w.rotation.set(0.15 + k * 0.1 - 0.1, 0, -s * (1.35 + k * 0.12)); w.userData.noSkin = true;
    }
  }

  // big paws on short, springy legs
  const legs = [], pw = paw(0.034, 0.05, 0.04, 4), g4 = [limb(0.085, 0.036, 0.023, { swell: 0.012, at: 0.25, flat: 0.8 }), limb(0.09, 0.024, 0.02, {}), limb(0.08, 0.05, 0.027, { swell: 0.016, at: 0.3, flat: 0.75 }), limb(0.08, 0.028, 0.018, {}), limb(0.05, 0.019, 0.019, { rows: 3 })];
  [[0.055, -0.02, 0.14, 0, 0.25, 0.5], [-0.055, -0.02, 0.14, 0, 0.75, 0.58], [0.058, -0.005, -0.15, 1, 0, 0], [-0.058, -0.005, -0.15, 1, 0.5, 0.08]].forEach(([x, y, z, h, off, offRun]) => {
    const L = h ? beastLeg(body, { at: [x, y, z], a: 0.08, b: 0.08, c: 0.05, tilt: 0.5, up: g4[2], lo: g4[3], hk: g4[4], mat: fur, paw: pw, sole: 0.02, pawZ: 0.012, z: z - 0.005, off, offRun, bend: 1 })
      : beastLeg(body, { at: [x, y, z], a: 0.085, b: 0.09, up: g4[0], lo: g4[1], mat: fur, paw: pw, matF: belly, sole: 0.02, pawZ: 0.012, z: z + 0.01, off, offRun, bend: -1 });
    legs.push(L);
  });
  const walk = new Walker(root, legs, { stride: 0.42, run: 5, duty: 0.6, runDuty: 0.3, lift: 0.05, most: 5.2, least: 0.16, body });

  // the plume tail: a long brush, thin where it leaves the body, full in the middle, pale at the tip
  const tail = new THREE.Group(); tail.position.set(0, 0.02, -0.25); body.add(tail);
  const tj = []; let tp = tail; const lk = mulberry32(5);
  [[0.0, 0.03, 0.066, 0.1], [0.1, 0.066, 0.086, 0.12], [0.12, 0.086, 0.078, 0.12], [0.12, 0.078, 0.022, 0.12]].forEach(([d, ra, rb, l], i) => {
    const j = new THREE.Group(); j.position.y = d; tp.add(j); tj.push(j); tp = j; const mt = i === 3 ? belly : fur;
    mesh(limb(l, ra, rb, { seg: 14, rows: 6, swell: i === 3 ? 0.008 : 0.004, at: 0.5 }).rotateX(Math.PI), mt, j);
    const sp = []; for (let k = 0; k < 16; k++) { const a = k * 2.4, t = (k + 0.5) / 16, r = lerp(ra, rb, t); sp.push([Math.cos(a) * r, t * l, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a)]); }
    plain(noOut(mesh(locks(sp, UP, 0.055, 0.017, lk, 0.42), mt, j)));
  });
  tail.rotation.x = -2.0;
  { const sp = []; for (let k = 0; k < 26; k++) { const z = lerp(0.2, -0.22, k / 25), a = (k % 5 - 2) * 0.62; sp.push(on(TR, z, a)); } plain(noOut(mesh(locks(sp, new THREE.Vector3(0, -0.1, -1), 0.05, 0.014, lk, 0.22), fur, body))); }

  // bioluminescent patches: anywhere on the body, not always many
  const spots = [];
  const anchors = [
    [body, 0.062, 0.058, 0.02], [body, -0.062, 0.058, 0.02], [body, 0.078, 0.035, -0.1], [body, -0.078, 0.035, -0.1],
    [body, 0, 0.092, -0.05], [body, 0, 0.09, 0.08], [head, 0.05, 0.048, 0.02], [head, -0.05, 0.048, 0.02],
    [body, 0.08, -0.02, 0.12], [body, -0.08, -0.02, 0.12], [tj[2], 0.082, 0.05, 0], [tj[1], -0.078, 0.05, 0.02],
    [legs[0].hip, 0.034, -0.03, 0.008], [legs[3].hip, -0.044, -0.03, 0.008], [head, 0, 0.08, 0.0], [body, 0, 0.09, -0.15]];
  let pick = [0, 1, 2, 3, 11, 4];
  if (rnd) { pick = []; const cnt = 1 + Math.floor(rnd() * rnd() * 7); while (pick.length < cnt) { const k = Math.floor(rnd() * anchors.length); if (!pick.includes(k)) pick.push(k); } }
  const spotG = new THREE.SphereGeometry(1, 8, 6);
  for (const k of pick) {
    const [par, x, y, z] = anchors[k];
    const sp = noOut(mesh(spotG, glowM, par, x, y, z)); const r = rnd ? 0.012 + rnd() * 0.012 : 0.016;
    sp.scale.set(r, r * 0.8, r * 1.5);
    spots.push(sp);
  }
  // a second pattern on some: a dotted stripe down the spine, or glowing ear tips and tail tip
  const style = rnd ? Math.floor(rnd() * 3) : 1;
  if (style === 1) bioMesh(bioDots(Array.from({ length: 7 }, (_, i) => [...on(TR, lerp(0.16, -0.21, i / 6), 0, 0.001), lerp(0.011, 0.007, i / 6), 0.4])), glowM, body);
  else if (style === 2) {
    for (const s of [-1, 1]) bioMesh(bioDots([[s * 0.05 + s * 0.012, 0.068 + 0.022, -0.012, s * 0.4, 1, 0, 0.009, 0.6]]), glowM, head);
    bioMesh(bioDots([[0, 0.142, 0, 0, 1, 0, 0.014, 0.6], [0.045, 0.09, 0.02, 0.9, 0.5, 0.4, 0.012, 0.5], [-0.045, 0.085, -0.02, -0.9, 0.5, -0.4, 0.012, 0.5]]), glowM, tj[3]);
  }
  const halo = glowSprite(glowC, 0.5, 0.25); halo.position.y = 0.22; root.add(halo);

  finish(root, 0.0055);
  bio.glow(0); halo.visible = false;
  const sc = 1 * (opts.scale || 1); root.scale.setScalar(sc);
  const flash = makeFlash([fur]);
  const a = {
    root, mats: [fur], flash, head, tail, walk,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0;
      const w = walk.w, R = walk.runK || 0, ph = walk.ph * TAU, b = Math.sin(ph - 0.5);
      // a walk is low and even; a run is a bounding gait: hind pair, then front pair, the back rocking between
      body.rotation.x = R * b * 0.15 + wind * 0.15 * (1 - atk) - atk * 0.2; body.rotation.z = w * (1 - R) * Math.sin(ph) * 0.05; body.rotation.y = w * (1 - R) * Math.sin(ph) * 0.06;
      body.position.y = 0.2 + R * Math.sin(ph + 0.6) * 0.022 + w * (1 - R) * Math.sin(ph * 2) * 0.004 + Math.sin(t * 2.4) * 0.003 - wind * (1 - atk) * 0.05 + atk * 0.06;
      body.position.z = atk * 0.14;
      walk.step(dt, sp);
      head.rotation.x = -wind * 0.25 + atk * 0.1 + Math.sin(t * 1.3) * 0.04 - body.rotation.x * 0.7;
      head.rotation.y = (1 - w) * Math.sin(t * 0.8) * 0.35;
      jaw.rotation.x = atk * 0.6;
      tail.rotation.x = -1.95 + wind * 0.5 + R * 0.35 - body.rotation.x * 1.1;
      tj.forEach((j, i) => { j.rotation.z = Math.sin(t * 2.2 - i * 0.7) * 0.18 * (1 + w * 0.5); j.rotation.x = (i ? 0.2 - R * 0.12 : 0) + R * Math.sin(ph - 1 - i * 0.8) * 0.13; });
      halo.material.opacity = (0.2 + Math.sin(t * 2.5) * 0.08) * bio.v; halo.visible = bio.v > 0.02;
    },
    glow(v) { bio.glow(v); halo.visible = bio.v > 0.02; },
  };
  a.animate(0, {}); return a;
}

/* ================================================================
   RODAK
   ================================================================ */
export function buildRodak(opts = {}) {
  const rnd = seeded(opts);
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const oil = M(0x2b2a34, { emissive: 0x07060c }), sheen = M(0x36405a, { emissive: 0x080c14 }), dark = M(0x15131a);
  const blackEyes = opts.eyes === 'black' || (rnd && rnd() < 0.25);
  const bio = bioKit();
  const RODAK_GLOW = [0x6a9cff, 0x7affc0, 0xb07aff, 0x5ae0ff];
  const bioC = rnd ? RODAK_GLOW[Math.floor(rnd() * RODAK_GLOW.length)] : RODAK_GLOW[0];
  const lineM = bio.mat(bioC, 0x1d1c24, 0.3, 0.12, 2.0);
  const body = new THREE.Group(); body.position.y = 1.0; root.add(body);
  // one lean body: deep chest, tucked waist, narrow hips
  const TR = [[0.6, 0.0, 0.075, 0.09, 0.1], [0.49, 0.0, 0.14, 0.16, 0.2], [0.32, 0.01, 0.175, 0.19, 0.29], [0.1, 0.02, 0.155, 0.165, 0.24], [-0.14, 0.035, 0.115, 0.135, 0.14], [-0.36, 0.025, 0.135, 0.155, 0.15], [-0.52, 0.0, 0.105, 0.14, 0.15], [-0.62, -0.02, 0.055, 0.08, 0.08]];
  mesh(hull(TR, { rings: 34, seg: 20 }), oil, body);
  // the oily sheen: a saddle of longer hair from the nape to the rump, standing a little off the back
  const SD = TR.map(([z, y, w, u], i) => [z * 0.96, y + u * 0.45, w * 0.8, u * 0.62, u * 0.3]);
  mesh(hull(SD, { rings: 26, seg: 14 }), sheen, body);
  { // hackles down the neck and shoulders
    const parts = [], tuft = hornGeo(0.12, 0.03, 0.5, 5);
    for (let i = 0; i < 12; i++) { const z = lerp(0.62, -0.02, i / 11), q = on(TR, clamp(z, -0.6, 0.58), (i % 3 - 1) * 0.28); parts.push(along(tuft, new THREE.Vector3(q[0], q[1] - 0.03 - (z > 0.5 ? (z - 0.5) * 0.3 : 0), z), new THREE.Vector3(q[3] * 0.6, 0.55, -1), 0.75 + ((i * 7) % 5) * 0.1)); }
    mesh(join(parts), sheen, body);
  }

  // bioluminescence: a dotted lateral line down each flank, like a deep-sea fish, and a
  // few dots along the spine; some Rodak carry a second broken row lower down
  {
    const pts = [], rows = [[1.45, 1]];
    if (!rnd || rnd() < 0.5) rows.push([1.95, 0]);
    for (const [a, full] of rows) for (let i = 0; i < 11; i++) {
      const z = lerp(0.52, -0.5, i / 10); if (!full && i % 3 === 2) continue;
      for (const s of [-1, 1]) pts.push([...on(TR, z, s * a, 0.004), full ? 0.014 : 0.01, 0.5]);
    }
    for (let i = 0; i < 6; i++) { const q = on(SD, lerp(0.35, -0.42, i / 5), 0, 0.004); pts.push([...q, 0.012, 0.5]); }
    bioMesh(bioDots(pts), lineM, body);
  }
  // a neck reaching forward and down: the head is carried low and watchful
  mesh(hull([[0.36, 0.06, 0.12, 0.13, 0.17], [0.55, 0.05, 0.105, 0.12, 0.14], [0.74, -0.01, 0.082, 0.1, 0.105], [0.9, -0.09, 0.075, 0.085, 0.085]], { rings: 16, seg: 16 }), oil, body);
  const head = new THREE.Group(); head.position.set(0, -0.12, 0.88); body.add(head);
  const HD = [[-0.1, 0.03, 0.065, 0.07, 0.07], [-0.02, 0.03, 0.092, 0.082, 0.08], [0.06, 0.02, 0.09, 0.07, 0.07], [0.13, -0.005, 0.06, 0.05, 0.045], [0.22, -0.022, 0.043, 0.038, 0.026], [0.3, -0.03, 0.034, 0.032, 0.02]];
  mesh(hull(HD, { rings: 24, seg: 18 }), oil, head);
  const nose = noOut(mesh(new THREE.SphereGeometry(1, 10, 8), dark, head, 0, -0.012, 0.315)); nose.scale.set(0.022, 0.016, 0.018); nose.userData.noSkin = true;
  const jaw = new THREE.Group(); jaw.position.set(0, -0.045, 0.03); head.add(jaw);
  mesh(hull([[-0.02, 0, 0.055, 0.03, 0.03], [0.09, -0.012, 0.042, 0.02, 0.022], [0.18, -0.012, 0.03, 0.013, 0.015], [0.25, -0.008, 0.022, 0.01, 0.01]], { rings: 12, seg: 14 }), oil, jaw);
  const fangG = hornGeo(0.036, 0.008, 0.3, 5), fangM = M(0xe8e0c8);
  for (const s of [-1, 1]) {
    // ears: laid back, hollow in front
    const ear = mesh(limb(0.13, 0.036, 0.007, { swell: 0.008, at: 0.25, seg: 9 }), oil, head, s * 0.058, 0.085, -0.045); ear.rotation.set(Math.PI - 0.55, 0, s * 0.32); ear.scale.z = 0.42;
    const inner = noOut(mesh(limb(0.095, 0.022, 0.004, { seg: 7 }), dark, ear, 0, -0.008, -0.018)); inner.scale.z = 0.6; inner.userData.noSkin = true;
    const f = mesh(fangG, fangM, head, s * 0.026, -0.036, 0.26); f.rotation.x = Math.PI;
    const f2 = mesh(fangG, fangM, jaw, s * 0.018, 0.004, 0.232); f2.scale.setScalar(0.75);
    const E = on(HD, 0.082, s * 1.02, -0.004);
    if (blackEyes) eye(head, 0.02, E[0], E[1], E[2]);
    else {
      const e = noOut(mesh(new THREE.SphereGeometry(1, 12, 10), basic(0xf2cf2a), head, E[0], E[1], E[2])); e.scale.set(0.015, 0.0125, 0.02); e.rotation.y = -s * 0.25;
      const sl = noOut(mesh(new THREE.SphereGeometry(1, 8, 8), basic(0x050505), e, s * 0.72, 0.02, 0.42)); sl.scale.set(0.35, 0.82, 0.16); sl.rotation.y = s * 1.0;
      const g = glowSprite(0xffe060, 0.09, 0.6); g.position.set(E[0] + s * 0.006, E[1], E[2] + 0.008); head.add(g);
      bio.sprite(g, 0.85, 0.65);  // eyeshine at night
    }
  }

  // long, lean legs, up on their toes: shoulder and elbow in front, knee and hock behind
  const legs = [], loF = limb(0.45, 0.044, 0.028, { swell: 0.008, at: 0.2 }), upF = limb(0.46, 0.082, 0.042, { swell: 0.03, at: 0.22, flat: 0.8 }), upH = limb(0.42, 0.1, 0.05, { swell: 0.035, at: 0.3, flat: 0.72 }), loH = limb(0.43, 0.052, 0.028, { swell: 0.014, at: 0.22, back: -0.014 }), hkH = limb(0.26, 0.031, 0.027, {}), pawG = paw(0.045, 0.075, 0.05, 4, 0.024);
  [[0.115, -0.05, 0.36, 0, 0.25, 0.45], [-0.115, -0.05, 0.36, 0, 0.75, 0.55], [0.095, 0.0, -0.42, 1, 0, 0], [-0.095, 0.0, -0.42, 1, 0.5, 0.1]].forEach(([x, y, z, hind, off, offRun]) => {
    const hip = new THREE.Group(), knee = new THREE.Group(), foot = new THREE.Group(); hip.position.set(x, y, z); body.add(hip);
    mesh(hind ? upH : upF, oil, hip); knee.position.y = hind ? -0.42 : -0.46; hip.add(knee); mesh(hind ? loH : loF, oil, knee);
    let hock = null; if (hind) { const node = new THREE.Group(); node.position.y = -0.43; knee.add(node); mesh(hkH, oil, node); foot.position.y = -0.26; node.add(foot); hock = { node, c: 0.26, tilt: 0.42 }; } else { foot.position.y = -0.45; knee.add(foot); }
    mesh(pawG, dark, foot, 0, -0.045, 0.02);
    legs.push({ hip, knee, foot, hock, a: hind ? 0.42 : 0.46, b: hind ? 0.43 : 0.45, x: x * 0.9, z: hind ? z - 0.06 : z + 0.02, sole: 0.045, toe: 0.12, heel: 0.05, off, offRun, bend: hind ? 1 : -1 });
  });
  const walk = new Walker(root, legs, { stride: 1.25, run: 6, duty: 0.64, runDuty: 0.34, lift: 0.17, most: 2.9, body });

  // long thin tail
  const tail = new THREE.Group(); tail.position.set(0, 0.03, -0.6); body.add(tail);
  const tc = chain(tail, 7, 0.13, 0.038, 0.01, oil, { noBalls: true, geo: (i, ra, rb) => limb(0.13, ra, rb, { seg: 8, rows: 3 }).rotateX(Math.PI) });
  tail.rotation.x = -2.3;

  finish(root, 0.012);
  bio.glow(0);
  const flash = makeFlash([oil]);
  const a = {
    root, mats: [oil], flash, head, glow: bio.glow, walk,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0, w = walk.w, R = walk.runK || 0, ph = walk.ph * TAU;
      // at a walk the back barely moves; at a run it rocks from the hind feet to the front
      body.position.y = 0.985 + w * (1 - R) * Math.sin(ph * 2) * 0.012 + R * Math.sin(ph + 0.6) * 0.05 + Math.sin(t * 1.8) * 0.006 - wind * (1 - atk) * 0.15;
      body.position.z = atk * 0.25;
      body.rotation.x = -wind * (1 - atk) * 0.08 + atk * 0.1 + R * Math.sin(ph - 0.6) * 0.09; body.rotation.z = w * (1 - R) * Math.sin(ph) * 0.025; body.rotation.y = w * (1 - R) * Math.sin(ph) * 0.03;
      walk.step(dt, sp);
      head.rotation.x = 0.12 + wind * 0.3 * (1 - atk) - atk * 0.35 + Math.sin(t * 1.1) * 0.03 - body.rotation.x * 0.7;
      head.rotation.y = (1 - w) * Math.sin(t * 0.6) * 0.45;
      jaw.rotation.x = 0.02 + atk * 0.55 + wind * 0.15 + R * (0.12 + 0.05 * Math.sin(t * 9));
      tail.rotation.x = -2.3 + R * 0.5;
      tc.joints.forEach((j, i) => { j.rotation.x = (i ? 0.06 : 0) + R * Math.sin(ph - i * 0.5) * 0.05; j.rotation.z = Math.sin(t * 1.6 - i * 0.6) * 0.12 * (0.5 + w * 0.5); });
    },
  };
  a.animate(0, {}); return a;
}

/* ================================================================
   KOFI GALTA — and BIG MOMMA KOFI
   ================================================================ */
/* a round body a little uneven all over, smooth (no facets, no seam) */
function shaggy(seg, amp, freq, off = 2) {
  const y = Math.round(seg * 0.62), g = displace(new THREE.SphereGeometry(1, seg, y), amp, freq, off, 0.8), n = g.attributes.normal, p = g.attributes.position;
  for (let r = 0; r <= y; r++) { const a = r * (seg + 1), b = a + seg; for (let c = 0; c < 3; c++) { const v = (n.array[a * 3 + c] + n.array[b * 3 + c]) / 2; n.array[a * 3 + c] = n.array[b * 3 + c] = v; } }
  for (const r of [0, y]) for (let i = 0; i <= seg; i++) { const q = r * (seg + 1) + i; n.setXYZ(q, 0, r ? -1 : 1, 0); }
  return g;
}
function kofiCore(opts, mode) {
  const rnd = seeded(opts);
  let c = opts.color ?? 0xb08a5a;
  if (rnd && opts.color === undefined) c = hsl(0.05 + rnd() * 0.08, 0.25 + rnd() * 0.35, 0.3 + rnd() * 0.35).getHex();
  const baby = mode === 'baby', momma = mode === 'momma';
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const hair = M(c), hairD = M(new THREE.Color(c).multiplyScalar(0.72).getHex()), horn = M(0xeee2c4), dark = M(0x2a1e16);
  // bioluminescence: the tips of the long back-hairs glow like fibre-optic threads
  const bio = bioKit();
  const glowC = opts.glowColor ?? (rnd ? hsl(0.45 + rnd() * 0.45, 0.85, 0.65).getHex() : 0x8ae8ff);
  const tipM = bio.mat(glowC, c, 0.35, 0.1, 2.0);
  const R = 0.18;
  const body = new THREE.Group(); body.position.y = momma ? 0.232 : 0.212; root.add(body);
  // a shaggy ball of hair
  const ball = mesh(shaggy(baby ? 16 : 28, 0.07, 4), hair, body);
  ball.scale.set(R * (momma ? 1.12 : 1), R * (momma ? 1.08 : 0.95), R * (momma ? 1.18 : 1.08));
  // seen as its parts, the hair hangs in locks all over it
  { const r2 = mulberry32(61), A = [], B = [], n = baby ? 70 : 330, BS = ball.scale; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 0.82 && Math.abs(x) < 0.5 && y > -0.1 && y < 0.55) continue; (i % 3 ? A : B).push([x * BS.x * 1.02, y * BS.y * 1.02, z * BS.z * 1.02, x, y, z]); }
    const comb = new THREE.Vector3(0, -0.75, -0.8); plain(noOut(mesh(locks(A, comb, 0.075, 0.0135, r2, 0.2), hair, body))); plain(noOut(mesh(locks(B, comb, 0.08, 0.0135, r2, 0.24), hairD, body))); }
  // two horns at the front
  const hornG = hornGeo(0.13, 0.024, -0.9, 7);
  for (const s of [-1, 1]) {
    const h = mesh(hornG, horn, body, s * 0.07, 0.11, 0.1); h.rotation.set(0.5, 0, -s * 0.45);
    const ey = eye(body, 0.019, s * 0.056, 0.045, R * (momma ? 1.16 : 1.04)); ey.renderOrder = 1;
  }
  // lots of tiny legs underneath (wave gait)
  const legs = [], nL = baby ? 6 : (opts.legs || 10);
  const upG = limb(0.058, 0.0125, 0.009, { seg: 7, rows: 3 }), loG = limb(0.058, 0.009, 0.0065, { seg: 7, rows: 3 }), ftG = paw(0.0125, 0.019, 0.013, 3);
  for (let i = 0; i < nL; i++) {
    const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), n2 = nL / 2, u = n2 > 1 ? k / (n2 - 1) : 0.5, z = lerp(0.1, -0.1, u), wide = 0.07 + 0.03 * Math.sin(u * Math.PI);
    legs.push(beastLeg(body, { at: [s * wide, -0.115, z], a: 0.058, b: 0.058, up: upG, lo: loG, mat: dark, paw: ftG, sole: 0.006, x: s * (wide + 0.025), z: z * 1.15, off: (k * 0.2 + (s > 0 ? 0.5 : 0)) % 1, offRun: (u > 0.5 ? 0 : 0.42) + (s > 0 ? 0.06 : 0), bend: 1, pole: [s, 0.5, 0] }));
  }
  const walk = new Walker(root, legs, { stride: 0.11, run: 2.6, duty: 0.6, runDuty: 0.3, lift: 0.035, most: 6.5, least: 0.08, body, tilt: 0.8 });
  // long whisker-hairs from the back third, flowing behind
  const strands = [], nS = baby ? 4 : 9, segs = baby ? 2 : 4;
  for (let i = 0; i < nS; i++) {
    const a = (i / (nS - 1) - 0.5) * 2.2;
    const base = new THREE.Group(); base.position.set(Math.sin(a) * R * 0.8, Math.cos(a) * R * 0.75, -R * 0.55); body.add(base);
    base.rotation.set(-1.75 - Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.5);
    const ch = chain(base, segs, 0.085, 0.006, 0.0015, i % 2 ? hairD : hair, { radial: 4, noBalls: true });
    const last = ch.joints[segs - 1].userData.seg; last.material = tipM; noOut(last);
    strands.push({ base, joints: ch.joints, ph: i * 0.9 });
  }
  // and a few freckles of light between the horns
  if (!baby) bioMesh(bioDots([-0.42, -0.14, 0.14, 0.42].map((x, i) => { const n = new THREE.Vector3(x, 0.7 + (i % 2) * 0.12, 0.62).normalize(); return [n.x * 1.12, n.y * 1.12, n.z * 1.12, n.x, n.y, n.z, 0.075, 0.5]; })), tipM, ball);
  bio.glow(0);
  return { root, body, ball, legs, strands, hair, nL, bio, walk };
}
function animateKofi(k, dt, st, ph) {
  const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0;
  const w = k.walk.w, R = k.walk.runK || 0; ph = k.walk.ph * TAU;
  // at a walk the legs run along it in a wave; in a hurry it bounces from its back legs to its front ones
  k.body.position.y = k.y0 + (1 - R) * w * Math.sin(ph * 2) * 0.004 + R * (0.012 + Math.sin(ph) * 0.026) + Math.sin(t * 3) * 0.004 - wind * (1 - atk) * 0.03;
  k.body.rotation.x = -wind * (1 - atk) * 0.25 + atk * 0.35 + R * Math.sin(ph - 1.2) * 0.13; k.body.rotation.z = (1 - R) * w * Math.sin(ph) * 0.05; // horns down to butt
  k.body.position.z = atk * 0.1;
  k.walk.step(dt, sp);
  for (const s of k.strands) s.joints.forEach((j, i) => {
    j.rotation.x = Math.sin(t * 3 + s.ph - i * 1.3) * (0.22 + w * 0.15) + (i ? 0.22 : 0) - w * 0.2;
    j.rotation.z = Math.sin(t * 2.2 + s.ph * 1.3 - i * 1.1) * 0.25;
  });
}
export function buildKofi(opts = {}) {
  const k = kofiCore(opts, 'kofi'); k.y0 = k.body.position.y;
  finish(k.root, 0.006);
  let ph = Math.random() * TAU;
  return {
    root: k.root, mats: [k.hair], flash: makeFlash([k.hair]), glow: k.bio.glow,
    animate(dt, st) { ph += dt * (st.speed || 0) * 40; animateKofi(k, dt, st, ph); },
  };
}
export function buildBigMommaKofi(opts = {}) {
  const k = kofiCore(opts, 'momma'); k.y0 = k.body.position.y;
  // babies: two clinging to her back, one tagging along beside her
  const babies = [];
  [[0.075, 0.15, -0.03, 0.32, 0.4], [-0.08, 0.135, -0.1, 0.3, -0.5], [0.3, 0, 0.05, 0.36, 0.2]].forEach(([x, y, z, s, ry], i) => {
    const b = kofiCore({ color: opts.color, seed: opts.seed !== undefined ? opts.seed + i + 1 : undefined }, 'baby'); b.y0 = b.body.position.y;
    b.root.position.set(x, y, z); b.root.scale.setScalar(s); b.root.rotation.y = ry; k.body.add(b.root);
    if (i === 2) { k.root.add(b.root); b.root.position.set(x, 0, z); }
    babies.push(b);
  });
  finish(k.root, 0.006);
  let ph = Math.random() * TAU;
  return {
    root: k.root, mats: [k.hair], flash: makeFlash([k.hair]), babies,
    glow(v) { k.bio.glow(v); for (let i = 0; i < babies.length; i++) babies[i].bio.glow(v); },
    animate(dt, st) {
      ph += dt * (st.speed || 0) * 36; animateKofi(k, dt, st, ph);
      for (let i = 0; i < babies.length; i++) animateKofi(babies[i], dt, { speed: i === 2 ? st.speed : 0, t: (st.t || 0) * 1.3 + i }, ph * 1.4 + i);
    },
  };
}

/* ================================================================
   SRU VORN
   ================================================================ */
/* a mace-ball: sphere studded with spikes (merged) */
function maceGeo(r, n, spikeLen, spikeR) {
  const parts = [new THREE.SphereGeometry(r, 16, 12)];
  const cone = hornGeo(spikeLen, spikeR, 0, 5), d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    // golden-spiral directions spread the spikes evenly
    const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
    d.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
    parts.push(along(cone, d.clone().multiplyScalar(r * 0.85), d));
  }
  return merge(parts);
}
/* a fringe of hair tufts: cones hanging from a line of points */
function fringeGeo(pts, len, r, dir, jitter, rnd) {
  const cone = hornGeo(len, r, 0.3, 4), parts = [];
  for (const p of pts) {
    const d = dir.clone(); d.x += (rnd() - 0.5) * jitter; d.z += (rnd() - 0.5) * jitter;
    parts.push(along(cone, p, d, 0.75 + rnd() * 0.5));
  }
  return merge(parts);
}
export function buildSruVorn(opts = {}) {
  const rnd = seeded(opts), fr = mulberry32(77);
  let c = 0x6a5038;
  if (rnd) c = hsl(rnd(), 0.15 + rnd() * 0.35, 0.18 + rnd() * 0.32).getHex();
  if (opts.color !== undefined) c = opts.color;
  const furC = new THREE.Color(c);
  const fur = M(c), furD = M(furC.clone().multiplyScalar(0.62).getHex());
  const skin = M(furC.clone().lerp(new THREE.Color(0x3a2a22), 0.5).getHex()), tusk = M(0xf0e4c8), claw = M(0x2a2018);
  const acid = basic(0x9cff3a);
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const BY = 1.0;   // long, low and heavy: the belly slung close to the ground
  const body = new THREE.Group(); body.position.y = BY; root.add(body);
  // one long, deep, hairy body, from the heavy shoulders to the root of the tail
  const TR = [[1.2, -0.06, 0.33, 0.29, 0.3], [0.98, -0.02, 0.42, 0.4, 0.4], [0.66, 0.0, 0.56, 0.52, 0.5], [0.2, 0.01, 0.6, 0.54, 0.54], [-0.3, 0.02, 0.56, 0.52, 0.5], [-0.72, 0.03, 0.5, 0.47, 0.44], [-1.05, 0.08, 0.34, 0.33, 0.32]];
  // bioluminescence: two staggered rows of rosettes along each flank and a glowing mace
  const bio = bioKit();
  const SRU_GLOW = [0xc8ff4a, 0x5affd0, 0xffb44a, 0x9a8aff];
  const bioC = rnd ? SRU_GLOW[Math.floor(rnd() * SRU_GLOW.length)] : SRU_GLOW[0];
  const rosM = bio.mat(bioC, c, 0.3, 0.1, 1.9);
  {
    const pts = [];
    for (let i = 0; i < 9; i++) for (const [a, off] of [[1.05, 0], [1.4, 0.5]]) {
      const z = lerp(0.8, -0.85, (i + off) / 9);
      for (const s of [-1, 1]) pts.push([...on(TR, z, s * a, 0.03), 0.06 - Math.abs(z) * 0.015, 0.4]);
    }
    bioMesh(bioDots(pts), rosM, body);
  }
  mesh(displace(hull(TR, { rings: 34, seg: 24 }), 0.05, 4, 1, 0.8), fur, body);
  // dense shaggy hair: a mane down the back and fringes hanging off the flanks, combed back in layers
  { const back = [], fl = [];
    for (let i = 0; i < 90; i++) { const z = lerp(1.05, -1.0, (i + fr()) / 90); back.push(on(TR, z, (fr() - 0.5) * 1.7)); }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 26; i++) for (const s of [-1, 1]) fl.push(on(TR, lerp(0.95, -0.95, (i + fr() * 0.8) / 26), s * (1.15 + k * 0.3 + fr() * 0.12)));
    mesh(locks(back, new THREE.Vector3(0, -0.12, -1), 0.3, 0.05, fr, 0.3), furD, body);
    mesh(locks(fl, new THREE.Vector3(0, -1, -0.45), 0.36, 0.055, fr, 0.12), furD, body); }

  // komodo head: long, flat and broad, on a thick neck; tusks from the lower jaw
  const head = new THREE.Group(); head.position.set(0, -0.1, 1.22); body.add(head);
  const HD = [[-0.12, 0.02, 0.3, 0.25, 0.22], [0.1, 0.05, 0.35, 0.25, 0.16], [0.36, 0.04, 0.31, 0.2, 0.09], [0.62, 0.0, 0.24, 0.13, 0.07], [0.84, -0.02, 0.17, 0.09, 0.06], [0.94, -0.03, 0.1, 0.055, 0.045]];
  mesh(hull(HD, { rings: 26, seg: 20 }), skin, head);
  { const mane = []; for (let i = 0; i < 26; i++) mane.push(on(HD, lerp(0.2, -0.1, (i % 4) / 3), (i / 25 - 0.5) * 3.4)); mesh(locks(mane, new THREE.Vector3(0, -0.15, -1), 0.3, 0.055, fr, 0.35), fur, head); }
  for (const s of [-1, 1]) { const b = mesh(limb(0.2, 0.05, 0.035, { seg: 8, rows: 3 }), skin, head, s * 0.2, 0.2, 0.2); b.rotation.set(-1.45, 0, s * 0.12); }   // a heavy ridge over each eye
  const jaw = new THREE.Group(); jaw.position.set(0, -0.1, 0.0); head.add(jaw);
  mesh(hull([[-0.08, 0, 0.3, 0.07, 0.15], [0.2, -0.01, 0.29, 0.05, 0.12], [0.5, -0.01, 0.22, 0.045, 0.085], [0.76, 0.0, 0.15, 0.035, 0.05], [0.87, 0.0, 0.09, 0.025, 0.03]], { rings: 18, seg: 18 }), skin, jaw);
  const nT = clamp(opts.tusks ?? 2, 0, 6), tuskG = hornGeo(0.5, 0.06, 1.1, 9);
  for (let i = 0; i < nT; i++) {
    const s = i % 2 ? -1 : 1, k = Math.floor(i / 2);
    const t = mesh(tuskG, tusk, jaw, s * (0.24 + k * 0.03), -0.03, 0.56 - k * 0.2); t.userData.noSkin = true;
    t.rotation.set(-0.25, 0, -s * 0.42); t.scale.setScalar(1 - k * 0.25);
  }
  for (const s of [-1, 1]) {
    const E = on(HD, 0.33, s * 0.98, -0.012), e = noOut(mesh(new THREE.SphereGeometry(0.042, 12, 10), basic(0xff9a20), head, E[0], E[1], E[2]));
    const pu = noOut(mesh(new THREE.SphereGeometry(1, 8, 8), basic(0x1a0c04), e, s * 0.028, 0.004, 0.017)); pu.scale.set(0.013, 0.032, 0.013);
    const g = glowSprite(0xffa030, 0.18, 0.7); g.position.set(E[0] + s * 0.02, E[1], E[2] + 0.02); head.add(g);
    bio.sprite(g, 0.9, 0.7);
    const N = on(HD, 0.9, s * 0.8, -0.006), no = noOut(mesh(new THREE.SphereGeometry(0.022, 8, 6), claw, head, N[0], N[1], N[2])); no.userData.noSkin = true;
  }
  // acid drool: drips hanging from the jaw
  const dripG = merge([new THREE.SphereGeometry(0.03, 8, 6), placed(new THREE.ConeGeometry(0.024, 0.1, 6), 0, 0.055, 0)]);
  const drips = [];
  [[0.17, 0.5], [-0.15, 0.56], [0.05, 0.8]].forEach(([x, z], i) => {
    const d = noOut(mesh(dripG, acid, jaw, x, -0.12, z)); drips.push(d);
  });
  const drool = glowSprite(0x9cff3a, 0.9, 0.6); drool.position.set(0, -0.15, 0.6); jaw.add(drool);

  // short, thick legs splayed out to the sides like a komodo's, elbows out, feet planted
  const legs = [], upG = limb(0.58, 0.23, 0.145, { swell: 0.03, at: 0.25, seg: 14 }), loG = limb(0.6, 0.15, 0.105, { swell: 0.015, at: 0.25, seg: 14 }), footG = paw(0.18, 0.27, 0.15, 5, 0.12);
  [[0.4, 0.66, 0.25], [-0.4, 0.66, 0.75], [0.38, -0.64, 0], [-0.38, -0.64, 0.5]].forEach(([x, z, off]) => {
    const s = Math.sign(x);
    legs.push(beastLeg(body, { at: [x, -0.06, z], a: 0.58, b: 0.6, up: upG, lo: loG, mat: fur, mat2: skin, paw: footG, matF: skin, sole: 0.11, pawZ: 0.06, x: s * 0.86, z: z + (z > 0 ? 0.06 : -0.02), off, pole: [s, 0.35, z > 0 ? -0.35 : 0.25], yaw: s * 0.25 }));
  });
  const walk = new Walker(root, legs, { stride: 1.15, run: 4.4, duty: 0.68, runDuty: 0.45, lift: 0.2, most: 2.2, body });

  // heavy tail ending in a spiked mace-ball
  const tail = new THREE.Group(); tail.position.set(0, 0.1, -1.0); body.add(tail);
  tail.rotation.x = -2.05;
  const tc = softChain(tail, 5, 0.27, 0.32, 0.13, fur, 14);
  const maceM = bio.mat(bioC, 0x3a3028, 0.1, 0.0, 0.7), mace = mesh(maceGeo(0.27, 26, 0.2, 0.06), maceM, tc.end, 0, 0.17, 0);

  finish(root, 0.03);
  bio.glow(0);
  const flash = makeFlash([fur, skin]);
  const a = {
    root, mats: [fur], flash, head, tail, acid, glow: bio.glow, walk,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0;
      const walkW = walk.w, ph = walk.ph * TAU;
      // a body that rolls and bends with each step, like any lizard's; head swings low side to side
      body.position.y = BY + walkW * Math.sin(ph * 2) * 0.02 + Math.sin(t * 1.3) * 0.015 - wind * (1 - atk) * 0.12;
      body.rotation.x = 0; body.rotation.z = walkW * Math.sin(ph) * 0.05;
      body.rotation.y = walkW * Math.sin(ph) * 0.09;
      body.position.z = atk * 0.35;
      walk.step(dt, sp);
      head.rotation.y = -walkW * Math.sin(ph) * 0.2 + (1 - walkW) * Math.sin(t * 0.5) * 0.25;
      head.rotation.x = 0.05 - wind * (1 - atk) * 0.3 + atk * 0.25;
      jaw.rotation.x = 0.03 + wind * 0.5 * (1 - atk) + atk * 0.15 + Math.max(0, Math.sin(t * 0.7)) * 0.05;
      tc.joints.forEach((j, i) => { j.rotation.z = Math.sin(t * 1.2 - i * 0.6) * 0.07 + walkW * Math.sin(ph - i * 0.7) * 0.09; j.rotation.x = i ? 0.13 + wind * 0.1 : 0; });
      for (let i = 0; i < drips.length; i++) { const k = ((t * 0.6 + i * 0.33) % 1); drips[i].scale.set(1, 0.6 + k * 1.4, 1); drips[i].position.y = -0.12 - k * 0.14; }
      drool.material.opacity = 0.45 + Math.sin(t * 5) * 0.2;
    },
  };
  a.animate(0, {}); return a;
}

/* ================================================================
   ULAR NAGA — the earth hydra
   ================================================================ */
/* armour scales laid over an ellipsoid (radii rx, ry, rz) above a latitude */
function scalesGeo(rx, ry, rz, rows, perRow, minLat, size, rnd) {
  const plate = new THREE.CylinderGeometry(size, size * 1.15, size * 0.35, 6), parts = [], n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let r = 0; r < rows; r++) {
    const lat = lerp(minLat, 1.45, r / (rows - 1));
    const cnt = Math.max(3, Math.round(perRow * Math.cos(lat)));
    for (let i = 0; i < cnt; i++) {
      const lon = (i + (r % 2) * 0.5) / cnt * TAU;
      const cx = Math.cos(lat) * Math.cos(lon), cy = Math.sin(lat), cz = Math.cos(lat) * Math.sin(lon);
      if (cy < -0.1) continue;
      p.set(cx * rx, cy * ry, cz * rz);
      n.set(cx / rx, cy / ry, cz / rz).normalize();
      parts.push(along(plate, p, n, 0.85 + rnd() * 0.3));
    }
  }
  return merge(parts);
}
export function buildUlarNaga(opts = {}) {
  const nHeads = clamp(Math.round(opts.heads ?? 3), 1, 5);
  const fr = mulberry32(31);
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const rig = new THREE.Group(); rig.scale.setScalar(0.72); root.add(rig); // modelled large, scaled to ~10 m
  const hide = M(0x4f6b34), plate = M(0x6b5a32), belly = M(0xb7a56a), dark = M(0x2a2418);
  const sailM = M(0xa8743a, { side: THREE.DoubleSide }), horn = M(0xd8caa0);
  // bioluminescence: lure-like glowing tendrils, beaded light along each sail's edge,
  // and a row of lamps down each flank under the armour
  const bio = bioKit(), rndB = seeded(opts);
  const ULAR_GLOW = [0xd8ff6a, 0xffc85a, 0x6affb0];
  const bioC = rndB ? ULAR_GLOW[Math.floor(rndB() * ULAR_GLOW.length)] : ULAR_GLOW[0];
  const tendM = bio.mat(bioC, 0x7a8a4a, 0.3, 0.1, 1.8), lampM = bio.mat(bioC, 0x4f6b34, 0.3, 0.08, 2.0);
  const body = new THREE.Group(); body.position.y = 3.0; rig.add(body);
  const TR = [[2.55, 0.35, 0.85, 0.7, 0.75], [1.95, 0.15, 1.3, 1.05, 1.15], [1.1, 0.02, 1.52, 1.3, 1.32], [0.0, 0, 1.56, 1.36, 1.34], [-1.1, 0.05, 1.42, 1.24, 1.2], [-2.0, 0.18, 1.0, 0.92, 0.9], [-2.6, 0.28, 0.66, 0.62, 0.62]];
  mesh(hull(TR, { rings: 34, seg: 26 }), hide, body);
  mesh(hull(TR.map(([z, y, w, u, d]) => [z * 0.97, y - 0.09, w * 0.74, u * 0.3, d]), { rings: 26, seg: 20 }), belly, body);
  { // armour plates laid in rows over the back and down the flanks, each over the edge of the one behind
    const pl = new THREE.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2); pl.scale(0.36, 0.13, 0.42); const parts = [], N = new THREE.Vector3();
    for (let r = 0; r < 12; r++) for (let i = 0; i < 11; i++) { const z = lerp(2.3, -2.4, r / 11), a = lerp(-1.62, 1.62, (i + (r % 2) * 0.5) / 10.5); if (Math.abs(a) > 1.7) continue; const q = on(TR, z, a, -0.05); N.set(q[3], q[4], q[5] + 0.18); parts.push(along(pl, new THREE.Vector3(q[0], q[1], q[2]), N, (0.78 + fr() * 0.22) * (0.55 + 0.45 * Math.min(1, on(TR, z, Math.PI / 2)[0] / 1.4)))); }
    mesh(join(parts), plate, body); }
  // a row of spikes down the spine
  const spikeG = hornGeo(0.55, 0.2, -0.4, 5), sp = [];
  for (let i = 0; i < 9; i++) { const z = lerp(-2.2, 1.9, i / 8); sp.push(placed(spikeG, 0, on(TR, z, 0)[1] + 0.02, z, -0.35, 0, 0, 1 - Math.abs(z) * 0.12)); }
  mesh(merge(sp), horn, body);
  { const L = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) L.push([...on(TR, lerp(1.9, -1.9, i / 8), s * 1.84, 0.01), 0.075 - Math.abs(i - 4) * 0.005, 0.4]); bioMesh(bioDots(L), lampM, body); }

  // four sturdy pillar legs
  const legs = [], upG = limb(1.45, 0.78, 0.52, { swell: 0.06, at: 0.2, seg: 18, rows: 10 }), loG = limb(1.2, 0.54, 0.44, { swell: 0.03, at: 0.25, seg: 18 }), footG = paw(0.62, 0.78, 0.5, 4, 0.4);
  [[1.12, 1.5, 0.25], [-1.12, 1.5, 0.75], [1.08, -1.45, 0], [-1.08, -1.45, 0.5]].forEach(([x, z, off]) => {
    legs.push(beastLeg(body, { at: [x, -0.3, z], a: 1.45, b: 1.2, up: upG, lo: loG, mat: hide, paw: footG, matF: dark, sole: 0.43, pawZ: 0.2, x: x * 1.22, z: z + (z > 0 ? 0.1 : -0.1), off, bend: z > 0 ? -1 : 1 }));
  });
  const walk = new Walker(rig, legs, { stride: 2.3, run: 5.4, duty: 0.7, runDuty: 0.52, lift: 0.5, most: 1.6, body });

  // necks: rising from the shoulders, then reaching forward; a rounded head on each
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0); sailShape.quadraticCurveTo(0.1, 1.1, 0.7, 1.25); sailShape.quadraticCurveTo(1.25, 0.8, 1.15, 0); sailShape.lineTo(0, 0);
  const sailG = new THREE.ExtrudeGeometry(sailShape, { depth: 0.05, bevelEnabled: false, curveSegments: 8 }); sailG.translate(0, 0, -0.025); sailG.rotateY(Math.PI / 2);
  // stiff spines in the sail, fanning back
  const spinesG = merge([0.12, 0.42, 0.72, 0.98].map((z, i) => placed(new THREE.CylinderGeometry(0.018, 0.035, 1.25 - Math.abs(i - 1.2) * 0.22, 5).translate(0, 0.6 - Math.abs(i - 1.2) * 0.1, 0), 0, 0, -z, -0.25 - i * 0.12)));
  const tend1 = merge([new THREE.SphereGeometry(0.1, 8, 6), ...[0, 1, 2].map(i => placed(bendGeo(new THREE.CylinderGeometry(0.014, 0.055, 0.65, 5, 5).translate(0, 0.33, 0), 2.2), 0, 0, 0, Math.PI - 0.4 + i * 0.25, (i - 1) * 0.5, 0))]);
  const tendG = merge([-1, 1].map(s => placed(tend1, s * 0.42, 0.32, 0.32, 0, 0, s * 0.5)));
  // beads of light just inside the sail's curved edge, on both faces
  const sailDotsG = (() => {
    const L = [];
    for (const p of sailShape.getPoints(6)) {
      if (p.y < 0.12) continue;
      const x = 0.55 + (p.x - 0.55) * 0.86, y = 0.5 + (p.y - 0.5) * 0.86;
      for (const s of [-1, 1]) L.push([s * 0.03, y, -x, s, 0, 0, 0.045, 0.4]);
    }
    return bioDots(L);
  })();
  const skullG = merge([placed(new THREE.SphereGeometry(1, 16, 12), 0, 0.2, 0.1, 0, 0, 0, 0.5, 0.48, 0.55), placed(new THREE.SphereGeometry(1, 14, 10), 0, 0.1, 0.5, 0, 0, 0, 0.38, 0.3, 0.42)]);
  // neck segments: tube + joint ball + a dorsal plate, merged
  const neckSeg = (i, ra, rb) => merge([limb(0.62, ra, rb, { seg: 14, rows: 4 }).rotateX(Math.PI), placed(new THREE.ConeGeometry(0.12, 0.3, 4), 0, 0.3, -ra + 0.05, -0.5)]);
  const necks = [];
  const spread = [0, -1, 1, -2, 2];
  for (let h = 0; h < 5; h++) {
    const k = spread[h], yaw = k * 0.42 * (nHeads > 3 ? 0.8 : 1);
    const base = new THREE.Group(); base.position.set(k * 0.6 * (nHeads > 3 ? 0.75 : 1), 0.4, 2.1); body.add(base);
    base.rotation.set(0.75, yaw, 0, 'YXZ');
    const ch = chain(base, 7, 0.62, 0.48, 0.3, hide, { geo: neckSeg, noBalls: true });
    const head = new THREE.Group(); ch.end.add(head);
    mesh(skullG, hide, head);
    const jaw = new THREE.Group(); jaw.position.set(0, 0.0, 0.15); head.add(jaw);
    const jm = mesh(new THREE.SphereGeometry(1, 12, 8), belly, jaw, 0, -0.08, 0.3); jm.scale.set(0.33, 0.15, 0.42);
    // tendrils where eyes would be (no eyes)
    mesh(tendG, tendM, head);
    // the sail behind the head
    const sail = mesh(sailG, sailM, head, 0, 0.5, -0.05); sail.rotation.x = -0.15;
    mesh(spinesG, M(0x5a3a1a), sail);
    bioMesh(sailDotsG, lampM, sail);
    necks.push({ base, joints: ch.joints, head, jaw, yaw, h });
  }
  function setHeads(n) {
    n = clamp(Math.round(n), 0, 5);
    necks.forEach((nk, i) => { nk.base.visible = i < n; });
  }
  setHeads(nHeads);

  // the spike-club tail
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -2.4); body.add(tail); tail.rotation.x = -1.85;
  const tc = softChain(tail, 6, 0.65, 0.66, 0.22, hide, 16);
  mesh(maceGeo(0.55, 16, 0.6, 0.16), horn, tc.end, 0, 0.35, 0);

  finish(root, 0.06);
  bio.glow(0);
  const flash = makeFlash([hide]);
  const a = {
    root, mats: [hide], flash, setHeads, necks, glow: bio.glow, walk,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0;
      const walkW = walk.w, ph = walk.ph * TAU;
      body.position.y = 3.0 + walkW * Math.sin(ph * 2) * 0.05 + Math.sin(t * 0.9) * 0.03 - wind * (1 - atk) * 0.15;
      body.rotation.x = 0; body.rotation.z = walkW * Math.sin(ph) * 0.035; body.rotation.y = walkW * Math.sin(ph) * 0.03;
      walk.step(dt, sp);
      // each neck sways on its own; on attack they strike forward and down
      for (const nk of necks) {
        const o = nk.h * 1.7;
        let pitch = nk.base.rotation.x;
        nk.joints.forEach((j, i) => {
          const up = i < 3 ? -0.1 : 0.2;  // rise, then arc forward
          j.rotation.x = up + Math.sin(t * 0.9 + o - i * 0.5) * 0.05 + wind * (1 - atk) * (i < 3 ? -0.12 : -0.05) + atk * (i < 3 ? 0.12 : 0.1);
          j.rotation.z = Math.sin(t * 0.7 + o + i * 0.4) * 0.05;
          pitch += j.rotation.x;
        });
        // keep the head level whatever the neck does (then nod for wind-up/strike)
        nk.head.rotation.x = -pitch + 0.15 - wind * (1 - atk) * 0.35 + atk * 0.35;
        nk.jaw.rotation.x = 0.05 + wind * (1 - atk) * 0.45 + atk * 0.2;
      }
      tc.joints.forEach((j, i) => { j.rotation.x = i ? 0.1 : 0; j.rotation.z = Math.sin(t * 0.8 - i * 0.5) * 0.06 + walkW * Math.sin(ph - i * 0.6) * 0.05; });
    },
  };
  a.animate(0, {}); return a;
}

/* ================================================================
   GYNGE — living rock with a cave-maw
   ================================================================ */
/* craggy rock: displaced icosahedron, faceted */
function rockGeo(detail, amp, freq, off) {
  return displace(new THREE.IcosahedronGeometry(1, detail), amp, freq, off, 0.8);
}
/* weathered stone: rounded, with worn hollows and a few cracks, no flat facets */
function stoneGeo(w, h, amp, freq, off) {
  const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const n = noise3(v.x * freq + off, v.y * freq + off, v.z * freq - off), m = noise3(v.x * freq * 2.7 - off, v.y * freq * 2.7, v.z * freq * 2.7 + off), c = Math.abs(noise3(v.x * 2.2 + off * 3, v.y * 2.2, v.z * 2.2) - 0.5); v.multiplyScalar(1 + (n - 0.5) * 2 * amp + (m - 0.5) * amp * 0.7 - Math.max(0, 0.06 - c) * 1.1 + Math.max(0, Math.abs(noise3(v.x * 3.3 + 7, v.y * 4.5 - off, v.z * 3.3) - 0.5) - 0.1) * amp * 1.5); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return weld(g);
}
export function buildGynge(opts = {}) {
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const rock = M(0x7a7066), rockD = M(0x5a524a), moss = M(0x5f6e3a);
  const flesh = M(0xe8c4b4), gum = M(0x8a3a40), tooth = M(0xcfc6b2);
  // bioluminescence: patches of glowing lichen on the dome, and an ember-red glow deep
  // in the throat that shows when the maw yawns at night
  const bio = bioKit(), rndB = seeded(opts) || mulberry32(41);
  const GYNGE_GLOW = [0x7affc0, 0x8ad0ff, 0xd0ff7a];
  const bioC = seeded(opts) ? GYNGE_GLOW[Math.floor(rndB() * GYNGE_GLOW.length)] : GYNGE_GLOW[0];
  const throat = bio.reg(M(0x3a1418, { emissive: 0xc8401a }), 0.0, 0.3), lichenM = bio.mat(bioC, 0x7a7066, 0.3, 0.1, 1.8);
  const body = new THREE.Group(); root.add(body);
  // pale fleshy underbelly (seen when it heaves up)
  const belly = mesh(new THREE.SphereGeometry(1, 20, 10, 0, TAU, Math.PI * 0.45, Math.PI * 0.55), flesh, body, 0, 0.55, 0);
  belly.scale.set(2.08, 0.66, 2.08);
  // lower jaw: a craggy rock lip ringing the front
  const lowG = stoneGeo(40, 22, 0.11, 1.6, 4); lowG.scale(2.5, 0.6, 2.5);
  const low = mesh(lowG, rockD, body, 0, 0.5, 0);
  // the throat inside
  const th = mesh(new THREE.SphereGeometry(1, 16, 10), throat, body, 0, 0.85, 0.5); th.scale.set(1.5, 0.55, 1.4);
  const tongue = mesh(new THREE.SphereGeometry(1, 14, 8), gum, body, 0, 0.75, 0.9); tongue.scale.set(0.9, 0.25, 1.0);
  // lower teeth around the front rim
  const tG = hornGeo(0.45, 0.16, 0, 5), lt = [], ut = [];
  for (let i = 0; i < 9; i++) {
    const a = lerp(-1.15, 1.15, i / 8), r = 2.05;
    lt.push(placed(tG, Math.sin(a) * r, 0.75, Math.cos(a) * r, 0, 0, 0, 0.8 + (i % 3) * 0.25));
    ut.push(placed(tG, Math.sin(a + 0.07) * r, -0.05, Math.cos(a + 0.07) * r, Math.PI, 0, 0, 0.9 + ((i + 1) % 3) * 0.25));
  }
  mesh(merge(lt), tooth, body);
  // the dome (upper jaw) hinges at the back
  const hinge = new THREE.Group(); hinge.position.set(0, 0.95, -1.9); body.add(hinge);
  const dome = new THREE.Group(); dome.position.set(0, 0.1, 1.9); hinge.add(dome);
  const dg = stoneGeo(56, 34, 0.13, 1.3, 9);
  { const p = dg.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.15); dg.computeVertexNormals(); }
  dg.scale(2.55, 1.75, 2.55);
  mesh(dg, rock, dome);
  bioMesh(bioDots(patchDots(dg, rndB, 46, 0.13, 0.6, 1.1, (x, y) => y > 0.15)), lichenM, dome);
  mesh(merge(ut), tooth, dome);
  const palate = mesh(new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2), throat, dome, 0, 0.02, 0.3); palate.scale.set(1.9, 0.35, 1.7);
  // crags and boulders on the dome, a little moss
  const onDome = (x, y, z) => { const p = dg.attributes.position, d = new THREE.Vector3(x, y, z).normalize(), v = new THREE.Vector3(); let b = -2, o = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.dot(d) / v.length(); if (k > b) { b = k; o.copy(v); } } return o; };
  const crag = stoneGeo(16, 11, 0.3, 2.1, 3);
  const cr = [];
  [[0.8, 1.45, -0.3, 0.55], [-1.1, 1.2, 0.2, 0.5], [0.2, 1.65, 0.6, 0.45], [1.6, 0.8, 0.8, 0.45], [-1.5, 0.9, -0.9, 0.6], [-0.3, 1.5, -1.1, 0.5]]
    .forEach(([x, y, z, s]) => { const q = onDome(x, y, z); cr.push(placed(crag, q.x * 0.97, q.y * 0.97, q.z * 0.97, x, z, y, s, s * 0.8, s)); });
  mesh(merge(cr), rockD, dome);
  const mg = [];
  [[-0.6, 1.7, 0.1], [1.0, 1.4, -0.9], [-1.4, 1.2, 0.9]].forEach(([x, y, z]) => { const n = new THREE.Vector3(x / 6.5, y / 3.06, z / 6.5).normalize(), g = new THREE.SphereGeometry(0.42, 16, 9); g.scale(1, 0.24, 1); displace(g, 0.1, 5, x); mg.push(along(g, onDome(x, y, z), n)); });
  mesh(merge(mg), moss, dome);
  finish(root, 0.05);
  bio.glow(0);
  // the maw parts that only show when open
  const t0 = Math.random() * 10;
  let slide = 0;
  const flash = makeFlash([rock, rockD]);
  return {
    root, mats: [rock], flash, glow: bio.glow,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = (st.t || 0) + t0;
      slide += dt * sp;
      // breathing, a slow grinding wobble as it slides
      const open = clamp(wind * 0.55 + atk, 0, 1);
      hinge.rotation.x = -open * 0.75 - Math.max(0, Math.sin(t * 0.6)) * 0.03;
      // heaving up on the strike shows the pale underbelly
      body.position.y = open * 0.55 + Math.sin(t * 0.8) * 0.03;
      body.rotation.x = -open * 0.22 + Math.sin(slide * 1.5) * 0.02 * clamp(sp, 0, 1);
      body.rotation.z = Math.sin(slide * 1.1) * 0.025 * clamp(sp, 0, 1);
      belly.scale.y = 0.75 + open * 0.2 + Math.sin(t * 1.6) * 0.02;
    },
    // alias for the open animation (the maw yawns): v 0..1
    open(v) { hinge.rotation.x = -clamp(v, 0, 1) * 0.75; },
  };
}

/* ================================================================
   STRYX — wide, flat stone armour, rooted where it grew, vines on top
   ================================================================ */
export function buildStryx(opts = {}) {
  const rnd = seeded(opts) || mulberry32(5);
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const rock = M(0x8a7a62), rockD = M(0x6a5c4a), topM = M(0x7d8a4a);
  const vineM = M(0x3d6a32), root2 = M(0x4a3a28);
  // bioluminescence: mineral seams glowing in the tiers' flanks, and glowing vine tips
  const bio = bioKit();
  const STRYX_GLOW = [0xb8ff7a, 0xffc86a, 0x7ad8ff];
  const bioC = seeded(opts) ? STRYX_GLOW[Math.floor(rnd() * STRYX_GLOW.length)] : STRYX_GLOW[0];
  const seamM = bio.mat(bioC, 0x8a7a62, 0.3, 0.1, 1.9), tipM = bio.mat(bioC, 0x3d6a32, 0.3, 0.1, 1.9);
  const body = new THREE.Group(); root.add(body);
  // a wide, flat body of stone armour: three low stepped tiers, slightly irregular,
  // stretched side to side; the top is flat (a mesa)
  const WX = 1.3, WZ = 0.92, FH = 0.72, TOP = 1.1 * FH;
  const tiers = [[1.02, 1.12, 0.4 * FH, 0], [0.9, 0.97, 0.36 * FH, 0.4 * FH], [0.8, 0.86, 0.32 * FH, 0.76 * FH]];
  const tg = [];
  tiers.forEach(([rt, rb, h, y], i) => {
    const g = new THREE.LatheGeometry([[0.001, 0], [rb * 0.7, 0], [rb * 0.99, 0.01], [rb * 1.01, h * 0.16], [(rb + rt) * 0.505, h * 0.45], [rt * 1.015, h * 0.72], [rt * 0.985, h * 0.88], [rt * 0.93, h * 0.97], [rt * 0.82, h], [rt * 0.4, h], [0.001, h]].map(([r, y]) => new THREE.Vector2(r, y)), 64); g.translate(0, -h / 2, 0);   // worn at the edges, cracked down the sides
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), yy = p.getY(k), a = Math.atan2(z, x);
      const n = 1 + (noise3(Math.cos(a) * 2 + i, yy * 2, Math.sin(a) * 2) - 0.5) * 0.35 + (noise3(Math.cos(a) * 7 + i * 3, yy * 9, Math.sin(a) * 7) - 0.5) * 0.07 - 0.075 * Math.pow(Math.abs(Math.cos(a * 4.5 + i * 0.7 + yy * 1.4)), 26);
      p.setXYZ(k, x * n * WX, yy, z * n * 0.85 * WZ);
    }
    g.translate(0, y + h / 2, 0); g.computeVertexNormals(); tg.push(weld(g));
  });
  mesh(merge(tg.slice(0, 2)), rock, body);
  mesh(tg[2], rockD, body);
  { const all = merge(tg); bioMesh(bioDots(patchDots(all, rnd, 34, 0.05, 0.58, 2.2, (x, y, z, nx, ny) => Math.abs(ny) < 0.5 && y > 0.08)), seamM, body); }
  const cap = mesh(displace(new THREE.SphereGeometry(0.8, 34, 14).scale(1, 0.09, 1), 0.12, 3.1, 2), topM, body, 0, TOP - 0.02, 0); cap.scale.set(WX, 1, 0.85 * WZ);
  // loose boulders and ledges
  const bl = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; bl.push(placed(stoneGeo(16, 11, 0.26, 2, i), Math.cos(a) * 1.05 * WX, 0.12, Math.sin(a) * 0.95 * WZ, a, i, 0, 0.22 + (i % 2) * 0.1)); }
  mesh(merge(bl), rockD, body);
  // roots running out over the ground and diving in
  // (low and flat, hugging the ground, so they read as roots and never as horns or tusks)
  const rootG = hornGeo(0.55, 0.13, 0.2, 6); rootG.rotateZ(-Math.PI / 2); rootG.rotateX(Math.PI / 2); rootG.scale(1, 0.4, 1);
  const rg = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; rg.push(placed(rootG, Math.cos(a) * 1.05 * WX, 0.03, Math.sin(a) * 0.88 * WZ, 0, -a, 0, 0.8 + (i % 3) * 0.2)); }
  mesh(merge(rg), root2, body);
  // whipping vines on top: a Rope each, curled tips
  const n = 5, vines = [], budG = new THREE.SphereGeometry(0.05, 8, 6);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + 0.3;
    const rope = new Rope(root, 8, 0.07, 0.022, vineM);
    const tip = noOut(mesh(budG, tipM, root));
    vines.push({ rope, tip, a, base: new THREE.Vector3(Math.cos(a) * 0.4 * WX, TOP, Math.sin(a) * 0.34 * WZ - 0.1), ph: rnd() * TAU, len: 1.0 + rnd() * 0.5 });
  }
  // (no horns: a Stryx is all stone, root and vine)
  // a tuft of grass and a couple of leaves on the top
  const leaf = leafGeo(0.22, 0.12), lf = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.1; lf.push(placed(leaf, Math.cos(a) * 0.1, TOP, Math.sin(a) * 0.1 - 0.15, Math.cos(a) * 0.6, a, Math.sin(a) * 0.6)); }
  mesh(merge(lf), vineM, body);
  finish(root, 0.025);
  const P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3(), tmp = new THREE.Vector3();
  const t0 = Math.random() * 10;
  const flash = makeFlash([rock, rockD]);
  function animate(dt, st) {
    const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = (st.t || 0) + t0;
    // rooted where it grew: it never walks. It sways on its roots, rears back to wind up, and leans into the lash
    body.rotation.z = Math.sin(t * 0.6) * 0.025;
    body.rotation.x = -wind * (1 - atk) * 0.12 + atk * 0.1 + Math.sin(t * 0.45 + 1) * 0.015;
    body.position.y = Math.sin(t * 0.8) * 0.015;
    for (let i = 0; i < vines.length; i++) {
      const v = vines[i], ca = Math.cos(v.a), sa = Math.sin(v.a);
      if (st.grab && i === 0) {   // a vine thrown out onto something solid, hauling the whole mesa after it
        const k = clamp(st.grab.k, 0, 1), e = 1 - Math.pow(1 - k, 3), G = st.grab.p;
        P3.copy(v.base).lerp(G, e);
        P1.set(v.base.x * 1.1, v.base.y + 0.8, v.base.z * 1.1);
        P2.copy(v.base).lerp(G, e * 0.7); P2.y += (1 - e) * 0.8 + 0.2;
        v.rope.set(v.base, P1, P2, P3);
        v.tip.position.copy(P3);
        continue;
      }
      const a = clamp(atk * 1.3 - i * 0.08, 0, 1);
      const w = Math.sin(t * 1.4 + v.ph);
      // idle: draped low over the stone's flanks and trailing onto the ground (never standing up off the top);
      // wind-up: lifted and drawn back; attack: whipped forward
      P3.set(ca * (1.2 + v.len * 0.35) * WX + Math.sin(t * 0.9 + v.ph) * 0.06, 0.12 + Math.max(0, w) * 0.05, sa * (1.05 + v.len * 0.3) * WZ + Math.cos(t * 0.8 + v.ph) * 0.06);
      tmp.set(ca * 0.4 * WX, TOP + v.len * 1.1, -0.5 + sa * 0.3); P3.lerp(tmp, wind * (1 - a));
      tmp.set(ca * 0.35 * WX, 0.5 + i * 0.12, 2.6 + v.len * 1.1); P3.lerp(tmp, a);   // the lash reaches well out in front
      const up = Math.max(wind * (1 - a), a);   // how far the vine is lifted off the stone
      P1.set(v.base.x * 1.6, v.base.y + 0.06 + up * (0.5 + v.len * 0.3), v.base.z * 1.6);
      P2.set(P3.x * 0.85, lerp(TOP * 0.8, P3.y + 0.5 - a * 0.45, up), P3.z * 0.85 - a * 0.6);
      v.rope.set(v.base, P1, P2, P3);
      v.tip.position.copy(P3); orientCurl(v.tip, v.rope.dir, UP);
    }
  }
  animate(0, { t: 0 });
  bio.glow(0);
  return { root, mats: [rock], flash, animate, glow: bio.glow };
}

/* ================================================================
   TONGUATJIS — turtle with a stretching neck and a long tongue
   ================================================================ */
export function buildTonguatjis(opts = {}) {
  const fr = mulberry32(13);
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const shellM = M(0x6e6a3a), scute = M(0x8a7a44), rim = M(0x4e4a2a);
  const skin = M(0x7a8058), skinD = M(0x5a6040), plast = M(0xd2c088), pink = M(0xf08aa8), tooth = M(0xeee4cc), dark = M(0x1e1a12);
  // bioluminescence: a ring of lamps round the shell's rim, a spot on each neck ring
  // (they spread apart as the neck stretches) and a glowing lure-ball on the tongue
  const bio = bioKit(), rndB = seeded(opts);
  const TON_GLOW = [0x8affe0, 0xb8ff8a, 0xffd07a];
  const bioC = rndB ? TON_GLOW[Math.floor(rndB() * TON_GLOW.length)] : TON_GLOW[0];
  const rimGlow = bio.mat(bioC, 0x4e4a2a, 0.3, 0.1, 1.9), lureM = bio.mat(0xff7ad0, 0xf08aa8, 0.4, 0.15, 1.8);
  const body = new THREE.Group(); body.position.y = 0.0; root.add(body);
  // the dome and its scutes, a rim and the pale plastron underneath
  const shell = mesh(new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), shellM, body, 0, 0.5, 0); shell.scale.set(0.78, 0.78, 0.95);
  mesh(scalesGeo(0.78, 0.78, 0.95, 4, 10, 0.15, 0.2, fr), scute, body, 0, 0.5, 0);
  const rimM = mesh(new THREE.TorusGeometry(0.8, 0.07, 6, 28), rim, body, 0, 0.5, 0); rimM.rotation.x = Math.PI / 2; rimM.scale.set(1, 1.18, 1);
  const pl = mesh(new THREE.SphereGeometry(1, 18, 8, 0, TAU, Math.PI / 2, Math.PI / 2), plast, body, 0, 0.5, 0); pl.scale.set(0.74, 0.22, 0.9);
  { const L = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + 0.17; if (Math.sin(a) > 0.93) continue; L.push([Math.cos(a) * 0.865, 0.5, Math.sin(a) * 0.865 * 1.18, Math.cos(a), 0, Math.sin(a) / 1.18, 0.032, 0.5]); } bioMesh(bioDots(L), rimGlow, body); }
  // stumpy legs and claws
  const legs = [], ulG = limb(0.27, 0.19, 0.15, { seg: 14 }), llG = limb(0.25, 0.155, 0.135, { seg: 14 }), footG = paw(0.17, 0.2, 0.15, 5, 0.07);
  [[0.5, 0.5, 0.25], [-0.5, 0.5, 0.75], [0.48, -0.52, 0], [-0.48, -0.52, 0.5]].forEach(([x, z, off]) => {
    const s = Math.sign(x);
    legs.push(beastLeg(body, { at: [x, 0.5, z], a: 0.27, b: 0.25, up: ulG, lo: llG, mat: skinD, paw: footG, matF: skinD, sole: 0.135, pawZ: 0.04, x: s * 0.68, z: z + (z > 0 ? 0.08 : -0.06), off, pole: [s, 0.2, z > 0 ? -0.5 : 0.5], yaw: s * 0.35 }));
  });
  const walk = new Walker(root, legs, { stride: 0.44, run: 2.4, duty: 0.7, runDuty: 0.5, lift: 0.1, most: 3.4, body });
  const tailM = mesh(limb(0.34, 0.1, 0.015, { seg: 12 }), skinD, body, 0, 0.42, -0.84); tailM.rotation.x = 1.15;
  // the neck: wrinkled rings that slide apart as it stretches (up to the shell's length)
  const neck = new THREE.Group(); neck.position.set(0, 0.55, 0.78); body.add(neck);
  const rings = [], ringG = limb(0.24, 0.165, 0.15, { seg: 14, rows: 4, tip: 0.35 }); ringG.rotateX(-Math.PI / 2); ringG.translate(0, 0, -0.1);
  const ringDot = bioDots([[0, 0.16, 0.02, 0, 1, 0.1, 0.035, 0.5], [0.12, 0.1, 0.02, 0.8, 0.6, 0, 0.022, 0.5], [-0.12, 0.1, 0.02, -0.8, 0.6, 0, 0.022, 0.5]]);
  for (let i = 0; i < 6; i++) { const r = mesh(ringG, i % 2 ? skin : skinD, neck); r.scale.setScalar(1 - i * 0.04); rings.push(r); bioMesh(ringDot, rimGlow, r); }
  // craggy alligator head
  const head = new THREE.Group(); head.scale.setScalar(1.3); neck.add(head);
  const upG = rockGeo(2, 0.12, 3, 7); upG.scale(0.2, 0.12, 0.42); upG.translate(0, 0.04, 0.3);
  mesh(upG, skinD, head);
  const brow = mesh(rockGeo(1, 0.15, 3, 2), skinD, head, 0, 0.11, 0.05); brow.scale.set(0.2, 0.09, 0.14);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.05, 0.0); head.add(jaw);
  const loG = rockGeo(2, 0.1, 3, 11); loG.scale(0.18, 0.06, 0.4); loG.translate(0, -0.03, 0.3);
  mesh(loG, skin, jaw);
  const tG = hornGeo(0.06, 0.018, 0, 4), ut = [], lt = [];
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const z = 0.08 + i * 0.075, x = s * (0.15 - i * 0.012);
    ut.push(placed(tG, x, -0.02, z, Math.PI, 0, 0)); lt.push(placed(tG, x * 0.95, 0.0, z + 0.03, 0, 0, 0));
  }
  mesh(merge(ut), tooth, head); mesh(merge(lt), tooth, jaw);
  for (const s of [-1, 1]) eye(head, 0.025, s * 0.12, 0.12, 0.12, 0x2a2010);
  // the tongue: twice the body's length, with a ball on the end
  const tongue = new THREE.Group(); tongue.position.set(0, -0.02, 0.15); head.add(tongue);
  const tgeo = new THREE.CylinderGeometry(0.05, 0.07, 1, 8); tgeo.rotateX(Math.PI / 2); tgeo.translate(0, 0, 0.5);
  const tStrip = mesh(tgeo, pink, tongue); tStrip.scale.z = 0.01;
  const tBall = noOut(mesh(new THREE.SphereGeometry(0.15, 12, 8), lureM, tongue));
  const TONGUE = 5.0;
  finish(root, 0.02);
  bio.glow(0);
  const flash = makeFlash([skin, skinD, shellM]);
  const a = {
    root, mats: [shellM, skin], flash, head, tongue, glow: bio.glow, walk,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0;
      const walkW = walk.w, ph = walk.ph * TAU;
      body.position.y = walkW * Math.sin(ph * 2) * 0.012 + Math.sin(t * 1.2) * 0.005;
      body.rotation.x = 0; body.rotation.z = walkW * Math.sin(ph) * 0.05; body.rotation.y = walkW * Math.sin(ph) * 0.04;
      walk.step(dt, sp);
      // neck: tucked at rest, stretches the full length of the shell to strike
      const ext = clamp(Math.max(wind * 0.6, atk), 0, 1) + Math.sin(t * 0.7) * 0.03;
      const gap = lerp(0.05, 0.3, ext);
      rings.forEach((r, i) => { r.position.z = i * gap; });
      head.position.z = 5 * gap + 0.1;
      neck.position.y = 0.55 + ext * 0.05;
      neck.rotation.x = lerp(0.12, -0.05, ext) + Math.sin(t * 0.9) * 0.03;
      head.rotation.x = -wind * (1 - atk) * 0.2;
      jaw.rotation.x = wind * 0.35 + atk * 0.55;
      // tongue shoots out on attack
      const L = Math.max(0.01, (atk > 0 ? Math.pow(atk, 0.6) : 0) * TONGUE);
      tStrip.scale.z = L; tBall.position.z = L; tBall.visible = tStrip.visible = atk > 0.02;
    },
  };
  a.animate(0, {}); return a;
}

/* ================================================================
   MIKOLO MOKO
   ================================================================ */
export function buildMikoloMoko(opts = {}) {
  const rnd = seeded(opts);
  let c = 0x5f9a4a;
  if (rnd) c = hsl(0.2 + rnd() * 0.2, 0.3 + rnd() * 0.35, 0.3 + rnd() * 0.25).getHex();
  if (opts.color !== undefined) c = opts.color;
  const furC = new THREE.Color(c);
  const fur = M(c), belly = M(furC.clone().lerp(new THREE.Color(0xf0f0c8), 0.55).getHex());
  const hairC = rnd ? hsl(rnd(), 0.6, 0.55).getHex() : 0xe8b040;
  // bioluminescence: the fun hairdo glows at night, with a dotted line down the spine
  // and a dot above each set of eyes
  const bio = bioKit();
  const glowC = new THREE.Color(hairC).offsetHSL(0, 0.25, 0.12).getHex();
  const hair = bio.reg(M(hairC, { emissive: glowC }), 0.05, 1.3), dark = M(0x1a1410);
  const spotM = bio.mat(glowC, c, 0.35, 0.12, 1.9);
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const body = new THREE.Group(); body.position.y = 0.17; root.add(body);
  // a long ferret body, deep in the haunches
  const TR = [[0.2, 0.012, 0.034, 0.036, 0.036], [0.14, 0.004, 0.052, 0.052, 0.054], [0.04, 0.0, 0.054, 0.054, 0.052], [-0.07, 0.004, 0.057, 0.06, 0.054], [-0.16, 0.0, 0.062, 0.066, 0.06], [-0.22, 0.004, 0.036, 0.042, 0.04]];
  mesh(hull(TR, { rings: 26, seg: 18 }), fur, body);
  mesh(hull(TR.map(([z, y, w, u, d]) => [z * 0.94, y - 0.0065, w * 0.7, u * 0.3, d]), { rings: 18, seg: 14 }), belly, body);
  { const L = []; for (let i = 0; i < 7; i++) { const z = lerp(0.15, -0.16, i / 6); L.push([...on(TR, z, 0, 0.0005), 0.0085 - i * 0.0005, 0.5]); if (i % 2) for (const s of [-1, 1]) L.push([...on(TR, z, s * 0.75, 0.0005), 0.006, 0.5]); } bioMesh(bioDots(L), spotM, body); }
  // kangaroo hind legs: a big haunch, a long foot flat on the ground
  const hinds = [], hu = limb(0.085, 0.052, 0.026, { swell: 0.012, at: 0.25, flat: 0.72 }), hl = limb(0.08, 0.027, 0.0155, { swell: 0.005, at: 0.25 }), hf = paw(0.02, 0.07, 0.026, 3);
  for (const s of [-1, 1]) hinds.push(beastLeg(body, { at: [s * 0.045, 0.0, -0.15], a: 0.085, b: 0.08, up: hu, lo: hl, mat: fur, paw: hf, sole: 0.016, pawZ: 0.042, x: s * 0.062, z: -0.19, off: s > 0 ? 0 : 0.5, offRun: 0, bend: 1, yaw: s * 0.12 }));
  // long squiggly front legs: each a wriggling rope from the shoulder to a small dark hand
  const fronts = [], hand = paw(0.0135, 0.02, 0.014, 3);
  for (const s of [-1, 1]) {
    const l = beastLeg(body, { at: [s * 0.036, -0.02, 0.145], a: 0.1, b: 0.1, paw: hand, matF: dark, sole: 0.008, x: s * 0.058, z: 0.175, off: s > 0 ? 0.25 : 0.75, offRun: 0.5, bend: -1 });
    const rope = new Rope(root, 9, 0.0165, 0.0095, fur); rope.over = 0.011; fronts.push({ l, rope, s, base: new THREE.Vector3(s * 0.034, -0.012, 0.145) });
  }
  const walk = new Walker(root, [...hinds, ...fronts.map(f => f.l)], { stride: 0.26, run: 3.2, duty: 0.6, runDuty: 0.3, lift: 0.05, most: 5, least: 0.12, body });
  // neck and an Arlo-like head: a big rounded bean with a broad, rounded snout
  const neckG = new THREE.Group(); neckG.position.set(0, 0.02, 0.19); body.add(neckG); neckG.rotation.x = 0.55;
  const nch = softChain(neckG, 3, 0.045, 0.042, 0.034, fur, 14);
  const head = new THREE.Group(); nch.end.add(head);
  const hG = new THREE.SphereGeometry(1, 18, 14); {
    // bean shape: wider snout end, smaller cranium
    const p = hG.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); const k = 1 + z * 0.18; p.setXYZ(i, p.getX(i) * k, p.getY(i) * (1 + z * 0.08), z); }
    hG.computeVertexNormals();
  }
  const skull = mesh(hG, fur, head, 0, 0.0, 0.05); skull.scale.set(0.047, 0.05, 0.085);
  const chin = mesh(new THREE.SphereGeometry(1, 12, 8), belly, head, 0, -0.03, 0.08); chin.scale.set(0.043, 0.022, 0.062);
  const jaw = noOut(mesh(new THREE.SphereGeometry(1, 12, 6), dark, head, 0, -0.02, 0.09)); jaw.scale.set(0.0445, 0.0016, 0.052); jaw.userData.noSkin = true;   // the line of its mouth
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.006, 5, 4), dark, head, s * 0.018, 0.012, 0.135);
    // three eyes on each side of the face
    for (let k = 0; k < 3; k++) eye(head, 0.009 - k * 0.0008, s * (0.046 + k * 0.002 - (k === 1 ? 0 : 0.002)), 0.022 + (k === 1 ? 0.01 : 0), 0.075 - k * 0.022);
  }
  bioMesh(bioDots([-1, 1].map(s => [s * 0.044, 0.04, 0.05, s * 0.6, 1, 0.2, 0.0055, 0.5])), spotM, head);
  // the fun hairdo: a swept mohawk with a curl
  const hd = [];
  for (let i = 0; i < 6; i++) for (const s of [-1, 0, 1]) hd.push(placed(hornGeo(0.062 - i * 0.004 - Math.abs(s) * 0.012, 0.0095, -1.2, 6), s * 0.011, 0.042, 0.07 - i * 0.022, -0.3 - i * 0.12, 0, -s * 0.38 + (i % 2 - 0.5) * 0.2));
  hd.push(placed(curlGeo(0.018, 0.006), 0, 0.07, 0.09, 0, Math.PI / 2, 0));
  mesh(merge(hd), hair, head);
  head.rotation.x = -0.55 - 0.1;
  // ferret tail
  const tail = new THREE.Group(); tail.position.set(0, 0.02, -0.2); body.add(tail); tail.rotation.x = -1.9;
  const tc = softChain(tail, 6, 0.045, 0.034, 0.013, fur, 12);
  finish(root, 0.0045);
  bio.glow(0);
  const flash = makeFlash([fur]), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3();
  const a = {
    root, mats: [fur], flash, head, glow: bio.glow, walk,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0;
      const walkW = walk.w, R = walk.runK || 0, ph = walk.ph * TAU;
      // a walk, then hops: both hind legs push together and the body arcs up and over
      body.position.y = 0.158 + R * (0.02 + Math.sin(ph + 0.4) * 0.03) + Math.sin(t * 2) * 0.002 - wind * (1 - atk) * 0.03;
      body.rotation.x = -R * Math.cos(ph + 0.4) * 0.16 + atk * 0.15 - 0.05; body.rotation.z = walkW * (1 - R) * Math.sin(ph) * 0.05;
      body.position.z = atk * 0.08;
      walk.step(dt, sp); body.updateMatrix();
      // the front legs squiggle: a wave runs down each from the shoulder; on the strike they are flung forward
      for (const f of fronts) {
        P0.copy(f.base).applyMatrix4(body.matrix); P3.copy(f.l.now); P3.y += 0.012;
        if (atk > 0) { P1.set(f.s * 0.03, 0.17, 0.42); P3.lerp(P1, atk); f.l.hip.updateMatrix(); }
        const wv = t * (2.2 + walkW * 4) + (f.s > 0 ? 0 : 1.5), am = 0.03 + walkW * 0.008;
        P1.lerpVectors(P0, P3, 0.33); P1.x += f.s * 0.022 + Math.sin(wv) * am; P1.z += 0.045 + Math.cos(wv) * am * 0.6;
        P2.lerpVectors(P0, P3, 0.68); P2.x += f.s * 0.018 - Math.sin(wv) * am; P2.z -= 0.035 + Math.cos(wv) * am * 0.5; P2.y = Math.max(P2.y, P3.y + 0.018);
        f.rope.set(P0, P1, P2, P3);
        if (atk > 0) { f.l.foot.position.set(0, -0.1, 0); }
      }
      nch.joints.forEach((j, i) => { j.rotation.x = Math.sin(t * 1.1 - i) * 0.05 - wind * 0.1 + atk * 0.2; });
      head.rotation.y = Math.sin(t * 0.9) * 0.25 * (1 - walkW);
      tc.joints.forEach((j, i) => { j.rotation.x = (i ? 0.13 : 0) + R * Math.sin(ph - i * 0.6) * 0.08; j.rotation.z = Math.sin(t * 2 - i * 0.8) * 0.16; });
    },
  };
  a.animate(0, {}); return a;
}

/* ================================================================
   UFF — a walking rose-plant
   ================================================================ */
export function buildUff(opts = {}) {
  const rnd = seeded(opts);
  let pc = 0xd8486a;
  if (rnd) pc = hsl([0.97, 0.0, 0.9, 0.12, 0.8][Math.floor(rnd() * 5)] + (rnd() - 0.5) * 0.04, 0.6 + rnd() * 0.3, 0.55 + rnd() * 0.15).getHex();
  if (opts.color !== undefined) pc = opts.color;
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  // bioluminescence: a glowing heart in the bloom, glowing petal edges and thorn tips
  const bio = bioKit();
  const glowC = new THREE.Color(pc).offsetHSL(0.04, 0.2, 0.15).getHex();
  const stalkM = M(0x4f8a3a), leafM = M(0x5aa040), petal = M(pc), petalD = bio.mat(glowC, new THREE.Color(pc).multiplyScalar(0.75).getHex(), 0.2, 0.15, 1.8);
  const thornM = bio.mat(0xff6a8a, 0x8a3a2a, 0.15, 0.05, 1.2), edgeM = bio.mat(glowC, pc, 0.4, 0.1, 2.0);
  leafM.side = THREE.DoubleSide;
  const body = new THREE.Group(); root.add(body);
  // the thorny stalk (a gentle S-curve)
  const sg = new THREE.CylinderGeometry(0.009, 0.014, 0.17, 8, 8); sg.translate(0, 0.085, 0);
  { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + Math.sin(y * 30) * 0.006); } sg.computeVertexNormals(); }
  const stalk = mesh(sg, stalkM, body, 0, 0.03, 0);
  const th = [], thG = hornGeo(0.014, 0.004, 0.6, 4);
  for (let i = 0; i < 9; i++) { const y = 0.025 + i * 0.016, a = i * 2.4; th.push(along(thG, new THREE.Vector3(Math.cos(a) * 0.011, y, Math.sin(a) * 0.011 + Math.sin(y * 30) * 0.006), new THREE.Vector3(Math.cos(a), 0.5, Math.sin(a)))); }
  mesh(merge(th), thornM, stalk);
  // two little leaf feet on short green shanks
  const footLeaf = join([bendGeo(leafGeo(0.05, 0.034), -9), placed(new THREE.CylinderGeometry(0.0009, 0.0018, 0.045, 5), 0, 0.0225, 0.001)]); footLeaf.rotateX(Math.PI / 2); footLeaf.translate(0, 0.003, -0.012);
  const fu = limb(0.021, 0.0068, 0.0048, { seg: 8, rows: 3 }), fl = limb(0.021, 0.0048, 0.0036, { seg: 8, rows: 3 });
  const feet = [-1, 1].map(s => beastLeg(body, { at: [s * 0.006, 0.03, 0], a: 0.021, b: 0.021, up: fu, lo: fl, mat: stalkM, paw: footLeaf, matF: leafM, sole: 0.004, x: s * 0.015, z: 0.002, off: s > 0 ? 0 : 0.5, bend: 1, yaw: s * 0.4 }));
  const walk = new Walker(root, feet, { stride: 0.05, run: 0.7, duty: 0.62, runDuty: 0.4, lift: 0.018, most: 5, least: 0.1, body });
  // long thorny leaf arms, arching out and over
  const armG = bendGeo(new THREE.PlaneGeometry(0.05, 0.15, 4, 12).translate(0, 0.075, 0), 0);
  { const p = armG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / 0.15, w = Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.75)) * 0.95 + 0.05 * (1 - t), x = p.getX(i) * w; p.setX(i, x); p.setZ(i, Math.abs(x) * 0.45); } armG.computeVertexNormals(); bendGeo(armG, 7); }
  const ribG = bendGeo(new THREE.CylinderGeometry(0.0008, 0.0026, 0.146, 6, 10).translate(0, 0.073, -0.001), 7);
  const armTh = join([0.025, 0.05, 0.075, 0.1].flatMap(y => [-1, 1].map(s => { const q = new THREE.Vector3(s * 0.025 * Math.sin(Math.PI * Math.pow(y / 0.15, 0.75)) * 0.93, Math.sin(y * 7) / 7, (1 - Math.cos(y * 7)) / 7 + 0.006); return along(thG, q, new THREE.Vector3(s, 0.35, 0.1), 0.75); })));
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.008, 0.115, 0.0); stalk.add(sh);
    const a = new THREE.Group(); a.rotation.set(0, -s * Math.PI / 2, 0); sh.add(a); mesh(armG, leafM, a); mesh(ribG, stalkM, a); mesh(armTh, thornM, a);
    arms.push({ sh, s });
  }
  // the flower head: a rose bloom over green sepals; no eyes
  const headG = new THREE.Group(); headG.position.set(0, 0.168, Math.sin(0.17 * 30) * 0.006); stalk.add(headG);
  mesh(new THREE.SphereGeometry(0.0135, 12, 8), stalkM, headG, 0, 0.004, 0).scale.set(1, 0.9, 1);   // the hip the petals sit in
  const sep = bendGeo(leafGeo(0.036, 0.018), -22), sepal = join([0, 1, 2, 3, 4].map(i => { const g = placed(sep, 0, 0, 0, 1.25); g.translate(0, 0.004, 0.009); g.rotateY(i / 5 * TAU); return g; }));
  mesh(sepal, stalkM, headG);
  // petals: cupped, each lapped over the next, opening outward ring by ring round a tight heart
  const ptl = [], petalG = (w, h, cup, lean) => { const g = new THREE.PlaneGeometry(1, 1, 6, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, ww = Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.12 + 0.8 * v)))), a = u * w * ww, R0 = cup * (0.45 + 0.55 * Math.sin(v * 1.9)), out = Math.pow(v, 2.2) * lean; p.setXYZ(i, Math.sin(a) * (R0 + out), v * h * (1 - 0.1 * u * u) - out * 0.35, Math.cos(a) * (R0 + out)); } g.computeVertexNormals(); return g; };
  for (const [n, w, h, cup, lean, y, tw] of [[5, 0.98, 0.04, 0.03, 0.02, 0.004, 0], [5, 0.95, 0.044, 0.0225, 0.01, 0.008, 0.6], [4, 1.05, 0.044, 0.0155, 0.0045, 0.013, 0.2], [3, 1.3, 0.042, 0.009, 0.0015, 0.018, 0.9]]) { const g = petalG(w, h, cup, lean); for (let i = 0; i < n; i++) { const q = g.clone(); q.rotateY(i / n * TAU + tw); q.translate(0, y, 0); ptl.push(q); } }
  petal.side = THREE.DoubleSide; mesh(join(ptl), petal, headG);
  { const L = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; L.push([Math.cos(a) * 0.043, 0.036, Math.sin(a) * 0.043, Math.cos(a), 0.6, Math.sin(a), 0.0036, 0.6]); } bioMesh(bioDots(L), edgeM, headG); }
  const bud = mesh(new THREE.SphereGeometry(1, 10, 8), petalD, headG, 0, 0.034, 0); bud.scale.set(0.0085, 0.022, 0.0085);
  finish(root, 0.0028);
  bio.glow(0);
  root.scale.setScalar(opts.scale || 1);
  const flash = makeFlash([stalkM, petal]);
  const a = {
    root, mats: [stalkM, petal], flash, glow: bio.glow, walk,
    animate(dt, st) {
      const sp = st.speed || 0, wind = st.windup || 0, atk = st.attack || 0, t = st.t || 0;
      const walkW = walk.w, ph = walk.ph * TAU;
      // quick little steps on its leaf feet, a relaxed sway
      body.position.y = walkW * Math.abs(Math.sin(ph)) * 0.004; body.rotation.x = body.rotation.z = 0; walk.step(dt, sp);
      stalk.rotation.z = Math.sin(t * 0.9) * 0.06 + walkW * Math.sin(ph) * 0.06;
      stalk.rotation.x = Math.sin(t * 0.7) * 0.03 + walkW * 0.08 - wind * (1 - atk) * 0.15 + atk * 0.2;
      headG.rotation.y = Math.sin(t * 0.4) * 0.4;
      arms.forEach(a => {
        a.sh.rotation.z = -a.s * (1.15 + Math.sin(t * 1.2 + a.s) * 0.1);
        a.sh.rotation.x = walkW * Math.sin(ph + (a.s > 0 ? Math.PI : 0)) * 0.3 - wind * (1 - atk) * 0.8 + atk * 1.4;
      });
    },
  };
  a.animate(0, {}); return a;
}

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Who walks the ruins.
   EIKAR are the acorn people — athletic folk of human proportion,
   a little shorter than a human, with acorn-wood skin (warm tan
   with a fine vertical grain), small dark triangles beneath the
   eyes, and an Aagac (acorn-cap hat) that is part of them, stem
   and all, with a symbol on it naming what kind of Eikar they are.
   Their hands hold their weapons: axe, sword, spear, bow, flask.
   KALO'EIK are rounder, cooler-coloured cousins whose markings
   glow faintly; a DUSKARETH VEL's markings burn void-purple when
   the Duat moves through them.
   PUNKS are the pumpkin-and-vine family; MALSTI PUNKS are the
   fist-sized ones sprouted from Duat Seedlings, already at home
   in the Duat. A MEGLA AAGAC is what a Duat Seedling most often
   grows into — and in Aakalay, one grew from the city's lord.
   ============================================================ */
import * as THREE from 'three';
import { LAND, groundNear } from './gait.js';
import { hull, limb, join } from './forms.js';
import { toon, ramp, glowSprite, outlineAll, addOutline, paint, celAll } from './gfx.js';
import { lerp, clamp, mulberry32 } from './util.js';
import { noSolid } from './solid.js';
import { REAL } from './foliage.js';
import { forgedBit, forgedSword, haftShape, metal, forgedPoint, forgedHammer, forgedScythe, bentBow } from './trove.js';
import { dress } from './assets.js';
import { flesh, realize, fineCape } from './people.js';

const TAU = Math.PI * 2;

/* ---------------- BIOLUMINESCENCE ----------------
   Every living thing on the Mbaru Tatu glows a little. Pattern materials
   come from bioKit(): pale, skin-tinted marks by day that shine at night.
   glow(v) — v = 0 bright day .. 1 full night — sets them all. It touches
   only these materials (never the flash() ones) and allocates nothing. */
export function bioKit() {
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
const _bUP = new THREE.Vector3(0, 1, 0), _bq = new THREE.Quaternion(), _bn = new THREE.Vector3(), _bp = new THREE.Vector3(), _bsc = new THREE.Vector3(), _bm4 = new THREE.Matrix4(), _bS = new THREE.Matrix4();
export function bioDots(list, sx = 1, sy = 1, sz = 1, seg = 6) {
  const unit = new THREE.SphereGeometry(1, seg, Math.max(3, seg - 2)).toNonIndexed();
  const n = unit.attributes.position.count, pos = new Float32Array(n * 3 * list.length), nor = new Float32Array(n * 3 * list.length);
  _bS.makeScale(1 / sx, 1 / sy, 1 / sz);
  list.forEach((e, i) => {
    let r, fl;
    if (e.length >= 6) { _bp.set(e[0], e[1], e[2]); _bn.set(e[3], e[4], e[5]).normalize(); r = e[6] ?? 0.02; fl = e[7] ?? 0.4; }
    else { _bn.set(e[0], e[1], e[2]).normalize(); _bp.set(_bn.x * sx, _bn.y * sy, _bn.z * sz); _bn.set(_bn.x / sx, _bn.y / sy, _bn.z / sz).normalize(); r = e[3]; fl = e[4] ?? 0.4; }
    _bm4.compose(_bp, _bq.setFromUnitVectors(_bUP, _bn), _bsc.set(r, r * fl, r)).premultiply(_bS);
    const g = unit.clone().applyMatrix4(_bm4);
    pos.set(g.attributes.position.array, i * n * 3); nor.set(g.attributes.normal.array, i * n * 3);
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
/* n dots evenly from entry a to entry b (same form), radius r0 → r1 */
export function dotRun(a, b, n, r0, r1 = r0, flat) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0, e = a.map((v, j) => v + (b[j] - v) * t);
    e.push(r0 + (r1 - r0) * t); if (flat !== undefined) e.push(flat); out.push(e);
  }
  return out;
}
export function bioMesh(geo, m, parent, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.noOutline = true; parent.add(o); return o; }

function capTexture(base) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(30,15,5,0.55)'; g.lineWidth = 3;
  for (let y = 0; y < 140; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < 140; x += 14) {
    g.beginPath(); g.arc(x, y, 8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5);
  return t;
}

export function skinTexture(base, repeat = 2) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(${i % 2 ? '255,240,210' : '40,20,5'},0.07)`; g.lineWidth = 2 + (i % 3);
    const x = (i * 37) % 128; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, 40, x - 6, 80, x + 3, 128); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, 1);
  return t;
}

/* a limb segment hanging from y = 0 down to y = -L: rounded at both ends, tapering
   from r0 to r1 with a soft muscle swell of `bulge` centred at fraction `at` —
   organic, so arms and legs read as one drawn line instead of tubes and balls */
const limbCache = new Map();
export function limbGeo(L, r0, r1, bulge = 0, at = 0.35) {
  const key = [L, r0, r1, bulge, at].map(v => v.toFixed(4)).join();
  if (limbCache.has(key)) return limbCache.get(key);
  const pts = [], M = 14, C = 5;
  const rad = t => r0 + (r1 - r0) * t + bulge * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - at) / 0.95 + 0.5)))), 1.6);
  for (let i = 0; i <= C; i++) { const a = (i / C) * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, Math.sin(a) * rad(0)), Math.cos(a) * r0 * 0.96)); }
  for (let i = 1; i < M; i++) { const t = i / M; pts.push(new THREE.Vector2(rad(t), -t * L)); }
  for (let i = 0; i <= C; i++) { const a = (i / C) * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a) * rad(1)), -L - Math.sin(a) * r1 * 0.96)); }
  const g = new THREE.LatheGeometry(pts.reverse(), 20);
  limbCache.set(key, g);
  return g;
}

/* ---- shapes every two-legged body shares: hands with fingers, boots with a sole and a heel, a trunk with a chest and a back ---- */
const shapeCache = new Map(), once = (k, f) => { let g = shapeCache.get(k); if (!g) shapeCache.set(k, g = f()); return g; };
const bean = (x, y, z, a, b, c) => { const g = new THREE.SphereGeometry(1, 10, 7); g.scale(a, b, c); g.translate(x, y, z); return g; };
/* a hand closed on something that runs along y through it: the palm and wrist to +z, four fingers round the front, the thumb over them */
const fistGeo = r => once('fist' + r.toFixed(4), () => {
  const P = [bean(0, 0, r * 0.62, r * 0.78, r * 0.92, r * 0.62), bean(0, r * 0.05, r * 1.0, r * 0.62, r * 0.68, r * 0.5)];
  for (let i = 0; i < 4; i++) { const R = r * (i === 3 ? 0.56 : 0.62), g = new THREE.TorusGeometry(R, r * (i === 3 ? 0.24 : 0.275), 7, 12, 4.7); g.rotateX(Math.PI / 2); g.rotateY(Math.PI / 2 - (Math.PI - 4.7 / 2) + Math.PI); g.translate(0, r * (0.72 - i * 0.48), -r * 0.05); P.push(g); }
  const th = new THREE.CapsuleGeometry(r * 0.24, r * 0.62, 3, 8); th.rotateZ(1.25); th.rotateY(0.35); th.translate(0, r * 0.98, -r * 0.42); P.push(th, bean(0, r * 0.82, r * 0.3, r * 0.4, r * 0.36, r * 0.5));
  return join(P);
});
/* a hand at rest, hanging from the wrist down -y, its palm to -x * s and its thumb to the front */
const openGeo = (r, s) => once('open' + s + r.toFixed(4), () => {
  const P = [bean(0, -r * 0.55, 0, r * 0.42, r * 0.95, r * 0.8), bean(0, r * 0.05, 0, r * 0.5, r * 0.6, r * 0.55)];
  for (let i = 0; i < 4; i++) {
    const z = r * (0.6 - i * 0.4), len = r * [0.8, 0.92, 0.84, 0.62][i], w = r * (i === 3 ? 0.18 : 0.21), y0 = -r * [1.22, 1.32, 1.26, 1.1][i], g = new THREE.CapsuleGeometry(w, len * 0.6, 3, 7), h = new THREE.CapsuleGeometry(w * 0.92, len * 0.6, 3, 7);
    g.translate(0, -len * 0.3, 0); g.rotateZ(-s * 0.28); g.rotateX(-(z / r) * 0.12); g.translate(0, y0, z); h.translate(0, -len * 0.3, 0); h.rotateZ(-s * 0.75); h.translate(-s * len * 0.2, y0 - len * 0.62, z * 1.08); P.push(g, h);
  }
  const t = new THREE.CapsuleGeometry(r * 0.24, r * 0.6, 3, 7); t.translate(0, -r * 0.35, 0); t.rotateX(-0.6); t.rotateZ(-s * 0.35); t.translate(-s * r * 0.1, -r * 0.35, r * 0.55); P.push(t);
  return join(P);
});
/* a boot's foot, the ankle at the middle: a heel, an arch and a toe turned up a little; its sole lies flat at -ah */
const bootGeo = (fl, fh, fw, ah) => once(['boot', fl, fh, fw, ah].join(), () => {
  const h = -(fl * 0.2 + fh * 0.5) * 1.1, t = (fl * 0.8 + fh * 0.5) * 1.25, L = t - h, w = fw * 0.62, at = (u, hw, up, lift = 0) => { const H = up / 2; return [h + L * u, -ah + lift + H, hw, H, H]; };
  const g = hull([at(0.06, w * 0.62, ah * 1.15, 0.004), at(0.2, w * 0.78, ah * 1.5), at(0.36, w * 0.78, ah * 1.42), at(0.52, w * 0.86, ah * 1.02), at(0.72, w * 1.02, ah * 0.78), at(0.88, w * 0.92, ah * 0.62, 0.002), at(0.97, w * 0.58, ah * 0.42, 0.008)], { rings: 18, seg: 16, cap: 0.5, square: 0.78 });
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (y < -ah + 0.012) p.setY(i, Math.max(y, -ah) * 0.35 - ah * 0.65 + (z > t * 0.72 ? (z - t * 0.72) * 0.16 : 0)); } g.computeVertexNormals(); return g;
});
/* the boot's leg, on the shin: it follows the calf, folds over at the top, and closes in on the ankle */
const shaftGeo = (Ls, rs, k = 1, up = 0.52) => once(['shaft', Ls, rs, k, up].join(), () => {
  const P = [[0.0001, -Ls - rs * 0.86], [rs * 0.55, -Ls - rs * 0.7], [rs * 0.92, -Ls - rs * 0.1], [rs * 0.94, -Ls * 0.94], [rs * 1.02, -Ls * 0.84], [rs * 1.16, -Ls * 0.7], [rs * 1.24, -Ls * (up + 0.07)], [rs * 1.36, -Ls * (up + 0.06)], [rs * 1.4, -Ls * (up + 0.02)], [rs * 1.34, -Ls * up], [rs * 1.02, -Ls * (up + 0.01)]];
  return new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r * (r > 0.001 ? k : 1), y)), 16);
});
/* a trunk: rows of [y, half width, front, back], drawn as one smooth skin. trunkAt gives a spot on it (angle 0 the front, a quarter turn +x) */
const TRUNK = [[-0.17, 0.162, 0.108, 0.112], [-0.1, 0.153, 0.103, 0.108], [-0.01, 0.132, 0.09, 0.086], [0.06, 0.122, 0.085, 0.077], [0.15, 0.134, 0.098, 0.084], [0.24, 0.155, 0.111, 0.098], [0.3, 0.17, 0.107, 0.103], [0.345, 0.168, 0.09, 0.095], [0.378, 0.128, 0.072, 0.081], [0.402, 0.074, 0.057, 0.063], [0.42, 0.049, 0.048, 0.052]];
const ROBE = [[-0.2, 0.17, 0.118, 0.12], ...TRUNK.slice(1)];
function trunkRow(R, y, o) {
  const n = R.length - 1; let i = 0; while (i < n - 1 && y > R[i + 1][0]) i++; const A = R[Math.max(0, i - 1)], B = R[i], C = R[i + 1], D = R[Math.min(n, i + 2)], t = clamp((y - B[0]) / (C[0] - B[0]), 0, 1);
  for (let k = 1; k < 4; k++) o[k] = 0.5 * (2 * B[k] + (C[k] - A[k]) * t + (2 * A[k] - 5 * B[k] + 4 * C[k] - D[k]) * t * t + (3 * B[k] - A[k] - 3 * C[k] + D[k]) * t * t * t); return o;
}
const _tr = [0, 0, 0, 0], pw = c => Math.sign(c) * Math.pow(Math.abs(c), 0.86);
export function trunkAt(y, a, lift, out, R = TRUNK) { trunkRow(R, y, _tr); const c = Math.cos(a), n = Math.sin(a); return out.set(pw(n) * (_tr[1] + lift), y, pw(c) * ((c > 0 ? _tr[2] : _tr[3]) + lift)); }
function trunkGeo(R, y0, y1, lift = 0, rows = 26, seg = 26) {
  return once(['trunk', R === ROBE, y0, y1, lift].join(), () => {
    const P = [], U = [], I = [], v = new THREE.Vector3();
    for (let r = 0; r <= rows; r++) for (let i = 0; i <= seg; i++) { trunkAt(lerp(y0, y1, r / rows), i / seg * TAU, lift, v, R); P.push(v.x, v.y, v.z); U.push(i / seg, r / rows); }
    for (let r = 0; r < rows; r++) for (let i = 0; i < seg; i++) { const a = r * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const N = g.attributes.normal; for (let r = 0; r <= rows; r++) { const a = r * (seg + 1), b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
    return g;
  });
}
/* a leather band laid right round the trunk: level (a belt) or slung from one shoulder to the other hip */
function bandGeo(y0, slope, half, thick, lift = 0.002, seg = 40) {
  return once(['band', y0, slope, half, thick, lift].join(), () => {
    const P = [], I = [], v = new THREE.Vector3(), M = 6;
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU; let y = y0; for (let k = 0; k < 7; k++) { trunkAt(clamp(y, -0.15, 0.372), a, lift, v); y = lerp(y, y0 + slope * v.x, 0.6); }
      const wide = half * (1 + 0.45 * Math.abs(slope) * Math.abs(Math.cos(a)));
      for (const [dy, out] of [[-1, 0], [-0.92, 1], [0, 1.12], [0.92, 1], [1, 0], [0, -0.3]]) { trunkAt(clamp(y + dy * wide, -0.16, 0.385), a, lift + out * thick, v); P.push(v.x, v.y, v.z); }
    }
    for (let i = 0; i < seg; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M, c = ((i + 1) % seg) * M + k, d = ((i + 1) % seg) * M + (k + 1) % M; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  });
}
/* a soft bag with rounded corners */
const bagGeo = (x, y, z) => once(['bag', x, y, z].join(), () => { const g = hull([[-z, 0, x * 0.75, y * 0.86], [-z * 0.8, 0, x, y], [0, -y * 0.04, x * 1.12, y * 1.02], [z * 0.8, 0, x, y], [z, 0, x * 0.75, y * 0.86]], { rings: 12, seg: 20, cap: 0.25, square: 0.5 }); return g; });

/* ================================================================
   A small shared humanoid rig: two-bone arms solved toward a grip
   target (so hands really hold things), and stepping legs.
   Every pose vector is in the space of the arm's parent (the torso).
   ================================================================ */
const DOWN = new THREE.Vector3(0, -1, 0);
const _d = new THREE.Vector3(), _b = new THREE.Vector3(), _e = new THREE.Vector3(), _t = new THREE.Vector3(), _f = new THREE.Vector3();
const _u = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

/* a rotation whose +y runs along dir and whose +x faces blade */
export function gripQuat(out, dir, blade) {
  _u.copy(dir); if (_u.lengthSq() < 1e-8) _u.set(0, 1, 0); _u.normalize();
  _x.copy(blade).addScaledVector(_u, -blade.dot(_u));
  if (_x.lengthSq() < 1e-6) { _x.set(_u.y, -_u.x, 0); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); }
  _x.normalize(); _z.crossVectors(_x, _u);
  _m.makeBasis(_x, _u, _z);
  return out.setFromRotationMatrix(_m);
}

/* build an arm hanging from shoulder S of `parent`: upper → fore → grip */
export function rigArm(parent, s, S, o) {
  const L1 = o.L1, L2 = o.L2;
  const upper = new THREE.Group(); upper.position.copy(S); parent.add(upper);
  const um = new THREE.Mesh(limbGeo(L1, o.ru * 1.02, o.rf * 1.02, o.ru * 0.16, 0.32), o.skin); upper.add(um);
  const fore = new THREE.Group(); fore.position.y = -L1; upper.add(fore);
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(o.rf * 0.98, 16, 12), o.skin); elbow.userData.noOutline = true; fore.add(elbow);
  const fl = L2 - o.rh * 0.9;
  const fm = new THREE.Mesh(limbGeo(fl, o.rf * 1.0, o.rf * 0.72, o.rf * 0.2, 0.22), o.skin); fore.add(fm);
  if (o.cuff) {
    const cuff = new THREE.Mesh(once(['cuff', o.rf, fl].join(), () => { const r = o.rf; return new THREE.LatheGeometry([[r * 0.7, -0.86], [r * 0.98, -0.865], [r * 1.02, -0.82], [r * 1.08, -0.6], [r * 1.26, -0.42], [r * 1.34, -0.4], [r * 1.34, -0.36], [r * 0.9, -0.35]].map(([a, y]) => new THREE.Vector2(a, y * fl)), 16); }), o.cuff); fore.add(cuff);
  }
  const grip = new THREE.Group(); grip.position.y = -L2; fore.add(grip);
  // the hand: closed round what it holds, or open and at rest (hold() changes it)
  const fist = new THREE.Mesh(fistGeo(o.rh), o.hand || o.skin); grip.add(fist);
  const wrist = new THREE.Mesh(once('wrist' + o.rf, () => bean(0, 0, 0, o.rf * 0.78, o.rf * 0.95, o.rf * 0.78)), o.hand || o.skin); wrist.position.y = -fl; wrist.userData.noOutline = true; fore.add(wrist);
  const rest = new THREE.Mesh(openGeo(o.rh, s), o.hand || o.skin); rest.position.y = -L2 + o.rh * 0.75; rest.visible = false; fore.add(rest);
  return { s, S: S.clone(), L1, L2, upper, fore, grip, fist, rest, hold(on) { fist.visible = on; rest.visible = !on; }, pole: new THREE.Vector3(s * 0.75, -0.45, -0.6) };
}

/* solve the arm so its grip sits at T with the held thing along dir (its +x toward blade) */
export function poseArm(arm, T, dir, blade) {
  const L1 = arm.L1, L2 = arm.L2;
  _d.subVectors(T, arm.S); let d = _d.length();
  if (d < 1e-4) { _d.set(0, -1, 0); d = 1e-4; } else _d.divideScalar(d);
  d = clamp(d, Math.abs(L1 - L2) + 0.03, L1 + L2 - 0.002);
  const ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  _b.copy(arm.pole).addScaledVector(_d, -arm.pole.dot(_d));
  if (_b.lengthSq() < 1e-6) _b.set(0, 0, -1); _b.normalize();
  _e.copy(arm.S).addScaledVector(_d, ca * L1).addScaledVector(_b, sa * L1);
  _t.copy(arm.S).addScaledVector(_d, d);
  _f.subVectors(_e, arm.S).normalize();
  arm.upper.quaternion.setFromUnitVectors(DOWN, _f);
  _f.subVectors(_t, _e).normalize();
  _q.setFromUnitVectors(DOWN, _f);
  arm.fore.quaternion.copy(arm.upper.quaternion).invert().multiply(_q);
  gripQuat(_q2, dir, blade);
  arm.grip.quaternion.copy(_q).invert().multiply(_q2);
  if (arm.fist) { _f.set(0, 1, 0).applyQuaternion(_q2.copy(arm.grip.quaternion).invert()); const l = Math.hypot(_f.x, _f.z); if (l > 0.25) arm.fist.rotation.y = Math.atan2(_f.x, _f.z); }   // the wrist to the forearm, however the thing in it is turned
}

/* a leg from the hip: thigh → knee → ankle with a boot */
export function rigLeg(parent, s, hip, o) {
  const thigh = new THREE.Group(); thigh.position.copy(hip); parent.add(thigh);
  const tm = new THREE.Mesh(limbGeo(o.Lt, o.rt * 1.04, o.rs * 1.08, o.rt * 0.12, 0.28), o.leg); thigh.add(tm);
  const knee = new THREE.Group(); knee.position.y = -o.Lt; thigh.add(knee);
  const sm = new THREE.Mesh(limbGeo(o.Ls, o.rs * 1.04, o.rs * 0.74, o.rs * 0.22, 0.26), o.shin || o.leg); knee.add(sm);
  const ankle = new THREE.Group(); ankle.position.y = -o.Ls; knee.add(ankle);
  if (o.bootTop) knee.add(new THREE.Mesh(shaftGeo(o.Ls, o.rs), o.boot));
  ankle.add(new THREE.Mesh(bootGeo(o.foot, o.fh, o.fw, o.ah), o.boot));
  return { s, thigh, knee, ankle, Lt: o.Lt, Ls: o.Ls, ah: o.ah, hip: hip.clone() };
}

/* the dark a body leaves on the ground right under it: a soft round shade at the feet, which is what makes a
   figure stand ON the ground and not float over it (the sun's own shadow falls where the sun puts it) */
let SHADE_TEX = null;
export function footShade(r = 0.42) {
  if (!SHADE_TEX) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    SHADE_TEX = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: SHADE_TEX, color: 0x1a1430, transparent: true, opacity: 0.8, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.y = 0.03; m.renderOrder = 2; m.userData.noOutline = true; m.name = 'shade';
  return noSolid(m);
}

/* ---------------- LEGS THAT STAND ON THE GROUND ----------------
   A leg is solved from where its foot is, not swung from the hip: poseLeg() puts the ankle on a point
   (in the space of the leg's parent, the pelvis), bends the knee forward, and keeps the sole level
   however the pelvis above it tips, drops or turns. So a crouch is just a lower pelvis, a lean is a
   tilted one, and a planted foot stays planted. */
const _lq = new THREE.Quaternion(), _lq2 = new THREE.Quaternion(), _lk = new THREE.Quaternion(), _le = new THREE.Euler(0, 0, 0, 'YXZ');
const _lX = new THREE.Vector3(), _lY = new THREE.Vector3(), _lZ = new THREE.Vector3(), _lp = new THREE.Vector3(), _XA = new THREE.Vector3(1, 0, 0);
export function poseLeg(L, T, pitch = 0, splay = 0, poleX = 0.12) {
  const Lt = L.Lt, Ls = L.Ls;
  _d.subVectors(T, L.thigh.position); let d = _d.length();
  if (d < 1e-4) { _d.set(0, -1, 0); d = 1e-4; } else _d.divideScalar(d);
  d = clamp(d, Math.abs(Lt - Ls) + 0.04, (Lt + Ls) * 0.998);
  _lp.set(L.s * poleX, 0.18, 1);                                        // the knee goes forward, and a little out
  _b.copy(_lp).addScaledVector(_d, -_lp.dot(_d));
  if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); _b.normalize();
  const ca = clamp((Lt * Lt + d * d - Ls * Ls) / (2 * Lt * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  _lY.copy(_d).multiplyScalar(-ca).addScaledVector(_b, -sa);            // up the thigh
  _lX.crossVectors(_b, _d).normalize();                                 // the knee's hinge
  _lZ.crossVectors(_lX, _lY);
  _m.makeBasis(_lX, _lY, _lZ);
  L.thigh.quaternion.setFromRotationMatrix(_m);
  const flex = Math.PI - Math.acos(clamp((Lt * Lt + Ls * Ls - d * d) / (2 * Lt * Ls), -1, 1));
  L.knee.rotation.set(flex, 0, 0);
  // the sole: level with the ground (the parent's), tipped toe-down by pitch, turned out by splay
  _lq.setFromEuler(_le.set(pitch, splay, 0));
  _lk.setFromAxisAngle(_XA, flex);
  _lq2.copy(L.thigh.quaternion).multiply(_lk).invert();
  L.ankle.quaternion.copy(_lq2.multiply(_lq));
}

/* how a body of this size walks and runs: strides a second, and how much of each stride a foot is down */
const ramp3 = (v, pts) => { for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], clamp((v - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), 0, 1)); return pts[pts.length - 1][1]; };
export const cadence = v => ramp3(v, [[0, 1.2], [1.4, 1.75], [2.4, 2.15], [4, 2.5], [7, 3.0], [11.5, 3.55], [20, 4]]);
export const dutyOf = v => ramp3(v, [[0, 0.64], [2.4, 0.62], [4, 0.5], [7, 0.37], [11.5, 0.3]]);

/* where one foot is in its stride. ph 0..1 (0 = it lands), duty = the part of the stride it is down, SL = how far
   the ground slides by under it while it is, H = how high it is carried, runK 0 walk .. 1 run.
   foot: { h (the ankle over the sole), f, b (from the ankle to the ball of the foot and to the heel) }. What touches the
   ground stays where it is: he lands on the heel, comes down flat, and goes up and over the ball of the foot.
   out: { z (ahead of the hip), y (ankle above the ground, less its rest height), pitch } */
const FOOT = { h: 0.06, f: 0.075, b: 0.045 };
/* the ankle of a foot tipped by `pitch`, with its ball (or its heel) still on its spot: moves it this far on and up */
function rollFoot(pitch, F, out) { const c = 1 - Math.cos(pitch), n = Math.sin(pitch); out.z += n > 0 ? F.f * c + F.h * n : -(F.b * c - F.h * n); out.y += (n > 0 ? F.f * n : -F.b * n) - F.h * c; }
export function footPath(ph, duty, SL, H, runK, out, F = FOOT) {
  const offP = 0.62 + 0.42 * runK;                                      // the heel is this far up as the toe leaves
  if (ph < duty) {
    const u = ph / duty;
    out.z = SL * (0.5 - u);
    const hs = u < 0.14 ? -(0.3 - 0.12 * runK) * (1 - u / 0.14) : 0;    // lands on the heel, toes up
    const off = u > 0.56 ? Math.pow((u - 0.56) / 0.44, 1.6) * offP : 0; // rolls up onto the toe
    out.pitch = hs + off;
    out.y = 0; rollFoot(out.pitch, F, out);
  } else {
    const q = (ph - duty) / (1 - duty), e = q * q * (3 - 2 * q);
    out.z = SL * (-0.5 + e); out.y = 0;
    out.pitch = lerp(offP + runK * 0.35 * Math.sin(Math.PI * q), -(0.3 - 0.12 * runK), Math.min(1, e * 1.15));
    rollFoot(out.pitch, F, out);
    out.y += H * Math.sin(Math.PI * Math.pow(q, 0.82));
  }
  return out;
}
const _fp = { z: 0, y: 0, pitch: 0 }, _lt = new THREE.Vector3();

/* the lie of the ground under a foot: how far it is over (or under) the ground the walker stands on, and its slope, told in
   the walker's own size. (x, z) is where the foot is from the walker's middle; O keeps what was found from frame to frame */
const _gr = new THREE.Vector3();
export function underfoot(root, x, z, O, dt, yaw = 0) {
  if (!LAND.height) { O.y = O.tip = 0; return O; }
  const e = root.matrixWorld.elements, s = Math.hypot(e[4], e[5], e[6]) || 1, y0 = e[13], at = (a, b) => (groundNear(e[0] * a + e[8] * b + e[12], e[2] * a + e[10] * b + e[14], y0, 0.45 * s) - y0) / s;
  const g = at(x, z), sn = Math.sin(yaw) * 0.09, cs = Math.cos(yaw) * 0.09, g1 = at(x + sn, z + cs), g0 = at(x - sn * 0.6, z - cs * 0.6), k = O.has ? 1 - Math.exp(-30 * dt) : 1;
  const steep = Math.atan2(g1 - g0, 0.144), far = O.has === 1 ? 5 * dt : 9; O.has = 1; O.y = (O.y || 0) + clamp(g - (O.y || 0), -far, far); O.tip = lerp(O.tip || 0, Math.abs(steep) < 0.75 ? steep : 0, k); return O;
}
/* walk a simpler rig's legs at the speed it really goes: feet that are down stay down, on slopes and steps as well.
   W: { cyc, v } is kept by the caller; gives back { phase (radians), k (0 standing .. 1 a run), on }. The caller has set the pelvis's place first */
export function walkLegs(W, legs, root, spd, air, dt, F = FOOT) {
  const L0 = legs[0], reach = L0.Lt + L0.Ls, body = L0.thigh.parent, size = reach / 0.7; root.updateMatrixWorld(); const e = root.matrixWorld.elements, scale = Math.hypot(e[4], e[5], e[6]) || 1;
  W.v = lerp(W.v || 0, air ? 0 : spd / scale, 1 - Math.exp(-14 * dt)); W.on = lerp(W.on || 0, spd > 0.25 && !air ? 1 : 0, 1 - Math.exp(-10 * dt)); W.air = lerp(W.air || 0, air ? 1 : 0, 1 - Math.exp(-14 * dt));
  const v = W.v, vv = v / Math.sqrt(size), duty = dutyOf(vv), fq = Math.max(cadence(vv) / Math.sqrt(size), v * duty / (reach * 1.28)), runK = clamp((vv - 3) / 3.6, 0, 1), on = W.on; W.cyc = ((W.cyc || 0) + dt * fq * on) % 1;
  const SL = Math.min(v * duty / fq, reach * 1.28), half = SL * 0.35, drop = Math.max(0, reach * 0.992 - Math.sqrt(Math.max(0.09 * reach * reach, reach * reach * 0.97 - half * half))) * on;
  const phase = W.cyc * TAU; body.position.y += -drop + Math.max(-0.12, Math.min(0, W.g0 || 0, W.g1 || 0)) - (0.013 + 0.024 * runK) * size * Math.cos(2 * phase - runK * duty * TAU) * on;
  legs.forEach((L, i) => {
    const O = W['o' + i] || (W['o' + i] = {}), hx = L.thigh.position.x;
    footPath((W.cyc + (i ? 0.5 : 0)) % 1, duty, SL, (0.045 + 0.2 * runK) * size, runK, _fp, F);
    let x = hx * lerp(1.2, lerp(1.05, 0.55, runK), on), z = lerp(i ? -0.02 : 0.02, _fp.z + 0.02, on), y = L.ah + _fp.y * on, pitch = _fp.pitch * on;
    underfoot(root, x, z, O, dt); W['g' + i] = O.y; y += O.y; pitch -= O.tip * (_fp.y > 0.03 ? 0.4 : 1);
    if (W.air > 0.001) { y = lerp(y, body.position.y + L.thigh.position.y - reach * (i ? 0.72 : 0.86), W.air); z = lerp(z, i ? 0.2 : -0.14, W.air); pitch = lerp(pitch, 0.5, W.air); }
    _lt.set(x - body.position.x, y - body.position.y, z - body.position.z); poseLeg(L, _lt, pitch, L.s * 0.15 * (1 - on));
  });
  W.phase = phase; W.k = clamp(v / 5 / size, 0, 1.2) * on; W.runK = runK; return W;
}

/* a marking painted on a skin: not a thing stuck on, just the skin a different colour. pts run along it, nrm is the
   skin's outward normal at each, w its half-width — all on the true, round surface (the film look rebuilds round skins
   finer when it first draws them, so the coarse mesh is no guide to where the skin will be). With onto { parent,
   targets } each corner takes the skin mesh's own texture place, so the grain runs straight through the marking. */
const _ray = new THREE.Raycaster(), _ro = new THREE.Vector3(), _rd = new THREE.Vector3(), _rv = new THREE.Vector3();
function stripe(pts, nrm, w, mat, onto) {
  const pos = [], uv = [], idx = [], t = new THREE.Vector3(), sd = new THREE.Vector3();
  if (onto) onto.parent.updateWorldMatrix(true, false);
  const lay = (v, n) => {
    if (onto) {
      _ro.copy(v).addScaledVector(n, 0.03); onto.parent.localToWorld(_ro);
      _rd.copy(n).transformDirection(onto.parent.matrixWorld).negate();
      _ray.set(_ro, _rd); _ray.far = 0.07;
      for (const tg of onto.targets) tg.updateWorldMatrix(true, false);
      const hit = _ray.intersectObjects(onto.targets, false)[0];
      if (hit) { pos.push(v.x, v.y, v.z); uv.push(hit.uv ? hit.uv.x : 0, hit.uv ? hit.uv.y : 0); return; }
    }
    pos.push(v.x, v.y, v.z); uv.push(0, 0);
  };
  for (let i = 0; i < pts.length; i++) {
    t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
    sd.crossVectors(nrm[i], t).normalize().multiplyScalar(w[i]);
    lay(_rv.copy(pts[i]).add(sd).clone(), nrm[i]); lay(pts[i].clone().sub(sd), nrm[i]);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.userData.noOutline = true;
  if (onto) onto.parent.add(m);
  return m;
}
/* a smooth run through control points, sampled n times, each sample put near the skin by onSkin(p) → { p, n } */
function stripeAlong(ctrl, n, onSkin, width, mat, onto) {
  const c = new THREE.CatmullRomCurve3(ctrl), pts = [], nrm = [], w = [];
  for (let i = 0; i <= n; i++) { const f = i / n, q = onSkin(c.getPoint(f)); pts.push(q.p); nrm.push(q.n); w.push(width(f)); }
  return stripe(pts, nrm, w, mat, onto);
}

/* ---------------- weapons (grip at the origin, along +y) ---------------- */
const WOODEN = c => toon(c, { vertexColors: true });
function makeAxe() {
  const g = new THREE.Group();
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.023, 0.86, 7), toon(0x4a2a18)); haft.position.y = 0.23; g.add(haft);
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.12, 7), toon(0x2a1a10)); wrap.position.y = -0.04; g.add(wrap);
  if (REAL.on) {
    haft.geometry = haftShape(0.86, 0.022, 0.018); haft.material = WOODEN(0x5a3620);
    wrap.geometry = new THREE.TorusGeometry(0.0235, 0.0052, 5, 12).rotateX(Math.PI / 2); wrap.scale.set(1.08, 1, 0.95); wrap.position.y = -0.1;
    for (let i = 1; i < 14; i++) { const w = wrap.clone(); w.position.y = -0.1 + i * 0.0098; w.rotation.z = 0.1; g.add(w); }   // the grip, bound in cord
    const blade = new THREE.Mesh(forgedBit(0.25, 0.2, 0.021), metal(new THREE.MeshToonMaterial({ color: 0x4a3f5c, emissive: 0x6a2cff, emissiveIntensity: 0.25, gradientMap: ramp(), vertexColors: true }), true)); blade.position.set(0.008, 0.56, 0); g.add(blade);
    const dark = metal(toon(0x5a5064)), eye = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.029, 0.14, 12), dark); eye.position.y = 0.56; g.add(eye);
    for (const y of [0.492, 0.628]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14), metal(toon(0xc09040))); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.13, 6), dark); spike.rotation.z = Math.PI / 2 + 0.12; spike.position.set(-0.085, 0.555, 0); spike.scale.z = 0.7; g.add(spike);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 8), dark); top.position.y = 0.675; g.add(top);
    const edge = glowSprite(0xb07aff, 0.4, 0.28); edge.position.set(0.22, 0.56, 0); g.add(edge);
    g.userData.glow = edge; g.userData.blade = blade; g.userData.len = 0.66; g.userData.butt = -0.19;
    return g;
  }
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.07); shape.quadraticCurveTo(0.14, 0.12, 0.25, 0.21); shape.quadraticCurveTo(0.2, 0, 0.25, -0.2);
  shape.quadraticCurveTo(0.14, -0.12, 0, -0.07); shape.lineTo(0, 0.07);
  const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
  bg.translate(0, 0, -0.012);
  const blade = new THREE.Mesh(bg, new THREE.MeshToonMaterial({ color: 0x3a3048, emissive: 0x6a2cff, emissiveIntensity: 0.25, gradientMap: ramp() }));
  blade.position.set(0.012, 0.56, 0);
  g.add(blade);
  const edge = glowSprite(0xb07aff, 0.4, 0.6); edge.position.set(0.24, 0.56, 0); g.add(edge);
  const back = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 4), toon(0x2a2236)); back.rotation.z = Math.PI / 2; back.position.set(-0.07, 0.56, 0); g.add(back);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), toon(0x2a2236)); cap.position.y = 0.66; g.add(cap);
  g.userData.glow = edge; g.userData.blade = blade; g.userData.len = 0.66; g.userData.butt = -0.19;
  return g;
}

/* cord bound round a haft from y0 to y1 */
function bound(g, r, y0, y1, col = 0x2a1a10) { const n = Math.round((y1 - y0) / 0.0105), geo = new THREE.TorusGeometry(r, 0.0052, 5, 12).rotateX(Math.PI / 2), mat = toon(col); for (let i = 0; i <= n; i++) { const w = new THREE.Mesh(geo, mat); w.position.y = y0 + (y1 - y0) * i / n; w.rotation.z = 0.1; w.scale.set(1.08, 1, 0.95); g.add(w); } }
/* a spearhead of blue stygian, or of steel */
const spearHead = (L, w, sock, blue) => new THREE.Mesh(forgedPoint(L, w, 0.013, sock), blue ? metal(new THREE.MeshToonMaterial({ color: 0x5f90a8, emissive: 0x2a9ad0, emissiveIntensity: 0.16, gradientMap: ramp(), vertexColors: true }), true) : metal(new THREE.MeshToonMaterial({ color: 0xc4c8d0, gradientMap: ramp(), vertexColors: true })));
function makeSpear() {
  const g = new THREE.Group();
  if (REAL.on) {
    g.add(rod(0.016, 0.02, 1.72, 0.31, 0x6a4a2a)); const tip = spearHead(0.31, 0.044, 0.022, true); tip.position.y = 1.125; g.add(tip);
    bound(g, 0.019, 1.065, 1.12, 0xb09050); bound(g, 0.0215, -0.09, 0.1);
    const butt = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 10), metal(toon(0x5a5064))); butt.rotation.x = Math.PI; butt.position.y = -0.57; g.add(butt);
    const gl = glowSprite(0x6ad0ff, 0.35, 0.35); gl.position.y = 1.28; g.add(gl);
    g.userData.glow = gl; g.userData.blade = tip; g.userData.len = 1.36; g.userData.butt = -0.55; return g;
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.72, 6), toon(0x6a4a2a)); shaft.position.y = 0.31; g.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 4), new THREE.MeshToonMaterial({ color: 0x9fd8ee, emissive: 0x2a9ad0, emissiveIntensity: 0.6, gradientMap: ramp() }));
  tip.position.y = 1.27; tip.scale.z = 0.45; g.add(tip);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.01, 4, 10), toon(0xe0c070)); tie.rotation.x = Math.PI / 2; tie.position.y = 1.14; g.add(tie);
  const gl = glowSprite(0x6ad0ff, 0.35, 0.7); gl.position.y = 1.3; g.add(gl);
  g.userData.glow = gl; g.userData.blade = tip; g.userData.len = 1.36; g.userData.butt = -0.55;
  return g;
}

function makeSword(short, len) {
  const g = new THREE.Group();
  const L = len || (short ? 0.42 : 0.62);
  const sh = new THREE.Shape();
  sh.moveTo(-0.022, 0); sh.lineTo(-0.026, L * 0.55); sh.quadraticCurveTo(-0.03, L * 0.8, 0, L); sh.quadraticCurveTo(0.03, L * 0.8, 0.026, L * 0.55); sh.lineTo(0.022, 0); sh.lineTo(-0.022, 0);
  const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
  bg.translate(0, 0, -0.004);
  // the flat of the blade faces z, the edges face ±x
  bg.rotateY(Math.PI / 2);
  const blade = new THREE.Mesh(REAL.on ? forgedSword(L) : bg, new THREE.MeshToonMaterial({ color: short ? 0xb8d0e0 : 0xc8ccd4, emissive: short ? 0x3a8ab8 : 0x000000, emissiveIntensity: short ? (REAL.on ? 0.12 : 0.35) : 0, gradientMap: ramp(), vertexColors: REAL.on }));
  if (REAL.on) metal(blade.material);
  blade.position.y = 0.09; g.add(blade);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.14), shiny(toon(short ? 0xc8a050 : 0x8a6a3a))); guard.position.y = 0.075; g.add(guard);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.13, 6), toon(0x3a2416)); hilt.position.y = 0.0; g.add(hilt);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), shiny(toon(short ? 0xc8a050 : 0x8a6a3a))); pommel.position.y = -0.075; g.add(pommel);
  const gl = glowSprite(short ? 0x9adfff : 0xffffff, 0.3, 0.5); gl.position.y = 0.09 + L * 0.7; g.add(gl);
  g.userData.glow = gl; g.userData.blade = blade; g.userData.len = 0.09 + L; g.userData.butt = -0.08;
  return g;
}

function makeBow() {
  const g = new THREE.Group();
  const R = 0.5, arc = 0.88;
  const lg = new THREE.TorusGeometry(R, 0.013, 4, 16, arc * 2); lg.rotateZ(-arc); lg.translate(-R, 0, 0); lg.rotateY(-Math.PI / 2);
  const ey = R * Math.sin(arc), ez = -(R - R * Math.cos(arc));
  const limbs = new THREE.Mesh(REAL.on ? bentBow(ey, ez) : lg, REAL.on ? WOODEN(0x7a4a24) : toon(0x6a4422)); g.add(limbs);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, ey * 2, 3), new THREE.MeshBasicMaterial({ color: 0xe8e0c8 }));
  string.position.z = ez; string.userData.noOutline = true; g.add(string);
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 6), toon(0x2a3a4a)); if (REAL.on) { bound(g, 0.0195, -0.055, 0.055, 0x3a2a1c); for (const s of [-1, 1]) bound(g, 0.0125, s * 0.27 - 0.012, s * 0.27 + 0.012, 0xb09050); } else g.add(wrap);
  g.userData.len = ey; g.userData.butt = -ey; g.userData.string = string;
  return g;
}

function makeFlask(col = 0xffa040) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), new THREE.MeshToonMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, gradientMap: ramp() }));
  glass.position.y = 0.035; g.add(glass);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.045, 6), toon(0xd8e0e0)); neck.position.y = 0.08; g.add(neck);
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.018, 6), toon(0x7a5232)); cork.position.y = 0.108; g.add(cork);
  g.userData.len = 0.11; g.userData.butt = 0;
  return g;
}

function makeArrow() {
  const g = new THREE.Group();
  if (REAL.on) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.62, 8), toon(0xb8935e)); sh.position.y = 0.31; g.add(sh);
    const tip = spearHead(0.075, 0.012, 0.006, false); tip.position.y = 0.605; g.add(tip);
    const vane = new THREE.Shape(); vane.moveTo(0, 0); vane.lineTo(0.017, 0.006); vane.lineTo(0.019, 0.05); vane.lineTo(0, 0.095); const vg = new THREE.ShapeGeometry(vane), vm = toon(0xe8e0d0, { side: THREE.DoubleSide }), vr = toon(0xa03a2a, { side: THREE.DoubleSide });
    for (let k = 0; k < 3; k++) { const v = new THREE.Mesh(vg, k ? vm : vr); v.position.y = 0.015; v.rotation.y = k * 2.094; v.userData.noOutline = true; g.add(v); }   // three feathers, one red: the one that stands away from the string
    return g;
  }
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.62, 4), toon(0xc8a878)); sh.position.y = 0.31; g.add(sh);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 4), toon(0x8ab8d0)); tip.position.y = 0.64; g.add(tip);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.003), toon(0xe8e0d0)); fl.position.y = 0.04; g.add(fl);
  return g;
}

/* ---- the rest of the armoury (grip at the origin, along +y; +x toward the edge) ---- */
const shiny = m => REAL.on ? metal(m) : m;
const steel = (c = 0xc8ccd4) => shiny(new THREE.MeshToonMaterial({ color: c, emissive: 0x000000, emissiveIntensity: 0, gradientMap: ramp() }));
const rod = (r0, r1, L, y, col) => { const m = REAL.on ? new THREE.Mesh(haftShape(L, r1, r0), WOODEN(col)) : new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, L, 7), toon(col)); m.position.y = y; return m; };
function axeBit(w, h, mat) {   // one crescent bit, edge toward +x
  if (REAL.on) { const m = mat.clone(); m.vertexColors = true; metal(m); m.color.multiplyScalar(0.62); return new THREE.Mesh(forgedBit(w, h, 0.02), m); }
  const sh = new THREE.Shape();
  sh.moveTo(0, h * 0.3); sh.quadraticCurveTo(w * 0.55, h * 0.5, w, h); sh.quadraticCurveTo(w * 0.8, 0, w, -h); sh.quadraticCurveTo(w * 0.55, -h * 0.5, 0, -h * 0.3); sh.lineTo(0, h * 0.3);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }); g.translate(0, 0, -0.013);
  return new THREE.Mesh(g, mat);
}
function makeBattleAxe() {
  const g = new THREE.Group(), mat = steel(0x8a8c96);
  g.add(rod(0.021, 0.025, 1.18, 0.33, 0x4a2a18));
  const a = axeBit(0.3, 0.26, mat); a.position.set(0.02, 0.8, 0); g.add(a);
  const b = axeBit(0.24, 0.2, mat); b.rotation.y = Math.PI; b.position.set(-0.02, 0.8, 0); g.add(b);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 5), toon(0x2a2236)); cap.position.y = 0.97; g.add(cap);
  g.userData.blade = a; g.userData.len = 1.0; g.userData.butt = -0.26;
  return g;
}
function makeHammer() {
  const g = new THREE.Group();
  g.add(rod(0.02, 0.024, 1.06, 0.28, 0x5a3a22));
  if (REAL.on) {
    const m = steel(0x7c7e88); m.vertexColors = true; const head = new THREE.Mesh(forgedHammer(0.38, 0.2), m); head.position.y = 0.8; g.add(head);
    for (const y of [0.72, 0.88]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 14), shiny(toon(0xb08840))); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 10), steel(0x7c7e88)); top.position.y = 0.92; g.add(top); bound(g, 0.026, -0.12, 0.1);
    g.userData.blade = head; g.userData.len = 0.9; g.userData.butt = -0.24; return g;
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.16), steel(0x6a6c74)); head.position.y = 0.8; g.add(head);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.19, 0.19), toon(0x3a3a42)); face.position.set(0.18, 0.8, 0); g.add(face);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.18), toon(0x8a5a2a)); band.position.y = 0.8; g.add(band);
  g.userData.blade = head; g.userData.len = 0.9; g.userData.butt = -0.24;
  return g;
}
function makeHatchet() {
  const g = new THREE.Group(), mat = steel(0x9a9ca6);
  g.add(rod(0.014, 0.017, 0.46, 0.12, 0x6a4422));
  const a = axeBit(0.15, 0.11, mat); a.position.set(0.008, 0.3, 0); g.add(a);
  g.userData.blade = a; g.userData.len = 0.36; g.userData.butt = -0.1;
  return g;
}
function makeShield(r, buckler) {   // the face looks along +x (posed forward when it guards)
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.96, buckler ? 0.03 : 0.04, buckler ? 14 : 18), paint(toon(buckler ? 0x6a4a2a : 0x7a3a2a), 'wood'));
  disc.rotation.z = Math.PI / 2; disc.position.x = 0.05; g.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 4, buckler ? 14 : 18), steel(0x8a8c96)); rim.rotation.y = Math.PI / 2; rim.position.x = 0.06; g.add(rim);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), steel(0xb8bcc6)); boss.rotation.z = -Math.PI / 2; boss.position.x = 0.075; g.add(boss);
  if (!buckler) for (const a of [0, Math.PI / 2]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.01, r * 1.9, 0.03), steel(0x8a8c96)); st.rotation.x = a; st.position.x = 0.072; g.add(st); }
  if (REAL.on) { const rv = new THREE.SphereGeometry(buckler ? 0.007 : 0.009, 8, 6), rm = steel(0xc0c4cc), n = buckler ? 10 : 16; for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * Math.PI * 2, q = new THREE.Mesh(rv, rm); q.position.set(0.073, Math.sin(a) * r * 0.95, Math.cos(a) * r * 0.95); g.add(q); } }
  g.userData.blade = boss; g.userData.shield = true;
  return g;
}
function makeLance() {
  const g = new THREE.Group(), tipM = steel(0xd8dce4);
  g.add(rod(0.018, 0.03, 2.3, 0.7, 0x7a5a32));
  const vamp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 10, 1, true), steel(0x9a9ca6)); vamp.position.y = 0.2; vamp.material.side = THREE.DoubleSide; g.add(vamp);
  const tip = REAL.on ? spearHead(0.4, 0.034, 0.021, false) : new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.3, 5), tipM); tip.position.y = REAL.on ? 1.8 : 1.98; g.add(tip); if (REAL.on) bound(g, 0.031, -0.12, 0.08);
  const pen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshToonMaterial({ color: 0xc83a2a, side: THREE.DoubleSide, gradientMap: ramp() })); pen.position.set(0, 1.72, 0.09); pen.rotation.y = Math.PI / 2; pen.userData.noOutline = true; g.add(pen);
  g.userData.blade = tip; g.userData.len = 2.1; g.userData.butt = -0.45;
  return g;
}
function makeDoubleSpear() {
  const g = new THREE.Group(), tipM = new THREE.MeshToonMaterial({ color: 0x9fd8ee, emissive: 0x2a9ad0, emissiveIntensity: 0.4, gradientMap: ramp() });
  g.add(rod(0.017, 0.017, 1.8, 0, 0x6a4a2a));
  for (const sd of [1, -1]) {
    const tip = REAL.on ? spearHead(0.3, 0.044, 0.022, true) : new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 4), tipM); if (!REAL.on) tip.scale.z = 0.45; tip.position.y = sd * (REAL.on ? 0.86 : 1.0); if (sd < 0) tip.rotation.z = Math.PI; g.add(tip);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.009, 4, 10), toon(0xe0c070)); tie.rotation.x = Math.PI / 2; tie.position.y = sd * 0.86; g.add(tie);
  }
  if (REAL.on) bound(g, 0.02, -0.15, 0.15); else g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 7), toon(0x2a1a10)));
  g.userData.blade = g.children[1]; g.userData.len = 1.1; g.userData.butt = -1.1;
  return g;
}
function makeDoubleSword() {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 7), toon(0x3a2416)); g.add(hilt);
  let first = null;
  for (const sd of [1, -1]) {
    const b = makeSword(false, 0.66); b.position.y = sd * 0.25; if (sd < 0) b.rotation.z = Math.PI; b.remove(b.children[2]); b.remove(b.children[2]);   // (no grip or pommel of its own)
    if (b.userData.glow) b.remove(b.userData.glow);
    g.add(b); if (!first) first = b.userData.blade;
  }
  g.userData.blade = first; g.userData.len = 1.0; g.userData.butt = -1.0;
  return g;
}
function makeStaff() {
  const g = new THREE.Group();
  g.add(rod(0.02, 0.02, 1.8, 0.1, 0x6a4a2a));
  for (const y of [1.0, -0.8]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.1, 7), steel(0x7a7c84)); c.position.y = y; g.add(c); }
  const gl = glowSprite(0xbfeaff, 0.3, 0.4); gl.position.y = 1.02; g.add(gl);
  g.userData.glow = gl; g.userData.blade = g.children[1]; g.userData.len = 1.0; g.userData.butt = -0.8;
  return g;
}
function makeScythe() {
  const g = new THREE.Group();
  g.add(rod(0.018, 0.022, 1.7, 0.45, 0x5a3a22));
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.04); sh.quadraticCurveTo(0.42, 0.12, 0.72, -0.18); sh.quadraticCurveTo(0.4, -0.02, 0, -0.04); sh.lineTo(0, 0.04);
  const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 }); bg.translate(0, 0, -0.006);
  const blade = new THREE.Mesh(REAL.on ? forgedScythe(0.74) : bg, steel(0xb8bcc6)); if (REAL.on) blade.material.vertexColors = true; blade.position.set(0.01, 1.26, 0); g.add(blade);
  const hand = rod(0.012, 0.012, 0.16, 0, 0x5a3a22); hand.rotation.z = Math.PI / 2; hand.position.set(-0.08, 0.55, 0); g.add(hand);
  g.userData.blade = blade; g.userData.len = 1.3; g.userData.butt = -0.4;
  return g;
}
function makeKnuckles() {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 12), steel(0x7a7c84)); band.position.z = 0.02; band.rotation.y = Math.PI / 2; g.add(band);
  for (let i = -1; i <= 1; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.07, 4), toon(0xe8e0d0)); c.rotation.x = Math.PI / 2; c.position.set(0, i * 0.022 + 0.01, 0.075); g.add(c); }
  g.userData.blade = band; g.userData.len = 0.08; g.userData.butt = 0;
  return g;
}
/* the whip: a bone handle and a long braided lash — a little rope of points, worked out in the world, that hangs and
   piles on the ground under its own weight, trails behind a swing, and is thrown out straight when it cracks */
function makeWhip() {
  const g = new THREE.Group();
  g.add(rod(0.018, 0.022, 0.26, 0.08, 0xe8dcc0));
  const N = 16, segL = 0.15, braid = toon(0x5a3a1a), links = [];
  for (let i = 0; i < N; i++) {
    const r0 = 0.016 * (1 - i / N * 0.75), r1 = 0.016 * (1 - (i + 1) / N * 0.75);
    const geo = new THREE.CylinderGeometry(r1, r0, segL * 1.06, 5); geo.translate(0, segL / 2, 0);
    const m = new THREE.Mesh(geo, braid); g.add(m); links.push(m);
  }
  const tip = new THREE.Object3D(); g.add(tip);
  const pts = [], old = [], loc = [];
  for (let i = 0; i <= N; i++) { pts.push(new THREE.Vector3()); old.push(new THREE.Vector3()); loc.push(new THREE.Vector3()); }
  const root = new THREE.Vector3(), axis = new THREE.Vector3(), q = new THREE.Quaternion(), d = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0), acc = new THREE.Vector3();
  let started = false;
  // p: the blow's progress (0..1) or -1 at rest; floor: the ground's height under him (the lash piles up on it)
  g.userData.tick = (dt, p, floor) => {
    dt = Math.min(dt, 1 / 30);
    g.updateWorldMatrix(true, false);
    root.set(0, 0.21, 0); g.localToWorld(root);
    g.getWorldQuaternion(q); axis.set(0, 1, 0).applyQuaternion(q);
    const aim = g.userData.aim;   // a point in the world to throw the lash at (the X), if he has one
    if (aim && p >= 0) { axis.subVectors(aim, root); const L = axis.length(); if (L > 0.3) axis.divideScalar(L); else axis.set(0, 1, 0).applyQuaternion(q); }
    if (!started || pts[0].distanceToSquared(root) > 16) {   // first sight of it, or he's been carried somewhere: hang it straight down
      started = true;
      for (let i = 0; i <= N; i++) { pts[i].copy(root); pts[i].y -= i * segL; if (floor != null && pts[i].y < floor) pts[i].y = floor; old[i].copy(pts[i]); }
    }
    // the throw: early in the blow the lash trails, then a wave runs out along it from the hand and snaps it straight
    const out = p < 0.3 ? 0 : p < 0.62 ? 90 : Math.max(0, 50 * (1 - (p - 0.62) * 4));
    for (let i = 1; i <= N; i++) {
      const f = i / N, P = pts[i];
      acc.set(0, -9.8, 0);
      if (out) acc.addScaledVector(axis, out * Math.min(1, Math.max(0, ((p - 0.3) / 0.32) * 1.6 - f * 0.6)));
      d.copy(P).sub(old[i]).multiplyScalar(p > 0.62 ? 0.88 : 0.96); old[i].copy(P);   // (after the crack it goes slack)
      P.add(d).addScaledVector(acc, dt * dt);
    }
    pts[0].copy(root);
    if (p > 0.3 && p < 0.62) {   // the crack: a wave runs out from the hand and lays the lash out straight ahead, the tip last
      const front = clamp((p - 0.3) / 0.24, 0, 1), dir = aim ? d.copy(axis) : d.set(axis.x, Math.max(-0.1, Math.min(0.25, axis.y)) * 0.5, axis.z).normalize(), w = 0.45;
      for (let i = 1; i <= N; i++) if (i / N <= front) { acc.copy(root).addScaledVector(dir, i * segL); pts[i].lerp(acc, w); }
    }
    for (let it = 0; it < 10; it++) {
      for (let i = 0; i < N; i++) {
        d.subVectors(pts[i + 1], pts[i]); const L = d.length() || 1e-4, k = (L - segL) / L;
        if (i === 0) pts[1].addScaledVector(d, -k); else { pts[i].addScaledVector(d, k * 0.5); pts[i + 1].addScaledVector(d, -k * 0.5); }
      }
      if (floor != null) for (let i = 1; i <= N; i++) if (pts[i].y < floor + 0.015) { pts[i].y = floor + 0.015; old[i].x = lerp(old[i].x, pts[i].x, 0.3); old[i].z = lerp(old[i].z, pts[i].z, 0.3); }   // lying on the ground, it drags
    }
    for (let i = 0; i <= N; i++) { loc[i].copy(pts[i]); g.worldToLocal(loc[i]); }
    for (let i = 0; i < N; i++) { d.subVectors(loc[i + 1], loc[i]); const L = d.length(); links[i].position.copy(loc[i]); if (L > 1e-5) links[i].quaternion.setFromUnitVectors(UPV, d.divideScalar(L)); links[i].scale.y = Math.max(0.2, L / segL); }
    tip.position.copy(loc[N]);
  };
  g.userData.tip = tip; g.userData.blade = links[N - 1]; g.userData.len = 0.21 + N * segL; g.userData.butt = -0.05; g.userData.whip = true;
  return g;
}
/* the weapon in the main hand, and what (if anything) goes in the other, for each kind (see ARMS in items.js) */
export function armsKit(cls) {
  switch (cls) {
    case 'whip': return { main: makeWhip(), pose: 'whip' };
    case 'bow': return { main: makeBow(), pose: 'bow' };
    case 'longsword': return { main: makeSword(false, 0.95), pose: 'sword', two: true };
    case 'dual': return { main: makeSword(true, 0.5), off: makeSword(true, 0.5), pose: 'sword', dual: true };
    case 'swordshield': return { main: makeSword(false), off: makeShield(0.27, false), pose: 'sword', shield: true };
    case 'battleaxe': return { main: makeBattleAxe(), pose: 'axe', two: true };
    case 'throwaxe': return { main: makeHatchet(), off: makeHatchet(), pose: 'axe' };
    case 'axebuckler': return { main: makeHatchet(), off: makeShield(0.16, true), pose: 'axe', shield: true };
    case 'spear': return { main: makeSpear(), pose: 'spear', two: true };
    case 'lance': return { main: makeLance(), pose: 'spear' };
    case 'doublespear': return { main: makeDoubleSpear(), pose: 'staff', two: true };
    case 'doublesword': return { main: makeDoubleSword(), pose: 'staff', two: true };
    case 'staff': return { main: makeStaff(), pose: 'staff', two: true };
    case 'scythe': return { main: makeScythe(), pose: 'spear', two: true };
    case 'hammer': return { main: makeHammer(), pose: 'axe', two: true };
    case 'fists': return { main: makeKnuckles(), off: makeKnuckles(), pose: 'none' };
    default: return { main: makeAxe(), pose: 'axe' };
  }
}
/* what a shot or a throw looks like in flight */
export function armsShot(kind) { const m = kind === 'hatchet' ? makeHatchet() : makeArrow(); outlineAll(m, 0.01); return m; }

/* ================================================================
   EIKAR
   o: skin (css), cap (css), marking (hex, glow colour for Kalo/Duat),
      markColor (hex, the dark under-eye triangles), emblem, build,
      capTall, cape, relic, weapon ('axe'|'spear'|'sword'|'bow'|'flask'|'none'),
      short (short sword), back ('bow' slung, or 'sword'), leg, foot,
      beltColor, tunic, trim, kalo (rounder, glowing markings),
      duat (true or 0..1: void-purple glow under the eyes), satchel,
      flasks (belt flask kit, default true), nur, scale
   ================================================================ */
/* where the hips go in a tumble: down, over his hands and head, and along his back, so he rolls ON the ground */
const ROLLY = [0.76, 0.52, 0.43, 0.43, 0.49, 0.58, 0.66, 0.65, 0.55, 0.42, 0.3, 0.22, 0.2, 0.2, 0.19, 0.19, 0.21, 0.3, 0.52, 0.72, 0.76], rollHip = p => { const u = clamp(p, 0, 1) * 20, i = Math.min(19, Math.floor(u)); return lerp(ROLLY[i], ROLLY[i + 1], u - i); };
export function buildEikar(o = {}) {
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const kalo = !!o.kalo;
  const bw = 1 + ((o.build || 1) - 1) * 0.55 + (kalo ? 0.06 : 0);    // girth
  const HIP = 0.76;
  const body = new THREE.Group(); body.position.y = HIP; root.add(body);        // the pelvis — everything hangs from it
  const torso = new THREE.Group(); body.add(torso);                              // the spine: leans and twists

  const skinMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: skinTexture(o.skin || '#a8743e'), gradientMap: ramp(), emissive: 0x000000 });
  skinMat.userData.ink = o.skin || '#a8743e';
  const tunicMat = paint(toon(o.tunic != null ? o.tunic : new THREE.Color(o.leg || 0x4a2c1a).lerp(new THREE.Color(o.beltColor || 0x5a3420), 0.6).multiplyScalar(1.25).getHex(), { side: THREE.DoubleSide, emissive: 0x000000 }), 'cloth');
  const legMat = paint(toon(o.leg || 0x4a2c1a), 'cloth');
  const bootMat = toon(o.foot || 0x3a2212);
  const beltMat = toon(o.beltColor || 0x5a3420);
  const trimMat = toon(o.trim || 0xc8a050);
  const mats = [skinMat];

  // the tunic-clad torso: hips, a narrow waist, an athlete's chest
  const DZ = 0.68 * (kalo ? 1.08 : 1), deep = kalo ? 1.08 : 1;
  const tunic = new THREE.Mesh(trunkGeo(TRUNK, -0.17, 0.42), tunicMat); tunic.scale.set(bw, 1, deep); torso.add(tunic);
  const hem = new THREE.Mesh(bandGeo(-0.158, 0, 0.011, 0.007), trimMat); hem.scale.set(bw, 1, deep); torso.add(hem);
  const seat = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 8, 0, TAU, Math.PI / 2, Math.PI / 2), legMat); seat.scale.set(bw, 0.3, 0.69 * deep); seat.position.y = -0.13; seat.userData.noOutline = true; torso.add(seat);   // (so he isn't hollow when he tumbles)
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 12), legMat); hips.scale.set(bw, 0.72, 0.72 * deep); hips.position.y = -0.045; body.add(hips);
  // a V of skin at the neckline
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.12, 8), skinMat); neck.position.y = 0.42; torso.add(neck);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 4, 12), trimMat); collar.rotation.x = Math.PI / 2; collar.position.y = 0.395; torso.add(collar);
  // belt, buckle, a strap across the chest
  const belt = new THREE.Mesh(bandGeo(0.035, 0, 0.02, 0.012), beltMat); belt.scale.set(bw, 1, deep); torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0055, 6, 4), trimMat); buckle.rotation.z = Math.PI / 4; buckle.scale.set(1.15, 1, 0.8); buckle.position.set(0, 0.035, 0.088 * deep + 0.013); torso.add(buckle);
  const strap = new THREE.Mesh(bandGeo(0.2, 1.12, 0.017, 0.008), beltMat); strap.scale.set(bw, 1, deep); torso.add(strap);

  // shoulders
  const SH = 0.355, SX = 0.168 * bw;
  const delts = [];
  for (const s of [-1, 1]) {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.052, 18, 14), skinMat); delt.scale.set(1, 0.85, 0.95); delt.position.set(s * SX, SH, 0); delt.userData.noOutline = true; torso.add(delt); delts.push(delt);
  }

  // the head
  const head = new THREE.Group(); head.position.y = 0.43; torso.add(head);
  const HR = 0.112;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(HR, 18, 14), skinMat);
  skull.scale.set(kalo ? 1.04 : 0.94, kalo ? 1.0 : 1.07, kalo ? 1.0 : 0.98); skull.position.y = 0.12; head.add(skull);
  // jaw/chin, a touch heavier on the Eikar, softer on the Kalo
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), skinMat); jaw.scale.set(kalo ? 1.15 : 1.0, 0.75, 0.95); jaw.position.set(0, 0.06, 0.03); head.add(jaw);
  const face = new THREE.Group(); face.position.y = 0.12; head.add(face);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a0f08 });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xfff6e6, emissive: 0x6a645a });   // lit like the face round it (an unlit white would shine in the dark)
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const duat = o.duat === true ? 1 : (o.duat || 0);
  const markGlowCol = duat ? 0x6a18d8 : (o.marking || 0xbfe8ff);
  // the markings: very dark brown, painted into the skin and lit with it (the Kalo's cooler; the Duat-touched near black-purple)
  const markTo = new THREE.Color(duat ? 0x1e0a2c : kalo ? new THREE.Color(o.marking || 0xbfe8ff).lerp(new THREE.Color(0x203040), 0.5).getHex() : 0x33190c), skinC = new THREE.Color(o.skin || '#a8743e');
  const markTint = new THREE.Color(Math.min(1, markTo.r / Math.max(0.01, skinC.r)), Math.min(1, markTo.g / Math.max(0.01, skinC.g)), Math.min(1, markTo.b / Math.max(0.01, skinC.b)));
  const markMat = toon(markTint, { map: skinMat.map, side: THREE.DoubleSide, emissive: duat ? 0x6a18d8 : (o.marking || 0xffc46a), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const eyeR = (kalo ? 0.03 : 0.027) * 1.18, ex = kalo ? 0.047 : 0.044;   // eyes a little larger: they carry the acting
  const zOn = (x, y, r) => Math.sqrt(Math.max(0, r * r - x * x - y * y));
  const markGlows = [], eyes = [], brows = [];
  // bioluminescence: every Eikar's under-eye markings glow at night (the Kalo's faintly
  // by day too), with a few grain-dots of the same light on the backs of the forearms
  const bio = bioKit();
  bio.reg(markMat, kalo ? 0.3 : 0, kalo ? 1.4 : 1.2);   // and they shine by night
  for (const s of [-1, 1]) {
    const ez = zOn(ex, 0.005, HR) * (kalo ? 1.0 : 0.98);
    // each eye is its own group, so it can blink and glance
    const eg = new THREE.Group(); eg.position.set(s * ex, 0.008, ez - 0.006); face.add(eg);
    const white = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 20, 14), whiteMat);
    white.scale.set(1, 1.3, 0.45); white.userData.noOutline = true; eg.add(white);
    const pupil = new THREE.Group(); eg.add(pupil);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.64, 16, 12), eyeMat);
    eye.position.set(-s * 0.002, -0.002, 0.009); eye.scale.set(1, 1.35, 0.5); eye.userData.noOutline = true; pupil.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 10, 8), glintMat);
    glint.position.set(-s * 0.002 + 0.008, 0.009, 0.015); glint.userData.noOutline = true; pupil.add(glint);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), glintMat);
    glint2.position.set(-s * 0.002 - 0.006, -0.009, 0.0145); glint2.userData.noOutline = true; pupil.add(glint2);
    // a lash line over the eye: the drawn upper lid
    const lid = new THREE.Mesh(new THREE.TorusGeometry(eyeR * 1.02, 0.0034, 6, 16, Math.PI * 0.82), eyeMat);
    lid.rotation.z = Math.PI * 0.09; lid.scale.set(1, 1.28, 1); lid.position.z = 0.004; lid.userData.noOutline = true; eg.add(lid);
    eyes.push({ g: eg, pupil, s });
    // the brow — a curved stroke that rises, knits and falls with the mood
    const bg2 = new THREE.Group(); bg2.position.set(s * ex, 0.052, ez - 0.004); bg2.rotation.y = s * 0.4; face.add(bg2);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0055, 6, 12, Math.PI * 0.6), eyeMat);
    brow.rotation.z = Math.PI * 0.2; brow.position.y = -0.024; brow.userData.noOutline = true; bg2.add(brow);
    const browSet = s * (kalo ? -0.05 : 0.18);
    bg2.rotation.z = browSet; brows.push({ g: bg2, s, z0: browSet });
    // (the markings themselves are laid on below; this is their glow, on the cheekbone under the eye)
    const my = -0.042, mz = zOn(ex + 0.004, my, HR) + 0.004;
    const gl = glowSprite(kalo || duat ? markGlowCol : (o.marking || 0xffc46a), duat ? 0.13 : 0.09, duat ? 0.6 : 0.4); gl.position.set(s * (ex + 0.004), my, mz + 0.008); face.add(gl); markGlows.push(gl);
  }
  /* the markings, the same on every Eikar to the base of the neck: they rise to a peak on the bridge of the nose,
     run out under the eyes along the tops of the cheekbones, down the sides of the face, and cross at the back of
     the neck, at its base. (Below the crossing every Eikar's are their own — see the arms.) */
  {
    const sk = { x: HR * skull.scale.x, y: HR * skull.scale.y, z: HR * skull.scale.z }, jw = { cy: -0.06, cz: 0.03, x: 0.075 * jaw.scale.x, y: 0.075 * jaw.scale.y, z: 0.075 * jaw.scale.z };
    const v = new THREE.Vector3();
    const onFace = q => {   // onto whichever is further out, the skull or the jaw
      const a = 1 - (q.x / sk.x) ** 2 - (q.y / sk.y) ** 2, zs = a > 0 ? sk.z * Math.sqrt(a) : -1;
      const b = 1 - (q.x / jw.x) ** 2 - ((q.y - jw.cy) / jw.y) ** 2, zj = b > 0 ? jw.cz + jw.z * Math.sqrt(b) : -1;
      const p = new THREE.Vector3(q.x, q.y, Math.max(zs, zj, 0));
      const n = zs >= zj ? v.set(p.x / sk.x ** 2, p.y / sk.y ** 2, p.z / sk.z ** 2) : v.set(p.x / jw.x ** 2, (p.y - jw.cy) / jw.y ** 2, (p.z - jw.cz) / jw.z ** 2);
      n.normalize(); p.addScaledVector(n, 0.0006);
      return { p, n: n.clone() };
    };
    const onNeck = q => {   // the neck: a tapering cylinder, 0.05 across at the collar to 0.042 under the jaw
      const r = lerp(0.05, 0.042, clamp((q.y - 0.36) / 0.12, 0, 1)) + 0.0006, x = clamp(q.x, -r * 0.98, r * 0.98);
      const n = new THREE.Vector3(x, 0, -Math.sqrt(r * r - x * x)).normalize();   // round the BACK of the neck: that is where the lines cross
      return { p: new THREE.Vector3(n.x * r, q.y, n.z * r), n };
    };
    const W = kalo ? 1.12 : 1, V = (x, y) => new THREE.Vector3(x, y, 0);
    for (const s of [-1, 1]) {
      stripeAlong([V(0, 0.024), V(s * 0.011, 0.002), V(s * 0.024, -0.03), V(s * ex, -0.045), V(s * (ex + 0.022), -0.043), V(s * 0.07, -0.062), V(s * 0.054, -0.088), V(s * 0.043, -0.104)], 22, onFace,
        f => W * (f < 0.1 ? lerp(0.0016, 0.0046, f / 0.1) : f < 0.55 ? lerp(0.0046, 0.0058, (f - 0.1) / 0.45) : lerp(0.0058, 0.0044, (f - 0.55) / 0.45)), markMat, { parent: face, targets: [skull, jaw] });
      stripeAlong([V(s * 0.042, 0.452), V(s * 0.03, 0.432), V(s * 0.012, 0.418), V(-s * 0.006, 0.408), V(-s * 0.016, 0.401)], 10, onNeck, f => W * lerp(0.0044, 0.0036, f), markMat, { parent: torso, targets: [neck] });
    }
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), skinMat); nose.scale.set(0.9, 1.25, 0.9); nose.position.set(0, -0.018, HR * 0.98); face.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0035, 3, 8, Math.PI * 0.8), eyeMat);
  mouth.rotation.z = Math.PI * 1.1; mouth.position.set(0, -0.06, 0.104); mouth.userData.noOutline = true; face.add(mouth);
  // the open mouth behind the smile line, shown only as they talk
  const mouthIn = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3a1410 }));
  mouthIn.scale.set(1.15, 0.05, 0.4); mouthIn.position.set(0, -0.064, 0.1); mouthIn.userData.noOutline = true; face.add(mouthIn);

  // the Aagac: acorn-cap hat that is part of them, with its stem and the kind-symbol on its brow
  const capMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: capTexture(o.cap || '#4a2a14'), gradientMap: ramp(), emissive: 0x000000 });
  capMat.userData.ink = o.cap || '#4a2a14';
  mats.push(capMat, tunicMat);
  const hat = new THREE.Group(); hat.position.set(0, 0.155, -0.004); head.add(hat);
  const CR = kalo ? 0.13 : 0.124, ct = Math.max((o.capTall || 0.62) * (kalo ? 1.0 : 1.12), (kalo ? 0.09 : 0.098) / (kalo ? 0.13 : 0.124));   // (never so flat that the crown of the head comes through it)
  const capMesh = new THREE.Mesh(new THREE.SphereGeometry(CR, 20, 10, 0, TAU, 0, Math.PI * 0.5), capMat);
  capMesh.scale.set(1, ct, 1); hat.add(capMesh);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(CR - 0.004, 0.016, 6, 22), capMat); rim.rotation.x = Math.PI / 2; hat.add(rim);
  hat.rotation.x = -0.12;
  const stemMat = toon(o.stem || 0x4a2c18);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.015, 0.06, 6), stemMat); stem.position.set(0.004, CR * ct + 0.025, 0); stem.rotation.z = -0.35; hat.add(stem);
  const stemTip = new THREE.Mesh(new THREE.SphereGeometry(0.01, 5, 4), stemMat); stemTip.position.set(0.016, CR * ct + 0.054, 0); hat.add(stemTip);
  const emb = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), new THREE.MeshBasicMaterial({ color: o.emblem || 0xf3dca0 }));
  emb.position.set(0, CR * ct * 0.42, CR * 0.92); emb.rotation.x = -0.5; emb.userData.noOutline = emb.userData.gear = true; hat.add(emb);

  // the Tukang relic (or any relic) at the belt
  let relic = null;
  if (o.relic) {
    relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), new THREE.MeshBasicMaterial({ color: o.relic }));
    relic.position.set(0, 0.035, 0.128 * DZ * 1.04 + 0.04); relic.userData.noOutline = true; torso.add(relic);
    const rg = glowSprite(o.relic, 0.22, 0.85); rg.position.copy(relic.position); torso.add(rg); relic.userData.glow = rg;
  }

  // the flask kit at the left hip
  const flaskCol = o.flaskColor || (kalo ? 0x7ad8ff : 0xffa040);
  if (o.flasks !== false) {
    for (let i = 0; i < 2; i++) {
      const f = makeFlask(flaskCol); f.userData.gear = true; f.scale.setScalar(0.8); f.position.set(0.1 * bw + i * 0.035, -0.03 - i * 0.012, 0.07 - i * 0.05); f.rotation.z = 0.15; torso.add(f);
    }
  }
  const satchel = [];
  if (o.satchel) {
    const bag = new THREE.Mesh(bagGeo(0.03, 0.062, 0.078), toon(o.satchel === true ? 0x7a5a3a : o.satchel)); bag.position.set(-0.158 * bw, -0.075, -0.07); bag.rotation.y = 0.5; bag.rotation.z = -0.06; bag.userData.gear = true; torso.add(bag);
    const flap = new THREE.Mesh(bagGeo(0.0335, 0.032, 0.082), beltMat); flap.position.set(-0.159 * bw, -0.04, -0.07); flap.rotation.y = 0.5; flap.rotation.z = -0.06; flap.userData.gear = true; torso.add(flap); satchel.push(bag, flap);
  }

  // a cape from the shoulders, for the swagger (it can be put on and taken off: setCape below)
  let fine = null, cape = null, capeG = null, capeMat = null, wing = null, capeSim = null;
  const _cInv = new THREE.Matrix4(), _cv = new THREE.Vector3(), _cl = new THREE.Vector3();
  const FN = Array.from({ length: 9 }, () => new THREE.Vector3());
  function capeTick(dt, t, k) {
    const C = capeSim, n = C.n, pv = C.prev;
    cape.rotation.x = 0; cape.updateWorldMatrix(true, false);
    const M = cape.matrixWorld, sc = M.getMaxScaleOnAxis() || 1, seg = C.seg * sc;
    _cInv.copy(M).invert();
    _cv.setFromMatrixPosition(M);
    if (!C.live || _cv.distanceToSquared(n[0]) > 4 * sc * sc) {   // first time, or he was put somewhere else: hang it at rest
      for (let r = 0; r < 9; r++) { n[r].set(0, -r * C.seg * 0.985, -r * C.seg * 0.17).applyMatrix4(M); pv[r].copy(n[r]); }
      C.live = true;
    }
    n[0].copy(_cv); pv[0].copy(_cv);
    const h = Math.min(dt, 1 / 30), keep = Math.exp(-1.5 * h), g = 9.8 * 0.9 * sc * h * h, home = 1 - Math.exp(-5 * h);
    for (let r = 1; r < 9; r++) {
      const P = n[r], Q = pv[r];
      const vx = (P.x - Q.x) * keep, vy = (P.y - Q.y) * keep, vz = (P.z - Q.z) * keep;
      Q.copy(P);
      P.x += vx; P.y += vy - g; P.z += vz;
      _cl.set(0, -r * C.seg * 0.985, -r * C.seg * 0.2).applyMatrix4(M); P.lerp(_cl, home);   // the cloth has some body: it wants to hang
    }
    for (let it = 0; it < 2; it++) for (let r = 1; r < 9; r++) {
      // each link its own length; and never through his back or his legs: behind a plane that leans with him
      _cl.copy(n[r]).applyMatrix4(_cInv);
      const lim = -(0.012 + r * 0.011 + 0.035 * Math.sin(r / 8 * Math.PI)) - 0.004 * Math.sin(t * 6.2 + r * 0.9) * (0.4 + k) * r / 8;
      if (_cl.z > lim) _cl.z = lim;
      const mx = 0.035 * r; if (_cl.x > mx) _cl.x = mx; else if (_cl.x < -mx) _cl.x = -mx;
      const top = -r * C.seg * 0.3; if (_cl.y > top) _cl.y = top;   // it trails; it never stands up over his head
      n[r].copy(_cl).applyMatrix4(M);
      _cv.subVectors(n[r], n[r - 1]); const d = _cv.length() || 1e-6;
      n[r].copy(n[r - 1]).addScaledVector(_cv, seg / d); if (C.floor != null && n[r].y < C.floor) n[r].y = C.floor;   // it lies along the ground, not in it
    }
    const pos = cape.geometry.attributes.position, R = C.rest;
    for (let r = 0; r < 9; r++) {
      _cl.copy(n[r]).applyMatrix4(_cInv);
      for (let c = 0; c < 5; c++) { const i = r * 5 + c; pos.setXYZ(i, _cl.x + R[i * 3], _cl.y, _cl.z + R[i * 3 + 2] + Math.sin(t * 7.3 + r * 1.1 + c * 1.7) * 0.006 * (0.3 + k) * r / 8); }
    }
    pos.needsUpdate = true;
    if (cloakTrim) for (const f of cloakTrim.children) { const i = f.userData.on; if (i === undefined) continue; _cl.fromBufferAttribute(pos, i); _cv.fromBufferAttribute(pos, Math.min(i + 5, 44)).sub(_cl); f.position.copy(cape.position).add(_cl).addScaledVector(_cv, 0.5); f.position.z -= 0.012; f.rotation.set((f.userData.seam ? 0 : Math.PI) + Math.atan2(-_cv.z, -_cv.y), 0, 0); }
    if (fine) { for (let r = 0; r < 9; r++) FN[r].copy(n[r]).applyMatrix4(_cInv); fine.move(FN, t, k); } else cape.geometry.computeVertexNormals();
  }
  function makeCape(color) {
    capeG = new THREE.Group(); capeG.userData.gear = true; torso.add(capeG);
    capeMat = paint(toon(color, { side: THREE.DoubleSide }), 'cloth');
    const W = 0.36, LEN = 0.82;
    const cg = new THREE.PlaneGeometry(W, LEN, 4, 8); cg.translate(0, -LEN / 2, 0);
    const pp = cg.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i), y = pp.getY(i), tt = -y / LEN;
      const fx = x * (bw + tt * 0.5);
      pp.setX(i, fx); pp.setZ(i, -Math.pow(fx / (W * 0.6), 2) * 0.06 + Math.pow(x / (W / 2), 2) * 0.06 * (1 - tt));
    }
    cg.computeVertexNormals();
    cape = new THREE.Mesh(cg, capeMat);
    cape.position.set(0, 0.39, -0.1); capeG.add(cape);
    cape.frustumCulled = false;
    fine = fineCape(color, bw); if (fine) { capeG.add(fine.mesh, fine.collar); fine.mesh.position.copy(cape.position); fine.mesh.position.z -= 0.03; cape.layers.disableAll(); }
    // the cloth is real: a chain of points down its middle, hung from the shoulders, that swing, trail and settle
    capeSim = { rest: Float32Array.from(pp.array), n: [], prev: [], seg: LEN / 8, live: false };
    for (let r = 0; r < 9; r++) { capeSim.n.push(new THREE.Vector3()); capeSim.prev.push(new THREE.Vector3()); }
    for (const s of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), toon(0xe6b84a)); clasp.position.set(s * 0.1, 0.375, 0.07); capeG.add(clasp); if (fine) { clasp.scale.setScalar(0.62); clasp.position.set(s * 0.088, 0.352, 0.098); }
    }
    const mantle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 5, 14, Math.PI), capeMat); mantle.rotation.x = Math.PI / 2; mantle.rotation.z = Math.PI; mantle.scale.set(bw * 1.15, 0.85, 1); mantle.position.set(0, 0.385, -0.0); capeG.add(mantle); if (fine) mantle.visible = false;
    /* gliding, the cape becomes a wing: arms flung straight out, the cloth stretched from wrist to wrist across the
       shoulders and down to the ankles, scalloped between — drawn in the torso's own space, so it moves with him */
    const HX = SX + 0.5, sh = new THREE.Shape();
    sh.moveTo(-HX - 0.03, SH + 0.01);
    sh.lineTo(-0.12, SH + 0.05); sh.lineTo(0.12, SH + 0.05); sh.lineTo(HX + 0.03, SH + 0.01);
    sh.quadraticCurveTo(HX - 0.06, SH - 0.2, HX - 0.24, SH - 0.32);       // the scallops of the trailing edge, wrist to ankle
    sh.quadraticCurveTo(0.3, -0.12, 0.24, -0.42);
    sh.quadraticCurveTo(0.17, -0.62, 0.1, -0.78); sh.lineTo(0, -0.72); sh.lineTo(-0.1, -0.78);
    sh.quadraticCurveTo(-0.17, -0.62, -0.24, -0.42);
    sh.quadraticCurveTo(-0.3, -0.12, -HX + 0.24, SH - 0.32);
    sh.quadraticCurveTo(-HX + 0.06, SH - 0.2, -HX - 0.03, SH + 0.01);
    const wg = new THREE.ShapeGeometry(sh, 10), wp = wg.attributes.position;
    for (let i = 0; i < wp.count; i++) { const x = wp.getX(i), y = wp.getY(i); wp.setZ(i, -0.12 - 0.07 * Math.cos(x / HX * Math.PI * 0.5) * (1 - Math.abs(y - SH) * 0.3)); }   // filled with wind
    wg.computeVertexNormals();
    wing = new THREE.Mesh(wg, capeMat); wing.visible = false; capeG.add(wing);
    if (built) { capeG.traverse(m => { if (m.isMesh && m.name !== 'outline') { addOutline(m, 0.012); } }); celAll(capeG); }   // (put on later: inked and cel-drawn like the rest)
  }
  let built = false;
  const outfit = {};
  if (o.cape) makeCape(o.cape);

  // arms and hands
  const armOpts = { L1: 0.25, L2: 0.27, ru: 0.043 * (kalo ? 1.08 : 1), rf: 0.036 * (kalo ? 1.08 : 1), rh: 0.04, skin: skinMat, cuff: beltMat };
  const arms = [-1, 1].map(s => rigArm(torso, s, new THREE.Vector3(s * SX, SH - 0.01, 0), armOpts));
  // the tunic's short sleeves: a cap over each shoulder that moves with the arm, so the arm comes out of his clothes
  // instead of being pinned to the side of them
  for (const a of arms) {
    const ru = armOpts.ru, cap = new THREE.Mesh(new THREE.SphereGeometry(ru * 1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), tunicMat); cap.scale.set(1.0, 0.95, 1.12); cap.position.y = -0.003; a.upper.add(cap);
    const slv = new THREE.Mesh(new THREE.CylinderGeometry(ru * 1.32, ru * 1.62, armOpts.L1 * 0.4, 14, 1, true), tunicMat); slv.position.y = -armOpts.L1 * 0.2; a.upper.add(slv);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(ru * 1.6, 0.008, 4, 14), trimMat); cuff.rotation.x = Math.PI / 2; cuff.position.y = -armOpts.L1 * 0.4; a.upper.add(cuff);
  }
  /* below the crossing every Eikar's markings are their own: broken pieces — dashes, hooks, chevrons, forks, dots —
     scattered over the shoulders and down the arms, never one line. Seeded by who they are, so the same each time. */
  {
    let h = 2166136261; for (const ch of `${o.seed ?? ''}|${o.skin}|${o.cap}|${o.marking}|${o.tunic}|${o.emblem}|${o.build}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const rnd = mulberry32(h >>> 0), W = kalo ? 1.12 : 1;
    const lr = (t, r0, r1, bulge, at) => r0 + (r1 - r0) * t + bulge * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - at) / 0.95 + 0.5)))), 1.6);   // (as limbGeo shapes them)
    const fl = armOpts.L2 - armOpts.rh * 0.9;
    const limbR = (seg, y) => (seg === 'u' ? lr(clamp(-y / armOpts.L1, 0, 1), armOpts.ru * 1.02, armOpts.rf * 1.02, armOpts.ru * 0.16, 0.32) : lr(clamp(-y / fl, 0, 1), armOpts.rf, armOpts.rf * 0.72, armOpts.rf * 0.2, 0.22)) + 0.0006;
    const onLimb = seg => q => { const r = limbR(seg, q.y), n = new THREE.Vector3(Math.sin(q.x), 0, Math.cos(q.x)); return { p: new THREE.Vector3(n.x * r, q.y, n.z * r), n }; };   // q.x: the angle round the limb
    const delt = { x: 0.052, y: 0.052 * 0.85, z: 0.052 * 0.95 };
    const onDelt = q => { const n = new THREE.Vector3(Math.sin(q.x) * Math.cos(q.y), Math.sin(q.y), Math.cos(q.x) * Math.cos(q.y)); return { p: new THREE.Vector3(n.x * (delt.x + 0.0006), n.y * (delt.y + 0.0006), n.z * (delt.z + 0.0006)), n: n.clone() }; };   // q.x round, q.y up
    const V = (x, y) => new THREE.Vector3(x, y, 0);
    const piece = (parent, targets, onSkin, a0, y0, da, dy) => { const on = { parent, targets };   // one mark, in (angle, height) space
      const kind = Math.floor(rnd() * 5), sz = 0.6 + rnd() * 0.7, w0 = W * (0.0048 + rnd() * 0.0016), wd = f => w0 * Math.sin(Math.PI * (0.12 + 0.76 * f));
      if (kind === 0) stripeAlong([V(a0, y0), V(a0 + da * sz * 0.5, y0 + dy * sz * 0.5), V(a0 + da * sz, y0 + dy * sz)], 6, onSkin, wd, markMat, on);                     // a dash
      else if (kind === 1) stripeAlong([V(a0, y0), V(a0 + da * sz, y0 + dy * sz * 0.6), V(a0 + da * sz * 1.2, y0 + dy * sz * 1.2), V(a0 + da * sz * 0.6, y0 + dy * sz * 1.5)], 10, onSkin, wd, markMat, on);   // a hook
      else if (kind === 2) { for (const k of [-1, 1]) stripeAlong([V(a0, y0), V(a0 + k * da * sz * 0.8, y0 + Math.abs(dy) * sz * 0.9)], 4, onSkin, wd, markMat, on); }   // a chevron
      else if (kind === 3) { stripeAlong([V(a0, y0), V(a0, y0 + dy * sz)], 5, onSkin, wd, markMat, on); for (const k of [-1, 1]) stripeAlong([V(a0, y0 + dy * sz), V(a0 + k * da * sz * 0.5, y0 + dy * sz * 1.5)], 4, onSkin, wd, markMat, on); }   // a fork
      else for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) { const a = a0 + da * k * 0.6, y = y0 + dy * k * 0.5; stripeAlong([V(a, y), V(a + da * 0.1, y + dy * 0.14)], 2, onSkin, () => W * 0.0056, markMat, on); }   // a run of dots
    };
    for (const a of arms) {
      const s = a.s, out = s * Math.PI / 2;   // the outside of the arm
      // on the shoulder cap
      for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) { const g = new THREE.Group(); g.position.set(s * SX, SH, 0); torso.add(g); piece(g, [delts[s < 0 ? 0 : 1]], onDelt, out * (0.4 + rnd() * 0.5), 0.2 + rnd() * 0.6, s * (0.25 + rnd() * 0.3), -(0.3 + rnd() * 0.4)); }
      // down the upper arm and the forearm, broken up, different every time
      for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) piece(a.upper, [a.upper.children[0]], onLimb('u'), out * (0.4 + rnd() * 0.8), -0.03 - rnd() * 0.15, s * (0.5 + rnd() * 0.7), -(0.04 + rnd() * 0.05));
      for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) piece(a.fore, [a.fore.children[1]], onLimb('f'), out * (0.5 + rnd() * 0.7), -0.02 - rnd() * 0.04, s * (0.5 + rnd() * 0.6), -(0.03 + rnd() * 0.025));
    }
  }
  {
    const grainM = bio.mat(duat ? 0x9a5aff : (o.marking || 0xffc46a), new THREE.Color(o.skin || '#a8743e').getHex(), 0.2, 0.0, 1.8);
    for (const a of arms) {
      const rf = armOpts.rf, L = [];
      for (let k = 0; k < 4; k++) L.push([-a.s * rf * 0.55, -0.07 - k * 0.035, -rf * 0.8, -a.s * 0.6, 0, -0.8, 0.0075 - k * 0.0008, 0.5]);
      bioMesh(bioDots(L), grainM, a.fore);
    }
  }
  // legs and boots
  const legOpts = { Lt: 0.36, Ls: 0.34, rt: 0.06 * (kalo ? 1.06 : 1), rs: 0.044, leg: legMat, shin: legMat, boot: bootMat, bootTop: true, foot: 0.1, fh: 0.06, fw: 0.075, ah: 0.06 };
  const legs = [-1, 1].map(s => rigLeg(body, s, new THREE.Vector3(s * 0.08 * bw, -0.02, 0), legOpts));

  // the weapon, in hand. The bow is held in the left hand; everything else in the right.
  let kind = o.weapon || 'axe';
  let fists = false, twoHands = false;   // both hands are on the weapon
  const carried = [];
  let W = kind === 'bow' ? arms[1] : arms[0], Fr = kind === 'bow' ? arms[0] : arms[1];
  let off = null, kit = {};   // what's in the other hand (a shield, a second blade), and how the weapon is held (see setArms)
  let weapon = kind === 'spear' ? makeSpear() : kind === 'sword' ? makeSword(!!o.short) : kind === 'bow' ? makeBow() : kind === 'flask' ? makeFlask(flaskCol) : kind === 'none' ? new THREE.Group() : makeAxe();
  let wPivot = W.upper, wHold = W.grip;
  wHold.add(weapon);
  if (kind === 'flask') weapon.position.y = -0.03;
  // a flask in the free hand, only while drinking
  const drinkFlask = makeFlask(flaskCol); drinkFlask.position.y = -0.03; drinkFlask.visible = false; Fr.grip.add(drinkFlask);
  // an arrow to nock, for archers
  let arrow = null;
  if (kind === 'bow') { arrow = makeArrow(); arrow.visible = false; Fr.grip.add(arrow); }

  // gear on the back
  const backItem = o.back || null;
  if (backItem === 'bow') {
    const bb = makeBow(); bb.position.set(0, 0.2, -0.125 * DZ / 0.68); bb.rotation.set(0, Math.PI, 0.62); bb.userData.gear = true; torso.add(bb);
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.34, 8), toon(o.quiver || 0x5a3a24)); quiver.position.set(0.09, 0.22, -0.135 * DZ / 0.68); quiver.rotation.z = -0.45; quiver.userData.gear = true; torso.add(quiver);
    for (let i = 0; i < 3; i++) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 3), toon(0xe8e0d0)); fl.position.set(0.17 + i * 0.012, 0.39 - i * 0.012, -0.135 * DZ / 0.68 + (i - 1) * 0.015); fl.rotation.z = -0.45; fl.userData.gear = true; torso.add(fl);
    }
  } else if (backItem === 'sword') {
    const sb = makeSword(false); sb.position.set(0, 0.16, -0.125 * DZ / 0.68); sb.rotation.set(0, 0, Math.PI + 0.6); sb.userData.gear = true; torso.add(sb);
  }

  // Phorus carries a little Nur-light
  let nur = null;
  if (o.nur) { nur = glowSprite(o.nur, 0.5, 0.95); nur.position.set(0.5, 1.7, -0.2); root.add(nur); }

  outlineAll(root, 0.012);
  celAll(root);   // drawn like the film's cast: crisp two-tone shading
  const shade = footShade(0.36 * bw); root.add(shade);
  const FS = { blink: 0, talk: 0, brow: 0, lookX: 0, lookY: 0 };   // what the face is doing, for a real one (people.js)
  let body3 = null;
  const rootScale = o.scale || 1;
  root.scale.setScalar(rootScale);
  const own = new Set(root.children);
  built = true;

  // pose scratch (no per-frame allocation)
  const wT = new THREE.Vector3(), wD = new THREE.Vector3(), wB = new THREE.Vector3();
  const fT = new THREE.Vector3(), fD = new THREE.Vector3(), fB = new THREE.Vector3();
  const iT = new THREE.Vector3(), iD = new THREE.Vector3(), iB = new THREE.Vector3();
  const sT = new THREE.Vector3(), sD = new THREE.Vector3(), sB = new THREE.Vector3();
  const synth = { kind: 1, p: 0 };
  let defKind = kind === 'spear' || kind === 'none' || kind === 'flask' ? 4 : kind === 'axe' ? 3 : 1;
  let s = W.s;                 // weapon-hand side (-1 right, +1 left)
  let phase = 0, swingBlend = 0, glide = 0, twist = 0, lean = 0, glowA = 0, rideK = 0, kS = 0, airK = 0;
  // the walk: where in the stride (0..1), which way the ground is going by, how fast he's turning and speeding up
  let lieK = 0, swimK = 0, swimPh = 0;
  let gestT = 4 + Math.random() * 8, gest = null, gestK = 0, goS = 0;   // the little things folk do standing about: scratch, stretch, rub the neck, hands on hips   // lying flat; swimming   // flat on his back (st.lie)
  let slung = false, idleT = 9;   // the weapon rides on his back until it's wanted
  const backMount = new THREE.Group(); backMount.position.set(-0.05, 0.02, -0.105 * (kalo ? 1.08 : 1) - 0.035); backMount.rotation.set(0.06, 0, -0.42); torso.add(backMount);
  let cyc = Math.random(), mvA = 0, yawRate = 0, accS = 0, lastSpd = 0, lastX = null, lastZ = 0, lastYaw = 0, stK = 0, rollK = 0, rollP = 0, hurtK = 0, guardK = 0, hipTurn = 0, lungeZ = 0, crouchS = 0, moveT = 0;
  const footI = legs.map(L => new THREE.Vector3(L.hip.x * 1.25, legOpts.ah, 0)), footT = new THREE.Vector3(), footB = new THREE.Vector3(), bodyInv = new THREE.Matrix4();
  const under = [{}, {}], EFOOT = { h: legOpts.ah, f: 0.12, b: 0.055 }; let sinkG = 0;   // the lie of the ground under each foot
  const FP = { z: 0, y: 0, pitch: 0 }, LEG = legOpts.Lt + legOpts.Ls;
  // the hand-drawn acting: squash & stretch, follow-through, blinks, glances, brows, talk
  let sq = 0, sqV = 0, lastY = null, wasAir = false, vyS = 0;
  let headX = 0, headY = 0, headXV = 0, hatX = -0.12, hatXV = 0;
  let blinkT = 1.5 + Math.random() * 3, blink = 0, lookX = 0, lookY = 0, lookT = 1, lookTX = 0, lookTY = 0, browK = 0, talkK = 0;
  const seed = Math.random() * 100;
  bio.glow(0);

  /* ---- the wardrobe's pieces (see setOutfit) ---- */
  const inkG = g => { g.traverse(m => { if (m.isMesh && m.name !== 'outline' && !m.userData.noOutline) { addOutline(m, 0.012); } }); celAll(g); realize(g); };
  const seamMat = c => new THREE.MeshBasicMaterial({ color: c });
  const DZW = 0.68 * (kalo ? 1.08 : 1);
  /* a robe's skirt gives way to the legs inside it, before and behind */
  let robe = null; const _rk = [new THREE.Vector3(), new THREE.Vector3()], _ra = [new THREE.Vector3(), new THREE.Vector3()], _rh = [new THREE.Vector3(), new THREE.Vector3()];
  function robeTick() {
    const { q, rest } = robe, y0 = robe.skirt.position.y;
    legs.forEach((L, i) => { _rh[i].copy(L.thigh.position); _rk[i].set(0, -L.Lt, 0).applyQuaternion(L.thigh.quaternion).add(L.thigh.position); _f.set(0, -L.Ls, 0).applyQuaternion(_q.copy(L.thigh.quaternion).multiply(L.knee.quaternion)); _ra[i].copy(_rk[i]).add(_f); });
    for (let v = 0; v < q.count; v++) {
      let x = rest[v * 3], y = rest[v * 3 + 1] + y0, z = rest[v * 3 + 2]; const f = clamp((0.25 - rest[v * 3 + 1]) / 0.5, 0, 1); let front = z, back = z, wide = 0;
      for (let i = 0; i < 2; i++) {
        const H = _rh[i], K = _rk[i], A = _ra[i], top = Math.max(H.y, K.y); if (y > top) continue;
        for (let k = 0; k <= 5; k++) { const u = k / 5, px = u < 0.6 ? lerp(H.x, K.x, u / 0.6) : lerp(K.x, A.x, (u - 0.6) / 0.4), py = u < 0.6 ? lerp(H.y, K.y, u / 0.6) : lerp(K.y, A.y, (u - 0.6) / 0.4), pz = u < 0.6 ? lerp(H.z, K.z, u / 0.6) : lerp(K.z, A.z, (u - 0.6) / 0.4); const near = Math.exp(-(Math.max(0, Math.abs(x - px) - 0.05) ** 2) / 0.012 - Math.max(0, Math.abs(py - y) - 0.075) ** 2 / 0.02); if (px * x > 0) wide = Math.max(wide, Math.exp(-(Math.max(0, Math.abs(py - y) - 0.075) ** 2) / 0.02) * (Math.abs(px) + 0.085)); front = Math.max(front, z + (pz + 0.115 - z) * near); back = Math.min(back, z + (pz - 0.1 - z) * near); }
      }
      z = rest[v * 3 + 2] >= 0 ? front : back; const r0 = 0.158 * bw + 0.092 * bw * f; if (wide > r0) x *= wide / r0; q.setXYZ(v, x, y - y0 + Math.min(0.12, Math.abs(z - rest[v * 3 + 2]) * 0.3) * f, z);
    }
    q.needsUpdate = true; robe.skirt.geometry.computeVertexNormals();
  }
  function buildPiece(slot, look, glow, key) {
    const m = paint(toon(0xffffff, glow != null ? { emissive: glow, emissiveIntensity: 0.22 } : {}), 'cloth'), metal = toon(0x9a9ca6), dark = toon(0x2a1a10), gs = [];
    const seam = glow != null ? seamMat(glow) : null;
    const glowLine = (g, geo, x, y, z, rx = 0, ry = 0, rz = 0) => { if (!seam) return; const q = new THREE.Mesh(geo, seam); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.userData.noOutline = true; g.add(q); };
    if (slot === 'body') {
      const g = new THREE.Group();
      const vest = new THREE.Mesh(look === 'robe' ? trunkGeo(ROBE, -0.2, 0.385, 0.009) : trunkGeo(TRUNK, -0.12, 0.38, 0.009), m); vest.scale.set(bw, 1, deep); vest.material.side = THREE.DoubleSide; g.add(vest);
      const padR = look === 'plate' ? 0.09 : look === 'robe' ? 0 : 0.07;
      for (const q of [-1, 1]) if (padR) { const pad = new THREE.Mesh(new THREE.SphereGeometry(padR, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), look === 'vest' ? m : m); pad.scale.set(1.15, look === 'plate' ? 0.8 : 0.6, 1.05); pad.position.set(q * SX, SH + 0.01, 0); pad.rotation.z = -q * 0.35; g.add(pad); }
      if (look === 'chain') for (let k = 0; k < 6; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.152 - Math.abs(k - 3) * 0.004, 0.004, 4, 24), metal); ring.rotation.x = Math.PI / 2; ring.scale.set(bw * 1.06, DZW * 1.1, 1); ring.position.y = -0.06 + k * 0.065; ring.userData.noOutline = true; g.add(ring); }
      if (look === 'plate') for (let row = 0; row < 4; row++) for (let k = -2; k <= 2; k++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.014), m); const a = k * 0.32; pl.position.set(Math.sin(a) * 0.15 * bw, 0.0 + row * 0.07, Math.cos(a) * 0.15 * DZW * 1.12); pl.rotation.y = a; pl.rotation.x = -0.15; g.add(pl); }
      if (look === 'robe') {
        const N = 28, H = 9, sg = new THREE.CylinderGeometry(0.158 * bw, 0.25 * bw, 0.5, N, H, true), q = sg.attributes.position; for (let i = 0; i < q.count; i++) { const f = (0.25 - q.getY(i)) / 0.5, a = Math.atan2(q.getX(i), q.getZ(i)), w = 1 + 0.05 * f * Math.cos(a * 7); q.setXYZ(i, q.getX(i) * w, q.getY(i), q.getZ(i) * w * DZW * 1.06); } sg.computeVertexNormals();
        const skirt = new THREE.Mesh(sg, m); m.side = THREE.DoubleSide; skirt.frustumCulled = false; skirt.position.y = -0.42; g.add(skirt); gs.push(skirt); robe = { skirt, q, rest: Float32Array.from(q.array), gs: null }; const sash = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.016, 5, 20), toon(0xd8b060)); sash.rotation.x = Math.PI / 2; sash.scale.set(bw * 1.05, DZW * 1.12, 1); sash.position.y = 0.0; g.add(sash); }
      if (look === 'vest' || look === 'chain') for (let k = 0; k < 4; k++) { const lace = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.01), dark); lace.position.set(0, 0.02 + k * 0.07, 0.118 * DZW * 1.12 + 0.012); lace.rotation.z = (k % 2 ? 0.5 : -0.5); g.add(lace); }
      glowLine(g, new THREE.BoxGeometry(0.012, 0.36, 0.012), 0, 0.12, 0.13 * DZW * 1.12 + 0.01);
      glowLine(g, new THREE.TorusGeometry(0.14, 0.005, 4, 20), 0, 0.27, 0, Math.PI / 2);
      inkG(g); torso.add(g); gs.unshift(g);
      // the robe's skirt hangs from the hips, not the chest (the torso leans; the skirt should hang)
      if (look === 'robe') { const sk = gs.pop(); g.remove(sk); const sg = new THREE.Group(); sg.add(sk); sk.position.y = -0.22; body.add(sg); gs.push(sg); robe.of = sg; }
    } else if (slot === 'hands') {
      for (const a of arms) {
        const g = new THREE.Group(), fl = armOpts.L2 - armOpts.rh * 0.9, rf = armOpts.rf;
        if (look === 'wrap') for (let k = 0; k < 6; k++) { const w = new THREE.Mesh(new THREE.TorusGeometry(rf * 1.18 - k * 0.002, 0.008, 4, 10), m); w.rotation.x = Math.PI / 2 + 0.2; w.position.y = -fl * (0.45 + k * 0.1); g.add(w); }
        else {
          const big = look === 'gauntlet' ? 1.12 : 1;
          const br = new THREE.Mesh(new THREE.CylinderGeometry(rf * 1.42 * big, rf * 1.12 * big, fl * (look === 'gauntlet' ? 0.75 : 0.62), 16), m); br.position.y = -fl * (look === 'gauntlet' ? 0.6 : 0.55); g.add(br);
          if (look === 'gauntlet') {
            const cuffF = new THREE.Mesh(new THREE.CylinderGeometry(rf * 1.75, rf * 1.4, fl * 0.16, 10), m); cuffF.position.y = -fl * 0.24; g.add(cuffF);
            const kn = new THREE.Mesh(bagGeo(armOpts.rh * 0.5, armOpts.rh * 0.85, armOpts.rh * 0.9), m); kn.position.set(a.s * armOpts.rh * 0.34, -armOpts.L2 + armOpts.rh * 0.1, 0); g.add(kn);
          } else for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.TorusGeometry(rf * 1.36, 0.004, 4, 10), toon(0xd8c098)); l.rotation.x = Math.PI / 2; l.position.y = -fl * (0.34 + k * 0.2); g.add(l); }
        }
        glowLine(g, new THREE.TorusGeometry(rf * 1.42, 0.006, 4, 12), 0, -fl * 0.62, 0, Math.PI / 2);
        inkG(g); a.fore.add(g); gs.push(g);
      }
    } else {
      for (const L of legs) {
        const g = new THREE.Group(), gf = new THREE.Group(), Ls = legOpts.Ls, rs = legOpts.rs;   // gf: what goes on the foot, and turns with it
        if (look === 'sandal') {
          for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.TorusGeometry(rs * 1.05, 0.006, 4, 10), m); st.rotation.x = Math.PI / 2; st.position.y = -Ls * (0.72 + k * 0.08); g.add(st); }
          const sole = new THREE.Mesh(bootGeo(legOpts.foot * 1.06, legOpts.fh * 1.06, legOpts.fw * 1.1, legOpts.ah), m); sole.scale.y = 0.42; sole.position.y = -legOpts.ah * 0.58; gf.add(sole);
        } else {
          g.add(new THREE.Mesh(shaftGeo(Ls, rs, 1.07, look === 'greave' ? 0.44 : 0.36), m));
          const toe = new THREE.Mesh(bootGeo(legOpts.foot, legOpts.fh, legOpts.fw, legOpts.ah), m); toe.scale.set(1.09, 1.0, 1.045); toe.position.y = 0.003; gf.add(toe);
          if (look === 'greave') {
            const plate = new THREE.Mesh(new THREE.CylinderGeometry(rs * 1.62, rs * 1.48, Ls * 0.7, 10, 1, true, -1.1, 2.2), m); plate.material.side = THREE.DoubleSide; plate.position.y = -Ls * 0.5; g.add(plate);
            const cop = new THREE.Mesh(new THREE.SphereGeometry(rs * 1.3, 10, 6), m); cop.scale.set(1, 0.8, 0.7); cop.position.set(0, 0, rs * 0.7); g.add(cop);
          }
        }
        glowLine(g, new THREE.BoxGeometry(0.008, Ls * 0.5, 0.008), 0, -Ls * 0.55, rs * 1.6);
        inkG(g); inkG(gf); L.knee.add(g); L.ankle.add(gf); gs.push(g, gf);
      }
    }
    return { gs, m, key };
  }
  /* the cloak's own trim: a fur collar, rows of feathers, and a Relic's glow in the cloth */
  let cloakTrim = null;
  function setCloakLook(look, glow) {
    if (cloakTrim) { capeG.remove(cloakTrim); cloakTrim = null; }
    capeMat.emissive.set(glow ?? 0x000000); capeMat.emissiveIntensity = glow != null ? 0.3 : 0;
    if (!look && glow == null) return;
    cloakTrim = new THREE.Group();
    if (look === 'fur') { const fur = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 6, 16, Math.PI * 1.2), capeMat); fur.rotation.x = Math.PI / 2; fur.rotation.z = Math.PI * 0.9; fur.scale.set(bw * 1.2, 1, 0.9); fur.position.set(0, 0.395, -0.01); cloakTrim.add(fur); }
    if (look === 'feather') for (let row = 0; row < 4; row++) for (let k = -2; k <= 2; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 4), capeMat); f.rotation.x = Math.PI; f.userData.on = (row * 2 + 1) * 5 + k + 2; cloakTrim.add(f); }
    if (glow != null) { for (let r = 0; r < 8; r++) { const line = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.106, 0.008), seamMat(glow)); line.userData.noOutline = true; line.userData.on = r * 5 + 2; line.userData.seam = true; cloakTrim.add(line); } }
    inkG(cloakTrim); capeG.add(cloakTrim);
  }

  const A = {
    cartoon: true,   // squash & stretch is built into this rig
    root, body, torso, head, hat, relic, nur, mats, arms, legs,
    get weapon() { return weapon; }, get wPivot() { return wPivot; }, get wHold() { return wHold; }, get offhand() { return off; },
    /* take up another kind of weapon (see armsKit): the main hand's piece, the other hand's if any, and how it's held */
    setArms(cls) {
      const K = armsKit(cls);
      const vis = weapon.visible;
      weapon.parent && weapon.parent.remove(weapon); if (off) { off.parent && off.parent.remove(off); off = null; }
      if (arrow) { arrow.parent && arrow.parent.remove(arrow); arrow = null; }
      kind = K.pose; kit = K; fists = cls === 'fists';
      W = kind === 'bow' ? arms[1] : arms[0]; Fr = kind === 'bow' ? arms[0] : arms[1];
      wPivot = W.upper; wHold = W.grip; s = W.s;
      drinkFlask.parent && drinkFlask.parent.remove(drinkFlask); Fr.grip.add(drinkFlask);
      weapon = K.main; weapon.visible = vis; inkG(weapon); (slung ? backMount : wHold).add(weapon);
      if (K.off) { off = K.off; inkG(off); Fr.grip.add(off); }
      if (kind === 'bow') { arrow = makeArrow(); arrow.visible = false; inkG(arrow); Fr.grip.add(arrow); }
      defKind = kind === 'spear' || kind === 'none' ? 4 : kind === 'axe' ? 3 : 1;
      return weapon;
    },
    get cape() { return capeG; },
    /* put a cape on (a colour) or take it off (null) */
    setCape(color) {
      if (color == null) { if (capeG) capeG.visible = false; return; }
      if (!capeG) makeCape(color);
      capeMat.color.set(color); if (fine) fine.dye(color); capeG.visible = true;
    },
    get hasCape() { return !!(capeG && capeG.visible); },
    /* what else he wears, each shown only while it's on. Each slot takes null (nothing) or { c: colour, look, glow }:
       body — 'vest' (a jerkin, pads), 'chain' (ringmail), 'plate' (scales/plates, big pauldrons), 'robe' (to the knee);
       hands — 'bracer', 'gauntlet' (plated, with knuckle guards), 'wrap'; feet — 'boot', 'greave' (shin plates), 'sandal'.
       glow: a Relic's Hurst in it — the piece glows faintly, with bright seams. */
    setOutfit(o2 = {}) {
      for (const slot of ['body', 'hands', 'feet']) {
        if (!(slot in o2)) continue;
        let spec = o2[slot]; if (spec != null && typeof spec !== 'object') spec = { c: spec };
        const cur = outfit[slot], look = spec ? spec.look || (slot === 'body' ? 'vest' : slot === 'hands' ? 'bracer' : 'boot') : null, key = spec ? look + ':' + (spec.glow ?? '') : null;
        if (body3 && body3.wear(slot, spec, look)) continue;
        if (cur && cur.key !== key) { cur.gs.forEach(g => g.parent && g.parent.remove(g)); outfit[slot] = null; }
        if (!spec) continue;
        if (!outfit[slot]) outfit[slot] = buildPiece(slot, look, spec.glow, key);
        outfit[slot].m.color.set(spec.c ?? 0x7a5a3a);
      }
      if ('cloakLook' in o2 && capeG) setCloakLook(o2.cloakLook, o2.cloakGlow);
    },
    /* st: { speed, onGround, t, swing: null | { kind: 1|2|3|4, p: 0..1 } | number, windup, attack,
             heat, drink, talking, thrown, duat } */
    animate(dt, st) {
      const t = st.t || 0, spd = st.speed || 0;
      const onGround = st.onGround !== false;
      const air = !onGround;
      // the stride follows a smoothed speed, so starting, stopping and slowing blend instead of snapping between walk and idle
      kS = lerp(kS, onGround ? clamp(spd / 7, 0, 1.3) : 0, 1 - Math.exp(-10 * dt));
      airK = lerp(airK, air ? 1 : 0, 1 - Math.exp(-14 * dt));
      const k = kS, moving = k > 0.035, walkK = clamp(k / 0.15, 0, 1);   // walkK: 0 standing .. 1 properly under way
      // the stride: so many a second for the speed, each foot down for its share of it, and the ground it covers meanwhile
      goS = lerp(goS, onGround ? Math.min(spd, 15) : 0, 1 - Math.exp(-14 * dt));   // the pace his legs keep: his real one, right up to a flat sprint
      const vS = Math.max(goS, moving ? Math.min(spd, 14) * 0.5 : 0), duty = dutyOf(vS), fq = Math.max(cadence(vS), vS * duty / (LEG * 1.28)), runK = clamp((vS - 3) / 3.6, 0, 1), sprK = clamp((vS - 8) / 3.5, 0, 1);
      cyc = (cyc + dt * fq * walkK) % 1; phase = cyc * TAU;
      moveT = moving ? moveT + dt : 0;
      // which way he is really going (in his own frame), how fast he turns, how hard he speeds up or slows
      {
        const rx = root.position.x, rz = root.position.z, ryw = root.rotation.y;
        let want = 0;
        if (lastX !== null && dt > 1e-4) {
          const vx = (rx - lastX) / dt, vz = (rz - lastZ) / dt, c = Math.cos(ryw), sn = Math.sin(ryw);
          const lx = vx * c - vz * sn, lz = vx * sn + vz * c, mv = Math.hypot(lx, lz);
          if (mv > 0.9 && mv < 40 && spd > 0.4 && onGround) want = Math.atan2(lx, lz);
          const dy = Math.atan2(Math.sin(ryw - lastYaw), Math.cos(ryw - lastYaw)) / dt;
          yawRate = lerp(yawRate, clamp(dy, -9, 9), 1 - Math.exp(-7 * dt));
          accS = lerp(accS, clamp((spd - lastSpd) / dt, -40, 40), 1 - Math.exp(-9 * dt));
        }
        mvA += Math.atan2(Math.sin(want - mvA), Math.cos(want - mvA)) * (1 - Math.exp(-12 * dt));
        lastX = rx; lastZ = rz; lastYaw = ryw; lastSpd = spd;
      }
      const upW = s * Math.cos(TAU * (cyc - 0.03)), upF = -upW;          // each arm goes forward with the other side's leg
      let gliding = false;
      for (let i = 0; i < root.children.length; i++) { const c = root.children[i]; if (c.isGroup && c.visible && c.userData.glider) { gliding = true; break; } }   // only a glider marked as one: anything else carried (an amulet, a basket) is not a reason to lie flat out
      if (st.glide != null) gliding = !!st.glide;
      glide = lerp(glide, gliding ? 1 : 0, 1 - Math.exp(-(gliding ? 7 : 10) * dt));
      // vertical speed, read off the root, drives stretch going up and the squash on landing
      const ry = root.position.y, vy = lastY === null || dt <= 0 ? 0 : clamp((ry - lastY) / dt, -30, 30); lastY = ry;
      vyS = lerp(vyS, vy, 1 - Math.exp(-12 * dt));
      if (wasAir && onGround && airK > 0.4) sqV -= clamp(0.9 + Math.abs(vyS) * 0.12, 0.9, 2.6);   // land: squash
      if (!wasAir && air) sqV += 1.2;                                                                // take off: stretch
      wasAir = air;

      // which swing (main passes {kind,p}; others pass windup/attack numbers)
      let sw = st.swing && typeof st.swing === 'object' ? st.swing : null;
      const atk = Math.max(st.attack || 0, typeof st.swing === 'number' ? st.swing : 0), wind = st.windup || 0;
      let want = sw ? 1 : 0;
      if (!sw && (atk > 0.02 || wind > 0.02)) { synth.kind = defKind; synth.p = atk > 0.02 ? 0.5 + 0.5 * (1 - atk) : 0; sw = synth; want = atk > 0.02 ? 1 : Math.min(1, wind * 1.6); }
      swingBlend = lerp(swingBlend, want, 1 - Math.exp(-(want > swingBlend ? 30 : 8) * dt));
      const b = swingBlend;

      // ---- the weapon: in the hand for a fight, slung across the back the rest of the time ----
      const wanted = (!!sw || !!st.guard || wind > 0.02 || atk > 0.02 || st.armed === true || kit.shield || kind === 'none' || kind === 'flask' || kind === 'whip') && !st.carry;
      idleT = wanted ? 0 : idleT + dt;
      const sling = !!st.carry || !!st.swim || (idleT > 1.6 && st.armed !== true);
      if (sling !== slung) { slung = sling; (slung ? backMount : wHold).add(weapon); }
      // ---- the weapon hand at rest ----
      const sway = lerp(Math.sin(t * 1.6) * 0.008, upW * (0.1 + 0.08 * runK), walkK);   // arms swing against the legs
      if (kind === 'spear') { iT.set(s * 0.25, -0.06, 0.11 + sway * 0.5); iD.set(0, 1, 0.1); iB.set(1, 0, 0); }
      else if (kind === 'staff') { iT.set(s * 0.22, -0.02, 0.2 + sway * 0.4); iD.set(-s * 0.35, 1, 0.25); iB.set(0, 0, 1); }   // held across, both ends free
      else if (kind === 'whip') { iT.set(s * 0.25, -0.13, 0.12 + sway); iD.set(0, 0.35, 1); iB.set(s, 0, 0); }                // handle forward, the lash hanging
      else if (kind === 'bow') { iT.set(s * 0.24, -0.12, 0.08 + sway); iD.set(0, 1, 0.5); iB.set(1, 0, 0); }
      else if (kind === 'sword') { iT.set(s * 0.24, -0.15, 0.1 + sway); iD.set(s * 0.12, -0.25, 1); iB.set(0, -1, 0); }
      else if (kind === 'axe') { iT.set(s * 0.2, 0.1 + sway * 0.2, 0.16); iD.set(s * 0.22, 0.72, -0.62); iB.set(s * 0.6, 0.4, 0.6); }
      else { iT.set(s * 0.23, -0.15, 0.04 + sway); iD.set(0, 1, 0.2); iB.set(-s, 0, 0); }
      if (kind !== 'axe' && kind !== 'spear' && kind !== 'staff') { iT.y += walkK * runK * (0.2 + 0.07 * upW); iT.z += walkK * runK * 0.1 * upW; iT.x -= s * walkK * runK * 0.05 * Math.max(0, upW); }   // a run: the elbow bends and pumps
      else iT.y += walkK * runK * 0.025 * upW;

      // ---- the swing ----
      let tw = 0, ln = walkK * (0.04 + 0.17 * runK + 0.11 * sprK) + clamp(accS * 0.011, -0.14, 0.16) * (onGround ? 1 : 0), crouch = 0, stance = 0, hipT = 0, lunge = 0;
      if (sw) {
        const p = clamp(sw.p, 0, 1);
        // drawn back first (anticipation), then through fast, then carried on and settled
        const q = clamp((p - 0.18) / 0.34, 0, 1), e = p < 0.18 ? -0.2 * Math.sin(p / 0.18 * Math.PI / 2) : -0.2 + 1.2 * (1 - Math.pow(1 - q, 2.4)) * Math.min(1, q * 3) + (p > 0.52 ? 0.07 * Math.sin((p - 0.52) / 0.48 * Math.PI) : 0);
        const e01 = clamp(e, 0, 1);
        stance = 1;
        if (kind === 'bow') {
          sT.set(0.08, 0.36, 0.46); sD.set(-0.12, 1, 0); sB.set(1, 0, 0); tw = -0.35;
        } else if (sw.kind === 1 || sw.kind === 2) {
          const th = sw.kind === 1 ? lerp(-2.0, 1.9, e) : lerp(1.9, -2.0, e);
          sT.set(-0.06 + Math.sin(th) * 0.46, 0.14, Math.cos(th) * 0.46); sD.set(Math.sin(th), 0.08, Math.cos(th));
          if (sw.kind === 1) sB.set(Math.cos(th), 0, -Math.sin(th)); else sB.set(-Math.cos(th), 0, Math.sin(th));
          tw = th * 0.4; ln = 0.12 + 0.16 * Math.sin(e01 * Math.PI) + 0.06 * e01; crouch = 0.05 + 0.07 * Math.sin(e01 * Math.PI); hipT = th * 0.36; lunge = -0.02 + 0.15 * e01;
        } else if (sw.kind === 3) {
          const ph = lerp(-2.4, 0.75, e);
          sD.set(0, -Math.sin(ph), Math.cos(ph));
          sT.set(-0.03, 0.42, 0.02).addScaledVector(sD, 0.34);
          sB.set(0, -Math.cos(ph), -Math.sin(ph));
          ln = lerp(-0.26, 0.6, e01) - 0.1 * Math.min(0, e) * 4; crouch = -0.03 + 0.2 * e01 * e01; lunge = -0.06 + 0.22 * e01;
        } else {
          const th = Math.sin(p * Math.PI);
          sT.set(s * 0.1, 0.24, lerp(0.02, 0.5, th)); sD.set(0, 0.03, 1); sB.set(-s, 0, 0);
          if (kind === 'none' || kind === 'flask') sD.set(0, 1, 0.3);
          tw = s * 0.4 * th; ln = 0.2 * th; crouch = 0.03 + 0.07 * th; lunge = 0.16 * th; hipT = s * 0.22 * th;
        }
        wT.lerpVectors(iT, sT, b); wD.lerpVectors(iD, sD, b); wB.lerpVectors(iB, sB, b);
      } else { wT.copy(iT); wD.copy(iD); wB.copy(iB); }
      if (glide > 0.01) { sT.set(s * (SX + 0.5), SH + 0.01, -0.03); wT.lerp(sT, glide); sD.set(s, 0, 0); wD.lerp(sD, glide); }   // arms flung straight out

      // ---- the guard: the weapon up across him, knees bent, behind it ----
      guardK = lerp(guardK, st.guard && !sw ? 1 : 0, 1 - Math.exp(-(st.guard ? 30 : 12) * dt));
      if (guardK > 0.01) {
        sT.set(s * 0.1, 0.36, 0.4); wT.lerp(sT, guardK); sD.set(-s * 0.85, 0.5, 0.12); wD.lerp(sD, guardK); sB.set(0, 0, 1); wB.lerp(sB, guardK);
        ln = lerp(ln, 0.1, guardK); crouch = Math.max(crouch, 0.09 * guardK); stance = Math.max(stance, st.guard ? 0.9 : 0); tw = lerp(tw, s * 0.22, guardK); hipT = lerp(hipT, s * 0.25, guardK);
      }

      // ---- the free hand ----
      drinkFlask.visible = !!st.drink; twoHands = !!sw && !st.drink && ((sw.kind === 3 && kind !== 'none' && kind !== 'flask' && kind !== 'whip' && !kit.dual && !kit.shield) || !!kit.two);
      if (arrow) arrow.visible = !!sw && b > 0.5;
      if (st.drink) { fT.set(-s * 0.03, 0.5, 0.15); fD.set(0, 0.45, -1); fB.set(1, 0, 0); ln = -0.12; }
      else if (sw && kind === 'bow') { fT.set(-0.02, 0.43, 0.1); fD.set(0, 0, 1); fB.set(0, 1, 0); }
      else if (sw && sw.kind === 3 && kind !== 'none' && kind !== 'flask' && !kit.dual && !kit.shield && kind !== 'whip') { fT.copy(wT).addScaledVector(fD.copy(wD).normalize(), -0.12); fD.copy(wD); fB.copy(wB); }
      else if (kit.dual || kind === 'none' && off) {   // a blade (or a fist) in each hand: the other one mirrors this one, half a beat behind
        const p2 = sw ? clamp(sw.p - 0.2, 0, 1) : 0;
        fT.set(-wT.x, wT.y - (sw ? 0.04 * Math.sin(p2 * Math.PI) : 0), wT.z - (sw ? 0.1 * (1 - p2) : 0)); fD.set(-wD.x, wD.y, wD.z); fB.set(-wB.x, wB.y, wB.z);
      }
      else if (kit.shield) { fT.set(-s * 0.16, 0.22, 0.3 - (sw ? 0.08 * b : 0)); fD.set(0, 1, 0); fB.set(0, 0, 1); }   // the shield up, its face to the front
      else if (kit.two && sw) { fT.copy(wT).addScaledVector(fD.copy(wD).normalize(), kind === 'staff' ? -0.36 : -0.24); fD.copy(wD); fB.copy(wB); }   // both hands on the haft
      else if (st.thrown) { fT.set(-s * 0.18, 0.8, 0.22); fD.set(0, 1, 0); fB.set(-s, 0, 0); }
      else if (st.talking) { fT.set(-s * 0.2, 0.08 + Math.sin(t * 4.3) * 0.05, 0.26 + Math.sin(t * 2.7) * 0.04); fD.set(-s * 0.2, 1, 0.4); fB.set(-s, 0, 0); }
      else {
        fT.set(-s * (0.23 - 0.07 * runK * walkK * Math.max(0, upF)), -0.15 + walkK * (runK * (0.25 + 0.08 * upF) + 0.02 * upF), 0.03 + lerp(-sway, upF * (0.1 + 0.16 * runK), walkK)); fD.set(0, 1, 0.2); fB.set(s, 0, 0);
        if (sw) {
          if (sw.kind === 1 || sw.kind === 2) { sT.set(-s * 0.36, 0.08, -0.04); fT.lerp(sT, b); }
          else { sT.set(-s * 0.26, 0.02, -0.12); fT.lerp(sT, b); }
        }
      }
      if (glide > 0.01) { sT.set(-s * (SX + 0.5), SH + 0.01, -0.03); fT.lerp(sT, glide); fD.lerp(sD.set(-s, 0, 0), glide); }
      if (guardK > 0.01 && !kit.shield) { sT.set(-s * 0.2, 0.42, 0.36); fT.lerp(sT, guardK); fD.lerp(sD.set(0, 1, 0.25), guardK); fB.lerp(sB.set(-s, 0, 0), guardK); }
      if ((st.ride || st.reins) && !sw && !st.drink) { sT.set(-s * 0.12, -0.02, 0.3); fT.lerp(sT, 0.85); fD.set(0, 0.4, 1); fB.set(s, 0, 0); }
      if (!gliding && !sw && airK > 0.01) { const fall = clamp(-vyS / 9, 0, 1); fT.x += -s * (0.1 + 0.14 * fall) * airK; fT.y += (0.1 + 0.26 * fall) * airK; fT.z += 0.06 * airK; }   // arms out for balance, up as he drops

      // ---- pelvis, spine, legs ----
      const roll = st.roll || null;
      rollK = lerp(rollK, roll ? 1 : 0, 1 - Math.exp(-(roll ? 26 : 12) * dt)); if (roll) rollP = clamp(roll.p, 0, 1);
      hurtK = lerp(hurtK, st.hurt || 0, 1 - Math.exp(-(st.hurt > hurtK ? 40 : 9) * dt));
      stK = lerp(stK, stance, 1 - Math.exp(-(stance ? 22 : 7) * dt));
      twist = lerp(twist, tw * Math.max(b, guardK), 1 - Math.exp(-28 * dt));
      hipTurn = lerp(hipTurn, hipT * Math.max(b, guardK), 1 - Math.exp(-26 * dt));
      lungeZ = lerp(lungeZ, lunge * b, 1 - Math.exp(-24 * dt));
      crouchS = lerp(crouchS, crouch * Math.max(b, guardK) + (sw ? 0.02 * b : 0), 1 - Math.exp(-20 * dt));
      lean = lerp(lean, ln * (sw ? Math.max(b, walkK) : 1) * (1 - glide), 1 - Math.exp(-(sw ? 20 : 9) * dt));
      const bank = clamp(-yawRate * 0.045 * Math.min(1, vS / 6), -0.3, 0.3) * walkK * (1 - glide);   // into the turn
      const cm = Math.cos(mvA), sm = Math.sin(mvA);
      // a real walk: the hip of the leg that's reaching goes forward with it, the shoulders turn against the hips,
      // the pelvis rides over the standing leg and dips to the one in the air
      const hipYaw = (0.1 + 0.07 * runK) * Math.cos(phase) * walkK * Math.min(1, k * 3);
      const hipRoll = -0.05 * Math.sin(phase) * walkK * (1 - runK * 0.75) + Math.sin(t * 0.7 + seed) * 0.014 * (1 - walkK);
      const hipX = -0.02 * Math.sin(TAU * (cyc + 0.04)) * walkK * (1 - runK * 0.7) + Math.sin(t * 0.7 + seed) * 0.014 * (1 - walkK) * (1 - stK);
      // how far the ground goes by under a planted foot; the pelvis comes down just enough for the legs to cover it
      const SL = Math.min(vS * duty / fq, LEG * 1.28) * walkK;
      const half = SL * 0.35, hipH = Math.sqrt(Math.max(0.09, LEG * LEG * 0.97 - half * half));
      const stand = Math.min(HIP, legOpts.ah + hipH + 0.02) - 0.012 * walkK * (1 - runK);
      const bob = lerp(Math.sin(t * 2.2) * 0.005, -(0.013 + 0.024 * runK) * Math.cos(2 * phase - runK * duty * TAU), walkK);
      // squash & stretch: a spring, kicked by landings and take-offs, held long while rising, volume kept
      const sqTarget = air ? clamp(vyS * 0.012, -0.05, 0.08) : 0;
      sqV += ((sqTarget - sq) * 140 - sqV * 13) * dt; sq += sqV * dt; sq = clamp(sq, -0.16, 0.14);
      const breath = Math.sin(t * 2.3 + seed) * 0.012 * (1 - walkK * 0.6);
      torso.scale.set(1 - sq * 0.5 - breath * 0.3, 1 + sq + breath, 1 - sq * 0.5 + breath * 0.4);
      swimK = lerp(swimK, st.swim ? 1 : 0, 1 - Math.exp(-6 * dt)); swimPh += dt * (2.2 + Math.min(spd, 6) * 0.35);
      lieK = lerp(lieK, st.lie ? 1 : 0, 1 - Math.exp(-(st.lie ? 7 : 4) * dt));   // he goes down over a moment, not in a snap
      const rollE = rollP * rollP * (3 - 2 * rollP), tuck = rollK * Math.sin(Math.min(1, rollP * 1.08) * Math.PI) ** 0.5, rollA = roll ? rollE * TAU : 0;
      body.position.set(
        hipX + sm * lean * 0.1,
        lerp(stand + bob - crouchS - Math.max(0, -sq) * 0.9 - hurtK * 0.04 + airK * 0.02, rollHip(rollP), tuck),
        lungeZ + cm * lean * 0.12 - hurtK * 0.05 - Math.sin(rollA) * 0.2 * tuck);
      body.rotation.set(
        glide * 1.42 + lean * cm * 0.38 + rollA,   // gliding: laid out flat along the way he's flying, like a hero in the old songs
        hipYaw + hipTurn,
        hipRoll - lean * sm * 0.4 + bank * 0.45);
      torso.rotation.set(
        lean * cm * 0.62 - hurtK * 0.34 + tuck * 1.45 + airK * (vyS > 0 ? -0.06 : 0.12) * (1 - glide),
        twist - hipYaw * 1.75 - hipTurn * 0.25,
        -hipRoll * 1.5 - lean * sm * 0.6 + bank * 0.55 + Math.sin(phase) * 0.03 * walkK * runK);
      if (lieK > 0.001) {   // laid out on his back on the ground, looking straight up
        body.position.set(body.position.x * (1 - lieK), lerp(body.position.y, 0.17, lieK), lerp(body.position.z, -0.35, lieK));
        body.rotation.set(lerp(body.rotation.x, -1.5, lieK), body.rotation.y * (1 - lieK), body.rotation.z * (1 - lieK));
        torso.rotation.set(lerp(torso.rotation.x, 0.06, lieK), torso.rotation.y * (1 - lieK), torso.rotation.z * (1 - lieK));
      }
      if (swimK > 0.001) {   // swimming: laid forward in the water, head up, a breaststroke
        body.position.set(body.position.x * (1 - swimK), lerp(body.position.y, HIP + 0.05, swimK), body.position.z * (1 - swimK));
        body.rotation.set(lerp(body.rotation.x, 1.15, swimK), body.rotation.y * (1 - swimK), Math.sin(swimPh) * 0.06 * swimK);
        torso.rotation.set(lerp(torso.rotation.x, -0.15, swimK), torso.rotation.y * (1 - swimK), torso.rotation.z * (1 - swimK));
      }
      // the feet: each one on its own spot of ground, carried forward when its turn comes
      const offG = Math.max(airK, swimK, lieK, glide, rideK, tuck); if (LAND.height && offG < 0.98) root.updateWorldMatrix(true, false);
      const lowG = Math.min(0, under[0].y || 0, under[1].y || 0), highG = Math.max(0, Math.min(under[0].y || 0, under[1].y || 0)); sinkG = lerp(sinkG, clamp(lowG + highG, -0.2, 0.2), 1 - Math.exp(-16 * dt)); body.position.y += sinkG * (1 - offG);   // the hips come down for the foot that stands lower
      body.updateMatrix(); bodyInv.copy(body.matrix).invert();
      const HF = (0.045 + 0.2 * runK + 0.1 * sprK) * walkK, rising = clamp(vyS / 6 + 0.5, 0, 1);
      for (let i = 0; i < 2; i++) {
        const L = legs[i], lead = L.s === -s;   // the leg opposite the weapon hand leads in a fight
        // standing: feet a little apart and turned out; braced for a blow, the lead foot steps out and the other digs in
        footT.set(L.hip.x * (1.25 + 0.75 * stK), legOpts.ah, (i ? -0.025 : 0.03) + stK * (lead ? 0.17 + lungeZ * 1.6 : -0.19));
        const I = footI[i], dI = I.distanceTo(footT);
        I.lerp(footT, 1 - Math.exp(-(stK > 0.5 ? 20 : 12) * dt));
        const lift = Math.min(0.07, dI * 0.45);   // a foot that has to move is picked up, not slid
        let fx = I.x, fy = I.y + lift, fz = I.z, pitch = lift * 3, splay = L.s * 0.2 * (1 - walkK);
        if (walkK > 0.001) {
          footPath((cyc + (i ? 0.5 : 0)) % 1, duty, SL, HF, runK, FP, EFOOT);
          const gx = L.hip.x * lerp(1.05, 0.5, runK) + sm * FP.z, gz = cm * FP.z + 0.03 + lean * 0.1;
          fx = lerp(fx, gx, walkK); fy = lerp(fy, legOpts.ah + FP.y, walkK); fz = lerp(fz, gz, walkK); pitch = lerp(pitch, FP.pitch * (0.35 + 0.65 * Math.abs(cm)), walkK);
        }
        if (offG < 0.98) { const O = underfoot(root, fx, fz, under[i], dt, splay), kg = 1 - offG; fy += O.y * kg; pitch -= O.tip * kg * (FP.y * walkK > 0.03 ? 0.4 : 1); }
        if (airK > 0.001) {   // off the ground: one knee up on the way up, both legs reaching down for the landing
          const hy = body.position.y - 0.02, up = i ? 1 : 0;
          const ax = L.hip.x * lerp(1.5, 1.1, rising), ay = hy - lerp(0.6 + up * 0.03, up ? 0.38 : 0.6, rising), az = lerp(up ? 0.1 : -0.1, up ? 0.2 : -0.24, rising);
          fx = lerp(fx, ax, airK); fy = lerp(fy, ay, airK); fz = lerp(fz, az, airK); pitch = lerp(pitch, 0.55, airK);
        }
        footB.set(fx, fy, fz).applyMatrix4(bodyInv);
        if (tuck > 0.001) { footT.set(L.hip.x * 1.1, -0.02 - 0.2, 0.3); footB.lerp(footT, tuck); pitch = lerp(pitch, 0.2, tuck); }   // rolling: knees to the chest
        if (swimK > 0.001) { const kick = Math.sin(swimPh * 2 + i * Math.PI); footT.set(L.hip.x * (1.3 + 0.5 * Math.max(0, Math.sin(swimPh))), -0.02 - LEG * 0.9, -0.12 + kick * 0.12); footB.lerp(footT, swimK); pitch = lerp(pitch, 1.2, swimK); }
        if (lieK > 0.001) { footT.set(L.hip.x * 1.5, -0.02 - LEG * 0.97, 0.05 + (i ? 0.07 : 0)); footB.lerp(footT, lieK); pitch = lerp(pitch, 0.6, lieK); }
        poseLeg(L, footB, pitch - body.rotation.x * (1 - tuck) * (1 - lieK), splay);
        if (glide > 0.01 || rideK > 0.01) { const r = L.thigh.rotation, kk = Math.max(glide, rideK); r.set(r.x, r.y * (1 - kk), r.z * (1 - kk)); L.ankle.rotation.set(L.ankle.rotation.x, 0, 0); }
      }
      if (glide > 0.01) {   // tucked for the glide, eased in with it
        const G2 = [[0.04, 0.06], [0.1, 0.12]];   // legs straight out behind, together
        legs.forEach((L, i) => { L.thigh.rotation.x = lerp(L.thigh.rotation.x, G2[i][0], glide); L.knee.rotation.x = lerp(L.knee.rotation.x, G2[i][1], glide); L.ankle.rotation.x = lerp(L.ankle.rotation.x, 0.5, glide); });
      }
      // astride a mount: hips in the saddle, thighs forward and apart round its back, shins down its flanks;
      // a little lean into the going, and the body gives with each stride instead of riding it stiff
      rideK = lerp(rideK, st.ride || st.sit ? 1 : 0, 1 - Math.exp(-12 * dt));   // (sat on a bench or a log: the same fold, knees together)
      if (rideK > 0.01) {
        const rs = st.rideSpeed || 0, gait = st.rideBob || 0;
        legs.forEach(L => {
          const side = Math.sign(L.thigh.position.x) || 1;
          L.thigh.rotation.x = lerp(L.thigh.rotation.x, st.sit ? -1.5 : -1.3, rideK); L.knee.rotation.x = lerp(L.knee.rotation.x, st.sit ? 1.5 : 1.35, rideK);
          L.thigh.rotation.z = lerp(L.thigh.rotation.z, side * (st.sit ? 0.08 : 0.42), rideK); L.ankle.rotation.x = lerp(L.ankle.rotation.x, -0.15, rideK);
        });
        body.position.set(body.position.x * (1 - rideK), lerp(body.position.y, HIP - gait * 0.05, rideK), body.position.z * (1 - rideK));
        body.rotation.x *= 1 - rideK; body.rotation.z *= 1 - rideK;
        torso.rotation.x = lerp(torso.rotation.x, 0.1 + Math.min(rs / 20, 1) * 0.28 + gait * 0.06, rideK);
        torso.rotation.z = lerp(torso.rotation.z, st.rideRoll || 0, rideK);
      }
      if (tuck > 0.001) {   // rolling: arms in tight
        sT.set(s * 0.14, 0.12, 0.2); wT.lerp(sT, tuck * 0.8); sT.set(-s * 0.14, 0.1, 0.22); fT.lerp(sT, tuck);
      }
      if (hurtK > 0.01) { fT.y += hurtK * 0.1; fT.z += hurtK * 0.08; }
      // the head lags the body and overshoots it a little: follow-through
      const hxT = (st.drink ? -0.35 : (st.talking ? Math.sin(t * 6) * 0.06 : 0) - lean * cm * 0.72) + Math.sin(phase * 2 - 0.9) * 0.035 * walkK + sq * 0.6 - hurtK * 0.3 + tuck * 0.8 - (rideK > 0.01 ? torso.rotation.x * 0.6 * rideK : 0);
      const hyT = -twist * 0.6 + Math.sin(t * 0.5 + seed) * 0.18 * (1 - walkK) * (1 - b) + lookX * 0.35;
      headXV += ((hxT - headX) * 160 - headXV * 16) * dt; headX += headXV * dt;
      headY = lerp(headY, hyT, 1 - Math.exp(-9 * dt));
      head.rotation.set(headX - glide * 1.15 - swimK * 0.95, headY + hipYaw * 0.75 + clamp(yawRate * 0.05, -0.35, 0.35) * walkK, -(body.rotation.z + torso.rotation.z) * 0.7);   // (flat out, he still looks ahead)   // the head stays on the road ahead
      // the cap rides on the head and trails its motion
      hatXV += ((-0.12 - headXV * 0.035 + sqV * 0.04 - hatX) * 120 - hatXV * 9) * dt; hatX += hatXV * dt;
      hat.rotation.x = clamp(hatX, -0.4, 0.2);
      hat.rotation.z = Math.sin(t * 1.7) * 0.02 - body.rotation.z * 0.5;
      // eyes: blink every few seconds (twice now and then), glance about, settle forward in a fight
      blinkT -= dt;
      if (blinkT <= 0) { blink = 1; blinkT = Math.random() < 0.2 ? 0.22 : 2 + Math.random() * 3.5; }
      blink = Math.max(0, blink - dt * 7);
      const lidK = 1 - Math.sin(Math.min(1, blink) * Math.PI) * 0.92;
      lookT -= dt;
      if (lookT <= 0) { lookT = 0.8 + Math.random() * 2.2; lookTX = sw ? 0 : (Math.random() - 0.5) * 1.4; lookTY = sw ? 0 : (Math.random() - 0.5) * 0.6; }
      lookX = lerp(lookX, lookTX, 1 - Math.exp(-18 * dt)); lookY = lerp(lookY, lookTY, 1 - Math.exp(-18 * dt));
      FS.blink = Math.sin(Math.min(1, blink) * Math.PI); FS.lookX = lookX; FS.lookY = lookY;
      for (const E of eyes) { E.g.scale.y = lidK; E.pupil.position.set(lookX * 0.006, lookY * 0.005, 0); }
      // brows: knit for a fight, lift as they talk
      browK = lerp(browK, sw ? -1 : st.talking ? 0.6 + Math.sin(t * 3.1) * 0.4 : 0, 1 - Math.exp(-10 * dt));
      for (const B of brows) { B.g.rotation.z = B.z0 + B.s * Math.max(0, -browK) * 0.28 - B.s * Math.max(0, browK) * 0.1; B.g.position.y = 0.052 + browK * 0.006; }
      // talk: the jaw flaps in syllables
      talkK = lerp(talkK, st.talking ? 1 : 0, 1 - Math.exp(-12 * dt));
      const syl = Math.max(0, Math.sin(t * 13 + Math.sin(t * 5.3) * 2)) * talkK;
      FS.talk = syl; FS.brow = browK;
      mouthIn.scale.y = 0.05 + syl * 0.75; mouthIn.visible = syl > 0.02; mouth.position.y = -0.06 + syl * 0.004;
      if (slung && !sw) { wT.set(s * (0.23 - 0.07 * runK * walkK * Math.max(0, upW)), -0.15 + walkK * (runK * (0.25 + 0.08 * upW) + 0.02 * upW), 0.03 + upW * (0.1 + 0.16 * runK) * walkK); wD.set(0, 1, 0.2); wB.set(-s, 0, 0); if (tuck > 0.001) { sT.set(s * 0.14, 0.12, 0.2); wT.lerp(sT, tuck * 0.8); } }   // an empty hand swings like the other
      if (swimK > 0.001) {   // reach forward together, sweep out round to the sides, draw in under the chest
        const c = (swimPh % TAU) / TAU, rx = c < 0.4 ? lerp(0.1, 0.12, c / 0.4) : c < 0.75 ? lerp(0.12, 0.45, (c - 0.4) / 0.35) : lerp(0.45, 0.1, (c - 0.75) / 0.25), rz = c < 0.4 ? lerp(0.2, 0.62, c / 0.4) : c < 0.75 ? lerp(0.62, 0.15, (c - 0.4) / 0.35) : 0.2;
        sT.set(s * rx, 0.3, rz); wT.lerp(sT, swimK); wD.set(s * 0.3, 0.2, 1); sT.set(-s * rx, 0.3, rz); fT.lerp(sT, swimK); fD.set(-s * 0.3, 0.2, 1);
      }
      if (lieK > 0.001) { sT.set(s * 0.42, 0.12, 0.06); wT.lerp(sT, lieK); wD.set(s, 0.2, 0.3); sT.set(-s * 0.4, 0.2, 0.08); fT.lerp(sT, lieK); fD.set(-s, 0.3, 0.3); }   // arms flung out
      // standing about with nothing to do, now and then a little piece of business
      {
        const idle = !sw && !st.talking && !st.carry && !st.drink && !st.ride && !st.sit && !st.lie && !st.swim && walkK < 0.05 && onGround && !st.roll && glide < 0.05;
        if (idle) { gestT -= dt; if (!gest && gestT <= 0) { gest = { kind: Math.floor(Math.random() * 4), t: 0, dur: 2.2 + Math.random() * 1.6 }; } } else { gestT = Math.max(gestT, 2.5); gest = null; }
        if (gest) { gest.t += dt; if (gest.t > gest.dur) { gest = null; gestT = 5 + Math.random() * 10; } }
        const want = gest ? Math.min(1, gest.t / 0.45, (gest.dur - gest.t) / 0.45) : 0;
        gestK = lerp(gestK, want, 1 - Math.exp(-12 * dt));
        if (gestK > 0.001 && gest) {
          const w = gestK, kd = gest.kind, wig = Math.sin(t * 9) * 0.02;
          if (kd === 0) { sT.set(-s * 0.06, 0.62 + wig, 0.04); fT.lerp(sT, w); fD.set(0, -0.3, 1); }                                  // scratches the back of his head
          else if (kd === 1) { sT.set(-s * 0.2, 0.72, 0.02); fT.lerp(sT, w); if (slung) { sT.set(s * 0.2, 0.72, 0.02); wT.lerp(sT, w); } }   // a stretch, arms up
          else if (kd === 2) { sT.set(-s * 0.12, 0.42, -0.06); fT.lerp(sT, w); }                                                   // rubs the back of his neck
          else { sT.set(-s * 0.2, -0.02, -0.02); fT.lerp(sT, w); fD.set(-s, -0.4, 0); if (slung) { sT.set(s * 0.2, -0.02, -0.02); wT.lerp(sT, w); wD.set(s, -0.4, 0); } }   // hands on hips
          if (kd === 1) torso.rotation.x -= 0.12 * w;
        }
      }
      if (st.carry) { wT.set(s * 0.27, 0.06, 0.36); wD.set(0, 1, 0.15); wB.set(-s, 0, 0); fT.set(-s * 0.27, 0.06, 0.36); fD.set(0, 1, 0.15); fB.set(s, 0, 0); }   // both arms round what he's carrying
      poseArm(W, wT, wD, wB);
      poseArm(Fr, fT, fD, fB); if (!body3) { W.hold(held(W)); Fr.hold(held(Fr)); }
      // the shade at his feet: under the pelvis, gone when he leaves the ground or sits a mount
      { const sk = Math.max(0, 1 - airK * 1.6) * (1 - rideK) * (1 - glide) * (1 - lieK) * (1 - swimK); shade.visible = sk > 0.02; shade.material.opacity = 0.8 * sk; shade.position.set(body.position.x, 0.03, body.position.z * 0.6); shade.scale.setScalar(1 + stK * 0.35 + tuck * 0.3); }

      if (wing) { wing.visible = glide > 0.08; wing.scale.set(Math.max(0.01, glide), 1, 1); cape.visible = glide < 0.5; if (fine) fine.mesh.visible = cape.visible; if (cloakTrim) cloakTrim.visible = cape.visible; }
      if (robe && robe.of && robe.of.parent && robe.of.visible && !body3) robeTick();
      if (cape && cape.visible && capeG.visible && dt > 0) { capeSim.floor = onGround && !st.ride && !st.sit && !st.swim && !gliding ? root.getWorldPosition(wB).y + (0.02 + 0.06 * Math.max(lieK, tuck)) * root.scale.y : null; capeTick(dt, t, k); }
      if (relic) { relic.rotation.y += dt * 3; relic.userData.glow.scale.setScalar(0.22 + (st.heat || 0) * 0.3 + Math.sin(t * 8) * 0.02); }
      if (nur) nur.position.set(0.55 + Math.sin(t * 1.3) * 0.12, 1.7 + Math.sin(t * 2.1) * 0.12, -0.2);
      if (weapon.userData.glow) weapon.userData.glow.material.opacity = 0.35 + b * 0.65;
      if (weapon.userData.tick) { root.updateWorldMatrix(true, false); weapon.userData.tick(dt, sw ? clamp(sw.p, 0, 1) : -1, root.getWorldPosition(wB).y + (st.floor || 0)); }
      if (off) off.visible = weapon.visible && !st.drink;
      // glowing markings: faint and slow for the Kalo; void-purple when the Duat moves
      // (every Eikar's marks also glow by night: plain Eikar only after dark, the Kalo
      // faintly by day and clearly at night, the Duat-touched whenever the Duat moves)
      if (markGlows.length) {
        const nv = bio.v;
        const g = duat ? Math.max(duat * 0.45, wind, atk, st.thrown ? 1 : 0, st.duat || 0, nv * 0.4)
          : kalo ? (0.35 + Math.sin(t * 1.3) * 0.15) * (0.6 + 0.6 * nv) + (st.duat || 0)
          : (0.3 + Math.sin(t * 1.3) * 0.08) * nv;
        glowA = lerp(glowA, g, 1 - Math.exp(-8 * dt));
        for (const m of markGlows) { m.material.opacity = clamp(glowA, 0, 1); m.visible = glowA > 0.01; m.scale.setScalar((duat ? 0.12 : 0.085) * (0.8 + glowA * 0.6)); }
      }
    },
    flash(v) { mats.forEach(m => m.emissive.setRGB(v + 0.07, v * 0.9 + 0.055, v * 0.8 + 0.04)); if (body3) body3.flash(v); },
    /* v = 0 bright day .. 1 full night: the markings (and grain-dots) glow */
    glow(v) { bio.glow(v); if (body3) body3.glow(v); },
    bio,
  };
  // the full game: a real body on these same bones (people.js). What is carried or worn over it stays.
  for (const g of [weapon, drinkFlask, arrow, capeG, backMount, relic, relic && relic.userData.glow, nur, ...carried]) if (g) g.userData.gear = true;
  const held = arm => (arm === W ? !slung && weapon.visible && (kind !== 'none' || fists) : (!!off && off.visible) || drinkFlask.visible || (!!arrow && arrow.visible) || twoHands);
  body3 = flesh(A, o, { kalo, FS, tunic: tunicMat.color.getHex(), held }); if (body3) for (const m of satchel) { m.position.x -= 0.034; m.position.z -= 0.012; }   // a real body is wider at the hip
  if (body3) { for (const g of [weapon, drinkFlask, arrow, capeG, ...torso.children]) if (g && g.userData.gear) realize(g); A.body3 = body3; const step = A.animate; A.animate = (dt, st) => { step(dt, st); body3.after(dt, st); }; }
  return dress(A, o.model || 'eikar', o.model ? 'eikar' : null);   // played by a model of your own, if rpg/assets/models.json has one for them (assets.js)
}

export function buildTorcain() {
  return buildEikar({
    model: 'torcain', skin: '#8a5a3a', cap: '#3d2618', marking: 0xffb04a, markColor: 0x2a1208, emblem: 0xc89aff, build: 1.1, capTall: 0.72,
    cape: 0x5e1f3e, relic: 0xff8a2a, weapon: 'axe', leg: 0x3c2414, foot: 0x2a160c, beltColor: 0x2c1a10,
    tunic: 0x3e3150, trim: 0xd8a84a, scale: 1.04,
  });
}

export function buildPhorus() {
  return buildEikar({
    model: 'phorus', skin: '#7a8ca2', cap: '#2c3d52', marking: 0x9adfff, emblem: 0x7ad8ff, build: 1.12, capTall: 0.5, kalo: true,
    weapon: 'sword', short: true, back: 'bow', leg: 0x34465a, foot: 0x26323e, beltColor: 0x4a5a6a, tunic: 0x2f5a6e, trim: 0xc8d8e8,
    quiver: 0x3a4a5a, nur: 0xbfeaff, scale: 0.98,
  });
}
/* a memory core — a singing shard of stygian */
export function buildCore() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshToonMaterial({ color: 0x3a2a5a, emissive: 0x9a6aff, emissiveIntensity: 0.9, gradientMap: ramp() }));
  m.scale.y = 1.6; g.add(m); addOutline(m, 0.04, 0x150a24);
  const inner = glowSprite(0xc8a0ff, 2.4, 0.9); g.add(inner);
  const halo = glowSprite(0x8a5aff, 6, 0.3); g.add(halo);
  g.userData = { m, inner, halo };
  return g;
}

/* a face that acts, for folk built outside the Eikar rig: blinks (now and then twice),
   glances, brows that knit for a fight and lift in talk, a mouth that flaps in syllables.
   f: { eyes: [meshes squashed shut to blink], pupils: [meshes that glance],
        brows: [meshes], mouth: mesh, glance: how far the pupils move, lift: how far brows rise }
   Returns update(dt, st); st is the same object passed to animate(). */
export function faceActing(f) {
  const eyes = (f.eyes || []).map(m => ({ m, y: m.scale.y })), pupils = (f.pupils || []).map(m => ({ m, p: m.position.clone() }));
  const brows = (f.brows || []).map(m => ({ m, y: m.position.y, rz: m.rotation.z, s: Math.sign(m.position.x) || 1 }));
  const mouth = f.mouth ? { m: f.mouth, y: f.mouth.scale.y } : null, G = f.glance ?? 0.006, LIFT = f.lift ?? 0.008;
  let blinkT = 1 + Math.random() * 3, blink = 0, lx = 0, ly = 0, lt = 0.5, tx = 0, ty = 0, brK = 0, talkK = 0, t = Math.random() * 10;
  return (dt, st = {}) => {
    t += dt;
    const fight = !!(st.attack || st.windup || st.swing);
    blinkT -= dt;
    if (blinkT <= 0) { blink = 1; blinkT = Math.random() < 0.2 ? 0.22 : 2 + Math.random() * 3.5; }
    blink = Math.max(0, blink - dt * 7);
    const lid = 1 - Math.sin(Math.min(1, blink) * Math.PI) * 0.92;
    for (const e of eyes) e.m.scale.y = e.y * lid;
    lt -= dt;
    if (lt <= 0) { lt = 0.8 + Math.random() * 2.2; tx = fight ? 0 : (Math.random() - 0.5) * 2; ty = fight ? 0 : (Math.random() - 0.5) * 0.8; }
    lx = lerp(lx, tx, 1 - Math.exp(-18 * dt)); ly = lerp(ly, ty, 1 - Math.exp(-18 * dt));
    for (const p of pupils) p.m.position.set(p.p.x + lx * G, p.p.y + ly * G * 0.7, p.p.z);
    brK = lerp(brK, fight ? -1 : st.talking ? 0.6 + Math.sin(t * 3.1) * 0.4 : 0, 1 - Math.exp(-10 * dt));
    for (const b of brows) { b.m.position.y = b.y + brK * LIFT; b.m.rotation.z = b.rz - b.s * Math.max(0, -brK) * 0.25; }
    if (mouth) {
      talkK = lerp(talkK, st.talking ? 1 : 0, 1 - Math.exp(-12 * dt));
      mouth.m.scale.y = mouth.y * (1 + Math.max(0, Math.sin(t * 13 + Math.sin(t * 5.3) * 2)) * talkK * 3.5);
    }
  };
}

/* the film's cartoon timing for any creature or folk with its own animate(): the whole body
   squashes when it lands, crouches into a wind-up (anticipation), stretches into the strike and
   a little while rising — a damped spring, so it overshoots and settles. It scales the root
   around whatever scale the game gave it, and leaves the creature's own motion untouched. */
export function cartoon(a, amt = 1) {
  if (!a || !a.animate || !a.root || a.cartoon) return a;
  a.cartoon = true;
  celAll(a.root);
  const inner = a.animate, root = a.root, base = new THREE.Vector3(), applied = new THREE.Vector3();
  let sq = 0, v = 0, lastY = null, vyS = 0, has = false;
  a.animate = function (dt, st = {}) {
    const out = inner.call(this, dt, st);
    if (!(dt > 0)) return out;
    if (!has || !root.scale.equals(applied)) { base.copy(root.scale); has = true; }   // the game rescaled it: that's the new rest shape
    const y = root.position.y, vy = lastY === null ? 0 : clamp((y - lastY) / dt, -30, 30); lastY = y;
    const pv = vyS; vyS = lerp(vyS, vy, 1 - Math.exp(-12 * dt));
    if (pv < -3 && (vyS - pv) / dt > 30) v -= clamp(-pv * 0.07, 0.3, 1.4);            // hit the ground
    const target = clamp(vyS * 0.006, -0.03, 0.05) + (st.attack || 0) * 0.07 - (st.windup || 0) * 0.06;
    v += ((target * amt - sq) * 120 - v * 12) * dt; sq = clamp(sq + v * dt, -0.15, 0.15);
    root.scale.set(base.x * (1 - sq * 0.5), base.y * (1 + sq), base.z * (1 - sq * 0.5));
    applied.copy(root.scale);
    return out;
  };
  return a;
}

/* the body follows the walker's feet, but a stair step is eased instead of popped:
   on the ground, a small jump in height is spread over a few frames; big jumps and air snap */
export function placeWalker(root, P, dt) {
  const y = P.pos.y, prev = P._visY ?? y;
  let vy = y;
  if (P.onGround && Math.abs(y - prev) < 0.9) vy = prev + (y - prev) * (1 - Math.exp(-18 * dt));
  P._visY = vy;
  root.position.set(P.pos.x, vy, P.pos.z);
}

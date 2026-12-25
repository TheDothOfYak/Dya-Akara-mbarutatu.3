// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Things people put up out of doors: a hide tent on crossed
   poles, a windmill's sails, the boards under a round roof's
   eaves. Shapes only; each land places its own.
   ============================================================ */
import * as THREE from 'three';
import { toon, paint } from './gfx.js';
import { mulberry32 } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
/* a round pole from a to b */
export function pole(a, b, r0, r1, mat, seg = 7) {
  const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}

/* a tent of hides over leaning poles lashed at the top: the cloth sags between them, its hem is pegged out,
   and the front (+z) hangs open. r: how wide it stands, h: to where the poles cross */
export function hideTent({ r = 3, h = 3.4, color = 0x2a2236, seed = 1, poles = 8, foot = 0.35 } = {}) {
  const g = new THREE.Group(), rng = mulberry32(seed * 977 + 5), wood = toon(0x4a3626), cloth = toon(color, { side: THREE.DoubleSide, vertexColors: true });
  const N = poles, A = [...Array(N)].map((_, i) => Math.PI / 2 + (i + 0.5) / N * Math.PI * 2 + (i && i < N - 1 ? (rng() - 0.5) * 0.12 : 0)), R = A.map(() => r * (0.94 + rng() * 0.12));
  const at = (i, t) => V(Math.cos(A[i]) * R[i] * (1 - t) + Math.cos(A[i]) * 0.07 * t, h * t, Math.sin(A[i]) * R[i] * (1 - t) + Math.sin(A[i]) * 0.07 * t);
  for (let i = 0; i < N; i++) g.add(pole(at(i, 0).add(V(0, -foot, 0)), at(i, 1).lerp(at((i + N / 2) % N, 1), 0.5).add(V(-Math.cos(A[i]) * 0.34, 0.5 + rng() * 0.3, -Math.sin(A[i]) * 0.34)), 0.055, 0.035, wood));
  const P = [], C = [], I = [], M = 6, K = 9, T = 0.95;
  for (let i = 0; i < N - 1; i++) {   // (the last gap is the way in)
    const b0 = P.length / 3, tone = 0.8 + rng() * 0.45, sag = 0.1 + rng() * 0.05;
    for (let k = 0; k <= K; k++) for (let j = 0; j <= M; j++) {
      const t = T * k / K, u = j / M, a = at(i, t), b = at(i + 1, t), q = a.clone().lerp(b, u), dip = Math.sin(u * Math.PI);
      const out = Math.hypot(q.x, q.z) || 1, push = -dip * sag * r * (1 - t) * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2)) + 0.07 + (k === 0 ? 0.12 : 0);
      P.push(q.x + q.x / out * push, q.y + (k === 0 ? -foot * 0.3 + dip * 0.07 : 0), q.z + q.z / out * push);
      const s = tone * (0.78 + 0.22 * t + (k % 3 === 0 ? -0.1 : 0)) * (k === 0 ? 0.7 : 1); C.push(s, s, s);
    }
    for (let k = 0; k < K; k++) for (let j = 0; j < M; j++) { const a = b0 + k * (M + 1) + j; I.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
  }
  // the two door flaps, thrown back
  for (const [i, s] of [[N - 1, 1], [0, -1]]) {
    const b0 = P.length / 3, away = V(-Math.sin(A[i]) * s, 0, Math.cos(A[i]) * s);
    for (let k = 0; k <= K; k++) for (let j = 0; j <= 3; j++) {
      const t = T * k / K, u = j / 3, q = at(i, t), w = 0.55 * (1 - t) * u, o = V(q.x, 0, q.z).normalize();
      q.addScaledVector(away, -w * 0.5).addScaledVector(o, 0.1 + w * 0.55 + Math.sin(u * 5 + k) * 0.03 * (1 - t));
      P.push(q.x, q.y - (k === 0 ? foot * 0.2 : 0), q.z); const c = 1.15 - u * 0.25; C.push(c, c, c);
    }
    for (let k = 0; k < K; k++) for (let j = 0; j < 3; j++) { const a = b0 + k * 4 + j; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals();
  const hide = new THREE.Mesh(geo, cloth); hide.userData.noOutline = true; g.add(hide);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 14), toon(0x8a7a5a)); tie.rotation.x = Math.PI / 2; tie.position.y = h * 0.965; g.add(tie);
  for (let i = 0; i < N; i++) { const a = A[i], p = at(i, 0), peg = pole(V(p.x * 1.13, -0.25, p.z * 1.13), V(p.x * 1.2, 0.2, p.z * 1.2), 0.03, 0.035, wood, 5); peg.userData.noOutline = true; g.add(peg); void a; }
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return g;
}

/* a windmill's four sails, turning about z: a beam, a frame of laths on one side of it, and canvas laced over most of that */
export function millSails(len = 6.4, w = 1.25) {
  const g = new THREE.Group(), wood = paint(toon(0x6a4a2e), 'wood'), canvas = toon(0xe8dcc0, { side: THREE.DoubleSide });
  const add = (geo, m, x, y, z, to) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
  const beam = new THREE.BoxGeometry(0.2, len, 0.16), rail = new THREE.BoxGeometry(0.07, len * 0.82, 0.06), lath = new THREE.BoxGeometry(w + 0.16, 0.05, 0.05);
  const cg = new THREE.PlaneGeometry(w * 0.92, len * 0.78, 4, 8), p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w * 0.92) + 0.5, v = p.getY(i) / (len * 0.78) + 0.5; p.setZ(i, 0.05 + Math.sin(u * Math.PI) * 0.12 * (0.4 + 0.6 * Math.sin(v * Math.PI))); }
  cg.computeVertexNormals();
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; g.add(arm);
    add(beam, wood, 0, len / 2, 0, arm); add(rail, wood, w, len * 0.56, 0, arm);
    for (let q = 0; q < 8; q++) add(lath, wood, w / 2, len * (0.17 + q * 0.112), 0.03, arm);
    const c = add(cg, canvas, w * 0.52, len * 0.56, 0.02, arm); c.userData.noOutline = true;
  }
  const hub = add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14), wood, 0, 0, 0, g); hub.rotation.x = Math.PI / 2;
  const nose = add(new THREE.SphereGeometry(0.2, 12, 8), toon(0x3a3634), 0, 0, 0.26, g); nose.scale.z = 0.7;
  return g;
}

/* what closes the underside of a round roof: boards from the wall (r0) out to the rim (r1), facing down, on rafter ends */
export function eaves(r0, r1, y, mat, rafters = 16) {
  const g = new THREE.Group(), e = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 32, 1), mat); e.rotation.x = Math.PI / 2; e.position.y = y; e.userData.noOutline = true; g.add(e);
  for (let k = 0; k < rafters; k++) { const a = (k + 0.5) / rafters * Math.PI * 2, L = (r1 - r0) * 0.94, m = (r0 + r1) / 2, b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, L), mat); b.position.set(Math.sin(a) * m, y - 0.07, Math.cos(a) * m); b.rotation.y = a; b.userData.noOutline = true; g.add(b); }
  return g;
}

/* a standing stone somebody carved: rough at the back and the edges, leaning in toward the top, its corners broken away;
   dressed flat on the front (+z) and cut with rows of strokes inside a border. Middle of a w x h x d slab, as a plain box
   would be, but it goes `deep` further into the ground */
let carvings = {};
function carving(seed) {
  const key = seed % 5; if (carvings[key]) return carvings[key];
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 352; const c = cv.getContext('2d'), rng = mulberry32(key * 71 + 9); c.lineCap = 'round';
  const L = [];
  const line = (...p) => L.push(p);
  line(26, 60, 26, 326); line(230, 48, 230, 326); line(26, 326, 230, 326); { const top = []; for (let k = 0; k <= 12; k++) top.push(26 + k * 17, 54 - Math.sin(k / 12 * Math.PI) * 30); line(...top); }
  { const s = [], ox = 128, oy = 96; for (let k = 0; k <= 44; k++) { const a = k * 0.36 * (key % 2 ? -1 : 1) + key, r = 3 + k * 0.72; s.push(ox + Math.cos(a) * r, oy + Math.sin(a) * r); } line(...s); }
  for (let row = 0; row < 5; row++) { const y = 156 + row * 34; for (let x = 46; x < 206;) { const w = 10 + rng() * 9, q = Math.floor(rng() * 5), t = y + (rng() - 0.5) * 3; line(x, t, x + (rng() - 0.5) * 3, t + 22); if (q === 1) line(x, t + 4, x + w, t + 12); if (q === 2) line(x, t + 18, x + w, t + 9, x + w, t + 1); if (q === 3) line(x + w * 0.7, t, x + w * 0.7, t + 22, x, t + 11); if (q === 4) line(x, t, x + w, t); x += w + 11; } }
  for (const [dx, dy, col, w] of [[1.6, 1.8, 'rgba(255,240,214,0.4)', 4], [0, 0, 'rgba(24,18,14,0.86)', 4.6]]) { c.strokeStyle = col; c.lineWidth = w; for (const p of L) { c.beginPath(); c.moveTo(p[0] + dx, p[1] + dy); for (let k = 2; k < p.length; k += 2) c.lineTo(p[k] + dx, p[k + 1] + dy); c.stroke(); } }
  c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 90; k++) { c.fillStyle = `rgba(0,0,0,${0.2 + rng() * 0.6})`; c.beginPath(); c.arc(rng() * 256, rng() * 352, 1 + rng() * 5, 0, 7); c.fill(); }   // (worn)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return carvings[key] = t;
}
export function runeStone(w, h, d, { seed = 1, color = 0x8a8070, deep = 0.7 } = {}) {
  const rng = mulberry32(seed * 131 + 17), g = new THREE.BoxGeometry(1, 1, 1, 12, 20, 4), p = g.attributes.position, C = [], ph = [rng() * 9, rng() * 9, rng() * 9], lean = (rng() - 0.5) * 0.12, chip = rng() < 0.5 ? -1 : 1, base = new THREE.Color(), H = h + deep;
  const n = (x, y, z) => Math.sin(x * 3.1 + ph[0] + z * 2) * Math.cos(y * 2.7 + ph[1]) * 0.6 + Math.sin(x * 7.3 + y * 6.1 + ph[2]) * 0.3 + Math.sin(y * 13 + x * 11 + z * 9) * 0.1;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i); const edge = Math.max(Math.abs(x) * 2, y), front = z > 0.49, side = Math.abs(x) > 0.49;
    let X = x * w * (1.1 - 0.24 * y * y), Y = y * H, Z = z * d * (1.12 - 0.22 * y);
    const top = Math.max(0, (y - 0.8) / 0.2); Y -= top * (x * x * 4 * 0.2 + Math.max(0, x * chip * 2 - 0.45) * 0.42 + 0.03 * n(X * 3, 1, 2)) * h * 0.5;   // a rounded head, one corner gone
    const k = n(X, Y, Z); if (side) X += k * 0.07 * w; if (!front) Z += (z < -0.49 ? k * 0.14 * d : k * 0.05 * d); else if (edge > 0.9) Z -= 0.1 * d * (0.5 + 0.5 * Math.abs(k));   // the front is dressed; its edges are knocked back
    X += lean * Y * 0.4; p.setXYZ(i, X, Y - H + h / 2, Z);
    const low = Math.max(0, 1 - (Y - deep) / (h * 0.42)); base.setRGB(1, 1, 1).multiplyScalar(0.88 + k * 0.12); base.lerp(new THREE.Color(0x7a9a58), Math.max(0, low * 0.75 + k * 0.35 - 0.25)); C.push(base.r, base.g, base.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, paint(toon(color, { vertexColors: true }), 'stone')); m.userData.keepFacets = m.userData.noOutline = true; m.castShadow = m.receiveShadow = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, h * 0.74), new THREE.MeshToonMaterial({ map: carving(seed), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  face.position.set(lean * (h * 0.5 + deep) * 0.4, -h * 0.02, d * 0.5 + 0.02); face.rotation.x = -d * 0.11 / H; face.userData.noOutline = face.userData.noSolid = true; m.add(face);
  const rm = paint(toon(0x7e766a), 'stone');
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + rng(), s = 0.13 + rng() * 0.14, r = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), rm); r.position.set(Math.cos(a) * (w * 0.55 + 0.05 + rng() * 0.12), -h / 2 + 0.24, Math.sin(a) * (d * 0.6 + 0.12 + rng() * 0.15)); r.scale.set(s * 1.3, s * 0.8, s); r.rotation.set(rng(), rng() * 6, rng()); r.userData.noOutline = r.userData.noSolid = true; r.castShadow = r.receiveShadow = true; m.add(r); }
  return m;
}

/* growing things in fields: bent leaves and stalks with ears on, from the ground (y0) up to 1 over it. One plant about
   half a metre across, or a length of a row (`row`: x from -0.5 to 0.5, to be stretched to the length you want) */
export function crop({ blades = 9, ears = 3, wide = 0.27, y0 = -0.5, tall = 1, row = 0, seed = 5, leaf = 0.05 } = {}) {
  const rng = mulberry32(seed), P = [], C = [], I = [], N = [];
  const v = (x, y, z, c, nx = 0, nz = 0) => { P.push(x, y, z); C.push(c, c, c); const l = Math.hypot(nx, 1, nz); N.push(nx / l, 1 / l, nz / l); return P.length / 3 - 1; };
  for (let i = 0; i < blades + ears; i++) {
    const ear = i >= blades, a = i * 2.4 + rng(), ox = row ? (i + rng()) / (blades + ears) - 0.5 : Math.cos(a) * 0.05, oz = (row ? (rng() - 0.5) * 0.22 : Math.sin(a) * 0.05), sx = row || 1;
    const h = tall * (ear ? 0.86 + rng() * 0.14 : 0.55 + rng() * 0.4), out = ear ? 0.06 + rng() * 0.06 : wide * (0.6 + rng() * 0.5), cs = Math.cos(a), sn = Math.sin(a), w = ear ? 0.012 : leaf, px = -sn * w * sx, pz = cs * w, X = t => ox + cs * out * t * sx, Z = t => oz + sn * out * t;
    const b0 = v(X(0) - px * 0.6, y0, Z(0) - pz * 0.6, 0.55, cs * 0.5, sn * 0.5), b1 = v(X(0) + px * 0.6, y0, Z(0) + pz * 0.6, 0.55, cs * 0.5, sn * 0.5);
    const m0 = v(X(0.4) - px, y0 + h * 0.62, Z(0.4) - pz, 0.85, cs * 0.5, sn * 0.5), m1 = v(X(0.4) + px, y0 + h * 0.62, Z(0.4) + pz, 0.85, cs * 0.5, sn * 0.5), tip = v(X(1), y0 + h * (ear ? 1 : 0.86), Z(1), 1.1, cs * 0.5, sn * 0.5);
    I.push(b0, b1, m1, b0, m1, m0, m0, m1, tip);
    if (ear) { const q = 0.034, ex = X(0.85), ez = Z(0.85), y = y0 + h * 0.8, e = [v(ex, y, ez, 0.95), v(ex + q * sx, y + 0.09, ez, 1.2, 1), v(ex, y + 0.09, ez + q, 1.1, 0, 1), v(ex - q * sx, y + 0.09, ez, 1.2, -1), v(ex, y + 0.09, ez - q, 1.1, 0, -1), v(ex + cs * 0.02 * sx, y + 0.22, ez + sn * 0.02, 1.3)]; for (let k = 1; k <= 4; k++) { const n = k % 4 + 1; I.push(e[0], e[k], e[n], e[5], e[n], e[k]); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
export const cropMat = () => toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide });

/* a haystack as a farmer rakes it up: wide in the foot, bulging, drawn to a soft top, never quite round. The middle of it is at 0, as a 1.8 m drum's would be */
export function haystack() {
  const prof = [[1.62, -1.2], [1.58, -0.75], [1.62, -0.35], [1.48, 0.15], [1.2, 0.6], [0.78, 0.98], [0.34, 1.22], [0, 1.3]], g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 20), p = g.attributes.position, C = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + Math.sin(a * 3 + 1) * 0.05 + Math.sin(a * 5 + y * 2) * 0.035, t = 0.72 + 0.28 * Math.min(1, (y + 1.2) / 1.6); p.setXYZ(i, x * k, y, z * k); C.push(0.86 * t, 0.7 * t, 0.36 * t); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

/* a fern: fronds that rise out of one crown and arch over, leaflets in pairs, longest a third of the way along. About 1 across each way from the middle, and 1 high (middle at 0) */
export function fern({ fronds = 7, pairs = 6, seed = 3 } = {}) {
  const rng = mulberry32(seed), P = [], N = [], C = [];
  for (let f = 0; f < fronds; f++) {
    const a = f / fronds * Math.PI * 2 + rng() * 0.5, L = 0.8 + rng() * 0.3, hi = 0.75 + rng() * 0.35, cs = Math.cos(a), sn = Math.sin(a);
    const at = (t, s) => { const o = L * (0.06 + 0.94 * Math.pow(t, 1.15)), y = -0.5 + hi * Math.sin(Math.min(1, t * 1.05) * 2.25) - Math.abs(s) * 0.25; return [cs * o - sn * s, y, sn * o + cs * s]; };
    for (let k = 0; k <= pairs; k++) {
      const t0 = 0.12 + 0.8 * k / (pairs + 0.5), t1 = t0 + 0.8 / (pairs + 0.5), w = k === pairs ? 0.02 : 0.34 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + t0 * 0.78)), 0.8) * L;
      for (const q of k === pairs ? [1] : [-1, 1]) { const A = at(t0, 0), B = k === pairs ? at(1, 0) : at(t1 * 0.96, 0), D = k === pairs ? at(t0, 0.07) : at(t0 + 0.13, w * q), sh = 0.6 + 0.5 * t0; P.push(...A, ...B, ...D); for (const c of [0.8, 0.95, 1.15]) C.push(sh * c, sh * c, sh * c); for (let i = 0; i < 3; i++) N.push(cs * 0.4 - sn * q * 0.25, 0.88, sn * 0.4 + cs * q * 0.25); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeBoundingSphere(); return g;
}

/* a plain building with a pitched roof (its ridge along x), front to +z: walls down into the ground, gables filled,
   corner posts, a door in its frame, narrow lit windows, boards along the roof's edges. Stands on 0 */
export function lodge({ w = 8, h = 3.2, d = 5, pitch = 0.62, wall, roof, timber, glow = null, door = [1.4, 2.2], windows = 2, over = 0.55, deep = 0.8 } = {}) {
  const g = new THREE.Group(), rise = d / 2 * pitch, put = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const s = new THREE.Shape(); s.moveTo(-d / 2, -deep); s.lineTo(d / 2, -deep); s.lineTo(d / 2, h); s.lineTo(0, h + rise); s.lineTo(-d / 2, h); s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, steps: 1 }); body.translate(0, 0, -w / 2); body.rotateY(-Math.PI / 2); put(body, wall, 0, 0, 0);
  const a = Math.atan2(rise, d / 2), L = Math.hypot(rise, d / 2) + over, T = 0.2;
  for (const q of [-1, 1]) {
    const mid = L / 2 - 0.02, z = q * Math.cos(a) * mid, y = h + rise - Math.sin(a) * mid + T / 2 / Math.cos(a);
    put(new THREE.BoxGeometry(w + over * 2, T, L), roof, 0, y, z, q * a);
    for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.14, 0.34, L + 0.06), timber, e * (w / 2 + over + 0.05), y - 0.04, z, q * a);
    for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.3, h + deep, 0.3), timber, e * (w / 2 - 0.02), (h - deep) / 2, q * (d / 2 - 0.02));
    put(new THREE.BoxGeometry(w + 0.1, 0.24, 0.26), timber, 0, h - 0.14, q * d / 2);
  }
  put(new THREE.BoxGeometry(w + over * 2 + 0.1, 0.26, 0.34), timber, 0, h + rise + T + 0.02, 0);
  if (door) { const [dw, dh] = door; put(new THREE.BoxGeometry(dw, dh, 0.16), timber, 0, dh / 2, d / 2 + 0.03); for (const q of [-1, 1]) put(new THREE.BoxGeometry(0.22, dh + 0.2, 0.34), timber, q * (dw / 2 + 0.1), dh / 2, d / 2 + 0.06); put(new THREE.BoxGeometry(dw + 0.7, 0.26, 0.4), timber, 0, dh + 0.12, d / 2 + 0.06); put(new THREE.BoxGeometry(dw + 0.6, 0.3, 0.7), wall, 0, 0.02, d / 2 + 0.3);
    for (const y of [0.3, 0.75]) put(new THREE.BoxGeometry(dw * 0.86, 0.07, 0.03), toon(0x2a2828), 0, dh * y, d / 2 + 0.12); }
  if (glow) for (let k = 0; k < windows; k++) for (const q of [-1, 1]) { const x = q * (door ? door[0] / 2 + 0.55 + (w / 2 - door[0] / 2 - 0.6) * (k + 0.5) / windows : w * (k + 0.5) / windows / 2); for (const f of [-1, 1]) { const z = f * (d / 2 + 0.02), n = put(new THREE.BoxGeometry(0.34, 0.95, 0.06), glow, x, h * 0.56, z); n.userData.noOutline = true; put(new THREE.BoxGeometry(0.62, 0.16, 0.2), timber, x, h * 0.56 + 0.56, z); put(new THREE.BoxGeometry(0.62, 0.14, 0.24), timber, x, h * 0.56 - 0.54, z); } }
  return g;
}

/* an iron fire-basket on three legs, h tall, coals in it. Stands on 0 */
export function brazier(h = 1.3, coal = 0xff8a3a) {
  const g = new THREE.Group(), iron = toon(0x2e2a2c), add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.4; g.add(pole(V(Math.cos(a) * 0.42, -0.15, Math.sin(a) * 0.42), V(Math.cos(a) * 0.2, h - 0.2, Math.sin(a) * 0.2), 0.035, 0.035, iron)); }
  add(new THREE.Mesh(new THREE.LatheGeometry([[0.08, 0], [0.26, 0.04], [0.4, 0.2], [0.44, 0.36], [0.4, 0.36], [0.35, 0.2], [0.05, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 18), iron), 0, h - 0.34, 0);
  const cm = toon(0x2a1a16, { emissive: coal, emissiveIntensity: 0.9 }); for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.24 * Math.sqrt(k / 7), c = add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), cm), Math.cos(a) * r, h - 0.06 + (k % 3) * 0.03, Math.sin(a) * r); c.rotation.set(k, k * 2, 0); c.userData.noOutline = c.userData.noSolid = true; }
  return g;
}

/* the foot of a tree that blew over: a plate of torn earth standing on edge (facing x), its roots reaching out of it */
export function rootPlate(r = 3.4, earth = 0x5a4030, bark = 0x5a3a22) {
  const g = new THREE.Group(), rng = mulberry32(77), geo = new THREE.SphereGeometry(1, 26, 16), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, z), k = 1 + Math.sin(a * 5 + 1) * 0.07 + Math.sin(a * 9 + x * 4) * 0.05 + Math.sin(y * 9) * Math.cos(z * 8) * 0.05; p.setXYZ(i, x * r * 0.27 * (1 + 0.3 * Math.sin(y * 6 + z * 7)), y * r * k * 0.92, z * r * k); }
  geo.computeVertexNormals(); const dirt = new THREE.Mesh(geo, paint(toon(earth), 'land')); dirt.userData.keepFacets = dirt.userData.noOutline = true; g.add(dirt);
  const m = paint(toon(bark), 'bark', 0.4);
  for (let k = 0; k < 15; k++) {
    const a = k * 2.4, q = 0.35 + rng() * 0.6, c = Math.cos(a), s = Math.sin(a), out = r * (0.18 + rng() * 0.36), t = 0.09 + rng() * 0.13, end = r * (q + 0.25 + rng() * 0.35);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.1 * r, c * r * q * 0.25, s * r * q * 0.25), V(-0.24 * r, c * r * q * 0.7, s * r * q * 0.7), V(-0.24 * r - out * 0.6, c * end * 0.85, s * end * 0.85), V(-0.2 * r - out * (0.4 + rng()), c * end + (rng() - 0.5), s * end + (rng() - 0.5))]), 9, t, 6), m);
    { const P = tube.geometry.attributes.position, n = 7; const v = V(0, 0, 0), mid = V(0, 0, 0); for (let i = 0; i <= 9; i++) { mid.set(0, 0, 0); for (let j = 0; j < 6; j++) mid.add(v.fromBufferAttribute(P, i * n + j)); mid.multiplyScalar(1 / 6); const f = 1 - 0.85 * i / 9; for (let j = 0; j < n; j++) { v.fromBufferAttribute(P, i * n + j).sub(mid).multiplyScalar(f).add(mid); P.setXYZ(i * n + j, v.x, v.y, v.z); } } }   // (drawn out to a tip)
    tube.userData.noOutline = tube.userData.noSolid = true; g.add(tube);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}

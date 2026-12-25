// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Flesh and bone: the shapes a living body is put together from.
   · hull(stations): one smooth body along z (a trunk, a head with
     its muzzle, a neck), given its half width, its height above
     and below the middle line, and where that line runs;
   · on(stations, z, angle): a spot on that body, to set an eye,
     a horn or a patch of light on;
   · limb(length, r0, r1): a piece of leg or arm hanging down -y
     from its joint, rounded at both ends so the next piece turns
     in it without a step, with the muscle where muscle is.
   Closed, evenly smooth, no seams.
   ============================================================ */
import * as THREE from 'three';

const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/* a station is [z, y, half width, up, down] (up and down default to the half width) */
function station(S, u, o) {
  const n = S.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(u))), t = u - i, A = S[Math.max(0, i - 1)], B = S[i], C = S[i + 1], D = S[Math.min(n, i + 2)];
  for (let k = 0; k < 5; k++) { const g = q => (k < 3 ? q[k] : q[k] === undefined ? q[2] : q[k]); let v = cat(g(A), g(B), g(C), g(D), t); if (k >= 2) { const lo = Math.min(g(B), g(C)); v = Math.max(v, lo * 0.94); } o[k] = v; }
  return o;
}
function finishHull(P, rings, seg) {
  const I = [], top = P.length / 3 - 2, end = top + 1;
  for (let r = 0; r < rings - 1; r++) for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg, c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); }
  for (let s = 0; s < seg; s++) { I.push(top, (s + 1) % seg, s); const q = (rings - 1) * seg; I.push(end, q + s, q + (s + 1) % seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
/* each end is closed with a dome as deep as `cap` times its last ring */
export function hull(S, { rings = 26, seg = 18, cap = 0.8, square = 1 } = {}) {
  const P = [], q = [], n = S.length - 1, ring = (o, k, dz) => { for (let s = 0; s < seg; s++) { const a = s / seg * Math.PI * 2, c = Math.sin(a), d = Math.cos(a), x = square === 1 ? c : Math.sign(c) * Math.pow(Math.abs(c), square); P.push(x * o[2] * k, o[1] + d * (d > 0 ? o[3] : o[4]) * k, o[0] + dz); } }, D = 3;
  station(S, 0, q); const s0 = Math.sign(S[1][0] - S[0][0]), c0 = Math.min(q[2], (q[3] + q[4]) / 2) * cap; for (let i = 0; i < D; i++) { const a = (i + 1) / (D + 1) * Math.PI / 2; ring(q, Math.sin(a), -s0 * Math.cos(a) * c0); } const p0 = [0, q[1], q[0] - s0 * c0];
  for (let i = 0; i < rings; i++) { station(S, i / (rings - 1) * n, q); ring(q, 1, 0); }
  const c1 = Math.min(q[2], (q[3] + q[4]) / 2) * cap; for (let i = 0; i < D; i++) { const a = (1 - (i + 1) / (D + 1)) * Math.PI / 2; ring(q, Math.sin(a), s0 * Math.cos(a) * c1); }
  P.push(...p0, 0, q[1], q[0] + s0 * c1); const g = finishHull(P, rings + D * 2, seg);
  if (s0 > 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); }
  return g;
}
const _q = [];
/* angle: 0 straight up, PI/2 to +x, PI underneath. Gives [x, y, z, nx, ny, nz], lifted off the surface by `lift` */
export function on(S, z, ang, lift = 0) {
  const n = S.length - 1, up = Math.sign(S[n][0] - S[0][0]); let a = 0, b = n; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if ((station(S, m, _q)[0] - z) * up < 0) a = m; else b = m; }
  station(S, (a + b) / 2, _q); const c = Math.sin(ang), d = Math.cos(ang), h = d > 0 ? _q[3] : _q[4], w = _q[2], x = c * w, y = _q[1] + d * h, zz = _q[0]; let nx = c / w, ny = d / h; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
  const e = 0.03; station(S, Math.min(n, (a + b) / 2 + e), _q); const r1 = _q[2], z1 = _q[0]; station(S, Math.max(0, (a + b) / 2 - e), _q); const nz = z1 === _q[0] ? 0 : -(r1 - _q[2]) / (z1 - _q[0]), m = Math.hypot(1, nz);
  return [x + nx / m * lift, y + ny / m * lift, zz + nz / m * lift, nx / m, ny / m, nz / m];
}
/* muscle: how much it swells, where (0 at the joint .. 1 at the end), and how far back (-z) or forward (+z) it sits; flat: its width against its depth */
export function limb(len, r0, r1, { swell = 0, at = 0.3, back = 0, flat = 1, seg = 10, rows = 8, tip = 1 } = {}) {
  const P = [], D = 3, n = rows + 1, r = t => { const k = t < at ? t / at : 1 - (t - at) / (1 - at); return r0 + (r1 - r0) * t + swell * Math.sin(Math.PI / 2 * Math.max(0, k)) ** 1.5; }, ring = (R, y, z) => { for (let s = 0; s < seg; s++) { const a = s / seg * Math.PI * 2; P.push(Math.sin(a) * R * flat, y, Math.cos(a) * R + z); } };
  const mz = t => back * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 1.2;
  for (let i = 0; i < D; i++) { const a = (i + 1) / (D + 1) * Math.PI / 2; ring(r0 * Math.sin(a), r0 * Math.cos(a), 0); }
  for (let i = 0; i < n; i++) { const t = i / rows; ring(r(t), -t * len, mz(t)); }
  for (let i = 0; i < D; i++) { const a = (1 - (i + 1) / (D + 1)) * Math.PI / 2; ring(r1 * Math.sin(a), -len - r1 * tip * Math.cos(a), 0); }
  P.push(0, r0, 0, 0, -len - r1 * tip, 0); const g = finishHull(P, n + D * 2, seg); const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
  let v = 0; { const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(p, I[i]); b.fromBufferAttribute(p, I[i + 1]); c.fromBufferAttribute(p, I[i + 2]); v += a.dot(b.cross(c)); } } if (v < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
  g.computeVertexNormals(); return g;
}
/* a paw: a rounded pad with toes, standing on y = 0, toes to +z. w half its width, l half its length, h its height */
export function paw(w, l, h, toes = 4, claw = 0) {
  const parts = [], ball = (x, y, z, a, b, c) => { const g = new THREE.SphereGeometry(1, 10, 7); g.scale(a, b, c); g.translate(x, y, z); parts.push(g); };
  ball(0, h * 0.55, -l * 0.15, w * 0.86, h * 0.55, l * 0.7);
  for (let i = 0; i < toes; i++) { const u = toes > 1 ? i / (toes - 1) * 2 - 1 : 0, z = l * (0.62 - 0.2 * u * u), x = u * w * 0.72, r = w * 1.25 / toes; ball(x, h * 0.36, z, r * 0.8, h * 0.36, l * 0.36); if (claw) { const c = new THREE.ConeGeometry(r * 0.28, claw, 5); c.rotateX(Math.PI / 2 + 0.35); c.translate(x, h * 0.3, z + l * 0.34 + claw * 0.35); parts.push(c); } }
  return join(parts);
}
export function join(parts) {
  let n = 0; const L = parts.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; }), P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
  for (const g of L) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
/* the outward side really is out (for checks) */
export function volume(g) { const p = g.attributes.position, I = g.index ? g.index.array : null, n = I ? I.length : p.count; let v = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, I ? I[i] : i); b.fromBufferAttribute(p, I ? I[i + 1] : i + 1); c.fromBufferAttribute(p, I ? I[i + 2] : i + 2); v += a.dot(b.cross(c)); } return v / 6; }

/* a three-cornered body standing along y (its corners soft): rows of [y, reach of a corner, z, x] and `turn` (which way a corner
   points; 0 the front). at(y, angle, lift) is a spot on it, with the way it faces. band() lays a strap round it */
export function wedge(rows, { round = 0.5, turn = 0, flat = 1, seg = 42, steps = 30 } = {}) {
  const o = [0, 0, 0, 0], row = y => { const n = rows.length - 1; let i = 0; while (i < n - 1 && y > rows[i + 1][0]) i++; const A = rows[Math.max(0, i - 1)], B = rows[i], C = rows[i + 1], D = rows[Math.min(n, i + 2)], t = Math.min(1, Math.max(0, (y - B[0]) / (C[0] - B[0] || 1))); for (let k = 1; k < 4; k++) o[k] = cat(A[k] || 0, B[k] || 0, C[k] || 0, D[k] || 0, t); return o; };
  const T3 = Math.PI * 2 / 3, rad = a => { let q = (a - turn) % T3; if (q < 0) q += T3; const k = 0.5 / Math.cos(q - T3 / 2), soft = 0.74; return k + (soft - k) * round * (0.35 + 0.65 * Math.pow(Math.abs(q - T3 / 2) / (T3 / 2), 3)); };
  const spot = (y, a, lift, v) => { const r = row(y), R = r[1] * rad(a) + lift; return v.set(Math.sin(a) * R + r[3], y, Math.cos(a) * R * flat + r[2]); };
  const a0 = new THREE.Vector3(), b0 = new THREE.Vector3(), c0 = new THREE.Vector3();
  const at = (y, a, lift = 0) => { spot(y, a, 0, a0); spot(y, a + 0.03, 0, b0).sub(a0); spot(y + 0.004, a, 0, c0).sub(a0); const n = b0.cross(c0).normalize().negate(); if (n.x * Math.sin(a) + n.z * Math.cos(a) < 0) n.negate(); return { p: a0.clone().addScaledVector(n, lift), n: n.clone() }; };
  const P = [], I = [], y0 = rows[0][0], y1 = rows[rows.length - 1][0], v = new THREE.Vector3(), U = [];
  for (const y of rows) U.push(y[0]); for (let i = 0; i <= steps; i++) { const y = y0 + (y1 - y0) * i / steps; if (!U.some(q => Math.abs(q - y) < (y1 - y0) / steps * 0.4)) U.push(y); } U.sort((a, b) => a - b);
  for (const y of U) for (let i = 0; i < seg; i++) { spot(y, i / seg * Math.PI * 2, 0, v); P.push(v.x, v.y, v.z); }
  for (let r = 0; r < U.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg, c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); }
  const lo = P.length / 3; row(y0); P.push(o[3], y0, o[2]); row(y1); P.push(o[3], y1, o[2]); const q = (U.length - 1) * seg; for (let i = 0; i < seg; i++) { I.push(lo, (i + 1) % seg, i, lo + 1, q + i, q + (i + 1) % seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const band = (yb, slope, half, thick, n = 42) => { const B = [], J = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; let y = yb; for (let k = 0; k < 8; k++) { spot(Math.min(y1, Math.max(y0, y)), a, 0, v); y += (yb + slope * v.x - y) * 0.6; } for (const [d, h] of [[-1, 0], [-0.9, 1], [0.9, 1], [1, 0], [0, -0.4]]) { spot(Math.min(y1, Math.max(y0, y + d * half * (1 + 0.4 * Math.abs(slope * Math.cos(a))))), a, 0.002 + h * thick, v); B.push(v.x, v.y, v.z); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const a = i * 5 + k, b = i * 5 + (k + 1) % 5, c = ((i + 1) % n) * 5 + k, d = ((i + 1) % n) * 5 + (k + 1) % 5; J.push(a, c, b, b, c, d); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(B, 3)); h.setIndex(J); h.computeVertexNormals(); return h; };
  return { geo: g, at, band };
}

/* where a surface meets itself (a sphere's back, a lathe's) the two edges get one normal, so no line shows */
export function weld(g) {
  const p = g.attributes.position, n = g.attributes.normal, M = new Map(); for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 2e4) + ',' + Math.round(p.getY(i) * 2e4) + ',' + Math.round(p.getZ(i) * 2e4); let L = M.get(k); if (!L) M.set(k, L = []); L.push(i); }
  for (const L of M.values()) if (L.length > 1) { let x = 0, y = 0, z = 0; for (const i of L) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); } const l = Math.hypot(x, y, z) || 1; for (const i of L) n.setXYZ(i, x / l, y / l, z / l); } return g;
}

/* a fin or a blade standing up +y: rows of [height, front edge, back edge, half thickness], thin at its edges */
export const fin = (rows, o = {}) => hull(rows.map(([h, a, b, t]) => [h, -(a + b) / 2, t, (a - b) / 2, (a - b) / 2]), Object.assign({ rings: 22, seg: 16, cap: 0.35 }, o)).rotateX(-Math.PI / 2);
/* a petal hanging down -y from its hinge, facing +z: rows of [how far down, half width, how far out it stands]; cup: how far its sides curl in */
export function petal(rows, thick = 0.012, cup = 1) {
  const g = hull(rows.map(([d, w, z]) => [d, z, w, thick, thick]), { rings: 20, seg: 18, cap: 0.6 }).rotateX(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) * p.getX(i) * cup); g.computeVertexNormals(); return g;
}
/* feathers (or scales) laid along a body: spots [x, y, z, nx, ny, nz, size]; comb: the way they lie */
export function plumage(spots, comb, long, wide, thick, lift = 0.2, seg = 7) {
  const base = new THREE.SphereGeometry(1, seg, 5), parts = [], d = new THREE.Vector3(), n = new THREE.Vector3(), x = new THREE.Vector3(), m = new THREE.Matrix4(), c = new THREE.Vector3();
  for (const q of spots) { const k = q[6] || 1; n.set(q[3], q[4], q[5]); c.set(...(typeof comb === 'function' ? comb(q) : comb)); d.copy(c).addScaledVector(n, -c.dot(n)); if (d.lengthSq() < 1e-6) d.set(0, -1, 0); d.normalize().addScaledVector(n, lift).normalize(); x.crossVectors(d, n).normalize(); n.crossVectors(x, d); m.makeBasis(x.multiplyScalar(wide * k), d.clone().multiplyScalar(long * k), n.multiplyScalar(thick * k)); m.setPosition(q[0] + d.x * long * k * 0.6, q[1] + d.y * long * k * 0.6, q[2] + d.z * long * k * 0.6); parts.push(base.clone().applyMatrix4(m)); }
  const g = join(parts); g.userData.loose = true; return g;
}

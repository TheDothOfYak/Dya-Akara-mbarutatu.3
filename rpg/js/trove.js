// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Small things worth finding, properly made: a chest of planks
   bound in gold, with a barrel lid of staves, and the great
   mushrooms' caps, spotted above and gilled beneath.
   (shapes only: features.js and leotik.js place them)
   ============================================================ */
import * as THREE from 'three';
import { mulberry32 } from './util.js';

/* many little boxes with their edges taken off, as one shape. Each: [w, h, d, x, y, z, turnX, shade] */
function boards(list, bevel) {
  const P = [], C = [], v = new THREE.Vector3(), E = new THREE.Matrix4(), rng = mulberry32(19);
  for (const [w, h, d, x, y, z, rx = 0, s0 = 1] of list) {
    const b = Math.min(bevel, w * 0.3, h * 0.3, d * 0.3), H = [w / 2, h / 2, d / 2], shade = s0 * (0.84 + rng() * 0.3);
    E.makeRotationX(rx).setPosition(x, y, z);
    // a corner, pulled in along every axis but one: three points to each of the box's eight corners
    const at = (sx, sy, sz, k) => v.set(sx * (H[0] - (k === 0 ? 0 : b)), sy * (H[1] - (k === 1 ? 0 : b)), sz * (H[2] - (k === 2 ? 0 : b))).applyMatrix4(E).toArray();
    const tri = (a, q, c, n) => { // wound so it faces along n
      const ux = q[0] - a[0], uy = q[1] - a[1], uz = q[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      const f = (uy * wz - uz * wy) * n.x + (uz * wx - ux * wz) * n.y + (ux * wy - uy * wx) * n.z;
      P.push(...a, ...(f > 0 ? q : c), ...(f > 0 ? c : q)); for (let i = 0; i < 9; i++) C.push(shade);
    };
    const n = new THREE.Vector3(), N = (x, y, z) => n.set(x, y, z).transformDirection(E).clone(), S = [-1, 1];
    const pick = (k, a, p, q) => { const s = [0, 0, 0]; s[k] = a; s[(k + 1) % 3] = p; s[(k + 2) % 3] = q; return s; };
    for (let k = 0; k < 3; k++) for (const a of S) {   // the faces
      const nn = N(...pick(k, a, 0, 0)), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => at(...pick(k, a, p, q), k));
      tri(c[0], c[1], c[2], nn); tri(c[0], c[2], c[3], nn);
    }
    for (let k = 0; k < 3; k++) for (const p of S) for (const q of S) {   // the edges
      const lo = pick(k, -1, p, q), hi = pick(k, 1, p, q), k1 = (k + 1) % 3, k2 = (k + 2) % 3, nn = N(...pick(k, 0, p, q));
      const A = at(...lo, k1), B = at(...hi, k1), D = at(...lo, k2), F = at(...hi, k2); tri(A, B, D, nn); tri(B, F, D, nn);
    }
    for (const x of S) for (const y of S) for (const z of S) tri(at(x, y, z, 0), at(x, y, z, 1), at(x, y, z, 2), N(x, y, z));   // the corners
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

let CHEST = null;
/* the chest stands on its floor, 1.3 wide and .85 deep; the lid's own origin is its hinge (0, .7, -.42 from the floor) */
export function chestShapes() {
  if (CHEST) return CHEST;
  const wood = [], gold = [], lidW = [], lidG = [], W = 1.3, D = 0.84, H = 0.7, T = 0.06;
  for (let i = 0; i < 4; i++) { const h = H / 4, y = h * (i + 0.5); for (const s of [-1, 1]) { wood.push([W - 0.04, h - 0.006, T, 0, y, s * (D / 2 - T / 2)]); wood.push([T, h - 0.006, D - T * 2, s * (W / 2 - T / 2 - 0.02), y, 0]); } }
  wood.push([W - 0.1, 0.05, D - 0.08, 0, 0.05, 0, 0, 0.6]);
  for (const x of [-0.42, 0.42]) { gold.push([0.1, H + 0.02, 0.03, x, H / 2, D / 2 + 0.008], [0.1, H + 0.02, 0.03, x, H / 2, -D / 2 - 0.008], [0.1, 0.03, D + 0.04, x, 0.015, 0]); for (const y of [0.09, 0.35, 0.6]) gold.push([0.045, 0.045, 0.03, x, y, D / 2 + 0.03, 0, 1.15]); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0.07, H - 0.07]) gold.push([0.13, 0.14, 0.13, x * (W / 2 - 0.045), y, z * (D / 2 - 0.045)]);
  for (const s of [-1, 1]) gold.push([W - 0.02, 0.045, 0.03, 0, H - 0.02, s * (D / 2 + 0.004)]);
  for (const x of [-1, 1]) gold.push([0.04, 0.05, 0.3, x * (W / 2 + 0.03), 0.42, 0], [0.06, 0.09, 0.05, x * (W / 2 + 0.01), 0.42, 0.14], [0.06, 0.09, 0.05, x * (W / 2 + 0.01), 0.42, -0.14]);
  const R = 0.42, n = 7, zc = 0.42;   // the lid: staves round a half barrel, about (z .42)
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * Math.PI, y = Math.sin(a) * (R - 0.02), z = zc + Math.cos(a) * (R - 0.02), w = 2 * R * Math.tan(Math.PI / n / 2);
    lidW.push([W - 0.04, 0.05, w, 0, y, z, Math.PI / 2 - a]);
    for (const x of [-0.42, 0.42]) { lidG.push([0.1, 0.03, w * 1.09, x, Math.sin(a) * (R + 0.012), zc + Math.cos(a) * (R + 0.012), Math.PI / 2 - a]); if (i % 2 === 0) lidG.push([0.045, 0.03, 0.045, x, Math.sin(a) * (R + 0.032), zc + Math.cos(a) * (R + 0.032), Math.PI / 2 - a, 1.15]); }
    for (const x of [-1, 1]) lidG.push([0.05, 0.035, w * 1.09, x * (W / 2 - 0.02), Math.sin(a) * (R + 0.008), zc + Math.cos(a) * (R + 0.008), Math.PI / 2 - a]);
  }
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 0.05 + i * 0.095, z = Math.sqrt(Math.max(0, 0.4 * 0.4 - (y + 0.04) * (y + 0.04))); lidW.push([0.05, 0.092, z * 2, x * (W / 2 - 0.05), y, zc]); }   // the lid's ends
  lidG.push([0.26, 0.2, 0.035, 0, 0.03, zc + R + 0.02], [0.13, 0.2, 0.05, 0, -0.1, zc + R + 0.035, 0, 1.15], [0.035, 0.07, 0.02, 0, -0.11, zc + R + 0.062, 0, 0.12]);   // the hasp, and its keyhole
  return (CHEST = { wood: boards(wood, 0.012), gold: boards(gold, 0.01), lidWood: boards(lidW, 0.012), lidGold: boards(lidG, 0.01), solid: new THREE.BoxGeometry(W, H, D).translate(0, H / 2, 0) });
}

let CAP = null;
/* what a great mushroom's cap wears (its u runs round, its v from the crown out to the rim and back in under):
   { map: its colours, over the cap's own; glow: where it shines from within } */
export function capMaps() {
  if (CAP) return CAP;
  const w = 1024, h = 256, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const [c, g] = mk(), [e, q] = mk(), rng = mulberry32(404), RIM = 0.6;
  let G = g.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#c8c8c8'); G.addColorStop(0.35, '#ffffff'); G.addColorStop(0.55, '#e8e8e8'); G.addColorStop(RIM, '#8a8a8a'); G.addColorStop(0.63, '#d8d4cc'); G.addColorStop(1, '#6a6660'); g.fillStyle = G; g.fillRect(0, 0, w, h);
  G = q.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#1c1c1c'); G.addColorStop(0.45, '#2a2a2a'); G.addColorStop(RIM, '#4a4a4a'); G.addColorStop(0.64, '#a8a8a8'); G.addColorStop(1, '#ffffff'); q.fillStyle = G; q.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) { const d = rng(); g.fillStyle = `rgba(20,16,14,${0.35 + d * 0.4})`; g.fillRect(x, h * 0.64, 1.6, h); q.fillStyle = `rgba(0,0,0,${0.55 + d * 0.35})`; q.fillRect(x, h * 0.64, 1.8, h); }   // gills
  for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(0,0,0,${rng() * 0.14})`; g.fillRect(x, h * (0.12 + rng() * 0.3), 1 + rng() * 2, h * RIM); }   // fine streaks running down to the rim
  for (let i = 0; i < 95; i++) {   // warts: pale, ragged, bigger toward the crown (round on the cap, so wider here near the top)
    const v = 0.06 + Math.sqrt(rng()) * 0.46, x = rng() * w, y = v * h, ry = (0.6 + rng() * 1.1) * (9.5 - v * 9), rx = ry * 0.55 / Math.max(0.12, v);
    for (const ox of [-w, 0, w]) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + ox, y + 1.6, rx * 1.15, ry * 1.2, 0, 0, 7); g.fill();
      g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(x + ox, y, rx, ry, 0, 0, 7); g.fill();
      q.fillStyle = '#d0d0d0'; q.beginPath(); q.ellipse(x + ox, y, rx, ry, 0, 0, 7); q.fill();
    }
  }
  const T = k => { const t = new THREE.CanvasTexture(k); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  return (CAP = { map: T(c), glow: T(e) });
}
/* its stalk, standing where a unit cylinder would: swollen at the foot, a torn skirt under the cap */
export function stalk() {
  const pts = [[1.7, -0.5], [1.75, -0.42], [1.35, -0.3], [1.0, -0.1], [0.86, 0.16], [0.85, 0.2], [1.7, 0.15], [1.75, 0.17], [0.9, 0.27], [0.9, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); if (y > 0.13 && y < 0.18) p.setY(i, y - 0.03 * Math.abs(Math.sin(a * 3.5))); }
  g.computeVertexNormals(); return g;
}

/* ---------------- forged things ---------------- */
/* metal: it mirrors the sky above, the bright line of the horizon and the dark ground (smooth.js FL_METAL), and what glows
   in it glows along veins */
export function metal(mat, vein = false) { mat.defines = Object.assign({}, mat.defines, vein ? { FL_METAL: 2 } : { FL_METAL: 1 }); return mat; }
/* skins a closed run of rings (each the same number of points) and paints each point. rings: [[ [x,y,z,shade], … ], …] */
function skin(rings, capEnds) {
  const P = [], C = [], tri = (a, b, c) => { for (const q of [a, b, c]) { P.push(q[0], q[1], q[2]); C.push(q[3], q[3], q[3]); } }, n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = rings[i][j], b = rings[i][k], c = rings[i + 1][j], d = rings[i + 1][k]; tri(a, b, c); tri(b, d, c); }
  if (capEnds) for (const [r, f] of [[rings[0], 1], [rings[rings.length - 1], 0]]) for (let j = 1; j < n - 1; j++) f ? tri(r[0], r[j + 1], r[j]) : tri(r[0], r[j], r[j + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
/* an axe's bit, socket at x 0, edge out at x w, h up and down at the edge: thick where it meets the haft, hammered thin,
   and ground to a bright edge. beard: how much further it hangs below than above */
export function forgedBit(w, h, thick = 0.02, beard = 1.15) {
  const U = [0, 0.14, 0.3, 0.46, 0.62, 0.76, 0.84, 0.845, 0.93, 1], N = 11, rings = [], rng = mulberry32(77);
  const half = u => h * (0.3 + 0.7 * Math.pow(u, 2.1) - 0.05 * Math.sin(u * Math.PI)), T = u => u > 0.84 ? thick * 0.42 * (1 - (u - 0.84) / 0.16) + 0.0006 : thick * (1 - 0.58 * Math.pow(u / 0.84, 0.7));
  for (let j = 0; j <= N; j++) {   // from the bottom horn to the top one: each ring runs out along one face and home along the other
    const v = j / N * 2 - 1, R = [], line = s => u => { const x = w * u * (1 - 0.16 * v * v * u * u) , y = v * half(u) * (v < 0 ? beard : 1), end = 1 - Math.pow(Math.abs(v), 8) * 0.75, ground = u > 0.842, d = ground ? 0 : (rng() - 0.5) * 0.0016; return [x, y, s * (T(u) * end + d), ground ? 3.1 : 0.72 + rng() * 0.28 + (u < 0.1 ? -0.2 : 0)]; };
    U.forEach(u => R.push(line(1)(u))); [...U].reverse().forEach(u => R.push(line(-1)(u))); rings.push(R);
  }
  return skin(rings, true);
}
/* a sword's blade, L long up y, its edges facing ±z, half as wide as wd at the hilt: a groove down the middle, both edges ground bright */
export function forgedSword(L, wd = 0.026, thick = 0.007) {
  const rings = [], N = 14;
  for (let i = 0; i <= N; i++) {
    const f = i / N, e = f < 0.72 ? 1 - 0.1 * f : Math.pow(Math.max(0, 1 - Math.pow((f - 0.72) / 0.28, 1.8)), 0.8) * 0.93, w = wd * Math.max(0.02, e), t = thick * (1 - 0.35 * f) * Math.max(0.1, e), gr = f < 0.62 ? 0.45 : 0.45 + Math.min(1, (f - 0.62) * 8) * 0.55, y = L * f;
    rings.push([[t * gr, y, 0, 0.62], [t, y, w * 0.34, 0.85], [t * 0.75, y, w * 0.62, 0.9], [t * 0.7, y, w * 0.66, 1.25], [0.0004, y, w, 1.35], [-t * 0.7, y, w * 0.66, 1.25], [-t * 0.75, y, w * 0.62, 0.9], [-t, y, w * 0.34, 0.85],
      [-t * gr, y, 0, 0.62], [-t, y, -w * 0.34, 0.85], [-t * 0.75, y, -w * 0.62, 0.9], [-t * 0.7, y, -w * 0.66, 1.25], [0.0004, y, -w, 1.35], [t * 0.7, y, -w * 0.66, 1.25], [t * 0.75, y, -w * 0.62, 0.9], [t, y, -w * 0.34, 0.85]].reverse());
  }
  return skin(rings, true);
}
/* a spear's head, point up from y 0: a round socket, a neck, then a leaf with a ridge down each face and ground edges (±z) */
export function forgedPoint(L, w, thick = 0.012, sock = 0.02) {
  const rings = [], N = 18;
  for (let i = 0; i <= N; i++) {
    const f = i / N, y = L * f, k = Math.min(1, Math.max(0, (f - 0.2) / 0.1)), u = Math.max(0, (f - 0.24) / 0.76), leaf = w * Math.max(0.015, Math.pow(Math.sin(Math.min(1, 0.12 + u * 0.95) * Math.PI), 0.8) * (1 - 0.25 * u)), rs = sock * (1 - 0.35 * Math.min(1, f / 0.24)), t = Math.max(0.0008, thick * (1 - 0.8 * u)), ring = [];
    for (let j = 0; j < 12; j++) {
      const a = -j / 12 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), g = Math.abs(d), rx = c * t * Math.max(0, 1 - g * 0.85) * 1.1, edge = g > 0.8;
      ring.push([c * rs * (1 - k) + rx * k, y, d * rs * (1 - k) + Math.sign(d) * Math.pow(g, 0.9) * leaf * k, (f < 0.04 ? 0.6 : 0.85) * (1 - k) + (edge ? 1.5 : g < 0.2 ? 1.05 : 0.72) * k]);
    }
    rings.push(ring);
  }
  return skin(rings, true);
}
/* a war hammer's head, along x, striking face at +x: a waisted block, faces dished and chamfered, a beak behind */
export function forgedHammer(L, h) {
  const rings = [], prof = [[-0.5, 0.05, 0.8], [-0.44, 0.16, 0.85], [-0.3, 0.42, 0.8], [-0.16, 0.6, 0.75], [-0.14, 0.7, 1.1], [0.14, 0.7, 1.1], [0.16, 0.6, 0.75], [0.28, 0.66, 0.85], [0.36, 0.86, 0.95], [0.4, 0.98, 1.3], [0.47, 0.98, 1.2], [0.5, 0.86, 1.4], [0.495, 0.3, 0.8]];
  for (const [x, k, c] of prof) rings.push(Array.from({ length: 16 }, (_, j) => { const a = -(j + 0.5) / 16 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), q = 1 / Math.pow(Math.pow(Math.abs(C), 5) + Math.pow(Math.abs(S), 5), 0.2), drop = x < -0.16 ? (x + 0.16) * h * 0.9 : 0; return [x * L, S * q * h / 2 * k + drop, C * q * h / 2 * k, c * (0.94 + ((j * 5) % 3) * 0.05)]; }));
  return skin(rings, true);
}
/* a scythe's blade, reaching out along +x and curving down: thin, ground on the inside, stiffened along its back */
export function forgedScythe(L) {
  const rings = [], N = 20; for (let i = 0; i <= N; i++) { const f = i / N, x = L * f, y = 0.06 * Math.sin(f * 2.4) * (1 - f) + 0.02 - 0.2 * Math.pow(f, 2.2), w = 0.085 * Math.pow(1 - f, 0.55) * (0.75 + 0.25 * Math.min(1, f * 6)) + 0.002, t = 0.0055 * (1 - f * 0.7); rings.push([[x, y, t, 0.7], [x, y - w * 0.12, t * 0.6, 0.95], [x, y - w * 0.8, t * 0.35, 0.8], [x, y - w, 0, 1.5], [x, y - w * 0.8, -t * 0.35, 0.8], [x, y - w * 0.12, -t * 0.6, 0.95], [x, y, -t, 0.7]].reverse()); }
  return skin(rings, true);
}
/* a recurved bow standing along y, its belly toward -z: limbs that thin and flatten to the nocks at (±ey, ez) and curl away past them */
export function bentBow(ey, ez) {
  const pts = []; for (let i = -15; i <= 15; i++) { const v = i / 15, a = Math.abs(v), y = v * ey * 1.13, k = a / 0.885; pts.push([y, k <= 1 ? ez * Math.pow(k, 2.3) : ez + (k - 1) * 0.42, a]); }
  const rings = pts.map(([y, z, a], i) => { const p = pts[Math.max(0, i - 1)], n = pts[Math.min(pts.length - 1, i + 1)], dy = n[0] - p[0], dz = n[1] - p[1], l = Math.hypot(dy, dz) || 1, wd = 0.021 * (1 - 0.68 * a) + (a > 0.86 && a < 0.92 ? -0.002 : 0), th = 0.0155 * (1 - 0.62 * a);
    return Array.from({ length: 10 }, (_, j) => { const an = -j / 10 * Math.PI * 2, X = Math.cos(an) * wd, T = Math.sin(an) * th; return [X, y - T * dz / l, z + T * dy / l, (T > 0 ? 1.15 : 0.75) * (0.92 + ((i * 3 + j) % 4) * 0.04) * (a > 0.93 ? 0.6 : 1)]; }); });
  return skin(rings, true);
}
/* a haft: a little swelling and a curve to it, oval in the hand, knobbed at the butt */
export function haftShape(L, r0, r1) {
  const rings = []; for (let i = 0; i <= 12; i++) { const f = i / 12, y = (f - 0.5) * L, r = (r0 + (r1 - r0) * f) * (1 + 0.1 * Math.sin(f * 9)) * (f < 0.05 ? 1.3 : f < 0.1 ? 1.2 : 1), z = 0; rings.push(Array.from({ length: 10 }, (_, k) => { const a = -k / 10 * 6.2832; return [Math.cos(a) * r * 1.12, y, Math.sin(a) * r * 0.86 + z, 0.9 + ((k * 7 + i) % 5) * 0.04]; })); }
  return skin(rings, true);
}

/* ---------------- palms ---------------- */
/* a palm's frond, 1 long out along x from the crown: a stalk that lifts and then hangs, leaflets folded down either side */
export function palmFrond() {
  const P = [], C = [], rng = mulberry32(61), at = f => [f * (1 - 0.13 * f * f), 0.42 * f - 0.78 * f * f, 0], v = (a, k) => { P.push(...a); C.push(k, k, k * 0.92); };
  for (let i = 0; i < 9; i++) { const a = at(i / 9), b = at((i + 1) / 9), w = 0.013 * (1 - i / 10); for (const s of [-1, 1]) { v([a[0], a[1], 0], 0.95); v([b[0], b[1] - 0.004, s * w], 0.8); v([a[0], a[1] - 0.004, s * w], 0.8); } }
  for (let i = 0; i < 27; i++) for (const s of [-1, 1]) {
    const f = 0.1 + i / 27 * 0.9, a = at(f), b = at(Math.min(1, f + 0.028)), L = (0.1 + 0.24 * Math.sin(Math.PI * Math.min(1, f * 0.86 + 0.1))) * (0.85 + rng() * 0.3), fwd = 0.42 + f * 0.5, dr = 0.35 + rng() * 0.35, k = 0.68 + rng() * 0.42;
    const m = [a[0] + L * fwd * 0.5, a[1] - L * dr * 0.22, s * L * 0.5], t = [a[0] + L * fwd, a[1] - L * dr, s * L * 0.86], m2 = [m[0] + 0.022, m[1] + 0.006, m[2]];
    v(a, k * 0.8); v(b, k * 0.8); v(m, k); v(b, k * 0.8); v(m2, k); v(m, k); v(m, k); v(m2, k); v(t, k * 1.2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { let x = n.getX(i), y = n.getY(i), z = n.getZ(i); if (y < 0) { x = -x; y = -y; z = -z; } n.setXYZ(i, x * 0.6, y * 0.6 + 0.4, z * 0.6); } return g;
}
/* every palm in a land, as two meshes: ringed trunks along their own curves, and their fronds. palms: [{ pts: [Vector3…], s, col: ['#…'] }] */
export function growPalms(scene, palms, trunkMat, frondMat) {
  const P = [], N = [], C = [], idx = [], rng = mulberry32(808), R = 9, H = 26, up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3();
  const F = new THREE.InstancedMesh(palmFrond(), frondMat, palms.length * 13), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), c = new THREE.Color(); let k = 0;
  for (const { pts, s, col } of palms) {
    const curve = new THREE.CatmullRomCurve3(pts), base = P.length / 3;
    for (let i = 0; i <= H; i++) {
      const f = i / H; curve.getPoint(f, p); curve.getTangent(f, up); a.set(1, 0, 0).addScaledVector(up, -up.x).normalize(); b.crossVectors(up, a);
      const r = s * (0.2 + 0.09 * (1 - f) + 0.16 * Math.pow(1 - f, 9) + (i % 2 ? 0.022 : 0) + (f > 0.93 ? 0.06 : 0)), t = (i % 2 ? 1.12 : 0.72) * (0.9 + rng() * 0.2);
      for (let j = 0; j <= R; j++) { const q = j / R * 6.28318, x = Math.cos(q), z = Math.sin(q); n.copy(a).multiplyScalar(x).addScaledVector(b, z); P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); N.push(n.x, n.y, n.z); C.push(t, t, t); if (i && j) { const w = base + i * (R + 1) + j; idx.push(w, w - 1, w - R - 2, w, w - R - 2, w - R - 1); } }
    }
    for (let i = 0; i < 13; i++) {
      const ring = i % 3, L = s * (3.3 + rng() * 0.9 - ring * 0.35); E.set(0, i * 2.4 + rng() * 0.4, [0.05, 0.42, -0.42][ring] + (rng() - 0.5) * 0.2); Q.setFromEuler(E);
      M.compose(p, Q, S.set(L, L, L)); F.setMatrixAt(k, M); F.setColorAt(k++, c.set(col[i % col.length]).multiplyScalar(ring === 2 ? 0.75 : 1));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(idx);
  const T = new THREE.Mesh(g, trunkMat); F.count = k; F.computeBoundingSphere();
  for (const m of [T, F]) { m.castShadow = m.receiveShadow = true; m.userData.noOutline = m.userData.noSolid = m.userData.keepFacets = true; scene.add(m); }
}

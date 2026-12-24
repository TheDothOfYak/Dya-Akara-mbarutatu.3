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

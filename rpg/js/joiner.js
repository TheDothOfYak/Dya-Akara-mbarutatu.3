// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The joiner's and the mason's work indoors: chairs with turned
   legs and bowed backs, a table on a trestle frame, an armchair with
   stuffing in it, a made bed, and a fireplace laid stone by stone.
   Each is drawn into the room's own batches, so a whole house of it
   is still a few draw calls. interiors.js keeps what you bump into.
   ============================================================ */
import * as THREE from 'three';
import { mulberry32 } from './util.js';

/* a box with its edges worn: k small = crisp (cut stone, a board), k large = stuffed (a cushion) */
function worn(k, a = 20, b = 12) {
  const g = new THREE.SphereGeometry(1, a, b), p = g.attributes.position, s = v => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)), c = r > 1e-6 ? p.getX(i) / r : 1, d = r > 1e-6 ? p.getZ(i) / r : 0, R = Math.pow(r, k);
    p.setXYZ(i, s(c) * R * 0.5, s(y) * 0.5, s(d) * R * 0.5);
  }
  g.computeVertexNormals(); return g;
}
/* a turned leg, unit tall, unit wide at its fattest: foot, swell, ring, neck */
const TURNED = new THREE.LatheGeometry([[0, -0.5], [0.3, -0.5], [0.34, -0.42], [0.24, -0.38], [0.36, -0.2], [0.5, 0.02], [0.4, 0.18], [0.28, 0.24], [0.46, 0.27], [0.46, 0.31], [0.3, 0.34], [0.42, 0.42], [0.42, 0.5], [0, 0.5]].map(q => new THREE.Vector2(q[0], q[1])), 10);
const POLE = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
let BOARD, PAD, STONE;
const lit = (c, l) => new THREE.Color(c).offsetHSL(0, 0, l).getStyle();

/* everything is placed in the piece's own space: +z is its front, turned by ry */
const maker = (batch, x, y, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); BOARD = BOARD || worn(0.12, 24, 12); PAD = PAD || worn(0.42); STONE = STONE || worn(0.2, 16, 8);
  return (geo, lx, ly, lz, w, h, d, color, rx = 0, rz = 0, turn = 0) => batch.add(geo, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, rx, ry + turn, rz, w, h, d, color); };

export function drawChair(b, x, y, z, ry, color) {
  const at = maker(b, x, y, z, ry), dark = lit(color, -0.05);
  at(BOARD, 0, 0.5, 0.01, 0.56, 0.07, 0.54, color);
  for (const sx of [-1, 1]) {
    at(TURNED, sx * 0.22, 0.24, 0.2, 0.09, 0.5, 0.09, dark, -0.06, sx * 0.05);
    at(POLE, sx * 0.21, 0.24, -0.23, 0.05, 0.5, 0.05, dark, 0.09, sx * 0.04);
    at(POLE, sx * 0.235, 0.89, -0.285, 0.05, 0.8, 0.05, dark, -0.12);
    at(POLE, sx * 0.225, 0.2, -0.01, 0.03, 0.42, 0.03, dark, Math.PI / 2);   // the stretchers
  }
  at(POLE, 0, 0.24, 0.2, 0.03, 0.44, 0.03, dark, 0, Math.PI / 2);
  // the back: three bowed slats, the top one deepest
  for (const [ly, h, lz] of [[0.76, 0.09, -0.27], [0.97, 0.09, -0.295], [1.19, 0.15, -0.32]]) for (const k of [-1, 0, 1]) at(BOARD, k * 0.15, ly, lz - (k ? 0 : 0.018), 0.17, h + (k ? 0 : h * 0.12), 0.026, color, -0.12, 0, k * -0.12);
}
export function drawTable(b, x, y, z, w, d, ry, color) {
  const at = maker(b, x, y, z, ry), dark = lit(color, -0.06), n = Math.max(2, Math.round(d / 0.3)), R = mulberry32(Math.round(x * 31 + z * 17 + w * 7) >>> 0);
  for (let k = 0; k < n; k++) at(BOARD, 0, 0.885, ((k + 0.5) / n - 0.5) * d, w, 0.07, d / n - 0.006, lit(color, (R() - 0.5) * 0.05));   // planks side by side
  for (const s of [-1, 1]) { at(BOARD, 0, 0.78, s * (d / 2 - 0.13), w - 0.3, 0.13, 0.05, dark); at(BOARD, s * (w / 2 - 0.13), 0.78, 0, 0.05, 0.13, d - 0.3, dark); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(TURNED, sx * (w / 2 - 0.14), 0.42, sz * (d / 2 - 0.14), 0.15, 0.84, 0.15, dark);
  for (const sx of [-1, 1]) at(BOARD, sx * (w / 2 - 0.14), 0.16, 0, 0.06, 0.07, d - 0.3, dark);
  at(BOARD, 0, 0.16, 0, w - 0.3, 0.06, 0.08, dark);
}
export function drawArmchair(b, x, y, z, ry, color) {
  const at = maker(b, x, y, z, ry), light = lit(color, 0.05), deep = lit(color, -0.05), wood = '#4a2c18';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(TURNED, sx * 0.4, 0.08, sz * 0.36, 0.1, 0.18, 0.1, wood);
  at(PAD, 0, 0.3, 0, 1.0, 0.34, 0.94, deep);
  at(PAD, 0, 0.56, 0.08, 0.74, 0.24, 0.8, light);            // the seat cushion
  at(PAD, 0, 0.92, -0.37, 0.98, 1.06, 0.3, color, -0.14);    // a deep back, leaning
  at(PAD, 0, 0.98, -0.25, 0.7, 0.72, 0.2, light, -0.14);
  for (const s of [-1, 1]) { at(PAD, s * 0.45, 0.58, 0.02, 0.2, 0.62, 0.9, color); at(PAD, s * 0.46, 0.87, 0.03, 0.26, 0.2, 0.94, deep); at(PAD, s * 0.42, 1.12, -0.33, 0.2, 0.5, 0.34, color, -0.14); }
  at(PAD, 0.16, 0.78, 0.0, 0.42, 0.4, 0.16, '#d8b870', -0.5, 0.2);   // and a small cushion somebody left askew
}
export function drawBed(b, x, y, z, ry, quilt, w, l) {
  const at = maker(b, x, y, z, ry), wood = '#7a4e2c', dark = '#5e3a20', R = mulberry32(Math.round(x * 13 + z * 29) >>> 0), Q = new THREE.Color(quilt).getStyle();
  for (const s of [-1, 1]) {
    at(BOARD, s * (w / 2 - 0.04), 0.36, 0, 0.08, 0.26, l - 0.1, wood);
    at(TURNED, s * (w / 2 - 0.05), 0.75, -l / 2 + 0.06, 0.14, 1.5, 0.14, dark); at(TURNED, s * (w / 2 - 0.05), 0.5, l / 2 - 0.06, 0.14, 1.0, 0.14, dark);
  }
  at(BOARD, 0, 0.95, -l / 2 + 0.06, w - 0.14, 0.75, 0.06, wood); at(BOARD, 0, 1.35, -l / 2 + 0.06, w - 0.1, 0.1, 0.1, dark);
  at(BOARD, 0, 0.58, l / 2 - 0.06, w - 0.14, 0.46, 0.06, wood); at(BOARD, 0, 0.83, l / 2 - 0.06, w - 0.1, 0.08, 0.1, dark);
  at(PAD, 0, 0.52, 0, w - 0.1, 0.3, l - 0.2, '#e8dcc4');                              // the mattress
  at(PAD, 0, 0.6, 0.24, w + 0.04, 0.3, l - 0.75, Q);                                   // the quilt, over the sides
  const nx = 4, nz = 5, qw = (w - 0.12) / nx, qd = (l - 1.05) / nz;                     // its patches, each puffed
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) at(PAD, (i + 0.5 - nx / 2) * qw, 0.735, 0.24 + (j + 0.5 - nz / 2) * qd, qw * 1.02, 0.07, qd * 1.02, (i + j) % 2 ? lit(quilt, 0.04 + R() * 0.05) : lit(quilt, -0.03 - R() * 0.03));
  at(PAD, 0, 0.72, 0.24 - (l - 0.75) / 2 + 0.1, w, 0.13, 0.26, '#f4ecdc');              // the sheet turned down
  for (const s of w > 1.6 ? [-1, 1] : [0]) at(PAD, s * w * 0.23, 0.76, -l / 2 + 0.36, w > 1.6 ? w * 0.42 : w * 0.66, 0.22, 0.42, '#f6f0e4', -0.25, 0, s * 0.05);
}
/* a fireplace of rough stone: piers, a great lintel, a black throat with bars and logs, a slab before it, and the
   breast going up in courses to the ceiling (its foot flush with where the old plain block stood) */
export function drawHearth(stone, wood, x, z, ry, big, top) {
  const at = maker(stone, x, 0, z, ry), wd = maker(wood, x, 0, z, ry), R = mulberry32(Math.round(x * 41 + z * 23 + 9) >>> 0), W = 2.6 * big, H = 2.4 * big, ow = 1.5 * big, oh = 1.2 * big, c = new THREE.Color();
  const tone = () => c.set('#9a8a76').offsetHSL((R() - 0.5) * 0.03, (R() - 0.5) * 0.05, (R() - 0.5) * 0.13).getStyle();
  const wallOf = (x0, x1, y0, y1, front, deep) => {   // courses of stones of all lengths, on a bed of mortar
    at(BOARD, (x0 + x1) / 2, (y0 + y1) / 2, front - deep / 2 - 0.04, x1 - x0 - 0.03, y1 - y0, deep, '#6a5e50');
    for (let y = y0; y < y1 - 0.03;) { let h = Math.min(y1 - y, 0.19 + R() * 0.12); if (y1 - y - h < 0.1) h = y1 - y; for (let q = x0; q < x1 - 0.02;) { let l = 0.24 + R() * 0.34; if (x1 - q - l < 0.16) l = x1 - q; at(STONE, q + l / 2, y + h / 2, front - 0.13, l - 0.012, h - 0.012, 0.3 + R() * 0.05, tone(), 0, (R() - 0.5) * 0.02); q += l; } y += h; }
  };
  wallOf(-W / 2, -ow / 2, 0, H, 0.45, 0.8); wallOf(ow / 2, W / 2, 0, H, 0.45, 0.8);
  wallOf(-ow / 2, ow / 2, oh + 0.3, H, 0.45, 0.8);
  for (const k of [-1, 0, 1]) at(STONE, k * ow * 0.35, oh + 0.15 + (k ? 0 : 0.03), 0.36, ow * 0.36, 0.33 + (k ? 0 : 0.06), 0.42, tone(), 0, k * -0.05);   // the lintel: two shoulders and a keystone
  at(BOARD, 0, oh / 2, -0.38, ow, oh, 0.1, '#17100c'); for (const s of [-1, 1]) at(BOARD, s * (ow / 2 - 0.02), oh / 2, 0, 0.06, oh, 0.7, '#241a14'); at(BOARD, 0, oh - 0.01, 0, ow, 0.06, 0.7, '#17100c');
  at(BOARD, 0, 0.03, 0.62, W + 0.2, 0.08, 0.8, '#7e7060'); at(BOARD, 0, 0.05, 0, ow, 0.05, 0.75, '#2a201a');
  wd(BOARD, 0, H + 0.08, 0.36, 3.0 * big, 0.17, 0.62, '#5a3820');                                                        // the mantel, on two brackets
  for (const s of [-1, 1]) wd(BOARD, s * W * 0.42, H - 0.12, 0.5, 0.14, 0.26, 0.24, '#4c2e1a');
  if (top > H + 0.4) wallOf(-0.9 * big, 0.9 * big, H + 0.16, top, 0.25, 0.6);
  for (const s of [-1, 1]) { at(POLE, s * ow * 0.3, 0.2, 0.36, 0.035, 0.34, 0.035, '#1c1a1a'); at(POLE, s * ow * 0.3, 0.14, 0.12, 0.03, 0.5, 0.03, '#1c1a1a', Math.PI / 2); }   // the fire-dogs
  for (const [ly, lz, r, t] of [[0.2, 0.22, 0.15, 0.06], [0.2, 0.02, 0.16, -0.05], [0.33, 0.12, 0.13, 0.22]]) wd(POLE, 0, ly * big ** 0.5, lz, r, ow * 0.72, r, '#4a3020', 0, Math.PI / 2 + t * 0.4, t);
  for (let k = 0; k < 14; k++) wd(PAD, (R() - 0.5) * ow * 0.7, 0.09, R() * 0.4 - 0.1, 0.1 + R() * 0.08, 0.06, 0.1, k % 3 ? '#2a1c16' : '#c0501c', 0, 0, R() * 3);
}
/* a bale of hay: straw pressed into a block, ends sticking out all over it, bound twice with twine */
const STALK = new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1, true);
const HAY = ['#d8b95e', '#c9a64a', '#e3cb7c', '#b8923e', '#cdb060'];
export function drawBale(b, x, y, z, ry = 0, w = 1.2, h = 0.9, d = 0.9) {
  const at = maker(b, x, y, z, ry), R = mulberry32(Math.round(x * 97 + y * 41 + z * 61 + 5) >>> 0), hue = () => HAY[Math.floor(R() * HAY.length)];
  at(BOARD, 0, 0, 0, w * 0.96, h * 0.95, d * 0.95, '#a8873e');
  for (let k = 0; k < 430; k++) {   // laid lengthways over the four long faces, poking out at the cut ends
    const f = k % 6, u = R() - 0.5, v = R() - 0.5, l = 0.22 + R() * 0.3, t = 0.011 + R() * 0.007, q = (R() - 0.5) * 0.5;
    if (f < 2) at(STALK, u * (w - l * 0.7), (f ? 1 : -1) * h * 0.485, v * d * 0.95, t, l, t, hue(), q * 0.2, Math.PI / 2 + (R() - 0.5) * 0.14, q);
    else if (f < 4) at(STALK, u * (w - l * 0.7), v * h * 0.95, (f === 2 ? 1 : -1) * d * 0.485, t, l, t, hue(), 0, Math.PI / 2 + q, (R() - 0.5) * 0.14);
    else at(STALK, (f === 4 ? 1 : -1) * w * 0.485, v * h * 0.92, u * d * 0.92, t, 0.09 + R() * 0.09, t, hue(), q, Math.PI / 2 + q);
  }
  for (const s of [-0.24, 0.24]) for (const e of [-1, 1]) { at(BOARD, s * w, e * h * 0.497, 0, 0.022, 0.018, d * 1.0, '#6a4a28'); at(BOARD, s * w, 0, e * d * 0.497, 0.022, h * 1.0, 0.018, '#6a4a28'); }
}
/* straw strewn on a floor */
export function strewStraw(b, x, y, z, w, d, n) {
  const at = maker(b, x, y, z, 0), R = mulberry32(Math.round(x * 53 + z * 71 + n) >>> 0);
  for (let k = 0; k < n; k++) { const t = 0.01 + R() * 0.007, u = R() - 0.5, v = R() - 0.5; at(STALK, u * w * (0.7 + 0.5 * Math.abs(v)), 0.012 + R() * 0.03, v * d, t, 0.2 + R() * 0.3, t, HAY[Math.floor(R() * HAY.length)], 0, Math.PI / 2 + (R() - 0.5) * 0.12, R() * 6.28); }
}
/* a cart wheel standing on edge, its axle along x (turned by ry) */
const RIM = new THREE.TorusGeometry(1, 0.075, 8, 32).rotateY(Math.PI / 2);
export function drawWheel(b, x, y, z, r, ry = 0) {
  const at = maker(b, x, y, z, ry), wood = '#5e3f26';
  at(RIM, 0, 0, 0, r * 0.93, r * 0.93, r * 0.93, wood); at(RIM, 0, 0, 0, r * 0.62, r * 0.985, r * 0.985, '#3c3a3c');   // felloes, and the iron tyre round them
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; at(POLE, 0, Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, 0.045, r * 0.82, 0.045, '#76502f', a); }
  at(POLE, 0, 0, 0, r * 0.3, 0.24, r * 0.3, wood, 0, Math.PI / 2); at(POLE, 0, 0, 0, r * 0.16, 0.3, r * 0.16, '#3c3a3c', 0, Math.PI / 2);
}

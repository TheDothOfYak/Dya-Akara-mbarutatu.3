// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Made things and found things, each with a shape of its own:
   · urverkArch: the ring of an Urverk. Wedges of stygian, no two
     cut alike, with a channel round the inside where the light
     runs and a mark cut into the face of every wedge;
   · boulder / rockPile: river stones and broken rock;
   · nurCage: a lantern head of bent iron round a cut lens;
   · amulet: a Sniller amulet, a cold gem in a pair of horns;
   · fireball: a stone burning as it flies;
   · coreCrystal: a memory core.
   ============================================================ */
import * as THREE from 'three';
import { toon, paint, glowSprite } from './gfx.js';
import { mulberry32 } from './util.js';

const TAU = Math.PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const flat = m => { m.userData.keepFacets = m.userData.noOutline = true; m.castShadow = m.receiveShadow = true; return m; };
function soup(P, C) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (C) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; }

/* ---- an Urverk's ring, R to the middle of the stone, stone `th` across ---- */
let marks = null;
function markTexture() {
  if (marks) return marks; const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'), r = mulberry32(404); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128); g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 8; i++) { const ox = i * 128 + 64, pts = []; const p = () => [ox + (Math.floor(r() * 3) - 1) * 22, 64 + (Math.floor(r() * 3) - 1) * 28]; for (let k = 0; k < 3; k++) pts.push([p(), p(), p()]); for (const [w, a] of [[15, 0.16], [9, 0.3], [4.5, 1]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; for (const s of pts) { g.beginPath(); g.moveTo(...s[0]); g.lineTo(...s[1]); g.lineTo(...s[2]); g.stroke(); } if (i % 3 === 0) { g.beginPath(); g.arc(ox, 64, 34, 0.4, 5.2); g.stroke(); } } }
  marks = new THREE.CanvasTexture(c); marks.colorSpace = THREE.SRGBColorSpace; marks.anisotropy = 4; return marks;
}
export function urverkArch(R, th, { n = 22, seed = 5 } = {}) {
  const r = mulberry32(seed), g = new THREE.Group(), P = [], C = [], tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(k, k, k * 1.06); }, quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  for (let i = 0; i < n; i++) {
    const gap = 0.012 * TAU / n * 6, a0 = i / n * TAU + gap, a1 = (i + 1) / n * TAU - gap, big = i % 4 === 0 ? 1.2 : 1, out = th * (0.92 + r() * 0.22) * big, z = th * 0.72 * (0.94 + r() * 0.12) * (big > 1 ? 1.12 : 1), k = 0.8 + r() * 0.35, bev = th * 0.17, S = 5;
    // the section: inside face with a channel cut in it, the two cheeks, a peaked back
    const sec = [[-th * 0.62, -z * 0.34], [-th * 0.42, -z * 0.28], [-th * 0.42, z * 0.28], [-th * 0.62, z * 0.34], [-th * 0.62, z - bev], [-th * 0.62 + bev, z], [out - bev * 1.6, z * 0.92], [out, z * 0.55], [out + th * 0.12 * big, 0], [out, -z * 0.55], [out - bev * 1.6, -z * 0.92], [-th * 0.62 + bev, -z], [-th * 0.62, -z + bev]], m = sec.length, rows = [];
    for (let s = 0; s <= S; s++) { const u = s / S, end = s === 0 || s === S ? 1 : 0, a = a0 + (a1 - a0) * u; rows.push(sec.map(([q, zz], j) => { const ch = end ? 0.95 : 1, w = (j > 4 && !end ? (r() - 0.5) * th * 0.05 : 0), rr = R + q * (q > 0 ? ch : 1) + w; return [Math.cos(a) * rr, Math.sin(a) * rr, zz * ch + (end ? 0 : (r() - 0.5) * th * 0.03 * (j > 4 && j < 12 ? 1 : 0))]; })); }
    for (let s = 0; s < S; s++) for (let j = 0; j < m; j++) { const j1 = (j + 1) % m; quad(rows[s][j], rows[s][j1], rows[s + 1][j1], rows[s + 1][j], k * (j === 1 || j === 0 || j === 2 ? 0.45 : 1) * (0.94 + r() * 0.12)); }
    for (const [row, f] of [[rows[0], 1], [rows[S], 0]]) { const c = row.reduce((q, v) => [q[0] + v[0] / m, q[1] + v[1] / m, q[2] + v[2] / m], [0, 0, 0]); for (let j = 0; j < m; j++) { const a = row[j], b = row[(j + 1) % m]; f ? tri(c, b, a, k * 0.7) : tri(c, a, b, k * 0.7); } }
  }
  { let v = 0; for (let i = 0; i < P.length; i += 9) v += P[i] * (P[i + 4] * P[i + 8] - P[i + 5] * P[i + 7]) - P[i + 1] * (P[i + 3] * P[i + 8] - P[i + 5] * P[i + 6]) + P[i + 2] * (P[i + 3] * P[i + 7] - P[i + 4] * P[i + 6]); if (v < 0) for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; } }   // every face outward
  const mat = paint(toon(0x3a3448, { vertexColors: true, emissive: 0x6a2cff, emissiveIntensity: 0.05 }), 'rock', 0.8), ring = flat(new THREE.Mesh(soup(P, C), mat)); g.add(ring);
  // the light in the channel and in the marks: one material, one brightness
  const lit = new THREE.MeshBasicMaterial({ color: 0x9a5cff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }), run = new THREE.Mesh(new THREE.TorusGeometry(R - th * 0.43, th * 0.09, 6, 96), lit); run.scale.z = 1.8; run.userData.noOutline = run.userData.noSolid = true; g.add(run);
  const mp = [], mu = [], mi = [], h = th * 0.36; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const a = (i + 0.5) / n * TAU, rr = R + th * 0.12, w = h * 0.95, ca = Math.cos(a), sa = Math.sin(a), b = mp.length / 3, z = s * th * (i % 4 === 0 ? 0.9 : 0.8), u0 = (i * 3 % 8) / 8; for (const [x, y] of [[-w, -h], [w, -h], [w, h], [-w, h]]) { mp.push(ca * (rr + y) - sa * x * s, sa * (rr + y) + ca * x * s, z); mu.push(u0 + (x > 0 ? 0.125 : 0), y > 0 ? 1 : 0); } mi.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('uv', new THREE.Float32BufferAttribute(mu, 2)); mg.setIndex(mi); const mm = new THREE.MeshBasicMaterial({ map: markTexture(), color: 0xb48aff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), me = new THREE.Mesh(mg, mm); me.userData.noOutline = me.userData.noSolid = true; g.add(me);
  g.userData.lit = v => { mat.emissiveIntensity = 0.03 + v * 0.16; lit.opacity = 0.22 + v * 0.95; mm.opacity = 0.3 + v * 0.9; }; g.userData.mat = mat; g.userData.lit(0); return g;
}
/* steps of rough-cut stone, `w` wide at the bottom */
export function plinth(w, h, d, steps = 2, color = 0x6a6470, seed = 9) {
  const g = new THREE.Group(), r = mulberry32(seed), mat = paint(toon(0xffffff, { vertexColors: true }), 'stone'), P = [], C = [], base = new THREE.Color(color);
  for (let s = 0; s < steps; s++) { const y0 = h / steps * s, y1 = h / steps * (s + 1) + 0.002, W = w - s * w * 0.16, D = d - s * d * 0.24, n = Math.max(3, Math.round(W / (h / steps * 2.6))); let x = -W / 2; for (let i = 0; i < n; i++) { const bw = i === n - 1 ? W / 2 - x : W / n * (0.8 + r() * 0.4), x1 = x + bw, b = Math.min(0.06, h * 0.12), k = 0.82 + r() * 0.3, z = D / 2 + (r() - 0.5) * 0.08, top = y1 - r() * 0.03; const X0 = x + 0.012, X1 = x1 - 0.012; const lo = [[X0, y0, z], [X1, y0, z], [X1, y0, -z], [X0, y0, -z]], md = lo.map(p => [p[0], top - b, p[2]]), hi = [[X0 + b, top, z - b], [X1 - b, top, z - b], [X1 - b, top, -z + b], [X0 + b, top, -z + b]]; const q = (a, bb, c, dd, kk) => { P.push(...a, ...bb, ...c, ...a, ...c, ...dd); for (let j = 0; j < 6; j++) C.push(base.r * kk, base.g * kk, base.b * kk); }; for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; q(lo[j], lo[e], md[e], md[j], k); q(md[j], md[e], hi[e], hi[j], k * 1.12); } q(...hi, k * 1.05); x = x1; } }
  g.add(flat(new THREE.Mesh(soup(P, C), mat))); return g;
}

/* ---- stones ---- */
const rockCache = new Map();
/* about 1 across each way, its foot flattened at y = -0.62. round 0: broken rock, 1: a river stone */
export function boulder(seed = 1, round = 0.3) {
  const key = seed % 7 + '/' + round; if (rockCache.has(key)) return rockCache.get(key);
  const r = mulberry32(seed % 7 * 97 + 3), g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = V3(0, 0, 0), cuts = [], ph = [r() * 9, r() * 9, r() * 9], sx = 0.95 + r() * 0.35, sy = 0.68 + r() * 0.24, sz = 0.85 + r() * 0.3; for (let i = 0; i < 16; i++) cuts.push([V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.7 + r() * 0.24]);
  const C = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let q = 1; for (const [n, d] of cuts) { const k = v.dot(n); if (k > 0.05) q = Math.min(q, d / k); } const w = Math.sin(v.x * 4 + ph[0]) * Math.cos(v.y * 5 + ph[1]) * 0.05 + Math.sin(v.z * 9 + v.x * 7 + ph[2]) * 0.025, R = (q * (1 - round) + 0.9 * round) + w * (1 - round * 0.6); p.setXYZ(i, v.x * R * sx, Math.max(-0.62, v.y * R * sy), v.z * R * sz); const k = 0.86 + Math.max(0, v.y) * 0.14 + w * 1.2; C.push(k, k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (round > 0.55) { const m = new Map(), q = k => Math.round(k * 1e3), N = []; g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = q(p.getX(i)) + ',' + q(p.getY(i)) + ',' + q(p.getZ(i)); let e = m.get(k); if (!e) m.set(k, e = V3(0, 0, 0)); e.x += nn.getX(i); e.y += nn.getY(i); e.z += nn.getZ(i); N.push(e); } N.forEach((e, i) => { const l = e.length() || 1; nn.setXYZ(i, e.x / l, e.y / l, e.z / l); }); } else g.computeVertexNormals();
  rockCache.set(key, g); return g;
}
export const stoneMat = c => paint(toon(c, { vertexColors: true }), 'rock', 1.4);
/* stones balanced one on another, the way travellers leave them */
export function cairn(seed, m1, m2, h = 3.6) {
  const g = new THREE.Group(), r = mulberry32(seed); let y = 0; for (let k = 0; k < 6; k++) { const s = (0.98 - k * 0.145) * h / 3.6, m = flat(new THREE.Mesh(boulder(seed + k * 3, 0.7), k % 2 ? m2 : m1)); m.scale.set(s, s * 0.78, s); m.position.set((r() - 0.5) * 0.14, y + s * 0.62 * 0.78, (r() - 0.5) * 0.14); m.rotation.set((r() - 0.5) * 0.09, r() * TAU, (r() - 0.5) * 0.09); y += s * 0.78 * 1.27; g.add(m); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + r(), s = 0.2 + r() * 0.2, m = flat(new THREE.Mesh(boulder(seed + k, 0.7), k % 2 ? m1 : m2)); m.scale.setScalar(s); m.position.set(Math.cos(a) * (1.05 + r() * 0.3), s * 0.45, Math.sin(a) * (1.05 + r() * 0.3)); m.rotation.y = r() * TAU; g.add(m); }
  g.userData.top = y; return g;
}

/* ---- the head of a Nur Lantern: six bent ribs, a cap and a finial, and a cut lens to hold the light. Middle at 0, about 1.1 tall ---- */
export function nurCage() {
  const g = new THREE.Group(), iron = toon(0x2e2838, { emissive: 0x0a0a14, side: THREE.DoubleSide }), brass = toon(0x9a7a44, { side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = new THREE.CatmullRomCurve3([[0.14, -0.46], [0.36, -0.3], [0.43, 0], [0.33, 0.3], [0.1, 0.44]].map(([r, y]) => V3(Math.cos(a) * r, y, Math.sin(a) * r))); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.022, 6), iron)); }
  const lathe = (pts, m, n = 18) => g.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), m)); lathe([[0.0, -0.62], [0.1, -0.6], [0.2, -0.5], [0.2, -0.45], [0.12, -0.42], [0, -0.42]], iron); lathe([[0.3, 0.33], [0.28, 0.36], [0.2, 0.42], [0.12, 0.54], [0.05, 0.6], [0.045, 0.66], [0.075, 0.71], [0.03, 0.78], [0, 0.84]], iron); lathe([[0.405, -0.03], [0.435, -0.025], [0.435, 0.025], [0.405, 0.03]], brass, 24);
  const lens = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.3], [0.11, -0.22], [0.19, -0.05], [0.19, 0.05], [0.11, 0.22], [0, 0.3]].map(([r, y]) => new THREE.Vector2(r, y)), 8).toNonIndexed(), new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x3a7a9a, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.1, flatShading: true })); lens.userData.keepFacets = lens.userData.noOutline = true; g.add(lens);
  g.userData.lens = lens; return g;
}

/* ---- a Sniller amulet: a cut gem, pale and cold, held between two silver horns that taper and curl ---- */
function horn(m) {
  const pts = [], R = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = -1.72 + t * 3.0, r = 0.34 + 0.05 * Math.sin(t * 3) + t * t * 0.1; pts.push(V3(Math.cos(a) * r * 0.86 + 0.06, Math.sin(a) * r, Math.sin(t * Math.PI) * 0.03)); R.push(0.05 * Math.pow(1 - t, 0.6) * Math.min(1, Math.sqrt(t * 7 + 0.02)) * (1 + 0.09 * Math.sin(t * 60)) + 0.004); }
  const curve = new THREE.CatmullRomCurve3(pts), F = curve.computeFrenetFrames(66, false), P = [], I = [], S = 9; for (let i = 0; i <= 66; i++) { const c = curve.getPointAt(i / 66), rr = R[Math.min(22, Math.round(i / 3))]; for (let s = 0; s < S; s++) { const a = s / S * TAU, n = F.normals[i], b = F.binormals[i]; P.push(c.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * rr, c.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * rr, c.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * rr); if (i < 66) { const j = i * S + s, k = i * S + (s + 1) % S; I.push(j, k, j + S, k, k + S, j + S); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, m);
}
export function amulet() {
  const g = new THREE.Group(), silver = new THREE.MeshStandardMaterial({ color: 0xc8d4dc, roughness: 0.3, metalness: 0.55, emissive: 0x1c2a30, side: THREE.DoubleSide }); for (const s of [1, -1]) { const h = horn(silver); h.scale.x = s; g.add(h); }
  const cut = [[0, -0.27], [0.07, -0.2], [0.2, 0.0], [0.215, 0.03], [0.205, 0.06], [0.13, 0.13], [0, 0.14]], gem = new THREE.Mesh(new THREE.LatheGeometry(cut.map(([r, y]) => new THREE.Vector2(r, y)), 10).toNonIndexed(), new THREE.MeshStandardMaterial({ color: 0x7af6ea, emissive: 0x16b0a8, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.15, flatShading: true })); gem.userData.keepFacets = gem.userData.noOutline = true; g.add(gem);
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 18), silver); bail.position.y = 0.2; g.add(bail); const drop = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), silver); drop.position.y = -0.33; g.add(drop);
  g.add(glowSprite(0x6af0e0, 1.1, 0.22)); return g;
}

/* ---- a stone on fire, rolling over as it goes ---- */
let fireMat = null;
export function fireball(size = 0.16) {
  fireMat = fireMat || new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vP, vN, vV; uniform float uT; float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float n(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){ float k = n(vP * 3.2 + uT * 0.6) * 0.65 + n(vP * 7.0 - uT) * 0.35, rim = pow(1.0 - max(0.0, dot(vN, vV)), 1.6); float hot = smoothstep(0.36, 0.66, k); vec3 c = mix(vec3(0.05, 0.012, 0.004), vec3(1.6, 0.42, 0.05), hot); c = mix(c, vec3(2.4, 1.5, 0.5), smoothstep(0.62, 0.8, k)); gl_FragColor = vec4(c + vec3(1.3, 0.35, 0.05) * rim, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const m = new THREE.Mesh(boulder(3, 0.35), fireMat); m.scale.setScalar(size); m.userData.noOutline = m.userData.keepFacets = true; m.onBeforeRender = () => { fireMat.uniforms.uT.value = performance.now() / 1000 % 1000; m.rotation.x += 0.2; m.rotation.z += 0.07; }; return m;
}

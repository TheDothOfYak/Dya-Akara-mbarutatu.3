// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Rugs, woven: a border of running leaves and lozenges, a field of
   Dya knots round a middle medallion, wool that catches the light
   thread by thread, and a fringe at either end. Each is woven to
   its own size and colour, once.
   ============================================================ */
import * as THREE from 'three';
import { toon } from './gfx.js';
import { mulberry32 } from './util.js';

const woven = new Map();
function weave(w, d, color) {
  const key = w + ':' + d + ':' + color; if (woven.has(key)) return woven.get(key);
  const S = Math.min(150, 1024 / Math.max(w, d)), W = Math.round(w * S), H = Math.round(d * S), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = mulberry32(Math.round(w * 100 + d * 7)), base = new THREE.Color(color), hsl = {}; base.getHSL(hsl);
  const tone = (dh, s, l) => '#' + new THREE.Color().setHSL((hsl.h + dh + 1) % 1, s, l).getHexString();
  const field = tone(0, 0.5, 0.2), dark = tone(0.02, 0.45, 0.11), cream = '#d8c49a', gold = '#b98a3e', second = tone(0.45, 0.32, 0.27), pale = tone(0, 0.4, 0.42);
  const m = S * 0.09;   // one motif's unit
  g.fillStyle = dark; g.fillRect(0, 0, W, H);
  const band = (i, wd, col) => { g.fillStyle = col; g.fillRect(i, i, W - i * 2, wd); g.fillRect(i, H - i - wd, W - i * 2, wd); g.fillRect(i, i, wd, H - i * 2); g.fillRect(W - i - wd, i, wd, H - i * 2); };
  band(m * 0.5, m * 0.35, gold); band(m * 1.1, m * 3.2, second); band(m * 4.5, m * 0.35, cream); band(m * 5, m * 0.3, gold);
  g.fillStyle = field; g.fillRect(m * 5.4, m * 5.4, W - m * 10.8, H - m * 10.8);
  const loz = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.fill(); };
  const leaf = (x, y, a, r, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.ellipse(r * 0.8, 0, r * 0.8, r * 0.3, 0, 0, 7); g.fill(); g.restore(); };
  // the running border
  const side = (x0, y0, dx, dy, len, a) => { const n = Math.max(2, Math.round(len / (m * 3.4))); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * len, x = x0 + dx * t, y = y0 + dy * t, s = i % 2 ? 1 : -1; loz(x, y, m * 0.95, cream); loz(x, y, m * 0.6, i % 2 ? field : gold); loz(x, y, m * 0.25, dark); for (const k of [-1, 1]) leaf(x + dx * m * 1.0 * k, y + dy * m * 1.0 * k, a + (k > 0 ? 0 : Math.PI) + s * 0.7, m * 0.75, pale); } };
  const e = m * 2.7; side(e, e, 1, 0, W - e * 2, 0); side(e, H - e, 1, 0, W - e * 2, 0); side(e, e, 0, 1, H - e * 2, Math.PI / 2); side(W - e, e, 0, 1, H - e * 2, Math.PI / 2);
  // the field: small knots in a lattice
  const x0 = m * 6.2, y0 = m * 6.2, x1 = W - x0, y1 = H - y0, nx = Math.max(2, Math.round((x1 - x0) / (m * 4.6))), ny = Math.max(2, Math.round((y1 - y0) / (m * 4.6)));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = x0 + (x1 - x0) * i / nx, y = y0 + (y1 - y0) * j / ny; if ((i + j) % 2) { loz(x, y, m * 0.55, pale); loz(x, y, m * 0.28, dark); } else for (let k = 0; k < 4; k++) leaf(x, y, k * Math.PI / 2 + Math.PI / 4, m * 0.85, k % 2 ? gold : second); }
  // the medallion: rings of petals about an eye
  const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.17;
  g.save(); g.translate(cx, cy); if (W > H * 1.3) g.scale(1.35, 1); else if (H > W * 1.3) g.scale(1, 1.35);
  for (const [k, n, col] of [[1.12, 16, dark], [1, 16, cream], [0.86, 16, second], [0.66, 8, gold], [0.5, 8, field], [0.34, 8, cream], [0.2, 8, dark]]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= n * 8; i++) { const a = i / (n * 8) * Math.PI * 2, q = r * k * (1 + 0.09 * Math.abs(Math.sin(a * n / 2))); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); }
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; leaf(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18, a, m * 0.9, i % 2 ? cream : pale); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (const q of [0.93, 0.58, 0.42]) { g.fillStyle = q > 0.9 ? dark : cream; g.beginPath(); g.arc(Math.cos(a) * r * q, Math.sin(a) * r * q, m * 0.1, 0, 7); g.fill(); } g.save(); g.rotate(a); loz(r * 0.75, 0, m * 0.3, i % 2 ? gold : cream); g.restore(); }
  g.restore();
  // the wool itself: rows of knots, uneven dye, wear down the middle
  const im = g.getImageData(0, 0, W, H), D = im.data;
  for (let y = 0; y < H; y++) { const row = 0.94 + R() * 0.1; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = row * (0.86 + 0.14 * ((x >> 1) + (y >> 1) & 1)) * (0.92 + R() * 0.16); D[i] *= k; D[i + 1] *= k; D[i + 2] *= k; } }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; woven.set(key, t); return t;
}
/* the rug as a thing to lay down: its top at y 0, long side along whichever is longer */
export function wovenRug(w, d, color) {
  const g = new THREE.Group(), top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), toon(0xffffff, { map: weave(w, d, color) }));
  top.rotation.x = -Math.PI / 2; top.receiveShadow = true; g.add(top);
  const P = [], R = mulberry32(9), along = w >= d, L = along ? d : w, E = (along ? w : d) / 2;
  for (const s of [-1, 1]) for (let q = -L / 2 + 0.03; q < L / 2; q += 0.045) {
    const a = E * s, b = (E + 0.13 + R() * 0.04) * s, j = q + (R() - 0.5) * 0.04, f = 0.014;
    const pt = (u, v) => (along ? [u, -0.004, v] : [v, -0.004, u]); P.push(...pt(a, q - f), ...pt(a, q + f), ...pt(b, j));
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const fr = new THREE.Mesh(fg, toon(0xc8b48c, { side: THREE.DoubleSide })); fr.receiveShadow = true; g.add(fr);
  g.traverse(o => { o.userData.noOutline = o.userData.keepFacets = o.userData.noSolid = true; });
  return g;
}

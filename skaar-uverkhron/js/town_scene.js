// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/town_scene.js
   How a town looks: the painted evening behind it (sky, clouds,
   the other worlds, hills, the paved court or the forest glade),
   the stone, tiles, leaves and lamps its buildings are made of,
   and the light that falls on them. js/view_town.js says what
   stands where and what happens when you pick it.

   Each building is painted on its own small sheet and kept, and
   only a couple of sheets are painted again in each frame.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, A = SU.art, P = SU.paint, D = SU.data, S = SU.state, TAU = Math.PI * 2, clamp = SU.clamp;
  const TS = SU.townScene = {};
  const VW = 1600, VH = 900, BX = 260, BY = 120;      /* the picture is painted wider than the view, so it can be cropped any way */

  /* ======================= the ground of the court ======================= */
  function court(W, H, o) {
    const c = A.canvas(W, H), g = c.getContext('2d'), im = g.createImageData(c.width, c.height), d = im.data, w = c.width, h = c.height, N = P.noise('fbm'), N2 = P.noise('fbm2'), RG = P.noise('ridge'), F = P.noise('fine');
    const st = P.rgb(o.stone), ea = P.rgb(o.earth), gr = P.rgb(o.grass), far = P.rgb(o.haze), k = 1600 / w;
    const H1 = (r, q) => { let x = (r * 374761393 + q * 668265263) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
    for (let y = 0; y < h; y++) { const t = y / h, z = 1 / (t * 0.92 + 0.1), v = z * 6.2; for (let x = 0; x < w; x++) { const X = (x / w - 0.5) * (VW + BX * 2) / 1600, u = X * z * 5.2, q = (y * w + x) * 4;
      const n = P.samp(N, u * 24, v * 40), n2 = P.samp(N2, u * 90, v * 120), f = F[((y * 2) & 511) * 512 + ((x * 2) & 511)];
      /* the paved middle, broken at its edge by earth and grass */
      const ex = X / 0.36, ey = (t - 0.5) / 0.52, e = Math.sqrt(ex * ex + ey * ey) + n * 0.7 + n2 * 0.3, way = Math.exp(-X * X * (40 / (0.35 + t))) * P.sst(0.3, 0.75, t), pv = Math.max(P.sst(1.02, 0.86, e), P.sst(0.3, 0.62, way + n * 0.5)) * o.paved;
      const row = Math.floor(v * 2.7 + n2 * 0.05), cu = u * 2.3 + H1(row, 1) * 0.9, col = Math.floor(cu), fu = cu - col, fv = v * 2.7 + n2 * 0.05 - row, tn = H1(row, col), aa = clamp(1.6 - z * 0.17, 0, 1), joint = Math.min(fu, 1 - fu, (fv < 0.5 ? fv : 1 - fv) * 1.1), sj = P.sst(0.01, 0.07, joint);
      const slab = (0.72 + tn * 0.42 + n2 * 0.35 + f * 0.25) * (1 - (1 - sj) * 0.55 * aa) ;
      const gk = P.sst(-0.08, 0.14, n + n2 * 0.4 + (Math.abs(X) - 0.3) * 0.5) , er = 0.8 + n * 0.5 + n2 * 0.5 + f * 0.3 + (P.samp(RG, u * 200, v * 300) - 0.4) * 0.25;
      let r = ea[0] + (gr[0] - ea[0]) * gk, G = ea[1] + (gr[1] - ea[1]) * gk, b = ea[2] + (gr[2] - ea[2]) * gk; r *= er; G *= er; b *= er;
      r += (st[0] * slab - r) * pv; G += (st[1] * slab - G) * pv; b += (st[2] * slab - b) * pv;
      /* light from the low sun at the left, air at the back, dark at the feet of the picture */
      const l = 0.74 + 0.5 * P.sst(0.9, -0.3, X + t * 0.3) - t * t * 0.3 + (P.samp(N, u * 9 + 80, v * 16) > 0.02 ? 0.06 : -0.05), hz = P.sst(0.34, 0, t) * 0.8;
      d[q] = (r * l * 1.1) * (1 - hz) + far[0] * hz; d[q + 1] = G * l * (1 - hz) + far[1] * hz; d[q + 2] = b * (l * 0.86 + 0.16) * (1 - hz) + far[2] * hz; d[q + 3] = 255; } }
    g.putImageData(im, 0, 0); return c;
  }

  /* ======================= the painted evening ======================= */
  let back = null;
  TS.free = () => { back = null; sheets.clear(); };
  /* everything that never moves, on one sheet; and the clouds, which do. Made a piece at a time over a few frames */
  function backdrop(town, sc) {
    const elsh = town.faction === 'elsharyn', coast = !!(town.coast || town.built.includes('shipyard')), key = [town.id, elsh, coast, town.layer, Math.round(sc * 50)].join(':'); if (back && back.key === key) return back;
    const k = Math.min(1.25, sc), W = Math.ceil((VW + BX * 2) * k), H = Math.ceil((VH + BY * 2) * k), c = A.canvas(W, H), g = c.getContext('2d'), at = y => (y + BY) * k, X = x => (x + BX) * k; back = { key, c, k, elsh };
    const id = D.LAYERS[town.layer].id;
    if (!elsh) {
      const cool = id === 'xikia'; const sky = P.sky(W, Math.ceil(at(600)), cool ? { top: '#101a40', mid: '#4a5a94', low: '#e8b8b0', sun: [0.12, 0.86], sunCol: '#ffd8b0', stars: 160, seed: 5 } : { top: '#1c1440', mid: '#6a4478', low: '#f0a070', sun: [0.12, 0.88], sunCol: '#ffd890', stars: 170, seed: 5 }); g.drawImage(sky, 0, 0);
      [['xikia', 1210, 150, 62], ['leotik', 505, 96, 34], ['velki', 1470, 120, 104]].filter(s => s[0] !== id).forEach(([w, x, y, r]) => { const b = P.world(r * k, Object.assign({}, P.WORLDS[w], { lx: -0.8, ly: 0.35, lz: 0.25, ghost: 0.12 })); g.globalAlpha = 0.9; g.drawImage(b, X(x) - b.width / 2, at(y) - b.height / 2); g.globalAlpha = 1; });
      back.clouds = P.clouds(Math.ceil(W * 1.1), Math.ceil(330 * k), { lit: cool ? '#ffe4dc' : '#ffcf9a', dark: cool ? '#4a5480' : '#5a3a66', rim: '#ffe8c0', cover: 0.5, sun: [0.12, 0.95], seed: 3, squash: 2.4 });
      const hills = P.landscape(W, Math.ceil(260 * k), { land: { seed: 31 + town.layer * 7, hills: 0.42, sharp: 0.8, water: 0.2, snow: cool ? 0.4 : 0.75, tree: 0.5, cols: cool ? { low: '#6a7a72', high: '#a8b4b8', rock: '#70768c', snow: '#f2f4fa', wood: '#34463e', water: '#4a6a90', sun: '#ffd8b0', shade: '#4a4a80' } : { low: '#5a5a3e', high: '#9a8450', rock: '#80606a', snow: '#f8e4d4', wood: '#343a2c', water: '#5a5a90', sun: '#ffc890', shade: '#46356c' }, sun: [-0.85, 0.3, 0.34] }, view: { x: 210 + town.layer * 60, y: 310, h: 1.05, horizon: 0.66, ang: 1 + town.layer * 0.8, far: 440, tall: 62, near: 34, fov: 0.62 }, haze: cool ? '#d0b0b8' : '#e0a08a', hazeLow: cool ? '#c8b8c8' : '#d89a90', sunX: 0.12, sunCol: '#ffe0a8', air: 1.15 });
      back.hills = hills; g.drawImage(hills, 0, at(330));
      const ct = court(W, Math.ceil(H - at(530)), cool ? { stone: '#a09cae', earth: '#7a7270', grass: '#c8d0dc', haze: '#b8a8b8', paved: 1 } : { stone: '#a48e8c', earth: '#6e5440', grass: '#66683a', haze: '#c08e84', paved: 1 }); const m = ct.getContext('2d'), fade = m.createLinearGradient(0, 0, 0, 46 * k); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); m.globalCompositeOperation = 'destination-out'; m.fillStyle = fade; m.fillRect(0, 0, W, 46 * k); g.drawImage(ct, 0, at(530));
      /* thickets where the court ends */
      const R = SU.makeRng(town.id.length * 31 + 7), far = []; for (let i = 0; i < 74; i++) { const x = R.range(-250, 1850), y = R.range(540, 592); far.push([y, x, R.range(44, 100) * (0.6 + (y - 530) / 110)]); } far.sort((a, b) => a[0] - b[0]); far.forEach(([y, x, h], i) => { const p = P.prop(i % 4 === 0 ? 'pine' : 'tree', i % 7, Math.round(h * k / 14) * 14, i % 4 === 0 ? { snow: cool, key: cool ? 's' : 'n' } : null); g.globalAlpha = 0.92; g.drawImage(p.c, X(x) - p.x, at(y) - p.y); }); g.globalAlpha = 1;
      const hz = g.createLinearGradient(0, at(470), 0, at(640)); hz.addColorStop(0, cool ? 'rgba(210,190,200,0)' : 'rgba(236,166,130,0)'); hz.addColorStop(0.55, cool ? 'rgba(206,190,206,0.46)' : 'rgba(224,150,130,0.42)'); hz.addColorStop(1, 'rgba(200,140,130,0)'); g.fillStyle = hz; g.fillRect(0, at(470), W, 170 * k);
    } else {
      const sky = P.sky(W, H, { top: '#0c2420', mid: '#2c6248', low: '#d8e08a', sun: [0.55, 0.6], sunCol: '#fff4b0', glow: 0.9 }); g.drawImage(sky, 0, 0);
      const R = SU.makeRng(77); for (let row = 0; row < 5; row++) { const kH = row / 4, n = 18 - row * 2, y = 548 + row * 9; for (let i = 0; i < n; i++) { const x = -260 + (i + R.range(0.1, 0.9)) * 2120 / n, tw = 16 + row * 11 + R.range(0, 16), a = [0.3, 0.42, 0.56, 0.72, 0.9][row], lx = Math.abs(x - 880) < 130 ? 0.4 : 1; const c0 = P.mix3([150, 180, 110], [22, 30, 20], kH), gr = g.createLinearGradient(X(x - tw), 0, X(x + tw), 0); const s = x < 880 ? 1 : 0; gr.addColorStop(0, `rgba(${c0.map(v => v * (s ? 0.55 : 1.5) | 0)},${a * lx})`); gr.addColorStop(1, `rgba(${c0.map(v => v * (s ? 1.5 : 0.55) | 0)},${a * lx})`); g.fillStyle = gr; g.beginPath(); g.moveTo(X(x - tw * 0.9), at(y + 8)); g.quadraticCurveTo(X(x - tw * 0.4), at(y - 90), X(x - tw * 0.42 + R.range(-20, 20)), at(-130)); g.lineTo(X(x + tw * 0.42 + R.range(-20, 20)), at(-130)); g.quadraticCurveTo(X(x + tw * 0.4), at(y - 90), X(x + tw * 0.9), at(y + 8)); g.fill(); }
        for (let i = 0; i < 26; i++) { const p = P.prop('bush', i % 6, Math.round((70 + row * 26) * k / 14) * 14, { pal: row < 2 ? 'leaf' : 'deep', key: row < 2 ? 'leaf' : 'deep' }); g.globalAlpha = 0.35 + kH * 0.6; g.drawImage(p.c, X(-240 + R.next() * 2080) - p.x, at(row < 4 ? y + 12 + R.range(0, 12) : y + 20) - p.y); if (i % 2) g.drawImage(p.c, X(-240 + R.next() * 2080) - p.x, at(60 - row * 30 + R.range(-60, 90)) - p.y); } g.globalAlpha = 0.16; g.fillStyle = '#d8e08a'; g.fillRect(0, 0, W, at(600)); g.globalAlpha = 1; }
      const ct = court(W, Math.ceil(H - at(530)), { stone: '#8a9070', earth: '#4a4a28', grass: '#5a7a34', haze: '#a8b878', paved: 0 }); const m = ct.getContext('2d'), fade = m.createLinearGradient(0, 0, 0, 60 * k); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); m.globalCompositeOperation = 'destination-out'; m.fillStyle = fade; m.fillRect(0, 0, W, 60 * k); g.drawImage(ct, 0, at(530));
      /* a pond of still water, and stepping stones from the gate to the door of the great tree */
      const pg = g.createLinearGradient(0, at(560), 0, at(615)); pg.addColorStop(0, '#d8e8a0'); pg.addColorStop(0.35, '#5a9a80'); pg.addColorStop(1, '#1c4a48'); g.fillStyle = 'rgba(20,30,14,0.5)'; A.ell(g, X(700), at(589), 164 * k, 32 * k); g.fill(); g.fillStyle = pg; A.ell(g, X(700), at(586), 156 * k, 27 * k); g.fill();
      for (let i = 0; i <= 13; i++) { const q = i / 13, x = SU.lerp(810, 520, q) + Math.sin(q * Math.PI) * 90, y = SU.lerp(870, 610, q), r = (26 - q * 11) * k; g.fillStyle = 'rgba(14,20,10,0.5)'; A.ell(g, X(x) + r * 0.2, at(y) + r * 0.2, r * 1.08, r * 0.46); g.fill(); const s = P.rock(r * 2.2, r * 1.2, { seed: i + 3, n: 1, col: '#9a9a84', moss: '#6a8a3a' }); g.drawImage(s, X(x) - r * 1.1, at(y) - r * 0.6, r * 2.2, r * 1.05); }
      back.shafts = P.shafts(Math.ceil(W / 3), Math.ceil(H / 3), W / 3 * 0.55, -H / 3 * 0.12, '#fff2b8', 9);
      g.save(); [[-140, 190], [1745, 200]].forEach(([x, w], i) => { const gr = g.createLinearGradient(X(x - w / 2), 0, X(x + w / 2), 0); gr.addColorStop(0, i ? '#6a5430' : '#1c140c'); gr.addColorStop(0.5, '#2e2214'); gr.addColorStop(1, i ? '#140e08' : '#6a5a34'); g.fillStyle = gr; g.beginPath(); g.moveTo(X(x - w * 0.8), H); g.quadraticCurveTo(X(x - w * 0.45), at(560), X(x - w * 0.42), 0); g.lineTo(X(x + w * 0.42), 0); g.quadraticCurveTo(X(x + w * 0.45), at(560), X(x + w * 0.8), H); g.fill(); for (let q = 0; q < 26; q++) { g.strokeStyle = q % 2 ? 'rgba(10,6,2,0.4)' : 'rgba(150,130,80,0.12)'; g.lineWidth = 3 * k; const u = (q / 25 - 0.5) * 0.84 * w; g.beginPath(); g.moveTo(X(x + u * 1.4), H); g.quadraticCurveTo(X(x + u + Math.sin(q) * 8), at(400), X(x + u), 0); g.stroke(); } }); g.restore();
    }
    if (coast) { const gr = g.createLinearGradient(0, at(690), 0, H); gr.addColorStop(0, elsh ? '#6aa89a' : '#a87a88'); gr.addColorStop(0.3, elsh ? '#2c6a68' : '#3c5a7e'); gr.addColorStop(1, '#0c2a3c'); const shore = q => { g.beginPath(); g.moveTo(0, at(696) - q); g.bezierCurveTo(X(-60), at(690) - q, X(120) + q, at(720), X(150) + q, at(800)); g.quadraticCurveTo(X(190) + q, at(870), X(210) + q, H); g.lineTo(0, H); g.closePath(); }; g.fillStyle = 'rgba(214,190,150,0.55)'; shore(16 * k); g.fill(); g.fillStyle = gr; shore(0); g.fill(); g.save(); g.clip(); const R = SU.makeRng(4); for (let i = 0; i < 90; i++) { const y = R.range(700, 1000), l = 10 + (y - 690) * 0.16; g.strokeStyle = R.chance(0.5) ? 'rgba(255,226,190,0.28)' : 'rgba(8,24,40,0.3)'; g.lineWidth = Math.max(1, (y - 690) * 0.012 * k); const x = R.range(-250, 220); g.beginPath(); g.moveTo(X(x), at(y)); g.quadraticCurveTo(X(x + l), at(y - 3), X(x + l * 2), at(y)); g.stroke(); } g.restore(); g.strokeStyle = 'rgba(255,244,226,0.5)'; g.lineWidth = 2.5 * k; shore(2 * k); g.stroke(); }
    back.vig = P.vignette(1600, 900, 0.62, '#0c0618');
    return back;
  }
  const LAMPS = [[330, 690], [560, 652], [1050, 652], [1280, 690], [905, 770]], LAMPS_E = [[740, 800], [890, 800], [640, 720], [790, 720], [560, 650]];
  /* the view has its own coordinates (1600 × 900) set on g already; sc is how big one of them is on the screen */
  TS.drawBack = function (g, t, town, sc) {
    const b = backdrop(town, sc), W = VW + BX * 2, H = VH + BY * 2, calm = P.calm(); g.imageSmoothingQuality = 'low'; g.drawImage(b.c, -BX, -BY, W, H);
    if (b.clouds) { g.save(); g.beginPath(); g.rect(-BX, -BY, W, 500 + BY); g.clip(); P.drift(g, b.clouds, -BX, 60, W * 1.1, 330, calm ? 0 : t * 5); g.drawImage(b.hills, -BX, 330, W, b.hills.height / b.k); g.restore(); g.drawImage(b.c, 0, (480 + BY) * b.k, b.c.width, 120 * b.k, -BX, 480, W, 120); }
    if (b.shafts) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6 + (calm ? 0 : Math.sin(t * 0.4) * 0.12); g.drawImage(b.shafts, -BX, -BY, W, H); g.restore(); }
    (b.elsh ? LAMPS_E : LAMPS).forEach(([x, y], i) => { const col = b.elsh ? '#8ef4dc' : '#ffc060', f = 0.85 + Math.sin(t * 3.1 + i * 2) * 0.08 + Math.sin(t * 7.3 + i) * 0.04; g.save(); g.translate(x, y); g.scale(1, 0.3); P.glow(g, 0, 0, 150, col, 0.34 * f); g.restore(); g.fillStyle = 'rgba(10,6,20,0.4)'; A.ell(g, x + 5, y, 12, 4); g.fill(); const pg = g.createLinearGradient(x - 3, 0, x + 3, 0); pg.addColorStop(0, b.elsh ? '#8a6a44' : '#8a7a88'); pg.addColorStop(1, '#1a121e'); g.fillStyle = pg; g.fillRect(x - 2.6, y - 62, 5.2, 62); g.fillRect(x - 8, y - 63, 16, 3.5); P.glow(g, x, y - 72, 62, col, 0.55 * f); g.fillStyle = b.elsh ? '#e0fff4' : '#fff0c0'; A.ell(g, x, y - 72, 5.4, 7.4); g.fill(); g.strokeStyle = '#2a1e2a'; g.lineWidth = 1.6; g.stroke(); });
  };
  TS.drawFront = function (g, t, town) {
    if (!back) return; const calm = P.calm(), T = calm ? 0 : t;
    /* low mist between the houses, embers or seeds on the air, dark corners */
    g.save(); const m = P.puff(back.elsh ? '#c8e0a0' : '#e0b0a8'); for (let i = 0; i < 9; i++) { const w = 460 + (i % 3) * 160, x = ((i * 271 + T * (7 + i % 4 * 3)) % (VW + 1000)) - 700, y = 590 + (i % 5) * 52; g.globalAlpha = 0.13 + (i % 3) * 0.03; g.drawImage(m, x, y - 60, w, 120); } g.restore();
    for (let i = 0; i < 30; i++) { const x = (i * 211 + T * (10 + i % 5 * 4)) % 1700 - 50, y = 300 + (i * 97) % 520 + Math.sin(T * 0.8 + i) * 14; P.glow(g, x, y, 5 + i % 3 * 2, back.elsh ? '#e8ffb0' : '#ffcf8a', 0.35 + 0.35 * Math.sin(T * 1.7 + i * 1.3)); }
    if (back.vig) g.drawImage(back.vig, -BX, -BY, VW + BX * 2, VH + BY * 2);
  };

  /* ======================= stone, tiles, leaves, lamps ======================= */
  const kept = new Map(); const keep = (key, w, h, fn) => { let c = kept.get(key); if (!c) { c = A.canvas(w, h); fn(c.getContext('2d')); kept.set(key, c); if (kept.size > 260) kept.delete(kept.keys().next().value); } return c; };
  const Q = 1.5;     /* pieces are painted a little bigger than they are shown, to stay sharp on big screens */
  /* a block of masonry seen from the front and a little to the side (x, y is its top left corner) */
  TS.stone = function (g, x, y, w, h, col) {
    const d = Math.min(w * 0.28, 30), dy = d * 0.5, c = keep('s' + w + ',' + h + col, (w + d + 4) * Q, (h + dy + 4) * Q, k => { k.scale(Q, Q); const seed = Math.round(w * 7 + h * 3);
      const warm = A.mix(col, '#b89a86', 0.34); P.wall(k, 0, h + dy, w, h, { col: warm, seed, course: 9, crenel: false });
      k.save(); k.transform(1, -0.5, 0, 1, w, 0); P.wall(k, 0, h + dy, d, h, { col: A.mix(col, '#3a2c5c', 0.35), seed: seed + 1, course: 9, crenel: false, k: 0.62 }); k.restore();
      k.fillStyle = A.shade(warm, 34); k.beginPath(); k.moveTo(0, dy); k.lineTo(d, 0); k.lineTo(w + d, 0); k.lineTo(w, dy); k.closePath(); k.fill();
      /* corner stones, a sunlit edge, damp at the foot, moss */
      for (let yy = dy, i = 0; yy < h + dy; yy += 18, i++) { k.fillStyle = i % 2 ? 'rgba(255,232,196,0.2)' : 'rgba(255,232,196,0.1)'; k.fillRect(0, yy, i % 2 ? 11 : 7, 9); }
      const ft = k.createLinearGradient(0, h + dy - 34, 0, h + dy); ft.addColorStop(0, 'rgba(24,14,34,0)'); ft.addColorStop(1, 'rgba(24,14,34,0.5)'); k.fillStyle = ft; k.fillRect(0, h + dy - 34, w, 34);
      const R = SU.makeRng(seed); for (let i = 0; i < w / 9; i++) { k.fillStyle = `rgba(${R.int(70, 110)},${R.int(100, 130)},50,${R.range(0.12, 0.4)})`; A.ell(k, R.range(0, w), h + dy - Math.pow(R.next(), 2.4) * 26, R.range(2, 7), R.range(1, 3)); k.fill(); } });
    g.drawImage(c, x, y - dy, w + d + 4, h + dy + 4);
  };
  /* a pitched roof: every tile its own colour, the far slope in shade, a ridge along the top */
  TS.roof = function (g, x, y, w, h, col) {
    const d = Math.min(w * 0.28, 30), dy = d * 0.5, W = w + 16 + d + 6, H = h + dy + 12, c = keep('r' + w + ',' + h + col, W * Q, H * Q, k => { k.scale(Q, Q); k.translate(8, h + dy + 4); const R = SU.makeRng(Math.round(w + h * 5)), base = P.rgb(A.mix(col, '#a06a5a', 0.3)), tile = (m, q) => `rgb(${base.map((v, i) => Math.min(255, v * m * (q ? [1.18, 1, 0.84][i] : [0.78, 0.82, 1.1][i])) | 0)})`;
      /* the slope running back */
      k.fillStyle = tile(0.75); k.beginPath(); k.moveTo(w / 2, -h); k.lineTo(w / 2 + d, -h - dy); k.lineTo(w + 8 + d, -dy); k.lineTo(w + 8, 0); k.closePath(); k.fill(); k.save(); k.clip(); const n = Math.max(4, Math.round(h / 7)); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const f = i / n, px = w / 2 + (w / 2 + 8) * f, py = -h + h * f; k.fillStyle = tile(R.range(0.55, 1)); k.beginPath(); k.moveTo(px + d * j / 4, py - dy * j / 4); k.lineTo(px + d * (j + 1) / 4, py - dy * (j + 1) / 4); k.lineTo(px + d * (j + 1) / 4 + (w / 2 + 8) / n, py - dy * (j + 1) / 4 + h / n - 1); k.lineTo(px + d * j / 4 + (w / 2 + 8) / n, py - dy * j / 4 + h / n - 1); k.fill(); } k.restore();
      /* the near side */
      k.beginPath(); k.moveTo(-8, 0); k.lineTo(w / 2, -h); k.lineTo(w + 8, 0); k.closePath(); k.fillStyle = tile(1.1, 1); k.fill(); k.save(); k.clip(); for (let r = 0, yy = -h; yy < 4; yy += 6.5, r++) for (let xx = -12 + (r % 2) * 4.5; xx < w + 12; xx += 9) { const l = 1.55 - (xx / w) * 0.75; k.fillStyle = tile(l * R.range(0.76, 1.12), 1); k.beginPath(); k.moveTo(xx, yy); k.lineTo(xx + 8.4, yy); k.lineTo(xx + 8.4, yy + 6); k.quadraticCurveTo(xx + 4.2, yy + 9.5, xx, yy + 6); k.fill(); k.fillStyle = 'rgba(14,6,24,0.3)'; k.fillRect(xx, yy, 8.4, 1.3); } k.restore();
      k.strokeStyle = tile(2.1, 1); k.lineWidth = 3; k.lineCap = 'round'; k.beginPath(); k.moveTo(-8, 0); k.lineTo(w / 2, -h); k.lineTo(w / 2 + d, -h - dy); k.stroke(); k.strokeStyle = tile(0.5); k.lineWidth = 2.4; k.beginPath(); k.moveTo(w / 2, -h); k.lineTo(w + 8, 0); k.lineTo(w + 8 + d, -dy); k.stroke(); });
    g.drawImage(c, x - 8, y - h - dy - 4, W, H); g.fillStyle = 'rgba(16,8,28,0.4)'; g.fillRect(x, y, w, 5);
  };
  /* a lit window: warm glass, a stone frame, and its light on the wall round it */
  TS.windowLit = function (g, x, y, w, h, col) {
    col = col || '#ffc860'; const shape = q => { g.beginPath(); g.moveTo(x - q, y + h + q * 0.4); g.lineTo(x - q, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2 + q, Math.PI, 0); g.lineTo(x + w + q, y + h + q * 0.4); g.closePath(); };
    P.glow(g, x + w / 2, y + h * 0.5, Math.max(w, h) * 1.7, col, 0.5); g.fillStyle = '#1a1022'; shape(2.6); g.fill(); const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, A.mix(col, '#ffffff', 0.62)); gr.addColorStop(1, col); g.fillStyle = gr; shape(0); g.fill();
    g.strokeStyle = 'rgba(46,24,20,0.8)'; g.lineWidth = Math.max(1, w * 0.08); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h * 0.36); g.lineTo(x + w, y + h * 0.36); g.moveTo(x, y + h * 0.68); g.lineTo(x + w, y + h * 0.68); g.stroke(); g.fillStyle = 'rgba(255,226,190,0.55)'; g.fillRect(x - 3.5, y + h, w + 7, 3);
  };
  TS.glowOrb = function (g, x, y, r, col, t) { const yy = y + Math.sin(t * 2) * 3; P.glow(g, x, yy, r * 4.2, col, 0.8); const gr = g.createRadialGradient(x - r * 0.3, yy - r * 0.35, r * 0.1, x, yy, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, A.mix(col, '#ffffff', 0.55)); gr.addColorStop(1, col); g.fillStyle = gr; A.ell(g, x, yy, r, r); g.fill(); };
  /* a crown of leaves where a building's plan only says "something green and round here" */
  TS.leaf = function (g, x, y, rx, ry, pal) { const h = Math.max(28, Math.round(Math.max(rx / 0.62, ry / 0.42) * Q / 24) * 24), p = P.prop('bush', Math.abs(Math.round(x * 3 + y)) % 6, h, { pal, key: pal }), sx = rx / (0.62 * h) * 0.98, sy = ry / (0.42 * h) * 1.02; g.drawImage(p.c, x - p.x * sx, y - (p.y - h * 0.42) * sy, p.w * sx, p.h * sy); };
  const greenish = c => { if (typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return null; const [r, g, b] = P.rgb(c); if (g > r * 1.12 && g > b * 1.12 && g < 215) return g > 120 ? 'leaf' : 'deep'; if (b > r * 1.25 && b > g * 1.3 && b > 100) return 'glow'; if (r > 190 && g < r * 0.8 && g > b * 1.6) return 'red'; return null; };
  /* the pen the buildings are drawn with: rounds of green become leaves, and ink lines are softer */
  function pen(c) {
    const g = c.getContext('2d'), X = CanvasRenderingContext2D.prototype; let e = null, n = 0, leafy = false;
    g.beginPath = function () { e = null; n = 0; leafy = false; X.beginPath.call(this); }; g.ellipse = function (x, y, rx, ry, a, s, f, w) { n++; e = Math.abs(f - s) >= TAU - 0.01 ? [x, y, rx, ry] : null; X.ellipse.call(this, x, y, rx, ry, a, s, f, w); };
    g.moveTo = function (x, y) { n++; X.moveTo.call(this, x, y); };
    g.fill = function (a, b) { if (e && n === 1 && !this.leafOff && e[2] >= 24 && e[3] >= e[2] * 0.38 && e[3] >= 14) { const f = this.fillStyle, pal = greenish(f._c || f); if (pal) { TS.leaf(this, e[0], e[1], e[2] * 1.05, e[3] * 1.1, pal); leafy = true; return; } } if (a === undefined) X.fill.call(this); else if (b === undefined) X.fill.call(this, a); else X.fill.call(this, a, b); };
    g.stroke = function (a) { if (leafy) return; const s = this.strokeStyle; if (!this.leafOff && s === 'rgba(16, 10, 6, 0.78)') { const q = this.globalAlpha; this.globalAlpha = q * 0.4; X.stroke.call(this); this.globalAlpha = q; return; } if (a) X.stroke.call(this, a); else X.stroke.call(this); };
    /* old-style blurred glows are slow: leave them out here, the lamps bring their own light */
    Object.defineProperty(g, 'shadowBlur', { get: () => 0, set: () => {}, configurable: true });
    return g;
  }
  TS.pen = pen;
  const creature0 = A.creature; A.creature = function (g) { const o = g.leafOff; g.leafOff = true; try { return creature0.apply(A, arguments); } finally { g.leafOff = o; } };

  /* ======================= the great buildings of a Duskareth town ======================= */
  TS.hall = function (g, lvl, t) {
    const L3 = Math.min(lvl, 3), w = 150 + L3 * 46, h = 104 + L3 * 34, gold = lvl >= 5, win = gold ? '#ffd070' : '#ffc27a', rf = gold ? '#b8862e' : '#4a3a86', st = '#8a7c92', tw = (x, y, a, b, s, n, o) => P.tower(g, x, y, a, b, Object.assign({ col: st, roof: rf, seed: s, win, windows: n, pitch: 1.75 }, o));
    if (lvl >= 3) { tw(0, -h * 0.7, 62 + lvl * 4, h * 1.45 + (lvl - 3) * 26, 3, 4, { pitch: 2.3 }); const ty = -h * 0.7 - (h * 1.45 + (lvl - 3) * 26) - (62 + lvl * 4) * 2.85; P.glow(g, 0, ty, 70, '#b49aff', 0.7 + Math.sin(t * 2) * 0.1); P.glow(g, 0, ty, 22, '#ffffff', 0.9); }
    if (lvl >= 4) [-1, 1].forEach(s => { tw(s * (w / 2 + 92), 4, 62, h * 1.5 + (lvl - 4) * 44, 11 + s, 4); A.flag(g, s * (w / 2 + 92), -h * 1.5 - (lvl - 4) * 44 - 116, 40, gold ? '#e8b83a' : '#8e6cff', t + s); });
    [-1, 1].forEach(s => { if (lvl >= 2) tw(s * w * 0.27, -h, 40, h * 0.42, 21 + s, 1); });
    TS.stone(g, -w / 2, -h, w, h, '#6e6286'); TS.roof(g, -w / 2, -h, w, 58 + L3 * 8, gold ? '#8a6420' : '#3e3474');
    if (lvl >= 2) [-1, 1].forEach(s => tw(s * (w / 2 + 22), 4, 58, h * 1.12, 31 + s, 3));
    for (let i = 0; i < 2 + L3; i++) TS.windowLit(g, -w / 2 + 30 + i * (w - 76) / (1 + L3), -h + 26, 16, 32, win);
    /* the great door: steps, an arch of pale stone, light from inside */
    for (let i = 3; i >= 0; i--) { g.fillStyle = `rgb(${150 - i * 18},${134 - i * 18},${142 - i * 16})`; g.fillRect(-34 - i * 9, -6 + i * 4, 68 + i * 18, 5); } const arch = q => { g.beginPath(); g.moveTo(-24 - q, -5); g.lineTo(-24 - q, -50); g.arc(0, -50, 24 + q, Math.PI, 0); g.lineTo(24 + q, -5); g.closePath(); }; g.fillStyle = '#c0aea6'; arch(7); g.fill(); const dg = g.createLinearGradient(0, -74, 0, 0); dg.addColorStop(0, '#5a2c18'); dg.addColorStop(1, '#ffc060'); g.fillStyle = dg; arch(0); g.fill(); g.fillStyle = '#4a2c1c'; g.fillRect(-24, -52, 13, 47); g.fillRect(11, -52, 13, 47); P.glow(g, 0, -20, 80, '#ffb050', 0.45);
    g.fillStyle = '#e8c25a'; A.ell(g, 0, -h - 24 - L3 * 4, 12 + (gold ? 5 : 0), 12 + (gold ? 5 : 0)); g.fill(); g.strokeStyle = '#6a4a18'; g.lineWidth = 2; g.stroke(); if (gold) P.glow(g, 0, -h - 36, 70, '#ffd070', 0.8);
  };
  TS.wall = function (g, lvl, t) {
    const h = 40 + lvl * 18, st = '#7e7286';
    if (lvl === 1) { const R = SU.makeRng(5); for (let x = -780, i = 0; x < 780; x += 21, i++) { if (Math.abs(x + 10) < 58) continue; const hh = h + R.range(-7, 9), gr = g.createLinearGradient(x, 0, x + 21, 0); gr.addColorStop(0, '#a8805a'); gr.addColorStop(0.4, '#7a5436'); gr.addColorStop(1, '#2e1c18'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, 6); g.lineTo(x, -hh); g.lineTo(x + 10, -hh - 17); g.lineTo(x + 20, -hh); g.lineTo(x + 20, 6); g.fill(); g.strokeStyle = 'rgba(20,10,16,0.35)'; g.lineWidth = 1; for (let k = 0; k < 2; k++) { const q = x + 5 + k * 8; g.beginPath(); g.moveTo(q, 4); g.quadraticCurveTo(q + R.range(-2, 2), -hh / 2, q, -hh); g.stroke(); } } [-0.35, -0.8].forEach(k => { g.fillStyle = '#5a3c28'; g.fillRect(-780, h * k, 722, 7); g.fillRect(58, h * k, 722, 7); g.fillStyle = 'rgba(255,220,170,0.25)'; g.fillRect(-780, h * k, 722, 2); g.fillRect(58, h * k, 722, 2); }); }
    else { [[-790, 716], [74, 716]].forEach(([x, w], i) => { const c = keep('w' + lvl + i, (w + 4) * Q, (h + 60) * Q, k => { k.scale(Q, Q); P.wall(k, 0, h + 50, w, h, { col: st, seed: 9 + i, course: 10, crenel: true, merlon: 17 }); const ft = k.createLinearGradient(0, h + 20, 0, h + 50); ft.addColorStop(0, 'rgba(24,14,34,0)'); ft.addColorStop(1, 'rgba(24,14,34,0.55)'); k.fillStyle = ft; k.fillRect(0, h + 20, w, 30); const R = SU.makeRng(3 + i); for (let q = 0; q < 200; q++) { k.fillStyle = `rgba(${R.int(70, 110)},${R.int(100, 134)},50,${R.range(0.1, 0.4)})`; A.ell(k, R.range(0, w), h + 50 - Math.pow(R.next(), 2) * h * 0.7, R.range(2, 9), R.range(1, 4)); k.fill(); } }); g.drawImage(c, x, -h - 46, w + 4, h + 60); }); }
    if (lvl >= 2) [-560].concat(lvl >= 3 ? [-300, 300] : []).concat([560]).forEach((x, i) => { P.tower(g, x, 8, 76, h + 92, { col: st, roof: '#4a3a86', seed: 40 + i, win: '#ffc27a', windows: 3, pitch: 1.35 }); A.flag(g, x, -h - 236, 34, '#c43a4a', t + i); });
    /* the gate: two round towers, an arch between them, the bars drawn up */
    if (lvl >= 2) [-1, 1].forEach(s => P.tower(g, s * 78, 8, 54, h + 58, { col: '#8c8092', roof: lvl >= 3 ? '#4a3a86' : null, seed: 60 + s, win: '#ffc27a', windows: 2, pitch: 1.2 })); else [-1, 1].forEach(s => { const gr = g.createLinearGradient(s * 62 - 9, 0, s * 62 + 9, 0); gr.addColorStop(0, '#b08a60'); gr.addColorStop(1, '#3a2418'); g.fillStyle = gr; g.fillRect(s * 62 - 9, -h - 44, 18, h + 52); P.glow(g, s * 62, -h - 48, 44, '#ffb050', 0.8); g.fillStyle = '#ffe6a0'; A.ell(g, s * 62, -h - 48, 5, 7); g.fill(); });
    const arch = q => { g.beginPath(); g.moveTo(-50 - q, 6); g.lineTo(-50 - q, -h + 14); g.arc(0, -h + 14, 50 + q, Math.PI, 0); g.lineTo(50 + q, 6); g.lineTo(50, 6); if (q) { g.lineTo(50, -h + 14); g.arc(0, -h + 14, 50, 0, Math.PI, true); g.lineTo(-50, 6); } g.closePath(); }; if (lvl >= 2) { g.fillStyle = '#a89a9c'; arch(9); g.fill(); g.strokeStyle = 'rgba(24,12,30,0.5)'; g.lineWidth = 1.3; for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 50, -h + 14 + Math.sin(a) * 50); g.lineTo(Math.cos(a) * 59, -h + 14 + Math.sin(a) * 59); g.stroke(); } } else { g.fillStyle = '#6a4830'; g.fillRect(-74, -h - 30, 148, 12); }
    g.save(); arch(0); g.clip(); g.strokeStyle = '#2a2028'; g.lineWidth = 4; for (let x = -45; x <= 45; x += 15) { g.beginPath(); g.moveTo(x, -h - 40); g.lineTo(x, -h - 6); g.stroke(); g.fillStyle = '#2a2028'; g.beginPath(); g.moveTo(x - 4, -h - 6); g.lineTo(x, -h + 4); g.lineTo(x + 4, -h - 6); g.fill(); } g.restore();
  };

  /* ======================= sheets for the buildings ======================= */
  const sheets = new Map(); let budget = 0;
  TS.begin = () => { budget = 2; };
  const BOX = { greattree: [430, 620, 60], hedgewall: [880, 330, 60], wall: [830, 330, 40], hall: [290, 640, 40], songtree: [180, 360, 40], crag: [230, 300, 80], clearing: [240, 380, 40], hole: [240, 260, 80], roost: [170, 300, 40], duattower: [130, 390, 30], chapel: [160, 320, 30] };
  const SLOW = { hall: 0.5, wall: 0.5, hedgewall: 3, counting: 3, barn: 5, fields: 5, houses: 2, stonehouses: 5, lodge: 5, logpile: 5, mossrock: 5, gardens: 2, treelodge: 5, inn: 0.3, stumpinn: 0.3 };
  /* draw one building through its sheet. y says how far off it stands: far ones are paler with the air between */
  TS.building = function (g, key, kind, x, y, t, sc, hov, draw) {
    const [bw, up, dn] = BOX[kind] || [210, 330, 60], k = Math.min(1.25, sc), w = Math.ceil(bw * 2 * k), h = Math.ceil((up + dn) * k), sig = key + ':' + w; let s = sheets.get(key);
    if (!s || s.sig !== sig) { const c = A.canvas(w, h); s = { sig, c, p: null, t: -99 }; sheets.set(key, s); if (sheets.size > 60) sheets.delete(sheets.keys().next().value); }
    if (s.t < 0 || (t - s.t > (SLOW[kind] || 0.09) && budget > 0)) { budget--; s.t = t; if (!TS._pc || TS._pc.width < w || TS._pc.height < h) { TS._pc = A.canvas(Math.max(w, TS._pc ? TS._pc.width : 0), Math.max(h, TS._pc ? TS._pc.height : 0)); TS._pg = pen(TS._pc); } const p = TS._pg; p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, TS._pc.width, TS._pc.height); p.setTransform(k, 0, 0, k, bw * k, up * k); p.save(); draw(p); p.restore();
      const far = P.sst(660, 380, y); P.light(s.c.getContext('2d'), TS._pc, w, h, { clear: true, warm: 'rgba(255,206,150,0.6)', cool: 'rgba(24,12,54,0.5)', edge: Math.max(1.2, 2.2 * k), rough: 0.12, tint: back && back.elsh ? '#b8c884' : '#d89a90', tintA: far * 0.36 }); }
    g.fillStyle = 'rgba(14,6,28,0.34)'; if (!/wall/.test(kind)) { const q = bw * (kind === 'hall' ? 0.86 : 0.5); g.save(); g.translate(x + q * 0.25, y + 3); g.scale(1, 0.13); const gr = g.createRadialGradient(0, 0, q * 0.3, 0, 0, q); gr.addColorStop(0, 'rgba(14,6,28,0.55)'); gr.addColorStop(1, 'rgba(14,6,28,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, q, 0, TAU); g.fill(); g.restore(); }
    if (hov) P.glow(g, x, y - 60, bw * 0.95, '#ffdc90', 0.6);
    g.drawImage(s.c, x - bw, y - up, bw * 2, up + dn); if (hov) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.28; g.drawImage(s.c, x - bw, y - up, bw * 2, up + dn); g.restore(); }
  };
  /* smoke from the chimneys, blown to the right */
  TS.smoke = function (g, x, y, t, seed) { if (P.calm()) return; const m = P.puff('#d8c0c4'); g.save(); for (let i = 0; i < 6; i++) { const q = ((t * 0.16 + i / 6 + seed * 0.37) % 1), r = 7 + q * 30; g.globalAlpha = 0.34 * (1 - q) * Math.min(1, q * 8); g.drawImage(m, x + q * 46 + Math.sin(t + i + seed) * 4 - r, y - q * 96 - r, r * 2, r * 2); } g.restore(); };
})(typeof window !== 'undefined' ? window : globalThis);

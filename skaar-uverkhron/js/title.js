// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/title.js
   The picture behind the title: dusk on Velki. Xikia and Leotik
   hang in a deep sky, the Nekh'Vorran rises out of the far
   mountains, a Duskareth hold keeps its lamps lit, and a hero
   looks out over all of it. Painted once in layers, then moved
   gently: clouds, mist, light, riders and the great worm.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, A = SU.art, P = SU.paint, TAU = Math.PI * 2;
  const T = SU.titleScene = {};
  const SUN = '#ffdfa4';

  /* what each layer looks like for this window; made one per frame so the page never freezes */
  function plan(W, H) {
    const tall = H > W, L = { W, H, tall, sx: tall ? 0.6 : 0.6, hy: tall ? 0.56 : 0.5, step: 0 };
    const k = Math.min(1, 1500 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k); L.w = w; L.h = h; L.k = k;
    const sx = L.sx * w, hy = L.hy * h;
    L.jobs = [
      () => { L.sky = P.sky(w * 0.6, h * 0.6, { top: '#0d1236', mid: '#5c477e', low: '#f0a070', sun: [L.sx, L.hy * 0.97], sunCol: SUN, stars: 420, seed: 4, river: [0.75, 0.6, 1] }); },
      () => { const R = h * (tall ? 0.075 : 0.13); L.xik = P.world(R, Object.assign({ lx: L.sx * w - w * 0.36, ly: hy - h * 0.2, lz: h * 0.3, night: 0.03, ghost: 0.3 }, P.WORLDS.xikia)); L.xik.at = [tall ? 0.24 : 0.375, tall ? 0.24 : 0.2]; },
      () => { const R = h * (tall ? 0.034 : 0.055); L.leo = P.world(R, Object.assign({ lx: -0.7, ly: 1, lz: 0.5, night: 0.03, ghost: 0.3 }, P.WORLDS.leotik)); L.leo.at = [tall ? 0.8 : 0.9, tall ? 0.16 : 0.17]; L.moon = P.world(R * 0.34, Object.assign({ lx: 0.6, ly: 0.9, lz: 0.3 }, P.WORLDS.kalo)); },
      () => { L.c1 = P.clouds(900, 260, { lit: '#ffc890', dark: '#5a4272', rim: '#ffeec0', cover: 0.46, sun: [L.sx, 0.98], seed: 3 }); },
      () => { L.c2 = P.clouds(760, 200, { lit: '#ffb880', dark: '#7a5078', rim: '#ffe2ac', cover: 0.56, sun: [L.sx, 0.9], seed: 8, reps: 2 }); },
      () => { const land = { seed: 3, hills: 0.42, sharp: 0.78, water: 0.25, snow: 0.74, tree: 0.58, cols: { low: '#8c9448', high: '#9a7e5c', rock: '#80686c', snow: '#fff0e0', wood: '#2e4a34', water: '#4a4a78', sun: '#ffd49a', shade: '#34346a' }, sun: [0.72, 0.3, -0.24] };
        L.far = P.landscape(w * 0.85, h * 0.85, { land, view: { x: 200, y: 300, h: 1.12, horizon: L.hy - 0.06, ang: 1, far: 470, tall: 62, near: 26, fov: tall ? 0.8 : 0.62 }, haze: '#f0b088', hazeLow: '#a07898', sunX: L.sx, sunCol: SUN, gleam: '#ffd8a8', air: 1 }); },
      () => { L.mist = P.clouds(800, 160, { lit: '#ffd2a8', dark: '#b088a0', rim: '#ffe8c8', cover: 0.62, sun: [L.sx, 0.2], seed: 12, alpha: 0.62 }); },
      () => { L.ray = P.shafts(w / 3, h / 3, L.sx * w / 3, hy * 0.95 / 3, '#ffcf90', 5); L.vig = P.vignette(w, h, 0.82, '#0a0620'); P.wormRings(); },
      () => { L.fore = foreground(L); },
    ];
    return L;
  }

  /* ---------- the Nekh'Vorran (its plates are painted in props.js) ---------- */
  const clampf = SU.clamp;
  function worm(g, L, W, H, t, calm) {
    const s = L.tall ? H * 0.62 : H, bx = W * (L.tall ? 0.8 : 0.83), by = H * (L.tall ? 0.665 : 0.7), sw = calm ? 0 : 1, a = Math.sin(t * 0.21) * sw, b = Math.sin(t * 0.33 + 1) * sw;
    const pts = [[bx + s * 0.15, by + s * 0.06], [bx + s * 0.2, by - s * 0.32], [bx + s * (0.09 + a * 0.012), by - s * (0.54 + b * 0.008)], [bx - s * (0.13 - a * 0.015), by - s * (0.56 + b * 0.012)], [bx - s * (0.24 - a * 0.02), by - s * (0.41 + b * 0.02)]];
    const w0 = s * 0.066; P.worm(g, pts, w0, { t, sun: [L.sx * W, L.hy * H], sw, N: 62 });
    return { x: bx + s * 0.15, y: by, w: w0 * 2 };
  }

  /* ---------- the near ground: a ledge with a hold on it, trees, stones, grass, and a hero ---------- */
  function foreground(L) {
    const w = L.w, h = L.h, c = A.canvas(w, h), g = c.getContext('2d'), R = SU.makeRng(12), N = P.noise('fbm2'), F = P.noise('fine'), tall = L.tall, u = tall ? w * 1.15 : h;
    /* the line of the ledge */
    const line = x => { const f = x / w, n = P.samp(N, x / w * 180 + 20, 9) * h * 0.05, m = P.samp(F, x * 0.5, 3) * h * 0.007; return tall ? h * (0.83 + 0.05 * Math.sin(f * 4 + 0.6)) + n + m : h * (0.845 + 0.115 * P.sst(0.62, 0.4, Math.abs(f - 0.12)) * 0 + 0.09 * Math.sin(f * 5.2 + 3.7) * (0.35 + f * 0.4) + 0.02) + n + m; };
    /* rock under it, carved by the light */
    const im = g.createImageData(w, h), d = im.data, RG = P.noise('ridge'), ho = new Float32Array(w * h);
    for (let x = 0; x < w; x++) { const y0 = Math.max(0, Math.floor(line(x))); for (let y = y0; y < h; y++) { const dy = (y - y0) / h, wx = P.samp(N, x * 0.35, y * 0.35) * 40; ho[y * w + x] = P.samp(RG, (x + wx) * 0.42 * 1000 / u, y * 0.24 * 1000 / u) * 0.8 + P.samp(N, x * 0.9, y * 0.7) * 0.5 + P.samp(F, x, y) * 0.12 - dy * 1.2 + 2; } }
    for (let x = 0; x < w; x++) for (let y = Math.max(0, Math.floor(line(x))); y < h; y++) { const i = y * w + x, a = ho[i - 1] || ho[i], b = ho[Math.max(0, i - w)] || ho[i] , nx = (ho[i] - a), ny = (ho[i] - b), dy = (y - line(x)) / u, li = clampf(0.3 + (nx * (x / w < L.sx ? -1 : 1) + ny) * 5, 0, 1.2), grass = P.sst(0.05 + P.samp(N, x * 0.8, 40) * 0.05, 0.0, dy), q = i * 4, f = 0.5 + 0.5 * P.sst(0.25, 0, dy);
      const rk = [92 * li + 22, 66 * li + 16, 66 * li + 30], gs = [112 * li + 26, 104 * li + 30, 42 * li + 22]; d[q] = (rk[0] + (gs[0] - rk[0]) * grass) * f; d[q + 1] = (rk[1] + (gs[1] - rk[1]) * grass) * f; d[q + 2] = (rk[2] + (gs[2] - rk[2]) * grass) * f; d[q + 3] = 255; }
    g.putImageData(im, 0, 0);
    /* the hold */
    const hx = w * (tall ? 0.2 : 0.545), hs = u * (tall ? 0.72 : 0.72), base = x => line(x) + h * 0.012, B = A.canvas(w, h), b = B.getContext('2d'), col = '#7a6468', o = { col, lx: tall ? 1 : 1, win: '#ffcf70' };
    const tw = (dx, tw_, th, roof, sd, k) => { const x = hx + dx * hs; P.tower(b, x, base(x) + h * 0.02, tw_ * hs, th * hs, Object.assign({}, o, { roof, seed: sd, k: k || 0.82 })); };
    const wl = (x0, x1, ht, sd, k) => { const a = hx + x0 * hs, e = hx + x1 * hs; P.wall(b, a, Math.max(base(a), base(e)) + h * 0.03, e - a, ht * hs + Math.abs(base(a) - base(e)) + h * 0.03, { col, seed: sd, k: k || 0.72, course: hs * 0.011 }); };
    tw(-0.055, 0.05, 0.36, '#4a3a6a', 2, 0.66); tw(0.075, 0.042, 0.29, '#4a3a6a', 3, 0.66); wl(-0.05, 0.08, 0.2, 5, 0.62); tw(0.012, 0.06, 0.44, '#5a4478', 4, 0.74); wl(-0.16, 0.17, 0.085, 6, 0.8); tw(-0.165, 0.045, 0.15, '#5a4478', 7); tw(-0.06, 0.036, 0.12, null, 8); tw(0.055, 0.036, 0.12, null, 9); tw(0.17, 0.05, 0.17, '#5a4478', 10);
    P.rough(b, 0, 0, w, h, 0.16, 0.6); b.globalCompositeOperation = 'source-atop'; const gr = b.createLinearGradient(0, h * 0.45, 0, h * 0.95); gr.addColorStop(0, 'rgba(255,176,120,0.22)'); gr.addColorStop(1, 'rgba(30,14,54,0.5)'); b.fillStyle = gr; b.fillRect(0, 0, w, h); g.drawImage(B, 0, 0);
    L.lamps = []; for (let i = 0; i < 9; i++) { const x = hx + (-0.15 + i * 0.038) * hs; L.lamps.push([x / w, (base(x) - (0.03 + R.next() * 0.03) * hs) / h, R.next() * 9]); }
    L.flags = [[hx - 0.055 * hs, base(hx - 0.055 * hs) - 0.485 * hs], [hx + 0.012 * hs, base(hx) - 0.585 * hs], [hx + 0.17 * hs, base(hx + 0.17 * hs) - 0.27 * hs]].map(q => [q[0] / w, q[1] / h]);
    /* trees and stones along the ledge */
    const spots = tall ? [[0.02, 0.2, 1], [0.44, 0.16, 0], [0.5, 0.12, 0], [0.97, 0.34, 1], [0.9, 0.24, 0], [0.84, 0.14, 2]] : [[0.33, 0.12, 0], [0.365, 0.17, 0], [0.4, 0.13, 2], [0.715, 0.15, 0], [0.742, 0.19, 0], [0.9, 0.17, 2], [0.93, 0.3, 0], [0.97, 0.42, 0], [1.0, 0.36, 2]];
    spots.forEach(([fx, s, k], i) => { const x = fx * w; P.tree(g, x, line(x) + h * 0.015, s * u, { kind: k === 2 ? 'leaf' : 'pine', pal: k === 2 ? 'red' : 'pine', seed: 30 + i, lx: fx < L.sx ? 1 : -1 }); });
    for (let i = 0; i < 9; i++) { const x = R.range(0.3, 1) * w, s = R.range(0.02, 0.05) * u; g.drawImage(P.rock(s * 2, s * 1.4, { seed: 60 + i, n: R.int(1, 4), col: '#6a5458', moss: '#6a6a34', light: [x / w < L.sx ? 0.6 : -0.6, -0.5, 0.5], warm: [1.2, 0.95, 0.75], cool: [0.3, 0.26, 0.42] }), x - s, line(x) - s * 0.9); }
    const HX = tall ? 0.68 : 0.815, hh = u * (tall ? 0.16 : 0.125), px = HX * w, py = line(px) + h * 0.006; L.hero = [HX, py / h, hh / h];
    P.grass(g, 0, w, x => line(x) + h * 0.012, { h: u * 0.034, deep: h * 0.02, dens: 0.75, seed: 4, dark: '#1c1a1a', light: '#a88a48' });
    /* dark leaves close to us, out of the light */
    L.near = (() => { const c2 = A.canvas(w, h), q = c2.getContext('2d'); P.TREES.shade_ = { d: '#0a0818', m: '#14102a', l: '#2a2040', hi: '#6a4a58', bark: '#0c0a16' };
      if (!tall) { P.tree(q, w * 1.0, h * 1.14, h * 0.44, { kind: 'bush', pal: 'shade_', seed: 91, leaf: 0.02 }); P.tree(q, w * 0.0, h * 1.12, h * 0.5, { kind: 'bush', pal: 'shade_', seed: 95, leaf: 0.02, lx: 1 }); }
      P.grass(q, 0, w, () => h * 1.01, { h: u * 0.085, deep: h * 0.02, dens: 0.34, seed: 14, dark: '#080614', light: '#3a2838' }); return c2; })();
    return c;
  }
  /* the hero, lit from behind by the low sun; redrawn a few times a second */
  function hero(L, t) {
    const s = Math.round(L.hero[2] * L.h), k = Math.floor(t * 12); if (L.heroK === k && L.heroC) return L.heroC; L.heroK = k;
    const w = Math.ceil(s * 2.4), h = Math.ceil(s * 2), c = L.heroC || (L.heroC = A.canvas(w, h)), b = L.heroB || (L.heroB = A.canvas(w, h)), g = b.getContext('2d'); g.clearRect(0, 0, w, h);
    A.mountedHero(g, w / 2, h * 0.94, s, { people: 'keilia', look: 2, mount: 'punk' }, '#8e3a4a', t, -1);
    const q = c.getContext('2d'); P.light(q, b, w, h, { clear: true, warm: 'rgba(255,206,140,0.95)', cool: 'rgba(16,8,40,0.8)', edge: Math.max(1.2, s * 0.012), tint: '#241634', tintA: 0.42 }); return c;
  }
  function rider(L) { if (L.rideC) return L.rideC; const s = 150, w = 380, h = 300, F = 14; L.rideC = []; L.rideW = w; L.rideH = h; for (let i = 0; i < F; i++) { const b = A.canvas(w, h), g = b.getContext('2d'), c = A.canvas(w, h); A.creature(g, 'lutut', w / 2, h * 0.86, s, { t: i / F * TAU / 3, noShadow: true, moving: true, fly: true }); P.light(c.getContext('2d'), b, w, h, { warm: 'rgba(255,196,130,0.95)', cool: 'rgba(20,10,46,0.8)', edge: 3, tint: '#4a3058', tintA: 0.35 }); L.rideC.push(c); } return L.rideC; }

  T.start = function (cv, alive) {
    let raf, L = null, born = [], mx = 0, my = 0, px = 0, py = 0, prev = 0; const R = SU.makeRng(77), birds = Array.from({ length: 11 }, () => ({ a: R.next() * TAU, r: R.range(0.02, 0.06), s: R.range(0.6, 1.3), p: R.next() * 9 })), motes = Array.from({ length: 70 }, () => ({ x: R.next(), y: R.next(), s: R.range(0.5, 1), p: R.next() * 9 }));
    const mv = e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }; root.addEventListener('pointermove', mv);
    const draw = now => {
      if (!alive()) { cancelAnimationFrame(raf); root.removeEventListener('pointermove', mv); L = null; return; }
      raf = requestAnimationFrame(draw);
      const r = cv.getBoundingClientRect(), dpr = Math.min(1.5, root.devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (W < 10 || H < 10) return;
      if (!L || L.W !== W || L.H !== H) { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } L = plan(W, H); born = []; }
      if (L.jobs.length) { L.jobs.shift()(); born.push(now); }
      const g = cv.getContext('2d'), calm = P.calm(), t = calm ? 8 : now / 1000, dt = Math.min(0.05, (now - prev) / 1000); prev = now; px += ((calm ? 0 : mx) - px) * dt * 2; py += ((calm ? 0 : my) - py) * dt * 2;
      const al = i => born[i] ? clampf((now - born[i]) / 700, 0, 1) : 0, lay = (c, d, i) => { if (!c) return; g.globalAlpha = al(i); const m = 0.022 * d; g.drawImage(c, -W * m / 2 - px * W * 0.018 * d, -H * m / 2 - py * H * 0.012 * d, W * (1 + m), H * (1 + m)); g.globalAlpha = 1; };
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#0a0a20'; g.fillRect(0, 0, W, H); if (L.sky) lay(L.sky, 0, 0);
      const sx = L.sx * W, sy = L.hy * H * 0.95;
      for (let i = 0; i < 26; i++) { const x = (i * 263.7 % 1000) / 1000 * W, y = (i * 97.3 % 1000) / 1000 * H * 0.3; P.glow(g, x, y, W * 0.003, '#dfe8ff', 0.35 + 0.35 * Math.sin(t * 1.7 + i * 2)); }
      const wd = (c, i) => { if (!c) return; const s = W / L.w, x = c.at[0] * W - px * W * 0.004, y = c.at[1] * H - py * H * 0.004; g.globalAlpha = al(i) * 0.96; g.drawImage(c, x - c.mid * s, y - c.mid * s, c.width * s, c.height * s); g.globalAlpha = 1; }; wd(L.xik, 1); wd(L.leo, 2);
      if (L.moon) { const s = W / L.w, a = t * 0.03 + 2.4, x = L.xik.at[0] * W + Math.cos(a) * L.xik.R * 1.75 * s, y = L.xik.at[1] * H + Math.sin(a) * L.xik.R * 0.5 * s; g.globalAlpha = al(2); g.drawImage(L.moon, x - L.moon.mid * s, y - L.moon.mid * s, L.moon.width * s, L.moon.height * s); g.globalAlpha = 1; }
      if (L.c1) { g.globalAlpha = al(3); P.drift(g, L.c1, 0, H * (L.hy - 0.42), Math.max(W, H * (L.tall ? 0.8 : 1.4)) * 1.15, H * 0.36, t * W * 0.004 + W * 0.2); }
      if (L.c2) { g.globalAlpha = al(4) * 0.92; P.drift(g, L.c2, 0, H * (L.hy - 0.2), Math.max(W, H * 1.2) * 1.05, H * 0.17, t * W * 0.007); } g.globalAlpha = 1;
      { const q = L.tall ? W * 1.1 : H; P.glow(g, sx, sy, q * 0.36, '#ffc878', 0.42 * al(0)); P.glow(g, sx, sy, q * 0.075, '#fff6dc', 0.85 * al(0)); }
      if (L.far) lay(L.far, 0.5, 5);
      if (al(7) > 0 && L.mist) { g.save(); const i = 7; g.globalAlpha = al(i); if (al(i) > 0.98 || true) { const e = worm(g, L, W, H, t, calm); /* dust boiling where it breaks the ground */ const pf = P.puff('#d8a890'); for (let k = 0; k < 16; k++) { const q = (t * 0.12 + k / 16) % 1, x = e.x + (k % 2 ? 1 : -1) * (k * 7 % 16) / 16 * e.w * (0.8 + q), s = e.w * (0.6 + q * 1.5); g.globalAlpha = al(i) * Math.sin(q * Math.PI) * 0.5; g.drawImage(pf, x - s / 2, e.y - q * e.w * 0.9 - s * 0.45, s, s * 0.8); } } g.restore(); }
      if (L.mist) { g.globalAlpha = al(6) * 0.62; P.drift(g, L.mist, 0, H * (L.hy + 0.055), Math.max(W, H) * 1.3, H * 0.16, t * W * 0.011); g.globalAlpha = al(6) * 0.5; P.drift(g, L.mist, 0, H * (L.hy + 0.17), Math.max(W, H) * 1.7, H * 0.24, -t * W * 0.008 + 300); g.globalAlpha = 1; }
      /* riders on the wind */
      if (L.fore) { const f = rider(L); [[0, 0.3, 0.055, 0.021], [0.46, 0.38, 0.034, 0.016], [0.52, 0.355, 0.03, 0.016]].forEach(([o, y, s, v], i) => { const q = ((t * v + o) % 1.3) - 0.15, x = (1 - q) * W, yy = (y + Math.sin(t * 0.5 + i * 2) * 0.012) * H, sz = s * (L.tall ? W * 1.3 : H) / 150 * 1.6; g.save(); g.translate(x, yy); g.scale(-sz, sz); g.globalAlpha = al(8) * (0.75 + s * 4); g.drawImage(f[Math.floor(t * 9 + i * 4) % f.length], -L.rideW / 2, -L.rideH / 2); g.restore(); }); }
      g.strokeStyle = 'rgba(40,24,50,0.75)'; g.lineWidth = Math.max(1, H * 0.0018); birds.forEach(b => { const x = W * (0.5 + 0.06 * Math.sin(t * 0.05)) + Math.cos(b.a + t * 0.07 * b.s) * W * b.r * 2, y = H * (L.hy - 0.13) + Math.sin(b.a * 2 + t * 0.09) * H * b.r, s = H * 0.007 * b.s, f = Math.sin(t * 5 * b.s + b.p) * s * 0.7; g.beginPath(); g.moveTo(x - s, y - f); g.quadraticCurveTo(x - s * 0.4, y - s * 0.3, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.3, x + s, y - f); g.stroke(); });
      if (L.ray) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = al(7) * (0.34 + 0.07 * Math.sin(t * 0.3)); g.drawImage(L.ray, 0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      if (L.fore) { const m = 0.022 * 1.4, X = f => -W * m / 2 - px * W * 0.025 + f * W * (1 + m), Y = f => -H * m / 2 - py * H * 0.017 + f * H * (1 + m); g.globalAlpha = al(8);
        L.flags.forEach(([fx, fy], i) => A.flag(g, X(fx), Y(fy) + H * 0.02, H * 0.03, '#c84a4a', t + i)); g.globalAlpha = 1; lay(L.fore, 1.4, 8);
        L.lamps.forEach(([lx, ly, ph]) => P.glow(g, X(lx), Y(ly), H * 0.022, '#ffb050', al(8) * (0.55 + 0.2 * Math.sin(t * 6 + ph) * Math.sin(t * 2.3 + ph))));
        const c = hero(L, t), s = W / L.w; g.globalAlpha = al(8); g.drawImage(c, X(L.hero[0]) - c.width * s / 2, Y(L.hero[1]) - c.height * 0.94 * s, c.width * s, c.height * s); g.globalAlpha = 1; }
      motes.forEach(m => { const x = ((m.x + t * 0.006 * m.s + Math.sin(t * 0.4 + m.p) * 0.01) % 1) * W, y = ((m.y - t * 0.008 * m.s) % 1 + 1) % 1 * H * 0.6 + H * 0.4; P.glow(g, x, y, H * 0.004 * (0.5 + m.s), '#ffdf9a', 0.3 + 0.3 * Math.sin(t * 1.3 + m.p)); });
      if (L.near) lay(L.near, 3, 8);
      if (L.vig) { g.globalAlpha = al(7); g.drawImage(L.vig, 0, 0, W, H); g.globalAlpha = 1; }
    };
    raf = requestAnimationFrame(draw);
  };
})(typeof window !== 'undefined' ? window : globalThis);

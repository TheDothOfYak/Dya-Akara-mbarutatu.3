// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   STRYX PILOT — js/sp_paint.js
   The things that fly, painted once and lit every frame. A hull is
   modelled as heights and colours (bark ridges, the hollowed deck,
   crates, the root cage that holds the fire seed, the Stryx in its
   stump) and baked into pictures lit from four sides, so as the ship
   turns, the light of Pia'don's star really moves over it. Pirate
   hulls, skiffs and sky rock are made the same way. The sails are
   gold leaf on living spars and bend as the ship does. Ports are
   painted house by house, by day and by lamplight.
   ============================================================ */
(function () {
  'use strict';
  const SP = window.SP, FX = window.FX;
  const P = SP.paint = {};
  const TAU = Math.PI * 2;
  const SUNA = Math.atan2(-0.55, -0.62);                 // where the light comes from
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const col3 = h => FX.hex(h).map(v => v / 255);
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  /* ================= a thing with heights, lit from four sides ================= */
  /* fn(x, y, o) sets o.a (cover), o.h (height), o.c (colour), o.g (gloss) at a point in the thing's own units */
  function relief(x0, y0, x1, y1, K, fn) {
    const w = Math.ceil((x1 - x0) * K), h = Math.ceil((y1 - y0) * K), n = w * h;
    const A = new Float32Array(n), Hh = new Float32Array(n), C = new Float32Array(n * 3), G = new Float32Array(n), o = { a: 0, h: 0, c: [0, 0, 0], g: 0 };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i; o.a = 0; o.h = 0; o.g = 0; fn(x0 + (i + 0.5) / K, y0 + (j + 0.5) / K, o);
      if (o.a <= 0) continue; A[k] = Math.min(1, o.a); Hh[k] = o.h; G[k] = o.g; C[k * 3] = o.c[0]; C[k * 3 + 1] = o.c[1]; C[k * 3 + 2] = o.c[2];
    }
    const cv = [0, 1, 2, 3, 4].map(() => FX.canvas(w, h)), cx = cv.map(c => c.getContext('2d')), im = cx.map(c => c.createImageData(w, h));
    const Z = 0.62, XY = Math.sqrt(1 - Z * Z);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i; if (!A[k]) continue;
      const l = i > 0 && A[k - 1] ? Hh[k - 1] : Hh[k] - 1.2, r = i < w - 1 && A[k + 1] ? Hh[k + 1] : Hh[k] - 1.2, u = j > 0 && A[k - w] ? Hh[k - w] : Hh[k] - 1.2, d = j < h - 1 && A[k + w] ? Hh[k + w] : Hh[k] - 1.2;
      let nx = (l - r) * K / 2, ny = (u - d) * K / 2; const q = 1 / Math.sqrt(nx * nx + ny * ny + 1); nx *= q; ny *= q; const nz = q;
      /* how shut in this point is: hollows are dark */
      let oc = 0; for (let t = 1; t <= 3; t++) { const s = t * 3; oc += Math.max(0, (i >= s ? Hh[k - s] : 0) - Hh[k]) + Math.max(0, (i < w - s ? Hh[k + s] : 0) - Hh[k]) + Math.max(0, (j >= s ? Hh[k - s * w] : 0) - Hh[k]) + Math.max(0, (j < h - s ? Hh[k + s * w] : 0) - Hh[k]); }
      const ao = 1 / (1 + oc * 0.09), p = k * 4, cr = C[k * 3], cg = C[k * 3 + 1], cb = C[k * 3 + 2], al = A[k] * 255;
      const am = (0.30 + 0.14 * nz) * ao; im[0].data[p] = cr * am * 0.86 * 255; im[0].data[p + 1] = cg * am * 0.94 * 255; im[0].data[p + 2] = cb * am * 1.24 * 255 + 4; im[0].data[p + 3] = al;
      for (let q2 = 0; q2 < 4; q2++) {
        const lx = q2 === 0 ? XY : q2 === 2 ? -XY : 0, ly = q2 === 1 ? XY : q2 === 3 ? -XY : 0; const nl = Math.max(0, nx * lx + ny * ly + nz * Z), hz = Math.max(0, nx * lx * 0.55 + ny * ly * 0.55 + nz * 0.90), sp = Math.pow(hz, 26) * G[k];
        const li = nl * (0.45 + 0.55 * ao) * 1.18; const D = im[1 + q2].data; D[p] = (cr * li * 1.06 + sp) * 255; D[p + 1] = (cg * li * 0.97 + sp * 0.92) * 255; D[p + 2] = (cb * li * 0.86 + sp * 0.8) * 255; D[p + 3] = al;
      }
    }
    cx.forEach((c, i) => c.putImageData(im[i], 0, 0));
    return { cv, x0, y0, w: x1 - x0, h: y1 - y0 };
  }
  /* put it down, in its own frame (already turned by ang), with the light coming from the star; sun 0..1 */
  function lit(ctx, R, ang, sun, alpha) {
    const a0 = alpha == null ? 1 : alpha; ctx.globalAlpha = a0; ctx.drawImage(R.cv[0], R.x0, R.y0, R.w, R.h);
    if (sun > 0.02) {
      const la = SUNA - ang, op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const c = Math.cos(la - i * Math.PI / 2); if (c <= 0.05) continue; ctx.globalAlpha = Math.min(1, c * c * sun * a0); ctx.drawImage(R.cv[1 + i], R.x0, R.y0, R.w, R.h); }
      ctx.globalCompositeOperation = op;
    }
    ctx.globalAlpha = 1;
  }

  /* ================= hulls ================= */
  function curve(pts) { return (x, y) => { let bd = 1e9, bt = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], q = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - a[0] - dx * q, y - a[1] - dy * q); if (d < bd) { bd = d; bt = (i + q) / (pts.length - 1); } } return [bd, bt]; }; }
  const quad = FX.quad;
  /* o: { seed, W (half width), bark, barkHi, deck, moss, stump, load, spikes, bands, leaves } */
  function hullFn(o) {
    const n = FX.noise(o.seed), bark = col3(o.bark), hi = col3(o.barkHi), deck = col3(o.deck), moss = col3(o.moss || '#4f7a34'), stone = col3('#a39c8d');
    const roots = [];
    [-1, 1].forEach(sd => {
      roots.push([curve(quad(-30, sd * 11, -48, sd * 19, -61, sd * 7, 9)), 3.3, 1.6]); roots.push([curve(quad(-34, sd * 7, -52, sd * 11, -64, sd * 1.5, 9)), 2.5, 1.0]);
      roots.push([curve(quad(38, sd * 6, 54, sd * 5, 66, sd * (o.spikes ? 2 : 11), 8)), 3.4, 0.7]); if (!o.spikes) roots.push([curve(quad(60, sd * 7.5, 68, sd * 12, 62, sd * 17, 6)), 1.4, 0.5]);
    });
    roots.push([curve(quad(-36, -2, -52, -3, -60, 5, 7)), 1.9, 0.8]);
    const lv = []; for (let i = 0; i < (o.leaves || 0); i++) { const s = hash(i * 3 + o.seed) < 0.5 ? -1 : 1, x = -34 + hash(i * 7 + o.seed) * 76; lv.push([x, s * (o.W * 0.88 + hash(i) * 3), hash(i * 11) * TAU, 3 + hash(i * 5) * 3.2, 0.8 + hash(i * 17) * 0.45]); }
    const load = (o.load || []);
    return (x, y, out) => {
      const s = (x + 51) / 108; let a = 0, h = 0, c = bark, g = 0.05;
      if (s > 0 && s < 1) {
        let w = o.W * (0.74 + 0.30 * Math.sin(Math.PI * Math.min(1, s * 0.98))) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s - 0.47) / 0.535, 6)), 0.5); if (s > 0.68) w *= 1 - Math.pow((s - 0.68) / 0.32, 1.7) * 0.62;
        w += (n(x * 0.13 + 40, y > 0 ? 3.3 : 9.7) - 0.5) * 3.2; const ay = Math.abs(y);
        if (o.spikes) { const m = ((x + 100) % 15) - 7.5; w += Math.max(0, 5.5 - Math.abs(m) * 2.2) * (x > -36 && x < 32 ? 1 : 0); }
        if (w > 0.5 && ay < w + 0.5) {
          a = clamp((w - ay) * 3 + 0.4, 0, 1); const t = Math.min(1, ay / w); h = 13 * Math.sqrt(1 - t * t * 0.985);
          const wv = n.fbm(x * 0.045 + 7, y * 0.10, 3) * 6, v = Math.abs(Math.sin((y * 0.46 + wv) * 1.55)), kn = n.fbm(x * 0.16, y * 0.35 + 30, 3);
          h += (Math.pow(v, 0.6) - 0.6) * 2.0 + (kn - 0.5) * 2.2; c = mix3(bark, hi, clamp(Math.pow(v, 1.3) * 0.75 + (kn - 0.5) * 1.1, 0, 1)); if (v < 0.16) c = mix3(c, [0.05, 0.025, 0.02], 0.55);
          const ms = ss(0.56, 0.72, n.fbm(x * 0.09 + 90, y * 0.12 + 12, 3)) * (o.leaves ? 1 : 0.35); if (ms > 0) { c = mix3(c, moss, ms * 0.7); h += ms * 0.9; }
          if (o.bands) { const m = ((x + 104) % 26) - 13; if (Math.abs(m) < 1.7) { c = [0.30, 0.29, 0.34]; h += 1.3; g = 0.5; } }
          /* the hollow: a cut lip showing the rings, then the deck below */
          const q = Math.pow(Math.pow(Math.abs(x + 5) / 30, 4) + Math.pow(ay / (w * 0.68), 4), 0.25);
          if (q < 1.12) {
            if (q > 0.92) { h += 2.1; const rg = 0.5 + 0.5 * Math.sin(q * 130 + n(x * 0.3, y * 0.3) * 3); c = mix3(deck, hi, 0.25 + rg * 0.35).map(k => k * 1.12); }
            else {
              h = 3.2 + n(x * 0.5, y * 2) * 0.3; const pl = (y + 40) / 3.1, pf = pl - Math.floor(pl), jn = ((x + 90 + (Math.floor(pl) % 3) * 9) % 27); c = mix3(deck, bark, 0.18 + hash(Math.floor(pl) + Math.floor((x + 90 + (Math.floor(pl) % 3) * 9) / 27) * 7) * 0.34); c = c.map(k => k * (0.86 + n(x * 0.25, y * 3.1) * 0.3)); if (pf < 0.13 || jn < 0.5) { c = c.map(k => k * 0.35); h -= 0.7; }
              const dk = ss(0.92, 0.62, q); c = c.map(k => k * (0.45 + 0.55 * dk));
              [-24, 15].forEach(bx => { if (Math.abs(x - bx) < 1.5) { h = 8; c = mix3(hi, deck, 0.4); } });
              for (let i = 0; i < load.length; i++) {
                const b = load[i], dx = x - b[0], dy = y - b[1];
                if (b[4] === 'r') { const d = Math.hypot(dx, dy) / b[2]; if (d < 1) { h = b[3]; const e = d > 0.82; c = e ? [0.30, 0.20, 0.11] : mix3([0.55, 0.36, 0.18], [0.40, 0.25, 0.12], Math.abs(Math.sin(dx * 2.2))); if (Math.abs(d - 0.85) < 0.06) { c = [0.36, 0.36, 0.40]; g = 0.5; } } }
                else if (Math.abs(dx) < b[2] && Math.abs(dy) < b[2] * 0.82) { h = b[3]; const e = Math.abs(dx) > b[2] - 1 || Math.abs(dy) > b[2] * 0.82 - 1; c = b[4] === 'e' ? [0.95, 0.45, 0.14] : e ? [0.36, 0.23, 0.12] : mix3([0.66, 0.47, 0.25], [0.52, 0.35, 0.17], hash(Math.floor((dy + 20) / 1.6) + i * 9)); if (e) h += 0.8; if (Math.abs(dx - dy * 1.2) < 0.7 && b[4] !== 'e') c = [0.40, 0.26, 0.13]; }
              }
            }
          }
        }
      }
      for (let i = 0; i < roots.length; i++) {
        const R = roots[i], q = R[0](x, y), r = lerp(R[1], R[2], q[1]); if (q[0] < r + 0.4) { const hh = 8 + r * 1.5 * Math.sqrt(Math.max(0, 1 - Math.pow(q[0] / r, 2))) - q[1] * 2; if (hh > h || a < 0.5) { h = hh; a = Math.max(a, clamp((r - q[0]) * 3 + 0.3, 0, 1)); const v = 0.5 + 0.5 * Math.sin(q[1] * 46 + q[0] * 3); c = mix3(bark, hi, 0.25 + v * 0.45); } }
      }
      if (o.stump) {
        const dx = x - 31, d = Math.hypot(dx, y * 1.04); if (d < 12.5) { a = 1; const e = d > 11; h = e ? 13 : 12.2; const rg = 0.5 + 0.5 * Math.sin(d * 4.2 + n(x * 0.4, y * 0.4) * 2); c = e ? mix3(bark, hi, 0.6) : mix3(deck, hi, 0.2 + rg * 0.4); }
        const ex = (x - 32.5) / 11.2, ey = y / 8.2, e2 = ex * ex + ey * ey + (n(x * 0.22, y * 0.22) - 0.5) * 0.24; if (e2 < 1) { a = 1; h = 14 + 5.5 * Math.pow(1 - e2, 0.42); const v = n.fbm(x * 0.32 + 5, y * 0.32, 4); c = stone.map(k => k * (0.62 + v * 0.75)); const cr = Math.abs(n.fbm(x * 0.13 + 50, y * 0.17, 3) - 0.5); if (cr < 0.018) { c = c.map(k => k * 0.4); h -= 1; } const ms = ss(0.55, 0.7, n.fbm(x * 0.2 + 9, y * 0.2 + 77, 3)); c = mix3(c, moss, ms * 0.65); g = 0.10; }
      }
      for (let i = 0; i < lv.length; i++) { const L = lv[i], dx = x - L[0], dy = y - L[1], u = (dx * Math.cos(L[2]) + dy * Math.sin(L[2])) / L[3], v = (-dx * Math.sin(L[2]) + dy * Math.cos(L[2])) / (L[3] * 0.44); const q = u * u + v * v; if (q < 1) { a = Math.max(a, clamp((1 - q) * 6, 0, 1)); h = 15 + (1 - q) * 1.5; c = moss.map(k => k * L[4] * (Math.abs(v) < 0.14 ? 1.35 : 1)); g = 0.12; } }
      out.a = a; out.h = h; out.c = c; out.g = g;
    };
  }
  const LOADS = [[-15, -3.4, 4.6, 9.5, 'b'], [-7, 2.6, 4.2, 9, 'b'], [2, -2.8, 4.0, 10, 'r'], [9, 3, 3.6, 8.5, 'b'], [-18, 5, 3.0, 8, 'r'], [9.5, -4.6, 3.0, 9, 'r']];
  const cache = {};
  function hull(key, make) { if (!cache[key]) cache[key] = make(); return cache[key]; }
  const mine = n => hull('me' + n, () => relief(-70, -27, 74, 27, 3.2, hullFn({ seed: 41, W: 17.5, bark: '#5c2a1c', barkHi: '#a85c38', deck: '#a5794c', stump: true, leaves: 26, load: LOADS.slice(0, n) })));
  const FOE = { dusk: ['#2a2030', '#5c4a66', '#5a4a58'], smug: ['#4a3018', '#8c6236', '#8a6a42'], ghost: ['#4c5a68', '#93a8b8', '#75828e'] };
  const foe = (f, kind) => hull('foe' + f + kind, () => { const c = FOE[f] || FOE.dusk; return relief(-70, -30, 74, 30, 2.6, hullFn({ seed: f.length * 17 + kind.length * 5, W: { sloop: 14, brig: 18, cutter: 15.5, galleon: 20 }[kind] || 15, bark: c[0], barkHi: c[1], deck: c[2], moss: '#3a4a3a', spikes: f !== 'smug', bands: kind !== 'sloop', leaves: f === 'smug' ? 6 : 0, load: kind === 'galleon' ? LOADS : LOADS.slice(1, 4) })); });
  const skiffArt = () => hull('skiff', () => relief(-70, -27, 74, 27, 2, hullFn({ seed: 77, W: 13, bark: '#6a4430', barkHi: '#9a7450', deck: '#9a7a52', leaves: 4, load: LOADS.slice(0, 1) })));
  /* embers glowing along the grain (fire never harms the wood) */
  const embers = () => hull('emb', () => {
    const K = 2.4, c = FX.canvas(144 * K, 54 * K), g = c.getContext('2d'), r = SP.rng(5); g.scale(K, K); g.translate(70, 27); g.lineCap = 'round';
    for (let i = 0; i < 15; i++) { const sd = i % 2 ? 1 : -1, x0 = -40 + r() * 52, y0 = sd * (12.6 + r() * 3.2); let x = x0, y = y0; const L = 10 + r() * 20; for (let k = 0; k < 7; k++) { const nx = x + L / 7, ny = y + (r() - 0.5) * 1.7 - (x > 22 ? sd * 0.7 : 0); [[2.6, 'rgba(255,90,20,.16)'], [1.2, 'rgba(255,130,40,.6)'], [0.5, 'rgba(255,226,150,.95)']].forEach(q => { g.lineWidth = q[0]; g.strokeStyle = q[1]; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); }); x = nx; y = ny; } }
    return c;
  });

  /* ================= sails ================= */
  /* one sail as a picture: root at the bottom, tip at the top, the front of the ship to the right.
     A leading spar, four ribs fanning back from the root, and gold leaf bellied out between them */
  const RIBS = [[49, 2], [31, 5], [15, 18], [6, 37], [13, 57]];
  function sailArt(key, c0, c1, vein, ragged) {
    return hull('sail' + key, () => {
      const K = 3.4, w = 64, h = 64, c = FX.canvas(w * K, h * K), g = c.getContext('2d'), r = SP.rng(ragged ? 8 : 3), n = FX.noise(ragged ? 81 : 33); g.scale(K, K);
      const root = [37, 64], flat = /^rgba\(\d+,\d+,\d+,1\)$/.test(vein);
      const edge = () => {
        g.beginPath(); g.moveTo(44, 64); g.bezierCurveTo(57, 46, 60, 22, RIBS[0][0], RIBS[0][1]);
        for (let i = 1; i < RIBS.length; i++) { const a = RIBS[i - 1], b = RIBS[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, k = 0.20; const cx = mx + (root[0] - mx) * k, cy = my + (root[1] - my) * k;
          if (ragged) { const m = 6; for (let q = 1; q <= m; q++) { const t = q / m, u = 1 - t, x = u * u * a[0] + 2 * u * t * cx + t * t * b[0], y = u * u * a[1] + 2 * u * t * cy + t * t * b[1], jx = q < m ? (hash(i * 9 + q) - 0.4) * 5 : 0; g.lineTo(x + jx, y + jx * 0.8); } } else g.quadraticCurveTo(cx, cy, b[0], b[1]); }
        g.quadraticCurveTo(24, 58, 28, 64); g.closePath();
      };
      if (flat) { edge(); g.fillStyle = c0; g.fill(); return c; }
      g.save(); edge(); g.clip();
      const gr = g.createRadialGradient(root[0], root[1], 4, root[0], root[1], 66); gr.addColorStop(0, c0); gr.addColorStop(0.55, c1); gr.addColorStop(1, c0); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      /* leaf laid on leaf: soft patches, brighter and duller */
      const im = FX.canvas(128, 128), ig = im.getContext('2d'), d = ig.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const v = n.fbm(x * 0.045, y * 0.045, 4) + (n(x * 0.4, y * 0.4) - 0.5) * 0.12, k = (y * 128 + x) * 4, q = v > 0.5; d.data[k] = q ? 255 : 90; d.data[k + 1] = q ? 246 : 40; d.data[k + 2] = q ? 205 : 14; d.data[k + 3] = clamp(Math.abs(v - 0.5) * 620, 0, 150); } ig.putImageData(d, 0, 0); g.globalAlpha = ragged ? 0.35 : 0.55; g.drawImage(im, 0, 0, w, h); g.globalAlpha = 1;
      /* each panel bellies: light along one rib, shade against the next */
      for (let i = 1; i < RIBS.length; i++) { const a = RIBS[i - 1], b = RIBS[i], ax = a[0] - root[0], ay = a[1] - root[1], bx = b[0] - root[0], by = b[1] - root[1], mx = root[0] + (ax + bx) * 0.36, my = root[1] + (ay + by) * 0.36, dx = (bx - ax) * 0.34, dy = (by - ay) * 0.34; const q = g.createLinearGradient(mx - dx, my - dy, mx + dx, my + dy); q.addColorStop(0, 'rgba(58,20,4,.50)'); q.addColorStop(0.30, 'rgba(58,20,4,.12)'); q.addColorStop(0.62, 'rgba(255,250,214,.30)'); q.addColorStop(0.88, 'rgba(255,240,190,.10)'); q.addColorStop(1, 'rgba(58,20,4,.30)'); g.fillStyle = q; g.beginPath(); g.moveTo(root[0], root[1]); g.lineTo(root[0] + ax * 1.2, root[1] + ay * 1.2); g.lineTo(root[0] + bx * 1.2, root[1] + by * 1.2); g.closePath(); g.fill(); }
      /* seams across the panels, like the veins of a leaf */
      g.strokeStyle = vein; g.lineWidth = 0.28; for (let i = 1; i < RIBS.length; i++) { const a = RIBS[i - 1], b = RIBS[i]; for (let k = 1; k < 9; k++) { const t = k / 9, t2 = t - 0.10; g.beginPath(); g.moveTo(root[0] + (a[0] - root[0]) * t, root[1] + (a[1] - root[1]) * t); g.quadraticCurveTo(root[0] + ((a[0] + b[0]) / 2 - root[0]) * t2, root[1] + ((a[1] + b[1]) / 2 - root[1]) * t2, root[0] + (b[0] - root[0]) * t, root[1] + (b[1] - root[1]) * t); g.stroke(); } }
      if (ragged) { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(12 + r() * 36, 12 + r() * 36, 0.8 + r() * 1.8, 1.4 + r() * 2.8, r() * 3, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over'; }
      g.restore(); edge(); g.strokeStyle = ragged ? 'rgba(20,10,20,.6)' : 'rgba(255,248,205,.95)'; g.lineWidth = 0.6; g.stroke();
      /* the ribs: living wood */
      g.lineCap = 'round'; for (let i = RIBS.length - 1; i >= 0; i--) { const b = RIBS[i], bw = i ? 1.5 : 2.6, cx = i ? (root[0] + b[0]) / 2 + 1 : 58, cy = i ? (root[1] + b[1]) / 2 - 3 : 40; const L = [[bw + 0.7, ragged ? '#120a10' : '#35180c'], [bw * 0.6, ragged ? '#4a3a4a' : '#96552e'], [bw * 0.2, ragged ? 'rgba(200,180,210,.4)' : 'rgba(255,214,160,.75)']]; L.forEach((q, k) => { g.lineWidth = q[0]; g.strokeStyle = q[1]; g.beginPath(); g.moveTo(root[0] + (i ? 0 : 5) - k * 0.2, root[1]); g.quadraticCurveTo(cx - k * 0.3, cy, b[0] - k * 0.1, b[1]); g.stroke(); }); }
      return c;
    });
  }
  /* draw a sail as a few strips, so it ripples from root to tip */
  function sail(ctx, im, reach, wide, sweep, sd, ph, amp, strips) {
    ctx.save(); ctx.scale(1, -sd); ctx.rotate(-sweep); const N = strips || 6, ih = im.height, iw = im.width;
    for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, m = 1 - (t0 + t1) / 2, off = Math.sin(ph - m * 3.4) * amp * m * m - m * m * amp * 0.7, sq = 1 + Math.cos(ph - m * 3.4) * 0.07 * m; const w = wide * sq; ctx.drawImage(im, 0, ih * t0, iw, ih / N, -w * 0.5 + off * (1), -reach * (1 - t0) * 1 - 0.0, w, reach / N + 0.35); void t1; }
    ctx.restore();
  }

  /* ================= small lights and smoke, kept as pictures ================= */
  const orbs = {};
  P.orb = function (ctx, x, y, r, col, a) {
    let c = orbs[col]; if (!c) { c = orbs[col] = FX.canvas(64, 64); const g = c.getContext('2d'), q = FX.hex(col), m = 'rgba(' + q.join(',') + ','; const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, m + '1)'); k.addColorStop(0.18, m + '.66)'); k.addColorStop(0.42, m + '.24)'); k.addColorStop(0.72, m + '.055)'); k.addColorStop(1, m + '0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }
    const o = ctx.globalAlpha; ctx.globalAlpha = o * Math.min(1, a == null ? 1 : a); ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = o;
  };
  /* a puff with body: dense, lumpy, brighter where the light comes from */
  function puffArt(seed, col, dark, S, thick) {
    const n = FX.noise(seed), D = new Float32Array(S * S), c = FX.canvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), A = col3(col), B = col3(dark);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const nx = x / S * 2 - 1, ny = y / S * 2 - 1, w = n.fbm(nx * 2 + 9, ny * 2 + 4, 3) - 0.5, d = Math.hypot(nx + w * 0.5, ny * 1.12 + w * 0.4); D[y * S + x] = Math.max(0, ss(1, 0.15, d) * 1.25 + (n.fbm(nx * 3.1 + 20, ny * 3.1 + 8, 5) - 0.56) * 1.9) * ss(1, 0.78, Math.hypot(nx, ny)); }
    const st = S / 64;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, q = D[k]; if (q <= 0) continue; let sh = 0; for (let i = 1; i <= 7; i++) { const X = Math.round(x - i * 1.9 * st), Y = Math.round(y - i * 1.7 * st); if (X < 0 || Y < 0) break; sh += D[Y * S + X]; } const L = Math.exp(-sh * 0.36), c3 = mix3(B, A, clamp(L * 1.1, 0, 1)), p = k * 4; im.data[p] = c3[0] * 255; im.data[p + 1] = c3[1] * 255; im.data[p + 2] = c3[2] * 255; im.data[p + 3] = Math.min(255, (1 - Math.exp(-q * thick)) * 255); }
    g.putImageData(im, 0, 0); return c;
  }
  P.storm = i => hull('storm' + i, () => puffArt(501 + i * 7, ['#aab2d0', '#8d95ba', '#c2c8de'][i], ['#1b1f38', '#151930', '#262b48'][i], 192, 2.6));
  P.mist = i => hull('mist' + i, () => puffArt(601 + i * 5, '#e8f2ff', '#6f8cb0', 160, 0.85));
  P.smoke = i => hull('smoke' + i, () => puffArt(701 + i * 3, ['#e6dccb', '#c9c2bb', '#8a8480'][i], ['#6d6255', '#5a5450', '#2c2826'][i], 72, 1.3));
  const flameArt = () => hull('flame', () => { const c = FX.canvas(160, 64), g = c.getContext('2d'), im = g.createImageData(160, 64), n = FX.noise(9); for (let y = 0; y < 64; y++) for (let x = 0; x < 160; x++) { const t = x / 160, v = (y - 32) / 32, w = 0.78 * Math.pow(1 - t, 0.62) * (0.35 + 0.65 * ss(0, 0.13, t)) + (n.fbm(t * 5, v * 2 + 3, 3) - 0.5) * 0.30 * t, d = Math.abs(v) / Math.max(0.01, w), a = ss(1, 0.15, d) * (1 - t) * 1.15, k = (y * 160 + x) * 4, hot = a * (1.25 - t); im.data[k] = 255; im.data[k + 1] = clamp(70 + hot * 190, 0, 250); im.data[k + 2] = clamp(hot * 230 - 40, 10, 225); im.data[k + 3] = clamp(a * 255, 0, 255); } g.putImageData(im, 0, 0); return c; });

  /* ================= the Eldi ship ================= */
  const feel = {};          // how each ship is moving, so sails and vines can follow through
  function sway(id, s, now, th, brake, boost) {
    let q = feel[id]; if (!q) q = feel[id] = { t: now, ang: s.ang, roll: 0, rv: 0, sweep: 0.12, sv: 0, th: 0, ph: hash(String(id).length * 7) * 6 };
    const dt = clamp(now - q.t, 0, 0.05); q.t = now; if (dt <= 0) return q;
    const w = clamp(SP.angDiff(q.ang, s.ang) / dt, -4, 4); q.ang = s.ang;
    q.rv += ((w * 0.20 - q.roll) * 60 - q.rv * 9) * dt; q.roll = clamp(q.roll + q.rv * dt, -0.8, 0.8);
    const want = boost ? 0.62 : brake ? -0.30 : th ? 0.34 : 0.10; q.sv += ((want - q.sweep) * 70 - q.sv * 10) * dt; q.sweep += q.sv * dt; q.th += ((th ? 1 : 0) - q.th) * Math.min(1, dt * 9);
    q.ph += dt * (3.2 + q.th * 5 + (boost ? 5 : 0)); return q;
  }
  P.forget = () => Object.keys(feel).forEach(k => delete feel[k]);
  function flame(ctx, gl, q, boost, now, x) {
    const k = q.th + (boost ? 0.8 : 0); if (k < 0.03) return; const im = flameArt(); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const fl = 0.86 + 0.14 * Math.sin(now * (31 + i * 13) + i * 2) + 0.06 * Math.sin(now * 71 + i), L = (34 + i * 15) * k * fl + 8, w = (15 - i * 3.4) * (0.75 + 0.25 * k); ctx.globalAlpha = Math.min(1, [0.55, 0.75, 0.9][i] * k); ctx.save(); ctx.translate(x, Math.sin(now * 23 + i * 2) * 0.7); ctx.scale(-1, 1); ctx.drawImage(im, 0, -w, L * (i === 2 ? 0.7 : 1), w * 2); ctx.restore(); }
    ctx.restore(); P.orb(gl, x - 12, 0, 26 + 22 * k, '#ff8a2c', 0.42 * Math.min(1, k)); P.orb(gl, x - 6, 0, 14 + 5 * k, '#ffe0a0', 0.5 * Math.min(1, k));
  }
  /* s: { x, y, ang, heat, thrusting, boostT, lashT, stun }, o: { id, sun, braking, load, tint, plain } */
  P.ship = function (ctx, gl, s, S, now, o) {
    o = o || {}; const boost = s.boostT > 0, q = sway(o.id || 'me', s, now, s.thrusting, o.braking, boost), sun = o.sun == null ? 1 : o.sun, plain = !!o.plain;
    ctx.save(); gl.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang); ctx.scale(1.3, 1.3); gl.translate(s.x, s.y); gl.rotate(s.ang); gl.scale(1.3, 1.3);
    const im = sailArt('me', 'rgba(255,196,84,.97)', 'rgba(255,222,136,.86)', 'rgba(140,72,18,.55)'), open = o.braking ? 1.18 : boost ? 0.86 : 1;
    const back = { x: 0 }; void back;
    [[-17, 0.80, 1], [9, 1, 0]].forEach(([mx, k, lag]) => [-1, 1].forEach(sd => {
      const rl = 1 - sd * q.roll * 0.42, reach = 62 * k * open * clamp(rl, 0.55, 1.35), face = clamp(0.72 + 0.4 * (sd * Math.sin(SUNA - s.ang)), 0.45, 1.12);
      ctx.save(); ctx.translate(mx, sd * 9); ctx.globalAlpha = 0.95; sail(ctx, im, reach, 64 * k, q.sweep + lag * 0.10, sd, q.ph - lag * 0.8 + (sd > 0 ? 0.5 : 0), 2.6 + (o.braking ? 2.4 : 0) + q.th * 1.2, plain ? 1 : 7);
      /* the shaded side of the ship, and a world's night, dim the leaf */
      const dk = 1 - face * (0.25 + 0.75 * sun); if (dk > 0.04) { const sh = sailArt('sh', 'rgba(26,8,30,1)', 'rgba(26,8,30,1)', 'rgba(26,8,30,1)'); ctx.globalAlpha = clamp(dk * 0.80, 0, 0.75); sail(ctx, sh, reach, 64 * k, q.sweep + lag * 0.10, sd, q.ph - lag * 0.8 + (sd > 0 ? 0.5 : 0), 2.6 + (o.braking ? 2.4 : 0) + q.th * 1.2, plain ? 1 : 7); }
      ctx.restore();
      if (!plain) { gl.save(); gl.translate(mx, sd * 9); gl.globalAlpha = 0.10 * sun * face; sail(gl, im, reach, 64 * k, q.sweep + lag * 0.10, sd, q.ph, 2.6, 1); gl.restore(); }
    }));
    flame(ctx, gl, q, boost, now, -55);
    /* the fire seed, alive in its cage of roots */
    const heat = clamp(s.heat / (S.heatMax || 1), 0, 1), pulse = 0.5 + 0.5 * Math.sin(now * (2.2 + q.th * 5)), glow = 0.30 + heat * 0.70;
    const sg = ctx.createRadialGradient(-50, -1.5, 0.5, -49, 0, 11.5); sg.addColorStop(0, heat > 0.04 ? '#fffbe0' : '#8a6a5a'); sg.addColorStop(0.35, heat > 0.04 ? '#ffc04c' : '#5a4238'); sg.addColorStop(0.75, heat > 0.04 ? '#e85a14' : '#3a2822'); sg.addColorStop(1, 'rgba(90,16,4,.9)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(-50, 0, 11, 8.4 + pulse * 0.6, 0, 0, TAU); ctx.fill();
    P.orb(gl, -50, 0, 21 + heat * 9 + pulse * 3, '#ff8a30', glow * (0.40 + pulse * 0.14)); ctx.globalCompositeOperation = 'lighter'; P.orb(ctx, -50, 0, 30, '#ff7a26', glow * 0.34); ctx.globalCompositeOperation = 'source-over';
    lit(ctx, o.art || mine(clamp(o.load || 0, 0, LOADS.length)), s.ang, sun * 0.98);
    /* warm light from the seed on the wood round it, embers along the grain */
    ctx.globalCompositeOperation = 'lighter'; const e = embers(); ctx.globalAlpha = glow * (0.44 + 0.30 * pulse); ctx.drawImage(e, -70, -27, 144, 54); ctx.globalAlpha = 1; P.orb(ctx, -40, 0, 34, '#ff7a28', glow * 0.26); ctx.globalCompositeOperation = 'source-over';
    gl.globalAlpha = glow * (0.18 + 0.12 * pulse); gl.drawImage(e, -70, -27, 144, 54); gl.globalAlpha = 1;
    if (o.tint) { ctx.fillStyle = o.tint; ctx.strokeStyle = 'rgba(20,10,6,.8)'; ctx.lineWidth = 1; const f1 = Math.sin(now * 7) * 2; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(-14, -5 + f1, -26, -2 + f1); ctx.lineTo(-22, 2 + f1); ctx.lineTo(-26, 6 + f1); ctx.quadraticCurveTo(-14, 6 - f1, -4, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (!plain) {
      /* the crew at work on the deck */
      for (let i = 0; i < 2; i++) { const wx = -10 + i * 15 + Math.sin(now * (0.5 + i * 0.2) + i * 3) * 6, wy = Math.sin(now * 0.9 + i * 2) * 4; ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(wx + 0.8, wy + 0.9, 2.5, 2.1, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ['#7a5a34', '#5d7a3c'][i]; ctx.beginPath(); ctx.ellipse(wx, wy, 2.4, 2, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ['#c79a68', '#b98a5a'][i]; ctx.beginPath(); ctx.arc(wx + 0.3, wy, 1.3, 0, TAU); ctx.fill(); }
      /* a lantern at the bow, and one by the seed */
      [[45, 0, '#ffd890'], [-33, 0, '#ffb860']].forEach((L, i) => { const fl = 0.85 + 0.15 * Math.sin(now * 9 + i * 3); ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(L[0], L[1], 1.3, 0, TAU); ctx.fill(); P.orb(gl, L[0], L[1], 15, L[2], (0.30 + 0.45 * (1 - sun)) * fl); });
    }
    /* your vines: they trail when you turn, and reach out wide when they lash */
    const lk = s.lashT > 0 ? Math.sin((1 - s.lashT / 0.35) * Math.PI) : 0, R2 = (S.lash || 100) / 1.3, nv = lk > 0 ? 9 : plain ? 4 : 7;
    for (let i = 0; i < nv; i++) {
      const a = i / nv * TAU + 0.3 + (lk > 0 ? now * 2.2 : Math.sin(now * 0.7 + i * 1.9) * 0.22), len = lk > 0 ? lerp(17, R2, lk) : 15 + hash(i) * 6; let ex = 32 + Math.cos(a) * len, ey = Math.sin(a) * len * (lk > 0 ? 1 : 0.95); if (!lk) { ex -= q.th * 6 + 1; ey -= q.roll * 11; }
      const wob = lk > 0 ? len * 0.22 : 5, pts = FX.quad(32 + Math.cos(a) * 5, Math.sin(a) * 4, (32 + ex) / 2 + Math.sin(now * 3 + i * 1.7) * wob - Math.sin(a) * wob * 0.6, ey / 2 + Math.cos(now * 3 + i) * wob * 0.7, ex, ey, lk > 0 ? 14 : 8);
      ctx.fillStyle = 'rgba(8,16,6,.45)'; FX.ribbon(ctx, pts.map(p => [p[0] + 0.7, p[1] + 1]), 3.7, 1); ctx.fillStyle = FX.mix('#1c2c14', i % 2 ? '#4d8034' : '#74a546', 0.35 + 0.65 * sun); FX.ribbon(ctx, pts, 3.1, 0.7);
      const nl = lk > 0 ? 6 : 2; for (let k = 1; k <= nl; k++) { const p = pts[Math.min(pts.length - 1, Math.round(k / nl * (pts.length - 1)))]; FX.leaf(ctx, p[0], p[1], a + (k % 2 ? 0.8 : -0.8) + Math.sin(now * 2.4 + i + k) * 0.2, 5 + lk * 4, FX.mix('#20301a', k % 2 ? '#7fb24e' : '#5c9240', 0.35 + 0.65 * sun)); }
      if (lk > 0) { gl.fillStyle = 'rgba(180,255,140,' + 0.5 * lk + ')'; FX.ribbon(gl, pts, 3.4, 0.8); }
    }
    if (s.stun > 0) for (let i = 0; i < 4; i++) { const a = now * 6 + i * 1.57; P.orb(ctx, 32 + Math.cos(a) * 17, Math.sin(a) * 9 - 20, 4, '#fff0a0', 0.9); }
    ctx.restore(); gl.restore();
  };

  /* ================= pirates ================= */
  P.pirate = function (ctx, gl, p, now, sun) {
    const F = SP.FACTIONS[p.faction] || SP.FACTIONS.dusk, sc = 1.25 * ({ sloop: 1, brig: 1.2, cutter: 1.1, galleon: 1.5 }[p.kind] || 1), struck = p.state === 'struck', gh = p.faction === 'ghost', v = Math.hypot(p.vx, p.vy);
    const s = { ang: p.ang }, q = sway('p' + p.id, s, now, v > 120 && !struck, false, false), al = p.phase ? 0.26 + Math.sin(now * 20) * 0.07 : gh ? 0.82 : 1;
    ctx.save(); gl.save(); ctx.translate(p.x, p.y); gl.translate(p.x, p.y); const an = p.ang + (struck ? Math.sin(now * 0.8) * 0.15 : 0); ctx.rotate(an); gl.rotate(an); ctx.scale(sc, sc); gl.scale(sc, sc);
    const key = p.faction + 'x', c0 = FX.rgba(FX.shade(F.sail, gh ? 0.1 : -0.1), 0.96), im = sailArt(key, c0, FX.rgba(FX.shade(F.sail, 0.28), 0.85), 'rgba(10,4,12,.5)', true);
    if (!struck) {
      const sails = p.kind === 'galleon' ? [[-28, 0.72], [-8, 0.95], [14, 1]] : p.kind === 'sloop' ? [[2, 0.95]] : [[-16, 0.82], [11, 1]];
      sails.forEach(([mx, k], i) => [-1, 1].forEach(sd => { ctx.save(); ctx.translate(mx, sd * 9); ctx.globalAlpha = al * 0.97; const rl = clamp(1 - sd * q.roll * 0.4, 0.55, 1.35); sail(ctx, im, 56 * k * rl, 56 * k, q.sweep + i * 0.05, sd, q.ph * 1.2 - i, 3.4, 5); const dk = 1 - clamp(0.72 + 0.4 * (sd * Math.sin(SUNA - an)), 0.4, 1.1) * (0.3 + 0.7 * sun); if (dk > 0.05) { ctx.globalAlpha = al * clamp(dk * 0.7, 0, 0.7); sail(ctx, sailArt('shx', 'rgba(8,4,16,1)', 'rgba(8,4,16,1)', 'rgba(8,4,16,1)', true), 56 * k * rl, 56 * k, q.sweep + i * 0.05, sd, q.ph * 1.2 - i, 3.4, 5); } ctx.restore(); }));
    }
    const ec = gh ? '#8fd4ff' : p.faction === 'smug' ? '#ffb050' : '#b070ff'; P.orb(ctx, -50, 0, 16, ec, 0.9 * al); P.orb(gl, -50, 0, 24, ec, (0.35 + q.th * 0.35) * al * (struck ? 0.3 : 1));
    lit(ctx, foe(p.faction, p.kind), an, sun * 0.95, al);
    /* lamps along her rail: red for a captain with a price on her head */
    [[40, 0], [-6, 13], [-6, -13]].forEach((L, i) => { const c = p.wanted ? '#ff4a38' : ec; P.orb(ctx, L[0], L[1], 4, c, 0.95 * al); P.orb(gl, L[0], L[1], 13, c, (0.45 + 0.2 * Math.sin(now * 5 + i * 2)) * al * (struck ? 0.4 : 1)); });
    if (struck) { const f1 = Math.sin(now * 6) * 3; ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke(); ctx.fillStyle = '#f2eee0'; ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(10, -38 + f1, 22, -32 + f1); ctx.lineTo(20, -20 + f1); ctx.quadraticCurveTo(10, -24 - f1, 0, -20); ctx.fill(); }
    else if (p.wanted) { const f1 = Math.sin(now * 7) * 3; ctx.fillStyle = '#e0342c'; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.quadraticCurveTo(-34, -4 + f1, -52, -1 + f1); ctx.lineTo(-44, 3 + f1); ctx.lineTo(-54, 8 + f1); ctx.quadraticCurveTo(-36, 7 - f1, -22, 5); ctx.fill(); }
    ctx.restore(); gl.restore();
    if (F.knives && !p.phase && !struck) P.orb(gl, p.x + Math.cos(p.ang) * 78 * sc / 1.25, p.y + Math.sin(p.ang) * 78 * sc / 1.25, 26, '#a080ff', 0.35 + 0.25 * Math.sin(now * 8));
    return sc;
  };
  P.bow = 45;
  P.warm = function (f) { mine(0); embers(); flameArt(); sailArt('me', 'rgba(255,196,84,.97)', 'rgba(255,222,136,.86)', 'rgba(140,72,18,.55)'); if (f) { f.pirates.forEach(p => foe(p.faction, p.kind)); mine(clamp(f.cargo || 0, 0, LOADS.length)); } };
  P.mine = mine; P.sailArt = sailArt; P.sail = sail;

  /* ================= sky rock ================= */
  P.rock = function (ctx, k, sun) {
    const v = Math.floor(k.seed * 6) % 6, R = hull('rock' + v, () => {
      const n = FX.noise(300 + v * 9), r = SP.rng(300 + v), cr = []; for (let i = 0; i < 7; i++) cr.push([r() * 1.4 - 0.7, r() * 1.4 - 0.7, 0.10 + r() * 0.22]); const c0 = col3(['#8a8078', '#7d7a86', '#93806a'][v % 3]), c1 = col3(['#4a4240', '#3f3d4a', '#54453a'][v % 3]);
      return relief(-1.15, -1.15, 1.15, 1.15, 66, (x, y, o) => { const a = Math.atan2(y, x), e = 0.72 + n.fbm(Math.cos(a) * 1.3 + 9, Math.sin(a) * 1.3 + 5, 3) * 0.52, d = Math.hypot(x, y) / e; if (d >= 1) return; o.a = clamp((1 - d) * 60, 0, 1); const m = n.fbm(x * 2.4 + 4, y * 2.4 + 7, 5), rd = Math.abs(n.fbm(x * 1.8 + 40, y * 1.8, 4) - 0.5); let h = Math.sqrt(1 - d * d * 0.97) * 0.86 + (m - 0.5) * 0.5 - ss(0.07, 0, rd) * 0.10; for (let i = 0; i < cr.length; i++) { const q = Math.hypot(x - cr[i][0], y - cr[i][1]) / cr[i][2]; if (q < 1.4) h += q < 1 ? (q * q - 1) * cr[i][2] * 0.8 : Math.max(0, 1.4 - q) * cr[i][2] * 0.5; } o.h = h; const g = n.fbm(x * 9, y * 9, 3); o.c = mix3(c1, c0, clamp(m * 1.3 - 0.1 + (g - 0.5) * 0.8, 0, 1)); });
    });
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.spin); ctx.scale(k.r * 1.08, k.r * 1.08); lit(ctx, R, k.spin, sun); ctx.restore();
  };

  /* ================= folk adrift, and Tyndael ================= */
  P.skiff = function (ctx, gl, k, now, sun) {
    const bob = Math.sin(k.ph * 1.3) * 6, rot = Math.sin(k.ph * 0.7) * 0.25; ctx.save(); ctx.translate(k.x, k.y + bob); ctx.rotate(rot); ctx.scale(0.62, 0.62); const tr = sailArt('sk', 'rgba(196,176,140,.9)', 'rgba(160,140,110,.75)', 'rgba(70,50,30,.5)', true); ctx.save(); ctx.translate(0, -8); sail(ctx, tr, 40, 42, 0.5, -1, now * 1.4, 4, 5); ctx.restore(); lit(ctx, skiffArt(), rot, sun); ctx.restore();
    for (let i = 0; i < 2; i++) { const fx = k.x - 12 + i * 13, fy = k.y + bob - 5, wv = Math.sin(now * 8 + i); ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx + 1, fy - 5); ctx.lineTo(fx + 6 + wv * 2, fy - 14); ctx.moveTo(fx - 1, fy - 5); ctx.lineTo(fx - 6 - wv * 2, fy - 13); ctx.stroke(); ctx.fillStyle = ['#6d7f3a', '#7a4a34'][i]; ctx.beginPath(); ctx.ellipse(fx, fy - 2, 3.6, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#c79a68'; ctx.beginPath(); ctx.arc(fx, fy - 9, 3.2, 0, TAU); ctx.fill(); ctx.fillStyle = ['#5a3c1e', '#8a6a3a'][i]; ctx.beginPath(); ctx.ellipse(fx, fy - 10.6, 4.2, 2.2, 0, Math.PI, TAU); ctx.fill(); }
    const on = Math.sin(now * 5) > 0; P.orb(gl, k.x + 26, k.y + bob - 6, on ? 58 : 20, '#ff5a4a', on ? 1 : 0.35); P.orb(ctx, k.x + 26, k.y + bob - 6, 7, on ? '#ffb0a0' : '#8a2a22', 1); return bob;
  };
  P.tyndael = function (ctx, gl, t, i, now) {
    const a = Math.atan2(t.vy, t.vx), fl = Math.sin(now * 26 + i * 1.7); P.orb(gl, t.x, t.y, 30, '#ff8a28', 0.75);
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85; ctx.save(); ctx.scale(-1, 1); ctx.drawImage(flameArt(), -2, -8, 44 + Math.sin(now * 40 + i) * 7, 16); ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    [-1, 1].forEach(sd => { const sp = sd * (15 + fl * 8); const g = ctx.createLinearGradient(0, 0, -6, sp); g.addColorStop(0, '#ffe08a'); g.addColorStop(0.5, '#ff8a24'); g.addColorStop(1, 'rgba(190,30,10,.55)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(6, sd * 2); ctx.quadraticCurveTo(5, sp * 0.8, -4, sp * 1.12); ctx.quadraticCurveTo(-5, sp * 0.74, -10, sp * 0.82); ctx.quadraticCurveTo(-8, sp * 0.42, -13, sp * 0.40); ctx.quadraticCurveTo(-8, sd * 3, -6, sd * 1.5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,240,180,.7)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(5, sd * 2); ctx.quadraticCurveTo(4, sp * 0.8, -4, sp * 1.1); ctx.stroke(); });
    ctx.fillStyle = '#8a2a10'; ctx.beginPath(); ctx.moveTo(15, 0); ctx.quadraticCurveTo(8, -5, -4, -3); ctx.quadraticCurveTo(-14, -1.5, -20, 0); ctx.quadraticCurveTo(-14, 1.5, -4, 3); ctx.quadraticCurveTo(8, 5, 15, 0); ctx.fill(); ctx.fillStyle = '#ffd070'; ctx.beginPath(); ctx.ellipse(2, 0, 6, 1.8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(9, -1.8, 1.1, 0, TAU); ctx.arc(9, 1.8, 1.1, 0, TAU); ctx.fill(); ctx.restore();
  };

  /* ================= ports ================= */
  /* every port has its own look. walls, roofs, how tall, how many, and what stands among the houses */
  const T = P.TOWNS = {
    rakar: { wall: ['#8d8778', '#a09886', '#79745f'], roof: ['#3f5a3c', '#4d6a45'], tall: 1.25, stone: 1, trees: 'leaf', extra: ['stones', 'tower'], flag: '#d8b04a' },
    beuhk: { wall: ['#a88a5e', '#c1a674', '#8f7048'], roof: ['#9a4a2a', '#b06034', '#7d3a22'], tall: 0.8, trees: 'leaf', extra: ['mill', 'hay'], flag: '#c8603a' },
    highlands: { wall: ['#7a5a3a', '#8f6c46', '#6a4c30'], roof: ['#4a5a44', '#5a6a4a'], tall: 0.85, trees: 'pine', extra: ['tower'], flag: '#5a8a5a' },
    ashen: { wall: ['#6a655f', '#7a746c', '#5a5550'], roof: ['#3c3a3e', '#4a464a'], tall: 0.75, trees: 'dead', extra: ['stones'], flag: '#8a94a8' },
    velkinovek: { wall: ['#b59a78', '#c9b494', '#9c8262', '#8a7a6a'], roof: ['#3f7a72', '#4d8a7c', '#a4502e'], tall: 1.4, trees: 'leaf', extra: ['tower', 'dome', 'tower'], flag: '#3a7ac8' },
    fyrsti: { wall: ['#b89a72', '#a5865c', '#cbb088'], roof: ['#a4442a', '#8a3a26'], tall: 1.05, stone: 1, trees: 'leaf', extra: ['arena'], flag: '#d84a34' },
    nekh: { wall: ['#7d8794', '#929cab', '#6a7480'], roof: ['#39465e', '#46546e'], tall: 1.1, stone: 1, trees: 'pine', extra: ['tower', 'dome'], flag: '#9ab0e0' },
    sukry: { wall: ['#7a6450', '#8e765e', '#6a5644'], roof: ['#dfe9f2', '#cfdce8'], tall: 0.8, trees: 'pine', snow: 1, extra: ['hay'], flag: '#8ac8e8' },
    bolo: { wall: ['#b9bccb', '#cfd2de', '#a2a6b8'], roof: ['#6f7aa8', '#8088b4'], tall: 0.9, stone: 1, trees: null, extra: ['relic', 'dome', 'relic'], flag: '#a8b8f0' },
    dancer: { wall: ['#a08cc0', '#b8a4d4', '#8a76ac'], roof: ['#6a4c94', '#7c5ca8'], tall: 0.7, trees: null, extra: ['crystal', 'crystal'], flag: '#e0a8f0' },
    ulark: { wall: ['#6f6a5e', '#827c6e', '#5c574c'], roof: ['#4a4036', '#5a4c3e'], tall: 1.45, stone: 1, trees: 'leaf', extra: ['tower', 'tower'], flag: '#c8a03a' },
    villtur: { wall: ['#7c7a62', '#8f8c72', '#67654e'], roof: null, tall: 0.95, stone: 1, trees: 'leaf', ruin: 1, extra: ['stones'], flag: null },
    mbakarn: { wall: ['#b07a44', '#c8915a', '#966234'], roof: ['#7a2f22', '#93402a'], tall: 1.15, trees: 'leaf', extra: ['tower', 'dome'], lamps: 1, flag: '#ffcf70' },
  };
  const towns = []; const HALF = 250, UP = 230, DOWN = 60, PK = 2.4;
  function town(p, side) {
    const key = p.id + side; let t = towns.find(q => q.key === key); if (t) { towns.splice(towns.indexOf(t), 1); towns.push(t); return t; }
    t = paintTown(p, side); t.key = key; towns.push(t); if (towns.length > 6) towns.shift(); return t;
  }
  function paintTown(p, side) {
    const L = T[p.id] || T.beuhk, R = (SP.body(p.body) || { r: 900 }).r, r = SP.rng(p.id.length * 977 + p.id.charCodeAt(1) * 13);
    const w = HALF * 2 * PK, h = (UP + DOWN) * PK, day = FX.canvas(w, h), g = day.getContext('2d'), lamp = FX.canvas(w, h), q = lamp.getContext('2d');
    [g, q].forEach(c => { c.scale(PK, PK); c.translate(HALF, UP); });
    /* stand somewhere along the curve of the ground */
    const at = (u, fn) => { const a = u / R; [g, q].forEach(c => { c.save(); c.translate(R * Math.sin(a), R * (1 - Math.cos(a))); c.rotate(a); }); fn(); [g, q].forEach(c => c.restore()); };
    const lamps = []; const glow = (x, y, rad, col, a) => { const k = q.createRadialGradient(x, y, 0, x, y, rad); k.addColorStop(0, FX.rgba(col, a)); k.addColorStop(0.3, FX.rgba(col, a * 0.4)); k.addColorStop(1, FX.rgba(col, 0)); q.fillStyle = k; q.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    const shade = (x, y, ww, hh, k) => { const s = g.createLinearGradient(x, 0, x + ww, 0); const a = 'rgba(255,226,176,' + 0.26 * k + ')', b = 'rgba(14,10,34,' + 0.62 * k + ')'; s.addColorStop(side < 0 ? 0 : 1, a); s.addColorStop(0.45, 'rgba(60,40,40,' + 0.08 * k + ')'); s.addColorStop(side < 0 ? 1 : 0, b); g.fillStyle = s; g.fillRect(x, y, ww, hh); };
    const pick = a => a[Math.floor(r() * a.length)];
    function windowAt(x, y, ww, hh) { g.fillStyle = '#2a1a12'; g.fillRect(x - 0.7, y - 0.7, ww + 1.4, hh + 1.4); g.fillStyle = r() < 0.5 ? '#3d4a5a' : '#2c3442'; g.fillRect(x, y, ww, hh); g.fillStyle = 'rgba(200,225,255,.35)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + ww * 0.6, y); g.lineTo(x, y + hh * 0.7); g.fill(); g.strokeStyle = '#4a3020'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + hh); g.moveTo(x, y + hh * 0.45); g.lineTo(x + ww, y + hh * 0.45); g.stroke(); g.fillStyle = 'rgba(230,200,160,.5)'; g.fillRect(x - 1, y + hh + 0.6, ww + 2, 0.9);
      if (r() < 0.78) { const c = pick(['#ffcf7a', '#ffb858', '#ffe2a4']); q.fillStyle = c; q.fillRect(x, y, ww, hh); q.fillStyle = 'rgba(90,40,10,.55)'; q.fillRect(x + ww / 2 - 0.25, y, 0.5, hh); q.fillRect(x, y + hh * 0.45, ww, 0.5); glow(x + ww / 2, y + hh / 2, 9, '#ffa040', 0.42); } }
    /* a wall with a skin: courses of stone, or planks and beams */
    function wall(x, y, ww, hh, c, stone) {
      g.fillStyle = c; g.fillRect(x, y, ww, hh); g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip();
      if (stone) for (let j = 0; j < hh / 3.4; j++) for (let i = -1; i < ww / 6 + 1; i++) { const d = r(); g.fillStyle = d < 0.5 ? 'rgba(0,0,0,' + d * 0.34 + ')' : 'rgba(255,244,220,' + (d - 0.5) * 0.30 + ')'; g.fillRect(x + i * 6 + (j % 2) * 3 + 0.25, y + j * 3.4 + 0.25, 5.5, 2.9); }
      else { for (let i = 0; i < ww / 2.2; i++) { const d = r(); g.fillStyle = d < 0.5 ? 'rgba(0,0,0,' + d * 0.30 + ')' : 'rgba(255,235,200,' + (d - 0.5) * 0.24 + ')'; g.fillRect(x + i * 2.2, y, 2, hh); } g.fillStyle = 'rgba(52,30,16,.88)'; g.fillRect(x, y, 1.8, hh); g.fillRect(x + ww - 1.8, y, 1.8, hh); g.fillRect(x, y, ww, 1.6); if (hh > 26) { g.fillRect(x, y + hh * 0.5, ww, 1.6); g.strokeStyle = 'rgba(52,30,16,.8)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x + 1, y + hh * 0.5); g.lineTo(x + ww * 0.32, y + 1); g.moveTo(x + ww - 1, y + hh * 0.5); g.lineTo(x + ww * 0.68, y + 1); g.stroke(); } }
      const st = g.createLinearGradient(0, y + hh, 0, y + hh - 14); st.addColorStop(0, 'rgba(20,14,20,.45)'); st.addColorStop(1, 'rgba(20,14,20,0)'); g.fillStyle = st; g.fillRect(x, y + hh - 14, ww, 14); g.restore(); shade(x, y, ww, hh, 1);
    }
    function roof(x, y, ww, rh, c) {
      const pth = () => { g.beginPath(); g.moveTo(x - 3.6, y + 1.6); g.quadraticCurveTo(x + ww * 0.30, y - rh * 0.42, x + ww / 2, y - rh); g.quadraticCurveTo(x + ww * 0.70, y - rh * 0.42, x + ww + 3.6, y + 1.6); g.closePath(); }; g.fillStyle = 'rgba(16,8,16,.5)'; g.fillRect(x, y, ww, 2.6); pth(); g.fillStyle = c; g.fill(); g.save(); pth(); g.clip();
      for (let j = 0; j < rh / 2.1 + 1; j++) for (let i = -2; i < ww / 2.6 + 3; i++) { const d = r(); g.fillStyle = d < 0.55 ? 'rgba(0,0,0,' + d * 0.36 + ')' : 'rgba(255,240,215,' + (d - 0.55) * 0.42 + ')'; g.beginPath(); g.ellipse(x + i * 2.6 + (j % 2) * 1.3, y - j * 2.1 + 1.4, 1.4, 1.5, 0, 0, Math.PI); g.fill(); }
      if (L.snow) { g.fillStyle = 'rgba(244,250,255,.55)'; g.fillRect(x - 5, y - rh, ww + 10, rh * 0.75); } shade(x - 4, y - rh - 2, ww + 8, rh + 5, 1.1); g.restore(); if (L.snow) { g.fillStyle = '#f2f8ff'; for (let i = 0; i < ww / 4; i++) { g.beginPath(); g.moveTo(x - 3 + i * 4.4, y + 1); g.lineTo(x - 1.8 + i * 4.4, y + 3 + r() * 5); g.lineTo(x - 0.8 + i * 4.4, y + 1); g.fill(); } }
    }
    function tree(s, kind) {
      const c = side < 0 ? -1 : 1;
      if (kind === 'pine') { g.fillStyle = '#3a2618'; g.fillRect(-1.1, -7 * s, 2.2, 7 * s); for (let k = 0; k < 6; k++) { const y = -5 * s - k * 6.2 * s, ww = (11.5 - k * 1.7) * s; [['#142e20', 0, 1], ['#285038', c * ww * 0.18, 0.72], ['#4d7d50', c * ww * 0.36, 0.38]].forEach(z => { g.fillStyle = z[0]; g.beginPath(); g.moveTo(z[1], y - 9 * s); for (let i = 0; i <= 6; i++) { const t = i / 6 * 2 - 1; g.lineTo(z[1] + t * ww * z[2], y + (i % 2 ? 1.8 : -0.4) * s); } g.closePath(); g.fill(); }); if (L.snow) { g.fillStyle = 'rgba(240,248,255,.85)'; g.beginPath(); g.moveTo(0, y - 9 * s); g.lineTo(ww * 0.55, y - 2.6 * s); g.lineTo(-ww * 0.5, y - 3 * s); g.fill(); } } }
      else if (kind === 'dead') { g.strokeStyle = '#2c2826'; g.lineCap = 'round'; const br = (x, y, a, l, w2) => { if (l < 2.5) return; const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; g.lineWidth = w2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); br(nx, ny, a - 0.35 - r() * 0.4, l * 0.7, w2 * 0.66); br(nx, ny, a + 0.3 + r() * 0.4, l * 0.66, w2 * 0.66); }; br(0, 0, -Math.PI / 2, 12 * s, 2.6 * s); }
      else { g.fillStyle = '#4a3020'; g.beginPath(); g.moveTo(-1.8 * s, 0); g.quadraticCurveTo(-0.9 * s, -8 * s, -1 * s, -14 * s); g.lineTo(1 * s, -14 * s); g.quadraticCurveTo(1 * s, -7 * s, 2 * s, 0); g.fill(); [['#16301a', 0, 0, 1], ['#2c5a2c', c * 1.6, -1.6, 0.82], ['#4f8238', c * 3.2, -3.4, 0.56], ['#86ad52', c * 4.4, -5, 0.28]].forEach((z, zi) => { g.fillStyle = z[0]; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 9.5 * z[3]; g.beginPath(); g.ellipse((z[1] + Math.cos(a) * d) * s, (-20 + z[2] + Math.sin(a) * d * 0.8) * s, (2.9 - zi * 0.45) * s, (2.1 - zi * 0.3) * s, r() * 3, 0, TAU); g.fill(); } }); }
    }
    function lantern(x, y, c) { g.strokeStyle = '#2a1c14'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); g.fillStyle = '#3a2a1c'; g.fillRect(x - 2.1, y - 4.8, 4.2, 5.4); g.fillStyle = '#ffe6a8'; g.fillRect(x - 1.4, y - 4, 2.8, 3.8); q.fillStyle = '#fff0c0'; q.fillRect(x - 1.4, y - 4, 2.8, 3.8); glow(x, y - 2, 24, c || '#ffac4c', 0.75); }
    /* the ground they stand on: a lip of earth, roots and grass, then the houses, back row first */
    const soil = L.stone && !L.trees ? ['#74747e', '#4c4c56'] : L.snow ? ['#dfe8f0', '#7c8896'] : p.body === 'dancer' ? ['#8f7ab4', '#5a4680'] : ['#4d6a34', '#4a3424'];
    const deepc = FX.hex(soil[1]), topc = FX.hex(soil[0]); for (let u = -HALF + 4; u < HALF - 4; u += 2) at(u, () => { const e = 1 - Math.pow(Math.abs(u) / HALF, 3), d = (26 + 30 * e) * (0.8 + 0.3 * Math.sin(u * 0.05 + 2) + r() * 0.12), k = g.createLinearGradient(0, -1, 0, d); k.addColorStop(0, 'rgba(' + topc + ',' + 0.98 * Math.min(1, e * 2.4) + ')'); k.addColorStop(0.22, 'rgba(' + mix3(topc, deepc, 0.45).map(Math.round) + ',' + 0.92 * Math.min(1, e * 2.2) + ')'); k.addColorStop(0.6, 'rgba(' + mix3(topc, deepc, 0.6).map(Math.round) + ',' + 0.45 * e + ')'); k.addColorStop(1, 'rgba(' + deepc + ',0)'); g.fillStyle = k; g.fillRect(-1.3, -1, 2.6, d + 1); });
    for (let u = -HALF + 8; u < HALF - 8; u += 5) at(u, () => { const e = 1 - Math.pow(Math.abs(u) / HALF, 4), hh = (3 + r() * 3) * e; g.fillStyle = soil[1]; g.beginPath(); g.ellipse(0, 4, 5, 7 * e, 0, 0, TAU); g.fill(); g.fillStyle = soil[0]; g.beginPath(); g.ellipse(0, 1.2, 5, hh, 0, Math.PI, TAU); g.fill(); if (L.trees && !L.snow) { g.strokeStyle = side < 0 ? '#7f9f4c' : '#3f5a2c'; g.lineWidth = 0.6; for (let i = 0; i < 4; i++) { const x = -2.5 + r() * 5; g.beginPath(); g.moveTo(x, 1); g.lineTo(x + (r() - 0.5) * 2.4, -2 - r() * 4.4); g.stroke(); } } });
    if (L.extra.includes('arena')) at(0, () => { /* the World Arena, behind the pad */ for (let k = 0; k < 3; k++) for (let i = -9; i <= 9; i++) { const x = i * 13.5, y = -14 - k * 23, c = FX.shade('#b08e66', -0.12 + (i * (side < 0 ? -1 : 1)) * 0.022); g.fillStyle = c; g.fillRect(x - 7, y - 23, 14, 23.4); g.fillStyle = 'rgba(28,14,14,.82)'; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x - 4, y - 12); g.arc(x, y - 12, 4, Math.PI, TAU); g.lineTo(x + 4, y); g.fill(); g.fillStyle = 'rgba(255,230,190,.35)'; g.fillRect(x - 7, y - 23, 14, 1.3); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 7, y - 1.4, 14, 1.4); if (r() < 0.55) { q.fillStyle = 'rgba(255,170,70,.75)'; q.beginPath(); q.arc(x, y - 8, 3, Math.PI, TAU); q.fill(); glow(x, y - 7, 12, '#ff9a3c', 0.35); } } g.fillStyle = 'rgba(255,235,200,.10)'; g.fillRect(-128, -84, 256, 70); });
    const rows = [[1, 0.72, 0.40], [0, 1, 0]];
    rows.forEach(([back, sc, hz]) => {
      let u = -HALF + 26 + (back ? 14 : 0); while (u < HALF - 26) {
        const ww = (15 + r() * 13) * sc, au = Math.abs(u + ww / 2); if (!back && au < 74 + ww / 2) { u += 6; continue; } if (back && L.extra.includes('arena') && au < 130) { u += 8; continue; }
        const near = 1 - ss(110, HALF, au), hh = (22 + r() * 26 + near * 20) * L.tall * (back ? 1.15 : 1), c = pick(L.wall);
        at(u + ww / 2, () => {
          const bw = ww, x = -bw / 2, floors = Math.max(1, Math.floor(hh / 17)); if (L.ruin && r() < 0.55) { const hh2 = hh * (0.4 + r() * 0.4); wall(x, -hh2, bw, hh2 + 5, c, true); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(x - 1, -hh2 - 1); for (let i = 0; i <= 5; i++) g.lineTo(x + bw * i / 5, -hh2 + r() * hh2 * 0.4); g.lineTo(x + bw + 1, -hh2 - 1); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(60,110,40,.8)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(x + r() * bw, -r() * hh2 * 0.8, 2 + r() * 2.4, 1.6, r() * 3, 0, TAU); g.fill(); } }
          else {
            wall(x, -hh, bw, hh + 5, c, !!L.stone); if (!L.stone) { g.fillStyle = 'rgba(96,90,84,1)'; g.fillRect(x - 0.6, -5, bw + 1.2, 9); shade(x - 0.6, -5, bw + 1.2, 9, 1); }
            for (let f = 0; f < floors; f++) { const y = -hh + 5 + f * (hh - 7) / floors, cnt = bw > 20 ? 3 : 2; for (let i = 0; i < cnt; i++) if (r() < 0.86) windowAt(x + bw * (i + 0.5) / cnt - 1.9, y + 2.4, 3.8, 6); } if (!back) { g.fillStyle = '#3a2214'; g.beginPath(); g.moveTo(-3, 1); g.lineTo(-3, -7); g.arc(0, -7, 3, Math.PI, TAU); g.lineTo(3, 1); g.fill(); }
            if (L.roof) { const rh = (12 + r() * 12) * sc; if (r() < 0.6) { const cx = x + bw * (0.22 + r() * 0.5); g.fillStyle = '#5a4a44'; g.fillRect(cx, -hh - rh * 0.9, 3.4, rh * 0.8); lamps.push([u + ww / 2 + cx + 1.7, hh + rh * 0.9]); } roof(x, -hh, bw, rh, pick(L.roof)); } else { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, -hh, bw, 2); }
          }
          if (hz) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(150,170,205,' + hz * 0.8 + ')'; g.fillRect(x - 6, -hh - 32, bw + 12, hh + 40); g.globalCompositeOperation = 'source-over'; }
        }); u += ww + (back ? 1 : 2) + r() * (L.ruin ? 22 : 7);
      }
      if (back) { /* landmarks stand between the rows */
        L.extra.forEach((k, i) => { const u = (i % 2 ? 1 : -1) * (104 + i * 34 + r() * 12); at(u, () => {
          if (k === 'tower') { const hh = 96 * Math.min(1.35, L.tall) + r() * 22; wall(-8, -hh, 16, hh + 5, L.wall[0], true); wall(-10.5, -hh - 13, 21, 13.5, L.wall[1], true); for (let f = 0; f < 4; f++) windowAt(-1.8, -hh + 8 + f * hh / 4.6, 3.6, 7); windowAt(-6.5, -hh - 9.4, 3.6, 6); windowAt(2.8, -hh - 9.4, 3.6, 6); roof(-10.5, -hh - 13, 21, 34, L.roof ? L.roof[0] : '#5a5a4a'); if (L.flag) { g.strokeStyle = '#2a1c14'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, -hh - 46); g.lineTo(0, -hh - 62); g.stroke(); g.fillStyle = L.flag; g.beginPath(); g.moveTo(0, -hh - 62); g.quadraticCurveTo(7, -hh - 64, 14, -hh - 59); g.quadraticCurveTo(8, -hh - 57, 0, -hh - 55); g.fill(); } }
          if (k === 'dome') { wall(-19, -40, 38, 45, L.wall[1], true); g.fillStyle = L.roof ? L.roof[0] : '#777'; g.beginPath(); g.arc(0, -40, 20, Math.PI, TAU); g.fill(); g.save(); g.beginPath(); g.arc(0, -40, 20, Math.PI, TAU); g.clip(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 0.8; for (let j = -3; j <= 3; j++) { g.beginPath(); g.ellipse(0, -40, Math.abs(j) * 6.4, 20, 0, 0, TAU); g.stroke(); } shade(-20, -60, 40, 20, 1.2); g.restore(); g.fillStyle = '#e8c870'; g.fillRect(-1, -70, 2, 11); for (let j = 0; j < 4; j++) windowAt(-15 + j * 8.6, -30, 4, 9); }
          if (k === 'stones') for (let j = 0; j < 4; j++) { const x = -30 + j * 19, hh = 34 + r() * 30; g.fillStyle = '#7d786c'; g.beginPath(); g.moveTo(x - 7, 3); g.quadraticCurveTo(x - 8, -hh * 0.6, x - 4.5, -hh); g.quadraticCurveTo(x, -hh - 4, x + 4, -hh + 2); g.quadraticCurveTo(x + 8.5, -hh * 0.4, x + 7, 3); g.fill(); g.save(); g.clip(); for (let i = 0; i < 50; i++) { const d = r(); g.fillStyle = d < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,250,235,.10)'; g.beginPath(); g.ellipse(x - 8 + r() * 16, -r() * hh, 1 + r() * 3, 0.8 + r() * 2, r() * 3, 0, TAU); g.fill(); } g.fillStyle = 'rgba(80,120,52,.65)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(x - 7 + r() * 14, -r() * r() * hh, 2.4, 1.5, 0, 0, TAU); g.fill(); } shade(x - 8, -hh - 5, 16, hh + 8, 1.2); g.restore(); if (p.id === 'rakar') { g.strokeStyle = '#4d7a34'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 4, 0); g.bezierCurveTo(x - 9, -hh * 0.3, x + 8, -hh * 0.5, x - 2, -hh + 3); g.stroke(); } }
          if (k === 'relic') { g.fillStyle = '#c6cbe0'; g.beginPath(); g.moveTo(-6, 3); g.lineTo(-4, -58); g.lineTo(0, -66); g.lineTo(4, -58); g.lineTo(6, 3); g.fill(); shade(-6, -66, 12, 69, 1.1); g.fillStyle = '#6fd0ff'; g.fillRect(-1, -52, 2, 38); q.fillStyle = '#b4ecff'; q.fillRect(-1, -52, 2, 38); glow(0, -34, 34, '#58c0ff', 0.75); glow(0, -64, 24, '#90dcff', 0.7); }
          if (k === 'crystal') for (let j = 0; j < 6; j++) { const x = -20 + j * 8, hh = 18 + r() * 40, a = (r() - 0.5) * 0.7; g.save(); g.translate(x, 3); g.rotate(a); [['#5c4488', -4, 0], ['#a98ad8', 0, 4]].forEach(z => { g.fillStyle = z[0]; g.beginPath(); g.moveTo(z[1], 0); g.lineTo(z[1] === 0 ? 0 : -3, -hh * 0.8); g.lineTo(0, -hh); g.lineTo(z[2] || 0, -hh * 0.8); g.lineTo(z[2] || 0, 0); g.fill(); }); g.restore(); glow(x, -hh * 0.5, 16, '#d090ff', 0.35); }
          if (k === 'mill') { wall(-9, -46, 18, 51, L.wall[1], false); roof(-9, -46, 18, 17, L.roof[0]); windowAt(-1.9, -22, 3.8, 6); g.save(); g.translate(0, -48); for (let j = 0; j < 4; j++) { g.rotate(Math.PI / 2 + (j ? 0 : 0.35)); g.strokeStyle = '#3a2414'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -31); g.stroke(); g.fillStyle = 'rgba(232,216,180,.92)'; g.fillRect(0.8, -30, 6.4, 22); g.strokeStyle = 'rgba(90,60,30,.6)'; g.lineWidth = 0.5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0.8, -30 + i * 4.8); g.lineTo(7.2, -30 + i * 4.8); g.stroke(); } } g.restore(); }
          if (k === 'hay') for (let j = 0; j < 3; j++) { g.fillStyle = L.snow ? '#cfdbe6' : ['#b8923e', '#caa652', '#a6822f'][j]; g.beginPath(); g.ellipse(-14 + j * 13, 0, 9, 13 + r() * 5, 0, Math.PI, TAU); g.fill(); }
        }); });
      }
      if (L.trees) for (let i = 0; i < (back ? 11 : 9); i++) { const u = (r() * 2 - 1) * (HALF - 16); if (Math.abs(u) < 78 && !back) continue; at(u, () => tree((back ? 0.85 : 1.05) + r() * 0.55, L.trees)); }
    });
    /* the pad: a deck of heavy timber on roots, a cradle for the hull, lamps along it */
    at(0, () => {
      g.fillStyle = '#3a2618'; [-52, -26, 0, 26, 52].forEach(x => { g.beginPath(); g.moveTo(x - 4, -3); g.quadraticCurveTo(x - 3, 12, x - 9, 26); g.lineTo(x + 9, 26); g.quadraticCurveTo(x + 3, 12, x + 4, -3); g.fill(); }); g.fillStyle = '#6e4e30'; g.fillRect(-68, -7, 136, 8); for (let i = 0; i < 28; i++) { const d = r(); g.fillStyle = d < 0.5 ? 'rgba(0,0,0,' + d * 0.4 + ')' : 'rgba(255,230,190,' + (d - 0.5) * 0.4 + ')'; g.fillRect(-68 + i * 4.9, -7, 4.5, 8); } g.fillStyle = '#a58a5e'; g.fillRect(-68, -7.6, 136, 1.6); g.fillStyle = '#2c1c12'; g.fillRect(-68, 0, 136, 2); shade(-68, -7, 136, 9, 0.7);
      [-1, 1].forEach(sd => { g.strokeStyle = '#4a3020'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(sd * 40, -6); g.quadraticCurveTo(sd * 44, -26, sd * 27, -34); g.stroke(); g.strokeStyle = 'rgba(200,150,100,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sd * 39, -8); g.quadraticCurveTo(sd * 42, -25, sd * 27, -33); g.stroke(); for (let i = 0; i < 4; i++) FX.leaf(g, sd * (30 + i * 4), -32 + i * 5, sd > 0 ? -0.6 - i * 0.4 : -2.5 + i * 0.4, 7, i % 2 ? '#5f8f3a' : '#7fae4a'); lantern(sd * 64, -22); g.fillStyle = '#7a5632'; const cx = sd * 54; g.fillRect(cx - 5, -16, 10, 9); g.strokeStyle = '#3e2814'; g.lineWidth = 0.9; g.strokeRect(cx - 5, -16, 10, 9); g.beginPath(); g.moveTo(cx - 5, -16); g.lineTo(cx + 5, -7); g.stroke(); });
      /* a crane with a hanging hook */
      g.strokeStyle = '#4a3220'; g.lineWidth = 3; g.beginPath(); g.moveTo(-78, 2); g.lineTo(-78, -64); g.lineTo(-44, -78); g.moveTo(-78, -40); g.lineTo(-60, -71); g.stroke(); g.lineWidth = 0.8; g.strokeStyle = '#2a1a10'; g.beginPath(); g.moveTo(-46, -77); g.lineTo(-46, -52); g.stroke(); g.fillStyle = '#8a6a3a'; g.fillRect(-51, -52, 10, 8);
    });
    for (let i = 0; i < (L.lamps ? 14 : 6); i++) { const u = (i % 2 ? 1 : -1) * (88 + i * (L.lamps ? 11 : 26)); at(u, () => lantern(0, -17 - r() * 6, L.lamps ? '#ffbe5c' : null)); }
    const night = FX.canvas(w, h), ng = night.getContext('2d'); ng.drawImage(day, 0, 0); ng.globalCompositeOperation = 'source-atop'; ng.fillStyle = 'rgba(10,14,42,.66)'; ng.fillRect(0, 0, w, h);
    return { day, night, lamp, smokes: lamps.slice(0, 4), R };
  }
  P.port = function (ctx, gl, p, f, view, now, mark) {
    const pp = SP.portPos(p, f.bodies), a = Math.atan2(pp.ny, pp.nx), lt = clamp(Math.cos(a - SUNA) * 1.7 + 0.55, 0, 1), side = Math.sin(a - SUNA) > 0 ? -1 : 1, t = town(p, side), X = -HALF, Y = -UP, w = HALF * 2, h = UP + DOWN;
    ctx.save(); gl.save(); ctx.translate(pp.x, pp.y); ctx.rotate(a + Math.PI / 2); gl.translate(pp.x, pp.y); gl.rotate(a + Math.PI / 2);
    if (lt > 0.02) ctx.drawImage(t.day, X, Y, w, h); if (lt < 0.98) { ctx.globalAlpha = lt > 0.02 ? 1 - lt : 1; ctx.drawImage(t.night, X, Y, w, h); ctx.globalAlpha = 1; }
    const lp = 0.16 + 0.84 * ss(0.85, 0.35, lt); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = lp; ctx.drawImage(t.lamp, X, Y, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; gl.globalAlpha = lp * 0.45; gl.drawImage(t.lamp, X, Y, w, h); gl.globalAlpha = 1;
    /* chimney smoke, leaning with the air */
    if (view.z > 0.35) t.smokes.forEach((s, i) => { const ca = s[0] / t.R; for (let k = 0; k < 8; k++) { const q = (now * 0.12 + k / 8 + i * 0.37) % 1, up = s[1] + q * 58, x = t.R * Math.sin(ca) + Math.sin(ca) * up + q * q * 20 + Math.sin(now * 0.7 + i) * 3 * q, y = t.R * (1 - Math.cos(ca)) - Math.cos(ca) * up, sz = 7 + q * 30; ctx.globalAlpha = 0.30 * Math.sin(q * Math.PI) * (0.25 + 0.75 * lt); ctx.drawImage(P.smoke(0), x - sz / 2, y - sz / 2, sz, sz); } ctx.globalAlpha = 1; });
    /* lights running along the pad, calling you in */
    for (let i = -4; i <= 4; i++) { const on = 0.5 + 0.5 * Math.cos(now * 5 - Math.abs(i) * 1.1), c = mark ? '#ffd36a' : '#9fdcff'; P.orb(ctx, i * 14.5, -8, 3.2, '#ffffff', 0.5 + on * 0.5); P.orb(gl, i * 14.5, -8, 9 + on * 9, c, 0.25 + on * 0.5); }
    if (mark) { const pu = 0.5 + 0.5 * Math.sin(now * 2.4), bg = ctx.createLinearGradient(0, 0, 0, -1300); bg.addColorStop(0, 'rgba(255,214,120,' + (0.055 + pu * 0.015) + ')'); bg.addColorStop(0.4, 'rgba(255,205,100,.022)'); bg.addColorStop(1, 'rgba(255,205,100,0)'); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = bg; for (let q = 1; q <= 9; q++) { const a0 = q * 3.6, a1 = q * 11; ctx.beginPath(); ctx.moveTo(-a0, -8); ctx.lineTo(a0, -8); ctx.lineTo(a1, -1300); ctx.lineTo(-a1, -1300); ctx.closePath(); ctx.fill(); } for (let i = 0; i < 9; i++) { const q = (now * 0.13 + i / 9) % 1; P.orb(ctx, Math.sin(i * 5 + now) * (12 + q * 40), -20 - q * 900, 5, '#ffe6a0', Math.sin(q * Math.PI) * 0.8); } ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); gl.restore(); return pp;
  };
  P.townReady = p => towns.some(q => q.key.indexOf(p.id) === 0);
  P.warmTown = function (p, bodies) { const pp = SP.portPos(p, bodies); if (pp) town(p, Math.sin(Math.atan2(pp.ny, pp.nx) - SUNA) > 0 ? -1 : 1); };
})();

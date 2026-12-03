// © 2026 Isaac Flake. All Rights Reserved.
// v3s46 (3.31.0): McKay's approved boss art (copied from art-wip/bossart.js, which stays the source), loaded into the game as
// window.BOSSART so the band bosses can be drawn with it. Nothing here runs by itself: v3s47+ use it.
// 4 Brothers World V3 — new boss art, third pass.
// McKay: leaner and more sinewy, no flat edges anywhere, slower animation, and the Gravekeeper
// rebuilt as a half-buried carved temple idol (the temple-golem idea, its own look) with its lantern
// and anchor hands. Menace kept below the Leviathan. Band colours so each blends, lit on wind-up.
(function (root) {
  'use strict';

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.ctx = c.getContext('2d'); c.ctx.imageSmoothingEnabled = false; return c; };
  // (3.28) helpers are resolution-aware: a canvas whose ctx carries __res (device pixels per unit, with the ctx scaled
  // to match) is filled at its own fine pixels, so the same painter can draw at 20 pixels per block. __res 1 = as before.
  const RS = (g) => g.__res || 1;
  const px = (g, x, y, col) => { const R = RS(g); if (g.fillStyle !== col) g.fillStyle = col; g.fillRect(Math.round(x * R) / R, Math.round(y * R) / R, 1, 1); };   // 3.35: the colour is only set when it changes (faster, same pixels)
  // 3.35 (lag): the same pixels as calling px for every x in the row, filled as one span per row
  const span = (g, cx, cy, y, xs, col) => { if (!xs) return; if (g.getTransform().a !== 1) { for (let x = xs[0]; x <= xs[1]; x++) px(g, cx + x, cy + y, col); return; }   /* scaled painters (Scaldjaw) keep their exact per-pixel look */ const x0 = Math.round(cx + xs[0]), x1 = Math.round(cx + xs[1]); if (g.fillStyle !== col) g.fillStyle = col; g.fillRect(x0, Math.round(cy + y), x1 - x0 + 1, 1); };
  const rowX = (r, inside) => { let a = null, b = null; for (let x = -r; x <= r; x++) if (inside(x)) { if (a === null) a = x; b = x; } return a === null ? null : [a, b]; };
  const rect = (g, x, y, w, h, col) => { const R = RS(g); g.fillStyle = col; g.fillRect(Math.round(x * R) / R, Math.round(y * R) / R, Math.max(1, Math.round(w * R)) / R, Math.max(1, Math.round(h * R)) / R); };
  const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  const disc = (g, cx, cy, r, col) => { const R = RS(g); if (R === 1) { for (let y = -r; y <= r; y++) span(g, cx, cy, y, rowX(r, (x) => x * x + y * y <= r * r), col); return; }
    g.fillStyle = col; const rr = r * R + 0.5, X = Math.round(cx * R), Y = Math.round(cy * R); for (let y = -Math.ceil(rr); y <= Math.ceil(rr); y++) { const w = Math.floor(Math.sqrt(Math.max(0, rr * rr - y * y))); if (rr * rr - y * y >= 0) g.fillRect((X - w) / R, (Y + y) / R, (2 * w + 1) / R, 1 / R); } };
  const ell = (g, cx, cy, rx, ry, col) => { const R = RS(g); if (R === 1) { for (let y = -ry; y <= ry; y++) span(g, cx, cy, y, rowX(rx, (x) => (x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1), col); return; }
    g.fillStyle = col; const a = rx * R + 0.5, b = ry * R + 0.5, X = Math.round(cx * R), Y = Math.round(cy * R); for (let y = -Math.ceil(b); y <= Math.ceil(b); y++) { const k = 1 - (y * y) / (b * b); if (k < 0) continue; const w = Math.floor(a * Math.sqrt(k)); g.fillRect((X - w) / R, (Y + y) / R, (2 * w + 1) / R, 1 / R); } };
  const band = (g, cx, cy, r0, r1, col, a0, a1) => {
    const R = RS(g), st = 1 / R; g.fillStyle = col;
    for (let y = -r1; y <= r1; y += st) for (let x = -r1; x <= r1; x += st) {
      const d2 = x * x + y * y; if (d2 > r1 * r1 || d2 < r0 * r0) continue;
      if (a0 != null) { let a = Math.atan2(y, x); if (a < 0) a += 6.283; if (a < a0 || a > a1) continue; }
      g.fillRect(Math.round((cx + x) * R) / R, Math.round((cy + y) * R) / R, st, st);
    }
  };
  const taper = (g, pts, col) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const R = RS(g), [x0, y0, w0] = pts[i], [x1, y1, w1] = pts[i + 1], n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * R));
      for (let k = 0; k <= n; k++) { const t = k / n; if (R === 1) disc(g, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), Math.max(0, Math.round(w0 + (w1 - w0) * t)), col); else disc(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, Math.max(0, w0 + (w1 - w0) * t), col); }
    }
  };
  // hard pixels: every pixel is either fully there or not, and colours are stepped, so nothing
  // looks smoothed when the sprite is scaled up in the game
  const crisp = (c) => {
    const g = c.ctx, d = g.getImageData(0, 0, c.width, c.height), s = d.data, Q = 4;
    for (let i = 0; i < s.length; i += 4) {
      if (s[i + 3] < 110) { s[i + 3] = 0; continue; }
      s[i + 3] = 255;
      for (let k = 0; k < 3; k++) s[i + k] = Math.min(255, Math.round(s[i + k] / Q) * Q);
    }
    g.putImageData(d, 0, 0);
  };
  const outline = (c, col) => {
    crisp(c);
    const g = c.ctx, d = g.getImageData(0, 0, c.width, c.height), s = d.data, W = c.width, H = c.height;
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s[(y * W + x) * 4 + 3] > 8;
    const add = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) add.push([x, y]);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = col; add.forEach(([x, y]) => g.fillRect(x, y, 1, 1)); g.restore();   // device pixels, whatever the scale
  };
  // chunkier pixels: halve the resolution, each new pixel taking the colour most of its 2x2 block had,
  // then outline again. The sprite carries pxScale 2 so the game draws each pixel twice as big.
  const halfSize = (c, oc) => {
    const W = Math.ceil(c.width / 2), H = Math.ceil(c.height / 2), o = mk(W, H), sd = c.ctx.getImageData(0, 0, c.width, c.height).data, od = o.ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const counts = new Map(); let opaque = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = x * 2 + dx, sy = y * 2 + dy; if (sx >= c.width || sy >= c.height) continue;
        const i = (sy * c.width + sx) * 4; if (sd[i + 3] < 128) continue; opaque++;
        const key = (sd[i] << 16) | (sd[i + 1] << 8) | sd[i + 2]; counts.set(key, (counts.get(key) || 0) + 1);
      }
      if (opaque < 2) continue;
      let best = 0, bk = 0; counts.forEach((n, k) => { if (n > best || (n === best && ((k >> 16) + ((k >> 8) & 255) + (k & 255)) > ((bk >> 16) + ((bk >> 8) & 255) + (bk & 255)))) { best = n; bk = k; } });
      const j = (y * W + x) * 4; od.data[j] = bk >> 16; od.data[j + 1] = (bk >> 8) & 255; od.data[j + 2] = bk & 255; od.data[j + 3] = 255;
    }
    o.ctx.putImageData(od, 0, 0); outline(o, oc || '#07100e'); return o;
  };
  const chunky = (c) => { const o = halfSize(c); o.pxScale = 2; return o; };
  const rng = (seed) => { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
  const fleck = (g, x0, y0, w, h, cols, n, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) px(g, x0 + r() * w, y0 + r() * h, cols[Math.floor(r() * cols.length)]); };
  const scars = (g, x0, y0, w, h, dark, n, seed) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) { const x = x0 + r() * w, y = y0 + r() * h, len = 2 + r() * 5, dx = r() < 0.5 ? 1 : 0; for (let k = 0; k < len; k++) px(g, x + (dx ? k : k * 0.4), y + (dx ? k * 0.4 : k), dark); }
  };
  const mix = (a, b, t) => {
    const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const A = p(a), B = p(b);
    return '#' + [0, 1, 2].map(i => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0')).join('');
  };
  // no flat edges: every polygon edge is broken into short steps and nudged in and out. The nudges
  // come from a fixed seed, so they ride along with the shape when it moves instead of crawling.
  const jag = (pts, amt, seed, seg) => {
    const r = rng(seed), out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n = Math.max(1, Math.round(L / (seg || 4))), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
      for (let k = 0; k < n; k++) { const t = k / n, j = k === 0 ? 0 : (r() * 2 - 1) * amt; out.push([a[0] + (b[0] - a[0]) * t + nx * j, a[1] + (b[1] - a[1]) * t + ny * j]); }
    }
    return out;
  };
  const jpoly = (g, pts, col, amt, seed) => poly(g, jag(pts, amt == null ? 1.2 : amt, seed || 1, 4), col);
  // a wobble along a length, for uneven tops and bellies
  const nz = (x, s) => Math.sin(x * 0.83 + s) * 0.9 + Math.sin(x * 2.1 + s * 1.9) * 0.6 + Math.sin(x * 4.7 + s * 0.7) * 0.35;

  // =====================================================================
  // 1. GRINDMAW — Coral Caverns. A heavy armoured ram whose whole face is a
  // grinding mill of hooked teeth under an overhanging brow plate. Clean slate
  // armour (old, not battered), swept-back horns along its back, hooked digging
  // claws and a bladed tail. Blends with reef rock; the throat glows coral as it
  // winds up.
  // =====================================================================
  const GM = ['#151c22', '#1e262c', '#2e3840', '#3e4a52', '#56646a', '#78868e'];
  const GM_CORAL = ['#8a3a30', '#c8604a', '#f09070'];
  const GM_TOOTH = ['#2a1c18', '#5a4038', '#8a6a56', '#c8b09a'];

  function grindmaw(frame, o) {
    o = o || {};
    const c = mk(140, 84), g = c.ctx, f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge || 0;
    const S = o.frenzy ? ['#20161a', '#2c1e22', '#44282c', '#5e3a38', '#7c5048', '#9c6a58'] : GM;
    const coralGlow = (k) => mix(GM_CORAL[0], GM_CORAL[2], Math.max(0, Math.min(1, k)));
    const CY = 44, TIP = 10, X0 = 32, NECK = 90, FRONT = 124;
    // it swims with its tail: the back half sweeps, the tail sweeps hardest
    const cyAt = (x) => CY + 0.6 * Math.sin(t) + (x < 56 ? Math.pow((56 - x) / (56 - TIP), 1.3) * 5 * Math.sin(t - (56 - x) * 0.08) : 0);
    const topH = (x) => {
      if (x < X0) return 2 + 5 * Math.pow((x - TIP) / (X0 - TIP), 1.1);
      if (x < NECK) return 7 + 11 * Math.pow(Math.sin(Math.PI * 0.5 * (x - X0) / (NECK - X0)), 1.3) + nz(x, 1) * 0.35;
      return 18 * Math.sqrt(Math.max(0, 1 - Math.pow((x - NECK) / (FRONT - NECK), 4)));          // a blunt, rounded face
    };
    const botH = (x) => {
      if (x < X0) return 2 + 5 * Math.pow((x - TIP) / (X0 - TIP), 1.1);
      if (x < NECK) return 7 + 7.5 * Math.pow(Math.sin(Math.PI * 0.5 * (x - X0) / (NECK - X0)), 1.2) + nz(x, 4) * 0.35;
      return 14.5 * Math.sqrt(Math.max(0, 1 - Math.pow((x - NECK) / (FRONT - NECK), 4)));
    };
    // small steering fins, swept back, fluttering
    const fin = (x, side, len, col, hi, ph) => {
      const cy = cyAt(x), y = side > 0 ? cy + botH(x) - 2 : cy - topH(x) + 2, a = side > 0 ? 2.5 + Math.sin(t * 2 + ph) * 0.18 : -2.5 - Math.sin(t * 2 + ph) * 0.18;
      const tip = [x + Math.cos(a) * len, y + Math.sin(a) * len], back = [x - len * 0.7, y + side * 1.5];
      poly(g, [[x + 2, y], tip, back], col);
      taper(g, [[x + 1, y, 0.8], [tip[0], tip[1], 0.3]], hi);
    };
    fin(80, 1, 11, S[1], S[2], 1);                                   // far pectoral fin

    // --- the tail and its fan of bone blades, sweeping with the stroke ---
    const tipY = cyAt(TIP), slope = cyAt(TIP + 2) - cyAt(TIP);
    [[-1.3, 13], [-0.5, 15], [0.3, 14], [1.1, 12]].forEach(([k, L], i) => {
      const ang = Math.PI + k * 0.75 - slope * 0.25;
      taper(g, [[TIP + 1, tipY, 2.2], [TIP + 1 + Math.cos(ang) * L * 0.55, tipY + Math.sin(ang) * L * 0.55, 1.3], [TIP + 1 + Math.cos(ang) * L, tipY + Math.sin(ang) * L, 0.3]], i % 2 ? S[3] : S[4]);
      px(g, TIP + 1 + Math.cos(ang) * L, tipY + Math.sin(ang) * L, '#c8b09a');
    });

    // --- the body: clean slate, a pale plated belly ---
    for (let x = TIP; x <= FRONT; x++) {
      const cy = cyAt(x), tp = Math.round(cy - topH(x)), bt = Math.round(cy + botH(x));
      if (bt - tp < 1) continue;
      rect(g, x, tp, 1, bt - tp, S[3]); rect(g, x, tp, 1, 3, S[4]); px(g, x, tp + 3, S[5]);
      const bb = Math.round(cy + botH(x) * 0.45);
      if (x < NECK + 14 && bb < bt) rect(g, x, bb, 1, bt - bb, x % 4 === 0 ? mix(S[4], '#cfc6b6', 0.35) : mix(S[4], '#d8cfc0', 0.5));
      px(g, x, bt - 1, S[1]);
    }
    // four big overlapping armour plates over the back
    for (let k = 0; k < 4; k++) {
      const x0 = X0 + 2 + k * 16, x1 = x0 + 19, t0 = cyAt(x0) - topH(x0), t1 = cyAt(x1) - topH(x1);
      jpoly(g, [[x0, t0 + 2], [x0 + 3, t0 - 1.5], [x1, t1 - 1.5], [x1 + 1.5, t1 + 9], [x0 + 2, t0 + 11]], S[1], 0.35, 300 + k);
      jpoly(g, [[x0 + 1, t0 + 1.5], [x0 + 3.5, t0 - 1], [x1 - 0.5, t1 - 1], [x1, t1 + 7.5], [x0 + 2.5, t0 + 9.5]], S[3], 0.3, 310 + k);
      jpoly(g, [[x0 + 2, t0 + 0.5], [x0 + 4, t0 - 0.5], [x1 - 1, t1 - 0.5], [x1 - 1, t1 + 3], [x0 + 3, t0 + 4]], S[4], 0.25, 320 + k);
    }
    // swept-back horns along the back, biggest over the shoulders
    for (let k = 0; k < 6; k++) {
      const x = X0 + 6 + k * 10, top = cyAt(x) - topH(x) - 1, L = 5 + 5 * Math.sin(Math.PI * Math.min(1, (k + 0.6) / 5.4));
      taper(g, [[x + 1, top + 1, 1.8], [x - 2, top - L * 0.6, 1.1], [x - 6, top - L, 0.35]], S[3]);
      for (let j = 0; j < L * 0.5; j++) px(g, x + 1 - j * 0.6, top - j, S[5]);
      px(g, x - 6, top - L, '#c8b09a');
    }
    { const r = rng(7); for (let i = 0; i < 18; i++) { const x = X0 + 4 + r() * 58, y = cyAt(x) - topH(x) + 1 + r() * 3; px(g, x, y, r() < 0.5 ? GM_CORAL[1] : GM_CORAL[2]); } }
    fleck(g, X0, CY - 12, 70, 22, [S[4], S[2]], 40, 9);
    fin(84, 1, 12, S[2], S[4], 0);                                   // near pectoral fin
    fin(46, 1, 8, S[2], S[4], 2);                                    // a small fin under the hips

    // --- the face: a round mill set into the front of the head, ringed with armour ---
    // 3.33 (McKay): the mill turned toward the way it swims: painted round in its own picture, then squeezed to half width
    const MX0 = 117, MY0 = cyAt(116) + 1.5,   /* on the front of its face (McKay) */ R = 12, open = o.open ? 1 : 0, MILL = mk(32, 32);
    { const g = MILL.ctx, MX = 16, MY = 16;
    disc(g, MX, MY, R + 2, S[1]);
    band(g, MX, MY, R + 1, R + 2, S[4], 3.4, 5.6);
    // a deep funnel: lighter at the rim, black at the bottom of the hole
    for (let r = R; r >= 1; r--) disc(g, MX, MY, r, mix('#4a3034', '#000000', Math.pow(1 - r / R, 0.6)));
    // spiral grooves twisting down into the hole, turning with the mill
    const spin = f * 0.38 + (o.frenzy ? 0.5 : 0);
    for (let arm = 0; arm < 4; arm++) for (let r = R - 1; r > 1.5; r -= 0.5) {
      const a = spin * 1.6 + arm * 1.571 + (R - r) * 0.32;
      px(g, MX + Math.cos(a) * r, MY + Math.sin(a) * r, mix('#7a5458', '#1a0c0e', Math.pow(1 - r / R, 0.8)));
    }
    if (ch > 0.02) for (let r = 5; r >= 1; r--) disc(g, MX, MY, r, mix('#020102', coralGlow(ch), ch * (1 - r / 6)));
    // three rings of hooked teeth turning against each other, with streaks behind them
    [[R, 12, 0, 1.1], [R - 4, 8, 0.2, 0.8]].forEach(([ro, n, off, w], ring) => {
      const dir = ring % 2 ? -1 : 1, open = o.open ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const a = spin * dir + off + (i / n) * 6.283, L = (ring ? 2.2 : 3) + (i % 3 === 0 ? 0.8 : 0) + open * 0.6;
        for (let k = 1; k <= 3; k++) { const ab = a - dir * k * 0.07; px(g, MX + Math.cos(ab) * (ro - 0.5), MY + Math.sin(ab) * (ro - 0.5), mix(GM_TOOTH[1], '#2e2024', k / 3.5)); }
        const p1 = [MX + Math.cos(a + dir * 0.1) * (ro - L * 0.55), MY + Math.sin(a + dir * 0.1) * (ro - L * 0.55)], p2 = [MX + Math.cos(a + dir * 0.3) * (ro - L), MY + Math.sin(a + dir * 0.3) * (ro - L)];
        taper(g, [[MX + Math.cos(a) * ro, MY + Math.sin(a) * ro, w], [p1[0], p1[1], w * 0.6], [p2[0], p2[1], 0.2]], GM_TOOTH[1 + (i & 1)]);
        px(g, p2[0], p2[1], GM_TOOTH[3]);
      }
    });
    }
    g.drawImage(MILL, Math.round(MX0 - 8), Math.round(MY0 - 16), 16, 32);
    // the brow: an armour plate hooding the top of the mill, spikes swept back, the eye beneath
    const by = cyAt(104);
    jpoly(g, [[90, by - 15], [102, by - 19], [116, by - 17], [122, by - 12], [114, by - 11], [102, by - 12], [92, by - 9]], S[3], 0.3, 330);
    for (let x = 100; x < 118; x++) px(g, x, Math.round(by - 18.5 + Math.max(0, x - 110) * 0.3), S[5]);
    taper(g, [[110, by - 18, 1.5], [102, by - 23, 0.9], [97, by - 24, 0.3]], S[4]); taper(g, [[117, by - 16, 1.2], [110, by - 21, 0.7], [106, by - 22, 0.3]], S[4]);
    const ex = 96, ey = by - 9;
    poly(g, [[ex - 4, ey - 0.5], [ex + 4, ey + 1], [ex + 3, ey + 2.5], [ex - 4, ey + 1.8]], '#100b0e');
    rect(g, ex - 2, ey + 0.5, 4, 1, o.frenzy ? '#ffd24a' : mix('#ff4f63', '#fff0c0', ch)); px(g, ex - 1, ey + 0.5, '#ffffff');
    taper(g, [[ex - 6, ey - 3, 1.3], [ex + 5, ey - 1, 1]], S[4]);
    // gill slits behind the head, glowing coral with the throat
    for (let i = 0; i < 4; i++) { const x = 82 + i * 3.5, y = cyAt(x); rect(g, x, y - 3 + (i & 1), 1, 9, '#3a1a1c'); px(g, x, y - 3 + (i & 1), coralGlow(0.2 + ch)); }

    outline(c, '#0a0d10');
    return c;
  }

  // =====================================================================
  // 2. THE FRONDWRAITH — Kelp Grottos. A cracked mask floating free above a
  // lean, hunched mantle of kelp, pulled along by six tendrils.
  // =====================================================================
  const FW = ['#0b1310', '#141c16', '#222c24', '#2e3a30', '#3e4e40', '#54685a'];
  const FW_KELP = ['#1a3214', '#2a4a1e', '#3a6a2a', '#5a8a3a'];
  const FW_MASK = ['#32322a', '#4a4a3e', '#6a6a58', '#9a9a84', '#c4c4ae'];
  const FW_GOLD = '#ffd964';

  function frondwraith(frame, o) { return halfSize(frondwraithFull(frame, o), '#050d08'); }
  function frondwraithFull(frame, o) {
    o = o || {};
    const c = mk(440, 344), g = c.ctx, f = frame & 3, t = o.phase != null ? o.phase : f * 0.5236, ch = o.charge || 0;
    const lunge = o.open ? 1 : ch * 0.6, show = Math.max(ch, o.moving || 0);   // the neck shoots out to strike; coils show when it moves
    g.save();
    const cover = o.cover == null ? 1 : o.cover;                // 1 = fully overgrown; it thins as it is hurt
    const CX = 210, CY = 196, breathe = 0.5 - 0.5 * Math.cos(t);
    const KD = FW_KELP.map((k) => mix(k, FW[2], 0.45));
    const SW = ['#232c16', '#33401e', '#45532a', '#5a6a36'];
    const gold = (k) => mix('#8a6a20', FW_GOLD, Math.max(0, Math.min(1, k)));
    // one tangled ribbon of kelp: it winds as it goes, pinching and swelling like a blade
    const tangle = (x, y, a, L, W, curl, col, seed) => {
      const pts = []; let qx = x, qy = y, ang = a;
      for (let k = 0; k <= 10; k++) {
        const u = k / 10; pts.push([qx, qy, Math.max(0.35, W * (0.5 + 0.5 * Math.abs(Math.sin(u * 4 + seed))) * (1 - u * 0.45))]);
        ang += curl * 0.2 + Math.sin(t * 1.1 + seed + u * 3) * 0.07; qx += Math.cos(ang) * L / 10; qy += Math.sin(ang) * L / 10;
      }
      taper(g, pts, col);
      for (let k = 1; k < 10; k += 2) px(g, pts[k][0], pts[k][1], mix(col, FW_KELP[3], 0.3));
    };
    // kelp streaming off the edges of the jumble in the current, straighter when it lunges
    const CUR = -2.25;
    const stream = (x, y, ang, L, W, seed, front) => {
      const r = rng(seed), col = front ? (r() < 0.5 ? SW[2] : KD[1]) : (r() < 0.5 ? SW[1] : KD[0]), ph = r() * 6;
      const a0 = ang * 0.5 + CUR * 0.5, LL = L * (1 + ch * 0.3), wv = 0.5 * (1 - ch * 0.6), pts = [];
      let qx = x, qy = y;
      for (let k = 0; k <= 10; k++) { const u = k / 10, a2 = a0 + Math.sin(t * 1.1 + ph - u * 4) * wv * u; pts.push([qx, qy, Math.max(0.35, W * (0.55 + 0.45 * Math.abs(Math.sin(u * 5.5 + ph))) * (1 - u * 0.6))]); qx += Math.cos(a2) * LL / 10; qy += Math.sin(a2) * LL / 10; }
      taper(g, pts, col);
      for (let k = 1; k < 10; k++) px(g, pts[k][0], pts[k][1], mix(col, FW_KELP[3], 0.35));
    };
    const r = rng(900);
    // --- under it all, faintly, a coiled sea dragon: tail out at the left, a loop round, and the
    //     neck rising out of the middle to the mask. The kelp lies along its coils. ---
    const CP = [[-70, 40, 0.3], [-42, 58, 2.5], [8, 64, 6], [56, 44, 10.5], [72, 4, 15],   // 3.32 (McKay): the back third thins to a whip-thin point
                [52, -28, 15], [10, -36, 15], [-36, -26, 15],
                [-62, 4, 15], [-46, 32, 14], [-10, 32, 13], [14, 10, 12], [12 + lunge * 8, -22 - lunge * 2, 11], [2 + lunge * 18, -50 - lunge * 4, 10], [0 + lunge * 26, -64 - lunge * 6, 9]];
    // (3.30) o.unwind 0..1: when it swims it uncoils into a long serpent, the mask leading out to the right and the body
    // trailing behind in a travelling S wave; the kelp, tendrils and streams all ride along its body as it straightens
    { const uw = Math.max(0, Math.min(1, o.unwind || 0)), e = uw * uw * (3 - 2 * uw); if (e > 0) for (let i = 0; i < CP.length; i++) {
        const k = i / (CP.length - 1), tx = -205 + k * 290, ty = 40 - k * 84 + Math.sin(k * 9.4 - t * 1.4) * 26 * (1 - k * 0.55);   // longer, a deeper S
        CP[i] = [CP[i][0] + (tx - CP[i][0]) * e, CP[i][1] + (ty - CP[i][1]) * e, CP[i][2] + ((k < 1 / 3 ? 0.3 + 5.7 * Math.pow(k * 3, 1.4) : 3 + k * 9) - CP[i][2]) * e]; } }   // 3.32: the back third whips down to a sharp point
    const cr = (a, b, c2, d, u) => 0.5 * (2 * b + (-a + c2) * u + (2 * a - 5 * b + 4 * c2 - d) * u * u + (-a + 3 * b - 3 * c2 + d) * u * u * u);
    const path = [];
    for (let i = 0; i < CP.length - 1; i++) for (let k = 0; k < 8; k++) {
      const u = k / 8, p0 = CP[Math.max(0, i - 1)], p1 = CP[i], p2 = CP[i + 1], p3 = CP[Math.min(CP.length - 1, i + 2)];
      path.push([CX + cr(p0[0], p1[0], p2[0], p3[0], u), CY + cr(p0[1], p1[1], p2[1], p3[1], u), cr(p0[2], p1[2], p2[2], p3[2], u)]);
    }
    path.push([CX + CP[CP.length - 1][0], CY + CP[CP.length - 1][1], CP[CP.length - 1][2]]);
    // it writhes: waves roll along the coils, strongest in the body, steadier up the neck
    { const raw = path.map((q) => q.slice()), N = raw.length;
      for (let i = 0; i < N; i++) {
        const a2 = raw[Math.max(0, i - 1)], b2 = raw[Math.min(N - 1, i + 1)], nrm = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]) + 1.57;
        const calm = 1 - Math.max(0, (i - (N - 26)) / 26), A = (2.2 + 2.4 * Math.min(1, i / 24)) * calm * (1 + show * 0.5);
        const off = A * Math.sin(i * 0.17 - t);
        path[i][0] = raw[i][0] + Math.cos(nrm) * off; path[i][1] = raw[i][1] + Math.sin(nrm) * off;
      } }
    const tangent = (i) => { const a2 = path[Math.max(0, i - 1)], b2 = path[Math.min(path.length - 1, i + 1)]; return Math.atan2(b2[1] - a2[1], b2[0] - a2[0]); };
    const onBody = () => { let i = Math.floor(r() * (path.length - 4)); for (let k = 0; k < 6 && path[i][2] < 8 && r() > path[i][2] / 8; k++) i = Math.floor(r() * (path.length - 4));   // 3.32: little kelp on the thin tail
      const [x, y, w] = path[i], a2 = tangent(i) + 1.57, d = (r() * 2 - 1) * w * 0.9; return [x + Math.cos(a2) * d, y + Math.sin(a2) * d, tangent(i)]; };

    // far back: long kelp streaming off the coils
    for (let i = 0; i < Math.round(80 * cover); i++) { const [x, y] = onBody(), a2 = Math.atan2(y - CY, x - CX); stream(x, y, a2, 36 + r() * 36, 2.2 + r() * 2, 910 + i, false); }

    // twelve tendrils reaching out from along the coils
    const TIP = ['hook', 'blade', 'lure', 'blade', 'hook', 'blade', 'blade', 'hook', 'blade', 'lure', 'hook', 'blade'];
    const wave = (u, ph) => Math.sin(t * 1.1 + ph - u * 2.6);
    for (let i = 0; i < 12; i++) {
      const pi = Math.round(36 + (i / 11) * (path.length - 70)), [bx, by, bw] = path[pi];
      const out = Math.atan2(by - (CY + 14), bx - CX), ph = i * 0.73, L = 34 + (i * 7) % 14 + ch * 8 + (o.open ? 5 : 0), curl = (i % 2 ? -1 : 1) * 0.6, pts = [];
      for (let k = 0; k <= 8; k++) { const u = k / 8, a2 = out + curl * u + wave(u, ph) * 0.25 * u; pts.push([bx + Math.cos(out) * bw * 0.7 + Math.cos(a2) * L * u, by + Math.sin(out) * bw * 0.7 + Math.sin(a2) * L * u, Math.max(0.5, 2.8 - u * 2.2)]); }
      taper(g, pts, i % 2 ? FW[3] : FW[4]);
      for (let k = 1; k < 8; k++) if ((k + i) % 2) { const [qx, qy] = pts[k], sd = (k + i) % 4 < 2 ? -1 : 1; taper(g, [[qx, qy, 0.7], [qx + 1.5, qy + sd * 2.5, 0.3]], SW[1 + (k % 2)]); }
      const e = pts[8], d = pts[7], ang = Math.atan2(e[1] - d[1], e[0] - d[0]), kind = TIP[i];
      if (kind === 'hook') taper(g, [[e[0], e[1], 0.9], [e[0] + Math.cos(ang) * 3, e[1] + Math.sin(ang) * 3, 0.6], [e[0] + Math.cos(ang + 1.6) * 4, e[1] + Math.sin(ang + 1.6) * 4, 0.3]], FW_MASK[3]);
      else if (kind === 'blade') { const BL = 7, w = 2.4, mx = e[0] + Math.cos(ang) * BL * 0.45, my = e[1] + Math.sin(ang) * BL * 0.45; poly(g, [[e[0], e[1]], [mx + Math.cos(ang + 1.57) * w, my + Math.sin(ang + 1.57) * w], [e[0] + Math.cos(ang) * BL, e[1] + Math.sin(ang) * BL], [mx - Math.cos(ang + 1.57) * w, my - Math.sin(ang + 1.57) * w]], KD[2]); }
      else { const fl = 0.6 + 0.4 * Math.sin(t * 2 + i) + ch * 0.5; for (let rr = 5; rr > 1; rr--) ell(g, e[0], e[1], rr, rr, 'rgba(255,217,100,' + (0.05 * (5 - rr) * fl).toFixed(3) + ')'); disc(g, e[0], e[1], 1.6, gold(0.7 + ch * 0.3)); px(g, e[0], e[1] - 0.5, '#fffbe0'); }
    }

    // the serpent's body: dark coils with a crest of spines along the outside
    taper(g, path.map(([x, y, w]) => [x, y, w + Math.min(1, w)]), FW[1]);
    taper(g, path.map(([x, y, w]) => [x, y - w * 0.25, w * 0.7]), FW[2]);
    for (let i = 4; i < path.length - 6; i += 4) {
      if (path[i][2] < 4) continue; const [x, y, w] = path[i], out = Math.atan2(y - (CY + 14), x - CX), n = tangent(i) - 1.57, side = Math.cos(n - out) > 0 ? n : n + Math.PI;
      const bx = x + Math.cos(side) * w, by = y + Math.sin(side) * w, L = 4 + w * 0.3;
      poly(g, [[bx + Math.cos(tangent(i)) * 2, by + Math.sin(tangent(i)) * 2], [bx - Math.cos(tangent(i)) * 2, by - Math.sin(tangent(i)) * 2], [bx + Math.cos(side) * L - Math.cos(tangent(i)) * 2, by + Math.sin(side) * L - Math.sin(tangent(i)) * 2]], mix(FW[3], FW[5], show));
    }
    // kelp lying along the coils, so the shape shows through the tangle
    for (let i = 0; i < 190; i++) { const [x, y, a2] = onBody(); tangle(x, y, a2 + (r() - 0.5) * 1.2 + (r() < 0.5 ? Math.PI : 0), 16 + r() * 22, 2 + r() * 1.8, r() * 2 - 1, [FW[2], KD[0], SW[0], FW[3]][Math.floor(r() * 4)], i); }

    // --- the mask, the dragon's face, on the end of the neck ---
    const NE = path[path.length - 1], MCX = NE[0], MCY = NE[1] - 6 - breathe * 0.5;
    const M = (x, y) => [MCX + (x - 62) * 1.75, MCY + (y - 22) * 1.6];
    const MP = (pts) => pts.map(([x, y]) => M(x, y));
    jpoly(g, MP([[62, 0], [75, 10], [76, 26], [68, 38], [62, 44], [56, 38], [48, 26], [49, 10]]), FW_MASK[1], 1, 21);
    jpoly(g, MP([[62, 2], [73, 11], [74, 25], [66, 36], [62, 41], [58, 36], [50, 25], [51, 11]]), FW_MASK[2], 0.8, 22);
    poly(g, MP([[62, 3], [71, 12], [62, 24], [53, 12]]), FW_MASK[3]);
    for (let y = 8; y < 38; y++) { const [x, yy] = M(61.5 + nz(y, 2) * 0.4, y); px(g, x, yy, FW_MASK[0]); }
    [[54, 5, 1, 12], [70, 8, -1, 14], [58, 28, 1, 8], [66, 30, -1, 6]].forEach(([x, y, d, n]) => { for (let k = 0; k < n; k++) { const [xx, yy] = M(x + d * k * 0.5, y + k); px(g, xx, yy, FW_MASK[0]); } });
    const SLITS = [[16, 6, 1], [21.5, 4.6, 0.75], [26.5, 3.6, 0.55]];
    const eyes = (glowOnly) => SLITS.forEach(([ey, len, sc], row) => [-1, 1].forEach((sd) => {
      const [x, y] = M(62 + sd * (5 + row * 2.2), ey), L = len * 1.7, Hh = 3.4 * sc;
      if (!glowOnly) poly(g, [[x, y - Hh * 0.4], [x + sd * L, y - Hh - 1.5 * sc], [x + sd * L, y + Hh * 0.6], [x, y + Hh]], '#0a140e');
      if (row === (Math.floor(f / 3) % 3) && ch < 0.3 && !o.open) return;
      poly(g, [[x + sd, y - Hh * 0.1], [x + sd * (L - 1), y - Hh * 0.9], [x + sd * (L - 1), y + Hh * 0.1], [x + sd, y + Hh * 0.6]], mix(FW_GOLD, '#ffffff', ch * 0.7));
    }));
    eyes(false);
    for (let i = 0; i < 9; i++) { const [x, y] = M(52 + i * 2.4, 38 + Math.abs(i - 4)), h = (3 + ((i * 7) % 4)) * 1.5; poly(g, [[x, y], [x + 3, y], [x + 1.5, y + h]], FW_MASK[3]); }
    if (o.open || ch > 0.3) {
      const k = o.open ? 1 : (ch - 0.3) / 0.7;
      poly(g, MP([[62, 8], [67, 20], [62, 40], [57, 20]]), '#0a140e');
      poly(g, MP([[62, 11], [65, 20], [62, 36], [59, 20]]), mix('#6a5a20', FW_GOLD, k));
      poly(g, MP([[62, 16], [63.2, 20], [62, 31], [60.8, 20]]), mix(FW_GOLD, '#fffbe0', k));
    }
    // the kelp has pulled back off the mask: only a fringe of weed laps its edges
    const [mx0, my0] = M(47, -2), [mx1, my1] = M(77, 46);
    const onMask = (x, y) => x > mx0 - 3 && x < mx1 + 3 && y > my0 - 3 && y < my1 + 3;
    [[49, 14, 0.2, 9], [48, 24, 0.5, 8], [52, 33, 0.9, 7], [75, 15, Math.PI - 0.2, 9], [76, 25, Math.PI - 0.5, 8], [71, 34, Math.PI - 0.9, 7], [56, 3, 1.2, 6], [69, 4, Math.PI - 1.2, 6]].forEach(([mx, my, ang, L], i) => {
      const [x0, y0] = M(mx, my), sx = x0 - Math.cos(ang) * 6, sy = y0 - Math.sin(ang) * 6, pts = [];
      for (let k = 0; k <= 5; k++) { const u = k / 5, a2 = ang + Math.sin(t + i + u * 2) * 0.35; pts.push([sx + Math.cos(a2) * L * u, sy + Math.sin(a2) * L * u, Math.max(0.3, 1.8 * Math.sin(Math.PI * Math.min(1, 0.2 + u)))]); }
      taper(g, pts, KD[i % 3]);
    });
    // kelp horns, trailing back from the mask
    { const [lx, ly] = M(50, 9), [rx, ry] = M(74, 9);
      taper(g, [[lx, ly, 2.6], [lx - 16, ly - 10, 1.6], [lx - 30, ly - 10 + Math.sin(t) * 3, 0.5]], KD[1]);
      taper(g, [[rx, ry, 2.6], [rx + 16, ry - 10, 1.6], [rx + 30, ry - 10 + Math.cos(t) * 3, 0.5]], KD[1]); }

    // --- the front of the tangle: over the coils, never over the mask ---
    for (let i = 0; i < Math.round(130 * cover * (1 - 0.4 * show)); i++) {
      const [x, y, a2] = onBody(); if (onMask(x, y)) continue;
      tangle(x, y, a2 + (r() - 0.5) * 1.4 + (r() < 0.5 ? Math.PI : 0), 14 + r() * 20, 1.5 + r() * 1.4, r() * 2 - 1, [KD[1], SW[1], SW[2], KD[2], FW[4]][Math.floor(r() * 5)], 300 + i);
    }
    eyes(true);
    for (let i = 0; i < Math.round(40 * cover); i++) { const [x, y] = onBody(); if (onMask(x, y)) continue; stream(x, y, Math.atan2(y - CY, x - CX), 18 + r() * 18, 1.3 + r(), 1990 + i, true); }
    fleck(g, CX - 76, CY - 40, 152, 112, [FW[5], KD[2], SW[3]], 150, 5);

    g.restore();
    outline(c, '#050d08');
    return c;
  }

  // =====================================================================
  // 3. SCALDJAW — Scald Vents. A basalt salamander that swims the vent water:
  // a long flat body that ripples head to tail, a finned paddle tail, four short
  // legs held back as it swims, feathery gills glowing like embers, and a wide
  // flat mouth that opens onto a furnace. Black so it blends; it burns as it
  // winds up.
  // =====================================================================
  const SJ = ['#080607', '#141012', '#1e1a1c', '#2c2628', '#443a36', '#60504a'];
  const SJ_HOT = ['#3a0e08', '#6a1e10', '#e0602a', '#ff9a4a', '#ffe0a8'];

  function scaldjaw(frame, o) {
    o = o || {};
    const SC = 1.25, W = 184, H = 124, c = mk(Math.round(W * SC), Math.round(H * SC)), g = c.ctx, f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge || 0;
    g.save(); g.scale(SC, SC);
    const hot = (k) => mix(SJ_HOT[1], SJ_HOT[4], Math.max(0, Math.min(1, k)));
    const LUNGE = Math.max(0, Math.min(1, o.lunge || 0)) * 16;   // (3.28) the neck shoots out on the snap: it stretches, the head moves forward
    const CY = 66, HEAD = 134 + LUNGE, SNOUT = 162 + LUNGE, TAIL = 6, HIP = 26, NECK = 92;
    // built like a plesiosaur: the body hardly bends. The short tail sways, the barrel bobs with each
    // beat of the flippers, and the long neck carries the head up high and nods it gently.
    const lift = (x) => { const u = Math.max(0, Math.min(1, (x - (NECK - 6)) / (HEAD - (NECK - 6)))); return 28 * u * u * (3 - 2 * u); };
    const sway = (x) => x < HIP ? (1.2 + 2.5 * (HIP - x) / (HIP - TAIL)) * Math.sin((HIP - x) * 0.12 - t) : 0;
    const nodd = (x) => x > NECK ? Math.min(1, (x - NECK) / (HEAD - NECK)) * 1.6 * Math.sin(t - 0.8) : 0;
    // (3.28) the bite: GP 0..1 swings the lower jaw down about its hinge (up to 50 degrees) and tips the head back
    const GP = Math.max(0, Math.min(1, o.gape != null ? o.gape : o.open ? 1 : ch * 0.5)), JA = GP * 0.62, TILT = GP * 0.16;   // (3.30) opens a little less
    const tip = (x) => { const u = Math.max(0, (x - (HEAD - 22)) / 8); return Math.min(1, u) * (x - (HEAD - 22)) * Math.tan(TILT) * 0.8; };
    const cyAt = (x) => CY + 0.8 * Math.sin(t) + sway(x) + nodd(x) - lift(x) - tip(x);
    const halfAt = (x) => {
      if (x >= HEAD) { const u = (x - HEAD) / (SNOUT - HEAD); return 8 - 4.6 * u * u; }
      if (x >= NECK) { const u = (x - NECK) / (HEAD - NECK), sl = (cyAt(x + 1) - cyAt(x - 1)) / 2; return (6.6 + 5 * Math.pow(1 - u, 2.2) + 1.6 * Math.pow(u, 3)) * Math.sqrt(1 + sl * sl); }  // the neck rises steeply; its thickness holds through the bend
      if (x >= HIP) { const u = (x - HIP) / (NECK - HIP); return 10 + 1.6 * u + 9.5 * Math.pow(Math.sin(Math.PI * u), 0.75); }  // a big, deep barrel of a body
      return 0.8 + 9.2 * Math.pow((x - TAIL) / (HIP - TAIL), 1.2);                                                         // a short tail
    };
    const gape = 0.08;   // (3.30) just parted at rest; (3.28) the jaw's closed shape hangs a little open so the teeth show; opening is a swing, below
    // the mouth is hinged at the back of the head and never quite closes. The upper lip sags, turns
    // down hard at the corner and hooks down over the snout; the lower lip is uneven.
    const EYE = HEAD + 5;
    const topHalf = (x) => {
      if (x < HEAD - 8) return halfAt(x);
      const u = (x - (HEAD - 8)) / (SNOUT - (HEAD - 8));
      return 7.4 + 1.4 * Math.sin(Math.PI * u * 0.55) - 4 * Math.pow(u, 2.1)                 // skull, sloping snout
        + 2.4 * Math.exp(-Math.pow((x - EYE) / 3.5, 2))                                       // the raised eye socket
        - 1 * Math.exp(-Math.pow((x - EYE - 7) / 2.6, 2));                                  // the dip in the forehead
    };
    const MH = HEAD - 6, mu = (x) => Math.max(0, Math.min(1, (x - MH) / (SNOUT - MH)));
    const lipU = (x) => { const u = mu(x); return cyAt(x) + 0.5 + 1.0 * Math.sin(Math.PI * u) + (u < 0.2 ? 3.2 * Math.pow(1 - u / 0.2, 2) : 0) + (u > 0.84 ? Math.pow((u - 0.84) / 0.16, 2) * 2.4 : 0) + (Math.round(x) % 3 === 0 && u > 0.2 && u < 0.85 ? 0.6 : 0); };   // (3.30) a meaner lip: a hard downturned corner, a hooked tip, a serrated edge
    const gapAt = (x) => 0.7 + (2.6 + gape * 11) * Math.pow(mu(x), 0.8);
    const lipL = (x) => { const u = mu(x); return Math.max(lipU(x) + 1.5, cyAt(x) + 0.5 + 1 * Math.sin(Math.PI * u) + (u < 0.25 ? 2.4 * Math.pow(1 - u / 0.25, 2) : 0) + gapAt(x)); };

    // four long paddle flippers do the swimming, beating up and down like slow wings
    const flipper = (x, ph, len, col, hi) => {
      const cy = cyAt(x), y = cy + halfAt(x) * (0.7 + 0.18 * Math.max(0, Math.min(1, o.swim || 0))), beat = Math.sin(t + ph), SW = Math.max(0, Math.min(1, o.swim || 0)), a = (2.2 - beat * 0.35) * (1 - SW) + (2.5 - beat * 0.42) * SW, pts = [];   /* (3.36) swimming: the flippers sweep back like a sea turtle's (McKay: less, and held out from the body) */
      for (let k = 0; k <= 7; k++) {
        const u = k / 7, aa = a + u * 0.3 * (1 + beat * 0.3);
        pts.push([x + Math.cos(aa) * len * u, y + Math.sin(aa) * len * u * 0.9, 0.7 + 6.4 * Math.pow(Math.sin(Math.PI * (0.25 + 0.75 * u)), 0.8)]);
      }
      taper(g, pts, col);
      taper(g, pts.slice(0, 6).map(([px_, py_, w]) => [px_ + Math.cos(a - 1.57) * w * 0.55, py_ + Math.sin(a - 1.57) * w * 0.55, Math.max(0.4, w * 0.3)]), hi);  // the leading edge
      for (let k = 1; k < 7; k++) px(g, pts[k][0], pts[k][1], SJ[0]);                       // the bones inside
      const back = a + 1.57;                                                                   // the trailing edge is torn
      for (let k = 2; k < 7; k++) { const [x0, y0, w] = pts[k]; if ((k * 3 + Math.round(ph * 5)) % 2) poly(g, [[x0 + Math.cos(back) * (w - 1.5), y0 + Math.sin(back) * (w - 1.5)], [x0 + Math.cos(back) * (w + 0.5) - 1.5, y0 + Math.sin(back) * (w + 0.5)], [x0 + Math.cos(back) * (w + 0.5) + 1.5, y0 + Math.sin(back) * (w + 0.5)]], '#140f10'); }
      const fore = a - 1.57;                                                                   // hooked claws along the leading edge
      [2, 4, 6].forEach((k) => { const [x0, y0, w] = pts[k]; const bx = x0 + Math.cos(fore) * w, by = y0 + Math.sin(fore) * w; taper(g, [[bx, by, 0.9], [bx + Math.cos(fore) * 2.5 + Math.cos(a) * 1.5, by + Math.sin(fore) * 2.5 + Math.sin(a) * 1.5, 0.5], [bx + Math.cos(fore) * 2.5 + Math.cos(a) * 3.5, by + Math.sin(fore) * 2.5 + Math.sin(a) * 3.5, 0.2]], '#6e6254'); px(g, bx + Math.cos(fore) * 2.5 + Math.cos(a) * 3.5, by + Math.sin(fore) * 2.5 + Math.sin(a) * 3.5, '#a89a80'); });
      taper(g, [[x, y, 1.4], [x + 3, y - 4, 0.4]], SJ[4]);                                     // a bone spur at the root
    };
    flipper(74, 0.6, 42, SJ[1], SJ[2]); flipper(38, 2.2, 35, SJ[1], SJ[2]);                // far side

    // a short tail with a small finned spade
    for (let x = TAIL; x < HIP + 2; x++) {
      const u = (x - TAIL) / (HIP + 2 - TAIL), cy = cyAt(x), h = halfAt(Math.min(x, HIP));
      const up = 4 * Math.sin(Math.PI * Math.min(1, 0.15 + u * 1.05)) + nz(x, 5) * 0.4, dn = 2.5 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 1.2));
      rect(g, x, cy - h - up, 1, up, SJ[1]); if (dn > 0.4) rect(g, x, cy + h, 1, dn, SJ[1]);
      if (x % 5 === 0) for (let k = 1; k < up + 1; k++) px(g, x - k * 0.45, cy - h - k, SJ[3]);
    }
    { const cy = cyAt(TAIL + 2);                                                              // the tail ends in a spiked bone blade
      poly(g, [[TAIL + 6, cy - 2], [TAIL - 2, cy - 9], [TAIL - 1, cy - 4], [TAIL - 6, cy - 3], [TAIL - 2, cy], [TAIL - 6, cy + 4], [TAIL - 1, cy + 3], [TAIL - 1, cy + 8], [TAIL + 6, cy + 2]], SJ[4]);
      poly(g, [[TAIL + 5, cy - 1], [TAIL - 1, cy - 7], [TAIL + 1, cy - 1]], SJ[5]); px(g, TAIL - 2, cy - 9, '#d8ccb0'); px(g, TAIL - 6, cy + 4, '#d8ccb0'); }

    // the body, column by column, with an ember belly
    for (let x = TAIL; x <= SNOUT; x++) {
      const cy = cyAt(x), h = halfAt(x) + (x < HEAD ? nz(x, 3) * 0.4 : 0);
      let top = Math.round(cy - (x >= HEAD - 8 ? topHalf(x) + (x < HEAD ? nz(x, 3) * 0.3 : 0) : h)), bot = Math.round(cy + h);
      if (x > MH) bot = Math.min(bot, Math.round(lipU(x)));
      rect(g, x, top, 1, bot - top, SJ[2]);
      rect(g, x, top, 1, 2, SJ[3]);
      if ((x * 7) % 5 < 2) px(g, x, top + 2, SJ[4]);
      const bellyTop = Math.round(cy + h * 0.35);
      const belly = mix(SJ[2], hot(0.15 + ch * 0.45), 0.5);
      if (bellyTop < bot) rect(g, x, bellyTop, 1, bot - bellyTop, x % 3 === 0 && x < MH ? mix(belly, SJ[1], 0.6) : belly);
      px(g, x, bot - 1, SJ[1]);
    }
    // overlapping scales on the barrel and tail
    for (let r = 0; r < 4; r++) for (let x = TAIL + 8 + r * 2; x < NECK; x += 4) {
      const cy = cyAt(x), h = halfAt(x), y = Math.round(cy - h + 3 + r * h * 0.26);
      if (y + 2 > cy + h * 0.35) continue;
      px(g, x, y, SJ[1]); px(g, x + 1, y + 1, SJ[1]); px(g, x + 2, y + 1, SJ[1]); px(g, x + 3, y, SJ[1]); px(g, x + 1, y - 1, SJ[3]);
    }
    // a line of ember-lit scales along each side, running up the neck
    for (let x = 16; x < HEAD - 10; x += 6) {
      const cy = cyAt(x), y = Math.round(cy + 0.5), k = 0.3 + 0.25 * Math.sin(x * 0.35 + t) + ch * 0.6;
      px(g, x, y, hot(k)); px(g, x + 1, y + 1, hot(k * 0.8)); px(g, x + 2, y, hot(k));
    }
    // armour plates across the back, molten light in the cracks between them
    for (let x = HIP - 2; x < NECK - 2; x += 9) {
      const cy = cyAt(x + 4), top = cy - halfAt(x + 4);
      jpoly(g, [[x, top + 5], [x + 2, top - 0.5], [x + 8, top - 1], [x + 10, top + 4], [x + 8, top + 7], [x + 2, top + 7]], SJ[3], 0.6, 200 + x);
      for (let k = 1; k < 8; k++) px(g, x + 1 + k, top - 0.5 + (k < 4 ? 0 : 1), SJ[4]);
      for (let k = 0; k < 7; k++) px(g, x + 10, top + k, hot(0.3 + 0.2 * Math.sin(x + t) + ch * 0.65));
    }
    // hooked spines along the spine of the back, tallest over the shoulders
    for (let x = 14; x < NECK; x += 6) {
      const cy = cyAt(x), top = cy - halfAt(x) - 0.5, ht = 2.5 + 4 * Math.sin(Math.PI * (x - 14) / (NECK - 14));
      taper(g, [[x + 1, top + 1, 1.6], [x - 1, top - ht * 0.6, 1], [x - 4, top - ht, 0.4]], SJ[3]);
      px(g, x - 4, top - ht, ht > 5 ? hot(0.35 + ch * 0.6) : SJ[5]);
      for (let k = 0; k < ht * 0.6; k++) px(g, x + 1 - k * 0.4, top - k, SJ[4]);
    }
    // serrated blade-fins running up the back of the neck
    for (let x = NECK + 2; x < HEAD - 6; x += 4) {
      const cy = cyAt(x), top = cy - halfAt(x) + 1, u = (x - NECK) / (HEAD - NECK), ht = 3 + 4 * Math.sin(Math.PI * u);
      poly(g, [[x + 2, top + 1], [x - 2, top + 1], [x - 4, top - ht], [x - 1, top - ht * 0.55]], SJ[3]);
      for (let k = 0; k < ht; k++) px(g, x - 2 - k * 0.5, top - k, k > ht - 2 ? hot(0.3 + ch * 0.6) : SJ[4]);
    }
    scars(g, 40, CY - 14, 44, 20, SJ[0], 5, 9);
    fleck(g, 14, CY - 18, 84, 34, [SJ[3], SJ[1]], 64, 13);
    flipper(78, 0, 42, SJ[3], SJ[4]); flipper(42, 1.6, 35, SJ[3], SJ[4]);                   // near side

    // the head: broad and flat, a hard little eye under a heavy brow, bumps along the skull
    const cyS = cyAt(SNOUT - 2);
    // (3.28) McKay: the mouth opens like a real jaw. The lower jaw keeps its length and swings down on its hinge
    // at the back of the mouth, so its tip travels on an arc; stretched cheek skin joins the jaws behind the teeth,
    // and strings of spit pull between them. The lower jaw is drawn on its own layer, then turned about the hinge.
    const HX = MH - 1, HY = lipU(MH) + 0.5;
    const rot = (x, y) => { const dx = x - HX, dy = y - HY, cs = Math.cos(JA), sn = Math.sin(JA); return [HX + dx * cs - dy * sn, HY + dx * sn + dy * cs]; };
    const bump = (u, c, w) => Math.exp(-Math.pow((u - c) / w, 2));
    const furnace = ch > 0.05 || GP > 0.3;
    // inside the mouth: the wedge between the upper lip and the swung lower lip, dark, the furnace in its depths
    {
      const up = [], lo = []; for (let x = MH; x <= SNOUT - 1; x++) { up.push([x, lipU(x)]); lo.push(rot(x, lipL(x))); }
      const wedge = up.concat(lo.reverse());
      // (3.36) McKay: the open mouth shows the water behind it: the gap between the jaws is cut out (see-through); only the
      // throat deep by the hinge stays dark, with the furnace glowing in it
      g.save(); g.globalCompositeOperation = 'destination-out'; poly(g, wedge, '#000'); g.restore();
      const toward = (k, ax, ay) => wedge.map(([x, y]) => [ax + (x - ax) * k, ay + (y - ay) * k]);
      poly(g, toward(0.4, HX, HY), '#1c0805');                                                    // the throat, deep by the hinge
      if (furnace) { poly(g, toward(0.32, HX, HY), hot((0.1 + ch * 0.5 + GP * 0.3) * 0.5 + 0.05)); poly(g, toward(0.2, HX, HY), hot(0.2 + ch * 0.5 + GP * 0.3)); }   // the furnace, deep in the throat
      else poly(g, toward(0.28, HX, HY), mix('#0a0403', SJ_HOT[0], 0.6));
    }
    const tooth = (G, x, y, len, w, dir, hook) => {
      const tx = x - hook, ty = y + dir * len;
      poly(G, [[x - w, y - dir * 0.6], [x + w, y - dir * 0.6], [x + w * 0.4 - hook * 0.5, y + dir * len * 0.6], [tx, ty], [x - w * 0.6 - hook * 0.55, y + dir * len * 0.5]], '#cbbd9c');
      if (w > 0.8) for (let k = 0; k < len * 0.7; k++) { const u = k / len; px(G, x + 0.4 - hook * u * u, y + dir * k, '#efe6d0'); }   // the lit front edge (big ones)
      px(G, x, y, '#6e5a3e');                                                                                   // stained root
      px(G, tx, ty - dir * 0.5, '#fffaf0');                                                                     // the sharp tip
    };
    // the lower jaw, on its own layer: a heavy bony mandible, deep at the angle (a hooked jowl hangs there),
    // narrowing along the jaw to a hard dropped chin; knobs of bone under it, a crease along its muscle
    const LJ = mk(c.width, c.height), lg = LJ.ctx; lg.scale(SC, SC);
    {
      const bodyBot = (x) => cyAt(x) + halfAt(x), bodyBelly = (x) => cyAt(x) + halfAt(x) * 0.35;
      const th0 = bodyBot(MH) - lipL(MH), bf0 = Math.max(0.1, (bodyBelly(MH) - lipL(MH)) / th0), jawBot = [];
      // a small thick tongue on the floor of the mouth, near the back
      if (GP > 0.15) for (let x = MH + 3; x < MH + 14; x++) { const u2 = (x - MH - 3) / 11, y = lipL(x) - 0.5, h2 = 2 * Math.sin(Math.PI * Math.min(1, u2 * 1.1)); if (h2 > 0.3) rect(lg, x, y - h2, 1, h2 + 0.5, mix('#7a2a1c', hot(0.3 + ch * 0.4), 0.4)); }
      for (let x = MH - 2; x <= SNOUT - 4; x++) {   // (3.30) it stops short of the snout, tucked under the upper jaw
        const u = mu(x), y0 = lipL(x);
        const th = Math.min(th0, 7) * (1 - 0.45 * Math.pow(u, 0.7)) + 1.6 * bump(u, 0.3, 0.13) + 1 * bump(u, 0.82, 0.07) + nz(x, 11) * 0.25;   // (3.30) a thinner jaw that tapers
        const bf = bf0 + (0.55 - bf0) * u;
        const yb = Math.round(y0 + th * bf), ye = Math.round(y0 + th);
        jawBot[x] = ye;
        rect(lg, x, Math.round(y0), 1, Math.max(1, ye - Math.round(y0)), SJ[2]);
        if (ye > yb) rect(lg, x, yb, 1, ye - yb, mix(SJ[2], hot(0.15 + ch * 0.45), 0.5));
        px(lg, x, Math.round(y0), SJ[4]); px(lg, x, Math.round(y0) + 1, SJ[3]);                 // the lit top of the jaw
        if (u > 0.08 && u < 0.8) { const yc = Math.round(y0 + th * 0.42); px(lg, x, yc, SJ[1]); px(lg, x, yc - 1, SJ[3]); }  // the jaw muscle crease
        px(lg, x, ye - 1, SJ[1]);
        if (x > MH + 1) px(lg, x, Math.round(y0) - 1, '#4a1410');                                // the gum
      }
      for (let x = MH + 3; x <= SNOUT - 6; x += 3) {
        const u = mu(x), ye = jawBot[x], k = 1 + 1.2 * bump(u, 0.3, 0.14) + 0.8 * bump(u, 0.82, 0.08);
        if (k < 1.3 && x % 2) continue;
        poly(lg, [[x - 1, ye - 1], [x + 1.2, ye - 1], [x - 0.6 * k, ye + k]], SJ[3]);
        px(lg, x - 0.6 * k, ye + k - 0.5, SJ[5]);
      }
      { const x = Math.round(MH + 0.3 * (SNOUT - MH)), ye = jawBot[x];
        poly(lg, [[x - 2, ye - 2], [x + 2, ye - 2], [x - 3, ye + 2], [x - 4, ye + 3]], SJ[3]);
        px(lg, x - 4, ye + 3, '#a89a80'); px(lg, x - 2, ye - 1, SJ[5]); }
      // lower teeth (one snapped off) and the tusks
      const r = rng(4243), span = SNOUT - MH - 5;
      for (let i = 0; i < 4; i++) { const v = (i + 0.75) / 4.6, x = MH + 3 + v * span, y = lipL(x), len = 1.4 + 2.2 * Math.sin(Math.PI * Math.min(1, v * 1.1)) * (0.6 + r() * 0.8);
        if (i === 2) { rect(lg, x - 0.5, y - 1.6, 1, 1.6, '#a89878'); px(lg, x, y - 1.6, '#e0d4ba'); continue; }
        if (i === 3) continue; tooth(lg, x, y, Math.min(len * 0.7, gapAt(x) + 1.2), 0.45, -1, len * 0.2); }
      [[0.52, 3.5]].forEach(([v, len]) => { const x = MH + v * (SNOUT - MH), y = lipL(x) + 1; tooth(lg, x, y, Math.min(gapAt(x), 2.5) + len * 0.6, 0.85, -1, 1.2); });   // one short tusk
    }
    g.save(); g.translate(HX - GP * 4, HY); g.rotate(JA); g.translate(-HX, -HY); g.scale(1 / SC, 1 / SC); g.drawImage(LJ, 0, 0); g.restore();   // (3.30) it swings down and slides back as it opens
    // a dark corner where the throat folds under the hinge as the jaw drops
    if (GP > 0.1) { const [bx, by] = rot(MH + 2, lipL(MH + 2) + 6); poly(g, [[HX - 2, HY + 1], [HX + 2, HY + 1], [bx, by], [HX - 4, HY + 6]], SJ[1]); }
    // the cheek: leathery skin stretched from the hinge to a third of the way along the jaws, bowed in toward the
    // hinge, with ribs of tendon fanning through it and tears that open as it stretches
    if (GP > 0.04) {
      const kx = MH + 0.5 * (SNOUT - MH), U = [kx, lipU(kx) + 0.5], Lw = rot(kx, lipL(kx) - 0.5), H0 = [HX - 0.5, HY];
      const n = 10, edge = []; for (let k = 0; k <= n; k++) { const v = k / n, sag = Math.sin(Math.PI * v) * 0.38 * (0.4 + GP * 0.6); edge.push([U[0] + (Lw[0] - U[0]) * v + (H0[0] - (U[0] + Lw[0]) / 2) * sag + (k % 2 ? 0.4 : -0.4) * GP, U[1] + (Lw[1] - U[1]) * v + (H0[1] - (U[1] + Lw[1]) / 2) * sag]); }
      poly(g, [H0].concat(edge), mix('#5a2016', '#b8482a', 0.25 + ch * 0.45)); poly(g, [H0].concat(edge).map(([x, y]) => [H0[0] + (x - H0[0]) * 0.5, H0[1] + (y - H0[1]) * 0.5]), mix(SJ[3], '#5a2018', 0.3));   // thin stretched skin, lit red by the furnace behind it; thicker near the hinge
      edge.forEach(([x, y], k) => { if (k % 3 === 1) { for (let j = 1; j < 6; j++) px(g, H0[0] + (x - H0[0]) * j / 6, H0[1] + (y - H0[1]) * j / 6, SJ[1]); } px(g, x, y, SJ[4]); });   // tendons, the lit edge
      if (GP > 0.45) [[0.55, 0.45], [0.7, 0.72]].forEach(([a_, b_], i) => { const [ex, ey] = edge[Math.round(b_ * n)], x = H0[0] + (ex - H0[0]) * a_, y = H0[1] + (ey - H0[1]) * a_, sz = (GP - 0.45) * 3.5 + i * 0.4; ell(g, x, y, Math.max(0, Math.round(sz * 0.6)), Math.max(0, Math.round(sz)), '#0a0403'); px(g, x - 1, y - sz, SJ[4]); });
    }
    // upper gum, teeth and the two great hooked fangs
    for (let x = MH + 2; x <= SNOUT - 2; x++) px(g, x, Math.round(lipU(x)), '#4a1410');
    for (let x = MH; x <= SNOUT - 1; x++) px(g, x, Math.round(lipU(x)) - 1, SJ[1]);
    { const r = rng(4242), span = SNOUT - MH - 5;
      for (let i = 0; i < 5; i++) { const v = (i + 0.3) / 4.6, x = MH + 3 + v * span, len = 1.6 + 2.6 * Math.sin(Math.PI * Math.min(1, v * 1.1)) * (0.6 + r() * 0.8); tooth(g, x, lipU(x), Math.min(len, gapAt(x) + 3), 0.5, 1, len * 0.35); } }
    [[0.36, 5], [0.68, 6]].forEach(([v, len]) => { const x = MH + v * (SNOUT - MH); tooth(g, x, lipU(x), Math.min(gapAt(x), 3) + len * 0.6, 1.0, 1, 1.8); });   // (3.30) shorter fangs
    // strings of spit pulled between the jaws; they stretch, sag, then snap and dangle as it gapes wider
    if (GP > 0.2) {
      g.save(); g.lineWidth = 1.3; g.strokeStyle = '#1e120c';   // (3.28) dark tar, glossy where it catches the furnace light
      [0.6, 0.74, 0.84].forEach((v, i) => {
        const x = MH + v * (SNOUT - MH), [x0, y0] = [x + 0.5, lipU(x) + 1.5], [x1, y1] = rot(x - 1.5, lipL(x - 1.5) - 1.2), sag = Math.hypot(x1 - x0, y1 - y0) * 0.22;
        g.beginPath(); g.moveTo(x0, y0);
        if (GP > 0.62 + i * 0.1) { g.quadraticCurveTo(x0 - 1, y0 + sag, x0 - 1.5, y0 + sag * 1.6); g.moveTo(x1, y1); g.quadraticCurveTo(x1 + 1, y1 - 0.5, x1 + 0.5, y1 + sag * 0.6); }   // snapped: two dangling ends
        else g.quadraticCurveTo((x0 + x1) / 2 - 1.5, (y0 + y1) / 2 + sag, x1, y1);
        g.stroke();
        px(g, (x0 + x1) / 2 - 1, (y0 + y1) / 2 + sag * 0.5 - 0.5, hot(0.25 + ch * 0.4));
      });
      g.restore();
    }
    // the eye: raised on top of the head like a salamander's, a burning slit under a brow
    // that slants down toward the snout
    const ex = EYE, ey = cyAt(ex) - topHalf(ex) + 2.5;
    ell(g, ex, ey + 1, 4, 3, SJ[3]);                                        // the raised socket
    poly(g, [[ex - 3.5, ey], [ex + 3.5, ey + 1.2], [ex + 2.5, ey + 3], [ex - 3, ey + 2.4]], '#0a0403');
    rect(g, ex - 2, ey + 1, 4, 1, hot(0.5 + ch * 0.5)); rect(g, ex - 1, ey + 1, 2, 1, hot(0.95));
    taper(g, [[ex - 6, ey - 2.5, 1.5], [ex + 5, ey + 0.2, 1.1]], SJ[4]);
    for (let k = -5; k <= 4; k++) px(g, ex + k, ey - 3.6 + (k + 5) * 0.3, SJ[5]);
    // horns swept back from the skull, a long one and a short one
    { const hx = EYE - 2, hy = cyAt(hx) - topHalf(hx) + 1;
      taper(g, [[hx, hy, 2.2], [hx - 7, hy - 4, 1.5], [hx - 15, hy - 6, 0.8], [hx - 19, hy - 5, 0.3]], SJ[4]);
      for (let k = 0; k < 12; k++) px(g, hx - 2 - k * 1.3, hy - 2 - k * 0.32, SJ[5]);
      taper(g, [[hx - 4, hy + 2, 1.4], [hx - 10, hy + 1, 0.9], [hx - 13, hy + 2, 0.3]], SJ[3]); }
    // the top plane of the skull catches a little light so the head has a shape
    for (let x = HEAD - 8; x < SNOUT - 3; x++) { const y = Math.round(cyAt(x) - topHalf(x)) + 1; if (Math.abs(x - ex) > 4) px(g, x, y, SJ[4]); }
    // a hard line from the eye back toward the mouth corner, and bumps along the skull
    { const r = rng(77); for (let i = 0; i < 26; i++) { const x = HEAD - 8 + r() * (SNOUT - HEAD + 4), y = cyAt(x) - topHalf(x) + 2 + r() * (lipU(x) - (cyAt(x) - topHalf(x)) - 3); px(g, x, y, r() < 0.5 ? SJ[3] : SJ[1]); } }
    px(g, SNOUT - 4, cyS - 3, '#0a0403'); px(g, SNOUT - 5, cyS - 3, '#0a0403');      // nostril

    // gills: three sleek frills swept back along the neck, ember-edged, rippling
    [[-2.75, 0], [-2.92, 1], [-3.08, 2]].forEach(([a0, i]) => {
      const bx = HEAD - 4 - i * 3, by = cyAt(bx) - topHalf(bx) + 2 + i, a = a0 + Math.sin(t + i * 1.3) * 0.08, L = 11 + i * 2;
      const pts = [];
      for (let k = 0; k <= 5; k++) { const u = k / 5; pts.push([bx + Math.cos(a) * L * u, by + Math.sin(a) * L * u + Math.sin(t + u * 3 + i) * u, Math.max(0.4, 1.5 - u * 1.1)]); }
      taper(g, pts, mix(SJ[3], SJ_HOT[1], 0.5));
      pts.forEach(([x, y], k) => { if (k) px(g, x, y - 1, hot(0.25 + k * 0.08 + ch * 0.6)); });
    });

    g.restore();
    outline(c, '#050304');
    return c;
  }

  // =====================================================================
  // 4. THE GRAVEKEEPER — Boneyard Hollows. A carved temple idol sunk to the
  // waist in the bone floor: a tapering stone torso cut with ossuary glyphs, a
  // cold lamp in its ribcage, broken shoulder stumps its two hands hang from on
  // chains, and a broad carved head with curling ram horns. When both hands are
  // broken it heaves itself up out of the bones on two stubby legs.
  // =====================================================================
  const GK = ['#1a1814', '#2a2820', '#3e3a32', '#4e4a42', '#6a665a', '#8a8472'], GK_BASE = GK;
  const GK_BONE = ['#6e6a58', '#8a8470', '#c8c0a4', '#e8e0c8'];
  const GK_CY = ['#13303c', '#1d4a5c', '#3a92ad', '#79d6ef', '#d6f8ff'];

  // a strip of carved marks: little skulls, ticks and crosses, cut into the stone
  function glyphs(g, x0, x1, y, seed) {
    const r = rng(seed);
    for (let x = x0; x < x1 - 4; x += 7) {
      const k = Math.floor(r() * 3);
      if (k === 0) { rect(g, x, y, 4, 4, GK[4]); px(g, x + 1, y + 1, GK[0]); px(g, x + 2, y + 1, GK[0]); px(g, x + 1, y + 3, GK[1]); px(g, x + 2, y + 3, GK[1]); }
      else if (k === 1) { rect(g, x + 1, y, 1, 5, GK[1]); rect(g, x + 3, y + 1, 1, 3, GK[1]); px(g, x + 2, y + 2, GK[4]); }
      else { rect(g, x, y + 2, 5, 1, GK[1]); rect(g, x + 2, y, 1, 5, GK[1]); px(g, x + 3, y + 3, GK[4]); }
    }
    for (let x = x0; x < x1; x++) { px(g, x, y - 2, GK[1]); px(g, x, y + 6, GK[4]); }
  }

  // a little crust of barnacles
  const barnacles = (g, x, y, n, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const bx = x + (r() - 0.5) * 8, by = y + (r() - 0.5) * 6; disc(g, bx, by, 1, '#8a8a80'); px(g, bx, by, '#2a2a26'); px(g, bx - 0.6, by - 0.8, '#c8c8bc'); } };
  // pits and grooves in anything of the given colours, so bone and stone have texture
  const texture = (c, from, pit, glint, seed) => {
    const g = c.ctx, d = g.getImageData(0, 0, c.width, c.height), s = d.data, r = rng(seed);
    const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const F = from.map(hex), P = hex(pit), G = hex(glint);
    for (let i = 0; i < s.length; i += 4) {
      if (s[i + 3] < 200) continue;
      if (!F.some(([a, b, c2]) => Math.abs(s[i] - a) < 6 && Math.abs(s[i + 1] - b) < 6 && Math.abs(s[i + 2] - c2) < 6)) continue;
      const q = r(); if (q < 0.07) { s[i] = P[0]; s[i + 1] = P[1]; s[i + 2] = P[2]; } else if (q < 0.1) { s[i] = G[0]; s[i + 1] = G[1]; s[i + 2] = G[2]; }
    }
    g.putImageData(d, 0, 0);
  };



  // old bone: yellowed and stained, ancient
  const GK_OLD = ['#4e4434', '#6e6048', '#968660', '#b8a87e'];
  // the Gravekeeper: the stone idol at first; the skeleton once it rises
  function gravekeeper(frame, o) { if (o && o.risen && !o.old && !o.redraw) return gravekeeperGodPx(frame, o); if (o && !o.risen && !o.old) return o.sealed ? gravekeeperIdolPx(frame, o) : gravekeeperGolem(frame, o); return chunky(o && o.risen ? (o.old ? gravekeeperSkel(frame, o) : o.redraw ? gravekeeperGod(frame, o) : null) : gravekeeperIdol(frame, o || {})); }   // (3.28) the risen form is the underworld god; o.old draws the earlier skeleton

  // the first phase: the carved stone idol, while it still has its hands
  function gravekeeperIdol(frame, o) {
    o = o || {};
    const GK = GK_BASE.map((k) => mix(k, '#050403', 0.28));           // darker, stained stone
    const c = mk(164, 266), g = c.ctx, f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge || 0;
    const risen = o.risen, dark = o.dark;
    const OY = 92, up = risen ? -46 : 0, breathe = 0.5 - 0.5 * Math.cos(t), CX = 82;
    const Y = (y) => y + OY + up + breathe * 0.5;
    const FLOOR = 220;
    const lamp = Math.min(1, 0.5 + 0.2 * Math.sin(t) + ch * 0.8);
    const lit = (k) => mix(GK_CY[1], GK_CY[4], Math.min(1, k));
    const RED = (k) => mix('#7a1a10', '#ff9a6a', Math.min(1, k));
    const eyeLit = (k) => risen ? RED(k) : lit(k);
    const X = (x) => x + (CX - 75);                                  // the old drawing was centred on 75

    // --- risen: long legs heave it up out of the bones ---
    if (risen) {
      jpoly(g, [[X(44), Y(116)], [X(106), Y(116)], [X(102), Y(132)], [X(48), Y(132)]], GK[2], 0.8, 70);
      [[X(56), 0], [X(94), 1]].forEach(([lx, i]) => {
        const step = 1.5 * Math.sin(t) * (i ? -1 : 1), kx = lx + (i ? 3 : -3), ky = Y(150);
        jpoly(g, [[lx - 10, Y(126)], [lx + 10, Y(126)], [kx + 8, ky], [kx - 8, ky]], GK[2], 0.8, 71 + i);            // thigh
        jpoly(g, [[kx - 8, ky - 2], [kx + 8, ky - 2], [lx + 7 + step, FLOOR + 10], [lx - 8 + step, FLOOR + 10]], GK[2], 0.8, 73 + i);   // shin
        jpoly(g, [[lx - 8, Y(128)], [lx - 2, Y(128)], [kx - 3, ky], [kx - 7, ky]], GK[4], 0.5, 75 + i);
        ell(g, kx, ky, 7, 4, GK[3]); rect(g, kx - 6, ky - 1, 12, 1, GK[5]);                                          // knee cap
        glyphs(g, lx - 6, lx + 6, ky + 14, 76 + i);
      });
    }

    // --- a tattered burial mantle draped from its shoulders, flaring out behind it to the floor ---
    { const top = Y(48), bot = FLOOR, mx = X(75);
      for (let y = Math.round(top); y < bot; y++) {
        const v = (y - top) / (bot - top), half = 56 + 22 * Math.pow(Math.max(0, v), 0.8) + Math.sin(t + y * 0.09) * 1.5;
        for (let x = Math.round(mx - half); x <= mx + half; x++) {
          const hem = bot - 2 + nz(x, 21) * 4 - (x % 9 === 0 ? 6 : 0) - (x % 13 === 0 ? 9 : 0);
          const edge = Math.abs(x - mx) / half; if (y > hem || (edge > 0.94 && nz(y, x % 5) > 0.6)) continue;
          px(g, x, y, (Math.floor((x - mx) / 6) + 100) % 3 === 0 ? '#14110e' : edge > 0.85 ? '#181410' : '#1e1a15');
        }
      } }
    // --- the torso: carved shoulders tapering to the waist, spiked pauldrons ---
    jpoly(g, [[X(16), Y(62)], [X(32), Y(46)], [X(118), Y(46)], [X(134), Y(62)], [X(120), Y(92)], [X(110), Y(126)], [X(40), Y(126)], [X(30), Y(92)]], GK[2], 0.7, 80);
    jpoly(g, [[X(22), Y(62)], [X(36), Y(49)], [X(114), Y(49)], [X(128), Y(62)], [X(115), Y(91)], [X(106), Y(124)], [X(44), Y(124)], [X(35), Y(91)]], GK[3], 0.5, 81);
    jpoly(g, [[X(22), Y(62)], [X(36), Y(49)], [X(52), Y(49)], [X(48), Y(91)], [X(54), Y(124)], [X(44), Y(124)], [X(35), Y(91)]], GK[4], 0.4, 82);
    glyphs(g, X(38), X(112), Y(54), 83);
    glyphs(g, X(46), X(104), Y(112), 84);
    fleck(g, X(34), Y(52), 82, 70, [GK[4], GK[2]], 28, 86);
    [[X(22), -1], [X(128), 1]].forEach(([sx, s_], i) => {                                       // stone spikes on each shoulder
      for (let k = 0; k < 3; k++) { const bx = sx - s_ * (4 + k * 7), by = Y(47 + k * 1.5), L = 9 - k * 2; poly(g, [[bx - 3, by + 2], [bx + 3, by + 2], [bx + s_ * 3, by - L]], GK[3]); for (let j = 0; j < L - 1; j++) px(g, bx - 2 + j * 0.45 * (s_ < 0 ? 1 : 0.6), by + 1 - j, GK[5]); }
    });

    // the ribcage cavity and the cold lamp inside it
    const LX = X(75), LY = Y(86);
    jpoly(g, [[LX - 15, LY + 18], [LX - 16, LY - 10], [LX, LY - 18], [LX + 16, LY - 10], [LX + 15, LY + 18]], '#07100f', 0.6, 87);
    for (let r = 20; r > 2; r -= 2) ell(g, LX, LY, r, r, 'rgba(60,170,200,' + (0.045 * (1 - r / 20) * (lamp * 10)).toFixed(3) + ')');
    ell(g, LX, LY, 6, 7, lit(lamp * 0.7)); ell(g, LX, LY, 3, 4, lit(lamp)); ell(g, LX, LY - 1, 1, 1, GK_CY[4]);
    for (let k = 0; k < 5; k++) { const yy = LY - 12 + k * 7; taper(g, [[LX - 14 + k * 0.4, yy, 1.4], [LX, yy - 4, 1.8], [LX + 14 - k * 0.4, yy, 1.4]], k % 2 ? GK_BONE[0] : GK_BONE[1]); }

    // broken shoulder stumps; its hands hang from chains that come out of these
    [[1, 0], [-1, 1]].forEach(([s_, i]) => {
      const sx = s_ > 0 ? X(16) : X(134), dir = -s_;
      jpoly(g, [[sx + s_ * 4, Y(52)], [sx + dir * 12, Y(56)], [sx + dir * 15, Y(66)], [sx + dir * 9, Y(73)], [sx + s_ * 3, Y(70)]], GK[3], 0.9, 90 + i);
      const kx = sx + dir * 12, ky = Y(66);
      ell(g, kx, ky, 3, 3, '#07100f'); ell(g, kx, ky, 2, 2, eyeLit(lamp * 0.6));
      for (let k = 0; k < 4; k++) ell(g, kx + Math.sin(t + k * 0.7 + i) * 1.5 * k * 0.5, ky + 5 + k * 4, 1, 2, k % 2 ? GK[3] : GK[4]);
    });

    // --- the head: a calm carved face. Serene, and wrong. ---
    const HY = Y(-8);
    jpoly(g, [[X(66), HY + 46], [X(84), HY + 46], [X(83), HY + 56], [X(67), HY + 56]], GK[1], 0.5, 100);       // neck
    // bone antlers from the temples: the left whole and branching, the right snapped off short
    { const ax = X(60), ay = HY + 10;
      taper(g, [[ax, ay, 2.6], [ax - 6, ay - 12, 2.1], [ax - 14, ay - 24, 1.6], [ax - 20, ay - 34, 1], [ax - 22, ay - 40, 0.4]], GK_BONE[1]);
      taper(g, [[ax - 6, ay - 12, 1.4], [ax - 16, ay - 14, 0.9], [ax - 22, ay - 12, 0.3]], GK_BONE[1]);
      taper(g, [[ax - 14, ay - 24, 1.2], [ax - 6, ay - 34, 0.7], [ax - 4, ay - 40, 0.3]], GK_BONE[1]);
      taper(g, [[ax - 18, ay - 30, 1], [ax - 28, ay - 32, 0.4]], GK_BONE[1]);
      for (let k = 0; k < 9; k++) px(g, ax - 1 - k * 2, ay - 2 - k * 4, GK_BONE[3]);
      const bx = X(90), by = HY + 10;
      taper(g, [[bx, by, 2.6], [bx + 6, by - 12, 2.1], [bx + 10, by - 18, 1.8]], GK_BONE[1]);
      poly(g, [[bx + 8, by - 19], [bx + 12, by - 21], [bx + 11, by - 17], [bx + 13, by - 16]], GK_BONE[0]);        // the snapped end
      taper(g, [[bx + 5, by - 10, 1.2], [bx + 12, by - 11, 0.6]], GK_BONE[1]);
      for (let k = 0; k < 4; k++) px(g, bx + 1 + k * 2, by - 2 - k * 4, GK_BONE[3]); }
    // the face itself: smooth carved planes
    jpoly(g, [[X(62), HY + 6], [X(75), HY], [X(88), HY + 6], [X(94), HY + 20], [X(92), HY + 38], [X(84), HY + 48], [X(66), HY + 48], [X(58), HY + 38], [X(56), HY + 20]], GK[3], 0.4, 101);
    jpoly(g, [[X(62), HY + 7], [X(75), HY + 1.5], [X(75), HY + 47], [X(66), HY + 47], [X(59), HY + 37], [X(57.5), HY + 20]], GK[4], 0.3, 102);
    jpoly(g, [[X(82), HY + 32], [X(92), HY + 30], [X(90), HY + 40], [X(83), HY + 46]], GK[2], 0.3, 103);       // a shadowed cheek plane
    // a carved stone crown: a band round the top of its head, upright points, a cold gem at its front
    jpoly(g, [[X(56), HY + 1], [X(94), HY + 1], [X(95), HY + 7], [X(55), HY + 7]], GK[2], 0.4, 120);
    for (let x = X(58); x < X(93); x += 3) px(g, x, HY + 3, GK[4]);
    [[58, 6], [65, 9], [71, 12], [79, 12], [85, 9], [92, 6]].forEach(([x, h]) => { poly(g, [[X(x) - 2.5, HY + 2], [X(x) + 2.5, HY + 2], [X(x), HY + 2 - h]], GK[3]); px(g, X(x), HY + 1 - h, GK[5]); });
    ell(g, X(75), HY + 3, 3, 3, GK[1]); ell(g, X(75), HY + 3, 2, 2, lit(0.5 + lamp * 0.5)); px(g, X(74), HY + 2, GK_CY[4]);
    // a carved headband
    jpoly(g, [[X(57), HY + 11], [X(93), HY + 11], [X(93.5), HY + 16], [X(56.5), HY + 16]], GK[2], 0.3, 104);
    glyphs(g, X(59), X(92), HY + 12, 105);
    // gentle, lifted brows: calm
    [[X(67), -1], [X(83), 1]].forEach(([bx]) => { for (let k = -5; k <= 5; k++) px(g, bx + k, HY + 20 - Math.cos(k / 5 * 1.3) * 1.6, GK[1]); });
    // long almond eyes, blazing far too bright, with light running down the cheeks like tears
    const EY = HY + 24;
    [X(63), X(87)].forEach((ex) => {
      const k = 0.75 + lamp * 0.25, glow = dark ? 1.8 : 1;
      for (let r = 9; r > 1; r--) ell(g, ex, EY, r + 2, r, (risen ? 'rgba(255,120,80,' : 'rgba(121,214,239,') + (0.05 * (9 - r) * glow * (0.6 + lamp)).toFixed(3) + ')');
      poly(g, [[ex - 6.5, EY], [ex - 2, EY - 2], [ex + 3, EY - 1.8], [ex + 6.5, EY + 0.2], [ex + 2, EY + 1.6], [ex - 3, EY + 1.5]], eyeLit(k));
      rect(g, ex - 2.5, EY - 0.5, 5, 1, risen ? '#fff0e0' : GK_CY[4]);
      for (let j = 0; j < 9; j++) px(g, ex - 1 + Math.sin(j * 0.7) * 0.5, EY + 3 + j * 1.6, mix(GK[4], risen ? '#ff8a5a' : GK_CY[3], 0.55 * (1 - j / 10) * (0.6 + lamp * 0.4)));
    });
    for (let y = HY + 22; y < HY + 34; y++) { px(g, X(74.5), y, GK[5]); px(g, X(76.5), y, GK[2]); }          // nose ridge
    px(g, X(73), HY + 34, GK[1]); px(g, X(77), HY + 34, GK[1]);
    // the mouth: sealed shut, a calm line, light leaking from its seams; it splits open to attack
    const MY = HY + 39, open = o.open ? 1 : ch > 0.6 ? (ch - 0.6) / 0.4 : 0;
    for (let x = X(66); x <= X(84); x++) {
      const u = (x - X(66)) / 18, y = MY + Math.sin(Math.PI * u) * 0.9;
      px(g, x, y, mix(GK[1], eyeLit(0.6), 0.25 + lamp * 0.35));
      if (open > 0) rect(g, x, y - open * 2, 1, open * 4 + 1, eyeLit(0.6 + 0.4 * (1 - Math.abs(u - 0.5) * 2)));
    }
    [[X(68), -1], [X(72), 1], [X(78), -1], [X(82), 1]].forEach(([sx, d], i) => { for (let k = 1; k < 3 + (i % 2); k++) px(g, sx + k * 0.4, MY + d * k, mix(GK[2], eyeLit(0.6), 0.5 + lamp * 0.3)); });

    // --- risen: the stone splits open with light, and bones cling to it ---
    if (risen) {
      [[X(50), Y(58), 0.9, 26], [X(98), Y(64), 2.3, 22], [X(60), Y(100), 0.3, 18], [X(70), HY + 4, 1.4, 10], [X(88), Y(112), 2.8, 16]].forEach(([x0, y0, a0, L], i) => {
        let x = x0, y = y0, a2 = a0; const rr = rng(800 + i);
        for (let k = 0; k < L; k++) { px(g, x, y, RED(0.7 + 0.3 * Math.sin(k + t))); if (k % 3 === 0) px(g, x + 1, y, RED(0.4)); a2 += (rr() - 0.5) * 0.9; x += Math.cos(a2); y += Math.sin(a2); }
      });
      for (let i = 0; i < 4; i++) { const sx = X(50 + i * 16), sy = Y(122) + (i % 2) * 3; ell(g, sx, sy, 4, 4, GK_BONE[1]); ell(g, sx, sy - 1, 3, 2, GK_BONE[2]); rect(g, sx - 2, sy + 1, 2, 2, '#0e0d0a'); rect(g, sx + 1, sy + 1, 2, 2, '#0e0d0a'); }
      for (let i = 0; i < 5; i++) { const bx = X(46 + i * 14), by = Y(126), sw = Math.sin(t + i) * 2; taper(g, [[bx, by, 1.2], [bx + sw, by + 9 + i % 3 * 3, 0.6]], GK_BONE[i % 2]); }
      taper(g, [[X(38), Y(96), 1.4], [X(32), Y(104), 1.2], [X(36), Y(112), 1]], GK_BONE[1]);                       // a rib caught on its side
    }

    // --- the bone floor it is sunk in ---
    for (let x = 0; x < 164; x++) {
      const top = Math.round(FLOOR + nz(x, 3) * 2.4 + Math.max(0, Math.abs(x - CX) - 56) * 0.25);
      rect(g, x, top, 1, 266 - top, GK[2]); rect(g, x, top, 1, 2, GK[4]);
    }
    const r0 = rng(5);
    for (let i = 0; i < 13; i++) { const sx = 8 + i * 12 + r0() * 4, sy = FLOOR + 6 + (i % 2) * 4 + r0() * 3; ell(g, sx, sy, 4, 4, GK_BONE[1]); ell(g, sx, sy - 1, 3, 2, GK_BONE[2]); rect(g, sx - 2, sy + 1, 2, 2, '#0e0d0a'); rect(g, sx + 1, sy + 1, 2, 2, '#0e0d0a'); }
    for (let i = 0; i < 24; i++) { const x = 4 + r0() * 156, y = FLOOR + 2 + r0() * 38; taper(g, [[x, y, 1], [x + r0() * 10 - 5, y - 3 - r0() * 4, 0.5]], r0() < 0.5 ? GK_BONE[0] : GK_BONE[1]); }
    if (risen) for (let i = 0; i < 10; i++) { const x = X(44) + r0() * 64, y = FLOOR - 4 - ((f * 5 + i * 7) % 24); px(g, x, y, GK_BONE[2]); px(g, x + 1, y, GK_BONE[1]); }

    if (dark) {
      const d = mk(164, 266), dg = d.ctx;
      dg.drawImage(c, 0, 0);
      dg.globalCompositeOperation = 'source-atop'; dg.fillStyle = 'rgba(2,6,8,0.86)'; dg.fillRect(0, 0, 164, 266);
      dg.globalCompositeOperation = 'source-over';
      [X(63), X(87)].forEach((ex) => { dg.fillStyle = GK_CY[4]; dg.fillRect(ex - 5, EY - 1, 10, 2); });
      dg.fillStyle = GK_CY[3]; dg.fillRect(LX - 3, LY - 3, 6, 6);
      return d;
    }
    g.save(); g.translate(X(0), 0);
    // --- what makes it wrong: black stains weeping from its eyes and mouth, a smile carved too wide,
    //     chains wrapped round it, and skulls set into the stone ---
    [[56, HY + 28], [80, HY + 28], [70, HY + 42], [80, HY + 42]].forEach(([x0, y0], i) => { const rr = rng(700 + i); let x = x0; for (let y = y0; y < y0 + 26 + i * 6; y++) { px(g, x, y, '#0a0806'); if (rr() < 0.3) px(g, x + 1, y, '#16120e'); if (rr() < 0.15) x += rr() < 0.5 ? -1 : 1; } });
    for (let k = 0; k <= 30; k++) { const u = k / 30, x = 60 + u * 30, y = HY + 37 - Math.sin(Math.PI * u) * 3.2; px(g, x, y, '#0a0806'); }   // a thin smile, cheek to cheek
    [[[22, Y(60)], [128, Y(102)]], [[128, Y(64)], [30, Y(112)]], [[40, Y(118)], [112, Y(92)]]].forEach(([[x0, y0], [x1, y1]], i) => {     // chains across its body
      const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 4);
      for (let k = 0; k <= n; k++) { const u = k / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 4; ell(g, x, y, k % 2 ? 2 : 1, k % 2 ? 1 : 2, k % 2 ? '#2a2620' : '#4a4438'); px(g, x, y - 1, '#6a6050'); }
    });
    [[48, Y(74)], [102, Y(78)], [58, Y(104)], [94, Y(100)], [32, Y(58)], [118, Y(58)]].forEach(([sx, sy]) => {     // skulls set into the stone
      ell(g, sx, sy, 4, 4, GK_OLD[1]); ell(g, sx, sy - 1, 3, 2, GK_OLD[2]); rect(g, sx - 2, sy, 2, 2, '#0a0806'); rect(g, sx + 1, sy, 2, 2, '#0a0806'); rect(g, sx - 1, sy + 3, 3, 1, '#0a0806');
    });
    // carved into blocks: seams across the body, cold light leaking from a few of them
    { const rr = rng(611);
      for (let row = 0; row < 4; row++) { const y = Y(62 + row * 15); for (let x = 30; x < 120; x++) if (Math.abs(x - 75) > 18 || row === 0 || row === 3) px(g, x, y, GK[1]); }
      for (let row = 0; row < 4; row++) for (let k = 0; k < 4; k++) { const x = 34 + k * 24 + (row % 2) * 12, y0 = Y(62 + row * 15); if (Math.abs(x - 75) < 20 && row > 0 && row < 3) continue; for (let y = y0; y < y0 + 15; y++) px(g, x, y, GK[1]); }
      for (let i = 0; i < 6; i++) { const row = Math.floor(rr() * 4), x0 = 32 + Math.floor(rr() * 80), y = Y(62 + row * 15); if (Math.abs(x0 - 75) < 20) continue; for (let x = x0; x < x0 + 6 + rr() * 6; x++) px(g, x, y, lit(0.3 + lamp * 0.4)); } }
    // spirals carved into the corners of the chest
    [[44, Y(72)], [106, Y(72)], [46, Y(100)], [104, Y(100)]].forEach(([x0, y0], i) => { for (let a = 0; a < 12; a += 0.25) { const r = 0.5 + a * 0.38; px(g, x0 + Math.cos(a + i) * r, y0 + Math.sin(a + i) * r * 0.8, GK[1]); } });
    // a band of tiny carved figures, a procession, across the waist
    for (let k = 0; k < 9; k++) { const x = 44 + k * 7, y = Y(118); px(g, x, y - 4, GK[1]); rect(g, x, y - 3, 1, 3, GK[1]); px(g, x - 1, y - 2, GK[1]); px(g, x + 1, y - 2 + (k % 2), GK[1]); px(g, x - 1, y, GK[1]); px(g, x + 1, y, GK[1]); }
    // carved lines down its cheeks, and on its brow
    [[58, 1], [92, -1]].forEach(([x0, d]) => { for (let k = 0; k < 8; k++) px(g, x0 + d * k * 0.2, HY + 28 + k, GK[1]); for (let k = 0; k < 6; k++) px(g, x0 + d * (2 + k * 0.2), HY + 30 + k, GK[1]); });
    // barnacles and weed where the sea has had it for an age
    barnacles(g, 26, Y(60), 7, 1); barnacles(g, 124, Y(62), 7, 2); barnacles(g, 52, Y(120), 6, 3); barnacles(g, 98, Y(118), 6, 4); barnacles(g, 66, HY + 6, 4, 5);
    [[24, Y(70)], [126, Y(72)], [40, Y(122)], [110, Y(120)], [60, HY + 44]].forEach(([x, y], i) => { const pts = []; for (let k = 0; k <= 6; k++) pts.push([x + Math.sin(t + i + k * 0.6) * 1.5 * k * 0.3, y + k * 3, Math.max(0.3, 1.2 - k * 0.15)]); taper(g, pts, i % 2 ? '#2e3a22' : '#3e4a2a'); });
    g.restore();
    texture(c, [GK[2], GK[3]], GK[1], GK[4], 613);
    outline(c, '#07100e');
    // taller, and leaning out over you: stretch it up, then lean each row forward
    const SXc = 1.3, SYc = 1.3, W2 = Math.round(c.width * SXc) + 18;
    const T = mk(W2, Math.round(c.height * SYc)), tg = T.ctx, sd = c.ctx.getImageData(0, 0, c.width, c.height), td = tg.createImageData(T.width, T.height);
    for (let y = 0; y < T.height; y++) {
      const sy = Math.min(c.height - 1, Math.floor(y / SYc)), lean = Math.round(Math.max(0, (T.height * 0.78 - y)) * 0.07);
      for (let x = 0; x < W2 - 18; x++) { const si = (sy * c.width + Math.floor(x / SXc)) * 4, tx = x + lean; if (tx >= T.width) continue; const ti = (y * T.width + tx) * 4; for (let k = 0; k < 4; k++) td.data[ti + k] = sd.data[si + k]; }
    }
    tg.putImageData(td, 0, 0);
    return T;
  }


  // the second phase: once both hands are broken, the idol cracks open and its skeleton drags itself out
  function gravekeeperSkel(frame, o) {
    o = o || {};
    const c = mk(260, 300), g = c.ctx, f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge || 0, dark = o.dark;
    const rise = o.rise == null ? 1 : o.rise;                       // 0 = still under the floor, 1 = fully out
    const CX = 124, FLOOR = 252, sink = (1 - rise) * 150, breathe = 0.5 - 0.5 * Math.cos(t);
    const Y = (y) => y + 52 + sink + breathe * 0.5;
    const lamp = Math.min(1, 0.45 + 0.2 * Math.sin(t) + ch * 0.8);
    const RED = (k) => mix('#7a1a10', '#ff9a6a', Math.min(1, k));
    const B = GK_OLD;
    // the spine is bent into a crooked S; everything hangs off it
    const sx = (y) => CX + 7 * Math.sin((y - 40) * 0.045) + (y > 120 ? (y - 120) * 0.12 : 0);
    const bone = (x0, y0, x1, y1, w0, col, hi) => {
      const w = w0 * 1.6;
      taper(g, [[x0, y0, w * 1.4], [x0 + (x1 - x0) * 0.15, y0 + (y1 - y0) * 0.15, w], [x0 + (x1 - x0) * 0.85, y0 + (y1 - y0) * 0.85, w], [x1, y1, w * 1.4]], col);
      taper(g, [[x0 + (x1 - x0) * 0.15, y0 + (y1 - y0) * 0.15 - w * 0.5, w * 0.35], [x0 + (x1 - x0) * 0.85, y0 + (y1 - y0) * 0.85 - w * 0.5, w * 0.35]], hi);
    };
    const vert = (x, y, w0, col) => { const w = w0 * 1.4; jpoly(g, [[x - w, y - 2.5], [x + w, y - 2.5], [x + w + 1.5, y], [x + w, y + 2.5], [x - w, y + 2.5], [x - w - 1.5, y]], col, 0.2, 7 + Math.round(y)); rect(g, x - w + 1, y - 2.5, w * 2 - 2, 1, B[3]); px(g, x - w - 1, y, B[0]); px(g, x + w + 1, y, B[0]); };
    const claws = (hx, hy, ang, len) => { ell(g, hx, hy, 6, 5, B[1]); ell(g, hx - 1, hy - 1, 4, 3, B[2]); for (let k = 0; k < 4; k++) { const a2 = ang + (k - 1.5) * 0.3; taper(g, [[hx, hy, 2.6], [hx + Math.cos(a2) * len * 0.55, hy + Math.sin(a2) * len * 0.55, 1.6], [hx + Math.cos(a2 + 0.5) * len, hy + Math.sin(a2 + 0.5) * len, 0.4]], B[1]); px(g, hx + Math.cos(a2 + 0.5) * len, hy + Math.sin(a2 + 0.5) * len, B[3]); } };

    g.save(); g.beginPath(); g.rect(0, 0, c.width, FLOOR + 3); g.clip();             // whatever is still under the floor is hidden
    // --- a royal burial mantle, torn and heavy, draped from its shoulders and flaring out behind it ---
    { const top = Y(40), bot = Y(156), mx = sx(50);
      for (let y = Math.round(top); y < bot + 14; y++) {
        const v = (y - top) / (bot - top), half = 52 + 34 * Math.pow(Math.max(0, v), 0.8) + Math.sin(t * 0.8 + y * 0.09) * 2;
        for (let x = Math.round(mx - half); x <= mx + half; x++) {
          const hem = bot + nz(x, 23) * 5 - (x % 7 === 0 ? 9 : 0) - (x % 11 === 0 ? 13 : 0) + Math.sin(t * 0.8 + x * 0.12) * 2;
          const edge = Math.abs(x - mx) / half; if (y > hem || (edge > 0.94 && nz(y, x % 5) > 0.6)) continue;
          px(g, x, y, (Math.floor((x - mx) / 6) + 100) % 3 === 0 ? '#120e0a' : edge > 0.85 ? '#16120e' : '#1c1612');
        }
      }
      for (let x = Math.round(mx - 52); x < mx + 52; x += 3) px(g, x, top + 1, '#4a3a22');      // a frayed gold-thread collar
    }
    // --- the pelvis and twisted legs: one knee bends the wrong way ---
    const PY = Y(136), PX = sx(136);
    for (let k = 0; k < 4; k++) vert(sx(Y(118 + k * 4) - 46 - sink), Y(118 + k * 4), 4, B[1]);
    jpoly(g, [[PX - 36, PY - 6], [PX - 26, PY - 18], [PX - 6, PY - 10], [PX + 2, PY - 2], [PX + 10, PY - 12], [PX + 30, PY - 20], [PX + 38, PY - 6], [PX + 28, PY + 8], [PX - 28, PY + 10]], B[1], 0.6, 70);
    ell(g, PX - 12, PY - 4, 4, 4, '#100e0a'); ell(g, PX + 13, PY - 6, 4, 4, '#100e0a');
    { const kx = PX - 34, ky = Y(170); bone(PX - 20, PY + 4, kx, ky, 3, B[1], B[3]); ell(g, kx, ky, 6, 5, B[2]); bone(kx, ky + 2, kx - 18, FLOOR - 4 - sink * 0, 2.6, B[1], B[3]); claws(kx - 18, FLOOR - 4, 1.9, 12); }   // backward knee
    { const kx = PX + 38, ky = Y(164); bone(PX + 20, PY + 2, kx, ky, 3, B[1], B[3]); ell(g, kx, ky, 6, 5, B[2]); bone(kx, ky + 2, PX + 40, FLOOR - 4, 2.6, B[1], B[3]); claws(PX + 40, FLOOR - 4, 1.2, 12); }

    // --- the spine ---
    for (let k = 0; k < 20; k++) { const yy = 40 + k * 4.2; vert(sx(yy), Y(yy), 3.4 + (k > 12 ? 0.6 : 0), k % 2 ? B[1] : B[0]); }

    // --- the ribcage, snapped and jagged, a faint cold light inside ---
    const LX = sx(84), LY = Y(84);
    ell(g, LX, LY, 36, 34, '#07100f');
    for (let r = 20; r > 2; r -= 4) ell(g, LX, LY, r, r, mix('#07100f', mix(GK_CY[1], GK_CY[3], lamp), 0.1 + 0.45 * lamp * (1 - r / 20)));
    const BROKEN = { '2,-1': 0.45, '4,1': 0.55, '5,-1': 0.7, '1,1': 0.8 };
    for (let k = 0; k < 7; k++) {
      const yy = 56 + k * 9, y0 = Y(yy), cx0 = sx(yy), w = 34 + 13 * Math.sin(Math.PI * (k + 1) / 8);
      [-1, 1].forEach((s_) => {
        const full = [[cx0 + s_ * 5, y0, 3.4], [cx0 + s_ * (w * 0.6), y0 - 3, 3.1], [cx0 + s_ * w, y0 + 4, 2.9], [cx0 + s_ * (w - 5), y0 + 13, 2.5], [cx0 + s_ * 11, y0 + 17, 1.9]];
        const cut = BROKEN[k + ',' + s_];
        if (cut) { const n = Math.max(2, Math.round(full.length * cut)); const pts = full.slice(0, n); taper(g, pts, k % 2 ? B[1] : B[2]); const e = pts[n - 1]; poly(g, [[e[0] - 2, e[1] - 1], [e[0] + s_ * 3, e[1] + 2], [e[0] - 1, e[1] + 2]], B[3]); }   // a snapped rib, jagged end
        else taper(g, full, k % 2 ? B[1] : B[2]);
      });
    }
    jpoly(g, [[sx(50) - 6, Y(50)], [sx(50) + 6, Y(50)], [sx(100) + 7, Y(100)], [sx(104), Y(108)], [sx(100) - 7, Y(100)]], B[2], 0.4, 85);   // breastbone

    // --- shoulders, one higher than the other, and long clawed arms bent wrong ---
    const grip = Math.max(0, Math.min(1, (0.85 - rise) / 0.45));       // while it climbs out, its claws grip the floor
    const wrists = [];
    [[-1, 0, -5], [1, 1, 2]].forEach(([s_, i, dy]) => {
      const shx = sx(50) + s_ * 56, shy = Y(48 + dy);
      bone(sx(50) + s_ * 4, Y(52), shx, shy, 2.6, B[1], B[3]);
      ell(g, shx, shy + 2, 5, 5, B[2]);
      // a slab of the broken idol's stone fused onto the shoulder, like armour, spiked
      jpoly(g, [[shx - s_ * 22, shy - 6], [shx + s_ * 4, shy - 12], [shx + s_ * 14, shy - 2], [shx + s_ * 10, shy + 12], [shx - s_ * 16, shy + 8]], GK[2], 0.9, 160 + i);
      jpoly(g, [[shx - s_ * 20, shy - 5], [shx + s_ * 2, shy - 10], [shx + s_ * 8, shy - 3], [shx - s_ * 14, shy + 2]], GK[4], 0.5, 162 + i);
      for (let q = 0; q < 4; q++) { rect(g, shx - s_ * (16 - q * 6), shy + 2, 3, 3, GK[1]); }
      for (let q = 0; q < 3; q++) { const bx = shx - s_ * (14 - q * 9), by = shy - 9 - q; poly(g, [[bx - 3, by + 3], [bx + 3, by + 3], [bx + s_ * 4, by - 13 + q * 2]], B[1]); px(g, bx + s_ * 4, by - 13 + q * 2, B[3]); }
      // elbow and hand: the left arm's elbow bends backwards; the right reaches down and forward
      // the left arm hangs back, bent the wrong way, claws dragging; the right reaches out at you
      let ex = i ? shx + 22 : shx - 18, ey = i ? shy - 24 : shy + 30, hx = i ? shx + 40 : shx - 14, hy = i ? shy - 52 : shy + 62;   // right arm raised to strike, left braced low
      const gx = CX + s_ * 86, gy = FLOOR - 2;
      ex = ex + (gx - ex) * grip * 0.4; ey = ey + ((gy - 30) - ey) * grip; hx = hx + (gx - hx) * grip; hy = hy + (gy - hy) * grip;
      ex += Math.sin(t + i) * 1.2; hx += Math.sin(t * 1.3 + i) * 1.8;
      wrists[i] = [ex + (hx - ex) * 0.78, ey + (hy - ey) * 0.78];
      bone(shx, shy + 4, ex, ey, 2.8, B[1], B[3]); ell(g, ex, ey, 3.5, 3.5, B[2]);
      bone(ex, ey, hx, hy, 2.3, B[1], B[3]); bone(ex + s_ * 3, ey + 1, hx + s_ * 3, hy, 1.1, B[0], B[2]); ell(g, ex, ey, 5, 5, B[2]);
      claws(hx, hy, grip > 0.5 ? 1.57 : Math.atan2(hy - ey, hx - ex), 28);
    });

    // --- the neck, tilted, and the head: half the calm mask cracked away to show the skull ---
    for (let k = 0; k < 3; k++) vert(sx(36) + k * 1.5, Y(38 + k * 4.5), 4, B[1]);
    const HX = sx(36) + 6, HY = Y(-14);
    g.save(); g.translate(HX, HY + 24); g.rotate(0.24 + Math.sin(t) * 0.03); g.scale(1.25, 1.25); g.translate(-HX, -(HY + 24));
    { const ax = HX - 15, ay = HY + 10;                                                  // antlers, the right one snapped
      taper(g, [[ax, ay, 2.6], [ax - 6, ay - 12, 2.1], [ax - 14, ay - 24, 1.6], [ax - 20, ay - 34, 1], [ax - 22, ay - 40, 0.4]], B[1]);
      taper(g, [[ax - 6, ay - 12, 1.4], [ax - 16, ay - 14, 0.9], [ax - 22, ay - 12, 0.3]], B[1]);
      taper(g, [[ax - 14, ay - 24, 1.2], [ax - 6, ay - 34, 0.7], [ax - 4, ay - 40, 0.3]], B[1]);
      const bx = HX + 15, by = HY + 10;
      taper(g, [[bx, by, 2.6], [bx + 6, by - 12, 2.1], [bx + 10, by - 18, 1.8]], B[1]);
      poly(g, [[bx + 8, by - 19], [bx + 12, by - 21], [bx + 11, by - 17], [bx + 13, by - 16]], B[0]); }
    // a crown of bone spikes round the top of its head
    jpoly(g, [[HX - 18, HY + 3], [HX + 18, HY + 3], [HX + 19, HY + 8], [HX - 19, HY + 8]], B[0], 0.4, 130);
    [[-15, 7], [-9, 11], [-3, 14], [3, 14], [9, 11], [15, 7]].forEach(([dx, h]) => { poly(g, [[HX + dx - 2.5, HY + 4], [HX + dx + 2.5, HY + 4], [HX + dx, HY + 4 - h]], B[1]); px(g, HX + dx, HY + 3 - h, B[3]); });
    // the mask's left half: the calm carved face
    jpoly(g, [[HX - 13, HY + 6], [HX, HY], [HX + 1, HY + 48], [HX - 9, HY + 48], [HX - 17, HY + 38], [HX - 19, HY + 20]], GK[3], 0.4, 101);
    jpoly(g, [[HX - 13, HY + 7], [HX - 1, HY + 2], [HX - 1, HY + 46], [HX - 9, HY + 46], [HX - 16, HY + 37], [HX - 17.5, HY + 20]], GK[4], 0.3, 102);
    rect(g, HX - 18, HY + 11, 18, 5, GK[2]); for (let x = HX - 15; x < HX - 1; x += 5) { rect(g, x, HY + 12, 3, 3, GK[4]); px(g, x + 1, HY + 13, GK[1]); }
    { const ex = HX - 10, ey = HY + 24;
      poly(g, [[ex - 6.5, ey], [ex - 2, ey - 2], [ex + 3, ey - 1.8], [ex + 6.5, ey + 0.2], [ex + 2, ey + 1.6], [ex - 3, ey + 1.5]], RED(0.85 + lamp * 0.15)); rect(g, ex - 2, ey - 0.5, 4, 1, '#fff0e0');
      for (let j = 0; j < 9; j++) px(g, ex - 1, ey + 3 + j * 1.6, mix(GK[3], '#ff8a5a', 0.6 * (1 - j / 10))); }
    // the right half: broken away, the skull beneath
    jpoly(g, [[HX + 1, HY + 1], [HX + 12, HY + 5], [HX + 18, HY + 18], [HX + 16, HY + 32], [HX + 10, HY + 38], [HX + 1, HY + 38]], B[1], 0.6, 110);
    jpoly(g, [[HX + 2, HY + 3], [HX + 11, HY + 7], [HX + 15, HY + 18], [HX + 4, HY + 18]], B[2], 0.5, 111);
    jpoly(g, [[HX + 4, HY + 17], [HX + 13, HY + 17], [HX + 13, HY + 28], [HX + 4, HY + 28]], '#0a0806', 0.8, 112);   // the empty eye socket
    disc(g, HX + 8, HY + 22, 1, RED(1)); px(g, HX + 8, HY + 22, '#fff0e0');
    poly(g, [[HX + 2, HY + 30], [HX + 5, HY + 30], [HX + 3.5, HY + 34]], '#0a0806');                         // the nose hole
    const jaw = 4 + (o.open ? 6 : ch * 5) + Math.sin(t) * 0.8;                                             // the jaw hangs open
    for (let k = 0; k < 5; k++) { px(g, HX + 2 + k * 2.4, HY + 37, B[3]); px(g, HX + 2 + k * 2.4, HY + 38, B[2]); }
    jpoly(g, [[HX + 1, HY + 38 + jaw], [HX + 14, HY + 36 + jaw], [HX + 12, HY + 44 + jaw], [HX + 1, HY + 46 + jaw]], B[1], 0.5, 113);
    for (let k = 0; k < 5; k++) px(g, HX + 2 + k * 2.4, HY + 37 + jaw, B[3]);
    rect(g, HX + 1, HY + 38, 12, jaw - 1, '#0a0806');
    // the crack where the mask broke, glowing
    { let x = HX, y = HY; const rr = rng(555); for (let k = 0; k < 48; k++) { px(g, x, y, RED(0.6 + 0.3 * Math.sin(k + t))); y += 1; x += rr() < 0.3 ? (rr() < 0.5 ? -1 : 1) : 0; } }
    g.restore();

    // a chain of office across its chest, a skull hanging from it
    { const ax = sx(50) - 34, ay = Y(54), bx = sx(50) + 34, by = Y(56);
      for (let q = 0; q <= 16; q++) { const u = q / 16, x = ax + (bx - ax) * u, y = ay + (by - ay) * u + Math.sin(Math.PI * u) * 18; ell(g, x, y, q % 2 ? 2 : 1, q % 2 ? 1 : 2, q % 2 ? '#5a4a2a' : '#7a6438'); px(g, x, y - 1, '#9a8048'); }
      const px0 = sx(50) + 1, py0 = Y(74); ell(g, px0, py0, 5, 5, B[2]); ell(g, px0, py0 - 1, 4, 3, B[3]); rect(g, px0 - 3, py0, 2, 2, '#0a0806'); rect(g, px0 + 1, py0, 2, 2, '#0a0806'); px(g, px0 - 2, py0 + 1, RED(0.8)); px(g, px0 + 2, py0 + 1, RED(0.8)); rect(g, px0 - 2, py0 + 3, 5, 1, '#0a0806'); }
    // --- what the sea and the grave left on it: barnacles, rags and kelp, broken chains ---
    barnacles(g, sx(50) - 56, Y(44), 8, 11); barnacles(g, sx(50) + 56, Y(46), 8, 12); barnacles(g, PX - 22, PY - 8, 6, 13); barnacles(g, PX + 24, PY - 10, 6, 14); barnacles(g, sx(80) + 30, Y(78), 5, 15);
    [[sx(70) - 28, Y(70)], [sx(86) + 30, Y(86)], [PX - 26, PY + 6], [PX - 6, PY + 8], [PX + 14, PY + 8], [PX + 30, PY + 4]].forEach(([x, y], i) => {
      const len = 8 + (i * 5) % 10, pts = [];
      for (let k = 0; k <= 6; k++) pts.push([x + Math.sin(t * 0.8 + i + k * 0.5) * k * 0.5, y + k * len / 6, Math.max(0.4, (i % 2 ? 2.2 : 1.4) - k * 0.2)]);
      taper(g, pts, i % 2 ? '#2a2418' : '#33401e');                                            // torn grave-cloth and kelp
      if (i % 2) { const e = pts[6]; px(g, e[0] - 1, e[1], '#1a160e'); px(g, e[0] + 1, e[1] - 1, '#1a160e'); }
    });
    // broken shackles and chain still hanging from its forearms
    [[-1, 0], [1, 1]].forEach(([s_, i]) => {
      const [wx, wy] = wrists[i];
      rect(g, wx - 4, wy - 2, 8, 4, GK[2]); rect(g, wx - 4, wy - 2, 8, 1, GK[4]);
      for (let k = 0; k < 5; k++) ell(g, wx + Math.sin(t + k * 0.6 + i) * k * 0.6, wy + 4 + k * 4, k % 2 ? 1 : 2, k % 2 ? 2 : 1, k % 2 ? GK[3] : GK[4]);
    });
    texture(c, [B[1], B[2]], B[0], B[3], 801);
    // --- red light splitting its bones, and bones from the floor still clinging to it ---
    [[sx(60) - 30, Y(60), 0.9, 18], [sx(64) + 24, Y(64), 2.3, 16], [PX + 20, Y(150), 1.8, 14], [PX - 22, Y(150), 1.3, 14]].forEach(([x0, y0, a0, L], i) => {
      let x = x0, y = y0, a2 = a0; const rr = rng(800 + i);
      for (let k = 0; k < L; k++) { px(g, x, y, RED(0.7 + 0.3 * Math.sin(k + t))); a2 += (rr() - 0.5) * 0.9; x += Math.cos(a2); y += Math.sin(a2); }
    });
    for (let i = 0; i < 6; i++) { const bx = PX - 24 + i * 10, by = PY + 8, sw = Math.sin(t + i) * 2; taper(g, [[bx, by, 1.2], [bx + sw, by + 8 + (i % 3) * 3, 0.6]], B[i % 2]); }
    g.restore();

    // --- the bone floor it claws its way out of ---
    for (let x = 0; x < c.width; x++) {
      const top = Math.round(FLOOR + nz(x, 3) * 2.4 + Math.max(0, Math.abs(x - CX) - 70) * 0.25);
      rect(g, x, top, 1, c.height - top, GK[2]); rect(g, x, top, 1, 2, GK[4]);
    }
    const r0 = rng(5);
    for (let i = 0; i < 16; i++) { const px_ = 8 + i * 12 + r0() * 4, py_ = FLOOR + 6 + (i % 2) * 4 + r0() * 3; ell(g, px_, py_, 4, 4, B[1]); ell(g, px_, py_ - 1, 3, 2, B[2]); rect(g, px_ - 2, py_ + 1, 2, 2, '#0e0d0a'); rect(g, px_ + 1, py_ + 1, 2, 2, '#0e0d0a'); }
    for (let i = 0; i < 30; i++) { const x = 4 + r0() * 192, y = FLOOR + 2 + r0() * 38; taper(g, [[x, y, 1], [x + r0() * 10 - 5, y - 3 - r0() * 4, 0.5]], r0() < 0.5 ? B[0] : B[1]); }
    if (rise < 1) for (let i = 0; i < 14; i++) { const x = CX - 40 + r0() * 80, y = FLOOR - 2 - ((f * 3 + i * 7) % 16); px(g, x, y, B[2]); px(g, x + 1, y, B[1]); }   // bones spilling as it hauls itself up

    if (dark) {
      const d = mk(c.width, c.height), dg = d.ctx;
      dg.drawImage(c, 0, 0);
      dg.globalCompositeOperation = 'source-atop'; dg.fillStyle = 'rgba(2,6,8,0.86)'; dg.fillRect(0, 0, c.width, c.height);
      crisp(d); return d;
    }
    outline(c, '#07100e');
    return c;
  }

  // --- the hands: skeletal hands of bone, on chains, gripping the lantern and the anchor ---
  function boneHand(g, cx, top, t, B) {
    jpoly(g, [[cx - 7, top + 8], [cx + 7, top + 8], [cx + 8, top + 18], [cx - 8, top + 18]], B[1], 0.5, 140);      // the palm bones
    for (let k = 0; k < 4; k++) rect(g, cx - 6 + k * 4, top + 9, 2, 8, B[2]);
    taper(g, [[cx, top + 1, 2], [cx, top + 8, 2.4]], B[1]);                                                       // the wrist
    for (let k = 0; k < 4; k++) { const fx = cx - 6 + k * 4; taper(g, [[fx, top + 18, 1.3], [fx - 0.5, top + 23, 1.1]], B[1]); taper(g, [[fx - 0.5, top + 24, 1], [fx + 0.5, top + 28, 0.7]], B[1]); px(g, fx, top + 23.5, B[3]); }
    taper(g, [[cx - 8, top + 12, 1.3], [cx - 12, top + 17, 1], [cx - 11, top + 22, 0.7]], B[1]);               // thumb
  }
  function lanternHand(frame, lit_) {
    const c = mk(46, 64), g = c.ctx, t = (((frame % 12) + 12) % 12) * 0.5236, B = GK_OLD;
    for (let k = 0; k < 4; k++) ell(g, 23 + Math.sin(t + k * 0.8) * 1.8, 2 + k * 4, 1, 2, k % 2 ? GK[3] : GK[4]);
    boneHand(g, 23, 14, t, B);
    const gl = lit_ ? GK_CY : ['#15191c', '#232a2e', '#333b40', '#434c52', '#525c62'];
    rect(g, 15, 42, 16, 2, GK[4]);
    jpoly(g, [[16, 44], [30, 44], [29, 58], [17, 58]], GK[1], 0.4, 141);
    poly(g, [[18, 45], [28, 45], [27, 57], [19, 57]], lit_ ? gl[2] : gl[1]);
    ell(g, 23, 51, 3, 4, gl[3]); ell(g, 23, 50, 1, 2, gl[4]);
    for (let k = 0; k < 3; k++) rect(g, 18, 47 + k * 4, 10, 1, GK[1]);                                          // the lantern's bars
    taper(g, [[16, 44, 0.6], [14, 40, 0.5], [18, 36, 0.5]], GK[3]);                                                // the handle in its fingers
    outline(c, '#07100e');
    return c;
  }
  function anchorHand(frame) {
    const c = mk(54, 66), g = c.ctx, t = (((frame % 12) + 12) % 12) * 0.5236, B = GK_OLD;
    for (let k = 0; k < 4; k++) ell(g, 27 + Math.sin(t + k * 0.8) * 1.8, 2 + k * 4, 1, 2, k % 2 ? GK[3] : GK[4]);
    boneHand(g, 27, 14, t, B);
    rect(g, 26, 40, 3, 20, B[1]); px(g, 26, 40, B[3]);
    jpoly(g, [[18, 45], [36, 45], [36, 47], [18, 47]], B[0], 0.3, 142);
    taper(g, [[27, 60, 1.6], [16, 56, 2], [13, 47, 1.2]], B[1]);
    taper(g, [[27, 60, 1.6], [38, 56, 2], [41, 47, 1.2]], B[1]);
    ell(g, 13, 47, 2, 2, B[2]); ell(g, 41, 47, 2, 2, B[2]);
    outline(c, '#07100e');
    return c;
  }


  // =====================================================================
  // 4b. THE GRAVEKEEPER, RISEN (3.28) — a god from the underworld, after McKay's answers:
  // tall and gaunt, 40 blocks with the halo (8 sprite px per block before the chunky halving),
  // 14 blocks at the shoulders. Hunched, head bowed, arms 1.5x its height hanging to the floor
  // and coiling there, long clawed fingers. A deep 6-block cowl full of dozens of tiny blue eyes
  // that blink at random, under a 4-block crown: a broken band of tarnished, almost black gold.
  // A mantle of woven bone and chain that drags on the floor; only ribs and blue embers show
  // through its gaps. Six drowned souls (3 blocks each) spin in a ring above its head, facing in.
  // Chains with 3-block links hold its neck, wrists, ankles and ribs to the bone floor.
  // o.charge 0..1 (eyes and embers flare), o.scatter 0..1 (the halo ghosts fly out to attack),
  // o.chains 0..5 (how many still hold it; they snap ribs, left wrist, right wrist, ankles, neck).
  // =====================================================================
  const GG = {
    blk: ['#08080c', '#101016', '#18181f', '#22222b', '#2e2e39'],
    bone: ['#3e3a30', '#5e5848', '#837b66', '#aaa186', '#cfc6a8'],
    blue: ['#0b2440', '#15457a', '#2a78c8', '#6cb8f4', '#cdeeff'],
    gold: ['#17130b', '#262013', '#3a311c', '#504427'],
    iron: ['#0e0e12', '#1a1a20', '#26262e', '#363640', '#4c4c58'],
    ghost: ['#2a3e4c', '#4a6a7c', '#7c9eb0', '#b4d0dc', '#e0f2f8'],
  };
  const ST = ['#2a2620', '#3d382f', '#504a3f', '#6a6253', '#867c69'];   // lighter, warmer, more like the cave rock   // (3.28) Boneyard fossil stone
  function gravekeeperGod(frame, o) {
    o = o || {};
    const W = 300, H = 334, RES = o.res || 1, c = mk(Math.round(W * RES), Math.round(H * RES)), g = c.ctx, f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge || 0;
    const CX = 150, FLOOR = 322, scatter = o.scatter || 0, nCh = o.chains == null ? 2 : o.chains;
    if (RES !== 1) { g.scale(RES, RES); g.__res = RES; }   // (3.28) drawn at RES device pixels per unit (2.5 = 20 per block)
    const LY = o.layer, L = (n) => !LY || LY === n;   // (3.28) o.layer draws one part on its own, for the stable-pixel compositor
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const HX = CX - 9, HY = 150, SHY = { '-1': -7, '1': 6 }, HT = -0.13;   // (3.28) not symmetrical: head bowed and turned, left shoulder higher, the head tilted                       // the cowl's centre: bowed forward and low between the shoulders
    const RINGX = CX, RINGY = 76, RR = o.ringR || 44;               // the halo of souls, close over the crown (3.28)

    // ---- the halo of drowned souls: spin a sixth of a turn per loop, so the loop is seamless ----
    const ghosts = [];
    for (let k = 0; k < 6; k++) {
      const th = k * 1.0472 + t / 6, dep = Math.sin(th), out = scatter;
      const gx = RINGX + Math.cos(th) * RR * (1 + out * 1.8), gy = RINGY + dep * 12 - out * 30 + Math.sin(t * 2 + k) * 1.5 * out;
      ghosts.push({ k, th, dep, gx, gy });
    }
    const ghost = (q) => {
      const { gx: x, gy: y, th, dep } = q, d = Math.cos(th) < 0 ? 1 : -1;           // faces in toward the ring's centre
      const dim = dep < 0 ? 0.4 : 0, C = (i) => mix(GG.ghost[i], GG.blk[2], dim), sw = Math.sin(t * 2 + q.k);
      // a drowned person: head, narrow shoulders, a body that thins into a curling wisp, both arms reaching in
      taper(g, [[x, y - 2, 3.2], [x - d, y + 5, 2.6], [x - d * 3, y + 10, 1.6], [x - d * 6 + sw, y + 14, 0.6]], C(2));
      taper(g, [[x + d * 0.5, y - 3, 1.6], [x - d * 0.5, y + 4, 1]], C(3));
      [[-1.5, 0], [1.5, 1]].forEach(([dy, j]) => taper(g, [[x + d * 2, y - 4 + dy, 1], [x + d * 6, y - 6 + dy + sw * 0.8, 0.8], [x + d * 10, y - 7 + dy + j, 0.5]], C(3 - j)));
      disc(g, x + d * 0.5, y - 9, 3, C(3)); px(g, x + d * 1.5, y - 10, C(4));
      for (let h = 0; h < 4; h++) { let hx = x - d * 1.5 + h * 0.8, hy = y - 11; for (let j = 0; j < 5; j++) { hx += Math.sin(t * 1.5 + h + j * 0.8) * 0.8 - d * 0.5; hy -= 1.3; px(g, hx, hy, C(1)); } }   // hair floating up and back
      if (dep < 0.6) { px(g, x + d * 2, y - 10, GG.blk[0]); px(g, x + d * 2.5, y - 8, GG.blk[0]); }   // hollow eye, open mouth (not seen from behind)
    };
    // (3.28) at rest the six souls are merged into one ring of pale light, their faces and hands just showing in it;
    // when it attacks (scatter) the ring breaks apart into the separate ghosts, and they merge back afterwards
    const merged = 1 - Math.min(1, scatter * 3);
    const ring = (front) => {
      if (merged <= 0) return;
      for (let a = 0; a < 6.283; a += 0.02) {
        const dep = Math.sin(a); if ((dep >= 0) !== front) continue;
        if (hash(Math.round(a * 50), 7) > merged + 0.05) continue;                      // breaks up as it separates
        const x = RINGX + Math.cos(a) * RR, y = RINGY + dep * 12, w = Math.sin(a * 18 - t * 3) > 0.2 ? 1 : 0;
        const col = mix(GG.ghost[2 + w], GG.blk[2], dep < 0 ? 0.45 : 0);
        disc(g, x, y, 2, col); if (w) px(g, x, y - 1, mix(GG.ghost[4], GG.blk[2], dep < 0 ? 0.45 : 0));
        if (Math.sin(a * 7 + t * 2) > 0.85) px(g, x + Math.cos(a + 1.57) * 4, y - 3, col);        // wisps lifting off it
      }
      if (!LY) ghosts.forEach((q) => { if ((q.dep >= 0) !== front) return; const x = RINGX + Math.cos(q.th) * (RR - 1), y = RINGY + q.dep * 12, d = Math.cos(q.th) < 0 ? 1 : -1, dim = q.dep < 0 ? 0.45 : 0;
        disc(g, x, y - 3, 3, mix(GG.ghost[3], GG.blk[2], dim)); if (q.dep < 0.6) { px(g, x + d * 1.5, y - 4, GG.blk[0]); px(g, x + d * 1.5, y - 2, GG.blk[0]); }   // a face in the ring, looking in
        taper(g, [[x + d * 2, y - 1, 0.8], [x + d * 6, y - 2, 0.5]], mix(GG.ghost[3], GG.blk[2], dim)); });                     // a hand reaching in
    };
    // (3.28) PHASE 1: the same god sealed in a shell of stone, sunk to the waist in the bone floor
    if (LY === 'shell') {
      const r = rng(7171), pts = [];
      for (let k = 0; k <= 24; k++) { const a = Math.PI + (k / 24) * Math.PI, rx = 78 + Math.sin(k * 1.7) * 6, ry = 168 + Math.sin(k * 2.3) * 8; pts.push([CX + Math.cos(a) * rx, 284 + Math.sin(a) * ry]); }
      pts.push([CX + 84, FLOOR], [CX - 84, FLOOR]);
      jpoly(g, pts.map(([x, y]) => [x + 2, y + 3]), mix(ST[0], ST[1], 0.4), 4, 515); jpoly(g, pts, ST[2], 4, 515);
      // big rough lumps of rock, lit from the top left
      for (let i = 0; i < 34; i++) { const a = Math.PI + r() * Math.PI, d = r() * 0.95, x = CX + Math.cos(a) * 74 * d, y = 290 + Math.sin(a) * 160 * d, w = 8 + r() * 16, h = 6 + r() * 12;
        if (Math.hypot((x - HX) / 30, (y - HY - 4) / 32) < 1) continue;
        jpoly(g, [[x - w / 2, y], [x + w / 2, y - 2], [x + w / 2 + 1, y + h], [x - w / 2, y + h + 1]], mix(ST[1], ST[3], 0.2 + r() * 0.5), 1.5, 600 + i);
        for (let k = 0; k < w - 2; k += 1.5) px(g, x - w / 2 + 1 + k, y + 0.5, mix(ST[3], ST[4], 0.4)); }
      // cracks, with cold blue light from inside
      for (let i = 0; i < 8; i++) { let x = CX + (r() * 2 - 1) * 55, y = 150 + r() * 130; for (let k = 0; k < 12; k++) { rect(g, x, y, 1.5, 3, GG.blk[0]); if (k % 3 === 1) px(g, x + 0.3, y + 1, GG.blue[2 + (i % 2)]); x += (r() - 0.5) * 5; y += 3; } }
      // barnacles, kelp, a little coral, as on phase 2
      for (let i = 0; i < 14; i++) { const a = Math.PI + r() * Math.PI, d = 0.5 + r() * 0.45, x = CX + Math.cos(a) * 74 * d, y = 290 + Math.sin(a) * 160 * d; for (let q = 0; q < 3; q++) { disc(g, x + (r() - 0.5) * 6, y + (r() - 0.5) * 4, 1.5, '#cfc8b2'); } }
      for (let q = 0; q < 4; q++) { const kx = CX - 60 + q * 38, top = 170 + (q % 2) * 20, pts2 = []; for (let k = 0; k <= 9; k++) pts2.push([kx + Math.sin(k * 0.8 + q) * 2.5, top + k * 7, 1.6 - k * 0.12]); taper(g, pts2, q % 2 ? '#3e5a2e' : '#4e6a34'); }
      // the hood shows through a broken hole in the stone
      g.save(); g.globalCompositeOperation = 'destination-out'; jpoly(g, [[HX - 24, HY - 30], [HX + 22, HY - 34], [HX + 28, HY + 8], [HX + 16, HY + 30], [HX - 18, HY + 28], [HX - 28, HY + 4]], '#000', 3, 616); g.restore();
      // shoulder stumps the hands' chains hang from
      [-1, 1].forEach((s2) => { disc(g, CX + s2 * 66, 150, 9, ST[2]); disc(g, CX + s2 * 64, 147, 6, ST[3]); rect(g, CX + s2 * 66 - 6, 156, 12, 4, GG.iron[2]); });
      outline(c, '#050508'); return c;
    }
    if (LY === 'bonepile') {   // the bone floor heaped up to its waist in front
      const r = rng(8282); for (let i = 0; i < 260; i++) { const x = CX + (r() * 2 - 1) * 110, top = 262 + Math.abs(x - CX) * 0.35, y = top + r() * (FLOOR - top + 10), k = r();
        if (k < 0.15) { disc(g, x, y, 3.2, GG.bone[2 + (i % 2)]); px(g, x - 1, y, GG.blk[0]); px(g, x + 1, y, GG.blk[0]); rect(g, x - 1, y + 2, 3, 1, GG.blk[0]); }
        else if (k < 0.55) taper(g, [[x, y, 1.3], [x + (r() - 0.5) * 16, y + (r() - 0.5) * 6, 1]], GG.bone[1 + Math.floor(r() * 3)]);
        else ell(g, x, y, 2 + r() * 2, 1.5, GG.bone[r() < 0.5 ? 1 : 2]); }
      outline(c, '#050508'); return c;
    }
    if (LY === 'hand') {       // a great bone hand on a chain: o.which 'lantern' (left) or 'anchor' (right)
      const s2 = o.which === 'anchor' ? 1 : -1, hx = CX + s2 * 96, hy = 236;
      for (let y = 158; y < hy - 14; y += 9) { const open_ = (y / 9) % 2 < 1; if (open_) { ell(g, CX + s2 * 66 + (y - 158) * s2 * 0.38, y, 3, 4.5, GG.iron[3]); ell(g, CX + s2 * 66 + (y - 158) * s2 * 0.38, y, 1.5, 3, GG.blk[0]); } else rect(g, CX + s2 * 66 + (y - 158) * s2 * 0.38 - 1.5, y - 4, 3, 8, GG.iron[3]); }   // its chain
      disc(g, hx + 1, hy + 1, 9, GG.bone[0]); disc(g, hx, hy, 8.5, GG.bone[2]); disc(g, hx - 2, hy - 2, 5, GG.bone[3]);
      rect(g, hx - 7, hy - 16, 14, 6, GG.iron[2]); rect(g, hx - 7, hy - 16, 14, 1.5, GG.iron[4]);   // the shackle
      for (let k = 0; k < 4; k++) { const a = Math.PI / 2 + (k - 1.5) * 0.35, pts2 = []; let x = hx + Math.cos(a) * 6, y = hy + Math.sin(a) * 6, b = a; for (let j = 0; j <= 3; j++) { pts2.push([x, y, 2.2 - j * 0.45]); b -= 0.3 * Math.sign(Math.cos(a) || 1); x += Math.cos(b) * 5; y += Math.sin(b) * 5; } taper(g, pts2, GG.bone[3]); }
      if (o.which === 'lantern') {   // the cold lantern it holds
        const lx = hx, ly = hy + 26, lit = o.lit !== false; rect(g, lx - 1, hy + 6, 2, 8, GG.iron[3]);
        rect(g, lx - 8, ly - 10, 16, 3, GG.iron[2]); rect(g, lx - 7, ly - 7, 14, 16, lit ? GG.blue[2] : GG.blk[1]); if (lit) { rect(g, lx - 4, ly - 4, 8, 10, GG.blue[3]); rect(g, lx - 2, ly - 2, 4, 6, GG.blue[4]); }
        [-7, 0, 6].forEach((dx) => rect(g, lx + dx, ly - 7, 1.5, 16, GG.iron[1])); rect(g, lx - 8, ly + 9, 16, 3, GG.iron[2]);
        disc(g, lx + 6, ly - 9, 1.4, '#cfc8b2'); disc(g, lx - 6, ly + 10, 1.4, '#cfc8b2');
      } else {                        // the anchor it drags
        const ax = hx, ay = hy + 14; rect(g, ax - 2, ay, 4, 40, GG.iron[3]); rect(g, ax - 1.2, ay, 1.2, 40, GG.iron[4]); ell(g, ax, ay - 2, 5, 5, GG.iron[3]); ell(g, ax, ay - 2, 2.5, 2.5, GG.blk[0]);
        rect(g, ax - 12, ay + 8, 24, 3, GG.iron[3]); band(g, ax, ay + 28, 13, 17, GG.iron[3], 0.2, 2.94); poly(g, [[ax - 17, ay + 30], [ax - 13, ay + 24], [ax - 10, ay + 31]], GG.iron[3]); poly(g, [[ax + 17, ay + 30], [ax + 13, ay + 24], [ax + 10, ay + 31]], GG.iron[3]);
        for (let q = 0; q < 5; q++) disc(g, ax - 3 + (q % 2) * 4, ay + 6 + q * 7, 1.4, '#cfc8b2');
      }
      outline(c, '#050508'); return c;
    }
    if (LY === 'ringBack' || LY === 'ringFront') { ring(LY === 'ringFront'); outline(c, '#050508'); return c; }
    if (LY === 'ghost' || LY === 'face') {               // one soul on its own, centred, facing o.dir (+1 right), o.dim far side
      const q = { k: 0, th: o.dir > 0 ? Math.PI : 0, dep: o.dim ? -0.5 : 0.3, gx: W / 2, gy: H / 2 };
      if (LY === 'ghost') ghost(q);
      else {   // a face in the stream of the halo: big enough to read, hollow eyes and a wailing mouth, hair streaming back
        const d = o.dir > 0 ? 1 : -1, dim = o.dim ? 0.4 : 0, x = W / 2, y = H / 2, C = (i) => mix(GG.ghost[i], GG.blk[2], dim);
        for (let h = 0; h < 3; h++) taper(g, [[x - d * 2, y - 3 + h * 1.5, 0.7], [x - d * 6, y - 4 + h * 1.8, 0.4]], C(1));   // hair streaming back
        ell(g, x, y, 3, 3.5, C(3)); ell(g, x + d * 0.6, y - 0.6, 2.2, 2.4, C(4));                                     // a head the size of a ghost's
        if (!o.back) { rect(g, x + d * 0.5 - 0.7, y - 1.5, 1.4, 1.4, GG.blk[0]); rect(g, x + d * 2.2 - 0.5, y - 1.5, 1, 1.4, GG.blk[0]); rect(g, x + d * 1.3 - 0.5, y + 1.2, 1, 1.4, GG.blk[0]); }
        taper(g, [[x + d * 2.5, y + 2.5, 0.7], [x + d * 6, y + 1.5, 0.45]], C(3)); }
      outline(c, '#050508'); return c;
    }
    if (!LY) { ring(false); if (merged < 1) ghosts.filter((q) => q.dep < 0).forEach(ghost); }

    // ---- the bone floor (part of the sprite; the game doesn't draw this strip) ----
    if (L('floor')) { const r = rng(9191); rect(g, 0, FLOOR, W, H - FLOOR, GG.bone[0]);
      for (let i = 0; i < 160; i++) { const x = r() * W, y = FLOOR + r() * (H - FLOOR), k = r(); if (k < 0.12) { ell(g, x, y, 3, 2, GG.bone[2]); px(g, x - 1, y, GG.blk[0]); px(g, x + 1, y, GG.blk[0]); } else rect(g, x, y, 2 + r() * 5, 1 + r() * 1.5, GG.bone[1 + Math.floor(r() * 3)]); } }

    // ---- the mantle of woven bone and chain, dragging on the floor ----
    const sway = (y) => Math.sin(t + y * 0.035) * Math.max(0, (y - 150) / 170) * 3.5;
    const mantle = [];
    if (L('mantle')) { const top = 112;
      // gaunt: sharp shoulder blades, narrow down to the waist, then falling and pooling on the floor
      mantle.push([CX - 58, top + 8 - 7], [CX - 50, top - 14 - 7], [CX - 38, top + 2 - 6], [CX - 20, top + 4], [CX + 20, top + 8], [CX + 38, top + 2 + 6], [CX + 50, top - 14 + 6], [CX + 58, top + 8 + 6]);
      const halfAt = (y) => y < 200 ? 58 - (y - top) * 0.1 : 49 + (y - 200) * 0.18 + Math.max(0, y - (FLOOR - 24)) * 1.1;
      for (let y = top + 22; y <= FLOOR; y += 14) mantle.push([CX + halfAt(y) * (y > 220 ? 1.12 : 1) + sway(y), y]);   // the right side spills out further
      for (let x = CX + 118; x >= CX - 84; x -= 8) mantle.push([x + sway(FLOOR), FLOOR + 2 + Math.sin(x * 0.2 + t) * 1.5 + (x > CX + 90 ? -2 : 0)]);       // the train pooled on the floor
      for (let y = FLOOR; y >= top + 22; y -= 14) mantle.push([CX - halfAt(y) + sway(y), y]);
      jpoly(g, mantle, ST[1], 4, 4040);   // (3.28) mostly stone now: carved slabs of the Boneyard's fossil rock
      [-1, 1].forEach((s) => { const top_ = top; { const top = top_ + SHY[s]; poly(g, [[CX + s * 40, top + 2], [CX + s * (50 + (s > 0 ? 4 : 0)), top - (s > 0 ? 18 : 26)], [CX + s * 58, top + 2]], GG.bone[3]); px(g, CX + s * 50, top - 24, GG.bone[4]);   // shoulder blades poking through
        // a great shoulder cap of bone, cracked, so the shoulders read clearly
        ell(g, CX + s * 50, top + 6, 15, 9, GG.bone[2]); ell(g, CX + s * 49, top + 4, 12, 6, GG.bone[3]); for (let k = -10; k <= 10; k += 2) px(g, CX + s * (50 + k), top - 1 + Math.abs(k) * 0.15, GG.bone[4]);
        for (let k = 0; k < 6; k++) px(g, CX + s * (44 + k), top + 4 + k * 0.8, GG.bone[0]); rect(g, CX + s * 50 - 6, top + 12, 12, 2, GG.bone[1]);
        [-8, 0, 8].forEach((dx) => { poly(g, [[CX + s * 50 + dx - 2, top + 1], [CX + s * 50 + dx + 2, top + 1], [CX + s * 50 + dx + s * 2, top - 7]], GG.bone[3]); });
        for (let q = 0; q < 6; q++) { const bx = CX + s * (42 + q * 3.5), by = top + 2 + (q % 2) * 3; disc(g, bx, by, 1.6, '#cfc8b2'); px(g, bx, by - 0.5, '#5a5448'); }   // barnacles
        [-9, 3, 11].forEach((dx, q) => poly(g, [[CX + s * 50 + dx - 2, top + 13], [CX + s * 50 + dx + 2, top + 13], [CX + s * 50 + dx, top + 19 + q * 3]], ST[2]));   // stone drips under the cap
        for (let q = 0; q < 2; q++) { const kx = CX + s * (36 + q * 16), pts = []; for (let k = 0; k <= 8; k++) pts.push([kx + Math.sin(k * 0.8 + q + t) * 2.5, top + 8 + k * 7, 1.6 - k * 0.12]); taper(g, pts, q ? '#3e5a2e' : '#4e6a34'); pts.forEach(([kx2, ky2], k) => { if (k % 2) px(g, kx2 + 1.5, ky2, '#6a8a44'); }); }   // kelp hanging
      } });
    }
    // (3.28) McKay: less busy inside, more ragged and torn. Bones and bits of chain are scattered through it at
    // random, not in rows; there are tears and holes with bones poking out, and tatters hang off the hem.
    if (L('mantle')) { const r = rng(5150), half = (y) => (y < 200 ? 58 - (y - 112) * 0.1 : 49 + (y - 200) * 0.18) - 4;
      const inGap = (x, y) => y > 162 && y < 254 && Math.abs(x - CX) < 25, inHead = (x, y) => Math.hypot((x - HX) / 34, (y - HY) / 36) < 1;
      // rough stone plates of every size, overlapping like a draped burial mantle: uneven edges, a lit top, a shadowed
      // underside, chisel marks; not a wall of bricks
      for (let i = 0; i < 46; i++) { const y = 120 + r() * (FLOOR - 128), hw2 = half(y), x = CX + (r() * 2 - 1) * (hw2 - 6) + sway(y), w = 8 + r() * 14, h = 7 + r() * 10, tilt = (r() - 0.5) * 4;
        if (inGap(x, y + h / 2) || inHead(x, y + h / 2)) continue;
        const pts = [[x - w / 2, y + tilt], [x + w / 2, y - tilt], [x + w / 2 + 1, y + h - tilt], [x - w / 2 - 1, y + h + tilt]];
        jpoly(g, pts.map(([a, b]) => [a + 1, b + 1.5]), mix(ST[0], ST[1], 0.55), 1.2, 900 + i);                     // a soft shadow (stone, not bricks)
        jpoly(g, pts, mix(ST[1], ST[2], 0.3 + r() * 0.4), 1.2, 900 + i);
        for (let k = 0; k < w - 2; k += 1.5) px(g, x - w / 2 + 1 + k, y + tilt - 2 * tilt * k / w + 0.6, mix(ST[2], ST[3], 0.5));   // a faint lit edge
        for (let q = 0; q < 2; q++) rect(g, x - w / 2 + 2 + r() * (w - 4), y + 2 + r() * (h - 4), 1.5 + r() * 3, 1, ST[0]);
      }
      // cracks running through the stone
      for (let i = 0; i < 9; i++) { let x = CX + (r() * 2 - 1) * 40, y = 130 + r() * 150; for (let k = 0; k < 10; k++) { if (!inGap(x, y) && !inHead(x, y)) rect(g, x, y, 1.5, 3, ST[0]); x += (r() - 0.5) * 6; y += 3; } }
      // bones set into the stone, fewer than before
      for (let i = 0; i < 26; i++) {
        const y = 124 + r() * (FLOOR - 134), x = CX + (r() * 2 - 1) * half(y) + sway(y), k = r(), a = r() * 3.14;
        if (inGap(x, y) || inHead(x, y)) continue;
        if (k < 0.4) { for (let j = 0; j < 4; j++) { ell(g, x + Math.cos(a) * j * 4, y + Math.sin(a) * j * 4, 2, 1, GG.bone[1 + (j & 1)]); px(g, x + Math.cos(a) * j * 4, y + Math.sin(a) * j * 4, ST[0]); } }
        else if (k < 0.7) taper(g, [[x, y, 1.2], [x + Math.cos(a) * 7, y + 3, 1], [x + Math.cos(a) * 12, y + 8, 0.6]], GG.bone[2]);
        else { disc(g, x, y, 3, GG.bone[2]); px(g, x - 1, y, ST[0]); px(g, x + 1, y, ST[0]); rect(g, x - 1, y + 2, 3, 1, ST[0]); }
      }
      // broken slab edges and stone drips along the sides instead of cloth tatters
      for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1, y = 140 + r() * 160, x = CX + side * (half(y) + 2) + sway(y), L = 5 + r() * 9; poly(g, [[x - 2.5, y], [x + 2.5, y], [x + side * 1.5, y + L]], ST[2]); px(g, x - side, y + 1, ST[3]); }
      // underwater life: barnacles in clusters, a little coral low down
      const barn = (x, y) => { for (let q = 0; q < 4; q++) { const bx = x + (r() - 0.5) * 7, by = y + (r() - 0.5) * 4; disc(g, bx, by, 1.6, '#cfc8b2'); px(g, bx, by - 0.5, '#5a5448'); } };
      for (let i = 0; i < 10; i++) { const y = 125 + r() * 170, x = CX + (r() * 2 - 1) * (half(y) - 4) + sway(y); if (!inGap(x, y) && !inHead(x, y)) barn(x, y); }
      for (let i = 0; i < 5; i++) { const x = CX - 50 + r() * 100, y = FLOOR - 4 - r() * 10; if (inGap(x, y)) continue; const c1 = i % 2 ? '#b04a3a' : '#d07a4a'; taper(g, [[x, y, 1.4], [x - 2, y - 5, 1], [x - 4, y - 9, 0.6]], c1); taper(g, [[x - 1, y - 4, 0.8], [x + 3, y - 8, 0.5]], c1); px(g, x - 4, y - 9, '#f0b090'); }
      // (3.30) laid out on purpose, not scattered: a carved panel down each side of the ribcage holding big runes with a
      // cold white light (blocky, pixel strokes) and a skull set between each; kelp only from the shoulders
      const RUNES2 = [[[0, 0, 0, 5], [0, 1, 3, -1], [0, 2, 3, 4]], [[0, 0, 0, 5], [0, 0, 3, 2], [3, 2, 0, 4]], [[1, 0, 1, 5], [0, 1, 3, 1], [0, 4, 3, 4]], [[0, 0, 3, 5], [3, 0, 0, 5]], [[0, 5, 1.5, 0], [1.5, 0, 3, 5], [0.5, 3, 2.5, 3]], [[0, 0, 3, 0], [1.5, 0, 1.5, 5], [1.5, 3, 0, 5], [1.5, 3, 3, 5]]];
      const wcol = ch ? '#ffffff' : '#c8dcec', U2 = 2.4;
      const prune = (x, y, k) => { RUNES2[k % RUNES2.length].forEach(([a, b, c2, d]) => { const n = Math.max(Math.abs(c2 - a), Math.abs(d - b)) * 2; for (let q = 0; q <= n; q++) { const u = n ? q / n : 0, X = Math.round((x + (a + (c2 - a) * u) * U2) / 1.2) * 1.2, Y = Math.round((y + (b + (d - b) * u) * U2) / 1.2) * 1.2; rect(g, X - 1.2, Y - 1.2, 3.6, 3.6, ST[0]); rect(g, X - 0.6, Y - 0.6, 2.4, 2.4, wcol); } }); };
      const skull = (x, y) => { disc(g, x + 0.6, y + 0.6, 4.4, ST[0]); disc(g, x, y, 4.2, GG.bone[2]); disc(g, x - 1, y - 1, 2.4, GG.bone[3]); rect(g, x - 2.8, y - 0.6, 2.2, 2.2, GG.blk[0]); rect(g, x + 0.6, y - 0.6, 2.2, 2.2, GG.blk[0]); rect(g, x - 0.5, y + 1.8, 1, 1, GG.blk[0]); for (let k = -2; k <= 2; k += 1.3) rect(g, x + k, y + 3.6, 0.8, 1.4, GG.bone[3]); };
      [-1, 1].forEach((s2) => { const px0 = CX + s2 * 38 - 10, top_ = 166, bot_ = 284;
        rect(g, px0 - 1, top_ - 1, 22, bot_ - top_ + 2, ST[0]); rect(g, px0, top_, 20, bot_ - top_, mix(ST[0], ST[1], 0.5)); rect(g, px0, top_, 20, 1.5, ST[2]);   // the carved recess
        [0, 1, 2].forEach((k) => { prune(px0 + 6, top_ + 6 + k * 40, k * 2 + (s2 > 0 ? 1 : 0)); if (k < 2) skull(px0 + 10, top_ + 30 + k * 40); }); });
      // (3.30) chains all over it: heavy iron chains slung across its body from the shoulders to the far hip, crossing in
      // front of the ribs, and a loop round the base of the cowl. Each link is an open ring and a side-on bar in turn.
      const link = (x, y, k, a) => { const open_ = k % 2 === 0, ca = Math.cos(a), sa = Math.sin(a);
        if (open_) { ell(g, x + 0.6, y + 0.6, 3.4, 2.2, GG.iron[0]); ell(g, x, y, 3.2, 2, GG.iron[3]); ell(g, x, y, 1.6, 0.7, GG.blk[0]); px(g, x - 1.5, y - 1.2, GG.iron[4]); }
        else { taper(g, [[x - ca * 3, y - sa * 3, 1.3], [x + ca * 3, y + sa * 3, 1.3]], GG.iron[0]); taper(g, [[x - ca * 3, y - sa * 3, 0.8], [x + ca * 3, y + sa * 3, 0.8]], GG.iron[4]); } };
      const sling = (x0, y0, x1, y1, sag) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L / 5), a = Math.atan2(y1 - y0, x1 - x0);
        for (let k = 0; k <= n; k++) { const u = k / n, x = x0 + (x1 - x0) * u + sway(y0 + (y1 - y0) * u), y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag; if (inHead(x, y)) continue; link(x, y, k, a); } };
      sling(CX - 52, 128, CX + 50, 236, 10); sling(CX + 52, 130, CX - 50, 244, 12); sling(CX - 56, 190, CX + 56, 196, 14); sling(CX - 46, 262, CX + 48, 270, 8);
      for (let i = 0; i < 8; i++) { const s2 = i % 2 ? 1 : -1, x = CX + s2 * (40 + (i >> 1) * 4), y = 118 + (i >> 1) * 2, L = 18 + ((i * 7) % 5) * 5, sw = Math.sin(t + i) * 2; taper(g, [[x, y, 1.5], [x + sw * 0.5, y + L * 0.5, 1], [x + sw, y + L, 0.5]], ['#2e5a20', '#4a7a30', '#24461c'][i % 3]); }
    }
    // ---- through the gap: the ribcage, and blue embers where its heart would be (souls come out of here) ----
    if (L('mantle')) { const gx0 = CX, top = 168, bot = 250;
      poly(g, [[gx0 - 20, top], [gx0 + 20, top], [gx0 + 16, bot], [gx0 - 16, bot]], GG.blk[0]);
      const glow = 0.45 + 0.25 * Math.sin(t) + ch * 0.6;
      ell(g, gx0, 210, 13, 22, mix(GG.blk[0], GG.blue[1], Math.min(1, glow)));
      ell(g, gx0, 212, 7, 12, mix(GG.blue[1], GG.blue[2], Math.min(1, glow)));
      ell(g, gx0, 214, 3, 5, mix(GG.blue[2], GG.blue[4], Math.min(1, glow * 0.8)));
      rect(g, gx0 - 1, top, 3, bot - top, GG.bone[2]);                                  // spine
      for (let i = 0; i < 7; i++) { const y = top + 8 + i * 12, w = 18 - i * 0.8; [-1, 1].forEach((s) => taper(g, [[gx0, y, 1.2], [gx0 + s * w * 0.7, y + 3, 1.1], [gx0 + s * w, y + 9, 0.7]], GG.bone[3 - (i % 2)])); }
      // embers drifting up out of the ribs, past the cowl
      if (!LY) for (let i = 0; i < 18; i++) { const ph = (hash(i, 3) + t / 6.283) % 1, ex = gx0 + (hash(i, 1) - 0.5) * 26 + Math.sin(ph * 9 + i) * 4, ey = 236 - ph * 170; if (ey > 120 && ey < 172 && Math.abs(ex - HX) < 22) continue; rect(g, ex, ey, 2, 2, ph > 0.7 ? GG.blue[2] : GG.blue[3 + (i % 2)]); }
    }

    // ---- the long arms, hanging to the floor and coiling there, long clawed fingers that twitch ----
    const wrist = [];
    [-1, 1].forEach((s) => {
      if (!L(s < 0 ? 'armL' : 'armR')) { wrist.push([CX + s * 82, FLOOR - 10]); return; }
      // (3.28) slumped and crooked: bent at the elbow, a kink in the forearm, the two arms different
      const sh = [CX + s * 54, 118 + SHY[s]], el = s < 0 ? [CX - 94, 196 + Math.sin(t) * 1.5] : [CX + 82, 226 + Math.sin(t + 1) * 1.5], kk = s < 0 ? [CX - 84, 258] : [CX + 96, 272], wr = s < 0 ? [CX - 98, FLOOR - 6] : [CX + 80, FLOOR - 6];
      const limb = (A, B, w0, w1) => { taper(g, [[A[0] + 1, A[1] + 1, w0], [B[0] + 1, B[1] + 1, w1]], GG.bone[0]); taper(g, [[A[0], A[1], w0], [B[0], B[1], w1]], GG.bone[2]); taper(g, [[A[0] - 0.8, A[1] - 0.8, w0 * 0.45], [B[0] - 0.8, B[1] - 0.8, w1 * 0.45]], GG.bone[4]); };   // shadowed under, lit along its top
      limb(sh, el, 4.2, 3); limb(el, kk, 3, 2.6); limb(kk, wr, 2.6, 2.3);
      [el, kk].forEach((J, n) => { disc(g, J[0] + 0.8, J[1] + 0.8, n ? 3.5 : 5, GG.bone[0]); disc(g, J[0], J[1], n ? 3.2 : 4.6, GG.bone[2]); disc(g, J[0] - 1.2, J[1] - 1.2, n ? 1.5 : 2.2, GG.bone[4]); });
      disc(g, sh[0], sh[1], 5, GG.bone[1]);
      [[sh, el, 0.4], [el, kk, 0.6], [kk, wr, 0.3]].forEach(([A, B, u]) => { const x = A[0] + (B[0] - A[0]) * u, y = A[1] + (B[1] - A[1]) * u; disc(g, x + 1, y, 3.2, ST[2]); disc(g, x, y - 0.8, 2.2, ST[3]); poly(g, [[x - 1.5, y + 2], [x + 1.5, y + 2], [x, y + 7]], ST[2]); });   // rock crusted on, dripping
      [[sh, el], [el, kk], [kk, wr]].forEach(([A, B], n) => { for (let u = 0.2; u < 0.9; u += 0.32) { const x = A[0] + (B[0] - A[0]) * u, y = A[1] + (B[1] - A[1]) * u; rect(g, x - 4, y, 8, 1.5, GG.blk[2]); px(g, x + 3, y + 1.5, GG.blk[1]); } });   // rotted black wrappings
      // the forearm runs on along the floor in a coil before the hand
      const coil = []; for (let k = 0; k <= 10; k++) { const u = k / 10; coil.push([wr[0] + s * (8 + u * 30), FLOOR - 4 - Math.sin(u * Math.PI) * 10, 2.4 - u * 0.6]); }
      taper(g, coil, GG.bone[2]);
      const hx = coil[10][0], hy = coil[10][1]; disc(g, hx, hy, 6.5, GG.bone[2]); disc(g, hx - s, hy - 1.5, 4.5, GG.bone[3]); [-3, 0, 3].forEach((dy) => disc(g, hx + s * 5, hy + dy, 1.6, GG.bone[4])); wrist.push([wr[0], wr[1] - 4]);   // a big bony palm, knuckles
      // four fingers, each 3-4 blocks (24-32 px), hooked claws; each twitches on its own
      for (let k = 0; k < 4; k++) {
        const tw = LY ? (o.twitch ? 0.3 : 0) : hash(k + (s > 0 ? 9 : 0), f) < 0.3 ? 0.35 : 0, a0 = (s > 0 ? 0 : Math.PI) + s * (-0.5 + k * 0.28), L = 24 + k * 2.5;
        const pts = []; let x = hx + s * 5, y = hy, a = a0; for (let j = 0; j <= 4; j++) { pts.push([x, y, 2.6 - j * 0.45]); a += s * (0.18 + tw); x += Math.cos(a) * L / 4; y += Math.sin(a) * L / 4; }
        taper(g, pts, GG.bone[3]); taper(g, pts.map(([X, Y, w]) => [X - s * 0.5, Y - 0.8, w * 0.35]), GG.bone[4]); pts.slice(1, 4).forEach(([X, Y]) => disc(g, X, Y, 1.3, GG.bone[2])); const [tx, ty] = pts[4]; poly(g, [[tx - 1.5, ty - 1.5], [tx + 1.5, ty + 1.5], [tx + Math.cos(a + s * 1.2) * 8, ty + Math.sin(a + s * 1.2) * 8]], GG.blk[0]); px(g, tx + Math.cos(a + s * 1.2) * 3, ty + Math.sin(a + s * 1.2) * 3 - 0.5, GG.iron[4]);   // black claw with a glint
        disc(g, pts[1][0], pts[1][1], 1, GG.bone[4]);
      }
      // (3.30) chains wrapped round the arm: links crossing the bone in a spiral down each length
      [[sh, el], [el, kk], [kk, wr]].forEach(([A, B], n) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L;
        for (let u = 0.12; u < 0.95; u += 0.11) { const x = A[0] + (B[0] - A[0]) * u, y = A[1] + (B[1] - A[1]) * u, side = Math.round(u * 9) % 2 ? 1 : -1, w = 5;
          const lx = x + nx * side * w * 0.6, ly = y + ny * side * w * 0.6; ell(g, lx + 0.5, ly + 0.5, 2.6, 1.6, GG.iron[0]); ell(g, lx, ly, 2.4, 1.4, GG.iron[3]); ell(g, lx, ly, 1, 0.5, GG.blk[0]); px(g, lx - 1, ly - 1, GG.iron[4]); } });
      // the iron cuff on the wrist
      rect(g, wr[0] - 7, wr[1] - 10, 14, 6, GG.iron[2]); rect(g, wr[0] - 7, wr[1] - 10, 14, 1, GG.iron[4]); rect(g, wr[0] - 7, wr[1] - 5, 14, 1, GG.iron[0]);
    });

    // ---- the cowl: deep, 6 blocks, bowed forward; dozens of tiny blue eyes in its dark ----
    if (L('head')) { const hw = 25, hh = 28; g.save(); g.translate(HX, HY); g.rotate(HT); g.translate(-HX, -HY);
      ell(g, HX, HY + 6, hw + 6, hh + 6, GG.blk[0]);                                        // shadow it casts on the mantle
      jpoly(g, [[HX - hw, HY + 22], [HX - hw - 3, HY - 6], [HX - 14, HY - hh], [HX + 14, HY - hh], [HX + hw + 3, HY - 6], [HX + hw, HY + 22], [HX, HY + 28]], ST[2], 1.6, 777);
      jpoly(g, [[HX - hw + 3, HY + 20], [HX - hw, HY - 5], [HX - 12, HY - hh + 3], [HX - 4, HY - hh + 3], [HX - 8, HY + 22]], ST[3], 1, 778);   // lit side
      for (let y = HY - hh + 2; y < HY + 22; y += 2) { px(g, HX - hw - 1 + (y - HY) * 0.02, y, ST[4]); }   // its lit edge
      for (let k = -2; k <= 2; k++) for (let y = HY - hh + 4; y < HY + 20; y += 3) rect(g, HX + k * 9 + (y - HY) * 0.1 * k, y, 1.5, 2, ST[1]);    // carved folds in the stone
      ell(g, HX, HY + 4, 17, 19, ST[0]);                                                // the hood's inner fold, in shadow
      ell(g, HX, HY + 4, 15, 17, GG.blk[0]);                                                // the dark opening
      // (3.28) McKay: just two soulless eyes, deep in the hood. The dark gets deeper toward the back; the eyes are
      // small cold pinpricks, not level, with the faintest light around them.
      ell(g, HX + 1, HY + 6, 11, 13, '#050508'); ell(g, HX + 2, HY + 7, 7, 9, '#020203');
      [[HX - 4, HY + 4, 1.7], [HX + 5, HY + 6, 1.4]].forEach(([x, y, sz]) => { if (o.eyes) o.eyes.push([x, y, sz]);
        ell(g, x, y, 3, 2, '#0a1626'); rect(g, x - sz / 2, y - sz / 2, sz, sz, ch > 0.5 ? GG.blue[4] : '#9ccbe8'); px(g, x - 0.3, y - 0.3, '#e8f6ff'); });
      for (let y = HY - hh + 2; y < HY + 20; y += 3) px(g, HX - hw + 2, y, mix(GG.blk[3], GG.blue[1], 0.6));   // a blue rim of light from the embers
      g.restore();
    }
    // ---- the crown: a broken band of tarnished, almost black gold, 4 blocks tall ----
    if (L('head')) { const by = HY - 27, r = rng(1357); g.save(); g.translate(HX, by); g.rotate(HT - 0.12); g.translate(-HX, -by);
      rect(g, HX - 20, by - 5, 40, 8, GG.gold[2]); rect(g, HX - 20, by - 4, 40, 1, GG.gold[3]); rect(g, HX - 20, by + 1, 40, 1, GG.gold[0]);
      for (let k = 0; k < 7; k++) { const x = HX - 18 + k * 6, ht = k === 2 ? 7 : k === 5 ? 10 : 18 + r() * 12; poly(g, [[x - 3, by - 3], [x + 3, by - 3], [x, by - 3 - ht]], GG.gold[1 + (k % 2)]); for (let j = 2; j < ht - 2; j += 2) px(g, x - 1 + j * 0.05, by - 3 - j, GG.gold[3]); px(g, x, by - 2 - ht, '#8a7a4c');
        if (k === 2 || k === 5) px(g, x, by - 3 - ht, GG.gold[3]); }                     // two snapped spikes
      rect(g, HX + 3, by - 5, 1, 8, GG.blk[0]); px(g, HX + 4, by - 1, GG.blk[0]); px(g, HX + 2, by + 1, GG.blk[0]);   // the crack through the band
      for (let x = HX - 18; x < HX + 18; x += 3) px(g, x, by - 1, GG.gold[0]);                // engraved line
      for (let x = HX - 17; x < HX + 18; x += 6) { px(g, x, by - 3, GG.gold[3]); px(g, x, by + 1, GG.gold[3]); }   // rivets
      [[-16, 0], [9, 1], [15, 0]].forEach(([dx, k]) => rect(g, HX + dx, by - 4 + k, 2, 4, '#34402a'));           // tarnish streaks
      for (let k = 0; k < 5; k++) px(g, HX - 20 + k * 0.5, by + 3 + k, GG.gold[2]);                               // a broken end hanging down
      [[-16, 0], [-8, 0], [0, 0], [8, 0], [16, 0]].forEach(([dx], k) => { const sz = k === 2 ? 4 : 3; rect(g, HX + dx - sz / 2 - 0.5, by - 2.5, sz + 1, sz + 1, GG.gold[0]); rect(g, HX + dx - sz / 2, by - 2, sz, sz, GG.blue[2]); px(g, HX + dx - 0.5, by - 2, GG.blue[4]); });   // cold blue gems, in sockets
      [[-12, 22], [6, 24], [12, 20]].forEach(([dx, ht]) => { disc(g, HX + dx, by - 3 - ht * 0.55, 1.3, GG.blue[3]); px(g, HX + dx, by - 3.5 - ht * 0.55, GG.blue[4]); });   // small gems up the spikes
      for (let k = 0; k < 6; k++) { const x = HX - 18 + k * 6.5 + 2.5; [[0, 0], [1, 1], [0, 2], [1, 2]].forEach(([a, b]) => px(g, x + a, by - 4.5 + b * 1.2, GG.gold[0])); }   // engraved runes between the gems
      [[-19, -3], [-17, -2], [17, -4], [18, -2]].forEach(([dx, dy]) => { disc(g, HX + dx, by + dy, 1.4, '#cfc8b2'); px(g, HX + dx, by + dy - 0.4, '#5a5448'); });   // barnacles
      taper(g, [[HX + 14, by - 4, 1], [HX + 15, by - 8, 0.7], [HX + 13, by - 11, 0.4]], '#c05a40'); taper(g, [[HX + 15, by - 7, 0.6], [HX + 18, by - 10, 0.4]], '#c05a40');   // a sprig of coral
      [[-20, 9, 1], [-14, 6, 0], [19, 11, 1]].forEach(([dx, n, gem]) => { for (let k = 0; k < n; k++) { const x = HX + dx + Math.sin(k * 0.7 + t) * 0.6, y = by + 4 + k * 2.2; disc(g, x, y, k % 2 ? 0.8 : 1.1, k % 2 ? GG.gold[2] : GG.bone[3]); } if (gem) { disc(g, HX + dx, by + 4 + n * 2.2, 1.4, GG.blue[3]); } });   // hanging chains of beads
      g.restore();
    }

    // ---- the chains: 3-block links (24 px), from neck, ribs, wrists and ankles to iron rings in the bone floor ----
    const LS = 0.43;   // (3.28) 1.5-block links
    const link = (x, y, a, open) => {
      g.save(); g.translate(x, y); g.rotate(a); g.scale(LS, LS);
      if (open) { ell(g, 0, 0, 14, 10, GG.iron[1]); ell(g, 0, 0, 12, 8, GG.iron[3]); ell(g, 0, 0, 7, 3, GG.blk[0]); rect(g, -10, -7, 9, 1, GG.iron[4]); rect(g, 2, 6, 7, 1, GG.blue[1]); }
      else { rect(g, -14, -4, 28, 8, GG.iron[1]); rect(g, -13, -3, 26, 6, GG.iron[2]); rect(g, -13, -3, 26, 1, GG.iron[4]); rect(g, -13, 2, 26, 1, GG.blue[1]); }
      g.restore();
    };
    const chain = (x0, y0, x1, y1, ph) => {
      const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), n = Math.max(1, Math.round(L / (20 * LS)));
      const strain = Math.sin(t * 2 + ph) * 0.8;                                         // taut, trembling
      for (let k = 0; k <= n; k++) { const u = k / n; link(x0 + (x1 - x0) * u - Math.sin(a) * strain * Math.sin(u * Math.PI), y0 + (y1 - y0) * u + Math.cos(a) * strain * Math.sin(u * Math.PI), a, k % 2 === 0); }
      // the iron ring it's bolted to
      ell(g, x1, y1 + 2, 7, 3, GG.iron[1]); ell(g, x1, y1 + 2, 4, 2, GG.blk[0]); rect(g, x1 - 1.5, y1 - 1.5, 3, 3, GG.iron[3]);
    };
    const stub = (x, y, s) => { link(x + s * 3, y + 5, 1.6, true); link(x + s * 4, y + 12, 1.5, false); link(x + s * 4.5, y + 19, 1.6, true); };   // what's left of a snapped chain
    // (3.28) only the wrists are chained now, to rings in the bone floor; the left snaps at 40% health, the right at 20%
    const CH = [['lwrist', wrist[0][0], wrist[0][1], CX - 140, FLOOR - 1], ['rwrist', wrist[1][0], wrist[1][1], CX + 140, FLOOR - 1]];
    if (L('chains')) CH.forEach(([name, x0, y0, x1, y1], i) => { if (i >= 2 - nCh) chain(x0, y0, x1, y1, i * 1.7); else stub(x0, y0, x1 < x0 ? -1 : 1); });

    if (!LY) { ring(true); if (merged < 1) ghosts.filter((q) => q.dep >= 0).forEach(ghost); }
    outline(c, '#050508');
    return c;
  }

  // =====================================================================
  // 4c. (3.28) The risen Gravekeeper with STABLE PIXELS (McKay: "don't make the pixels change as it moves, make the
  // actual pixels move"). Every part is drawn once at frame 0, shrunk to its chunky pixels, given a Terraria-style
  // texture (lit top-left edges, shaded bottom-right, flecks of lighter, darker, warmer and cooler pixels), and
  // cached. Each frame only moves those finished pixels by whole steps: the mantle's lower rows slide a pixel side
  // to side, the head bobs a pixel, fingers swap between two poses, embers and souls are pixels and little sprites
  // travelling along their paths, eyes blink by covering pixels. Nothing is redrawn, so nothing shimmers.
  // =====================================================================
  const texturize = (c, seed) => {
    const g = c.ctx, W = c.width, H = c.height, d = g.getImageData(0, 0, W, H), s = d.data, src = new Uint8ClampedArray(s);
    const lum = (i) => src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11;
    const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[(y * W + x) * 4 + 3] > 0 && lum((y * W + x) * 4) > 16;
    const hh = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233 + seed * 3.7) * 43758.5453; return v - Math.floor(v); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4; if (!src[i + 3] || lum(i) <= 16) continue;           // clear, or the outline
      let k = 0;
      if (!solid(x, y - 1) || !solid(x - 1, y)) k += 0.22;                               // lit from the top left
      else if (!solid(x, y + 1) || !solid(x + 1, y)) k -= 0.2;                           // shaded bottom right
      const n = hh(x, y), n2 = hh(Math.floor(x / 3), Math.floor(y / 3));
      if (n < 0.1) k += 0.14; else if (n > 0.9) k -= 0.14;                                // single flecks
      if (n2 < 0.18) k += 0.07; else if (n2 > 0.82) k -= 0.08;                            // 2x2 mottling
      const warm = hh(y, x) < 0.12 ? 1 : hh(y, x) > 0.88 ? -1 : 0;                        // a few warmer / cooler pixels
      for (let j = 0; j < 3; j++) { let v = src[i + j]; v = k > 0 ? v + (255 - v) * k * 0.55 : v * (1 + k); s[i + j] = Math.max(0, Math.min(255, v + warm * (j === 0 ? 7 : j === 2 ? -7 : 0))); }
    }
    g.putImageData(d, 0, 0); return c;
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const lightPass = (c, Lf) => {
    const g = c.ctx, W = c.width, H = c.height, d = g.getImageData(0, 0, W, H), s = d.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4; if (!s[i + 3] || s[i] + s[i + 1] + s[i + 2] < 30) continue;
      const [k, blue] = Lf(x, y, c.__res), lv = Math.floor(k * 6 + BAYER[(y & 3) * 4 + (x & 3)] / 16) / 6;   // 6 stepped bands, dithered at the edges
      s[i] = Math.min(255, s[i] * lv); s[i + 1] = Math.min(255, s[i + 1] * lv + blue * blue * 18); s[i + 2] = Math.min(255, s[i + 2] * lv + blue * blue * 34);
    }
    g.putImageData(d, 0, 0); return c;
  };
  const gkLight = (x, y, R) => { R = R || 1.25; const u = x / R, v = y / R, ember = Math.max(0, 1 - Math.hypot(u - 150, (v - 212) * 0.8) / 110);
    return [Math.max(0.35, Math.min(1.05, 0.55 + 0.32 * (1 - v / 330) + 0.18 * (1 - u / 300) - 0.25 * Math.abs(u - 140) / 150 + 0.18 * ember)), ember]; };
  const GKC = {};
  const crop = (c) => { const d = c.ctx.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const o = mk(x1 - x0 + 1, y1 - y0 + 1); o.ctx.drawImage(c, -x0, -y0); o.ox = c.width / 2 - x0; o.oy = c.height / 2 - y0; return o; };
  const gkPart = (key, opts, small) => {
    key += '@' + (opts.res || 1.25); if (!GKC[key]) { const hi = gravekeeperGod(0, Object.assign({ chains: 2, res: 1.25 }, opts)); texturize(hi, key.length * 7 + key.charCodeAt(0)); hi.__res = opts.res || 1.25; if (!small && !/^ring/.test(key)) lightPass(hi, gkLight); GKC[key] = small ? crop(hi) : hi; }
    return GKC[key];
  };
  function gravekeeperGodPx(frame, o) {
    o = o || {};
    const f = ((frame % 12) + 12) % 12, t = f * 0.5236, sc = Math.max(0, Math.min(1, o.scatter || 0)), nCh = o.chains == null ? 2 : o.chains, ch = o.charge || 0;
    // (3.28) McKay: the same pixels per block as a normal block (20), so RS = 2.5 device pixels per painter unit
    // (3.28) McKay: the whole thing half as big, still 20 px per block (so the body is drawn at 1.25 px per unit),
    // except the halo ghosts, which stay 3 blocks (drawn at 2.5). A margin round it leaves room for the souls to fly out.
    const RS = 1.5, GS = 2.5, OX = 72, OY = 84, BW = 450, BH = 502, W = BW + OX * 2, H = BH + OY, out = mk(W, H), g = out.ctx; out.pxScale = 0.4; out.ox = OX; out.oy = OY;
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const bob = Math.round(0.5 - 0.5 * Math.cos(t));                                   // the head breathes a pixel up and down
    // ---- the halo: its pixels are made once; each soul is a little sprite sliding round it, and the ring grows out of
    // the souls as they merge in (and draws back into them as they leave), so it joins up smoothly
    const RR0 = 34, RX = 150 * RS + OX, RY = 70 * RS + OY, RRX = RR0 * GS, RRY = 12 * GS, IRX = 150 * GS, IRY = 76 * GS;   // ring centre on the sprite / in the ring picture
    const ringPix = (key) => { if (!GKC[key + 'px']) { const c = gkPart(key, { layer: key, ringR: RR0, res: GS }), CW = c.width, CHh = c.height, d = c.ctx.getImageData(0, 0, CW, CHh).data, L = [];
        for (let y = 0; y < CHh; y++) for (let x = 0; x < CW; x++) { const i = (y * CW + x) * 4; if (!d[i + 3]) continue; const X = Math.round(x - IRX + RX), Y = Math.round(y - IRY + RY); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; L.push([X, Y, d[i], d[i + 1], d[i + 2], Math.atan2((y - IRY) * RRX / RRY, x - IRX)]); }
        GKC[key + 'px'] = L; } return GKC[key + 'px']; };
    const spin = t / 6, souls = [];
    for (let k = 0; k < 6; k++) { const th = k * 1.0472 + spin, e = sc * sc * (3 - 2 * sc), dep = Math.sin(th);
      const rx = RX + Math.cos(th) * RRX, ry = RY + dep * RRY, ox = RX + Math.cos(th) * RRX * 2.6, oy = RY + dep * RRY - 50;
      souls.push({ k, th, dep, x: Math.round(rx + (ox - rx) * e), y: Math.round(ry + (oy - ry) * e + (sc > 0.15 ? Math.sin(t * 2 + k) * 3 : 0)), d: Math.cos(th) < 0 ? 1 : -1 }); }
    const arc = Math.max(0, 1 - sc / 0.5) * 0.5236;                                    // half-width of the stream each soul trails (a sixth of the ring at full)
    const drawRing = (key) => { const img = g.getImageData(0, 0, W, H), D = img.data;
      ringPix(key).forEach(([x, y, r, gg, b, a]) => { let near = 9; souls.forEach((q) => { let da = Math.abs(((a - q.th) % 6.283 + 9.425) % 6.283 - 3.1416); if (da < near) near = da; }); if (near > arc + 0.02) return; const i = (y * W + x) * 4; D[i] = r; D[i + 1] = gg; D[i + 2] = b; D[i + 3] = 255; });
      g.putImageData(img, 0, 0); };
    const soul = (q) => { const back = q.dep < 0, fig = sc > 0.15, key = (fig ? 'ghost' : 'face') + q.d + (back ? 'b' : 'f') + (!fig && q.dep > 0.6 ? 'r' : '');
      const sp = gkPart(key, { layer: fig ? 'ghost' : 'face', dir: q.d, dim: back, back: !fig && q.dep > 0.6, res: GS }, true); g.drawImage(sp, q.x - Math.round(sp.ox), q.y - Math.round(sp.oy)); };
    // (3.30) the crown of souls, a moon circle: an upright ring behind its head like the moon guardian's halo (two silver
    // hoops with beads and little crescents, silver spikes fanning out of it, two snapped), a crescent cradling the pearl
    // at its top, and the souls riding round the hoops. The body hides its lower half. When it attacks (o.scatter) the
    // souls and the spikes fly out together as moonbeams; spikes light cold blue when it charges.
    const SV = ['#4a5260', '#7c8696', '#b4bccb', '#e4eaf2'], MX = Math.round(150 * RS + OX), MY = Math.round(80 * RS + OY), MR = Math.round(62 * RS), ROT = (f / 12) * 0.3927, e_ = sc * sc * (3 - 2 * sc);   // (3.30) mounted on the top of its back; it turns one spike-step per loop   // centred on the middle of its body
    const hoop = (r, w, col) => { for (let a = 0; a < 6.283; a += 0.5 / r) { g.fillStyle = col; g.fillRect(Math.round(MX + Math.cos(a) * r - w / 2), Math.round(MY + Math.sin(a) * r - w / 2), w, w); } };
    hoop(MR + 1, 4, '#07080c'); hoop(MR, 2, SV[2]); hoop(MR - 12, 4, '#07080c'); hoop(MR - 12, 2, SV[1]);
    for (let k = 0; k < 32; k++) { const a = k * 0.19635 + ROT, x = Math.round(MX + Math.cos(a) * (MR - 6)), y = Math.round(MY + Math.sin(a) * (MR - 6));
      if (k % 2) { g.fillStyle = SV[3]; g.fillRect(x - 1, y - 1, 2, 2); } else { g.fillStyle = SV[1]; g.fillRect(x - 2, y - 1, 1, 3); g.fillRect(x - 1, y - 2, 2, 1); g.fillRect(x - 1, y + 2, 2, 1); } }   // beads and little crescents
    for (let k = 0; k < 16; k++) { const a = k * 0.3927 + 0.2 + ROT, snapped = k === 5 || k === 12, L = (snapped ? 12 : k % 2 ? 26 : 42) * (1 + e_ * 0.2), off = e_ * 140, ux = Math.cos(a), uy = Math.sin(a), x0 = MX + ux * (MR + 2 + off), y0 = MY + uy * (MR + 2 + off);
      if (e_ > 0.95) continue;
      for (let pass = 0; pass < 2; pass++) for (let q = 0; q <= L; q++) { const x = Math.round(x0 + ux * q), y = Math.round(y0 + uy * q), w = q < L * 0.6 ? 2 : 1; if (!pass) { g.fillStyle = '#07080c'; g.fillRect(x - w, y - w, w * 2 + 1, w * 2 + 1); } else { g.fillStyle = ch > 0.5 || e_ > 0.05 ? GG.blue[3] : q % 7 < 5 ? SV[2] : SV[3]; g.fillRect(x - (w - 1), y - (w - 1), w * 2 - 1, w * 2 - 1); } }
      const tx = Math.round(x0 + ux * L), ty = Math.round(y0 + uy * L); g.fillStyle = snapped ? SV[0] : ch > 0.5 || e_ > 0.05 ? GG.blue[4] : SV[3]; g.fillRect(tx - 1, ty - 1, 3, 3); }
    { const bx = MX, by = MY + MR - 4; for (let yy = 0; yy < 40; yy++) { const w = 7 + Math.round(yy * 0.25); g.fillStyle = '#07080c'; g.fillRect(bx - w - 1, by + yy, w * 2 + 2, 1); g.fillStyle = yy < 3 ? SV[1] : mix(ST[1], ST[2], 0.5); g.fillRect(bx - w, by + yy, w * 2, 1); } }   // the stone mount on its back
    // silver moon-phase discs set along the inside of the circle's top, new moon to full (they ride with the crescent)
    for (let k = 0; k < 5; k++) { const a = Math.PI * (1.2 + k * 0.15), cx = Math.round(MX + Math.cos(a) * (MR - 22)), cy = Math.round(MY + Math.sin(a) * (MR - 22)), fr = [0, 0.25, 0.5, 0.75, 1][k], R = 5;
      for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const d = x * x + y * y; if (d > (R + 1) * (R + 1)) continue; let c = '#07080c';
        if (d <= R * R) { const edge = Math.sqrt(Math.max(0, R * R - y * y)); c = fr > 0 && x > edge * (1 - 2 * fr) ? (d < 5 ? '#ffffff' : GG.blue[3]) : '#10141e'; if (d > (R - 1) * (R - 1)) c = SV[2]; }
        g.fillStyle = c; g.fillRect(cx + x, cy + y, 1, 1); } }
    // two tattered silver banners hanging from the circle's sides, drifting in the water, torn at the ends
    [-1, 1].forEach((s2) => { const a = s2 < 0 ? Math.PI * 0.98 : Math.PI * 0.02, bx = Math.round(MX + Math.cos(a) * (MR + 14)), by = Math.round(MY + Math.sin(a) * MR), L = 70, W = 12;   // out past the circle's sides, clear of the arms
      g.fillStyle = '#07080c'; g.fillRect(Math.min(bx, MX + Math.cos(a) * MR) - 1, by - 2, 16, 4); g.fillStyle = SV[1]; g.fillRect(Math.min(bx, MX + Math.cos(a) * MR), by - 1, 14, 2);   // the little rod it hangs from
      for (let y = 0; y < L; y++) { const sw = Math.round(Math.sin(t + y * 0.08 + s2) * (y / L) * 4), torn = y > L - 14 ? Math.abs(Math.sin(y * 1.7 + s2 * 3)) : 0, w0 = Math.round(W * (1 - torn * 0.7));
        if (torn > 0.85) continue;
        g.fillStyle = '#07080c'; g.fillRect(bx - Math.round(W / 2) + sw - 1, by + y, w0 + 2, 1);
        g.fillStyle = y < 3 ? SV[3] : (y + Math.floor(y / 9)) % 9 < 2 ? SV[1] : SV[2]; g.fillRect(bx - Math.round(W / 2) + sw, by + y, w0, 1);
        if (y > 8 && y < L - 16 && y % 14 === 8) { g.fillStyle = GG.blue[2]; g.fillRect(bx - 2 + sw, by + y, 4, 4); g.fillStyle = '#07080c'; g.fillRect(bx - 1 + sw, by + y + 1, 2, 2); }   // a stitched crescent mark
        if (y > 20 && y % 23 === 0) { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(bx - 2 + sw, by + y, 3, 2); } } });   // a hole torn in it
    // the souls ride round the moon circle (between the hoops), and fly outward with the spikes when it attacks
    for (let k = 0; k < 6; k++) { const a = k * 1.0472 + spin * 2, rr = MR - 6 + e_ * 150, x = Math.round(MX + Math.cos(a) * rr), y = Math.round(MY + Math.sin(a) * rr + (sc > 0.15 ? Math.sin(t * 2 + k) * 3 : 0));
      if (y > MY + 60 && e_ < 0.3) continue;   // the lowest are behind its body
      soul({ k, th: a, dep: 0.3, x, y, d: Math.sin(a) > 0 ? -1 : 1 }); }
    // the crescent and its pearl at the top of the circle
    { const cx = MX, cy = MY - MR - 4, P_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(cx + x, cy + y, w, h); };
      for (let pass = 0; pass < 2; pass++) for (let a = 0.15; a < 2.99; a += 0.04) { const x = Math.round(Math.cos(a) * 11), y = Math.round(Math.sin(a) * 11) - 10; if (!pass) P_(x - 1, y - 1, 4, 4, '#07080c'); else P_(x, y, 2, 2, SV[3]); }
      // the pearl: round, resting down in the crescent's cup, lit from the upper left
      const pr = (r, c, ox, oy) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) P_(x + (ox || 0), y - 6 + (oy || 0), 1, 1, c); };
      pr(7, '#07080c'); pr(6, GG.blue[2]); pr(5, GG.blue[3], -1, -1); pr(3, GG.blue[4], -2, -2); P_(-3, -9, 2, 2, '#ffffff'); }

    g.drawImage(gkPart('floor', { layer: 'floor', res: RS }), OX, OY);
    // ---- the mantle: its lower rows slide a pixel side to side, row by row, so the sway ripples down it
    { const m = gkPart('mantle', { layer: 'mantle', res: RS });
      for (let y = 0; y < BH; y++) { const yu = y / RS, dx = yu < 200 ? 0 : Math.round(Math.sin(t + yu * 0.04) * 2 * Math.min(1, (yu - 200) / 100)); g.drawImage(m, 0, y, BW, 1, OX + dx, OY + y, BW, 1); } }
    // ---- embers: single pixels rising from the ribs
    for (let i = 0; i < 24; i++) { const ph = (hash(i, 3) + t / 6.283) % 1, xu = 150 + (hash(i, 1) - 0.5) * 26 + Math.sin(ph * 9 + i) * 4, yu = 236 - ph * 170; if (yu > 118 && yu < 172 && Math.abs(xu - 148) < 24) continue;
      g.fillStyle = ph > 0.7 ? GG.blue[2] : ch > 0.5 ? GG.blue[4] : GG.blue[3 + (i % 2)]; const sz = i % 3 ? 2 : 3; g.fillRect(Math.round(xu * RS) + OX, Math.round(yu * RS) + OY, sz, sz); }
    // ---- arms: two poses of the fingers, swapped as they twitch
    if (!o.noArms) ['armL', 'armR'].forEach((k, s) => { const tw = hash(s * 5 + 1, f) < 0.3; g.drawImage(gkPart(k + (tw ? 't' : ''), { layer: k, twitch: tw, res: RS }), OX, OY); });
    // ---- the cowl and crown bob one pixel; the blue eyes blink by covering their pixels
    if (!GKC.eyes) { const eyes = []; gravekeeperGod(0, { layer: 'head', eyes }); GKC.eyes = eyes.map(([x, y, sz]) => [x * RS + OX, y * RS + OY, sz * RS]); }
    g.drawImage(gkPart('head', { layer: 'head', res: RS }), OX, OY + bob);
    GKC.eyes.forEach(([x, y, sz], i) => { const X = Math.round(x - sz / 2), Y = Math.round(y - sz / 2) + bob, S = Math.round(sz); if (f === 7) { g.fillStyle = GG.blk[0]; g.fillRect(X, Y, S, S); g.fillStyle = GG.blue[0]; g.fillRect(X, Y + Math.round(S / 2), S, 2); } else if (ch > 0.5) { g.fillStyle = GG.blue[4]; g.fillRect(X, Y, S, S); } });
    // ---- chains: a creak now and then (the whole chain jolts a pixel), then still
    { const c = gkPart('chains' + nCh, { layer: 'chains', chains: nCh, res: RS }), jolt = (f === 3 || f === 9) ? 1 : 0; g.drawImage(c, OX + jolt, OY); }
    // (the offerings, coins and candles are the chamber's own loot now, laid on the floor by the game, not part of the sprite)
    // ---- bubbles: little rings of pixels rising off it through the water
    for (let i = 0; i < 24; i++) { const fl = i >= 12, ph = (hash(i, 9) + f / 12) % 1, x = Math.round(OX + (fl ? 10 + hash(i, 4) * 280 : 90 + hash(i, 4) * 120) * RS + Math.sin(ph * 12 + i) * 2), y = Math.round(OY + (fl ? 322 : 300 - hash(i, 6) * 120) * RS - ph * (fl ? 200 : 150)), r2 = i % 3 ? 1 : 2;   // half off its body, half up from the floor around it
      g.fillStyle = 'rgba(200,232,250,0.85)'; g.fillRect(x - r2, y, 1, 1); g.fillRect(x + r2, y, 1, 1); g.fillRect(x, y - r2, 1, 1); g.fillRect(x, y + r2, 1, 1); if (r2 > 1) { g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 1, 1, 1); } }
    return out;
  }

  // (3.28) PHASE 1 with stable pixels, matched to phase 2: the hooded god sealed in stone, the bone floor heaped to its
  // waist, its two hands hanging on chains (o.lantern / o.anchor false = that hand is broken off), the eyes and the
  // cracks glowing, bubbles rising. Half size, 20 px per block, like phase 2.
  function gravekeeperIdolPx(frame, o) {
    o = o || {};
    const f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge || 0;
    const RS = 1.25, OX = 60, OY = 70, BW = 375, BH = 418, W = BW + OX * 2, H = BH + OY, out = mk(W, H), g = out.ctx; out.pxScale = 0.4; out.ox = OX; out.oy = OY;
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const bob = Math.round(0.5 - 0.5 * Math.cos(t)), P = (k, op) => gkPart(k, Object.assign({ res: RS }, op));
    g.drawImage(P('floor', { layer: 'floor' }), OX, OY);
    g.drawImage(P('head', { layer: 'head' }), OX, OY + bob);
    if (!GKC.eyes) { const eyes = []; gravekeeperGod(0, { layer: 'head', eyes }); GKC.eyes = eyes.map(([x, y, sz]) => [x * RS + OX, y * RS + OY, sz * RS]); }
    GKC.eyes.forEach(([x, y, sz], i) => { if (f === 7) { g.fillStyle = GG.blk[0]; g.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2) + bob, Math.round(sz), Math.round(sz)); } else if (ch > 0.5) { g.fillStyle = GG.blue[4]; g.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2) + bob, Math.round(sz), Math.round(sz)); } });
    g.drawImage(P('shell', { layer: 'shell' }), OX, OY);
    // the hands sway a pixel on their chains, out of step with each other
    [['lantern', o.lantern !== false], ['anchor', o.anchor !== false]].forEach(([w, on], k) => { if (!on) return; const sw = Math.round(Math.sin(t + k * 2) * 1.5); g.drawImage(P('hand' + w + (o.lit === false ? 'd' : ''), { layer: 'hand', which: w, lit: o.lit }), OX + sw, OY); });
    g.drawImage(P('bonepile', { layer: 'bonepile' }), OX, OY);
    for (let i = 0; i < 18; i++) { const ph = (hash(i, 9) + f / 12) % 1, x = Math.round(OX + (40 + hash(i, 4) * 220) * RS + Math.sin(ph * 12 + i) * 2), y = Math.round(OY + 300 * RS - ph * 190), r2 = i % 3 ? 1 : 2;
      g.fillStyle = 'rgba(200,232,250,0.85)'; g.fillRect(x - r2, y, 1, 1); g.fillRect(x + r2, y, 1, 1); g.fillRect(x, y - r2, 1, 1); g.fillRect(x, y + r2, 1, 1); }
    return out;
  }
  // (3.30) PHASE 1, redone for McKay: a stone giant like the Terraria Golem: an angular wedge of fitted blocks, a proper square head, short stubby legs, that jumps and
  // stomps round the hollow. Thick slabs of armour over it held with iron bands and rivets, huge spiked shoulders, a
  // ridge of spikes on its back, carved runes and patterns, chips and deep cracks, dark moss. A blank face sunk under a
  // heavy brow with one great cold-cyan eye; no crown. Its two bone hands (twice the old size) fly out at you on chains.
  //   o.pose: 'stand' | 'crouch' | 'air' | 'land';  o.step: -1 / 0 / 1 lifts the left / right foot for a stomp
  //   o.lantern / o.anchor false = that hand broken off; o.lit false = lantern out; o.charge lights the eye and runes
  //   o.hands: { lantern: [dx, dy], anchor: [dx, dy] } moves each hand (units, from where it hangs) and the chain follows
  // The body is cached per look; the chains and hands are drawn on top each call (cheap).
  const GOLEM = ['#24231f', '#3a3832', '#524f47', '#6c685e', '#888376', '#a49e90', '#c2bcac'];   // (3.30) pale bone-grey stone
  const MOSS = ['#2a3420', '#38462a', '#4a5c34', '#5c7040'];
  const IRON = ['#0c0c10', '#18181e', '#26262e', '#383842', '#50505c'];
  // (3.30) fourteen different runes, each a set of strokes in a 0..1 box, so no two side by side are alike
  const RUNES = [
    [[[.5, 0], [.5, 1]], [[.5, .2], [.9, 0]], [[.5, .45], [.9, .25]]],
    [[[.2, 0], [.2, 1]], [[.2, 0], [.8, .35]], [[.8, .35], [.2, .6]]],
    [[[.5, 0], [.5, 1]], [[.1, .3], [.9, .7]], [[.9, .3], [.1, .7]]],
    [[[.2, 0], [.2, 1]], [[.8, 0], [.8, 1]], [[.2, .5], [.8, .5]]],
    [[[.5, 0], [.5, 1]], [[.5, .5], [.1, .1]], [[.5, .5], [.9, .1]]],
    [[[.1, 0], [.9, .5]], [[.9, .5], [.1, 1]]],
    [[[.5, 0], [.1, .5]], [[.1, .5], [.5, 1]], [[.5, 1], [.9, .5]], [[.9, .5], [.5, 0]]],
    [[[.3, 0], [.3, 1]], [[.3, .5], [.9, .15]], [[.3, .5], [.9, .85]]],
    [[[.5, 0], [.5, 1]], [[.1, .35], [.9, .35]], [[.25, .7], [.75, .7]]],
    [[[.2, 0], [.8, 1]], [[.8, 0], [.2, 1]], [[.5, 0], [.5, .25]]],
    [[[.5, 1], [.5, .3]], [[.5, .3], [.1, 0]], [[.5, .3], [.9, 0]]],
    [[[.2, 0], [.2, 1]], [[.2, 0], [.8, .25]], [[.2, .5], [.8, .75]]],
    [[[.1, .1], [.9, .1]], [[.5, .1], [.5, 1]], [[.2, .55], [.5, .75]], [[.8, .55], [.5, .75]]],
    [[[.5, 0], [.5, 1]], [[.5, .5], [.15, .75]], [[.5, .3], [.85, .55]], [[.15, 0], [.85, 0]]],
  ];
  function golemBody(frame, o) {
    const pose = o.pose || 'stand', f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge > 0.5, step = o.step || 0;
    const breathe = pose === 'stand' && !step ? Math.round(1 - Math.cos(t)) : 0;
    const key = 'golemB6|' + pose + '|' + step + '|' + breathe + '|' + ch + '|' + (f === 7);
    if (GKC[key]) return GKC[key];
    const K = 1.3, RS = 1.25 * K, U = 280, UH = 280, c = mk(Math.round(U * RS), Math.round(UH * RS)), g = c.ctx; g.scale(RS, RS); g.__res = RS;   // drawn 1.3x up (about 18 blocks tall), still 20 px per block
    const CX = 140, FLOOR = 272, r = rng(7171);
    const P = { stand: { dy: 0, spread: 0 }, crouch: { dy: 12, spread: 6 }, land: { dy: 16, spread: 10 }, air: { dy: -2, spread: -4, tuck: 10 } }[pose];
    const BY = P.dy + breathe, T = 112 + BY, HIP = T + 112;
    // runes: big, few, each one different; a faint cold glow always, bright when it charges
    let runeN = 3;
    const rune = (x, y, sz) => { const R = RUNES[(runeN = (runeN * 5 + 3) % RUNES.length)], w = sz * 0.7;
      R.forEach((st) => { const p = st.map(([a, b]) => [x - w / 2 + a * w, y - sz / 2 + b * sz]); line_(g, p, '#0a0c0e', 2.4); line_(g, p, ch ? GK_CY[3] : GK_CY[1], 1.2); line_(g, p.map(([a, b]) => [a + 1.2, b + 1.2]), GOLEM[5], 0.5); }); };
    // a course of stone: a clean slab, a worn lit lip that overhangs a little, a shadow under it, a few pits
    let seedN = 600;
    const course = (x0, x1, y0, y1, col, lip) => { const L = lip == null ? 3 : lip, sd = seedN += 7;
      rect(g, x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, GOLEM[0]); rect(g, x0, y0, x1 - x0, y1 - y0, GOLEM[col]);
      rect(g, x0 - L, y0 - 1, x1 - x0 + 2 * L, 5, GOLEM[0]); rect(g, x0 - L + 1, y0, x1 - x0 + 2 * L - 2, 4, GOLEM[Math.min(6, col + 2)]);   // the lip
      rect(g, x0, y0 + 4, x1 - x0, 2, GOLEM[Math.max(0, col - 2)]); rect(g, x1 - 3, y0 + 6, 3, y1 - y0 - 6, GOLEM[Math.max(1, col - 1)]);
      const q = rng(sd); for (let i = 0; i < (x1 - x0) * (y1 - y0) / 140; i++) px(g, x0 + 2 + q() * (x1 - x0 - 4), y0 + 7 + q() * (y1 - y0 - 8), q() < 0.6 ? GOLEM[Math.max(0, col - 1)] : GOLEM[Math.min(6, col + 1)]); };
    // ---- legs: two short courses on broad feet ----
    [-1, 1].forEach((s) => { const lift = (step === s ? 12 : 0) + (P.tuck || 0), hx = CX + s * (42 + P.spread), fy = FLOOR - lift;
      course(hx - 26, hx + 26, HIP, fy - 16, 3, 2); course(hx - 34, hx + 34, fy - 16, fy, 2, 3); });
    // ---- the torso: four broad courses, squat and wide ----
    course(CX - 90, CX + 90, T, T + 30, 4, 4);
    course(CX - 86, CX + 86, T + 30, T + 60, 3, 3);
    course(CX - 80, CX + 80, T + 60, T + 88, 4, 3);
    course(CX - 70, CX + 70, T + 88, HIP, 3, 4);
    // big runes, spaced unevenly, not on every course
    [[-64, T + 17], [-38, T + 46], [40, T + 17], [64, T + 46], [-54, T + 74], [50, T + 74], [-18, T + 102], [26, T + 102]].forEach(([dx, y]) => rune(CX + dx, y, 18));
    // the chest core
    rect(g, CX - 18, T + 24, 36, 42, GOLEM[0]); rect(g, CX - 15, T + 27, 30, 36, GOLEM[2]); rect(g, CX - 10, T + 32, 20, 26, '#05070a'); rect(g, CX - 7, T + 35, 14, 20, ch ? GK_CY[3] : GK_CY[1]); rect(g, CX - 3, T + 39, 6, 12, ch ? '#ffffff' : GK_CY[2]);
    // iron bands
    [[T + 60, 86], [T + 88, 80]].forEach(([y, hw]) => { rect(g, CX - hw, y - 2, hw * 2, 5, IRON[2]); rect(g, CX - hw, y - 2, hw * 2, 1.2, IRON[4]); for (let x = CX - hw + 7; x < CX + hw; x += 16) { disc(g, x, y + 0.5, 1.5, IRON[3]); px(g, x - 0.5, y - 0.3, IRON[4]); } });
    // ---- shoulders: two stacked slabs each side with spikes ----
    [-1, 1].forEach((s) => { const a = CX + s * 80, b = CX + s * 124, x0 = Math.min(a, b), x1 = Math.max(a, b), y0 = T - 12;
      for (let k = 0; k < 3; k++) { const bx = x0 + 12 + k * 14, hh = 22 - Math.abs(k - 1) * 6; poly(g, [[bx - 7, y0 + 1], [bx + s * 2, y0 - hh], [bx + 7, y0 + 1]], GOLEM[0]); poly(g, [[bx - 5, y0 + 1], [bx + s * 2, y0 - hh + 3], [bx + 5, y0 + 1]], GOLEM[4]); poly(g, [[bx - 5, y0 + 1], [bx + s * 2, y0 - hh + 3], [bx, y0 + 1]], GOLEM[5]); }
      course(x0, x1, y0, y0 + 26, 4, 4); course(x0 + 4, x1 - 4, y0 + 26, y0 + 50, 3, 3); rune((x0 + x1) / 2, y0 + 38, 14);
      for (let k = 0; k < 7; k++) ell(g, x0 + 6 + k * 7, y0, 3.5, 1.6, MOSS[1 + (k % 3)]);
      rect(g, CX + s * 104 - 6, y0 + 46, 12, 10, GOLEM[0]); rect(g, CX + s * 104 - 4, y0 + 48, 8, 6, '#050506'); });
    // ---- the head: squat, sunk a little into the shoulders, a heavy brow, the great eye ----
    const HT = T - 62 - BY * 0.3, HB = T + 2;
    course(CX - 44, CX + 44, HT, HT + 16, 4, 4);
    course(CX - 40, CX + 40, HT + 16, HB - 14, 3, 2);
    course(CX - 36, CX + 36, HB - 14, HB, 2, 3);
    for (let k = 0; k < 4; k++) rect(g, CX - 24 + k * 14, HB - 10, 6, 7, GOLEM[0]);
    for (let k = 0; k < 7; k++) ell(g, CX - 38 + k * 12.5, HT, 4, 1.8, MOSS[1 + (k % 3)]);
    const ex = CX, ey = HT + 31;
    rect(g, ex - 18, ey - 13, 36, 26, GOLEM[0]); rect(g, ex - 15, ey - 10, 30, 20, '#05070a');
    if (f !== 7) { disc(g, ex, ey, 10, GK_CY[1]); disc(g, ex, ey, 7.5, GK_CY[2]); disc(g, ex - 1, ey - 1, 5, GK_CY[3]); disc(g, ex - 2.5, ey - 2.5, 2.2, ch ? '#ffffff' : GK_CY[4]); rect(g, ex - 1.5, ey - 8, 3, 16, '#06121a'); }
    else rect(g, ex - 13, ey, 26, 3, GK_CY[1]);
    // ---- age: a few clean cracks (lit when it charges), chips off the corners, moss in the joints ----
    [[[CX - 72, T + 6], [CX - 66, T + 20], [CX - 74, T + 28]], [[CX + 54, T + 64], [CX + 60, T + 80]], [[CX - 22, HT + 2], [CX - 16, HT + 12]]].forEach((p) => { line_(g, p, GOLEM[0], 2.2); if (ch) line_(g, p, GK_CY[3], 0.8); });
    g.save(); g.globalCompositeOperation = 'destination-out';
    [[CX - 90, T + 2, 4], [CX + 86, T + 58, 3], [CX + 70, HIP - 2, 3], [CX - 44, HT + 1, 3], [CX - 124, T - 10, 4]].forEach(([x, y, rr]) => { const R2 = 1 / RS; for (let yy = -rr; yy <= rr; yy += R2) { const w = rr - Math.abs(yy); g.fillRect(Math.round((x - w) * RS) / RS, Math.round((y + yy) * RS) / RS, Math.max(R2, Math.round(w * 2 * RS) / RS), R2); } });
    g.restore();
    for (const y of [T + 30, T + 60, T + 88]) for (let i = 0; i < 8; i++) ell(g, CX + (r() * 2 - 1) * 76, y + 1, 2 + r() * 3, 1.2, MOSS[Math.floor(r() * 4)]);
    for (let i = 0; i < 8; i++) { const x = CX + (r() * 2 - 1) * 60, y0 = HIP - 1, L = 6 + r() * 12, sw = Math.sin(t + i) * 2; taper(g, [[x, y0, 1.2], [x + sw * 0.5, y0 + L * 0.5, 0.8], [x + sw, y0 + L, 0.5]], MOSS[1 + (i % 3)]); }
    outline(c, '#050508'); texturize(c, 9090);
    c.cx = CX * RS; c.feet = FLOOR * RS; c.sock = [-1, 1].map((s) => [(CX + s * 104) * RS, (T + 44) * RS]);
    GKC[key] = c; return c;
  }
  // the cold lantern the left fist holds by its ring: iron frame, pale blue moonlight (lit false = dark)
  const moonLantern = (lit) => { const k = 'moonlant' + lit; if (GKC[k]) return GKC[k]; const R = 1.25 * 1.3, c = mk(Math.round(30 * R), Math.round(44 * R)), g = c.ctx; g.scale(R, R); g.__res = R;
    band(g, 15, 5, 3, 5, IRON[3]); rect(g, 14, 9, 2, 4, IRON[3]); rect(g, 5, 12, 20, 4, IRON[2]); rect(g, 5, 12, 20, 1, IRON[4]);
    rect(g, 6, 16, 18, 20, lit ? MOONL[2] : '#0a0c12'); if (lit) { rect(g, 9, 19, 12, 14, MOONL[3]); rect(g, 12, 22, 6, 8, MOONL[4]); }
    [6, 14, 22].forEach((x) => rect(g, x, 16, 2, 20, IRON[1])); rect(g, 5, 36, 20, 4, IRON[2]); poly(g, [[8, 40], [22, 40], [15, 44]], IRON[2]);
    outline(c, '#050508'); GKC[k] = c; return c; };
  const MOONST = ['#0c0d12', '#15171f', '#1f222c', '#2a2e3a', '#373c4a', '#474d5e', '#5c6376'];   // (3.30) dark moonstone
  const MOONL = ['#101c30', '#1e3456', '#3c6496', '#8ab8e8', '#e2f0ff'];                             // pale blue moonlight
  const SILVER = ['#4a5260', '#7c8696', '#b4bccb', '#e4eaf2'];
  // a stone fist on its chain, carved with a crescent; o2.ax/ay is the wrist cuff top. s = -1 left, 1 right
  const moonFist = (s, ch) => { const k = 'moonfist' + s + (ch ? 'c' : ''); if (GKC[k]) return GKC[k];
    const R = 1.25 * 1.3, c = mk(Math.round(70 * R), Math.round(80 * R)), g = c.ctx; g.scale(R, R); g.__res = R; const X = 35, GOL = MOONST;
    rect(g, X - 14, 2, 28, 12, IRON[2]); rect(g, X - 14, 2, 28, 2, IRON[4]); for (let k2 = 0; k2 < 4; k2++) disc(g, X - 10 + k2 * 6.6, 8, 1.3, IRON[4]);   // the iron cuff
    jpoly(g, [[X - 20, 14], [X + 20, 14], [X + 26, 30], [X + 26, 62], [X + 18, 74], [X - 18, 74], [X - 26, 62], [X - 26, 30]], '#07080c', 0.6, 31 + s);
    jpoly(g, [[X - 19, 15], [X + 19, 15], [X + 24, 30], [X + 24, 61], [X + 17, 72], [X - 17, 72], [X - 24, 61], [X - 24, 30]], GOL[3], 0.5, 32 + s);
    rect(g, X - 19, 16, 38, 4, GOL[5]);
    for (let k2 = 0; k2 < 4; k2++) { const kx = X - 18 + k2 * 12; ell(g, kx, 66, 6, 6, '#07080c'); ell(g, kx, 65.5, 5, 5, GOL[4]); ell(g, kx - 1.5, 64, 2.4, 2.2, GOL[5]); }   // knuckles
    jpoly(g, [[X - s * 24, 34], [X - s * 32, 44], [X - s * 30, 56], [X - s * 22, 52]], GOL[2], 0.4, 33 + s);                                                // the thumb
    band(g, X, 40, 9, 13, '#07080c', 0, 6.283); band(g, X + 3, 38, 8, 11.5, GOL[3], 0, 6.283);
    for (let yy = -12; yy <= 12; yy += 1 / R) for (let xx = -12; xx <= 12; xx += 1 / R) { const d1 = xx * xx + yy * yy, d2 = (xx - 5) ** 2 + (yy + 2) ** 2; if (d1 <= 144 && d1 >= 100 && d2 > 110) { g.fillStyle = ch ? MOONL[4] : SILVER[2]; g.fillRect(Math.round((X + xx) * R) / R, Math.round((40 + yy) * R) / R, 1 / R, 1 / R); } }   // a carved crescent inlaid with silver
    outline(c, '#050508'); texturize(c, 77 + s); c.ax = X * R; c.ay = 2 * R; GKC[k] = c; return c; };
  function moonBody(frame, o) {
    const GOLEM = MOONST, GK_CY = MOONL;
    const pose = o.pose || 'stand', f = ((frame % 12) + 12) % 12, t = f * 0.5236, ch = o.charge > 0.5, step = o.step || 0;
    const breathe = pose === 'stand' && !step ? Math.round(1 - Math.cos(t)) : 0;
    const nsp = o.spikes == null ? 12 : o.spikes, key = 'moonB1|' + pose + '|' + step + '|' + breathe + '|' + ch + '|' + nsp;
    if (GKC[key]) return GKC[key];
    const K = 1.3, RS = 1.25 * K, U = 280, UH = 336, c = mk(Math.round(U * RS), Math.round(UH * RS)), g = c.ctx; g.scale(RS, RS); g.__res = RS;   // drawn 1.3x up (about 18 blocks tall), still 20 px per block
    const CX = 140, FLOOR = 328, r = rng(7171);
    const P = { stand: { dy: 0, spread: 0 }, crouch: { dy: 12, spread: 6 }, land: { dy: 16, spread: 10 }, air: { dy: -2, spread: -4, tuck: 10 } }[pose];
    const BY = P.dy + breathe, T = 148 + BY, HIP = T + 112;
    // silver moon phases inlaid in the stone, each set in a dark ring; the moonlight in them brightens when it charges
    let phN = 0;
    const rune = (x, y, sz) => { const k = (phN++ * 3) % 8, R = sz * 0.5, lit = ch ? MOONL[4] : MOONL[3];
      disc(g, x, y, R + 2, '#07080c'); disc(g, x, y, R + 1, SILVER[1]); disc(g, x, y, R, '#0b0d14');
      const fr = [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25][k], side = k < 4 ? 1 : -1;   // new, waxing crescent, half, gibbous, full, then waning
      if (fr > 0) { const st = 1 / RS; for (let yy = -R; yy <= R; yy += st) for (let xx = -R; xx <= R; xx += st) { if (xx * xx + yy * yy > R * R) continue; const edge = Math.sqrt(Math.max(0, R * R - yy * yy)), term = edge * (1 - 2 * fr); if (side * xx > term) { g.fillStyle = (xx - side * R * 0.3) ** 2 + (yy + R * 0.3) ** 2 < R * R * 0.25 ? MOONL[4] : lit; g.fillRect(Math.round((x + xx) * RS) / RS, Math.round((y + yy) * RS) / RS, st, st); } } }
      else { band(g, x, y, R - 1.2, R, SILVER[2]); } };
    // a course of stone: a clean slab, a worn lit lip that overhangs a little, a shadow under it, a few pits
    let seedN = 600;
    const course = (x0, x1, y0, y1, col, lip) => { const L = lip == null ? 3 : lip, sd = seedN += 7;
      rect(g, x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, GOLEM[0]); rect(g, x0, y0, x1 - x0, y1 - y0, GOLEM[col]);
      rect(g, x0 - L, y0 - 1, x1 - x0 + 2 * L, 5, GOLEM[0]); rect(g, x0 - L + 1, y0, x1 - x0 + 2 * L - 2, 4, GOLEM[Math.min(6, col + 2)]);   // the lip
      rect(g, x0, y0 + 4, x1 - x0, 2, GOLEM[Math.max(0, col - 2)]); rect(g, x1 - 3, y0 + 6, 3, y1 - y0 - 6, GOLEM[Math.max(1, col - 1)]);
      const q = rng(sd); for (let i = 0; i < (x1 - x0) * (y1 - y0) / 140; i++) px(g, x0 + 2 + q() * (x1 - x0 - 4), y0 + 7 + q() * (y1 - y0 - 8), q() < 0.6 ? GOLEM[Math.max(0, col - 1)] : GOLEM[Math.min(6, col + 1)]); };
    // ---- (3.30b) a hewn, faceted body: chamfered plates of dark moonstone, rimmed in silver, mossy in the joins ----
    const facet = (pts, col, seed, rim) => { jpoly(g, pts, '#07080c', 0.5, seed); const c0 = pts.reduce((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length], [0, 0]);
      const inn = pts.map(([x, y]) => [x + (c0[0] - x) * 0.04, y + (c0[1] - y) * 0.04]); jpoly(g, inn, GOLEM[col], 0.4, seed + 1);
      // light from the upper left: the facet's upper-left edges lit, lower-right edges shaded
      for (let k = 0; k < inn.length; k++) { const a = inn[k], b = inn[(k + 1) % inn.length], nx = b[1] - a[1], ny = a[0] - b[0]; const lit = nx + ny < 0;
        line_(g, [a, b], lit ? GOLEM[Math.min(6, col + 2)] : GOLEM[Math.max(0, col - 2)], 1.6); if (rim && lit) line_(g, [[a[0] + 1, a[1] + 1], [b[0] + 1, b[1] + 1]], SILVER[1], 0.7); } };
    // legs: faceted columns on broad chamfered feet
    [-1, 1].forEach((s) => { const lift = (step === s ? 12 : 0) + (P.tuck || 0), hx = CX + s * (40 + P.spread), fy = FLOOR - lift;
      facet([[hx - 24, HIP - 4], [hx + 24, HIP - 4], [hx + 30, HIP + 14], [hx + 26, fy - 16], [hx - 26, fy - 16], [hx - 30, HIP + 14]], 3, 300 + s, true);
      facet([[hx - 30, fy - 18], [hx + 30, fy - 18], [hx + 40, fy - 8], [hx + 38, fy], [hx - 38, fy], [hx - 40, fy - 8]], 2, 320 + s, true); });
    // the torso: a broad chamfered chest narrowing to the waist, two great chest plates, three belly plates
    facet([[CX - 66, T - 6], [CX + 66, T - 6], [CX + 92, T + 18], [CX + 88, T + 62], [CX + 62, T + 96], [CX + 56, HIP], [CX - 56, HIP], [CX - 62, T + 96], [CX - 88, T + 62], [CX - 92, T + 18]], 2, 400, false);
    [-1, 1].forEach((s) => facet([[CX + s * 4, T + 2], [CX + s * 60, T + 2], [CX + s * 82, T + 22], [CX + s * 76, T + 56], [CX + s * 40, T + 68], [CX + s * 6, T + 60]].map(([x, y]) => [x, y]), 4, 410 + s, true));
    for (let k = 0; k < 3; k++) { const y0 = T + 70 + k * 22, w = 50 - k * 6; facet([[CX - w, y0], [CX + w, y0], [CX + w - 6, y0 + 19], [CX - w + 6, y0 + 19]], 3 - (k % 2), 430 + k, true); }
    // silver trim: studs along the chest plates' lower edges and a silver collar band
    for (let k = 0; k < 10; k++) { const s = k < 5 ? -1 : 1, q = (k % 5) / 4, x = CX + s * (8 + q * 64), y = T + 62 - q * 4 + (q > 0.6 ? -8 * (q - 0.6) * 5 : 0); disc(g, x, y, 1.6, '#07080c'); disc(g, x, y, 1.1, SILVER[2]); }
    band(g, CX, T + 60, 70, 73, SILVER[1], Math.PI * 1.2, Math.PI * 1.8); band(g, CX, T + 60, 71, 72, SILVER[3], Math.PI * 1.25, Math.PI * 1.75);
    // moon phases inlaid down the belly plates and on the chest plates
    [[-44, T + 30], [44, T + 30], [-24, T + 80], [24, T + 80], [0, T + 102], [-30, T + 124], [30, T + 124]].forEach(([dx, y]) => rune(CX + dx, y, 15));
    // the core: a moon-shaped socket at the breastbone
    band(g, CX, T + 34, 19, 22, MOONL[1]); band(g, CX, T + 34, 20, 21, MOONL[2]); disc(g, CX, T + 34, 18, '#07080c'); disc(g, CX, T + 34, 16, SILVER[2]); disc(g, CX, T + 34, 14, MOONL[3]); disc(g, CX - 1, T + 33, 11, ch ? '#ffffff' : MOONL[4]); disc(g, CX + 4, T + 37, 3, MOONL[3]); disc(g, CX - 5, T + 36, 2, MOONL[3]); disc(g, CX + 1, T + 28, 1.6, MOONL[3]);   // a full moon, bright, its seas faintly shown
    // shoulders: faceted pauldrons with spikes, rimmed in silver, thick moss
    [-1, 1].forEach((s) => { const x0 = CX + s * 70, x1 = CX + s * 124, y0 = T - 14;
      for (let k = 0; k < 3; k++) { const bx = x0 + s * (12 + k * 14), hh = 24 - Math.abs(k - 1) * 6; poly(g, [[bx - 7, y0 + 4], [bx + s * 3, y0 - hh], [bx + 7, y0 + 4]], '#07080c'); poly(g, [[bx - 5, y0 + 4], [bx + s * 3, y0 - hh + 3], [bx + 5, y0 + 4]], GOLEM[4]); poly(g, [[bx - 5, y0 + 4], [bx + s * 3, y0 - hh + 3], [bx, y0 + 4]], SILVER[1]); }
      facet([[x0, y0 + 2], [x0 + s * 30, y0 - 4], [x1, y0 + 12], [x1 + s * 4, y0 + 40], [x1 - s * 10, y0 + 56], [x0 + s * 6, y0 + 50], [x0 - s * 4, y0 + 24]], 4, 440 + s, true);
      for (let k = 0; k < 12; k++) ell(g, (x0 + x1) / 2 + (k - 6) * 4.5, y0 + 2 + Math.abs(k - 6) * 1.4, 4, 2.2, MOSS[k % 4]);
      rune((x0 + x1) / 2 + s * 2, y0 + 30, 14);
      rect(g, CX + s * 104 - 6, y0 + 46, 12, 10, '#07080c'); rect(g, CX + s * 104 - 4, y0 + 48, 8, 6, '#050506'); });
    // more moss: in every join, down the belly plates and over the feet
    g.globalCompositeOperation = 'source-atop';   // moss only where there is stone
    for (let i = 0; i < 70; i++) { const x = CX + (r() * 2 - 1) * 84, y = T + r() * 150; if (Math.hypot(x - CX, y - T - 34) < 26) continue; ell(g, x, y, 1.5 + r() * 3, 1 + r() * 1.6, MOSS[Math.floor(r() * 4)]); }
    g.globalCompositeOperation = 'source-over';
    // ---- the head: a carved serene face, eyes shut until it attacks, under a halo crown of moon spikes ----
    const HT = T - 50 - BY * 0.3, HB = T + 2, HX = CX, HYc = HT + 34, HS = 0.8;   // (3.30c) a smaller head, sunk into the shoulders; HS scales the halo with it
    // the halo behind the head: two thin silver hoops and twelve spikes fanning over the top, long and short in turn
    const spikes = [];
    for (let k = 0; k < 13; k++) { const th = Math.PI * 1.06 + k * (Math.PI * 0.88 / 12), up = Math.max(0, -Math.sin(th)), L = ((k % 2 ? 78 : 98) + up * 34) * HS; spikes.push([th, L, k === 6 ? 0 : k < 6 ? 2 * k + 1 : 2 * (12 - k) + 2]); }   // symmetrical, none below the shoulders; fired from the outside in, the top one last
    spikes.forEach(([th, L, k]) => { if (k >= nsp + (nsp >= 12 ? 1 : 0)) return; const x0 = HX + Math.cos(th) * 22, y0 = HYc + Math.sin(th) * 22, x1 = HX + Math.cos(th) * L, y1 = HYc + Math.sin(th) * L;
      taper(g, [[x0, y0, 2.2], [x1, y1, 0.8]], '#07080c'); taper(g, [[x0, y0, 1.5], [x1, y1, 0.4]], ch ? MOONL[3] : SILVER[2]); line_(g, [[x0, y0], [x1, y1]], ch ? MOONL[4] : SILVER[3], 0.5);
      poly(g, [[x1 + Math.cos(th) * 6, y1 + Math.sin(th) * 6], [x1 + Math.cos(th + 1.57) * 2.2, y1 + Math.sin(th + 1.57) * 2.2], [x1 - Math.cos(th) * 3, y1 - Math.sin(th) * 3], [x1 - Math.cos(th + 1.57) * 2.2, y1 - Math.sin(th + 1.57) * 2.2]], ch ? MOONL[4] : SILVER[3]); });   // a little diamond tip on each
    [[62, 2.2], [51, 1.7]].forEach(([rr, w]) => band(g, HX, HYc, rr - w, rr, SILVER[1], Math.PI * 1.0, Math.PI * 2.0));
    [[62, 2.2], [51, 1.7]].forEach(([rr, w]) => band(g, HX, HYc, rr - w * 0.5, rr, SILVER[2], Math.PI * 1.0, Math.PI * 2.0));
    // between the hoops: little crescents and beads in turn, mirrored left and right; filigree loops on the outer hoop
    for (let k = 0; k <= 16; k++) { const th = Math.PI * 1.0 + k * (Math.PI / 16), x = HX + Math.cos(th) * 56.5, y = HYc + Math.sin(th) * 56.5;
      if (k % 2) disc(g, x, y, 1.2, SILVER[3]); else { band(g, x, y, 1.6, 3, SILVER[2], th + 1.9, th + 4.4); } }
    for (let k = 0; k <= 12; k++) { const th = Math.PI * 1.0 + k * (Math.PI / 12); band(g, HX + Math.cos(th) * 65, HYc + Math.sin(th) * 65, 1.3, 2.6, SILVER[1], th - 1.6 + Math.PI, th + 1.6 + Math.PI); }
    // the neck, and the face: a tall carved temple mask, long and pointed at the chin, sorrowful: brows lifted in the middle,
    // eyes shut and slanting down, carved tears running from them, the mouth turned down
    // the face: a smooth stone helm, faceted not round, blank but for one long glowing slit (faint always, bright when
    // it attacks); silver tears run down from both ends of the slit
    const hp = [[-34, -26], [34, -26], [40, -10], [40, 14], [30, 30], [0, 36], [-30, 30], [-40, 14], [-40, -10]].map(([x, y]) => [HX + x, HYc + y]);
    poly(g, hp.map(([x, y]) => [x + (x - HX) * 0.07, y + (y - HYc) * 0.07]), '#07080c'); poly(g, hp, GOLEM[3]);
    poly(g, [[-32, -24], [0, -24], [0, 34], [-28, 28], [-38, 13], [-38, -9]].map(([x, y]) => [HX + x, HYc + y]), GOLEM[4]);   // the lit left half
    poly(g, [[-32, -24], [32, -24], [36, -14], [-36, -14]].map(([x, y]) => [HX + x, HYc + y]), GOLEM[5]);                      // the brow plane
    line_(g, [[HX, HYc - 24], [HX, HYc + 34]], GOLEM[2], 0.8);
    rect(g, HX - 34, HYc - 26, 68, 2, SILVER[2]);
    // silver trim: a line framing the helm's lower edge, studs at the cheeks
    line_(g, [[HX - 40, HYc + 14], [HX - 30, HYc + 30], [HX, HYc + 36], [HX + 30, HYc + 30], [HX + 40, HYc + 14]], SILVER[1], 1);
    [-1, 1].forEach((s2) => { disc(g, HX + s2 * 32, HYc + 6, 1.8, '#07080c'); disc(g, HX + s2 * 32, HYc + 6, 1.2, SILVER[2]); });
    // the slits: a cross. A vertical cut down the middle, and the two arms angled in, lower at the centre, which gives
    // it a hard, grieving look. Moonlight inside, faint always, bright when it attacks.
    const lit1 = ch ? MOONL[3] : MOONL[1], lit2 = ch ? MOONL[4] : MOONL[2];
    rect(g, HX - 4, HYc - 22, 8, 46, '#05060a'); rect(g, HX - 2, HYc - 20, 4, 42, lit1); rect(g, HX - 1, HYc - 14, 2, 30, lit2);
    [-1, 1].forEach((s2) => { const o_ = [HX + s2 * 32, HYc - 9], i_ = [HX + s2 * 3, HYc - 1];
      poly(g, [[o_[0], o_[1] - 4], [i_[0], i_[1] - 4], [i_[0], i_[1] + 4], [o_[0], o_[1] + 4]], '#05060a');
      poly(g, [[o_[0] - s2 * 2, o_[1] - 2], [i_[0], i_[1] - 2], [i_[0], i_[1] + 2], [o_[0] - s2 * 2, o_[1] + 2]], lit1);
      line_(g, [[o_[0] - s2 * 7, o_[1] + 1.5], [i_[0], i_[1]]], lit2, 1); });
    if (ch) { rect(g, HX - 1.5, HYc - 6, 3, 12, '#ffffff'); }
    // tears from both ends of the slit
    [-1, 1].forEach((s2) => { const tr = [[HX + s2 * 29, HYc - 4], [HX + s2 * 31, HYc + 8], [HX + s2 * 28, HYc + 18], [HX + s2 * 30, HYc + 27]];
      line_(g, tr, '#05060a', 2.2); line_(g, tr, ch ? MOONL[3] : SILVER[1], 0.8); disc(g, tr[3][0], tr[3][1] + 1, 1.5, ch ? MOONL[4] : SILVER[2]); });
    // the crown band across the brow: silver filigree, a crescent at the front cradling a glowing pearl
    band(g, HX, HYc + 20, 44, 48, SILVER[1], Math.PI * 1.26, Math.PI * 1.74); band(g, HX, HYc + 20, 45, 47, SILVER[2], Math.PI * 1.26, Math.PI * 1.74);
    for (let k = 0; k < 7; k++) { const th = Math.PI * 1.3 + k * (Math.PI * 0.4 / 6); band(g, HX + Math.cos(th) * 48, HYc + 20 + Math.sin(th) * 48, 1.5, 3, SILVER[2]); }
    const cy_ = HYc - 33; band(g, HX, cy_, 6, 10, '#07080c', Math.PI * 0.05, Math.PI * 0.95); band(g, HX, cy_, 7, 9.5, SILVER[3], Math.PI * 0.1, Math.PI * 0.9);   // the crescent, horns up
    disc(g, HX, cy_ + 1, 5, '#07080c'); disc(g, HX, cy_ + 1, 4, MOONL[3]); disc(g, HX - 1, cy_, 2.4, MOONL[4]); px(g, HX - 1.5, cy_ - 1, '#ffffff');
    // ---- age: a few cracks (lit when it charges), weed trailing from the waist ----
    [[[CX - 70, T + 8], [CX - 62, T + 22], [CX - 70, T + 34]], [[CX + 50, T + 74], [CX + 58, T + 88]]].forEach((p) => { line_(g, p, '#07080c', 2); if (ch) line_(g, p, MOONL[3], 0.8); });
    for (let i = 0; i < 12; i++) { const x = CX + (r() * 2 - 1) * 50, y0 = HIP - 1, L = 6 + r() * 14, sw = Math.sin(t + i) * 2; taper(g, [[x, y0, 1.2], [x + sw * 0.5, y0 + L * 0.5, 0.8], [x + sw, y0 + L, 0.5]], MOSS[1 + (i % 3)]); }
    outline(c, '#050508'); texturize(c, 9090);
    c.cx = CX * RS; c.feet = FLOOR * RS; c.sock = [-1, 1].map((s) => [(CX + s * 104) * RS, (T + 44) * RS]); c.halo = [HX * RS, HYc * RS, spikes.slice(0, nsp).map(([th, L]) => [th, L * RS])];
    GKC[key] = c; return c;
  }
  // one bone hand on its own (no chain), from the phase-2 painter at 2x the old size; anchor point = the shackle top
  const golemHand = (w, lit) => { const k = 'golemhand2' + w + (lit === false ? 'd' : ''); if (GKC[k]) return GKC[k];
    const HR = 2.7, hc = gravekeeperGod(0, { layer: 'hand', which: w, lit, res: HR, chains: 2 }), s = w === 'anchor' ? 1 : -1, top = (236 - 18) * HR, o2 = mk(hc.width, hc.height - top);
    o2.ctx.drawImage(hc, 0, top, hc.width, hc.height - top, 0, 0, hc.width, hc.height - top); texturize(o2, w === 'lantern' ? 61 : 62); o2.ax = (150 + s * 96) * HR; o2.ay = HR * 2; GKC[k] = o2; return o2; };
  // a chain of iron links from (x0, y0) to (x1, y1) in sprite pixels, sagging a little
  const golemChain = (g, x0, y0, x1, y1, sag) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 11));
    for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * (sag || 0), open_ = i % 2 === 0, a = Math.atan2(y1 - y0, x1 - x0);
      g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(open_ ? a : a + Math.PI / 2);
      g.fillStyle = '#050508'; g.fillRect(-7, -4, 14, 8); g.fillStyle = IRON[3]; g.fillRect(-6, -3, 12, 6); g.fillStyle = open_ ? '#050508' : IRON[4]; g.fillRect(-3, -1, 6, 2); g.fillStyle = IRON[4]; g.fillRect(-6, -3, 12, 1); g.restore(); } };
  function gravekeeperGolem(frame, o) {
    o = o || {};
    const f = ((frame % 12) + 12) % 12, t = f * 0.5236, MOON = !o.golem, body = MOON ? moonBody(frame, o) : golemBody(frame, o), out = mk(body.width + 2 * (o.margin || 150), body.height + 160), g = out.ctx;
    out.pxScale = 0.4; out.ox = o.margin || 150; out.oy = 40; out.feet = body.feet + out.oy; out.cx = body.cx + out.ox;
    const H = o.hands || {}, swing = o.pose === 'air' ? -14 : o.pose === 'land' ? 12 : 0;
    const hands = [];
    [['lantern', o.lantern !== false, 0], ['anchor', o.anchor !== false, 1]].forEach(([w, on, i]) => {
      const [sx, sy] = body.sock[i], s = i ? 1 : -1; if (!on) return;
      const d = H[w] || [0, 0], rx = out.ox + sx + s * 10 + Math.sin(t + i * 2) * 3 + d[0] * 1.25, ry = out.oy + sy + 8 + swing + d[1] * 1.25;
      hands.push([w, out.ox + sx, out.oy + sy, rx, ry]);
    });
    hands.forEach(([w, x0, y0, x1, y1]) => golemChain(g, x0, y0, x1, y1, Math.max(0, 30 - Math.hypot(x1 - x0, y1 - y0) * 0.05)));   // chains behind the body
    g.drawImage(body, out.ox, out.oy);
    hands.forEach(([w, x0, y0, x1, y1]) => { const h = MOON ? moonFist(w === 'anchor' ? 1 : -1, o.charge > 0.5) : golemHand(w, o.lit); g.drawImage(h, Math.round(x1 - h.ax), Math.round(y1 - h.ay));
      if (MOON && w === 'lantern') { const L = moonLantern(o.lit !== false), lx = Math.round(x1 + Math.sin(t) * 3), ly = Math.round(y1 - h.ay + h.height - 10); g.drawImage(L, lx - Math.round(L.width / 2), ly); } });
    [-1, 1].forEach((s, i) => { if ((i ? o.anchor : o.lantern) === false) { const [sx, sy] = body.sock[i]; golemChain(g, out.ox + sx, out.oy + sy, out.ox + sx + s * 6, out.oy + sy + 24, 0); } });   // a snapped chain end
    for (let i = 0; i < 16; i++) { const ph = ((Math.sin(i * 91.3) * 43758.5) % 1 + 1 + f / 12) % 1, x = Math.round(out.cx + Math.sin(i * 7.7) * 170 + Math.sin(ph * 12 + i) * 2), y = Math.round(out.oy + 160 - ph * 170), r2 = i % 3 ? 1 : 2;
      g.fillStyle = 'rgba(200,232,250,0.85)'; g.fillRect(x - r2, y, 1, 1); g.fillRect(x + r2, y, 1, 1); g.fillRect(x, y - r2, 1, 1); g.fillRect(x, y + r2, 1, 1); }
    return out;
  }
  const line_ = (g, pts, col, w) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) rect(g, x0 + (x1 - x0) * k / n - w / 2, y0 + (y1 - y0) * k / n - w / 2, w, w, col); } };
  root.BOSSART = { gkChain: golemChain, gkHand: golemHand, __gkGod: (f, o) => gravekeeperGod(f, o), grindmaw, frondwraith, scaldjaw, gravekeeper, lanternHand, anchorHand, mk, outline,
    moonBody, moonFist, moonLantern, godPx: gravekeeperGodPx };   // (v3s46) the parts the in-game fight draws itself
})(window);

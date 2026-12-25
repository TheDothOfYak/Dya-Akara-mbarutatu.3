// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/props.js
   Painted things that stand on the land, used by the map, the
   battlefields and the towns: trees, rocks, crystals, cactus and
   reeds, and the plated body of the Nekh'Vorran.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, A = SU.art, P = SU.paint, TAU = Math.PI * 2, clamp = SU.clamp;

  /* ======================= crystals, cactus, reeds ======================= */
  P.crystal = function (g, x, y, h, o) {
    o = o || {}; const R = SU.makeRng(o.seed || 1), C = (o.cols || ['#f4ecff', '#a48cf4', '#4a3a9c', '#1e1650']), n = o.n || 6, ps = [];
    if (o.glow !== false) P.glow(g, x, y - h * 0.3, h * 0.9, C[1], 0.5);
    for (let i = 0; i < n; i++) { const k = i / (n - 1) * 2 - 1; ps.push({ x: k * h * 0.34 + R.range(-0.05, 0.05) * h, h: h * (1 - Math.abs(k) * 0.55) * R.range(0.72, 1), w: h * R.range(0.075, 0.12), a: k * 0.42 + R.range(-0.08, 0.08), z: -Math.abs(k) }); }
    ps.sort((a, b) => a.z === b.z ? 0 : R.next() - 0.5).sort((a, b) => b.h - a.h).forEach(p => { g.save(); g.translate(x + p.x, y); g.rotate(p.a); const w = p.w, H = p.h, tip = H - w * 1.7, f = (pts, c0, c1) => { const gr = g.createLinearGradient(0, -H, 0, 0); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.fill(); };
      f([[-w, 0], [-w, -tip], [-w * 0.25, -tip - w * 0.2], [-w * 0.25, 0]], C[0], C[1]); f([[-w * 0.25, 0], [-w * 0.25, -tip - w * 0.2], [w * 0.5, -tip], [w * 0.5, 0]], C[1], C[2]); f([[w * 0.5, 0], [w * 0.5, -tip], [w, -tip + w * 0.3], [w, 0]], C[2], C[3]);
      f([[-w, -tip], [w * 0.1, -H], [-w * 0.25, -tip - w * 0.2]], '#ffffff', C[0]); f([[-w * 0.25, -tip - w * 0.2], [w * 0.1, -H], [w * 0.5, -tip]], C[0], C[1]); f([[w * 0.5, -tip], [w * 0.1, -H], [w, -tip + w * 0.3]], C[1], C[2]);
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = Math.max(0.5, w * 0.09); g.beginPath(); g.moveTo(-w * 0.25, -tip * 0.15); g.lineTo(-w * 0.25, -tip - w * 0.2); g.lineTo(w * 0.1, -H); g.stroke(); g.restore(); });
    for (let i = 0; i < 5; i++) { const s = h * R.range(0.03, 0.07), q = x + R.range(-0.5, 0.5) * h; g.fillStyle = C[R.int(1, 2)]; g.beginPath(); g.moveTo(q - s, y + s * 0.4); g.lineTo(q - s * 0.3, y - s * 1.3); g.lineTo(q + s, y + s * 0.4); g.fill(); g.fillStyle = C[0]; g.beginPath(); g.moveTo(q - s, y + s * 0.4); g.lineTo(q - s * 0.3, y - s * 1.3); g.lineTo(q - s * 0.2, y + s * 0.4); g.fill(); }
  };
  P.cactus = function (g, x, y, h, o) {
    const R = SU.makeRng((o && o.seed) || 1); g.lineCap = 'round';
    const arm = (pts, w) => { const cols = ['#1c3420', '#2f5a34', '#4f8444', '#86ac5c', '#c8d488'], off = [0.22, 0.1, -0.04, -0.2, -0.33], wd = [1, 0.86, 0.6, 0.3, 0.1]; cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = w * wd[i]; g.beginPath(); pts.forEach((p, k) => { const X = p[0] + off[i] * w * 0.8, Y = p[1] + (i ? -i * w * 0.015 : 0); k ? g.quadraticCurveTo(p[2] + off[i] * w * 0.8, p[3], X, Y) : g.moveTo(X, Y); }); g.stroke(); }); };
    const w = h * 0.2; arm([[x, y - w * 0.3], [x, y - h + w * 0.5, x, y - h * 0.5]], w);
    [[-1, R.range(0.36, 0.5), R.range(0.68, 0.84)], [1, R.range(0.3, 0.46), R.range(0.58, 0.76)]].forEach(([s, a, b]) => arm([[x + s * w * 0.3, y - h * a], [x + s * h * 0.27, y - h * b, x + s * h * 0.29, y - h * a]], w * 0.62));
    g.fillStyle = 'rgba(255,250,220,0.75)'; for (let i = 0; i < h * 0.7; i++) { const yy = y - R.range(0.08, 0.97) * h, xx = x + R.range(-0.42, 0.42) * w; g.fillRect(xx, yy, Math.max(0.6, h * 0.008), Math.max(0.8, h * 0.02)); }
    P.TREES.shadeflower = null; g.fillStyle = '#e87a9a'; for (let i = 0; i < 5; i++) { A.ell(g, x + R.range(-0.4, 0.4) * w, y - h + R.range(0, 0.2) * w, h * 0.025, h * 0.02); g.fill(); }
    g.fillStyle = '#ffd0d8'; A.ell(g, x - w * 0.1, y - h + w * 0.05, h * 0.014, h * 0.012); g.fill();
  };
  delete P.TREES.shadeflower;
  P.reeds = function (g, x, y, h, o) {
    const R = SU.makeRng((o && o.seed) || 1), w = (o && o.w) || h * 0.7; const gr = g.createRadialGradient(x, y, 0, x, y, w * 0.9); gr.addColorStop(0, 'rgba(120,160,150,0.55)'); gr.addColorStop(1, 'rgba(40,70,70,0)'); g.save(); g.translate(0, y * 0.72); g.scale(1, 0.28); g.fillStyle = gr; g.beginPath(); g.arc(x, y, w * 0.9, 0, TAU); g.fill(); g.restore();
    g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const k = i / 46, px = x + R.range(-0.5, 0.5) * w, hh = h * R.range(0.45, 1) * (1 - Math.abs(px - x) / w * 0.6), l = R.range(-0.3, 0.3), c = P.mix3([38, 50, 26], [196, 190, 104], clamp(k * 0.8 + (x - px) / w * 0.4 + R.range(-0.1, 0.2), 0, 1)); g.strokeStyle = `rgb(${c.map(v => v | 0)})`; g.lineWidth = Math.max(0.8, h * 0.024) * R.range(0.6, 1.1); g.beginPath(); g.moveTo(px, y + R.range(-1, 1) * h * 0.02); g.quadraticCurveTo(px, y - hh * 0.6, px + l * hh * 0.5, y - hh); g.stroke();
      if (i % 6 === 5) { const tx = px + l * hh * 0.5, ty = y - hh; g.lineWidth = h * 0.07; g.strokeStyle = '#3e2614'; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - l * h * 0.03, ty + h * 0.13); g.stroke(); g.lineWidth = h * 0.022; g.strokeStyle = '#b07a48'; g.beginPath(); g.moveTo(tx - h * 0.014, ty); g.lineTo(tx - l * h * 0.03 - h * 0.014, ty + h * 0.12); g.stroke(); } }
  };

  /* one painted thing on its own sheet: { c, x, y } with the foot of it at (x, y). Kept once made. */
  const propC = {};
  P.prop = function (kind, v, h, o) {
    h = Math.max(6, Math.round(h)); const key = kind + v + '_' + h + (o && o.key || ''); if (propC[key]) return propC[key];
    const w = Math.ceil(h * 1.7) + 8, H = Math.ceil(h * 1.22) + 8, c = A.canvas(w, H), g = c.getContext('2d'), x = w / 2, y = H - h * 0.12 - 4, sd = v * 37 + kind.length * 11 + 5;
    const T = (kd, pal, k, dx, dy) => P.tree(g, x + (dx || 0) * h, y + (dy || 0) * h, h * (k || 1), { kind: kd, pal, seed: sd + Math.round((dx || 0) * 100) });
    switch (kind) {
      case 'tree': T(v % 5 === 3 ? 'pine' : 'leaf', v % 5 === 3 ? 'pine' : v % 3 === 1 ? 'deep' : 'leaf', 1); break;
      case 'glowtree': T('leaf', 'glow', 1); { const R = SU.makeRng(sd); for (let i = 0; i < 9; i++) P.glow(g, x + R.range(-0.3, 0.3) * h, y - R.range(0.45, 0.9) * h, h * 0.07, '#a8fff0', 0.9); } break;
      case 'pine': T('pine', o && o.snow === false ? 'pine' : 'snow', 1); break;
      case 'autumn': T('leaf', 'red', 1); break;
      case 'palm': case 'fan': T('fan', 'fan', 1); break;
      case 'bush': T('bush', (o && o.pal) || 'leaf', 1); break;
      case 'deadtree': T('dead', 'leaf', 1); P.glow(g, x, y - h * 0.04, h * 0.14, '#ff7a2a', 0.7); break;
      case 'cactus': P.cactus(g, x, y, h, { seed: sd }); break;
      case 'reeds': P.reeds(g, x, y, h * 0.85, { seed: sd }); break;
      case 'crystal': P.crystal(g, x, y, h * 0.85, { seed: sd }); break;
      case 'shard': P.crystal(g, x, y, h * 0.9, { seed: sd, n: 4 + v % 3, cols: ['#f0d8ff', '#a060e8', '#46289a', '#180c40'] }); break;
      default: { const s = P.rock(h * 1.5, h * 0.95, Object.assign({ seed: sd, n: 2 + v % 3, moss: '#6a7a38' }, o && o.rock)); g.drawImage(s, x - s.width / 2, y - s.height * 0.94); }
    }
    return (propC[key] = { c, x, y, w, h: H });
  };

  /* the map's own obstacles, painted the same way (same sizes and feet as before) */
  const obC = {}, oldObstacle = A.obstacle;
  A.obstacle = function (kind, variant, ts) {
    if (kind === 'mountain' || kind === 'ridge') return oldObstacle(kind, variant, ts);
    const k = kind + '_' + (variant % 6) + '_' + ts; if (obC[k]) return obC[k];
    const W = ts * 2, H = ts * 2.4, c = A.canvas(W, H), g = c.getContext('2d'), cx = W / 2, gy = H - ts * 0.55, R = SU.makeRng(variant % 6 * 131 + kind.length * 7), ox = W / 2 - ts / 2, oy = gy - ts * 0.78;
    const put = (kd, v, h, dx, dy) => { const p = P.prop(kd, v, h); A.contact(g, cx + (dx + h * 0.012) , gy + dy, h * 0.4, h * 0.12, 0.42); g.drawImage(p.c, cx + dx - p.x, gy + dy - p.y); };
    if (kind === 'tree' || kind === 'glowtree') { const n = R.chance(0.6) ? 3 : 2; [[-0.3, -0.12, 0.72], [0.28, -0.05, 0.8], [-0.03, 0.08, 0.95]].slice(3 - n).forEach(([dx, dy, s], i) => put(kind, variant + i * 7 + 1, ts * s * 0.92, dx * ts, dy * ts)); }
    else if (kind === 'pine') [[-0.26, -0.06, 0.8], [0.24, -0.02, 0.92], [0, 0.08, 1.1]].slice(R.int(0, 1)).forEach(([dx, dy, s], i) => put('pine', variant + i * 5, ts * s, dx * ts, dy * ts));
    else if (kind === 'palm') put('palm', variant, ts * 0.98, 0, 0); else if (kind === 'deadtree') put('deadtree', variant, ts * 0.95, 0, 0);
    else if (kind === 'reeds') put('reeds', variant, ts * 0.62, 0, 0); else if (kind === 'crystal') put('crystal', variant, ts * 0.72, 0, 0); else put('rock', variant, ts * 0.62, 0, 0);
    return (obC[k] = { c, ox, oy });
  };

  /* ======================= the Nekh'Vorran: plate after plate along a curve ======================= */
  let ringL = null, ringR = null;
  P.wormRings = function () {
    if (ringL) return; const mk = lit => { const W = 128, H = 72, c = A.canvas(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data, N = P.noise('fbm2'), F = P.noise('fine');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x / W * 2 - 1, v = y / H, edge = Math.sqrt(Math.max(0, 1 - u * u)), back = 0.62 + edge * 0.34; if (v < 0.24 - (1 - edge) * 0.06 || v > back) continue; const k = (v - 0.1) / (back - 0.1);
        const a = Math.asin(u), ln = clamp(Math.cos(a - (lit ? -0.95 : 0.95)), 0, 1), rib = 0.55 + 0.45 * Math.sin(k * Math.PI * 0.9 + 0.25), n = P.samp(N, x * 1.3, y * 2) * 0.5 + P.samp(F, x * 3, y * 3) * 0.3, seam = P.sst(1, 0.86, k);
        const m = (0.16 + ln * 1.15) * rib * (0.85 + n) * (0.35 + seam * 0.65), rim = Math.pow(Math.abs(u), 7) * (u * (lit ? -1 : 1) > 0 ? 1 : 0.15) * 0.9, q = (y * W + x) * 4;
        d[q] = Math.min(255, 104 * m + 255 * rim); d[q + 1] = Math.min(255, 96 * m + 205 * rim); d[q + 2] = Math.min(255, 128 * m + 140 * rim); d[q + 3] = 255 * Math.min(1, (1 - Math.abs(u)) * 30) * P.sst(0.2, 0.26, v + (1 - edge) * 0.06); }
      g.putImageData(im, 0, 0);
      /* light that lives in the seams */
      g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const u = -0.72 + i * 0.24, x = (u + 1) * 64, y = 72 * (0.55 + Math.sqrt(1 - u * u) * 0.28); g.globalAlpha = 0.85 * (1 - Math.abs(u) * 0.5); g.drawImage(P.dot('#58c8ff'), x - 7, y - 5, 14, 10); }
      return c; };
    ringL = mk(true); ringR = mk(false);
  };
  /* pts: the curve from tail to mouth. w0: half its width. o: { t, sun:[x,y], sw (how much it moves), N, tail } */
  P.worm = function (g, pts, w0, o) {
    P.wormRings(); const N = o.N || 40, t = o.t || 0, sw = o.sw == null ? 1 : o.sw, ex = Math.max(1, 34 / N);
    const at = u => { const n = pts.length - 1, f = Math.min(n - 1e-6, u * n), i = Math.floor(f), k = f - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)], c = j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * k + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * k * k + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * k * k * k); return [c(0), c(1)]; };
    const al = g.globalAlpha; let last = at(0);
    for (let i = 1; i <= N; i++) { const u = i / N, p = at(u), ang = Math.atan2(p[1] - last[1], p[0] - last[0]), taper = o.tail ? 0.3 + 0.7 * P.sst(0, 0.45, u) : 1, w = w0 * taper * (0.92 + Math.sin(u * 2.6) * 0.32) * (u > 0.93 ? 1.02 + (u - 0.93) * 1.4 : 1) * (1 + Math.sin(t * 1.1 - u * 16) * 0.02 * sw);
      const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2), dx = o.sun[0] - p[0], dy = o.sun[1] - p[1], q = (nx * dx + ny * dy) / Math.hypot(dx, dy), k = clamp(0.5 + q * 0.7, 0, 1);
      g.save(); g.translate(p[0], p[1]); g.rotate(ang + Math.PI / 2); const hh = Math.max(w * 1.12 * ex, Math.hypot(p[0] - last[0], p[1] - last[1]) * 1.75); g.drawImage(k > 0.5 ? ringR : ringL, -w, -hh * 0.4, w * 2, hh); const m = Math.min(k, 1 - k) * 2; if (m > 0.05) { g.globalAlpha = al * m * 0.5; g.drawImage(k > 0.5 ? ringL : ringR, -w, -hh * 0.4, w * 2, hh); }
      if (i % Math.max(3, Math.round(N / 12)) === 0) { g.globalAlpha = al * 0.95; g.fillStyle = '#2c2438'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * w * 0.94, w * 0.05); g.quadraticCurveTo(sd * w * 1.3, w * 0.12, sd * w * 1.36, w * 0.58); g.quadraticCurveTo(sd * w * 1.12, w * 0.35, sd * w * 0.9, w * 0.38); g.fill(); } }
      g.restore(); last = p; }
    /* the mouth: rings of teeth round a lit throat */
    const p = at(1), q = at(0.975), ang = Math.atan2(p[1] - q[1], p[0] - q[0]), w = w0 * 1.24, open = 0.86 + Math.sin(t * 0.5) * 0.06 * sw + (o.bite || 0) * 0.3; g.save(); g.translate(p[0], p[1]); g.rotate(ang + Math.PI / 2); g.scale(1, 0.62);
    const gr = g.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 1.08); gr.addColorStop(0, '#02030a'); gr.addColorStop(0.45, '#0e2038'); gr.addColorStop(0.72, '#2c4a6c'); gr.addColorStop(0.9, '#8a7c98'); gr.addColorStop(1, '#30283e'); g.fillStyle = gr; A.ell(g, 0, 0, w * 1.06, w * 1.06); g.fill();
    for (let r = 0; r < 2; r++) { const n = 24 - r * 7, R1 = w * (0.96 - r * 0.24), R2 = w * (0.96 - r * 0.24 - 0.26 * open); for (let i = 0; i < n; i++) { const a = i / n * TAU + r * 0.2, da = 0.55 / n * TAU / 1.4, lit = 0.55 + 0.45 * Math.cos(a - 2.2); g.fillStyle = `rgb(${250 * lit | 0},${226 * lit | 0},${190 * lit | 0})`; g.beginPath(); g.moveTo(Math.cos(a - da) * R1, Math.sin(a - da) * R1); g.quadraticCurveTo(Math.cos(a) * R2 * 1.1, Math.sin(a) * R2 * 1.1, Math.cos(a + 0.05) * R2, Math.sin(a + 0.05) * R2); g.quadraticCurveTo(Math.cos(a + da) * R2 * 1.2, Math.sin(a + da) * R2 * 1.2, Math.cos(a + da) * R1, Math.sin(a + da) * R1); g.fill(); } }
    g.restore(); P.glow(g, p[0], p[1], w * 1.5, '#58c8ff', al * (0.32 + 0.12 * Math.sin(t * 0.9) * sw));
  };
  /* the same worm as a creature: rearing out of the ground, or lying long across a battlefield */
  A.CREATURE.nekh = function (ctx, S_, t, o) {
    const st = o.stretch || 1, flat = !!o.flat, up = o.pose === 'attack' ? Math.sin(Math.min(1, o.poseT || 0) * Math.PI) : 0, w = Math.sin(t * 1.4), v = Math.sin(t * 1.1 + 1); let pts;
    if (flat) { const x0 = -26 * st; pts = []; for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push([(x0 + (4 - x0) * u) * S_, (-8 - Math.abs(Math.sin(u * 5.4 + 0.4)) * 9 + Math.sin(u * 9 - t * 1.6) * 1.2) * S_]); } pts.push([12 * S_ + up * 6 * S_, (-22 - w - up * 6) * S_], [20 * S_ + up * 12 * S_, (-24 - w + up * 8) * S_]); }
    else pts = [[-14 * S_, 5 * S_], [-20 * S_, -24 * S_], [(-10 + w) * S_, (-46 + v) * S_], [(8 + w * 1.4 + up * 6) * S_, (-46 + v - up * 2) * S_], [(20 + w * 2 + up * 10) * S_, (-33 + v * 1.4 + up * 8) * S_]];
    ctx.save(); if (!o.noShadow || flat) A.contact(ctx, flat ? -11 * st * S_ : -6 * S_, 0, (flat ? 17 * st : 20) * S_, 5 * S_, 0.5);
    P.worm(ctx, pts, (flat ? 7.6 : 7) * S_, { t, sun: [-300 * S_, -500 * S_], N: flat ? 46 : 30, tail: flat, bite: up });
    if (!flat) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, s = S_ * (3 + (i * 7 % 4)); ctx.fillStyle = i % 2 ? '#5a4a40' : '#3e322c'; A.ell(ctx, -14 * S_ + Math.cos(a) * 11 * S_, 1.5 * S_ + Math.sin(a) * 3 * S_, s, s * 0.55); if (Math.sin(a) > -0.2) ctx.fill(); } }
    ctx.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);

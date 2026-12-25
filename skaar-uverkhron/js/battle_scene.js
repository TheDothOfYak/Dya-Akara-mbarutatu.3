// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/battle_scene.js
   The place a battle happens: the field laid out with depth, the
   ground painted for its land, the sky and country behind it,
   town walls with real thickness, lit creatures with their cast
   shadows, and everything that flies about: dust, sparks, embers,
   snow and song. Only draws; the rules live in battle.js.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, D = SU.data, A = SU.art, P = SU.paint, BT = SU.battle, TAU = Math.PI * 2, clamp = SU.clamp, lerp = SU.lerp;
  const BS = SU.battleScene = {};
  const Q3 = Math.sqrt(3), S0 = 0.8;
  const pal = (o, d) => Object.assign({}, d, o);

  /* ======================= the field, laid out with depth =======================
     Field places are measured in hex sizes. On a wide screen the armies stand left and right;
     on a tall one (a phone held upright) the field is turned, so yours stands at the bottom. */
  BS.geo = function (w, h, B) {
    const FW = Q3 * (B.cols + 0.5), FH = 1.5 * (B.rows - 1) + 2, port = h > w * 1.1, DU = port ? FH : FW, DV = port ? FW : FH, ys = port ? 0.8 : 0.6;
    const small = h < 480, bot = port ? 128 : small ? 46 : 62, sky = port ? 118 : small ? 62 : Math.max(120, h * 0.24), len = ys * (S0 + 1) / 2 * DV;
    const R = Math.min((w - (port ? 8 : 28)) / DU, (h - bot - sky) / len), top = h - bot - len * R;
    return { R, w, h, port, DU, DV, FW, ys, top, cx: w / 2, foot: h - bot, small };
  };
  const depth = (G, V) => S0 + (1 - S0) * V / G.DV;
  /* a place on the field (X across the rows, Y down them) → the screen; s is how big things look there */
  BS.at = function (G, X, Y) { const U = G.port ? Y : X, V = G.port ? G.FW - X : Y, s = depth(G, V); return { x: G.cx + (U - G.DU / 2) * G.R * s, y: G.top + G.ys * G.R * (S0 * V + (1 - S0) * V * V / (2 * G.DV)), s, R: G.R * s }; };
  BS.cell = (c, r) => [Q3 * (c + 0.5 + 0.5 * (r & 1)), 1 + 1.5 * r];
  BS.hex = function (g, G, c, r, k) { const [X, Y] = BS.cell(c, r); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, p = BS.at(G, X + Math.cos(a) * k, Y + Math.sin(a) * k); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); } g.closePath(); };

  /* ======================= what each land looks like ======================= */
  const LAND = {
    grass: { lo: '#24401e', base: '#4f7430', hi: '#a4b654', patch: '#7a6238', pk: 0.32, prop: 'tree', tuft: ['#1e3416', '#b8c860'], flower: 1, far: { low: '#7a9444', high: '#93905c', rock: '#7f7670', snow: '#fff6ea', wood: '#2f5232', water: '#4a6a88' }, tree: 0.6, sharp: 0.62 },
    dirt: { lo: '#4a3320', base: '#80603a', hi: '#c09a62', patch: '#5c6a30', pk: 0.3, prop: 'autumn', tuft: ['#4a3a1c', '#c8a85a'], far: { low: '#9a7c48', high: '#a88a60', rock: '#84705e', snow: '#fff2e0', wood: '#6a4a2a', water: '#5a6a78' }, tree: 0.45, sharp: 0.66 },
    rough: { lo: '#3c3a38', base: '#716c62', hi: '#b2a890', patch: '#5a6a38', pk: 0.3, prop: 'rock', tuft: ['#34381e', '#a4a45c'], stones: 3, far: { low: '#7a7c58', high: '#8a8478', rock: '#76706c', snow: '#f6f2f0', wood: '#3a4c34', water: '#4c6274' }, tree: 0.4, sharp: 0.95 },
    sand: { lo: '#a07840', base: '#d4ae6c', hi: '#ffe2a4', patch: '#b88850', pk: 0.3, prop: 'cactus', ripple: 1, far: { low: '#d8b070', high: '#c08a58', rock: '#b06a4a', snow: '#fff0d0', wood: '#8a8a4a', water: '#5a9aa0' }, tree: 0.2, sharp: 0.7, mesa: 0.8 },
    snow: { lo: '#7e98c4', base: '#ccd8ec', hi: '#ffffff', patch: '#a4b8d8', pk: 0.35, prop: 'pine', drift: 1, far: { low: '#dce6f4', high: '#f0f4fc', rock: '#7c86a0', snow: '#ffffff', wood: '#3e5a68', water: '#7aa4cc' }, tree: 0.55, sharp: 0.9, snowAt: 0.35 },
    swamp: { lo: '#1c2a1c', base: '#42542e', hi: '#8a9a4c', patch: '#4a3e24', pk: 0.4, prop: 'reeds', pools: '#3c5a58', tuft: ['#1c2a14', '#94a04c'], far: { low: '#5a6e3c', high: '#6a7048', rock: '#5a5a50', snow: '#e0e0d0', wood: '#22382a', water: '#3e5c5c' }, tree: 0.75, sharp: 0.35, water: 0.4 },
    ash: { lo: '#1c1416', base: '#4a3a38', hi: '#8a7468', patch: '#2a2022', pk: 0.4, prop: 'deadtree', crack: ['#ff7a2a', 1], far: { low: '#4c3c3a', high: '#6a524a', rock: '#3a2e30', snow: '#8a6a60', wood: '#241c1e', water: '#c84a1a' }, tree: 0.25, sharp: 1, water: 0.2 },
    dusk: { lo: '#1a1430', base: '#423660', hi: '#7e6ca4', patch: '#2c2648', pk: 0.4, prop: 'shard', crack: ['#9a7cff', 0.8], far: { low: '#4c4070', high: '#6a5a8c', rock: '#4a3e68', snow: '#d8ccff', wood: '#2a2450', water: '#6a5ac0' }, tree: 0.3, sharp: 0.95, water: 0.22 },
    moon: { lo: '#5c5a70', base: '#a09cb0', hi: '#ece8f4', patch: '#827e96', pk: 0.35, prop: 'crystal', craters: 1, far: { low: '#a8a4b4', high: '#c0bccc', rock: '#8a8698', snow: '#f4f0ff', wood: '#7a7690', water: '#6a6880' }, tree: 0, sharp: 0.6 },
  };
  LAND.water = pal({}, LAND.grass);
  /* the air of each world */
  const AIR = {
    velki: { top: '#2a2c5e', mid: '#9a6a86', low: '#ffc08a', sun: [0.2, 0.8], sunCol: '#ffe0a0', stars: 90, lit: '#ffdcae', dark: '#7a5878', rim: '#fff0c8', cover: 0.5, haze: '#ecb090', warm: 'rgba(255,214,150,0.7)', cool: 'rgba(34,18,58,0.55)', tint: '#ffb070', worlds: [['xikia', 0.74, 0.3, 0.13], ['leotik', 0.9, 0.16, 0.06]], light: [1.18, 0.98, 0.78], shade: [0.42, 0.38, 0.52] },
    xikia: { top: '#2a5aa0', mid: '#76aad8', low: '#e4f2f4', sun: [0.2, 0.6], sunCol: '#fff6d8', stars: 0, lit: '#ffffff', dark: '#8aa0c4', rim: '#ffffff', cover: 0.56, haze: '#cfe2ee', warm: 'rgba(255,246,214,0.66)', cool: 'rgba(24,34,74,0.5)', tint: '#bfe0ff', worlds: [['velki', 0.76, 0.34, 0.2]], light: [1.14, 1.08, 0.94], shade: [0.42, 0.46, 0.58] },
    leotik: { top: '#24524c', mid: '#8aa86a', low: '#fbe6a0', sun: [0.2, 0.7], sunCol: '#fff0a8', stars: 0, lit: '#fff4c8', dark: '#7a8a62', rim: '#fffbe0', cover: 0.6, haze: '#dcd898', warm: 'rgba(255,240,170,0.66)', cool: 'rgba(16,40,40,0.55)', tint: '#e0f090', worlds: [['velki', 0.8, 0.26, 0.11], ['xikia', 0.62, 0.16, 0.05]], light: [1.16, 1.06, 0.76], shade: [0.38, 0.45, 0.42] },
    kalo: { top: '#04040c', mid: '#0c0e22', low: '#262a4a', sun: [0.16, 0.5], sunCol: '#e8ecff', stars: 520, lit: '#c8d0ff', dark: '#404870', rim: '#ffffff', cover: 0, haze: '#3c4066', warm: 'rgba(240,244,255,0.7)', cool: 'rgba(6,6,26,0.66)', tint: '#a8b4ff', worlds: [['velki', 0.72, 0.44, 0.36]], light: [1.12, 1.1, 1.14], shade: [0.22, 0.24, 0.38], glow: 0.35 },
  };
  BS.AIR = AIR; BS.LAND = LAND;
  BS.air = B => AIR[(D.LAYERS[B.layer] || D.LAYERS[0]).id] || AIR.velki;
  const landOf = B => LAND[B.terrain] || LAND.grass;

  /* ======================= painting the place (once a battle) ======================= */
  let back = null;
  BS.free = () => { back = null; };
  BS.backdrop = function (G, B, dpr) {
    const key = [B.terrain, B.layer, G.w, G.h, dpr, !!B.siege, B.x, B.y].join('|'); if (back && back.key === key) return back;
    const a = BS.air(B), L = landOf(B), W = G.w, H = G.h, q = Math.min(dpr, 1600 / Math.max(W, H)), seed = Math.abs((B.x || 0) * 7 + (B.y || 0) * 13 + B.terrain.length * 5) % 97 + 1, R = SU.makeRng(seed), skyH = Math.ceil(G.top + 30);
    const out = { key, air: a, land: L };
    /* sky, with the other worlds in it */
    const sk = P.sky(W * 0.6, skyH * 0.6, { top: a.top, mid: a.mid, low: a.low, sun: a.sun, sunCol: a.sunCol, stars: a.stars, seed, glow: a.glow, river: [0.7, 0.6, 1] }), sky = A.canvas(W * q, skyH * q), g0 = sky.getContext('2d'); g0.scale(q, q); g0.imageSmoothingQuality = 'high'; g0.drawImage(sk, 0, 0, W, skyH);
    a.worlds.forEach(([id, x, y, r]) => { const rr = Math.min(skyH, W * 0.3) * r * 1.5, w = P.world(rr * q, Object.assign({ lx: a.sun[0] - x, ly: a.sun[1] - y + 0.15, lz: 0.3, night: 0.03, ghost: 0.12, soft: 0.25 }, P.WORLDS[id])); g0.globalAlpha = id === 'kalo' || a.stars > 100 ? 1 : 0.62; g0.drawImage(w, x * W - w.mid / q, y * skyH - w.mid / q, w.width / q, w.height / q); g0.globalAlpha = 1; });
    out.sky = sky; out.skyH = skyH;
    if (a.cover) out.clouds = P.clouds(Math.min(1000, W), 220, { lit: a.lit, dark: a.dark, rim: a.rim, cover: a.cover, sun: [a.sun[0], 0.9], seed: seed % 7 + 2 });
    out.mist = P.clouds(600, 110, { lit: a.haze, dark: A.mix(a.haze, '#403858', 0.25), rim: '#ffffff', cover: 0.62, sun: [0.2, 0.2], seed: 4, alpha: 0.55 });
    /* the country behind */
    const c = A.canvas(W * q, H * q), g = c.getContext('2d'); g.scale(q, q); g.imageSmoothingQuality = 'high';
    const far = P.landscape(Math.min(W * q, 1100), Math.min(W * q, 1100) * skyH / W, { land: { seed: seed % 23, hills: 0.4, sharp: L.sharp, mesa: L.mesa, water: L.water == null ? 0.24 : L.water, snow: L.snowAt == null ? 0.78 : L.snowAt, tree: L.tree, cols: Object.assign({ sun: a.sunCol, shade: a.dark }, L.far), sun: [-0.7, 0.36, 0.2] }, view: { x: 40 + seed * 11, y: 90 + seed * 7, h: 1.02, horizon: 0.62, ang: seed, far: 430, tall: clamp(44 * skyH / 230, 40, 78), near: 40, fov: 0.62 }, haze: a.haze, hazeLow: a.haze, sunX: a.sun[0], sunCol: a.sunCol, gleam: a.low, air: 1 });
    g.drawImage(far, 0, 0, W, skyH);
    /* the ground we fight on, painted dot by dot in the field's own depth */
    const edgeAt = x => P.samp(P.noise('fbm2'), x / G.R * 3 + seed * 9, 3) * G.R * 0.5 - G.R * 0.55, y0 = Math.floor(G.top - G.R * 1.2), gw = Math.ceil(W * q), gh = Math.ceil((H - y0) * q), gc = A.canvas(gw, gh), gg = gc.getContext('2d'), im = gg.createImageData(gw, gh), d = im.data;
    const N = P.noise('fbm'), N2 = P.noise('fbm2'), F = P.noise('fine'), RG = P.noise('ridge'), rgb = P.rgb, mix3 = P.mix3, sst = P.sst, lo = rgb(L.lo), ba = rgb(L.base), hi = rgb(L.hi), pa = rgb(L.patch), li = a.light, sh = a.shade, ck = L.crack && rgb(L.crack[0]), pl = L.pools && rgb(L.pools), skyc = rgb(a.low), hz = rgb(a.haze), o1 = seed * 31;
    const craters = L.craters ? Array.from({ length: 34 }, () => [R.range(-1, G.DU + 1), R.range(-2, G.DV + 2), Math.pow(R.next(), 2.2) * 2 + 0.3]) : null;
    const e1 = (1 - S0) / G.DV; const depthAt = (U, V) => { let h = P.samp(N, U * 26 + o1, V * 26) * 0.55 + P.samp(F, U * 22, V * 22 + o1) * 0.3 + P.samp(F, U * 58, V * 58) * 0.2; if (L.ripple) h += Math.sin(V * 7 + U * 1.6 + P.samp(N, U * 9, V * 9) * 9) * 0.16; if (L.drift) h = P.samp(N, U * 7 + V * 4, V * 13 + o1) * 1.5 + h * 0.4; if (craters) for (const k of craters) { const r = Math.hypot(U - k[0], V - k[1]) / k[2]; if (r < 1.5) h += (r < 1 ? r * r * 0.9 - 0.7 : (1.5 - r) * 0.4) * Math.min(1, k[2]); } return h; };
    for (let py = 0; py < gh; py++) { const y = y0 + py / q, qv = (y - G.top) / (G.ys * G.R), V = (-S0 + Math.sqrt(Math.max(0, S0 * S0 + 2 * e1 * qv))) / e1, s = S0 + e1 * V, near = clamp((y - G.top) / (H - G.top), 0, 1), fog = Math.pow(1 - near, 5) * 0.5;
      for (let px = 0; px < gw; px++) { const x = px / q; if (y < G.top + edgeAt(x)) continue; const U = (x - G.cx) / (G.R * s) + G.DU / 2, i = (py * gw + px) * 4;
        const big = P.samp(N2, U * 9 + o1, V * 9 + 50), mid = P.samp(N, U * 30, V * 30 + o1), fine = P.samp(F, U * 46, V * 46), h0 = depthAt(U, V), dx = h0 - depthAt(U - 0.09, V), dy = h0 - depthAt(U, V - 0.09);
        const v = clamp(0.5 + big * 0.7 + mid * 0.5 + fine * 0.35, 0, 1); let col = v < 0.5 ? mix3(lo, ba, v * 2) : mix3(ba, hi, v * 2 - 1); const pt = sst(L.pk * 0.5, L.pk, P.samp(N, U * 12 + 200, V * 12 + o1) + fine * 0.1); if (pt > 0) col = mix3(col, [pa[0] * (0.8 + v * 0.5), pa[1] * (0.8 + v * 0.5), pa[2] * (0.8 + v * 0.5)], pt * 0.75);
        let k = clamp(0.62 + dx * 1.5 + dy * 1.1, 0, 1.35), er = 0, eg = 0, eb = 0;
        if (ck) { const z = P.samp(RG, U * 13 + o1, V * 13), c1 = sst(0.8, 0.92, z) * sst(-0.05, 0.15, P.samp(N2, U * 8, V * 8 + 90)); if (z > 0.66) k *= 1 - sst(0.66, 0.84, z) * 0.45; er = ck[0] * c1 * L.crack[1]; eg = ck[1] * c1 * L.crack[1]; eb = ck[2] * c1 * L.crack[1]; }
        if (pl) { const z = sst(0.1, 0.16, P.samp(N, U * 10 + 300, V * 14 + o1) + fine * 0.03); if (z > 0) { const gl = 0.25 + clamp(P.samp(F, U * 9, V * 46) * 1.4, 0, 0.5); col = mix3(col, mix3(pl, skyc, gl), z); k = lerp(k, 0.8, z); } }
        const vg = 1.04 - Math.pow(Math.abs(x / W - 0.46) * 1.7, 3) * 0.35 - near * 0.12, m0 = (sh[0] + li[0] * k) * vg, m1 = (sh[1] + li[1] * k) * vg, m2 = (sh[2] + li[2] * k) * vg; col = [col[0] * m0 * 0.86 + er, col[1] * m1 * 0.86 + eg, col[2] * m2 * 0.86 + eb];
        const f2 = fog * (0.6 + 0.6 * Math.exp(-Math.abs(x / W - a.sun[0]) * 3)); d[i] = col[0] + (hz[0] - col[0]) * f2; d[i + 1] = col[1] + (hz[1] - col[1]) * f2; d[i + 2] = col[2] + (hz[2] - col[2]) * f2; d[i + 3] = 255; } }
    gg.putImageData(im, 0, 0);
    /* the brow at the far edge: the land's own trees or rocks, with haze between them */
    const row = (n, sz, y, al, tint) => { for (let i = 0; i < n; i++) { const x = (i + R.range(-0.4, 0.4)) / (n - 1) * W, edge = Math.abs(x / W - 0.5) * 2; if (R.next() > 0.35 + edge * 0.6) continue; const kd = R.chance(0.22) ? 'rock' : L.prop, h = sz * G.R * R.range(0.7, 1.15) * (0.75 + edge * 0.55) * (kd === 'rock' ? 0.55 : kd === 'reeds' ? 0.7 : 1), p = P.prop(kd, R.int(0, 5), Math.round(h * q / 6) * 6, kd === 'rock' ? { key: B.terrain, rock: { col: L.far.rock, moss: L.tuft ? L.base : null } } : null), k = h / (Math.round(h * q / 6) * 6), yy = G.top + edgeAt(x) + y + G.R * 0.12;
      if (tint) { const t = A.canvas(p.c.width, p.c.height), tg = t.getContext('2d'); tg.drawImage(p.c, 0, 0); tg.globalCompositeOperation = 'source-atop'; tg.globalAlpha = tint; tg.fillStyle = a.haze; tg.fillRect(0, 0, t.width, t.height); g.drawImage(t, x - p.x * k, yy - p.y * k, p.w * k, p.h * k); } else { A.contact(g, x + h * 0.15, yy, h * 0.4, h * 0.1, 0.4); g.drawImage(p.c, x - p.x * k, yy - p.y * k, p.w * k, p.h * k); } } };
    row(34, 2, -G.R * 0.15, 1, 0.42); if (B.siege) townBehind(g, G, a, q, R, edgeAt); g.drawImage(gc, 0, y0, gw / q, gh / q); row(26, 2.3, G.R * 0.1, 1, 0.1);
    scatter(g, G, L, a, R);
    /* the near corners fall into shade */
    const vg = P.vignette(W, H, 0.55, '#0c0818'); g.save(); g.beginPath(); g.rect(0, G.top, W, H); g.clip(); g.globalAlpha = 0.8; g.drawImage(vg, 0, 0, W, H); g.restore();
    /* the faint net of hexes, lit on one side so it looks pressed into the ground */
    for (let r = 0; r < B.rows; r++) for (let cc = 0; cc < B.cols; cc++) { g.beginPath(); BS.hex(g, G, cc, r, 0.965); g.lineWidth = Math.max(0.8, G.R * 0.03); g.strokeStyle = 'rgba(8,4,18,0.2)'; g.stroke(); g.save(); g.translate(0.7, 0.9); g.lineWidth = 0.7; g.strokeStyle = 'rgba(255,244,214,0.1)'; g.stroke(); g.restore(); }
    out.front = c; return (back = out);
  };
  function scatter(g, G, L, a, R) {
    const n = Math.round(G.w * (G.h - G.top) / 620), list = Array.from({ length: n }, () => [R.range(-1, G.DU + 1), Math.sqrt(R.next()) * (G.DV + 4) - 0.6]).sort((p, q) => p[1] - q[1]);
    for (const [U, V] of list) { const p = G.port ? BS.at(G, G.FW - V, U) : BS.at(G, U, V), s = p.R; if (p.x < -10 || p.x > G.w + 10 || p.y > G.h + 10) continue;
      if (L.tuft && R.chance(0.86)) { const A_ = P.rgb(L.tuft[0]), B_ = P.rgb(L.tuft[1]), m = R.int(4, 8), h = s * R.range(0.12, 0.27); for (let i = 0; i < m; i++) { const c = P.mix3(A_, B_, Math.pow(R.next(), 1.4)), l = R.range(-0.7, 0.8); g.strokeStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.lineWidth = Math.max(0.7, s * 0.022); g.beginPath(); const bx = p.x + (i - m / 2) * s * 0.03; g.moveTo(bx, p.y); g.quadraticCurveTo(bx + l * h * 0.1, p.y - h * 0.6, bx + l * h * 0.55, p.y - h * R.range(0.7, 1.1)); g.stroke(); }
        if (L.flower && R.chance(0.1)) { g.fillStyle = R.pick(['#fff0a0', '#ffffff', '#f0a0c8', '#c0a8ff']); for (let i = 0; i < 3; i++) { A.ell(g, p.x + R.range(-0.14, 0.14) * s, p.y - h * R.range(0.6, 1.1), s * 0.035, s * 0.03); g.fill(); } } }
      else if (R.chance(L.stones ? 0.5 : 0.24)) { const v = R.int(0, 7), key = 'peb' + v, z = Math.round(s * R.range(0.18, 0.44)), k = P.prop('rock', v, Math.max(8, z), { key: 'p' + L.base, rock: { col: L.far.rock, moss: null, snow: L.drift ? '#f4f8ff' : null } }); A.contact(g, p.x + z * 0.2, p.y, z * 0.8, z * 0.24, 0.4); g.drawImage(k.c, p.x - k.x, p.y - k.y); } }
  }
  /* in a siege the town itself stands behind its wall */
  function townBehind(g, G, a, q, R, edgeAt) {
    const c = A.canvas(G.w * q, G.top * q + 60 * q), b = c.getContext('2d'); b.scale(q, q); const n = 9; for (let i = 0; i < n; i++) { const x = G.port ? G.w * (0.1 + 0.8 * i / (n - 1)) : G.w * (0.62 + 0.37 * i / (n - 1)), w = G.R * R.range(0.9, 1.5), h = G.top * (0.3 + 0.36 * Math.sin((i + 0.5) / n * Math.PI)) * R.range(0.75, 1.1); P.tower(b, x, G.top + edgeAt(x) + G.R * 0.3, w, h, { col: '#7c7286', roof: R.pick(['#4a4478', '#5a4478', '#463e70']), seed: 20 + i, lx: -1, win: '#ffd078' }); }
    for (let i = 0; i < 12; i++) { const x = G.port ? R.range(0.04, 0.96) * G.w : R.range(0.58, 1) * G.w, w = G.R * R.range(0.9, 1.4), h = w * R.range(0.8, 1.2), y = G.top + G.R * 0.1; P.wall(b, x - w / 2, y, w, h, { col: '#8a7c80', crenel: false, seed: i }); b.fillStyle = '#4c4270'; b.beginPath(); b.moveTo(x - w * 0.64, y - h); b.lineTo(x - w * 0.1, y - h - w * 0.62); b.lineTo(x + w * 0.64, y - h); b.fill(); b.fillStyle = 'rgba(255,230,190,0.2)'; b.beginPath(); b.moveTo(x - w * 0.64, y - h); b.lineTo(x - w * 0.1, y - h - w * 0.62); b.lineTo(x - w * 0.06, y - h); b.fill(); P.glow(b, x, y - h * 0.5, w * 0.4, '#ffc060', 0.8); b.fillStyle = '#ffe0a0'; b.fillRect(x - w * 0.07, y - h * 0.62, w * 0.14, h * 0.26); }
    b.globalCompositeOperation = 'source-atop'; b.globalAlpha = 0.3; b.fillStyle = a.haze; b.fillRect(0, 0, G.w, G.top + 60); g.drawImage(c, 0, 0, c.width / q, c.height / q);
  }

  /* everything behind the units, every frame */
  BS.drawBack = function (g, G, B, t, dpr) {
    const b = BS.backdrop(G, B, dpr), calm = P.calm() ? 0 : 1; g.fillStyle = b.air.top; g.fillRect(0, 0, G.w, G.h); g.drawImage(b.sky, 0, 0, G.w, b.skyH);
    if (b.clouds) P.drift(g, b.clouds, 0, b.skyH * 0.06, Math.max(G.w, 700) * 1.2, b.skyH * 0.66, t * 5 * calm + 100);
    P.glow(g, b.air.sun[0] * G.w, b.air.sun[1] * b.skyH * 0.92, b.skyH * 0.75, b.air.sunCol, 0.5);
    g.drawImage(b.front, 0, 0, G.w, G.h);
    if (b.land !== LAND.moon) { g.globalAlpha = 0.5; P.drift(g, b.mist, 0, G.top - G.R * 1.15, Math.max(G.w, 600) * 1.4, G.R * 1.3, t * 9 * calm); g.globalAlpha = 1; }
    if (B.inEye) P.glow(g, G.w / 2, G.top * 0.4, G.w * 0.5, '#fff0c8', 0.4);
  };
  /* what drifts in the air in front of everyone */
  const AIRS = { snow: ['#ffffff', 90, 1], ash: ['#ff8a3a', 46, -1], dusk: ['#b8a0ff', 40, -0.6], swamp: ['#d8f088', 34, -0.2], grass: ['#fff0b0', 34, -0.12], water: ['#fff0b0', 34, -0.12], sand: ['#ffe0a0', 50, 0.1], dirt: ['#ffcf90', 30, 0.1], rough: ['#fff0d0', 24, 0.05], moon: ['#d8e0ff', 26, -0.1] };
  BS.drawFront = function (g, G, B, t) {
    const [col, n, fall] = AIRS[B.terrain] || AIRS.grass; if (P.calm()) t = 3; const im = P.dot(col), sn = B.terrain === 'snow', wind = B.terrain === 'sand' ? 90 : sn ? 26 : 9; g.save(); g.globalCompositeOperation = sn ? 'source-over' : 'lighter';
    for (let i = 0; i < n; i++) { const z = 0.4 + (i * 37 % 100) / 100 * 0.9, x = ((i * 173.3 + t * wind * z + Math.sin(t * 0.7 + i) * 14) % (G.w + 40) + G.w + 40) % (G.w + 40) - 20, y = ((i * 91.7 + t * fall * 42 * z) % (G.h + 20) + G.h + 20) % (G.h + 20) - 10, s = (sn ? 3.4 : 4.2) * z * (G.R / 34); g.globalAlpha = sn ? 0.8 : (0.35 + 0.35 * Math.sin(t * 2.2 + i * 1.7)) * (y < G.top * 0.5 ? 0.3 : 1); g.drawImage(im, x - s, y - s, s * 2, s * 2); }
    g.restore();
  };

  /* ======================= town walls, built as solid blocks ======================= */
  function quad(g, p, light, tint, courses, joints, seed) {
    const R = SU.makeRng(seed), c = tint.map((v, i) => Math.min(255, v * light[i])), top = c.map(v => Math.min(255, v * 1.12) | 0), bot = c.map(v => v * 0.72 | 0), gr = g.createLinearGradient(p[0].x, Math.min(p[0].y, p[1].y), p[0].x, Math.max(p[2].y, p[3].y) + 0.1); gr.addColorStop(0, `rgb(${top})`); gr.addColorStop(1, `rgb(${bot})`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(p[0].x, p[0].y); for (let i = 1; i < 4; i++) g.lineTo(p[i].x, p[i].y); g.closePath(); g.fill(); g.strokeStyle = gr; g.lineWidth = 0.8; g.stroke(); if (!courses) return;
    const L = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }); g.lineWidth = 0.9;
    for (let r = 0; r < courses; r++) { const k0 = r / courses, k1 = (r + 1) / courses, a = L(p[0], p[3], k0), b = L(p[1], p[2], k0), e = L(p[0], p[3], k1), f = L(p[1], p[2], k1); g.strokeStyle = 'rgba(16,8,28,0.34)'; g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(f.x, f.y); g.stroke(); g.strokeStyle = 'rgba(255,240,214,0.13)'; g.beginPath(); g.moveTo(a.x, a.y + 1); g.lineTo(b.x, b.y + 1); g.stroke();
      for (let j = 0; j < joints; j++) { const u = (j + (r % 2) * 0.5 + 0.1) / joints; if (u >= 1) continue; const m = L(a, b, u), n = L(e, f, u), u2 = Math.min(1, u + 1 / joints), m2 = L(a, b, u2), n2 = L(e, f, u2); if (R.chance(0.45)) { g.fillStyle = R.chance(0.5) ? 'rgba(255,232,196,0.12)' : 'rgba(12,6,30,0.15)'; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m2.x, m2.y); g.lineTo(n2.x, n2.y); g.lineTo(n.x, n.y); g.fill(); } g.strokeStyle = 'rgba(16,8,28,0.34)'; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(n.x, n.y); g.stroke(); } }
  }
  /* a block standing on the field from (X0,Y0) to (X1,Y1), h hex sizes high */
  function block(g, G, X0, X1, Y0, Y1, h0, h, o) {
    const at = (X, Y, z) => { const p = BS.at(G, X, Y); return { x: p.x, y: p.y - z * p.R }; }, mx = BS.at(G, (X0 + X1) / 2, (Y0 + Y1) / 2).x, t = o.col, nearX = G.port ? X0 : null;
    const face = (Xa, Ya, Xb, Yb, light, j) => quad(g, [at(Xa, Ya, h), at(Xb, Yb, h), at(Xb, Yb, h0), at(Xa, Ya, h0)], light, t, o.courses || 0, j, o.seed || 1);
    const LIT = [1.16, 1.0, 0.82], MID = [0.78, 0.72, 0.74], DIM = [0.5, 0.48, 0.62];
    if (G.port) { if (mx > G.cx) face(X0, Y0, X1, Y0, LIT, 2); else face(X0, Y1, X1, Y1, DIM, 2); face(X0, Y0, X0, Y1, MID, o.joints || 3); }
    else { if (mx > G.cx) face(X0, Y0, X0, Y1, LIT, 2); else face(X1, Y0, X1, Y1, DIM, 2); face(X0, Y1, X1, Y1, MID, o.joints || 3); }
    quad(g, [at(X0, Y0, h), at(X1, Y0, h), at(X1, Y1, h), at(X0, Y1, h)], [1.24, 1.1, 0.92], t, o.top ? 2 : 0, 3, (o.seed || 1) + 9);
  }
  const STONE = [134, 122, 140];
  /* each piece of wall is painted once and kept until it is hit; its torch and flag stay alive */
  BS.wallCell = function (g, G, w, t, col, dpr) {
    if (w.hp <= 0) return wallPiece(g, G, w);
    const Xm = Q3 * (w.c + 0.75), Y = 1 + 1.5 * w.r, p = BS.at(G, Xm, Y), key = [w.hp, G.w, G.h, dpr].join('|'), hw = G.R * 3, up = G.R * 5, dn = G.R * 1.8; let s = wallC.get(w);
    if (!s || s.key !== key) { const c = A.canvas(hw * 2 * dpr, (up + dn) * dpr), b = c.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, (hw - p.x) * dpr, (up - p.y) * dpr); wallPiece(b, G, w); s = { key, c }; wallC.set(w, s); }
    g.drawImage(s.c, p.x - hw, p.y - up, hw * 2, up + dn);
    const H1 = (w.gate ? 2.15 : 1.62) - (1 - w.hp / w.max) * 0.35;
    if (w.gate) A.flag(g, p.x, p.y - (H1 + (G.port ? 0.5 : 1.9)) * p.R, p.R * 0.8, col || '#c84a4a', t);
    else if (w.r % 3 === 1) { const q = BS.at(G, G.port ? Xm - 0.72 : Xm, G.port ? Y : Y + 0.76), y = q.y - q.R * 1.05, fl = 0.8 + 0.2 * Math.sin(t * 11 + w.r) * Math.sin(t * 7.3); P.glow(g, q.x, y - q.R * 0.05, q.R * 0.9 * fl, '#ff9a3a', 0.5); P.glow(g, q.x, y - q.R * 0.08, q.R * 0.2, '#fff0b0', 0.95); }
  };
  const wallC = new WeakMap();
  function wallPiece(g, G, w) {
    const Xm = Q3 * (w.c + 0.75), Y = 1 + 1.5 * w.r, wd = 0.72, Y0 = Y - 0.76, Y1 = Y + 0.76, broken = w.hp <= 0, hurt = 1 - Math.max(0, w.hp) / w.max, sd = w.r * 7 + 3;
    if (broken) { const p = BS.at(G, Xm, Y); for (let i = 0; i < 5; i++) { const z = Math.round(p.R * (0.5 + (i * 7 % 4) * 0.12)), k = P.prop('rock', i, Math.max(8, z), { key: 'wall', rock: { col: '#8a7e92', moss: null } }), x = p.x + (i - 2) * p.R * 0.42, y = p.y + Math.sin(i * 2.4) * p.R * 0.3; g.drawImage(k.c, x - k.x, y - k.y + p.R * 0.2); } return; }
    const H = w.gate ? 2.15 : 1.62, H1 = H - hurt * 0.35, base = BS.at(G, Xm, Y); g.save();
    /* the wall's shadow falls on the ground to its right */
    const sh = [[Xm + wd, Y0, 0], [Xm + wd, Y1, 0], [Xm + wd + H * 0.62, Y1 + 0.3, 0], [Xm + wd + H * 0.62, Y0 + 0.3, 0]].map(q => BS.at(G, q[0], q[1])); if (!G.port) { g.fillStyle = 'rgba(10,4,28,0.3)'; g.beginPath(); sh.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.fill(); }
    block(g, G, Xm - wd, Xm + wd, Y0, Y1, 0, H1, { col: STONE, courses: w.gate ? 7 : 6, joints: 3, seed: sd, top: 1 });
    /* battlements on both sides of the walk */
    const m = (X, Y_) => block(g, G, X - 0.13, X + 0.13, Y_ - 0.2, Y_ + 0.2, H1, H1 + 0.36, { col: STONE, seed: sd }); const ys = [Y0 + 0.24, Y0 + 0.24 + 0.76]; (G.port ? [Xm + wd - 0.13, Xm - wd + 0.13] : [Xm - wd + 0.13, Xm + wd - 0.13]).forEach(X => ys.forEach((y, i) => { if (hurt > 0.4 && i) return; m(X, y); }));
    if (w.gate) { const p = BS.at(G, G.port ? Xm - wd : Xm, G.port ? Y : Y1), q = p.R; if (G.port) door(g, p.x, p.y, q * 0.95, q * 1.2); else { const e = BS.at(G, Xm, Y); P.tower(g, e.x, e.y - H1 * e.R + e.R * 0.1, e.R * 1.15, e.R * 0.7, { col: '#867a8c', roof: '#54467e', seed: 3, pitch: 0.9, windows: 1 }); } }
    if (hurt > 0.05) { const p = BS.at(G, Xm - (G.port ? wd : 0), G.port ? Y : Y1), R = SU.makeRng(sd); g.strokeStyle = 'rgba(10,4,20,0.8)'; g.lineJoin = 'round'; for (let k = 0; k < 1 + hurt * 4; k++) { let x = p.x + R.range(-0.5, 0.5) * p.R, y = p.y - H1 * p.R * R.range(0.7, 1); g.lineWidth = p.R * 0.05; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += R.range(-0.16, 0.16) * p.R; y += p.R * 0.26; g.lineTo(x, y); } g.stroke(); } }
    if (w.r % 3 === 1 && !w.gate) { const p = BS.at(G, G.port ? Xm - wd : Xm, G.port ? Y : Y1), y = p.y - p.R * 1.05; g.fillStyle = '#4a3020'; g.fillRect(p.x - p.R * 0.03, y, p.R * 0.06, p.R * 0.28); }
    g.restore();
  }
  function door(g, x, y, w, h) { g.fillStyle = '#1c1020'; g.beginPath(); g.moveTo(x - w * 0.55, y); g.lineTo(x - w * 0.55, y - h * 0.62); g.quadraticCurveTo(x - w * 0.5, y - h, x, y - h * 1.04); g.quadraticCurveTo(x + w * 0.5, y - h, x + w * 0.55, y - h * 0.62); g.lineTo(x + w * 0.55, y); g.fill(); const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#8a5a34'); gr.addColorStop(1, '#4a2c1c'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w * 0.45, y); g.lineTo(x - w * 0.45, y - h * 0.6); g.quadraticCurveTo(x - w * 0.4, y - h * 0.9, x, y - h * 0.94); g.quadraticCurveTo(x + w * 0.4, y - h * 0.9, x + w * 0.45, y - h * 0.6); g.lineTo(x + w * 0.45, y); g.fill(); g.strokeStyle = 'rgba(20,8,10,0.6)'; g.lineWidth = Math.max(0.8, w * 0.03); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * w * 0.17, y); g.lineTo(x + i * w * 0.17, y - h * 0.86); g.stroke(); } g.strokeStyle = '#2c2434'; g.lineWidth = w * 0.08; [0.22, 0.56].forEach(k => { g.beginPath(); g.moveTo(x - w * 0.44, y - h * k); g.lineTo(x + w * 0.44, y - h * k); g.stroke(); }); }
  BS.towerAt = function (g, G, tw, t) { const p = BS.at(G, ...BS.cell(tw.c, tw.r)); g.save(); g.transform(1, 0, -0.5, -0.34, p.x, p.y); g.fillStyle = 'rgba(10,4,28,0.3)'; g.fillRect(-p.R * 0.6, -p.R * 3.4, p.R * 1.2, p.R * 3.4); g.restore(); const k = 'tw' + Math.round(p.R); let c = towC[k]; if (!c) { const q = 2; c = towC[k] = A.canvas(p.R * 3 * q, p.R * 6 * q); const b = c.getContext('2d'); b.scale(q, q); P.tower(b, p.R * 1.5, p.R * 5.8, p.R * 1.35, p.R * 3, { col: '#8c8092', roof: '#54467e', seed: 11, pitch: 1.2, windows: 3 }); P.rough(b, 0, 0, p.R * 3, p.R * 6, 0.16, 0.5); } g.drawImage(c, p.x - p.R * 1.5, p.y - p.R * 5.6, p.R * 3, p.R * 6); };
  const towC = {};
  /* stones, trees and crystals standing on the field */
  BS.obstacle = function (g, G, kind, c, r, dpr) {
    const p = BS.at(G, ...BS.cell(c, r)), k = { tree: 'tree', rock: 'rock', cactus: 'cactus', pine: 'pine', reeds: 'reeds', deadtree: 'deadtree', shard: 'shard', crystal: 'crystal' }[kind] || 'rock', h = p.R * (k === 'rock' ? 1.15 : k === 'reeds' ? 1.5 : k === 'crystal' || k === 'shard' ? 1.7 : 2.3), q = Math.round(h * dpr), s = P.prop(k, (c * 3 + r * 5) % 6, q), z = h / q;
    g.save(); g.globalAlpha *= 0.32; g.transform(1, 0, -0.5, -0.34, p.x, p.y + p.R * 0.24); g.drawImage(shadowOf(s), -s.x * z, -s.y * z, s.w * z, s.h * z); g.restore(); A.contact(g, p.x + p.R * 0.08, p.y + p.R * 0.24, h * 0.34, h * 0.1, 0.5); g.drawImage(s.c, p.x - s.x * z, p.y + p.R * 0.24 - s.y * z, s.w * z, s.h * z);
  };
  function shadowOf(s) { if (s.sh) return s.sh; const w = Math.ceil(s.c.width / 3), h = Math.ceil(s.c.height / 3), c = A.canvas(w, h), g = c.getContext('2d'); g.drawImage(s.c, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0a0420'; g.fillRect(0, 0, w, h); return (s.sh = c); }

  /* ======================= creatures in the light =======================
     Each stack is painted on its own sheet, lit for this place, and only repainted a few times a second. */
  BS.sprite = function (u, sc, draw, o) {
    const pose = !!(o.flash > 0.02 || o.pose || o.moving || o.fade != null), t = o.t, w = Math.ceil(sc * (o.wide || 3.7) * o.dpr), h = Math.ceil(sc * 3 * o.dpr); let s = u._spr;
    if (!s || s.c.width !== w || s.c.height !== h) { s = u._spr = { c: A.canvas(w, h), b: A.canvas(w, h), sh: A.canvas(Math.ceil(w / 3), Math.ceil(h / 3)), t: -9 }; }
    if (t - s.t < (pose ? 0.024 : 0.085) + (u.uid % 5) * 0.004 && !(o.flash > 0.02) && s.pose === pose) return s;
    s.t = t; s.pose = pose; s.x = w * (o.ax == null ? 0.5 : o.ax); s.y = h * 0.84; const b = s.b.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, w, h); b.setTransform(o.dpr, 0, 0, o.dpr, s.x, s.y); draw(b);
    const g = s.c.getContext('2d'), a = o.air; P.light(g, s.b, w, h, { clear: true, warm: a.warm, cool: a.cool, edge: Math.max(1, sc * o.dpr * 0.016), rough: 0.07, tint: o.flash > 0.02 ? '#fff4d8' : o.fade ? '#241a34' : a.tint, tintA: o.flash > 0.02 ? Math.min(0.85, o.flash) : o.fade ? o.fade * 0.68 : 0.07 });
    const q = s.sh.getContext('2d'); q.globalCompositeOperation = 'copy'; q.drawImage(s.b, 0, 0, s.sh.width, s.sh.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#0a0420'; q.fillRect(0, 0, s.sh.width, s.sh.height); return s;
  };
  BS.shadow = function (g, s, x, y, dpr, a) { g.save(); g.globalAlpha = a; g.transform(1, 0, -0.5, -0.34, x, y); g.drawImage(s.sh, -s.x / dpr, -s.y / dpr, s.c.width / dpr, s.c.height / dpr); g.restore(); };
  BS.put = function (g, s, x, y, dpr) { g.drawImage(s.c, x - s.x / dpr, y - s.y / dpr, s.c.width / dpr, s.c.height / dpr); };

  /* ======================= bits that fly ======================= */
  let bits = [], slashes = [], shake = 0, shakeT = 0;
  BS.clear = () => { bits = []; slashes = []; shake = 0; };
  const add = b => { if (bits.length < 420) bits.push(b); };
  BS.puff = function (x, y, r, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; add({ k: 'puff', x: x + Math.cos(a) * r * 0.3, y: y + Math.sin(a) * r * 0.12, vx: Math.cos(a) * r * 1.3, vy: -r * (0.3 + Math.random() * 0.8), r: r * (0.35 + Math.random() * 0.4), gr: r * 0.9, life: 0.5 + Math.random() * 0.5, t: 0, col, a: 0.55 }); } };
  BS.sparks = function (x, y, r, col, n, dir) { for (let i = 0; i < n; i++) { const a = dir == null ? Math.random() * TAU : dir + (Math.random() - 0.5) * 1.9, v = r * (2 + Math.random() * 6); add({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - r * 1.4, g: r * 11, r: r * (0.06 + Math.random() * 0.08), life: 0.25 + Math.random() * 0.35, t: 0, col, a: 1 }); } };
  BS.motes = function (x, y, r, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.random() * r; add({ k: 'mote', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.4, vx: 0, vy: -r * (0.5 + Math.random() * 1.2), w: 2 + Math.random() * 4, r: r * (0.08 + Math.random() * 0.12), life: 0.7 + Math.random() * 0.8, t: 0, col, a: 0.95 }); } };
  BS.chips = function (x, y, r, col, n) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = r * (2 + Math.random() * 4); add({ k: 'chip', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: r * 14, r: r * (0.06 + Math.random() * 0.12), life: 0.6 + Math.random() * 0.4, t: 0, col, a: 1, sp: Math.random() * 12 }); } };
  BS.slash = function (x, y, r, ang) { slashes.push({ x, y, r, ang, t: 0 }); };
  BS.ring = function (x, y, r, col) { slashes.push({ ring: 1, x, y, r, col, t: 0 }); };
  BS.shake = function (p) { if (!P.calm()) shake = Math.min(12, Math.max(shake, p)); };
  BS.shakeBy = function (dt) { if (shake < 0.2) { shake = 0; return [0, 0]; } shakeT += dt; shake *= Math.exp(-dt * 7.5); return [Math.sin(shakeT * 71) * shake, Math.cos(shakeT * 57) * shake * 0.7]; };
  BS.drawBits = function (g, dt) {
    g.save(); let n = 0; for (const b of bits) { b.t += dt; if (b.t >= b.life) continue; bits[n++] = b; const k = b.t / b.life; b.vy += (b.g || 0) * dt; if (b.k === 'puff') { b.vx *= Math.exp(-dt * 3); b.vy *= Math.exp(-dt * 2); } b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.k === 'puff') { const r = b.r + b.gr * k; g.globalCompositeOperation = 'source-over'; g.globalAlpha = b.a * (1 - k); g.drawImage(P.puff(b.col), b.x - r, b.y - r, r * 2, r * 2); }
      else if (b.k === 'chip') { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - k * k; g.fillStyle = b.col; g.save(); g.translate(b.x, b.y); g.rotate(b.t * b.sp); g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); g.restore(); }
      else { g.globalCompositeOperation = 'lighter'; g.globalAlpha = b.a * (1 - k); if (b.k === 'spark') { const l = 0.035; g.strokeStyle = b.col; g.lineWidth = b.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * l, b.y - b.vy * l); g.stroke(); } const x = b.x + (b.w ? Math.sin(b.t * b.w) * b.r * 2 : 0), r = b.r * (b.k === 'mote' ? 1.8 : 1.6); g.drawImage(P.dot(b.col), x - r, b.y - r, r * 2, r * 2); } }
    bits.length = n;
    let m = 0; for (const s of slashes) { s.t += dt / (s.ring ? 0.55 : 0.24); if (s.t >= 1) continue; slashes[m++] = s; const k = s.t; g.globalCompositeOperation = 'lighter';
      if (s.ring) { g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = s.col; const r = s.r * (0.3 + k * 1.1); for (let i = 0; i < 3; i++) { g.lineWidth = s.r * 0.12 * (1 - k) * (1 + i); g.globalAlpha = (1 - k) * [0.9, 0.35, 0.15][i]; g.beginPath(); g.ellipse(s.x, s.y, r, r * 0.5, 0, 0, TAU); g.stroke(); } }
      else { g.save(); g.translate(s.x, s.y); g.rotate(s.ang); g.scale(1, 0.8); const a0 = -1.5 + k * 1.1, a1 = -1.5 + Math.min(1, k * 2.4) * 3; for (let i = 0; i < 4; i++) { g.globalAlpha = (1 - k) * [1, 0.55, 0.3, 0.15][i]; g.fillStyle = ['#ffffff', '#fff0c0', '#ffc860', '#ff8a3a'][i]; const r = s.r * (1 + i * 0.02), th = s.r * (0.12 + i * 0.09) * (1 - k * 0.6); g.beginPath(); g.arc(0, 0, r, a0, a1); g.arc(-th, 0, Math.max(1, r - th * 0.4), a1, a0, true); g.fill(); } g.restore(); } }
    slashes.length = m; g.restore();
  };
  BS.count = () => bits.length;
})(typeof window !== 'undefined' ? window : globalThis);

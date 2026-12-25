// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Character look: LIVING BEASTS
   Every beast of Dya'Akara redrawn with weight and surface: fur,
   scale, feather and stone, limbs that bend and plant their feet,
   tails and necks that follow a moment behind, a draw-back before
   each blow and a snap into it. The shapes keep to what each
   creature has always been (js/data/species.js).
   Everything is drawn in "radii": 1 is the creature's own radius,
   x forward, the ground at 0.9. The paint box (K) is in
   engine/char_looks.js; the light comes from there.
   Delete this file (and its <script> line) to go back to the
   original drawings.
   ============================================================ */
(function () {
  'use strict';
  const CL = DYA.charLooks;
  if (!CL || !CL.kit) return;
  const K = CL.kit, TAU = Math.PI * 2, { part, limb, sm, ell, poly, horn, eye, light, mix, lerp, clamp, rnd } = K;
  const sin = Math.sin, cos = Math.cos, GROUND = 0.9;
  const far = col => mix(col, '#1a1436', 0.42), pale = (col, f) => mix(col, '#ffe9c0', f), deep = (col, f) => mix(col, '#140c1c', f);

  /* register one creature: fn(c, o, t, m, state) draws it in radii */
  function beast(ids, fn, name) {
    CL.register({
      id: 'living_' + ids[0], name: name || 'Living beasts', group: 'living', species: ids, markings: false,
      draw(ctx, o, t, state) { const m = K.go(o, t, state); ctx.save(); ctx.scale(o.r, o.r); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; fn(ctx, o, t, m, state); ctx.restore(); },
    });
  }
  CL.beast = beast;

  /* a leg with a hip, a bending knee and a planted foot */
  function leg(c, m, ph, hx, hy, q) {
    const s = K.step(m, ph), st = q.st || 0.3, fx = hx + (q.dx || 0) + s.x * st, fy = GROUND - s.up * (q.lift || 0.2) - (q.h || 0), w = q.w || 0.2, col = q.far ? far(q.col) : q.col, k = q.knee || 0;
    if (m.rest) { const a = limb([[hx, hy, w], [hx + 0.16, GROUND - 0.16, w * 0.8], [hx + 0.42, GROUND - 0.06, w * 0.5]], 4); part(c, a, null, col, { tex: q.tex, s: 0.6 }); return; }
    const p = limb([[hx, hy, w * 1.15], [(hx + fx) / 2 + k, (hy + fy) / 2 - s.up * 0.08, w * 0.74], [fx - 0.03, fy - 0.1, w * 0.52], [fx + 0.03, fy - 0.03, w * 0.5]], 4); part(c, p, null, col, { tex: q.tex, s: 0.7 });
    part(c, ell(fx + w * 0.3, fy - w * 0.16, w * 0.52, w * 0.3), [fx - w * 0.3, fy - w * 0.5, w * 1.2, w * 0.6], deep(col, 0.25));
    if (q.claw) for (let i = 0; i < 3; i++) horn(c, fx + w * (0.42 + i * 0.14), fy - w * 0.16 + i * 0.012, 0.35, w * 0.34, w * 0.07, 0.2, q.claw);
  }
  /* locks of fur standing off an edge */
  function locks(c, pts, len, wid, ang, col, m, t) {
    pts.forEach((p, i) => { const a = ang + (p[2] || 0) + sin(t * 2.4 + i * 0.7) * 0.05 + m.lag * 0.22, l = len * (0.75 + rnd(i) * 0.5); part(c, poly([[p[0] - wid, p[1] + 0.03], [p[0] + cos(a - 0.25) * l * 0.6, p[1] + sin(a - 0.25) * l * 0.6], [p[0] + cos(a) * l, p[1] + sin(a) * l], [p[0] + wid, p[1] + 0.03]]), [p[0] - l, p[1] - l, l * 2, l * 1.2], i % 2 ? col : deep(col, 0.18), { flat: 1 }); });
  }
  const teeth = (c, x0, y0, x1, y1, n, l, dir, col) => { c.fillStyle = col || '#f4ead2'; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x = lerp(x0, x1, f), y = lerp(y0, y1, f), w = Math.hypot(x1 - x0, y1 - y0) / n * 0.42; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w * 0.2, y + dir * l * (0.7 + 0.3 * ((i * 7) % 3) / 2)); c.lineTo(x + w, y); c.fill(); } };
  const spots = (c, p, list, col, a) => { c.save(); c.clip(p); c.globalAlpha *= a || 0.5; c.fillStyle = col; for (const s of list) { c.beginPath(); c.ellipse(s[0], s[1], s[2], s[3] || s[2] * 0.8, 0.3, 0, TAU); c.fill(); } c.restore(); };

  /* ================= THE PUNKS: pumpkins on living vines ================= */
  function leaf(c, x, y, a, l, col) { const w = l * 0.36, cs = cos(a), sn = sin(a), P = (u, v) => [x + cs * u - sn * v, y + sn * u + cs * v]; part(c, sm([P(0, 0), P(l * 0.3, w), P(l * 0.72, w * 0.7), P(l, 0), P(l, 0), P(l * 0.72, -w * 0.7), P(l * 0.3, -w)]), [x - l, y - l, l * 2, l * 2], col, { rim: 0.02 }); c.strokeStyle = deep(col, 0.4); c.lineWidth = 0.016; c.beginPath(); c.moveTo(x, y); c.lineTo(...P(l * 0.9, 0)); c.stroke(); }
  beast(['domestic_punk', 'wild_punk', 'malsti_punk'], (c, o, t, m) => {
    const sp = o.sp, P = sp.punk || {}, n = P.legs != null ? P.legs : 4, arms = P.arms != null ? P.arms : 3, ribs = Math.max(4, P.ribs || 6), bw = P.bodyW || 1, bh = (P.bodyH || 0.84) * (m.rest ? 0.88 : 1), col = P.bodyColor || sp.color, vine = P.vineColor || sp.color2, duat = sp.features.duat;
    const y0 = -0.14 - m.bob * 1.2 + (m.rest ? 0.3 : 0) + m.br * 0.012, top = y0 - bh * 0.8, vn = duat ? mix(vine, '#7a4ac0', 0.4) : vine;
    for (const pass of [1, 0]) for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1), d = f < 0.5 ? -1 : 1, outer = Math.abs(f - 0.5) > 0.3 ? 1 : 0; if (outer !== (pass ? 0 : 1)) continue;
      const s = K.step(m, i * 2.3), fx = (f - 0.5) * bw * 2.05 * (P.legReach || 1) + s.x * 0.26, fy = GROUND - s.up * 0.26, hip = (f - 0.5) * bw;
      const L = m.rest ? limb([[hip * 0.2, top, 0.15], [hip * 2.2, y0 - 0.1, 0.13], [hip * 2.6, GROUND - 0.12, 0.1], [hip * 3.1, GROUND - 0.03, 0.05]]) : limb([[hip * 0.2, top + 0.02, 0.17], [hip * 1.9 + d * 0.1, top - 0.02, 0.16], [hip * 2.42 + d * 0.14, y0 + 0.14, 0.14], [fx + d * 0.1, (y0 + fy) / 2 + 0.24, 0.11], [fx, fy - 0.04, 0.1], [fx + d * 0.17, fy - 0.02, 0.06], [fx + d * 0.2, fy - 0.13, 0.03]], 4);
      part(c, L, null, pass ? far(vn) : vn, { tex: 'bark', s: 0.5, a: 0.6 });
    }
    const body = ell(0, y0, bw, bh); c.fillStyle = K.tone(col).dk; c.fill(body);
    if (duat) light(c, 0, y0, 1.5, '#8a4af0', 0.5 + sin(t * 2) * 0.12);
    const half = Math.ceil(ribs / 2);
    for (let j = half; j >= 0; j--) for (const s of j ? [m.L, -m.L] : [1]) {
      const u = j / (half + 0.55), x = s * u * bw * 0.86, rx = bw * 0.33 * (1 - u * u * 0.55) + 0.02, ry = bh * (1 - u * u * 0.26), away = s === -m.L;
      part(c, ell(x, y0 + 0.01, rx, ry, s * u * 0.12), [x - rx, y0 - ry, rx * 2, ry * 2], away ? deep(col, u * 0.42) : mix(col, '#ffb24a', duat ? 0 : u * 0.16), { tex: 'skin', s: 0.9, rim: 0.05 });
      if (j) { c.strokeStyle = K.tone(deep(col, 0.35)).lo; c.globalAlpha *= 0.75; c.lineWidth = 0.035; c.beginPath(); c.ellipse(x - s * rx * 0.1, y0 + 0.01, rx * 0.9, ry * 0.97, s * u * 0.12, s > 0 ? 1.75 : -1.4, s > 0 ? 4.5 : 1.4); c.stroke(); c.globalAlpha /= 0.75; }
    }
    { c.save(); c.clip(body); const g = c.createRadialGradient(m.L * bw * 0.38, y0 - bh * 0.45, 0, m.L * bw * 0.3, y0 - bh * 0.3, bw * 0.75); g.addColorStop(0, 'rgba(255,250,222,0.5)'); g.addColorStop(0.3, 'rgba(255,240,196,0.14)'); g.addColorStop(1, 'rgba(255,240,196,0)'); c.fillStyle = g; c.fillRect(-2, -2, 4, 4); c.restore(); }
    if (duat) { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#a06af8'; c.globalAlpha *= 0.55 + 0.3 * sin(t * 2.4); c.lineWidth = 0.03; for (let j = -2; j <= 2; j++) { c.beginPath(); c.ellipse(0, y0, Math.abs(j) * bw * 0.24 + 0.01, bh * 0.94, 0, j < 0 ? 1.7 : -1.4, j < 0 ? 4.5 : 1.4); c.stroke(); } c.restore(); }
    for (let i = 0; i < 5; i++) leaf(c, 0, top + 0.05, [2.9, 0.24, 2.3, 0.85, 1.6][i], 0.4 * (i > 2 ? 0.8 : 1), duat ? '#5a3f86' : mix(vine, '#8fae3a', 0.25 + i * 0.08));
    part(c, limb([[0, top + 0.06, 0.24], [0.04, top - 0.14, 0.16], [0.16, top - 0.3, 0.12], [0.3, top - 0.32, 0.13]]), null, duat ? '#3c2a55' : mix(vine, '#6a4a22', 0.45), { tex: 'bark', s: 0.35 });
    if (o.hasRider || sp.features.rider) { c.save(); c.translate(0.05, top - 0.24); c.scale(0.46, 0.46); if (CL.folk) CL.folk(c, o, t, m, { col: '#c8a05c', cap: '#6d4a2e', weapon: 'spear', ride: 1 }); c.restore(); }
    for (let i = 0; i < arms; i++) {
      const f = arms === 1 ? 0 : i / (arms - 1) - 0.5, d = f < 0 ? -1 : 1, sw = sin(t * 1.9 + i * 2) * 0.08, r = P.armReach || 1;
      let ex = f * 1.9 * r + sw, ey = top - 0.5 * r - Math.abs(f) * 0.12, mx = f * 1.5 + d * 0.1, my = top - 0.36;
      if (m.rest) { ex = d * 1.3; ey = GROUND - 0.06; mx = d * 1.15; my = y0 - 0.2; } else {
        ex = lerp(ex, -0.9 - i * 0.2, m.wind); ey = lerp(ey, top - 0.75 + i * 0.16, m.wind); ex = lerp(ex, 1.75 * r, m.hit); ey = lerp(ey, y0 - 0.2 + i * 0.26, m.hit); mx = lerp(mx, 0.95, m.hit); my = lerp(my, top - 0.42 + i * 0.12, m.hit); ex += m.lag * 0.24; }
      part(c, limb([[f * 0.16, top + 0.02, 0.14], [mx * 0.6, my + 0.02, 0.13], [mx, my, 0.115], [ex, ey, 0.09], [ex + 0.13, ey - 0.08 + m.hit * 0.1, 0.06], [ex + 0.1, ey - 0.2 + m.hit * 0.16, 0.03]], 4), null, pale(vn, 0.12), { tex: 'bark', s: 0.4, a: 0.5 });
      leaf(c, mx * 0.8, my, -1.2 - d * 0.9 + sw * 2, 0.3, duat ? '#6b4a9a' : mix(vine, '#9ab83c', 0.4));
    }
    if (o.indiv && o.indiv.marking === 'spots') spots(c, body, [[-0.4, y0 - 0.2, 0.09], [0.2, y0 + 0.3, 0.12], [0.5, y0 - 0.1, 0.07], [-0.15, y0 + 0.1, 0.06]], pale(col, 0.6), 0.4);
  }, 'Living beasts: the Punks');

  /* ================= FOUR-LEGGED ================= */
  beast(['rodak'], (c, o, t, m) => {
    const col = o.sp.color, D = m.rest ? 0.42 : 0, b = -m.bob, g = '#c8d4de', low = m.wind * 0.16;
    const tail = [[-0.9, -0.05 + D, 0.2], [-1.3, -0.12 + D + sin(t * 2.2) * 0.05, 0.13], [-1.7, 0.02 + D + sin(t * 2.2 - 0.8) * 0.1 - m.lag * 0.18, 0.08], [-2.0, 0.16 + D * 0.6 + sin(t * 2.2 - 1.6) * 0.14 - m.lag * 0.3, 0.03]];
    leg(c, m, 3.6, 0.52, 0.12 + D * 0.7, { w: 0.24, st: 0.42, lift: 0.26, knee: 0.08, col, far: 1 }); leg(c, m, 1.1, -0.62, 0.1 + D * 0.7, { w: 0.3, st: 0.42, lift: 0.26, knee: -0.14, col, far: 1 });
    part(c, limb(tail), null, col, { rim: 0.04 });
    const B = sm([[-1.0, -0.1 + D], [-0.78, -0.42 + D + b], [-0.2, -0.3 + D + b], [0.4, -0.52 + D + b + low], [0.82, -0.3 + D + b + low], [0.72, 0.14 + D + b], [0.2, 0.3 + D + b], [-0.35, 0.02 + D + b], [-0.85, 0.24 + D + b]]);
    part(c, B, [-1, -0.55 + D, 1.85, 0.85], col, { tex: 'fur', s: 0.8, a: 0.8, rim: 0.07 });
    /* wet, oily light sliding over the back */
    c.save(); c.clip(B); c.strokeStyle = '#a8bfd8'; for (let i = 0; i < 4; i++) { c.globalAlpha *= 0.62; c.lineWidth = 0.05 - i * 0.008; c.beginPath(); c.moveTo(-0.85 + i * 0.1, -0.26 + D + i * 0.09); c.quadraticCurveTo(-0.1, -0.24 + D + i * 0.12, 0.6, -0.4 + D + i * 0.12 + low); c.stroke(); } c.restore();
    locks(c, [[-0.55, -0.32 + D + b], [-0.32, -0.27 + D + b], [-0.1, -0.26 + D + b], [0.12, -0.33 + D + b], [0.32, -0.42 + D + b], [0.52, -0.45 + D + b]], 0.3, 0.09, -2.35, '#23232c', m, t);
    leg(c, m, 0.4, 0.6, 0.12 + D * 0.7, { w: 0.26, st: 0.42, lift: 0.26, knee: 0.08, col, claw: g }); leg(c, m, 4.2, -0.72, 0.08 + D * 0.7, { w: 0.34, st: 0.42, lift: 0.26, knee: -0.15, col, claw: g });
    const hx = 0.86 + m.hit * 0.2 - m.wind * 0.1, hy = -0.42 + D * 1.3 + b * 0.5 + low * 1.3, op = Math.max(m.wind * 0.5, m.hit, m.spec) * 0.34;
    part(c, limb([[0.52, -0.22 + D + b + low, 0.5], [hx + 0.05, hy + 0.08, 0.36]]), null, col, { tex: 'fur', s: 0.5 });
    for (const s of [-0.16, 0]) part(c, poly([[hx - 0.05 + s, hy - 0.1], [hx - 0.28 + s, hy - 0.52 + m.hit * 0.14], [hx + 0.14 + s, hy - 0.22]]), [hx - 0.3 + s, hy - 0.5, 0.4, 0.4], s ? far(col) : col);
    part(c, limb([[hx + 0.05, hy + 0.12, 0.16], [hx + 0.42, hy + 0.17 + op * 0.8, 0.13], [hx + 0.72, hy + 0.16 + op * 1.5, 0.07]]), null, deep(col, 0.2)); if (op > 0.05) teeth(c, hx + 0.3, hy + 0.14 + op * 0.6, hx + 0.72, hy + 0.12 + op * 1.4, 5, 0.11, -1);
    part(c, sm([[hx - 0.2, hy - 0.12], [hx + 0.1, hy - 0.26], [hx + 0.48, hy - 0.1], [hx + 0.88, hy + 0.02], [hx + 0.84, hy + 0.15], [hx + 0.4, hy + 0.18], [hx - 0.12, hy + 0.2]]), [hx - 0.2, hy - 0.26, 1.06, 0.46], col, { tex: 'fur', s: 0.5, a: 0.6 });
    teeth(c, hx + 0.34, hy + 0.13, hx + 0.82, hy + 0.1, 6, 0.1, 1); c.fillStyle = '#08070a'; c.beginPath(); c.ellipse(hx + 0.83, hy + 0.01, 0.05, 0.035, 0, 0, TAU); c.fill();
    eye(c, hx + 0.28, hy - 0.06, 0.066, m, { iris: '#e8e0a0', slit: 1, lid: col, glow: 1, brow: 0.7 });
  }, 'Living beasts: Rodak');

  beast(['sru_vorn'], (c, o, t, m) => {
    const col = o.sp.color, acid = o.sp.color2 || '#8fbf3f', D = m.rest ? 0.18 : 0, b = -m.bob * 0.6, ey = -0.12 + D;
    const w = sin(t * 1.8) * 0.08 - m.lag * 0.26, tx = -2.02 + m.wind * 0.25, ty = -0.12 + D * 2.4 + w * 1.6 - m.wind * 0.5;
    leg(c, m, 3.5, 0.55, 0.2 + D, { w: 0.4, st: 0.26, lift: 0.14, col, far: 1, tex: 'fur' }); leg(c, m, 0.8, -0.55, 0.22 + D, { w: 0.44, st: 0.26, lift: 0.14, col, far: 1, tex: 'fur' });
    part(c, limb([[-0.75, 0.1 + D, 0.56], [-1.2, 0.02 + D + w * 0.4, 0.34], [-1.65, -0.08 + D * 1.6 + w - m.wind * 0.24, 0.22], [tx, ty, 0.2]]), null, col, { tex: 'fur', s: 0.7 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3; horn(c, tx + cos(a) * 0.22, ty + sin(a) * 0.22, a, 0.25, 0.07, 0.1, '#d9ccae'); } part(c, ell(tx, ty, 0.28, 0.27), [tx - 0.28, ty - 0.27, 0.56, 0.54], deep(col, 0.35), { tex: 'stone', s: 0.4 }); for (let i = 0; i < 3; i++) horn(c, tx - 0.1 + i * 0.1, ty - 0.02 + (i % 2) * 0.08, -1.9 + i * 0.5, 0.16, 0.05, 0, '#e8dcc0');
    const B = sm([[-1.06, 0.12 + D], [-0.72, -0.34 + D + b], [-0.1, -0.52 + D + b], [0.55, -0.44 + D + b], [0.92, -0.1 + D + b], [0.75, 0.44 + D], [0, 0.6 + D * 0.6], [-0.75, 0.5 + D]]);
    part(c, B, [-1.05, -0.52 + D, 2, 1.1], col, { tex: 'fur', s: 0.85, a: 1.1 });
    /* the matted coat hangs in plates, one over the next */
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const u = i / 6, x = -0.86 + u * 1.55 + (r % 2) * 0.1, y = [-0.36, -0.14, 0.12][r] + D + b - sin(u * Math.PI) * 0.12, l = 0.34; part(c, sm([[x + 0.13, y - 0.06], [x - 0.12, y - 0.08], [x - 0.24, y + l * 0.62], [x - 0.12, y + l], [x + 0.06, y + l * 0.5]]), [x - 0.24, y - 0.08, 0.38, l + 0.1], mix(col, '#2c2018', r * 0.1 + rnd(i + r * 9) * 0.26), { tex: 'fur', s: 0.4, rim: 0.025 }); }
    locks(c, [[-0.72, -0.3 + D + b], [-0.5, -0.4 + D + b], [-0.26, -0.47 + D + b], [0, -0.5 + D + b], [0.26, -0.48 + D + b], [0.5, -0.42 + D + b]], 0.32, 0.12, -2.5, deep(col, 0.3), m, t);
    leg(c, m, 0.3, 0.62, 0.28 + D, { w: 0.44, st: 0.26, lift: 0.14, col, tex: 'fur', claw: '#d9ccae' }); leg(c, m, 4, -0.66, 0.28 + D, { w: 0.48, st: 0.26, lift: 0.14, col, tex: 'fur', claw: '#d9ccae' });
    const hx = 0.72 + m.hit * 0.24 - m.wind * 0.12, hy = 0.02 + D * 1.7 + m.wind * 0.06, op = Math.max(m.hit, m.wind * 0.6, m.spec) * 0.3;
    part(c, sm([[hx, hy + 0.2], [hx + 0.35, hy + 0.3 + op * 0.5], [hx + 0.9, hy + 0.34 + op], [hx + 0.86, hy + 0.2 + op], [hx + 0.4, hy + 0.1]]), [hx, hy, 0.9, 0.6], deep(col, 0.2), { tex: 'fur', s: 0.5 }); if (op > 0.04) { c.fillStyle = '#4a1418'; c.fill(poly([[hx + 0.2, hy + 0.14], [hx + 0.86, hy + 0.12], [hx + 0.84, hy + 0.22 + op * 0.9], [hx + 0.36, hy + 0.18 + op * 0.5]])); }
    part(c, sm([[hx - 0.24, hy - 0.2], [hx + 0.1, hy - 0.4], [hx + 0.55, hy - 0.26], [hx + 1.0, hy - 0.08], [hx + 1.04, hy + 0.14], [hx + 0.6, hy + 0.22], [hx, hy + 0.3], [hx - 0.24, hy + 0.14]]), [hx - 0.24, hy - 0.4, 1.28, 0.68], col, { tex: 'fur', s: 0.55 });
    horn(c, hx + 0.76, hy + 0.16, -0.6, 0.46, 0.075, -0.34, '#f0e6cc'); horn(c, hx + 0.52, hy + 0.2, -0.75, 0.36, 0.065, -0.34, '#e4d8ba'); teeth(c, hx + 0.3, hy + 0.17, hx + 0.98, hy + 0.12, 6, 0.09, 1);
    eye(c, hx + 0.36, hy - 0.1, 0.075, m, { iris: '#d8e84a', slit: 1, lid: col, glow: 1, brow: 0.8 }); c.fillStyle = '#120a08'; c.beginPath(); c.ellipse(hx + 0.96, hy - 0.02, 0.045, 0.03, 0.4, 0, TAU); c.fill();
    if (!m.dead) for (let i = 0; i < 3; i++) { const f = (t * 0.7 + i * 0.36) % 1, x = hx + 0.55 + i * 0.16, y = hy + 0.22 + op * 0.6; c.save(); c.globalAlpha *= f < 0.8 ? 0.95 : (1 - f) * 5; part(c, limb([[x, y, 0.03], [x, y + 0.08 + f * 0.36, 0.05 + f * 0.02]], 2), null, pale(acid, 0.2), { flat: 1 }); c.restore(); }
  }, 'Living beasts: Sru Vorn');

  beast(['kipsu'], (c, o, t, m) => {
    const col = o.sp.color, glow = o.sp.color2, cream = pale(col, 0.62), D = m.rest ? 0.4 : 0, b = -m.bob, lit = o.biolum !== false && !m.dead, pat = (o.indiv && o.indiv.markSeed != null ? o.indiv.markSeed : 0) % 5;
    leg(c, m, 3.5, 0.5, 0.12 + D, { w: 0.2, st: 0.4, lift: 0.26, col, far: 1 }); leg(c, m, 0.9, -0.45, 0.1 + D, { w: 0.27, st: 0.4, lift: 0.26, knee: -0.1, col, far: 1 });
    /* the great soft tail, half its own light: every Kipsu's is marked its own way */
    const s1 = sin(t * 1.7) * 0.07 - m.lag * 0.1, s2 = sin(t * 1.7 - 0.9) * 0.13 - m.lag * 0.34, T = limb([[-0.55, -0.02 + D, 0.2], [-0.95, -0.12 + D * 0.9 + s1, 0.44], [-1.36, -0.42 + D * 1.2 + s2, 0.66], [-1.62, -0.9 + D * 2 + s2 * 1.3, 0.5], [-1.5, -1.26 + D * 2.6 + s2 * 1.5, 0.12]], 6), P = T.pts;
    if (lit) light(c, -1.4, -0.55 + D * 1.3 + s2, 1.3, glow, 0.55 + sin(t * 1.9) * 0.12);
    for (let i = 4; i < P.length - 2; i += 2) for (const s of [-1, 1]) { const p = P[i], q = P[i + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]) + s * 0.62, w = p[2] * 0.5, x = p[0] + cos(a + s) * w * 0.7, y = p[1] + sin(a + s) * w * 0.7; part(c, poly([[x - 0.07, y], [x + cos(a) * 0.3, y + sin(a) * 0.3], [x + 0.07, y]]), [x - 0.3, y - 0.3, 0.6, 0.6], i > P.length * 0.55 ? mix(glow, col, 0.35) : col, { flat: 1 }); }
    part(c, T, null, mix(col, glow, 0.3), { tex: 'fur', s: 0.6, a: 1 });
    c.save(); c.clip(T); c.globalCompositeOperation = lit ? 'lighter' : 'source-over'; c.globalAlpha *= lit ? 0.72 + 0.2 * sin(t * 2.3) : 0.4; c.fillStyle = c.strokeStyle = glow;
    const at = f => P[Math.min(P.length - 1, Math.floor(f * P.length))];
    if (pat === 0) for (let i = 0; i < 4; i++) { const p = at(0.36 + i * 0.16); c.lineWidth = 0.1; c.beginPath(); c.arc(p[0] + 0.3, p[1] + 0.3, 0.5, 2.7, 5.2); c.stroke(); }
    else if (pat === 1) for (let i = 0; i < 8; i++) { const p = at(0.3 + i * 0.08); c.beginPath(); c.arc(p[0] + (rnd(i) - 0.5) * 0.36, p[1] + (rnd(i + 9) - 0.5) * 0.36, 0.05 + rnd(i + 3) * 0.05, 0, TAU); c.fill(); }
    else if (pat === 2) { c.lineWidth = 0.13; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
    else if (pat === 3) { const p = at(0.9); c.beginPath(); c.arc(p[0], p[1], 0.52, 0, TAU); c.fill(); }
    else for (let i = 0; i < 3; i++) { const p = at(0.4 + i * 0.2); c.lineWidth = 0.055; c.beginPath(); c.arc(p[0], p[1], 0.15, 0, TAU); c.stroke(); }
    c.restore();
    const B = sm([[-0.78, 0 + D], [-0.6, -0.34 + D + b], [-0.05, -0.28 + D + b], [0.45, -0.36 + D + b], [0.72, -0.12 + D + b], [0.6, 0.24 + D], [0.1, 0.24 + D], [-0.35, 0.16 + D], [-0.7, 0.26 + D]]);
    part(c, B, [-0.78, -0.36 + D, 1.5, 0.62], col, { tex: 'fur', s: 0.7 }); spots(c, B, [[0.55, 0.2 + D, 0.34, 0.2], [0, 0.32 + D, 0.6, 0.14]], cream, 0.75);
    leg(c, m, 0.3, 0.56, 0.12 + D, { w: 0.22, st: 0.4, lift: 0.26, col }); leg(c, m, 4.1, -0.52, 0.1 + D, { w: 0.3, st: 0.4, lift: 0.26, knee: -0.12, col });
    const hx = 0.78 + m.hit * 0.16, hy = -0.5 + D * 1.7 + b + sin(t * 1.3) * 0.015, op = Math.max(m.hit, m.spec) * 0.2, ear = sin(t * 0.9 + (o.phase || 0)) > 0.93 ? 0.16 : 0;
    part(c, limb([[0.42, -0.12 + D + b, 0.46], [hx - 0.02, hy + 0.06, 0.32]]), null, col, { tex: 'fur', s: 0.5 });
    const er = (x, k, cl) => { part(c, sm([[x - 0.12, hy - 0.1], [x - 0.24 - ear + m.lag * 0.12, hy - 0.56], [x - 0.16 - ear + m.lag * 0.14, hy - 0.66], [x + 0.08, hy - 0.46], [x + 0.15, hy - 0.12]]), [x - 0.26, hy - 0.66, 0.42, 0.56], cl); c.fillStyle = k; c.fill(sm([[x - 0.06, hy - 0.16], [x - 0.15 - ear + m.lag * 0.12, hy - 0.52], [x + 0.03, hy - 0.4], [x + 0.08, hy - 0.16]])); };
    er(hx + 0.12, '#3a2030', far(col)); if (op > 0.03) part(c, limb([[hx + 0.2, hy + 0.1, 0.12], [hx + 0.6, hy + 0.14 + op, 0.05]]), null, cream);
    part(c, sm([[hx - 0.26, hy - 0.04], [hx - 0.05, hy - 0.27], [hx + 0.28, hy - 0.18], [hx + 0.66, hy + 0.0], [hx + 0.7, hy + 0.08], [hx + 0.36, hy + 0.16], [hx - 0.05, hy + 0.24]]), [hx - 0.26, hy - 0.27, 0.96, 0.5], col, { tex: 'fur', s: 0.4 }); c.fillStyle = K.tone(cream).mid; c.fill(sm([[hx + 0.05, hy + 0.08], [hx + 0.35, hy + 0.02], [hx + 0.62, hy + 0.05], [hx + 0.62, hy + 0.1], [hx + 0.25, hy + 0.17]]));
    er(hx - 0.02, '#d99a8a', col); c.fillStyle = '#1c1014'; c.beginPath(); c.ellipse(hx + 0.68, hy + 0.02, 0.05, 0.04, 0, 0, TAU); c.fill();
    eye(c, hx + 0.22, hy - 0.05, 0.075, m, { iris: mix(glow, '#fff0b0', 0.3), lid: col, glow: lit });
  }, 'Living beasts: Kipsu');

  /* ================= THE NAGAS ================= */
  function nagaHead(c, x, y, a, s, col, su, m, op, t, i) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    const fin = su ? '#7af0f0' : mix(col, '#c8a04a', 0.45);
    for (let j = 0; j < 4; j++) { const q = 2.5 + j * 0.42; part(c, poly([[-0.08 + j * 0.02, -0.12 + j * 0.06], [cos(q) * (0.62 - j * 0.05), sin(q) * 0.5 * (j < 2 ? -1 : -1) + (j - 1.5) * 0.12], [-0.02, 0.02 + j * 0.05]]), [-0.7, -0.5, 0.8, 1], su ? mix(fin, col, 0.3) : deep(fin, 0.2), { rim: 0.02 }); }
    part(c, limb([[0, 0.12, 0.26], [0.34, 0.2 + op * 0.4, 0.18], [0.72, 0.2 + op * 0.95, 0.09]]), null, mix(col, '#e8dcae', 0.35));
    if (op > 0.06) { c.fillStyle = '#5a1420'; c.fill(poly([[0.05, 0.06], [0.76, 0.08], [0.7, 0.16 + op * 0.85], [0.3, 0.14 + op * 0.35]])); teeth(c, 0.34, 0.16 + op * 0.4, 0.7, 0.15 + op * 0.9, 3, 0.13, -1); c.strokeStyle = '#e0586a'; c.lineWidth = 0.04; c.beginPath(); c.moveTo(0.3, 0.1 + op * 0.3); c.quadraticCurveTo(0.7, 0.05 + op * 0.4, 1.0, 0.16 + op * 0.4 + sin(t * 20) * 0.03); c.stroke(); }
    part(c, sm([[-0.3, 0.04], [-0.12, -0.26], [0.25, -0.26], [0.6, -0.12], [0.9, -0.02], [0.88, 0.12], [0.4, 0.14], [-0.08, 0.26]]), [-0.3, -0.27, 1.2, 0.52], col, { tex: 'scale', s: 0.55 });
    horn(c, -0.02, -0.2, -2.7, 0.44, 0.06, 0.2, '#e4d6b4'); horn(c, 0.14, -0.22, -2.5, 0.28, 0.05, 0.2, '#d8c8a2');
    if (op > 0.06) { horn(c, 0.72, 0.08, 1.5, 0.2, 0.035, 0.1, '#fbf4e0'); horn(c, 0.55, 0.1, 1.5, 0.13, 0.03, 0.1, '#fbf4e0'); }
    eye(c, 0.3, -0.07, 0.082, m, { iris: su ? '#b8fff4' : '#f0c23a', slit: 1, lid: col, glow: su || op > 0.2, brow: 0.8 }); c.fillStyle = '#120a0a'; c.beginPath(); c.ellipse(0.82, 0, 0.03, 0.022, 0, 0, TAU); c.fill(); c.restore();
  }
  beast(['ular_naga', 'su_naga'], (c, o, t, m) => {
    const su = o.sp.id === 'su_naga', col = o.sp.color, dk = o.sp.color2, n = clamp(o.heads || (o.sp.features.heads || [1])[0] || 1, 1, 7), D = m.rest ? 0.5 : 0, glide = sin(m.w * 0.5) * m.go, belly = mix(col, '#f0e4b4', 0.55), gl = su ? '#68f0f0' : null;
    const F = su ? 0.06 * sin(t * 1.5) : 0;
    /* the far end: a spiked club on land, a broad fluke in the sea */
    const w = sin(t * 1.6) * 0.07 - m.lag * 0.16, tx = -1.72 - m.wind * 0.1, ty = 0.1 + w * 1.6 + D * 0.9 + F - m.wind * 0.3;
    const T = limb([[-0.6, 0.62 + F, 0.5], [-1.1, 0.62 + F + glide * 0.06, 0.38], [-1.5, 0.44 + w * 0.5 + F, 0.26], [tx, ty, 0.16]]); part(c, T, null, col, { tex: 'scale', s: 0.6 });
    if (su) { for (const s of [-1, 1]) part(c, sm([[tx, ty], [tx - 0.3, ty - 0.12 + s * 0.24], [tx - 0.62, ty + s * 0.56], [tx - 0.36, ty + s * 0.3]]), [tx - 0.62, ty - 0.56, 0.62, 1.1], mix(col, gl, 0.4), { rim: 0.03 }); }
    else { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; horn(c, tx - 0.08 + cos(a) * 0.17, ty - 0.08 + sin(a) * 0.17, a, 0.24, 0.06, 0, '#ddd0ac'); } part(c, ell(tx - 0.08, ty - 0.08, 0.24, 0.22), [tx - 0.32, ty - 0.3, 0.48, 0.44], deep(col, 0.3), { tex: 'stone', s: 0.4 }); }
    /* the coils */
    const coil = (P, k) => { const L = limb(P, 7); part(c, L, null, col, { tex: 'scale', s: 0.72 }); c.save(); c.clip(L); c.strokeStyle = belly; c.globalAlpha *= 0.55; c.lineWidth = P[1][2] * 0.3; c.beginPath(); L.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1] + q[2] * 0.44) : c.moveTo(q[0], q[1] + q[2] * 0.44)); c.stroke(); c.restore();
      for (let i = 3; i < L.pts.length - 2; i += 3) { const q = L.pts[i]; horn(c, q[0], q[1] - q[2] * 0.42, -1.9 + (q[0] < 0 ? -0.2 : 0.2), 0.2 * k, 0.09, -0.1, su ? mix(gl, col, 0.3) : deep(dk, 0.1)); } if (gl && o.biolum !== false && !m.dead) for (let i = 2; i < L.pts.length; i += 4) { const q = L.pts[i]; light(c, q[0], q[1], 0.17, gl, 0.65 + 0.35 * sin(t * 3 - i * 0.5)); c.fillStyle = '#d8fffa'; c.beginPath(); c.arc(q[0], q[1], 0.03, 0, TAU); c.fill(); } };
    coil([[-0.95, 0.56 + F, 0.42], [-0.3, 0.6 + F + glide * 0.05, 0.62], [0.45, 0.6 + F, 0.6], [0.95, 0.5 + F, 0.34]], 1); coil([[0.88, 0.4 + F, 0.4], [0.25, 0.3 + F + m.br * 0.02, 0.6], [-0.5, 0.26 + F, 0.56], [-0.72, 0.02 + F + D * 0.6, 0.4]], 1);
    const order = []; for (let i = 0; i < n; i++) order.push(i); order.sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2) || b - a);
    order.forEach((i, z) => {
      const f = n === 1 ? 0.35 : i / (n - 1) - 0.5, k = z < order.length - 1 ? 0.24 * (1 - z / order.length) : 0, cl = mix(col, '#1a1436', k), sway = sin(t * 1.4 + i * 1.7), late = clamp(m.hit * 1.25 - i * 0.12, 0, 1), up = 1 - Math.abs(f) * 0.36;
      let hx = 0.28 + f * 1.15 + sway * 0.07 + m.lag * 0.1, hy = -1.02 * up + sway * 0.05 + F; hx = lerp(hx, hx - 0.3, m.wind); hy = lerp(hy, hy - 0.12, m.wind); hx = lerp(hx, 1.16 - Math.abs(f) * 0.2, late); hy = lerp(hy, -0.28 + f * 0.5, late); if (m.rest) { hx = 0.5 + f * 1.3; hy = 0.4 + Math.abs(f) * 0.3; }
      const s = 0.72 * (n > 3 ? 0.84 : 1), N = limb([[-0.5 + f * 0.3, 0.12 + F, 0.44], [-0.42 + f * 0.5 - m.wind * 0.12, -0.34 * up + D * 1.1 + F, 0.34], [lerp(-0.1 + f * 0.9, hx, 0.4) - 0.12, lerp(-0.8 * up + D * 1.6, hy, 0.5) - 0.06 + F, 0.27], [hx, hy, 0.24]], 6);
      part(c, N, null, cl, { tex: 'scale', s: 0.55 }); c.save(); c.clip(N); c.strokeStyle = mix(belly, '#1a1436', k); c.globalAlpha *= 0.6; c.lineWidth = 0.1; c.beginPath(); N.pts.forEach((q, j) => j ? c.lineTo(q[0] + q[2] * 0.36, q[1] + q[2] * 0.2) : c.moveTo(q[0] + q[2] * 0.36, q[1] + q[2] * 0.2)); c.stroke(); c.restore();
      for (let j = 3; j < N.pts.length - 2; j += 3) { const q = N.pts[j], e = N.pts[j + 1], a = Math.atan2(e[1] - q[1], e[0] - q[0]); horn(c, q[0] + sin(a) * q[2] * 0.42, q[1] - cos(a) * q[2] * 0.42, a - 1.9, 0.17, 0.07, -0.1, su ? mix(gl, cl, 0.35) : deep(dk, 0.1)); }
      if (gl && o.biolum !== false && !m.dead) for (let j = 4; j < N.pts.length; j += 5) light(c, N.pts[j][0], N.pts[j][1], 0.13, gl, 0.7 + 0.3 * sin(t * 3 - j * 0.4 + i));
      nagaHead(c, hx, hy, m.rest ? 0.2 : lerp(0.14 + sway * 0.08 - m.wind * 0.3, 0.2, late), s, cl, su, m, Math.max(late, m.spec, m.wind * 0.35) * 0.46, t, i);
    });
  }, 'Living beasts: the Nagas');

  /* ================= THE SEA ================= */
  beast(['hvaleia'], (c, o, t, m) => {
    const col = o.sp.color, dk = o.sp.color2, F = m.rest ? 0.34 : sin(t * 1.2) * 0.05, sw = sin(t * 1.5 + m.w * 0.12), w1 = sw * 0.06 - m.lag * 0.08, w2 = sin(t * 1.5 + m.w * 0.12 - 0.9) * 0.17 - m.lag * 0.26, belly = mix(col, '#dce8e0', 0.55);
    const ex = -2.35, ey = 0 + F + w2 * 1.5 - m.wind * 0.34, op = Math.max(m.hit, m.wind * 0.45, m.spec) * 0.4;
    part(c, sm([[0.05, 0.3 + F], [0.2, 0.62 + F - sw * 0.1], [-0.2, 0.98 + F - sw * 0.2], [-0.42, 0.9 + F - sw * 0.2], [-0.3, 0.4 + F]]), [-0.45, 0.3 + F, 0.7, 0.7], far(dk), { rim: 0.03 });
    const T = limb([[-0.7, 0.02 + F, 0.92], [-1.3, 0.04 + F + w1, 0.52], [-1.85, 0.02 + F + w2, 0.28], [ex, ey, 0.22]], 6); part(c, T, null, col, { tex: 'skin', s: 0.9 });
    part(c, sm([[ex + 0.22, ey - 0.1], [ex - 0.02, ey - 0.34], [ex - 0.42, ey - 0.26], [ex - 0.52, ey + 0.06], [ex - 0.3, ey + 0.32], [ex + 0.1, ey + 0.24]]), [ex - 0.52, ey - 0.34, 0.76, 0.66], deep(col, 0.25), { tex: 'stone', s: 0.5 }); for (let i = 0; i < 6; i++) { const a = 1.3 + i * 0.72; horn(c, ex - 0.14 + cos(a) * 0.28, ey + sin(a) * 0.24, a, 0.17, 0.07, 0, '#cfd8d4'); }
    const lo = op * 0.8; part(c, sm([[0.35, 0.42 + F], [0.9, 0.58 + F + lo * 0.5], [1.5, 0.42 + F + lo], [1.52, 0.28 + F + lo], [0.9, 0.24 + F + lo * 0.2], [0.35, 0.16 + F]]), [0.35, 0.16 + F, 1.2, 0.6], mix(belly, col, 0.2), { tex: 'skin', s: 0.7 });
    if (op > 0.03) { c.fillStyle = '#3a0e1e'; c.fill(poly([[0.62, 0.16 + F], [1.5, 0.12 + F], [1.48, 0.32 + F + lo], [0.9, 0.3 + F + lo * 0.3]])); teeth(c, 0.85, 0.3 + F + lo * 0.35, 1.48, 0.32 + F + lo, 6, 0.16, -1); }
    const B = sm([[-1.0, 0.04 + F], [-0.75, -0.46 + F], [0, -0.72 + F], [0.8, -0.62 + F], [1.45, -0.26 + F], [1.62, 0.06 + F], [1.3, 0.22 + F], [0.6, 0.28 + F], [0.1, 0.58 + F], [-0.7, 0.46 + F]]); part(c, B, [-1, -0.72 + F, 2.6, 1.3], col, { tex: 'skin', s: 1.1, rim: 0.09 });
    c.save(); c.clip(B); c.fillStyle = belly; c.globalAlpha *= 0.75; c.beginPath(); c.ellipse(-0.1, 0.62 + F, 1.05, 0.3, 0.06, 0, TAU); c.fill(); c.strokeStyle = deep(col, 0.35); c.globalAlpha *= 0.6; c.lineWidth = 0.022; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(1.1, 0.24 + F + i * 0.05); c.quadraticCurveTo(0.2, 0.42 + F + i * 0.07, -0.8, 0.3 + F + i * 0.06); c.stroke(); }
    c.globalAlpha = 1 * (o.alpha != null ? o.alpha : 1); c.fillStyle = pale(col, 0.4); for (let i = 0; i < 16; i++) { c.globalAlpha = 0.28; c.beginPath(); c.ellipse(-0.9 + rnd(i) * 2.0, -0.6 + F + rnd(i + 30) * 0.5, 0.03 + rnd(i + 60) * 0.06, 0.03 + rnd(i + 90) * 0.03, 0, 0, TAU); c.fill(); } c.restore();
    teeth(c, 0.82, 0.24 + F, 1.52, 0.12 + F, 7, 0.14, 1);
    /* the row of blowholes, breathing mist */
    for (let i = 0; i < 4; i++) { const x = -0.42 + i * 0.32, y = -0.64 + F - sin((x + 1) * 1.2) * 0.07; part(c, ell(x, y, 0.1, 0.06, -0.05), [x - 0.1, y - 0.06, 0.2, 0.12], deep(col, 0.4)); c.fillStyle = '#06101a'; c.beginPath(); c.ellipse(x, y - 0.02, 0.055, 0.026, 0, 0, TAU); c.fill(); const f = (t * 0.42 + i * 0.25) % 1; if (!m.rest && f < 0.6) { const u = f / 0.6, z = 0.1 + u * 0.2; K.soft(c, DYA.sprites.puff('#dff2f6', i), x - u * 0.14, y - u * 0.72, z, (1 - u) * 0.65); } }
    part(c, sm([[-0.1, -0.62 + F], [-0.42, -0.98 + F], [-0.62, -1.0 + F], [-0.5, -0.5 + F]]), [-0.62, -1 + F, 0.5, 0.5], deep(col, 0.2), { rim: 0.03 });
    [[1.02, -0.28, 0.1], [0.76, -0.38, 0.085], [1.24, -0.16, 0.07], [0.82, -0.12, 0.075], [0.55, -0.24, 0.06], [1.06, -0.04, 0.055]].forEach((e, i) => eye(c, e[0], e[1] + F, e[2], Object.assign({}, m, { blink: m.rest || ((t * 0.23 + i * 0.29) % 1) < 0.04 ? 1 : 0 }), { iris: '#ffd86a', slit: 1, lid: col, glow: i < 2 }));
    part(c, sm([[0.42, 0.3 + F], [0.5, 0.66 + F + sw * 0.12], [0.02, 1.02 + F + sw * 0.24], [-0.26, 0.92 + F + sw * 0.24], [0.0, 0.36 + F]]), [-0.26, 0.3 + F, 0.76, 0.74], dk, { tex: 'skin', s: 0.6 });
  }, 'Living beasts: Hvaleia');

  beast(['harkal'], (c, o, t, m) => {
    const col = o.sp.color, dk = o.sp.color2, F = m.rest ? 0.5 : -0.12 + sin(t * 1.9) * 0.06, sp = t * 4.2 + m.w * 0.4, a1 = sin(sp) * 0.05, a2 = sin(sp - 0.9) * 0.12 - m.lag * 0.06, a3 = sin(sp - 1.7) * 0.22 - m.lag * 0.14, belly = mix(col, '#eef2ea', 0.62), op = Math.max(m.hit, m.wind * 0.6, m.spec) * 0.44, tx = -1.72, ty = F + a3;
    part(c, sm([[0.2, 0.12 + F], [0.1, 0.5 + F], [-0.34, 0.78 + F], [-0.18, 0.2 + F]]), [-0.34, 0.12 + F, 0.55, 0.66], far(dk));
    part(c, sm([[tx + 0.2, ty], [tx - 0.1, ty - 0.3], [tx - 0.5, ty - 0.86], [tx - 0.34, ty - 0.2], [tx - 0.22, ty + 0.06], [tx - 0.34, ty + 0.58], [tx + 0.02, ty + 0.18]]), [tx - 0.5, ty - 0.86, 0.7, 1.4], dk, { rim: 0.04 });
    part(c, sm([[0.3, 0.16 + F], [0.85, 0.3 + F + op * 0.7], [1.2, 0.26 + F + op], [1.18, 0.16 + F + op], [0.7, 0.06 + F]]), [0.3, 0.06 + F, 0.9, 0.7], belly);
    if (op > 0.04) { c.fillStyle = '#561020'; c.fill(poly([[0.5, 0.06 + F], [1.24, 0.02 + F], [1.16, 0.18 + F + op * 0.9], [0.75, 0.16 + F + op * 0.4]])); teeth(c, 0.72, 0.16 + F + op * 0.4, 1.17, 0.18 + F + op * 0.95, 6, 0.14, -1); }
    const B = limb([[1.24, -0.04 + F, 0.14], [0.98, -0.08 + F, 0.42], [0.45, -0.06 + F, 0.7], [-0.2, F + a1 * 0.4, 0.72], [-0.9, F + a1 + a2 * 0.5, 0.42], [-1.4, F + a2, 0.2], [tx, ty, 0.14]], 6); part(c, B, null, col, { tex: 'skin', s: 0.8, rim: 0.07 });
    c.save(); c.clip(B); c.strokeStyle = belly; c.globalAlpha *= 0.8; c.lineWidth = 0.24; c.beginPath(); B.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1] + q[2] * 0.5) : c.moveTo(q[0], q[1] + q[2] * 0.5)); c.stroke(); c.restore();
    part(c, sm([[0.25, -0.34 + F], [-0.12, -0.92 + F], [-0.32, -0.98 + F], [-0.3, -0.32 + F]]), [-0.34, -0.98 + F, 0.6, 0.66], dk, { rim: 0.04 }); part(c, sm([[-0.9, -0.16 + F + a2 * 0.5], [-1.16, -0.42 + F + a2 * 0.5], [-1.1, -0.12 + F + a2 * 0.5]]), [-1.16, -0.42 + F, 0.3, 0.3], dk);
    teeth(c, 0.66, 0.06 + F, 1.2, 0 + F, 7, 0.13, 1);
    c.strokeStyle = deep(col, 0.4); c.lineWidth = 0.028; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0.5 - i * 0.09, -0.12 + F); c.quadraticCurveTo(0.44 - i * 0.09, 0.02 + F, 0.5 - i * 0.09, 0.16 + F); c.stroke(); }
    /* old scars, healed pale */
    for (const [x, y, l, a] of [[-0.02, -0.2, 0.34, 0.5], [0.08, -0.14, 0.3, 0.5], [-0.62, -0.06, 0.24, -0.6], [0.74, -0.2, 0.22, 1.1]]) { c.strokeStyle = pale(col, 0.7); c.lineWidth = 0.03; c.beginPath(); c.moveTo(x, y + F); c.lineTo(x + cos(a) * l, y + sin(a) * l + F); c.stroke(); c.strokeStyle = deep(col, 0.3); c.lineWidth = 0.012; c.beginPath(); c.moveTo(x, y + 0.02 + F); c.lineTo(x + cos(a) * l, y + 0.02 + sin(a) * l + F); c.stroke(); }
    eye(c, 0.92, -0.12 + F, 0.066, m, { iris: '#ffe27a', slit: 1, lid: col, glow: 1, brow: 0.9 });
    part(c, sm([[0.36, 0.14 + F], [0.3, 0.42 + F], [-0.3, 0.92 + F + a1 * 2], [-0.4, 0.8 + F + a1 * 2], [-0.06, 0.18 + F]]), [-0.4, 0.14 + F, 0.76, 0.78], dk, { rim: 0.04 });
  }, 'Living beasts: Harkal');

  beast(['raf_krabbi'], (c, o, t, m) => {
    const col = o.sp.color, el = o.sp.color2, D = m.rest ? 0.26 : 0, b = -m.bob * 0.6 + m.br * 0.012, y0 = 0.18 + D + b, hot = o.charged ? 1 : 0.4 + 0.2 * sin(t * 5);
    for (const s of [-1, 1]) for (let i = 2; i >= 0; i--) { const q = K.step(m, i * 2.1 + (s > 0 ? 1 : 0)), hx = s * (0.5 + i * 0.07), kx = s * (0.98 + i * 0.13), fx = s * (1.16 + i * 0.13) + q.x * 0.16, fy = GROUND - 0.02 - i * 0.05 - q.up * 0.16, cl = i ? mix(col, '#1a1436', i * 0.18) : col; part(c, limb(m.rest ? [[hx, y0 + 0.16, 0.16], [s * 1.0, GROUND - 0.12, 0.12], [s * 0.7, GROUND - 0.05, 0.05]] : [[hx, y0 + 0.16, 0.17], [kx, y0 - 0.12 + i * 0.06, 0.15], [fx, fy, 0.045]], 4), null, cl, { rim: 0.03 }); }
    const claw = (s, z) => { const cl = z ? col : far(col), raise = z ? Math.max(m.wind, m.spec) : m.wind * 0.6, ax = s * (1.0 + m.hit * (s > 0 ? 0.42 : -0.1)), ay = y0 - 0.36 - raise * 0.42 + sin(t * 1.6 + s) * 0.03 + m.hit * 0.18, op = 0.16 + raise * 0.3 + (sin(t * 1.1 + s * 2) > 0.9 ? 0.14 : 0) - m.hit * 0.16; part(c, limb([[s * 0.62, y0 + 0.02, 0.2], [s * 0.95, y0 - 0.02, 0.2], [ax, ay + 0.12, 0.24]], 4), null, cl); c.save(); c.translate(ax, ay); c.scale(s, 1); c.rotate(-0.5 + m.hit * 0.4); for (const k of [1, -1]) { c.save(); c.rotate(k * op); part(c, sm([[-0.12, 0], [0.02, k * 0.24], [0.34, k * 0.26], [0.66, k * 0.05], [0.66, k * 0.02], [0.3, k * 0.04]]), [-0.1, k > 0 ? 0 : -0.26, 0.78, 0.26], k > 0 ? deep(cl, 0.16) : cl, { tex: 'skin', s: 0.4 }); teeth(c, 0.2, k * 0.045, 0.6, k * 0.03, 4, 0.05, -k, '#f6e4c8'); c.restore(); } c.restore(); };
    claw(-m.L * -1 > 0 ? -1 : -1, 0);
    const B = sm([[-0.86, y0 + 0.02], [-0.66, y0 - 0.34], [0, y0 - 0.5], [0.66, y0 - 0.34], [0.86, y0 + 0.02], [0.5, y0 + 0.36], [0, y0 + 0.42], [-0.5, y0 + 0.36]]); part(c, B, [-0.86, y0 - 0.5, 1.72, 0.92], col, { tex: 'skin', s: 0.7, rim: 0.08 });
    for (let i = 0; i < 3; i++) { const y = y0 - 0.28 + i * 0.17, w = 0.5 + i * 0.13; part(c, sm([[-w, y + 0.08], [-w * 0.5, y - 0.11], [0, y - 0.16], [w * 0.5, y - 0.11], [w, y + 0.08], [0, y + 0.05]]), [-w, y - 0.16, w * 2, 0.26], pale(col, 0.12 - i * 0.05), { rim: 0.035 }); }
    for (let i = 0; i < 6; i++) horn(c, -0.72 + i * 0.29, y0 - 0.26 - sin((i + 0.5) / 6 * Math.PI) * 0.18, -1.57 + (i - 2.5) * 0.24, 0.17, 0.06, 0, '#f0d8c0');
    for (const s of [-1, 1]) { const x = s * 0.2 + 0.08, y = y0 - 0.66 + D + sin(t * 1.4 + s) * 0.02; part(c, limb([[s * 0.16 + 0.05, y0 - 0.36, 0.08], [x, y + 0.04, 0.07]], 3), null, col); eye(c, x, y, 0.095, m, { white: '#fff6dc', iris: '#2a2430', lid: col }); }
    c.strokeStyle = '#3a1016'; c.lineWidth = 0.03; c.beginPath(); c.moveTo(-0.12, y0 + 0.2); c.quadraticCurveTo(0.08, y0 + 0.27, 0.28, y0 + 0.18); c.stroke();
    claw(1, 1);
    /* the charge it always carries */
    if (!m.dead) { c.save(); c.globalCompositeOperation = 'lighter'; light(c, 0, y0 - 0.1, 1.05, el, hot * 0.4); const sd = Math.floor(t * 13); for (let i = 0; i < (o.charged ? 5 : 2); i++) { if (rnd(sd + i * 5) < 0.35) continue; let x = -0.7 + rnd(sd + i) * 1.4, y = y0 - 0.4 * rnd(sd * 2 + i); const P = [[x, y]]; for (let j = 0; j < 4; j++) { x += (rnd(sd + i * 3 + j) - 0.5) * 0.36; y += (rnd(sd * 3 + i + j) - 0.62) * 0.3; P.push([x, y]); } for (const [w, k] of [[0.09, el], [0.028, '#f4feff']]) { c.strokeStyle = k; c.globalAlpha = w > 0.05 ? 0.4 : 0.95; c.lineWidth = w; c.beginPath(); P.forEach((q, j) => j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); } } c.restore(); }
  }, 'Living beasts: Raf Krabbi');

  /* ================= SHELLS ================= */
  beast(['ular_grothyn', 'su_grothyn', 'eldi_grothyn'], (c, o, t, m) => {
    const col = o.sp.color, dk = o.sp.color2, id = o.sp.id, vine = id[0] === 's' ? '#4fb0b8' : id[0] === 'e' ? '#e0823a' : '#6fa03c', D = m.rest ? 0.12 : 0, y0 = 0.2 + D, br = m.br * 0.014;
    for (const [x, d] of [[-0.7, -1], [-0.25, -0.4], [0.3, 0.5], [0.7, 1]]) part(c, limb([[x, 0.66, 0.2], [x + d * 0.24, 0.84, 0.12], [x + d * 0.52, 0.9, 0.04]], 4), null, deep(vine, 0.35), { rim: 0.03 });     // the roots that hold it down
    /* a coiled shell: every ring laid over the last */
    const ring = (x, y, s, k, a) => part(c, sm([[x - s, y + s * 0.3], [x - s * 0.82, y - s * 0.56], [x - s * 0.1, y - s * 0.94], [x + s * 0.7, y - s * 0.66], [x + s, y + s * 0.1], [x + s * 0.7, y + s * 0.74], [x - s * 0.5, y + s * 0.78]]), [x - s, y - s * 0.94, s * 2, s * 1.7], mix(k, a || col, 0.5), { tex: 'stone', s: 0.8, a: 0.7, rim: 0.07 });
    ring(-0.1, y0 - br, 1.0 + br, col); 
    c.save(); c.clip(ell(-0.1, y0 - 0.06, 0.98, 0.86)); for (let i = 0; i < 9; i++) { const f = i / 9; c.strokeStyle = i % 2 ? deep(col, 0.42) : pale(col, 0.34); c.globalAlpha *= 0.94; c.lineWidth = 0.05; c.beginPath(); c.ellipse(-0.32 + f * 0.12, y0 - 0.08, 0.2 + f * 0.86, 0.18 + f * 0.78, -0.2, 2.2, 6.2); c.stroke(); } c.restore();
    ring(-0.38, y0 - 0.2, 0.52, dk, col); ring(-0.44, y0 - 0.26, 0.27, col, dk); ring(-0.46, y0 - 0.28, 0.12, pale(col, 0.4), col);
    for (let i = 0; i < 6; i++) { const a = 3.5 + i * 0.46; horn(c, -0.1 + cos(a) * 0.95, y0 + sin(a) * 0.84, a, 0.24, 0.085, 0.12, pale(dk, 0.45)); }
    /* the mouth of the shell, dark, with something watching */
    part(c, ell(0.66, y0 + 0.14, 0.36, 0.44, 0.2), [0.3, y0 - 0.3, 0.72, 0.88], pale(col, 0.4), { rim: 0.05 }); c.fillStyle = '#0c0810'; c.fill(ell(0.69, y0 + 0.15, 0.27, 0.35, 0.2));
    if (!m.rest) { light(c, 0.66, y0 + 0.16, 0.3, vine, 0.5 + 0.2 * sin(t * 2)); }
    /* the one long vine */
    const s = t * 1.3, V = m.rest ? [[0.66, y0 + 0.2, 0.2], [0.95, 0.72, 0.15], [1.35, 0.84, 0.08]] : (() => { const e = m.hit, w = m.wind, x3 = lerp(lerp(1.08, 0.2, w), 2.05, e) + sin(s) * 0.12, y3 = lerp(lerp(-0.92, -1.3, w), 0.05, e) + cos(s * 0.8) * 0.06, x2 = lerp(lerp(1.42, 0.95, w), 1.5, e) + sin(s - 0.6) * 0.06, y2 = lerp(lerp(-0.42, -0.95, w), -0.24, e); return [[0.62, y0 + 0.22, 0.26], [1.12, y0 + 0.08, 0.21], [x2, y2, 0.16], [x3, y3, 0.1], [x3 + 0.2 * (1 - e) + 0.16, y3 - 0.14 + e * 0.24, 0.045]]; })(), L = limb(V, 6);
    part(c, L, null, vine, { tex: 'bark', s: 0.5, a: 0.6, rim: 0.05 });
    for (let i = 6; i < L.pts.length - 3; i += 4) { const q = L.pts[i]; horn(c, q[0], q[1], -0.7 + (i % 8 ? 2.6 : 0), 0.13, 0.04, 0.2, pale(vine, 0.5)); } { const q = L.pts[L.pts.length - 5], g = id[0] === 'e' ? '#ffb04a' : pale(vine, 0.2); for (const a of [-1.9, -0.9, 0.3]) leaf(c, q[0], q[1], a + sin(s) * 0.15, 0.32, g); }
    if (id[0] === 'e' && !m.dead) light(c, -0.4, y0 - 0.26, 0.7, '#ff7a22', 0.4 + 0.14 * sin(t * 4));
  }, 'Living beasts: the Grothyns');

  beast(['tonguatjis'], (c, o, t, m) => {
    const col = o.sp.color, ton = o.sp.color2, D = m.rest ? 0.26 : 0, b = -m.bob * 0.5, skin = mix(col, '#a89a5a', 0.4), op = Math.max(m.hit, m.spec, m.wind * 0.6) * 0.5;
    part(c, limb([[-0.85, 0.36 + D, 0.34], [-1.25, 0.46 + D + sin(t * 1.6) * 0.03, 0.2], [-1.6, 0.6 + D * 0.6 - m.lag * 0.08, 0.05]], 4), null, skin, { tex: 'scale', s: 0.4 });
    leg(c, m, 3.4, 0.5, 0.34 + D, { w: 0.4, st: 0.24, lift: 0.14, col: skin, far: 1, tex: 'scale' }); leg(c, m, 0.9, -0.55, 0.34 + D, { w: 0.42, st: 0.24, lift: 0.14, col: skin, far: 1, tex: 'scale' });
    part(c, sm([[-0.9, 0.3 + D + b], [-0.4, 0.62 + D + b], [0.5, 0.62 + D + b], [0.92, 0.3 + D + b], [0, 0.1 + D]]), [-0.9, 0.1 + D, 1.8, 0.55], mix(skin, '#e8d8a0', 0.35));
    leg(c, m, 0.3, 0.55, 0.4 + D, { w: 0.42, st: 0.24, lift: 0.14, col: skin, tex: 'scale', claw: '#e4d8b4' }); leg(c, m, 4, -0.62, 0.4 + D, { w: 0.44, st: 0.24, lift: 0.14, col: skin, tex: 'scale', claw: '#e4d8b4' });
    const y = D + b, S = sm([[-1.08, 0.34 + y], [-0.96, -0.18 + y], [-0.5, -0.62 + y], [0.1, -0.76 + y], [0.68, -0.52 + y], [1.0, -0.06 + y], [1.02, 0.34 + y], [0, 0.46 + y]]); part(c, S, [-1.08, -0.76 + y, 2.1, 1.2], col, { tex: 'stone', s: 0.9, a: 0.8, rim: 0.09 });
    /* the plates of the shell, each raised to a point */
    c.save(); c.clip(S); for (const [x, yy, s] of [[-0.68, 0.06, 0.32], [0.62, 0.0, 0.32], [-0.36, -0.28, 0.32], [0.3, -0.34, 0.33], [-0.03, 0.06, 0.36]]) { const p = poly([0, 1, 2, 3, 4, 5].map(i => [x + cos(i * TAU / 6 + 0.5) * s, yy + y + sin(i * TAU / 6 + 0.5) * s * 0.86])); part(c, p, [x - s, yy + y - s, s * 2, s * 1.8], mix(col, '#8a7a3c', 0.24), { tex: 'stone', s: 0.5, rim: 0.05 }); c.strokeStyle = deep(col, 0.55); c.lineWidth = 0.028; c.stroke(p); } c.restore();
    for (const [x, yy] of [[-0.72, -0.46], [-0.34, -0.68], [0.1, -0.76], [0.52, -0.62], [0.84, -0.34]]) horn(c, x, yy + y + 0.05, -1.57 + x * 0.5, 0.2, 0.1, 0, '#cbbf8c');
    part(c, limb([[-1.04, 0.36 + y, 0.12], [0, 0.47 + y, 0.16], [1.02, 0.34 + y, 0.12]], 6), null, mix(col, '#c8b46a', 0.45), { rim: 0.03 });
    const hx = 0.96 + m.hit * 0.34 - m.wind * 0.22, hy = 0.12 + D * 1.3 + b + sin(t * 1.2) * 0.02;
    part(c, limb([[0.72, 0.24 + y, 0.46], [hx + 0.08, hy + 0.06, 0.4]], 4), null, skin, { tex: 'scale', s: 0.4 });
    part(c, sm([[hx, hy + 0.16], [hx + 0.36, hy + 0.3 + op * 0.4], [hx + 0.8, hy + 0.3 + op], [hx + 0.86, hy + 0.12 + op * 0.9], [hx + 0.36, hy + 0.1]]), [hx, hy, 0.86, 0.7], deep(col, 0.1), { tex: 'stone', s: 0.4 });
    if (op > 0.04) { c.fillStyle = '#4a0f1a'; c.fill(poly([[hx + 0.16, hy + 0.08], [hx + 0.86, hy + 0.02], [hx + 0.8, hy + 0.14 + op * 0.86], [hx + 0.4, hy + 0.12 + op * 0.4]])); part(c, limb([[hx + 0.2, hy + 0.16 + op * 0.2, 0.16], [hx + 0.62, hy + 0.12 + op * 0.4, 0.15], [hx + 0.98 + m.hit * 0.3, hy + 0.04 + op * 0.3, 0.1]], 4), null, ton, { rim: 0.03 }); }
    part(c, sm([[hx - 0.12, hy - 0.12], [hx + 0.14, hy - 0.34], [hx + 0.54, hy - 0.3], [hx + 0.92, hy - 0.06], [hx + 0.98, hy + 0.18], [hx + 0.8, hy + 0.1], [hx + 0.4, hy + 0.14], [hx - 0.08, hy + 0.2]]), [hx - 0.12, hy - 0.34, 1.1, 0.54], col, { tex: 'stone', s: 0.45 }); horn(c, hx + 0.9, hy + 0.06, 1.7, 0.2, 0.08, 0.2, '#e8dcb0');
    c.strokeStyle = deep(col, 0.6); c.lineWidth = 0.03; c.beginPath(); c.moveTo(hx + 0.06, hy + 0.12); c.quadraticCurveTo(hx + 0.45, hy + 0.09, hx + 0.88, hy + 0.08); c.stroke();
    eye(c, hx + 0.42, hy - 0.12, 0.08, m, { iris: '#f0b83a', slit: 1, lid: col, brow: 0.8 });
  }, 'Living beasts: Tonguatjis');

  beast(['mikolo_moko'], (c, o, t, m) => {
    const col = o.sp.color, dk = o.sp.color2, D = m.rest ? 0.3 : 0, ph = t * 1.6 + m.w * 0.7, amp = 0.09 + m.go * 0.1, P = [], N = 9;
    for (let i = 0; i < N; i++) { const u = i / (N - 1), x = -1.5 + u * 1.95 + m.lunge * 0.2 * u; P.push([x, 0.7 + sin(ph - u * 7) * amp * (1 - u * 0.4), lerp(0.05, 0.36, Math.pow(u, 0.7))]); }
    const hx = 0.95 + m.hit * 0.42 - m.wind * 0.24 + sin(t * 1.5) * 0.04, hy = -0.32 + D * 3 + sin(t * 2) * 0.03 + m.hit * 0.34 - m.wind * 0.12; P.push([0.72 - m.wind * 0.1, 0.48 + D * 0.6, 0.36], [0.66 - m.wind * 0.16, 0.1 + D * 1.6, 0.31], [hx - 0.08, hy + 0.06, 0.26]);
    const L = limb(P, 5); part(c, L, null, col, { tex: 'scale', s: 0.5, rim: 0.06 });
    c.save(); c.clip(L); c.fillStyle = deep(dk, 0.15); c.globalAlpha *= 0.75; for (let i = 4; i < L.pts.length - 3; i += 4) { const q = L.pts[i]; c.beginPath(); c.ellipse(q[0], q[1] - q[2] * 0.3, 0.09, q[2] * 0.3, 0.2, 0, TAU); c.fill(); } c.restore();
    const op = Math.max(m.hit, m.spec) * 0.3; part(c, limb([[hx - 0.05, hy + 0.1, 0.16], [hx + 0.46, hy + 0.12 + op, 0.08]], 3), null, mix(col, '#efe6b8', 0.5)); if (op > 0.05) { horn(c, hx + 0.4, hy + 0.08, 1.5, 0.14, 0.03, 0.1, '#fffbea'); }
    if (sin(t * 2.3) > 0.3 && !m.rest) { c.strokeStyle = '#d8485a'; c.lineWidth = 0.035; c.beginPath(); c.moveTo(hx + 0.5, hy + 0.08); c.lineTo(hx + 0.72, hy + 0.1); c.lineTo(hx + 0.82, hy + 0.04); c.moveTo(hx + 0.72, hy + 0.1); c.lineTo(hx + 0.82, hy + 0.16); c.stroke(); }
    part(c, sm([[hx - 0.24, hy], [hx - 0.06, hy - 0.2], [hx + 0.24, hy - 0.18], [hx + 0.55, hy - 0.02], [hx + 0.55, hy + 0.09], [hx + 0.2, hy + 0.13], [hx - 0.16, hy + 0.17]]), [hx - 0.24, hy - 0.2, 0.8, 0.38], col, { tex: 'scale', s: 0.4 });
    /* a thief's mask */
    c.fillStyle = deep(dk, 0.5); c.fill(sm([[hx - 0.24, hy - 0.05], [hx + 0.12, hy - 0.17], [hx + 0.4, hy - 0.08], [hx + 0.38, hy + 0.03], [hx + 0.1, hy + 0.06], [hx - 0.2, hy + 0.05]])); eye(c, hx + 0.17, hy - 0.055, 0.08, m, { iris: '#ffd23f', slit: 1, lid: dk, glow: 1 });
  }, 'Living beasts: Mikolo Moko');

  /* ================= WINGS ================= */
  /* a feathered wing seen from the side. f runs 1 (raised) to -0.6 (pressed down); as it passes the
     middle it is seen edge on */
  function wing(c, x, y, f, col, tip, s, isFar, m) {
    c.save(); c.translate(x, y); c.scale(s, s * (Math.abs(f) < 0.14 ? (f < 0 ? -0.14 : 0.14) : f)); if (isFar) { col = far(col); tip = far(tip); }
    const lag = 0.16 * m.L * 0; for (let i = 7; i >= 0; i--) { const u = i / 7, a = -1.42 - u * 1.36 + lag, l = 1.5 - u * 0.42, sx = 0.3 - u * 0.42, sy = -0.66 + u * 0.26, ex = sx + cos(a) * l, ey = sy + sin(a) * l * 0.92; part(c, limb([[sx, sy, 0.13], [lerp(sx, ex, 0.55) - 0.03, lerp(sy, ey, 0.55), 0.25], [ex, ey, 0.07]], 4), null, i % 2 ? tip : deep(tip, 0.13), { rim: 0.025 }); c.strokeStyle = deep(tip, 0.4); c.lineWidth = 0.014; c.beginPath(); c.moveTo(sx, sy); c.lineTo(lerp(sx, ex, 0.94), lerp(sy, ey, 0.94)); c.stroke(); }
    for (let i = 5; i >= 0; i--) { const u = i / 5, a = -2.1 - u * 0.75, l = 0.84 - u * 0.1, sx = 0.22 - u * 0.4, sy = -0.46 + u * 0.36; part(c, limb([[sx, sy, 0.16], [sx + cos(a) * l * 0.55, sy + sin(a) * l * 0.55, 0.25], [sx + cos(a) * l, sy + sin(a) * l, 0.11]], 3), null, mix(col, tip, 0.35), { rim: 0.025 }); }
    part(c, sm([[0.22, 0.14], [0.42, -0.3], [0.44, -0.78], [0.2, -0.86], [-0.08, -0.52], [-0.4, -0.2], [-0.34, 0.12]]), [-0.4, -0.86, 0.84, 1], col, { tex: 'feather', s: 0.6 }); c.restore();
  }
  beast(['albali_byrd', 'albali_villtur', 'kuni_byrd_wild', 'kuni_byrd_ridden'], (c, o, t, m) => {
    const id = o.sp.id, alb = id[0] === 'a', wild = id === 'albali_villtur', col = o.sp.color, c2 = o.sp.color2, ridden = id === 'kuni_byrd_ridden', beakC = alb ? '#e0b04a' : '#e8c25a', tip = alb ? (wild ? '#4a3c36' : '#cfc2a6') : '#4c361e', chest = alb ? pale(col, 0.5) : '#d9b98a';
    const rate = m.go > 0.3 ? (m.run ? 11 : 8.5) : 5, bt = m.rest ? 0 : sin(t * rate), F = m.rest ? 0.42 : -0.2 - bt * 0.07, f = m.dead ? 0.25 : m.dorm ? 0.34 : 0.26 + bt * 0.78, dv = m.hit * 0.3 - m.wind * 0.16, hx = 0.82 + m.hit * 0.18, hy = -0.44 + F + m.hit * 0.28 - m.wind * 0.12;
    wing(c, 0.12, -0.26 + F, clamp(f + 0.12 + m.wind * 0.3, -0.7, 1.1), col, tip, 0.98, true, m);
    /* tail, a fan of long feathers */
    for (let i = 0; i < 6; i++) { const a = 2.86 + i * 0.13 - m.lag * 0.1 + sin(t * 2 + i * 0.3) * 0.02, l = 1.12 - Math.abs(i - 2.5) * 0.06; part(c, limb([[-0.6, 0.02 + F, 0.13], [-0.6 + cos(a) * l * 0.6, F + sin(a) * l * 0.6, 0.2], [-0.6 + cos(a) * l, F + sin(a) * l, 0.09]], 3), null, i % 2 ? tip : mix(col, tip, 0.5), { rim: 0.02 }); }
    /* legs: tucked up behind in the air, talons first in the strike */
    for (const s of [1, 0]) { const k = m.hit, gx = m.rest ? 0.16 - s * 0.2 : lerp(-0.42 - s * 0.12, 0.72 + s * 0.12, k), gy = m.rest ? GROUND - 0.03 : lerp(0.5 + F, 0.62 + F, k), cl = s ? far(beakC) : beakC; part(c, limb([[-0.02 - s * 0.12, 0.2 + F, 0.26], [lerp(-0.14, 0.3, k) - s * 0.1, 0.46 + F, 0.13], [gx, gy, 0.075]], 4), null, m.hit > 0.3 ? cl : mix(cl, col, 0.35)); for (let i = 0; i < 3; i++) horn(c, gx, gy, (m.rest ? 0.1 : lerp(2.5, 0.5, k)) + (i - 1) * 0.5, 0.2, 0.035, 0.5, '#2a1e18'); }
    const B = sm([[0.72, -0.44 + F], [0.74, 0.02 + F + dv * 0.3], [0.3, 0.34 + F], [-0.35, 0.26 + F], [-0.86, 0.02 + F], [-0.5, -0.24 + F], [0.1, -0.42 + F]]); part(c, B, [-0.86, -0.44 + F, 1.6, 0.8], col, { tex: 'feather', s: 0.8 }); spots(c, B, [[0.6, 0.14 + F, 0.36, 0.3], [0.1, 0.34 + F, 0.5, 0.16]], chest, 0.6);
    part(c, limb([[0.42, -0.16 + F, 0.56], [hx - 0.04, hy + 0.06, 0.4]], 4), null, col, { tex: 'feather', s: 0.5 });
    if (!alb) for (let i = 0; i < 5; i++) part(c, limb([[hx - 0.16 - i * 0.05, hy - 0.12 + i * 0.07, 0.09], [hx - 0.44 - i * 0.04 + m.lag * 0.1, hy - 0.26 + i * 0.12, 0.03]], 2), null, i % 2 ? tip : col, { flat: 1 });
    if (alb) for (let i = 0; i < 5; i++) { const a = -2.5 + i * 0.34, x = hx + cos(a) * 0.2, y = hy + sin(a) * 0.2; horn(c, x, y, a - 0.1, 0.42 + (i === 2 ? 0.14 : 0), 0.062, -0.22, c2); if (!wild && !m.dead) light(c, x + cos(a) * 0.36, y + sin(a) * 0.4, 0.13, '#ff9a8a', 0.6 + 0.25 * sin(t * 2.4 + i)); }
    const op = Math.max(m.hit, m.spec) * 0.24; part(c, limb([[hx + 0.12, hy + 0.12, 0.13], [hx + 0.42, hy + 0.16 + op, 0.04]], 3), null, deep(beakC, 0.25));
    part(c, ell(hx, hy, 0.29, 0.26, 0.1), [hx - 0.29, hy - 0.26, 0.58, 0.52], col, { tex: 'feather', s: 0.35 }); part(c, sm([[hx + 0.15, hy - 0.14], [hx + 0.42, hy - 0.12], [hx + 0.62, hy + 0.06], [hx + 0.58, hy + 0.24], [hx + 0.46, hy + 0.1], [hx + 0.16, hy + 0.12]]), [hx + 0.15, hy - 0.14, 0.47, 0.38], beakC, { rim: 0.03 });
    eye(c, hx + 0.1, hy - 0.06, 0.075, m, { iris: wild ? '#ff5a3a' : alb ? '#5ab8d8' : '#ffc23a', lid: alb && !wild ? '#8a7a60' : deep(col, 0.35), glow: wild, brow: alb && !wild ? 0 : 0.8 });
    if (ridden) { part(c, sm([[-0.3, -0.34 + F], [0.02, -0.46 + F], [0.34, -0.42 + F], [0.24, -0.26 + F], [-0.2, -0.2 + F]]), [-0.3, -0.46 + F, 0.64, 0.26], c2, { tex: 'cloth', s: 0.3 }); c.strokeStyle = '#4a2a1a'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(0.05, -0.36 + F); c.quadraticCurveTo(0.16, 0.05 + F, 0.05, 0.3 + F); c.stroke(); }
    if (o.hasRider && CL.folk) { c.save(); c.translate(0, -0.72 + F); c.scale(0.44, 0.44); CL.folk(c, o, t, m, { col: '#c8a05c', cap: '#6d4a2e', weapon: 'spear', ride: 1 }); c.restore(); }
    wing(c, 0.1, -0.2 + F, clamp(f + m.wind * 0.3, -0.7, 1.1), col, tip, 1.04, false, m);
  }, 'Living beasts: the Byrds');

  beast(['tyndael'], (c, o, t, m) => {
    const heat = o.heat == null ? 0.4 : o.heat, F = m.rest ? 0.4 : -0.18 + sin(t * 2.1) * 0.07, S = DYA.sprites, k = m.dead ? 0.3 : 0.75 + heat * 0.5 + m.wind * 0.2, bt = m.rest ? 0.2 : sin(t * (m.go > 0.3 ? 9 : 5));
    light(c, 0, F, 1.9, '#ff7a22', 0.6 * k);
    const wg = (isFar) => { c.save(); c.translate(isFar ? 0.1 : -0.12, F - 0.1); c.scale(1, clamp(0.4 + bt * 0.7 + (isFar ? 0.12 : 0), -0.6, 1.1)); const W = ['#7a1f5c', '#b8303a', '#e8622a', '#ffb23a'];
      for (let i = 0; i < 4; i++) { const q = 1 - i * 0.2, x = isFar ? 1 : -1; part(c, sm([[x * 0.2, 0.1], [x * 0.5 * q, -0.75 * q], [x * 1.15 * q, -1.36 * q], [x * 1.62 * q, -1.05 * q], [x * 1.42 * q, -0.62 * q], [x * 1.5 * q, -0.24 * q], [x * 0.9 * q, -0.1 * q]]), [x < 0 ? -1.62 * q : 0, -1.36 * q, 1.62 * q, 1.4 * q], isFar ? far(W[i]) : W[i], { rim: 0.04 }); }
      c.strokeStyle = isFar ? '#5a1a2a' : '#ffe08a'; c.globalAlpha *= 0.7; c.lineWidth = 0.035; const x = isFar ? 1 : -1; for (const [ex, ey] of [[1.15, -1.28], [1.5, -0.98], [1.36, -0.5]]) { c.beginPath(); c.moveTo(x * 0.2, 0); c.quadraticCurveTo(x * 0.6, ey * 0.75, x * ex, ey); c.stroke(); } c.restore(); };
    wg(true); wg(false);
    for (const s of [-1, 1]) part(c, limb([[s * 0.18, 0.5 + F, 0.12], [s * 0.2 - 0.06 + m.lag * 0.14, 0.76 + F + sin(t * 3 + s) * 0.03, 0.08], [s * 0.2 + 0.06 + m.lag * 0.2, 0.92 + F, 0.05]], 3), null, '#a83418');
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5, h = (0.95 - Math.abs(u) * 0.8) * k * 1.25; S.flame(c, u * 0.95 + m.lag * 0.12 * (1 - Math.abs(u)), F - 0.3 + Math.abs(u) * 0.36, h, t, i * 3); } c.restore();
    const g = c.createRadialGradient(m.L * 0.2, F - 0.2, 0.05, 0, F, 0.66); g.addColorStop(0, '#fff8d8'); g.addColorStop(0.3, mix('#ffd24a', '#fff0b0', heat * 0.6)); g.addColorStop(0.68, '#ff7a1a'); g.addColorStop(1, '#a8220e'); c.fillStyle = g; const B = ell(0, F, 0.62, 0.6); c.fill(B);
    c.save(); c.clip(B); c.strokeStyle = 'rgba(122,20,8,0.55)'; c.lineWidth = 0.035; for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; c.beginPath(); c.moveTo(cos(a) * 0.62, F + sin(a) * 0.62); c.lineTo(cos(a + 0.24) * 0.42, F + sin(a + 0.24) * 0.42); c.lineTo(cos(a - 0.1) * 0.27, F + sin(a - 0.1) * 0.27); c.stroke(); } c.globalCompositeOperation = 'lighter'; c.globalAlpha *= 0.55; for (let i = 0; i < 4; i++) S.flame(c, -0.36 + i * 0.24, F + 0.62, 0.7, t + 0.3, i * 5); c.restore();
    /* the crown */
    for (let i = 0; i < 5; i++) { const u = i / 4 - 0.5, x = u * 0.74, y = F - 0.5 + Math.abs(u) * 0.2; horn(c, x, y, -1.57 + u * 0.9, (0.36 - Math.abs(u) * 0.16) * (0.8 + heat * 0.5), 0.075, 0, '#ffd86a'); }
    c.strokeStyle = '#ffe69a'; c.lineWidth = 0.06; c.beginPath(); c.arc(0, F + 0.02, 0.56, -2.5, -0.64); c.stroke();
    const op = Math.max(m.hit, m.spec, m.wind * 0.5); c.fillStyle = '#5a0f08'; c.beginPath(); c.ellipse(0.26, F + 0.2, 0.14, 0.03 + op * 0.16, 0, 0, TAU); c.fill(); if (op > 0.2) light(c, 0.3, F + 0.2, 0.4 * op, '#ffd24a', 0.9);
    for (const x of [0.1, 0.42]) eye(c, x, F - 0.04, 0.088, m, { white: '#fffbe0', iris: '#7a1a0a', lid: '#b83a14', brow: 0.7 });
    if (!m.dead) for (let i = 0; i < 4; i++) { const f = (t * 0.7 + i * 0.27) % 1; light(c, sin(i * 2.4 + t) * 0.5, F - f * 1.5, 0.08 * (1 - f), '#ffc04a', 1); }
  }, 'Living beasts: Tyndael');

  beast(['rubbermcfly'], (c, o, t, m) => {
    const col = o.sp.color, c2 = o.sp.color2, F = m.rest ? 0.42 : -0.12 + sin(t * 1.8) * 0.09, fl = m.rest ? 0.3 : 0.62 + 0.38 * sin(t * (m.go > 0.3 ? 13 : 7)), lit = o.biolum && !m.dead;
    if (lit) light(c, 0, F, 1.7, c2, 0.6 + 0.2 * sin(t * 1.6));
    for (const s of [-1, 1]) { c.save(); c.translate(s * 0.16, F - 0.12); c.scale(s * fl, 1); for (const [P, b, k] of [[[[0, 0.1], [0.3, 0.5], [0.72, 0.92], [1.12, 0.72], [0.94, 0.26], [0.3, 0.0]], [0, 0, 1.12, 0.92], mix(c2, '#ff9ac8', 0.3)], [[[0, 0], [0.2, -0.62], [0.72, -1.22], [1.36, -1.12], [1.4, -0.46], [0.8, 0.02]], [0, -1.22, 1.4, 1.24], c2]]) { const p = sm(P); part(c, p, b, k, { rim: 0.08 }); c.save(); c.clip(p); c.strokeStyle = deep(k, 0.5); c.globalAlpha *= 0.55; c.lineWidth = 0.025; const cy = b[1] + b[3] / 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.5, cy * 0.8, 1.4, cy + (i - 2) * 0.36); c.stroke(); } c.restore(); const ex = b[1] < -0.5 ? 0.92 : 0.72, ey = b[1] < -0.5 ? -0.74 : 0.56, q = b[1] < -0.5 ? 0.2 : 0.14; for (const [r, cc] of [[q, '#fff2c8'], [q * 0.72, mix(c2, '#2a1a5a', 0.6)], [q * 0.34, '#9af4ff']]) { c.fillStyle = cc; c.beginPath(); c.arc(ex, ey, r, 0, TAU); c.fill(); } if (lit) light(c, ex, ey, q * 2, '#9af4ff', 0.7); } c.restore(); }
    for (const s of [-1, 1]) part(c, limb([[s * 0.16, 0.42 + F, 0.09], [s * 0.18 + m.lag * 0.08, 0.62 + F, 0.07], [s * 0.18 + 0.09, 0.66 + F, 0.05]], 3), null, '#e8a04a');
    part(c, ell(0, F, 0.52, 0.5), [-0.52, F - 0.5, 1.04, 1], col, { tex: 'fur', s: 0.6, a: 0.7 }); c.fillStyle = K.tone(pale(col, 0.6)).mid; c.globalAlpha *= 0.7; c.beginPath(); c.ellipse(0.1, F + 0.2, 0.32, 0.26, 0, 0, TAU); c.fill(); c.globalAlpha /= 0.7;
    for (const s of [-1, 1]) { const x = s * 0.14, w = sin(t * 2.2 + s) * 0.04 + m.lag * 0.14; part(c, limb([[x, F - 0.44, 0.045], [x + s * 0.1 + w, F - 0.72, 0.03], [x + s * 0.24 + w, F - 0.84, 0.03]], 4), null, c2); light(c, x + s * 0.24 + w, F - 0.85, 0.13, '#ffe9a8', lit ? 1 : 0.4); }
    const op = m.hit * 0.1; part(c, sm([[0.2, F - 0.06], [0.5, F - 0.02], [0.66, F + 0.08], [0.36, F + 0.12 + op], [0.18, F + 0.12]]), [0.18, F - 0.06, 0.48, 0.2], '#f0b04a', { rim: 0.02 });
    for (const x of [0.02, 0.32]) eye(c, x, F - 0.12, 0.1, m, { iris: '#3a2a6a', white: '#ffffff', lid: col });
  }, 'Living beasts: Rubber McFly');

  beast(['makari_swarm'], (c, o, t, m) => {
    const n = Math.max(5, Math.round(30 * (o.swarmFrac == null ? 1 : o.swarmFrac))), C = ['#c2b23a', '#3b9ae1', '#e8842c', '#4caf50', '#d85a8a'];
    for (let i = 0; i < n; i++) {
      const a = t * (1.1 + rnd(i) * 1.7) * (i % 2 ? 1 : -1) + i * 2.4, R = (0.4 + rnd(i + 40) * 0.95) * (1 - m.hit * 0.35), z = sin(t * 3 + i * 1.3) * 0.16, x = cos(a) * R + m.hit * 0.7 + m.lag * (0.2 + rnd(i) * 0.3), y = sin(a) * R * 0.55 - 0.1 + z + (m.rest ? 0.7 : 0), d = cos(a + 1.57) * (i % 2 ? 1 : -1) > 0 ? 1 : -1, s = 0.12 + rnd(i + 80) * 0.05;
      c.save(); c.translate(x, y); c.scale(d * s, s); c.rotate(sin(t * 5 + i) * 0.2);
      const f = 0.4 + 0.6 * Math.abs(sin(t * 38 + i)); c.fillStyle = 'rgba(236,248,255,0.55)'; for (const w of [-0.35, 0.15]) { c.beginPath(); c.ellipse(-0.1 + w, -0.7 * f, 0.34, 0.75 * f, w - 0.4, 0, TAU); c.fill(); }
      const T = K.tone(C[i % 5]); c.fillStyle = T.lo; c.beginPath(); c.ellipse(-0.3, 0.08, 0.85, 0.46, 0, 0, TAU); c.fill(); c.fillStyle = T.mid; c.beginPath(); c.ellipse(-0.32, 0, 0.8, 0.38, 0, 0, TAU); c.fill(); c.fillStyle = T.hi; c.beginPath(); c.ellipse(-0.4, -0.15, 0.5, 0.14, 0, 0, TAU); c.fill(); c.fillStyle = T.dk; for (const q of [-0.7, -0.35]) c.fillRect(q, -0.32, 0.12, 0.66); c.beginPath(); c.arc(0.55, 0, 0.34, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0.66, -0.1, 0.1, 0, TAU); c.fill(); c.restore();
    }
  }, 'Living beasts: Makari Swarm');

  /* ================= STONE ================= */
  const rock = (c, x, y, w, h, col, sd, q) => { const P = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, k = 0.84 + rnd(sd * 13 + i) * 0.28; P.push([x + cos(a) * w * k, y + sin(a) * h * k]); } const p = poly(P); part(c, p, [x - w, y - h, w * 2, h * 2], mix(col, rnd(sd) > 0.5 ? '#b0a48c' : '#5a5668', 0.16), Object.assign({ tex: 'stone', s: 0.7, rim: 0.055 }, q)); return p; };
  beast(['gynge'], (c, o, t, m) => {
    const col = o.sp.color, a = o.anim, up = m.dorm ? 0.4 : m.dead ? 0.36 : 0, op = m.rest ? 0 : clamp(0.12 + m.br * 0.03 + Math.max(m.hit * 0.2, m.wind, m.spec) * 0.62, 0, 0.8), y = up + 0.1;
    for (let i = 0; i < 7; i++) { const x = -1.15 + i * 0.38; rock(c, x, 0.82 + (i % 2) * 0.05, 0.16 + rnd(i) * 0.1, 0.11, col, i + 40); }
    rock(c, -0.72, 0.42 + y * 0.6, 0.44, 0.46, col, 3); rock(c, 0.74, 0.44 + y * 0.6, 0.42, 0.42, col, 5);
    rock(c, 0, 0.56 + y * 0.4, 0.92, 0.42, col, 8);
    /* the throat, and what glows down there */
    const g = c.createRadialGradient(0.04, 0.22 + y, 0, 0.04, 0.22 + y, 0.7); g.addColorStop(0, '#d8ff9a'); g.addColorStop(0.3, '#6fae3a'); g.addColorStop(1, '#0e1408'); c.fillStyle = g; c.beginPath(); c.ellipse(0.02, 0.24 + y - op * 0.1, 0.72, 0.1 + op * 0.36, 0, 0, TAU); c.fill(); if (op > 0.05 && !m.rest) light(c, 0, 0.2 + y, 0.9, '#8fe04a', 0.35 + op * 0.7);
    const ty = -0.16 + y - op * 0.44; c.save(); c.translate(0, ty); c.rotate(-op * 0.12); rock(c, 0.02, 0, 0.82, 0.42, col, 12); rock(c, -0.38, -0.3, 0.3, 0.26, col, 15); rock(c, 0.32, -0.32, 0.34, 0.24, col, 17); part(c, sm([[-0.6, -0.26], [-0.2, -0.46], [0.24, -0.44], [0.5, -0.3], [0, -0.22]]), [-0.6, -0.46, 1.1, 0.24], '#5d7a34', { tex: 'fur', s: 0.3 });
    for (let i = 0; i < 6; i++) horn(c, -0.55 + i * 0.22, 0.24 + sin((i + 0.5) / 6 * Math.PI) * 0.1, 1.57 + (i - 2.5) * 0.05, 0.2 + (i % 2) * 0.09, 0.08, 0, '#d4cab2'); for (const x of [-0.14, 0.3]) if (!m.rest) { light(c, x, -0.02, 0.24, '#b8f06a', 0.8); c.fillStyle = m.blink ? '#3a4a20' : '#efffc0'; c.beginPath(); c.ellipse(x, -0.02, 0.075, m.blink ? 0.012 : 0.05, -0.2, 0, TAU); c.fill(); } c.restore();
    for (let i = 0; i < 6; i++) horn(c, -0.5 + i * 0.22, 0.44 + y * 0.8, -1.57 + (i - 2.5) * 0.06, 0.18 + ((i + 1) % 2) * 0.09, 0.08, 0, '#c4baa2');
    if (a && a.st < 0.5 && m.go < 0.1 && op > 0.5) for (let i = 0; i < 3; i++) rock(c, -0.9 + i * 0.9, 0.5 - a.st * 1.4, 0.07, 0.06, col, i + 60);
  }, 'Living beasts: Gynge');

  beast(['stryx'], (c, o, t, m) => {
    const col = o.sp.color, vine = o.sp.color2, V = pale(vine, 0.1);
    if (m.dorm) { rock(c, 0, 0.52, 0.52, 0.4, col, 21); part(c, limb([[0, 0.2, 0.08], [0.05, -0.02, 0.06], [0.14, -0.12, 0.04]], 3), null, V); leaf(c, 0.06, -0.02, -0.5 + sin(t) * 0.1, 0.3, V); leaf(c, 0.03, 0.0, -2.5 - sin(t) * 0.1, 0.26, V); return; }
    const D = m.dead ? 0.36 : 0, y0 = 0.02 + D + m.br * 0.012;
    for (const [x, d, k] of [[-0.55, -1, 1], [0.55, 1, 1], [-0.24, -0.5, 0], [0.26, 0.6, 0]]) part(c, limb([[x * 0.8, y0 + 0.34, 0.24], [x + d * 0.2, 0.7, 0.18], [x + d * 0.44, 0.86, 0.12], [x + d * 0.72, 0.88, 0.04]], 4), null, k ? far(vine) : V, { tex: 'bark', s: 0.4 });
    const arm = (s, z) => { const w = sin(t * 1.5 + s + z) * 0.08, rx = s * (1.2 + z * 0.1), ry = y0 - 0.62 - z * 0.42; let ex = rx + w, ey = ry; if (m.dead) { ex = s * 1.3; ey = 0.84; } else { ex = lerp(ex, s * 0.8, m.wind); ey = lerp(ey, ry - 0.36, m.wind); ex = lerp(ex, 1.55 - z * 0.2, m.hit); ey = lerp(ey, y0 + 0.02 + z * 0.36, m.hit); } const cl = z ? far(vine) : V, L = limb([[s * 0.5, y0 - 0.12, 0.22], [s * 0.98, y0 - 0.04 - z * 0.2, 0.19], [lerp(s * 1.3, ex, 0.5), lerp(y0 - 0.3, ey, 0.55), 0.15], [ex, ey, 0.09], [ex - s * 0.16, ey - 0.14, 0.04]], 5); part(c, L, null, cl, { tex: 'bark', s: 0.4 }); for (let i = 5; i < L.pts.length - 4; i += 5) horn(c, L.pts[i][0], L.pts[i][1], -1.3 + s * 0.8, 0.13, 0.04, 0, '#cfd6a0'); rock(c, s * 0.92, y0 - 0.06 - z * 0.2, 0.17, 0.15, col, 30 + z + s); leaf(c, L.pts[12][0], L.pts[12][1], s > 0 ? -0.6 : -2.5, 0.24, V); };
    arm(-1, 1); arm(1, 1);
    rock(c, 0, y0 + 0.26, 0.62, 0.42, col, 22); rock(c, -0.34, y0 - 0.06, 0.46, 0.44, col, 23); rock(c, 0.34, y0 - 0.04, 0.46, 0.44, col, 24);
    c.strokeStyle = deep(vine, 0.2); c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.5, y0 + 0.3); c.bezierCurveTo(-0.2, y0 + 0.05, 0.1, y0 + 0.5, 0.56, y0 + 0.16); c.stroke(); for (let i = 0; i < 4; i++) leaf(c, -0.34 + i * 0.26, y0 + 0.24 - (i % 2) * 0.05, -0.8 + (i % 2) * 2, 0.17, V);
    /* the head: a cracked plate with light behind it */
    const hy = y0 - 0.5; rock(c, 0.06, hy, 0.44, 0.38, pale(col, 0.12), 25); for (const [x, a] of [[-0.24, -2.2], [0.02, -1.7], [0.28, -1.2]]) horn(c, x + 0.04, hy - 0.26, a, 0.32, 0.09, 0, '#a89e8a');
    if (!m.dead) for (const x of [-0.02, 0.28]) { light(c, x, hy + 0.02, 0.24, '#b0f07a', 0.85); c.fillStyle = '#f2ffd8'; c.beginPath(); c.ellipse(x, hy + 0.02, 0.085, m.blink ? 0.01 : 0.045, x > 0.1 ? -0.25 : 0.25, 0, TAU); c.fill(); }
    c.strokeStyle = '#1c1a20'; c.lineWidth = 0.03; c.beginPath(); c.moveTo(-0.08, hy + 0.2); c.lineTo(0.05, hy + 0.16); c.lineTo(0.18, hy + 0.21); c.lineTo(0.32, hy + 0.17); c.stroke();
    arm(-1, 0); arm(1, 0);
  }, 'Living beasts: Stryx');
})();

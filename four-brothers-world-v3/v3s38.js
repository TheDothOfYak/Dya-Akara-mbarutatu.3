// © 2026 Isaac Flake. All Rights Reserved.
// 4 Brothers World V3 — part 38 (3.30.0): the Leviathan rebuilt, part 1. Its approved new body (art-wip/levbody.js, ported
// whole below), the head unchanged; stage 2 icy; the stage changes drawn length by length (1 -> 2 a wave of cold light,
// 2 -> 3 its stomach peels and falls as loot plates, 3 -> 4 fire wakes in its rib cages, it can't be hurt, circles
// tight, the camera pulls back, one huge heartbeat and a blast that pushes you away); the heart in stage 4 (a beat
// every 20 s with a shockwave, plates part now and then to bare it, three times damage there); the fight speeds up as
// it's hurt, staggers every 30% lost, rears back with a flash before every attack; only its head hurts to touch
// (stage 4: all of it); the boss bar shows its name only. Its new moves come in part 2.
// 4 Brothers World V3 — the Leviathan's new body (preview build, pass 3). The head stays exactly as it is.
// It grows with every stage: a low crest at stage 1 that rises into a tall torn sail, small horns that
// become great curved horns from stage 3, seams and belly that start dark and glow brighter each stage.
// Stage 2 is a softer deep-sea blue-violet. Stage 3 is half and half: some lengths torn down to the
// ribs, the rest still plated. Stage 4 splits with molten cracks, spikes erupt, the sail burns and
// extra eyes open along the body. Big torn spiky front fins and a huge torn spiked tail fan.
// Same painter signatures as v3s20, so they can drop straight in.
(function (RW) {
  'use strict';
  const VA = RW.v3art, A = RW.v3levArt, THEMES = A.THEMES, sh = (c, k) => RW.shade(c, k);
  // (3.39) McKay: finer detail: the body's pictures are painted at FINE x the pixels (same shapes, half-size pixels); drawRot
  // shrinks them back (c.__f)
  const FINE = 2;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * FINE)); c.height = Math.max(1, Math.ceil(h * FINE)); c.ctx = c.getContext('2d'); c.ctx.imageSmoothingEnabled = true; c.ctx.scale(FINE, FINE); c.__f = FINE; return c; };
  const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const p = hx(a), q = hx(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  let EXTRA = [];
  const M = (a, b, t) => { const c = mix(a, b, t); EXTRA.push(c); return c; };
  const palOf = (T) => ['#020204', '#ffffff', T.gum, T.tongue, T.ridge, T.spit].concat(T.ice || [], T.plate, T.belly, T.gems, T.crest, T.fin, T.mouth, T.teeth, [T.seam, T.eye, sh(T.eye, 0.5)], T.dark || [], T.crack || [], SCAR, EXTRA);
  const done = (c, T) => { VA.finish(c, palOf(T)); EXTRA = []; return c; };
  const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const ell = (g, x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 6.283); g.fill(); };
  const line = (g, pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const rect_ = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const BLK = '#020204', SCAR = ['#3a1a1c', '#9a5a5a', '#d8a098', '#e8d8b8', '#a86c33', '#c8c0a8', '#9a9282'];

  // stage 2 is a softer deep-sea blue-violet, not near-black purple (head and body both read THEMES[2])
  if (!THEMES[2].v3soft) {
    const T2 = THEMES[2]; T2.v3soft = true;
    // (3.30) McKay: stage 2 is icy. Cold steel-blue plates, frosted pale edges, ice-blue fins
    T2.plate = ['#18243a', '#22344e', '#2e4a68', '#3c6284', '#5482a4', '#7aa8c6'];
    T2.belly = ['#58748e', '#7896b0', '#a6c4da'];
    T2.fin = ['#26405c', '#40688a', '#8cc0de'];
    T2.crest = ['#6a9ac0', '#9cc8e4', '#3e6a90'];
    T2.seam = '#bfeaff'; T2.gems = ['#9adcf6', '#d8f4ff', '#5aa8d0']; T2.ice = ['#d4eefa', '#a6d4ee', '#ffffff', '#6aa8cc'];
  }
  const GROW = [1, 1, 1.06, 1.12, 1.18];                 // the body swells a little each stage
  const SAIL = [0, 0.9, 1.9, 2.7, 3.0];                   // stage 1: a low crest; then it rises
  const SEAM = [0, 0, 0.35, 1, 1];                        // off, faint, bright, blazing
  const BELLY = [0, 0.12, 0.28, 0.45, 0.45];   // stage 4 keeps a darker belly so the red doesn't swamp it              // the belly glows stronger each stage

  // a torn, ragged sail. spiky: the spines run on past the webbing. fire: the edge burns
  function sail(g, x, y, ang0, ang1, n, L0, L1, T, seed, holes, o) {
    o = o || {};
    const tips = [], spk = o.spiky ? (o.fire ? 1.08 : 1.15) : 1;
    for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) : 0, an = ang0 + (ang1 - ang0) * t, L = (L0 + (L1 - L0) * t * (1 - t) * 4) * (0.8 + (((k + seed) * 37) % 10) / 26); tips.push([x + Math.cos(an) * L, y + Math.sin(an) * L, an, L]); }
    const web = tips.map(([tx, ty]) => [x + (tx - x) / spk, y + (ty - y) / spk]);
    const body = o.fire ? M(T.fin[0], T.crack[0], 0.12) : M(T.fin[1], T.fin[2], 0.42);
    g.fillStyle = body; g.beginPath(); g.moveTo(x, y);
    web.forEach(([tx, ty], k) => {
      if (k) { const p = web[k - 1], dip = (o.fire ? 0.22 : 0.06) + (((k + seed) * 13) % 7) / (o.fire ? 30 : 70), mx = (p[0] + tx) / 2, my = (p[1] + ty) / 2;
        // a ragged edge: two little bites in each span
        g.lineTo(p[0] + (mx - p[0]) * 0.6 + (x - mx) * dip * 0.4, p[1] + (my - p[1]) * 0.6 + (y - my) * dip * 0.4);
        g.lineTo(mx + (x - mx) * dip, my + (y - my) * dip);
        g.lineTo(mx + (tx - mx) * 0.4 + (x - mx) * dip * 0.5, my + (ty - my) * 0.4 + (y - my) * dip * 0.5); }
      g.lineTo(tx, ty);
    });
    g.closePath(); g.fill();
    // a darker band at the root (or the hot core when burning)
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = T.fin[0]; g.beginPath(); g.arc(x, y, Math.max(L0, L1) * 0.22, 0, 6.283); g.fill();
    // stage 4: no single flat red. Each panel of webbing is black, dark ember or deep red, burnt patches through it
    if (T.crack) {
      const shades = [BLK, M(T.fin[0], BLK, 0.5), M('#1c1818', BLK, 0.2), M(T.fin[0], T.crack[0], 0.2), M('#262020', BLK, 0.3), M(T.fin[1], T.crack[0], 0.3)];
      for (let k = 1; k < web.length; k++) { const p = web[k - 1], q = web[k]; poly(g, [[x, y], [p[0] * 1.02 - x * 0.02, p[1] * 1.02 - y * 0.02], [q[0] * 1.02 - x * 0.02, q[1] * 1.02 - y * 0.02]], shades[((k + seed) * 7) % shades.length]); }
      for (let k = 0; k < 4; k++) { const j = 1 + ((k * 5 + seed) % (web.length - 1)), p = web[j], u = 0.35 + ((k * 3 + seed) % 5) / 10, bx = x + (p[0] - x) * u, by = y + (p[1] - y) * u, r = Math.max(2, Math.hypot(p[0] - x, p[1] - y) * 0.08); ell(g, bx, by, r * 1.4, r, k % 2 ? BLK : M('#2a2222', BLK, 0.2)); }
    }
    
    g.globalCompositeOperation = 'source-over';
    // torn holes, and rips from the edge
    for (let h = 0; h < holes; h++) {
      const k = 1 + ((h * 3 + seed) % (n - 1)), p = web[k - 1], q = web[k], u = 0.42 + ((h * 17 + seed) % 5) / 12;
      const hx_ = x + ((p[0] + q[0]) / 2 - x) * u, hy = y + ((p[1] + q[1]) / 2 - y) * u, r = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.14;
      g.globalCompositeOperation = 'destination-out';
      poly(g, [[hx_ - r, hy], [hx_ - r * 0.2, hy - r * 0.8], [hx_ + r * 0.9, hy + r * 0.1], [hx_ - r * 0.1, hy + r * 0.9]], '#000');
      if (h % 3 === 1) { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; poly(g, [[mx + (p[0] - mx) * 0.25, my + (p[1] - my) * 0.25], [mx + (x - mx) * 0.35, my + (y - my) * 0.35], [mx + (q[0] - mx) * 0.25, my + (q[1] - my) * 0.25]], '#000'); }
      g.globalCompositeOperation = 'source-over';
    }
    // spines, thick at the root, past the webbing when spiky, a hooked barb at the end
    tips.forEach(([tx, ty], k) => {
      const col = T.crack ? (k % 3 ? T.plate[2] : T.plate[4]) : k % 2 ? T.fin[2] : T.fin[0];
      line(g, [[x, y], [tx, ty]], BLK, 2.6); line(g, [[x, y], [x + (tx - x) * 0.98, y + (ty - y) * 0.98]], col, 1.6);
      if (o.spiky && !o.fire) { const bx = x + (tx - x) * 0.86, by = y + (ty - y) * 0.86, nx = -(ty - y), ny = tx - x, L = Math.hypot(nx, ny) || 1; line(g, [[bx, by], [bx + nx / L * 3, by + ny / L * 3]], col, 1.4); }
    });
    if (T.ice) tips.forEach(([tx, ty], k) => { const bx = x + (tx - x) * 0.8, by = y + (ty - y) * 0.8; line(g, [[bx, by], [tx, ty]], k % 2 ? T.ice[0] : T.ice[2], 1.4); poly(g, [[tx - 1.5, ty + 1], [tx + 1.5, ty + 1], [tx, ty + 4]], T.ice[1]); });   // (3.30) frosted spine tips with a drip of ice
    // flames licking off the burning edge
    if (o.fire) { g.strokeStyle = T.crack[0]; g.lineWidth = 1.2; g.beginPath(); web.forEach(([wx, wy], k) => (k ? g.lineTo(wx, wy) : g.moveTo(wx, wy))); g.stroke(); }
    if (o.fire) web.forEach(([wx, wy], k) => { if (!k) return; const p = web[k - 1], mx = (p[0] + wx) / 2, my = (p[1] + wy) / 2, dx = mx - x, dy = my - y, L = Math.hypot(dx, dy) || 1, fl = 3 + ((k + seed) % 3) * 1.5; poly(g, [[mx - dy / L * 2.5, my + dx / L * 2.5], [mx + dx / L * fl, my + dy / L * fl], [mx + dy / L * 2.5, my - dx / L * 2.5]], k % 2 ? T.crack[1] : T.crack[2]); });
  }
  // a great curved horn of bone, sweeping back
  function horn(g, x, y, L, w, T, stage) {
    const pts = [], bone = stage === 3 ? T.teeth[1] : T.teeth[1];
    for (let k = 0; k <= 8; k++) { const u = k / 8, a = -1.35 - u * 1.05; pts.push([x + Math.cos(a) * L * u * 0.9 - u * u * L * 0.25, y + Math.sin(a) * L * u, w * (1 - u * 0.92)]); }
    for (let k = 0; k < 8; k++) { const [x0, y0, w0] = pts[k], [x1, y1, w1] = pts[k + 1]; poly(g, [[x0 - w0 - 1, y0], [x0 + w0 + 1, y0], [x1 + w1 + 1, y1], [x1 - w1 - 1, y1]], BLK); poly(g, [[x0 - w0, y0], [x0 + w0, y0], [x1 + w1, y1], [x1 - w1, y1]], sh(bone, 0.05)); }
    for (let k = 0; k < 7; k++) { const [x0, y0, w0] = pts[k], [x1, y1, w1] = pts[k + 1]; poly(g, [[x0 + w0 * 0.2, y0], [x0 + w0, y0], [x1 + w1, y1], [x1 + w1 * 0.2, y1]], sh(bone, 0.35)); }
    for (let k = 1; k < 7; k += 2) { const [x0, y0, w0] = pts[k]; line(g, [[x0 - w0, y0], [x0 + w0, y0 + 1]], BLK, 1); }
    if (stage === 4) for (let k = 2; k < 7; k += 2) { const [x0, y0, w0] = pts[k]; line(g, [[x0 - w0 * 0.6, y0], [x0 + w0 * 0.2, y0 - 2]], T.crack[1], 1); }
  }
  // a scar: a pale raised weal with a dark edge, easy to see
  const scar = (g, pts, R) => { line(g, pts, SCAR[0], Math.max(2, R * 0.13)); line(g, pts, SCAR[1], Math.max(1.4, R * 0.085)); line(g, pts, SCAR[2], Math.max(0.8, R * 0.035)); };

  function paintSeg(T, R0, v, stage) {
    const R = R0 * GROW[stage], hash = ((R0 * 7 + v * 13) | 0) % 5;
    const stripped = stage === 3 && hash < 2;                         // half and half: torn down to the ribs
    const low = stage === 4 ? 0.75 : 0.6, w = R * 3.2 + 10, h = R * (5.4 + low) + 10, c = mk(w, h), g = c.ctx, cx = w / 2, cy = h - R * (1 + low) - 4;
    const P = T.plate, B = T.belly, u = Math.max(1, Math.round(R * 0.06));
    if (stage === 4) {   // spikes erupting from the back (3.30: shorter, so the body doesn't look swollen; the belly gets thorns instead)
      [[-0.6, -1, 0.6, -0.35], [-0.2, -1, 0.45, -0.25], [0.1, -1, 0.75, -0.15], [0.5, -1, 0.55, -0.2]].forEach(([q, side, len, lean]) => {
        const bx = cx + q * R, by = cy + side * R * 0.7, tx = bx + lean * R, ty = by + side * len * R;
        poly(g, [[bx - R * 0.2, by], [tx, ty], [bx + R * 0.2, by]], BLK); poly(g, [[bx - R * 0.16, by], [tx, ty], [bx + R * 0.16, by]], P[1]); poly(g, [[bx - R * 0.04, by], [tx, ty], [bx + R * 0.16, by]], T.crack[0]);
      });
    }
    // the dorsal sail: a low crest at stage 1, rising every stage, torn, burning at stage 4
    // (3.30) thorns: short, hooked, raked back, in a row; used along the belly on every length and along the back
    // between the fins, so the fins stand apart instead of piling over each other
    const thorns = (side, n, L) => { for (let k = 0; k < n; k++) { const q = -0.75 + k * (1.5 / (n - 1)), bx = cx + q * R, by = cy + side * R * (0.86 - Math.abs(q) * 0.12), len = R * L * (0.8 + ((k * 7 + R0) % 5) * 0.08), tx = bx - len * 0.55, ty = by + side * len;
        poly(g, [[bx - R * 0.1, by], [tx, ty], [bx + R * 0.1, by]], BLK); poly(g, [[bx - R * 0.07, by], [tx + 0.5, ty - side * 0.5], [bx + R * 0.07, by]], stage === 4 ? (side > 0 ? P[2] : T.crack[0]) : stage === 3 ? T.teeth[1] : P[4]);   /* stage 4: the belly thorns no longer glow */ poly(g, [[bx - R * 0.02, by], [tx + 0.5, ty - side * 0.5], [bx + R * 0.07, by]], stage === 2 && T.ice ? T.ice[0] : P[5]); } };
    thorns(1, 5, 0.28);                                                             // the belly: a row of short thorns
    if (v !== 0) thorns(-1, 4, 0.22);                                               // the back between the fins
    const tall = SAIL[stage] * (stage === 4 ? 0.95 : 1.15);
    if (v !== 0) {} else if (stage === 1) sail(g, cx + R * 0.4, cy - R * 0.75, -2.0, -2.8, 4, R * tall * 0.7, R * tall, T, v * 3 + R0, 0);
    else sail(g, cx + R * 0.35, cy - R * 0.6, -1.9, -2.8, 5, R * tall * 0.72, R * tall, T, v * 3 + R0, stripped ? 3 : stage === 4 ? 5 : 1, { spiky: stage >= 3, fire: stage === 4 });   // one fin per two lengths, swept back; the burning ones torn through
    // horns: none at stage 1, a few small ones at 2, the great horns from 3, on every length at 4
    if (stage === 2 && v === 0 && R0 >= 18) horn(g, cx + R * 0.15, cy - R * 0.85, R * 1.1, Math.max(2, R * 0.22), T, stage);
    if (stage >= 3 && (v !== 1 || stage === 4)) { const hk = stage === 4 ? 0.75 : 1;   /* 3.39 McKay: the final phase's bone blades 3/4 the size */
      horn(g, cx + R * 0.15, cy - R * 0.85, R * (R0 >= 18 ? 2.9 : 1.9) * hk, Math.max(2, R * 0.34 * hk), T, stage); }
    const oct = (k) => [[cx - R * 0.55 * k, cy - R * k], [cx + R * 0.55 * k, cy - R * k], [cx + R * k, cy - R * 0.45 * k], [cx + R * k, cy + R * 0.45 * k], [cx + R * 0.55 * k, cy + R * k], [cx - R * 0.55 * k, cy + R * k], [cx - R * k, cy + R * 0.45 * k], [cx - R * k, cy - R * 0.45 * k]];
    const seam = SEAM[stage] ? M(P[1], T.seam, SEAM[stage]) : P[1];
    if (stripped) {
      // torn down to the ribs: dark inside, bone ribs, the spine on top, cold light between
      poly(g, oct(1), T.dark[0]);
      ell(g, cx, cy, R * 0.55, R * 0.5, M(T.dark[1], T.seam, 0.35)); ell(g, cx, cy, R * 0.28, R * 0.24, M(T.dark[1], T.seam, 0.7));
      for (let k = 0; k < 5; k++) { const x0 = cx - R * 0.8 + k * R * 0.4; poly(g, [[x0 - R * 0.09, cy - R * 0.86], [x0 + R * 0.09, cy - R * 0.86], [x0 + R * 0.04 + R * 0.1, cy + R * 0.86], [x0 - R * 0.06 + R * 0.1, cy + R * 0.86]], k % 2 ? P[3] : P[4]); line(g, [[x0 + R * 0.09, cy - R * 0.84], [x0 + R * 0.12, cy + R * 0.84]], BLK, u); }
      poly(g, [[cx - R * 0.98, cy - R * 0.98], [cx + R * 0.98, cy - R * 0.98], [cx + R * 0.98, cy - R * 0.72], [cx - R * 0.98, cy - R * 0.72]], P[4]);
      for (let k = 0; k < 4; k++) poly(g, [[cx - R * 0.8 + k * R * 0.5, cy - R * 0.98], [cx - R * 0.65 + k * R * 0.5, cy - R * 1.14], [cx - R * 0.5 + k * R * 0.5, cy - R * 0.98]], P[5]);
      line(g, [[cx - R * 0.98, cy - R * 0.72], [cx + R * 0.98, cy - R * 0.72]], BLK, u);
      // one torn plate still hanging on
      poly(g, [[cx + R * 0.3, cy + R * 0.2], [cx + R * 0.95, cy + R * 0.1], [cx + R * 0.9, cy + R * 0.7], [cx + R * 0.5, cy + R * 0.6]], P[2]);
      line(g, [[cx + R * 0.3, cy + R * 0.2], [cx + R * 0.5, cy + R * 0.6]], BLK, u);
      c.cy = cy; c.cx = cx; c.v3grow = GROW[stage]; return done(c, T);
    }
    poly(g, oct(1), P[0]);
    { const pts = [[cx + R * 0.5, cy - R * 0.94], [cx + R * 0.92, cy - R * 0.42]]; for (let k = 0; k <= 6; k++) pts.push([cx + R * 0.92 - k * R * 0.3, cy - R * 0.42 + (k % 2 ? R * 0.14 : 0)]); pts.push([cx - R * 0.95, cy - R * 0.42], [cx - R * 0.55, cy - R * 0.94]); poly(g, pts, P[3]); }
    poly(g, [[cx - R * 0.45, cy - R * 0.94], [cx + R * 0.5, cy - R * 0.94], [cx + R * 0.62, cy - R * 0.8], [cx - R * 0.55, cy - R * 0.8]], P[4]);
    { const pts = [[cx - R * 0.94, cy - R * 0.34], [cx + R * 0.94, cy - R * 0.34]]; for (let k = 0; k <= 6; k++) pts.push([cx + R * 0.94 - k * R * 0.31, cy + R * 0.34 + (k % 2 ? R * 0.1 : 0)]); poly(g, pts, P[2]); }
    poly(g, [[cx - R * 0.94, cy - R * 0.34], [cx + R * 0.94, cy - R * 0.34], [cx + R * 0.94, cy - R * 0.22], [cx - R * 0.94, cy - R * 0.22]], P[3]);
    // belly plates, lit from inside more each stage
    const BK = stage === 4 ? 0.4 : 1, bl = M(B[1], T.seam, BELLY[stage] * BK), bl2 = M(B[2], T.seam, BELLY[stage] * 0.7 * BK);   /* McKay (3.39): fewer glowing pieces on the stomach in stage 4 */
    for (let k = 0; k < 3; k++) { const x0 = cx - R * 0.9 + k * R * 0.62; poly(g, [[x0, cy + R * 0.44], [x0 + R * 0.56, cy + R * 0.44], [x0 + R * 0.5 - (k === 2 ? R * 0.1 : 0), cy + R * 0.92], [x0 + R * 0.06 + (k === 0 ? R * 0.2 : 0), cy + R * 0.92]], bl); poly(g, [[x0, cy + R * 0.44], [x0 + R * 0.56, cy + R * 0.44], [x0 + R * 0.56, cy + R * 0.52], [x0, cy + R * 0.52]], bl2); }
    if (stage >= 2 && stage !== 4) for (let k = 0; k < 3; k++) { const x0 = cx - R * 0.9 + k * R * 0.62; ell(g, x0 + R * 0.28, cy + R * 0.72, R * 0.1, R * 0.08, M(bl, T.seam, 0.4 + stage * 0.12)); }
    // black seams on the plate edges
    line(g, [[cx - R * 0.55, cy - R * 0.94], [cx - R * 0.95, cy - R * 0.42]], BLK, u); line(g, [[cx + R * 0.5, cy - R * 0.94], [cx + R * 0.92, cy - R * 0.42]], BLK, u); line(g, [[cx + R * 0.12, cy - R * 0.94], [cx + R * 0.02, cy - R * 0.44]], BLK, u);
    // seams between the plates: dark at 1, faint at 2, bright at 3, blazing at 4
    const sw = Math.max(1, R * (stage === 4 ? 0.08 : 0.05));
    g.fillStyle = seam; (stage === 4 ? [-0.42] : [-0.42, 0.12, 0.38]).forEach((y) => g.fillRect(cx - R * 0.92, cy + R * y, R * 1.84, sw));
    if (false) [0.12].forEach((y, j) => { for (let k = 0; k < 7; k += 2) {   /* (3.39) off: McKay wanted the whole body less busy */   /* McKay: less jumbled: one broken seam, fewer pieces */ g.fillStyle = (k + j) % 3 ? T.crack[0] : T.crack[2]; g.fillRect(cx - R * 0.92 + k * R * 0.27 + j * R * 0.08, cy + R * y, R * (0.06 + ((k * 7 + j) % 3) * 0.05), sw); } });   // broken up, not one red line
    if (stage !== 4) for (let k = 0; k < 3; k++) g.fillRect(cx - R * 0.9 + k * R * 0.62 + R * 0.56, cy + R * 0.46, Math.max(1, R * 0.04), R * 0.42);
    if (false) { g.fillStyle = T.crack[2]; [-0.42, 0.12, 0.38].forEach((y) => g.fillRect(cx - R * 0.85, cy + R * y + sw * 0.3, R * 1.7, Math.max(1, sw * 0.4))); }
    if (stage === 2) for (let k = 0; k < 2; k++) { const gx = cx - R * 0.3 + k * R * 0.6, gy = cy - R * 0.62, sz = Math.max(1.2, R * 0.1); poly(g, [[gx, gy - sz], [gx + sz, gy], [gx, gy + sz], [gx - sz, gy]], T.gems[k % T.gems.length]); }
    if (stage === 2 && T.ice) {   // (3.30) frost: a pale crust along the top edges, crystals glinting, icicles hanging under the belly
      const I = T.ice, q = (k) => ((R0 * 13 + v * 7 + k * 29) % 17) / 17;
      for (let k = 0; k < 9; k++) { const x = cx - R * 0.85 + k * R * 0.2, y = cy - R * 0.94 + (k % 3 === 1 ? R * 0.04 : 0), w = R * (0.1 + q(k) * 0.12); poly(g, [[x - w, y + R * 0.06], [x, y - R * 0.02], [x + w, y + R * 0.06], [x, y + R * 0.12]], k % 2 ? I[0] : I[1]); }
      for (let k = 0; k < 7; k++) { const x = cx - R * 0.92 + k * R * 0.3, y = cy - R * 0.44; rect_(g, x, y, R * 0.18, Math.max(1, R * 0.05), I[1]); }   // frost along the plate seam
      for (let k = 0; k < 4; k++) { const x = cx - R * 0.6 + q(k + 3) * R * 1.2, y = cy - R * 0.7 + q(k + 9) * R * 1.0, a = Math.max(1, R * 0.08); g.fillStyle = I[2]; g.fillRect(Math.round(x - a), Math.round(y), Math.round(a * 2 + 1), 1); g.fillRect(Math.round(x), Math.round(y - a), 1, Math.round(a * 2 + 1)); }   // crystals
      for (let k = 0; k < 6; k++) { const x = cx - R * 0.8 + k * R * 0.32, L = R * (0.2 + q(k + 5) * 0.35); poly(g, [[x - R * 0.06, cy + R * 0.92], [x + R * 0.06, cy + R * 0.92], [x, cy + R * 0.92 + L]], BLK); poly(g, [[x - R * 0.045, cy + R * 0.92], [x + R * 0.045, cy + R * 0.92], [x, cy + R * 0.9 + L]], k % 2 ? I[0] : I[3]); }   // icicles
    }
    // the scars of the band bosses, plain to see
    if (v === 2) for (let k = 0; k < 3; k++) scar(g, [[cx - R * 0.75 + k * R * 0.2, cy - R * 0.4], [cx - R * 0.45 + k * R * 0.2, cy - R * 0.02], [cx - R * 0.05 + k * R * 0.2, cy + R * 0.35]], R);   // Scaldjaw's claws
    if (v === 0) { scar(g, Array.from({ length: 9 }, (_, k) => { const a = 3.3 + k * 0.38; return [cx + R * 0.3 + Math.cos(a) * R * 0.48, cy + R * 0.02 + Math.sin(a) * R * 0.44]; }), R);   // Grindmaw's bite ring
      for (let k = 0; k < 8; k++) { const a = 3.4 + k * 0.4, bx = cx + R * 0.3 + Math.cos(a) * R * 0.48, by = cy + R * 0.02 + Math.sin(a) * R * 0.44; g.fillStyle = BLK; g.fillRect(Math.round(bx - u), Math.round(by - u), u * 2, u * 2); } }
    if (v === 1) scar(g, [[cx - R * 0.8, cy + R * 0.05], [cx - R * 0.2, cy - R * 0.12], [cx + R * 0.3, cy + R * 0.02], [cx + R * 0.8, cy - R * 0.15]], R);   // a long kelp-lash welt
    if ((R0 + v) % 3 === 0) { const tx = cx - R * 0.2, ty = cy - R * 0.7; poly(g, [[tx - 1, ty + 1], [tx + R * 0.15, ty + 1], [tx + R * 0.05, ty - R * 0.4]], BLK); poly(g, [[tx, ty], [tx + R * 0.13, ty], [tx + R * 0.05, ty - R * 0.36]], SCAR[3]); poly(g, [[tx + R * 0.3, ty + R * 0.05], [tx + R * 0.42, ty + R * 0.05], [tx + R * 0.34, ty - R * 0.26]], SCAR[4]); }   // broken teeth stuck in it
    if (v === 0) [[-0.62, 0.22], [-0.5, 0.3], [-0.58, 0.38], [-0.44, 0.2]].forEach(([x, y], k) => { const q = Math.max(1, Math.round(R * 0.09)); g.fillStyle = k % 2 ? SCAR[5] : SCAR[6]; g.fillRect(Math.round(cx + x * R), Math.round(cy + y * R), q, q); });
    if (stage === 4) {
      // molten cracks everywhere
      const cr = [[[-0.8, -0.5], [-0.45, -0.15], [-0.6, 0.3]], [[0.05, -0.85], [0.2, -0.4], [-0.05, 0.05], [0.15, 0.3]], [[0.85, -0.35], [0.5, 0.05], [0.65, 0.3]]];   /* McKay (3.39): the cracks stop above the stomach (less busy) */
      /* (3.39) the extra cracks came out again: McKay wanted the body less jumbled */
      cr.forEach((pts, j) => { const p = pts.map(([x, y]) => [cx + x * R, cy + y * R]), t = j < 4 ? 1 : 0.6; line(g, p, BLK, Math.max(0.9, R * 0.06 * t)); line(g, p, T.crack[0], Math.max(0.6, R * 0.035 * t)); line(g, p, T.crack[1], Math.max(0.35, R * 0.015 * t)); });
      // extra eyes opening along it
      const eyes = hash % 2 ? [[-0.3, -0.58]] : [[-0.4, -0.58], [0.35, -0.6]];
      eyes.forEach(([x, y]) => { const ex = cx + x * R, ey = cy + y * R, r = Math.max(1.5, R * 0.13); poly(g, [[ex - r * 1.5, ey], [ex, ey - r * 0.8], [ex + r * 1.5, ey], [ex, ey + r * 0.8]], BLK); poly(g, [[ex - r * 1.1, ey], [ex, ey - r * 0.5], [ex + r * 1.1, ey], [ex, ey + r * 0.5]], T.eye); g.fillStyle = BLK; g.fillRect(Math.round(ex - 0.5), Math.round(ey - r * 0.45), Math.max(1, u), Math.round(r * 0.9)); });
      c.v3eyes = eyes.map(([x, y]) => [x * R, y * R]);
    }
    c.cy = cy; c.cx = cx; c.v3grow = GROW[stage]; return done(c, T);
  }

  function paintTail(T, R0, stage) {
    const R = R0 * GROW[stage], w = R * 8 + 12, h = R * 9 + 12, c = mk(w, h), g = c.ctx, cx = w - R - 4, cy = h / 2;
    if (stage === 4) {   // a burning bone blade with a torn, spiked fan under it
      sail(g, cx - R * 0.4, cy, Math.PI - 0.9, Math.PI + 0.9, 6, R * 2.8, R * 3.6, T, 5, 3, { spiky: true, fire: true });
      poly(g, [[cx, cy - R * 0.55], [cx - R * 3.2, cy - R * 1.4], [cx - R * 5.4, cy - R * 0.3], [cx - R * 3.4, cy + R * 0.2], [cx, cy + R * 0.55]], BLK);
      poly(g, [[cx, cy - R * 0.5], [cx - R * 3.1, cy - R * 1.25], [cx - R * 5.1, cy - R * 0.3], [cx - R * 3.3, cy + R * 0.15], [cx, cy + R * 0.5]], T.teeth[0]);
      poly(g, [[cx, cy - R * 0.3], [cx - R * 3, cy - R * 0.95], [cx - R * 4.8, cy - R * 0.3], [cx - R * 3, cy - R * 0.25]], T.teeth[1]);
      line(g, [[cx - R * 0.5, cy], [cx - R * 2, cy - R * 0.4], [cx - R * 3.4, cy - R * 0.2]], T.crack[1], Math.max(1, R * 0.08));
      ell(g, cx, cy, R * 0.9, R * 0.8, T.plate[2]); ell(g, cx, cy, R * 0.32, R * 0.27, T.crack[1]);
      c.cx = cx; c.cy = cy; return done(c, T);
    }
    // a huge torn fan: eleven spines that run on past the webbing, holes and rips through it
    sail(g, cx, cy, Math.PI - 1.25, Math.PI + 1.25, 9, R * 4.6, R * 6, T, 3, 7, { spiky: true });
    poly(g, [[cx - R * 0.9, cy - R * 0.4], [cx - R * 0.4, cy - R * 0.8], [cx + R * 0.5, cy - R * 0.8], [cx + R * 0.9, cy - R * 0.3], [cx + R * 0.9, cy + R * 0.3], [cx + R * 0.5, cy + R * 0.8], [cx - R * 0.4, cy + R * 0.8], [cx - R * 0.9, cy + R * 0.4]], T.plate[2]);
    poly(g, [[cx - R * 0.4, cy - R * 0.7], [cx + R * 0.5, cy - R * 0.7], [cx + R * 0.7, cy - R * 0.3], [cx - R * 0.5, cy - R * 0.3]], T.plate[3]);
    g.fillStyle = SEAM[stage] ? M(T.plate[1], T.seam, SEAM[stage]) : T.plate[1]; g.fillRect(cx - R * 0.8, cy - R * 0.05, R * 1.6, Math.max(1, R * 0.06));
    c.cx = cx; c.cy = cy; return done(c, T);
  }

  // the front fins (two pairs, underneath): much bigger, torn and ragged, spined like the sail
  function paintFin(T, R) {
    const w = R * 4.6 + 10, h = R * 4 + 10, c = mk(w, h), g = c.ctx, x0 = w - 5, y0 = 5;
    sail(g, x0, y0, Math.PI - 0.2, Math.PI - 1.0, 5, R * 1.3, R * 1.7, T, 7, 1, { spiky: true });   // (3.30) short and thorny, not a big fan
    c.ox = x0; c.oy = y0; return done(c, T);
  }

  RW.v3levBody = { paintSeg, paintTail, paintFin, GROW };
})(window.RW);

// ---------------------------------------------------------------- the fight and the drawing
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world, U = RW.ui;
  const LA = RW.v3levArt, BODY = RW.v3levBody;
  if (!E || !P || !LA || !BODY) return;
  const LEV = 'gemscale_leviathan', K = 3, NSEG = 100, GAPW = 66, PX = LA.PX, HC = 33;
  const inRock = () => WD.def && WD.def.id === 'rock';
  const segR = (i) => 34 - 24 * Math.pow(i / NSEG, 1.3);
  const bucket = (r) => Math.max(3, Math.round(r / PX / 2) * 2);
  const head = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const isLev = (b) => b && b.sp === LEV && inRock();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const players = () => [P].concat((RW.net && RW.net.peers ? Object.values(RW.net.peers) : []).filter((q) => q && q.x != null && !q.dead));
  const arena = () => { const c = WD.meta && WD.meta.arena, T = RW.TILE; return c ? { cx: c.cx * T + 8, cy: c.cy * T + 8, rx: c.rx * T, ry: c.ry * T } : null; };

  // ---- the new body: our painters for the segments, tail and fins, v3s20's head ----
  const cache = new Map();
  // (3.39) McKay: darker even in your light: every picture is darkened once when it's made (x DARK), except its glowing
  // pixels (bright, strongly coloured reds/oranges/yellows: eyes, cracks, the heart), which keep their colour
  const DARK = 0.58, darkMemo = new WeakMap();
  // McKay: stage 1 has nothing glowing but its eye (its seams and gems go dark too); later stages keep their glowing colours
  const eyeSet = () => { const T = (LA.THEMES || {})[1] || {}, S = new Set(); [].concat(T.eye || [], ['#ff2a14', '#ffc0a0', '#7a1008']).forEach((h) => { h = String(h); if (h[0] === '#' && h.length >= 7) S.add(parseInt(h.slice(1, 7), 16)); }); return S; };
  const darken = (c, stage) => { if (!c || c.__dk || typeof document === 'undefined') return c; const m = darkMemo.get(c); if (m) return m;
    const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; const q = d.getContext('2d'); q.drawImage(c, 0, 0);
    const HOT = stage === 1 ? eyeSet() : RW.v3levHot ? RW.v3levHot() : null;
    try { const id = q.getImageData(0, 0, d.width, d.height), px = id.data; for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const r = px[i], gg = px[i + 1], bb = px[i + 2], mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb);
        if ((HOT && HOT.has((r << 16) | (gg << 8) | bb)) || (stage !== 1 && mx > 165 && mx - mn > 95 && r >= bb)) { if (stage !== 1) { px[i] = Math.round(r * 0.6); px[i + 1] = Math.round(gg * 0.6); px[i + 2] = Math.round(bb * 0.6); } continue; }   /* McKay: glow 40% less bright (v3s40 knows these dimmed colours) */ px[i] = r * DARK; px[i + 1] = gg * DARK; px[i + 2] = bb * DARK; } q.putImageData(id, 0, 0); } catch (e) { return c; }
    Object.keys(c).forEach((k) => { d[k] = c[k]; }); d.__dk = 1; darkMemo.set(c, d); return d; };
  const spr = (kind, stage, R, v) => {
    if (kind === 'head') return darken(LA.sprite('head', stage, R, v), stage);
    const key = kind + stage + ':' + R + ':' + (v || 0); let c = cache.get(key); if (c) return c;
    const T = stage === 4 ? T4D() : LA.THEMES[stage] || LA.THEMES[1];
    c = darken(kind === 'seg' ? BODY.paintSeg(T, R, v, stage) : kind === 'tail' ? BODY.paintTail(T, R, stage) : BODY.paintFin(T, R), stage);
    if (kind === 'fin') c.__fin = 1;   // v3s40 lights fins more strongly
    cache.set(key, c); return c;
  };
  RW.v3levSpr = spr;   // (tests and previews)
  const stageOf = (b) => b.stage || 1;
  // (3.30) McKay: stage 4 darker in the game, like the preview: mostly black, red only at the cracks and edges
  let t4d = null;
  const T4D = () => t4d || (t4d = Object.assign({}, LA.THEMES[4], {
    belly: ['#1c0c0a', '#2a1210', '#3e1a14'], seam: '#a8301a', crack: ['#7a1e12', '#b83a1e', '#f07a3a'],
    fin: ['#120808', '#26100e', '#c8401e'], crest: ['#b83a1e', '#e0703a', '#7a2414'] }));

  // ---- the heart (stage 4, and while it changes from 3 to 4): a pixel heart in its open rib cage ----
  // the approved heart from the 3->4 preview (levxform.js 3.28): dark rim, fire veins, white-hot flash and a ring of light on each beat
  function drawHeart(g, x, y, ang, u, heat, beat, show) {
    if (show <= 0) return;
    const pulse = 1 + 0.16 * beat;
    const mixc = (a, b, t) => { const p = [1, 3, 5].map((k) => parseInt(a.slice(k, k + 2), 16)), r = [1, 3, 5].map((k) => parseInt(b.slice(k, k + 2), 16)); return 'rgb(' + p.map((v, k) => Math.round(v + (r[k] - v) * t)).join(',') + ')'; };
    g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = show;
    const px = Math.max(1, Math.round(u / 9));
    const blob = (cx, cy, rx, ry, col) => { g.fillStyle = col; for (let yy = -ry; yy <= ry; yy += px) { const w = rx * Math.sqrt(Math.max(0, 1 - (yy / ry) * (yy / ry))); g.fillRect(Math.round((cx - w) / px) * px, Math.round((cy + yy) / px) * px, Math.max(px, Math.round(w * 2 / px) * px), px); } };
    g.fillStyle = mixc('#8a1a1e', '#d0401c', heat); g.fillRect(-u * 0.25, -u * 0.95, u * 0.18, u * 0.55); g.fillRect(u * 0.05, -u * 0.9, u * 0.16, u * 0.5);
    g.strokeStyle = mixc('#5a1410', '#ff7a3a', heat); g.lineWidth = px; g.globalAlpha = show * (0.45 + 0.55 * beat);
    for (let k = 0; k < 5; k++) { const a0 = -2.6 + k * 1.3, L = u * (1.1 + 0.25 * (k % 2)); g.beginPath(); g.moveTo(Math.cos(a0) * u * 0.5, Math.sin(a0) * u * 0.4); g.lineTo(Math.cos(a0 + 0.25) * L * 0.7, Math.sin(a0 + 0.25) * L * 0.6); g.lineTo(Math.cos(a0 - 0.1) * L, Math.sin(a0 - 0.1) * L * 0.8); g.stroke(); }
    g.globalAlpha = show;
    blob(0, 0, u * 0.86 * pulse, u * 0.72 * pulse, '#050203');
    if (beat > 0.05 && beat < 0.9) { const k = 1 - beat; g.globalAlpha = show * (1 - k) * (0.4 + 0.6 * heat); g.strokeStyle = '#ffd090'; g.lineWidth = px * 1.5; g.beginPath(); g.ellipse(0, 0, u * (0.7 + k * 1.2), u * (0.6 + k * 1.0), 0, 0, 6.283); g.stroke(); g.globalAlpha = show; }
    blob(0, 0, u * 0.62 * pulse, u * 0.5 * pulse, mixc('#6a0e14', '#a82010', heat));
    blob(-u * 0.12, -u * 0.08, u * 0.42 * pulse, u * 0.32 * pulse, mixc('#c42a2a', '#ff6a24', heat));
    blob(-u * 0.2, -u * 0.16, u * 0.14, u * 0.1, mixc('#ff9a8a', '#fff0c0', heat));
    if (beat > 0.15) { g.globalAlpha = show * beat; blob(-u * 0.1, -u * 0.06, u * 0.3 * pulse, u * 0.22 * pulse, mixc('#ff8a5a', '#fff4d0', heat)); g.globalAlpha = show; }
    g.globalAlpha = show * (0.3 + heat * 0.7); g.fillStyle = '#ff8a4a';
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) g.fillRect(Math.round((-u * 0.4 + k * u * 0.3 + j * px) / px) * px, Math.round((-u * 0.1 + j * px * (k % 2 ? 1 : -1)) / px) * px, px, px);
    g.globalAlpha = show; g.fillStyle = '#5e574a';
    for (let k = 0; k < 3; k++) g.fillRect(Math.round((-u * 0.6 + k * u * 0.6) / px) * px, -u * 0.8, px, u * 1.6);
    g.restore();
  }

  // ---- drawing (replaces v3s20's): the same order and ripple, our body, and the stage changes drawn length by length ----
  let swell = 1;
  let REC = null;   // (3.30) every sprite drawn this frame, so v3s40 can redraw its glowing parts over the dark
  let SEGK = 1;   // (3.39) breathing: the lengths swell and settle (set per length while drawing)
  function drawRot(g, img, x, y, ang, ax, ay, flip, alpha) {
    const f = img.__f || 1, k = PX * swell * SEGK / f;
    if (REC) REC.push([img, x, y, ang, ax * f, ay * f, flip, alpha == null ? 1 : alpha, k]);
    g.save(); if (alpha != null) g.globalAlpha *= alpha; g.translate(x, y); g.rotate(ang); if (flip) g.scale(1, -1); g.scale(k, k); g.drawImage(img, -ax * f, -ay * f); g.restore();
  }
  // how far a stage change has got along the body: for length i, 0 = still the old stage, 1 = the new one
  function xfMix(b, i) {
    const x = b.v3xf; if (!x) return null;
    if (x.to === 4) { const d = Math.abs(i - HC), t0 = x.dur * 0.18, t = t0 + d * (x.dur * 0.62 / 66); return clamp((x.t - t + 0.6) / 1.2, 0, 1); }   // from the heart outward
    const front = (x.t / (x.dur * 0.85)) * (NSEG + 8); return clamp((front - i) / 4, 0, 1);                                     // head to tail
  }
  function draw(g, b, ox, oy, time) {
    REC = RW.v3levRec = []; RW.v3levRecHeart = null;
    if ((b.fx || []).some((f) => f.type === 'v3hide') && !b.dead) { if (RW.v3levFxDraw) try { RW.v3levFxDraw(g, b, ox, oy, time); } catch (e) { /* effects only */ } return; }
    REC = RW.v3levRec = []; RW.v3levRecHeart = null;
    const stage = stageOf(b), x = b.v3xf, from = x ? x.from : stage; swell = stage === 4 && !x ? 1.06 : 1;
    const dead = b.dead, dt0 = dead ? (b.deadT || 0) : 0, segs = b.segs, n = segs.length;
    const flash = Math.max(b.hitT > 0 ? Math.min(1, b.hitT / 0.15) : 0, b.v3wind > 0 ? 0.55 + 0.35 * Math.sin(time * 40) : 0);
    const h = head(b), noflip = !!(x && x.to === 4);
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    g.save(); if (dead) g.globalAlpha = Math.max(0, 1 - Math.max(0, dt0 - 1.8) / 1.6);
    const shake = b.v3stag > 0 ? Math.sin(time * 70) * 6 : 0;
    const pos = (i) => {
      const s = i < 0 ? h : segs[i]; let px = s.x + shake, py = s.y;
      if (dead && i >= 0) { const k = Math.max(0, dt0 - (n - i) * 0.05); px += Math.sin(i * 2.1) * k * 30 * K; py += k * k * 40 * K + Math.cos(i * 1.7) * k * 12 * K; }
      if (!dead && i >= 2) { const prev = segs[i - 1], ax = s.x - prev.x, ay = s.y - prev.y, L = Math.hypot(ax, ay) || 1, an0 = b.v3an || {}, wv = Math.sin(time * 3.4 * (an0.wf || 1) - i * 0.45) * Math.min(5 * K * (an0.wave || 1), i * 0.4 * K * (an0.wave || 1));   /* 3.39: stronger S-waves when it turns or bursts */ px -= (ay / L) * wv; py += (ax / L) * wv; }
      return { x: px, y: py };
    };
    const Pt = []; for (let i = -1; i < n; i++) Pt.push(pos(i));
    // lag: only lengths that can show on screen are drawn (screen rect mapped back into this frame's units)
    let vx0 = -1e9, vy0 = -1e9, vx1 = 1e9, vy1 = 1e9;
    try { const m = g.getTransform().inverse(), cw = g.canvas.width, ch = g.canvas.height; const cs = [[0, 0], [cw, 0], [0, ch], [cw, ch]].map(([X, Y]) => [m.a * X + m.c * Y + m.e, m.b * X + m.d * Y + m.f]);
      vx0 = Math.min(...cs.map((c) => c[0])) - ox; vx1 = Math.max(...cs.map((c) => c[0])) - ox; vy0 = Math.min(...cs.map((c) => c[1])) - oy; vy1 = Math.max(...cs.map((c) => c[1])) - oy; } catch (e) { /* draw everything */ }
    const onScreen = (p, r) => p.x + r > vx0 && p.x - r < vx1 && p.y + r > vy0 && p.y - r < vy1;
    const angAt = (i) => { const a = Pt[i + 1], q = Pt[i]; return Math.atan2(q.y - a.y, q.x - a.x); };
    // (3.39) McKay: going straight up or down it keeps the way it faces; it only turns over once it is more than 120 degrees from
    // the side it faces (so past straight up/down by 30 degrees); each length (and the head) remembers its own
    const FL = b.v3fl || (b.v3fl = {}), wrapA = (v) => { while (v > Math.PI) v -= 6.283; while (v < -Math.PI) v += 6.283; return v; };
    const flipAt = (a, key) => { if (noflip) return false; if (key == null) return Math.cos(a) < 0; const d = Math.abs(wrapA(a)), was = FL[key]; const now = was ? d > Math.PI / 3 : d > Math.PI * 2 / 3; FL[key] = now; return now; };
    // one length, drawn as the old stage, the new one, or a crossfade between them
    const both = (kind, i, R, v, ax, ay, p, a, extra) => {
      const m = x ? xfMix(b, i) : 1, st1 = x ? x.to : stage, st0 = from, fl = flipAt(a, kind + i);
      if (m < 1) { const s0 = spr(kind, st0, R, v); drawRot(g, s0, p.x + ox, p.y + oy, a + (extra || 0), s0[ax], s0[ay] + (kind === 'fin' ? -R * 0.3 : 0), fl); }
      if (m > 0) { const s1 = spr(kind, st1, R, v); drawRot(g, s1, p.x + ox, p.y + oy, a + (extra || 0), s1[ax], s1[ay] + (kind === 'fin' ? -R * 0.3 : 0), fl, m); }
      return m;
    };
    { const i = n - 1, a = angAt(i), p = Pt[i + 1], R = bucket(segR(i) * K * 0.9); if (onScreen(p, R * PX * 6)) both('tail', i, R, 0, 'cx', 'cy', p, a); }
    let heart = null;
    for (let i = n - 1; i >= 0; i--) {
      const AN = b.v3an || {}, rip = AN.rip ? Math.floor(time * AN.rip) : 0, ii = i + rip, p = Pt[i + 1], a = angAt(i), R = bucket(segR(i) * K), v = ii % 4 === 1 ? 1 : ii % 2 === 0 ? 0 : 2;   /* 3.39: the sail ripples as it swims (back variants roll down the body) */
      SEGK = AN.br ? 1 + AN.br * Math.sin(time * (AN.brf || 1.3) - i * 0.12) : 1;   /* breathing */
      if (i !== HC && !onScreen(p, R * PX * 4.5)) continue;
      const m = both('seg', i, R, v, 'cx', 'cy', p, a); SEGK = 1;
      if (i === 3 || i === 9) both('fin', i, Math.round(R * 0.9), 0, 'ox', 'oy', p, a, AN.tuck ? 0.55 * AN.tuck : Math.sin(time * 4 * (AN.ff || 1) + i) * 0.18 * (AN.fa || 1));   /* fins ripple faster and wider with speed; tucked in a burst */
      // (3.30) no flash on the body: the lengths overlap, so added light stacked into a red glow (McKay: darker). The head still flashes.
      if (i === HC) heart = { p, a, R, m };
      // the changes, length by length
      if (x && !dead) {
        const mm = xfMix(b, i), edge = mm > 0.05 && mm < 0.95;
        if (edge && x.to === 2) { g.save(); g.globalCompositeOperation = 'lighter'; const r = R * PX * 2.2, gr = g.createRadialGradient(p.x + ox, p.y + oy, 2, p.x + ox, p.y + oy, r); gr.addColorStop(0, 'rgba(160,210,255,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(p.x + ox - r, p.y + oy - r, r * 2, r * 2); g.restore(); }
        if (edge && x.to === 3) { g.save(); g.translate(p.x + ox, p.y + oy); g.rotate(a); if (flipAt(a, 'seg' + i)) g.scale(1, -1); const u = R * PX, k = (mm - 0.05) / 0.9;
          g.fillStyle = '#3a0a10'; g.fillRect(-u * 0.9, u * 0.5, u * 1.8, 4); g.rotate(k * 1.0); g.fillStyle = '#020204'; g.fillRect(-u * 1.9, u * 0.55, u * 1.9, u * 0.5); g.fillStyle = '#5a6082'; g.fillRect(-u * 1.85, u * 0.58, u * 1.8, u * 0.25); g.fillStyle = '#c8b8c8'; g.fillRect(-u * 1.85, u * 0.83, u * 1.8, u * 0.18); g.restore(); }
        if (edge && x.to === 4) { g.save(); g.globalCompositeOperation = 'lighter'; const r = R * PX * 2, gr = g.createRadialGradient(p.x + ox, p.y + oy, 2, p.x + ox, p.y + oy, r); gr.addColorStop(0, 'rgba(255,200,120,0.5)'); gr.addColorStop(0.5, 'rgba(255,80,30,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(p.x + ox - r, p.y + oy - r, r * 2, r * 2); g.restore(); }
      }
    }
    // the heart: seen through its rib cage while it changes into stage 4, and through the cracks (or bared) in stage 4
    if (heart && !dead && (stage === 4 || (x && x.to === 4))) {
      const u = heart.R * PX * 1.6, hb = b.v3heart || 0, bared = b.v3bare > 0;
      const show = x && x.to === 4 ? 1 - clamp((heart.m - 0.45) / 0.45, 0, 1) : bared ? 1 : 0.35 + 0.65 * hb;
      const heat = x && x.to === 4 ? clamp(x.t / (x.dur * 0.2), 0, 1) : 1;
      drawHeart(g, heart.p.x + ox, heart.p.y + oy, heart.a, u, heat, hb, show); RW.v3levRecHeart = [heart.p.x + ox, heart.p.y + oy, heart.a, u, heat, hb, show];
      if (!bared && stage === 4 && !x) { g.save(); g.globalCompositeOperation = 'lighter'; const r = u * (1.6 + hb), gr = g.createRadialGradient(heart.p.x + ox, heart.p.y + oy, 2, heart.p.x + ox, heart.p.y + oy, r); gr.addColorStop(0, `rgba(255,140,60,${0.25 + 0.5 * hb})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(heart.p.x + ox - r, heart.p.y + oy - r, r * 2, r * 2); g.restore(); }
    }
    // the head
    { const AN = b.v3an || {}, a = (b.ang || 0) + (AN.look || 0), jaw = clamp(Math.max(Math.round(((b.jaw || 0) - 0.08) / 0.11), AN.jaw || 0), 0, 5), sway = Math.floor(time * 2.2) % 2, R = bucket(segR(0) * K * 1.15), hs = x ? (xfMix(b, 0) > 0.5 ? x.to : from) : stage;
      const s = spr('head', hs, R, (b.v3wind > 0 || (x && x.to === 4 && x.t > x.dur * 0.7) ? 5 : jaw) + sway * 10 + 20 * (Math.floor(time * 2.5) % 4) + (AN.flare ? 100 : 0)), fl = flipAt(a, 'head')   /* 3.38: the tongue moves (4 phases) */, p = Pt[0];
      drawRot(g, s, p.x + ox, p.y + oy, a, s.cx, s.cy, fl);
      { const lx = (56 - s.cx) * PX * swell, ly = (38.4 - s.cy) * PX * swell * (fl ? -1 : 1); RW.v3levEye = { x: p.x + Math.cos(a) * lx - Math.sin(a) * ly, y: p.y + Math.sin(a) * lx + Math.cos(a) * ly, t: performance.now(), stage: hs, dead }; }
      if (flash) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45 * flash; drawRot(g, s, p.x + ox, p.y + oy, a, s.cx, s.cy, fl); g.restore(); } }
    // the crystal shield ring, as before
    if ((b.shield || (b.fx || []).some((f) => f.type === 'v3shield')) && !dead) {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i += 3) { const p = Pt[i + 1], r = segR(i) * K * 1.25, al = 0.18 + 0.12 * Math.sin(time * 3 + i * 0.3); g.fillStyle = 'rgba(160,230,255,' + al.toFixed(3) + ')';
        for (let k = 0; k < 16; k++) { const an = k / 16 * 6.283 + time * 0.6; g.fillRect(Math.round(p.x + ox + Math.cos(an) * r) - PX, Math.round(p.y + oy + Math.sin(an) * r) - PX, PX * 2, PX * 2); } }
      g.globalCompositeOperation = 'source-over';
    }
    // the heartbeat's shockwave ring
    const wv = b.v3wave; if (wv && !dead) { const rr = wv.t * 1400, al = Math.max(0, 1 - wv.t / 1.6); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,140,60,${al})`; g.lineWidth = 16 * al + 3; g.beginPath(); g.arc(wv.x + ox, wv.y + oy, Math.max(1, rr), 0, 6.283); g.stroke(); g.strokeStyle = `rgba(255,230,180,${al})`; g.lineWidth = 4; g.beginPath(); g.arc(wv.x + ox, wv.y + oy, Math.max(1, rr - 10), 0, 6.283); g.stroke(); g.restore(); }
    // embers only when it moves fast (stage 4)
    if (stage === 4 && !dead && RW.fx && (b.v3spd || 0) > 700 && Math.random() < 0.8) { const i = (Math.random() * n) | 0, p = Pt[i + 1]; RW.fx.spawn({ x: p.x + RW.rand(-20, 20), y: p.y + RW.rand(-20, 20), vx: RW.rand(-30, 30), vy: RW.rand(-80, -30), life: 0.9, color: RW.pick(LA.THEMES[4].crack), add: true, kind: 'glow', size: 2 }); }
    if (RW.v3levFxDraw) try { RW.v3levFxDraw(g, b, ox, oy, time); } catch (e) { /* effects only */ }
    g.restore(); g.imageSmoothingEnabled = sm;
  }
  RW.v3levDraw = draw; RW.v3levHeart = drawHeart; RW.v3levT4D = T4D;

  // ---- moving it ourselves (while it changes stage, staggers or winds up the base fight is paused) ----
  function follow(b) { let x0 = b.x + b.w / 2, y0 = b.y + b.h / 2; for (const s of b.segs) { const dx = s.x - x0, dy = s.y - y0, d = Math.hypot(dx, dy) || 1; s.x = x0 + dx / d * GAPW; s.y = y0 + dy / d * GAPW; x0 = s.x; y0 = s.y; } }
  function steer(b, dt, tx, ty, speed, turn) {
    const h = head(b); let want = Math.atan2(ty - h.y, tx - h.x), da = want - (b.ang || 0);
    while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
    b.ang = (b.ang || 0) + clamp(da, -turn * dt, turn * dt); neck(b);
    b.x += Math.cos(b.ang) * speed * dt; b.y += Math.sin(b.ang) * speed * dt; b.v3spd = speed; follow(b);
  }
  const target = () => P;
  // (3.30) McKay: its head can't turn more than 60 degrees from its body (measured against the neck, head minus first length)
  function neck(b) { const s = b.segs && b.segs[0]; if (!s) return; const h = head(b), n = Math.atan2(h.y - s.y, h.x - s.x); let d = (b.ang || 0) - n; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; if (Math.abs(d) > 1.047) b.ang = n + Math.sign(d) * 1.047; }
  RW.v3levNeck = neck;

  // ---- the stage changes ----
  // 1 -> 2 and 2 -> 3: it doesn't attack, slows down and circles wide at the chamber's edge while the change runs
  // head to tail. 3 -> 4: it can't be hurt, the camera pulls back, a low rumble; it swims tight circles round itself
  // where it is while fire wakes in its open rib cages and spreads out; one huge heartbeat, then a blast that pushes
  // everyone away (no damage).
  function startXf(b, from, to) {
    const h = head(b);
    b.v3xf = { from, to, t: 0, dur: to === 4 ? 12 : 7, cx: h.x, cy: h.y, a0: Math.atan2(h.y - (arena() || h).cy, h.x - (arena() || h).cx), drops: 0 };
    (b.fx || []).forEach((f) => { if (['v3beam', 'v3vortex', 'v3coil', 'v3slam', 'v3surge', 'v3inhale', 'v3hide', 'v3warn', 'v3grasp'].includes(f.type)) f.dead = 1; });
    b.fx = (b.fx || []).filter((f) => !f.dead);
    if (to === 4 && RW.v3zoom) { b.v3zoomWas = RW.v3zoom.get(); RW.v3zoom.set(Math.max(b.v3zoomWas, 3)); }
  }
  function runXf(b, dt) {
    const x = b.v3xf; x.t += dt; const a = arena(), h = head(b);
    if (x.to === 4) {
      // tight circles where it is
      const om = 2.2, R = 560;
      x.a = (x.a == null ? Math.atan2(h.y - x.cy, h.x - x.cx) : x.a) + om * dt;
      steer(b, dt, x.cx + Math.cos(x.a + 0.6) * R, x.cy + Math.sin(x.a + 0.6) * R * 0.8, om * R * 1.05, 4);
      if (Math.random() < dt * 8) RW.fx.shake(2.5, 0.25);
      if (!x.beat && x.t > x.dur - 0.9) { x.beat = 1; b.v3heart = 1; RW.fx.shake(16, 1.3); RW.fx.flash('#ff6a2a', 0.35); RW.audio.sfx('roar'); b.v3wave = { x: b.segs[HC].x, y: b.segs[HC].y, t: 0 }; }
    } else {
      // slow, wide circles at the chamber's edge
      if (a) { x.a0 += dt * 0.35; steer(b, dt, a.cx + Math.cos(x.a0 + 0.5) * a.rx * 0.82, a.cy + Math.sin(x.a0 + 0.5) * a.ry * 0.78, 150, 1.6); }
      else steer(b, dt, h.x + Math.cos(b.ang) * 100, h.y + Math.sin(b.ang) * 100, 150, 1);
      // 2 -> 3: its stomach splits, the skin peels and falls in big chunks that stay on the floor as loot
      if (x.to === 3) { const front = (x.t / (x.dur * 0.85)) * (NSEG + 8), want = Math.floor(front / 14);
        while (x.drops < want && x.drops < 7) { const s = b.segs[Math.min(NSEG - 1, x.drops * 14 + 6)]; if (s) { if (RW.ITEMS.v3_abyssal_plate) E.dropItem('v3_abyssal_plate', 1, s.x, s.y + 40); for (let k = 0; k < 10; k++) RW.fx.spawn({ x: s.x + RW.rand(-40, 40), y: s.y + 30, vx: RW.rand(-40, 40), vy: RW.rand(10, 60), life: 2.2, color: RW.pick(['#2a0610', '#4a0a14', '#1a0408']), kind: 'glow', size: 8 }); } x.drops++; } }
      if (x.to === 2 && Math.random() < dt * 6) { const i = Math.floor(clamp((x.t / (x.dur * 0.85)) * NSEG, 0, NSEG - 1)), s = b.segs[i]; RW.fx.spawn({ x: s.x + RW.rand(-30, 30), y: s.y - 30, vy: -40, life: 0.8, color: RW.pick(['#e8c040', '#9adcf6', '#ffffff']), add: true, kind: 'glow', size: 3 }); }
    }
    if (x.t >= x.dur) {
      if (x.to === 4) { players().forEach((q) => { const dx = (q.x + 6) - h.x, dy = (q.y + 14) - h.y, d = Math.hypot(dx, dy) || 1; if (q === P && d < 1600) { P.vx += dx / d * 1100; P.vy = -380; } }); RW.fx.shake(12, 0.8); if (RW.v3zoom && b.v3zoomWas != null) RW.v3zoom.set(b.v3zoomWas); }
      b.v3xf = null; b.state = 'cruise'; b.st = 0; b.dur = 1; b.v3beatT = 0;
    }
  }

  // ---- the heart in stage 4: a beat every 20 seconds, slow to build and huge when it comes ----
  function heartTick(b, dt) {
    b.v3beatT = (b.v3beatT || 0) + dt; b.v3heart = Math.max(0, (b.v3heart || 0) - dt * 0.8);
    if (b.v3wave) { b.v3wave.t += dt; const rr = b.v3wave.t * 1400; const pc = { x: P.x + 6, y: P.y + 14 }, d = Math.hypot(pc.x - b.v3wave.x, pc.y - b.v3wave.y);
      if (!b.v3wave.hit && Math.abs(d - rr) < 40 && !b.v3xf) { b.v3wave.hit = 1; P.hurt(22, Math.sign(pc.x - b.v3wave.x) || 1, 'heartbeat'); P.vy = -300; }
      if (b.v3wave.t > 1.6) b.v3wave = null; }
    if (b.v3beatT >= 20) { b.v3beatT = 0; b.v3heart = 1; RW.fx.shake(14, 1.1); RW.fx.flash('#ff5a2a', 0.22); RW.audio.sfx('roar'); const s = b.segs[HC]; b.v3wave = { x: s.x, y: s.y, t: 0 }; }
    // now and then its plates part to bare the heart
    b.v3bareT = (b.v3bareT || 0) + dt; b.v3bare = Math.max(0, (b.v3bare || 0) - dt);
    if (b.v3bareT > 9) { b.v3bareT = 0; b.v3bare = 3; }
  }

  // ---- the fight's pace: faster as it's hurt, a stagger every 30% lost, a wind-up before every attack ----
  const STAG = [0.7, 0.4, 0.1];
  const SWIM = (b) => (b.stage === 4 ? 0.625 : 0.4167);   // McKay: 1/3 and 1/2 of the original, then +25%
  RW.v3levSwim = SWIM;
  const baseUp = E.updateBoss;
  E.updateBoss = function (dt) {
    const b = E.boss;
    if (!isLev(b) || b.mirror || b.dead || !b.v3 || !b.segs) return baseUp.apply(this, arguments);
    if (b.v3xf) { runXf(b, dt); b.t = (b.t || 0) + dt; return; }
    if (b.stage === 4) heartTick(b, dt);
    if (b.v3stag > 0) { b.v3stag -= dt; b.v3spd = 0; follow(b); return; }
    if (b.v3wind > 0) { b.v3wind -= dt; const h = head(b), tg = target(); steer(b, dt, h.x - (tg.x - h.x) * 0.2, h.y - (tg.y - h.y) * 0.2, 60, 3); return; }   // rears back
    const frac = b.hp / b.maxhp, angry = b.v3angry || 0;
    const k = Math.min(2.2, (1 + 0.6 * (1 - frac)) * (1 + 0.12 * angry));   // timing: faster as it's hurt and angrier
    const st0 = b.stage, s0 = b.state, h0 = head(b);
    // (3.30) McKay's picked moves run in v3s39; v3s4 keeps the cruise, the shields and the stages
    const MV = RW.v3levMoves, kk = Math.min(1.6, (1 + 0.6 * (1 - frac)) * (1 + 0.12 * angry));
    if (b.state === 'v3m' && MV) { MV.run(b, dt, kk); const h1 = head(b); b.v3spd = Math.max(b.v3spd || 0, Math.hypot(h1.x - h0.x, h1.y - h0.y) / Math.max(1e-3, dt)); stagger(b, frac, angry); return; }
    const r = baseUp.call(this, dt * k);
    // (3.30) McKay: swimming only (not attack timing): stages 1-3 at a third of the original speed, stage 4 at half
    if (b.state !== 'emerge' && !b.dead) { neck(b); const f = SWIM(b), h1 = head(b); b.x = h0.x + (h1.x - h0.x) * f - b.w / 2; b.y = h0.y + (h1.y - h0.y) * f - b.h / 2; follow(b); }
    const h1 = head(b); b.v3spd = Math.hypot(h1.x - h0.x, h1.y - h0.y) / Math.max(1e-3, dt);
    if (b.stage !== st0 && b.stage > st0) { startXf(b, st0, b.stage); return r; }
    if (s0 === 'cruise' && b.state !== 'cruise' && b.state !== 'roar') {
      if (MV) { if (MV.start(b)) { b.v3wind = 0.55 / Math.sqrt(kk); RW.audio.sfx('roar'); } else { b.state = 'cruise'; b.st = 0; b.dur = 0.5; } }
      else if (!b.shield) { b.v3wind = 0.45 / Math.sqrt(k); RW.audio.sfx('roar'); }
    }
    stagger(b, frac, angry);
    return r;
  };
  // staggers: one every 30% lost, and it comes back angrier
  function stagger(b, frac, angry) {
    b.v3stagN = b.v3stagN || 0;
    if (b.v3stagN < STAG.length && frac <= STAG[b.v3stagN]) { b.v3stagN++; b.v3angry = angry + 1; b.v3stag = 1.1; RW.fx.shake(8, 0.6); U.toast && U.toast('The Leviathan reels... and comes back angrier.'); }
  }

  // ---- damage: no harm while it turns into stage 4; three times on the heart in stage 4; a spark in its own colours ----
  const SPARK = { 1: ['#5fe0c8', '#e8c040', '#ffffff'], 2: ['#bfeaff', '#ffffff', '#6aa8cc'], 3: ['#e8e0c8', '#c8c0a8', '#ff3a3a'], 4: ['#ff8a3a', '#ffd080', '#1a0a08'] };
  const baseDamage = E.damage;
  E.damage = function (e, d) {
    if (!isLev(e) || e.dead) return baseDamage.apply(this, arguments);
    if (e.v3xf && e.v3xf.to === 4) { if (!e._xfT || performance.now() - e._xfT > 500) { e._xfT = performance.now(); const h = head(e); RW.fx.text(h.x, h.y - 60, 'It can\'t be hurt right now', '#ffb070'); } return; }
    const pc = { x: P.x + 6, y: P.y + 14 };
    let near = null, nd = 1e9; (e.segs || []).forEach((s, i) => { const dd = Math.hypot(s.x - pc.x, s.y - pc.y); if (dd < nd) { nd = dd; near = { s, i }; } });
    if (e.stage === 4 && e.segs && typeof d === 'number') {
      const hs = e.segs[HC]; if (Math.hypot(hs.x - pc.x, hs.y - pc.y) < segR(HC) * K + 70) { arguments[1] = d * 3; RW.fx.text(hs.x, hs.y - 50, 'HEART!', '#ffb070', true); e.v3heart = Math.max(e.v3heart || 0, 0.5); }
    }
    const r = baseDamage.apply(this, arguments);
    if (near && RW.fx) RW.fx.burst(near.s.x + (pc.x - near.s.x) * 0.4, near.s.y + (pc.y - near.s.y) * 0.4, SPARK[e.stage] || SPARK[1], 10, 160, { add: true, kind: 'glow', life: 0.4 });
    return r;
  };

  // ---- touching it: only its head hurts, and in stage 4 its spikes too (the whole body) ----
  const baseHurt = P.hurt;
  P.hurt = function (d, dir, src) {
    const b = E.boss;
    if (src === 'leviathan' && isLev(b)) {
      if (b.v3xf) return;
      if (b.stage !== 4) { const h = head(b); if (Math.hypot(P.x + 6 - h.x, P.y + 14 - h.y) > 68 * K * 0.75) return; }
    }
    return baseHurt.apply(this, arguments);
  };

  // ---- the boss bar: its name stays, the health bar goes (McKay) ----
  try { const st = document.createElement('style'); st.textContent = '#bossbar .bar { display: none !important; }'; document.head.appendChild(st); } catch (e) { /* no page */ }

  // ---- the belly plates it sheds from stage 2 to 3 ----
  if (RW.register && RW.register.item && !RW.ITEMS.v3_abyssal_plate) RW.register.item({ id: 'v3_abyssal_plate', name: 'Abyssal Shield Plate', kind: 'material', stack: 20, icon: { s: 'scale', a: '#5a6082', b: '#c8b8c8' }, desc: 'A great belly plate shed by the Leviathan. Heavy, cold and nearly unbreakable. (Armour made from it is coming.)' });
})(window.RW);

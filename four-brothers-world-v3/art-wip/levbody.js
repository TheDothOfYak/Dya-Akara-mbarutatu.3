// © 2026 Isaac Flake. All Rights Reserved.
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
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); c.ctx = c.getContext('2d'); c.ctx.imageSmoothingEnabled = true; return c; };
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
        poly(g, [[bx - R * 0.1, by], [tx, ty], [bx + R * 0.1, by]], BLK); poly(g, [[bx - R * 0.07, by], [tx + 0.5, ty - side * 0.5], [bx + R * 0.07, by]], stage === 4 ? T.crack[0] : stage === 3 ? T.teeth[1] : P[4]); poly(g, [[bx - R * 0.02, by], [tx + 0.5, ty - side * 0.5], [bx + R * 0.07, by]], stage === 2 && T.ice ? T.ice[0] : P[5]); } };
    thorns(1, 5, 0.28);                                                             // the belly: a row of short thorns
    if (v !== 0) thorns(-1, 4, 0.22);                                               // the back between the fins
    const tall = SAIL[stage] * (stage === 4 ? 0.95 : 1.15);
    if (v !== 0) {} else if (stage === 1) sail(g, cx + R * 0.4, cy - R * 0.75, -2.0, -2.8, 4, R * tall * 0.7, R * tall, T, v * 3 + R0, 0);
    else sail(g, cx + R * 0.35, cy - R * 0.6, -1.9, -2.8, 5, R * tall * 0.72, R * tall, T, v * 3 + R0, stripped ? 3 : stage === 4 ? 5 : 1, { spiky: stage >= 3, fire: stage === 4 });   // one fin per two lengths, swept back; the burning ones torn through
    // horns: none at stage 1, a few small ones at 2, the great horns from 3, on every length at 4
    if (stage === 2 && v === 0 && R0 >= 18) horn(g, cx + R * 0.15, cy - R * 0.85, R * 1.1, Math.max(2, R * 0.22), T, stage);
    if (stage >= 3 && (v !== 1 || stage === 4)) horn(g, cx + R * 0.15, cy - R * 0.85, R * (R0 >= 18 ? 2.9 : 1.9), Math.max(2, R * 0.34), T, stage);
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
    const bl = M(B[1], T.seam, BELLY[stage]), bl2 = M(B[2], T.seam, BELLY[stage] * 0.7);
    for (let k = 0; k < 3; k++) { const x0 = cx - R * 0.9 + k * R * 0.62; poly(g, [[x0, cy + R * 0.44], [x0 + R * 0.56, cy + R * 0.44], [x0 + R * 0.5 - (k === 2 ? R * 0.1 : 0), cy + R * 0.92], [x0 + R * 0.06 + (k === 0 ? R * 0.2 : 0), cy + R * 0.92]], bl); poly(g, [[x0, cy + R * 0.44], [x0 + R * 0.56, cy + R * 0.44], [x0 + R * 0.56, cy + R * 0.52], [x0, cy + R * 0.52]], bl2); }
    if (stage >= 2) for (let k = 0; k < 3; k++) { const x0 = cx - R * 0.9 + k * R * 0.62; ell(g, x0 + R * 0.28, cy + R * 0.72, R * 0.1, R * 0.08, M(bl, T.seam, 0.4 + stage * 0.12)); }
    // black seams on the plate edges
    line(g, [[cx - R * 0.55, cy - R * 0.94], [cx - R * 0.95, cy - R * 0.42]], BLK, u); line(g, [[cx + R * 0.5, cy - R * 0.94], [cx + R * 0.92, cy - R * 0.42]], BLK, u); line(g, [[cx + R * 0.12, cy - R * 0.94], [cx + R * 0.02, cy - R * 0.44]], BLK, u);
    // seams between the plates: dark at 1, faint at 2, bright at 3, blazing at 4
    const sw = Math.max(1, R * (stage === 4 ? 0.08 : 0.05));
    g.fillStyle = seam; [-0.42, 0.12, 0.38].forEach((y) => g.fillRect(cx - R * 0.92, cy + R * y, R * 1.84, sw));
    if (stage === 4) [-0.42, 0.12, 0.38].forEach((y, j) => { for (let k = 0; k < 7; k++) { g.fillStyle = (k + j) % 3 ? T.crack[0] : T.crack[2]; g.fillRect(cx - R * 0.92 + k * R * 0.27 + j * R * 0.08, cy + R * y, R * (0.06 + ((k * 7 + j) % 3) * 0.05), sw); } });   // broken up, not one red line
    for (let k = 0; k < 3; k++) g.fillRect(cx - R * 0.9 + k * R * 0.62 + R * 0.56, cy + R * 0.46, Math.max(1, R * 0.04), R * 0.42);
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
      const cr = [[[-0.8, -0.5], [-0.45, -0.15], [-0.6, 0.3], [-0.35, 0.7]], [[0.05, -0.85], [0.2, -0.4], [-0.05, 0.05], [0.25, 0.45]], [[0.85, -0.35], [0.5, 0.05], [0.7, 0.55]], [[-0.2, 0.4], [0.1, 0.6], [0.45, 0.85]]];
      cr.forEach((pts) => { const p = pts.map(([x, y]) => [cx + x * R, cy + y * R]); line(g, p, BLK, Math.max(2, R * 0.1)); line(g, p, T.crack[0], Math.max(1.2, R * 0.06)); line(g, p, T.crack[1], Math.max(0.7, R * 0.025)); });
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

  window.LEVNEW = { paintSeg, paintTail, paintFin, GROW };
})(window.RW);

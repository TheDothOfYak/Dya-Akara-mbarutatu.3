// © 2026 Isaac Flake. All Rights Reserved.
// v3s40 (3.30.0): the Heart Chamber as a void (McKay). Its water is near-black; the Leviathan is lit by its own glow so
// it can always be seen; most of its attacks give off light; sparse light-blue specks, some drifting and some
// twinkling, each with a faint glow.
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world;
  if (!E || !WD) return;
  const LEV = 'gemscale_leviathan', HC = 33;
  const inRock = () => WD.def && WD.def.id === 'rock';
  const arena = () => { const c = WD.meta && WD.meta.arena, T = RW.TILE; return c ? { cx: c.cx * T + 8, cy: c.cy * T + 8, rx: c.rx * T, ry: c.ry * T } : null; };

  // ---- near-black water: laid over the chamber's water right after it is drawn, before the guardians and the Leviathan ----
  let pend = null;
  const darkFill = (g, cam) => { const a = arena(); if (!a) return; g.save(); g.fillStyle = 'rgba(1,2,7,0.82)'; g.beginPath(); g.ellipse(a.cx - Math.round(cam.x), a.cy - Math.round(cam.y), a.rx + 40, a.ry + 40, 0, 0, 6.283); g.fill(); g.restore(); };
  const inner = WD.drawWater;
  WD.drawWater = function (g, cam) {
    if (!inRock() || !arena()) return inner.apply(this, arguments);
    pend = { g, cam }; let r;
    try { r = inner.apply(this, arguments); } finally { if (pend) { pend = null; if (!(E.boss && E.boss.sp === LEV)) darkFill(g, cam); } }
    return r;
  };
  // v3s4 draws the guardians through RW.v3pix just after the water, then the Leviathan: the dark goes in first
  if (RW.v3pix) { const bpix = RW.v3pix; RW.v3pix = function (g) { if (pend && pend.g === g) { const p = pend; pend = null; darkFill(g, p.cam); } return bpix.apply(this, arguments); }; }
  // in case v3pix isn't there, the Leviathan's own drawing does it
  if (RW.v3levDraw) { const bd = RW.v3levDraw; RW.v3levDraw = function (g, b) { if (pend && pend.g === g) { const p = pend; pend = null; darkFill(g, p.cam); } const r = bd.apply(this, arguments); glow(b); return r; }; }

  // ---- the Leviathan lit by its own glow (stage colours; brighter at the head and, in stage 4, the heart) ----
  const GLOW = { 1: [0.32, 0.62, 0.56], 2: [0.5, 0.66, 0.84], 3: [0.62, 0.6, 0.52], 4: [0.5, 0.3, 0.22] };   // stage 4 dimmer and less red (McKay: darker)
  function glow(b) {
    if (!b || !b.segs || b.dead || !RW.fx || (b.fx || []).some((f) => f.type === 'v3hide')) return;
    const c = GLOW[b.stage] || GLOW[1];
    for (let i = 0; i < b.segs.length; i += 3) { const s = b.segs[i], k = 0.75 - 0.25 * (i / b.segs.length); RW.fx.light(s.x, s.y, c[0] * k, c[1] * k, c[2] * k); }
    const h = { x: b.x + b.w / 2, y: b.y + b.h / 2 }; RW.fx.light(h.x, h.y, c[0] * 0.9, c[1] * 0.9, c[2] * 0.9);
    if (b.stage === 4) { const s = b.segs[HC], hb = b.v3heart || 0; RW.fx.light(s.x, s.y, 0.7 + 0.3 * hb, 0.3 + 0.2 * hb, 0.12); }
  }

  // ---- its attacks give off light ----
  const LZ = { fire: [0.8, 0.38, 0.12], ice: [0.4, 0.62, 0.8], mine: [0.6, 0.5, 0.3], blood: [0.25, 0.04, 0.04] };
  if (RW.v3levFxDraw) { const bf = RW.v3levFxDraw; RW.v3levFxDraw = function (g, b) {
    const r = bf.apply(this, arguments);
    const get = (t) => (b.fx || []).find((f) => f.type === t);
    const z = get('v3z'); if (z) z.z.forEach((q, i) => { const c = LZ[q.kind]; if (c && i % 2 === 0) RW.fx.light(q.x, q.y, c[0], c[1], c[2]); });
    const bm = get('v3bm'); if (bm) bm.l.forEach((l) => { if (l.warn) return; for (let k = 0; k <= 6; k++) RW.fx.light(l.ax + (l.bx - l.ax) * k / 6, l.ay + (l.by - l.ay) * k / 6, 0.8, 0.6, 0.5); });
    const cl = get('v3col'), A = arena(); if (cl && A) cl.l.forEach((q) => { if (q.t <= q.warn) return; const c = q.kind === 'light' ? [0.8, 0.85, 0.95] : q.kind === 'bone' ? [0.5, 0.48, 0.42] : [0.85, 0.4, 0.15]; for (let k = 0; k < 4; k++) RW.fx.light(q.x, A.cy - A.ry * 0.6 + k * A.ry * 0.5, c[0], c[1], c[2]); });
    E.shots.forEach((s) => { if (s.v3mine && !(s.warn > 0)) RW.fx.light(s.x, s.y, 0.35, 0.4, 0.5); });
    return r;
  }; }

  // ---- void specks: sparse, light blue; some drift, some twinkle; each glows faintly ----
  let specks = null;
  function make() {
    const a = arena(); if (!a) return []; const out = [];
    for (let i = 0; i < 90; i++) { const t = Math.random() * 6.283, u = Math.sqrt(Math.random()); out.push({ x: a.cx + Math.cos(t) * u * a.rx, y: a.cy + Math.sin(t) * u * a.ry, drift: i % 2 === 0, vx: (Math.random() - 0.5) * 10, vy: -2 - Math.random() * 6, ph: Math.random() * 6.283, sp: 0.6 + Math.random() * 1.6, s: Math.random() < 0.25 ? 3 : 2 }); }
    return out;
  }
  let lastT = 0, seedKey = null;
  if (RW.fx && RW.fx.drawOver) { const bo = RW.fx.drawOver; RW.fx.drawOver = function (g, cam, time) {
    const r = bo.apply(this, arguments); const a = inRock() && arena(); if (!a || !cam) return r;
    const key = WD.def.store + ':' + a.cx; if (key !== seedKey) { seedKey = key; specks = make(); }
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (lastT || now)); lastT = now;
    const vx0 = cam.x - 200, vy0 = cam.y - 200, vx1 = cam.x + (cam.w || 2400) + 200, vy1 = cam.y + (cam.h || 1600) + 200;
    if (a.cx + a.rx < vx0 - 4000 || a.cx - a.rx > vx1 + 4000) return r;
    g.save(); g.globalCompositeOperation = 'lighter';
    specks.forEach((p, i) => {
      if (p.drift) { p.x += p.vx * dt; p.y += p.vy * dt; const dx = (p.x - a.cx) / a.rx, dy = (p.y - a.cy) / a.ry; if (dx * dx + dy * dy > 1) { p.y = a.cy + a.ry * 0.9; p.x = a.cx + (Math.random() - 0.5) * a.rx * 1.6; } }
      const tw = p.drift ? 0.55 + 0.25 * Math.sin(now * p.sp + p.ph) : Math.max(0, Math.sin(now * p.sp + p.ph)) ** 3;
      if (tw < 0.03) return;
      const x = Math.round(p.x - cam.x), y = Math.round(p.y - cam.y);
      g.globalAlpha = 0.25 * tw; g.fillStyle = '#5aa8ff'; g.fillRect(x - p.s * 2, y - p.s * 2, p.s * 4, p.s * 4);
      g.globalAlpha = 0.9 * tw; g.fillStyle = tw > 0.8 ? '#e8f6ff' : '#9fd4ff'; g.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
      if (i % 3 === 0) RW.fx.light(p.x, p.y, 0.05 * tw, 0.12 * tw, 0.24 * tw);
    });
    g.restore(); return r;
  }; }
})(window.RW);

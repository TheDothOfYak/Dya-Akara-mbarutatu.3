// © 2026 Isaac Flake. All Rights Reserved.
// v3s54 (3.41.0): rock swimming (McKay 2026-12-01). Rocks stay heavy (they still sink and walk the bottom), but:
// they move a lot slower underwater than on land (0.56), they can sprint underwater (Shift, uses stamina like running), and holding jump
// swims up much more easily (about 200 a second instead of 90).
(function (RW) {
  'use strict';
  const P = RW.player, WD = RW.world, U = RW.ui;
  if (!P || !P.sst) return;
  const isRock = () => P.species === 'rock';
  // same speed in water as on land
  const bSst = P.sst; P.sst = function () { const s = bSst.apply(this, arguments); if (isRock()) s.swim = P.v3swSprint ? 1.07 : 0.56; return s; };   /* McKay: 25% slower, twice (walk 0.56 of land, sprint 1.07) */   /* the water move reads its speed here */
  // sprint underwater too
  const bMM = P.moveMul;
  P.moveMul = function (t) {
    const m = bMM.apply(this, arguments); P.v3swSprint = false;
    if (!isRock() || !P.water || !t || P.exhausted || (U.blocking && U.blocking()) || !RW.input.act('sprint')) return m;
    if (P.tire && !P.tire(16 * (P._dt || 0.016), true)) return m;
    P.sprinting = true; P.sprinting2 = true; P.v3swSprint = true;
    if (Math.random() < 0.3 && RW.fx) RW.fx.spawn({ x: P.x + P.w / 2 - t * 8, y: P.y + P.h * 0.5, vx: -t * 40, vy: -20, life: 0.6, color: '#c8e8f0', size: 2, kind: 'smoke' });   // bubbles
    return m;
  };
  // holding jump underwater swims up much more easily (v3s6 allowed only 90 a second)
  const bU = P.update;
  P.update = function (dt) {
    const r = bU.apply(this, arguments);
    if (isRock() && !P.dead && RW.input.act('jump') && !(U.blocking && U.blocking()) && WD.isWaterAt && WD.isWaterAt(P.x + P.w / 2, P.y + P.h * 0.6)) P.vy = Math.max(-320, Math.min(P.vy || 0, 0) - 2600 * (dt || 0.016));   /* settles near 200 a second up against the rock's weight */
    return r;
  };
})(window.RW);

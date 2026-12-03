// © 2026 Isaac Flake. All Rights Reserved.
// v3s42 (3.30.0): the F9 test menu's god mode really works now (no damage, no dying from falls, lava, heat, pressure,
// bleeding or anything else, breath always full), and noclip: fly through everything with WASD, no gravity,
// 15 blocks a second, Shift for 60 (McKay).
(function (RW) {
  'use strict';
  const P = RW.player, TS = RW.TILE;
  if (!P) return;
  const full = () => (P.maxHp ? P.maxHp() : P.maxhp || 100);
  const mb = () => (typeof P.maxBreath === 'function' ? P.maxBreath() : P.maxBreath || 10);
  // ---- god mode ----
  const bHurt = P.hurt;
  P.hurt = function () { if (P.god) return; return bHurt.apply(this, arguments); };
  const bDie = P.die;
  P.die = function () { if (P.god) { P.hp = full(); P.dead = false; return; } return bDie.apply(this, arguments); };
  // ---- noclip ----
  let shift = false;
  window.addEventListener('keydown', (e) => { if (e.key === 'Shift') shift = true; }, true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Shift') shift = false; }, true);
  window.addEventListener('blur', () => { shift = false; });
  const bUp = P.update;
  P.update = function (dt) {
    // 3.35.5 (McKay): with noclip on you can still attack and use any item: the normal update runs (actions, items, bosses waking),
    // then your position is set by the noclip move (WASD, Shift for fast) and gravity/collision are thrown away
    const x0 = P.x, y0 = P.y, r = bUp.apply(this, arguments);
    if (P.noclip && !P.dead) {
      const I = RW.input, typing = RW.ui && RW.ui.blocking && RW.ui.blocking();
      const sp = (shift ? 60 : 15) * TS;
      const ax = typing ? 0 : (I.act('right') ? 1 : 0) - (I.act('left') ? 1 : 0), ay = typing ? 0 : (I.act('down') ? 1 : 0) - (I.act('up') || I.act('jump') ? 1 : 0);
      const W = RW.world; P.x = Math.max(0, Math.min((W.W - 2) * TS, x0 + ax * sp * dt)); P.y = Math.max(0, Math.min((W.H - 3) * TS, y0 + ay * sp * dt));
      P.vx = 0; P.vy = 0; P.ground = false; if (ax) P.face = ax;
      if (W.markExplored) W.markExplored(Math.floor(P.x / TS), Math.floor(P.y / TS), 20);
    }
    // god mode: full health, breath and (McKay) stamina never runs out; no statuses
    if (P.god && !P.dead) { if (P.hp < full()) P.hp = full(); if (P.breath != null) P.breath = mb(); if (P.v3st) P.v3st = {}; if (P.maxStamina) { P.stamina = P.maxStamina(); P.exhausted = false; } }
    return r;
  };
})(window.RW);

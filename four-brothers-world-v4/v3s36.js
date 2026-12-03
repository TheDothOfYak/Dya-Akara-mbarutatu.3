// © 2026 Isaac Flake. All Rights Reserved.
// 4 Brothers World V3 — part 36: four fixes.
//  * Swinging with a block (or anything else with no damage of its own) in hand used to work out
//    `undefined * P.dmgMul()`, so every hit dealt NaN: the floating number read "NaN", the creature's
//    health became NaN and it stopped behaving like a living thing. It happened to everything, bosses
//    included. Since v3s27 left click always swings, even holding a block, so this was easy to hit.
//    A block now hits for what your fists hit for, and no hit can ever carry a non-number again.
//  * You can no longer place a solid block inside a living creature, the same rule you already have
//    for yourself. Before, the block went down, the fish was left standing in air, and five seconds
//    later it lost all its health in about seven frames.
//  * A fish out of water now drowns in air slowly and visibly (it gasps and loses a little at a time)
//    instead of vanishing the instant its fifth second is up.
//  * Scaldjaw sinks (its AI pulls it downward) but the boss behaviour moves it with no collision at
//    all, so the only thing stopping it was the lair's clamp, which clamps its middle: the bottom half
//    of the boss ended up buried in the floor. It now stands on the real floor beneath it.
(function (RW) {
  'use strict';
  const P = RW.player, E = RW.ent, WD = RW.world, U = RW.ui, TS = RW.TILE;
  const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const fist = () => (P.fistDmg ? P.fistDmg() : 3);

  // ---------------------------------------------------------------- 1. no more NaN hits
  // The damage is worked out inside the base swing, so lend the held item a damage of its own for
  // the length of the call and take it back afterwards.
  const baseSwing = P.swingHits;
  P.swingHits = function () {
    const h = P.held();
    if (!h || h.ranged || h.dmg != null) return baseSwing.apply(this, arguments);
    const hadKnock = h.knock != null;
    h.dmg = fist(); if (!hadKnock) h.knock = 2;
    try { return baseSwing.apply(this, arguments); }
    finally { delete h.dmg; if (!hadKnock) delete h.knock; }
  };

  // and a net under everything else: a hit that isn't a number never reaches a creature's health
  const baseDamage = E.damage;
  E.damage = function (e, d) {
    if (typeof d !== 'number' || !isFinite(d)) {
      if (!e || e.dead) return;
      arguments[1] = Math.max(1, Math.round(fist()));
    }
    return baseDamage.apply(this, arguments);
  };

  // ---------------------------------------------------------------- 2. nothing gets buried alive
  const baseTryPlace = P.tryPlace;
  P.tryPlace = function (tx, ty, item, reach) {
    const key = item && item.place, id = key != null ? RW.T[key] : null;
    const tile = id != null ? RW.TILES[id] : null;
    if (reach && tile && tile.solid) {
      const box = { x: tx * TS, y: ty * TS, w: TS, h: TS };
      const inTheWay = (list) => (list || []).some((e) => e && !e.dead && !e.harmless && hits(box, e.hitbox ? e.hitbox() : e));
      if (inTheWay(E.enemies) || inTheWay(E.boss ? [E.boss] : []) || inTheWay(E.npcs)) {
        if (!P._v3busyT || performance.now() - P._v3busyT > 700) { P._v3busyT = performance.now(); U.toast && U.toast('Something is standing there.'); RW.audio && RW.audio.sfx && RW.audio.sfx('deny'); }
        return;
      }
    }
    return baseTryPlace.apply(this, arguments);
  };

  // ---------------------------------------------------------------- 3. drowning in air takes a while
  const baseSwim = E.behaviors.swimmer;
  E.behaviors.swimmer = function (e, dt, sp, dash) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    if (WD.isWaterAt(cx, cy)) { e.v3dry = 0; e.dryT = 0; return baseSwim.apply(this, arguments); }
    e.v3dry = (e.v3dry || 0) + dt;
    e.dryT = 0;                                   // keeps the base from its every-frame kill
    const r = baseSwim.apply(this, arguments);
    if (e.v3dry > 4 && !e.dead) {
      e.v3dryT = (e.v3dryT || 0) - dt;
      if (e.v3dryT <= 0) { e.v3dryT = 0.8; E.damage(e, Math.max(1, Math.round((e.maxhp || e.hp || 10) * 0.06)), 0, 0, false, '#9ad8ff'); }
      if (Math.random() < dt * 7) RW.fx.spawn({ x: cx + RW.rand(-6, 6), y: cy - 4, vy: -26, life: 0.8, color: '#cfeeff', kind: 'bubble', add: true });
    }
    return r;
  };

  // ---------------------------------------------------------------- 4. Scaldjaw stands on the floor
  const baseRb = E.behaviors.v3rb;
  if (baseRb) E.behaviors.v3rb = function (e, dt, sp) {
    const r = baseRb.apply(this, arguments);
    if (e.sp === 'v3b_scaldjaw' && !e.hidden) {
      const tx = Math.floor((e.x + e.w / 2) / TS), feet = Math.floor((e.y + e.h) / TS);
      let floor = null;
      for (let k = 0; k < 48 && floor == null; k++) if (WD.solid(tx, feet + k)) floor = feet + k;
      if (floor == null) for (let k = 1; k < 48 && floor == null; k++) if (WD.solid(tx, feet - k)) floor = feet - k;
      if (floor != null) { const want = floor * TS - e.h; if (e.y > want) { e.y = want; if (e.vy > 0) e.vy = 0; } }
    }
    return r;
  };
})(window.RW);

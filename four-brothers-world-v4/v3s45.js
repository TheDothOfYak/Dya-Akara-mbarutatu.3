// © 2026 Isaac Flake. All Rights Reserved.
// v3s45 (3.30.2): more rock animations (McKay, rocks first). Frames 12-26 are drawn by v3s6.
//  * Standing still: slow breathing, a blink now and then, looking round, and after a while it dozes off (eyes shut).
//  * Mining: headbutts the block. Hurt: flinches with a squint, flashes, chips fly off. Landing: a dust puff.
//  * Climbing chains/kelp: hand over hand. Swimming: two strokes. Death: crumbles into a heap of gravel that stays
//    until you wake up again.
(function (RW) {
  'use strict';
  const P = RW.player, E = RW.ent, A = RW.art;
  if (!P || !E || !A) return;
  const isRock = () => P.species === 'rock';
  let jumpT = 0, idleT = 0, blinkT = 3, lookT = 6, lookOn = 0, wasGround = true, fallV = 0, lastHp = null, hurtT = 0, headT = 0, swimT = 0;
  const DOZE = 12;
  const bU = P.update;
  P.update = function (dt) {
    const hp0 = P.hp, r = bU.apply(this, arguments);
    if (!isRock() || P.dead || !RW.game || !RW.game.playing) { lastHp = P.hp; return r; }
    // hurt: flinch for a moment, and chips fly off
    if (lastHp != null && P.hp < lastHp - 0.5) { hurtT = 0.3; const C = A.rockColors ? A.rockColors(P.look) : null; RW.fx.debris && RW.fx.debris(P.x + 6, P.y + 10, C ? [C.base, C.light, C.dark] : ['#8b847c', '#5f5953'], 6); idleT = 0; }
    lastHp = P.hp; hurtT -= dt;
    // landing: a dust puff (bigger after a long fall)
    if (P.ground && !wasGround && fallV > 140) { const n = Math.min(14, 4 + Math.round(fallV / 60)); for (let k = 0; k < n; k++) RW.fx.spawn({ x: P.x + 6 + RW.rand(-8, 8), y: P.y + P.h - 2, vx: RW.rand(-60, 60), vy: RW.rand(-30, -5), life: 0.5, color: '#b8ae9e', size: 2, kind: 'dust' }); }
    if (!P.ground) fallV = Math.max(fallV, P.vy || 0); else fallV = 0;
    wasGround = P.ground;
    // mining: headbutt the block (two beats a second)
    if (P.mine && !(P.swingT > 0)) headT += dt; else headT = 0;
    const moving = Math.abs(P.vx) > 8 || !P.ground || P.water || P.climbing || P.swingT > 0 || P.mine;
    if (moving || hurtT > 0) { idleT = 0; } else idleT += dt;
    // which frame (3.30: the smooth ranges from v3s6: walk 27-38, run 39-50, breathe 51-62, climb 63-68, swim 69-74,
    // headbutt 75-80, jump 81-84, hurt 85-87, doze 88-93)
    let a = P.anim;
    const cyc = (f0, n, t, period) => f0 + Math.floor(((t % period) + period) % period / period * n) % n;
    if (P.ground || P.water || P.climbing) jumpT = 0; else jumpT += dt;   // time in the air: the first moment is the crouch
    if (hurtT > 0) a = 85 + Math.min(2, Math.floor((0.3 - hurtT) / 0.1));
    else if (P.mine && !(P.swingT > 0)) a = cyc(75, 6, headT, 0.5);
    else if (P.climbing) a = cyc(63, 6, Math.abs(P.y) / 60, 1);
    else if (P.anim === 7) { swimT += dt; a = cyc(69, 6, swimT, 0.7); }
    else if (P.anim === 5) a = jumpT < 0.08 && P.vy < 0 ? 81 : P.vy < -140 ? 82 : P.vy > 140 ? 84 : 83;
    else if (P.anim >= 1 && P.anim <= 4) a = cyc(27, 12, P.animT || 0, 0.4);
    else if (P.anim >= 8 && P.anim <= 11) a = cyc(39, 12, P.animT || 0, 0.32);
    else if (P.anim === 0) {
      if (idleT > DOZE) a = cyc(88, 6, idleT, 3.2);
      else {
        blinkT -= dt; lookT -= dt;
        if (lookT <= 0) { lookOn = 1.2; lookT = RW.rand(6, 11); } lookOn -= dt;
        if (blinkT <= 0) { if (blinkT < -0.14) blinkT = RW.rand(2.5, 5); a = 16; }
        else if (lookOn > 0) a = 17;
        else a = cyc(51, 12, idleT, 2.4);
      }
    }
    P.anim = a;
    return r;
  };
  // a picture set that doesn't have the new frames (an older dressing, a friend on an older version) shows frame 0
  if (E.drawPlayer) { const bD = E.drawPlayer; E.drawPlayer = function (g, cam, p, look, opts) {
    if (opts && opts.species === 'rock' && p && p.anim >= 12) { let n = 94; try { n = A.dressed('rock', look, opts.armor || (p === P ? P.armor : null)).length; } catch (e) { n = 12; } if (p.anim >= n) { const q = Object.assign({}, p, { anim: 0 }); arguments[2] = q; } }
    return bD.apply(this, arguments);
  }; }
  // death: the rock crumbles into a heap of gravel, which stays until you wake up
  let heap = null;
  const bDie = P.die;
  P.die = function () {
    const was = P.dead, r = bDie.apply(this, arguments);
    if (!was && P.dead && isRock()) { const C = A.rockColors ? A.rockColors(P.look) : { base: '#8b847c', light: '#aaa29b', dark: '#5f5953' }; heap = { x: P.x + 6, y: P.y + P.h, t: 0, C, bits: Array.from({ length: 26 }, (_, k) => ({ dx: RW.rand(-10, 10), dy: RW.rand(-22, -2), sx: RW.rand(-14, 14), s: k % 4 === 0 ? 3 : 2, c: k % 3 })) }; }
    return r;
  };
  const bR = P.respawn;
  if (bR) P.respawn = function () { heap = null; return bR.apply(this, arguments); };
  if (RW.fx && RW.fx.drawUnder !== undefined || true) {
    const bE = E.draw;
    E.draw = function (g, cam) {
      const r = bE.apply(this, arguments);
      if (heap && P.dead) {
        heap.t += 1 / 60; const k = Math.min(1, heap.t / 0.6), col = [heap.C.base, heap.C.light, heap.C.dark];
        const ox = Math.round(-cam.x), oy = Math.round(-cam.y);
        heap.bits.forEach((b, i) => { const fx = heap.x + b.dx + (b.sx - b.dx) * k, rest = heap.y - 1 - Math.floor((Math.abs(b.sx) < 6 ? 6 - Math.abs(b.sx) : 0) * 0.8) - (i % 3), fy = heap.y + b.dy + (rest - heap.y - b.dy) * (k * k); g.fillStyle = col[b.c]; g.fillRect(Math.round(fx + ox), Math.round(fy + oy), b.s, b.s); });
      }
      return r;
    };
  }
})(window.RW);

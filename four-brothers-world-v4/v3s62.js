// © 2026 Isaac Flake. All Rights Reserved.
// v3s62 (V4 4.1.0): movement feel and building helpers, from McKay's ticked QoL list (2026-12-03).
//  * Coyote time: a jump still works 0.1 s after you walk off a ledge.  * Jump buffer: a jump pressed up to 0.1 s before
//    you land happens when you land.  * Underwater you get going quicker.
//  * Body shapes move a little differently: an egg boulder jumps a bit higher, a lumpy one hits harder when it rams and
//    mines a bit faster, a round one runs a touch faster.
//  * Roll: on a long slope (4+ small blocks of slope ahead), double-tap S to curl up and roll down it, faster and faster,
//    bowling over monsters. Jump to hop out; it stops at the bottom or when you press the other way.
//  * Climbing Claws (trinket, at the forge: 6 iron bars + 4 rope): hold toward a wall in the air to cling and slide down
//    very slowly; jump to kick off the wall. Rope can also be made from 2 roots.
//  * Settings > Controls: sprint and climbing can be hold or toggle.
//  * Building: placing over a block swaps it in one go when it is a block you could mine in under 0.2 s (it drops as
//    usual); a faint ghost shows the block before you place it (v3s57); holding right click and dragging places a straight
//    line (it locks to across or up-down once you move 2 small blocks); doors open when you walk into them; tooltips show
//    how fast a tool mines.
(function (RW) {
  'use strict';
  const WD = RW.world, E = RW.ent, P = RW.player, U = RW.ui, F = RW.v3fine, TS = RW.TILE;
  if (!WD || !E || !P || !F) return;
  const I = () => RW.input, T = () => RW.T, TL = () => RW.TILES, C = F.C;
  const now = () => performance.now() / 1000;
  const blocked = () => !!(U && U.blocking && U.blocking());
  const store = (k, d) => (RW.store ? RW.store.get(k, d) : d);
  // pretend keys for one update only (put back afterwards so nothing sticks)
  let undo = [];
  const fake = (obj, c) => { undo.push([obj, c, obj[c]]); obj[c] = true; };
  const press = (action) => { (RW.binds[action] || []).forEach((c) => { fake(I().codesHit, c); fake(I().codes, c); }); };
  const hold = (action) => { (RW.binds[action] || []).forEach((c) => fake(I().codes, c)); };
  const unfake = () => { for (let k = undo.length - 1; k >= 0; k--) { const [o, c, v] = undo[k]; if (v === undefined) delete o[c]; else o[c] = v; } undo = []; };
  const worn = (id) => !!(P.armor && ['trinket', 'trinket2', 'trinket3'].some((k) => P.armor[k] === id));
  const bodyOf = () => String((P.look && P.look.shape) || 'round').split('.')[0];
  const opts = { sprintToggle: !!store('v4_sprintToggle', false), climbToggle: !!store('v4_climbToggle', false) };

  // ---------------- the trinket and rope ----------------
  const R = RW.register;
  if (R && !RW.ITEMS.v4_claws) {
    R.item({ id: 'v4_claws', name: 'Climbing Claws', kind: 'armor', slot: 'trinket', def: 0, stack: 1, icon: { s: 'ring', a: '#b8b0a8', b: '#5a544e' }, desc: 'Hold toward a wall in the air to cling to it and slide down very slowly. Jump to kick off.' });
    R.recipes([{ out: 'v4_claws', in: { iron_bar: 6, rope: 4 }, at: 'forge' }, { out: 'rope', n: 2, in: { v3root: 2 } }]);
  }

  // ---------------- roll ----------------
  const roll = (P.v4roll = { on: false, v: 0, dir: 1, ang: 0, off: 0, hit: new Map() });
  let lastDown = -9;
  const slopeAhead = (dir) => {   // small blocks of slope going down ahead of you
    // walk along the ground ahead (top solid small block of each column), counting slope pieces that go down your way
    const want = dir > 0 ? 2 : 1; let x = Math.floor((P.x + P.w / 2) / C), y = Math.floor((P.y + P.h + 1) / C), n = 0;
    for (let k = 0; k < 14; k++, x += dir) {
      let top = null; for (let dy = -2; dy <= 3; dy++) if (F.cellAt(x, y + dy) !== -1 && F.cellAt(x, y + dy - 1) === -1) { top = y + dy; break; }
      if (top == null) break; if (top < y) return n; y = top;
      if ((F.effShape ? F.effShape(x, y) : 0) === want) n++;
    }
    return n;
  };

  RW.v4move = { slopeAhead, opts, roll };   // for tests and later batches

  // ---------------- every frame ----------------
  let lastGround = -9, coyoteUsed = false, bufT = -9, sprintLatched = false, climbLatched = 0;
  const bUpd = P.update;
  P.update = function (dt) {
    if (P.dead || !RW.game || !RW.game.playing) return bUpd.apply(this, arguments);
    const t = now(), In = I(), free = !blocked();
    if (P.ground) { lastGround = t; coyoteUsed = false; }
    const jumpHit = free && (In.actHit('jump') || In.actHit('up'));
    // jump buffer and coyote time
    if (jumpHit && !P.ground) bufT = t;
    let fake = false;
    if (jumpHit && !P.ground && !coyoteUsed && t - lastGround < 0.1 && !P.water && !P.climbing && P.vy >= 0) { P.ground = true; fake = true; coyoteUsed = true; }
    if (P.ground && !jumpHit && t - bufT < 0.1 && !P.water) { press('jump'); bufT = -9; }
    // hold or toggle: sprint and climbing
    if (opts.sprintToggle && free) { if (In.actHit('sprint')) sprintLatched = !sprintLatched; if (sprintLatched) hold('sprint'); } else sprintLatched = false;
    if (opts.climbToggle && free && P.climbing) { if (In.actHit('up')) climbLatched = climbLatched === -1 ? 0 : -1; else if (In.actHit('down')) climbLatched = climbLatched === 1 ? 0 : 1; if (climbLatched) hold(climbLatched < 0 ? 'up' : 'down'); } else if (!P.climbing) climbLatched = 0;
    // roll: double-tap S on a long slope
    const dirHeld = free ? (In.act('right') ? 1 : 0) - (In.act('left') ? 1 : 0) : 0;
    if (free && In.actHit('down')) {
      if (!roll.on && t - lastDown < 0.3 && P.ground && P.species === 'rock') { const dir = dirHeld || P.face || 1; if (slopeAhead(dir) >= 4) { roll.on = true; roll.desc = 1; roll.dir = dir; roll.v = Math.max(Math.abs(P.vx), 140); roll.off = 0; RW.audio.sfx('swing'); } }
      lastDown = t;
    }
    const y0 = P.y; let r; try { r = bUpd.apply(this, arguments); } finally { unfake(); }
    if (fake && P.vy >= 0) P.ground = false;
    if (P.vy < -40) coyoteUsed = true;
    // quicker to get going underwater
    if (P.water && dirHeld && Math.abs(P.vx) < 60) P.vx += dirHeld * 520 * dt;
    // body shapes
    if (P.vy < -100 && t - lastGround < 0.05 && bodyOf() === 'egg' && !P.v4eggT) { P.vy *= 1.08; P.v4eggT = 0.3; }
    if (P.v4eggT) P.v4eggT = Math.max(0, P.v4eggT - dt);
    // the roll itself
    if (roll.on) {
      roll.desc = (roll.desc || 0) * Math.pow(0.02, dt) + (P.y - y0); const ahead = slopeAhead(roll.dir), down = roll.desc > 0.6;   // going down lately (steps make y jump)
      if (P.dead || P.water || P.climbing || (dirHeld && dirHeld !== roll.dir)) roll.on = false;
      else if (free && In.actHit('jump')) { roll.on = false; P.vy = -230; P.vx = roll.dir * roll.v; }
      else {
        roll.v = Math.min(430, roll.v + (down ? 260 : ahead ? -60 : -380) * dt); roll.off = ahead || down ? 0 : roll.off + dt;
        if (roll.v < 60 || roll.off > 0.4) roll.on = false;
        else { P.vx = roll.dir * roll.v; roll.ang += roll.dir * roll.v * dt / 7;
          E.enemies.forEach((e) => { if (e.dead || e.dummy || e.friendly || (roll.hit.get(e) || 0) > t || !E.overlap(P, e.hitbox ? e.hitbox() : e)) return; roll.hit.set(e, t + 0.5); E.damage(e, Math.round((6 + roll.v * 0.05) * P.dmgMul()), roll.dir, 8, false, '#d8c8a0'); RW.fx.shake(2, 0.1); }); }
      }
    }
    // climbing claws: cling and slide slowly; jump to kick off
    if (worn('v4_claws') && !P.ground && !P.water && !P.climbing && dirHeld) {
      const side = dirHeld > 0 ? P.x + P.w + 1 : P.x - 1, cx = Math.floor(side / C), rows = [P.y + 4, P.y + P.h / 2, P.y + P.h - 4].map((y) => Math.floor(y / C));
      if (rows.some((ry) => F.cellSolid(cx, ry))) {
        P.v4cling = true; if (P.vy > 16) P.vy = 16;
        if (free && In.actHit('jump')) { P.vy = -240; P.vx = -dirHeld * 190; P.v4cling = false; RW.audio.sfx('swing'); }
      } else P.v4cling = false;
    } else P.v4cling = false;
    return r;
  };
  // a round boulder runs a touch faster; a lumpy one mines a bit faster and rams harder
  if (P.spdMul) { const b = P.spdMul; P.spdMul = function () { return b.apply(this, arguments) * (F.on && bodyOf() === 'round' ? 1.04 : 1); }; }
  if (P.mineMul) { const b = P.mineMul; P.mineMul = function () { return b.apply(this, arguments) * (F.on && bodyOf() === 'lumpy' ? 1.1 : 1); }; }
  if (P.dmgMul) { const b = P.dmgMul; P.dmgMul = function () { return b.apply(this, arguments) * (F.on && bodyOf() === 'lumpy' && P.sprinting ? 1.15 : 1); }; }
  // the rolling rock spins
  { const bD = E.drawPlayer; E.drawPlayer = function (g, cam, p) {
    if (p !== P || !roll.on) return bD.apply(this, arguments);
    const cx = P.x + P.w / 2 - cam.x, cy = P.y + P.h / 2 - cam.y; g.save(); g.translate(cx, cy); g.rotate(roll.ang); g.translate(-cx, -cy);
    try { return bD.apply(this, arguments); } finally { g.restore(); } }; }

  // ---------------- doors open when you walk into them ----------------
  if (F.move) { const bm = F.move; F.move = function (o, dt, op) {
    if (o === P && roll.on) o.vx = roll.dir * roll.v;   // the rock's own steering would stop it otherwise
    if (o === P && o.vx && WD.fg) { const dir = Math.sign(o.vx), tx = Math.floor((dir > 0 ? o.x + o.w + 2 : o.x - 2) / TS), ty0 = Math.floor(o.y / TS), ty1 = Math.floor((o.y + o.h - 1) / TS);
      for (let ty = ty0; ty <= ty1; ty++) { const t = TL()[WD.get(tx, ty)]; if (t && t.door && t.solid && !t.locked && !t.lockedMsg && t.toggle && T()[t.toggle] != null) { WD.setTile(tx, ty, T()[t.toggle]); RW.audio.sfx('place'); } } }
    return bm.apply(this, arguments); }; }

  // ---------------- block swap and straight lines ----------------
  const placeItem = (h) => !!(h && h.kind === 'place' && h.place != null && T()[h.place] != null && F.isFine(T()[h.place]));
  const quick = (id) => { const t = TL()[id]; if (!t) return false; const hard = t.hard || 0, pw = P.power ? P.power() : 1; if (hard >= 99 || hard > pw) return false; const time = (t.time || 0.3) / (1 + (pw - Math.max(hard, 1)) * 0.45) / (P.mineMul ? P.mineMul() : 1) / 6; return time < 0.2; };
  let drag = null;
  const bPlace = P.tryPlace;
  P.tryPlace = function (tx, ty, item, reach) {
    if (!F.on || !placeItem(item) || !RW.mouseWorld) return bPlace.apply(this, arguments);
    if (!reach && !drag) return bPlace.apply(this, arguments);
    const mw = RW.mouseWorld, m = mw(), mc = [Math.floor(m.x / C), Math.floor(m.y / C)], holding = !!(I().codes.Mouse2 || I().mouse.r);
    let cells = [mc];
    if (holding) {
      if (!drag) drag = { a: mc, last: mc, axis: null };
      if (!drag.axis) { const dx = Math.abs(mc[0] - drag.a[0]), dy = Math.abs(mc[1] - drag.a[1]); if (dx >= 2 || dy >= 2) drag.axis = dx >= dy ? 'x' : 'y'; }
      const tgt = drag.axis === 'x' ? [mc[0], drag.a[1]] : drag.axis === 'y' ? [drag.a[0], mc[1]] : mc;
      cells = []; const n = Math.max(Math.abs(tgt[0] - drag.last[0]), Math.abs(tgt[1] - drag.last[1]));
      for (let k = n ? 1 : 0; k <= n; k++) cells.push([Math.round(drag.last[0] + (tgt[0] - drag.last[0]) * k / Math.max(1, n)), Math.round(drag.last[1] + (tgt[1] - drag.last[1]) * k / Math.max(1, n))]);
      drag.last = tgt;
    }
    let r;
    for (const c of cells.slice(0, 12)) {
      const cur = F.cellAt(c[0], c[1]), want = T()[item.place];
      const bx = Math.floor(c[0] / 3), by = Math.floor(c[1] / 3), pc = P.center(), near = Math.hypot(pc.x - (c[0] + 0.5) * C, pc.y - (c[1] + 0.5) * C) <= 5.2 * TS * (P.scale ? P.scale() : 1);
      if (!near) continue;
      const mine = RW.v2placed && RW.v2placed.has(by * WD.W + bx) && (TL()[cur] || {}).hard < 99;
      if (cur !== -1 && cur !== want && F.isFine(WD.get(bx, by)) && (mine || quick(cur))) F.mineCells([c]);   // swap: your own blocks, or ones you'd mine in under 0.2 s
      RW.mouseWorld = () => ({ x: (c[0] + 0.5) * C, y: (c[1] + 0.5) * C });
      try { r = bPlace.call(this, bx, by, item, true); } finally { RW.mouseWorld = mw; }
      if (!P.has || !P.has(item.id)) break;
    }
    return r;
  };
  { const bA = P.actions; P.actions = function () { const r = bA.apply(this, arguments); if (!I().codes.Mouse2 && !I().mouse.r) drag = null; return r; }; }

  // ---------------- tooltips: how fast a tool mines ----------------
  if (U && U.tipFor) { const bt = U.tipFor; U.tipFor = function (it) {
    const r = bt.apply(this, arguments);
    try { if (it && it.power && F.on) {   // runes set mining strength for rocks, so show what this hero really mines at
      const st = TL()[T().stone], rune = RW.v2runes && P.species === 'rock', pw = rune ? P.power() : it.power, time = (st.time || 0.3) / (1 + (pw - Math.max(st.hard || 1, 1)) * 0.45) / (P.mineMul ? P.mineMul() : 1) / 6;
      const el = document.createElement('div'); el.textContent = 'Mining speed: about ' + (1 / time).toFixed(1) + ' small blocks of stone a second' + (rune ? ' (from your rune)' : ''); document.getElementById('tooltip').append(el); } } catch (e) { /* tip still shows */ }
    return r; }; }

  // ---------------- settings: hold or toggle ----------------
  if (U && U.renderOpts) { const bo = U.renderOpts; U.renderOpts = function () {
    const r = bo.apply(this, arguments);
    try { const box = document.getElementById('optbody'); if (!box || box.querySelector('#v4holdopt')) return r;
      const h = document.createElement('div'); h.className = 'label opt-h'; h.textContent = 'Hold or toggle'; h.id = 'v4holdopt';
      const row = (label, key, k) => { const l = document.createElement('label'); l.className = 'opt-row'; const s = document.createElement('span'); s.textContent = label; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = opts[k];
        cb.onchange = () => { opts[k] = cb.checked; if (RW.store) RW.store.set(key, cb.checked); }; l.append(s, cb); return l; };
      box.append(h, row('Sprint: press once to keep running (toggle)', 'v4_sprintToggle', 'sprintToggle'), row('Climbing: press W or S once to keep climbing (toggle)', 'v4_climbToggle', 'climbToggle'));
    } catch (e) { /* settings still work */ }
    return r; }; }
})(window.RW);

// © 2026 Isaac Flake. All Rights Reserved.
// v3s59 (3.44 test branch): hammers, shapes, thin platforms (McKay 2026-12-02). Small-block worlds only, except hammers.
//  * Hammers (Stone Hammer, Bronze Warhammer, Emberstone Maul, Platinum Maul, Soulsteel Hammer) are no longer weapons,
//    everywhere: they hit like a fist. In small-block worlds, holding one, left click shapes the small block under the
//    mouse to the next shape, right click goes back one: whole, slopes (up-right, up-left, down-right, down-left), half
//    (bottom, top), quarter, three-quarter, rounded top, notched top. You walk on the floor shapes like slopes; water and
//    light fill the cut part.
//  * Platforms: wood and brick blocks make platforms by hand (1 block = 2 platforms; 2 platforms = 1 block). A platform is
//    one small block, one-way (jump up through it, stand on it, drop through with S). Hammered platforms become stairs.
//  * The rock ledges in the caves are thin now: one small block thick, 1-3 small blocks long, at any height in the old block.
//    Wooden platforms and walkway bridges are drawn one small block thick (they were only ever stood on at the top).
//  * Ladders and chains are one small block wide, and you climb them only when you touch that part.
//  * Saved as 'h<i>' (shapes of a block's 9 small blocks, 9 hex digits) and 'q<i>' (its platform small blocks) beside 't<i>'.
(function (RW) {
  'use strict';
  const WD = RW.world, E = RW.ent, P = RW.player, F = RW.v3fine, TS = RW.TILE, C = TS / 3, N = RW.net, A = RW.art;
  if (!WD || !E || !P || !F) return;
  const T = () => RW.T, TL = () => RW.TILES;
  const H = (a, b, s) => RW.hash2(a, b, s);
  let shapes = new Map(), plats = new Map();   // small block index -> shape code; -> { m: material tile, d: drop item }
  const key = (cx, cy) => cy * WD.W * 3 + cx;

  // ---------------- the shapes (u across, v down, 0..1 inside a small block) ----------------
  // 1 slope up-right, 2 slope up-left, 3 slope down-right, 4 slope down-left, 5 half (bottom), 6 half (top), 7 quarter,
  // 8 three-quarter, 9 rounded top, 10 notched top; 11 / 12 stairs (platforms only)
  const SOLID = [null, (u, v) => v >= 1 - u, (u, v) => v >= u, (u, v) => v <= 1 - u, (u, v) => v <= u, (u, v) => v >= 0.5, (u, v) => v < 0.5,
    (u, v) => v >= 0.75, (u, v) => v >= 0.25, (u, v) => v >= 0.7 * (2 * u - 1) * (2 * u - 1), (u, v) => !(v < 0.45 && u > 0.33 && u < 0.67)];
  const FLOOR = new Set([1, 2, 5, 7, 8, 9, 10]);   // stood on by their top surface; the others are solid
  const BLOCK_CYCLE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], PLAT_CYCLE = [0, 11, 12];
  F.shapeSolid = (s, u, v) => !SOLID[s] || SOLID[s](u, v);
  // platforms: one small block thick; stairs are two steps rising right (11) or left (12)
  F.platSolid = (s, u, v) => (s === 11 ? v >= (u < 0.5 ? 0.5 : 0) : s === 12 ? v >= (u < 0.5 ? 0 : 0.5) : true);
  F.shapeAt = (cx, cy) => shapes.get(key(cx, cy)) || 0;
  F.platAt = (cx, cy) => plats.get(key(cx, cy)) || null;
  // McKay: every step of one small block is a slope you walk up smoothly (natural rock: open above and on one side)
  const op = (x, y) => F.cellAt(x, y) === -1;
  const autoSlope = (cx, cy) => { const id = F.cellAt(cx, cy); if (id === -1 || !F.isNat(id) || !op(cx, cy - 1) || op(cx, cy + 1)) return 0; const lf = op(cx - 1, cy), rt = op(cx + 1, cy); return lf === rt ? 0 : lf ? 1 : 2; };
  const effShape = (cx, cy) => shapes.get(key(cx, cy)) || autoSlope(cx, cy);
  F.effShape = effShape;
  F.floorShape = (cx, cy) => { const s = effShape(cx, cy); return !!s && FLOOR.has(s) && F.cellAt(cx, cy) !== -1; };
  // the top of a shape at u (0 top of the small block .. 1 bottom), by sampling
  const topOf = (fn, u) => { for (let k = 0; k <= 12; k++) { const v = k / 12; if (fn(u, Math.min(0.999, v + 0.02))) return v; } return 1; };
  F.cellChanged = (cx, cy) => { const k = key(cx, cy); if (shapes.has(k) || plats.has(k)) { shapes.delete(k); plats.delete(k); queue(Math.floor(cy / 3) * WD.W + Math.floor(cx / 3)); } };

  // ---------------- standing on shapes and platforms ----------------
  F.surfaceFix = function (o, opts, res, feetBefore) {
    const feet = o.y + o.h, drop = !!(opts && opts.drop), grounded = !!(opts && opts.grounded), c0 = Math.floor(o.x / C), c1 = Math.floor((o.x + o.w - 0.01) / C);
    const r0 = Math.floor((Math.min(feet, feetBefore) - C) / C), r1 = Math.floor((feet + 1) / C);
    let best = null;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const k = key(c, r), pl = plats.get(k), sh = pl ? (shapes.get(k) || 0) : effShape(c, r);
      const floorS = sh && FLOOR.has(sh) && F.cellAt(c, r) !== -1; if (!floorS && !pl) continue;
      const x0 = Math.max(o.x, c * C), x1 = Math.min(o.x + o.w, (c + 1) * C); if (x1 <= x0) continue;
      let top = 1; for (let q = 0; q < 3; q++) { const u = ((x0 + (x1 - x0) * (q + 0.5) / 3) - c * C) / C; top = Math.min(top, pl ? (sh === 11 ? (u < 0.5 ? 0.5 : 0) : sh === 12 ? (u < 0.5 ? 0 : 0.5) : 0) : topOf(SOLID[sh], u)); }
      const sy = r * C + top * C;
      if (pl) { if (drop || o.vy < 0 || feetBefore > sy + 1.5) continue; if (feet < sy - (grounded ? 3 : 0.01)) continue; }
      else { if (o.vy < 0 && !grounded) continue; if (feet <= sy - (grounded ? 3 : 0.01) || feet > (r + 1) * C + 1.5) continue; }
      if (best == null || sy < best) best = sy;
    }
    if (best != null) { o.y = best - o.h; if (o.vy > 0) o.vy = 0; res.ground = true; }
  };

  // ---------------- saving ----------------
  function packTile(i) {
    const tx = i % WD.W, ty = (i / WD.W) | 0; let h = '', q = [];
    for (let b = 0; b < 9; b++) { const k = key(tx * 3 + b % 3, ty * 3 + ((b / 3) | 0)); h += (shapes.get(k) || 0).toString(16); const p = plats.get(k); q.push(p ? p.m + ':' + p.d : ''); }
    return { h, q: q.join('.') };
  }
  function queue(i) {
    if (!N || !N.pending || !N.chunkOf) return; const d = (N.pending[N.chunkOf(i)] = N.pending[N.chunkOf(i)] || {}); const v = packTile(i); d['h' + i] = v.h; d['q' + i] = v.q;
    F.dirty(i % WD.W, (i / WD.W) | 0); if (RW.game && RW.game.saveSoon) RW.game.saveSoon();
  }
  if (N && N.applyDoc) { const bd = N.applyDoc; N.applyDoc = function (fields) {
    const r = bd.apply(this, arguments);
    if (F.on && fields) for (const k in fields) {
      if (k[0] !== 'h' && k[0] !== 'q') continue; const i = +k.slice(1); if (!(i >= 0 && i < WD.W * WD.H)) continue; const tx = i % WD.W, ty = (i / WD.W) | 0, v = String(fields[k] || '');
      if (k[0] === 'h') for (let b = 0; b < 9; b++) { const kk = key(tx * 3 + b % 3, ty * 3 + ((b / 3) | 0)), s = parseInt(v[b] || '0', 16) || 0; if (s) shapes.set(kk, s); else shapes.delete(kk); }
      else { const parts = v.split('.'); for (let b = 0; b < 9; b++) { const kk = key(tx * 3 + b % 3, ty * 3 + ((b / 3) | 0)), p = parts[b]; if (p) { const [m, d] = p.split(':'); if (RW.TILES[+m]) plats.set(kk, { m: +m, d }); } else plats.delete(kk); } }
      F.dirty(tx, ty);
    }
    return r; }; }

  // ---------------- new worlds: thin rock ledges ----------------
  const def = RW.WORLDS && RW.WORLDS.rock;
  let pend = null;
  const rockAt = (x, y) => { const L = RW.v3ringsLib; if (L && L.on && y >= L.CUT) { try { const r = L.regionAt(x, y), k = r && L.ROCK[r.j]; if (k != null) return typeof k === 'number' ? k : T()[k]; } catch (e) { /* stone */ } } return T().stone; };
  if (def && def.generate) { const g0 = def.generate; def.generate = function () {
    const out = g0.apply(this, arguments); pend = null;
    try { if (RW.v3fineOn && RW.v3fineOn()) {
      const W = out.W, fg = out.fg, TLL = TL(), pl = new Map(), AIR = T().air;
      const isLedge = (id) => { const t = TLL[id]; return !!(t && t.platform && t.decor === 'v3' && /^v3plat_/.test(t.key || '')); };
      for (let y = 1; y < out.H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (!isLedge(fg[y * W + x]) || isLedge(fg[y * W + x - 1])) continue;
        let n = 0; while (isLedge(fg[y * W + x + n])) n++;
        const id0 = fg[y * W + x], drop = TLL[id0].drop, len = 1 + Math.floor(H(x, y, 5901) * 3), row = Math.floor(H(x, y, 5902) * 3), span = n * 3 - len, st = Math.floor(H(x, y, 5903) * (span + 1));
        const m = rockAt(x, y);
        for (let k = 0; k < n; k++) fg[y * W + x + k] = AIR;
        for (let k = 0; k < len; k++) pl.set((y * 3 + row) * W * 3 + x * 3 + st + k, { m, d: drop });
      }
      pend = { fg, pl };
    } } catch (e) { console.warn('v3s59 ledges', e); pend = null; }
    return out; }; }
  { const bi = WD.init; WD.init = function () { const r = bi.apply(this, arguments); shapes = new Map(); plats = new Map(); if (pend && pend.fg === WD.fg && F.on) plats = pend.pl; pend = null; return r; }; }

  // ---------------- hammers ----------------
  const HAMMERS = Object.keys(RW.ITEMS).filter((id) => { const it = RW.ITEMS[id]; return it && it.icon && it.icon.s === 'hammer'; });
  HAMMERS.forEach((id) => { const it = RW.ITEMS[id]; it.dmg = 3; it.knock = 2; it.fx = null; it.v3hammer = true; it.desc = 'A building hammer, not a weapon. In small-block worlds: left click shapes a small block (slopes, halves, quarters, rounded, notched), right click goes back a shape. Hammer a platform for stairs.'; });
  const isHammer = (h) => !!(h && RW.ITEMS[h.id] && RW.ITEMS[h.id].v3hammer);
  function shapeHit(dir) {
    const m = RW.mouseWorld(), pc = P.center(); if (RW.dist(pc.x, pc.y, m.x, m.y) > 5.2 * TS * P.scale()) return;
    const cx = Math.floor(m.x / C), cy = Math.floor(m.y / C), k = key(cx, cy), id = F.cellAt(cx, cy), pl = plats.get(k);
    let cyc = null; if (pl) cyc = PLAT_CYCLE; else if (id !== -1 && F.isFine(WD.get(Math.floor(cx / 3), Math.floor(cy / 3)))) cyc = BLOCK_CYCLE; if (!cyc) return;
    const cur = cyc.indexOf(shapes.get(k) || 0), nx = cyc[(Math.max(0, cur) + dir + cyc.length) % cyc.length];
    if (nx) shapes.set(k, nx); else shapes.delete(k);
    queue(Math.floor(cy / 3) * WD.W + Math.floor(cx / 3)); if (F.onChange) F.onChange(Math.floor(cx / 3), Math.floor(cy / 3));
    RW.audio.sfx('mine'); RW.fx.debris((cx + 0.5) * C, (cy + 0.5) * C, ['#cfc8b8', '#8a8478'], 2);
  }

  // ---------------- platforms: items, recipes, placing, mining ----------------
  const R = RW.register, PITEM = {};
  (TL() || []).forEach((t, tid) => {
    if (!t || !t.solid || !(t.tex === 'plank' || t.tex === 'brick') || /seal|waystone/.test(t.key)) return;
    const blockItem = Object.keys(RW.ITEMS).find((iid) => RW.ITEMS[iid].kind === 'place' && RW.ITEMS[iid].place === t.key); if (!blockItem) return;
    const pid = 'v3pf_' + t.key; if (RW.ITEMS[pid]) return;
    const bi = RW.ITEMS[blockItem];
    R.item({ id: pid, name: (t.name || bi.name) + ' Platform', kind: 'place', v3platOf: tid, stack: 999, icon: { s: 'slab', a: (t.colors && t.colors[0]) || '#8a6a4a', b: (t.colors && t.colors[2]) || '#5a4430' }, desc: 'One small block you can jump up through and stand on; drop through with S. Hammer it for stairs.' });
    R.recipes([{ out: pid, n: 2, in: { [blockItem]: 1 } }, { out: blockItem, n: 1, in: { [pid]: 2 } }]);
    PITEM[tid] = pid;
  });
  const bPlace = P.tryPlace;
  P.tryPlace = function (tx, ty, item, reach) {
    const it = item && RW.ITEMS[item.id], ledge = it && it.place && /^v3plat_/.test(it.place);
    if (!F.on || !it || !(it.v3platOf != null || ledge)) return bPlace.apply(this, arguments);
    if (!reach) return;
    const m = RW.mouseWorld(), cx = Math.floor(m.x / C), cy = Math.floor(m.y / C), k = key(cx, cy), x = Math.floor(cx / 3), y = Math.floor(cy / 3);
    if (!WD.inb(x, y) || F.cellAt(cx, cy) !== -1 || plats.has(k)) return;
    const cur = TL()[WD.get(x, y)]; if (cur && !cur.solid && cur.key !== 'air' && cur.key !== 'water' && !cur.soft) return;
    const near = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => F.cellAt(cx + dx, cy + dy) !== -1 || plats.has(key(cx + dx, cy + dy))) || WD.getBg(x, y);
    if (!near) { RW.ui.toast('Place it next to something.'); return; }
    plats.set(k, { m: ledge ? rockAt(x, y) : it.v3platOf, d: item.id }); queue(y * WD.W + x);
    P.remove(item.id, 1); RW.audio.sfx('place');
  };
  // left click on a platform small block (nothing solid there) knocks it out
  let pm = null;
  function minePlat(dt) {
    const m = RW.mouseWorld(), cx = Math.floor(m.x / C), cy = Math.floor(m.y / C), k = key(cx, cy), pl = plats.get(k), pc = P.center();
    if (!pl || RW.dist(pc.x, pc.y, m.x, m.y) > 5.2 * TS * P.scale()) { pm = null; return false; }
    if (!pm || pm.k !== k) pm = { k, p: 0 }; pm.p += dt / 0.12;
    if (pm.p >= 1) { plats.delete(k); shapes.delete(k); queue(Math.floor(cy / 3) * WD.W + Math.floor(cx / 3)); E.dropItem(pl.d, 1, (cx + 0.5) * C, (cy + 0.5) * C); RW.audio.sfx('break'); pm = null; }
    return true;
  }

  // ---------------- input: hammers and platform mining (outermost P.actions) ----------------
  const bAct = P.actions;
  P.actions = function (dt) {
    if (!F.on || !RW.game || !RW.game.playing || P.dead || (RW.ui.blocking && RW.ui.blocking())) return bAct.apply(this, arguments);
    const I = RW.input, h = P.held();
    if (isHammer(h)) {
      const L0 = I.actHit('attack'), R0 = I.codesHit.Mouse2;
      if (L0) { shapeHit(1); if (P.swingT <= 0 && P.startSwing) P.startSwing(); }
      if (R0) shapeHit(-1);
      // the rest of the controls, without the mouse buttons (a hammer neither mines nor casts here)
      const sv = { c0: I.codes.Mouse0, c2: I.codes.Mouse2, h0: I.codesHit.Mouse0, h2: I.codesHit.Mouse2 };
      I.codes.Mouse0 = I.codes.Mouse2 = I.codesHit.Mouse0 = I.codesHit.Mouse2 = false;
      try { return bAct.apply(this, arguments); } finally { I.codes.Mouse0 = sv.c0; I.codes.Mouse2 = sv.c2; I.codesHit.Mouse0 = sv.h0; I.codesHit.Mouse2 = sv.h2; }
    }
    if (I.act('attack') && minePlat(dt || 1 / 60)) { if (P.swingT <= 0 && P.startSwing) P.startSwing(); return; }
    return bAct.apply(this, arguments);
  };

  // ---------------- thin wooden platforms and bridges, narrow ladders and chains ----------------
  const off = document.createElement('canvas'); off.width = 16; off.height = 16; const og = off.getContext('2d');
  const bDecor = A.drawDecor;
  A.drawDecor = function (g, t, sx, sy) {
    if (!F.on || !t) return bDecor.apply(this, arguments);
    const d = t.decor;
    if (d === 'woodplat' || d === 'walkway' || d === 'ropebridge') {   // one small block thick (the top)
      g.save(); g.beginPath(); g.rect(sx - 2, sy - 8, TS + 4, Math.round(C) + 8); g.clip(); try { return bDecor.apply(this, arguments); } finally { g.restore(); }
    }
    if (d === 'ladder' || d === 'chain') {   // one small block wide (the middle)
      const a = Array.prototype.slice.call(arguments); og.clearRect(0, 0, 16, 16); a[0] = og; a[2] = 0; a[3] = 0;
      try { bDecor.apply(this, a); } catch (e) { return bDecor.apply(this, arguments); }
      const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
      if (d === 'ladder') g.drawImage(off, 0, 0, 16, 16, sx + 5, sy, 6, 16); else g.drawImage(off, 5, 0, 6, 16, sx + 5, sy, 6, 16);
      g.imageSmoothingEnabled = sm; return;
    }
    return bDecor.apply(this, arguments);
  };
  // climb only when you touch the thin middle of a ladder or chain
  const bUpd = P.update;
  P.update = function () {
    if (!F.on) return bUpd.apply(this, arguments);
    const bt = WD.tile;
    WD.tile = function (x, y) { const t = bt.apply(this, arguments); if (t && t.climb) { const m0 = x * TS + TS / 3, m1 = x * TS + 2 * TS / 3; if (P.x + P.w <= m0 || P.x >= m1) return TL()[T().air]; } return t; };
    try { return bUpd.apply(this, arguments); } finally { WD.tile = bt; }
  };
  F.shapes = () => shapes; F.plats = () => plats;
})(window.RW);

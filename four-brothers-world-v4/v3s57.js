// © 2026 Isaac Flake. All Rights Reserved.
// v3s57 (3.44 test branch): small blocks (McKay 2026-12-02). In new worlds every block is split 3 x 3 into small blocks
// (about 5-6 pixels each). The world keeps its old grid underneath (bosses, lairs, towns, the map and saves still work in
// whole blocks); each block also has a mask of which of its 9 small blocks are there, and can hold two materials (an ore
// and the stone around it, or two blocks you placed). Everything that isn't a block (chests, doors, torches, plants,
// chains, seals) stays its old size.
//  * World: natural rock that faces open space loses a few small blocks along its edges, so caves are ragged and rounded.
//    Ore blocks become stone with 1-3 small blocks of ore (smaller veins). Nothing is roughened next to plants, chains and
//    other objects, or in towns, lairs and ruins.
//  * Moving: you and every creature collide with the small blocks; you walk up 1-3 small blocks without jumping.
//  * Mining (by punching; runes make you stronger): one small block at a time, very fast. B: 3x3 small blocks; with the
//    tier 14 rune, 9x9. Each small block gives one item (one ore per small ore block; bars still cost 4).
//  * Placing: one small block per click.
//  * Drawing (Terraria-like): each small block has its own little pixel design (6 kinds), soft light and dark patches across
//    the rock, a dark outline with a light line on top where it faces open space, rounded corners, small slopes, and
//    different materials sprinkled into each other where they meet. Walls behind are small too.
//  * Saves and multiplayer: each changed block also stores its small-block mask ('s' and 'u' fields beside 't').
//  * Old worlds stay exactly as they were. A world knows by `v3_fine@w<id>` (tests: window.__v3fine).
(function (RW) {
  'use strict';
  const WD = RW.world, E = RW.ent, P = RW.player, TS = RW.TILE, C = TS / 3, N = RW.net, A = RW.art;
  if (!WD || !E || !P || !RW.TILES) return;
  const PF = 1 << 20, WET = 1 << 18, ALL = 0x1FF;
  const F = RW.v3fine = { on: false, internal: 0, C, texMode: 'mini' };   // McKay: each small block a tiny copy of V3's own stone picture
  const H = (a, b, s) => RW.hash2(a, b, s);
  const T = () => RW.T, TL = () => RW.TILES;

  // ---------------- which worlds ----------------
  RW.v3fineOn = () => {
    if (N && N.transport === 'p2p' && !N.isHost && RW.v3fineHost != null) return !!RW.v3fineHost;
    if (window.__v3fine || window.__v4) return true;   // V4: every world has small blocks
    const w = RW.v3slots && RW.v3slots.world; return !!(w && RW.store.get('v3_fine@w' + w, 0));
  };
  if (N && N.send) {
    const bs = N.send; N.send = function (m) { if (N.isHost && m && m.k === 'world' && m.w === 'rock') m.fine = RW.v3fineOn() ? 1 : 0; return bs.apply(this, arguments); };
    const br = N.recv; if (br) N.recv = function (m) { if (m && m.k === 'world' && m.w === 'rock' && m.to === N.pid && !N.isHost && m.fine != null) RW.v3fineHost = !!m.fine; return br.apply(this, arguments); };
  }

  // ---------------- which tiles split ----------------
  const NAT = { rough: 1, layer: 1, sand: 1, soil: 1, soil2: 1, pebble: 1, nodule: 1, spire: 1, ore: 1, facet: 1, bone: 1 };
  let fineK = null, natK = null;
  const kinds = () => {
    const L = TL(); if (fineK && fineK.length === L.length) return;
    fineK = new Uint8Array(L.length); natK = new Uint8Array(L.length);
    L.forEach((t, id) => {
      if (!t || !t.solid || t.decor || t.loot || t.storage || t.toggle || t.use || t.element || t.crop || t.tree || t.lockedMsg || t.platform || t.door || t.stair || t.fake) return;
      if ((t.hard || 0) >= 50 || /seal|anchor|waystone|waygate|chest/.test(t.key || '')) return;
      fineK[id] = 1; if (NAT[t.tex]) natK[id] = 1;
    });
  };
  F.isFine = (id) => { kinds(); return !!fineK[id]; };
  F.isNat = (id) => { kinds(); return !!natK[id]; };
  const fineTile = (tx, ty) => F.on && WD.inb(tx, ty) && F.isFine(WD.fg[ty * WD.W + tx]);

  // ---------------- the small blocks ----------------
  // material at a small block: a tile id, or -1 for open
  function cellAt(cx, cy) {
    const tx = Math.floor(cx / 3), ty = Math.floor(cy / 3);
    if (tx < 0 || ty < 0 || tx >= WD.W || ty >= WD.H) return T().bedrock;
    const i = ty * WD.W + tx, id = WD.fg[i], t = TL()[id];
    if (!t || !t.solid) return -1;
    const s = WD.sub[i]; if (!(s & PF)) return jit(cx, cy, id);
    const b = (cy - ty * 3) * 3 + (cx - tx * 3);
    if (!((s >> b) & 1)) return -1;
    return (s >> (9 + b)) & 1 ? WD.sub2[i] : jit(cx, cy, id);
  }
  // McKay: patches of other stone are blobby at small-block size, not old 3x3 squares: near where two natural materials
  // meet, each small block takes the material a little way off (a wobble of up to 2 small blocks)
  function jit(cx, cy, id) {
    if (!natK || !natK[id] || TL()[id].tex === 'ore') return id;
    const ox = Math.round((H(cx >> 2, cy >> 2, 5711) - 0.5) * 3 + (H(cx, cy, 5712) - 0.5) * 1.6), oy = Math.round((H(cx >> 2, cy >> 2, 5713) - 0.5) * 3 + (H(cx, cy, 5714) - 0.5) * 1.6);
    if (!ox && !oy) return id;
    const nx = Math.floor((cx + ox) / 3), ny = Math.floor((cy + oy) / 3); if (nx < 0 || ny < 0 || nx >= WD.W || ny >= WD.H) return id;
    const n = WD.fg[ny * WD.W + nx]; if (n === id || !natK[n] || TL()[n].tex === 'ore' || ((WD.sub[ny * WD.W + nx] >> 9) & ALL)) return id;
    return n;
  }
  F.cellAt = cellAt;
  F.cellSolid = (cx, cy) => cellAt(cx, cy) !== -1;
  F.count = (i) => { const s = WD.sub[i]; if (!(s & PF)) return 9; let n = 0; for (let b = 0; b < 9; b++) n += (s >> b) & 1; return n; };
  F.oreCells = (tx, ty) => { const i = ty * WD.W + tx, s = WD.sub[i], out = []; for (let b = 0; b < 9; b++) { const on = !(s & PF) || ((s >> b) & 1); if (on && !(s & PF && (s >> (9 + b)) & 1)) out.push(b); } return out; };

  // ---------------- dirty chunks (drawing) ----------------
  const CT = 8, CW = CT * TS; const chunks = new Map();
  const dirtyAround = (tx, ty) => { if (F.onDirty) F.onDirty(tx, ty); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = Math.floor((tx + dx) / CT) + ',' + Math.floor((ty + dy) / CT); const c = chunks.get(k); if (c) c.ok = false; } };
  F.dirty = dirtyAround;
  const changed = (tx, ty) => { dirtyAround(tx, ty); if (F.onChange) try { F.onChange(tx, ty); } catch (e) { /* water only */ } };

  // ---------------- saving / sending a block's small-block mask ----------------
  function queue(i) {
    if (!N || !N.pending || !N.chunkOf) return;
    const id = N.chunkOf(i); const d = (N.pending[id] = N.pending[id] || {});
    d['s' + i] = WD.sub[i]; d['u' + i] = WD.sub2[i];
    if (RW.game && RW.game.saveSoon) RW.game.saveSoon();
  }
  function setSub(i, s, s2) {
    // tidy: a mask with all 9 of the main material is just a whole block
    if ((s & PF) && (s & ALL) === ALL && !((s >> 9) & ALL)) s = 0;
    if ((s & PF) && !((s >> 9) & ALL)) s2 = 0;
    WD.sub[i] = s; WD.sub2[i] = s2 || 0; queue(i);
    changed(i % WD.W, (i / WD.W) | 0);
  }
  F.setSub = setSub;
  if (N && N.applyDoc) {
    const bd = N.applyDoc; N.applyDoc = function (fields) {
      const r = bd.apply(this, arguments);
      if (F.on && WD.sub && fields) for (const k in fields) {
        if (k[0] !== 's') continue; const i = +k.slice(1); if (!(i >= 0 && i < WD.sub.length)) continue;
        WD.sub[i] = fields[k] >>> 0; const u = fields['u' + i]; WD.sub2[i] = u > 0 && RW.TILES[u] ? u : 0;
        changed(i % WD.W, (i / WD.W) | 0);
      }
      return r;
    };
  }
  // any whole-block change made the old way makes that block whole again
  { const bs = WD.setTile; WD.setTile = function (x, y, t) {
    const r = bs.apply(this, arguments);
    if (F.on && WD.inb(x, y)) { const i = y * WD.W + x; if (!F.internal && WD.sub[i]) { WD.sub[i] = 0; WD.sub2[i] = 0; queue(i); } changed(x, y); }
    return r; }; }
  { const ba = WD.applyRemote; WD.applyRemote = function (i) {
    const r = ba.apply(this, arguments);
    if (F.on && i >= 0 && i < WD.sub.length) { WD.sub[i] = 0; WD.sub2[i] = 0; changed(i % WD.W, (i / WD.W) | 0); }
    return r; }; }
  ['setBg', 'setFg', 'set'].forEach((k) => { if (typeof WD[k] === 'function') { const b = WD[k]; WD[k] = function (x, y) { const r = b.apply(this, arguments); if (F.on && typeof x === 'number' && typeof y === 'number') dirtyAround(x, y); return r; }; } });

  // ---------------- making a new world: ragged edges and small ore ----------------
  const vn = (x, y, s) => { const x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0, a = H(x0, y0, s), b = H(x0 + 1, y0, s), c = H(x0, y0 + 1, s), d = H(x0 + 1, y0 + 1, s), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
  F.vn = vn;
  function roughen(out) {
    kinds();
    const W = out.W, Hh = out.H, fg = out.fg, TLL = TL(), TT = T(), m = out.meta || {};
    const sub = new Uint32Array(W * Hh), sub2 = new Uint16Array(W * Hh);
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= Hh ? TT.bedrock : fg[y * W + x]);
    const sol = (x, y) => (TLL[at(x, y)].solid ? 1 : 0);
    const open = (id) => id === TT.air || id === TT.water;
    const lairs = m.v3lairs || [], structs = m.v3structs || [], towns = (m.caverns || []).filter((c) => c.kind === 'village' || c.kind === 'town');
    const busy = (x, y) => lairs.some((l) => ((x - l.x) / (l.rx + 4)) ** 2 + ((y - l.y) / (l.ry + 4)) ** 2 < 1)
      || towns.some((c) => Math.abs(x - c.cx) < (c.rx || 60) + 4 && Math.abs(y - c.cy) < (c.ry || 40) + 4)
      || structs.some((s) => x >= (s.x0 != null ? s.x0 : s.x - 12) - 2 && x <= (s.x1 != null ? s.x1 : s.x + 12) + 2 && y >= (s.y0 != null ? s.y0 : s.y - 8) - 2 && y <= (s.y1 != null ? s.y1 : s.y + 8) + 2);
    const L = RW.v3ringsLib;
    const hostOf = (x, y, id) => {
      if (L && L.on && y >= L.CUT) { try { const r = L.regionAt(x, y), k = r && L.ROCK[r.j]; if (k != null) return typeof k === 'number' ? k : TT[k]; } catch (e) { /* below */ } }
      const cnt = {}; let best = null, bn = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = at(x + dx, y + dy); if (!natK[j] || TLL[j].tex === 'ore') continue; cnt[j] = (cnt[j] || 0) + 1; if (cnt[j] > bn) { bn = cnt[j]; best = j; } }
      return best != null ? best : (TT.stone != null ? TT.stone : id);
    };
    const objK = new Uint8Array(TLL.length); TLL.forEach((q, k) => { objK[k] = q && ((q.solid && !fineK[k]) || q.platform || q.climb || q.storage || q.loot || q.door || q.toggle || q.use || q.station) ? 1 : 0; });
    let nR = 0, nO = 0, nA = 0;
    // McKay: the terrain itself made of small blocks, not of the old 3x3 groups: a smooth solidity field (the blocks blurred
    // twice, mixed with the plain blocks so thin walls survive) is read at every small block, so cave walls run on smooth
    // small-block diagonals and inside corners fill in
    const sol0 = new Uint8Array(W * Hh); for (let i = 0; i < W * Hh; i++) sol0[i] = TLL[fg[i]].solid ? 1 : 0;
    const blur = (src) => { const o = new Float32Array(W * Hh); for (let y = 1; y < Hh - 1; y++) for (let x = 1; x < W - 1; x++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += src[(y + dy) * W + x + dx]; o[y * W + x] = t / 9; } return o; };
    const B2 = blur(blur(blur(sol0)));   // three passes: corners round off over several small blocks
    const S0 = (x, y) => (x < 0 || y < 0 || x >= W || y >= Hh ? 1 : sol0[y * W + x]), B = (x, y) => (x < 0 || y < 0 || x >= W || y >= Hh ? 1 : B2[y * W + x]);
    const bil = (f, cx, cy) => { const fx = (cx + 0.5) / 3 - 0.5, fy = (cy + 0.5) / 3 - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0; return f(x0, y0) * (1 - u) * (1 - v) + f(x0 + 1, y0) * u * (1 - v) + f(x0, y0 + 1) * (1 - u) * v + f(x0 + 1, y0 + 1) * u * v; };
    const field = (cx, cy) => 0.7 * bil(B, cx, cy) + 0.3 * bil(S0, cx, cy);
    const noise = (cx, cy) => (H(cx, cy, 77) - 0.5) * 0.24 + (vn(cx / 4, cy / 4, 79) - 0.5) * 0.3;
    for (let y = 1; y < Hh - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, id = fg[i]; if (!fineK[id]) continue;
      const t = TLL[id];
      let mask = ALL, wet = 0;
      if (natK[id]) {
        let openN = 0, hold = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const j = at(x + dx, y + dy); if (open(j)) { openN++; if (j === TT.water && (!dx || !dy)) wet = 1; }
          else if ((!dx || !dy) && (!TLL[j].solid || !fineK[j])) { const big = objK[j]; hold |= dy < 0 ? (big ? 0x7 : 0x12) : dy > 0 ? (big ? 0x1C0 : 0x90) : dx < 0 ? (big ? 0x49 : 0x18) : (big ? 0x124 : 0x30); } }   // a plant: keep the middle small blocks it grows from; a chest, door or chain: the whole side
        if (openN && !busy(x, y)) {
          // smooth solidity from the neighbouring blocks' centres, plus noise: removes small blocks from edges, rounds corners
          mask = 0;
          // thin walls and pillars keep their middle (so nothing breaks through)
          if (!S0(x - 1, y) && !S0(x + 1, y)) hold |= 0x92; if (!S0(x, y - 1) && !S0(x, y + 1)) hold |= 0x38;
          for (let b = 0; b < 9; b++) {
            const k = b % 3, l = (b / 3) | 0, cx = x * 3 + k, cy = y * 3 + l;
            const floorTop = l === 0 && !S0(x, y - 1) && S0(x, y + 1) && S0(x - 1, y) && S0(x + 1, y) && !S0(x - 1, y - 1) && !S0(x + 1, y - 1);   // McKay: flat floors stay flat; steps (where the floor changes height) turn into small steps
            const keep = ((hold >> b) & 1) || field(cx, cy) + (floorTop ? 0.12 : 0) + noise(cx, cy) > 0.5;
            if (keep) mask |= 1 << b;
          }
          if (!mask) { fg[i] = wet ? TT.water : TT.air; continue; }
          if (mask !== ALL) nR++;
        }
      }
      if (t.tex === 'ore') {
        // smaller veins: 1-3 small blocks of ore in the stone around it
        const host = hostOf(x, y, id), h = H(x, y, 4401), n = 1 + (h < 0.55 ? 1 : 0) + (h < 0.15 ? 1 : 0);
        let ore = 1 << Math.floor(H(x, y, 4402) * 9);
        for (let k = 1; k < n; k++) { const cand = []; for (let b = 0; b < 9; b++) if (!((ore >> b) & 1)) { const bx = b % 3, by = (b / 3) | 0; for (let c = 0; c < 9; c++) if ((ore >> c) & 1 && Math.abs((c % 3) - bx) + Math.abs(((c / 3) | 0) - by) === 1) { cand.push(b); break; } } if (cand.length) ore |= 1 << cand[Math.floor(H(x, y, 4403 + k) * cand.length)]; }
        ore &= mask;
        if (!ore || host === id) { fg[i] = host; if (mask !== ALL) { sub[i] = PF | mask | (wet ? WET : 0); } continue; }
        sub[i] = PF | mask | (((mask & ~ore) & ALL) << 9) | (wet ? WET : 0); sub2[i] = host; nO++;
        continue;
      }
      if (mask !== ALL) sub[i] = PF | mask | (wet ? WET : 0);
    }
    // inside corners and the foot of walls fill in with small blocks of the rock beside them (never in a gap less than 3
    // blocks across, so no tunnel gets narrower; not in towns, lairs or ruins, not next to plants or objects)
    const runV = (x, y) => { let n = 1; for (let k = 1; k < 3 && !S0(x, y - k); k++) n++; for (let k = 1; k < 3 && !S0(x, y + k); k++) n++; return n; };
    const runH = (x, y) => { let n = 1; for (let k = 1; k < 3 && !S0(x - k, y); k++) n++; for (let k = 1; k < 3 && !S0(x + k, y); k++) n++; return n; };
    for (let y = 2; y < Hh - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = y * W + x, id0 = fg[i]; if (sol0[i] || !(id0 === TT.air || id0 === TT.water)) continue;
      let natN = null, obj = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const j = fg[(y + dy) * W + x + dx]; if (natK[j] && TLL[j].tex !== 'ore') { if (!natN || (!dx || !dy)) natN = natN && (dx && dy) ? natN : j; } else if (j !== TT.air && j !== TT.water && objK[j]) obj = true; }
      if (!natN || obj || runV(x, y) < 3 || runH(x, y) < 3 || busy(x, y)) continue;
      let mask = 0;
      for (let b = 0; b < 9; b++) { const cx = x * 3 + b % 3, cy = y * 3 + ((b / 3) | 0); if (field(cx, cy) + noise(cx, cy) * 0.5 > 0.56) mask |= 1 << b; }
      if (!mask) continue;
      fg[i] = natN; sub[i] = PF | mask | (id0 === TT.water ? WET : 0); nA++;
    }
    m.v3fineN = nR; m.v3fineOre = nO; m.v3fineAdd = nA;
    return { sub, sub2, fg };
  }
  const def = RW.WORLDS && RW.WORLDS.rock;
  if (def && def.generate) {
    const g0 = def.generate; def.generate = function () {
      const out = g0.apply(this, arguments);
      F.pend = null;
      try { if (RW.v3fineOn()) { if (F.preRoughen) try { F.preRoughen(out); } catch (e) { console.warn('v3s61 caves', e); } F.pend = roughen(out); } } catch (e) { console.warn('v3s57 roughen', e); F.pend = null; }
      return out;
    };
  }
  { const bi = WD.init; WD.init = function () {
    const r = bi.apply(this, arguments);
    const p = F.pend; F.pend = null; chunks.clear();
    if (p && WD.def && WD.def.id === 'rock' && p.fg === WD.fg) { WD.sub = p.sub; WD.sub2 = p.sub2; F.on = true; }
    else { WD.sub = null; WD.sub2 = null; F.on = false; }
    return r; }; }

  // the old-grid view of a part-filled block: solid when 5 or more of its small blocks are there
  { const bs = WD.solid; WD.solid = function (x, y) {
    const r = bs.apply(this, arguments);
    if (!r || !F.on || !WD.inb(x, y)) return r;
    const s = WD.sub[y * WD.W + x]; if (!(s & PF)) return r;
    return F.count(y * WD.W + x) >= 5; }; }
  // light passes through part-filled blocks that are mostly open
  if (WD.computeLight) { const bl = WD.computeLight; WD.computeLight = function (tx0, ty0, tw, th) {
    if (!F.on) return bl.apply(this, arguments);
    const sw = [], W = WD.W, fg = WD.fg, AIR = T().air, WATER = T().water, pad = 15;
    for (let y = Math.max(0, ty0 - pad); y < Math.min(WD.H, ty0 + th + pad); y++) for (let x = Math.max(0, tx0 - pad); x < Math.min(W, tx0 + tw + pad); x++) {
      const i = y * W + x, s = WD.sub[i]; if (!(s & PF) || F.count(i) >= 5) continue; sw.push(i, fg[i]); fg[i] = s & WET ? WATER : AIR;
    }
    try { return bl.apply(this, arguments); } finally { for (let k = 0; k < sw.length; k += 2) fg[sw[k]] = sw[k + 1]; }
  }; }


  // swimming in the water-filled part of a broken block
  { const bw = WD.isWaterAt; WD.isWaterAt = function (px, py) {
    if (bw.apply(this, arguments)) return true;
    if (!F.on) return false; const tx = Math.floor(px / TS), ty = Math.floor(py / TS); if (!WD.inb(tx, ty)) return false;
    const s = WD.sub[ty * WD.W + tx]; return !!((s & PF) && (s & WET)) && cellAt(Math.floor(px / C), Math.floor(py / C)) === -1; }; }

  // ---------------- moving: collide with small blocks ----------------
  F.move = function (o, dt, opts) {
    const res = { ground: false, wallL: false, wallR: false, ceil: false };
    const S = (cx, cy) => cellAt(cx, cy) !== -1 && !(F.floorShape && F.floorShape(cx, cy));   // (v3s59: hammered floor shapes are stood on by surface)
    const feetBefore = o.y + o.h;
    const free = (x, y, w, h) => { const c0 = Math.floor(x / C), c1 = Math.floor((x + w - 0.01) / C), r0 = Math.floor(y / C), r1 = Math.floor((y + h - 0.01) / C); for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (S(c, r)) return false; return true; };
    // X
    let nx = o.x + o.vx * dt;
    if (o.vx !== 0) {
      const dir = Math.sign(o.vx), cx = Math.floor((dir > 0 ? nx + o.w - 0.01 : nx) / C);
      const r0 = Math.floor(o.y / C), r1 = Math.floor((o.y + o.h - 0.01) / C);
      let hit = false; for (let r = r0; r <= r1; r++) if (S(cx, r)) { hit = true; break; }
      if (hit) {
        let stepped = false;
        if (opts && opts.step && opts.grounded) for (let k = 1; k <= 3 && !stepped; k++) {   // walk up 1-3 small blocks (one old block)
          const ny = (r1 - k + 1) * C - o.h - 0.01; if (ny >= o.y) continue;
          if (free(nx, ny, o.w, o.h) && free(o.x, ny, o.w, o.h)) { o.y = ny; stepped = true; }
        }
        if (!stepped) { nx = dir > 0 ? cx * C - o.w - 0.01 : (cx + 1) * C + 0.01; if (dir > 0) res.wallR = true; else res.wallL = true; o.vx = 0; }
      }
    }
    o.x = nx;
    // stairs (whole-block steps you walk up)
    if (opts && opts.step && opts.grounded && !opts.drop && o.vx && o.vy >= 0) {
      const fx = Math.floor((o.vx > 0 ? o.x + o.w + 1 : o.x - 1) / TS), fr = Math.floor((o.y + o.h - 1) / TS);
      if (TL()[WD.get(fx, fr)].stair && free(o.x, fr * TS - o.h - 0.01, o.w, o.h)) { o.y = fr * TS - o.h - 0.01; o.vy = 0; }
    }
    // Y
    let ny = o.y + o.vy * dt;
    const c0 = Math.floor(o.x / C), c1 = Math.floor((o.x + o.w - 0.01) / C);
    if (o.vy > 0) {
      const feet0 = o.y + o.h, rA = Math.floor((feet0 - 0.01) / C) + 1, rB = Math.floor((ny + o.h) / C);
      let land = null;
      for (let r = rA; r <= rB && land == null; r++) for (let c = c0; c <= c1; c++) if (S(c, r)) { land = r * C; break; }
      // one-way platforms (whole blocks): only from above
      if (!(opts && opts.drop)) { const ty = Math.floor((ny + o.h) / TS), tx0 = Math.floor(o.x / TS), tx1 = Math.floor((o.x + o.w - 0.01) / TS);
        for (let tx = tx0; tx <= tx1; tx++) { const t = TL()[WD.get(tx, ty)]; if (t && t.platform && !t.solid && feet0 <= ty * TS + 1) { const y = ty * TS; if (land == null || y < land) land = y; break; } } }
      if (land != null) { ny = land - o.h; o.vy = 0; res.ground = true; }
    } else if (o.vy < 0) {
      const rA = Math.floor(o.y / C) - 1, rB = Math.floor(ny / C);
      for (let r = rA; r >= rB; r--) { let hit = false; for (let c = c0; c <= c1; c++) if (S(c, r)) { hit = true; break; } if (hit) { ny = (r + 1) * C; o.vy = 0; res.ceil = true; break; } }
    }
    o.y = ny;
    if (F.surfaceFix) F.surfaceFix(o, opts, res, feetBefore);   // v3s59: hammered shapes and thin platforms
    // walking down small steps: stay on the ground instead of falling a few pixels
    if (opts && opts.step && opts.grounded && !opts.drop && !res.ground && o.vy >= 0 && o.vx) {
      const feet = o.y + o.h, r = Math.floor((feet + 0.01) / C);
      for (let k = 0; k <= 3; k++) { let hit = false; for (let c = c0; c <= c1; c++) if (S(c, r + k)) { hit = true; break; } if (hit) { const y = (r + k) * C - o.h; if (y - o.y <= C * 3 + 0.5 && y >= o.y - 0.02) { o.y = y; o.vy = 0; res.ground = true; } break; } }
    }
    return res;
  };

  // ---------------- mining: one small block at a time ----------------
  const powerOk = (id) => { const t = TL()[id]; const hard = t.hard == null ? 0 : t.hard; return hard < 99 && hard <= (P.power ? P.power() : 1); };
  function mouseCell() { const m = RW.mouseWorld ? RW.mouseWorld() : { x: 0, y: 0 }; return [Math.floor(m.x / C), Math.floor(m.y / C)]; }
  // the small block under the mouse, or the nearest one in that block if the spot under the mouse is open
  function pickCell(tx, ty) {
    const [mx, my] = mouseCell();
    if (Math.floor(mx / 3) === tx && Math.floor(my / 3) === ty && cellAt(mx, my) !== -1) return [mx, my];
    let best = null, bd = 99; for (let b = 0; b < 9; b++) { const cx = tx * 3 + b % 3, cy = ty * 3 + ((b / 3) | 0); if (cellAt(cx, cy) === -1) continue; const d = Math.hypot(cx - mx, cy - my); if (d < bd) { bd = d; best = [cx, cy]; } }
    return best;
  }
  F.areaR = () => (RW.v3mine2On && RW.v3mine2On() ? (RW.v2runes && RW.v2runes.tier() >= 14 ? 4 : 1) : 0);   // B: 3x3, with the tier 14 rune 9x9
  const bMine = P.mineTile;
  P.mineTile = function (tx, ty) {
    if (!fineTile(tx, ty)) { F.cur = null; return bMine.apply(this, arguments); }
    const c = pickCell(tx, ty); if (!c) { P.mine = null; return; }
    const key = c[0] + ',' + c[1]; if (P.mine && P.mine.cell !== key) P.mine = null;
    F.cur = c; F.mining = true;
    try { return bMine.apply(this, arguments); } finally { F.mining = false; if (P.mine) P.mine.cell = key; }
  };
  const bMul = P.mineMul; P.mineMul = function () { return bMul.apply(this, arguments) * (F.on && F.mining ? 6 : 1); };   // McKay: super fast, like Terraria (about 4-5 small blocks a second with a strong rune: 'good as is')
  function takeCell(cx, cy, drops, touched) {
    const tx = Math.floor(cx / 3), ty = Math.floor(cy / 3); if (!WD.inb(tx, ty)) return false;
    const i = ty * WD.W + tx, id = WD.fg[i]; if (!F.isFine(id)) return false;
    const mat = cellAt(cx, cy); if (mat === -1) return false;
    let s = WD.sub[i]; if (!(s & PF)) s = PF | ALL;
    const b = (cy - ty * 3) * 3 + (cx - tx * 3); s &= ~((1 << b) | (1 << (9 + b)));
    const wetBy = (x, y) => { const q = WD.get(x, y); return q === T().water || (WD.inb(x, y) && (WD.sub[y * WD.W + x] & WET) && (WD.sub[y * WD.W + x] & PF)); };
    if (wetBy(tx - 1, ty) || wetBy(tx + 1, ty) || wetBy(tx, ty - 1) || wetBy(tx, ty + 1)) s |= WET;   // McKay: water flows into the gap
    WD.sub[i] = s; touched.set(i, true); if (F.cellChanged) F.cellChanged(cx, cy);
    const t = TL()[mat]; const d = Array.isArray(t.drop) ? t.drop[0] : t.drop;
    if (d) { const k = d + '|' + Math.round(cx / 3) + '|' + Math.round(cy / 3); drops.set(k, { d, n: (drops.get(k) ? drops.get(k).n : 0) + 1, x: (cx + 0.5) * C, y: (cy + 0.5) * C }); }
    if (Math.random() < 0.5) RW.fx.debris((cx + 0.5) * C, (cy + 0.5) * C, t.colors || [t.crystal || '#bbb'], 2);
    return true;
  }
  function finish(touched, drops) {
    drops.forEach((v) => E.dropItem(v.d, v.n, v.x, v.y));
    touched.forEach((_, i) => {
      const s = WD.sub[i], x = i % WD.W, y = (i / WD.W) | 0;
      if (!(s & ALL)) {   // nothing left: the block is gone (water flows in, things settle), no extra drop
        const wet = s & WET; WD.sub[i] = 0; WD.sub2[i] = 0;
        F.internal++; try { WD.setTile(x, y, wet ? T().water : T().air); } finally { F.internal--; }
        if (WD.settleWater) WD.settleWater(x, y);
        queue(i);
      } else setSub(i, s, WD.sub2[i]);
    });
  }
  F.mineCells = (cells) => { const drops = new Map(), touched = new Map(); cells.forEach(([x, y]) => takeCell(x, y, drops, touched)); finish(touched, drops); };   // (v4 block swap)
  const bBreak = P.breakTile;
  P.breakTile = function (tx, ty) {
    if (!fineTile(tx, ty)) return bBreak.apply(this, arguments);
    const drops = new Map(), touched = new Map();
    if (F.mining && F.cur) {
      const [cx, cy] = F.cur, R = F.areaR();
      takeCell(cx, cy, drops, touched);
      if (R) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { if (!dx && !dy) continue; const x = cx + dx, y = cy + dy, m = cellAt(x, y); if (m !== -1 && F.isFine(WD.get(Math.floor(x / 3), Math.floor(y / 3))) && powerOk(m)) takeCell(x, y, drops, touched); }
      RW.audio.sfx(R ? 'slam' : 'break'); if (R) RW.fx.shake(R > 1 ? 2.5 : 1.2, 0.12);
    } else {   // a ram, a slam or a blast: the whole block, one item per small block
      for (let b = 0; b < 9; b++) takeCell(tx * 3 + b % 3, ty * 3 + ((b / 3) | 0), drops, touched);
      RW.audio.sfx('break');
    }
    finish(touched, drops);
    if (RW.game && RW.game.saveSoon) RW.game.saveSoon();
  };

  // ---------------- placing: one small block per click ----------------
  const bPlace = P.tryPlace;
  P.tryPlace = function (tx, ty, item, reach) {
    const id = item && item.place != null ? T()[item.place] : null;
    if (!F.on || id == null || !F.isFine(id)) return bPlace.apply(this, arguments);
    if (!reach) return;
    const [cx, cy] = mouseCell(), x = Math.floor(cx / 3), y = Math.floor(cy / 3); if (!WD.inb(x, y)) return;
    if (cellAt(cx, cy) !== -1) return;
    const i = y * WD.W + x, cur = WD.fg[i], ct = TL()[cur];
    const openTile = cur === T().air || cur === T().water || (ct && !ct.solid && ct.soft);
    if (!openTile && !(ct && ct.solid && F.isFine(cur))) return;
    const box = { x: cx * C, y: cy * C, w: C, h: C };
    if (E.overlap(box, P)) return;
    const near = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => cellAt(cx + dx, cy + dy) !== -1) || WD.getBg(x, y) || [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => { const q = WD.get(x + dx, y + dy); return q !== T().air && q !== T().water; });
    if (!near) { RW.ui.toast('Place it next to something.'); return; }
    const b = (cy - y * 3) * 3 + (cx - x * 3);
    if (openTile) {
      const wet = cur === T().water ? WET : 0;
      F.internal++; try { WD.setTile(x, y, id); } finally { F.internal--; }
      setSub(i, PF | (1 << b) | wet, 0); if (F.cellChanged) F.cellChanged(cx, cy);
    } else {
      let s = WD.sub[i]; if (!(s & PF)) return;
      if (cur === id) s |= 1 << b;
      else { const sec = (s >> 9) & ALL; if (sec && WD.sub2[i] !== id) { RW.ui.toast('No room for a third kind of block there.'); return; } s |= (1 << b) | (1 << (9 + b)); setSub(i, s, id); s = null; }
      if (s != null) setSub(i, s, WD.sub2[i]);
    }
    P.remove(item.id, 1); RW.audio.sfx('place');
    RW.fx.debris((cx + 0.5) * C, (cy + 0.5) * C, TL()[id].colors || ['#888'], 2);
    if (RW.game && RW.game.saveSoon) RW.game.saveSoon();
  };


  // ---------------- drops fly to you (holding right click already keeps placing, v3s27) ----------------
  const bDrops = E.updateDrops;
  E.updateDrops = function (dt) {
    if (F.on && !P.dead) { const px = P.x + P.w / 2, py = P.y + P.h / 2;
      for (const d of E.drops) { if (d.t < Math.max(0.25, d.hold || 0)) continue; const dx = px - d.x, dy = py - d.y, dd = Math.hypot(dx, dy); if (dd < 96 && dd > 1) { const sp = 140 + (96 - dd) * 4; d.vx = dx / dd * sp; d.vy = dy / dd * sp; if (dd >= 52) { d.x += d.vx * dt; d.y += d.vy * dt; } } } }
    return bDrops.apply(this, arguments);
  };

  // ---------------- the target box ----------------

  // ---------------- pixel mode (v3s2 sizes the canvas one pixel per world pixel) ----------------
  F.pixel = RW.store ? RW.store.get('v3_pixmode', true) !== false : true;
  // McKay: a setting to switch it (Settings > Look), on by default, in every Rock World
  RW.v3pixMode = () => { if (!F.pixel || !(WD.def && WD.def.id === 'rock') || !(RW.game && RW.game.playing)) return 0; const z = (RW.v3zoom ? RW.v3zoom.get() : 1) / (RW.v3camZoom || 1); return z <= 1.6 ? z : 0; };


  { const U = RW.ui, bo = U && U.renderOpts; if (bo) U.renderOpts = function () {
    const r = bo.apply(this, arguments);
    try { const box = document.getElementById('optbody'); if (!box || box.querySelector('#v3pixopt')) return r;
      const h = document.createElement('div'); h.className = 'label opt-h'; h.textContent = 'Look';
      const row = document.createElement('label'); row.className = 'opt-row'; row.id = 'v3pixopt'; const t = document.createElement('span'); t.textContent = 'Pixel look: every pixel drawn as one big crisp square (Rock World)';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = F.pixel;
      cb.onchange = () => { F.pixel = cb.checked; if (RW.store) RW.store.set('v3_pixmode', F.pixel); if (RW.v2hdApply) RW.v2hdApply(true); if (U.toast) U.toast(F.pixel ? 'Pixel look on.' : 'Pixel look off.'); };
      row.append(t, cb); box.prepend(h, row);
    } catch (e) { /* settings still work */ }
    return r; }; }

  // ---------------- smart cursor (McKay: on by default, Ctrl switches it) ----------------
  // with nothing to mine under the mouse (or it is out of reach), the first small block on the line from you toward the
  // mouse, within reach, is picked instead
  F.smart = RW.store ? RW.store.get('v3_smart', true) !== false : true;
  if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => {
    if (!F.on || e.repeat || (e.key !== 'Control')) return; const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
    F.smart = !F.smart; if (RW.store) RW.store.set('v3_smart', F.smart); if (RW.ui && RW.ui.toast) RW.ui.toast(F.smart ? 'Smart cursor on (Ctrl to switch).' : 'Smart cursor off (Ctrl to switch).');
  });
  const placingNow = () => { const h = P.held(); return !!(h && (h.kind === 'place' || h.kind === 'torch' || h.plant)); };
  function smartPick(m) {
    if (!F.on || !F.smart || placingNow() || !P.center) return null;
    const pc = P.center(), R = 5.2 * TS * (P.scale ? P.scale() : 1), mcx = Math.floor(m.x / C), mcy = Math.floor(m.y / C);
    const d = Math.hypot(m.x - pc.x, m.y - pc.y);
    if (cellAt(mcx, mcy) !== -1 && d <= R) return null;   // a block right under the mouse, in reach: that one
    const tx = Math.floor(m.x / TS), ty = Math.floor(m.y / TS), tt = TL()[WD.get(tx, ty)];
    if (tt && !tt.solid && tt.key !== 'air' && tt.key !== 'water' && d <= R) return null;   // a plant, chest, door... under the mouse
    const ux = (m.x - pc.x) / (d || 1), uy = (m.y - pc.y) / (d || 1), lim = Math.min(d, R);
    for (let t = C * 0.5; t <= lim; t += C * 0.4) { const x = pc.x + ux * t, y = pc.y + uy * t, cx = Math.floor(x / C), cy = Math.floor(y / C), id = cellAt(cx, cy);
      if (id === -1) continue; if (!F.isFine(id)) return null; return { x: (cx + 0.5) * C, y: (cy + 0.5) * C }; }
    return null;
  }
  F.smartPick = smartPick;
  { const bA = P.actions; P.actions = function () {
    let ov = null; const mw = RW.mouseWorld; try { if (mw) ov = smartPick(mw()); } catch (e) { ov = null; }
    if (!ov) return bA.apply(this, arguments);
    RW.mouseWorld = () => ({ x: ov.x, y: ov.y }); try { return bA.apply(this, arguments); } finally { RW.mouseWorld = mw; } }; }

  // ---------------- the target: corner brackets, following the block's own shape ----------------
  const slopeOf = (cx, cy) => { const id = cellAt(cx, cy); if (id === -1 || !F.isNat(id)) return 0; const o = (x, y) => cellAt(x, y) === -1; const up = o(cx, cy - 1), dn = o(cx, cy + 1), lf = o(cx - 1, cy), rt = o(cx + 1, cy); if (lf === rt) return 0; if (up && !dn) return lf ? 1 : 2; if (dn && !up) return lf ? 3 : 4; return 0; };
  function brackets(g, x0, y0, x1, y1) { const w = x1 - x0, h = y1 - y0, a = Math.max(2, Math.min(5, Math.round(Math.min(w, h) / 3)));
    g.fillRect(x0, y0, a, 1); g.fillRect(x0, y0, 1, a); g.fillRect(x1 - a, y0, a, 1); g.fillRect(x1 - 1, y0, 1, a);
    g.fillRect(x0, y1 - 1, a, 1); g.fillRect(x0, y1 - a, 1, a); g.fillRect(x1 - a, y1 - 1, a, 1); g.fillRect(x1 - 1, y1 - a, 1, a); }
  F.drawTarget = function (g, rc, near) {
    const real = RW.mouseWorld(), sp = smartPick(real), m = sp || real, tx = Math.floor(m.x / TS), ty = Math.floor(m.y / TS);
    const h = P.held(), placing = placingNow();
    const fineHere = fineTile(tx, ty) || (placing && h.place != null && F.isFine(T()[h.place]));
    const pc = P.center(), inReach = sp ? true : RW.dist(pc.x, pc.y, m.x, m.y) <= 5.2 * TS * P.scale();
    const col = inReach ? 'rgba(255,226,40,0.95)' : 'rgba(255,240,150,0.3)';   // McKay: more yellow
    g.save(); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 1;
    if (!fineHere) { brackets(g, tx * TS - rc.x, ty * TS - rc.y, tx * TS - rc.x + TS, ty * TS - rc.y + TS); }
    else {
      const c = placing ? [Math.floor(m.x / C), Math.floor(m.y / C)] : (pickCell(tx, ty) || [Math.floor(m.x / C), Math.floor(m.y / C)]), R = placing ? 0 : F.areaR();
      const x0 = Math.round((c[0] - R) * C - rc.x), y0 = Math.round((c[1] - R) * C - rc.y), x1 = Math.round((c[0] + R + 1) * C - rc.x), y1 = Math.round((c[1] + R + 1) * C - rc.y);
      if (placing && h.place != null && cellAt(c[0], c[1]) === -1) {   // V4: a faint ghost of the block before you place it
        const tt = TL()[T()[h.place]]; g.save(); g.globalAlpha = 0.38; g.fillStyle = (tt && tt.colors && (tt.colors[1] || tt.colors[0])) || '#999'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.restore(); }
      const sl = !R && !placing ? slopeOf(c[0], c[1]) : 0;
      if (sl) {   // the slope's own shape: its two straight sides and the slanted face, a pixel line each
        const pts = sl === 1 ? [[x0, y1], [x1, y0], [x1, y1]] : sl === 2 ? [[x0, y0], [x1, y1], [x0, y1]] : sl === 3 ? [[x0, y0], [x1, y0], [x1, y1]] : [[x0, y0], [x1, y0], [x0, y1]];
        for (let k = 0; k < 3; k++) { const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % 3], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)); for (let q = 0; q <= n; q++) g.fillRect(Math.min(x1 - 1, Math.round(ax + (bx - ax) * q / n)), Math.min(y1 - 1, Math.round(ay + (by - ay) * q / n)), 1, 1); }
      } else brackets(g, x0 - 1, y0 - 1, x1 + 1, y1 + 1);
    }
    g.restore();
    if (P.mine && !P.mine.locked && P.mine.p > 0) {
      const cr = RW.art.cracks[Math.min(3, Math.floor(P.mine.p * 4))];
      if (P.mine.cell) { const [cx, cy] = P.mine.cell.split(',').map(Number); g.drawImage(cr, Math.round(cx * C - rc.x), Math.round(cy * C - rc.y), Math.round(C), Math.round(C)); }
      else g.drawImage(cr, P.mine.tx * TS - rc.x, P.mine.ty * TS - rc.y);
    }
  };

  // ---------------- smaller blocks in the hand (dropped ones: index.html asks F.dropSize) ----------------
  F.isBlockItem = (id) => { const it = RW.ITEMS[id]; return !!(it && it.kind === 'place' && it.place != null && T()[it.place] != null && F.isFine(T()[it.place])); };
  F.dropSize = (id) => (F.on && F.isBlockItem(id) ? 7 : 12);
  { const bD = E.drawPlayer; E.drawPlayer = function (g, cam, p, look, opts) {
    if (!F.on || !opts || !opts.item || !F.isBlockItem(opts.item)) return bD.apply(this, arguments);
    const raw = g.drawImage;
    g.drawImage = function (img, x, y, w, h) { if (arguments.length === 5 && x === -3 && y === -13 && w === 16 && h === 16) return raw.call(this, img, -1, -8, 8, 8); return raw.apply(this, arguments); };
    try { return bD.apply(this, arguments); } finally { g.drawImage = raw; } }; }

  // ---------------- drawing ----------------
  const hexRgb = (hx) => { hx = String(hx || '#777'); return [parseInt(hx.slice(1, 3), 16) || 0, parseInt(hx.slice(3, 5), 16) || 0, parseInt(hx.slice(5, 7), 16) || 0]; };
  const pals = new Map();
  function palFrom(src, key) {
    if (pals.has(key)) return pals.get(key);
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); if (src) g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, 16, 16).data, cols = [];
    for (let i = 0; i < 256; i++) if (d[i * 4 + 3] > 200) cols.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    cols.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    const q = (f) => cols[Math.floor(f * (cols.length - 1))] || [90, 90, 90];
    const r = { dd: q(0.04), d: q(0.2), m: q(0.5), l: q(0.8), ll: q(0.96), px: d };
    pals.set(key, r); return r;
  }
  const palT = (id) => palFrom(A.tiles[id] && A.tiles[id][0], 't' + id);
  const palW = (w) => palFrom(A.walls[w] && A.walls[w][0], 'w' + w);
  const builtPx = new Map();
  function builtPal(id, v) { const k = id + ':' + v; let p = builtPx.get(k); if (p) return p; const src = A.tiles[id] && (A.tiles[id][v] || A.tiles[id][0]); const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); if (src) g.drawImage(src, 0, 0); p = g.getImageData(0, 0, 16, 16).data; builtPx.set(k, p); return p; }
  // pixel edges of small block k along a line of 16 pixels: 0, 6, 11, 16
  const E0 = [0, 6, 11, 16];
  function paint(ccx, ccy) {
    kinds();
    const TLL = TL(), TT = T(), X0 = ccx * CW, Y0 = ccy * CW, cx0 = ccx * CT * 3 - 2, cy0 = ccy * CT * 3 - 2, NC = CT * 3 + 4;
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CW; const g = cv.getContext('2d'); const img = g.createImageData(CW, CW), D = img.data;
    // the small blocks of this chunk and a ring of 2 around it
    const mat = new Int32Array(NC * NC);
    for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) { const v = cellAt(cx0 + i, cy0 + j); mat[j * NC + i] = v; }
    const M = (cx, cy) => { const i = cx - cx0, j = cy - cy0; return i < 0 || j < 0 || i >= NC || j >= NC ? cellAt(cx, cy) : mat[j * NC + i]; };
    const solidM = (v) => v !== -1;
    for (let py = 0; py < CW; py++) {
      const wy = Y0 + py, ty = Math.floor(wy / TS), ly16 = wy - ty * TS, ky = ly16 >= 11 ? 2 : ly16 >= 6 ? 1 : 0, cy = ty * 3 + ky, cTop = E0[ky], ch = E0[ky + 1] - cTop, ly = ly16 - cTop;
      for (let px = 0; px < CW; px++) {
        const wx = X0 + px, tx = Math.floor(wx / TS), lx16 = wx - tx * TS, kx = lx16 >= 11 ? 2 : lx16 >= 6 ? 1 : 0, cx = tx * 3 + kx, cLeft = E0[kx], cw = E0[kx + 1] - cLeft, lx = lx16 - cLeft;
        const o = (py * CW + px) * 4;
        let id = M(cx, cy), cut = false, edge = false, top = false;
        if (id !== -1 && fineK[id]) {
          const t = TLL[id], nat = natK[id];
          const up = !solidM(M(cx, cy - 1)), dn = !solidM(M(cx, cy + 1)), lf = !solidM(M(cx - 1, cy)), rt = !solidM(M(cx + 1, cy));
          const shp = F.shapeAt ? F.shapeAt(cx, cy) : 0;
          if (shp) {   // v3s59: a hammered shape: pixels outside it are open, its own edge gets the dark outline
            const sol = (a, b2) => a < 0 || b2 < 0 || a >= cw || b2 >= ch || F.shapeSolid(shp, (a + 0.5) / cw, (b2 + 0.5) / ch);
            if (!sol(lx, ly)) cut = true; else if (!sol(lx - 1, ly) || !sol(lx + 1, ly) || !sol(lx, ly - 1) || !sol(lx, ly + 1)) edge = true; else if (!sol(lx, ly - 2)) top = true;
          } else if (fineK[id] && nat) {
            // small slopes: open above and on one side, solid below (or the other way up for ceilings)
            const fu = (lx + 0.5) / cw;
            if (up && !dn && lf !== rt) { const d = (ly + 0.5) - (lf ? 1 - fu : fu) * ch; if (d < -0.2) cut = true; else if (d < 1) edge = true; else if (d < 2) top = true; }
            else if (dn && !up && lf !== rt) { const d = (lf ? fu : 1 - fu) * ch - (ly + 0.5); if (d < -0.2) cut = true; else if (d < 1) edge = true; }
            else if ((up && lf && lx === 0 && ly === 0) || (up && rt && lx === cw - 1 && ly === 0) || (dn && lf && lx === 0 && ly === ch - 1) || (dn && rt && lx === cw - 1 && ly === ch - 1)) cut = true;   // rounded corners
          }
          if (!cut) {
            let c;
            if (!nat || !fineK[id]) {   // built blocks: their own old picture, straight edges
              const p = builtPal(id, (tx * 13 + ty * 7) & 7), q = (ly16 * 16 + lx16) * 4; c = [p[q], p[q + 1], p[q + 2]];
            } else {
              // materials sprinkle into each other where they meet
              let cid = id, dcx = cx, dcy = cy;
              const nb = [[0, -1, ly], [0, 1, ch - 1 - ly], [-1, 0, lx], [1, 0, cw - 1 - lx]];
              for (let n = 0; n < 4; n++) { const [dx, dy, dist] = nb[n]; if (dist > 2) continue; const v = M(cx + dx, cy + dy); if (v === -1 || v === id || !natK[v]) continue; if (H(wx, wy, 71 + n) < (dist === 0 ? 0.45 : dist === 1 ? 0.25 : 0.1)) { cid = v; dcx = cx + dx; dcy = cy + dy; break; } }
              c = colAt(cid, dcx, dcy, lx, ly, cw, ch, wx, wy);
              if (F.moss) c = F.moss(c, tx, ty, cx, cy, lx, ly, cw, ch, up, dn, lf, rt, wx, wy, shp);   // v3s60: moss on exposed faces
            }
            const outer = (up && ly === 0) || (dn && ly === ch - 1) || (lf && lx === 0) || (rt && lx === cw - 1);
            if (outer || edge) c = [c[0] * 0.36, c[1] * 0.36, c[2] * 0.36];
            else if ((up && ly === 1) || top) { c = [Math.min(255, c[0] * 1.2 + 10), Math.min(255, c[1] * 1.2 + 10), Math.min(255, c[2] * 1.2 + 10)]; }
            else if (lf && lx === 1) c = [Math.min(255, c[0] * 1.08 + 4), Math.min(255, c[1] * 1.08 + 4), Math.min(255, c[2] * 1.08 + 4)];
            else if ((dn && ly === ch - 2) || (rt && lx === cw - 2)) c = [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8];
            D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255; continue;
          }
        }
        // open: the wall behind (small too), and water in the open part of a wet block
        const i = WD.inb(tx, ty) ? ty * WD.W + tx : -1; if (i < 0) continue;
        const pl = F.platAt ? F.platAt(cx, cy) : null;
        if (pl) {   // v3s59: a thin platform / ledge, one small block thick (stairs when hammered)
          const ps = F.shapeAt(cx, cy), on = (a, b2) => a >= 0 && b2 >= 0 && a < cw && b2 < ch && F.platSolid(ps, (a + 0.5) / cw, (b2 + 0.5) / ch);
          if (on(lx, ly)) {
            let c = natK[pl.m] ? colAt(pl.m, cx, cy, lx, ly, cw, ch, wx, wy) : (() => { const p = builtPal(pl.m, (tx * 13 + ty * 7) & 7), q = (ly16 * 16 + lx16) * 4; return [p[q], p[q + 1], p[q + 2]]; })();
            if (!on(lx, ly - 1)) c = [Math.min(255, c[0] * 1.2 + 10), Math.min(255, c[1] * 1.2 + 10), Math.min(255, c[2] * 1.2 + 10)];
            else if (!on(lx, ly + 1) || (lx === 0 && !F.platAt(cx - 1, cy) && M(cx - 1, cy) === -1) || (lx === cw - 1 && !F.platAt(cx + 1, cy) && M(cx + 1, cy) === -1) || (!on(lx - 1, ly) && lx > 0) || (!on(lx + 1, ly) && lx < cw - 1)) c = [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4];
            D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255; continue;
          }
        }
        const w = WD.bg[i]; let r = 0, gg = 0, b = 0, a = 0;
        if (w && A.walls[w]) {
          const p = palW(w), k = Math.floor(H(cx, cy, 91) * 4), n = vn(wx / 30, wy / 30, 93);
          let c = H(wx, wy, 95) < 0.08 ? p.d : H(wx, wy, 96) > 0.94 ? p.l : p.m;
          if (k === 0 && lx === 1 && ly === 1) c = p.l; if (k === 1 && lx === 2 && ly === 2) c = p.d;
          if (lx === cw - 1 || ly === ch - 1) c = [c[0] * 0.88, c[1] * 0.88, c[2] * 0.88];
          const sh = (n < 0.4 ? 0.62 : n > 0.62 ? 0.76 : 0.7);
          r = c[0] * sh; gg = c[1] * sh; b = c[2] * sh; a = 255;
        }
        const s = WD.sub[i];
        if ((s & PF) && (s & WET) && TLL[WD.fg[i]].solid) { const k = 0.62; r = r * (1 - k) + 20 * k; gg = gg * (1 - k) + 70 * k; b = b * (1 - k) + 124 * k; a = Math.max(a, 158); }
        if (a) { D[o] = r; D[o + 1] = gg; D[o + 2] = b; D[o + 3] = a; }
      }
    }
    g.putImageData(img, 0, 0); return cv;
  }
  // a natural small block's own pixel: its material's colours, one of 6 little designs, soft light and dark patches
  function colAt(id, cx, cy, lx, ly, cw, ch, wx, wy) {
    const p = palT(id), t = TL()[id];
    // 'mini': each small block a shrunk copy of V3's own stone picture; 'tile': V3's stone picture running across the small blocks
    if (F.texMode === 'mini' || F.texMode === 'tile') {
      const tx = Math.floor(cx / 3), ty = Math.floor(cy / 3), px = builtPal(id, (tx * 13 + ty * 7) & 7);
      const sx = F.texMode === 'mini' ? Math.min(15, Math.floor((lx + 0.5) * 16 / cw)) : ((wx % 16) + 16) % 16, sy = F.texMode === 'mini' ? Math.min(15, Math.floor((ly + 0.5) * 16 / ch)) : ((wy % 16) + 16) % 16, q = (sy * 16 + sx) * 4;
      let c = [px[q], px[q + 1], px[q + 2]];
      if (t && t.tex === 'ore' && H(Math.floor(wx / 2), Math.floor(wy / 2), id) > 0.42) c = hexRgb(t.ore || '#c0a060');
      return c;
    }
    const wx2 = wx >> 1, wy2 = wy >> 1; let c = H(wx2, wy2, 9) < 0.07 ? p.d : H(wx2, wy2, 10) > 0.94 ? p.l : p.m;   // chunkier: specks are 2x2
    const kind = Math.floor(H(cx, cy, 47) * 6), bx = 1 + Math.floor(H(cx, cy, 41) * Math.max(1, cw - 3)), by = 1 + Math.floor(H(cx, cy, 43) * Math.max(1, ch - 3));
    if (kind <= 1) { if ((lx === bx || lx === bx + 1) && ly === by) c = p.ll; else if (lx === bx && ly === by + 1) c = p.l; else if ((lx === bx + 2 && ly >= by && ly <= by + 1) || (ly === by + 2 && lx >= bx && lx <= bx + 1) || (lx === bx + 1 && ly === by + 1)) c = p.dd; }
    else if (kind === 2) { if (ly === by + 1 && lx >= 1 && lx <= cw - 2 && H(cx * 7 + lx, cy, 51) > 0.25) c = p.dd; else if (ly === by && lx >= 1 && lx <= cw - 2 && H(cx * 7 + lx, cy, 52) > 0.5) c = p.l; }
    else if (kind === 3) { if ((lx === bx && ly === by) || (lx === bx + 2 && ly === by + 2)) c = p.dd; else if ((lx === bx + 1 && ly === by) || (lx === bx + 3 && ly === by + 2)) c = p.l; }
    else if (kind === 4) { if (lx >= bx && lx <= bx + 2 && ly >= by && ly <= by + 1) c = ly === by ? p.l : p.m; if (ly === by + 2 && lx >= bx && lx <= bx + 2) c = p.d; }
    if (t && t.tex === 'ore') { const oc = hexRgb(t.ore || '#c0a060'); if (H(Math.floor(wx / 2), Math.floor(wy / 2), id) > 0.42) c = H(wx, wy, 3) > 0.75 ? oc.map((v) => Math.min(255, v * 1.25 + 20)) : H(wx, wy, 4) < 0.22 ? oc.map((v) => v * 0.6) : oc; }
    const n = vn(wx / 26, wy / 26, 61), sh = n < 0.36 ? 0.86 : n > 0.64 ? 1.08 : 0.97;   // the shading (soft patches, in 3 steps so it stays pixel art)
    return [Math.min(255, c[0] * sh), Math.min(255, c[1] * sh), Math.min(255, c[2] * sh)];
  }
  const far = () => RW.v3zoom && RW.v3zoom.far && RW.v3zoom.far();
  const bTiles = WD.drawTiles;
  let budget = 0;
  WD.drawTiles = function (g, cam, vw, vh) {
    if (!F.on || far() || !WD.sub) return bTiles.apply(this, arguments);
    const ox = -Math.round(cam.x), oy = -Math.round(cam.y);
    const k0 = Math.floor(cam.x / CW), k1 = Math.floor((cam.x + vw) / CW), j0 = Math.floor(cam.y / CW), j1 = Math.floor((cam.y + vh) / CW);
    budget = 6;   // at most a few new chunks a frame (the rest next frame)
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) {
      const key = k + ',' + j; let c = chunks.get(key);
      if (!c || !c.ok) { if (budget-- > 0 || !c) { try { c = { cv: paint(k, j), ok: true }; chunks.set(key, c); } catch (e) { console.warn('v3s57 paint', e); continue; } } }
      g.drawImage(c.cv, k * CW + ox, j * CW + oy);
    }
    g.imageSmoothingEnabled = sm;
    if (chunks.size > 400) { chunks.forEach((c, key) => { const [k, j] = key.split(',').map(Number); if (k < k0 - 4 || k > k1 + 4 || j < j0 - 4 || j > j1 + 4) chunks.delete(key); }); }
    // everything else the old way (plants, chains, objects, kelp...), with the blocks and walls in view hidden
    const W = WD.W, fg = WD.fg, bg = WD.bg, AIR = T().air, sw = [];
    const tx0 = Math.max(0, Math.floor(cam.x / TS) - 3), tx1 = Math.min(W - 1, Math.ceil((cam.x + vw) / TS) + 3), ty0 = Math.max(0, Math.floor(cam.y / TS) - 3), ty1 = Math.min(WD.H - 1, Math.ceil((cam.y + vh) / TS) + 3);
    kinds();
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) { const i = y * W + x; if (fineK[fg[i]] || bg[i]) { sw.push(i, fg[i], bg[i]); if (fineK[fg[i]]) fg[i] = AIR; bg[i] = 0; } }
    try { return bTiles.apply(this, arguments); } finally { for (let q = 0; q < sw.length; q += 3) { fg[sw[q]] = sw[q + 1]; bg[sw[q]] = sw[q + 2]; } }
  };
  F.chunks = chunks;
  F.retex = () => chunks.clear();
})(window.RW);

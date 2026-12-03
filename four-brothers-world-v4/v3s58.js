// © 2026 Isaac Flake. All Rights Reserved.
// v3s58 (3.44 test branch): water for small blocks (McKay 2026-12-02: "too slow to flow, moves in big blocky steps, water should
// have levels, pools don't level out, doesn't go on slopes"). Only in small-block worlds (v3s57).
//  * Every small block can hold 0-8 levels of water. Still lakes and seas stay whole water blocks (fast to draw) until
//    something opens beside them; then the water next to the gap breaks into small-block water and pours.
//  * Fast, like Terraria: 20 steps a second. Water falls first, then spreads sideways, sharing evenly with its neighbours,
//    so pools level out. A thin film that can't go anywhere dries up.
//  * When the 9 small blocks of an empty block are all full, it turns back into a whole water block.
//  * Drawn as water at its own height in each small block, with a light line on top; it also fills the cut part of a
//    small slope when the water beside it is high enough.
//  * You swim when the small block you are in is at least half full. Saved (`w<i>` beside `t<i>`) and sent to guests.
(function (RW) {
  'use strict';
  const WD = RW.world, F = RW.v3fine, TS = RW.TILE, C = TS / 3, N = RW.net;
  if (!WD || !F) return;
  const PF = 1 << 20, WET = 1 << 18, ALL = 0x1FF;
  let lv = null, CW = 0, CH = 0;
  const act = new Set(), held = new Set();   // active small blocks; blocks that hold some small-block water
  const T = () => RW.T;
  function ensure() {
    if (!F.on) { lv = null; return false; }
    if (!lv || CW !== WD.W * 3 || CH !== WD.H * 3) { CW = WD.W * 3; CH = WD.H * 3; lv = new Uint8Array(CW * CH); act.clear(); held.clear(); }
    return true;
  }
  // what a small block is: -1 rock, 9 a whole water block / the still water in a wet block's open part, else its level 0-8
  function at(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= CW || cy >= CH) return -1;
    const tx = (cx / 3) | 0, ty = (cy / 3) | 0, i = ty * WD.W + tx, id = WD.fg[i];
    if (id === T().water) return 9;
    if (F.cellAt(cx, cy) !== -1) return -1;
    const s = WD.sub[i]; if ((s & PF) && (s & WET) && RW.TILES[id].solid) return 9;
    return lv[cy * CW + cx];
  }
  F.waterAt = (cx, cy) => (lv ? at(cx, cy) : -1);
  // a still whole water block (or a wet block's still part) next to a gap breaks into small-block water
  let melts = 0;
  function melt(tx, ty) {
    if (melts > 60 || !WD.inb(tx, ty)) return; const i = ty * WD.W + tx, id = WD.fg[i];
    if (id === T().water) {
      melts++; F.internal++; try { WD.setTile(tx, ty, T().air); } finally { F.internal--; }
      for (let b = 0; b < 9; b++) { const k = (ty * 3 + ((b / 3) | 0)) * CW + tx * 3 + b % 3; lv[k] = 8; act.add(k); }
      held.add(i); dirtyW(i);
    } else if ((WD.sub[i] & PF) && (WD.sub[i] & WET)) {
      melts++; for (let b = 0; b < 9; b++) { const cx = tx * 3 + b % 3, cy = ty * 3 + ((b / 3) | 0); if (F.cellAt(cx, cy) === -1) { lv[cy * CW + cx] = 8; act.add(cy * CW + cx); } }
      F.setSub(i, WD.sub[i] & ~WET, WD.sub2[i]); held.add(i); dirtyW(i);
    }
  }
  // wake the small blocks in and around a block that changed (mined, placed, water moved)
  F.onChange = function (tx, ty) {
    if (!ensure()) return;
    for (let y = (ty - 1) * 3; y < (ty + 2) * 3; y++) for (let x = (tx - 1) * 3; x < (tx + 2) * 3; x++) { if (x < 0 || y < 0 || x >= CW || y >= CH) continue; const v = at(x, y); if (v >= 0 && v < 9) act.add(y * CW + x); }
  };
  const roomAt = (cx, cy) => { const v = at(cx, cy); return v < 0 || v === 9 ? 0 : 8 - v; };
  // ---------------- the flow ----------------
  let tickT = 0;
  function step() {
    melts = 0;
    const list = Array.from(act); act.clear(); list.sort((a, b) => b - a);   // bottom rows first
    const touched = new Set(); let moves = 0;
    const put = (k, v) => { lv[k] = v; act.add(k); const cx = k % CW, cy = (k / CW) | 0; touched.add(((cy / 3) | 0) * WD.W + ((cx / 3) | 0)); };
    for (const k of list) {
      if (moves > 6000) { act.add(k); continue; }
      const cx = k % CW, cy = (k / CW) | 0;
      // a whole water block beside open space: break it up
      if (lv[k] === 0) { [[0, -1], [-1, 0], [1, 0]].forEach(([dx, dy]) => { if (at(cx + dx, cy + dy) === 9 && roomAt(cx, cy) > 0) melt(((cx + dx) / 3) | 0, ((cy + dy) / 3) | 0); }); if (!lv[k]) continue; }
      if (F.cellAt(cx, cy) !== -1) { lv[k] = 0; continue; }   // a block was put here
      let L = lv[k];
      // feed from a whole water block above or beside
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) if (L < 8 && at(cx + dx, cy + dy) === 9) melt(((cx + dx) / 3) | 0, ((cy + dy) / 3) | 0);
      // fall
      const rb = roomAt(cx, cy + 1);
      if (rb > 0) { const m = Math.min(L, rb), kb = k + CW; put(kb, lv[kb] + m); L -= m; put(k, L); moves++; if (!L) continue; }
      if (at(cx, cy + 1) === 9) melt((cx / 3) | 0, ((cy + 1) / 3) | 0);
      // spread sideways: share evenly with the open neighbours lower than this one (pools level out)
      const sides = []; let sum = L;
      for (const dx of [-1, 1]) { const v = at(cx + dx, cy); if (v >= 0 && v < 9 && v < L) { sides.push(k + dx); sum += v; } else if (v === 9) melt(((cx + dx) / 3) | 0, (cy / 3) | 0); }
      if (sides.length) {
        const n = sides.length + 1, avg = Math.floor(sum / n); let rem = sum - avg * n;
        if (avg === L && rem === 0) continue;
        const order = (cx + cy + tickN) & 1 ? sides : sides.slice().reverse();
        put(k, avg + (rem > 0 ? (rem--, 1) : 0));
        for (const q of order) put(q, avg + (rem > 0 ? (rem--, 1) : 0));
        moves++;
        L = lv[k];
      } else if (L === 1 && roomAt(cx, cy + 1) === 0 && Math.random() < 0.08) { put(k, 0); continue; }   // a thin film dries up
      // levelling out: a unit goes along the surface to the lowest spot within 16 small blocks either way (pools go flat fast)
      if (L >= 2) for (const dir of ((cx + tickN) & 1 ? [1, -1] : [-1, 1])) {
        let mk = -1, mv = L - 1;
        for (let j = 1; j <= 16; j++) { const x = cx + dir * j, v = at(x, cy); if (v < 0 || v === 9) break; if (roomAt(x, cy + 1) > 0) { mk = cy * CW + x; mv = -1; break; } if (v < mv) { mv = v; mk = cy * CW + x; } }
        if (mk >= 0 && mv <= L - 2) { const m = mv < 0 ? Math.min(2, L) : Math.min(2, (L - mv) >> 1); put(mk, lv[mk] + m); L -= m; put(k, L); moves++; if (L < 2) break; }
      }
    }
    // full blocks turn back into whole water; finished blocks are saved
    touched.forEach((i) => {
      const tx = i % WD.W, ty = (i / WD.W) | 0, id = WD.fg[i]; let full = true, any = false;
      for (let b = 0; b < 9; b++) { const cx = tx * 3 + b % 3, cy = ty * 3 + ((b / 3) | 0); if (F.cellAt(cx, cy) !== -1) continue; const v = lv[cy * CW + cx]; if (v) any = true; if (v < 8) full = false; }
      if (full && any && (id === T().air || (RW.TILES[id].solid && (WD.sub[i] & PF)))) {
        for (let b = 0; b < 9; b++) lv[(ty * 3 + ((b / 3) | 0)) * CW + tx * 3 + b % 3] = 0;
        if (id === T().air) { F.internal++; try { WD.setTile(tx, ty, T().water); } finally { F.internal--; } } else F.setSub(i, WD.sub[i] | WET, WD.sub2[i]);
        held.delete(i);
      } else if (any) held.add(i); else held.delete(i);
      dirtyW(i);
    });
  }
  let tickN = 0;
  // ---------------- saving: each block's 9 levels packed into one number ----------------
  const dirty = new Set(); let saveT = 0;
  function dirtyW(i) { dirty.add(i); }
  function flushSaves(dt) {
    if ((saveT -= dt) > 0 || !dirty.size || !N || !N.pending || !N.chunkOf) return; saveT = 1.5;
    dirty.forEach((i) => { const tx = i % WD.W, ty = (i / WD.W) | 0; let v = 0; for (let b = 8; b >= 0; b--) v = v * 9 + lv[(ty * 3 + ((b / 3) | 0)) * CW + tx * 3 + b % 3]; const id = N.chunkOf(i); (N.pending[id] = N.pending[id] || {})['w' + i] = v; });
    dirty.clear();
  }
  if (N && N.applyDoc) { const bd = N.applyDoc; N.applyDoc = function (fields) {
    const r = bd.apply(this, arguments);
    if (fields && ensure()) for (const k in fields) { if (k[0] !== 'w') continue; const i = +k.slice(1); if (!(i >= 0 && i < WD.W * WD.H)) continue; let v = +fields[k] || 0; const tx = i % WD.W, ty = (i / WD.W) | 0;
      for (let b = 0; b < 9; b++) { const q = (ty * 3 + ((b / 3) | 0)) * CW + tx * 3 + b % 3; lv[q] = v % 9; v = Math.floor(v / 9); if (lv[q]) act.add(q); } held.add(i); }
    return r; }; }
  // ---------------- replacing the old whole-block water flow ----------------
  const bFlow = WD.flowWater; WD.flowWater = function (dt) {
    if (!F.on) return bFlow.apply(this, arguments);
    if (!ensure()) return; WD.wActive && WD.wActive.clear();
    if (RW.net && RW.net.transport && RW.sync && !RW.sync.auth) return;   // the player who runs the world moves its water
    tickT -= dt; if (tickT <= 0) { tickT = 0.05; tickN++; if (act.size) step(); }
    flushSaves(dt);
  };
  if (WD.looseWater) { const bL = WD.looseWater; WD.looseWater = function () { if (F.on) return; return bL.apply(this, arguments); }; }
  { const bi = WD.init; WD.init = function () { const r = bi.apply(this, arguments); lv = null; ensure(); return r; }; }
  // swimming
  { const bw = WD.isWaterAt; WD.isWaterAt = function (px, py) {
    if (bw.apply(this, arguments)) return true; if (!F.on || !lv) return false;
    const cx = Math.floor(px / C), cy = Math.floor(py / C); const v = at(cx, cy); return v >= 4 && v !== 9 ? true : v === 9; }; }
  // ---------------- drawing ----------------
  const isSlope = (cx, cy) => { const id = F.cellAt(cx, cy); if (id === -1 || !F.isNat(id)) return 0; const o = (x, y) => F.cellAt(x, y) === -1; const up = o(cx, cy - 1), dn = o(cx, cy + 1), lf = o(cx - 1, cy), rt = o(cx + 1, cy); return up && !dn && lf !== rt ? (lf ? -1 : 1) : 0; };
  const bDraw = WD.drawWater;
  WD.drawWater = function (g, cam, vw, vh, time) {
    const r = bDraw.apply(this, arguments);
    if (!F.on || !lv || (RW.v3zoom && RW.v3zoom.far())) return r;
    const wc = WD.def.waterColor || [26, 92, 140], hi = '170,228,245', ox = -Math.round(cam.x), oy = -Math.round(cam.y);
    const tx0 = Math.floor(cam.x / TS) - 1, tx1 = Math.ceil((cam.x + vw) / TS) + 1, ty0 = Math.floor(cam.y / TS) - 1, ty1 = Math.ceil((cam.y + vh) / TS) + 1;
    g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const body = `rgba(${wc[0]},${wc[1]},${wc[2]},0.5)`, top = `rgba(${hi},0.55)`;
    const ex = (k) => Math.round(k * C);   // small-block pixel edges
    held.forEach((i) => {
      const tx = i % WD.W, ty = (i / WD.W) | 0; if (tx < tx0 || tx > tx1 || ty < ty0 || ty > ty1) return;
      for (let b = 0; b < 9; b++) {
        const cx = tx * 3 + b % 3, cy = ty * 3 + ((b / 3) | 0), v = lv[cy * CW + cx]; if (!v) continue;
        const x0 = ex(cx), x1 = ex(cx + 1), yb = ex(cy + 1), ch = yb - ex(cy), above = at(cx, cy - 1), h = Math.max(1, Math.round(ch * v / 8)), y0 = yb - h;
        if (v >= 8 && above > 0) { g.fillStyle = body; g.fillRect(x0 + ox, ex(cy) + oy, x1 - x0, ch); }
        else {
          // McKay: less jagged: the surface slopes smoothly from the level beside it on the left to the one on the right
          const side = (dx) => { const q = at(cx + dx, cy); if (q < 0) return v; const w = q === 9 ? 8 : q; return at(cx + dx, cy - 1) > 0 ? 8 : (q === 0 && at(cx + dx, cy + 1) >= 0 && at(cx + dx, cy + 1) < 8 ? v * 0.5 : w); };
          const hl = (v + side(-1)) / 2, hr = (v + side(1)) / 2, n = x1 - x0;
          for (let q = 0; q < n; q++) { const lev = hl + (hr - hl) * (q + 0.5) / n, hh = Math.max(1, Math.round(ch * Math.min(8, lev) / 8));
            g.fillStyle = body; g.fillRect(x0 + q + ox, yb - hh + oy, 1, hh); g.fillStyle = top; g.fillRect(x0 + q + ox, yb - hh + oy, 1, 1); }
        }
        // the cut part of a slope beside it fills to the same height
        for (const dx of [-1, 1]) { const sd = isSlope(cx + dx, cy); if (!sd || sd !== -dx) continue; const sx0 = ex(cx + dx), sx1 = ex(cx + dx + 1);
          g.fillStyle = body; g.beginPath(); const yt = ex(cy);   // triangle: the open half of the slope, cut at the water line
          if (dx > 0) { g.moveTo(sx0 + ox, yt + oy); g.lineTo(sx0 + ox, yb + oy); g.lineTo(sx1 + ox, yt + oy); } else { g.moveTo(sx1 + ox, yt + oy); g.lineTo(sx1 + ox, yb + oy); g.lineTo(sx0 + ox, yt + oy); }
          g.closePath(); g.save(); g.clip(); g.fillRect(sx0 + ox, y0 + oy, sx1 - sx0, yb - y0); g.restore(); }
      }
    });
    // slopes beside whole water blocks: fill their cut part too
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (!WD.inb(tx, ty) || WD.fg[ty * WD.W + tx] !== T().water) continue;
      for (const [dx, cyy] of [[-1, 0], [-1, 1], [-1, 2], [1, 0], [1, 1], [1, 2]]) {
        const cx = dx < 0 ? tx * 3 - 1 : tx * 3 + 3, cy = ty * 3 + cyy, sd = isSlope(cx, cy); if (!sd || sd !== -dx) continue;
        const sx0 = ex(cx), sx1 = ex(cx + 1), yt = ex(cy), yb = ex(cy + 1);
        g.fillStyle = body; g.beginPath();
        if (dx < 0) { g.moveTo(sx0 + ox, yt + oy); g.lineTo(sx1 + ox, yt + oy); g.lineTo(sx1 + ox, yb + oy); } else { g.moveTo(sx0 + ox, yt + oy); g.lineTo(sx1 + ox, yt + oy); g.lineTo(sx0 + ox, yb + oy); }
        g.closePath(); g.fill();
      }
    }
    g.restore();
    return r;
  };
  F.water = { act, held, get lv() { return lv; }, step };
})(window.RW);

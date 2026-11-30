// © 2026 Isaac Flake. All Rights Reserved.
// 4 Brothers World V3 — v3s37 (3.29.0): smooth town bridges and clear boss chambers.
//  1. Town bridges (walkways and rope bridges) sag, so each piece can sit a row above or below the next. Walking up
//     you used to slip under the next piece and snag on a little ledge; now you step up onto it like a stair, and
//     walking down you settle onto the next piece instead of dropping.
//  3. Less lag: the chunky pixel layer (RW.v3pix) is skipped on frames where nothing draws on it, and when something
//     does, it is worked on a canvas kept in memory, so firming its edges no longer stalls the graphics card.
//  2. Boss chambers (the four band lairs and the Heart Chamber) hold only the boss and what it summons. Nothing spawns
//     there naturally, and any other monster that wanders in is taken out of the world.
(function () {
  'use strict';
  const RW = window.RW; if (!RW || !RW.ent) return;
  const E = RW.ent, TS = RW.TILE;

  // ---------------------------------------------------------------- 1. bridges
  const isBridge = (id) => { const t = RW.TILES[id]; return !!t && (t.key === 'walkway' || t.key === 'ropebridge' || t.key === 'woodplat'); };
  const baseMove = E.move;
  E.move = function (o, dt, opts) {
    const r = baseMove.call(this, o, dt, opts);
    if (!opts || !opts.step || opts.drop || o.climbing) return r;
    const W = RW.world;
    // up: a bridge piece one row up, right in front of your feet, with room above it: step onto it
    if (opts.grounded && o.vx && o.vy >= 0) {
      const fx = Math.floor((o.vx > 0 ? o.x + o.w + 1 : o.x - 1) / TS), fr = Math.floor((o.y + o.h - 1) / TS);
      if (isBridge(W.get(fx, fr)) && !W.solid(fx, fr - 1) && !W.solid(fx, fr - 2)) { o.y = fr * TS - o.h - 0.01; o.vy = 0; r.ground = true; }
    }
    // down: you just walked off a bridge piece and the next one is exactly one row lower: settle onto it
    if (opts.grounded && !r.ground && o.vy >= 0) {
      const row = Math.floor((o.y + o.h + 0.5) / TS), x0 = Math.floor(o.x / TS), x1 = Math.floor((o.x + o.w - 0.01) / TS);
      let empty = true, below = false;
      for (let x = x0; x <= x1; x++) { const id = W.get(x, row); if (W.solid(x, row) || RW.TILES[id].platform) empty = false; if (isBridge(W.get(x, row + 1))) below = true; }
      if (empty && below) { o.y = (row + 1) * TS - o.h - 0.01; o.vy = 0; r.ground = true; }
    }
    return r;
  };

  // ---------------------------------------------------------------- 2. boss chambers
  // where they are, in tiles: the band lairs are ellipses, the Heart Chamber a rounded box
  const chamberAt = (tx, ty) => {
    const m = RW.world && RW.world.meta; if (!m) return null;
    if (m.v3lairs) for (const L of m.v3lairs) if (((tx - L.x) / L.rx) ** 2 + ((ty - L.y) / L.ry) ** 2 <= 1.05) return L.boss;
    const A = m.arena; if (A && A.rx && A.ry && (Math.abs(tx - A.cx) / (A.rx + 4)) ** 4 + (Math.abs(ty - A.cy) / (A.ry + 4)) ** 4 <= 1) return 'heart';
    return null;
  };
  RW.v3chamberAt = chamberAt;
  // 3.30.4: enemies keep their species in e.sp (not e.id): checking e.id swept every band boss away every half second
  const isBoss = (e) => !!e && (e.isRingBoss || e.isBoss || /^v3b_|^v3g_/.test(String(e.sp || e.id || '')));
  const bossAwake = () => !!E.boss || E.enemies.some((e) => !e.dead && isBoss(e));
  let natural = false;
  const baseTry = E.trySpawn;
  E.trySpawn = function (dt) { natural = true; try { return baseTry.call(this, dt); } finally { natural = false; } };
  const baseSpawn = E.spawnEnemy;
  E.spawnEnemy = function (id, x, y) {
    const e = baseSpawn.apply(this, arguments);
    if (e && !isBoss(e)) {
      const where = chamberAt(Math.floor((x + (e.w || 0) / 2) / TS), Math.floor((y + (e.h || 0) / 2) / TS));
      if (where) { if (natural) e.v3out = true; else if (bossAwake()) e.v3summon = true; }   // summons stay; natural ones go next sweep
    }
    return e;
  };
  // every half second: anything in a chamber that is not a boss or one of its summons is taken out (no drops)
  let sweepT = 0;
  const baseUpdate = E.updateEnemies;
  E.updateEnemies = function (dt) {
    baseUpdate.call(this, dt);
    if ((sweepT -= dt) > 0) return; sweepT = 0.5;
    for (let i = E.enemies.length - 1; i >= 0; i--) {
      const e = E.enemies[i]; if (!e || isBoss(e) || e.v3summon || e.body) continue;
      const tx = Math.floor((e.x + e.w / 2) / TS), ty = Math.floor((e.y + e.h / 2) / TS);
      if (!chamberAt(tx, ty)) continue;
      if (RW.fx && RW.fx.burst) RW.fx.burst(e.x + e.w / 2, e.y + e.h / 2, '#7a8aa0', 6, 40, {});
      E.enemies.splice(i, 1);
    }
  };

  // ---------------------------------------------------------------- 3. less lag: RW.v3pix
  // Same job as v3s6's: draw into a view-sized layer at one unit per pixel, firm up the edges (nearly-solid pixels
  // solid, faint ones gone), then lay it over. But it only does the work when something was drawn this frame, and the
  // layer lives in memory (willReadFrequently), so reading it back is cheap.
  if (RW.v3pix) {
    let off = null, dirty = false;
    const mark = ['fillRect', 'drawImage', 'fill', 'stroke', 'putImageData', 'fillText', 'strokeRect', 'strokeText'];
    const make = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false;
      mark.forEach((k) => { const f = x[k]; x[k] = function () { dirty = true; return f.apply(this, arguments); }; }); c.ctx = x; return c; };
    RW.v3pix = function (g, fn, opts) {
      opts = opts || {};
      const v = RW.view, W = Math.ceil(v.w) + 2, H = Math.ceil(v.h) + 2;
      if (!off || off.width !== W || off.height !== H) off = make(W, H);
      const o = off.ctx; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, W, H); dirty = false;
      try { fn(o); } catch (e) { console.warn('pixel layer', e); }
      if (!dirty) return;                                                  // nothing drawn: nothing to do
      if (!opts.soft) {
        const img = o.getImageData(0, 0, W, H), d = img.data;
        for (let i = 3; i < d.length; i += 4) { const a = d[i]; if (!a) continue; if (a >= 110) d[i] = 255; else if (a < 36) d[i] = 0; }
        o.putImageData(img, 0, 0);
      }
      g.save(); g.imageSmoothingEnabled = false; if (opts.add) g.globalCompositeOperation = 'lighter'; g.drawImage(off, 0, 0); g.restore();
    };
  }

  // ---------------------------------------------------------------- 4. less lag: block blending, cached per chunk
  // v3s30 sprinkled 16 specks along every seam between two different natural blocks, every frame (thousands of
  // fillRects). The specks only depend on the blocks, so they are now drawn once per 16x16-tile chunk into a small
  // picture and laid over the tiles each frame; a chunk is redrawn only when a block in it (or its edge) changes.
  const WD = RW.world;
  if (WD && WD.drawTiles && RW.v3shapeAt) {
    RW.v3dbg = Object.assign(RW.v3dbg || {}, { noblend: true });            // v3s30's per-frame specks off
    const CH = 16, SC = 2, cache = new Map(); let fgRef = null;
    const T = () => RW.TILES;
    const BUILT = { brick: 1, plank: 1, plate: 1, stake: 1, books: 1 };
    const natural = (t) => !!(t && t.solid && !t.decor && !BUILT[t.tex] && !t.loot && !t.storage && !t.toggle && (t.hard || 0) < 50);
    const colOf = (t, k) => (t.ore && k === 2 ? t.ore : (t.colors && t.colors[k % 2]) || '#444');
    const G = (x, y) => (x >= 0 && y >= 0 && x < WD.W && y < WD.H ? WD.fg[y * WD.W + x] : 0);
    const sig = (cx, cy) => { let h = 7; for (let y = cy * CH - 2; y < cy * CH + CH + 2; y++) for (let x = cx * CH - 2; x < cx * CH + CH + 2; x++) h = (h * 31 + G(x, y)) | 0; return h; };
    const paint = (cx, cy) => {
      const c = document.createElement('canvas'); c.width = c.height = CH * TS * SC; const g = c.getContext('2d'); g.scale(SC, SC);
      const T2 = T(), x0 = cx * CH, y0 = cy * CH, shp = (x, y) => RW.v3shapeAt(x, y);
      for (let y = y0 - 1; y < y0 + CH; y++) for (let x = x0 - 1; x < x0 + CH; x++) {
        const a = T2[G(x, y)]; if (!natural(a)) continue;
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const b = T2[G(x + dx, y + dy)]; if (!natural(b) || b === a) continue;
          if (shp(x, y) || shp(x + dx, y + dy)) continue;
          const sx = (x + dx - x0) * TS, sy = (y + dy - y0) * TS;
          for (let k = 0; k < 10; k++) {   // 3.30 (McKay): about 40% less blending
            const h = RW.hash2(x * 7 + k, y * 3 + dx, 601), h2 = RW.hash2(x + k * 13, y, 602), along = Math.floor(h * 8) * 2, deep = Math.floor(h2 * h2 * 5) * 1.6;
            const into = k % 2, sz = h2 < 0.3 ? 3 : 2;
            g.fillStyle = colOf(into ? b : a, k);
            if (dx) g.fillRect(into ? sx - deep - sz : sx + deep, sy + along, sz, 2); else g.fillRect(sx + along, into ? sy - deep - sz : sy + deep, 2, sz);
          }
        }
      }
      return c;
    };
    const baseTiles = WD.drawTiles;
    WD.drawTiles = function (g, cam, vw, vh) {
      const r = baseTiles.apply(this, arguments);
      if (!(WD.def && WD.def.id === 'rock') || (RW.v3zoom && RW.v3zoom.far())) return r;
      if (fgRef !== WD.fg) { fgRef = WD.fg; cache.clear(); }
      const ox = -Math.round(cam.x), oy = -Math.round(cam.y), S = CH * TS;
      const cx0 = Math.floor(cam.x / S), cx1 = Math.floor((cam.x + vw) / S), cy0 = Math.floor(cam.y / S), cy1 = Math.floor((cam.y + vh) / S);
      g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const k = cx + ',' + cy, h = sig(cx, cy); let e = cache.get(k);
        if (!e || e.h !== h) { e = { h, c: paint(cx, cy) }; cache.set(k, e); }
        g.drawImage(e.c, cx * S + ox, cy * S + oy, S, S);
      }
      g.restore();
      if (cache.size > 160) { const keep = new Set(); for (let cy = cy0 - 2; cy <= cy1 + 2; cy++) for (let cx = cx0 - 2; cx <= cx1 + 2; cx++) keep.add(cx + ',' + cy); cache.forEach((_, k) => { if (!keep.has(k)) cache.delete(k); }); }
      return r;
    };
  }
})();

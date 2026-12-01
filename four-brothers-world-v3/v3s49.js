// © 2026 Isaac Flake. All Rights Reserved.
// v3s49 (3.32.0): less lag zoomed out (McKay). At 2x and 3x out every block was drawn again each frame, and the
// number of blocks grows with the square of the zoom. Now the blocks are drawn once into a picture a margin bigger
// than the screen, and that picture is reused: it is redrawn only when you move past the margin, a block changes,
// the zoom changes, or a quarter second has passed (so animated blocks still move). Off: localStorage v3_tilecache = 0.
(function (RW) {
  'use strict';
  const WD = RW.world, TS = RW.TILE;
  if (!WD || !WD.drawTiles || typeof document === 'undefined') return;
  let on = true; try { on = RW.store.get('v3_tilecache', 1) !== 0; } catch (e) { /* default on */ }
  RW.v3tileCache = { get on() { return on; }, set on(v) { on = !!v; C.ok = false; try { RW.store.set('v3_tilecache', on ? 1 : 0); } catch (e) { /* ignore */ } } };
  const M = 8 * TS;                       // margin, world units
  const REFRESH = 0.25;                   // seconds
  const C = { cv: null, g: null, x: 0, y: 0, w: 0, h: 0, scale: 0, t: -1, ok: false, stage: null };
  const use = () => { const z = RW.v3zoom ? RW.v3zoom.get() : 1, low = RW.v3perf && RW.v3perf.zoomLow; return on && z >= (low ? 1.5 : 2) && z < 4; };   // 1.5x gained nothing (but Low zoomed-out detail uses it there too)
  // any block change redraws the picture
  ['set', 'setFg', 'setBg', 'setTile'].forEach((k) => { if (typeof WD[k] === 'function') { const b = WD[k]; WD[k] = function () { C.ok = false; return b.apply(this, arguments); }; } });
  const baseTiles = WD.drawTiles;
  WD.drawTiles = function (g, cam, vw, vh, time) {
    if (!use() || !RW.view || !cam) return baseTiles.apply(this, arguments);
    const v = RW.view, sc = v.scale || 1, now = time || 0;
    const inside = cam.x >= C.x && cam.y >= C.y && cam.x + vw <= C.x + C.w && cam.y + vh <= C.y + C.h;
    if (!C.ok || sc !== C.scale || !inside || now - C.t > (RW.v3perf && RW.v3perf.zoomLow ? REFRESH * 2.5 : REFRESH) || now < C.t || WD.def !== C.stage) {
      const w = vw + 2 * M, h = vh + 2 * M, pw = Math.ceil(w * sc), ph = Math.ceil(h * sc);
      if (!C.cv) { C.cv = document.createElement('canvas'); C.g = C.cv.getContext('2d'); }
      if (C.cv.width !== pw || C.cv.height !== ph) { C.cv.width = pw; C.cv.height = ph; } else C.g.clearRect(0, 0, pw, ph);
      // whole screen pixels, so the reused picture lines up exactly
      C.x = Math.floor((cam.x - M) * sc) / sc; C.y = Math.floor((cam.y - M) * sc) / sc; C.w = w; C.h = h; C.scale = sc; C.t = now; C.stage = WD.def; C.ok = true;
      const cg = C.g; cg.setTransform(sc, 0, 0, sc, 0, 0); cg.imageSmoothingEnabled = false;
      try { baseTiles.call(this, cg, { x: C.x, y: C.y }, w, h, time); } catch (e) { C.ok = false; return baseTiles.apply(this, arguments); }
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.drawImage(C.cv, Math.round((C.x - cam.x) * sc), Math.round((C.y - cam.y) * sc));
    g.restore();
  };
})(window.RW);

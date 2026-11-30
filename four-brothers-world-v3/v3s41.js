// © 2026 Isaac Flake. All Rights Reserved.
// v3s41 (3.30.0): quick fixes McKay asked for.
//  * The hero maker gets a Back button (top left) and Esc: back to the character list, asking "Discard changes?"
//    first if anything was changed.
//  * Bridges (town and cave): where one piece sits a row above or below the next they only touched at the corners
//    and looked like floating planks with gaps. Little stairs now fill each of those gaps (walking already steps
//    between rows: v3s37).
(function (RW) {
  'use strict';
  const U = RW.ui;
  if (!U || typeof document === 'undefined') return;
  const cr = document.getElementById('creator');
  if (!cr) return;
  let dirty = false;
  const css = document.createElement('style');
  css.textContent = '#v3cback { position: fixed; top: 10px; left: 12px; z-index: 60; }';
  document.head.appendChild(css);
  const back = document.createElement('button');
  back.id = 'v3cback'; back.type = 'button'; back.className = 'btn'; back.textContent = '← Back';
  cr.appendChild(back);
  function goBack() {
    if (dirty && !confirm('Discard changes?')) return;
    dirty = false; RW.audio && RW.audio.sfx && RW.audio.sfx('ui');
    if (RW.v3creatorBack) RW.v3creatorBack(); else { cr.classList.add('hidden-ui'); U.showTitle && U.showTitle(); }
  }
  back.onclick = (e) => { e.stopPropagation(); goBack(); };
  // anything clicked or typed in the maker (other than Back) counts as a change
  const mark = (e) => { if (e.target !== back) dirty = true; };
  cr.addEventListener('click', mark, true); cr.addEventListener('input', mark, true);
  const baseShow = U.showCreator;
  U.showCreator = function () { dirty = false; return baseShow.apply(this, arguments); };
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || cr.classList.contains('hidden-ui')) return;
    e.stopImmediatePropagation(); e.preventDefault(); goBack();
  }, true);

  // ---- bridge stairs ----
  const WD = RW.world, TS = RW.TILE;
  if (WD && WD.drawTiles) {
    const keyOf = (id) => { const t = RW.TILES[id]; return t && (t.key === 'walkway' || t.key === 'ropebridge' || t.key === 'woodplat') ? t.key : null; };
    const COLS = { walkway: ['#7d787e', '#9a959c', '#3d3a42'], ropebridge: ['#8a6a44', '#b08a5a', '#4a3420'], woodplat: ['#8a6a44', '#b08a5a', '#4a3420'] };
    const baseTiles = WD.drawTiles;
    WD.drawTiles = function (g, cam, vw, vh) {
      const r = baseTiles.apply(this, arguments);
      if (!WD.def || WD.def.id !== 'rock' || (RW.v3zoom && RW.v3zoom.far()) || !WD.fg) return r;
      const x0 = Math.max(0, Math.floor(cam.x / TS) - 1), y0 = Math.max(0, Math.floor(cam.y / TS) - 1), x1 = Math.min(WD.W - 2, Math.ceil((cam.x + vw) / TS) + 1), y1 = Math.min(WD.H - 2, Math.ceil((cam.y + vh) / TS) + 1);
      const at = (x, y) => keyOf(WD.fg[y * WD.W + x]);
      const free = (x, y) => { const t = RW.TILES[WD.fg[y * WD.W + x]]; return t && !t.solid && !keyOf(WD.fg[y * WD.W + x]); };
      const step = (k, sx, sy) => { const c = COLS[k]; g.fillStyle = c[0]; g.fillRect(sx, sy, 6, 4); g.fillStyle = c[1]; g.fillRect(sx, sy, 6, 1); g.fillStyle = c[2]; g.fillRect(sx, sy + 4, 6, 1); };
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const k = at(x, y); if (!k) continue;
        // the next piece to the right is a row lower: steps go down through the cell right of this one
        if (!at(x + 1, y) && at(x + 1, y + 1) && free(x + 1, y)) { const sx = (x + 1) * TS - Math.round(cam.x), sy = y * TS - Math.round(cam.y); step(k, sx, sy + 4); step(k, sx + 5, sy + 8); step(k, sx + 10, sy + 12); }
        // the next piece to the right is a row higher: steps go up through the cell above this one's right end
        if (!at(x + 1, y) && at(x + 1, y - 1) && free(x, y - 1)) { const sx = x * TS - Math.round(cam.x), sy = y * TS - Math.round(cam.y); step(k, sx + 1, sy - 4); step(k, sx + 6, sy - 8); step(k, sx + 11, sy - 12); }
      }
      return r;
    };
  }
})(window.RW);

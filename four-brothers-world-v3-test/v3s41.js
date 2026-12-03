// © 2026 Isaac Flake. All Rights Reserved.
// v3s41 (3.30.0): quick fixes McKay asked for.
//  * The hero maker gets a Back button (top left) and Esc: back to the character list, asking "Discard changes?"
//    first if anything was changed.
//  * Bridges (town and cave): where one piece sits a row above or below the next, stairs (6 steps per block) join them,
//    with no ledges inside a run of stairs (walking already steps between rows: v3s37).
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

  // ---- bridge stairs (3.30.2, McKay): 6 steps per block. Where a piece is a row below or above the one to its left, its own
  // column shows the stairs down (or up) from that piece; where the stairs keep going, the flat plank is left out, so a run of
  // stairs has no little ledges in it. ----
  const WD = RW.world, A = RW.art, TS = RW.TILE;
  const keyOf = (id) => { const t = RW.TILES[id]; return t && (t.key === 'walkway' || t.key === 'ropebridge' || t.key === 'woodplat') ? t.key : null; };
  const at = (x, y) => (WD && x >= 0 && y >= 0 && x < WD.W && y < WD.H && WD.fg ? keyOf(WD.fg[y * WD.W + x]) : null);
  const fromLeft = (x, y) => (at(x - 1, y) ? 0 : at(x - 1, y - 1) ? 1 : at(x - 1, y + 1) ? -1 : 0);
  const E_OK = () => !!(RW.ent && RW.ent.move);
  if (WD && A && A.drawDecor) {
    const keyOf2 = (id) => { const t = RW.TILES[id]; return t && (t.key === 'walkway' || t.key === 'ropebridge' || t.key === 'woodplat') ? t.key : null; };
    const COLS = { walkway: ['#7d787e', '#9a959c', '#3d3a42'], ropebridge: ['#8a6a44', '#b08a5a', '#4a3420'], woodplat: ['#8a6a44', '#b08a5a', '#4a3420'] };
    const N = 6, SW = TS / N;
    // which way this piece is reached from the left: +1 down from the piece up-left, -1 up from the piece down-left, 0 level/none
    const steps = (g, k, sx, sy, dir) => { const c = COLS[k]; for (let i = 0; i < N; i++) { const x0 = Math.round(sx + i * SW), x1 = Math.round(sx + (i + 1) * SW), y = Math.round(dir > 0 ? sy - TS + (i + 1) * SW : sy + TS - (i + 1) * SW); g.fillStyle = c[0]; g.fillRect(x0, y, x1 - x0, 4); g.fillStyle = c[1]; g.fillRect(x0, y, x1 - x0, 1); g.fillStyle = c[2]; g.fillRect(x0, y + 4, x1 - x0, 1); } };
    const baseDecor = A.drawDecor;
    A.drawDecor = function (g, t, sx, sy, time, stage, x, y) {
      const k = t && (t.key === 'walkway' || t.key === 'ropebridge' || t.key === 'woodplat') ? t.key : null;
      if (!k || !WD.def || WD.def.id !== 'rock' || x == null || !WD.fg) return baseDecor.apply(this, arguments);
      const dir = fromLeft(x, y), next = fromLeft(x + 1, y + (dir || 0));
      if (dir) {
        // a column with stairs never shows its flat plank too: that made a ledge behind the steps (McKay 3.30.5); the last step
        // lands exactly at the next piece's height, so the walkway carries straight on
        steps(g, k, sx, sy, dir); void next; return;
      }
      return baseDecor.apply(this, arguments);
    };
  }
  // ---- walking the stairs (3.30.2, McKay): your feet follow the steps' slope instead of dropping (or popping up) a whole row ----
  if (WD && E_OK()) {
    const E = RW.ent, baseMove = E.move;
    E.move = function (o, dt, opts) {
      const r = baseMove.call(this, o, dt, opts);
      if (!opts || !opts.step || opts.drop || o.climbing || !WD.def || WD.def.id !== 'rock' || !WD.fg || !(o.vy >= 0)) return r;
      const fx = o.x + o.w / 2, cx = Math.floor(fx / TS), frac = (fx - cx * TS) / TS, feet = o.y + o.h;
      for (let ry = Math.floor(feet / TS) - 1; ry <= Math.floor(feet / TS) + 2; ry++) {
        if (!at(cx, ry)) continue;
        const dir = fromLeft(cx, ry); if (!dir) continue;
        const surf = dir > 0 ? (ry - 1) * TS + frac * TS : (ry + 1) * TS - frac * TS;   // down-right: from the row above to this one; up-right: from the row below
        if (feet > surf - 12 && feet < surf + 20 && !WD.solid(cx, Math.floor((surf - o.h) / TS))) { o.y = surf - o.h - 0.01; o.vy = 0; if (r) r.ground = true; o.ground = true; break; }
      }
      return r;
    };
  }
})(window.RW);

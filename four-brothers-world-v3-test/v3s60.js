// © 2026 Isaac Flake. All Rights Reserved.
// v3s60 (3.44 test branch): less bare caves (McKay 2026-12-02), small-block worlds only. Looks only: nothing here is mined
// or saved; it all follows the rock it sits on.
//  * Moss like grass on every face of natural rock that is open: a mossy top on floors (a couple of pixels, ragged), a thin
//    mossy underside on ceilings, a little way up the sides of walls. Each layer has its own: green at the top and on the
//    surface, pink in Coral, teal in Kelp, orange-ash in Scald, pale in Bone, purple in the Void.
//  * Tufts of it stick up from floors and hang from ceilings, and sway gently (more when you walk through).
//  * Other things lie about: pebbles and rubble, roots and vines hanging from ceilings, small mushrooms and flowers, and
//    per layer bones, shells or crystals.
//  * (v3s59 also makes every one-small-block step a slope you walk up smoothly.)
(function (RW) {
  'use strict';
  const WD = RW.world, F = RW.v3fine, P = RW.player, TS = RW.TILE, C = TS / 3;
  if (!WD || !F) return;
  const H = (a, b, s) => RW.hash2(a, b, s);
  // moss colours per layer (j: 6 top/surface, 5 Coral, 4 Kelp, 3 Scald, 2 Bone, 1 Void, 0 the Heart Chamber)
  const MOSS = {
    6: [[40, 82, 30], [74, 132, 48], [118, 178, 70]], 5: [[112, 36, 64], [178, 78, 114], [222, 128, 158]], 4: [[26, 90, 82], [48, 144, 130], [92, 192, 172]],
    3: [[104, 48, 24], [166, 90, 46], [208, 138, 78]], 2: [[124, 116, 96], [186, 178, 148], [226, 218, 192]], 1: [[64, 36, 104], [114, 72, 166], [160, 118, 210]], 0: [[64, 36, 104], [114, 72, 166], [160, 118, 210]],
  };
  const layerJ = new Map();
  function jOf(tx, ty) {
    const k = ty * 4096 + tx; let j = layerJ.get(k); if (j != null) return j;
    const L = RW.v3ringsLib; j = 6; try { if (L && L.on && ty >= L.TOP[0]) { const r = L.regionAt(tx, ty); j = r && r.j != null ? Math.min(6, r.j) : 6; } } catch (e) { j = 6; }
    if (layerJ.size > 200000) layerJ.clear(); layerJ.set(k, j); return j;
  }
  { const bi = WD.init; WD.init = function () { const r = bi.apply(this, arguments); layerJ.clear(); anchors.clear(); return r; }; }

  // ---------------- moss on the block (asked by v3s57's painter for natural blocks) ----------------
  F.moss = function (c, tx, ty, cx, cy, lx, ly, cw, ch, up, dn, lf, rt, wx, wy, shp) {
    if (shp) return c;
    const M = MOSS[jOf(tx, ty)] || MOSS[6];
    let k = -1;
    if (up && ly <= 1 + (H(wx, cy, 6001) > 0.45 ? 1 : 0)) k = H(wx, wy, 6002) < 0.18 ? 0 : H(wx, wy, 6003) > 0.75 ? 2 : 1;   // a ragged mossy top
    else if (dn && ly >= ch - 1 && H(wx, cy, 6004) > 0.25) k = H(wx, wy, 6005) < 0.3 ? 0 : 1;                                  // a thin mossy underside
    else if (((lf && lx === 0) || (rt && lx === cw - 1)) && H(cx, cy, 6006) < 0.4 && ly < ch - 1 - Math.floor(H(cx, cy, 6007) * 3)) k = H(wx, wy, 6008) < 0.4 ? 0 : 1;   // a little up the sides
    return k < 0 ? c : M[k].slice();
  };

  // ---------------- things on and under the rock (worked out per chunk, drawn each frame so they can sway) ----------------
  const CT = 8, anchors = new Map();
  F.onDirty = (tx, ty) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) anchors.delete(Math.floor((tx + dx) / CT) + ',' + Math.floor((ty + dy) / CT)); };
  const op = (x, y) => F.cellAt(x, y) === -1 && !(F.platAt && F.platAt(x, y));
  function build(kx, ky) {
    const list = [], c0 = kx * CT * 3, r0 = ky * CT * 3;
    for (let cy = r0; cy < r0 + CT * 3; cy++) for (let cx = c0; cx < c0 + CT * 3; cx++) {
      const id = F.cellAt(cx, cy); if (id === -1 || !F.isNat(id)) continue;
      if (F.effShape && F.effShape(cx, cy)) continue;
      const tx = Math.floor(cx / 3), ty = Math.floor(cy / 3), j = jOf(tx, ty), h = H(cx, cy, 6100), h2 = H(cx, cy, 6101);
      if (op(cx, cy - 1)) {   // a floor
        if (h < 0.55) list.push({ k: 'tuft', cx, cy, j, h: h2 });
        else if (h < 0.61) list.push({ k: 'pebble', cx, cy, j, h: h2 });
        else if (h < 0.645) list.push({ k: h2 < 0.5 ? 'mush' : 'flower', cx, cy, j, h: H(cx, cy, 6102) });
        else if (h < 0.67) list.push({ k: j === 2 ? 'bone' : j === 5 || j === 4 ? 'shell' : j <= 1 || j === 3 ? 'crystal' : 'pebble', cx, cy, j, h: h2 });
      }
      if (op(cx, cy + 1)) {   // a ceiling
        if (h2 < 0.36) list.push({ k: 'hang', cx, cy, j, h });
        else if (h2 < 0.42) list.push({ k: H(cx, cy, 6103) < 0.5 ? 'root' : 'vine', cx, cy, j, h, len: 4 + Math.floor(H(cx, cy, 6104) * 10) });
      }
    }
    return list;
  }
  const rgb = (a, f) => 'rgb(' + Math.round(Math.min(255, a[0] * (f || 1))) + ',' + Math.round(Math.min(255, a[1] * (f || 1))) + ',' + Math.round(Math.min(255, a[2] * (f || 1))) + ')';
  const MUSH = { 6: ['#c8b8a0', '#b04a38'], 5: ['#e8c8d0', '#d0507a'], 4: ['#c8e8d8', '#3a9a88'], 3: ['#d8b890', '#c06a30'], 2: ['#e8e0c8', '#8a8070'], 1: ['#c8b8e8', '#7a4ab8'], 0: ['#c8b8e8', '#7a4ab8'] };
  const FLOW = { 6: '#e8d860', 5: '#ff9ab8', 4: '#a0f0e0', 3: '#ffb060', 2: '#f0f0e0', 1: '#d0a0ff', 0: '#d0a0ff' };
  const CRYS = { 3: ['#ff9a50', '#ffd0a0'], 1: ['#a070e0', '#e0c8ff'], 0: ['#a070e0', '#e0c8ff'] };
  const bTiles = WD.drawTiles;
  WD.drawTiles = function (g, cam, vw, vh, time) {
    const r = bTiles.apply(this, arguments);
    if (!F.on || (RW.v3zoom && RW.v3zoom.far())) return r;
    const ox = -Math.round(cam.x), oy = -Math.round(cam.y), t = time || performance.now() / 1000;
    const k0 = Math.floor(cam.x / (CT * TS)), k1 = Math.floor((cam.x + vw) / (CT * TS)), j0 = Math.floor(cam.y / (CT * TS)), j1 = Math.floor((cam.y + vh) / (CT * TS));
    const px = P.x + P.w / 2, pf = P.y + P.h; let built = 0;
    g.save(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x + ox, y + oy, w, h); };
    for (let ky = j0; ky <= j1; ky++) for (let kx = k0; kx <= k1; kx++) {
      const key = kx + ',' + ky; let list = anchors.get(key);
      if (!list) { if (built++ > 4) continue; list = build(kx, ky); anchors.set(key, list); }
      for (const a of list) {
        const x0 = Math.round(a.cx * C), x1 = Math.round((a.cx + 1) * C), yT = Math.round(a.cy * C), yB = Math.round((a.cy + 1) * C), M = MOSS[a.j] || MOSS[6];
        // sway: a slow breeze, and a push away from you when you walk through
        const near = Math.abs(px - (x0 + x1) / 2) < 10 && Math.abs(pf - yT) < 14 ? Math.sign((x0 + x1) / 2 - px) * 1.5 : 0;
        const sw = (k) => Math.round(Math.sin(t * 1.6 + a.h * 6.28 + k) * 0.7 + near);
        if (a.k === 'tuft') { const n = 2 + Math.floor(a.h * 2); for (let q = 0; q < n; q++) { const bx = x0 + Math.floor(H(a.cx, q, 6110) * (x1 - x0)), hh = 2 + Math.floor(H(a.cx, a.cy + q, 6111) * 3); for (let y = 1; y <= hh; y++) R(bx + (y >= hh - 1 ? sw(q) : 0), yT - y, 1, 1, rgb(y === hh ? M[2] : M[1])); } }
        else if (a.k === 'hang') { const n = 1 + Math.floor(a.h * 3); for (let q = 0; q < n; q++) { const bx = x0 + Math.floor(H(a.cx, q, 6112) * (x1 - x0)), hh = 1 + Math.floor(H(a.cx, a.cy + q, 6113) * 4); for (let y = 0; y < hh; y++) R(bx + (y >= hh - 1 ? sw(q) : 0), yB + y, 1, 1, rgb(y === hh - 1 ? M[0] : M[1])); } }
        else if (a.k === 'root' || a.k === 'vine') { const col = a.k === 'root' ? ['#4a3426', '#6a4a32'] : [rgb(M[0]), rgb(M[1])]; const bx = x0 + 2; for (let y = 0; y < a.len; y++) { const s = Math.round(Math.sin(t * 1.2 + a.h * 6 + y * 0.4) * Math.min(2, y / 4)) + (y > a.len / 2 ? Math.round(near) : 0); R(bx + s, yB + y, 1, 1, col[y % 3 === 0 ? 1 : 0]); if (a.k === 'vine' && y % 4 === 2) R(bx + s + (y % 8 === 2 ? 1 : -1), yB + y, 1, 1, rgb(M[2])); } }
        else if (a.k === 'pebble') { const n = 1 + Math.floor(a.h * 3); for (let q = 0; q < n; q++) { const bx = x0 + Math.floor(H(a.cx, q, 6114) * (x1 - x0 - 1)), w = H(a.cx, q, 6115) < 0.5 ? 1 : 2; R(bx, yT - 1, w, 1, q % 2 ? '#7a7680' : '#5a5660'); if (w === 2) R(bx, yT - 1, 1, 1, '#9a96a0'); } }
        else if (a.k === 'mush') { const m = MUSH[a.j] || MUSH[6], bx = x0 + 1 + sw(0) * 0; R(bx + 1, yT - 2, 1, 2, m[0]); R(bx, yT - 3, 3, 1, m[1]); }
        else if (a.k === 'flower') { const bx = x0 + 2; R(bx + sw(0), yT - 3, 1, 1, FLOW[a.j] || FLOW[6]); R(bx, yT - 2, 1, 2, rgb(M[1])); }
        else if (a.k === 'bone') { R(x0, yT - 1, 4, 1, '#e8e0c8'); R(x0, yT - 2, 1, 1, '#e8e0c8'); R(x0 + 3, yT - 2, 1, 1, '#d0c8b0'); }
        else if (a.k === 'shell') { R(x0 + 1, yT - 1, 3, 1, a.j === 5 ? '#e8a0b0' : '#a0d0c8'); R(x0 + 2, yT - 2, 1, 1, '#f8e0e8'); }
        else if (a.k === 'crystal') { const cc = CRYS[a.j] || ['#70c0e0', '#d0f0ff']; R(x0 + 2, yT - 3, 1, 3, cc[0]); R(x0 + 3, yT - 2, 1, 2, cc[0]); R(x0 + 2, yT - 3, 1, 1, cc[1]); }
      }
    }
    g.restore();
    if (anchors.size > 300) anchors.forEach((_, key) => { const [kx, ky] = key.split(',').map(Number); if (kx < k0 - 3 || kx > k1 + 3 || ky < j0 - 3 || ky > j1 + 3) anchors.delete(key); });
    return r;
  };
})(window.RW);

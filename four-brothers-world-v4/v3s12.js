// © 2026 Isaac Flake. All Rights Reserved.
// 4 Brothers World V3 — part 12: realistic lighting in Rock World.
//  * Full-block light: one light level per block, drawn without smoothing (fast).
//  * Coloured light: torches, crystals and glowstones tint the rock their colour (the light grid is coloured).
//  * Block shading: faces of blocks that look toward the light are lit, faces turned away are dark, and rock deep inside
//    a wall fades into shadow; air beside walls gets soft corner shadows (ambient occlusion).
//  * Shadows: heroes, monsters, townsfolk and the Leviathan's head drop soft shadows on the floor, pushed away from the light.
//  * Settings > Lighting: "Fancy lighting" (on by default). If the game drops below 45 fps for a while it turns itself down
//    (first shading and shadows, then smoothing) and says so.
(function (RW) {
  'use strict';
  const WD = RW.world, E = RW.ent, P = RW.player, U = RW.ui, TS = RW.TILE;
  if (!WD || !E) return;
  // 3.30 (McKay): simpler, faster lighting by default: blocky per-block light, the block shading and seam blending kept,
  // the shading layer worked out less often, no floor shadows. "Fancy lighting" in Settings is the old full version (off by default).
  const KEY = 'v3_fancylight2';
  let pref = RW.store ? RW.store.get(KEY, false) === true : false, level = 2; // 2 full, 1 smooth only, 0 off
  const rock = () => WD.def && WD.def.id === 'rock';
  const on = () => rock() && (pref ? level > 0 : true);
  const fancy = () => pref && level >= 2;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.ctx = c.getContext('2d'); return c; };
  const SUB = 2;
  let A1 = mk(4, 4), A2 = mk(4, 4), SH = mk(4, 4), HL = mk(4, 4), shImg = null, hlImg = null, frame = 0;

  // ---------------- smooth, coloured light (replaces the light picture the base game draws) ----------------
  const OFF = mk(4, 4), MASK = mk(4, 4), K8 = 8; let maskImg = null;
  function smoothBlocks(raw, g, img, x, y, w, h, vx, vy) {
    const cw = img.width, ch = img.height, FN = RW.v3fine && RW.v3fine.on ? RW.v3fine : null, S3 = FN ? 3 : 1, K = FN ? 9 : K8;   // 3.44: small blocks: masked at their own size; light smooth like the rest of V3 (McKay: lighting like the real V3)
    if (MASK.width !== cw * S3 || MASK.height !== ch * S3) { MASK.width = cw * S3; MASK.height = ch * S3; maskImg = MASK.getContext('2d').createImageData(cw * S3, ch * S3); }
    const m = maskImg.data, mw = cw * S3;
    if (FN) { for (let j = 0; j < ch * 3; j++) for (let i = 0; i < mw; i++) { const c = FN.cellAt(vx * 3 + i, vy * 3 + j); m[(j * mw + i) * 4 + 3] = c !== -1 && FN.isFine(c) ? 255 : 0; } }
    else for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const o = (j * cw + i) * 4 + 3, tx = vx + i, ty = vy + j; m[o] = WD.inb(tx, ty) && WD.solid(tx, ty) ? 255 : 0; }
    MASK.getContext('2d').putImageData(maskImg, 0, 0);
    if (OFF.width !== cw * K || OFF.height !== ch * K) { OFF.width = cw * K; OFF.height = ch * K; }
    const q = OFF.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, OFF.width, OFF.height);
    q.imageSmoothingEnabled = true; q.drawImage(img, 0, 0, OFF.width, OFF.height);               // smooth light
    if (false && FN) { const id = q.getImageData(0, 0, OFF.width, OFF.height), dd = id.data; for (let o = 0; o < dd.length; o += 4) { dd[o] = (dd[o] >> 4) << 4 | 8; dd[o + 1] = (dd[o + 1] >> 4) << 4 | 8; dd[o + 2] = (dd[o + 2] >> 4) << 4 | 8; } q.putImageData(id, 0, 0); }   // 3.44: 16 steps of light
    q.imageSmoothingEnabled = false; q.globalCompositeOperation = 'destination-in'; q.drawImage(MASK, 0, 0, OFF.width, OFF.height);   // only on blocks
    q.globalCompositeOperation = 'destination-over'; q.drawImage(img, 0, 0, OFF.width, OFF.height);   // blocky everywhere else
    q.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = false; raw.call(g, OFF, x, y, w, h); return true;
  }
  const baseDrawLight = WD.drawLight;
  WD.drawLight = function (g, cam) {
    if (!on()) return baseDrawLight.apply(this, arguments);
    const painted = !!(RW.v3paintCfg && RW.v3paintCfg.on);   // 3.42: with v3s55's painted rock the blocky face shading is left out (it paints its own depth)
    try { if ((level >= 2 || !pref) && !painted) shade(g, cam); } catch (e) { /* only a look */ }
    const raw = g.drawImage; let caught = false;
    g.drawImage = function (img, x, y, w, h) {
      if (!caught && arguments.length === 5 && img && img.width < 400) {
        caught = true;
        // full-block light, like old Terraria: one light level per block (creatures, water and open space keep this);
        // 3.43 McKay: on blocks only, the light is slightly smoother (blended at 8 px a block, then masked to solid cells)
        try { const vx = Math.round((x + cam.x) / TS), vy = Math.round((y + cam.y) / TS); if (!cam || (RW.v3dbg && RW.v3dbg.blockyLight) || !smoothBlocks(raw, g, img, x, y, w, h, vx, vy)) throw 0; }
        catch (e) { g.imageSmoothingEnabled = false; raw.call(this, img, x, y, w, h); }
        return;
      }
      return raw.apply(this, arguments);
    };
    try { return baseDrawLight.apply(this, arguments); } finally { g.drawImage = raw; }
  };

  // ---------------- block shading and corner shadows ----------------
  const solidAt = (x, y) => { const t = RW.TILES[WD.get(x, y)]; return !!(t && t.solid && !t.decor && !(RW.v3shapeAt && RW.v3shapeAt(x, y))); }; // 3.21: slopes and half blocks shade like the open space they mostly are
  const L = (x, y) => (WD.lightAt ? WD.lightAt(x * TS + 8, y * TS + 8) : 0.5);
  function shade(g, cam) {
    if (RW.v3fine && RW.v3fine.on) return shadeFine(g, cam);
    const tx0 = Math.floor(cam.x / TS) - 1, ty0 = Math.floor(cam.y / TS) - 1, tw = Math.ceil(RW.view.w / TS) + 3, th = Math.ceil(RW.view.h / TS) + 3;
    const W2 = tw * SUB, H2 = th * SUB;
    if (SH.width !== W2 || SH.height !== H2) { SH = mk(W2, H2); HL = mk(W2, H2); shImg = SH.ctx.createImageData(W2, H2); hlImg = HL.ctx.createImageData(W2, H2); frame = 0; }
    if ((frame++ % (pref ? 3 : 8)) === 0 || SH.__x !== tx0 || SH.__y !== ty0) {
      SH.__x = tx0; SH.__y = ty0;
      const s = shImg.data, h = hlImg.data; s.fill(255); for (let i = 3; i < h.length; i += 4) h[i] = 0;
      const put = (px, py, v, hl) => { if (px < 0 || py < 0 || px >= W2 || py >= H2) return; const o = (py * W2 + px) * 4; const m = Math.max(0, Math.min(255, Math.round(255 * v))); if (m < s[o]) { s[o] = s[o + 1] = s[o + 2] = m; } if (hl) { h[o] = 255; h[o + 1] = 245; h[o + 2] = 225; h[o + 3] = Math.max(h[o + 3], Math.round(hl * 255)); } };
      // 3.42 (McKay): rock fades slowly to black the more layers of blocks it is from open space: distance (in blocks, up to
      // 7) from the nearest open cell, found once per refresh over the view plus a margin
      const MG = 7, DW = tw + MG * 2, DH = th + MG * 2, dist = new Uint8Array(DW * DH).fill(99), q = [];
      for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) { const x = tx0 - MG + i, y = ty0 - MG + j; if (!WD.inb(x, y) || !solidAt(x, y)) { dist[j * DW + i] = 0; q.push(j * DW + i); } }
      for (let qi = 0; qi < q.length; qi++) { const c = q[qi], ci = c % DW, cj = (c / DW) | 0, nd = dist[c] + 1; if (nd > 7) continue;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= DW || nj >= DH) continue; const n = nj * DW + ni; if (dist[n] > nd) { dist[n] = nd; q.push(n); } } }
      const depthOf = (i, j) => dist[(j + MG) * DW + i + MG];
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
        const x = tx0 + i, y = ty0 + j; if (!WD.inb(x, y)) continue;
        const sol = solidAt(x, y), bx = i * SUB, by = j * SUB;
        if (sol) {
          const up = !solidAt(x, y - 1), dn = !solidAt(x, y + 1), lf = !solidAt(x - 1, y), rt = !solidAt(x + 1, y);
          if ((!up && !dn && !lf && !rt) || (RW.v3noRim && RW.v3noRim(x, y))) { // inside a wall: the deeper, the darker (3.33: painted areas such as Grindmaw's den shade like this too, no lit rim)
            const dd = Math.min(8, depthOf(i, j)), v = dd >= 6 ? 0.02 : 0.72 * Math.pow(0.6, dd - 1);   // McKay: 2 blocks deeper, 5 steps: 0.72, 0.43, 0.26, 0.16, 0.09, then black
            for (let a = 0; a < SUB; a++) for (let b = 0; b < SUB; b++) put(bx + a, by + b, v); continue;
          }
          // faces toward the light get a rim of light, faces away a band of shade
          const lc = L(x, y), lu = up ? L(x, y - 1) : 0, ld = dn ? L(x, y + 1) : 0, ll = lf ? L(x - 1, y) : 0, lr = rt ? L(x + 1, y) : 0, mx = Math.max(lu, ld, ll, lr, 0.001);
          const face = (open, lv, fn) => { if (!open) return; const k = lv / mx; for (let a = 0; a < SUB; a++) { if (k > 0.75 && lv > 0.12) fn(a, 0, 1, Math.min(0.5, (lv - 0.08) * 0.8)); else fn(a, 0, 0.78, 0); fn(a, 1, k > 0.75 ? 0.97 : 0.86, 0); } };
          face(up, lu, (a, d, v, hl) => put(bx + a, by + d, v, hl));
          face(dn, ld, (a, d, v, hl) => put(bx + a, by + SUB - 1 - d, v * 0.96, hl * 0.6));
          face(lf, ll, (a, d, v, hl) => put(bx + d, by + a, v, hl));
          face(rt, lr, (a, d, v, hl) => put(bx + SUB - 1 - d, by + a, v, hl));
          for (let a = 0; a < SUB; a++) for (let b = 0; b < SUB; b++) put(bx + a, by + b, lc < 0.04 ? 0.8 : 0.9);   // 3.42: edge blocks no brighter than the rock behind them
        } else {
          // air: soft shadow in corners where walls meet
          const u = solidAt(x, y - 1), d = solidAt(x, y + 1), l = solidAt(x - 1, y), r = solidAt(x + 1, y);
          const ul = solidAt(x - 1, y - 1), ur = solidAt(x + 1, y - 1), dl = solidAt(x - 1, y + 1), dr = solidAt(x + 1, y + 1);
          for (let a = 0; a < SUB; a++) for (let b = 0; b < SUB; b++) {
            const fx = (a + 0.5) / SUB, fy = (b + 0.5) / SUB; let v = 1;
            if (u) v -= 0.16 * (1 - fy); if (d) v -= 0.22 * fy; if (l) v -= 0.14 * (1 - fx); if (r) v -= 0.14 * fx;
            if (ul && !u && !l) v -= 0.1 * Math.max(0, 1 - Math.hypot(fx, fy) * 1.6); if (ur && !u && !r) v -= 0.1 * Math.max(0, 1 - Math.hypot(1 - fx, fy) * 1.6);
            if (dl && !d && !l) v -= 0.12 * Math.max(0, 1 - Math.hypot(fx, 1 - fy) * 1.6); if (dr && !d && !r) v -= 0.12 * Math.max(0, 1 - Math.hypot(1 - fx, 1 - fy) * 1.6);
            if (v < 1) put(bx + a, by + b, v);
          }
        }
      }
      SH.ctx.putImageData(shImg, 0, 0); HL.ctx.putImageData(hlImg, 0, 0);
    }
    const dx = tx0 * TS - cam.x, dy = ty0 * TS - cam.y;
    g.save(); g.imageSmoothingEnabled = !!pref;
    g.globalCompositeOperation = 'multiply'; g.drawImage(SH, dx, dy, tw * TS, th * TS);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18; g.drawImage(HL, dx, dy, tw * TS, th * TS);   /* 3.42: a much softer lit rim */
    g.restore();
  }


  // ---------------- 3.44: the same shading for small blocks (one shade pixel per small block) ----------------
  function shadeFine(g, cam) {
    const FN = RW.v3fine, C3 = TS / 3;
    const tx0 = Math.floor(cam.x / TS) - 1, ty0 = Math.floor(cam.y / TS) - 1, tw = Math.ceil(RW.view.w / TS) + 3, th = Math.ceil(RW.view.h / TS) + 3;
    const W3 = tw * 3, H3 = th * 3;
    if (SH.width !== W3 || SH.height !== H3) { SH = mk(W3, H3); HL = mk(W3, H3); shImg = SH.ctx.createImageData(W3, H3); hlImg = HL.ctx.createImageData(W3, H3); frame = 0; }
    if ((frame++ % (pref ? 3 : 8)) === 0 || SH.__x !== tx0 || SH.__y !== ty0) {
      SH.__x = tx0; SH.__y = ty0;
      const s = shImg.data, h = hlImg.data; s.fill(255); for (let i = 3; i < h.length; i += 4) h[i] = 0;
      const cx0 = tx0 * 3, cy0 = ty0 * 3, MG = 21, DW = W3 + MG * 2, DH = H3 + MG * 2;
      const sol = new Uint8Array(DW * DH);
      for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) { const c = FN.cellAt(cx0 - MG + i, cy0 - MG + j); sol[j * DW + i] = c !== -1 && FN.isFine(c) ? 1 : 0; }
      const S = (i, j) => (i < 0 || j < 0 || i >= DW || j >= DH ? 1 : sol[j * DW + i]);
      // depth: small blocks from the nearest open space (rock fades to black 6 old blocks deep, now in 18 small steps)
      const dist = new Uint8Array(DW * DH).fill(99), q = [];
      for (let k = 0; k < DW * DH; k++) if (!sol[k]) { dist[k] = 0; q.push(k); }
      for (let qi = 0; qi < q.length; qi++) { const c = q[qi], ci = c % DW, cj = (c / DW) | 0, nd = dist[c] + 1; if (nd > 20) continue;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= DW || nj >= DH) continue; const n = nj * DW + ni; if (dist[n] > nd) { dist[n] = nd; q.push(n); } } }
      const Lc = (cx, cy) => (WD.lightAt ? WD.lightAt((cx + 0.5) * C3, (cy + 0.5) * C3) : 0.5);
      for (let j = 0; j < H3; j++) for (let i = 0; i < W3; i++) {
        const di = i + MG, dj = j + MG, o = (j * W3 + i) * 4, cx = cx0 + i, cy = cy0 + j;
        const put = (v, hl) => { const m = Math.max(0, Math.min(255, Math.round(255 * v))); if (m < s[o]) { s[o] = s[o + 1] = s[o + 2] = m; } if (hl) { h[o] = 255; h[o + 1] = 245; h[o + 2] = 225; h[o + 3] = Math.max(h[o + 3], Math.round(hl * 255)); } };
        if (sol[dj * DW + di]) {
          const up = !S(di, dj - 1), dn = !S(di, dj + 1), lf = !S(di - 1, dj), rt = !S(di + 1, dj);
          if (!up && !dn && !lf && !rt) { const dd = dist[dj * DW + di], d3 = (dd - 1) / 3; put(dd >= 18 ? 0.02 : 0.78 * Math.pow(0.6, d3)); continue; }
          // McKay: edges catch the light like the real V3: faces toward the light get a lit rim, faces away a band of shade
          const lc = Lc(cx, cy), lu = up ? Lc(cx, cy - 1) : 0, ld = dn ? Lc(cx, cy + 1) : 0, ll = lf ? Lc(cx - 1, cy) : 0, lr = rt ? Lc(cx + 1, cy) : 0, mx = Math.max(lu, ld, ll, lr, 0.001);
          let v = lc < 0.04 ? 0.8 : 0.9, hl = 0;
          for (const [open, lv, w] of [[up, lu, 1], [lf, ll, 0.85], [rt, lr, 0.85], [dn, ld, 0.6]]) { if (!open) continue; const k = lv / mx; if (k > 0.75 && lv > 0.12) hl = Math.max(hl, Math.min(0.5, (lv - 0.08) * 0.8) * w); else v = Math.min(v, 0.78); }
          put(hl ? 1 : v, hl * 2.2);
        } else {
          // open: soft shadow where walls meet
          let v = 1; if (S(di, dj - 1)) v -= 0.1; if (S(di, dj + 1)) v -= 0.14; if (S(di - 1, dj)) v -= 0.08; if (S(di + 1, dj)) v -= 0.08;
          if (v < 1) put(v);
        }
      }
      SH.ctx.putImageData(shImg, 0, 0); HL.ctx.putImageData(hlImg, 0, 0);
    }
    const dx = tx0 * TS - cam.x, dy = ty0 * TS - cam.y;
    g.save(); g.imageSmoothingEnabled = false;
    g.globalCompositeOperation = 'multiply'; g.drawImage(SH, dx, dy, tw * TS, th * TS);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18; g.drawImage(HL, dx, dy, tw * TS, th * TS);
    g.restore();
  }

  // ---------------- soft shadows on the floor, pushed away from the light ----------------
  const baseTiles = WD.drawTiles;
  WD.drawTiles = function (g, cam) {
    const r = baseTiles.apply(this, arguments);
    if (on() && fancy()) try { shadows(g, cam); } catch (e) { /* only a look */ }
    return r;
  };
  function floorBelow(x, y) { const tx = Math.floor(x / TS); let ty = Math.floor(y / TS); for (let k = 0; k < 7; k++, ty++) if (solidAt(tx, ty)) return ty * TS; return null; }
  function dropShadow(g, cam, x, yFeet, w, hgt) {
    const fy = floorBelow(x, yFeet); if (fy == null) return;
    const lift = Math.max(0, fy - yFeet), k = Math.max(0, 1 - lift / 90); if (k <= 0) return;
    const tx = Math.floor(x / TS), ty = Math.floor(fy / TS) - 1, gl = L(tx - 2, ty), gr = L(tx + 2, ty), lv = Math.max(gl, gr, L(tx, ty));
    const push = RW.clamp((gl - gr) * 40, -14, 14), stretch = 1 + Math.min(1.2, Math.abs(gl - gr) * 6);
    const cx = x - cam.x + push * 0.5, cy = fy - cam.y, rx = w * 0.6 * stretch * (0.7 + 0.3 * k), ry = Math.max(1.5, 2.6 * k);
    const a = 0.45 * k * Math.min(1, 0.4 + lv * 2.2);
    const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rx); grd.addColorStop(0, 'rgba(0,0,0,' + a + ')'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.translate(-cx, -cy); g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, rx, 0, 6.283); g.fill(); g.restore();
  }
  function shadows(g, cam) {
    const vis = (x, y) => x > cam.x - 40 && x < cam.x + RW.view.w + 40 && y > cam.y - 40 && y < cam.y + RW.view.h + 60;
    if (RW.game && RW.game.playing && !P.dead) dropShadow(g, cam, P.x + 6, P.y + P.h, 16 * (P.scale ? P.scale() : 1), P.h);
    if (RW.net && RW.net.peers) RW.net.peers.forEach((p) => { if (p.target && p.target.w === WD.def.id && vis(p.x, p.y)) dropShadow(g, cam, p.x + 6, p.y + 28, 16, 28); });
    let n = 0; E.enemies.forEach((e) => { if (n < 12 && !e.dead && vis(e.x, e.y)) { n++; dropShadow(g, cam, e.x + e.w / 2, e.y + e.h, Math.max(10, e.w), e.h); } });
    (E.npcs || []).forEach((n) => { if (vis(n.x, n.y)) dropShadow(g, cam, n.x + n.w / 2, n.y + n.h, Math.max(10, n.w), n.h); });
    const b = E.boss; if (b && !b.dead && vis(b.x, b.y)) dropShadow(g, cam, b.x + b.w / 2, b.y + b.h, b.w, b.h);
  }

  // ---------------- settings and the automatic turn-down ----------------
  const baseOpts = U.renderOpts;
  if (baseOpts) U.renderOpts = function () {
    const r = baseOpts.apply(this, arguments);
    try {
      const box = document.getElementById('optbody'); if (!box) return r;
      const h = document.createElement('div'); h.className = 'label opt-h'; h.textContent = 'Lighting';
      const row = document.createElement('label'); row.className = 'opt-row'; const t = document.createElement('span'); t.textContent = 'Fancy lighting in Rock World: finer shading updated more often and soft shadows under everyone (slower)' + (pref && level < 2 ? ' (turned down to keep the game smooth)' : '');
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = pref;
      cb.onchange = () => { pref = cb.checked; level = 2; slow = 0; if (RW.store) RW.store.set(KEY, pref); U.toast(pref ? 'Fancy lighting on.' : 'Fancy lighting off.'); };
      row.append(t, cb);
      const first = box.querySelector('.opt-h'); const after = first && first.nextElementSibling;
      if (after) { after.after(h); h.after(row); } else box.prepend(h, row);
    } catch (e) { /* settings still work without it */ }
    return r;
  };
  let lastT = 0, avg = 60, slow = 0, told = false;
  const tick = (t) => {
    if (lastT) { const dt = Math.min(0.25, (t - lastT) / 1000); if (dt > 0) avg = avg * 0.95 + (1 / dt) * 0.05; }
    lastT = t;
    if (on() && pref && RW.game && RW.game.playing && !document.hidden) {
      if (avg < 45) slow += 1 / 60; else slow = Math.max(0, slow - 1 / 120);
      if (slow > 3 && level > 0) { level--; slow = 0; avg = 60; if (!told) { told = true; U.toast('Lighting turned down to keep the game smooth. You can switch it in Settings.'); } }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  RW.v3light = { get level() { return level; }, set level(v) { level = v; }, get pref() { return pref; } };
})(window.RW);

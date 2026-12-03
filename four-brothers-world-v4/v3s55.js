// © 2026 Isaac Flake. All Rights Reserved.
// v3s55 (3.42): ores redone, Terraria-style but plain (McKay 2026-12-01: "make them look like Terraria ores", "don't make them
// look odd or flashy", the stone keeps the old look). An ore block is drawn as the stone around it (the most common natural
// stone within 2 blocks, its own old 16x16 picture), with 2-3 chunky clumps of ore pixels: a dark edge, the ore's colour, and
// a lighter pixel or two toward the upper left. No glow, no glint. v3s2 then wears its edges like any rock.
// Also: one ore block still gives one ore, and every ore bar now costs 4 ore (iron and bronze were 3).
// (The painted-stone try from earlier in 3.42 is gone: McKay wants the old pixel look, later with smaller blocks.)
(function (RW) {
  'use strict';
  const WD = RW.world, A = RW.art;
  if (!WD || !A || typeof document === 'undefined') return;
  const hx = (h) => { h = String(h || '#555'); return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
  const H = (a, b, s) => RW.hash2(a, b, s);
  const natStone = (t) => !!(t && t.solid && !t.decor && !t.loot && !t.storage && t.tex !== 'ore' && { rough: 1, layer: 1, sand: 1, soil: 1, soil2: 1, pebble: 1, nodule: 1, spire: 1 }[t.tex]);
  function hostOf(tx, ty, id) {
    // in the deep layers, the layer's own rock (never a coral clump or growth beside it)
    const L = RW.v3ringsLib; if (L && L.on && ty >= L.CUT) { try { const r = L.regionAt(tx, ty), k = r && L.ROCK[r.j]; if (k != null) return typeof k === 'number' ? k : RW.T[k]; } catch (e) { /* fall back */ } }
    const cnt = {}; let best = null, bn = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (!dx && !dy) continue; const j = WD.get(tx + dx, ty + dy); if (!natStone(RW.TILES[j])) continue; cnt[j] = (cnt[j] || 0) + 1; if (cnt[j] > bn) { bn = cnt[j]; best = j; } }
    return best != null ? best : (RW.T.stone != null ? RW.T.stone : id);
  }
  // 4 clump layouts per ore, so neighbouring ore blocks differ
  // 8 clump layouts per ore (3-4 small chunky clumps, about 35% of the block), so neighbouring ore blocks differ
  const LAYOUTS = []; for (let v = 0; v < 8; v++) { const n = 3 + (H(v, 1, 5) > 0.5 ? 1 : 0), L = []; for (let k = 0; k < n; k++) L.push([2.5 + H(v, k, 11) * 11, 2.5 + H(v, k, 12) * 11, 1.6 + H(v, k, 13) * 1.1]); LAYOUTS.push(L); }
  const memo = new Map(), glintMemo = new Map();
  function oreBase(tx, ty, id, t) {
    const host = hostOf(tx, ty, id), hv = (tx * 13 + ty * 7) & 7, lv = Math.floor(H(tx, ty, 61) * 8), key = id + ':' + host + ':' + hv + ':' + lv;
    let c = memo.get(key); if (c) return c;
    const pics = A.tiles[host] || A.tiles[id]; const src = pics && (pics[hv] || pics[0]); if (!src) return null;
    c = document.createElement('canvas'); c.width = 16; c.height = 16; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, 16, 16), d = img.data, oc = hx(t.ore || '#c0a060');
    const dark = oc.map((v) => v * 0.45), mid = oc, lit = oc.map((v) => Math.min(255, v * 1.22 + 25));
    const ore = new Uint8Array(256);
    LAYOUTS[lv].forEach(([cx, cy, r], k) => {   // chunky clumps: a rough blob of pixels
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {   /* whole pixels */
        if (x < 1 || y < 1 || x > 14 || y > 14) continue;
        const dd = Math.hypot(x - cx, (y - cy) * 1.1) + (H(x * 3 + k, y * 5 + lv, id) - 0.5) * 1.3;
        if (dd <= r) ore[y * 16 + x] = 1;
      }
    });
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (!ore[y * 16 + x]) continue; const i = (y * 16 + x) * 4;
      const edge = !ore[(y + 1) * 16 + x] || !ore[y * 16 + x + 1] || (y > 0 && !ore[(y - 1) * 16 + x]) || (x > 0 && !ore[y * 16 + x - 1]);
      const ul = (y > 0 && !ore[(y - 1) * 16 + x]) || (x > 0 && !ore[y * 16 + x - 1]), br = !ore[(y + 1) * 16 + x] || !ore[y * 16 + x + 1];
      const c2 = edge && br && !ul ? dark : edge && ul && !br ? lit : edge ? mid.map((v) => v * 0.8) : mid;
      d[i] = c2[0]; d[i + 1] = c2[1]; d[i + 2] = c2[2]; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); memo.set(key, c);
    // (3.43) the ore pixels alone, for the slow shimmer drawn over the darkness
    const gl = document.createElement('canvas'); gl.width = 16; gl.height = 16; const gg = gl.getContext('2d'), gi = gg.createImageData(16, 16);
    for (let p = 0; p < 256; p++) if (ore[p]) { const q = p * 4; gi.data[q] = d[q]; gi.data[q + 1] = d[q + 1]; gi.data[q + 2] = d[q + 2]; gi.data[q + 3] = 255; }
    gg.putImageData(gi, 0, 0); glintMemo.set(key, gl); c.__glint = gl; return c;
  }
  RW.v3oreBase = (tx, ty, id, t) => (t && t.tex === 'ore' ? oreBase(tx, ty, id, t) : null);

  // (3.43, McKay) ores glitter in the dark, Terraria-style: drawn after the light layer, so it shows even in total darkness
  if (WD.drawLight) { const bL = WD.drawLight; WD.drawLight = function (g, cam) {
    const r = bL.apply(this, arguments);
    try { const TS = RW.TILE, k = g.getTransform().a || 1, z = RW.v3zoom ? RW.v3zoom.get() : 1; if (!cam || z >= 4) return r;
      const vw = g.canvas.width / k, vh = g.canvas.height / k, x0 = Math.floor(cam.x / TS) - 1, y0 = Math.floor(cam.y / TS) - 1, x1 = Math.ceil((cam.x + vw) / TS) + 1, y1 = Math.ceil((cam.y + vh) / TS) + 1, now = performance.now() / 1000;
      g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = false;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!WD.inb(x, y)) continue; const id = WD.get(x, y), t = RW.TILES[id]; if (!t || t.tex !== 'ore') continue;
        // McKay: the ore itself stays dark; now and then a tiny glitter (like Terraria): a little 4-point sparkle on one of its
        // clump pixels that pops in and fades over about 0.7 s, roughly once every 3-4 s per block
        const per = 2.2, k = Math.floor(now / per + H(x, y, 3)), ph = (now / per + H(x, y, 3)) - k; if (H(x * 7 + k, y, 19) > 0.9 || ph > 0.2) continue;   /* McKay: more glitter */
        const FN = RW.v3fine && RW.v3fine.on ? RW.v3fine : null; let sx, sy;
        if (FN) { const oc = FN.oreCells(x, y); if (!oc.length) continue; const b = oc[Math.floor(H(x, y + k, 23) * oc.length)]; sx = Math.round((b % 3) * 16 / 3 + 1 + H(x, y * 3 + k, 24) * 3); sy = Math.round(((b / 3) | 0) * 16 / 3 + 1 + H(x * 5, y + k, 29) * 3); }   /* 3.44: small blocks: on one of its ore cells */
        else { const c = oreBase(x, y, id, t); if (!c || !c.__glint) continue; sx = 3 + Math.floor(H(x, y * 3 + k, 23) * 10); sy = 3 + Math.floor(H(x * 5, y + k, 29) * 10); }
        const a = Math.sin(ph / 0.2 * Math.PI), u = TS / 16, X = Math.round(x * TS - cam.x + sx * u), Y = Math.round(y * TS - cam.y + sy * u);
        const oc = t.ore || '#ffffff'; g.globalAlpha = 0.85 * a; g.fillStyle = '#ffffff'; g.fillRect(X, Y, u, u);
        g.globalAlpha = 0.5 * a; g.fillStyle = oc; g.fillRect(X - u, Y, u, u); g.fillRect(X + u, Y, u, u); g.fillRect(X, Y - u, u, u); g.fillRect(X, Y + u, u, u); }
      g.restore(); } catch (e) { /* only a look */ }
    return r; }; }

  // (3.43, McKay) caves slightly brighter: underground light x1.2 in Rock World
  const rw = RW.WORLDS && RW.WORLDS.rock; if (rw && rw.ambientAt) { const bA = rw.ambientAt; rw.ambientAt = function () { const v = bA.apply(this, arguments); return typeof v === 'number' && v < 0.6 ? Math.min(0.6, v * 1.2 + 0.01) : v; }; }
  // (3.43, McKay) gems and crystals, magma and vents give a faint glow of their own (about a block)
  (RW.TILES || []).forEach((t) => { if (!t || !t.key) return;
    if (/^(v3magma|v3vent|lava)$/.test(t.key)) { t.light = t.light && Math.max(...t.light) > 0.3 ? t.light : [0.32, 0.12, 0.03]; return; }
    if (/crystal|gem|geode|quartz|amethyst|glow/.test(t.key) && !/chest|lamp/.test(t.key) && !t.light) { const c = hx((t.crystal || t.ore || (t.colors || [])[1] || '#88aacc')); t.light = [c[0] / 255 * 0.22, c[1] / 255 * 0.22, c[2] / 255 * 0.22]; } });
  RW.v3paint = () => null;   // the earlier painted stone is off
  RW.v3paintCfg = { on: false };

  // every ore -> bar recipe costs 4 ore (one ore block gives one ore)
  (RW.RECIPES || []).forEach((r) => { if (!r || !r.in || !/_bar$/.test(r.out || '')) return; const k = Object.keys(r.in); if (k.length === 1 && /_ore$/.test(k[0])) r.in[k[0]] = 4; });
})(window.RW);

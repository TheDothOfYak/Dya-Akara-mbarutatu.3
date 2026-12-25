// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/sketch.js
   The drawn map. Everyone carries a drawing of the Mbaru Tatu,
   made when the game began: the shape of the land is true, but
   it is old (what has been built or ruined since is not on it),
   and it is rougher the further it gets from any town. Land you
   have not seen is shown as that drawing, in ink on parchment;
   land you have seen is the land itself, and land you saw once
   but cannot see now is shown as you remember it.

   Also here: the hero's map (the Map button: your hands holding
   the drawing of a whole world, with your territories, your
   caravans' roads and the storm), territory borders and names
   on the land, and the worlds view (zoom all the way out: the
   three Tatu and their moons turning, the Urverk between them).
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, D = SU.data, S = SU.state, A = SU.art, V = SU.mapView;
  const SK = SU.sketch = {};
  const INK = '#3b2a17', INK2 = 'rgba(59,42,23,0.55)', PAPER = '#dccb9f';
  const CH = 12;
  const RL = () => SU.realm;
  const st = () => V.st;
  const viewer = () => V.viewer();

  /* ======================= paper ======================= */
  let paperTex = null;
  function paper() {
    if (paperTex) return paperTex;
    const n = 256, c = A.canvas(n, n), g = c.getContext('2d'), img = g.createImageData(n, n), nz = SU.noise2(4242), nz2 = SU.noise2(99);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      /* tileable: blend four noise lookups */
      const u = x / n, v = y / n, f = (a, b) => nz.fbm(a * 6, b * 6, 4);
      const val = f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v;
      const fib = nz2(x * 0.9, y * 0.08) * 0.5;
      const k = 1 + val * 0.07 + fib * 0.035, o = (y * n + x) * 4;
      img.data[o] = Math.min(255, 220 * k); img.data[o + 1] = Math.min(255, 203 * k); img.data[o + 2] = Math.min(255, 159 * k); img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return (paperTex = c);
  }
  SK.paper = paper;

  /* ======================= how good the drawing is, tile by tile ======================= */
  function detail(stt, li) {
    stt._detail = stt._detail || [];
    if (stt._detail[li]) return stt._detail[li];
    const L = stt.layers[li], out = new Float32Array(L.w * L.h);
    const towns = (stt.sketch || []).filter(o => o.t === 'town' && o.l === li);
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      let d = 99; towns.forEach(t => { d = Math.min(d, Math.hypot(t.x - x, t.y - y)); });
      out[y * L.w + x] = li === 3 ? 0.75 : SU.clamp(1.2 - d / 24, 0.2, 1);
    }
    return (stt._detail[li] = out);
  }
  SK.detail = detail;
  const hash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + (k || 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  /* ======================= ink marks ======================= */
  const G = SK.glyph = {
    peak(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.55, y); g.lineTo(x - s * 0.06, y - s * 0.75); g.lineTo(x + s * 0.5, y); g.stroke();
      g.beginPath(); for (let k = 1; k <= 3; k++) { const t = k / 4; g.moveTo(x - s * 0.06 + s * 0.56 * t, y - s * 0.75 * (1 - t)); g.lineTo(x - s * 0.06 + s * 0.56 * t - s * 0.12, y - s * 0.75 * (1 - t) + s * 0.28); } g.stroke(); },
    bump(g, x, y, s) { g.beginPath(); g.arc(x, y, s * 0.3, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); },
    tree(g, x, y, s) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 0.3); g.stroke(); g.beginPath(); g.arc(x, y - s * 0.48, s * 0.22, 0, Math.PI * 2); g.stroke(); },
    pine(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.22, y - s * 0.1); g.lineTo(x, y - s * 0.5); g.lineTo(x + s * 0.22, y - s * 0.1); g.moveTo(x - s * 0.17, y - s * 0.32); g.lineTo(x, y - s * 0.7); g.lineTo(x + s * 0.17, y - s * 0.32); g.moveTo(x, y); g.lineTo(x, y - s * 0.1); g.stroke(); },
    tuft(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.12, y); g.lineTo(x - s * 0.2, y - s * 0.2); g.moveTo(x, y); g.lineTo(x, y - s * 0.26); g.moveTo(x + s * 0.12, y); g.lineTo(x + s * 0.2, y - s * 0.2); g.stroke(); },
    dots(g, x, y, s) { for (let k = 0; k < 3; k++) { g.fillRect(x + (k - 1) * s * 0.2, y - (k % 2) * s * 0.12, Math.max(1, s * 0.05), Math.max(1, s * 0.05)); } },
    snow(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.2, y - s * 0.1); g.lineTo(x - s * 0.1, y); g.lineTo(x, y - s * 0.1); g.lineTo(x + s * 0.1, y); g.lineTo(x + s * 0.2, y - s * 0.1); g.stroke(); },
    town(g, x, y, s) { g.beginPath(); g.rect(x - s * 0.5, y - s * 0.5, s, s * 0.5); g.moveTo(x - s * 0.2, y - s * 0.5); g.lineTo(x - s * 0.2, y - s * 0.95); g.lineTo(x + s * 0.2, y - s * 0.95); g.lineTo(x + s * 0.2, y - s * 0.5);
      for (let k = -2; k <= 2; k++) { g.moveTo(x + k * s * 0.2, y - s * 0.5); g.lineTo(x + k * s * 0.2, y - s * 0.6); } g.moveTo(x, y - s * 0.95); g.lineTo(x, y - s * 1.2); g.lineTo(x + s * 0.18, y - s * 1.12); g.lineTo(x, y - s * 1.05); g.stroke(); },
    keep(g, x, y, s) { g.beginPath(); g.rect(x - s * 0.18, y - s * 0.75, s * 0.36, s * 0.75); g.moveTo(x - s * 0.24, y - s * 0.75); g.lineTo(x, y - s * 1.0); g.lineTo(x + s * 0.24, y - s * 0.75); g.stroke(); },
    village(g, x, y, s) { [[-0.2, 0], [0.18, -0.05]].forEach(([dx, dy]) => { const hx = x + dx * s, hy = y + dy * s; g.beginPath(); g.rect(hx - s * 0.13, hy - s * 0.2, s * 0.26, s * 0.2); g.moveTo(hx - s * 0.17, hy - s * 0.2); g.lineTo(hx, hy - s * 0.38); g.lineTo(hx + s * 0.17, hy - s * 0.2); g.stroke(); }); },
    urverk(g, x, y, s) { g.beginPath(); g.ellipse(x, y - s * 0.4, s * 0.3, s * 0.4, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(x, y - s * 0.4, s * 0.14, s * 0.22, 0, 0, Math.PI * 2); g.stroke(); },
    mine(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.25, y); g.lineTo(x + s * 0.25, y - s * 0.5); g.moveTo(x + s * 0.25, y); g.lineTo(x - s * 0.25, y - s * 0.5); g.moveTo(x + s * 0.12, y - s * 0.55); g.lineTo(x + s * 0.34, y - s * 0.42); g.moveTo(x - s * 0.12, y - s * 0.55); g.lineTo(x - s * 0.34, y - s * 0.42); g.stroke(); },
    visit(g, x, y, s) { g.beginPath(); g.arc(x, y - s * 0.25, s * 0.14, 0, Math.PI * 2); g.stroke(); g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.moveTo(x + Math.cos(a) * s * 0.2, y - s * 0.25 + Math.sin(a) * s * 0.2); g.lineTo(x + Math.cos(a) * s * 0.32, y - s * 0.25 + Math.sin(a) * s * 0.32); } g.stroke(); },
    ruin(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.3, y); g.lineTo(x - s * 0.3, y - s * 0.35); g.lineTo(x - s * 0.18, y - s * 0.25); g.moveTo(x + s * 0.05, y); g.lineTo(x + s * 0.05, y - s * 0.5); g.lineTo(x + s * 0.2, y - s * 0.35); g.lineTo(x + s * 0.2, y); g.stroke(); },
    post(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.15, y); g.lineTo(x - s * 0.08, y - s * 0.6); g.lineTo(x + s * 0.08, y - s * 0.6); g.lineTo(x + s * 0.15, y); g.moveTo(x - s * 0.15, y - s * 0.6); g.lineTo(x, y - s * 0.78); g.lineTo(x + s * 0.15, y - s * 0.6); g.stroke(); },
    chest(g, x, y, s) { g.beginPath(); g.moveTo(x - s * 0.25, y - s * 0.4); g.lineTo(x + s * 0.25, y - s * 0.1); g.moveTo(x + s * 0.25, y - s * 0.4); g.lineTo(x - s * 0.25, y - s * 0.1); g.stroke(); },
  };
  SK.placeGlyph = function (g, t, x, y, s) { (G[t] || G.visit)(g, x, y, s); };

  /* ======================= the drawing, in chunks (for the land you have not seen) ======================= */
  let chunks = {}, coastNoise = null, coastSeed = null;
  SK.reset = function () { chunks = {}; worldTex = {}; bakedMap = {}; visCache = null; borderKey = null; borderPaths = null; edge = null; offKey = ''; coastC = {}; coastNoise = null; };
  function coastN(stt) { if (!coastNoise || coastSeed !== stt.seed) { coastNoise = SU.noise2((stt.seed || 1) + 77); coastSeed = stt.seed; } return coastNoise; }
  /* a wobbly point on a tile corner: the same for every chunk, so lines join up; rougher where the drawing is poor */
  function wob(stt, li, x, y, amp) { const n = coastN(stt); return [x + n(x * 0.71 + li * 13, y * 0.71) * amp, y + n(x * 0.71 + 50, y * 0.71 + li * 7) * amp]; }
  /* the coast as one long rounded line, wobbling a little like a pen, worked out once for each world */
  let coastC = {};
  function coast(stt, li) {
    if (coastC[li]) return coastC[li]; const L = stt.layers[li], W1 = L.w + 1, m = new Map(), dry = (x, y) => S.inside(L, x, y) && L.t[y * L.w + x] !== S.TC.water && L.t[y * L.w + x] !== S.TC.void, p = (x, y) => y * W1 + x, put = (a, b) => { if (!m.has(a)) m.set(a, []); m.get(a).push(b); };
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (dry(x, y)) { if (!dry(x, y - 1)) put(p(x, y), p(x + 1, y)); if (!dry(x + 1, y)) put(p(x + 1, y), p(x + 1, y + 1)); if (!dry(x, y + 1)) put(p(x + 1, y + 1), p(x, y + 1)); if (!dry(x - 1, y)) put(p(x, y + 1), p(x, y)); }
    const path = new Path2D(); [...m.keys()].forEach(s0 => { while (m.get(s0).length) { const c = [s0]; let at = s0; do { at = m.get(at).pop(); c.push(at); } while (at !== s0 && m.get(at).length); c.pop();
      let pts = c.map(v => wob(stt, li, v % W1, Math.floor(v / W1), 0.55)); for (let q = 0; q < 3; q++) { const np = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; np.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }); pts = np; }
      pts.forEach((a, i) => i ? path.lineTo(a[0], a[1]) : path.moveTo(a[0], a[1])); path.closePath(); } });
    return (coastC[li] = path);
  }
  function drawSketchTiles(g, stt, li, x0, y0, x1, y1, ts, ox, oy, opts) {
    const L = stt.layers[li], det = detail(stt, li), P = opts && opts.P;
    const at = (x, y) => S.inside(L, x, y) ? S.TCODES[L.t[y * L.w + x]] : null;
    const wet = t => t === 'water' || t === 'void' || t == null;
    const known = (x, y) => P && P.explored[li][y * L.w + x];
    /* the sea: a wash, darker by the shore, and lines of ink running out from the coast as the old mapmakers drew them */
    { const cp = coast(stt, li), sky = L.t.indexOf(S.TC.void) >= 0; g.save(); g.beginPath(); g.rect(ox + Math.max(0, x0) * ts, oy + Math.max(0, y0) * ts, (Math.min(L.w - 1, x1) - Math.max(0, x0) + 1) * ts, (Math.min(L.h - 1, y1) - Math.max(0, y0) + 1) * ts); g.clip(); g.translate(ox, oy); g.scale(ts, ts); g.lineJoin = 'round';
      const sea = new Path2D(); sea.rect(-9, -9, L.w + 18, L.h + 18); sea.addPath(cp); g.fillStyle = sky ? 'rgba(28,22,40,0.6)' : 'rgba(58,108,132,0.3)'; g.fill(sea, 'evenodd');
      g.save(); g.clip(sea, 'evenodd'); (sky ? [[1.4, 0.1], [0.7, 0.16]] : [[2.6, 0.07], [1.6, 0.1], [0.8, 0.14]]).forEach(([w, a]) => { g.strokeStyle = sky ? 'rgba(200,180,220,' + a + ')' : 'rgba(30,72,98,' + a + ')'; g.lineWidth = w; g.stroke(cp); });
      if (!sky) [[1.1, 0.03, 0.3], [0.56, 0.035, 0.42]].forEach(([w, l, a]) => { g.strokeStyle = 'rgba(59,42,23,' + a + ')'; g.lineWidth = w + l * 2; g.save(); const c2 = g; c2.setLineDash([1.9, 0.28, 0.7, 0.2]); c2.lineWidth = l; [[0, w / 2], [w / 2, 0], [0, -w / 2], [-w / 2, 0]].forEach(([dx, dy]) => { c2.save(); c2.translate(dx, dy); c2.stroke(cp); c2.restore(); }); g.restore(); });
      g.restore(); g.save(); g.clip(cp, 'evenodd'); g.strokeStyle = 'rgba(120,80,34,0.2)'; g.lineWidth = 0.7; g.stroke(cp); g.restore();
      g.strokeStyle = INK; g.lineWidth = Math.max(0.06, 1.1 / ts); g.stroke(cp); g.restore(); }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = at(x, y); if (!t) continue; const px = ox + x * ts, py = oy + y * ts;
      if (t === 'water') {
        if (hash(x, y, 1) < 0.18) { g.strokeStyle = 'rgba(59,42,23,0.35)'; g.lineWidth = Math.max(0.6, ts * 0.025); g.beginPath(); g.moveTo(px + ts * 0.15, py + ts * 0.5); g.quadraticCurveTo(px + ts * 0.32, py + ts * 0.38, px + ts * 0.5, py + ts * 0.5); g.quadraticCurveTo(px + ts * 0.68, py + ts * 0.62, px + ts * 0.85, py + ts * 0.5); g.stroke(); } }
      else if (t === 'void') { if (hash(x, y, 2) < 0.12) { g.fillStyle = 'rgba(240,230,200,0.7)'; g.fillRect(px + hash(x, y, 3) * ts, py + hash(x, y, 4) * ts, Math.max(1, ts * 0.04), Math.max(1, ts * 0.04)); } }
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    /* roads: dashes */
    g.strokeStyle = 'rgba(90,62,34,0.85)'; g.lineWidth = Math.max(0.8, ts * 0.045); g.setLineDash([ts * 0.16, ts * 0.13]); g.beginPath();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!S.inside(L, x, y) || !L.road[y * L.w + x]) continue;
      [[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(([dx, dy]) => { const xx = x + dx, yy = y + dy; if (S.inside(L, xx, yy) && L.road[yy * L.w + xx]) { if (dx && dy && (L.road[y * L.w + xx] || L.road[yy * L.w + x])) return; g.moveTo(ox + (x + 0.5) * ts, oy + (y + 0.5) * ts); g.lineTo(ox + (xx + 0.5) * ts, oy + (yy + 0.5) * ts); } }); }
    g.stroke(); g.setLineDash([]);
    /* the land: hills, woods, marsh and sand, sparser where the drawing is poor */
    g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = Math.max(0.7, ts * 0.04);
    for (let y = y0; y <= y1 + 1; y++) for (let x = x0; x <= x1; x++) {
      if (!S.inside(L, x, y)) continue; const i = y * L.w + x, t = S.TCODES[L.t[i]], ob = L.ob[i], d = known(x, y) ? 1 : det[i], h = hash(x, y, 9);
      const px = ox + (x + 0.5) * ts + (hash(x, y, 5) - 0.5) * ts * 0.25, py = oy + (y + 0.82) * ts;
      if (ob === S.OB.mountain) { if (h < 0.55 + d * 0.45) G.peak(g, px, py, ts * 0.95); continue; }
      if (ob === S.OB.ridge || ob === S.OB.rock) { if (h < d) G.bump(g, px, py, ts); continue; }
      if (ob === S.OB.pine) { if (h < d * 0.8) G.pine(g, px, py, ts); continue; }
      if (ob === S.OB.tree || ob === S.OB.glowtree || ob === S.OB.palm || ob === S.OB.deadtree) { if (h < d * 0.75) G.tree(g, px, py, ts); continue; }
      if (ob === S.OB.reeds || t === 'swamp') { if (h < d * 0.35) G.tuft(g, px, py, ts); continue; }
      if (t === 'sand' || t === 'ash') { if (h < d * 0.3) G.dots(g, px, py - ts * 0.2, ts); continue; }
      if (t === 'snow') { if (h < d * 0.3) G.snow(g, px, py - ts * 0.2, ts); continue; }
      if (t === 'rough') { if (h < d * 0.25) G.bump(g, px, py, ts * 0.8); }
    }
    /* territory borders: faint dots */
    if (L.reg) { g.fillStyle = 'rgba(90,40,20,0.55)'; const rr = Math.max(0.8, ts * 0.05);
      const dot = (x, y) => { const p = wob(stt, li, x, y, 0.18); g.beginPath(); g.arc(ox + p[0] * ts, oy + p[1] * ts, rr, 0, Math.PI * 2); g.fill(); };
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!S.inside(L, x, y)) continue; const a = L.reg[y * L.w + x]; if (!a) continue;
        if (x + 1 < L.w && L.reg[y * L.w + x + 1] && L.reg[y * L.w + x + 1] !== a) { dot(x + 1, y + 0.5); if (ts >= 20) { dot(x + 1, y + 0.1); dot(x + 1, y + 0.9); } }
        if (y + 1 < L.h && L.reg[(y + 1) * L.w + x] && L.reg[(y + 1) * L.w + x] !== a) { dot(x + 0.5, y + 1); if (ts >= 20) { dot(x + 0.1, y + 1); dot(x + 0.9, y + 1); } } } }
  }
  function sketchChunk(stt, li, cx, cy, ts) {
    const k = li + ':' + cx + ':' + cy + ':' + ts; if (chunks[k]) return chunks[k];
    const W = CH * ts, c = A.canvas(W, W), g = c.getContext('2d');
    g.fillStyle = g.createPattern(paper(), 'repeat'); g.save(); g.translate(-cx * W % 256, -cy * W % 256); g.fillRect(cx * W % 256, cy * W % 256, W, W); g.restore();
    /* the paper has aged unevenly: broad light and dark patches, the same wherever you look from */
    { const nz = coastN(stt), sm = A.canvas(CH + 2, CH + 2), sg = sm.getContext('2d'), img = sg.createImageData(CH + 2, CH + 2);
      for (let ty = 0; ty < CH + 2; ty++) for (let tx = 0; tx < CH + 2; tx++) { const v = nz.fbm((cx * CH + tx - 1) * 0.06 + 300, (cy * CH + ty - 1) * 0.06, 3), o4 = (ty * (CH + 2) + tx) * 4;
        if (v > 0) { img.data[o4] = 255; img.data[o4 + 1] = 248; img.data[o4 + 2] = 225; img.data[o4 + 3] = Math.round(v * 0.35 * 255); } else { img.data[o4] = 120; img.data[o4 + 1] = 84; img.data[o4 + 2] = 40; img.data[o4 + 3] = Math.round(-v * 0.3 * 255); } }
      sg.putImageData(img, 0, 0); g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(sm, -ts, -ts, (CH + 2) * ts, (CH + 2) * ts); g.restore(); }
    drawSketchTiles(g, stt, li, cx * CH - 1, cy * CH - 1, cx * CH + CH, cy * CH + CH, ts, -cx * CH * ts, -cy * CH * ts);
    return (chunks[k] = c);
  }

  /* where a territory's name is written: the middle of its land, moved clear of any town or keep */
  SK.labelAt = function (stt, r) {
    if (r._lab) return r._lab;
    const L = stt.layers[r.li]; let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < L.h; y += 2) for (let x = 0; x < L.w; x += 2) if (L.reg[y * L.w + x] === r.k + 1) { sx += x; sy += y; n++; }
    let x = n ? Math.round(sx / n) : r.x, y = n ? Math.round(sy / n) : r.y;
    if (L.reg[y * L.w + x] !== r.k + 1) { x = r.x; y = r.y; }
    const busy = (xx, yy) => Object.values(stt.objects).some(o => o.layer === r.li && (o.type === 'town' || o.type === 'keep') && Math.abs(o.x - xx) <= 2 && yy - o.y >= -3 && yy - o.y <= 2);
    for (let k = 0; k < 6 && busy(x, y); k++) { if (S.inside(L, x, y + 2) && L.reg[(y + 2) * L.w + x] === r.k + 1) y += 2; else if (S.inside(L, x, y - 4) && L.reg[(y - 4) * L.w + x] === r.k + 1) y -= 4; else break; }
    return (r._lab = [x, y]);
  };

  /* ======================= what you can see right now ======================= */
  let visCache = null;
  SK.visible = function (stt, pi) {
    const P = stt.players[pi]; if (!P) return null;
    let key = stt.day + ':' + pi + ':' + stt.current + ':' + Object.keys(stt.objects).length;
    Object.values(stt.armies).forEach(a => { if (!a.dead && (a.owner === pi || S.allies(stt, a.owner, pi))) key += '|' + a.id + a.layer + ',' + a.x + ',' + a.y; });
    if (visCache && visCache.key === key) return visCache.vis;
    const vis = stt.layers.map(L => new Uint8Array(L.w * L.h));
    const mark = (li, cx, cy, r) => { const L = stt.layers[li], E = vis[li], r2 = r * r + r; for (let y = Math.max(0, cy - r); y <= Math.min(L.h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(L.w - 1, cx + r); x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) E[y * L.w + x] = 1; };
    const mineOrAlly = o => o === pi || (o >= 0 && S.allies(stt, o, pi));
    Object.values(stt.armies).forEach(a => { if (a.dead || !mineOrAlly(a.owner)) return; mark(a.layer, a.x, a.y, a.caravan ? 2 : SU.rules.sight(stt, a)); });
    Object.values(stt.objects).forEach(o => { if (o.gone || !mineOrAlly(o.owner)) return; if (o.type === 'town') mark(o.layer, o.x, o.y, 6); else if (o.type === 'keep' || o.type === 'post') mark(o.layer, o.x, o.y, 5); else if (o.type === 'mine' || o.type === 'village') mark(o.layer, o.x, o.y, 2); });
    /* remember who held what, as last seen */
    P.mem = P.mem || {};
    Object.values(stt.objects).forEach(o => { if (o.owner === undefined || o.gone) return; const L = stt.layers[o.layer]; if (L && vis[o.layer][o.y * L.w + o.x]) P.mem[o.id] = o.owner; });
    RL() && RL().all(stt).forEach(r => { const L = stt.layers[r.li]; if (vis[r.li][r.y * L.w + r.x] || r.owner === pi) (P.memReg = P.memReg || {})[r.id] = r.owner; });
    visCache = { key, vis };
    return vis;
  };
  SK.isVisible = (stt, pi, li, x, y) => { const v = SK.visible(stt, pi); const L = stt.layers[li]; return !!(v && S.inside(L, x, y) && v[li][y * L.w + x]); };

  /* ======================= the overlays on the land ======================= */
  let off = null, offKey = '', offAny = false, memC = null, memImg = null;
  /* where the drawing ends and the land begins: a torn, burnt edge, worked out finely and only again where you have seen more */
  const FQ = 8; let edge = null;
  function fogEdge(L, E, key) {
    const n = (L.w + 2) * FQ, m = (L.h + 2) * FQ;
    if (!edge || edge.key !== key || edge.n !== n || edge.m !== m) edge = { key, n, m, ver: 0, a: A.canvas(n, m), b: A.canvas(n, m), prev: null };
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const pv = edge.prev;
    if (!pv) { x0 = -1; y0 = -1; x1 = L.w; y1 = L.h; edge.prev = new Uint8Array(E.length); }
    else for (let i = 0; i < E.length; i++) if (!!E[i] !== !!pv[i]) { const x = i % L.w, y = (i / L.w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return edge; edge.ver++;
    for (let i = 0; i < E.length; i++) edge.prev[i] = E[i] ? 1 : 0;
    x0 = Math.max(-1, x0 - 2); y0 = Math.max(-1, y0 - 2); x1 = Math.min(L.w, x1 + 2); y1 = Math.min(L.h, y1 + 2);
    const w = (x1 - x0 + 1) * FQ, h = (y1 - y0 + 1) * FQ, ga = edge.a.getContext('2d'), gb = edge.b.getContext('2d'), ia = ga.createImageData(w, h), ib = gb.createImageData(w, h), P = SU.paint, N = P.noise('fbm2');
    const un = (x, y) => (x < 0 || y < 0 || x >= L.w || y >= L.h) ? (x < 0 || y < 0 || x >= L.w || y >= L.h) && !E[SU.clamp(y, 0, L.h - 1) * L.w + SU.clamp(x, 0, L.w - 1)] ? 1 : 0 : E[y * L.w + x] ? 0 : 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const fx = x0 + (x + 0.5) / FQ - 0.5, fy = y0 + (y + 0.5) / FQ - 0.5, i0 = Math.floor(fx), j0 = Math.floor(fy); let sW = 0, sU = 0;
      for (let dj = -1; dj <= 2; dj++) for (let di = -1; di <= 2; di++) { const ax = fx - i0 - di, ay = fy - j0 - dj, wt = Math.exp(-(ax * ax + ay * ay) * 1.5); sW += wt; sU += un(i0 + di, j0 + dj) * wt; }
      const v = sU / sW, k = v + (v > 0.02 && v < 0.98 ? P.samp(N, fx * 74 + 9, fy * 74) * 0.34 + P.samp(N, fx * 190, fy * 190 + 50) * 0.12 : 0), q = (y * w + x) * 4;
      ia.data[q + 3] = 255 * P.sst(0.38, 0.58, k);
      ib.data[q] = 22; ib.data[q + 1] = 12; ib.data[q + 2] = 26; ib.data[q + 3] = 255 * (0.8 * P.sst(0.08, 0.5, k)); }
    ga.putImageData(ia, (x0 + 1) * FQ, (y0 + 1) * FQ); gb.putImageData(ib, (x0 + 1) * FQ, (y0 + 1) * FQ);
    return edge;
  }
  /* the drawing over the land you have not seen, with a soft torn edge */
  SK.drawOverlay = function (ctx, ox, oy, ts, li) {
    const stt = st(), L = stt.layers[li], P = stt.players[viewer()], E = P.explored[li];
    const dpr = V.dpr, W = Math.round(V.w * dpr), H = Math.round(V.h * dpr);
    const ed = fogEdge(L, E, stt.seed + ':' + viewer() + ':' + li), put = (c2, im) => c2.drawImage(im, ox - ts, oy - ts, (L.w + 2) * ts, (L.h + 2) * ts);
    if (!off || off.width !== W || off.height !== H) { off = A.canvas(W, H); offKey = ''; }
    /* standing still, the same sheet is used again */
    const key = ox + ',' + oy + ',' + ts + ',' + li + ',' + ed.ver + ',' + ed.key, lay = () => { ctx.save(); ctx.imageSmoothingQuality = 'low'; put(ctx, ed.b); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0); ctx.restore(); };
    if (key === offKey) { if (offAny) lay(); return; } offKey = key;
    const g = off.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, V.w, V.h);
    const x0 = Math.floor(-ox / ts) - 1, y0 = Math.floor(-oy / ts) - 1, x1 = Math.ceil((V.w - ox) / ts) + 1, y1 = Math.ceil((V.h - oy) / ts) + 1;
    let any = false;
    for (let y = Math.max(0, y0); y <= Math.min(L.h - 1, y1); y++) { for (let x = Math.max(0, x0); x <= Math.min(L.w - 1, x1); x++) if (!E[y * L.w + x]) { any = true; break; } if (any) break; }
    offAny = any; if (!any) return;
    for (let cy = Math.max(0, Math.floor(y0 / CH)); cy <= Math.min(Math.floor((L.h - 1) / CH), Math.floor(y1 / CH)); cy++)
      for (let cx = Math.max(0, Math.floor(x0 / CH)); cx <= Math.min(Math.floor((L.w - 1) / CH), Math.floor(x1 / CH)); cx++)
        g.drawImage(sketchChunk(stt, li, cx, cy, ts), Math.round(ox + cx * CH * ts), Math.round(oy + cy * CH * ts));
    /* the places on the drawing: everyone's drawing has the towns, and the places near them */
    g.strokeStyle = INK; g.lineWidth = Math.max(1, ts * 0.05); g.lineCap = 'round';
    (stt.sketch || []).forEach(o => { if (o.l !== li || o.x < x0 - 2 || o.x > x1 + 2 || o.y < y0 - 2 || o.y > y1 + 3) return;
      const px = ox + (o.x + 0.5) * ts, py = oy + (o.y + 0.9) * ts;
      SK.placeGlyph(g, o.t, px, py, ts * (o.t === 'town' ? 1.6 : 1));
      if (o.t === 'town' && ts >= 36) { g.font = 'italic ' + Math.round(ts * 0.3) + 'px Georgia'; g.textAlign = 'center'; g.fillStyle = INK; g.fillText('a town', px, py + ts * 0.42); } });
    /* territory names, in a clerk's hand */
    if (stt.regions && ts >= 28) { g.textAlign = 'center'; g.fillStyle = 'rgba(59,42,23,0.85)'; g.font = 'italic ' + Math.max(11, Math.round(ts * 0.36)) + 'px Georgia';
      stt.regions[li].forEach(r => { const p = SK.labelAt(stt, r); if (p[0] < x0 - 6 || p[0] > x1 + 6 || p[1] < y0 - 2 || p[1] > y1 + 2) return; g.fillText(r.name, ox + (p[0] + 0.5) * ts, oy + (p[1] + 0.2) * ts); }); }
    /* cut it to the land you have not seen, scorched along the edge, with the land in its shadow */
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low';
    g.globalCompositeOperation = 'destination-in'; put(g, ed.a); g.globalCompositeOperation = 'source-over';
    lay();
  };
  /* land you have seen but cannot see now: as you remember it, a little faded */
  SK.drawMemory = function (ctx, ox, oy, ts, li) {
    const stt = st(), L = stt.layers[li], P = stt.players[viewer()], E = P.explored[li], vis = SK.visible(stt, viewer()); if (!vis) return;
    const VI = vis[li];
    if (!memC || memC.width !== L.w + 2) { memC = A.canvas(L.w + 2, L.h + 2); memImg = memC.getContext('2d').createImageData(L.w + 2, L.h + 2); }
    const d = memImg.data;
    for (let y = -1; y <= L.h; y++) for (let x = -1; x <= L.w; x++) { const o4 = ((y + 1) * (L.w + 2) + x + 1) * 4, inside = x >= 0 && y >= 0 && x < L.w && y < L.h;
      d[o4] = 20; d[o4 + 1] = 22; d[o4 + 2] = 54; d[o4 + 3] = inside && E[y * L.w + x] && !VI[y * L.w + x] ? 66 : 0; }
    memC.getContext('2d').putImageData(memImg, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(memC, 0, 0, memC.width, memC.height, ox - ts, oy - ts, memC.width * ts, memC.height * ts); ctx.restore();
  };
  /* territory borders on the land: in the holder's colour where someone holds it, a faint line between wild lands */
  let borderKey = null, borderPaths = null;
  /* the edge of every patch of land held by the same hand, joined into long lines and rounded off */
  function makeBorders(L, E, holder) {
    const groups = new Map(), W1 = L.w + 1, own = (x, y) => S.inside(L, x, y) && E[y * L.w + x] ? holder(L.reg[y * L.w + x]) : null;
    const put = (k, a, b) => { if (!groups.has(k)) groups.set(k, new Map()); const m = groups.get(k); if (!m.has(a)) m.set(a, []); m.get(a).push(b); };
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { if (!E[y * L.w + x]) continue; const k = own(x, y); if (k == null) continue;
      const diff = (xx, yy) => { if (!S.inside(L, xx, yy) || !L.reg[yy * L.w + xx]) return false; const o = holder(L.reg[yy * L.w + xx]); return o !== k && (k[0] === '#' || (E[yy * L.w + xx] && o && o[0] !== '#' && (xx > x || yy > y))); };
      const p = (a, b) => (y + b) * W1 + x + a;
      if (diff(x, y - 1)) put(k, p(0, 0), p(1, 0)); if (diff(x + 1, y)) put(k, p(1, 0), p(1, 1)); if (diff(x, y + 1)) put(k, p(1, 1), p(0, 1)); if (diff(x - 1, y)) put(k, p(0, 1), p(0, 0)); }
    const out = [];
    groups.forEach((m, k) => { const path = new Path2D(), inn = new Path2D(), ends = new Set(); m.forEach(l => l.forEach(b => ends.add(b)));
      const starts = [...m.keys()].filter(a => !ends.has(a)).concat([...m.keys()]);
      starts.forEach(s0 => { while (m.get(s0) && m.get(s0).length) { const c = [s0]; let at = s0; while (m.get(at) && m.get(at).length) { const l = m.get(at); let i = 0; if (l.length > 1 && c.length > 1) { const d = at - c[c.length - 2]; const z = l.findIndex(b => b - at !== d && b - at !== -d); if (z >= 0) i = z; } at = l.splice(i, 1)[0]; c.push(at); if (at === s0) break; }
        const loop = c[0] === c[c.length - 1]; let pts = c.map(v => [v % W1, Math.floor(v / W1)]); if (loop) pts.pop();
        for (let q = 0; q < 3; q++) { const np = [], n = pts.length; if (!loop) np.push(pts[0]); for (let i = 0; i < (loop ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; np.push([a[0] * 0.7 + b[0] * 0.3, a[1] * 0.7 + b[1] * 0.3], [a[0] * 0.3 + b[0] * 0.7, a[1] * 0.3 + b[1] * 0.7]); } if (!loop) np.push(pts[n - 1]); pts = np; }
        const draw = (P2, ins) => { pts.forEach((p, i) => { const a = pts[i ? i - 1 : loop ? pts.length - 1 : 0], b = pts[i < pts.length - 1 ? i + 1 : loop ? 0 : i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, X = p[0] - dy / l * ins, Y = p[1] + dx / l * ins; i ? P2.lineTo(X, Y) : P2.moveTo(X, Y); }); if (loop) P2.closePath(); };
        draw(path, k[0] === '#' ? 0.07 : 0); if (k[0] === '#') draw(inn, 0.26); } });
      out.push({ k, path, inn }); });
    return out;
  }
  SK.drawBorders = function (ctx, ox, oy, ts, li, x0, y0, x1, y1) {
    const stt = st(), L = stt.layers[li]; if (!L.reg || !stt.regions) return;
    const E = stt.players[viewer()].explored[li], regs = stt.regions[li], col = r => r && r.owner >= 0 ? stt.players[r.owner].color : null;
    let seen = 0; for (let i = 0; i < E.length; i++) seen += E[i] ? 1 : 0;
    const key = stt.seed + ':' + li + ':' + viewer() + ':' + seen + ':' + regs.map(r => r.owner).join(',');
    if (key !== borderKey) { borderKey = key; borderPaths = makeBorders(L, E, a => a ? col(regs[a - 1]) || 'w' + a : null); }
    ctx.save(); ctx.translate(ox, oy); ctx.scale(ts, ts); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    borderPaths.forEach(b => { if (b.k[0] !== '#') { ctx.strokeStyle = 'rgba(255,240,200,0.42)'; ctx.lineWidth = 0.045; ctx.setLineDash([0.02, 0.2]); ctx.stroke(b.path); ctx.setLineDash([]); return; }
      ctx.strokeStyle = A.rgba(b.k, 0.2); ctx.lineWidth = 0.4; ctx.stroke(b.inn); ctx.strokeStyle = 'rgba(16,6,20,0.5)'; ctx.lineWidth = 0.12; ctx.stroke(b.path); ctx.strokeStyle = b.k; ctx.lineWidth = 0.065; ctx.stroke(b.path); ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.lineWidth = 0.018; ctx.stroke(b.path); });
    ctx.restore();
    /* names, where you have seen the land */
    if (ts >= 36) { ctx.save(); ctx.textAlign = 'center'; ctx.font = 'italic ' + Math.round(ts * 0.36) + 'px Georgia'; ctx.lineJoin = 'round';
      regs.forEach(r => { const lp = SK.labelAt(stt, r); if (lp[0] < x0 - 4 || lp[0] > x1 + 4 || lp[1] < y0 || lp[1] > y1 || !E[lp[1] * L.w + lp[0]]) return;
        const px = ox + (lp[0] + 0.5) * ts, py = oy + (lp[1] + 0.05) * ts, c = col(r);
        ctx.strokeStyle = 'rgba(16,10,24,0.6)'; ctx.lineWidth = Math.max(2.5, ts * 0.08); ctx.strokeText(r.name, px, py); ctx.fillStyle = c ? A.mix(c, '#ffffff', 0.68) : '#ffeec8'; ctx.fillText(r.name, px, py); }); ctx.restore(); }
  };

  /* ======================= the hero's map ======================= */
  let hm = null, bakedMap = {}, hmRaf = 0;
  SK.mapOpen = () => !!(hm && !hm.root.classList.contains('hidden'));
  SK.openMap = function (li) {
    if (!st()) return;
    if (!hm) {
      const r = document.createElement('div'); r.id = 'heromap'; r.className = 'hidden';
      const c = document.createElement('canvas'); r.appendChild(c); document.body.appendChild(r);
      hm = { root: r, cv: c, layer: 0, hover: null };
      c.addEventListener('mousemove', e => { const rr = c.getBoundingClientRect(); hm.mouse = { x: e.clientX - rr.left, y: e.clientY - rr.top }; });
      c.addEventListener('mouseleave', () => { hm.mouse = null; });
      c.addEventListener('click', e => { const rr = c.getBoundingClientRect(); mapClick(e.clientX - rr.left, e.clientY - rr.top); });
      c.addEventListener('contextmenu', e => { e.preventDefault(); SK.closeMap(); });
      window.addEventListener('resize', () => { if (SK.mapOpen()) bakedMap = {}; });
    }
    hm.layer = li != null ? li : V.layer; bakedMap = {};
    hm.root.classList.remove('hidden'); V.hidden = true;
    cancelAnimationFrame(hmRaf); const loop = now => { if (!SK.mapOpen()) return; hmRaf = requestAnimationFrame(loop); drawHeroMap(now / 1000); }; hmRaf = requestAnimationFrame(loop);
  };
  SK.closeMap = function () { if (!hm) return; hm.root.classList.add('hidden'); V.hidden = false; cancelAnimationFrame(hmRaf); };
  SK.mapKey = function (e) {
    if (!SK.mapOpen()) return false;
    const k = e.key.toLowerCase();
    if (k === 'escape' || k === 'm') { SK.closeMap(); return true; }
    if (k >= '1' && k <= '4') { hm.layer = +k - 1; return true; }
    if (k === 'arrowleft') { hm.layer = (hm.layer + 3) % 4; return true; } if (k === 'arrowright') { hm.layer = (hm.layer + 1) % 4; return true; }
    return true;
  };
  /* where the paper sits on the screen */
  function layoutMap(W, H, li) {
    const L = st().layers[li], aspect = L.w / L.h;
    let pw = W * 0.74, ph = pw / aspect; if (ph > H * 0.72) { ph = H * 0.72; pw = ph * aspect; }
    return { x: (W - pw) / 2, y: H * 0.13, w: pw, h: ph, sc: pw / L.w };
  }
  /* the drawing of one world, with your knowledge on it, baked once while the map is open */
  function bakeMap(li, lay) {
    const k = li + ':' + Math.round(lay.w); if (bakedMap[k]) return bakedMap[k];
    const stt = st(), L = stt.layers[li], pi = viewer(), P = stt.players[pi], dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.ceil(lay.w * dpr), H = Math.ceil(lay.h * dpr), c = A.canvas(W, H), g = c.getContext('2d');
    g.scale(dpr, dpr); const sc = lay.sc;
    /* torn paper */
    const R = SU.makeRng(li * 97 + 3); g.beginPath(); const edge = []; const n = 60;
    for (let i = 0; i < n; i++) edge.push([i / n * lay.w, R.range(0, 6)]); for (let i = 0; i < n; i++) edge.push([lay.w - R.range(0, 6), i / n * lay.h]);
    for (let i = 0; i < n; i++) edge.push([lay.w - i / n * lay.w, lay.h - R.range(0, 6)]); for (let i = 0; i < n; i++) edge.push([R.range(0, 6), lay.h - i / n * lay.h]);
    edge.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.save(); g.clip();
    g.fillStyle = g.createPattern(paper(), 'repeat'); g.fillRect(0, 0, lay.w, lay.h);
    const vg = g.createRadialGradient(lay.w / 2, lay.h / 2, Math.min(lay.w, lay.h) * 0.3, lay.w / 2, lay.h / 2, Math.max(lay.w, lay.h) * 0.75); vg.addColorStop(0, 'rgba(120,80,30,0)'); vg.addColorStop(1, 'rgba(110,70,25,0.35)'); g.fillStyle = vg; g.fillRect(0, 0, lay.w, lay.h);
    /* the land, in ink: the drawing everyone has, sharper where you have been */
    drawSketchTiles(g, stt, li, 0, 0, L.w - 1, L.h - 1, sc, 0, 0, { P });
    /* the edges of land you hold, and of rivals' land you know of */
    if (L.reg && stt.regions) {
      const memReg = P.memReg || {}, holder = r => r.owner === pi ? pi : (memReg[r.id] != null ? memReg[r.id] : -1);
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const a = L.reg[y * L.w + x]; if (!a) continue; const ra = stt.regions[li][a - 1], ha = holder(ra); if (ha < 0) continue;
        const c = stt.players[ha].color;
        [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => { const xx = x + dx, yy = y + dy; const b = S.inside(L, xx, yy) ? L.reg[yy * L.w + xx] : 0; if (b === a) return; if (b && holder(stt.regions[li][b - 1]) === ha) return;
          const inset = 1.6, px = x * sc, py = y * sc; g.strokeStyle = A.rgba(c, ha === pi ? 0.95 : 0.8); g.lineWidth = ha === pi ? 2.6 : 2; g.setLineDash(ha === pi ? [] : [5, 3]);
          g.beginPath(); if (dx === 1) { g.moveTo(px + sc - inset, py); g.lineTo(px + sc - inset, py + sc); } else if (dx === -1) { g.moveTo(px + inset, py); g.lineTo(px + inset, py + sc); } else if (dy === 1) { g.moveTo(px, py + sc - inset); g.lineTo(px + sc, py + sc - inset); } else { g.moveTo(px, py + inset); g.lineTo(px + sc, py + inset); } g.stroke(); }); }
      g.setLineDash([]);
      /* the names of the territories */
      g.textAlign = 'center'; g.font = 'italic ' + Math.round(SU.clamp(sc * 1.1, 10, 15)) + 'px Georgia';
      stt.regions[li].forEach(r => { const h = holder(r), lp = SK.labelAt(stt, r); g.fillStyle = h >= 0 ? A.shade(stt.players[h].color, -35) : 'rgba(59,42,23,0.9)'; g.fillText(r.name, (lp[0] + 0.5) * sc, (lp[1] + 0.1) * sc); });
    }
    /* roads and how long they take */
    roadTimes(g, stt, li, sc);
    /* places: what everyone's drawing has, and what you have seen since. Only ownership is in colour */
    const E = P.explored[li], mem = P.mem || {}, drawn = new Set();
    const place = (t, x, y, owner, size) => { const px = (x + 0.5) * sc, py = (y + 0.9) * sc, s = Math.max(7, sc * (size || 1.2));
      g.strokeStyle = INK; g.lineWidth = 1.2; SK.placeGlyph(g, t, px, py, s);
      if (owner != null && owner >= 0 && stt.players[owner]) { const c = stt.players[owner].color; g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(px + s * 0.3, py - s * 0.95); g.lineTo(px + s * 0.3, py - s * 1.45); g.lineTo(px + s * 0.75, py - s * 1.3); g.lineTo(px + s * 0.3, py - s * 1.15); g.fill(); g.stroke(); } };
    Object.values(stt.objects).forEach(o => { if (o.layer !== li || o.gone || o.hidden) return; const seen = E[o.y * L.w + o.x]; if (!seen) return;
      if (!['town', 'keep', 'village', 'urverk', 'mine', 'visit', 'post', 'ruin', 'chest'].includes(o.type)) return;
      drawn.add(o.x + ',' + o.y); const owner = o.owner === pi ? pi : mem[o.id] != null ? mem[o.id] : -1;
      place(o.type, o.x, o.y, o.type === 'mine' || o.type === 'village' ? null : owner, o.type === 'town' ? 2 : o.type === 'keep' ? 1.5 : 1.1); });
    (stt.sketch || []).forEach(o => { if (o.l !== li || drawn.has(o.x + ',' + o.y)) return; place(o.t, o.x, o.y, null, o.t === 'town' ? 2 : o.t === 'keep' ? 1.5 : 1.1); });
    /* treasure you were told of: an X */
    (P.treasure || []).map(id => stt.objects[id]).filter(o => o && o.layer === li && !o.gone).forEach(o => { g.strokeStyle = '#8a1a10'; g.lineWidth = 2.4; G.chest(g, (o.x + 0.5) * sc, (o.y + 0.9) * sc, Math.max(10, sc * 1.6)); });
    g.restore();
    /* a dark rim */
    g.strokeStyle = 'rgba(70,40,15,0.6)'; g.lineWidth = 2; edge.forEach(([x, y], i) => i ? g.lineTo(x, y) : (g.beginPath(), g.moveTo(x, y))); g.closePath(); g.stroke();
    return (bakedMap[k] = c);
  }
  /* along the roads between places: how many days a hero takes */
  function roadTimes(g, stt, li, sc) {
    const L = stt.layers[li], w = L.w, places = Object.values(stt.objects).filter(o => o.layer === li && !o.gone && (o.type === 'town' || o.type === 'keep' || o.type === 'urverk' || o.type === 'village'));
    const at = new Map(); places.forEach(o => { [[0, 0], [0, 1], [-1, 1], [1, 1]].forEach(([dx, dy]) => { const x = o.x + dx, y = o.y + dy; if (S.inside(L, x, y) && L.road[y * w + x]) at.set(y * w + x, o); }); });
    const done = new Set(); const perDay = 1500 / D.ROAD_COST;
    g.font = 'bold ' + Math.round(SU.clamp(sc * 0.95, 9, 12)) + 'px Georgia'; g.textAlign = 'center';
    places.forEach(o => {
      const starts = [...at.entries()].filter(([, p]) => p === o).map(([i]) => i); if (!starts.length) return;
      const dist = new Map(), q = starts.slice(); starts.forEach(i => dist.set(i, 0));
      while (q.length) { const i = q.shift(), x = i % w, y = (i / w) | 0, d = dist.get(i), other = at.get(i);
        if (other && other !== o) { const key = [o.id, other.id].sort().join('-'); if (!done.has(key)) { done.add(key); const days = Math.max(1, Math.round(d / perDay));
            const mx = ((o.x + other.x) / 2 + 0.5) * sc, my = ((o.y + other.y) / 2 + 1) * sc; const tx = days + (days === 1 ? ' day' : ' days');
            g.fillStyle = 'rgba(220,203,159,0.9)'; const tw = g.measureText(tx).width + 6; g.fillRect(mx - tw / 2, my - 9, tw, 12); g.fillStyle = '#5a2a10'; g.fillText(tx, mx, my); } continue; }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (!S.inside(L, xx, yy)) continue; const j = yy * w + xx; if (!L.road[j] || dist.has(j)) continue; dist.set(j, d + (dx && dy ? 1.41 : 1)); q.push(j); } }
    });
  }
  function drawHeroMap(t) {
    const stt = st(); if (!stt) return; const cv = hm.cv, dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; bakedMap = {}; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const li = hm.layer, lay = layoutMap(W, H, li), pi = viewer(), P = stt.players[pi], col = P.color;
    /* the table, by lamplight */
    g.fillStyle = A.radial(g, W / 2, H * 0.45, Math.max(W, H) * 0.75, '#3a2a1c', '#0a0705'); g.fillRect(0, 0, W, H);
    /* the tabs: one for each world */
    hm.tabs = [];
    const tabW = Math.min(150, lay.w / 4 - 8);
    D.LAYERS.forEach((ld, i) => { const x = lay.x + 14 + i * (tabW + 8), y = lay.y - 34, on = i === li, h = on ? 40 : 32;
      g.fillStyle = on ? '#e6d4a6' : '#b8a477'; g.strokeStyle = 'rgba(70,40,15,0.8)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y + 40); g.lineTo(x, y + 40 - h + 6); g.quadraticCurveTo(x, y + 40 - h, x + 6, y + 40 - h); g.lineTo(x + tabW - 6, y + 40 - h); g.quadraticCurveTo(x + tabW, y + 40 - h, x + tabW, y + 40 - h + 6); g.lineTo(x + tabW, y + 40); g.fill(); g.stroke();
      g.fillStyle = INK; g.font = (on ? 'bold ' : '') + '15px Georgia'; g.textAlign = 'center'; g.fillText(ld.name, x + tabW / 2, y + 40 - h + 21);
      if (stt.storm && stt.storm.layer === i) { g.strokeStyle = '#3a4a7a'; g.lineWidth = 1.6; spiral(g, x + tabW - 14, y + 40 - h + 15, 7, t); }
      hm.tabs.push({ x, y: y + 40 - h, w: tabW, h, li: i }); });
    /* the paper, and the hands that hold it */
    const baked = bakeMap(li, lay);
    hands(g, lay, col, true, t);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 24; g.drawImage(baked, lay.x, lay.y, lay.w, lay.h); g.restore();
    /* live: your caravans' roads, armies, the storm */
    g.save(); g.translate(lay.x, lay.y); g.beginPath(); g.rect(0, 0, lay.w, lay.h); g.clip();
    const sc = lay.sc, L = stt.layers[li], E = P.explored[li], vis = SK.visible(stt, pi);
    if (RL() && stt.regions) RL().regionsOf(stt, pi).filter(r => r.li === li && r.cv && r.cv.tiles).forEach(r => {
      g.strokeStyle = A.rgba(col, 0.85); g.lineWidth = 2; g.setLineDash([2, 5]); g.lineDashOffset = -t * 12; g.beginPath();
      r.cv.tiles.forEach((i, k) => { const x = (i % L.w + 0.5) * sc, y = (((i / L.w) | 0) + 0.5) * sc; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
      const a = r.cv.army && stt.armies[r.cv.army]; if (a && !a.dead) { g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 1; g.fillRect((a.x + 0.2) * sc, (a.y + 0.3) * sc, Math.max(6, sc * 0.7), Math.max(4, sc * 0.45)); g.strokeRect((a.x + 0.2) * sc, (a.y + 0.3) * sc, Math.max(6, sc * 0.7), Math.max(4, sc * 0.45)); }
      if (r.cv.risk > 0.04) { const mid = r.cv.tiles[Math.floor(r.cv.tiles.length / 2)]; g.fillStyle = '#8a1a10'; g.font = 'bold 12px Georgia'; g.fillText('!', (mid % L.w + 0.5) * sc, (((mid / L.w) | 0)) * sc); } });
    Object.values(stt.armies).forEach(a => { if (a.dead || a.layer !== li || a.caravan || a.temp) return; const mine = a.owner === pi;
      if (!mine && !(a.owner >= 0 && vis && vis[li][a.y * L.w + a.x])) return;
      const x = (a.x + 0.5) * sc, y = (a.y + 0.5) * sc, c = stt.players[a.owner].color, r = a.heroId ? Math.max(4, sc * 0.55) : Math.max(3, sc * 0.4);
      g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + r * 1.6); g.arc(x, y, r, Math.PI * 0.8, Math.PI * 2.2); g.closePath(); g.fill(); g.stroke(); });
    /* the storm: where it is now, and where it has been */
    const s = stt.storm;
    if (s) { const trail = (s.trail || []).filter(p => p.layer === li);
      if (trail.length > 1) { g.strokeStyle = 'rgba(40,60,110,0.7)'; g.lineWidth = 1.5; g.setLineDash([3, 4]); g.beginPath(); trail.forEach((p, k) => k ? g.lineTo((p.x + 0.5) * sc, (p.y + 0.5) * sc) : g.moveTo((p.x + 0.5) * sc, (p.y + 0.5) * sc)); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(40,60,110,0.85)'; g.font = '10px Georgia'; trail.slice(0, -1).forEach(p => { g.beginPath(); g.arc((p.x + 0.5) * sc, (p.y + 0.5) * sc, 2, 0, Math.PI * 2); g.fill(); g.fillText(String(p.day), (p.x + 0.5) * sc, (p.y + 0.5) * sc - 5); }); }
      if (s.layer === li) { const x = (s.x + 0.5) * sc, y = (s.y + 0.5) * sc;
        g.fillStyle = 'rgba(40,60,110,0.12)'; g.beginPath(); g.arc(x, y, s.r * sc, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(40,60,110,0.85)'; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.beginPath(); g.arc(x, y, s.r * sc, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        g.lineWidth = 2; spiral(g, x, y, Math.max(10, s.r * sc * 0.6), t);
        g.fillStyle = '#2a3a6a'; g.font = 'italic bold 13px Georgia'; g.textAlign = 'center'; g.fillText('the Sunear’Zikhron', x, y + s.r * sc + 14); } }
    /* what the pointer is over */
    let hov = null;
    if (hm.mouse) { const mx = (hm.mouse.x - lay.x) / sc, my = (hm.mouse.y - lay.y) / sc; if (mx >= 0 && my >= 0 && mx < L.w && my < L.h) { hov = { x: Math.floor(mx), y: Math.floor(my) };
        g.strokeStyle = 'rgba(138,26,16,0.9)'; g.lineWidth = 1.5; g.strokeRect(hov.x * sc - sc, hov.y * sc - sc, sc * 3, sc * 3); } }
    g.restore();
    hands(g, lay, col, false, t);
    /* words */
    g.textAlign = 'center'; g.fillStyle = '#e8d6a8'; g.font = '13px Georgia';
    let line = 'Click to look there · 1–4 or the tabs for each world · M or Esc to put the map away';
    if (hov) { const r = RL() && RL().regionAt(stt, li, hov.x, hov.y); if (r) { const h = r.owner === pi ? 'yours' : (P.memReg && P.memReg[r.id] >= 0 ? stt.players[P.memReg[r.id]].name + '’s, when last seen' : 'held by nobody you know of');
        line = r.name + ' — ' + h + (E[hov.y * L.w + hov.x] ? '' : ' · not yet seen'); } }
    g.fillText(line, W / 2, lay.y + lay.h + 26);
    g.font = '12px Georgia'; g.fillStyle = '#b8a477';
    g.fillText('Solid line in your colour: your land · dashed lines: rivals’ land you know of · dotted: your caravans’ roads (! = bandits) · spiral: the storm, with the days it was there', W / 2, lay.y + lay.h + 46);
    if (stt.storm && stt.storm.layer !== li) { g.fillStyle = '#c9d4ff'; g.font = 'italic 13px Georgia'; g.fillText('The Sunear’Zikhron is on ' + D.LAYERS[stt.storm.layer].name + '.', W / 2, lay.y - 44); }
    hm.lay = lay;
  }
  function spiral(g, x, y, r, t) { g.beginPath(); for (let k = 0; k <= 40; k++) { const u = k / 40, a = u * Math.PI * 4 - t * 0.8, rr = r * u; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
  /* two gloved hands holding the paper at its sides: the hands and sleeves beyond the edges, the thumbs over the front */
  function hands(g, lay, col, behind, t) {
    const sway = Math.sin(t * 0.8) * 2, my = lay.y + lay.h * 0.58 + sway, H = window.innerHeight;
    const lw = '#6b4a2c', ld = '#33200f', lh = '#9a7448', line = 'rgba(20,10,4,0.75)';
    [[lay.x, 1], [lay.x + lay.w, -1]].forEach(([ex, f]) => {
      g.save(); g.translate(ex, my); g.scale(f, 1); g.lineJoin = 'round'; g.lineCap = 'round';
      if (behind) {
        /* the sleeve, from the wrist down out of sight */
        const down = H - my + 40;
        g.fillStyle = A.lin(g, -260, 0, -20, 0, [[0, A.shade(col, -60)], [0.6, A.shade(col, -25)], [1, A.shade(col, -5)]]);
        g.beginPath(); g.moveTo(-14, 52); g.bezierCurveTo(-24, 150, -70, down * 0.6, -120, down); g.lineTo(-330, down); g.bezierCurveTo(-250, down * 0.55, -150, 150, -100, 60); g.closePath(); g.fill();
        g.strokeStyle = line; g.lineWidth = 2; g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; [0.35, 0.6].forEach(k => { g.beginPath(); g.moveTo(-60 - k * 40, 90 + k * 60); g.quadraticCurveTo(-90 - k * 60, 140 + k * 120, -140 - k * 70, down * (0.7 + k * 0.2)); g.stroke(); });
        /* the cuff */
        g.fillStyle = A.lin(g, -100, 40, -10, 70, [[0, '#7a5a20'], [0.5, '#d9b87a'], [1, '#6a4a18']]);
        g.beginPath(); g.moveTo(-104, 46); g.quadraticCurveTo(-60, 30, -10, 40); g.lineTo(-14, 64); g.quadraticCurveTo(-60, 56, -102, 72); g.closePath(); g.fill(); g.strokeStyle = line; g.lineWidth = 1.8; g.stroke();
        /* the hand beyond the paper's edge (the fingers are behind the paper) */
        g.fillStyle = A.radial(g, -34, -6, 76, lh, ld);
        g.beginPath(); g.moveTo(6, -44); g.bezierCurveTo(-18, -62, -62, -50, -72, -14); g.bezierCurveTo(-82, 18, -66, 44, -38, 48); g.lineTo(-8, 44); g.bezierCurveTo(2, 30, 6, 0, 6, -44); g.closePath(); g.fill();
        g.strokeStyle = line; g.lineWidth = 2; g.stroke();
        g.strokeStyle = 'rgba(255,225,180,0.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-58, -30); g.quadraticCurveTo(-42, -48, -18, -48); g.stroke();
        g.strokeStyle = 'rgba(20,10,4,0.4)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(-64, 0); g.quadraticCurveTo(-46, 30, -14, 34); g.stroke(); g.setLineDash([]);
      } else {
        /* the thumb lies flat over the front of the paper, pointing in and a little up */
        g.save(); g.translate(-4, -8); g.rotate(-0.42);
        g.fillStyle = 'rgba(30,18,6,0.3)'; g.beginPath(); g.ellipse(24, 7, 26, 9, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = A.lin(g, 0, -14, 0, 14, [[0.1, lh], [0.5, lw], [1, ld]]);
        g.beginPath(); g.moveTo(-10, -11); g.bezierCurveTo(6, -16, 20, -14, 30, -10); g.bezierCurveTo(43, -5, 43, 8, 30, 9); g.bezierCurveTo(18, 10, 6, 14, -10, 14); g.closePath(); g.fill();
        g.strokeStyle = line; g.lineWidth = 2; g.stroke();
        /* the glove's seam at the tip, a crease at the joint, a gleam on the leather */
        g.strokeStyle = 'rgba(20,10,4,0.45)'; g.lineWidth = 1; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(30, -8); g.bezierCurveTo(40, -6, 40, 6, 30, 8); g.stroke(); g.setLineDash([]);
        g.strokeStyle = 'rgba(20,10,4,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(12, -9); g.quadraticCurveTo(15, 0, 12, 10); g.stroke();
        g.strokeStyle = 'rgba(255,225,180,0.28)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -7); g.lineTo(28, -6); g.stroke();
        g.restore();
      }
      g.restore();
    });
  }
  function mapClick(mx, my) {
    const stt = st(); if (!stt || !hm.lay) return;
    const tab = (hm.tabs || []).find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h); if (tab) { hm.layer = tab.li; return; }
    const lay = hm.lay, L = stt.layers[hm.layer], x = Math.floor((mx - lay.x) / lay.sc), y = Math.floor((my - lay.y) / lay.sc);
    if (x < 0 || y < 0 || x >= L.w || y >= L.h) { SK.closeMap(); return; }
    SK.closeMap(); if (V.worlds) V.worlds = false; V.centerOn(hm.layer, x, y); if (SU.ui) SU.ui.refresh();
  }

  /* ======================= the worlds view ======================= */
  let worldTex = {};
  const MINI = { water: '#2a5f86', grass: '#5d8a3a', dirt: '#8a6a44', rough: '#7c7766', sand: '#d1b77a', snow: '#e3ebf2', swamp: '#4f5e3a', ash: '#5a4740', dusk: '#4a3f66', moon: '#b9b6c8', void: '#05050a' };
  /* a world as a ball, lit from the upper left: the land where you have been, the drawing where you have not */
  const onDisc = (L, x, y) => { const lon = (x / L.w - 0.5) * 2.7, lat = (y / L.h - 0.5) * 2.5; return [Math.sin(lon) * Math.cos(lat), Math.sin(lat)]; };
  function worldBall(stt, li, pi, R) {
    const P = SU.paint, L = stt.layers[li], key = li + ':' + stt.day + ':' + pi + ':' + R + ':' + stt.seed; if (worldTex[li] && worldTex[li].key === key) return worldTex[li].c;
    const E = stt.players[pi].explored[li], src = SU.ground.sketch(stt, li).getContext('2d').getImageData(0, 0, L.w, L.h).data, pad = Math.ceil(R * 0.14), n = Math.ceil(R + pad) * 2, c = A.canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, N = P.noise('fbm2'), F = P.noise('fine'), air = P.rgb(['#ffd0a0', '#b0dcff', '#c0f0d0'][li] || '#d8d0ff');
    const at = (x, y, o) => { x = SU.clamp(x, 0, L.w - 1); y = SU.clamp(y, 0, L.h - 1); const i = y * L.w + x; if (E[i]) { o[0] = src[i * 4]; o[1] = src[i * 4 + 1]; o[2] = src[i * 4 + 2]; o[3] = 0; } else { const w = L.t[i] === S.TC.water; o[0] = w ? 128 : 214; o[1] = w ? 146 : 196; o[2] = w ? 144 : 150; o[3] = 1; } return o; }, o = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + 0.5 - n / 2) / R, Y = (y + 0.5 - n / 2) / R, rr = X * X + Y * Y, q = (y * n + x) * 4;
      if (rr > 1) { const e = Math.sqrt(rr) - 1, a = Math.exp(-e * 24) * SU.clamp(0.42 - X * 0.5 - Y * 0.42, 0, 1) * 0.75; if (a > 0.01) { d[q] = air[0]; d[q + 1] = air[1]; d[q + 2] = air[2]; d[q + 3] = a * 255; } continue; }
      const Z = Math.sqrt(1 - rr), lat = Math.asin(Y), lon = Math.asin(SU.clamp(X / Math.max(0.001, Math.cos(lat)), -1, 1)), n1 = P.samp(N, lon * 130, lat * 130), fx = (lon / 2.7 + 0.5) * L.w - 0.5 + n1 * 3 + P.samp(N, lon * 420, lat * 420) * 2.6, fy = (lat / 2.5 + 0.5) * L.h - 0.5 + P.samp(N, lon * 130 + 77, lat * 130) * 3 + P.samp(N, lon * 420 + 90, lat * 420) * 2.6, i0 = Math.floor(fx), j0 = Math.floor(fy), u = fx - i0, v = fy - j0;
      at(i0, j0, o[0]); at(i0 + 1, j0, o[1]); at(i0, j0 + 1, o[2]); at(i0 + 1, j0 + 1, o[3]); const m = k => (o[0][k] * (1 - u) + o[1][k] * u) * (1 - v) + (o[2][k] * (1 - u) + o[3][k] * u) * v;
      const dr = m(3), cl = P.sst(0.12, 0.34, P.samp(N, lon * 70 + 200 + n1 * 26, lat * 130 + li * 90)) * 0.72 * (1 - dr * 0.75), bump = 1 + (n1 - P.samp(N, lon * 130 + 2.5, lat * 130 + 2)) * 1.8 + P.samp(F, lon * 300, lat * 300) * 0.25;
      let li2 = -X * 0.62 - Y * 0.5 + Z * 0.6; li2 = 0.05 + P.sst(-0.22, 0.85, li2) * 1.16; const f = Math.pow(1 - Z, 2.2) * SU.clamp(0.4 - X * 0.6 - Y * 0.5, 0, 1), aa = SU.clamp((1 - Math.sqrt(rr)) * R, 0, 1);
      for (let k = 0; k < 3; k++) { let w = m(k) * bump; w += ([255, 246, 232][k] - w) * cl; d[q + k] = Math.min(255, w * li2 * [1.08, 1, 0.94][k] + air[k] * f * 0.85); } d[q + 3] = 255 * aa; }
    g.putImageData(im, 0, 0); c.R = R; worldTex[li] = { key, c }; return c;
  }
  function worldPlaces(stt, W, H, t) {
    const wide = W > H * 1.1, cx = W / 2, cy = H * 0.5, day = stt.day, out = [], r0 = wide ? Math.min(H * 0.2, W * 0.12) : Math.min(W * 0.2, H * 0.13);
    /* two rings round Velki, drawn long the way the screen is long, so no world ever covers another */
    const ring = k => wide ? [W * [0.25, 0.4][k], H * [0.3, 0.34][k]] : [W * [0.27, 0.33][k], H * [0.24, 0.37][k]], at = (ph, k) => { const [a, b] = ring(k); return [cx + Math.cos(ph) * a, cy + Math.sin(ph) * b]; };
    out.push({ li: 0, x: cx, y: cy, r: r0 });
    const ph1 = S.phase(day, 'xikia') * Math.PI * 2 + t * 0.01; let ph2 = S.phase(day, 'leotik') * Math.PI * 2 + t * 0.006; const d0 = Math.atan2(Math.sin(ph2 - ph1), Math.cos(ph2 - ph1)); if (Math.abs(d0) < 1.45) ph2 = ph1 + (d0 < 0 ? -1.45 : 1.45);
    const near = (ph, k, r) => { const p = at(ph, k), q = Math.hypot(p[0] - cx, p[1] - cy), lo = r0 + r + 46; const o = q < lo ? [cx + (p[0] - cx) / q * lo, cy + (p[1] - cy) / q * lo * (wide ? 0.9 : 1)] : p, i = wide ? 0 : 1, c0 = wide ? cx : cy, far = r0 + r + (wide ? 44 : 66); if (Math.abs(o[i] - c0) < far) o[i] = c0 + (o[i] < c0 ? -far : far); return o; };
    { const p = near(ph1, 0, r0 * 0.76); out.push({ li: 1, x: p[0], y: SU.clamp(p[1], r0 * 0.8 + 36, H - r0 * 0.8 - 48), r: r0 * 0.76, orbit: ring(0) }); }
    { const p = near(ph2, 1, r0 * 0.6); out.push({ li: 2, x: p[0], y: SU.clamp(p[1], r0 * 0.62 + 36, H - r0 * 0.62 - 48), r: r0 * 0.6, orbit: ring(1) }); }
    (stt.moons || []).forEach((mo, k) => { const host = out[mo.tatu % 3]; const a = (day / 10 + k * 1.7) * Math.PI * 2 / 3 + t * 0.03; out.push({ moon: mo, li: 3, x: host.x + Math.cos(a) * host.r * 1.7, y: host.y + Math.sin(a) * host.r * 1.7 * 0.5, r: Math.max(8, r0 * 0.15), back: Math.sin(a) < 0, host }); });
    return out;
  }
  SK.drawWorlds = function (ctx, W, H, t) {
    const stt = st(), pi = viewer(), P = stt.players[pi];
    const PT = SU.paint; if (!SK._sky || SK._sky.w !== W || SK._sky.h !== H) SK._sky = { w: W, h: H, c: PT.sky(Math.ceil(W * 0.8), Math.ceil(H * 0.8), { top: '#080618', mid: '#0e0a26', low: '#1a1034', sun: [0.08, 0.05], sunCol: '#8a6a80', glow: 0.55, stars: 700, seed: 11, river: [0.75, 0.55, 1] }), v: PT.vignette(W, H, 0.7, '#02010a') };
    ctx.drawImage(SK._sky.c, 0, 0, W, H); for (let i = 0; i < 14; i++) PT.glow(ctx, (i * 0.618 % 1) * W, (i * 0.377 % 1) * H, 7, '#e8e4ff', 0.3 + Math.sin(t * 1.3 + i * 2) * 0.3);
    const pl = worldPlaces(stt, W, H, t);
    /* orbits */
    ctx.save(); ctx.lineWidth = 1.2; ctx.setLineDash([2, 7]); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(220,206,255,0.4)'; pl.filter(p => p.orbit).forEach(p => { ctx.beginPath(); ctx.ellipse(W / 2, H * 0.5, p.orbit[0], p.orbit[1], 0, 0, Math.PI * 2); ctx.stroke(); }); ctx.restore();
    /* where on a world's ball a place on its land sits */
    const onBall = (p, li, x, y) => { const L = stt.layers[li]; if (p.moon) return [p.x, p.y]; const q = onDisc(L, x, y); return [p.x + q[0] * p.r, p.y + q[1] * p.r]; };
    const placeFor = (li, x, y) => { if (li < 3) return pl[li]; return pl.find(p => p.moon && Math.hypot(p.moon.x - x, p.moon.y - y) <= p.moon.r + 3) || null; };
    /* the Urverk: threads through the Duat */
    const done = new Set(); SK._threads = [];
    Object.values(stt.objects).forEach(o => { if (o.type !== 'urverk' || !o.link || done.has(o.id)) return; const d = stt.objects[o.link]; if (!d) return; done.add(o.id); done.add(d.id);
      if (o.layer === d.layer) return;
      const pa = placeFor(o.layer, o.x, o.y), pb = placeFor(d.layer, d.x, d.y); if (!pa || !pb) return;
      const [ax, ay] = onBall(pa, o.layer, o.x, o.y), [bx, by] = onBall(pb, d.layer, d.x, d.y);
      const open = SU.rules.urverkOpen(stt, o) && o.triggerKnown, known = (P.knownUrverk || []).includes(o.id) || P.explored[o.layer][o.y * stt.layers[o.layer].w + o.x];
      const mx = (ax + bx) / 2, my = Math.min(ay, by) - Math.hypot(ax - bx, ay - by) * 0.25;
      ctx.save(); ctx.lineWidth = open ? 2.4 : 1.2; ctx.strokeStyle = open ? 'rgba(200,180,255,0.9)' : 'rgba(150,140,200,0.28)'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); if (open) { ctx.globalAlpha = 0.22; ctx.lineWidth = 9; ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 2.4; ctx.setLineDash([10, 6]); ctx.lineDashOffset = -t * 30; } else ctx.setLineDash([3, 6]);
      ctx.stroke(); ctx.restore();
      SK._threads.push({ ax, ay, bx, by, mx, my, o, d, open, known }); });
    /* the worlds: moons behind first, then the worlds, then moons in front, then the words over all */
    const words = [], say = (txt, x, y, font, col) => words.push([txt, x, y, font, col]), hot = SK._hoverWorld;
    const rank = p => p.moon ? (p.back ? 0 : 2) : 1;
    pl.slice().sort((a, b) => rank(a) - rank(b) || a.y - b.y).forEach(p => {
      const lit = hot && hot.li === p.li && (!p.moon || (hot.moon && hot.moon.name === p.moon.name)); if (lit) PT.glow(ctx, p.x, p.y, p.r * 1.7, '#ffd890', 0.45);
      if (p.moon) { const R = Math.max(8, Math.round(p.r)); SK._moon = SK._moon && SK._moon.R === R ? SK._moon : PT.world(R, Object.assign({}, PT.WORLDS.kalo, { lx: -0.7, ly: -0.55, lz: 0.4 })); const m = SK._moon; ctx.drawImage(m, p.x - m.width / 2, p.y - m.height / 2); if (lit) say(p.moon.name, p.x, p.y + p.r + 15, '13px Georgia', '#f0e8ff'); return; }
      const R = Math.round(p.r * Math.min(1.5, V.dpr)), c = worldBall(stt, p.li, pi, R), k = p.r / R; ctx.drawImage(c, p.x - c.width / 2 * k, p.y - c.height / 2 * k, c.width * k, c.height * k);
      const L = stt.layers[p.li];
      /* the storm, if it is here */
      const s = stt.storm; if (s && s.layer === p.li) { const q = onDisc(L, s.x, s.y), sx = p.x + q[0] * p.r, sy = p.y + q[1] * p.r, sr = Math.max(9, s.r / L.w * p.r * 2.2); ctx.save(); ctx.globalAlpha = 0.85; ctx.drawImage(PT.puff('#5a6088'), sx - sr * 1.3, sy - sr * 1.1, sr * 2.6, sr * 2.2); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(225,235,255,0.9)'; ctx.lineWidth = 1.5; spiral(ctx, sx, sy, sr * 0.8, t * 2); ctx.restore(); }
      /* your towns and armies */
      Object.values(stt.objects).forEach(o => { if (o.layer !== p.li || o.type !== 'town' || o.owner < 0 || o.gone) return; if (o.owner !== pi && !P.explored[p.li][o.y * L.w + o.x]) return; const q = onDisc(L, o.x, o.y), X = p.x + q[0] * p.r, Y = p.y + q[1] * p.r; PT.glow(ctx, X, Y, 14, stt.players[o.owner].color, 0.7); ctx.fillStyle = stt.players[o.owner].color; ctx.strokeStyle = '#fff2cc'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(X, Y - 5.5); ctx.lineTo(X + 4.5, Y); ctx.lineTo(X, Y + 5.5); ctx.lineTo(X - 4.5, Y); ctx.closePath(); ctx.fill(); ctx.stroke(); });
      Object.values(stt.armies).forEach(a => { if (a.dead || a.layer !== p.li || a.owner !== pi || a.caravan) return; const q = onDisc(L, a.x, a.y); PT.glow(ctx, p.x + q[0] * p.r, p.y + q[1] * p.r, 9, '#fff0b0', 0.95); });
      const mine = RL() ? RL().regionsOf(stt, pi).filter(r => r.li === p.li).length : 0, towns = S.townsOf(stt, pi).filter(o => o.layer === p.li).length;
      say(D.LAYERS[p.li].name, p.x, p.y + p.r + 23, 'bold 18px Georgia', lit ? '#fff4d0' : '#ffe3a3'); say((mine ? mine + (mine === 1 ? ' territory' : ' territories') : 'no land of yours') + (towns ? ' · ' + towns + (towns === 1 ? ' town' : ' towns') : ''), p.x, p.y + p.r + 41, '13px Georgia', '#cfc2ff');
    });
    ctx.drawImage(SK._sky.v, 0, 0, W, H);
    ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; words.forEach(([txt, x, y, f, c]) => { ctx.font = f; ctx.strokeStyle = 'rgba(6,3,18,0.85)'; ctx.lineWidth = 4; ctx.strokeText(txt, x, y); ctx.fillStyle = c; ctx.fillText(txt, x, y); }); ctx.restore();
    ctx.textAlign = 'center'; ctx.fillStyle = '#d8ccff'; ctx.font = 'italic 14px Georgia';
    (W > 640 ? ['The Mbaru Tatu. Pick a world to go down to it. Bright threads are Urverk open today, dim ones are closed.'] : ['The Mbaru Tatu. Pick a world to go down to it.', 'Bright threads are Urverk open today.']).forEach((l, i) => ctx.fillText(l, W / 2, 26 + i * 18));
    SK._worldPl = pl;
  };
  SK.worldsHit = function (mx, my) { const pl = SK._worldPl || []; return pl.slice().reverse().find(p => Math.hypot(p.x - mx, p.y - my) <= p.r) || null; };
  SK.worldsHover = function (mx, my) {
    const stt = st(); if (!stt) return null; const p = SK.worldsHit(mx, my); SK._hoverWorld = p;
    if (p) { if (p.moon) return p.moon.name + ', a moon of ' + D.LAYERS[p.moon.tatu].name + '. Reached only through its own Kalo Urverk.'; return D.LAYERS[p.li].name + ' — ' + D.LAYERS[p.li].sub + '. Click to go down to it.'; }
    const th = (SK._threads || []).find(q => { for (let k = 0; k <= 20; k++) { const u = k / 20, x = (1 - u) * (1 - u) * q.ax + 2 * (1 - u) * u * q.mx + u * u * q.bx, y = (1 - u) * (1 - u) * q.ay + 2 * (1 - u) * u * q.my + u * u * q.by; if (Math.hypot(x - mx, y - my) < 7) return true; } return false; });
    if (th) { const n = SU.rules.urverkNext(stt, th.o); return 'An Urverk between ' + D.LAYERS[th.o.layer].name + ' and ' + D.LAYERS[th.d.layer].name + ': ' + (!th.o.triggerKnown ? 'its trigger is lost.' : th.open ? 'open' + (th.o.window ? ' for ' + SU.plural(SU.rules.urverkOpenFor(stt, th.o), 'more day') : '') + '.' : 'closed; it opens in ' + SU.plural(n, 'day') + '.'); }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);

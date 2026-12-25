// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: THE GROUND AND THE PLACE
   Paints the arena as a real place: sky and far hills, ground
   with height and texture lit by one low sun from the upper left,
   grass, stones, flagstones, dunes or ember cracks by terrain,
   a border of trees, cliffs or watching crowds, and every tree,
   rock, pillar and pond that stands on the field.

   Everything is painted ONCE per match (and again if the window
   changes size) into offscreen pictures, so a frame only copies
   them. It keeps its own random numbers and never touches the
   match.

   render.js asks DYA.stage for the pictures; with this file (or
   this visual) switched off it falls back to a plain field.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx, U = DYA.util, SPR = DYA.sprites;
  if (!FX) return;
  const TAU = Math.PI * 2;
  const ST = {};
  const PAD = 26;                        // extra picture round the view, so a shaken camera never shows an edge
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  const css = (c, a) => a == null ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
  const hex = h => { const n = parseInt(h.replace('#', '').slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  /* smooth value noise from its own table */
  function noiseFn(seed) {
    const rng = new U.Rng(seed >>> 0), T = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) T[i] = rng.next();
    const n = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const h = (a, b) => T[((a * 57 + b * 131) ^ (b * 17 + (a >> 3))) & 4095];
      const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
      return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    };
    n.f = (x, y, o) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * n(x, y); t += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; } return s / t; };
    return n;
  }

  /* ================= THE PLACES ================= */
  /* a, b, c: ground colours; dirt: where feet have worn it; sun, shade: the colour of light and of shadow */
  const PLACES = {
    plains: { a: [126, 134, 62], b: [92, 112, 48], c: [184, 164, 82], dirt: [158, 122, 76], sun: [255, 216, 150], shade: [40, 50, 78], haze: [244, 206, 150],
      sky: [[86, 124, 164], [206, 184, 152], [255, 222, 160]], ridge: [[172, 164, 130], [120, 132, 88], [80, 100, 60]], tuft: 1, flower: ['#f3e9c0', '#e8b84a', '#c96a5a'], border: ['tree', 'tree', 'bush', 'bush', 'rock'], stand: 1, bump: 1, cloud: 0.2, mist: [255, 238, 206], mistA: 0.12, shaft: 0.13 },
    forest: { a: [78, 100, 50], b: [52, 78, 42], c: [122, 122, 58], dirt: [112, 86, 56], sun: [255, 224, 150], shade: [20, 36, 46], haze: [196, 204, 146],
      sky: [[88, 124, 120], [170, 186, 140], [240, 226, 160]], ridge: [[126, 148, 110], [78, 106, 72], [44, 72, 46]], tuft: 1.2, flower: ['#dfe8ff', '#f0d878'], border: ['tree', 'tree', 'tree', 'bush', 'fern'], fern: 1, leaf: 1, bump: 1.1, cloud: 0.28, dapple: 1, mist: [220, 236, 190], mistA: 0.16, shaft: 0.22 },
    mountain: { a: [122, 116, 104], b: [96, 94, 90], c: [150, 142, 120], dirt: [138, 122, 100], sun: [255, 232, 196], shade: [38, 46, 74], haze: [198, 206, 220],
      sky: [[74, 108, 160], [156, 178, 204], [240, 224, 204]], ridge: [[160, 172, 194], [120, 130, 152], [84, 90, 104]], peaks: 1, snow: 1, tuft: 0.35, stone: 1, border: ['cliff', 'rock', 'pine', 'pine', 'rock'], stand: 1, bump: 2.1, cloud: 0.26, mist: [226, 236, 250], mistA: 0.2, shaft: 0.1 },
    desert: { a: [214, 176, 112], b: [190, 146, 88], c: [234, 202, 140], dirt: [176, 132, 82], sun: [255, 226, 160], shade: [92, 62, 84], haze: [250, 214, 156],
      sky: [[112, 142, 170], [228, 192, 146], [255, 224, 160]], ridge: [[232, 190, 140], [206, 158, 108], [170, 122, 80]], mesa: 1, dunes: 1, tuft: 0.12, border: ['rock', 'cliff', 'scrub', 'scrub'], stand: 1, bump: 1.5, cloud: 0.12, mist: [255, 230, 180], mistA: 0.14, shaft: 0.1 },
    ocean: { a: [204, 184, 136], b: [150, 150, 104], c: [226, 208, 160], dirt: [186, 162, 116], sun: [255, 236, 190], shade: [40, 66, 96], haze: [210, 230, 232],
      sky: [[72, 134, 178], [156, 200, 214], [250, 236, 200]], ridge: [[150, 186, 196], [106, 146, 146], [84, 116, 92]], sea: 1, tuft: 0.4, shell: 1, border: ['rock', 'reed', 'bush', 'rock', 'reed'], stand: 1, bump: 1, cloud: 0.18, mist: [230, 246, 250], mistA: 0.16, shaft: 0.1 },
    eldi_aagac: { a: [92, 62, 50], b: [62, 46, 44], c: [126, 78, 50], dirt: [106, 74, 58], sun: [255, 170, 92], shade: [32, 22, 44], haze: [214, 116, 66],
      sky: [[52, 40, 62], [148, 74, 62], [252, 156, 78]], ridge: [[150, 82, 62], [96, 54, 50], [58, 36, 38]], ember: 1, ash: 1, tuft: 0.25, border: ['firetree', 'firetree', 'rock', 'scrub'], bump: 1.5, cloud: 0.2, mist: [255, 172, 110], mistA: 0.12, shaft: 0.16 },
    elsharyn: { a: [48, 82, 72], b: [32, 60, 62], c: [76, 106, 78], dirt: [74, 80, 72], sun: [170, 240, 226], shade: [10, 22, 44], haze: [84, 156, 154],
      sky: [[14, 28, 52], [32, 78, 92], [112, 190, 178]], ridge: [[52, 104, 108], [30, 70, 78], [18, 46, 54]], night: 1, moss: 1, tuft: 0.9, fern: 1, flower: ['#8ff2e0', '#d8b8ff'], border: ['glowtree', 'glowtree', 'fern', 'shroom', 'bush'], bump: 1.1, cloud: 0.2, mist: [130, 226, 214], mistA: 0.16, shaft: 0.16 },
    arpeggio: { a: [160, 140, 104], b: [132, 114, 86], c: [186, 164, 122], dirt: [172, 142, 98], sun: [255, 220, 158], shade: [52, 46, 78], haze: [250, 210, 156],
      sky: [[88, 118, 158], [214, 180, 146], [255, 218, 156]], ridge: [[190, 164, 134], [148, 126, 102], [106, 92, 76]], flag: 1, tuft: 0.35, border: ['pillar', 'bush', 'pillar', 'rock'], stand: 2, bump: 0.8, cloud: 0.18, mist: [255, 234, 196], mistA: 0.12, shaft: 0.16 },
    spire_cliffs: { a: [104, 96, 100], b: [78, 74, 86], c: [132, 116, 118], dirt: [124, 108, 104], sun: [255, 196, 158], shade: [30, 26, 62], haze: [198, 150, 176],
      sky: [[52, 46, 96], [142, 98, 138], [255, 178, 140]], ridge: [[158, 118, 156], [104, 80, 122], [64, 52, 86]], spiky: 1, slab: 1, tuft: 0.18, stone: 1, border: ['spire', 'spire', 'rock', 'cliff'], stand: 2, bump: 1.9, cloud: 0.22, mist: [226, 186, 220], mistA: 0.2, shaft: 0.13 },
  };
  function placeFor(T) {
    if (PLACES[T.id]) return PLACES[T.id];
    const f = new Set(T.features || []);
    const base = f.has('glowmoss') ? 'elsharyn' : f.has('firetrees') || f.has('embers') ? 'eldi_aagac' : f.has('pillars') || f.has('banners') ? 'arpeggio' : f.has('spires') ? 'spire_cliffs'
      : f.has('cliffs') ? 'mountain' : f.has('dunes') ? 'desert' : f.has('water') || T.water ? 'ocean' : f.has('trees') ? 'forest' : 'plains';
    const P = Object.assign({}, PLACES[base]);
    if (T.ground) { const g = hex(T.ground); P.a = mix(P.a, g, 0.75); P.b = mix(P.b, g.map(v => v * 0.75), 0.75); P.c = mix(P.c, g.map(v => Math.min(255, v * 1.25)), 0.75); }
    return P;
  }
  ST.place = placeFor;

  /* ================= THINGS THAT STAND UP =================
     each returns { cv, ax, ay, w, h }: the picture and, in world units, its size and where its foot is */
  function pix(w, h, k, fn) {             // a picture made point by point: fn(x, y) in world units → [r,g,b,a] or null
    const cv = mk(w * k, h * k), g = cv.getContext('2d'), im = g.createImageData(cv.width, cv.height), D = im.data;
    for (let j = 0, i = 0; j < cv.height; j++) for (let q = 0; q < cv.width; q++, i += 4) {
      const c = fn(q / k, j / k); if (!c) continue;
      D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = c[3] == null ? 255 : c[3];
    }
    g.putImageData(im, 0, 0); return cv;
  }
  const SUN = (() => { const v = [-0.62, -0.62, 0.48], l = Math.hypot(...v); return v.map(q => q / l); })();
  function lit(col, L, P, ao) {           // one light, warm; one shadow, cool
    const s = clamp(L, 0, 1.25), c = [0, 0, 0];
    for (let i = 0; i < 3; i++) c[i] = col[i] * (0.3 + 0.95 * s * (P.sun[i] / 235)) * (ao == null ? 1 : ao) + P.shade[i] * 0.24 * (1 - Math.min(1, s));
    return c;
  }

  /* stone of any outline: facets, cracks, moss on top */
  function stone(P, rng, k, w, h, o) {
    o = o || {};
    const N = noiseFn(rng.next() * 1e9), cells = [], nC = o.cells || 12;
    for (let i = 0; i < nC; i++) { const a = rng.next() * TAU, b = 0.55; cells.push([rng.next() * w, rng.next() * h, Math.cos(a) * b, Math.sin(a) * b]); }
    const base = o.col || [142, 134, 122], W = w / 2, lob = [];
    const outline = o.outline || ((u) => Math.pow(Math.max(0, 1 - u * u), 0.42) * (0.78 + 0.3 * N(u * 3 + 9, 1)));   // height of the top edge at u -1..1
    for (let i = 0; i <= 64; i++) { const u = i / 32 - 1; lob.push(clamp(outline(u), 0, 1) * (h - 5)); }
    const top = u => { const f = clamp((u + 1) * 32, 0, 63.99), i = f | 0; return lob[i] + (lob[i + 1] - lob[i]) * (f - i); };
    return pix(w, h, k, (x, y) => {
      const u = (x - W) / W; if (Math.abs(u) >= 1) return null;
      const H = top(u), up = h - 3 - y;                       // height above the foot
      const foot = Math.sqrt(Math.max(0, 1 - u * u)) * 4 - 3 + (N(x * 0.3, 5) - 0.5) * 2;
      if (up > H || up < -foot) return null;
      let d1 = 1e9, d2 = 1e9, c1 = cells[0];
      const wx = x + (N(x * 0.12, y * 0.12) - 0.5) * 12, wy = y + (N(x * 0.12 + 40, y * 0.12) - 0.5) * 12;
      for (const c of cells) { const dx = wx - c[0], dy = (wy - c[1]) * (o.stretch || 1), d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; c1 = c; } else if (d < d2) d2 = d; }
      const v = up / Math.max(6, H), ny = -(v * 1.25 - 0.45), nx = u * 0.85;
      const n = [nx * 0.75 + c1[2], ny * 0.75 + c1[3], 0.62], l = Math.hypot(n[0], n[1], n[2]);
      let L = Math.max(0, (n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) / l) * 1.05;
      const g = N.f(x * 0.35, y * 0.35, 3); L += (g - 0.5) * 0.35;
      const crack = Math.sqrt(d2) - Math.sqrt(d1); if (crack < 1.5) L *= 0.55 + crack * 0.3;
      if (o.strata) L *= 0.86 + 0.22 * Math.sin(y * 0.42 + N(x * 0.08, y * 0.03) * 9);
      if (H - up < 2.2 && u < 0.45) L += 0.4;                 // the edge the sun catches
      let col = [base[0] + (g - 0.5) * 34, base[1] + (g - 0.5) * 32, base[2] + (g - 0.5) * 28];
      if (o.moss) { const m = sm(0.5, 0.74, v * 0.55 + N(x * 0.09, y * 0.09) * 0.6); col = mix(col, o.moss, m * 0.8); }
      if (o.snow) { const m = sm(0.6, 0.7, v * 0.6 + N(x * 0.1, y * 0.06) * 0.45 - c1[3] * 0.1); col = mix(col, [236, 240, 250], m); }
      return lit(col, L, P, 0.55 + 0.45 * sm(-3, 14, up));
    });
  }

  /* a ball of leaves: dark underneath, dabs of light where the sun lands */
  function leaves(g, rng, P, x, y, rad, col, n, sz, sq) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * rad, dx = Math.cos(a) * d, dy = Math.sin(a) * d * (sq || 0.86);
      const L = 0.42 + (-dx * 0.62 - dy * 0.8) / rad * 0.52 + (rng.next() - 0.5) * 0.34; list.push([dx, dy, L, rng.next() * TAU]);
    }
    list.sort((a, b) => a[2] - b[2]);
    g.fillStyle = css(lit(col, 0.05, P)); g.beginPath(); g.ellipse(x, y, rad * 0.94, rad * 0.94 * (sq || 0.86), 0, 0, TAU); g.fill();
    for (const q of list) {
      const j = (q[3] * 7 % 1 - 0.5) * 26;
      g.fillStyle = css(lit([col[0] + j, col[1] + j * 0.6, col[2] + j * 0.3], q[2], P), 0.94);
      g.beginPath(); g.ellipse(x + q[0], y + q[1], sz * (0.8 + q[3] / TAU * 0.6), sz * 0.5, q[3], 0, TAU); g.fill();
    }
  }
  function limb(g, x0, y0, x1, y1, w0, w1, P, col, bend) {   // a bough or trunk, lit along its left side
    const mx = (x0 + x1) / 2 + (bend || 0), my = (y0 + y1) / 2, N = 14;
    const pt = u => [(1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * mx + u * u * x1, (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * my + u * u * y1];
    for (let pass = 0; pass < 3; pass++) {
      g.strokeStyle = css(lit(col, [0.08, 0.5, 1][pass], P)); g.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const a = pt(i / N), b = pt((i + 1) / N), w = w0 + (w1 - w0) * (i / N);
        g.lineWidth = w * [1, 0.62, 0.22][pass]; const off = -w * [0, 0.12, 0.27][pass];
        g.beginPath(); g.moveTo(a[0] + off, a[1]); g.lineTo(b[0] + off, b[1]); g.stroke();
      }
    }
  }
  const pic = (w, h, k, ax, ay, fn) => { const cv = mk(w * k, h * k), g = cv.getContext('2d'); g.scale(k, k); fn(g); return { cv, ax, ay, w, h }; };

  const MAKE = {
    tree(P, rng, k, o) {
      const col = (o && o.col) || mix([84, 110, 44], [122, 124, 50], rng.next()), bark = (o && o.bark) || [98, 74, 52];
      return pic(120, 150, k, 60, 143, g => {
        limb(g, 60, 145, 58 + rng.next() * 6, 70, 15, 8, P, bark, (rng.next() - 0.5) * 14);
        for (const s of [-1, 1]) limb(g, 60, 140, 60 + s * (12 + rng.next() * 5), 146, 7, 2, P, bark, 0);
        limb(g, 60, 92, 34, 62, 6, 3, P, bark, -4); limb(g, 60, 88, 86, 58, 6, 3, P, bark, 4);
        const c = [[60, 78, 26], [32, 74, 23], [88, 72, 24], [22, 54, 18], [98, 52, 18], [44, 52, 26], [76, 50, 26], [60, 34, 26], [40, 30, 17], [78, 28, 17]];
        for (const q of c) leaves(g, rng, P, q[0] + (rng.next() - 0.5) * 8, q[1] + (rng.next() - 0.5) * 6, q[2], col, 74, 3.4);
      });
    },
    glowtree(P, rng, k) {
      const s = MAKE.tree(P, rng, k, { col: mix([34, 92, 84], [48, 112, 92], rng.next()), bark: [70, 76, 92] });
      const g = s.cv.getContext('2d'); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) { const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 40; const x = 60 + Math.cos(a) * d, y = 52 + Math.sin(a) * d * 0.8, r = 2 + rng.next() * 4;
        g.globalAlpha = 0.75; g.drawImage(SPR.glow(rng.next() < 0.75 ? '#7ff0dc' : '#c9a6ff'), x - r, y - r, r * 2, r * 2); }
      return s;
    },
    firetree(P, rng, k) {
      const s = MAKE.tree(P, rng, k, { col: mix([204, 86, 30], [226, 128, 36], rng.next()), bark: [58, 42, 42] });
      const g = s.cv.getContext('2d'); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 40; i++) { const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 42; const x = 60 + Math.cos(a) * d, y = 52 + Math.sin(a) * d * 0.82, r = 3 + rng.next() * 6;
        g.globalAlpha = 0.5; g.drawImage(SPR.glow(rng.next() < 0.6 ? '#ff9a2e' : '#ffd66a'), x - r, y - r, r * 2, r * 2); }
      g.globalAlpha = 0.9; for (let i = 0; i < 5; i++) { const y = 128 - i * 11; g.drawImage(SPR.glow('#ff7a22'), 58 - 3 + (rng.next() - 0.5) * 8, y, 4, 8); }
      return s;
    },
    pine(P, rng, k) {
      return pic(80, 160, k, 40, 153, g => {
        limb(g, 40, 155, 40, 30, 9, 3, P, [86, 66, 50], 0);
        for (let i = 0; i < 9; i++) { const y = 128 - i * 13, w = 32 - i * 3.1;
          for (const s of [-1, 1]) for (let j = 0; j < 4; j++) leaves(g, rng, P, 40 + s * w * (j / 3.4), y + j * 2.4, 7.5 - j * 0.7, [54, 82, 62], 13, 3, 0.6); }
        leaves(g, rng, P, 40, 14, 5, [66, 94, 70], 16, 2.4, 1.6);
        if (P.snow) for (let i = 0; i < 60; i++) { const y = 16 + rng.next() * 108, w = 6 + (y - 16) * 0.24; g.fillStyle = 'rgba(240,246,255,0.75)'; g.beginPath(); g.ellipse(40 + (rng.next() - 0.7) * w * 2, y, 2.6, 1, 0, 0, TAU); g.fill(); }
      });
    },
    bush(P, rng, k) {
      const col = P.night ? [34, 84, 78] : mix(P.b, [96, 118, 46], 0.7);
      return pic(80, 54, k, 40, 47, g => { for (const q of [[22, 34, 14], [58, 35, 14], [40, 26, 18], [30, 38, 12], [50, 39, 12]]) leaves(g, rng, P, q[0], q[1], q[2], col, 60, 3, 0.8);
        if (P.flower) for (let i = 0; i < 9; i++) { g.fillStyle = P.flower[i % P.flower.length]; g.beginPath(); g.arc(20 + rng.next() * 40, 14 + rng.next() * 26, 1.5, 0, TAU); g.fill(); } });
    },
    scrub(P, rng, k) {
      return pic(70, 50, k, 35, 45, g => { for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + (rng.next() - 0.5) * 2.3, l = 16 + rng.next() * 22; limb(g, 35 + (rng.next() - 0.5) * 8, 45, 35 + Math.cos(a) * l, 45 + Math.sin(a) * l, 2.2, 0.7, P, P.ember ? [84, 58, 50] : [168, 140, 84], (rng.next() - 0.5) * 8); } });
    },
    fern(P, rng, k) {
      const col = P.night ? [44, 122, 108] : [92, 126, 50];
      return pic(84, 54, k, 42, 48, g => { for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + (i - 6) * 0.21, l = 30 + rng.next() * 12, tx = 42 + Math.cos(a) * l, ty = 48 + Math.sin(a) * l * 0.9 + Math.abs(i - 6) * 1.6;
        const L = 0.35 + (6 - i) * 0.07 + rng.next() * 0.2; g.strokeStyle = css(lit(col, L, P)); 
        for (let u = 0.12; u < 1; u += 0.07) { const x = 42 + (tx - 42) * u, y = 48 + (ty - 48) * u - Math.sin(u * 3) * 5, w = (1 - u) * 6 + 1; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - w, y + w * 0.5); g.lineTo(x, y); g.lineTo(x + w, y + w * 0.5); g.stroke(); } } });
    },
    reed(P, rng, k) {
      return pic(60, 74, k, 30, 69, g => { for (let i = 0; i < 26; i++) { const x = 30 + (rng.next() - 0.5) * 26, h = 30 + rng.next() * 32, b = (rng.next() - 0.35) * 16; g.strokeStyle = css(lit([132, 146, 78], 0.2 + rng.next() * 0.8, P)); g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 70); g.quadraticCurveTo(x, 70 - h * 0.6, x + b, 70 - h); g.stroke();
        if (i % 5 === 0) { g.fillStyle = css(lit([112, 72, 42], 0.7, P)); g.beginPath(); g.ellipse(x + b, 70 - h, 1.9, 6, b * 0.03, 0, TAU); g.fill(); } } });
    },
    shroom(P, rng, k) {
      return pic(64, 54, k, 32, 48, g => { const L = []; for (let i = 0; i < 7; i++) L.push([12 + rng.next() * 40, 40 + rng.next() * 8, 7 + rng.next() * 8]); L.sort((a, b) => a[1] - b[1]);
        for (const [x, y, r] of L) { const h = r * 1.9; limb(g, x, y, x + 1, y - h, r * 0.34, r * 0.26, P, [170, 190, 190], 0);
          const q = g.createRadialGradient(x - r * 0.3, y - h - r * 0.4, 0, x, y - h, r); q.addColorStop(0, '#d6fff4'); q.addColorStop(0.4, '#54cdb8'); q.addColorStop(1, '#1b5a66'); g.fillStyle = q; g.beginPath(); g.moveTo(x - r, y - h); g.quadraticCurveTo(x - r * 0.9, y - h - r, x, y - h - r); g.quadraticCurveTo(x + r * 0.9, y - h - r, x + r, y - h); g.quadraticCurveTo(x, y - h + r * 0.3, x - r, y - h); g.fill();
          g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; g.drawImage(SPR.glow('#68e0c8'), x - r * 1.8, y - h - r * 1.7, r * 3.6, r * 3.2); g.restore(); } });
    },
    rock(P, rng, k) {
      const w = 46 + rng.next() * 18, h = 32 + rng.next() * 12, col = P.ember ? [82, 66, 64] : P.dunes ? [196, 150, 104] : P.slab ? [120, 108, 116] : mix([140, 132, 120], P.a, 0.2);
      return { cv: stone(P, rng, k, w, h, { col, moss: P.tuft > 0.3 && !P.stone ? mix(P.b, [90, 110, 44], 0.5) : null, snow: P.snow }), ax: w / 2, ay: h - 4, w, h };
    },
    cliff(P, rng, k) {
      const w = 96, h = 84, a = rng.next() * 9, N = noiseFn(rng.next() * 1e9), col = P.ember ? [88, 66, 62] : P.dunes ? [202, 140, 92] : P.slab ? [116, 102, 116] : [138, 132, 126];
      return { cv: stone(P, rng, k, w, h, { col, cells: 22, strata: 1, snow: P.snow, outline: u => (Math.abs(u) > 0.94 ? 0.12 : 0.42 + 0.58 * Math.round(N(u * 3.2 + a, 2) * 3.2) / 3.2 * (1 - u * u * 0.4)) }), ax: w / 2, ay: h - 4, w, h };
    },
    spire(P, rng, k) {
      const w = 56, h = 158, p = [[-0.1, 1, 0.34], [-0.55, 0.52, 0.28], [0.48, 0.64, 0.3], [0.8, 0.26, 0.2]].map(q => [q[0] + (rng.next() - 0.5) * 0.14, q[1] * (0.86 + rng.next() * 0.14), q[2]]);
      const cv = stone(P, rng, k, w, h, { col: P.slab ? [122, 104, 126] : [140, 130, 122], cells: 34, stretch: 0.42, strata: 1, outline: u => { let m = 0.1 * (1 - u * u); for (const q of p) m = Math.max(m, q[1] * Math.pow(Math.max(0, 1 - Math.abs(u - q[0]) / q[2]), 0.72)); return m; } });
      return { cv, ax: w / 2, ay: h - 4, w, h };
    },
    pillar(P, rng, k) {
      const broken = rng.next() < 0.45, w = 34, h = broken ? 62 + rng.next() * 26 : 124, N = noiseFn(rng.next() * 1e9);
      const cv = pix(w, h, k, (x, y) => {
        const up = h - 3 - y, capY = !broken && y < 14, plinth = up < 11, R = capY ? 15.5 - Math.max(0, y - 5) * 0.35 : plinth ? 15 : 10.4 - up * 0.012, u = (x - w / 2) / R;
        if (Math.abs(u) > 1 || up < -Math.sqrt(1 - u * u) * 3) return null;
        if (broken && y < 9 + N(x * 0.3, 1) * 16) return null;
        const g = N.f(x * 0.3, y * 0.3, 3); let nx = u; if (!capY && !plinth) nx += Math.sin(u * 13) * 0.35;
        let L = clamp((-nx * 0.72 + 0.38 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.18), 0, 1.2) + (g - 0.5) * 0.3;
        if (y < 3 || (plinth && up > 9)) L += 0.3; if ((capY && y > 12) || (!plinth && up < 13)) L *= 0.5;
        if (N(x * 0.12, y * 0.09) > 0.76) L *= 0.6;
        const moss = sm(0.6, 0.75, N(x * 0.1 + 5, y * 0.06) * 0.8 + (1 - up / h) * 0.05 + (up < 22 ? 0.2 : 0));
        return lit(mix([206, 188, 148], [104, 116, 62], moss * 0.7), L, P, 0.6 + 0.4 * sm(0, 14, up));
      });
      return { cv, ax: w / 2, ay: h - 4, w, h };
    },
    clump(P, rng, k) {                 // tall grass
      const col = P.night ? [56, 132, 112] : mix(P.c, [150, 150, 64], 0.5);
      return pic(64, 48, k, 32, 44, g => { for (let i = 0; i < 46; i++) { const u = rng.next() - 0.5, x = 32 + u * 34, h = (22 + rng.next() * 18) * (1 - Math.abs(u) * 0.5), b = u * 26 + (rng.next() - 0.3) * 8; const L = 0.15 + rng.next() * 0.9;
        g.fillStyle = css(lit(col, L, P)); g.beginPath(); g.moveTo(x - 1.4, 45); g.quadraticCurveTo(x, 45 - h * 0.6, x + b, 45 - h); g.quadraticCurveTo(x + 1.6, 45 - h * 0.5, x + 1.4, 45); g.fill(); } });
    },
  };

  /* the hoard: a camp cloth in the side's colour, a heap of gold, a chest and jars */
  function makeHoard(P, rng, k, color) {
    const col = hex(color || '#d9b87a');
    return pic(150, 96, k, 75, 62, g => {
      const cloth = [[12, 58], [44, 34], [112, 32], [141, 56], [110, 84], [38, 86]];
      g.fillStyle = 'rgba(10,8,16,0.35)'; g.beginPath(); cloth.forEach((q, i) => i ? g.lineTo(q[0] + 4, q[1] + 4) : g.moveTo(q[0] + 4, q[1] + 4)); g.fill();
      const cg = g.createLinearGradient(12, 32, 140, 86); cg.addColorStop(0, css(lit(col, 0.95, P))); cg.addColorStop(1, css(lit(col, 0.35, P)));
      g.fillStyle = cg; g.beginPath(); cloth.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill();
      g.strokeStyle = css(lit([236, 200, 120], 0.9, P)); g.lineWidth = 1.8; g.beginPath(); cloth.forEach((q, i) => { const x = 75 + (q[0] - 75) * 0.9, y = 60 + (q[1] - 60) * 0.86; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke();
      g.globalAlpha = 0.25; g.strokeStyle = '#1a1020'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(20 + i * 20, 40 + (i % 2) * 6); g.quadraticCurveTo(30 + i * 20, 60, 24 + i * 20, 80); g.stroke(); } g.globalAlpha = 1;
      // chest behind the heap
      const box = (x, y, w, h, c) => { const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, css(lit(c, 0.95, P))); q.addColorStop(1, css(lit(c, 0.2, P))); g.fillStyle = q; g.fillRect(x, y, w, h); };
      box(82, 24, 34, 22, [122, 78, 42]); g.fillStyle = css(lit([92, 56, 32], 0.6, P)); g.beginPath(); g.moveTo(80, 25); g.quadraticCurveTo(82, 6, 99, 6); g.quadraticCurveTo(116, 6, 118, 25); g.fill();
      g.strokeStyle = css(lit([230, 186, 90], 0.9, P)); g.lineWidth = 2.4; for (const x of [86, 112]) { g.beginPath(); g.moveTo(x, 45); g.lineTo(x, 22); g.quadraticCurveTo(x, 10, x + (x < 99 ? 4 : -4), 8); g.stroke(); } g.strokeRect(82, 24, 34, 21); g.fillStyle = '#ffe09a'; g.fillRect(96, 22, 6, 8);
      // jars
      for (const [x, y, r, c] of [[34, 50, 8, [150, 92, 62]], [46, 42, 7, [86, 116, 128]]]) { const q = g.createRadialGradient(x - r * 0.4, y - r * 0.5, 0, x, y, r * 1.3); q.addColorStop(0, css(lit(c, 1.15, P))); q.addColorStop(1, css(lit(c, 0.1, P))); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0, 0, TAU); g.fill(); g.fillRect(x - r * 0.45, y - r * 1.6, r * 0.9, r * 0.7); }
      // coins, darkest at the bottom
      const coins = []; for (let i = 0; i < 260; i++) { const a = rng.next() * TAU, d = Math.sqrt(rng.next()); coins.push([72 + Math.cos(a) * d * 30, 62 + Math.sin(a) * d * 11 - Math.pow(1 - d, 1.2) * 24, d]); }
      coins.sort((a, b) => a[1] - b[1]);
      g.fillStyle = css(lit([150, 100, 30], 0.3, P)); g.beginPath(); g.moveTo(42, 66); g.quadraticCurveTo(58, 42, 72, 38); g.quadraticCurveTo(90, 44, 103, 66); g.quadraticCurveTo(72, 80, 42, 66); g.fill();
      for (const [x, y] of coins) { const L = 0.55 - (x - 72) / 70 + (rng.next() - 0.5) * 0.7; g.fillStyle = css(lit([240, 186, 74], L, P)); g.beginPath(); g.ellipse(x, y, 3, 1.7, (rng.next() - 0.5) * 0.8, 0, TAU); g.fill(); if (L > 0.95) { g.fillStyle = 'rgba(255,248,214,0.9)'; g.fillRect(x - 1, y - 0.7, 1.4, 0.8); } }
      for (const [x, y, c] of [[64, 52, '#8fe0e8'], [80, 57, '#e87a7a'], [72, 46, '#b79af0']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 2.6, y); g.lineTo(x, y + 3); g.lineTo(x - 2.6, y); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x - 1, y - 1.6, 1.2, 1.2); }
    });
  }
  /* a lantern on a post: the flame itself is drawn live */
  function makeLantern(P, rng, k) {
    return pic(26, 70, k, 10, 66, g => { limb(g, 10, 67, 10, 8, 4.4, 3, P, [96, 70, 48], 0); limb(g, 10, 10, 19, 12, 2.6, 2, P, [96, 70, 48], 0);
      g.strokeStyle = css(lit([60, 52, 48], 0.6, P)); g.lineWidth = 1.2; g.beginPath(); g.moveTo(19, 12); g.lineTo(19, 17); g.stroke();
      g.fillStyle = css(lit([70, 58, 46], 0.7, P)); g.beginPath(); g.moveTo(13.5, 21); g.lineTo(19, 15.5); g.lineTo(24.5, 21); g.fill(); g.fillStyle = '#ffca6e'; g.fillRect(15, 21, 8, 9); g.fillStyle = '#fff0c0'; g.fillRect(17, 23, 4, 6); g.fillStyle = css(lit([70, 58, 46], 0.5, P)); g.fillRect(14, 30, 10, 2); g.fillRect(18.5, 21, 1, 9); });
  }

  /* kinds of prop in the match → which picture */
  const PROP = { trees: 'tree', firetrees: 'firetree', glowmoss: 'shroom', rocks: 'rock', cliffs: 'cliff', spires: 'spire', pillars: 'pillar', grass: 'clump' };

  /* ================= SHADOWS ON THE GROUND ================= */
  /* light comes from the upper left and behind: a thing h tall throws its shadow h*SX across and h*SY toward us */
  const SX = 0.95, SY = 0.36; ST.SX = SX; ST.SY = SY;
  const shCache = new WeakMap();
  function softShadow(cv) {              // a small, soft, dark copy of a picture
    let s = shCache.get(cv); if (s) return s;
    const f = Math.min(1, 46 / Math.max(cv.width, cv.height)); s = mk(cv.width * f, cv.height * f);
    const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, s.width, s.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0a0a1c'; g.fillRect(0, 0, s.width, s.height);
    shCache.set(cv, s); return s;
  }
  ST.softShadow = softShadow;
  /* sx, sy: where its foot is, in the current drawing units; k: units per world unit */
  function castShadow(g, s, sx, sy, k, a) {
    g.save(); g.globalAlpha = a; g.translate(sx, sy); g.transform(1, 0, -SX, -SY, 0, 0); g.imageSmoothingEnabled = true;
    g.drawImage(softShadow(s.cv), -s.ax * k, -s.ay * k, s.w * k, s.h * k); g.restore();
  }
  ST.castShadow = castShadow;

  /* ================= THE WHOLE PICTURE ================= */
  function build(R, M) {
    const cw = Math.round(R.vw || R.canvas.clientWidth), ch = R.canvas.clientHeight, S = R.scale, KY = R.KY || 1, ox = R.vox != null ? R.vox : R.ox, oy = R.oy, W = M.world.w, H = M.world.h;
    const P = placeFor(M.terrain), rng = new U.Rng((M.seed ^ 0x6a17) >>> 0), N = noiseFn((M.seed ^ 0x9e37) >>> 0), N2 = noiseFn((M.seed ^ 0x1234) >>> 0);
    const q = Math.min(R.dpr || 1, 2200 / (cw + 2 * PAD)), FW = cw + 2 * PAD, FH = ch + 2 * PAD;
    const cv = mk(FW * q, FH * q), g = cv.getContext('2d');
    const hz = Math.max(oy * 0.36, oy - 150 * S);                         // where the land meets the sky (screen px)
    const wx = px => (px - ox) / S, wy = py => (py - oy) / (S * KY), sx = x => x * S + ox, sy = y => y * S * KY + oy;
    const teams = M.teams.filter(T => T.hoard && T.controller !== 'wild'), hub = { x: W / 2, y: H / 2 };
    const waters = M.zones.filter(z => z.type === 'water' && (z.team === -1 || z.world));

    /* --- 1. ground and sky, point by point at half size --- */
    const hs = Math.min(1, 1100 / FW), w2 = Math.ceil(FW * hs), h2 = Math.ceil(FH * hs), lo = mk(w2, h2), lg = lo.getContext('2d'), im = lg.createImageData(w2, h2), D = im.data;
    const height = (x, y) => {
      let h = N.f(x * 0.012, y * 0.012, 4) * 26;
      if (P.dunes) { const w = y * 0.9 + x * 0.26 + N(x * 0.004, y * 0.004) * 190; h = N.f(x * 0.006, y * 0.006, 2) * 46 + (Math.sin(w * 0.105) * 0.5 + 0.5) * 1.9 * (0.35 + 0.9 * clamp(N(x * 0.003 + 7, y * 0.005), 0, 1)) + Math.sin(w * 0.62 + N(x * 0.02, y * 0.02) * 5) * 0.7; }
      if (P.stone || P.slab) { const r = Math.abs(N.f(x * 0.011 + 9, y * 0.013, 4) - 0.5) * 2; h += (1 - r) * (1 - r) * 20; }
      return h * P.bump;
    };
    const toLane = (x, y) => { let d = 1e9; for (const T of teams) { const ax = T.hoard.x, ay = T.hoard.y, bx = hub.x - ax, by = hub.y - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - bx * t, (y - ay - by * t) * 1.25) + 18, Math.hypot(x - ax, y - ay) - 66); } return d; };
    const cells = []; if (P.slab) for (let i = 0; i < 420; i++) cells.push([rng.next() * (W + 700) - 350, rng.next() * (H + 500) - 250, rng.next()]);
    const grid = new Map(); cells.forEach(c => { const kx = Math.floor(c[0] / 110), ky = Math.floor(c[1] / 110), key = kx + ',' + ky; (grid.get(key) || grid.set(key, []).get(key)).push(c); });
    let prev = new Float32Array(w2 + 1);
    for (let j = 0, i = 0; j < h2; j++) {
      const py = j / hs - PAD; let left = 0;
      if (py < hz) {                                                         // the sky
        const v = clamp(py / Math.max(20, hz), 0, 1), base = v < 0.55 ? mix(P.sky[0], P.sky[1], v / 0.55) : mix(P.sky[1], P.sky[2], (v - 0.55) / 0.45);
        for (let x = 0; x < w2; x++, i += 4) {
          const px = x / hs - PAD, cl = sm(0.5, 0.78, N.f(px * 0.0052 + 3, py * 0.021 + v, 4)), gl = Math.exp(-((px - cw * 0.16) ** 2) / (cw * cw * 0.05) - ((py - hz * 0.8) ** 2) / (90 * 90));
          let c = mix(base, mix(P.sun, [255, 250, 240], 0.35), cl * (P.night ? 0.22 : 0.62)); c = mix(c, [255, 248, 226], gl * (P.night ? 0.3 : 0.75));
          D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255;
        }
        continue;
      }
      const y = wy(py), far = clamp((py - hz) / (ch * 0.9 - hz), 0, 1), air = Math.pow(1 - far, 3.2) * 0.72;
      for (let x = 0; x < w2; x++, i += 4) {
        const px = x / hs - PAD, X = wx(px), h = height(X, y), dxh = h - (x ? left : h), dyh = h - (prev[x] || h); left = h; prev[x] = h;
        const n1 = N.f(X * 0.0036 + 11, y * 0.0046, 3), n2 = N.f(X * 0.016, y * 0.02 + 31, 3), n3 = N2(X * 0.09, y * 0.12);
        let c = mix(P.a, P.b, sm(0.4, 0.62, n1 + (n2 - 0.5) * 0.3)); c = mix(c, P.c, sm(0.52, 0.72, n2 * 0.7 + n1 * 0.34) * 0.75);
        const lane = toLane(X, y), worn = 1 - sm(4, 92, lane + (n2 - 0.5) * 150 + (n3 - 0.5) * 26); if (worn > 0) c = mix(c, P.dirt, worn * 0.8);
        const L0 = 0.74 - (dxh * 0.24 + dyh * 0.22) * (P.dunes ? 1.25 : 1); let L = clamp(L0, 0.16, 1.42) + (n3 - 0.5) * 0.16, glow = 0;
        if (P.slab) { const kx = Math.floor(X / 110), ky = Math.floor(y / 110); let a = 1e9, b = 1e9, id = 0; const qx = X + (n2 - 0.5) * 40, qy = y + (n3 - 0.5) * 6; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const G = grid.get((kx + u) + ',' + (ky + v)); if (G) for (const s of G) { const d = Math.hypot(qx - s[0], (qy - s[1]) * 1.1); if (d < a) { b = a; a = d; id = s[2]; } else if (d < b) b = d; } } const e = b - a; c = mix(c, id > 0.5 ? P.c : P.b, 0.4 * Math.abs(id - 0.5) * 2); if (e < 7) L *= 0.42 + e * 0.083; else if (e < 11) L *= 1.12; }
        if (P.ember) { const v = Math.abs(N.f(X * 0.0085 + 60, y * 0.011, 4) - 0.5), hot = N(X * 0.005, y * 0.006 + 80); if (v < 0.013 && hot > 0.46) glow = (1 - v / 0.013) * sm(0.46, 0.66, hot); else if (v < 0.04) L *= 0.74; }
        if (P.moss) { const v = sm(0.6, 0.76, N.f(X * 0.011 + 20, y * 0.015, 3)); if (v) c = mix(c, [58, 146, 120], v * 0.6); }
        if (P.leaf && N2(X * 0.5, y * 0.7) > 0.86 && n1 > 0.45) c = mix(c, [168, 112, 46], 0.55);
        if (P.dapple) L *= 0.66 + 0.62 * sm(0.4, 0.62, N2.f(X * 0.0065 + y * 0.003, y * 0.009, 3));
        for (const z of waters) { const d = Math.hypot(X - z.x, (y - z.y) / 0.9) / z.r + (n2 - 0.5) * 0.12; if (d < 1.35) { const w = 1 - sm(1.0, 1.35, d); c = mix(c, [P.dirt[0] * 0.62, P.dirt[1] * 0.62, P.dirt[2] * 0.62], w * 0.75); } }
        // the sun sits low on the upper left: near it the land is bright and warm, away from it cool and deep
        const pool = 1.16 - 0.42 * clamp((px / cw) * 0.62 + (py / ch) * 0.5, 0, 1.2);
        L *= pool * (0.9 + 0.2 * n1);
        for (let k = 0; k < 3; k++) { let v = c[k] * L * (0.72 + 0.28 * P.sun[k] / 240) + P.shade[k] * 0.3 * clamp(1 - L, 0, 1); v += (P.haze[k] - v) * air; if (glow) v += [255, 118, 26][k] * glow; D[i + k] = v; }
        D[i + 3] = 255;
      }
    }
    lg.putImageData(im, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(lo, 0, 0, cv.width, cv.height);
    g.setTransform(q, 0, 0, q, q * PAD, q * PAD);

    /* --- 2. far land --- */
    const line = (y0, amp, f, col, o) => {
      const top = []; for (let x = -PAD; x <= cw + PAD; x += 3) { let n = N.f(x * f + y0, 5.5, 4); if (o === 'peak') n = Math.pow(1 - Math.abs(n - 0.5) * 2, 2.2); else if (o === 'mesa') n = Math.round(n * 5) / 5 + (N(x * 0.06, 2) - 0.5) * 0.03; else if (o === 'spike') n = n * 0.4 + Math.pow(Math.max(0, N(x * 0.045 + y0, 9) - 0.45) * 1.8, 1.6); top.push([x, y0 - (n - 0.32) * amp]); }
      const gr = g.createLinearGradient(0, y0 - amp * 0.7, 0, hz + 6); gr.addColorStop(0, css(col)); gr.addColorStop(1, css(mix(col, P.haze, 0.62)));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-PAD, hz + 8); for (const p of top) g.lineTo(p[0], p[1]); g.lineTo(cw + PAD, hz + 8); g.fill();
      if (P.snow && o === 'peak') { g.save(); g.clip(); g.fillStyle = 'rgba(244,246,255,0.8)'; for (const p of top) { const s = Math.max(0, (y0 - amp * 0.28) - p[1]); if (s > 0) g.fillRect(p[0], p[1], 3, s * (0.5 + N(p[0] * 0.2, 3) * 0.8)); } g.restore(); }
      g.strokeStyle = css(P.sun, 0.4); g.lineWidth = 1; g.beginPath(); top.forEach((p, i) => { if (i && p[1] < top[i - 1][1]) { g.moveTo(top[i - 1][0], top[i - 1][1]); g.lineTo(p[0], p[1]); } }); g.stroke();
    };
    const hA = Math.max(26, hz * 0.85), sty = P.peaks ? 'peak' : P.mesa ? 'mesa' : P.spiky ? 'spike' : '';
    if (P.sea) { const wg = g.createLinearGradient(0, hz - 12, 0, hz + 8); wg.addColorStop(0, '#7fb8c8'); wg.addColorStop(1, '#3f8fa8'); g.fillStyle = wg; g.fillRect(-PAD, hz - 12, FW, 20); g.fillStyle = 'rgba(255,244,214,0.55)'; for (let i = 0; i < 90; i++) g.fillRect(cw * 0.16 + (rng.next() - 0.5) * (rng.next() * cw * 0.9), hz - 11 + rng.next() * 14, 3 + rng.next() * 9, 0.9); }
    else { line(hz + 2, hA * (sty ? 1.25 : 0.8), 0.0065, mix(P.ridge[0], P.haze, 0.35), sty); line(hz + 4, hA * (sty ? 0.8 : 0.55), 0.012, P.ridge[1], sty === 'peak' ? 'peak' : sty); }
    /* haze lying along the horizon */
    { const mg = g.createLinearGradient(0, hz - 26, 0, hz + 40); mg.addColorStop(0, css(P.haze, 0)); mg.addColorStop(0.45, css(P.haze, 0.6)); mg.addColorStop(1, css(P.haze, 0)); g.fillStyle = mg; g.fillRect(-PAD, hz - 26, FW, 66); }

    /* --- 3. pictures of everything that stands up --- */
    const k = clamp(S * q * 1.25, 0.6, 2.4), bank = {}, get = (kind, i) => { const L = bank[kind] || (bank[kind] = []); i %= 4; return L[i] || (L[i] = MAKE[kind](P, new U.Rng((M.seed * 31 + kind.length * 977 + kind.charCodeAt(0) * 53 + i * 7919) >>> 0), k)); };
    const fg = mk(FW * q, FH * q), fgx = fg.getContext('2d'); fgx.setTransform(q, 0, 0, q, q * PAD, q * PAD); let fgUsed = false;
    const put = (c, s, X, Y, z, dark) => { const px = sx(X), py = sy(Y), u = S * z; if (c === g) castShadow(c, s, px, py, u, P.night ? 0.42 : 0.5); c.drawImage(s.cv, px - s.ax * u, py - s.ay * u, s.w * u, s.h * u); };

    /* --- 4. ground cover: tufts, stones, flowers, flags --- */
    if (P.flag) {
      for (let r = 0, yy = -260; yy < H + 260; yy += 52, r++) for (let xx = -460 - (r % 2) * 44; xx < W + 460; xx += 88) {
        const n = N(xx * 0.004 + 7, yy * 0.005); if (n > 0.6 + rng.next() * 0.16) continue; const a = rng.next(), jx = (rng.next() - 0.5) * 3, x0 = sx(xx + jx), y0 = sy(yy), w = 84 * S, h = 48 * S * KY; if (y0 < hz + 4 || x0 > cw + PAD || x0 + w < -PAD || y0 > ch + PAD) continue;
        g.globalAlpha = 0.16 + a * 0.12; g.fillStyle = a > 0.5 ? css(P.c) : css(P.b); g.fillRect(x0, y0, w, h);
        g.globalAlpha = 0.5; g.fillStyle = css(P.shade); g.fillRect(x0, y0 + h - 0.6, w + 1, 2); g.fillRect(x0 + w - 0.6, y0, 2, h); g.globalAlpha = 0.34; g.fillStyle = css(P.sun); g.fillRect(x0, y0, w, 1.1); g.fillRect(x0, y0, 1.1, h);
        if (a > 0.82) { g.globalAlpha = 0.45; g.strokeStyle = css(P.shade); g.lineWidth = 1.1; g.beginPath(); g.moveTo(x0 + w * 0.2, y0); g.lineTo(x0 + w * (0.4 + a * 0.2), y0 + h * 0.55); g.lineTo(x0 + w * 0.5, y0 + h); g.stroke(); }
      }
      g.globalAlpha = 1;
    }
    const tufts = []; for (let i = 0; i < 7; i++) tufts.push(pic(22, 18, k * 1.2, 11, 16, c => { for (let b = 0; b < 11; b++) { const u = rng.next() - 0.5, x = 11 + u * 9, h = 6 + rng.next() * 9; c.fillStyle = css(lit(mix(P.a, P.c, rng.next()), 0.3 + rng.next() * 0.95, P)); c.beginPath(); c.moveTo(x - 0.9, 16.5); c.quadraticCurveTo(x, 16 - h * 0.6, x + u * 10 + (rng.next() - 0.3) * 4, 16 - h); c.quadraticCurveTo(x + 1.1, 16 - h * 0.5, x + 0.9, 16.5); c.fill(); } }));
    const clearOf = (x, y) => { for (const z of waters) if (Math.hypot(x - z.x, (y - z.y) / 0.9) < z.r * 1.06) return false; return true; };
    const x0 = wx(-PAD), x1 = wx(cw + PAD), y0 = wy(hz), y1 = wy(ch + PAD), area = (x1 - x0) * (y1 - y0) / 1.6e6;
    const cover = [];
    for (let i = 0, n = 3000 * (P.tuft || 0) * area; i < n; i++) { const x = x0 + rng.next() * (x1 - x0), y = y0 + rng.next() * (y1 - y0); const d = N.f(x * 0.0062, y * 0.0085 + 77, 3); if (d < 0.43 + rng.next() * 0.17 || toLane(x, y) < 26 + rng.next() * 40 || !clearOf(x, y)) continue; cover.push([x, y, 0, rng.int(0, 6), (0.55 + rng.next() * 0.65) * (0.8 + clamp((d - 0.45) * 3.4, 0, 0.75))]); }
    for (let i = 0, n = 420 * area * (P.stone || P.slab || P.dunes ? 1.5 : 1); i < n; i++) { const x = x0 + rng.next() * (x1 - x0), y = y0 + rng.next() * (y1 - y0); if (clearOf(x, y)) cover.push([x, y, 1, rng.next(), 1.2 + rng.next() * rng.next() * 5]); }
    if (P.flower) for (let i = 0; i < 46 * area; i++) { const x = x0 + rng.next() * (x1 - x0), y = y0 + rng.next() * (y1 - y0), f = rng.int(0, P.flower.length - 1); if (toLane(x, y) < 60 || !clearOf(x, y)) continue; for (let j = 0; j < 7; j++) cover.push([x + (rng.next() - 0.5) * 50, y + (rng.next() - 0.5) * 34, 2, f, 1.3 + rng.next()]); }
    if (P.fern) for (let i = 0; i < 40 * area; i++) { const x = x0 + rng.next() * (x1 - x0), y = y0 + rng.next() * (y1 - y0); if (toLane(x, y) > 90 && clearOf(x, y) && N(x * 0.006, y * 0.008) > 0.5) cover.push([x, y, 3, rng.int(0, 3), 0.35 + rng.next() * 0.25]); }
    if (P.shell) for (let i = 0; i < 80 * area; i++) cover.push([x0 + rng.next() * (x1 - x0), y0 + rng.next() * (y1 - y0), 4, rng.next(), 1.6 + rng.next() * 1.6]);
    cover.sort((a, b) => a[1] - b[1]);
    for (const [x, y, t, v, s] of cover) {
      const px = sx(x), py = sy(y), u = S * s; if (py < hz + 5) continue; const near = clamp((py - hz) / 60, 0.25, 1);
      if (t === 0) { const T = tufts[v]; g.globalAlpha = 0.3 * near; g.fillStyle = css(P.shade); g.beginPath(); g.ellipse(px + 4 * u, py + 0.6 * u, 8 * u, 2.6 * u, 0.12, 0, TAU); g.fill(); g.globalAlpha = near; g.drawImage(T.cv, px - 11 * u, py - 16 * u, 22 * u, 18 * u); }
      else if (t === 1) { const r = S * s; g.globalAlpha = 0.45 * near; g.fillStyle = css(P.shade); g.beginPath(); g.ellipse(px + r * 0.9, py + r * 0.35, r * 1.5, r * 0.6, 0.15, 0, TAU); g.fill(); g.globalAlpha = near; const b = mix(P.stone || P.slab ? P.c : [150, 140, 124], P.dirt, v * 0.6); g.fillStyle = css(lit(b, 0.24, P)); g.beginPath(); g.ellipse(px, py, r, r * 0.72, 0, 0, TAU); g.fill(); g.fillStyle = css(lit(b, 0.95, P)); g.beginPath(); g.ellipse(px - r * 0.22, py - r * 0.24, r * 0.66, r * 0.42, -0.3, 0, TAU); g.fill(); }
      else if (t === 2) { g.globalAlpha = near; g.strokeStyle = css(lit(P.b, 0.6, P)); g.lineWidth = 0.8 * S; g.beginPath(); g.moveTo(px, py); g.lineTo(px + 0.6 * S, py - 5 * S); g.stroke(); g.fillStyle = P.flower[v]; g.beginPath(); g.arc(px + 0.6 * S, py - 5.4 * S, s * S, 0, TAU); g.fill(); if (P.night) { g.globalAlpha = 0.5; g.globalCompositeOperation = 'lighter'; g.drawImage(SPR.glow(P.flower[v]), px - 7 * S, py - 12 * S, 14 * S, 14 * S); g.globalCompositeOperation = 'source-over'; } }
      else if (t === 3) { g.globalAlpha = near; put(g, get('fern', v), x, y, s); }
      else { g.globalAlpha = near; g.fillStyle = v > 0.5 ? '#f3e4cc' : '#d9a48c'; g.beginPath(); g.arc(px, py, s * S, Math.PI, TAU); g.fill(); g.fillStyle = 'rgba(80,50,60,0.4)'; g.fillRect(px - s * S, py, s * 2 * S, 0.8); }
      g.globalAlpha = 1;
    }

    /* --- 5. the ring of play: low carved stones, one light side, one dark --- */
    { const st = []; const step = 92; for (let x = 0; x <= W; x += step) { st.push([x, -6], [x, H + 8]); } for (let y = step; y < H; y += step) { st.push([-10, y], [W + 10, y]); } st.sort((a, b) => a[1] - b[1]);
      for (const [x, y] of st) { const px = sx(x) + (rng.next() - 0.5) * 2, py = sy(y), r = S * (6.5 + rng.next() * 2); if (py < hz + 4) continue; g.globalAlpha = 0.42; g.fillStyle = css(P.shade); g.beginPath(); g.ellipse(px + r * 1.3, py + r * 0.4, r * 1.9, r * 0.6, 0.12, 0, TAU); g.fill(); g.globalAlpha = 1;
        const b = [178, 166, 142]; const gr = g.createLinearGradient(px - r, py - r * 1.5, px + r, py); gr.addColorStop(0, css(lit(b, 1.1, P))); gr.addColorStop(0.5, css(lit(b, 0.6, P))); gr.addColorStop(1, css(lit(b, 0.12, P))); g.fillStyle = gr; g.beginPath(); g.moveTo(px - r, py); g.lineTo(px - r * 0.86, py - r * 1.2); g.quadraticCurveTo(px, py - r * 1.75, px + r * 0.86, py - r * 1.2); g.lineTo(px + r, py); g.quadraticCurveTo(px, py + r * 0.5, px - r, py); g.fill();
        g.fillStyle = 'rgba(232,188,96,0.85)'; g.beginPath(); g.moveTo(px, py - r * 1.05); g.lineTo(px + r * 0.26, py - r * 0.7); g.lineTo(px, py - r * 0.35); g.lineTo(px - r * 0.26, py - r * 0.7); g.fill(); } }

    /* --- 6. the crowd, or the woods, round the edge --- */
    if (P.stand && oy - hz > 16) {
      const yb = sy(0) - 13 * S, rows = Math.max(1, Math.min(4, Math.floor((yb - hz) / (9 * S)) + (P.stand > 1 ? 1 : 0))), x00 = sx(W * 0.07), x11 = sx(W * 0.93);
      for (let r = rows; r >= 0; r--) {
        const y = yb - r * 9 * S, a = 1 - r * 0.12; g.fillStyle = css(mix(lit([120, 92, 66], 0.35, P), P.haze, r * 0.13)); g.fillRect(x00 + r * 5, y - 4 * S, x11 - x00 - r * 10, 10 * S); g.fillStyle = css(mix(lit([168, 134, 92], 0.9, P), P.haze, r * 0.13)); g.fillRect(x00 + r * 5, y - 4 * S, x11 - x00 - r * 10, 1.4);
        for (let x = x00 + r * 5 + 4 * S; x < x11 - r * 5; x += (7.4 + rng.next() * 3.4) * S) { if (rng.next() < 0.13) continue; const big = rng.next() < 0.14 ? 1.35 : 1, z = S * 3.1 * big, cy = y - 6.4 * S * big - rng.next() * S; const b = [[200, 160, 92], [168, 142, 108], [186, 122, 70]][rng.int(0, 2)], cp = [[104, 72, 46], [122, 58, 58], [74, 66, 56], [150, 104, 60]][rng.int(0, 3)];
          g.fillStyle = css(mix(lit(b, 0.34, P), P.haze, r * 0.12)); g.beginPath(); g.ellipse(x, cy, z, z * 1.2, 0, 0, TAU); g.fill(); g.fillStyle = css(mix(lit(cp, 0.4, P), P.haze, r * 0.12)); g.beginPath(); g.ellipse(x, cy - z * 0.3, z * 1.16, z * 0.9, 0, Math.PI, TAU); g.fill();
          g.strokeStyle = css(P.sun, 0.75 * a); g.lineWidth = Math.max(0.7, S * 0.9); g.beginPath(); g.ellipse(x, cy - z * 0.3, z * 1.1, z * 0.86, 0, Math.PI * 1.02, Math.PI * 1.55); g.stroke(); }
      }
      /* cloths hung along the front in both sides' colours */
      const cl = teams.length ? teams : [{ color: '#d9b87a' }];
      for (let i = 0, x = x00; x < x11 - 30 * S; x += 46 * S, i++) { const c = hex((cl[Math.min(cl.length - 1, Math.floor((x - x00) / (x11 - x00) * cl.length))]).color || '#d9b87a'), y = yb - 1 * S, w = 40 * S, h = 13 * S; const gr = g.createLinearGradient(x, 0, x + w, 0); for (let j = 0; j <= 6; j++) gr.addColorStop(j / 6, css(lit(mix(c, [110, 84, 62], i % 2 ? 0.75 : 0.25), j % 2 ? 0.34 : 0.82, P))); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.8); g.quadraticCurveTo(x + w / 2, y + h * 1.25, x, y + h * 0.8); g.fill(); }
      g.globalAlpha = 0.5; const sg = g.createLinearGradient(0, yb + 12 * S, 0, yb + 26 * S); sg.addColorStop(0, css(P.shade)); sg.addColorStop(1, css(P.shade, 0)); g.fillStyle = sg; g.fillRect(x00, yb + 12 * S, x11 - x00 + 10 * S, 14 * S); g.globalAlpha = 1;
    }
    const L = [], B = P.border, big = { tree: 1, pine: 1, firetree: 1, glowtree: 1, spire: 1, cliff: 1, pillar: 1 };
    const add = (x, y, z) => L.push([x, y, B[rng.int(0, B.length - 1)], rng.int(0, 3), z]);
    /* behind the field */
    for (let x = x0 - 40; x < x1 + 60; x += 40 + rng.next() * 34) { const mid = x > W * 0.05 && x < W * 0.95 && P.stand; if (!mid) add(x, Math.max(y0 + 6, -26 - rng.next() * 90), 0.8 + rng.next() * 0.5); if (!P.stand) add(x + 20, Math.max(y0 + 4, -70 - rng.next() * 70), 0.62 + rng.next() * 0.35); }
    /* down both sides */
    for (let y = 20; y < y1 + 120; y += 46 + rng.next() * 34) { for (let e = 44; e < -x0 + 60; e += 62 + rng.next() * 40) add(-e - rng.next() * 14, y + rng.next() * 30, 0.8 + rng.next() * 0.6); for (let e = 44; e < x1 - W + 60; e += 62 + rng.next() * 40) add(W + e + rng.next() * 14, y + rng.next() * 30, 0.8 + rng.next() * 0.6); }
    L.sort((a, b) => a[1] - b[1]);
    for (const [x, y, kd, v, z] of L) { if (y > H - 30) { fgUsed = true; put(fgx, get(kd, v), x, y, z); } else put(g, get(kd, v), x, y, z * (big[kd] && y < 0 ? 0.85 : 1)); }
    /* the near edge: low, dark, close to us */
    for (let x = x0; x < x1 + 40; x += 34 + rng.next() * 40) { const kd = P.fern ? 'fern' : P.sea ? 'reed' : P.ember || P.dunes ? 'scrub' : P.tuft > 0.3 ? 'clump' : 'rock'; const Y = Math.max(H + 34, wy(ch) - 6 + rng.next() * 26); fgUsed = true; put(fgx, get(rng.next() < 0.72 ? kd : 'rock', rng.int(0, 3)), x, Y, 1.1 + rng.next() * 0.9); }
    if (fgUsed) { fgx.globalCompositeOperation = 'source-atop'; const dg = fgx.createLinearGradient(0, sy(H) - 60 * S, 0, ch); dg.addColorStop(0, css(P.shade, 0.1)); dg.addColorStop(1, css(P.shade.map(v => v * 0.35), 0.78)); fgx.fillStyle = dg; fgx.fillRect(-PAD, -PAD, FW, FH); }

    /* --- 7. the things on the field, and their shadows --- */
    const props = [];
    for (const p of M.props) {
      const kd = PROP[p.kind];
      if (p.kind === 'dunes') { const px = sx(p.x), py = sy(p.y), w = 60 * p.s * S; const dg = g.createLinearGradient(px - w, py - w * 0.3, px + w, py + w * 0.34); dg.addColorStop(0, css(lit(P.c, 1.15, P), 0)); dg.addColorStop(0.35, css(lit(P.c, 1.2, P), 0.9)); dg.addColorStop(0.55, css(lit(P.a, 0.8, P), 0.8)); dg.addColorStop(0.72, css(lit(P.b, 0.2, P), 0.7)); dg.addColorStop(1, css(lit(P.b, 0.4, P), 0)); g.fillStyle = dg; g.beginPath(); g.moveTo(px - w, py + w * 0.08); g.quadraticCurveTo(px - w * 0.2, py - w * 0.42, px + w * 0.1, py - w * 0.3); g.quadraticCurveTo(px + w * 0.7, py - w * 0.02, px + w, py + w * 0.16); g.quadraticCurveTo(px, py + w * 0.36, px - w, py + w * 0.08); g.fill(); continue; }
      if (p.kind === 'embers') { props.push({ live: 'embers', x: p.x, y: p.y, s: p.s, seed: p.seed }); continue; }
      if (p.kind === 'banners') { props.push({ live: 'banner', x: p.x, y: p.y, s: p.s, seed: p.seed }); g.globalAlpha = 0.4; g.strokeStyle = '#0a0a1c'; g.lineWidth = 4 * S * p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx(p.x), sy(p.y)); g.lineTo(sx(p.x) + 78 * p.s * SX * S, sy(p.y) + 78 * p.s * SY * S); g.stroke(); g.globalAlpha = 0.28; g.lineWidth = 22 * S * p.s; g.lineCap = 'butt'; g.beginPath(); g.moveTo(sx(p.x) + 46 * p.s * SX * S, sy(p.y) + 46 * p.s * SY * S); g.lineTo(sx(p.x) + 80 * p.s * SX * S, sy(p.y) + 80 * p.s * SY * S); g.stroke(); g.globalAlpha = 1; continue; }
      if (!kd) continue;
      const s = get(kd, p.seed || 0), z = p.s * (kd === 'tree' || kd === 'firetree' ? 0.72 : kd === 'spire' ? 0.62 : kd === 'pillar' ? 0.72 : kd === 'cliff' ? 0.8 : 0.9);
      castShadow(g, s, sx(p.x), sy(p.y), S * z, 0.52); props.push({ s, x: p.x, y: p.y, z, seed: p.seed || 0, sway: kd === 'tree' || kd === 'firetree' ? 0.018 : kd === 'clump' ? 0.07 : 0, tall: s.h * z > 60, glow: kd === 'shroom' ? '#68e0c8' : kd === 'firetree' ? '#ff8a2e' : null });
    }
    const groves = [];
    for (const z of M.zones) if (z.type === 'forest') {
      g.fillStyle = css(P.shade, 0.35); g.beginPath(); g.ellipse(sx(z.x), sy(z.y), z.r * S, z.r * 0.82 * S * KY, 0, 0, TAU); g.fill();
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, r = z.r * (i % 3 ? 0.72 : 0.36), s = get(i % 4 === 3 ? 'bush' : P.night ? 'glowtree' : 'tree', i), o = { s, x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r * 0.8, z: 0.55 + (i % 3) * 0.08, seed: i * 37, sway: 0.018, tall: i % 4 !== 3 }; castShadow(g, s, sx(o.x), sy(o.y), S * o.z, 0.4); props.push(o); groves.push(o); }
    }
    props.sort((a, b) => a.y - b.y);

    /* --- 8. hoards --- */
    const hoards = teams.map((T, i) => { const s = makeHoard(P, new U.Rng(77 + i), k, T.color); g.globalAlpha = 0.55; g.fillStyle = css(P.shade.map(v => v * 0.5)); g.beginPath(); g.ellipse(sx(T.hoard.x) + 10 * S, sy(T.hoard.y) + 12 * S, 74 * S, 36 * S, 0.05, 0, TAU); g.fill(); g.globalAlpha = 1; return { s, T }; });
    const lantern = makeLantern(P, rng, k); hoards.forEach(h => { for (const d of [-78, 78]) castShadow(g, lantern, sx(h.T.hoard.x + d), sy(h.T.hoard.y - 12), S, 0.45); });

    /* --- 9. water beds --- */
    const pools = waters.map(z => makePool(z, P, S, KY, q, N, rng));

    /* fine grain over it all, so nothing is ever flat */
    { const t = mk(160, 160), tg = t.getContext('2d'), ti = tg.createImageData(160, 160); for (let i = 0; i < ti.data.length; i += 4) { const v = rng.next(); ti.data[i] = ti.data[i + 1] = ti.data[i + 2] = v < 0.5 ? 0 : 255; ti.data[i + 3] = Math.abs(v - 0.5) * 34; } tg.putImageData(ti, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(t, 'repeat'); const top = (hz + PAD) * q; g.fillRect(0, top, cv.width, cv.height - top); }
    return { cv, fg: fgUsed ? fg : null, P, props, hoards, lantern, pools, hz, cw, ch, get };
  }

  /* one pond or stretch of sea, painted to its own picture */
  function makePool(z, P, S, KY, q, N, rng) {
    const kx = S * q, ry = 0.7, w = z.r * 2.3, h = z.r * ry * 2.4, cv = mk(Math.min(1400, w * kx), Math.min(900, h * kx * KY)), fx = cv.width / w, fy = cv.height / h, g = cv.getContext('2d'), im = g.createImageData(cv.width, cv.height), D = im.data;
    for (let j = 0, i = 0; j < cv.height; j++) for (let x = 0; x < cv.width; x++, i += 4) {
      const X = x / fx - w / 2, Y = j / fy - h / 2, a = Math.atan2(Y / ry, X), d = Math.hypot(X, Y / ry) / (z.r * (0.93 + 0.12 * N(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + z.x * 0.01)));
      if (d > 1.02) continue; const deep = sm(1, 0.35, d), n = N.f(X * 0.03, Y * 0.05, 3);
      let c = mix([116, 176, 160], P.night ? [16, 60, 84] : [22, 84, 116], deep); c = c.map(v => v * (0.86 + n * 0.3));
      const sky = sm(0.2, -0.9, Y / (z.r * ry)) * 0.42; c = mix(c, P.sky[2], sky);
      if (d > 0.93) c = mix(c, [246, 250, 240], sm(0.93, 0.97, d) * (0.45 + n * 0.5));
      D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255 * (0.55 + 0.4 * sm(1.0, 0.8, d)) * sm(1.02, 0.985, d);
    }
    g.putImageData(im, 0, 0); return { cv, z, w, h, ry };
  }
  /* bright moving lines for the top of water, shared by every pool */
  let rip = null;
  function ripples() {
    if (rip) return rip; const n = 256; rip = mk(n, n); const g = rip.getContext('2d'), im = g.createImageData(n, n);
    for (let j = 0, i = 0; j < n; j++) for (let x = 0; x < n; x++, i += 4) { const u = x / n * TAU, v = j / n * TAU; const a = Math.sin(u * 2 + Math.sin(v * 3) * 1.3) + Math.sin(v * 5 + Math.sin(u * 2 + 1) * 1.6) + Math.sin(u * 3 - v * 4 + 2); const l = Math.pow(1 - Math.min(1, Math.abs(a) * 0.9), 4); im.data[i] = 235; im.data[i + 1] = 250; im.data[i + 2] = 255; im.data[i + 3] = l * 200; }
    g.putImageData(im, 0, 0); return rip;
  }

  /* ---- what render.js calls ---- */
  ST.get = function (R, M) {
    const dset = R._fxEnv && R._fxEnv.dset, def = FX.list.find(d => d.id === 'groundDetail');
    if (!def || !FX.enabled(def, dset) || (R._fxBroken && R._fxBroken.groundDetail)) return null;
    const S = FX.state(R, 'groundDetail'), cw = R.canvas.clientWidth, ch = R.canvas.clientHeight;
    if (cw < 40 || ch < 40) return null;
    const key = M.terrain.id + ':' + M.seed + ':' + (M.props || []).length + ':' + cw + 'x' + ch + ':' + R.scale.toFixed(4) + ':' + (R.viewKey || '');
    if (S.key !== key) {
      /* while a window is being dragged to a new size, keep the old picture and repaint once it settles */
      const now = performance.now(); if (S.want !== key) { S.want = key; S.at = now; }
      if (!S.pic || now - S.at > 180) { try { S.pic = build(R, M); S.key = key; } catch (e) { (R._fxBroken || (R._fxBroken = {})).groundDetail = true; if (window.console) console.warn('[match fx] ground switched off:', e); return null; } }
    }
    return S.pic;
  };
  ST.drawGround = function (ctx, R, pic) { ctx.drawImage(pic.cv, -PAD - (R.camX || 0), -PAD, pic.cw + 2 * PAD, pic.ch + 2 * PAD); };
  ST.drawFront = function (ctx, R, pic) { if (pic.fg) ctx.drawImage(pic.fg, -PAD - (R.camX || 0), -PAD, pic.cw + 2 * PAD, pic.ch + 2 * PAD); };
  ST.drawPools = function (ctx, pic, t, still) {   // in flat world units
    const rp = ripples();
    for (const p of pic.pools) {
      const z = p.z; ctx.drawImage(p.cv, z.x - p.w / 2, z.y - p.h / 2, p.w, p.h);
      ctx.save(); ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * 0.93, z.r * p.ry * 0.93, 0, 0, TAU); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
      const T = 210, mv = still ? 0 : t; for (let l = 0; l < 2; l++) { ctx.globalAlpha = l ? 0.1 : 0.17; const dx = ((mv * (l ? -9 : 13)) % T + T) % T, dy = ((mv * (l ? 5 : 4)) % T + T) % T; for (let x = z.x - z.r - T + dx; x < z.x + z.r; x += T) for (let y = z.y - z.r * p.ry - T + dy; y < z.y + z.r * p.ry; y += T) ctx.drawImage(rp, x, y, T + 0.5, T + 0.5); }
      ctx.restore();
    }
  };
  ST.PAD = PAD; ST.lit = lit; ST.css = css; ST.hex = hex; ST.mix = mix; ST.noise = noiseFn; ST.mk = mk;

  FX.register({
    id: 'groundDetail', name: 'Painted arena', heavy: true,
    desc: 'Textured ground, sky, scenery, water and long shadows, painted for each terrain.',
  });
  DYA.stage = ST;
})();

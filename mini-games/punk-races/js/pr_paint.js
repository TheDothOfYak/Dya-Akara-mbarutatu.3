// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   PUNK RACES — js/pr_paint.js
   The paintbox. Everything here paints a picture once, into an
   off-screen canvas, and the race (js/pr_art.js) just puts the
   pictures in place each frame:

     • the light of each hour: what colour the shadows and the sunlit
       sides are, so every leaf, stone and Punk is painted in it;
     • skies with real clouds, stars, and the sister worlds;
     • mountains, woods and fields in layers of haze;
     • trees leaf cluster by leaf cluster, trunks and limbs of bark;
     • earth, grass, bushes, ferns, stones, fences and gates;
     • beams of light, mist, smoke and glints.

   Nothing here touches the race itself, and it has its own random
   numbers, so racing friends online is not affected.
   ============================================================ */
(function () {
  'use strict';
  const PR = window.PR, FX = window.FX;
  const K = PR.paint = {};
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  K.clamp = clamp; K.lerp = lerp; K.ss = ss;
  K.hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const hash = K.hash;

  /* ---------------- colours as [r, g, b] ---------------- */
  const rgb = h => typeof h === 'string' ? FX.hex(h) : h;
  const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  const mul = (c, m) => { c = rgb(c); return [Math.min(255, c[0] * m[0]), Math.min(255, c[1] * m[1]), Math.min(255, c[2] * m[2])]; };
  const css = (c, a) => { c = rgb(c); return a == null ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; };
  K.rgb = rgb; K.mix = mix; K.mul = mul; K.css = css;
  const cv = (w, h) => FX.canvas(w, h);

  /* ---------------- one shared tile of noise, looked up quickly ---------------- */
  const NS = 512; let NT = null;
  function noiseTile() {
    if (NT) return NT;
    NT = new Float32Array(NS * NS);
    const o = [8, 16, 32, 64, 128].map((p, i) => FX.noise(41 + i * 7, p)), per = [8, 16, 32, 64, 128], amp = [0.46, 0.26, 0.14, 0.09, 0.05];
    for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) {
      let s = 0; for (let i = 0; i < 5; i++) s += o[i](x / NS * per[i], y / NS * per[i]) * amp[i];
      NT[y * NS + x] = clamp((s - 0.5) * 1.55 + 0.5, 0, 1);
    }
    return NT;
  }
  /* u, v in tiles: any whole number of tiles wraps */
  function nz(u, v) {
    const T = NT || noiseTile();
    const x = u * NS, y = v * NS, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const x0 = xi & 511, x1 = (xi + 1) & 511, y0 = (yi & 511) * NS, y1 = ((yi + 1) & 511) * NS;
    const a = T[y0 + x0], b = T[y0 + x1], c = T[y1 + x0], d = T[y1 + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  K.nz = nz;
  function pixels(w, h, fn) {
    const c = cv(w, h), g = c.getContext('2d'), im = g.createImageData(c.width, c.height), d = im.data, out = [0, 0, 0, 0];
    for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) { out[3] = 255; fn(x, y, out); d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; d[i + 3] = out[3]; }
    g.putImageData(im, 0, 0);
    return c;
  }
  K.pixels = pixels;
  /* a soft blur that works in every browser: shrink, then grow */
  K.soften = function (c, k) {
    const a = cv(c.width / k, c.height / k), g = a.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, a.width, a.height);
    const b = cv(a.width * 2, a.height * 2), h = b.getContext('2d'); h.imageSmoothingEnabled = true; h.drawImage(a, 0, 0, b.width, b.height);
    const o = cv(c.width, c.height), q = o.getContext('2d'); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(b, 0, 0, c.width, c.height);
    return o;
  };

  /* ================= the light of each hour =================
     sh: what a colour is multiplied by in shadow; li: in full light.
     sun: where it stands on the screen (0..1). */
  K.HOURS = {
    dawn: { sh: [0.46, 0.44, 0.66], li: [1.28, 0.98, 0.84], sun: [0.24, 0.40], sunCol: '#ffd9a8', sky: ['#33508f', '#8d86b8', '#f3a98f', '#ffdfae'], haze: '#e9b6a4', deep: '#2a2440', glow: 0.62, shafts: 0.55, warm: ['#ffb080', 0.20] },
    day: { sh: [0.42, 0.54, 0.62], li: [1.22, 1.14, 0.92], sun: [0.80, 0.13], sunCol: '#fff3cf', sky: null, haze: null, deep: '#16241e', glow: 0.40, shafts: 0.42, warm: ['#ffe6b0', 0.13] },
    dusk: { sh: [0.40, 0.31, 0.52], li: [1.42, 0.86, 0.56], sun: [0.79, 0.45], sunCol: '#ffb765', sky: ['#1f2458', '#6d4682', '#e0705a', '#ffbf66'], haze: '#dd8562', deep: '#22142c', glow: 0.72, shafts: 0.62, warm: ['#ff8a48', 0.24] },
    night: { sh: [0.13, 0.19, 0.37], li: [0.50, 0.68, 1.02], sun: [0.77, 0.17], moon: true, sunCol: '#d4e4ff', sky: ['#040818', '#0b1a3c', '#1d3866', '#3b5f8c'], haze: '#2b4672', deep: '#050a18', glow: 0.34, shafts: 0.26, warm: ['#3f62b8', 0.16] },
  };
  /* one light for this race: the hour, bent by the weather and by the land */
  K.light = function (th, m) {
    const H = K.HOURS[m.time] || K.HOURS.day, rain = m.weather === 'rain';
    const L = { time: m.time, rain, moon: !!H.moon, sh: H.sh.slice(), li: H.li.slice(), sun: H.sun, sunCol: rgb(H.sunCol), glow: H.glow, shafts: H.shafts, warm: H.warm };
    let sky = H.sky ? H.sky.map((c, i) => mix(c, th.sky[Math.min(2, i)], 0.16)) : [mix(th.sky[0], '#1d4c96', 0.34), mix(th.sky[0], th.sky[1], 0.45), rgb(th.sky[1]), mix(th.sky[2], '#ffffff', 0.12)];
    let haze = H.haze ? mix(H.haze, th.sky[2], 0.18) : mix(th.sky[1], th.sky[2], 0.42);
    if (th.lava) { sky = sky.map((c, i) => mix(c, ['#160d14', '#38191c', '#8a3420', '#e8742c'][i], H.moon ? 0.62 : 0.72)); haze = mix(haze, H.moon ? '#5a2a26' : '#a8502e', 0.7); L.li = L.li.map((v, i) => v * [1.12, 0.82, 0.62][i]); L.sh = L.sh.map((v, i) => v * [1.15, 0.8, 0.75][i]); }
    if (th.shape === 'jungle' && !H.moon) haze = mix(haze, '#a8cc92', 0.35);
    if (th.fogged) { sky = sky.map(c => mix(c, H.moon ? '#22304c' : '#aeb9c2', 0.42)); haze = mix(haze, H.moon ? '#33465f' : '#cdd6da', 0.55); }
    if (rain) {
      const g = H.moon ? '#18222f' : '#7b8a96';
      sky = sky.map((c, i) => mix(c, mul(g, [0.62 + i * 0.16, 0.64 + i * 0.16, 0.68 + i * 0.16]), 0.78)); haze = mix(haze, g, 0.66);
      L.li = L.li.map((v, i) => v * [0.72, 0.8, 0.9][i]); L.sh = L.sh.map((v, i) => v * [0.92, 1, 1.06][i]); L.glow *= 0.35; L.shafts = 0;
    }
    L.sky = sky; L.haze = haze;
    L.deep = mix(H.deep, th.lava ? '#140807' : mul(th.near, [0.3, 0.3, 0.34]), 0.4);
    L.dir = H.sun[0] < 0.5 ? -1 : 1;
    /* k 0..1: from deep shade to full sun */
    L.tone = (c, k) => { c = rgb(c); const r = []; for (let i = 0; i < 3; i++) r.push(Math.min(255, c[i] * (L.sh[i] + (L.li[i] - L.sh[i]) * k))); return r; };
    return L;
  };

  /* the same light, a little kinder, for the riders: you can always find yourself in the dark */
  K.kinder = function (L, k) { const o = Object.assign({}, L, { sh: L.sh.map((v, i) => v * k * [1.12, 1, 0.92][i] + 0.04), li: L.li.map((v, i) => v * lerp(1, k, 0.75) * [1.1, 1, 0.94][i]), key: null }); o.tone = (c, t) => { c = rgb(c); return [0, 1, 2].map(i => Math.min(255, c[i] * (o.sh[i] + (o.li[i] - o.sh[i]) * t))); }; return o; };

  /* ================= sky ================= */
  K.sky = function (L, seed, W, H, th) {
    const w = Math.ceil(W / 2), h = Math.ceil(H / 2);
    const sx = L.sun[0] * w, sy = L.sun[1] * h, S = L.sky, sun = L.sunCol, D = Math.hypot(w, h);
    const base = pixels(w, h, (x, y, o) => {
      const v = y / h, seg = v < 0.3 ? 0 : v < 0.58 ? 1 : 2;
      const c = seg === 0 ? mix(S[0], S[1], v / 0.3) : seg === 1 ? mix(S[1], S[2], (v - 0.3) / 0.28) : mix(S[2], S[3], Math.min(1, (v - 0.58) / 0.24));
      const d = Math.hypot(x - sx, (y - sy) * 1.15) / D;
      const g = L.rain ? 0 : Math.exp(-d * 8) * (L.moon ? 0.34 : 0.5) + Math.exp(-d * 2.4) * (L.moon ? 0.08 : 0.16);
      const wisp = Math.pow(nz(x / w * 1.0 + seed * 0.13, y / h * 3.2 + x / w * 0.4), 2.2) * nz(x / w * 4, y / h * 9) * (L.moon ? 0.16 : 0.34) * (1 - v);
      const di = (hash(x * 0.71 + y * 91.7) - 0.5) * 2.2;
      for (let i = 0; i < 3; i++) o[i] = c[i] + (sun[i] - c[i]) * Math.min(1, g) + (255 - c[i]) * wisp + di;
    });
    const c = cv(w * 2, h * 2), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(base, 0, 0, w * 2, h * 2);
    /* night: fine stars, a pale band of them, and the ring of Pia'don's outer cloud */
    if (L.moon && !L.rain) {
      const r = PR.rng(seed + 5);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 2; k++) { g.strokeStyle = 'rgba(190,210,255,' + (k ? 0.10 : 0.045) + ')'; g.lineWidth = H * (k ? 0.012 : 0.05); g.beginPath(); g.ellipse(W * 0.42, H * 1.05, W * 0.78, H * 0.92, -0.16, Math.PI, TAU); g.stroke(); }
      for (let i = 0; i < 900; i++) {
        const band = r() < 0.55; const t = r();
        const x = band ? t * W : r() * W, y = band ? H * (0.5 - t * 0.42) + (r() + r() + r() - 1.5) * H * 0.16 : Math.pow(r(), 1.3) * H * 0.7;
        const b = Math.pow(r(), 6); g.fillStyle = 'rgba(' + (200 + r() * 55 | 0) + ',' + (215 + r() * 30 | 0) + ',255,' + (0.18 + b * 0.8) + ')';
        const s = 0.7 + b * 1.7; g.fillRect(x, y, s, s);
      }
      g.restore();
    }
    return c;
  };
  /* one of the worlds, hanging in the sky: lit from the sun's side, thin air round its edge */
  K.world = function (which, r, L) {
    const COL = { velki: ['#1c4f8c', '#3f86b4', '#5d8a5a', '#e8f2f6'], xikia: ['#2c6a86', '#4f9a5a', '#a88f58', '#f2f2e6'], leotik: ['#3a4c5e', '#7a9a48', '#b0683a', '#e8dcc0'], moon: ['#8c94a6', '#b4bccb', '#707890', '#eef2fa'] }[which].map(rgb);
    const s = Math.ceil(r * 2.5), c0 = s / 2, lx = L.dir * 0.72, ly = -0.42, lz = 0.55, off = which.length * 0.37;
    const hz = L.sky[1], day = !L.moon;
    return pixels(s, s, (x, y, o) => {
      const u = (x - c0) / r, v = (y - c0) / r, d2 = u * u + v * v;
      if (d2 > 1.4) { o[3] = 0; return; }
      if (d2 > 1) { const d = Math.sqrt(d2) - 1; const lit = clamp((u * lx + v * ly) * 0.8 + 0.35, 0, 1); o[0] = 190; o[1] = 220; o[2] = 255; o[3] = Math.exp(-d * 26) * 120 * lit * (which === 'moon' ? 0.5 : 1); return; }
      const z = Math.sqrt(1 - d2), lon = Math.atan2(u, z) / TAU + off, lat = Math.asin(clamp(v, -1, 1)) / Math.PI;
      const n = nz(lon * 1.6, lat * 1.2 + off), n2 = nz(lon * 5, lat * 4), cl = nz(lon * 2.2 + 0.4, lat * 3.4 + 0.2);
      let c = n < 0.5 ? mix(COL[0], COL[1], n * 0.8) : mix(COL[1], COL[2], clamp((n - 0.5) * 3 + n2 * 0.5 - 0.2, 0, 1));
      if (which !== 'moon') c = mix(c, COL[3], ss(0.55, 0.8, cl + n2 * 0.12) * 0.85); else c = mix(c, COL[0], ss(0.5, 0.75, n2) * 0.5);
      const lit = clamp(u * lx + v * ly + z * lz, 0, 1), k = Math.pow(lit, 0.8) * 1.15 + 0.03, rim = Math.pow(1 - z, 3) * lit;
      const a = day ? clamp(lit * 1.5, 0, 1) * 0.72 : clamp(0.25 + lit * 2, 0, 1);
      for (let i = 0; i < 3; i++) { const w = c[i] * k + rim * 120; o[i] = day ? lerp(hz[i], w, 0.55) : w; }
      const edge = clamp((1 - Math.sqrt(d2)) * r, 0, 1);
      o[3] = 255 * a * edge;
    });
  };
  /* clouds with light in them: a strip that meets itself side to side */
  K.clouds = function (L, th, seed, heavy) {
    const w = 1024, h = 300, sx = L.dir, litC = L.moon ? [150, 172, 220] : th.lava ? [214, 120, 78] : mix('#ffffff', L.sunCol, 0.45), shC = L.moon ? mix(L.sky[1], '#0b1226', 0.25) : th.lava ? [40, 22, 26] : L.rain ? mix(L.sky[0], '#3a4650', 0.5) : mix(mix(L.sky[1], L.sky[2], 0.5), '#5a5f8a', 0.34);
    const o1 = seed * 0.173 % 1, cov = heavy ? 0.36 : 0.53;
    const den = (x, y) => {
      const u = x / w, v = y / h, wob = nz(u * 2 + o1, v * 1.1) * 0.10;
      const env = heavy ? 1 - ss(0.55, 1, v) * 0.9 : ss(0, 0.32, v) * (1 - ss(0.62, 0.86, v));
      const n = nz(u * 1 + o1, v * 0.42 + wob) * 0.56 + nz(u * 3 + o1 + wob, v * 1.15) * 0.30 + nz(u * 8, v * 2.9 + wob) * 0.14;
      return (n - cov - (1 - env) * 0.42) * 4.2;
    };
    return pixels(w, h, (x, y, o) => {
      const d = den(x, y);
      if (d <= 0.02) { o[3] = 0; return; }
      const a = 1 - Math.exp(-d * 2.6);
      const s1 = Math.max(0, den(x + sx * 9, y - 8)), s2 = Math.max(0, den(x + sx * 24, y - 21));
      const lit = Math.exp(-(s1 * 0.85 + s2 * 0.75)), edge = Math.exp(-d * 2.2);
      const k = clamp(lit * 0.95 + edge * 0.28, 0, 1);
      for (let i = 0; i < 3; i++) o[i] = shC[i] + (litC[i] - shC[i]) * k;
      o[3] = 255 * clamp(a * (heavy ? 0.95 : 0.92), 0, 1);
    });
  };

  /* ================= far country ================= */
  /* mountain ranges with lit and shaded faces, snow, and haze lying in the valleys */
  K.mountains = function (L, th, seed) {
    const w = 1200, h = 360, r = PR.rng(seed + 77);
    const out = cv(w, h), g = out.getContext('2d');
    const spiky = th.shape === 'spire', volcano = th.lava, _ = 0;
    for (let k = 0; k < 3; k++) {
      const oy = r(), base = h * (0.36 + k * 0.15), amp = h * (0.36 - k * 0.07) * (spiky ? 1.1 : th.shape === 'round' && !th.snow ? 0.66 : 1), hz = 0.74 - k * 0.17;
      const ridge = new Float32Array(w + 40), per = spiky ? [7, 15, 34, 80] : [4 + k, 9 + k * 2, 23, 61], N = per.map((q, i) => FX.noise((seed + k * 13 + i * 5) % 997, q));
      for (let x = 0; x < w + 40; x++) {
        const u = (x % w) / w; let v = 0, t = 0;
        [1, 0.5, 0.2, 0.07].forEach((a, q) => { const n = N[q](u * per[q], oy * 3 + 0.5); v += (1 - Math.abs(n * 2 - 1)) * a; t += a; });
        ridge[x] = base + amp * 0.34 - Math.pow(clamp(v / t, 0, 1), spiky ? 2.6 : 2.1) * amp * 1.32;
      }
      if (volcano && k === 1) for (let x = 0; x < w; x++) { const d = Math.abs(x - w * 0.62) / (w * 0.17); if (d < 1) ridge[x] = Math.min(ridge[x], h * 0.62 - (1 - Math.pow(d, 0.62)) * h * 0.66 + (d < 0.1 ? 9 : 0)); }
      const c1 = L.tone(th.mtn[0], 0.92), c2 = L.tone(mix(th.mtn[0], '#2a2f44', 0.42), 0.32), snow = L.tone('#f4f7ff', 0.98), snowS = L.tone('#b9c8e8', 0.55), veg = L.tone(th.hill, 0.6);
      const lay = pixels(w, h, (x, y, o) => {
        const top = ridge[x], d = y - top;
        if (d < 0) { o[3] = 0; return; }
        const u = x / w, v = y / h;
        const n = nz(u * 5 + d * 0.0009 + k * 0.3, v * 1.25), n1 = nz(u * 5 + d * 0.0009 + k * 0.3 + 0.005 * L.dir, v * 1.25 - 0.006), fine = nz(u * 17, v * 5);
        const slope = (ridge[Math.min(w, x + 7)] - ridge[Math.max(0, x - 7)]) / 14 * -L.dir;
        let k1 = clamp(0.46 + (n - n1) * 7.5 + slope * 0.36 + (fine - 0.5) * 0.35, 0, 1);
        let c = mix(c2, c1, k1);
        const low = ss(h * 0.18, h * 0.42, y); c = mix(c, mix(veg, c2, 1 - k1), low * 0.55);
        if (th.snow) { const line = h * (0.235 + k * 0.06) + (n - 0.5) * 130 + (k1 - 0.5) * 60; const s = ss(line + 12, line - 14, y); if (s > 0) c = mix(c, mix(snowS, snow, k1), s); }
        if (volcano && k === 1) { const vx = Math.abs(x - w * 0.62), str = Math.abs(nz(u * 6, v * 0.8) - 0.5); if (vx < w * 0.12 && str < 0.022 && y < h * 0.6) c = mix(c, '#ff8a2e', (1 - str / 0.022) * (1 - y / (h * 0.62))); }
        const hazeK = clamp(hz + ss(top, h * 0.86, y) * 0.62 - (d < 2 ? 0.05 : 0), 0, 1);
        for (let i = 0; i < 3; i++) o[i] = c[i] + (L.haze[i] - c[i]) * hazeK;
        o[3] = d < 1 ? 150 : 255;
      });
      g.drawImage(lay, 0, 0);
    }
    return out;
  };

  /* a tower of rock with grass on its ledges, as the cliff forests have */
  K.pillar = function (L, th, seed, w, h) {
    const o1 = hash(seed), rk = mix(th.rock, '#c09a78', 0.45), dk = mix(th.rock, '#3a2c34', 0.6);
    return pixels(w, h, (x, y, o) => {
      const v = y / h, st = Math.floor(v * 7 + nz(o1, v) * 2), hw = w * (0.17 + v * 0.16 + (hash(st + seed) - 0.5) * 0.07 + (nz(o1 + 0.3, v * 1.7) - 0.5) * 0.10), cx = w * (0.5 + (nz(o1 + 0.6, v * 0.5) - 0.5) * 0.24), X = (x - cx) / hw, top = h * (0.03 + Math.pow(Math.abs(X), 2.2) * 0.05 + (nz(X * 0.4 + o1, 0.2) - 0.5) * 0.06);
      if (Math.abs(X) > 1 || y < top) { o[3] = 0; return; }
      const cr = Math.abs(nz(X * 0.26 + o1, v * 0.5) * 2 - 1), f = nz(X * 0.9 + o1, v * 2.6), led = (v * 7 + nz(o1, v) * 2) % 1;
      let k = clamp(0.36 + X * L.dir * 0.42 + ss(0, 0.22, cr) * 0.22 - 0.12 + (f - 0.5) * 0.5 - ss(0.12, 0, led) * -0.12, 0, 1), c = mix(dk, rk, k);
      const gr = ss(0.16, 0.02, led + (f - 0.5) * 0.16) * (1 - Math.abs(X) * 0.3) + ss(18, 3, y - top); c = mix(c, th.leaf[2], clamp(gr, 0, 0.85));
      c = L.tone(c, k); o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 255 * clamp((1 - Math.abs(X)) * hw * 0.8, 0, 1);
    });
  };

  /* ================= leaves ================= */
  /* a palette of five tones for the leaves of a land: shade first, sun last */
  K.ramp = function (L, leaf) {
    return [L.tone(mix(leaf[0], '#0c1a1c', 0.3), 0.06), L.tone(leaf[0], 0.30), L.tone(mix(leaf[0], leaf[1], 0.7), 0.52), L.tone(leaf[1], 0.72), L.tone(mix(leaf[1], leaf[2], 0.8), 0.90), mix(L.tone(mix(leaf[2], leaf[3], 0.45), 1), L.sunCol, 0.10), mix(L.tone(mix(leaf[2], leaf[3], 0.8), 1), L.sunCol, 0.26)];
  };
  function leafPath(g, x, y, a, l, w) { const ca = Math.cos(a), sa = Math.sin(a), mx = x + ca * l * 0.45, my = y + sa * l * 0.45, ex = x + ca * l, ey = y + sa * l; g.moveTo(x, y); g.quadraticCurveTo(mx - sa * w, my + ca * w, ex, ey); g.quadraticCurveTo(mx + sa * w, my - ca * w, x, y); }
  /* little bunches of leaves, a few of each tone, to dab with */
  K.dabs = function (ramp, kind, q, seed) {
    const r = PR.rng(seed), S = 40 * q, out = [];
    for (let t = 0; t < ramp.length; t++) {
      const set = [];
      for (let v = 0; v < 5; v++) {
        const c = cv(S, S), g = c.getContext('2d'); g.translate(S / 2, S / 2); g.scale(q, q); g.lineCap = 'round';
        if (kind === 'needle') {
          for (let i = 0; i < 26; i++) { const a = Math.PI * 0.5 + (r() - 0.5) * 2.5, l = 8 + r() * 9, x = (r() - 0.5) * 16, y = (r() - 0.7) * 8; g.strokeStyle = css(mul(ramp[t], [0.82 + r() * 0.34, 0.84 + r() * 0.3, 0.84 + r() * 0.3])); g.lineWidth = 0.9 + r() * 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
        } else {
          const broad = kind === 'broad', n = broad ? 6 : 15;
          for (let i = 0; i < n; i++) {
            const a = r() * TAU, d = (broad ? 3 : 9) * Math.sqrt(r()), l = broad ? 11 + r() * 7 : 5.5 + r() * 4.5, x = Math.cos(a) * d, y = Math.sin(a) * d, dir = Math.PI * 0.5 + (r() - 0.5) * 3.6;
            const k = 0.84 + r() * 0.32; g.fillStyle = css(mul(ramp[t], [k, k, k])); g.beginPath(); leafPath(g, x, y, dir, l, l * (broad ? 0.42 : 0.5)); g.fill();
            if (t > 2) { g.fillStyle = css(mul(ramp[t], [1.16, 1.14, 1.05]), 0.6); g.beginPath(); leafPath(g, x, y, dir + 0.12, l * 0.9, l * 0.18); g.fill(); }
          }
        }
        set.push(c);
      }
      out.push(set);
    }
    out.S = 40; return out;
  };
  function dab(g, D, r, t, x, y, s, a) { const set = D[clamp(Math.round(t), 0, D.length - 1)], c = set[(r() * set.length) | 0], S = D.S * s; if (a) { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(c, -S / 2, -S / 2, S, S); g.restore(); } else g.drawImage(c, x - S / 2, y - S / 2, S, S); }

  /* clusters of foliage as round masses, lit from the sun's side */
  const p0 = v => v * 0.0052 + 3.3;
  function foliage(g, D, r, lobes, L, dens, size) {
    const lx = L.dir * 0.56, ly = L.moon || L.time === 'day' ? -0.74 : -0.5, lz = 0.36;
    lobes.forEach(o => {
      const n = Math.round(o.r * o.r * 0.021 * dens * (o.sq || 1)), list = [];
      for (let i = 0; i < n * 0.5; i++) { const a = r() * TAU, d = Math.sqrt(r()) * o.r * 0.98; dab(g, D, r, 0, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * (o.sq || 1) + 3, size * 1.15); }
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()), nx = Math.cos(a) * d, ny = Math.sin(a) * d, z = Math.sqrt(1 - d * d);
        const lit = nx * lx + ny * ly + z * lz + (o.k || 0) + (nz(p0(o.x + nx * o.r), p0(o.y + ny * o.r)) - 0.5) * 0.7 + (r() - 0.5) * 0.24;
        list.push([lit, o.x + nx * o.r, o.y + ny * o.r * (o.sq || 1)]);
      }
      list.sort((p, q) => p[0] - q[0]);
      list.forEach(p => { const t = clamp(1.0 + p[0] * 4.7, 0, 6); dab(g, D, r, t, p[1], p[2], size * (0.78 + r() * 0.42) * (t > 5 ? 0.66 : t > 4 ? 0.82 : 1)); });
    });
  }
  K.foliage = foliage;

  /* tree crowns. Each comes with the point where the trunk goes in. */
  K.crown = function (L, th, D, q, seed) {
    const r = PR.rng(seed), sh = th.shape;
    const W = sh === 'spire' ? 520 : sh === 'jungle' ? 430 : sh === 'pine' ? 330 : 390, H = sh === 'spire' ? 400 : sh === 'pine' ? 430 : sh === 'jungle' ? 300 : 310;
    const c = cv(W * q, H * q), g = c.getContext('2d'); g.scale(q, q);
    const cx = W / 2; let ty = H * 0.72;
    const limb = L.tone(th.bark[2], 0.2), limbL = L.tone(th.bark[1], 0.7);
    if (sh === 'pine') {
      ty = H * 0.80;
      g.fillStyle = css(limb); g.beginPath(); g.moveTo(cx - 0.8, 4); g.lineTo(cx + 0.8, 4); g.lineTo(cx + 7, H * 0.72); g.lineTo(cx - 7, H * 0.72); g.fill();
      const tiers = 11;
      for (let t = tiers - 1; t >= 0; t--) {
        const y = 26 + Math.pow(t / tiers, 0.92) * (H - 120), half = 5 + Math.pow(t / tiers, 0.95) * (W * 0.45);
        for (let pass = 0; pass < 2; pass++) for (let b = 0; b < 7; b++) {
          const f = (b - 3) / 3 + (r() - 0.5) * 0.18, len = half * (0.72 + r() * 0.34) * (pass ? 0.8 : 1), dx = f * len, drop = 20 + Math.abs(f) * (18 + t * 2.4) + (pass ? 5 : 0);
          const steps = 5 + Math.floor(Math.abs(dx) / 10);
          for (let s = 0; s <= steps; s++) {
            const u = s / steps, x = cx + dx * u, yy = y + drop * u * u + u * 4 + pass * 4, sunny = (f * L.dir > 0 ? 0.5 : 0) + (pass ? 0.8 : 0) + (1 - u) * -0.8 + u * 1.2;
            dab(g, D, r, pass ? 1.3 + sunny + r() * 1.1 : r() * 1.6, x, yy + 6, (0.78 + (1 - u) * 0.2) * (t < 2 ? 0.55 + t * 0.2 : 1), (dx < 0 ? 0.5 : -0.5) * u);
          }
        }
      }
      for (let i = 0; i < 26; i++) { const w = i * 0.62, x = cx + (r() - 0.5) * 2 * w; dab(g, D, r, (x - cx) * L.dir > 0 ? 3 + r() * 2 : 1 + r() * 2, x, 16 + i * 2.7, 0.24 + i * 0.017, (cx - x) * 0.04); }
      return { c, w: W, h: H, ox: cx, oy: ty };
    }
    if (sh === 'jungle') {
      ty = H * 0.62;
      const lobes = []; for (let i = 0; i < 7; i++) lobes.push({ x: cx + (i - 3) * 38 + (r() - 0.5) * 24, y: H * 0.40 + Math.abs(i - 3) * 13 + (r() - 0.5) * 18, r: 42 + r() * 14, sq: 0.72 });
      foliage(g, D, r, lobes, L, 0.8, 0.95);
      /* great fronds springing out of the top */
      const R = K.ramp(L, th.leaf), fr = [];
      for (let i = 0; i < 15; i++) fr.push([-Math.PI / 2 + (i / 14 - 0.5) * 3.5 + (r() - 0.5) * 0.2, 92 + r() * 70, r()]);
      fr.sort((a, b) => a[2] - b[2]).forEach(([a, len, d], i) => {
        const x0 = cx + Math.cos(a) * 10, y0 = H * 0.46, ex = x0 + Math.cos(a) * len * 1.15, ey = y0 + Math.sin(a) * len * 0.66 + len * 0.34 + 10;
        const pts = FX.quad(x0, y0, x0 + Math.cos(a) * len * 0.6, y0 + Math.sin(a) * len * 0.95 - 14, ex, ey, 16), tone = 1 + d * 2.4 + (Math.cos(a) * L.dir > 0 ? 0.8 : 0);
        for (let s = 2; s <= 16; s++) { const p = pts[s], q0 = pts[s - 1], da = Math.atan2(p[1] - q0[1], p[0] - q0[0]), ll = 30 * Math.sin(Math.min(1, s / 13) * Math.PI * 0.86 + 0.25) + 5; for (const sd of [-1, 1]) { const k = 0.85 + r() * 0.3; g.fillStyle = css(mul(R[clamp((tone + (sd < 0 ? 0.7 : -0.5)) | 0, 0, 5)], [k, k, k])); g.beginPath(); leafPath(g, p[0], p[1], da + sd * 0.95, ll, ll * 0.17); g.fill(); } }
        g.strokeStyle = css(R[4], 0.7); g.lineWidth = 1.5; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
      });
      /* lianas with small leaves and flowers */
      for (let k = 0; k < 8; k++) {
        const x = W * 0.17 + r() * W * 0.66, y0 = H * 0.5, l = 50 + r() * 80; g.strokeStyle = css(R[1]); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + 7, y0 + l * 0.6, x - 3, y0 + l); g.stroke();
        for (let j = 0; j < l / 9; j++) { g.fillStyle = css(R[1 + ((r() * 3) | 0)]); g.beginPath(); leafPath(g, x + 3, y0 + j * 9, Math.PI * (j % 2 ? 0.2 : 0.8), 9, 3.5); g.fill(); }
        if (r() > 0.45 && th.flowers.length) { const f = L.tone(th.flowers[(r() * th.flowers.length) | 0], 0.95); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; g.fillStyle = css(f); g.beginPath(); g.ellipse(x - 3 + Math.cos(a) * 4, y0 + l + Math.sin(a) * 4, 3.6, 2.2, a, 0, TAU); g.fill(); } }
      }
      return { c, w: W, h: H, ox: cx, oy: ty };
    }
    /* branching limbs show through the gaps */
    const spire = sh === 'spire'; if (spire) ty = H * 0.80;
    const lobes = [];
    if (spire) { for (let t = 0; t < 6; t++) { const y = 60 + t * 47, half = 44 + t * 17; for (let i = 0; i < 4; i++) lobes.push({ x: cx + (i / 3 * 2 - 1) * half * (0.8 + r() * 0.4) + (t % 2 ? 14 : -14), y: y + (r() - 0.5) * 22, r: 32 + r() * 12 + t * 2, sq: 0.62, k: -t * 0.03 }); } lobes.push({ x: cx, y: 46, r: 34, sq: 0.8 }); }
    else {
      const n = 12; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.3, d = 0.62 + r() * 0.3; lobes.push({ x: cx + Math.cos(a) * 122 * d, y: H * 0.46 + Math.sin(a) * 82 * d, r: 44 + r() * 17, k: Math.sin(a) > 0.3 ? -0.16 : 0.02, z: Math.sin(a) > 0 ? 0 : 1 }); }
      for (let i = 0; i < 5; i++) lobes.push({ x: cx + (r() - 0.5) * 120, y: H * 0.38 + (r() - 0.5) * 70, r: 40 + r() * 16, k: 0.04, z: 2 });
      lobes.sort((a, b) => a.z - b.z);
    }
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.34 + (r() - 0.5) * 0.2, l = (spire ? 90 : 105) + r() * 40; const pts = FX.quad(cx, ty + 14, cx + Math.cos(a) * l * 0.4, ty - 30, cx + Math.cos(a) * l * 1.1, ty + Math.sin(a) * l, 8); g.fillStyle = css(limb); FX.ribbon(g, pts, 11, 2.5); g.fillStyle = css(limbL, 0.5); FX.ribbon(g, pts.map(p => [p[0] + L.dir * 2, p[1] - 1]), 3, 0.6); }
    foliage(g, D, r, lobes, L, 1, 0.92);
    /* loose leaves round the edge, so the outline is never a circle */
    for (let i = 0; i < 90; i++) { const o = lobes[(r() * lobes.length) | 0], a = r() * TAU, d = o.r * (1 + r() * 0.16), up = Math.sin(a) < 0; dab(g, D, r, up ? 2 + r() * 3 : r() * 2, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * (o.sq || 1), 0.4 + r() * 0.35); }
    if (th.fair || (th.shape === 'round' && th.orchard)) for (let i = 0; i < 26; i++) { const o = lobes[(r() * lobes.length) | 0], a = r() * TAU, d = Math.sqrt(r()) * o.r * 0.85, x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d; const b = L.tone(th.orchardCol || '#d8542e', 0.9); const gg = g.createRadialGradient(x + L.dir * 1.5, y - 1.6, 0.3, x, y, 4.4); gg.addColorStop(0, css(mix(b, '#ffffff', 0.5))); gg.addColorStop(0.5, css(b)); gg.addColorStop(1, css(mul(b, [0.4, 0.4, 0.5]))); g.fillStyle = gg; g.beginPath(); g.arc(x, y, 4.2, 0, TAU); g.fill(); }
    return { c, w: W, h: H, ox: cx, oy: ty };
  };
  /* a burnt tree: bare forking limbs, some still glowing at the ends */
  K.deadCrown = function (L, th, q, seed) {
    const r = PR.rng(seed), W = 360, H = 300, c = cv(W * q, H * q), g = c.getContext('2d'); g.scale(q, q); g.lineCap = 'round';
    const dark = L.tone('#2c211e', 0.35), lit = L.tone('#8a6350', 0.9), tips = [];
    const grow = (x, y, a, l, w, d) => {
      const bend = (r() - 0.5) * 0.7, ex = x + Math.cos(a + bend) * l, ey = y + Math.sin(a + bend) * l, pts = FX.quad(x, y, x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55, ex, ey, 6);
      g.fillStyle = css(dark); FX.ribbon(g, pts, w, w * 0.6); g.fillStyle = css(lit, 0.55); FX.ribbon(g, pts.map(p => [p[0] + L.dir * w * 0.26, p[1] - w * 0.14]), w * 0.24, w * 0.12);
      if (d <= 0 || l < 11) { tips.push([ex, ey]); return; }
      const n = r() < 0.4 ? 3 : 2; for (let i = 0; i < n; i++) grow(ex, ey, a + bend + (i - (n - 1) / 2) * 0.72 + (r() - 0.5) * 0.4, l * (0.62 + r() * 0.2), w * 0.6, d - 1);
    };
    for (let i = 0; i < 4; i++) grow(W / 2 + (i - 1.5) * 4, H - 24 - i * 9, -Math.PI / 2 + (i - 1.5) * 0.55 + (r() - 0.5) * 0.2, 52 + r() * 22, 13 - i, 4);
    return { c, w: W, h: H, ox: W / 2, oy: H - 34, tips };
  };

  /* ================= bark ================= */
  /* a trunk, wide at the roots: furrowed bark round a shaded cylinder */
  K.trunk = function (L, th, q, seed) {
    const W = 150, H = 420, w = W * q | 0, h = H * q | 0, r = PR.rng(seed), o1 = r(), o2 = r();
    const b0 = th.bark[2], b1 = th.bark[0], b2 = mix(th.bark[1], '#c9b08a', 0.18), moss = th.leaf ? th.leaf[1] : null, lean = L.dir, mossy = !th.lava && th.shape !== 'dead';
    const roots = [r() * 6, 2 + r() * 2];
    const c = pixels(w, h, (x, y, o) => {
      const v = y / h, X = (x / q - W / 2), fl = Math.pow(v, 11);
      let hw = 13 + v * 6 + fl * 40 + (nz(0.13 + o1, v * 1.4) - 0.5) * 7;
      hw += fl * 9 * Math.sin(X * 0.12 + roots[0]); if (th.shape === 'dead') hw *= 0.34 + 0.66 * ss(0, 0.34, v);
      const cxx = (nz(o2, v * 0.6) - 0.5) * 12 * (1 - v), u = (X - cxx) / hw;
      if (Math.abs(u) >= 1.03) { o[3] = 0; return; }
      const a = Math.asin(clamp(u, -1, 1)) / Math.PI, warp = nz(a * 1.0 + o1, v * 1.2) * 0.16;
      const fur = Math.abs(nz(a * 2.7 + warp + o2, v * 0.62) * 2 - 1), fine = nz(a * 7 + warp, v * 3.4 + o1), plate = Math.abs(nz(a * 1.5 + warp, v * 2.6) * 2 - 1);
      const ht = ss(0.02, 0.3, fur) * 0.75 + ss(0.02, 0.14, plate) * 0.25;
      let col = mix(mix(b0, b1, ht), b2, clamp(ht * fine * 1.5 - 0.3, 0, 1));
      const nxl = u * lean, cyl = clamp(0.34 + nxl * 0.66 - Math.pow(Math.max(0, -nxl), 2) * 0.3, 0, 1);
      let k = cyl * (0.42 + ht * 0.7) + (fine - 0.5) * 0.22; k *= 0.72 + v * 0.28; k = clamp(k * (1 - ss(0.0, 0.16, 0.16 - v) * 0.55), 0, 1);
      if (mossy) { const ms = ss(0.52, 0.74, nz(a * 2 + 0.3, v * 1.6 + o2) + ss(0.55, 1, v) * 0.24 + (-nxl) * 0.12); col = mix(col, mix(moss, th.leaf[2], fine), ms * 0.72); }
      col = L.tone(col, k);
      const rim = ss(0.82, 1, nxl) * (L.moon ? 0.35 : 0.42); col = mix(col, L.sunCol, rim * (0.35 + ht * 0.5));
      if (th.lava && ht < 0.24 && nz(a * 1.6, v * 0.9) > 0.56) col = mix(col, '#ff7a26', 0.85 * (1 - ht * 4));
      o[0] = col[0]; o[1] = col[1]; o[2] = col[2]; o[3] = 255 * clamp((1.03 - Math.abs(u)) * hw * q * 0.7, 0, 1);
    });
    return { c, w: W, h: H };
  };
  /* a limb reaching out for a vine to catch: from (16,98) at the trunk to (216,68) at the tip */
  K.LIMB = { x0: 16, y0: 98, x1: 216, y1: 68, w: 250, h: 150 };
  K.limb = function (L, th, D, q, seed, brittle) {
    const Q = K.LIMB, c = cv(Q.w * q, Q.h * q), g = c.getContext('2d'), r = PR.rng(seed); g.scale(q, q); g.lineCap = 'round';
    const pts = FX.quad(Q.x0 - 10, Q.y0 + 8, 96 + r() * 20, 30 + r() * 14, Q.x1, Q.y1, 26).map((p, i) => [p[0], p[1] + Math.sin(i * 0.7 + seed) * 1.4]);
    const base = brittle ? '#8d857b' : mix(th.bark[1], th.bark[0], 0.4), dk = L.tone(brittle ? '#5c544c' : th.bark[2], 0.18), mid = L.tone(base, 0.46), li = L.tone(brittle ? '#d6cfc4' : mix(th.bark[1], '#d0b88e', 0.3), 0.98);
    const w0 = 19, w1 = 5.5, wid = i => lerp(w0, w1, Math.pow(i / 26, 0.7));
    const strip = (dx, dy, k0, k1, col) => { g.fillStyle = col; const a = [], b = []; pts.forEach((p, i) => { const w = wid(i) / 2; a.push([p[0] + dx, p[1] + dy + w * k0]); b.push([p[0] + dx, p[1] + dy + w * k1]); }); g.beginPath(); a.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); b.reverse().forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fill(); };
    if (!brittle && th.shape !== 'dead') { /* leaves hanging behind */
      for (let i = 0; i < 44; i++) { const t = 7 + r() * 19 | 0, p = pts[Math.min(26, t)]; dab(g, D, r, r() * 2, p[0] + (r() - 0.5) * 18, p[1] + 3 + r() * 15, 0.55 + r() * 0.25); }
    }
    strip(0, 0, -1.04, 1.04, css(dk)); strip(0, 0, -1, 0.42, css(mid)); strip(0, 0, -0.96, -0.3, css(li, 0.62));
    /* the grain of the bark, and knots */
    for (let i = 0; i < 90; i++) { const t = r() * 25 | 0, p = pts[t], p2 = pts[t + 1], w = wid(t), o = (r() - 0.5) * w * 0.9; g.strokeStyle = r() < 0.55 ? css(dk, 0.5) : css(li, 0.35); g.lineWidth = 0.5 + r() * 0.8; g.beginPath(); g.moveTo(p[0], p[1] + o); g.lineTo(lerp(p[0], p2[0], 0.95), lerp(p[1], p2[1], 0.95) + o * 0.94); g.stroke(); }
    if (brittle) {
      for (let i = 0; i < 5; i++) { const t = 5 + i * 4 + (r() * 3 | 0), p = pts[t], up = i % 2 ? 1 : -1, l = 14 + r() * 16; g.strokeStyle = css(i % 2 ? dk : mid); g.lineWidth = 2.4; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + 8, p[1] - up * l * 0.6, p[0] + 14 + r() * 8, p[1] - up * l); g.stroke(); g.lineWidth = 1.1; g.beginPath(); g.moveTo(p[0] + 8, p[1] - up * l * 0.6); g.lineTo(p[0] + 18, p[1] - up * l * 0.55); g.stroke(); }
      g.strokeStyle = css(L.tone('#1a1210', 0.4)); g.lineWidth = 1.8; [[14, 1], [19, -1], [22, 1]].forEach(([t]) => { const p = pts[t], w = wid(t) * 0.6; g.beginPath(); g.moveTo(p[0] - 5, p[1] - w); g.lineTo(p[0] + 1, p[1] - w * 0.2); g.lineTo(p[0] - 3, p[1] + w * 0.3); g.lineTo(p[0] + 3, p[1] + w); g.stroke(); });
      for (let i = 0; i < 5; i++) { const p = pts[14 + i * 2]; g.fillStyle = css(L.tone('#8a5a32', 0.7)); g.beginPath(); leafPath(g, p[0] + 6, p[1] + 5, 1.4 + r() * 0.5, 9, 3); g.fill(); }
    } else if (th.shape === 'dead') {
      for (let i = 0; i < 7; i++) { const p = pts[6 + i * 3], l = 12 + r() * 18, up = r() < 0.6 ? 1 : -1; g.strokeStyle = css(dk); g.lineWidth = 2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + 10, p[1] - up * l); g.stroke(); }
      for (let i = 0; i < 6; i++) { const p = pts[4 + i * 4]; g.strokeStyle = 'rgba(255,130,50,.9)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p[0] - 4, p[1] + 1); g.lineTo(p[0], p[1] - 3); g.lineTo(p[0] + 5, p[1] + 2); g.stroke(); }
      g.fillStyle = css(dk); g.beginPath(); g.arc(Q.x1, Q.y1, 6.5, 0, TAU); g.fill();
    } else {
      /* moss along the top, then leaves lit by the sun */
      const M2 = K.ramp(L, th.leaf);
      for (let i = 0; i < 70; i++) { const t = r() * 18 | 0, p = pts[t], w = wid(t); g.fillStyle = css(M2[2 + (r() * 3 | 0)], 0.75); g.beginPath(); g.ellipse(p[0] + r() * 6, p[1] - w * 0.46 + r() * 3, 2.6, 1.6, 0, 0, TAU); g.fill(); }
      for (let i = 0; i < 9; i++) { const t = 6 + i * 2, p = pts[t], s = i % 2 ? 1 : -1; g.strokeStyle = css(mid); g.lineWidth = 1.7; const ex = p[0] + 12 + r() * 8, ey = p[1] - s * (12 + r() * 12); g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + 8, p[1] - s * 4, ex, ey); g.stroke(); for (let k = 0; k < 5; k++) dab(g, D, r, s > 0 ? 2.2 + r() * 2.6 : 1 + r() * 2, ex + (r() - 0.5) * 14, ey + (r() - 0.5) * 9, 0.42 + r() * 0.26); }
      for (let i = 0; i < 16; i++) { const a = r() * TAU, d = r() * 13; dab(g, D, r, 1 + r() * 3.8 - Math.sin(a), Q.x1 - 2 + Math.cos(a) * d, Q.y1 - 1 + Math.sin(a) * d * 0.8, 0.45 + r() * 0.2); }
    }
    return { c };
  };

  /* ================= the ground ================= */
  /* earth, cut through: crumbs, stones and roots, tiling */
  K.earth = function (L, th, q, seed) {
    const S = 512, s = S * Math.min(1, q), rk = th.rock, d0 = th.dirt[2], d1 = th.dirt[0], d2 = mix(th.dirt[1], '#d8b48a', 0.14), o1 = seed * 0.17 % 1;
    const t = pixels(s, s, (x, y, o) => {
      const u = x / s, v = y / s, n = nz(u * 1 + o1, v * 2), n1 = nz(u * 1 + o1 + 0.008 * L.dir, v * 2 - 0.01), f = nz(u * 9, v * 9), g = nz(u * 23, v * 23), band = nz(u * 1, v * 5 + n * 0.2);
      let c = mix(mix(d0, d1, clamp(n * 1.3 - 0.1, 0, 1)), d2, clamp(band * 0.9 + f * 0.3 - 0.55, 0, 0.8));
      c = L.tone(c, clamp(0.34 + (n - n1) * 5 + (f - 0.5) * 0.34 + (g - 0.5) * 0.5, 0, 0.9));
      o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
    });
    const g = t.getContext('2d'), k = s / S, r = PR.rng(seed + 3); g.scale(k, k);
    const stone = (x, y, a, b, rot) => { for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { if (x + ox < -40 || x + ox > S + 40 || y + oy < -40 || y + oy > S + 40) continue; g.save(); g.translate(x + ox, y + oy); g.rotate(rot); g.fillStyle = css(L.tone(d0, 0.05), 0.75); g.beginPath(); g.ellipse(1, 2.5, a * 1.12, b * 1.18, 0, 0, TAU); g.fill(); const gr = g.createLinearGradient(L.dir * a * 0.6, -b, -L.dir * a * 0.6, b); gr.addColorStop(0, css(L.tone(mix(rk, '#ffffff', 0.12), 0.92))); gr.addColorStop(0.45, css(L.tone(rk, 0.45))); gr.addColorStop(1, css(L.tone(rk, 0.05))); g.fillStyle = gr; g.beginPath(); for (let i = 0; i <= 10; i++) { const an = i / 10 * TAU, w = 0.86 + hash(i % 10 + a * 3.1) * 0.24; g.lineTo(Math.cos(an) * a * w, Math.sin(an) * b * w); } g.fill(); g.restore(); } };
    for (let i = 0; i < 34; i++) { const a = 3 + Math.pow(r(), 2.4) * 22; stone(r() * S, r() * S, a, a * (0.55 + r() * 0.25), (r() - 0.5) * 0.9); }
    for (let i = 0; i < 90; i++) stone(r() * S, r() * S, 1 + r() * 2.4, 1 + r() * 1.6, 0);
    if (!th.lava) { g.lineCap = 'round'; for (let i = 0; i < 9; i++) { let x = 40 + r() * (S - 80), y = 30 + r() * 300, a = Math.PI / 2 + (r() - 0.5) * 1.8, w = 3.4; g.strokeStyle = css(L.tone(th.bark[1], 0.34), 0.8); for (let j = 0; j < 14 && w > 0.5; j++) { const nx = clamp(x + Math.cos(a) * 9, 6, S - 6), ny = y + Math.sin(a) * 9; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - 0.5) * 0.8; w *= 0.88; } } }
    else for (let i = 0; i < 12; i++) { let x = r() * S, y = 60 + r() * 420, a = r() * TAU; g.strokeStyle = 'rgba(255,110,34,.8)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x = clamp(x + Math.cos(a) * 14, 4, S - 4); y = clamp(y + Math.sin(a) * 9, 4, S - 4); a += (r() - 0.5) * 1.6; g.lineTo(x, y); } g.stroke(); }
    return t;
  };
  /* a strip of living turf: roots, thatch and blades, tiling along its length */
  K.TURF = { w: 512, h: 96, y: 62 };
  K.turf = function (L, th, q, seed, tall) {
    const T = K.TURF, c = cv(T.w * q, T.h * q), g = c.getContext('2d'), r = PR.rng(seed); g.scale(q, q); g.lineCap = 'round';
    const G = [L.tone(mix(th.grass[0], '#0e1c12', 0.45), 0.12), L.tone(th.grass[0], 0.4), L.tone(th.grass[1], 0.72), L.tone(th.grass[2], 0.98), mix(L.tone(th.grass[2], 1), L.sunCol, 0.42)];
    if (!tall) {
      const e = L.tone(th.dirt[2], 0.12);
      for (let i = 0; i < 260; i++) { const x = r() * T.w, l = 5 + r() * 15; for (const o of [0, T.w, -T.w]) { g.strokeStyle = css(r() < 0.5 ? G[0] : e, 0.9); g.lineWidth = 1 + r() * 2.4; g.beginPath(); g.moveTo(x + o, T.y + 4); g.lineTo(x + o + (r() - 0.5) * 4, T.y + 8 + l); g.stroke(); } }
      g.fillStyle = css(G[0]); g.fillRect(0, T.y - 3, T.w, 13); g.fillStyle = css(G[1]); g.fillRect(0, T.y - 4, T.w, 7);
    }
    const n = tall ? 210 : 760;
    for (let i = 0; i < n; i++) {
      const t = i / n, x = r() * T.w, lv = clamp(Math.floor(t * 4 + r() * 1.2), 0, 4), h = (tall ? 20 + r() * 34 : 7 + r() * (th.lava ? 8 : 17)), bend = (r() - 0.45) * (tall ? 22 : 12), by = T.y + 2 + r() * (tall ? 2 : 7);
      for (const o of [0, T.w, -T.w]) {
        if (x + o < -30 || x + o > T.w + 30) continue;
        const w = (tall ? 1.5 : 1.3) + r() * 0.7; g.fillStyle = css(G[lv]); g.beginPath(); g.moveTo(x + o - w, by); g.quadraticCurveTo(x + o - w * 0.6 + bend * 0.3, by - h * 0.6, x + o + bend, by - h); g.quadraticCurveTo(x + o + w * 0.7 + bend * 0.3, by - h * 0.55, x + o + w, by); g.fill();
        if (tall && i % 3 === 0) { g.fillStyle = css(L.tone(mix(th.grass[2], '#d8b870', 0.6), 0.95)); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + o + bend - k * bend * 0.05, by - h + k * 3, 1.3, 2.3, 0.3, 0, TAU); g.fill(); } }
      }
    }
    return c;
  };
  /* bushes, ferns, stones, toadstools, flowers: things that grow by the road */
  K.bush = function (L, th, D, q, seed) {
    const W = 170, H = 110, c = cv(W * q, H * q), g = c.getContext('2d'), r = PR.rng(seed); g.scale(q, q);
    const lobes = []; for (let i = 0; i < 6; i++) lobes.push({ x: W / 2 + (i - 2.5) * 21 + (r() - 0.5) * 10, y: H - 34 - Math.sin((i + 0.5) / 6 * Math.PI) * 24 - r() * 8, r: 23 + r() * 8, sq: 0.9 });
    foliage(g, D, r, lobes, L, 1.2, 0.72);
    if (th.flowers.length && r() < 0.6) { const f = L.tone(th.flowers[(r() * th.flowers.length) | 0], 0.95); for (let i = 0; i < 16; i++) { const o = lobes[(r() * 6) | 0], a = r() * TAU, d = Math.sqrt(r()) * o.r; bloom(g, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d - 4, 3.4, f, L); } }
    return { c, w: W, h: H, oy: H - 10 };
  };
  function bloom(g, x, y, s, col, L) { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + x; g.fillStyle = css(mul(col, k % 2 ? [0.86, 0.86, 0.9] : [1, 1, 1])); g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.6, s * 0.62, s * 0.4, a, 0, TAU); g.fill(); } g.fillStyle = css(L.tone('#ffd24a', 1)); g.beginPath(); g.arc(x, y, s * 0.32, 0, TAU); g.fill(); }
  K.fern = function (L, th, q, seed, dark) {
    const W = 250, H = 130, c = cv(W * q, H * q), g = c.getContext('2d'), r = PR.rng(seed), R = dark ? [L.deep, L.deep, mul(L.deep, [1.25, 1.25, 1.25]), mul(L.deep, [1.5, 1.5, 1.45]), mul(L.deep, [1.7, 1.7, 1.6]), mul(L.deep, [1.8, 1.8, 1.7]), mul(L.deep, [1.9, 1.9, 1.8])] : K.ramp(L, th.leaf); g.scale(q, q);
    for (let j = 0; j < 11; j++) {
      const a = -Math.PI / 2 + (j - 5) * 0.27 + (r() - 0.5) * 0.15, l = 54 + r() * 40, x0 = W / 2, y0 = H - 6, ex = x0 + Math.cos(a) * l * 1.05, ey = y0 + Math.sin(a) * l * 0.8 + 12, pts = FX.quad(x0, y0, x0 + Math.cos(a) * l * 0.4, y0 + Math.sin(a) * l * 1.05, ex, ey, 18), t = 1 + r() * 2.2 + (Math.cos(a) * L.dir > 0 ? 0.9 : 0);
      for (let s = 2; s <= 18; s++) { const p = pts[s], o = pts[s - 1], da = Math.atan2(p[1] - o[1], p[0] - o[0]), ll = l * 0.26 * Math.sin((1 - s / 19.5) * Math.PI * 0.62 + 0.1); for (const sd of [-1, 1]) { g.fillStyle = css(R[clamp((t + (sd < 0 ? 0.6 : -0.4)) | 0, 0, 5)]); g.beginPath(); leafPath(g, p[0], p[1], da + sd * 1.08, ll, ll * 0.24); g.fill(); } }
    }
    return { c, w: W, h: H, oy: H - 8 };
  };
  K.rock = function (L, th, q, seed) {
    const W = 120, H = 80, r = PR.rng(seed), o1 = r(), sx = 0.8 + r() * 0.3, mossy = !th.lava;
    const c = pixels(W * q, H * q, (x, y, o) => {
      const X = (x / q - W / 2) / (48 * sx), Y = (y / q - H + 8) / 54; const a = Math.atan2(Y, X), rad = Math.hypot(X, Y) / (0.8 + nz(a * 0.16 + o1, 0.3) * 0.36);
      if (rad > 1 || Y > 0.06) { o[3] = 0; return; }
      const n = nz(X * 0.35 + o1, Y * 0.35), n1 = nz(X * 0.35 + o1 + 0.02 * L.dir, Y * 0.35 - 0.03), f = nz(X * 1.6, Y * 1.6);
      let k = clamp(0.42 + X * L.dir * 0.34 - Y * 0.42 - 0.18 + (n - n1) * 3 + (f - 0.5) * 0.4, 0, 1), col = mix(th.rock, '#3a3a40', (f - 0.4) * 0.5);
      if (mossy) col = mix(col, th.leaf[2], ss(0.5, 0.72, nz(X * 0.5, Y * 0.4 + o1) - Y * 0.22 - 0.05) * 0.8);
      col = L.tone(col, k); o[0] = col[0]; o[1] = col[1]; o[2] = col[2]; o[3] = 255 * clamp((1 - rad) * 26, 0, 1);
    });
    return { c, w: W, h: H, oy: H - 8 };
  };
  K.sprig = function (L, th, q, seed) {       // a stem of flowers, or a toadstool
    const W = 44, H = 64, c = cv(W * q, H * q), g = c.getContext('2d'), r = PR.rng(seed); g.scale(q, q); g.lineCap = 'round';
    if (th.flowers.length && r() < 0.78) {
      const R = K.ramp(L, th.leaf), col = L.tone(th.flowers[(r() * th.flowers.length) | 0], 0.98);
      for (let s = 0; s < 3; s++) { const x = W / 2 + (s - 1) * 8, h = 22 + r() * 24, b = (r() - 0.5) * 10; g.strokeStyle = css(R[2]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x, H - h * 0.6, x + b, H - h); g.stroke(); g.fillStyle = css(R[3]); g.beginPath(); leafPath(g, x + b * 0.2, H - h * 0.35, -0.6, 10, 3); g.fill(); g.beginPath(); leafPath(g, x + b * 0.2, H - h * 0.45, Math.PI + 0.6, 9, 3); g.fill(); bloom(g, x + b, H - h, 5.4, col, L); }
    } else for (let s = 0; s < 3; s++) {
      const x = W / 2 + (s - 1) * 11, h = 12 + r() * 14, w = 6 + r() * 4, cap = th.shape === 'jungle' ? '#8a4ad0' : th.fogged ? '#7ab0c0' : '#c8482e';
      g.fillStyle = css(L.tone('#e8dcc0', 0.6)); g.fillRect(x - 1.8, H - h, 3.6, h); const gr = g.createRadialGradient(x + L.dir * w * 0.4, H - h - w * 0.5, 0.5, x, H - h, w); gr.addColorStop(0, css(L.tone(mix(cap, '#ffffff', 0.35), 1))); gr.addColorStop(1, css(L.tone(cap, 0.3))); g.fillStyle = gr; g.beginPath(); g.ellipse(x, H - h, w, w * 0.74, 0, Math.PI, TAU); g.quadraticCurveTo(x, H - h + 3, x - w, H - h); g.fill();
      g.fillStyle = css(L.tone('#fff4e0', 0.95)); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + (r() - 0.5) * w * 1.2, H - h - r() * w * 0.5, 1, 0, TAU); g.fill(); }
    }
    return { c, w: W, h: H, oy: H };
  };
  /* farm things: a rail fence, a hay stook, a cart of gourds */
  K.fence = function (L, q) {
    const W = 230, H = 74, c = cv(W * q, H * q), g = c.getContext('2d'); g.scale(q, q);
    const plank = (x, y, w, h, a, k) => { g.save(); g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(L.tone('#b89468', 0.95))); gr.addColorStop(0.35, css(L.tone('#8a6844', 0.6 * k))); gr.addColorStop(1, css(L.tone('#4e3822', 0.15))); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = css(L.tone('#3a2816', 0.1), 0.5); g.lineWidth = 0.6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(hash(i + x) * w * 0.4, h * (0.2 + i * 0.16)); g.lineTo(w * (0.6 + hash(i * 3 + x) * 0.4), h * (0.22 + i * 0.16)); g.stroke(); } g.restore(); };
    plank(0, 26, W, 7, 0.01, 1); plank(0, 45, W, 7, -0.012, 0.9);
    for (let i = 0; i < 4; i++) { const x = 14 + i * 66; g.save(); g.translate(x, H); g.rotate((hash(i) - 0.5) * 0.08); const gr = g.createLinearGradient(-6, 0, 6, 0); gr.addColorStop(L.dir < 0 ? 0 : 1, css(L.tone('#b08a5e', 1))); gr.addColorStop(L.dir < 0 ? 1 : 0, css(L.tone('#4e3822', 0.12))); g.fillStyle = gr; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-5, -56); g.lineTo(0, -62); g.lineTo(5, -56); g.lineTo(6, 0); g.fill(); g.restore(); }
    return { c, w: W, h: H, oy: H - 2 };
  };
  K.hay = function (L, q, seed) {
    const W = 120, H = 96, c = cv(W * q, H * q), g = c.getContext('2d'), r = PR.rng(seed); g.scale(q, q); g.lineCap = 'round';
    for (let i = 0; i < 900; i++) { const t = i / 900, a = Math.PI + r() * Math.PI, d = 46 * Math.sqrt(r()), x = W / 2 + Math.cos(a) * d, y = H - 4 + Math.sin(a) * d * 1.6; const k = clamp(0.35 + (x - W / 2) / 46 * L.dir * 0.35 + (H - y) / H * 0.35 + (r() - 0.5) * 0.4, 0, 1) * (0.4 + t * 0.6); g.strokeStyle = css(L.tone(r() < 0.3 ? '#b8862e' : '#e0bc62', k)); g.lineWidth = 0.8 + r(); const l = 7 + r() * 9, an = Math.PI / 2 + (x - W / 2) * 0.012 + (r() - 0.5) * 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(clamp(x + Math.cos(an) * l, 2, W - 2), Math.min(H, y + Math.sin(an) * l)); g.stroke(); }
    return { c, w: W, h: H, oy: H - 3 };
  };

  /* ================= woods in the haze =================
     a strip of trees, made from the same crowns and trunks as the ones you
     swing from, but further off: smaller, and dyed with the air between */
  K.woods = function (L, th, P, o) {
    const w = o.w, h = o.h, c = cv(w, h), g = c.getContext('2d'), r = PR.rng(o.seed), gy = x => h * o.ground + Math.sin(x / w * TAU * 2 + o.seed) * h * 0.022 + Math.sin(x / w * TAU * 5 + 1) * h * 0.01;
    const list = []; for (let i = 0; i < o.n; i++) list.push([(i + (r() - 0.5) * 0.75) * w / o.n, 0.78 + r() * 0.42, (r() * 97) | 0, r()]);
    /* the floor of the wood, first */
    g.fillStyle = css(L.tone(mix(th.hill, th.near, o.near), 0.45)); g.beginPath(); g.moveTo(0, h); for (let x = 0; x < w; x += 8) g.lineTo(x, gy(x)); g.lineTo(w, gy(w)); g.lineTo(w, h); g.fill();
    if (o.fields) { for (let i = 0; i < 26; i++) { const x = r() * w, y = gy(x) + 4 + r() * h * 0.16, l = 60 + r() * 130; g.fillStyle = css(L.tone(['#c8b454', '#8aa84a', '#a8843e', '#6e9a42'][i % 4], 0.8), 0.7); for (const ox of [0, w, -w]) { g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + l, y - 5); g.lineTo(x + ox + l * 1.2, y + 7); g.lineTo(x + ox + l * 0.1, y + 12); g.fill(); } } }
    const put = (ox) => list.forEach(([x, s, k, v]) => {
      const X = x + ox; if (X < -260 || X > w + 260) return;
      const sc = s * o.scale, by = gy(((x % w) + w) % w) + 6, H = 300 * sc * (o.tall || 1), tr = P.trunks[k % P.trunks.length], cr = P.crowns[k % P.crowns.length];
      g.drawImage(tr.c, X - tr.w * sc * 0.5, by - H, tr.w * sc, H);
      g.save(); g.translate(X, by - H + 26 * sc); if (v > 0.5) g.scale(-1, 1); const q = sc * 1.02; g.drawImage(cr.c, -cr.ox * q, -cr.oy * q, cr.w * q, cr.h * q); g.restore();
    });
    put(0); put(w); put(-w);
    if (P.bushes && o.bush) for (let i = 0; i < o.n * 3; i++) { const x = r() * w, b = P.bushes[(r() * P.bushes.length) | 0], s = o.scale * (0.8 + r() * 0.8); for (const ox of [0, w, -w]) g.drawImage(b.c, x + ox - b.w * s / 2, gy(x) + 8 - b.oy * s, b.w * s, b.h * s); }
    if (o.extra) o.extra(g, gy, w, h, r);
    if (P.turf && o.near > 0.3) { /* grass, row behind row, down to the bottom of the picture */
      const T = K.TURF, s = o.scale * 0.95, tw = Math.round(w / Math.max(1, Math.round(w / (T.w * s)))), th2 = T.h * s; let k = 0;
      for (let dy = 14; h * o.ground + dy < h + 12; dy += 8 + k * 3.4, k++) for (let x0 = -((k * 173) % tw); x0 < w; x0 += tw) for (let u = 0; u < 1; u += 0.125) { const x = x0 + u * tw; if (x > w || x < -tw / 8) continue; g.drawImage(P.turf, u * P.turf.width, 0, P.turf.width / 8, P.turf.height * 0.78, x, gy(((x % w) + w) % w) + dy - T.y * s, tw / 8 + 0.6, th2 * 0.78); }
    }
    /* the air in front of them, thicker near the ground */
    g.globalCompositeOperation = 'source-atop';
    const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, css(L.haze, o.haze * 0.72)); a.addColorStop(o.ground * 0.62, css(L.haze, o.haze * 0.86)); a.addColorStop(o.ground, css(L.haze, Math.min(1, o.haze * 1.28))); a.addColorStop(1, css(mix(L.haze, L.deep, o.near * 0.5), Math.min(1, o.haze * 1.32)));
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    return c;
  };

  /* ================= light and air ================= */
  /* beams falling through leaves, on black: added to the picture */
  K.beams = function (L, seed) {
    const w = 900, h = 420, r = PR.rng(seed), c = cv(w, h), g = c.getContext('2d'); const lean = -L.dir * 0.5;
    for (let i = 0; i < 9; i++) {
      const x = (L.dir > 0 ? 290 : 70) + i / 9 * 540 + (r() - 0.5) * 40, wd = 12 + r() * 38, a = 0.20 + r() * 0.42;
      for (let k = 0; k < 5; k++) { const ww = wd * (1 - k * 0.17); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(L.sunCol, 0)); gr.addColorStop(0.2, css(L.sunCol, a * 0.2)); gr.addColorStop(1, css(L.sunCol, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(x - ww / 2, 0); g.lineTo(x + ww / 2, 0); g.lineTo(x + ww * 0.9 + lean * h, h); g.lineTo(x - ww * 0.9 + lean * h, h); g.fill(); }
    }
    return c;
  };
  /* a bank of mist, tiling */
  K.mist = function (col, seed, dens) {
    const w = 512, h = 128, o1 = seed * 0.31 % 1;
    return pixels(w, h, (x, y, o) => { const u = x / w, v = y / h, n = nz(u * 1 + o1, v * 0.5) * 0.62 + nz(u * 3, v * 1.1 + o1) * 0.38, e = Math.sin(v * Math.PI); o[0] = col[0]; o[1] = col[1]; o[2] = col[2]; o[3] = 255 * clamp((n - 0.36) * 2.1, 0, 1) * Math.pow(e, 1.3) * dens; });
  };
  K.puff = function (seed) { const s = 96, o1 = seed * 0.21; return pixels(s, s, (x, y, o) => { const u = x / s - 0.5, v = y / s - 0.5, d = Math.hypot(u, v) * 2, n = nz(u * 0.5 + o1, v * 0.5); o[0] = o[1] = o[2] = 255; o[3] = 255 * clamp((1 - d) * 1.5 - (1 - n) * 0.85, 0, 1); }); };
  /* the same picture in one flat colour */
  K.dye = function (c, col, a) { const o = cv(c.width, c.height), g = o.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = css(col, a == null ? 1 : a); g.fillRect(0, 0, o.width, o.height); return o; };
  K.glowDot = function (col, s) { s = s || 64; const c = cv(s, s), g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, css(col, 1)); gr.addColorStop(0.18, css(col, 0.62)); gr.addColorStop(0.45, css(col, 0.2)); gr.addColorStop(1, css(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, s, s); return c; };
  K.vignette = function (W, H, col, a) { const c = cv(W / 4, H / 4), g = c.getContext('2d'), w = c.width, h = c.height; const gr = g.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.42, w / 2, h * 0.5, Math.hypot(w, h) * 0.6); gr.addColorStop(0, css(col, 0)); gr.addColorStop(0.6, css(col, a * 0.42)); gr.addColorStop(1, css(col, a)); g.fillStyle = gr; g.fillRect(0, 0, w, h); return c; };
})();

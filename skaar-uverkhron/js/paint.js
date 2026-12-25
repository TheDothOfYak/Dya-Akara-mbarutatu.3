// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/paint.js
   The painter's box: tileable noise, skies with deep lit clouds,
   whole landscapes seen from the ground (a real height map with
   light, cast shadows and air), trees and rocks made of many
   small strokes, the worlds hanging in the sky, and the light
   that falls on every creature and building.

   Everything here only draws. It never touches the game's own
   dice, so games on two devices stay the same.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, A = SU.art, TAU = Math.PI * 2;
  const P = SU.paint = {};
  const clamp = SU.clamp, lerp = SU.lerp;
  const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  P.sst = sst;
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  P.rgb = rgb;
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  P.mix3 = mix3;
  /* people who ask for less motion get no shaking, flashing or drifting */
  const mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
  P.calm = () => !!(mq && mq.matches);

  /* ======================= noise that repeats without a seam ======================= */
  const NB = 9, NS = 1 << NB, NM = NS - 1;     /* 512 × 512 */
  const tex = {};
  function perlinTile(seed, cells, oct, ridged) {
    const out = new Float32Array(NS * NS), R = SU.makeRng(seed);
    const g = new Float32Array(256 * 2); for (let i = 0; i < 256; i++) { const a = R.next() * TAU; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
    const pm = new Uint8Array(512); for (let i = 0; i < 256; i++) pm[i] = i; for (let i = 255; i > 0; i--) { const j = R.int(0, i), t = pm[i]; pm[i] = pm[j]; pm[j] = t; } for (let i = 0; i < 256; i++) pm[i + 256] = pm[i];
    let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) {
      const c = cells << o, f = c / NS;
      for (let y = 0; y < NS; y++) { const fy = y * f, y0 = Math.floor(fy), dy = fy - y0, y1 = (y0 + 1) % c, v = dy * dy * dy * (dy * (dy * 6 - 15) + 10);
        for (let x = 0; x < NS; x++) { const fx = x * f, x0 = Math.floor(fx), dx = fx - x0, x1 = (x0 + 1) % c, u = dx * dx * dx * (dx * (dx * 6 - 15) + 10);
          const h = (a, b, ex, ey) => { const k = pm[(pm[(a + o * 17) & 255] + b) & 255] * 2; return g[k] * ex + g[k + 1] * ey; };
          const n0 = h(x0, y0, dx, dy), n1 = h(x1, y0, dx - 1, dy), n2 = h(x0, y1, dx, dy - 1), n3 = h(x1, y1, dx - 1, dy - 1);
          let n = (n0 + (n1 - n0) * u) + ((n2 + (n3 - n2) * u) - (n0 + (n1 - n0) * u)) * v; n *= 1.5;
          if (ridged) { n = 1 - Math.abs(n) * 1.7; n = n * n; }
          out[y * NS + x] += n * amp; } }
      tot += amp; amp *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }
  /* 'fbm' soft (about -0.6…0.6), 'ridge' sharp crests (0…1), 'fine' small speckle */
  P.noise = function (k) { return tex[k] || (tex[k] = k === 'ridge' ? perlinTile(9091, 4, 6, true) : k === 'fine' ? perlinTile(777, 32, 3, false) : k === 'fbm2' ? perlinTile(5150, 4, 6, false) : perlinTile(4242, 4, 6, false)); };
  /* smooth reading at any point, in cells of the texture */
  function samp(t, x, y) { const xf = Math.floor(x), yf = Math.floor(y), dx = x - xf, dy = y - yf, x0 = xf & NM, x1 = (xf + 1) & NM, y0 = (yf & NM) << NB, y1 = ((yf + 1) & NM) << NB;
    const a = t[y0 + x0], b = t[y0 + x1], c = t[y1 + x0], d = t[y1 + x1]; const p = a + (b - a) * dx; return p + (c + (d - c) * dx - p) * dy; }
  P.samp = samp; P.NS = NS;

  /* ======================= skies =======================
     o: { top, mid, low, sun:[x,y] in 0…1, sunCol, cloudLit, cloudDark, cover, stars, seed } */
  P.sky = function (W, H, o) {
    const c = A.canvas(W, H), g = c.getContext('2d'), img = g.createImageData(c.width, c.height), d = img.data, w = c.width, h = c.height;
    const top = rgb(o.top), mid = rgb(o.mid), low = rgb(o.low), sc = rgb(o.sunCol || '#ffe0a8'), sx = (o.sun ? o.sun[0] : 0.5) * w, sy = (o.sun ? o.sun[1] : 0.9) * h, F = P.noise('fine');
    for (let y = 0; y < h; y++) { const v = y / h, base = v < 0.55 ? mix3(top, mid, sst(0, 0.55, v)) : mix3(mid, low, sst(0.55, 1, v));
      for (let x = 0; x < w; x++) { const q = (y * w + x) * 4, dd = Math.hypot((x - sx) / h, (y - sy) / h);
        const gl = Math.exp(-dd * 2.2) * (o.glow == null ? 0.75 : o.glow) + Math.exp(-dd * 9) * 0.5, n = F[((y & NM) << NB) + (x & NM)] * 3;
        d[q] = base[0] + (sc[0] - base[0]) * Math.min(1, gl) + n; d[q + 1] = base[1] + (sc[1] - base[1]) * Math.min(1, gl) + n; d[q + 2] = base[2] + (sc[2] - base[2]) * Math.min(1, gl) + n; d[q + 3] = 255; } }
    g.putImageData(img, 0, 0);
    if (o.stars) { const R = SU.makeRng(o.seed || 7);
      for (let i = 0; i < o.stars; i++) { const x = R.next() * w, y = Math.pow(R.next(), 1.5) * h * 0.85, a = (1 - y / h) * R.range(0.25, 1), r = Math.pow(R.next(), 5) * 1.5 + 0.35;
        g.fillStyle = R.chance(0.15) ? 'rgba(255,220,180,' + a + ')' : R.chance(0.2) ? 'rgba(180,200,255,' + a + ')' : 'rgba(255,255,255,' + a + ')'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      /* a river of far stars across the sky */
      const N = P.noise('fbm'), id = g.getImageData(0, 0, w, h), q = id.data, rv = o.river || [0.62, 0.5, 0.9];
      for (let y = 0; y < h * 0.9; y++) for (let x = 0; x < w; x++) { const u = x / h, vv = y / h, l = vv - (0.78 - u * 0.38), band = Math.exp(-l * l * 26); if (band < 0.02) continue;
        const n = samp(N, u * 170, vv * 170), n2 = samp(N, u * 520 + 40, vv * 520), k = band * clamp(0.45 + n * 1.4 + n2 * 0.5, 0, 1) * (1 - vv / 0.9) * 0.62, i = (y * w + x) * 4;
        q[i] = Math.min(255, q[i] + 175 * k * rv[0]); q[i + 1] = Math.min(255, q[i + 1] + 175 * k * rv[1]); q[i + 2] = Math.min(255, q[i + 2] + 175 * k * rv[2]); }
      g.putImageData(id, 0, 0); }
    return c;
  };
  /* a band of deep clouds, W wide and repeating sideways without a seam. The light comes from o.sun (0…1 across, 0…1 down).
     o: { lit, dark, rim, cover (0…1), base (where the clouds sit, 0…1), size, seed } */
  P.clouds = function (W, H, o) {
    const w = Math.ceil(W), h = Math.ceil(H), c = A.canvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const N = P.noise('fbm'), N2 = P.noise('fbm2'), lit = rgb(o.lit), dark = rgb(o.dark), rim = rgb(o.rim || o.lit), cover = o.cover == null ? 0.5 : o.cover;
    const reps = o.reps || 1, ku = NS * reps / w, kv = ku * (o.squash || 2.1), sd = o.seed || 0, sx = o.sun ? o.sun[0] : 0.5, sy = o.sun ? o.sun[1] : 0.8;
    const den = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { const v = y / h, prof = o.flat ? 1 : sst(0, 0.35, v) * sst(1, 0.72, v);
      for (let x = 0; x < w; x++) { const u = x * ku, vv = y * kv + sd * 97;
        const wa = samp(N2, u + 31, vv * 0.5) * 34, big = samp(N, u + wa, vv + wa * 0.6), det = samp(N2, u * 3 + 11, vv * 3) * 0.32 + samp(N, u * 7, vv * 7 + 9) * 0.13;
        den[y * w + x] = clamp((big + det + (cover - 0.5) * 0.9) * 3.1 * prof + (prof - 1) * 0.6, 0, 1.6); } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = den[i]; if (a <= 0.01) continue;
      let lx = Math.sin((sx - x / w) * TAU) / TAU * 1.6, ly = (sy - y / h) * h / w * 1.6; const L = Math.hypot(lx, ly) || 1; lx /= L; ly /= L;
      let occ = 0; for (let s = 1; s <= 5; s++) { const xx = ((x + lx * s * s * 1.5 * (h / 260)) % w + w) % w | 0, yy = clamp(y + ly * s * s * 1.5 * (h / 260), 0, h - 1) | 0; occ += den[yy * w + xx]; }
      const li = Math.exp(-occ * 0.42), edge = clamp(1 - a * 1.15, 0, 1), near = Math.exp(-L * 2.4), q = i * 4;
      const k = clamp(li * 1.15, 0, 1), rr = edge * (0.25 + near * 0.9) * li * 1.3;
      d[q] = Math.min(255, dark[0] + (lit[0] - dark[0]) * k + rim[0] * rr * 0.5); d[q + 1] = Math.min(255, dark[1] + (lit[1] - dark[1]) * k + rim[1] * rr * 0.5); d[q + 2] = Math.min(255, dark[2] + (lit[2] - dark[2]) * k + rim[2] * rr * 0.5);
      d[q + 3] = 255 * sst(0.02, 0.75, a) * (o.alpha == null ? 0.95 : o.alpha); }
    g.putImageData(img, 0, 0); return c;
  };
  /* draw a repeating band drifting sideways */
  P.drift = function (g, band, x, y, w, h, off) { const o = ((off % w) + w) % w; g.drawImage(band, x + o - w, y, w, h); g.drawImage(band, x + o, y, w, h); };

  /* ======================= a landscape, seen from the ground =======================
     A height map is lit once (slopes, long cast shadows), then looked across: near land covers far land,
     and the further away it is the more of the air's colour it takes.
     o: { hills, sharp, water, snow, tree, cols:{low, high, rock, snow, wood, water}, haze, hazeNear, sun:[x,y,z], view:{x,y,h,pitch,far}, amb } */
  const landCache = {};
  P.landMap = function (o) {
    const key = JSON.stringify(o); if (landCache[key]) return landCache[key];
    const R1 = P.noise('ridge'), N = P.noise('fbm'), N2 = P.noise('fbm2'), F = P.noise('fine');
    const H = new Float32Array(NS * NS), C = new Uint8ClampedArray(NS * NS * 4), sd = o.seed || 0;
    const wl = o.water == null ? -1 : o.water;
    for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const i = (y << NB) + x, X = x + sd * 61, Y = y + sd * 113;
      const base = samp(N, X, Y) * 0.5 + 0.5, wx = samp(N2, X, Y) * 24, rid = samp(R1, X + wx, Y + wx);
      let h = base * (o.hills == null ? 0.5 : o.hills) + Math.pow(clamp(rid * (0.35 + base), 0, 1.4), 1.5) * (o.sharp == null ? 0.7 : o.sharp);
      if (o.mesa) { const st = 5, q = h * st, f = q - Math.floor(q); h = lerp(h, (Math.floor(q) + sst(0.55, 0.9, f)) / st, o.mesa); }
      H[i] = Math.max(h, wl); }
    /* trees stand up from the land where it is low and gentle */
    const wood = new Float32Array(NS * NS);
    if (o.tree) for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const i = (y << NB) + x, sl = Math.abs(H[i] - H[(y << NB) + ((x + 2) & NM)]) + Math.abs(H[i] - H[(((y + 2) & NM) << NB) + x]);
      if (H[i] <= wl + 0.01) continue; const k = sst(0.02, 0.16, samp(N2, x * 2 + 7, y * 2) + (o.tree - 0.5) * 0.9) * sst(0.13, 0.05, sl) * sst(o.treeTop || 0.72, (o.treeTop || 0.72) - 0.16, H[i]); wood[i] = k; }
    const S_ = o.sun || [-0.6, 0.45, 0.5], sl = Math.hypot(S_[0], S_[2]) || 1, sxx = S_[0] / sl, syy = S_[2] / sl, rise = S_[1] / sl * 0.011 * (o.tall || 1), K = o.cols, ht = 90 * (o.tall || 1);
    const low = rgb(K.low), high = rgb(K.high), rock = rgb(K.rock), snow = rgb(K.snow || '#f4f0ea'), wd = rgb(K.wood || '#2e4426'), wat = rgb(K.water || '#3a5a70'), warm = rgb(K.sun || '#ffe2b0'), cool = rgb(K.shade || '#2c3458');
    const WH = new Float32Array(NS * NS); for (let i = 0; i < WH.length; i++) WH[i] = H[i] + wood[i] * (0.016 + Math.max(0, F[i]) * 0.02) ;
    for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const i = (y << NB) + x, h = WH[i];
      const nx = (WH[(y << NB) + ((x - 1) & NM)] - WH[(y << NB) + ((x + 1) & NM)]) * ht * 0.5, ny = (WH[(((y - 1) & NM) << NB) + x] - WH[(((y + 1) & NM) << NB) + x]) * ht * 0.5, L = Math.hypot(nx, ny, 1);
      let dif = clamp((nx * S_[0] + ny * S_[2] + S_[1]) / L / Math.hypot(S_[0], S_[1], S_[2]), 0, 1);
      let sh = 1, hh = h; for (let s = 1; s < 34; s++) { const st = s < 12 ? s : 12 + (s - 12) * 2; hh = h + rise * st; const q = WH[(((y + Math.round(syy * st)) & NM) << NB) + ((x + Math.round(sxx * st)) & NM)]; if (q > hh) { sh = Math.min(sh, clamp(1 - (q - hh) * 26, 0, 1)); if (!sh) break; } }
      dif *= sh;
      const slope = clamp(Math.hypot(nx, ny) * 0.9, 0, 2), v = samp(N, x * 5, y * 5) * 0.5 + F[i] * 0.45;
      let col = mix3(low, high, clamp(h * 1.25 + v * 0.7, 0, 1)); col = mix3(col, rock, sst(0.45, 1.05, slope + v * 0.4));
      if (o.snow != null) col = mix3(col, snow, sst(o.snow - 0.08, o.snow + 0.08, h + v * 0.16 - slope * 0.12));
      if (wood[i] > 0) col = mix3(col, [wd[0] * (0.75 + F[i] * 0.9), wd[1] * (0.75 + F[i] * 0.9), wd[2] * (0.75 + F[i] * 0.9)], wood[i] * 0.92);
      if (H[i] <= wl + 0.0005) { col = wat; dif = 0.7 * sh + 0.1; }
      const amb = o.amb == null ? 0.42 : o.amb, q = i * 4;
      C[q] = col[0] * (amb * (0.5 + cool[0] / 190) + dif * warm[0] / 190); C[q + 1] = col[1] * (amb * (0.5 + cool[1] / 190) + dif * warm[1] / 190); C[q + 2] = col[2] * (amb * (0.5 + cool[2] / 190) + dif * warm[2] / 190); C[q + 3] = H[i] <= wl + 0.0005 ? 1 : 255; }
    return (landCache[key] = { H: WH, C });
  };
  /* look across it. Returns a canvas with a clear sky (alpha 0) above the land. sky(x,y) colours the water's gleam. */
  P.landscape = function (W, H, o) {
    const w = Math.ceil(W), h = Math.ceil(H), c = A.canvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data, M = P.landMap(o.land), HM = M.H, C = M.C;
    const v = o.view || {}, px = v.x || 60, py = v.y || 60, eye = v.h || 1.1, hor = (v.horizon == null ? 0.42 : v.horizon) * h, far = v.far || 460, tall = v.tall || 58, foc = w / 2 / ((v.fov || 0.62) * 0.62 * w / h), ang = v.ang || 0, fov = v.fov || 0.62;
    const hz = rgb(o.haze || '#c0a8b0'), hz2 = rgb(o.hazeLow || o.haze || '#c0a8b0'), sunX = o.sunX == null ? -1 : o.sunX * w, sunC = rgb(o.sunCol || '#ffe0a8'), dens = o.air == null ? 1 : o.air, F = P.noise('fine');
    const refl = rgb(o.gleam || '#e8c8b0'), ca = Math.cos(ang), sa = Math.sin(ang), ybuf = new Int32Array(w).fill(h);
    let dz = v.step || 0.35, z = v.near || 6;
    while (z < far) {
      const half = z * fov * w / h * 0.62, k = clamp(1 - Math.exp(-(z / far) * (z / far) * 1.1 * dens - z / far * 1.5 * dens), 0, 0.97);
      const lx = px + ca * z + sa * half, ly = py + sa * z - ca * half, rx = px + ca * z - sa * half, ry = py + sa * z + ca * half, sxr = (rx - lx) / w, syr = (ry - ly) / w;
      let X = lx, Y = ly;
      for (let x = 0; x < w; x++, X += sxr, Y += syr) {
        const hh = samp(HM, X, Y) + (z < 150 ? samp(F, X * 5, Y * 5) * 0.03 * (1 - z / 150) : 0), sy = Math.round(hor + (eye - hh) * tall * foc / z);
        const yb = ybuf[x]; if (sy >= yb) continue;
        const q = ((Math.floor(Y) & NM) << NB) + (Math.floor(X) & NM), q4 = q * 4;
        /* colours read smoothly, so near land is not made of squares */
        const xf = X - Math.floor(X), yf = Y - Math.floor(Y), q1 = (((Math.floor(Y)) & NM) << NB) + ((Math.floor(X) + 1) & NM), q2 = (((Math.floor(Y) + 1) & NM) << NB) + (Math.floor(X) & NM), q3 = (((Math.floor(Y) + 1) & NM) << NB) + ((Math.floor(X) + 1) & NM);
        const wa = (1 - xf) * (1 - yf), wb = xf * (1 - yf), wc = (1 - xf) * yf, wd = xf * yf;
        let r = C[q4] * wa + C[q1 * 4] * wb + C[q2 * 4] * wc + C[q3 * 4] * wd, gg = C[q4 + 1] * wa + C[q1 * 4 + 1] * wb + C[q2 * 4 + 1] * wc + C[q3 * 4 + 1] * wd, b = C[q4 + 2] * wa + C[q1 * 4 + 2] * wb + C[q2 * 4 + 2] * wc + C[q3 * 4 + 2] * wd;
        const isW = C[q4 + 3] === 1;
        if (!isW) { const nn = 1 + samp(F, X * 9, Y * 9) * 0.5 * clamp(1 - z / 160, 0, 1); r *= nn; gg *= nn; b *= nn; }
        else { const gl = clamp(0.4 + samp(F, X * 2, Y * 9) * 1.1 + (sunX >= 0 ? Math.exp(-Math.abs(x - sunX) / w * 9) * 0.8 : 0), 0, 1); r += (refl[0] - r) * gl * 0.75; gg += (refl[1] - gg) * gl * 0.75; b += (refl[2] - b) * gl * 0.75; }
        const sn = sunX >= 0 ? Math.exp(-Math.abs(x - sunX) / w * 3.2) * 0.55 : 0, y0 = Math.max(0, sy);
        for (let y = y0; y < yb; y++) { const hv = clamp((y - hor) / h * 2 + 0.5, 0, 1), i = (y * w + x) * 4;
          const hr = hz[0] + (hz2[0] - hz[0]) * hv, hg = hz[1] + (hz2[1] - hz[1]) * hv, hb = hz[2] + (hz2[2] - hz[2]) * hv;
          const fr = hr + (sunC[0] - hr) * sn, fg = hg + (sunC[1] - hg) * sn, fb = hb + (sunC[2] - hb) * sn;
          d[i] = r + (fr - r) * k; d[i + 1] = gg + (fg - gg) * k; d[i + 2] = b + (fb - b) * k; d[i + 3] = 255; }
        ybuf[x] = y0;
      }
      dz *= 1.0075; z += dz;
    }
    /* soften the skyline by one pixel */
    for (let x = 0; x < w; x++) { const y = ybuf[x]; if (y > 0 && y < h) { const i = ((y - 1) * w + x) * 4, j = (y * w + x) * 4; if (!d[i + 3]) { d[i] = d[j]; d[i + 1] = d[j + 1]; d[i + 2] = d[j + 2]; d[i + 3] = 120; } } }
    g.putImageData(img, 0, 0); return c;
  };

  /* ======================= the light on things =======================
     lit(draw, w, h, o): draws something on its own sheet, then lets one warm light from the upper left fall
     on it: a bright edge where it faces the light, deep cool shade away from it. Sheets are reused. */
  const sheets = [];
  function sheet(i, w, h) { let c = sheets[i]; if (!c) c = sheets[i] = A.canvas(w, h); if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); return g; }
  P.light = function (dst, src, w, h, o) {
    o = o || {}; const k = o.edge || Math.max(1, Math.min(w, h) * 0.022), warm = o.warm || 'rgba(255,232,186,0.62)', cool = o.cool || 'rgba(20,14,46,0.55)', lx = o.lx == null ? 1 : o.lx;
    const out = dst; dst = sheet(1, w, h); dst.drawImage(src, 0, 0, w, h, 0, 0, w, h);
    const e = sheet(0, w, h);
    /* away from the light: the lower right, in two soft steps */
    for (let s = 2; s >= 1; s--) {
      e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, w, h); e.drawImage(src, 0, 0, w, h, 0, 0, w, h); e.globalCompositeOperation = 'destination-out'; e.drawImage(src, 0, 0, w, h, -k * s * 2.4 * lx, -k * s * 2.2, w, h);
      e.globalCompositeOperation = 'source-in'; e.fillStyle = cool; e.fillRect(0, 0, w, h); dst.globalAlpha = 0.62; dst.drawImage(e.canvas, 0, 0, w, h, 0, 0, w, h); }
    /* the lit edge */
    e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, w, h); e.drawImage(src, 0, 0, w, h, 0, 0, w, h); e.globalCompositeOperation = 'destination-out'; e.drawImage(src, 0, 0, w, h, k * lx, k * 1.1, w, h);
    e.globalCompositeOperation = 'source-in'; e.fillStyle = warm; e.fillRect(0, 0, w, h);
    dst.globalCompositeOperation = 'source-atop'; dst.globalAlpha = 0.7; dst.drawImage(e.canvas, 0, 0, w, h, 0, 0, w, h);
    dst.globalCompositeOperation = 'source-over'; dst.globalAlpha = 1;
    /* the whole form turns from light to shade */
    dst.globalCompositeOperation = 'source-atop'; const gr = dst.createLinearGradient(lx > 0 ? 0 : w, 0, lx > 0 ? w * 0.75 : w * 0.25, h);
    gr.addColorStop(0, 'rgba(255,236,196,0.2)'); gr.addColorStop(0.45, 'rgba(255,236,196,0)'); gr.addColorStop(1, 'rgba(18,10,40,0.34)'); dst.fillStyle = gr; dst.fillRect(0, 0, w, h);
    if (o.rough) P.rough(dst, 0, 0, w, h, o.rough, 0.5);
    if (o.tint) { dst.globalAlpha = o.tintA == null ? 0.3 : o.tintA; dst.fillStyle = o.tint; dst.fillRect(0, 0, w, h); dst.globalAlpha = 1; }
    dst.globalCompositeOperation = 'source-over'; if (o.clear) out.clearRect(0, 0, w, h); out.drawImage(dst.canvas, 0, 0, w, h, 0, 0, w, h);
  };

  /* ======================= worlds in the sky =======================
     o: { sea, land, land2, ice, cloud, air, lx, ly (where the light comes from), seed } */
  P.world = function (R, o) {
    const pad = Math.ceil(R * 0.16), w = Math.ceil(R * 2 + pad * 2), c = A.canvas(w, w), g = c.getContext('2d'), im = g.createImageData(w, w), d = im.data;
    const N = P.noise('fbm'), N2 = P.noise('fbm2'), F = P.noise('fine'), sea = rgb(o.sea), la = rgb(o.land), lb = rgb(o.land2), ice = rgb(o.ice || '#f4f4ff'), cl = rgb(o.cloud || '#ffffff'), air = rgb(o.air || '#a8c8ff');
    const L = Math.hypot(o.lx, o.ly, o.lz == null ? 0.35 : o.lz), lx = o.lx / L, ly = o.ly / L, lz = (o.lz == null ? 0.35 : o.lz) / L, soft = o.soft || 0.18, sd = o.seed || 0, ro = o.tilt || 0.4, cr = Math.cos(ro), sr = Math.sin(ro);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const X = (x + 0.5 - w / 2) / R, Y = (y + 0.5 - w / 2) / R, rr = X * X + Y * Y, q = (y * w + x) * 4;
      if (rr > 1) { const e = Math.sqrt(rr) - 1, li = clamp((X * lx + Y * ly) * 0.8 + 0.35, 0, 1), a = Math.exp(-e * 26) * li * 0.6; if (a < 0.01) continue; d[q] = air[0]; d[q + 1] = air[1]; d[q + 2] = air[2]; d[q + 3] = a * 255; continue; }
      const Z = Math.sqrt(1 - rr), xr = X * cr + Y * sr, yr = -X * sr + Y * cr, u = Math.atan2(xr, Z) * 60 + sd * 91, v = Math.asin(clamp(yr, -1, 1)) * 72 + 300;
      const n = samp(N, u, v) + samp(N2, u * 3, v * 3) * 0.35, k = sst(-0.02, 0.06, n + (o.wet || 0)), sp = samp(F, u * 3, v * 3);
      let col = mix3(sea, mix3(la, lb, clamp(0.5 + samp(N2, u * 1.7, v * 1.7) * 1.6, 0, 1)), k); col = mix3(col, ice, sst(o.cap || 0.78, (o.cap || 0.78) + 0.1, Math.abs(yr) + n * 0.25));
      const cv = sst(0.02, 0.3, samp(N2, u * 1.3 + 90 + samp(N, v * 2, u * 2) * 30, v * 2.2) + (o.clouds || 0)); col = mix3(col, cl, cv * 0.85);
      const bump = (samp(N2, u * 3, v * 3) - samp(N2, u * 3 + 2, v * 3 + 2)) * 1.6 * k; let li = (X * lx + Y * ly + Z * lz); li = sst(-soft, 0.75, li + bump * sst(-0.1, 0.4, li)); li = (o.night == null ? 0.05 : o.night) + li * 1.08;
      const f = Math.pow(1 - Z, 2.4) * clamp(X * lx + Y * ly + 0.4, 0, 1), aa = clamp((1 - Math.sqrt(rr)) * R, 0, 1), m = 0.95 + sp * 0.2;
      d[q] = Math.min(255, col[0] * li * m + air[0] * f * 0.8); d[q + 1] = Math.min(255, col[1] * li * m + air[1] * f * 0.8); d[q + 2] = Math.min(255, col[2] * li * m + air[2] * f * 0.8); d[q + 3] = 255 * aa * (o.ghost == null ? 1 : lerp(o.ghost, 1, sst(0.02, 0.3, li))); }
    g.putImageData(im, 0, 0); c.R = R; c.mid = w / 2; return c;
  };
  P.WORLDS = {
    velki: { sea: '#6a4a5a', land: '#c08a5a', land2: '#7a5a4a', cloud: '#ffe8d0', air: '#ffc890', clouds: -0.05, wet: 0.12, seed: 1 },
    xikia: { sea: '#3a6aa0', land: '#c8dcec', land2: '#8aa8c8', cloud: '#ffffff', air: '#b0dcff', clouds: 0.05, wet: 0.02, cap: 0.55, seed: 9 },
    leotik: { sea: '#2a6a7a', land: '#5a8a42', land2: '#8a9a52', cloud: '#fdfbea', air: '#b8f0d0', clouds: 0.02, wet: 0.04, seed: 5 },
    kalo: { sea: '#6a6470', land: '#a8a0a4', land2: '#847c88', cloud: '#a8a0a4', air: '#d8d0ff', clouds: -1, wet: 0.1, cap: 2, seed: 13 },
  };

  /* ======================= solid little things, lit pixel by pixel =======================
     fn(u, v) with u, v in -1…1 returns nothing (empty) or [height, r, g, b]. */
  P.relief = function (w, h, fn, o) {
    o = o || {}; w = Math.ceil(w); h = Math.ceil(h); const c = A.canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, H = new Float32Array(w * h).fill(-1), C = new Float32Array(w * h * 3), F = P.noise('fine');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = fn((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1); if (!r) continue; const i = y * w + x; H[i] = r[0]; C[i * 3] = r[1]; C[i * 3 + 1] = r[2]; C[i * 3 + 2] = r[3]; }
    const l = o.light || [-0.62, -0.55, 0.56], bump = (o.bump || 0.5) * Math.min(w, h), warm = o.warm || [1.12, 1.03, 0.88], cool = o.cool || [0.36, 0.36, 0.5];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (H[i] < 0) continue; const at = (a, b) => { const q = a < 0 || b < 0 || a >= w || b >= h ? -1 : H[b * w + a]; return q < 0 ? Math.max(0, H[i] - 0.12) : q; };
      const nx = (at(x - 1, y) - at(x + 1, y)) * bump * 0.5, ny = (at(x, y - 1) - at(x, y + 1)) * bump * 0.5, L = Math.hypot(nx, ny, 1); let li = clamp((nx * l[0] + ny * l[1] + l[2]) / L, 0, 1);
      /* a shadow falls from higher parts */
      for (let s = 1; s < 9; s++) { const q = at(Math.round(x + l[0] * s * 1.6), Math.round(y + l[1] * s * 1.6)); if (q > H[i] + s * 0.028 + 0.03) { li *= 0.55; break; } }
      const v = y / h, ao = 0.8 + 0.2 * sst(1, 0.6, v), n = 1 + F[((y & NM) << NB) + (x & NM)] * (o.grain == null ? 0.35 : o.grain), q = i * 4; let e = 0; if (at(x - 1, y) === Math.max(0, H[i] - 0.12)) e++;
      d[q] = C[i * 3] * (cool[0] + li * warm[0]) * n * ao; d[q + 1] = C[i * 3 + 1] * (cool[1] + li * warm[1]) * n * ao; d[q + 2] = C[i * 3 + 2] * (cool[2] + li * warm[2]) * n * ao;
      const op = (a, b) => a >= 0 && b >= 0 && a < w && b < h && H[b * w + a] >= 0 ? 1 : 0; const k = op(x - 1, y) + op(x + 1, y) + op(x, y - 1) + op(x, y + 1); d[q + 3] = 255 * (k === 4 ? 1 : 0.3 + k * 0.15); }
    g.putImageData(im, 0, 0); return c;
  };
  /* a rock or a heap of them: broken faces, moss on top, dark at the foot */
  P.rock = function (w, h, o) {
    o = o || {}; const R = SU.makeRng(o.seed || 1), n = o.n || 3, N = P.noise('ridge'), N2 = P.noise('fbm2'), col = rgb(o.col || '#8a8078'), moss = o.moss ? rgb(o.moss) : null, snow = o.snow ? rgb(o.snow) : null, sd = R.int(0, 400), bs = [];
    for (let i = 0; i < n; i++) { const s = i ? R.range(0.3, 0.62) : R.range(0.66, 0.8); bs.push({ x: i ? R.range(-0.62, 0.62) : R.range(-0.12, 0.12), y: 1 - s * (i ? 0.7 : 1), r: s * 1.12, sq: R.range(0.8, 1.15), z: s, c: Array.from({ length: 7 }, () => [R.range(0, TAU), R.range(0.72, 1)]) }); }
    return P.relief(w, h, (u, v) => { let best = null;
      for (const b of bs) { const x = (u - b.x) / b.r * b.sq, y = (v - b.y) / b.r / (o.tall || 1); if (v > 0.93 - x * x * 0.1) continue; let q = Math.hypot(x, y); for (const [a, rr] of b.c) q = Math.max(q, (x * Math.cos(a) + y * Math.sin(a)) / rr); if (q > 1) continue;
        const z = Math.sqrt(1 - q * q) * 0.9 * b.z + v * 0.12; if (!best || z > best) best = z; }
      if (best == null) return null; const k = samp(N, u * 46 + sd, v * 46 + sd) * 0.13 + samp(N2, u * 120 + sd, v * 120) * 0.05, z = best + k, m = 0.82 + samp(N2, u * 60 + sd, v * 60) * 0.7;
      let c = [col[0] * m, col[1] * m, col[2] * m]; if (moss) c = mix3(c, moss, sst(0.0, 0.22, samp(N2, u * 40, v * 40 + sd) + (-v) * 0.35 + (o.mossy || 0))); if (snow) c = mix3(c, snow, sst(0.1, 0.3, -v * 0.8 + samp(N2, u * 40, v * 40 + sd) + (o.snowy || 0)));
      return [z, c[0], c[1], c[2]]; }, { bump: 0.62 * (h / Math.min(w, h)), warm: o.warm, cool: o.cool, light: o.light });
  };

  /* ======================= trees made of many leaves =======================
     kinds: 'leaf' (broad), 'pine', 'snow' pine, 'red', 'dead', 'fan' (warm lands), 'bush' */
  P.TREES = {
    leaf: { d: '#16281a', m: '#3e6a30', l: '#a8c85a', hi: '#f0f0a0', bark: '#4a3828' }, deep: { d: '#0e1e1c', m: '#2c5444', l: '#6aa870', hi: '#d0f0b0', bark: '#3a3030' },
    pine: { d: '#0c1a1a', m: '#26483a', l: '#6a9460', hi: '#d8e8a0', bark: '#3e2e24' }, snow: { d: '#16243a', m: '#3e5a66', l: '#c4d8e8', hi: '#ffffff', bark: '#463a3a' },
    red: { d: '#2a1018', m: '#7a3428', l: '#e08a3e', hi: '#ffe08a', bark: '#3c2a28' }, fan: { d: '#1c2414', m: '#5a6a2c', l: '#b8b45a', hi: '#fff0a0', bark: '#6a4c34' }, glow: { d: '#101834', m: '#2c4a78', l: '#64a8c8', hi: '#c8fff8', bark: '#2e2a44' },
  };
  P.tree = function (g, x, y, h, o) {
    o = o || {}; const R = SU.makeRng(o.seed || 1), K = P.TREES[o.pal || 'leaf'], kind = o.kind || 'leaf', lx = o.lx == null ? -1 : o.lx, C = [K.d, K.m, K.l, K.hi].map(rgb), q = o.q || 1;
    const shadeOf = v => { v = clamp(v, 0, 1); const c = v < 0.4 ? mix3(C[0], C[1], v / 0.4) : v < 0.82 ? mix3(C[1], C[2], (v - 0.4) / 0.42) : mix3(C[2], C[3], (v - 0.82) / 0.18); return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; };
    const bark = (w0, top, lean) => { const b = rgb(K.bark), gr = g.createLinearGradient(x - w0, 0, x + w0, 0); const s = lx < 0 ? 1 : -1; gr.addColorStop(0, `rgb(${b.map(v => v * (s > 0 ? 1.7 : 0.45) | 0)})`); gr.addColorStop(0.5, `rgb(${b.map(v => v | 0)})`); gr.addColorStop(1, `rgb(${b.map(v => v * (s > 0 ? 0.45 : 1.7) | 0)})`); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - w0 * 1.7, y); g.quadraticCurveTo(x - w0 * 0.8, y - h * 0.08, x - w0 * 0.55 + lean * 0.5, y - top * 0.6); g.lineTo(x - w0 * 0.2 + lean, y - top); g.lineTo(x + w0 * 0.2 + lean, y - top); g.lineTo(x + w0 * 0.55 + lean * 0.5, y - top * 0.6); g.quadraticCurveTo(x + w0 * 0.8, y - h * 0.08, x + w0 * 1.8, y); g.quadraticCurveTo(x, y + w0 * 0.5, x - w0 * 1.7, y); g.fill(); };
    if (kind === 'dead') { const go = (px, py, a, l, w) => { if (w < 0.35 || l < 1.5) return; const ex = px + Math.cos(a) * l, ey = py + Math.sin(a) * l, b = rgb(K.bark), k = Math.cos(a - (lx < 0 ? 2.4 : 0.7)) * 0.35 + 0.9; g.strokeStyle = `rgb(${b.map(v => Math.min(255, v * k * 1.15) | 0)})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo((px + ex) / 2 + R.range(-l, l) * 0.12, (py + ey) / 2, ex, ey); g.stroke();
        const n = w > 1.2 ? R.int(2, 3) : R.int(1, 2); for (let i = 0; i < n; i++) go(ex, ey, a + R.range(-0.75, 0.75), l * R.range(0.55, 0.82), w * 0.62); }; go(x, y, -Math.PI / 2 + R.range(-0.12, 0.12), h * 0.32, h * 0.075); return; }
    if (kind === 'pine') { bark(h * 0.022, h * 0.5, 0); const n = Math.round(clamp(h * 0.24, 13, 34)); const wide = o.wide || R.range(0.2, 0.27);
      for (let i = 0; i < n; i++) { const f = i / (n - 1), yy = y - h * (0.1 + 0.9 * f) , w = h * wide * Math.pow(1 - f, 0.85) * R.range(0.82, 1.12) + h * 0.008, m = Math.max(7, Math.round(w * 1.15 * q));
        for (let j = 0; j < m; j++) { const s = (j + R.next()) / m * 2 - 1, dx = s * w, dy = Math.abs(s) * Math.abs(s) * w * 0.42, v = 0.42 + s * lx * 0.42 + R.range(-0.2, 0.2) - (1 - f) * 0.08; g.strokeStyle = shadeOf(v); g.lineWidth = Math.max(1.1, h * 0.014); g.lineCap = 'round'; g.beginPath(); g.moveTo(x + dx * 0.72, yy + dy * 0.6 - h * 0.012); g.quadraticCurveTo(x + dx * 0.95, yy + dy * 0.9, x + dx * 1.06, yy + dy + h * R.range(0.018, 0.045)); g.stroke(); } }
      return; }
    /* a broad crown: round masses, each of many leaves, dark ones first and the lit ones last */
    const bush = kind === 'bush', fan = kind === 'fan', lean = R.range(-0.06, 0.06) * h, masses = [], cw = h * (bush ? 0.62 : fan ? 0.5 : R.range(0.36, 0.44)), cy = bush ? y - h * 0.42 : y - h * (fan ? 0.8 : 0.64), ch = h * (bush ? 0.42 : fan ? 0.16 : 0.34);
    if (!bush) { bark(h * 0.04, h * 0.6, lean); const b = rgb(K.bark); g.strokeStyle = `rgb(${b.map(v => v * 0.7 | 0)})`; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { g.lineWidth = h * 0.02; g.beginPath(); g.moveTo(x + lean * 0.6, y - h * 0.4); g.quadraticCurveTo(x + lean + R.range(-0.1, 0.1) * h, y - h * 0.5, x + lean + (i / 4 - 0.5) * cw * 1.5, cy + R.range(-0.3, 0.2) * ch); g.stroke(); } }
    const n = bush ? 5 : fan ? 7 : 9; for (let i = 0; i < n; i++) { const a = i / n * TAU + R.range(-0.3, 0.3), r = i ? R.range(0.42, 0.86) : 0, z = i ? R.range(0.3, 0.52) : 0.62; masses.push([x + lean + Math.cos(a) * cw * r * 1.04, cy + Math.sin(a) * ch * r - (i ? 0 : ch * 0.25), cw * z, ch * z * 1.15]); }
    const lf = Math.max(0.8, o.leaf ? h * o.leaf : 0.35 + h * 0.0155);
    g.fillStyle = shadeOf(0.06); masses.forEach(m => { ell(g, m[0], m[1], m[2] * 0.92, m[3] * 0.92); g.fill(); });
    const dabs = []; masses.forEach(m => { const k = Math.round(clamp(m[2] * m[3] / (lf * lf) * 0.95 * q, 14, 260)); for (let i = 0; i < k; i++) { const a = R.next() * TAU, r = Math.sqrt(R.next()) * 1.08, u = Math.cos(a) * r, v = Math.sin(a) * r, px = m[0] + u * m[2], py = m[1] + v * m[3], gu = (px - x - lean) / cw, gv = (py - cy) / ch;
      dabs.push([px, py, 0.4 + (u * lx * 0.6 - v * 0.8) * 0.33 + (gu * lx * 0.6 - gv * 0.8) * 0.2 + R.range(-0.17, 0.17)]); } });
    dabs.sort((a, b) => a[2] - b[2]); for (const [px, py, v] of dabs) { g.fillStyle = shadeOf(v); g.beginPath(); g.ellipse(px, py, lf * R.range(0.8, 1.5), lf * R.range(0.5, 0.85), R.range(-0.9, 0.9), 0, TAU); g.fill(); }
  };
  const ell = A.ell;
  /* blades of grass along a line */
  P.grass = function (g, x0, x1, yAt, o) {
    const R = SU.makeRng(o.seed || 1), a = rgb(o.dark || '#1c2818'), b = rgb(o.light || '#a8b85a'); const n = Math.round((x1 - x0) * (o.dens || 0.5)); g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = R.range(x0, x1), y = yAt(x) + R.range(0, o.deep || 2), h = R.range(0.4, 1) * o.h, k = Math.pow(R.next(), 1.6), c = mix3(a, b, k), l = R.range(-0.5, 0.5) + (o.wind || 0.2); g.strokeStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.lineWidth = Math.max(0.6, h * 0.06); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + h * 0.08 * l, y - h * 0.6, x + h * 0.5 * l, y - h); g.stroke(); }
  };

  /* ======================= stone buildings ======================= */
  let grainC = null;
  P.grain = function () { if (grainC) return grainC; const F = P.noise('fine'), N = P.noise('fbm2'), c = A.canvas(256, 256), g = c.getContext('2d'), im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = F[((y * 2) << NB) + x * 2] * 1.1 + N[((y * 2) << NB) + x * 2] * 0.7, q = (y * 256 + x) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = v > 0 ? 255 : 0; im.data[q + 3] = Math.min(255, Math.abs(v) * 235); } g.putImageData(im, 0, 0); return (grainC = c); };
  /* rough up whatever is already painted on this sheet */
  P.rough = function (g, x, y, w, h, a, scale) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; const p = g.createPattern(P.grain(), 'repeat'); g.translate(x, y); if (scale) g.scale(scale, scale); g.fillStyle = p; g.fillRect(0, 0, w / (scale || 1), h / (scale || 1)); g.restore(); };
  /* a round tower: lit from one side, courses of stone, a pointed roof or battlements, small warm windows */
  P.tower = function (g, x, y, w, h, o) {
    const R = SU.makeRng(o.seed || 1), c = rgb(o.col || '#8a7a70'), lx = o.lx == null ? -1 : o.lx, k = o.k == null ? 1 : o.k, css = (m, q) => `rgb(${c.map((v, i) => Math.min(255, v * m * (q ? q[i] : 1)) | 0)})`, wl = o.win || '#ffc860';
    const body = (x0, y0, w0, h0) => { const gr = g.createLinearGradient(x0, 0, x0 + w0, 0), s = [[0, 0.78], [0.18, 1.35], [0.45, 0.9], [0.8, 0.42], [1, 0.52]]; s.forEach(([p, m]) => gr.addColorStop(lx < 0 ? p : 1 - p, css(m * k, m > 0.8 ? [1.1, 1, 0.86] : [0.9, 0.92, 1.16]))); g.fillStyle = gr; g.fillRect(x0, y0, w0, h0); };
    body(x - w / 2, y - h, w, h);
    g.save(); g.beginPath(); g.rect(x - w / 2, y - h, w, h); g.clip(); g.lineWidth = Math.max(0.5, w * 0.012); const ch = Math.max(3, w * 0.09); for (let r = 0, yy = y - h + ch; yy < y; yy += ch, r++) { g.strokeStyle = 'rgba(20,12,24,0.22)'; g.beginPath(); g.moveTo(x - w / 2, yy); g.quadraticCurveTo(x, yy + w * 0.05, x + w / 2, yy); g.stroke(); if (w > 14) for (let i = 0; i < 4; i++) { const q = x - w / 2 + w * (i + (r % 2) * 0.5 + R.next() * 0.3) / 4; g.beginPath(); g.moveTo(q, yy); g.lineTo(q, yy - ch); g.stroke(); if (R.chance(0.3)) { g.fillStyle = R.chance(0.5) ? 'rgba(255,230,190,0.1)' : 'rgba(10,6,20,0.14)'; g.fillRect(q, yy - ch, w * 0.22, ch); } } }
    g.restore(); const tw = w * 1.22, th = w * 0.24; body(x - tw / 2, y - h - th, tw, th); g.fillStyle = 'rgba(12,6,20,0.45)'; g.fillRect(x - w / 2, y - h, w, w * 0.07);
    if (o.roof) { const rc = rgb(o.roof), rh = w * (o.pitch || 1.5), rw = w * 0.74, ry = y - h - th; const gr = g.createLinearGradient(x - rw, 0, x + rw, 0); [[0, 0.7], [0.25, 1.5], [0.5, 0.85], [1, 0.3]].forEach(([p, m]) => gr.addColorStop(lx < 0 ? p : 1 - p, `rgb(${rc.map(v => Math.min(255, v * m * k) | 0)})`)); g.fillStyle = gr; g.beginPath(); g.moveTo(x - rw, ry + w * 0.04); g.quadraticCurveTo(x - rw * 0.36, ry - rh * 0.42, x, ry - rh); g.quadraticCurveTo(x + rw * 0.36, ry - rh * 0.42, x + rw, ry + w * 0.04); g.quadraticCurveTo(x, ry + w * 0.2, x - rw, ry + w * 0.04); g.fill();
      g.strokeStyle = 'rgba(10,6,16,0.22)'; for (let i = 1; i < 7; i++) { const f = i / 7, ww = rw * Math.pow(1 - f, 1.25); g.beginPath(); g.moveTo(x - ww, ry - rh * f + w * 0.05); g.quadraticCurveTo(x, ry - rh * f + w * 0.17 * (1 - f), x + ww, ry - rh * f + w * 0.05); g.stroke(); }
      if (o.spire !== false) { g.strokeStyle = '#d8b060'; g.lineWidth = Math.max(0.7, w * 0.03); g.beginPath(); g.moveTo(x, ry - rh + 1); g.lineTo(x, ry - rh - w * 0.28); g.stroke(); } }
    else { const n = 5, mw = tw / (n * 2 - 1); for (let i = 0; i < n; i++) { const mx = x - tw / 2 + i * mw * 2, m = lx < 0 ? 1.3 - i * 0.2 : 0.5 + i * 0.2; g.fillStyle = css(m * k); g.fillRect(mx, y - h - th - mw * 1.2, mw, mw * 1.3); } }
    if (o.windows !== 0) for (let i = 0, n = o.windows || Math.floor(h / w); i < n; i++) { const wx = x + R.range(-0.2, 0.26) * w, wy = y - h * (0.86 - i * 0.72 / Math.max(1, n)), ww = Math.max(1.4, w * 0.11); if (o.glow !== false) { const gg = g.createRadialGradient(wx, wy, 0, wx, wy, w * 0.5); gg.addColorStop(0, A.rgba(wl, 0.45)); gg.addColorStop(1, A.rgba(wl, 0)); g.fillStyle = gg; g.fillRect(wx - w * 0.5, wy - w * 0.5, w, w); } g.fillStyle = 'rgba(20,10,16,0.8)'; g.beginPath(); g.ellipse(wx, wy - ww * 0.7, ww * 0.8, ww * 1, 0, Math.PI, 0); g.rect(wx - ww * 0.8, wy - ww * 0.75, ww * 1.6, ww * 2); g.fill(); g.fillStyle = wl; g.beginPath(); g.ellipse(wx, wy - ww * 0.6, ww * 0.52, ww * 0.8, 0, Math.PI, 0); g.rect(wx - ww * 0.52, wy - ww * 0.65, ww * 1.04, ww * 1.7); g.fill(); }
  };
  P.wall = function (g, x, y, w, h, o) {
    const R = SU.makeRng(o.seed || 1), c = rgb(o.col || '#8a7a70'), k = o.k == null ? 1 : o.k, gr = g.createLinearGradient(0, y - h, 0, y); gr.addColorStop(0, `rgb(${[1.2, 1.08, 0.94].map((m, i) => Math.min(255, c[i] * m * k) | 0)})`); gr.addColorStop(1, `rgb(${[0.5, 0.48, 0.58].map((m, i) => c[i] * m * k | 0)})`); g.fillStyle = gr; g.fillRect(x, y - h, w, h);
    const ch = o.course || Math.max(3, h * 0.12); g.lineWidth = Math.max(0.5, ch * 0.12); for (let r = 0, yy = y - h + ch; yy < y; yy += ch, r++) { g.strokeStyle = 'rgba(18,10,24,0.26)'; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); for (let q = x + (r % 2) * ch * 1.1; q < x + w; q += ch * R.range(1.9, 2.5)) { g.beginPath(); g.moveTo(q, yy); g.lineTo(q, yy - ch); g.stroke(); if (R.chance(0.28)) { g.fillStyle = R.chance(0.5) ? 'rgba(255,226,180,0.12)' : 'rgba(10,6,24,0.16)'; g.fillRect(q, yy - ch, Math.min(ch * 2, x + w - q), ch); } g.strokeStyle = 'rgba(18,10,24,0.26)'; } }
    if (o.crenel !== false) { const m = o.merlon || ch * 1.5; for (let q = x; q < x + w - m * 0.4; q += m * 1.8) { g.fillStyle = `rgb(${[1.28, 1.14, 0.98].map((t, i) => Math.min(255, c[i] * t * k) | 0)})`; g.fillRect(q, y - h - m, Math.min(m, x + w - q), m + 0.5); g.fillStyle = 'rgba(14,8,26,0.35)'; g.fillRect(q + Math.min(m, x + w - q) * 0.72, y - h - m, m * 0.28, m); } }
  };

  /* ======================= shafts of light, motes, vignette ======================= */
  P.shafts = function (W, H, sx, sy, col, seed) {
    const c = A.canvas(W, H), g = c.getContext('2d'), R = SU.makeRng(seed || 3), far = Math.hypot(W, H) * 1.1, k = rgb(col); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { const a = R.range(0, TAU), w = R.range(0.012, 0.07), al = R.range(0.03, 0.1); const gr = g.createRadialGradient(sx, sy, 0, sx, sy, far); gr.addColorStop(0, `rgba(${k},${al})`); gr.addColorStop(0.35, `rgba(${k},${al * 0.55})`); gr.addColorStop(0.8, `rgba(${k},0)`); g.fillStyle = gr; for (let s = 0; s < 4; s++) { const ww = w * (1 - s * 0.22); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a - ww) * far, sy + Math.sin(a - ww) * far); g.lineTo(sx + Math.cos(a + ww) * far, sy + Math.sin(a + ww) * far); g.fill(); } }
    return c;
  };
  let dotC = {};
  P.dot = function (col) { if (dotC[col]) return dotC[col]; const c = A.canvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, A.rgba(col, 1)); gr.addColorStop(0.18, A.rgba(col, 0.62)); gr.addColorStop(0.5, A.rgba(col, 0.16)); gr.addColorStop(1, A.rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (dotC[col] = c); };
  P.glow = function (g, x, y, r, col, a) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(P.dot(col), x - r, y - r, r * 2, r * 2); g.restore(); };
  /* a soft puff, for smoke, dust and mist */
  let puffC = {};
  P.puff = function (col) { if (puffC[col]) return puffC[col]; const s = 96, c = A.canvas(s, s), g = c.getContext('2d'), im = g.createImageData(s, s), k = rgb(col), N = P.noise('fbm2'); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = x / s * 2 - 1, v = y / s * 2 - 1, r = Math.hypot(u, v), a = clamp(1 - r + samp(N, x * 1.6, y * 1.6) * 0.75, 0, 1) * sst(1, 0.7, r), q = (y * s + x) * 4, li = 0.8 + (-u - v) * 0.16; im.data[q] = Math.min(255, k[0] * li); im.data[q + 1] = Math.min(255, k[1] * li); im.data[q + 2] = Math.min(255, k[2] * li); im.data[q + 3] = a * a * 255; } g.putImageData(im, 0, 0); return (puffC[col] = c); };
  P.vignette = function (W, H, a, col) { const c = A.canvas(W / 4, H / 4), g = c.getContext('2d'), w = c.width, h = c.height, k = rgb(col || '#0a0614'); const gr = g.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56); gr.addColorStop(0, `rgba(${k},0)`); gr.addColorStop(0.6, `rgba(${k},${a * 0.35})`); gr.addColorStop(1, `rgba(${k},${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h); return c; };
})(typeof window !== 'undefined' ? window : globalThis);

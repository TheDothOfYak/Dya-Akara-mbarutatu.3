// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/ground.js
   The painted land of the overland map. Every piece of 12 × 12
   tiles is a real height map, lit from the west, with cast
   shadows, seen a little from the south, so ranges rise and
   hide what is behind them. Seas have depth and surf, moons
   are islands hanging in the dark. The painting is worked out
   in a helper thread where the browser has one, and a slice at
   a time where it has not, so the game never stops to wait.

   Drawing only: it reads the tiles and never changes them, and
   it has its own dice.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, S = SU.state, A = SU.art, P = SU.paint, D = SU.data;
  const GR = SU.ground = {};
  const CH = 12, M = 4, TW = CH + M * 2;
  GR.CH = CH;

  /* ======================= the painting itself =======================
     Everything between these braces is plain arithmetic with nothing from outside, because it also runs in the helper thread. */
  function* paint(I, NO) {
    const SP = I.SP, CH = I.CH, M = I.M, TW = CH + M * 2, T = I.t, OB = I.ob, F1 = NO[0], F2 = NO[1], RG = NO[2], FI = NO[3], li = I.li, sd = I.seed % 977;
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sst = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
    const samp = (t, x, y) => { const xf = Math.floor(x), yf = Math.floor(y), dx = x - xf, dy = y - yf, x0 = xf & 511, x1 = (xf + 1) & 511, y0 = (yf & 511) << 9, y1 = ((yf + 1) & 511) << 9, a = t[y0 + x0], c = t[y1 + x0], p = a + (t[y0 + x1] - a) * dx; return p + (c + (t[y1 + x1] - c) * dx - p) * dy; };
    /* reading the noise turned a little, so its repeats never line up with the tiles */
    const nz = (t, fx, fy, k, o) => samp(t, (fx * 0.829 - fy * 0.559) * k + o + sd, (fx * 0.559 + fy * 0.829) * k + o * 1.7 + sd * 2);
    const hash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 1274126177 + sd * 7919) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const W_ = I.WATER, V_ = I.VOID, bx = I.cx * CH - M, by = I.cy * CH - M, n2 = TW * TW;
    const land = new Float32Array(n2), mtnM = new Uint8Array(n2), woodM = new Uint8Array(n2), hb = new Float32Array(n2), ridge = new Uint8Array(n2);
    const present = []; let anyM = false, anyW = false, anyV = false;
    for (let o = 0; o < n2; o++) { const t = T[o]; land[o] = t === W_ || t === V_ ? 0 : 1; if (t === W_) anyW = true; else if (t === V_) anyV = true; else if (present.indexOf(t) < 0) present.push(t); mtnM[o] = OB[o] === 1 || OB[o] === 2 ? 1 : 0; ridge[o] = OB[o] === 2 ? 1 : 0; if (mtnM[o]) anyM = true; woodM[o] = OB[o] === 3 ? 1 : 0; hb[o] = I.high[t] || 0; }
    const walk = (seed) => { const d = new Float32Array(n2).fill(5), q = []; for (let o = 0; o < n2; o++) if (seed(o)) { d[o] = 0; q.push(o); }
      for (let qi = 0; qi < q.length; qi++) { const o = q[qi], i = o % TW, j = (o / TW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const ii = i + dx, jj = j + dy; if (ii < 0 || jj < 0 || ii >= TW || jj >= TW) continue; const p = jj * TW + ii; if (d[p] > d[o] + 1) { d[p] = d[o] + 1; q.push(p); } } } return d; };
    const mdist = walk(o => !mtnM[o]), wdist = walk(o => land[o]);
    for (let o = 0; o < n2; o++) { if (mdist[o] > 4) mdist[o] = 4; if (wdist[o] > 4) wdist[o] = 4; }
    /* peaks: one or two for each mountain tile, set by the tile itself, so neighbouring pieces agree */
    const PK = new Array(n2);
    if (anyM) for (let j = 0; j < TW; j++) for (let i = 0; i < TW; i++) { const o = j * TW + i; if (!mtnM[o]) continue; const x = bx + i, y = by + j, md = mdist[o], list = [], n = hash(x, y, 1) < 0.3 ? 2 : 1;
      for (let k = 0; k < n; k++) { const s = (k ? 0.66 : 1) * (ridge[o] ? 0.62 : 1); list.push([x + 0.24 + hash(x, y, 3 + k) * 0.52, y + 0.3 + hash(x, y, 5 + k) * 0.5, (0.5 + 0.44 * (md - 1)) * (0.7 + hash(x, y, 7 + k) * 0.65) * s, (0.72 + 0.15 * Math.min(md - 1, 2)) * (0.85 + hash(x, y, 9 + k) * 0.3), hash(x, y, 11 + k) * 3.14]); }
      PK[o] = list; }
    /* the broad shapes, eight readings to a tile: how much land, which kind, how deep into a range */
    const C = 8, X0 = I.cx * CH - 2.25, Y0 = I.cy * CH - 2.25, CW = Math.ceil((CH + 2.6) * C) + 2, CHH = Math.ceil((CH + 3.9) * C) + 2, cn = CW * CHH;
    const cLd = new Float32Array(cn), cLb = new Float32Array(cn), cMt = new Float32Array(cn), cWd = new Float32Array(cn), cBm = new Float32Array(cn), cHb = new Float32Array(cn), cRk = new Float32Array(cn), cDp = new Float32Array(cn), cVd = new Float32Array(cn), cT = present.map(() => new Float32Array(cn)), pi = new Int8Array(32).fill(-1);
    present.forEach((t, k) => { pi[t] = k; });
    for (let sy = 0; sy < CHH; sy++) { for (let sx = 0; sx < CW; sx++) {
      const fx = X0 + sx / C, fy = Y0 + sy / C, o = sy * CW + sx, qx = fx + nz(F1, fx, fy, 60, 11) * 1.0, qy = fy + nz(F2, fx, fy, 60, 71) * 1.0;
      let gx = qx - bx - 0.5, gy = qy - by - 0.5, i0 = Math.floor(gx), j0 = Math.floor(gy), sW = 0, sLb = 0, sL = 0, sWl = 0, sH = 0, sD = 0, sV = 0;
      for (let dj = -1; dj <= 2; dj++) for (let di = -1; di <= 2; di++) { const ii = clamp(i0 + di, 0, TW - 1), jj = clamp(j0 + dj, 0, TW - 1), p = jj * TW + ii, ax = gx - i0 - di, ay = gy - j0 - dj, d2 = ax * ax + ay * ay, w = Math.exp(-d2 * 1.5), wl = Math.exp(-d2 * 3.1);
        sW += w; sLb += land[p] * w; sH += hb[p] * w; sD += wdist[p] * w; sWl += wl; sL += land[p] * wl; if (T[p] === V_) sV += w; const k = pi[T[p]]; if (k >= 0) cT[k][o] += wl; }
      cLd[o] = sL / sWl; cLb[o] = sLb / sW; cHb[o] = sH / sW; cDp[o] = sD / sW; cVd[o] = sV / sW; for (let k = 0; k < cT.length; k++) cT[k][o] /= sWl;
      /* ranges and woods are read straight off the tiles, so their edges are where the blocked tiles are */
      gx = fx - bx - 0.5; gy = fy - by - 0.5; i0 = Math.floor(gx); j0 = Math.floor(gy); let sT = 0, sM = 0, sF = 0, sB = 0, sR = 0, sBw = 0;
      for (let dj = -1; dj <= 2; dj++) for (let di = -1; di <= 2; di++) { const ii = clamp(i0 + di, 0, TW - 1), jj = clamp(j0 + dj, 0, TW - 1), p = jj * TW + ii, ax = gx - i0 - di, ay = gy - j0 - dj, d2 = ax * ax + ay * ay, wl = Math.exp(-d2 * 1.8), wb = Math.exp(-d2 * 0.9); sT += wl; sBw += wb; if (mtnM[p]) { sM += wl; sR += wb; } if (woodM[p]) sF += wl; sB += mdist[p] * wb; }
      cMt[o] = sM / sT; cWd[o] = sF / sT; cBm[o] = sB / sBw; cRk[o] = sR / sBw; }
      if ((sy & 15) === 15) yield; }
    let ci = 0, cfx = 0, cfy = 0;
    const cAt = (fx, fy) => { let u = (fx - X0) * C, v = (fy - Y0) * C; u = clamp(u, 0, CW - 1.01); v = clamp(v, 0, CHH - 1.01); const ui = u | 0, vi = v | 0; ci = vi * CW + ui; cfx = u - ui; cfy = v - vi; };
    const cs = t => { const a = t[ci], c = t[ci + CW], p = a + (t[ci + 1] - a) * cfx; return p + (c + (t[ci + CW + 1] - c) * cfx - p) * cfy; };
    /* the heights */
    const PX = 2, NW = (CH + PX) * SP + 4, NH = (CH + PX + 1) * SP + 4, sx0 = I.cx * CH - PX - 2 / SP, sy0 = I.cy * CH - PX - 2 / SP, H = new Float32Array(NW * NH), MA = new Float32Array(NW * NH), LD = new Float32Array(NW * NH);
    for (let y = 0; y < NH; y++) { const fy = sy0 + (y + 0.5) / SP; for (let x = 0; x < NW; x++) { const fx = sx0 + (x + 0.5) / SP, o = y * NW + x;
      cAt(fx, fy); const e1 = nz(F2, fx, fy, 210, 5), ld = cs(cLd) + e1 * 0.17 + nz(F1, fx, fy, 70, 9) * 0.14; LD[o] = ld; let h = 0;
      if (ld > 0.42) { const up = cs(cHb), la = sst(0.47, 0.6, ld); h = (0.05 + up * 0.16 + (nz(F1, fx, fy, 26, 3) + 0.25) * (0.16 + up * 0.3) + e1 * up * 0.12) * la; }
      if (anyM) { const mt = cs(cMt); let ma = sst(0.36, 0.56, mt + e1 * 0.14); const ix = Math.floor(fx), iy = Math.floor(fy), tp = clamp(iy - by, 0, TW - 1) * TW + clamp(ix - bx, 0, TW - 1), ex = fx - ix, ey = fy - iy, e = Math.min(ex, 1 - ex, ey, 1 - ey), core = sst(0.06, 0.26, e);
        /* a blocked tile is always covered in its middle, an open one is always clear there */
        if (mtnM[tp]) { if (core > ma) ma = core; } else if (ma > 1 - core) ma = 1 - core;
        if (ma > 0.003) { let hc = 0; const i = ix - bx, j = iy - by; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const L = PK[(j + dj) * TW + i + di]; if (!L) continue; for (let q = 0; q < L.length; q++) { const p = L[q], ax = fx - p[0] + e1 * 0.12, ay = (fy - p[1]) * 1.12, c = Math.cos(p[4]), s = Math.sin(p[4]), u = Math.abs(ax * c + ay * s), v = Math.abs(ay * c - ax * s), v2 = 1 - (Math.sqrt(ax * ax + ay * ay) * 0.45 + (u > v ? u : v) * 0.42 + (u + v) * 0.2) / p[3]; if (v2 > 0) { const k = p[2] * v2 * (0.7 + 0.3 * v2); if (k > hc) hc = k; } } }
          const bm = cs(cBm), env = 0.2 + 0.24 * Math.max(0, bm - 0.6), r1 = nz(RG, fx, fy, 74, 21), r2 = nz(RG, fx, fy, 190, 90);
          const mh = env * (0.45 + r1 * 1.0) + hc * (0.82 + r1 * 0.3) + r2 * (0.1 + hc * 0.1) + e1 * 0.05; h = h * (1 - ma) + (h + mh) * ma; }
        MA[o] = ma; }
      H[o] = h; } if ((y & 15) === 15) yield; }
    /* the sun stands in the west: sweep across the land once and every hill throws its shadow */
    const SH = new Float32Array(NW * NH), drop = 0.62 * 1.06 / SP;
    for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { const o = y * NW + x; let s = 0; if (x) { s = y ? SH[o - 1] * 0.66 + SH[o - 1 - NW] * 0.34 : SH[o - 1]; s -= drop; } SH[o] = s > H[o] ? s : H[o]; }
    yield;
    /* paint it, column by column from the near edge to the far one, so near slopes hide far ones */
    const N = CH * SP, out = new Uint8ClampedArray(N * N * 4), wat = new Uint8Array(N * N), TILT = 0.62, off = PX * SP + 2, tones = I.tones, SN = I.SNOW, rockT = I.rock, k2 = SP * 0.5;
    const Lx = -0.7, Ly = -0.3, Lz = 0.648, flat = Lz; let R = 0, G = 0, B = 0, isWat = 0;
    const wts = new Float32Array(present.length);
    const shade = (x, y, o) => {
      const fx = sx0 + (x + 0.5) / SP, fy = sy0 + (y + 0.5) / SP, ld = LD[o], h = H[o], ma = MA[o], f1 = nz(FI, fx, fy, 260, 0), m1 = nz(F2, fx, fy, 95, 44), b1 = nz(F1, fx, fy, 21, 130); isWat = 0;
      cAt(fx + m1 * 0.32 + f1 * 0.1, fy + nz(F1, fx, fy, 95, 13) * 0.32 + f1 * 0.1);
      const dHx = (H[x < NW - 1 ? o + 1 : o] - H[x ? o - 1 : o]) * k2, dHy = (H[y < NH - 1 ? o + NW : o] - H[y ? o - NW : o]) * k2;
      if (ld < 0.5 && !(anyV && cs(cVd) > 0.12)) { /* water: deep blue, green shallows with the sand showing through, light on the ripples */
        isWat = 255; const lb = cs(cLb), dp = clamp(cs(cDp) - 0.55, 0, 3), sh = sst(0.24, 0.5, ld), dd = sst(0.1, 2.0, dp + b1 * 0.8), WC = I.water; let r = WC[1][0] + (WC[0][0] - WC[1][0]) * dd, g = WC[1][1] + (WC[0][1] - WC[1][1]) * dd, b = WC[1][2] + (WC[0][2] - WC[1][2]) * dd;
        const s2 = sh * (0.75 + m1 * 0.5); r += (WC[2][0] - r) * s2; g += (WC[2][1] - g) * s2; b += (WC[2][2] - b) * s2;
        const rip = samp(RG, fx * 58 + m1 * 40, fy * 132 + sd) - 0.42, q = 1 + rip * 0.16 + f1 * 0.06 + b1 * 0.12; r *= q; g *= q; b *= q;
        const s = sst(0, 0.05, SH[o] - 0.02); if (s > 0) { r *= 1 - s * 0.5; g *= 1 - s * 0.42; b *= 1 - s * 0.3; }
        const foam = Math.max(0, 1 - Math.abs(ld - 0.488) / 0.018) * (0.55 + m1); if (foam > 0) { r += (236 - r) * foam; g += (240 - g) * foam; b += (226 - b) * foam; }
        R = r; G = g; B = b; return; }
      /* which land this is: the strongest here, with the next one mixed in at the seam */
      let k1 = 0, k2_ = -1, w1 = -9, w2 = -9; for (let k = 0; k < cT.length; k++) { const w = cs(cT[k]) + (k & 1 ? m1 : -m1) * 0.16; if (w > w1) { k2_ = k1; w2 = w1; k1 = k; w1 = w; } else if (w > w2) { k2_ = k; w2 = w; } }
      const bl = k2_ >= 0 && w2 > 0.02 ? 0.5 * (1 - sst(0, 0.11, w1 - w2)) : 0;
      let r = 0, g = 0, b = 0, spec = 0, glowR = 0, glowG = 0, glowB = 0, isSnow = 0;
      for (let pass = 0; pass < (bl > 0.01 ? 2 : 1); pass++) { const id = present[pass ? k2_ : k1], a = pass ? bl : 1 - bl, tn = tones[id] || tones[0], kd = I.kind[id]; let v = 0.46 + b1 * 0.95 + m1 * 0.55 + f1 * 0.32, extra = 1;
        if (kd === 1) { const bld = samp(FI, fx * 420, fy * 170) ; v += bld * 0.35; }                                                /* grass */
        else if (kd === 4) { v += Math.sin((fx * 0.5 + fy) * 21 + m1 * 9 + b1 * 14) * 0.13 * sst(-0.2, 0.3, b1 + 0.1); }                /* sand ripples */
        else if (kd === 5) { v = 0.62 + b1 * 0.6 + m1 * 0.3 + f1 * 0.12; isSnow += a; }                                               /* snow */
        else if (kd === 6) { const p = sst(0.06, 0.13, nz(F2, fx, fy, 88, 300)); if (p > 0) { v = v * (1 - p) - 0.25 * p; spec = p * a; } }  /* marsh pools */
        else if (kd === 7) { const c = Math.abs(nz(F1, fx, fy, 84, 210)), vv = 1 - c * 26; v += (samp(RG, fx * 130, fy * 130) - 0.4) * 0.5; if (vv > 0) { glowR = 255 * vv * a; glowG = 96 * vv * vv * a; glowB = 24 * vv * a; extra = 1 - vv * 0.4; } } /* ash with embers under it */
        else if (kd === 8) { const c = Math.abs(nz(F1, fx, fy, 64, 510)), vv = 1 - c * 17; v += samp(FI, fx * 300, fy * 140) * 0.3 + (samp(RG, fx * 80, fy * 80) - 0.42) * 0.4; if (vv > 0) { const e = vv * vv * a * sst(-0.12, 0.3, b1 + m1 * 0.6); glowR += 74 * e; glowG += 44 * e; glowB += 120 * e; v -= vv * 0.12; } } /* the dusk's violet veins */
        else if (kd === 9) { const i0 = Math.floor(fx * 0.8), j0 = Math.floor(fy * 0.8); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i0 + di, jj = j0 + dj, rr = 0.1 + hash(ii, jj, 31) * 0.34; if (hash(ii, jj, 33) > 0.62) continue; const ax = fx * 0.8 - ii - 0.2 - hash(ii, jj, 34) * 0.6, ay = fy * 0.8 - jj - 0.2 - hash(ii, jj, 35) * 0.6, dd = Math.sqrt(ax * ax + ay * ay) / rr; if (dd < 1.25) { const w = dd < 1 ? dd * dd : 0; extra *= dd < 1 ? 1 + (ax / rr) * 0.42 * w : 1.1 - ax / rr * 0.08; v -= dd < 0.8 ? 0.16 : 0; } } } /* moon hollows */
        else if (kd === 3) { v += (samp(RG, fx * 110, fy * 110) - 0.42) * 0.7; }                                                     /* stony ground */
        else v += (samp(RG, fx * 90, fy * 90) - 0.42) * 0.3;
        v = v < 0 ? 0 : v > 1 ? 1 : v; const A_ = v < 0.5 ? tn[0] : tn[1], B_ = v < 0.5 ? tn[1] : tn[2], q = v < 0.5 ? v * 2 : v * 2 - 1; r += (A_[0] + (B_[0] - A_[0]) * q) * a * extra; g += (A_[1] + (B_[1] - A_[1]) * q) * a * extra; b += (A_[2] + (B_[2] - A_[2]) * q) * a * extra; }
      if (spec) { const w = I.water[1]; r += (w[0] * 0.9 - r) * spec * 0.8; g += (w[1] * 0.85 - g) * spec * 0.8; b += (w[2] * 0.75 - b) * spec * 0.8; }
      const id1 = present[k1], kd1 = I.kind[id1];
      /* under the trees: dark leaf litter */
      const wd = cs(cWd); if (wd > 0.2) { const k = sst(0.3, 0.52, wd + m1 * 0.25) * 0.72, c = I.wood[id1] || I.wood[0]; r += (c[0] - r) * k; g += (c[1] - g) * k; b += (c[2] - b) * k; }
      /* stony feet of the ranges, and the ranges themselves: broken rock, grass on the ledges, snow up high */
      const steep = Math.sqrt(dHx * dHx + dHy * dHy), rk = rockT[id1] || rockT[0];
      if (anyM) { const foot = ma < 1 ? sst(0.08, 0.55, cs(cRk) + m1 * 0.3) * 0.42 * (1 - ma) : 0; let k = foot > ma ? foot : ma;
        if (k > 0) { let v = 0.45 + m1 * 0.5 + f1 * 0.4 + (samp(RG, fx * 150, (fy - h * 0.8) * 150) - 0.4) * 0.8 + Math.sin(h * 34 + b1 * 9 + m1 * 5) * 0.09; v = v < 0 ? 0 : v > 1 ? 1 : v; const A_ = v < 0.5 ? rk[0] : rk[1], B_ = v < 0.5 ? rk[1] : rk[2], q = v < 0.5 ? v * 2 : v * 2 - 1; let rr = A_[0] + (B_[0] - A_[0]) * q, rg = A_[1] + (B_[1] - A_[1]) * q, rb = A_[2] + (B_[2] - A_[2]) * q;
          const ledge = (1 - sst(0.5, 1.15, steep)) * sst(0.75, 0.3, h) * (0.6 + m1); if (ledge > 0 && ma > 0.3) { rr += (r * 0.8 - rr) * ledge; rg += (g * 0.8 - rg) * ledge; rb += (b * 0.8 - rb) * ledge; }
          const sn = sst(I.snowAt[id1] || 1.05, (I.snowAt[id1] || 1.05) + 0.22, h + m1 * 0.35) * (1 - sst(1.5, 3.2, steep)) * ma; if (sn > 0) { rr += (238 - rr) * sn; rg += (240 - rg) * sn; rb += (244 - rb) * sn; isSnow = Math.max(isSnow, sn); }
          r += (rr - r) * k; g += (rg - g) * k; b += (rb - b) * k; } }
      /* wet sand and a pale beach where the land meets the sea */
      if (!anyV && ld < 0.72 && ma < 0.5) { const be = sst(0.66, 0.53, ld + m1 * 0.1) * (isSnow > 0.4 ? 0.25 : 0.8), c = I.beach; r += (c[0] - r) * be; g += (c[1] - g) * be; b += (c[2] - b) * be; const wet = sst(0.545, 0.505, ld) * 0.36; r *= 1 - wet; g *= 1 - wet; b *= 1 - wet * 0.8; }
      /* the light: warm where the sun falls, blue in the shade, darker in every fold */
      const inv = 1 / Math.sqrt(1 + steep * steep), bump = ma > 0.2 ? f1 * 0.25 : f1 * 0.1; let lam = (-dHx * Lx - dHy * Ly + Lz) * inv / flat + bump; lam = lam < 0 ? 0 : lam > 1.55 ? 1.55 : lam; const shd = sst(0.012, 0.07, SH[o] - h);
      const d = lam * (1 - shd * 0.92), a5 = Math.min(5, SP >> 2), cav = h - (H[x > a5 ? o - a5 : o] + H[x < NW - a5 ? o + a5 : o] + H[y > a5 ? o - a5 * NW : o] + H[y < NH - a5 ? o + a5 * NW : o]) * 0.25, ao = clamp(1 + cav * 2.6, 0.5, 1.2);
      const am = 0.4 * ao * (0.72 + 0.28 * inv); let fr = am * 0.82 + d * 0.72, fg = am * 0.95 + d * 0.635, fb = am * 1.36 + d * 0.47; if (isSnow > 0) { fr -= 0.06 * isSnow; fb += 0.05 * isSnow; }
      R = r * fr + glowR; G = g * fg + glowG; B = b * fb + glowB;
    };
    for (let x = 0; x < N; x++) { const cx_ = x + off; let top = N, prevVoid = false;
      for (let y = Math.min(NH - 1, off + N + SP - 1); y >= (anyV ? 2 : off - 1) && (top > 0 || prevVoid); y--) { const o = y * NW + cx_; if (y < off - 1 && !prevVoid && LD[o] >= 0.5) continue;
        if (anyV && LD[o] < 0.5) { cAt(sx0 + (cx_ + 0.5) / SP, sy0 + (y + 0.5) / SP); if (cs(cVd) > 0.12) { prevVoid = true; continue; } }
        const ys = Math.round(y - off - H[o] * TILT * SP);
        if (prevVoid) { prevVoid = false; if (y < off - 1 && ys + SP * 2 < 0) continue; /* the broken underside of a moon, falling away into the dark */
          const fx = sx0 + (cx_ + 0.5) / SP, fy = sy0 + (y + 0.5) / SP, dp = Math.round(SP * (0.55 + nz(RG, fx, Math.floor(fy / 6), 70, 7) * 1.0 + nz(FI, fx, 0, 60, 7) * 0.5)), rk = rockT[present[0]] || rockT[0];
          for (let q = Math.min(top, ys + dp) - 1; q > ys; q--) { if (q >= N || q < 0) continue; const v = (q - ys) / dp, n = 0.42 + nz(RG, fx, (q - off) / SP * 0.6 + sy0, 120, 17) * 0.9 + nz(FI, fx, q / SP + sy0, 200, 3) * 0.3, l = (1 - v) * 0.62 * n + 0.05, p = (q * N + x) * 4; out[p] = rk[1][0] * l; out[p + 1] = rk[1][1] * l; out[p + 2] = rk[1][2] * l * 1.25; out[p + 3] = 255 * sst(1, 0.72, v); }
          if (ys + dp < top) top = Math.max(0, Math.min(top, ys + 1)); }
        if (ys >= top) continue;
        const y1 = ys < 0 ? 0 : ys; if (y1 >= top) continue; shade(cx_, y, o);
        for (let q = y1; q < top; q++) { const p = (q * N + x) * 4; out[p] = R; out[p + 1] = G; out[p + 2] = B; out[p + 3] = 255; if (isWat) wat[q * N + x] = 255; } top = y1; }
      if ((x & 15) === 15) yield; }
    /* where the water is, and two lines of surf that take turns */
    const MS = 12, mn = CH * MS + 2; let mask = null, f0 = null, f1_ = null;
    if (anyW) { mask = new Uint8ClampedArray(mn * mn * 4); f0 = new Uint8ClampedArray(mn * mn * 4); f1_ = new Uint8ClampedArray(mn * mn * 4); let any = false;
      for (let y = 0; y < mn; y++) for (let x = 0; x < mn; x++) { const fx = I.cx * CH + (x - 0.5) / MS, fy = I.cy * CH + (y - 0.5) / MS, p = (y * mn + x) * 4, px = clamp(Math.round((x - 0.5) / MS * SP), 0, N - 1), py = clamp(Math.round((y - 0.5) / MS * SP), 0, N - 1); if (!wat[py * N + px]) continue; any = true;
        cAt(fx, fy); const n = nz(F2, fx, fy, 210, 5), ld = cs(cLd) + n * 0.17 + nz(F1, fx, fy, 70, 9) * 0.14, dp = cs(cDp), br = nz(F2, fx, fy, 150, 60); mask[p] = mask[p + 1] = mask[p + 2] = 255; mask[p + 3] = 255 * sst(0.5, 0.4, ld) * (0.55 + 0.45 * sst(0.5, 2, dp));
        const a = Math.max(0, 1 - Math.abs(ld - 0.43 - br * 0.05) / 0.028) * sst(-0.25, 0.1, br), b = Math.max(0, 1 - Math.abs(ld - 0.34 - br * 0.07) / 0.03) * sst(-0.05, 0.2, br); f0[p] = f0[p + 1] = f0[p + 2] = f1_[p] = f1_[p + 1] = f1_[p + 2] = 250; f0[p + 3] = 190 * a; f1_[p + 3] = 150 * b; }
      if (!any) mask = null; }
    return { N, out, mask, f0, f1: f1_, mn, MS };
  }

  /* ======================= colours for each land ======================= */
  const hx = a => a.map(P.rgb);
  const TONES = { grass: ['#48632a', '#7d8f3c', '#bdb75c'], dirt: ['#7a5530', '#a37b48', '#cba56a'], rough: ['#6a5d48', '#968768', '#bfae88'], sand: ['#bf955c', '#e2bd80', '#f8dfac'], snow: ['#b4c6d8', '#e2eaee', '#fffaf0'], swamp: ['#323d28', '#525c36', '#858350'], ash: ['#2e2526', '#544440', '#84695c'], dusk: ['#382c56', '#604e84', '#9a80b4'], moon: ['#7c7468', '#a89f90', '#d2c8b4'], void: ['#040409', '#07070f', '#0c0c18'], water: ['#4f7680', '#6a8e8f', '#9db5a6'] };
  const KIND = { grass: 1, dirt: 2, rough: 3, sand: 4, snow: 5, swamp: 6, ash: 7, dusk: 8, moon: 9 }, HIGH = { grass: 0.4, dirt: 0.5, rough: 1, sand: 0.15, snow: 0.9, swamp: 0, ash: 0.6, dusk: 0.4, moon: 0.6 };
  const ROCK = { grass: ['#4a3c34', '#8a7460', '#c8ae88'], dirt: ['#4e3426', '#96694a', '#d8a878'], rough: ['#443a36', '#877868', '#c4b498'], sand: ['#6a4028', '#b87a4c', '#eec088'], snow: ['#3a4458', '#74849a', '#b8c4d0'], swamp: ['#32322c', '#64624e', '#9a947a'], ash: ['#1e1a20', '#483c40', '#80706a'], dusk: ['#281e40', '#584a72', '#9886ac'], moon: ['#4a4440', '#8c8478', '#c4bcac'] };
  const WOODF = { grass: '#28361c', dirt: '#3e3420', rough: '#363322', sand: '#6a5c34', snow: '#5a6a74', swamp: '#232c1e', ash: '#231c1a', dusk: '#1e1a3a', moon: '#4a443c' };
  const SNOWAT = { snow: 0.45, sand: 2.4, ash: 2.2, dusk: 1.7, moon: 9, grass: 1.12, rough: 1.1, dirt: 1.35, swamp: 1.3 };
  const WATERS = [['#123c50', '#22697a', '#7cc0a4'], ['#143658', '#2c6a90', '#9ad0d4'], ['#0e4240', '#1c7468', '#8cc890'], ['#123c50', '#22697a', '#7cc0a4']];
  const MASS = { mountain: 1, ridge: 1, tree: 2, pine: 2, glowtree: 2, palm: 2, deadtree: 2, reeds: 2 };

  function input(st, li, cx, cy, SP) {
    const L = st.layers[li], n = TW * TW, t = new Uint8Array(n), ob = new Uint8Array(n);
    for (let j = 0; j < TW; j++) for (let i = 0; i < TW; i++) { const x = SU.clamp(cx * CH - M + i, 0, L.w - 1), y = SU.clamp(cy * CH - M + j, 0, L.h - 1), k = y * L.w + x, on = S.OB_NAMES[L.ob[k]]; t[j * TW + i] = L.t[k]; ob[j * TW + i] = on === 'mountain' ? 1 : on === 'ridge' ? 2 : MASS[on] === 2 ? 3 : 0; }
    const by = (o, f) => S.TCODES.map(k => f(o[k] === undefined ? o.grass : o[k]));
    return { SP, CH, M, cx, cy, li, seed: (st.seed | 0) >>> 0, t, ob, WATER: S.TC.water, VOID: S.TC.void == null ? 99 : S.TC.void, tones: by(TONES, hx), kind: S.TCODES.map(k => KIND[k] || 0), high: S.TCODES.map(k => HIGH[k] || 0), rock: by(ROCK, hx), wood: by(WOODF, P.rgb), snowAt: S.TCODES.map(k => SNOWAT[k] || 1.1), water: hx(WATERS[li] || WATERS[0]), beach: P.rgb(li === 1 ? '#d8cfb4' : '#e8cc94') };
  }

  /* ======================= the helper thread, or slices of our own time ======================= */
  let worker = null, noWorker = false, seq = 0; const waiting = {};
  const noises = () => [P.noise('fbm'), P.noise('fbm2'), P.noise('ridge'), P.noise('fine')];
  function getWorker() {
    if (worker || noWorker) return worker;
    try {
      const src = 'const paint=' + paint.toString() + ';let NO=null;onmessage=e=>{const m=e.data;if(m.noise){NO=m.noise;return;}const g=paint(m.I,NO);let r;do{r=g.next();}while(!r.done);const v=r.value,t=[v.out.buffer];if(v.mask)t.push(v.mask.buffer);postMessage({id:m.id,v},t);};';
      const url = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
      worker = new Worker(url); worker.postMessage({ noise: noises() });
      worker.onmessage = e => { const w = waiting[e.data.id]; delete waiting[e.data.id]; if (w) w(e.data.v); };
      worker.onerror = () => { noWorker = true; worker = null; Object.keys(waiting).forEach(k => { const w = waiting[k]; delete waiting[k]; w(null); }); };
    } catch (e) { noWorker = true; worker = null; }
    return worker;
  }

  /* ======================= roads, small things and trees, laid on the painted ground ======================= */
  const treeSprite = (ob, v, h) => { const kind = ob === 'pine' ? 'pine' : ob === 'palm' ? 'palm' : ob; return P.prop(kind, v, h); };
  let shadowC = null;
  function treeShadow() { if (shadowC) return shadowC; const c = A.canvas(96, 48), g = c.getContext('2d'), im = g.createImageData(96, 48), N = P.noise('fbm2'); for (let y = 0; y < 48; y++) for (let x = 0; x < 96; x++) { const u = x / 96, v = (y / 48 - 0.3 - u * 0.3) * 2, w = 0.22 + 0.3 * Math.sin(Math.min(1, u * 1.15) * Math.PI), a = P.sst(1, 0.45, Math.abs(v) / w + P.samp(N, x * 5, y * 5) * 0.5) * P.sst(1, 0.75, u) * P.sst(0, 0.08, u), q = (y * 96 + x) * 4; im.data[q] = 14; im.data[q + 1] = 16; im.data[q + 2] = 40; im.data[q + 3] = a * 150; } g.putImageData(im, 0, 0); return (shadowC = c); }
  const COVER = { grass: 5, dirt: 2, rough: 3, sand: 1, snow: 1, swamp: 5, ash: 1, dusk: 3, moon: 0 };
  function roadLinks(L, x, y) {
    const on = (xx, yy) => S.inside(L, xx, yy) && L.road[yy * L.w + xx], out = [];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { if (on(x + dx, y + dy)) out.push([dx, dy]); });
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([dx, dy]) => { if (on(x + dx, y + dy) && !on(x + dx, y) && !on(x, y + dy)) out.push([dx, dy]); });
    return out;
  }
  function dress(st, li, cx, cy, Q, v) {
    const L = st.layers[li], W = CH * Q, c = A.canvas(W, W), g = c.getContext('2d'), s = A.canvas(v.N, v.N);
    s.getContext('2d').putImageData(new ImageData(v.out, v.N, v.N), 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, W);
    const at = (x, y) => S.inside(L, x, y) ? S.TCODES[L.t[y * L.w + x]] : null, X = cx * CH, Y = cy * CH;
    if (Q > v.N / CH) P.rough(g, 0, 0, W, W, 0.1, 1);
    /* roads: a worn track, its edges dark, two pale ruts, bending from tile to tile */
    const segs = [], wob = (x, y, k) => (P.samp(P.noise('fbm2'), x * 61 + k * 90, y * 61) * 0.3);
    for (let ty = -1; ty <= CH; ty++) for (let tx = -1; tx <= CH; tx++) { const x = X + tx, y = Y + ty; if (!S.inside(L, x, y) || !L.road[y * L.w + x]) continue;
      const mid = [(tx + 0.5 + wob(x, y, 0)) * Q, (ty + 0.5 + wob(x, y, 1)) * Q], ends = roadLinks(L, x, y).map(([dx, dy]) => [(tx + 0.5 + dx / 2 + wob(x + dx / 2, y + dy / 2, 0)) * Q, (ty + 0.5 + dy / 2 + wob(x + dx / 2, y + dy / 2, 1)) * Q]);
      if (ends.length === 2) segs.push([ends[0], mid, ends[1]]); else if (!ends.length) segs.push([mid, mid, [mid[0] + 0.1, mid[1]]]); else ends.forEach(e => segs.push([mid, [(mid[0] + e[0]) / 2, (mid[1] + e[1]) / 2], e])); }
    if (segs.length) {
      const run = (w, col, a, dx, dy, dash) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w * Q; g.setLineDash(dash || []); g.beginPath(); segs.forEach(([p, m, q]) => { g.moveTo(p[0] + (dx || 0) * Q, p[1] + (dy || 0) * Q); g.quadraticCurveTo(m[0] + (dx || 0) * Q, m[1] + (dy || 0) * Q, q[0] + (dx || 0) * Q, q[1] + (dy || 0) * Q); }); g.stroke(); };
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; const snow = segs.length && at(X + 6, Y + 6) === 'snow', c1 = snow ? '#8a8c98' : '#c69c62', c2 = snow ? '#c8ccd6' : '#e6c488', dk = snow ? '#5a6478' : '#5c3e22';
      run(0.5, dk, 0.14); run(0.4, dk, 0.24, 0.01, 0.02); run(0.31, c1, 0.95); run(0.21, c2, 0.4, -0.02, -0.015); run(0.035, dk, 0.42, -0.07, -0.05); run(0.035, dk, 0.42, 0.06, 0.05); run(0.05, '#fff0c8', 0.35, -0.02, -0.03, [Q * 0.09, Q * 0.16]); g.restore();
    }
    const R = SU.makeRng(cx * 7919 + cy * 104729 + li * 31 + 5), things = [], sh = treeShadow();
    /* small things on open ground: tufts, flowers, stones, twigs */
    for (let ty = 0; ty < CH; ty++) for (let tx = 0; tx < CH; tx++) { const x = X + tx, y = Y + ty, tid = at(x, y); if (!tid || !COVER[tid] || L.ob[y * L.w + x]) continue; const road = L.road[y * L.w + x], n = R.int(0, COVER[tid]);
      for (let k = 0; k < n; k++) { const px = (tx + R.range(0.08, 0.92)) * Q, py = (ty + R.range(0.14, 0.96)) * Q; if (road && Math.hypot(px / Q - tx - 0.5, py / Q - ty - 0.5) < 0.34) continue; const r = R.next();
        if (r < 0.14 || tid === 'rough' && r < 0.6 || tid === 'dirt' && r < 0.4 || tid === 'ash') { const w = Q * R.range(0.03, 0.075), b = R.range(0.75, 1.2), cc = P.rgb(ROCK[tid][1]); g.fillStyle = 'rgba(16,14,34,0.35)'; A.ell(g, px + w * 0.6, py + w * 0.25, w * 1.2, w * 0.5); g.fill(); g.fillStyle = `rgb(${cc.map(q => q * b * 0.75 | 0)})`; A.ell(g, px, py, w, w * 0.72); g.fill(); g.fillStyle = `rgb(${cc.map((q, i) => Math.min(255, q * b * [1.4, 1.28, 1.06][i]) | 0)})`; A.ell(g, px - w * 0.22, py - w * 0.22, w * 0.62, w * 0.42); g.fill(); }
        else if (tid === 'sand' || tid === 'snow' || tid === 'dirt') { g.strokeStyle = tid === 'snow' ? 'rgba(110,130,160,0.5)' : 'rgba(110,84,40,0.7)'; g.lineWidth = Math.max(0.8, Q * 0.018); g.lineCap = 'round'; for (let b = -2; b <= 2; b++) { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + b * Q * 0.015, py - Q * 0.06, px + b * Q * 0.04, py - Q * R.range(0.07, 0.12)); g.stroke(); } }
        else { const cc = tid === 'dusk' ? ['#2c2048', '#6a549a', '#b49ad8'] : tid === 'swamp' ? ['#28301a', '#5e6a34', '#a8a45c'] : ['#34491e', '#74883a', '#c8c468'], hgt = Q * R.range(0.1, tid === 'swamp' ? 0.24 : 0.17); g.lineCap = 'round'; for (let b = 0; b < 7; b++) { const u = (b / 6 - 0.5) * 2; g.strokeStyle = cc[b < 2 ? 0 : b < 5 ? 1 : 2]; g.lineWidth = Math.max(0.8, Q * 0.02); const bx = px + (b * 5 % 7 / 6 - 0.5) * Q * 0.09; g.beginPath(); g.moveTo(bx, py); g.quadraticCurveTo(bx + u * Q * 0.01, py - hgt * 0.6, bx + u * Q * 0.05, py - hgt * R.range(0.7, 1)); g.stroke(); }
          if (r > 0.86) { const fc = tid === 'dusk' ? ['#d8b8ff', '#9ae8ff'] : tid === 'swamp' ? ['#e8e0a0', '#c8a0d0'] : ['#fff4d0', '#f0a040', '#e06a5a', '#c8a8f0']; const col = R.pick(fc); for (let b = 0; b < 4; b++) { g.fillStyle = col; A.ell(g, px + R.range(-0.1, 0.1) * Q, py - R.range(0.03, 0.13) * Q, Q * 0.024, Q * 0.02); g.fill(); } } } } }
    /* the woods: whole trees, near ones in front of far ones, each with its long shadow */
    for (let ty = -2; ty <= CH + 1; ty++) for (let tx = -2; tx <= CH; tx++) { const x = X + tx, y = Y + ty; if (!S.inside(L, x, y)) continue; const ob = S.OB_NAMES[L.ob[y * L.w + x]]; if (MASS[ob] !== 2) continue;
      const RR = SU.makeRng(x * 92821 + y * 68917 + li * 7 + 3), isM = (dx, dy) => S.inside(L, x + dx, y + dy) && MASS[S.OB_NAMES[L.ob[(y + dy) * L.w + x + dx]]], n = !isM(0, -1), e = !isM(1, 0), w = !isM(-1, 0), low = ob === 'reeds' || ob === 'deadtree', cnt = low ? 5 : ob === 'pine' ? 6 : 5;
      for (let k = 0; k < cnt; k++) { const px = tx + (w ? 0.24 : 0.02) + ((k * 0.382 + RR.next() * 0.3) % 1) * (1 - (w ? 0.24 : 0.02) - (e ? 0.24 : 0.02)), f = (k + RR.range(0.1, 0.9)) / cnt, py = ty + (n ? 0.56 : 0.2) + f * (n ? 0.4 : 0.76), hh = (ob === 'reeds' ? 0.42 : ob === 'pine' ? 0.98 : ob === 'deadtree' ? 0.72 : 0.84) * [0.78, 0.92, 1.08][RR.int(0, 2)] * (n && f < 0.4 ? 0.8 : 1);
        things.push([py * Q, px * Q, hh * Q, ob, RR.int(0, 7)]); } }
    if (things.length) { things.sort((a, b) => a[0] - b[0]);
      things.forEach(([y, x, h]) => { g.drawImage(sh, x - h * 0.06, y - h * 0.16, h * 1.0, h * 0.42); });
      things.forEach(([y, x, h, ob, vr]) => { const q = [0.4, 0.55, 0.7, 0.8, 0.95, 1.1].map(z => Math.round(z * Q)).reduce((p, z) => Math.abs(z - h) < Math.abs(p - h) ? z : p, 999), p = treeSprite(ob, vr, q); g.drawImage(p.c, x - p.x, y - p.y); }); }
    const small = (d) => { if (!d) return null; const m = A.canvas(v.mn, v.mn); m.getContext('2d').putImageData(new ImageData(d, v.mn, v.mn), 0, 0); return m; };
    return { c, Q, mask: small(v.mask), f0: v.mask && small(v.f0), f1: v.mask && small(v.f1), mn: v.mn, MS: v.MS, at: performance.now() };
  }

  /* ======================= asking for a piece ======================= */
  let busy = 0, job = null;
  GR.busy = () => busy > 0 || !!job;
  /* start painting one piece; done(piece) when it is ready */
  GR.ask = function (st, li, cx, cy, Q, done) {
    const I = input(st, li, cx, cy, Q > 50 ? 36 : 32), w = getWorker();
    if (w) { const id = ++seq; busy++; w.postMessage({ id, I }); waiting[id] = v => { busy--; if (v) GR.ready.push(() => done(dress(st, li, cx, cy, Q, v))); else done(null); }; }
    else job = { g: paint(I, noises()), done: v => done(dress(st, li, cx, cy, Q, v)) };
  };
  GR.ready = [];
  /* once a frame: finish one piece that has come back, or paint on for a few milliseconds */
  GR.tick = function (ms) {
    if (GR.ready.length) { GR.ready.shift()(); return; }
    if (!job) return; const end = performance.now() + ms, j = job; let r; do { r = j.g.next(); } while (!r.done && performance.now() < end); if (r.done) { job = null; j.done(r.value); }
  };
  /* the whole world at one dot a tile, to stand in until a piece is painted */
  GR.sketch = function (st, li) {
    const L = st.layers[li], c = A.canvas(L.w, L.h), g = c.getContext('2d'), im = g.createImageData(L.w, L.h), d = im.data, w = hx(WATERS[li] || WATERS[0])[1];
    for (let i = 0; i < L.w * L.h; i++) { const t = S.TCODES[L.t[i]], ob = S.OB_NAMES[L.ob[i]], k = t === 'water' ? w : MASS[ob] === 1 ? P.rgb((ROCK[t] || ROCK.grass)[1]) : MASS[ob] === 2 ? P.rgb(WOODF[t] || WOODF.grass) : P.rgb((TONES[t] || TONES.grass)[1]); d[i * 4] = k[0]; d[i * 4 + 1] = k[1]; d[i * 4 + 2] = k[2]; d[i * 4 + 3] = t === 'void' ? 0 : 255; }
    g.putImageData(im, 0, 0); return c;
  };
  GR.MASS = MASS;

  /* ======================= air over the land: cloud shadows, clouds, light on the water ======================= */
  let shadeC = null, cloudC = null, glint = null;
  /* soft cloud shadows, a tile that repeats */
  GR.cloudShade = function () { if (shadeC) return shadeC; const n = 256, c = A.canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), N = P.noise('fbm'); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = P.sst(0.02, 0.34, N[(y * 2) * 512 + x * 2]), q = (y * n + x) * 4; im.data[q] = 18; im.data[q + 1] = 20; im.data[q + 2] = 52; im.data[q + 3] = v * 92; } g.putImageData(im, 0, 0); return (shadeC = c); };
  /* a few heaped clouds seen from above and to the south, lit from the west */
  GR.clouds = function () { if (cloudC) return cloudC; cloudC = [];
    for (let s = 0; s < 4; s++) { const w = 300, h = 170, c = A.canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), N = P.noise('fbm'), N2 = P.noise('fbm2'), den = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x / w * 2 - 1), v = (y / h * 2 - 1), e = 1 - Math.hypot(u, v * (v > 0 ? 1.25 : 1)); den[y * w + x] = SU.clamp((e * 1.15 + P.samp(N, x * 1.3 + s * 131, y * 1.9 + s * 77) * 1.5 + P.samp(N2, x * 4 + s * 50, y * 5) * 0.4 - 0.3) * 2, 0, 1.5) * P.sst(0, 0.16, e); }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = den[i], q = i * 4; if (a < 0.01) continue; let occ = 0; for (let k = 1; k < 6; k++) { const xx = x - k * k * 1.6 | 0, yy = y - k * k * 1.1 | 0; if (xx >= 0 && yy >= 0) occ += den[yy * w + xx]; } const l = Math.exp(-occ * 0.34); im.data[q] = 126 + 129 * l; im.data[q + 1] = 132 + 116 * l; im.data[q + 2] = 168 + 62 * l; im.data[q + 3] = 235 * P.sst(0.05, 0.9, a); }
      g.putImageData(im, 0, 0); cloudC.push(c); }
    return cloudC; };
  /* the Sunear'Zikhron from above: cloud wound tight round a clear eye, its arms torn by the wind */
  let stormC = null;
  GR.storm = function () { if (stormC) return stormC; const n = 560, c = A.canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), N = P.noise('fbm'), N2 = P.noise('fbm2'), RG = P.noise('ridge'), den = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + 0.5) / n * 2 - 1, Y = (y + 0.5) / n * 2 - 1, r = Math.hypot(X, Y); if (r > 1 || r < 0.1) continue; const th = Math.atan2(Y, X), w = th + Math.log(r + 0.04) * 2.5, arm = 0.5 + 0.5 * Math.cos(w * 3 + P.samp(N, X * 150, Y * 150) * 2.2), u = th / Math.PI * 256, sp = (w / Math.PI * 256);
      const tex = P.samp(N, sp * 2, r * 210) * 0.9 + P.samp(N2, sp * 4, r * 520) * 0.5, wall = P.sst(0.15, 0.2, r) * P.sst(0.5, 0.2, r);
      den[y * n + x] = SU.clamp((arm * (1.15 - r * 0.45) + wall * 0.9 + tex * 1.05 + P.samp(N2, X * 420, Y * 420) * 0.3 - 0.12 - P.sst(0.62, 1, r) * 0.9) * 1.25, 0, 1.6) * P.sst(0.125, 0.18, r) * P.sst(1, 0.82, r); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = den[i], q = i * 4; if (a < 0.01) continue; let occ = 0; const X = (x / n - 0.5), Y = (y / n - 0.5), r = Math.hypot(X, Y) || 1, ix = X / r, iy = Y / r; for (let k = 1; k < 7; k++) { const xx = Math.round(x + ix * k * k * 0.55 - 0), yy = Math.round(y + iy * k * k * 0.55), xz = x - k * 2, yz = y - k * 2; if (xx > 0 && yy > 0 && xx < n && yy < n) occ += Math.max(0, den[yy * n + xx] - a * 0.55); if (xz > 0 && yz > 0) occ += Math.max(0, den[yz * n + xz] - a * 0.6) * 0.6; }
      const l = Math.exp(-occ * 0.85) * (0.45 + 0.55 * P.sst(0.15, 1.1, a)); im.data[q] = 44 + 206 * l; im.data[q + 1] = 48 + 192 * l; im.data[q + 2] = 88 + 148 * l; im.data[q + 3] = 252 * P.sst(0.03, 0.6, a); }
    g.putImageData(im, 0, 0); return (stormC = c); };
  GR.glint = function () { if (glint) return glint; const n = 256, c = A.canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), N = P.noise('ridge'); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = P.sst(0.56, 0.95, N[((y * 4) & 511) * 512 + ((x * 2) & 511)]), q = (y * n + x) * 4; im.data[q] = 255; im.data[q + 1] = 244; im.data[q + 2] = 214; im.data[q + 3] = v * 255; } g.putImageData(im, 0, 0); return (glint = c); };
})(typeof window !== 'undefined' ? window : globalThis);

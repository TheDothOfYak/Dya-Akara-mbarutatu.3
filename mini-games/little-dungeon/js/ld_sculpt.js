// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   LITTLE DUNGEON — js/ld_sculpt.js
   A little sculptor. Creatures are modelled in code from round
   lumps and tubes: every lump has a height, neighbours melt into
   each other, a skin (fur, scales, feathers, shell, stone, nut)
   is pressed into the surface, and the whole is then lit by the
   light of the place it stands in, with shadows thrown from one
   part onto the next. Each part is made once and kept, and
   ld_beasts.js moves the parts about like a puppet.
   Looks only: nothing here touches the rules of the game.
   ============================================================ */
(function () {
  'use strict';
  const FX = window.FX, K = window.PR.paint, LD = window.LD = window.LD || {};
  const SC = LD.sculpt = {};
  const TAU = Math.PI * 2, { clamp, lerp, ss, nz, mix, mul, css, hash } = K, rgb = K.rgb;

  let chain = 0;
  /* a lump, and a tube through points [x, y, radius, height] */
  SC.E = (x, y, rx, ry, o) => { o = o || {}; return { x, y, rx, ry, r: o.r || 0, z: o.z || 0, d: o.d == null ? Math.min(rx, ry) : o.d, m: o.m || 0, k: o.k }; };
  SC.T = (pts, o) => {
    o = o || {}; const out = [], ch = ++chain;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; out.push({ t: 1, x: a[0], y: a[1], r1: a[2], x2: b[0], y2: b[1], r2: b[2], z: (a[3] || 0) + (o.z || 0), z2: (b[3] || 0) + (o.z || 0), m: o.m || 0, k: o.k, f: o.f || 1, ch }); }
    return out;
  };
  /* a smooth curve through a few points, for tubes */
  SC.curve = (p, n) => {
    const out = [], L = p.length - 1; n = n || 5;
    for (let i = 0; i < L; i++) for (let j = 0; j < n; j++) { const t = j / n, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(L, i + 2)]; out.push([0, 1, 2, 3].map(q => { const A = a[q] || 0, B = b[q] || 0, C = c[q] || 0, D = d[q] || 0; return 0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); })); }
    out.push(p[L].concat(p[L].length < 4 ? [0] : [])); return out;
  };

  /* ---------------- skins: how high the surface stands, and how dark it is ---------------- */
  const out2 = [0, 1];
  const TEX = {
    skin(x, y) { out2[0] = (nz(x * 0.0024, y * 0.0024) - 0.5) * 4 + (nz(x * 0.009, y * 0.009) - 0.5) * 0.7; out2[1] = 0.9 + nz(x * 0.005 + 0.3, y * 0.005) * 0.2; },
    fur(x, y) { const s = nz(x * 0.050 + y * 0.012, y * 0.010 - x * 0.004), f = nz(x * 0.13 + y * 0.03, y * 0.022); out2[0] = (s - 0.5) * 9 + (f - 0.5) * 5; out2[1] = 0.72 + s * 0.3 + f * 0.26; },
    scale(x, y, m) { const s = m.s || 9, row = Math.floor(y / (s * 0.62)), u = (x / s + (row & 1) * 0.5), cu = u - Math.floor(u) - 0.5, v = y / (s * 0.62) - row; const d = Math.hypot(cu * 1.7, (v - 0.1) * 0.8), h = clamp(1 - d, 0, 1); out2[0] = h * s * 0.30; out2[1] = 0.62 + ss(0.05, 0.6, h) * 0.45 + (hash(row * 13.1 + Math.floor(u) * 7.7) - 0.5) * 0.14; },
    feather(x, y, m) { const s = m.s || 12, row = Math.floor((y + x * 0.35) / (s * 0.72)), u = x / s + (row & 1) * 0.5, cu = u - Math.floor(u) - 0.5, v = (y + x * 0.35) / (s * 0.72) - row, d = Math.hypot(cu * 1.8, v * 0.9), h = clamp(1.05 - d, 0, 1), barb = nz(x * 0.12 + y * 0.05, y * 0.03); out2[0] = h * s * 0.16 + (barb - 0.5) * 1.6; out2[1] = 0.74 + ss(0, 0.45, h) * 0.26 + (barb - 0.5) * 0.16; },
    shell(x, y, m) { const X = x - (m.cx || 0), Y = y - (m.cy || 0), a = Math.atan2(Y, X), d = Math.hypot(X, Y), q = d / (m.s || 15) - a / TAU, f = q - Math.floor(q), g = nz(a * 0.6, d * 0.012); out2[0] = Math.sin(f * Math.PI) * 6.5 + Math.sin(a * 22 + d * 0.05) * 0.7 + (g - 0.5) * 3; out2[1] = 0.55 + ss(0, 0.32, Math.min(f, 1 - f) * 1.6) * 0.45 + (g - 0.5) * 0.3; },
    plate(x, y, m) { const s = m.s || 26, q = y / s + nz(x * 0.006, y * 0.004) * 0.8 - Math.pow(x / 90, 2) * 0.7, f = q - Math.floor(q), p = nz(x * 0.012, y * 0.012); out2[0] = ss(0, 0.2, f) * 3.4 + (p - 0.5) * 1.6 + ss(0.62, 0.72, p) * 1.1; out2[1] = 0.62 + ss(0, 0.16, f) * 0.34 + (p - 0.5) * 0.24; },
    stone(x, y, m) {
      const s = m.s || 26, gx = Math.floor(x / s), gy = Math.floor(y / s); let a = 9, b = 9, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const h = hash((gx + i) * 17.3 + (gy + j) * 91.7), h2 = hash(h * 733), d = Math.hypot((gx + i + 0.15 + h * 0.7) - x / s, (gy + j + 0.15 + h2 * 0.7) - y / s); if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d; }
      const c = ss(0, 0.16, b - a), n = nz(x * 0.03, y * 0.03), f = nz(x * 0.09, y * 0.09); out2[0] = c * 5 + (id - 0.5) * 6 + (n - 0.5) * 6 + (f - 0.5) * 2; out2[1] = 0.48 + c * 0.42 + (f - 0.5) * 0.3 + (id - 0.5) * 0.16;
    },
    carved(x, y, m) { TEX.skin(x, y); const a = nz(x * 0.0022 + 0.2, y * 0.0022), w = Math.abs(((a * 11) % 1) - 0.5), k2 = Math.abs(Math.sin(x * 0.085 + a * 3) * Math.sin(y * 0.085 + a * 2)), g = Math.min(ss(0.0, 0.09, w), ss(0.02, 0.12, k2)); out2[0] += g * 3.2 + (nz(x * 0.012, y * 0.012) - 0.5) * 1.6; out2[1] = 0.45 + g * 0.55; m._g = 1 - g; },
    nut(x, y) { const g = nz(x * 0.012, y * 0.0016), f = nz(x * 0.034, y * 0.004); out2[0] = (g - 0.5) * 1.5 + (f - 0.5) * 0.7; out2[1] = 0.88 + g * 0.16 + (f - 0.5) * 0.12; },
    cap(x, y, m) { const s = m.s || 10, a = (x + y * 1.15) / s, b = (x - y * 1.15) / s, u = a - Math.floor(a) - 0.5, v = b - Math.floor(b) - 0.5, d = Math.max(Math.abs(u), Math.abs(v)), h = 1 - d * 2; out2[0] = Math.sqrt(clamp(h, 0, 1)) * 3.6; out2[1] = 0.5 + ss(0, 0.5, h) * 0.5 + (hash(Math.floor(a) * 5.1 + Math.floor(b) * 11.3) - 0.5) * 0.18; },
    cloth(x, y) { const n = nz(x * 0.0055, y * 0.002), w = nz(x * 0.06, y * 0.06); out2[0] = (n - 0.5) * 6 + (w - 0.5) * 0.4; out2[1] = 0.86 + (n - 0.5) * 0.3 + (w - 0.5) * 0.12; },
    wood(x, y) { const n = nz(x * 0.016, y * 0.0026), f = nz(x * 0.05, y * 0.007); out2[0] = (n - 0.5) * 2.4 + (f - 0.5) * 0.9; out2[1] = 0.74 + n * 0.3 + (f - 0.5) * 0.24; },
    none() { out2[0] = 0; out2[1] = 1; },
  };
  SC.TEX = TEX;

  /* ================= make one part =================
     part.b lumps, part.m skins [{ c, c2, tex, pat(x, y) -> 0..1 towards c2, gloss, glow }]
     L: the light of the place. side: -1 when the finished figure will be drawn mirrored. */
  SC.bake = function (part, L, q, side) {
    const list = [].concat.apply([], part.b.map(b => Array.isArray(b) ? b : [b])), K0 = part.k == null ? 9 : part.k;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(b => { if (b.t) { const R = Math.max(b.r1, b.r2); b.bx = [Math.min(b.x, b.x2) - R, Math.min(b.y, b.y2) - R, Math.max(b.x, b.x2) + R, Math.max(b.y, b.y2) + R]; } else { const R = b.r ? Math.max(b.rx, b.ry) : 0, a = R || b.rx, c = R || b.ry; b.bx = [b.x - a, b.y - c, b.x + a, b.y + c]; } x0 = Math.min(x0, b.bx[0]); y0 = Math.min(y0, b.bx[1]); x1 = Math.max(x1, b.bx[2]); y1 = Math.max(y1, b.bx[3]); });
    x0 -= 3; y0 -= 3; x1 += 3; y1 += 3;
    const w = Math.ceil((x1 - x0) * q), h = Math.ceil((y1 - y0) * q), N = w * h, H = new Float32Array(N).fill(-999), A = new Float32Array(N), M = new Uint8Array(N), W = new Float32Array(N).fill(1), M2 = new Uint8Array(N), MB = new Float32Array(N), OW = new Uint16Array(N);
    list.forEach(b => {
      const ax = Math.max(0, Math.floor((b.bx[0] - x0) * q) - 2), bx = Math.min(w - 1, Math.ceil((b.bx[2] - x0) * q) + 2), ay = Math.max(0, Math.floor((b.bx[1] - y0) * q) - 2), by = Math.min(h - 1, Math.ceil((b.bx[3] - y0) * q) + 2), k = b.k == null ? K0 : b.k;
      const ca = Math.cos(b.r || 0), sa = Math.sin(b.r || 0), dx = b.t ? b.x2 - b.x : 0, dy = b.t ? b.y2 - b.y : 0, LL = dx * dx + dy * dy || 1, rag = /fur|feather/.test(part.m[b.m].tex) ? part.rag || 0 : 0, id = (b.ch || ++chain) & 65535;
      for (let py = ay; py <= by; py++) for (let px = ax; px <= bx; px++) {
        const X = px / q + x0, Y = py / q + y0; let d, hh, R;
        if (b.t) { const t = clamp(((X - b.x) * dx + (Y - b.y) * dy) / LL, 0, 1); R = lerp(b.r1, b.r2, t); d = Math.hypot(X - b.x - dx * t, Y - b.y - dy * t) / R; hh = lerp(b.z, b.z2, t); if (rag) d += (nz(X * 0.034, Y * 0.007) - 0.42) * rag / R * 9; if (d > 1 + 1 / R) continue; hh += R * b.f * Math.sqrt(Math.max(0, 1 - d * d)); }
        else { const U = X - b.x, V = Y - b.y, u = (U * ca + V * sa) / b.rx, v = (-U * sa + V * ca) / b.ry; d = Math.sqrt(u * u + v * v); R = Math.min(b.rx, b.ry); if (rag) d += (nz(X * 0.034, Y * 0.007) - 0.42) * rag / R * 9; if (d > 1 + 1 / R) continue; hh = b.z + b.d * Math.sqrt(Math.max(0, 1 - d * d)); }
        const i = py * w + px, cov = clamp((1 - d) * R * q + 0.6, 0, 1); if (cov <= 0) continue;
        if (H[i] < -900) { H[i] = hh; M[i] = b.m; A[i] = cov; OW[i] = id; continue; }
        if (OW[i] === id) { if (hh > H[i]) H[i] = hh; if (cov > A[i]) A[i] = cov; continue; }
        const t = clamp(0.5 + 0.5 * (hh - H[i]) / k, 0, 1) * (cov < 1 ? cov : 1), c = 4 * t * (1 - t);
        W[i] = Math.min(W[i] * (1 - 0) , 1) * (1 - 0.42 * c * (t < 1 ? 1 : 0)); if (t > 0.98) W[i] = 1; if (t > 0.5) OW[i] = id;
        if (b.m !== M[i]) { if (t > 0.5) { M2[i] = M[i]; M[i] = b.m; MB[i] = 1 - t; } else { M2[i] = b.m; MB[i] = t; } }
        H[i] = lerp(H[i], hh, t) + k * t * (1 - t) * 0.5; if (cov > A[i]) A[i] = cov;
      }
    });
    /* press the skins in */
    const D = new Float32Array(N), HB = new Float32Array(N), GL = new Float32Array(N), mats = part.m;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { if (A[i] <= 0) continue; const m = mats[M[i]]; TEX[m.tex || 'skin'](x / q + x0, y / q + y0, m); HB[i] = H[i] + out2[0] * (m.amp == null ? 1 : m.amp); D[i] = out2[1]; if (m._g != null) GL[i] = m._g; }
    mats.forEach(m => { m._c = rgb(m.c); m._d = rgb(m.c2 || m.c); m._e = m.glow ? rgb(m.glow) : null; });
    const dir = L.dir * (side < 0 ? -1 : 1), kl = [dir * 0.56, -0.60, 0.57], fl = [-dir * 0.72, 0.05, 0.42], sky = mix(L.sky[1], '#ffffff', 0.15), hx = kl[0], hy = kl[1], sl = kl[2] / Math.hypot(hx, hy), rim = L.rim || mix(L.haze, L.sunCol, 0.4), top = y1 - y0;
    const c = FX.canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), o = im.data, S = [3, 7, 13, 22, 34].map(s => s * q);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (A[i] <= 0) continue;
      const hh = HB[i], at = (dx, dy) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) return hh - 2.2; const j = Y * w + X; return A[j] <= 0 ? hh - 2.2 : clamp(HB[j], hh - 5, hh + 5); };
      let nx = (at(-1, 0) - at(1, 0)) * q * 0.5, ny = (at(0, -1) - at(0, 1)) * q * 0.5, nzv = 1; const l = 1 / Math.sqrt(nx * nx + ny * ny + 1); nx *= l; ny *= l; nzv = l;
      let sh = 0; for (let s = 0; s < 5; s++) { const X = Math.round(x + hx * S[s]), Y = Math.round(y + hy * S[s]); if (X < 0 || Y < 0 || X >= w || Y >= h) break; const j = Y * w + X; if (A[j] <= 0) continue; const dif = H[j] - H[i] - S[s] / q * sl * 0.82; if (dif > sh) sh = dif; }
      const cast = 1 - clamp(sh * 0.16, 0, 0.82), nl = nx * kl[0] + ny * kl[1] + nzv * kl[2], X = x / q + x0, Y = y / q + y0, m = mats[M[i]];
      let base = m.pat ? mix(m._c, m._d, clamp(m.pat(X, Y, nx, ny), 0, 1)) : m._c; if (MB[i] > 0) { const n = mats[M2[i]]; base = mix(base, n.pat ? mix(n._c, n._d, clamp(n.pat(X, Y, nx, ny), 0, 1)) : n._c, clamp(MB[i], 0, 1)); }
      const ao = W[i] * (0.80 + 0.20 * nzv), kd = clamp(nl * 0.92 + 0.08, 0, 1) * cast;
      const T = L.tone(base, clamp(kd * 1.06, 0, 1)), dk = D[i] * ao;
      const f2 = Math.max(0, nx * fl[0] + ny * fl[1] + nzv * fl[2]), rm = Math.pow(1 - nzv, 2.1) * clamp(-nx * dir * 0.9 - ny * 0.45 + 0.1, 0, 1), up = clamp(-ny * 0.7 + 0.25, 0, 1);
      const hv = clamp(nl * 0.72 + nzv * 0.55, 0, 1), sp = (m.gloss || 0) * Math.pow(hv > 1 ? 1 : hv, m.sharp || 26) * cast, lowK = 1 - 0.20 * ss(0.62, 1, y / h) * (part.low == null ? 1 : part.low);
      for (let n = 0; n < 3; n++) {
        let v = T[n] * dk * lowK + base[n] / 255 * (sky[n] * up * 0.16 + f2 * L.haze[n] * 0.10) * dk + rim[n] * rm * 0.62 * (0.5 + 0.5 * ao) + L.sunCol[n] * sp * 0.9;
        if (m._e) { const e = m.eg ? m.eg(X, Y) : GL[i]; v += m._e[n] * e * (m.ge || 0.8); }
        o[i * 4 + n] = v;
      }
      o[i * 4 + 3] = 255 * A[i];
    }
    g.putImageData(im, 0, 0);
    if (part.after) { g.save(); g.scale(q, q); g.translate(-x0, -y0); part.after(g, L); g.restore(); }
    return { c, x: x0, y: y0, w: w / q, h: h / q };
  };
  /* a part drawn with a brush instead: wings, blades, fins */
  SC.brush = function (part, L, q, side) {
    const [x0, y0, x1, y1] = part.box, c = FX.canvas((x1 - x0) * q, (y1 - y0) * q), g = c.getContext('2d'); g.scale(q, q); g.translate(-x0, -y0); g.lineCap = g.lineJoin = 'round'; part.draw(g, L, side); return { c, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  /* ---------------- brushes ---------------- */
  /* a limb that moves every frame: a ribbon with a dark side and a lit side */
  SC.vine = function (g, pts, w0, w1, R, leaf) {
    FXribbon(g, pts, w0 + 1.6, w1 + 1.2, R[0], 0, 0); FXribbon(g, pts, w0, w1, R[1], 0, 0); FXribbon(g, pts, w0 * 0.55, w1 * 0.5, R[2], R.dx * w0 * 0.2, -w0 * 0.2); FXribbon(g, pts, w0 * 0.2, w1 * 0.2, R[3], R.dx * w0 * 0.28, -w0 * 0.28);
    if (leaf) for (let i = 3; i < pts.length - 1; i += leaf) { const p = pts[i], q = pts[i - 1], a = Math.atan2(p[1] - q[1], p[0] - q[0]) + (i & 1 ? 1 : -1) * 1.1; leafAt(g, p[0], p[1], a, 13, 5, i & 1 ? R[2] : R[1], R[3]); }
  };
  function FXribbon(g, pts, a, b, col, ox, oy) { g.fillStyle = col; const L = [], Q = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], an = Math.atan2(q[1] - o[1], q[0] - o[0]) + Math.PI / 2, w = lerp(a, b, i / (pts.length - 1)) / 2; L.push([p[0] + ox + Math.cos(an) * w, p[1] + oy + Math.sin(an) * w]); Q.push([p[0] + ox - Math.cos(an) * w, p[1] + oy - Math.sin(an) * w]); } g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); const e = pts[pts.length - 1]; g.arc(e[0] + ox, e[1] + oy, b / 2, 0, TAU); Q.reverse().forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fill(); }
  function leafAt(g, x, y, a, l, w, col, hi) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -w, l, 0); g.quadraticCurveTo(l * 0.4, w, 0, 0); g.fill(); g.strokeStyle = hi; g.lineWidth = 0.8; g.beginPath(); g.moveTo(1, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); }
  SC.leafAt = leafAt;
  SC.vineRamp = (L, a, b, side) => { const R = [css(L.tone(mix(a, '#0a1410', 0.5), 0.05)), css(L.tone(a, 0.4)), css(L.tone(mix(a, b, 0.42), 0.66)), css(L.tone(mix(a, b, 0.9), 0.86))]; R.dx = L.dir * (side < 0 ? -1 : 1); return R; };
  /* a row of teeth along a line */
  SC.teeth = function (g, x0, y0, x1, y1, n, len, L, bend) {
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t) + (bend || 0) * Math.sin(t * Math.PI), w = Math.hypot(x1 - x0, y1 - y0) / n * 0.52, l = len * (0.7 + hash(i * 3.3 + x0) * 0.5); const gr = g.createLinearGradient(x - w, y, x + w, y); gr.addColorStop(0, css(L.tone('#cfc0a0', 0.55))); gr.addColorStop(0.6, css(L.tone('#fff6e0', 1))); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.3, y + l * 0.6, x, y + l); g.quadraticCurveTo(x + w * 0.5, y + l * 0.5, x + w, y); g.fill(); }
  };
  /* one long feather, root at 0,0 pointing along +x */
  SC.quill = function (g, x, y, a, l, w, c1, c2, L, tip) {
    g.save(); g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, css(L.tone(c1, 1))); gr.addColorStop(0.5, css(L.tone(mix(c1, c2, 0.4), 0.7))); gr.addColorStop(1, css(L.tone(c2, 0.25)));
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -w * 0.3); g.bezierCurveTo(l * 0.3, -w, l * 0.75, -w * 0.9, l, w * 0.1); g.bezierCurveTo(l * 0.8, w * 0.9, l * 0.3, w, 0, w * 0.4); g.fill();
    if (tip) { const t2 = g.createLinearGradient(l * 0.6, 0, l, 0); t2.addColorStop(0, css(rgb(tip), 0)); t2.addColorStop(1, css(L.tone(tip, 0.6), 0.9)); g.fillStyle = t2; g.fill(); }
    g.strokeStyle = css(L.tone(mix(c1, '#ffffff', 0.4), 0.95), 0.8); g.lineWidth = Math.max(0.6, w * 0.1); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.6, -w * 0.12, l * 0.97, w * 0.05); g.stroke();
    g.strokeStyle = css(L.tone(c2, 0.1), 0.28); g.lineWidth = 0.6; for (let i = 3; i < 12; i++) { const X = l * i / 12.5; g.beginPath(); g.moveTo(X, 0); g.lineTo(X + w * 0.5, -w * 0.62); g.moveTo(X, 0); g.lineTo(X + w * 0.5, w * 0.62); g.stroke(); }
    g.restore();
  };
  /* a living eye */
  SC.eye = function (g, e, blink, lx) {
    const r = e.r; g.save(); g.translate(e.x, e.y); if (e.rot) g.rotate(e.rot); g.scale(1, Math.max(0.06, 1 - blink));
    g.fillStyle = 'rgba(10,6,8,.78)'; g.beginPath(); g.ellipse(0, 0, r * 1.18, r * (e.sq || 1) * 1.18, 0, 0, TAU); g.fill();
    if (e.c) { const gr = g.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r); gr.addColorStop(0, e.hi || '#fff6cc'); gr.addColorStop(0.45, e.c); gr.addColorStop(1, e.lo || '#2a1408'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r, r * (e.sq || 1), 0, 0, TAU); g.fill(); g.fillStyle = '#090507'; g.beginPath(); g.ellipse(r * 0.16, 0, r * (e.slit ? 0.2 : 0.46), r * (e.slit ? 0.82 : 0.46) * (e.sq || 1), 0, 0, TAU); g.fill(); }
    else { const gr = g.createRadialGradient(r * 0.2, r * 0.3, 0, 0, 0, r); gr.addColorStop(0, '#4a3630'); gr.addColorStop(1, '#0c0809'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r, r * (e.sq || 1), 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(lx * r * 0.34, -r * 0.38, r * 0.26, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(-lx * r * 0.36, r * 0.36, r * 0.14, 0, TAU); g.fill();
    g.restore();
  };
})();

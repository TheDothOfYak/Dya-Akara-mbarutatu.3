// © 2026 Isaac Flake. All Rights Reserved.
// v3s40 (3.30.0): the Heart Chamber as a void (McKay). Its water is near-black; the Leviathan is lit by its own glow so
// it can always be seen; most of its attacks give off light; sparse light-blue specks, some drifting and some
// twinkling, each with a faint glow.
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world;
  if (!E || !WD) return;
  const LEV = 'gemscale_leviathan', HC = 33;
  const inRock = () => WD.def && WD.def.id === 'rock';
  const arena = () => { const c = WD.meta && WD.meta.arena, T = RW.TILE; return c ? { cx: c.cx * T + 8, cy: c.cy * T + 8, rx: c.rx * T, ry: c.ry * T } : null; };

  // ---- near-black water: laid over the chamber's water right after it is drawn, before the guardians and the Leviathan ----
  let pend = null;
  const darkFill = (g, cam) => { const a = arena(); if (!a) return; g.save(); g.fillStyle = 'rgba(1,2,7,0.82)'; g.beginPath(); g.ellipse(a.cx - Math.round(cam.x), a.cy - Math.round(cam.y), a.rx + 40, a.ry + 40, 0, 0, 6.283); g.fill(); g.restore(); };
  const inner = WD.drawWater;
  WD.drawWater = function (g, cam) {
    if (!inRock() || !arena()) return inner.apply(this, arguments);
    pend = { g, cam }; let r;
    try { r = inner.apply(this, arguments); } finally { if (pend) { pend = null; if (!(E.boss && E.boss.sp === LEV)) darkFill(g, cam); } }
    return r;
  };
  // v3s4 draws the guardians through RW.v3pix just after the water, then the Leviathan: the dark goes in first
  if (RW.v3pix) { const bpix = RW.v3pix; RW.v3pix = function (g) { if (pend && pend.g === g) { const p = pend; pend = null; darkFill(g, p.cam); } return bpix.apply(this, arguments); }; }
  // in case v3pix isn't there, the Leviathan's own drawing does it
  if (RW.v3levDraw) { const bd = RW.v3levDraw; RW.v3levDraw = function (g, b) { if (pend && pend.g === g) { const p = pend; pend = null; darkFill(g, p.cam); } const r = bd.apply(this, arguments); glow(b); return r; }; }

  // ---- the Leviathan lit by its own glow (McKay): the whole body faintly visible, its glowing parts (eyes, seams, gems,
  // cracks, the heart) shine over the dark, and they light only the water right around them ----
  const GF = { 1: 0, 2: 0.21, 3: 0.45, 4: 0.36 }, LF = { 1: 0, 2: 0.21, 3: 0.45, 4: 0.69 };   /* McKay: everything 40% less bright (3.39) */   // LF: the light it gives off (McKay: stage 4's glow gives off more light)   // McKay: how strongly each stage glows (stage 2 a lot less, stage 4 less)
  const GLOW = { 1: [0.32, 0.62, 0.56], 2: [0.5, 0.66, 0.84], 3: [0.45, 0.7, 0.66], 4: [0.6, 0.28, 0.14] };
  function glow(b) {
    if (!b || !b.segs || b.dead || !RW.fx || (b.fx || []).some((f) => f.type === 'v3hide')) return;
    const c = GLOW[b.stage] || GLOW[1];
    // McKay: stage 1 is all but black, only its eye glows; stages 2-4 glow more
    if (b.stage !== 1) for (let i = 0; i < b.segs.length; i += 2) { const s = b.segs[i], k = (0.72 - 0.25 * (i / b.segs.length)) * (LF[b.stage] || 1); RW.fx.light(s.x, s.y, c[0] * k, c[1] * k, c[2] * k); }   /* 3.39 McKay: its glowing parts radiate light (stronger, every other length) */
    const h = { x: b.x + b.w / 2, y: b.y + b.h / 2 }; RW.fx.light(h.x, h.y, 0.45, 0.12, 0.08);   /* the burning eye */
    if (b.stage === 4) { const s = b.segs[HC], hb = b.v3heart || 0; RW.fx.light(s.x, s.y, 0.6 + 0.4 * hb, 0.25 + 0.2 * hb, 0.1); }
  }
  // the glowing colours of each stage (the sprites are painted from fixed palettes, so the match is exact)
  let hot = null;
  const rgbKey = (h) => { h = String(h || ''); if (h[0] !== '#' || h.length < 7) return null; return (parseInt(h.slice(1, 3), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(5, 7), 16); };
  function hotSet() {
    if (hot) return hot; hot = new Set(); const LA = RW.v3levArt; if (!LA) return hot;
    const add = (c) => { [].concat(c || []).forEach((x) => { const k = rgbKey(x); if (k != null) hot.add(k); }); };
    [1, 2, 3, 4].forEach((st) => { const T = LA.THEMES[st] || {}; add(T.seam); add(T.gems); add(T.eye); add(T.crack); });
    if (RW.v3levT4D) { const T = RW.v3levT4D(); add(T.seam); add(T.crack); add((T.fin || [])[2]); }   /* 3.39: stage 4's fin edges glow too */
    // the same colours as v3s38 dims them (x0.6) for stages 2-4
    Array.from(hot).forEach((k) => { hot.add((Math.round((k >> 16 & 255) * 0.6) << 16) | (Math.round((k >> 8 & 255) * 0.6) << 8) | Math.round((k & 255) * 0.6)); });
    return hot;
  }
  RW.v3levHot = hotSet;   // v3s38's darkening leaves these colours alone
  const emis = new WeakMap();
  const emis1 = new WeakMap(), eyeOnly = () => { const S = new Set(), T = (RW.v3levArt && RW.v3levArt.THEMES[1]) || {}; [].concat(T.eye || [], ['#ff2a14', '#ffc0a0', '#7a1008']).forEach((x) => { const k = rgbKey(x); if (k != null) S.add(k); }); return S; };
  function emissive(img, onlyEye) {
    const MEM = onlyEye ? emis1 : emis; let c = MEM.get(img); if (c !== undefined) return c;
    c = null;
    try { const w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const q = cv.getContext('2d', { willReadFrequently: true }); q.drawImage(img, 0, 0);
      const d = q.getImageData(0, 0, w, h), D = d.data, H = onlyEye ? eyeOnly() : hotSet(); let any = 0;
      for (let i = 0; i < D.length; i += 4) { if (D[i + 3] > 0 && H.has((D[i] << 16) | (D[i + 1] << 8) | D[i + 2])) any = 1; else D[i + 3] = 0; }
      if (any) { q.putImageData(d, 0, 0); c = cv; } } catch (e) { c = null; }
    MEM.set(img, c); return c;
  }
  // molten cracks for stage 4: [the cooler crack colours, the hot core that pulses], from how deep inside the crack each pixel is
  const molt = new WeakMap();
  function molten(img) {
    let m = molt.get(img); if (m !== undefined) return m; m = null; const e = emissive(img, false);
    if (e) try { const w = e.width, h = e.height, D = e.getContext('2d').getImageData(0, 0, w, h).data, a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[(y * w + x) * 4 + 3] > 0 ? 1 : 0);
      const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, c0 = mk(), c1 = mk(), q0 = c0.getContext('2d'), q1 = c1.getContext('2d'), i0 = q0.createImageData(w, h), i1 = q1.createImageData(w, h);
      const put = (I, i, r, gg, bb) => { I.data[i] = r; I.data[i + 1] = gg; I.data[i + 2] = bb; I.data[i + 3] = 255; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!a(x, y)) continue; const i = (y * w + x) * 4; let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += a(x + dx, y + dy);
        if (n <= 3) put(i0, i, 104, 14, 6); else if (n <= 5) put(i0, i, 140, 30, 8); else put(i0, i, 160, 52, 12);   /* McKay: deeper red-orange */   // deep red edge -> orange
        if (n >= 7) put(i1, i, 176, 92, 30); else if (n >= 6) put(i1, i, 164, 62, 16); }                           // the white-yellow heart
      q0.putImageData(i0, 0, 0); q1.putImageData(i1, 0, 0); m = [c0, c1]; } catch (err) { m = null; }
    molt.set(img, m); return m;
  }
  // McKay: stage 4's molten cracks light up its own body: around each crack the plates catch warm light, fading over a few pixels
  const litMemo = new WeakMap();
  function selfLit(img) {
    let L = litMemo.get(img); if (L !== undefined) return L; L = null; const e = emissive(img, false);
    if (e) try { const w = img.width, h = img.height, E0 = e.getContext('2d').getImageData(0, 0, w, h).data, bc = document.createElement('canvas'); bc.width = w; bc.height = h; const bq = bc.getContext('2d'); bq.drawImage(img, 0, 0); const B = bq.getImageData(0, 0, w, h);
      let a = new Float32Array(w * h); for (let i = 0; i < w * h; i++) a[i] = E0[i * 4 + 3] ? 1 : 0;
      const blur = (src, r) => { const t = new Float32Array(w * h), o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s2 = 0, n = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s2 += src[y * w + xx]; n++; } } t[y * w + x] = s2 / n; }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s2 = 0, n = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s2 += t[yy * w + x]; n++; } } o[y * w + x] = s2 / n; } return o; };
      const ff = img.__f || 1; a = blur(blur(blur(a, 12 * ff), 10 * ff), 8 * ff); const D = B.data;
      for (let i = 0; i < w * h; i++) { const j = i * 4; if (!D[j + 3]) continue; const k = Math.min(1, a[i] * (img.__fin ? 9 : 9)) * (img.__fin ? 0.95 : 0.6) * 0.6;   /* fewer glowing pieces, the same light on the body */   /* McKay: the fins glow stronger */   /* McKay: its own colours show (the plates' colour brightened, only a touch of warmth), spreading further */ D[j] = Math.min(255, (D[j] * 2.4 + 26) * k); D[j + 1] = Math.min(255, (D[j + 1] * 2.2 + 10) * k); D[j + 2] = Math.min(255, (D[j + 2] * 2.1 + 4) * k);   /* McKay: really light it */ }
      bq.putImageData(B, 0, 0); L = bc; } catch (err) { L = null; }
    litMemo.set(img, L); return L;
  }
  // McKay (3.39): stage 4's fins glow both ways: lit from inside (the web glows dim red-orange, like light through skin) and
  // molten along their edges; the bone blades glow hot at their roots. Side fins, the torn fan on its back and the blades.
  const finMemo = new WeakMap();
  function finGlow(img) {
    let F = finMemo.get(img); if (F !== undefined) return F; F = null;
    try { const w = img.width, h = img.height, c0 = document.createElement('canvas'); c0.width = w; c0.height = h; const q0 = c0.getContext('2d'); q0.drawImage(img, 0, 0); const S = q0.getImageData(0, 0, w, h).data;
      const isFin = !!img.__fin, ff = img.__f || 1, A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : S[(y * w + x) * 4 + 3]);
      const col = (x, y) => { const i = (y * w + x) * 4; return [S[i], S[i + 1], S[i + 2]]; };
      // the body block starts at the first row that is more than half filled; the fan and blades stand above it
      let top = h; for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if (A(x, y)) n++; if (n > w * 0.5) { top = y; break; } }
      const bone = (x, y) => { if (!A(x, y)) return false; const [r, g2, b2] = col(x, y), mx = Math.max(r, g2, b2), mn = Math.min(r, g2, b2); return mx > 70 && mx - mn < 40; };
      const web = (x, y) => { if (!A(x, y)) return false; if (isFin) return true; if (y >= top - 6 * ff) return false; for (let dy = -2 * ff; dy <= 2 * ff; dy++) for (let dx = -2 * ff; dx <= 2 * ff; dx++) if (bone(x + dx, y + dy)) return false; const [r, g2, b2] = col(x, y); return Math.max(r, g2, b2) > 4; };   /* not the body's top or the blade's outline */
      const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, cL = mk(), cE = mk(), IL = cL.getContext('2d').createImageData(w, h), IE = cE.getContext('2d').createImageData(w, h);
      const put = (I, x, y, r, g2, b2, a) => { const i = (y * w + x) * 4; I.data[i] = r; I.data[i + 1] = g2; I.data[i + 2] = b2; I.data[i + 3] = a; };
      let any = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (web(x, y)) { any = 1; const [r0, g0, b0] = col(x, y); if (Math.max(r0, g0, b0) > 9) put(IL, x, y, 46, 10, 3, 255);   // lit from inside, but the black ribs and lines stay black (McKay)
          const edge = !A(x - 1, y) || !A(x + 1, y) || !A(x, y - 1) || !A(x, y + 1);   /* only the fin's outer edge (less busy) */
          if (false && edge) {   /* McKay: the fins' outline doesn't glow */ if ((x * 7 + y * 3) % 5 === 0) put(IE, x, y, 170, 80, 26, 255); else if ((x + y) % 2) put(IE, x, y, 150, 40, 12, 255); else put(IE, x, y, 112, 20, 8, 255); } }
        else if (!isFin && bone(x, y) && y < top + 4 * ff && y >= top - 12 * ff) { any = 1; const k = (y - (top - 12 * ff)) / (16 * ff); put(IL, x, y, Math.round(42 + 66 * k), Math.round(14 + 26 * k), Math.round(5 + 7 * k), 255); } }   // the blade's root glows hot, fading up it
      if (any) { cL.getContext('2d').putImageData(IL, 0, 0); cE.getContext('2d').putImageData(IE, 0, 0); F = [cL, cE]; } } catch (err) { F = null; }
    finMemo.set(img, F); return F;
  }
  RW.v3levGlowParts = { selfLit, molten, finGlow };   // (tests and previews)
  function drawGlow(g) {
    const R = RW.v3levRec, b = E.boss; if (!R || !R.length || !b || b.sp !== LEV || b.dead) return;
    const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
    // 3.39 McKay: its glow lights the Leviathan itself up slightly: the whole body added faintly over the dark
    const st1 = (b.stage || 1) === 1;
    const st4 = b.stage === 4;
    if (!st1 && !st4) { g.save(); g.globalCompositeOperation = 'lighter'; for (const [img, x, y, ang, ax, ay, flip, alpha, sc] of R) { g.save(); g.globalAlpha = alpha * (st4 ? 0.08 : 0.26 * (GF[b.stage] || 1)); g.translate(x, y); g.rotate(ang); if (flip) g.scale(1, -1); g.scale(sc, sc); g.drawImage(img, -ax, -ay); g.restore(); } g.restore(); }
    // McKay (3.39): stage 4's glow is no brighter, but molten: the cracks are white-yellow at their hearts, orange, then deep red at the
    // edges, and they pulse and flicker in slow waves along the body (no extra added light on top)
    const now = performance.now() / 1000; let ri = 0;
    for (const [img, x, y, ang, ax, ay, flip, alpha, sc] of R) { ri++; const e = st4 ? molten(img) : emissive(img, st1); if (!e && !st4) continue;
      g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(ang); if (flip) g.scale(1, -1); g.scale(sc, sc);
      if (st4) { const lit = selfLit(img), fg = finGlow(img), fk = 0.75 + 0.25 * Math.sin(now * 3 - ri * 0.4); if (lit || fg) { g.globalCompositeOperation = 'lighter'; if (lit) g.drawImage(lit, -ax, -ay); if (fg) { const a0 = g.globalAlpha; g.globalAlpha = a0 * fk; g.drawImage(fg[0], -ax, -ay); g.globalAlpha = a0; } g.globalCompositeOperation = 'source-over'; if (fg) g.drawImage(fg[1], -ax, -ay); } if (!e) { g.restore(); continue; } g.drawImage(e[0], -ax, -ay); g.globalAlpha = alpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 2.6 - ri * 0.35)) * (0.85 + 0.15 * Math.sin(now * 17 + ri))); g.drawImage(e[1], -ax, -ay); g.restore(); continue; }
      g.drawImage(e, -ax, -ay);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * 0.35 * (st1 ? 1 : GF[b.stage] || 1); g.drawImage(e, -ax, -ay); g.restore(); }
    const H = RW.v3levRecHeart; if (H && RW.v3levHeart) RW.v3levHeart(g, ...H);
    g.imageSmoothingEnabled = sm;
  }  RW.v3levGlowParts.drawGlow = drawGlow;   // (tests and previews)


  // ---- its attacks give off light ----
  const LZ = { fire: [0.8, 0.38, 0.12], ice: [0.4, 0.62, 0.8], mine: [0.6, 0.5, 0.3], blood: [0.25, 0.04, 0.04] };
  if (RW.v3levFxDraw) { const bf = RW.v3levFxDraw; RW.v3levFxDraw = function (g, b) {
    const r = bf.apply(this, arguments);
    const get = (t) => (b.fx || []).find((f) => f.type === t);
    const z = get('v3z'); if (z) z.z.forEach((q, i) => { const c = LZ[q.kind]; if (c && i % 2 === 0) RW.fx.light(q.x, q.y, c[0], c[1], c[2]); });
    const bm = get('v3bm'); if (bm) bm.l.forEach((l) => { if (l.warn) return; for (let k = 0; k <= 6; k++) RW.fx.light(l.ax + (l.bx - l.ax) * k / 6, l.ay + (l.by - l.ay) * k / 6, 0.8, 0.6, 0.5); });
    const cl = get('v3col'), A = arena(); if (cl && A) cl.l.forEach((q) => { if (q.t <= q.warn) return; const c = q.kind === 'light' ? [0.8, 0.85, 0.95] : q.kind === 'bone' ? [0.5, 0.48, 0.42] : [0.85, 0.4, 0.15]; for (let k = 0; k < 4; k++) RW.fx.light(q.x, A.cy - A.ry * 0.6 + k * A.ry * 0.5, c[0], c[1], c[2]); });
    E.shots.forEach((s) => { if (s.v3mine && !(s.warn > 0)) RW.fx.light(s.x, s.y, 0.35, 0.4, 0.5); });
    return r;
  }; }

  // ---- void specks: sparse, light blue; some drift, some twinkle; each glows faintly ----
  let specks = null;
  function make() {
    const a = arena(); if (!a) return []; const out = [];
    for (let i = 0; i < 260; i++) {   /* 3.39 McKay: many more glowing void sparks */ const t = Math.random() * 6.283, u = Math.sqrt(Math.random()); out.push({ x: a.cx + Math.cos(t) * u * a.rx, y: a.cy + Math.sin(t) * u * a.ry, drift: i % 2 === 0, vx: (Math.random() - 0.5) * 10, vy: -2 - Math.random() * 6, ph: Math.random() * 6.283, sp: 0.6 + Math.random() * 1.6, s: Math.random() < 0.25 ? 3 : 2 }); }
    return out;
  }
  let lastT = 0, seedKey = null;
  if (RW.fx && RW.fx.drawOver) { const bo = RW.fx.drawOver; RW.fx.drawOver = function (g, cam, time) {
    const r = bo.apply(this, arguments); if (inRock()) try { drawGlow(g); } catch (e) { /* glow only */ } const a = inRock() && arena(); if (!a || !cam) return r;
    const key = WD.def.store + ':' + a.cx; if (key !== seedKey) { seedKey = key; specks = make(); }
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (lastT || now)); lastT = now;
    const vx0 = cam.x - 200, vy0 = cam.y - 200, vx1 = cam.x + (cam.w || 2400) + 200, vy1 = cam.y + (cam.h || 1600) + 200;
    if (a.cx + a.rx < vx0 - 4000 || a.cx - a.rx > vx1 + 4000) return r;
    g.save(); g.globalCompositeOperation = 'lighter';
    specks.forEach((p, i) => {
      if (p.drift) { p.x += p.vx * dt; p.y += p.vy * dt; const dx = (p.x - a.cx) / a.rx, dy = (p.y - a.cy) / a.ry; if (dx * dx + dy * dy > 1) { p.y = a.cy + a.ry * 0.9; p.x = a.cx + (Math.random() - 0.5) * a.rx * 1.6; } }
      const tw = p.drift ? 0.55 + 0.25 * Math.sin(now * p.sp + p.ph) : Math.max(0, Math.sin(now * p.sp + p.ph)) ** 3;
      if (tw < 0.03) return;
      const x = Math.round(p.x - cam.x), y = Math.round(p.y - cam.y);
      g.globalAlpha = 0.25 * tw; g.fillStyle = '#5aa8ff'; g.fillRect(x - p.s * 2, y - p.s * 2, p.s * 4, p.s * 4);
      g.globalAlpha = 0.9 * tw; g.fillStyle = tw > 0.8 ? '#e8f6ff' : '#9fd4ff'; g.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
      if (i % 3 === 0) RW.fx.light(p.x, p.y, 0.05 * tw, 0.12 * tw, 0.24 * tw);
    });
    g.restore(); return r;
  }; }
})(window.RW);

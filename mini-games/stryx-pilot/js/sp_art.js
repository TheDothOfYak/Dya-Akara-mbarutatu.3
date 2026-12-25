// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   STRYX PILOT — js/sp_art.js
   Drawing a flight. The Tatu and Kalo are painted pixel by pixel
   (continents, seas, mountains, ice and craters from noise, lit
   from Pia'don's star, with glints on the sea, clouds drifting over them and a glow of air round
   them), and up close the land along the horizon rises in
   mountains and trees. The sky behind is a nebula of stars and
   Pia'don's outer cloud. The Eldi ship is bark and ember with gold
   sails and a seed that burns a trail; you are the Stryx at its
   bow. The Waves of Memory are an aurora across the sky.
   Things that glow bloom through js/flake/canvas_fx.js.

   Heavy painting happens once (and the worlds one at a time, so the
   first frame is quick); each frame puts the paintings in place.
   ============================================================ */
(function () {
  'use strict';
  const SP = window.SP, FX = window.FX;
  const A = SP.art = {};
  const TAU = Math.PI * 2;
  const SUN = { x: -0.62, y: -0.55 };          // Pia'don's light comes from the upper left
  const LIGHT = (() => { const z = 0.56; const l = Math.hypot(SUN.x, SUN.y, z); return [SUN.x / l, SUN.y / l, z / l]; })();
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  const glow = new FX.Glow();

  A.LOOKS = {
    velki: { deep: '#0e2e5e', sea: '#2a6aa8', shore: '#d8c890', land: ['#4f8a3a', '#6a9a48', '#8a8a50', '#7a6e5e'], snow: '#f2f4f8', sea0: 0.52, air: '#7ab4ff', cities: 0.6, northMist: true, ice: true, size: 640, seed: 11 },
    xikia: { deep: '#123c56', sea: '#2e7a9a', shore: '#cfc690', land: ['#2f6a2c', '#3f7a34', '#5a7a4a', '#7a7468'], snow: '#eef2f0', sea0: 0.44, air: '#8af0c0', cities: 0.62, northMist: false, ice: true, size: 540, seed: 23 },
    leotik: { deep: '#0e3a2e', sea: '#1e5a4a', shore: '#8a8a5a', land: ['#1f5a26', '#2a6a22', '#3a4a1e', '#3a2a22'], snow: null, sea0: 0.47, air: '#c8f080', cities: 0.9, lava: true, size: 460, seed: 37 },
    kalo: { deep: '#5a5a66', sea: '#7a7a86', shore: '#8a8a94', land: ['#8a8a94', '#9a9aa4', '#6a6a76', '#aeaeb8'], snow: null, sea0: -1, air: '#d8d8ff', cities: 0.8, craters: true, relics: true, size: 300, seed: 51 },
    karn: { deep: '#24324a', sea: '#2e6a78', shore: '#e8c890', land: ['#c8a050', '#a8803a', '#8a7a52', '#6a5a46'], snow: '#fff2d8', sea0: 0.46, air: '#ffd8a0', cities: 0.42, size: 560, seed: 91 },
    dancer: { deep: '#6a5a88', sea: '#8a7aa8', shore: '#a898c0', land: ['#b8a8d0', '#9a8ab8', '#c8b8e0', '#8a7aa8'], snow: null, sea0: -1, air: '#f0d0ff', cities: 2, craters: true, crystals: true, size: 260, seed: 63 },
  };

  /* ---------------- painting a world, once ---------------- */
  const baked = {};
  let bakeQueue = [];
  function bakeBody(look) {
    const L = A.LOOKS[look];
    const S = L.size, R = S / 2;
    const alb = FX.canvas(S, S), clo = FX.canvas(S, S), sha = FX.canvas(S, S), lit = FX.canvas(S, S);
    const ga = alb.getContext('2d'), gc = clo.getContext('2d'), gs = sha.getContext('2d'), gl = lit.getContext('2d');
    const ia = ga.createImageData(S, S), ic = gc.createImageData(S, S), is = gs.createImageData(S, S), il = gl.createImageData(S, S);
    const n = FX.noise(L.seed), nc = FX.noise(L.seed + 5), nk = FX.noise(L.seed + 9);
    const pal = k => FX.hex(k);
    const deep = pal(L.deep), sea = pal(L.sea), shore = pal(L.shore), land = L.land.map(pal), snow = L.snow ? pal(L.snow) : null;
    const craters = [];
    if (L.craters) { const r = SP.rng(L.seed); for (let i = 0; i < 28; i++) craters.push([r() * 2 - 1, r() * 2 - 1, 0.04 + Math.pow(r(), 2) * 0.22]); }
    const Hn = [LIGHT[0], LIGHT[1], LIGHT[2] + 1]; const hl = Math.hypot(Hn[0], Hn[1], Hn[2]); Hn[0] /= hl; Hn[1] /= hl; Hn[2] /= hl;
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const nx = (x + 0.5 - R) / R, ny = (y + 0.5 - R) / R, d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      const lat = Math.asin(ny), lon = Math.atan2(nx, nz);
      const i = (y * S + x) * 4;
      /* the land */
      let h = n.fbm(lon * 1.6 + 7, lat * 2.2 + 3, 6);
      h += (n.fbm(lon * 6, lat * 6, 3) - 0.5) * 0.12;
      let col;
      if (L.craters) {
        col = mix(land[0], land[1], h);
        for (let k = 0; k < craters.length; k++) {
          const c = craters[k], dx = nx - c[0], dy = ny - c[1], dd = Math.sqrt(dx * dx + dy * dy) / c[2];
          if (dd < 1.15) { const rim = dd > 0.85 ? 1.18 : dd < 0.85 ? 0.82 + dd * 0.12 : 1; col = col.map(v => v * rim); }
        }
        if (L.crystals && nk(lon * 20, lat * 20) > 0.82) col = mix(col, [240, 210, 255], 0.7);
      } else if (h < L.sea0) {
        const t = Math.max(0, Math.min(1, (L.sea0 - h) / 0.18));
        col = mix(sea, deep, t);
        if (t < 0.12) col = mix(shore, col, t / 0.12 * 0.7 + 0.3);
      } else {
        const e = (h - L.sea0) / (1 - L.sea0);
        const moist = nc.fbm(lon * 2 + 11, lat * 2, 3);
        col = e < 0.08 ? mix(shore, land[0], e / 0.08) : e < 0.4 ? mix(land[0], land[1], moist) : e < 0.62 ? mix(land[1], land[2], (e - 0.4) / 0.22) : mix(land[2], land[3], Math.min(1, (e - 0.62) / 0.25));
        if (snow && e > 0.78) col = mix(col, snow, Math.min(1, (e - 0.78) / 0.12));
        if (L.lava && e > 0.55 && Math.abs(nk(lon * 9, lat * 9) - 0.5) < 0.025) col = [255, 110 + Math.random() * 60, 30];
      }
      /* ice at the poles, and Velki's misted north */
      if (L.ice && Math.abs(lat) > 1.34 + (n(lon * 3, 9) - 0.5) * 0.12) col = mix(col, [236, 242, 248], 0.92);
      if (L.northMist && lat < -0.75) col = mix(col, [220, 226, 236], Math.min(0.7, (-0.75 - lat) * 1.4));
      /* a little grain */
      const g = 0.94 + nk(x * 0.7, y * 0.7) * 0.12;
      ia.data[i] = col[0] * g; ia.data[i + 1] = col[1] * g; ia.data[i + 2] = col[2] * g; ia.data[i + 3] = 255;
      /* light: day side, night side, a soft line between */
      const dot = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      const day = Math.max(0, Math.min(1, dot * 1.6 + 0.25));
      const limb = Math.pow(1 - nz, 3) * 0.35;
      is.data[i] = 4; is.data[i + 1] = 6; is.data[i + 2] = 22; is.data[i + 3] = Math.min(255, (1 - day) * 225 + limb * 255);
      /* glints on the sea, and lamps in the towns on the night side */
      const hd = Math.max(0, nx * Hn[0] + ny * Hn[1] + nz * Hn[2]);
      const isSea = !L.craters && h < L.sea0;
      let lr = 0, lg = 0, lb = 0, la = 0;
      if (isSea) { const sp = Math.pow(hd, 60) * 0.9 * day; lr = 255; lg = 245; lb = 220; la = sp; }
      if (L.lava && col[0] > 240 && col[1] < 180) { lr = 255; lg = 120; lb = 40; la = 0.8; }
      il.data[i] = lr; il.data[i + 1] = lg; il.data[i + 2] = lb; il.data[i + 3] = la * 255;
      /* clouds */
      if (!L.craters) {
        const cv = nc.fbm(lon * 2.4 + 40, lat * 3.4, 5) + (nc(lon * 9, lat * 9) - 0.5) * 0.15;
        const a = Math.max(0, Math.min(1, (cv - 0.53) * 4));
        ic.data[i] = 250; ic.data[i + 1] = 252; ic.data[i + 2] = 255; ic.data[i + 3] = a * 235;
      }
    }
    ga.putImageData(ia, 0, 0); gc.putImageData(ic, 0, 0); gs.putImageData(is, 0, 0); gl.putImageData(il, 0, 0);
    baked[look] = { alb, clo, sha, lit, S, R };
  }
  function bodyArt(look) {
    if (baked[look]) return baked[look];
    if (bakeQueue.indexOf(look) < 0) bakeQueue.push(look);
    return null;
  }
  A.bakeSome = function () { if (bakeQueue.length) bakeBody(bakeQueue.shift()); };
  A.bakeAll = function () { Object.keys(A.LOOKS).forEach(k => { if (!baked[k]) bakeBody(k); }); bakeQueue = []; };

  /* ---------------- painting the sky, once ---------------- */
  let SKY = null;
  function sky() {
    if (SKY) return SKY;
    SKY = {};
    const T = 1024;
    SKY.neb = FX.texture(512, 77, (x, y, n, f) => {
      const a = f(x * 1.0 + 0.3, y * 1.0), b = f(x * 2 + 5, y * 2 + 1);
      const v = Math.max(0, a - 0.42) * 2.4, w = Math.max(0, b - 0.5) * 2;
      return [40 + v * 120 + w * 30, 20 + v * 40 + w * 90, 70 + v * 140 + w * 110, Math.min(255, (v * 0.55 + w * 0.3) * 255)];
    }, 4);
    const stars = k => {
      const c = FX.canvas(T, T), g = c.getContext('2d'), r = SP.rng(900 + k);
      for (let i = 0; i < (k ? 260 : 520); i++) {
        const x = r() * T, y = r() * T, s = (k ? 1.1 : 0.6) + Math.pow(r(), 3) * (k ? 2.4 : 1.2);
        const tint = r(); const col = tint < 0.15 ? '#ffd8b0' : tint < 0.3 ? '#b8d0ff' : '#ffffff';
        g.fillStyle = col; g.globalAlpha = 0.4 + r() * 0.6;
        g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
        if (s > 2.4) { g.globalAlpha = 0.35; g.fillRect(x - s * 4, y - 0.5, s * 8, 1); g.fillRect(x - 0.5, y - s * 4, 1, s * 8); FX.orb(g, x, y, s * 5, col, 0.25); }
      }
      return c;
    };
    SKY.s0 = stars(0); SKY.s1 = stars(1);
    /* rock, storm puffs and mist puffs */
    SKY.rocks = [];
    for (let i = 0; i < 6; i++) {
      const S = 96, c = FX.canvas(S, S), g = c.getContext('2d'), r = SP.rng(300 + i), nn = FX.noise(300 + i);
      const img = g.createImageData(S, S);
      const pts = []; for (let k = 0; k < 10; k++) pts.push(0.7 + r() * 0.3);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = (x - S / 2) / (S / 2), dy = (y - S / 2) / (S / 2);
        const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
        const k = (a / TAU + 1) * 10, k0 = Math.floor(k) % 10, k1 = (k0 + 1) % 10, t = k - Math.floor(k);
        const edge = pts[k0] + (pts[k1] - pts[k0]) * t;
        if (d > edge) continue;
        const nz = Math.sqrt(Math.max(0, 1 - (d / edge) ** 2));
        const lit = Math.max(0.1, dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
        const tex = 0.7 + nn.fbm(x * 0.08, y * 0.08, 4) * 0.6;
        const v = 120 * lit * tex;
        const j = (y * S + x) * 4;
        img.data[j] = v * 0.95; img.data[j + 1] = v * 0.9; img.data[j + 2] = v; img.data[j + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(S * (0.3 + r() * 0.4), S * (0.3 + r() * 0.4), 4 + r() * 8, 0, TAU); g.stroke(); }
      SKY.rocks.push(c);
    }
    const puff = (seed, col, alpha) => FX.texture(160, seed, (x, y, n) => {
      const d = Math.hypot(x - 0.5, y - 0.5) * 2;
      const a = Math.max(0, (1 - d * d) * (n * 1.6 - 0.25));
      const c = FX.hex(col); const sh = 0.75 + (0.5 - y) * 0.6;
      return [c[0] * sh, c[1] * sh, c[2] * sh, Math.min(255, a * alpha * 255)];
    }, 3);
    SKY.storm = [puff(501, '#7a80a8', 1), puff(502, '#5a5e88', 1), puff(503, '#9aa0c0', 0.9)];
    SKY.mist = [puff(601, '#dfe8ff', 0.6), puff(602, '#c8d8f8', 0.5)];
    SKY.bark = FX.texture(64, 41, (x, y, n, f) => { const fur = Math.abs(Math.sin((y * 8 + f(x * 0.3, y) * 1.5) * Math.PI)); const v = 0.6 + n * 0.5; return [110 * v * (fur < 0.2 ? 0.55 : 1), 52 * v * (fur < 0.2 ? 0.55 : 1), 32 * v * (fur < 0.2 ? 0.55 : 1)]; }, 4);
    return SKY;
  }

  /* ---------------- particles ---------------- */
  const PT = SP.paint;
  const calm = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const parts = [];
  A.parts = parts;
  /* sparks streak and cool, smoke swells and thins, chips tumble, embers drift, rings run out, a flash is gone in a blink */
  function puff(x, y, n, o) {
    if (A.lowFx) n = Math.ceil(n * 0.55);
    for (let i = 0; i < n; i++) {
      const a = (o.ang != null ? o.ang : 0) + (o.ang != null ? (Math.random() - 0.5) * (o.spread || 0.6) : Math.random() * TAU);
      const sp = (o.sp || 120) * (0.25 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * sp + (o.vx || 0), vy: Math.sin(a) * sp + (o.vy || 0), life: (o.life || 0.6) * (0.6 + Math.random() * 0.8), age: 0, r: (o.r || 3) * (0.6 + Math.random() * 0.8), col: o.col || '#ffffff', kind: o.kind || 'spark', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 9, v: Math.floor(Math.random() * 3), drag: o.drag == null ? 1.4 : o.drag });
    }
  }
  const one = o => parts.push(Object.assign({ vx: 0, vy: 0, age: 0, rot: 0, vr: 0, v: 0, drag: 0 }, o));
  const flashAt = (x, y, r, col, life) => one({ x, y, r, col, life: life || 0.22, kind: 'flash' });
  function bang(x, y, k, vx, vy) {
    flashAt(x, y, 90 * k, '#ffe0a0', 0.24); A.ring(x, y, '#ffc070', 70 * k);
    puff(x, y, Math.round(16 * k), { col: '#ffb050', sp: 330 * k, r: 2.6, life: 0.6, kind: 'spark', vx, vy }); puff(x, y, Math.round(7 * k), { sp: 60 * k, r: 15 * k, life: 1.3, kind: 'smoke', v: 2, vx, vy, drag: 2.4 }); puff(x, y, Math.round(8 * k), { col: '#6a4028', sp: 210 * k, r: 3.2, life: 1.2, kind: 'chip', vx, vy, drag: 0.6 });
  }
  const jolt = (n, dx, dy) => { A.shake = Math.min(26, (A.shake || 0) + n); if (dx != null) { const d = Math.hypot(dx, dy) || 1; A.kick[0] += dx / d * n * 1.6; A.kick[1] += dy / d * n * 1.6; } };
  A.kick = [0, 0];
  A.event = function (e, f) {
    const s = f.ship, sx = s.x - Math.cos(s.ang) * 72, sy = s.y - Math.sin(s.ang) * 72;
    switch (e.t) {
      case 'hit': bang(e.x, e.y, 0.5 + Math.min(0.9, e.n / 24), s.vx * 0.5, s.vy * 0.5); jolt(4 + e.n * 0.55, s.x - e.x, s.y - e.y); A.hurt = Math.min(1, (A.hurt || 0) + 0.25 + e.n / 40); break;
      case 'pop': flashAt(e.x, e.y, 46, '#ffb040'); puff(e.x, e.y, 14, { col: '#ffb040', sp: 230, r: 2.2, life: 0.5 }); puff(e.x, e.y, 3, { sp: 40, r: 9, life: 0.9, kind: 'smoke' }); break;
      case 'thwack': flashAt(e.x, e.y, 40, '#c8f0a0'); puff(e.x, e.y, 12, { col: '#c8f0a0', sp: 220, r: 2.2, life: 0.45 }); break;
      case 'boost': flashAt(sx, sy, 120, '#ffc870', 0.3); A.ring(sx, sy, '#ffc060', 90); puff(sx, sy, 40, { col: '#ffc458', sp: 460, ang: s.ang + Math.PI, spread: 0.9, r: 2.8, life: 0.7, vx: s.vx * 0.6, vy: s.vy * 0.6 }); puff(sx, sy, 8, { sp: 150, ang: s.ang + Math.PI, spread: 1.1, r: 13, life: 1.2, kind: 'smoke', vx: s.vx * 0.4, vy: s.vy * 0.4, drag: 2 }); A.kick[0] -= Math.cos(s.ang) * 22; A.kick[1] -= Math.sin(s.ang) * 22; A.shake = Math.max(A.shake || 0, 7); break;
      case 'mcfly': flashAt(e.x, e.y, 60, '#ff9af0', 0.35); A.ring(e.x, e.y, '#ffa0f0'); puff(e.x, e.y, 18, { col: '#ffb4f4', sp: 150, r: 2.4, life: 1.1, kind: 'ember' }); break;
      case 'bolt': A.flash = calm ? 0.05 : 0.20; A.bolts.push({ x: e.x, y: e.y, t: 0.34, seed: Math.random() * 1000 }); flashAt(e.x, e.y, 170, '#dfe6ff', 0.3); puff(e.x, e.y, 16, { col: '#dfe8ff', sp: 260, r: 2.2, life: 0.5 }); break;
      case 'wreck': bang(e.x, e.y, 2.1, s.vx * 0.4, s.vy * 0.4); for (let i = 0; i < 4; i++) bang(e.x + (Math.random() - 0.5) * 90, e.y + (Math.random() - 0.5) * 60, 0.8, s.vx * 0.4, s.vy * 0.4); puff(e.x, e.y, 34, { col: '#5a3220', sp: 260, r: 5, life: 2, kind: 'chip', vx: s.vx * 0.4, vy: s.vy * 0.4 }); puff(e.x, e.y, 26, { col: '#ff9a40', sp: 120, r: 2.6, life: 2.2, kind: 'ember', vx: s.vx * 0.4, vy: s.vy * 0.4 }); jolt(24); break;
      case 'dock': case 'touch': case 'takeoff': { const n = s.groundN || [0, -1], t = [-n[1], n[0]], gx = e.x - n[0] * 28, gy = e.y - n[1] * 28, k = e.t === 'takeoff' ? 1.2 : 1; [-1, 1].forEach(sd => { for (let i = 0; i < 13 * k; i++) { const sp = (60 + Math.random() * 190) * k; one({ x: gx + t[0] * sd * 12, y: gy + t[1] * sd * 12, vx: s.vx + t[0] * sd * sp + n[0] * Math.random() * 46, vy: s.vy + t[1] * sd * sp + n[1] * Math.random() * 46, r: 10 + Math.random() * 13, life: 0.9 + Math.random() * 1.1, kind: 'smoke', v: Math.random() < 0.7 ? 0 : 1, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 1.6, drag: 2.3 }); } }); if (e.t !== 'takeoff') { jolt(3, -n[0], -n[1]); puff(gx, gy, 14, { col: '#ffe0a0', sp: 120, r: 2, life: 1.2, kind: 'ember', vx: s.vx, vy: s.vy }); } break; }
      case 'rescue': flashAt(e.x, e.y, 110, '#ffe0a0', 0.4); puff(e.x, e.y, 34, { col: '#ffe0a0', sp: 200, r: 2.6, life: 1.4, kind: 'ember' }); A.ring(e.x, e.y, '#ffe0a0', 110); break;
      case 'sling': A.ring(e.x, e.y, '#a8e8ff', 120); puff(e.x, e.y, 26, { col: '#a8e8ff', sp: 180, r: 2.2, life: 0.8, vx: s.vx * 0.5, vy: s.vy * 0.5 }); break;
      case 'screech': A.ring(e.x, e.y, '#ff7a7a', 120); break;
      case 'lash': A.ring(e.x, e.y, '#b8f090', e.r); break;
      case 'fire': flashAt(e.x + Math.cos(s.ang) * 26, e.y + Math.sin(s.ang) * 26, 62, '#ffd070', 0.13); puff(e.x + Math.cos(s.ang) * 24, e.y + Math.sin(s.ang) * 24, 9, { col: '#ffc060', sp: 300, ang: s.ang, spread: 0.7, r: 2.2, life: 0.3, vx: s.vx, vy: s.vy }); puff(e.x + Math.cos(s.ang) * 20, e.y + Math.sin(s.ang) * 20, 3, { sp: 60, ang: s.ang, spread: 1.4, r: 8, life: 0.7, kind: 'smoke', vx: s.vx * 0.8, vy: s.vy * 0.8 }); A.kick[0] -= Math.cos(s.ang) * 7; A.kick[1] -= Math.sin(s.ang) * 7; A.shake = Math.min(18, (A.shake || 0) + 2); break;
      case 'shotHit': bang(e.x, e.y, 0.62, 0, 0); { const p = (f.pirates || []).find(q => q.id === e.id); if (p) p.hitT = 0.16; } A.shake = Math.min(18, (A.shake || 0) + 2.5); break;
      case 'escortHit': flashAt(e.x, e.y, 40, '#ffcf8a'); puff(e.x, e.y, 8, { col: '#ffcf8a', sp: 180, r: 2, life: 0.4 }); break;
      case 'ram': bang(e.x, e.y, 1.15, s.vx * 0.3, s.vy * 0.3); jolt(13, s.x - e.x, s.y - e.y); break;
      case 'struck': bang(e.x, e.y, 1.0, 0, 0); A.ring(e.x, e.y, '#ffe2a0', 140); puff(e.x, e.y, 16, { sp: 80, r: 17, life: 2.2, kind: 'smoke' }); break;
      case 'escortDown': bang(e.x, e.y, 1.3, 0, 0); break;
      case 'board': A.ring(e.x, e.y, '#b8f090', 120); break;
      case 'karn': A.ring(s.x, s.y, '#ffe0a0', 260); break;
    }
  };
  A.bolts = [];
  A.ring = function (x, y, col, r) { parts.push({ x, y, vx: 0, vy: 0, life: 0.55, age: 0, r: r || 70, col, kind: 'ring', rot: 0, vr: 0, v: 0, drag: 0 }); };
  A.trail = [];
  A.stepParts = function (dt, f) {
    const s = f.ship, lift = liftOf(f), bx = s.x + lift[0] - Math.cos(s.ang) * 74, by = s.y + lift[1] - Math.sin(s.ang) * 74;
    if (s.thrusting && !f.docked) {
      if (Math.random() < 0.85) puff(bx, by, 2, { col: Math.random() < 0.5 ? '#ffc258' : '#ff8428', sp: 260, ang: s.ang + Math.PI, spread: 0.45, r: 2, life: 0.5, vx: s.vx * 0.7, vy: s.vy * 0.7 });
      if (Math.random() < 0.10) puff(bx, by, 1, { col: '#ffb060', sp: 80, ang: s.ang + Math.PI, spread: 0.9, r: 1.8, life: 1.8, kind: 'ember', vx: s.vx * 0.5, vy: s.vy * 0.5 });
      /* the seed's breath on the ground: it throws up dust and lights it */
      const P = SP.pull(f, s.x, s.y), b = P.near;
      if (b && P.alt < 230) { const nx = (s.x - b.x) / Math.hypot(s.x - b.x, s.y - b.y), ny = (s.y - b.y) / Math.hypot(s.x - b.x, s.y - b.y), dn = -(Math.cos(s.ang) * nx + Math.sin(s.ang) * ny), k = (1 - P.alt / 230) * Math.max(0, -dn); if (Math.random() < k * 1.5) { const gv = SP.groundVel(b, s.x, s.y), sd = Math.random() < 0.5 ? -1 : 1, sp = 90 + Math.random() * 230 * k; one({ x: b.x + nx * (b.r + 5) - ny * sd * 14, y: b.y + ny * (b.r + 5) + nx * sd * 14, vx: gv[0] - ny * sd * sp + nx * Math.random() * 34, vy: gv[1] + nx * sd * sp + ny * Math.random() * 34, r: 7 + Math.random() * 11, life: 0.7 + Math.random() * 0.8, kind: 'smoke', v: 0, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 2, drag: 2.2 }); } }
    }
    if (s.smoulder > 0 && Math.random() < 0.6) puff(s.x, s.y, 1, { sp: 40, r: 9, life: 1.5, kind: 'smoke', vx: s.vx * 0.6, vy: s.vy * 0.6 });
    if (s.hull < f.S.hullMax * 0.35 && Math.random() < 0.18) puff(s.x, s.y, 1, { sp: 30, r: 8, life: 1.6, kind: 'smoke', vx: s.vx * 0.6, vy: s.vy * 0.6 });
    (f.pirates || []).forEach(p => { if (p.hitT > 0) p.hitT -= dt; if (p.state !== 'gone' && p.hull < p.hullMax * 0.5 && Math.random() < 0.22) puff(p.x, p.y, 1, { sp: 30, r: 11, life: 1.7, kind: 'smoke', vx: p.vx * 0.5, vy: p.vy * 0.5 }); });
    /* the seed's trail behind the ship */
    const T = A.trail;
    if (!f.docked && !s.grounded) T.push([bx, by, s.boostT > 0 ? 1.5 : s.thrusting ? 1 : 0.22, 0]);
    for (let i = 0; i < T.length; i++) T[i][3] += dt; while (T.length && (T[0][3] > 1.05 || T.length > 90)) T.shift();
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt;
      if (p.age > p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.rot += p.vr * dt;
      if (p.kind === 'ember') { p.vx += (Math.random() - 0.5) * 240 * dt; p.vy += (Math.random() - 0.5) * 240 * dt; }
    }
    if (parts.length > 520) parts.splice(0, parts.length - 520);
    for (let i = A.bolts.length - 1; i >= 0; i--) { A.bolts[i].t -= dt; if (A.bolts[i].t <= 0) A.bolts.splice(i, 1); }
    if (A.shake) A.shake = Math.max(0, A.shake - (A.shake * 5 + 6) * dt);
    A.kick[0] *= Math.exp(-9 * dt); A.kick[1] *= Math.exp(-9 * dt);
    if (A.flash) A.flash = Math.max(0, A.flash - dt);
    if (A.hurt) A.hurt = Math.max(0, A.hurt - dt * 1.6);
    if (!(SP.space && SP.space.ok)) A.bakeSome();
  };
  function drawParts(ctx, gl, vis) {
    /* smoke first, then what burns */
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]; if (p.kind !== 'smoke' && p.kind !== 'chip') continue; const t = p.age / p.life; if (!vis(p.x, p.y, p.r * 4)) continue;
      if (p.kind === 'smoke') { const r = p.r * (0.7 + 2.6 * Math.sqrt(t)); ctx.globalAlpha = 0.62 * Math.min(1, t * 9) * (1 - t) * (1 - t * 0.3); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * 0.35); ctx.drawImage(PT.smoke(p.v), -r, -r, r * 2, r * 2); ctx.restore(); }
      else { ctx.globalAlpha = Math.min(1, (1 - t) * 2); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.beginPath(); ctx.moveTo(-p.r * 1.6, 0); ctx.lineTo(-p.r * 0.3, -p.r * 0.45); ctx.lineTo(p.r * 1.7, -p.r * 0.1); ctx.lineTo(p.r * 0.4, p.r * 0.5); ctx.closePath(); ctx.fill(); ctx.restore(); }
    }
    ctx.globalAlpha = 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], t = p.age / p.life, a = 1 - t; if (p.kind === 'smoke' || p.kind === 'chip' || !vis(p.x, p.y, p.r * 6)) continue;
      if (p.kind === 'spark') { const k = 0.030 + 0.012 * a; ctx.globalAlpha = a; ctx.strokeStyle = p.col; ctx.lineWidth = p.r * (0.35 + a * 0.65); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k); ctx.stroke(); gl.globalAlpha = a * 0.55; PT.orb(gl, p.x, p.y, p.r * 3.4, p.col, 0.8); gl.globalAlpha = 1; }
      else if (p.kind === 'ember') { const w = a * (0.6 + 0.4 * Math.sin(p.age * 22 + p.rot)); PT.orb(ctx, p.x, p.y, p.r * 2.1, p.col, w); PT.orb(gl, p.x, p.y, p.r * 5, p.col, w * 0.55); }
      else if (p.kind === 'flash') { const r = p.r * (0.7 + 0.5 * t); PT.orb(ctx, p.x, p.y, r, p.col, a * a * (calm ? 0.35 : 0.9)); PT.orb(gl, p.x, p.y, r * 1.5, p.col, a * a * (calm ? 0.2 : 0.55)); }
      else if (p.kind === 'ring') { const r = p.r * (0.25 + 1.0 * (1 - Math.pow(a, 3))); ctx.globalAlpha = a * a * 0.8; ctx.strokeStyle = p.col; ctx.lineWidth = 1 + 8 * a * a; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke(); gl.globalAlpha = a * a * 0.4; gl.strokeStyle = p.col; gl.lineWidth = 12 * a; gl.beginPath(); gl.arc(p.x, p.y, r, 0, TAU); gl.stroke(); gl.globalAlpha = 1; }
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /* ---------------- the camera ---------------- */
  A.cam = { x: 0, y: 0, z: 0.6, t: 0 };
  A.resetCamera = function (f) { const l = liftOf(f); A.cam.x = f.ship.x + l[0]; A.cam.y = f.ship.y + l[1]; A.cam.z = Math.max(0.5, Math.min(window.innerWidth, window.innerHeight) / 900) * 1.6; A.cam.t = 0; A.trail.length = 0; A.shake = 0; A.kick = [0, 0]; A.hurt = 0; PT.forget(); };
  /* on the ground the ship stands on its roots, nose up, not sunk in the pad: near the ground it is drawn a little higher */
  function liftOf(f) {
    const s = f.ship; let b = null, bd = 1e9; for (let i = 0; i < f.list.length; i++) { const q = f.list[i], d = Math.hypot(s.x - q.x, s.y - q.y) - q.r; if (d < bd) { bd = d; b = q; } }
    if (!b || bd > 170) return [0, 0]; const d = Math.hypot(s.x - b.x, s.y - b.y) || 1, nx = (s.x - b.x) / d, ny = (s.y - b.y) / d, up = Math.max(0, Math.cos(s.ang) * nx + Math.sin(s.ang) * ny), t = Math.max(0, Math.min(1, (170 - bd) / 130)), k = 58 * up * t * t * (3 - 2 * t);
    return [nx * k, ny * k];
  }
  /* how much of the star's light reaches a point: the worlds throw long shadows */
  const SL = Math.hypot(SUN.x, SUN.y), SDX = SUN.x / SL, SDY = SUN.y / SL;
  function sunAt(f, x, y) {
    let l = 1; for (let i = 0; i < f.list.length; i++) { const b = f.list[i], dx = x - b.x, dy = y - b.y, al = -(dx * SDX + dy * SDY); if (al <= 0 || al > b.r * 5) continue; const ac = Math.abs(dx * SDY - dy * SDX), w = 0.05 + al / b.r * 0.05, t = Math.max(0, Math.min(1, (ac / b.r - (1 - w)) / (2 * w))), k = t * t * (3 - 2 * t), fade = Math.max(0, (al / b.r - 3) / 2); l = Math.min(l, Math.max(k, fade)); } return 0.10 + 0.90 * l;
  }
  A.sunAt = sunAt;

  /* ---------------- the sky behind ---------------- */
  function drawSky(ctx, W, H, cam, z, now) {
    const K = sky();
    const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, '#070a22'); g.addColorStop(0.6, '#0f0c2a'); g.addColorStop(1, '#1a0e30');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const tileDraw = (img, k, scale, alpha) => {
      const w = img.width * scale, h = img.height * scale;
      const ox = ((-cam.x * k) % w + w) % w - w, oy = ((-cam.y * k) % h + h) % h - h;
      ctx.globalAlpha = alpha;
      for (let x = ox; x < W; x += w) for (let y = oy; y < H; y += h) ctx.drawImage(img, x, y, w, h);
      ctx.globalAlpha = 1;
    };
    tileDraw(K.neb, 0.01, 2.6, 0.9);
    tileDraw(K.s0, 0.025, 1, 1);
    tileDraw(K.s1, 0.06, 1, 0.9);
    /* Pia'don's outer cloud: a pale ring across the sky */
    ctx.save(); ctx.translate(W * 0.5, H * 0.52); ctx.rotate(-0.35);
    const rg = ctx.createLinearGradient(0, -H * 0.16, 0, H * 0.16);
    rg.addColorStop(0, 'rgba(210,190,255,0)'); rg.addColorStop(0.5, 'rgba(220,200,255,.11)'); rg.addColorStop(1, 'rgba(210,190,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(-W, -H * 0.16, W * 2, H * 0.32);
    ctx.restore();
    /* the star itself, far off at the upper left */
    const sx = W * 0.06, sy = H * 0.08;
    FX.orb(ctx, sx, sy, Math.max(W, H) * 0.45, '#ffcf90', 0.28);
    FX.orb(ctx, sx, sy, Math.max(W, H) * 0.12, '#fff2d0', 0.6);
    FX.orb(glow.ctx, sx, sy, Math.max(W, H) * 0.1, '#fff2d0', 0.8);
    return { sx, sy };
  }

  /* ---------------- a Tatu or Kalo ---------------- */
  function drawBody(ctx, gl, b, view, now, near) {
    const L = A.LOOKS[b.look] || A.LOOKS.kalo, Bk = bodyArt(b.look);
    const { z } = view;
    const R = b.r;
    /* the glow of its air */
    const ag = ctx.createRadialGradient(b.x, b.y, R * 0.96, b.x, b.y, R + 260);
    ag.addColorStop(0, FX.rgba(L.air, b.look === 'kalo' || b.look === 'dancer' ? 0.12 : 0.42)); ag.addColorStop(0.35, FX.rgba(L.air, 0.12)); ag.addColorStop(1, FX.rgba(L.air, 0));
    ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(b.x, b.y, R + 260, 0, TAU); ctx.fill();
    if (!Bk) {
      ctx.fillStyle = L.sea; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, TAU); ctx.fill();
      return;
    }
    const spin = b.rot || 0;                  /* the world turns: its face, and its clouds a little faster */
    ctx.save(); ctx.translate(b.x, b.y);
    /* up close, a clean edge and fine texture over the painting */
    const close = R * z > 650;
    if (close) { ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip(); }
    ctx.save(); ctx.rotate(spin);
    ctx.drawImage(Bk.alb, -R, -R, R * 2, R * 2);
    /* clouds drift round */
    if (b.look !== 'kalo' && b.look !== 'dancer') {
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
      ctx.rotate(now * 0.006 + spin * 0.15);
      ctx.globalAlpha = 0.88; ctx.drawImage(Bk.clo, -R * 1.02, -R * 1.02, R * 2.04, R * 2.04);
      /* cloud shadows */
      ctx.globalAlpha = 0.18; ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(Bk.clo, -R * 1.02 + 8, -R * 1.02 + 10, R * 2.04, R * 2.04);
      ctx.restore();
    }
    ctx.restore();
    /* night side, then the lamps and sea-glints over it */
    ctx.drawImage(Bk.sha, -R, -R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(Bk.lit, -R, -R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';
    gl.save(); gl.translate(b.x, b.y); gl.globalAlpha = 0.8; gl.drawImage(Bk.lit, -R, -R, R * 2, R * 2); gl.globalAlpha = 1; gl.restore();
    /* light scattered in the air at the rim, brightest on the sun side */
    const sa = Math.atan2(SUN.y, SUN.x);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = Math.max(4, 14); ctx.strokeStyle = FX.rgba(L.air, 0.22);
    ctx.beginPath(); ctx.arc(0, 0, R + 3, sa - 1.9, sa + 1.9); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = FX.rgba(L.air, 0.5);
    ctx.beginPath(); ctx.arc(0, 0, R + 1, sa - 1.3, sa + 1.3); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    /* up close: the land along the horizon stands up in mountains and trees */
    if (near && b.look !== 'dancer') horizon(ctx, gl, b, L, view, now);
  }
  function horizon(ctx, gl, b, L, view, now) {
    const { cam, W, H, z } = view;
    const ca = Math.atan2(cam.y - b.y, cam.x - b.x);
    const span = Math.min(Math.PI, (Math.hypot(W, H) / z) / b.r * 1.4 + 0.1);
    const step = 26 / b.r;
    const n = FX.noise(L.seed + 3);
    const lightAt = a => { const d = Math.cos(a - Math.atan2(SUN.y, SUN.x)); return Math.max(0, Math.min(1, d * 1.4 + 0.35)); };
    const land = L.land, R = b.r;
    /* mountains: a ridge line of noise, on land only */
    const rot = b.rot || 0;
    const padAngles = SP.PORTS.filter(p => p.body === b.id).map(p => p.ang + rot);
    const ridge = a => {
      /* flat ground round each port's pad */
      let flat = 1;
      for (let i = 0; i < padAngles.length; i++) { const d = Math.abs(SP.angDiff(a, padAngles[i])) * R; if (d < 520) flat = Math.min(flat, Math.max(0, (d - 220) / 300)); }
      const t = (a - rot) * R / 420;            /* features belong to the ground, so they turn with it */
      const h = n.fbm(t + 100, 3, 4), land0 = n.fbm(t * 0.35 + 50, 9, 3);
      if (!L.craters && land0 < 0.45) return { h: 0, sea: true };
      return { h: Math.pow(Math.max(0, h - 0.35), 1.4) * (L.craters ? 160 : 420) * flat, sea: false, flat };
    };
    const a0 = ca - span, a1 = ca + span;
    /* back range, lighter with haze */
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      let first = true;
      for (let a = a0; a <= a1; a += step) {
        const rg = ridge(a + (pass ? 0 : 0.6 / R * 100));
        const hh = rg.h * (pass ? 1 : 0.65);
        const rr = R - 6 + hh;
        const x = b.x + Math.cos(a) * rr, y = b.y + Math.sin(a) * rr;
        if (first) { ctx.moveTo(b.x + Math.cos(a) * (R - 40), b.y + Math.sin(a) * (R - 40)); first = false; }
        ctx.lineTo(x, y);
      }
      ctx.lineTo(b.x + Math.cos(a1) * (R - 40), b.y + Math.sin(a1) * (R - 40));
      ctx.closePath();
      const li = lightAt(ca);
      const base = pass ? land[3] : FX.mix(land[2], L.air, 0.45);
      ctx.fillStyle = FX.mix(base, '#06081a', 0.75 * (1 - li));
      ctx.fill();
    }
    /* snow on the high peaks */
    if (L.snow) {
      ctx.fillStyle = FX.mix(L.snow, '#06081a', 0.7 * (1 - lightAt(ca)));
      for (let a = a0; a <= a1; a += step) {
        const rg = ridge(a); if (rg.h < 230) continue;
        const rr = R - 6 + rg.h, x = b.x + Math.cos(a) * rr, y = b.y + Math.sin(a) * rr;
        const tx = -Math.sin(a), ty = Math.cos(a);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * 40 + tx * 16, y - Math.sin(a) * 40 + ty * 16); ctx.lineTo(x - Math.cos(a) * 40 - tx * 16, y - Math.sin(a) * 40 - ty * 16); ctx.fill();
      }
    }
    /* trees along the shore and the lowlands */
    if (!L.craters) {
      for (let a = a0; a <= a1; a += step * 0.3) {
        const rg = ridge(a); if (rg.sea || rg.h > 140 || rg.flat < 0.3) continue;
        const k = hash(Math.round((a - rot) * 1000));
        if (k < 0.35) continue;
        const rr = R - 2, x = b.x + Math.cos(a) * rr, y = b.y + Math.sin(a) * rr;
        const ux = Math.cos(a), uy = Math.sin(a), tx = -uy, ty = ux;
        const hgt = 16 + k * 28, li = lightAt(a);
        ctx.fillStyle = FX.mix(L.lava ? '#2a2018' : land[1], '#06081a', 0.7 * (1 - li));
        if (b.look === 'xikia' || k > 0.8) {
          ctx.beginPath(); ctx.moveTo(x + tx * 7, y + ty * 7); ctx.lineTo(x + ux * hgt, y + uy * hgt); ctx.lineTo(x - tx * 7, y - ty * 7); ctx.fill();
        } else {
          ctx.fillRect(x + ux * hgt * 0.2 - 2, y + uy * hgt * 0.2 - 2, 4, 4);
          ctx.beginPath(); ctx.arc(x + ux * hgt * 0.62, y + uy * hgt * 0.62, hgt * 0.36, 0, TAU); ctx.arc(x + ux * hgt * 0.5 + tx * hgt * 0.25, y + uy * hgt * 0.5 + ty * hgt * 0.25, hgt * 0.28, 0, TAU); ctx.fill();
        }
      }
    }
    /* Mba'Karn: lanterns all along its shore, waiting for a ship */
    if (b.look === 'karn') {
      for (let a = a0; a <= a1; a += step * 0.7) {
        if (hash(Math.round((a - rot) * 700)) > 0.4) continue;
        const rr = R + 14 + hash(a * 31) * 30, x = b.x + Math.cos(a) * rr, y = b.y + Math.sin(a) * rr;
        const fl = 0.7 + 0.3 * Math.sin(now * 3 + a * 50);
        ctx.fillStyle = '#ffd890'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
        FX.orb(gl, x, y, 46, '#ffb860', 0.8 * fl);
      }
    }
    /* sea at the horizon glitters */
    if (!L.craters) {
      gl.fillStyle = 'rgba(255,240,210,.5)';
      for (let a = a0; a <= a1; a += step * 0.4) {
        if (!ridge(a).sea || hash(a * 777 + Math.floor(now * 3)) > 0.12 || lightAt(a) < 0.5) continue;
        const x = b.x + Math.cos(a) * (R + 1), y = b.y + Math.sin(a) * (R + 1);
        gl.fillRect(x - 3, y - 3, 6, 6);
      }
    }
  }

  /* ---------------- names over things ---------------- */
  function nameTag(ctx, x, y, text, col, z) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1 / z, 1 / z); ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(8,10,26,.52)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-w / 2, -13, w, 18, 9); else ctx.rect(-w / 2, -13, w, 18); ctx.fill(); ctx.fillStyle = col; ctx.fillText(text, 0, 0); ctx.restore();
  }
  A.drawShipAt = function (ctx, x, y, ang, scale, now) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    PT.ship(ctx, glow.ctx, { x: 0, y: 0, ang, heat: 1, thrusting: true, boostT: 0, lashT: 0, stun: 0 }, { heatMax: 1, lash: 100 }, now, { id: 'pic' });
    ctx.restore();
  };

  /* ================= the whole view ================= */
  A.draw = function (ctx, W, H, f, now, opts) {
    opts = opts || {};
    const s0 = f.ship, cam = A.cam, S = f.S, acc = s0.grounded || f.docked || f.wrecked ? 0 : Math.min(f.acc || 0, 1 / 60), lift = liftOf(f);
    /* between two steps of the flight the ship is drawn where it is on the way, so it glides on a fast screen */
    const s = Object.assign({}, s0, { x: s0.x + s0.vx * acc + lift[0], y: s0.y + s0.vy * acc + lift[1] });
    glow.resize(W, H);
    const gl = glow.begin();
    const P = SP.pull(f, s0.x, s0.y), sp = Math.hypot(s0.vx, s0.vy), dt = cam.t ? Math.max(0, Math.min(0.05, now - cam.t)) : 0; cam.t = now;
    const pose = opts.pose, zBase = Math.max(0.55, Math.min(W, H) / 900), gv = P.near ? SP.groundVel(P.near, s0.x, s0.y) : [0, 0], rel = Math.hypot(s0.vx - gv[0], s0.vy - gv[1]);
    const zT = zBase * Math.max(0.42, Math.min(1.12, 1.16 - Math.max(0, P.alt - 60) / 2200 - sp / 2700)) * (s0.boostT > 0 ? 0.94 : 1);
    cam.z += (zT - cam.z) * (1 - Math.exp(-2.1 * dt)); if (pose) cam.z = pose.z;
    /* look ahead of the ship, more with speed; close to a world, tip toward the ground */
    const la = 0.42, look = Math.max(0, 1 - P.alt / 520) * 46, nx = P.near ? (s0.x - P.near.x) / (P.near.r + P.alt) : 0, ny = P.near ? (s0.y - P.near.y) / (P.near.r + P.alt) : 0;
    const tx = s.x + s0.vx * la - nx * look, ty = s.y + s0.vy * la - ny * look, ke = 1 - Math.exp(-5.2 * dt);
    if (pose) { cam.x = pose.x; cam.y = pose.y; } else { cam.x += s0.vx * dt + (tx - cam.x - s0.vx * dt) * ke; cam.y += s0.vy * dt + (ty - cam.y - s0.vy * dt) * ke; }
    const z = cam.z, sk = (A.shake || 0) * (calm ? 0.12 : 1) * 0.8, shx = sk * (Math.sin(now * 61) + Math.sin(now * 37 + 2)) * 0.5 + A.kick[0] * (calm ? 0.2 : 1) * z, shy = sk * (Math.sin(now * 53 + 1) + Math.sin(now * 43 + 4)) * 0.5 + A.kick[1] * (calm ? 0.2 : 1) * z;
    const pk = A.peek || [0, 0], ox = (pose ? pose.sx : W / 2) - cam.x * z + shx - pk[0], oy = (pose ? pose.sy : H / 2) - cam.y * z + shy - pk[1];
    const SX = x => x * z + ox, SY = y => y * z + oy;
    const vis = (x, y, r) => SX(x) + r * z > -60 && SX(x) - r * z < W + 60 && SY(y) + r * z > -60 && SY(y) - r * z < H + 60;
    const view = { z, cam, W, H };

    const deep = SP.space && SP.space.ok;
    if (deep) {
      const V = f.bodies.velki, B0 = f.bodies.bolo, orb = Math.hypot(B0.x - V.x, B0.y - V.y), vx = SX(V.x), vy = SY(V.y);
      SP.space.frame({ ox, oy, z, camx: cam.x, camy: cam.y, now, inWave: f.inWave, wave: f.wave,
        ring: orb * z - Math.hypot(vx - W / 2, vy - H / 2) < Math.hypot(W, H) ? { x: vx, y: vy, r: orb * z, w: 430 * z, shade: V.r * z, rot: Math.atan2(B0.y - V.y, B0.x - V.x) } : null,
        bodies: f.list.filter(b => vis(b.x, b.y, b.r + 620)).map(b => ({ look: b.look, x: b.x, y: b.y, r: b.r, rot: b.rot, near: b.r * z > 420 && P.near === b })) });
      ctx.clearRect(0, 0, W, H);
    } else drawSky(ctx, W, H, cam, z, now);

    /* fine dust drifting past: how fast you are really going */
    if (sp > 60 || opts.dust) {
      const n = A.lowFx ? 26 : 60, T = 1500, k = 1.35 * z, lx = -s0.vx * 0.030 * k, ly = -s0.vy * 0.030 * k, a = Math.min(0.55, sp / 900); ctx.lineCap = 'round';
      [[0, 0.5], [1, 1.1]].forEach(([q, w]) => { ctx.strokeStyle = 'rgba(214,222,255,' + a * (0.45 + q * 0.35) + ')'; ctx.lineWidth = w; ctx.beginPath(); for (let i = q; i < n; i += 2) { let x = (hash(i * 3.1) * T - cam.x * 1.35) % T, y = (hash(i * 7.7) * T - cam.y * 1.35) % T; if (x < 0) x += T; if (y < 0) y += T; x = (x - T / 2) * (W / T + 0.35) + W / 2; y = (y - T / 2) * (H / T + 0.35) + H / 2; ctx.moveTo(x, y); ctx.lineTo(x + lx * (1 + q), y + ly * (1 + q) + 0.01); } ctx.stroke(); });
    }

    ctx.save(); ctx.translate(ox, oy); ctx.scale(z, z);
    gl.save(); gl.translate(ox, oy); gl.scale(z, z);

    /* the Waves of Memory: an aurora across the sky */
    const w = f.wave;
    if (w) aurora(ctx, gl, f, w, cam, W, H, z, now, deep);
    /* the oath-mist: slow banks of it, turning */
    f.mists.forEach(m => {
      if (!vis(m.x, m.y, m.r * 1.3)) return;
      for (let i = 0; i < 15; i++) { const a = hash(i) * TAU + now * 0.03 * (i % 2 ? 1 : -1), d = Math.sqrt(hash(i * 3)) * m.r * 0.78, sz = m.r * (0.75 + hash(i * 5) * 0.75); ctx.globalAlpha = 0.30 + 0.12 * Math.sin(now * 0.5 + i); ctx.save(); ctx.translate(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d); ctx.rotate(Math.sin(now * 0.06 + i) * 0.35); ctx.drawImage(PT.mist(i % 2), -sz / 2, -sz / 2, sz, sz); ctx.restore(); }
      ctx.globalAlpha = 1;
    });
    if (!deep) f.list.forEach(b => { if (vis(b.x, b.y, b.r + 280)) drawBody(ctx, gl, b, view, now, b.r * z > 500 && P.near === b); });
    /* ports */
    SP.portsIn(f.bodies).forEach(p => {
      const pp = SP.portPos(p, f.bodies), mark = !!(opts.marks && opts.marks.has(p.id)); if (!vis(pp.x, pp.y, 330) && !(mark && vis(pp.x + pp.nx * 750, pp.y + pp.ny * 750, 800))) return;
      PT.port(ctx, gl, p, f, view, now, mark);
      const nd = Math.hypot(pp.x + pp.nx * 262 - s.x, pp.y + pp.ny * 262 - s.y), na = Math.min(1, Math.max(0, (nd - 110) / 110));
      if (z > 0.3 && !pose && na > 0.02) { const d = 262; ctx.save(); ctx.translate(pp.x + pp.nx * d, pp.y + pp.ny * d); ctx.scale(1 / z, 1 / z); ctx.globalAlpha = na; ctx.font = (mark ? '700 ' : '') + '16px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(6,8,22,.62)'; ctx.strokeText(p.name, 0, 0); ctx.fillStyle = mark ? '#ffe2a0' : 'rgba(236,238,255,.94)'; ctx.fillText(p.name, 0, 0); ctx.restore(); }
    });
    /* storms: towers of cloud, dark beneath, lit from inside when the lightning runs */
    f.storms.forEach(st => {
      if (!vis(st.x, st.y, st.r * 1.5)) return; const fl = Math.max(0, Math.sin(now * 7 + st.x) - 0.90) * 10, sun = sunAt(f, st.x, st.y);
      for (let i = 0; i < 17; i++) { const a = hash(i + st.r) * TAU + now * 0.05 * (i % 2 ? 1 : -1), d = Math.sqrt(hash(i * 5 + st.r)) * st.r * 0.86, sz = st.r * (0.62 + hash(i * 7) * 0.62); ctx.globalAlpha = 0.80; ctx.save(); ctx.translate(st.x + Math.cos(a) * d, st.y + Math.sin(a) * d); ctx.rotate(Math.sin(now * 0.1 + i * 2) * 0.28); ctx.drawImage(PT.storm(i % 3), -sz / 2, -sz / 2, sz, sz); ctx.restore(); if (i === 8 && fl > 0 && !calm) { const lx = st.x + Math.sin(now * 3.1) * st.r * 0.5, ly = st.y + Math.cos(now * 2.3) * st.r * 0.5; ctx.globalCompositeOperation = 'lighter'; PT.orb(ctx, lx, ly, st.r * 0.75, '#aebcff', fl * 0.8); ctx.globalCompositeOperation = 'source-over'; PT.orb(gl, lx, ly, st.r * 0.55, '#c8d4ff', fl * 0.5); } }
      ctx.globalAlpha = 1; void sun;
      ctx.strokeStyle = 'rgba(200,212,255,.20)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const px = st.x + (hash(i * 9) - 0.5) * st.r * 1.6, py = st.y + (hash(i * 13) - 0.5) * st.r * 1.6, k = (now * 1.7 + hash(i)) % 1; ctx.moveTo(px + st.wx * k, py + st.wy * k); ctx.lineTo(px + st.wx * (k + 0.22), py + st.wy * (k + 0.22)); } ctx.stroke();
    });
    f.strikes.forEach(k => {
      if (!vis(k.x, k.y, 200) || k.t <= 0) return; const q = 1 - k.t / 0.8;
      ctx.strokeStyle = 'rgba(255,244,190,' + (0.35 + 0.45 * q) + ')'; ctx.lineWidth = 2.5; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -now * 90; ctx.beginPath(); ctx.arc(k.x, k.y, 95, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(k.x, k.y, 95 * (1 - q), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; PT.orb(gl, k.x, k.y, 95, '#c8d4ff', 0.18 + q * 0.4);
    });
    A.bolts.forEach(bo => {
      const r = SP.rng(Math.floor(bo.seed) + Math.floor(bo.t * 14)), run = (x, y, len, w2, dep) => { const pts = [[x, y]]; let px = x, py = y; const n = Math.max(4, Math.round(len / 55)); for (let i = 0; i < n; i++) { px += (r() - 0.5) * 84; py -= len / n; pts.push([px, py]); if (dep < 2 && r() < 0.26) run(px, py, len * 0.3, w2 * 0.45, dep + 1); } ctx.fillStyle = 'rgba(255,255,248,.96)'; FX.ribbon(ctx, pts, w2, w2 * 0.6); gl.fillStyle = 'rgba(170,190,255,.95)'; FX.ribbon(gl, pts, w2 * 4.5, w2 * 5); };
      ctx.globalAlpha = Math.min(1, bo.t * 5); gl.globalAlpha = ctx.globalAlpha; run(bo.x, bo.y, 800, 5, 0); ctx.globalAlpha = 1; gl.globalAlpha = 1;
    });
    f.rocks.forEach(k => { if (vis(k.x, k.y, k.r)) PT.rock(ctx, k, sunAt(f, k.x, k.y)); });
    f.skiffs.forEach(k => {
      if (k.saved && !(k.gone = (k.gone || 0) + dt, k.gone < 0.4) || !vis(k.x, k.y, 120)) return; const bob = PT.skiff(ctx, gl, k, now, sunAt(f, k.x, k.y));
      if (k.hold > 0) { [-9, 0, 9].forEach((o2, i) => { const pts = FX.quad(s.x, s.y, (s.x + k.x) / 2 + Math.sin(now * 5 + i * 2) * 13, (s.y + k.y) / 2 + 18 + o2, k.x + o2, k.y + bob, 12); ctx.fillStyle = ['#4d7a30', '#6f9f45', '#3d6428'][i]; FX.ribbon(ctx, pts, 4.4, 2.4); }); dial(ctx, k.x, k.y + bob, 58, k.hold / 1.6); }
    });
    f.tyndael.forEach((t, i) => { if (t.alive && vis(t.x, t.y, 50)) PT.tyndael(ctx, gl, t, i, now); });
    f.lutut.forEach(l => { if (vis(l.x, l.y, 460)) drawLutut(ctx, gl, l, now); });
    /* the seed's trail */
    const T = A.trail;
    if (T.length > 3) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt';
      for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i], k = Math.max(0, 1 - b[3] / 1.05), q = b[2]; if (k <= 0 || Math.hypot(a[0] - b[0], a[1] - b[1]) > 200) continue; const wd = (3 + 15 * (1 - k)) * Math.min(1.35, 0.5 + q * 0.6); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.strokeStyle = 'rgba(255,120,36,' + 0.20 * k * k * q + ')'; ctx.lineWidth = wd * 1.9; ctx.stroke(); ctx.strokeStyle = 'rgba(255,196,110,' + 0.42 * k * k * k * q + ')'; ctx.lineWidth = wd * 0.55; ctx.stroke(); }
      ctx.restore();
    }
    const other = (o, op) => PT.ship(ctx, gl, { x: o.x, y: o.y, ang: o.ang, heat: 1, thrusting: op.th, boostT: 0, lashT: 0, stun: 0 }, { heatMax: 1, lash: 100 }, now, Object.assign({ sun: sunAt(f, o.x, o.y), plain: true }, op));
    (opts.fleet || []).forEach(q => {
      if (!vis(q.x, q.y, 120)) return; ctx.save(); gl.save(); [ctx, gl].forEach(c => { c.translate(q.x, q.y); c.scale(0.62, 0.62); c.translate(-q.x, -q.y); }); other(q, { id: 'fl' + q.name, th: true, load: 3 }); ctx.restore(); gl.restore();
      nameTag(ctx, q.x, q.y - 60, q.name, '#9fe0a0', z);
    });
    (opts.others || []).forEach(o => {
      if (!vis(o.x, o.y, 160)) return;
      PT.orb(gl, o.x, o.y, 90, o.raidingMe ? '#ff5a4a' : '#8ab0ff', o.raidingMe ? 0.6 : 0.14);
      other(o, { id: 'o' + o.key, th: !!o.th, tint: o.color, load: o.cargo || 0 });
      nameTag(ctx, o.x, o.y - 86, o.name + (o.cargo ? ' · ' + o.cargo + ' in the hold' : ''), o.raidingMe ? '#ff8a7a' : '#dfe6ff', z);
      if (o.raidingMe || o.mine) {
        const a2 = o.mine ? s : o, b2 = o.mine ? o : s;
        for (let i = 0; i < 3; i++) { const pts = FX.quad(a2.x, a2.y, (a2.x + b2.x) / 2 + Math.sin(now * 7 + i * 2) * 18, (a2.y + b2.y) / 2 + 20 + i * 9, b2.x, b2.y, 12); ctx.fillStyle = ['#4d7a30', '#6f9f45', '#3d6428'][i]; FX.ribbon(ctx, pts, 5, 3); if (!i) { gl.fillStyle = 'rgba(200,255,150,.4)'; FX.ribbon(gl, pts, 6, 4); } }
        if (o.mine && opts.raid) dial(ctx, o.x, o.y, 88, opts.raid);
      }
    });
    (f.pirates || []).forEach(p => {
      if (p.state === 'gone' || !vis(p.x, p.y, 220)) return;
      const sc = PT.pirate(ctx, gl, p, now, sunAt(f, p.x, p.y)), struck = p.state === 'struck';
      if (p.hitT > 0) { ctx.globalCompositeOperation = 'lighter'; PT.orb(ctx, p.x, p.y, 84 * sc, '#ffd9a0', Math.min(1, p.hitT * 5) * 0.55); ctx.globalCompositeOperation = 'source-over'; }
      if (!struck && p.hull < p.hullMax) { const k = Math.max(0, p.hull / p.hullMax); ctx.save(); ctx.translate(p.x, p.y - 78 * sc); ctx.scale(1 / z, 1 / z); ctx.fillStyle = 'rgba(8,8,20,.75)'; ctx.fillRect(-35, -4, 70, 8); ctx.fillStyle = k > 0.5 ? '#f0a050' : '#ff5a48'; ctx.fillRect(-33.5, -2.5, 67 * k, 5); ctx.restore(); }
      nameTag(ctx, p.x, p.y - 94 * sc, (p.wanted ? '☠ WANTED · ' : '') + p.captain + ' · ' + theShip(p.ship), struck ? '#ffe2a0' : p.wanted ? '#ff9a8a' : '#e8ccff', z);
      if (struck) { nameTag(ctx, p.x, p.y + 88 * sc, 'Struck! Hold alongside to board', '#ffe2a0', z); if (p.boardT > 0) { [0, 1, 2].forEach(i => { const pts = FX.quad(s.x, s.y, (s.x + p.x) / 2 + Math.sin(now * 5 + i * 2) * 14, (s.y + p.y) / 2 + 14 + i * 8, p.x + (i - 1) * 16, p.y, 12); ctx.fillStyle = ['#4d7a30', '#6f9f45', '#3d6428'][i]; FX.ribbon(ctx, pts, 5, 3); }); dial(ctx, p.x, p.y, 84 * sc, p.boardT); } }
    });
    (f.escorts || []).forEach(e => {
      if (!e.alive || !vis(e.x, e.y, 120)) return;
      ctx.save(); gl.save(); [ctx, gl].forEach(c => { c.translate(e.x, e.y); c.scale(0.78, 0.78); c.translate(-e.x, -e.y); }); other(e, { id: 'e' + e.id, th: Math.hypot(e.vx, e.vy) > 120, tint: '#9fe0a0', load: 2 }); ctx.restore(); gl.restore();
      nameTag(ctx, e.x, e.y - 72, theShip(e.name) + (e.hull < e.hullMax ? ' · ' + Math.round(e.hull / e.hullMax * 100) + '%' : ''), '#9fe0a0', z);
    });
    (f.shots || []).forEach(b => {
      if (!vis(b.x, b.y, 80)) return; const a = Math.atan2(b.vy, b.vx), bx = b.x + b.vx * acc, by = b.y + b.vy * acc;
      if (b.kind === 'knife') { PT.orb(gl, bx, by, 34, '#9a78ff', 0.8); ctx.save(); ctx.translate(bx, by); ctx.rotate(a); const g = ctx.createLinearGradient(-52, 0, 0, 0); g.addColorStop(0, 'rgba(150,110,255,0)'); g.addColorStop(1, 'rgba(190,160,255,.75)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-52, 0); ctx.lineTo(0, 4); ctx.fill(); ctx.rotate(now * 22 - a); ctx.fillStyle = '#f0ecff'; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.quadraticCurveTo(-2, -5, 15, -1); ctx.quadraticCurveTo(2, 3, -15, 0); ctx.fill(); ctx.fillStyle = '#4a3a6a'; ctx.fillRect(-15, -1.6, 8, 3.2); ctx.restore(); }
      else if (b.kind === 'stone') { ctx.save(); ctx.translate(bx, by); ctx.rotate(a); ctx.strokeStyle = 'rgba(230,220,200,.28)'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-34, 0); ctx.stroke(); ctx.restore(); PT.rock(ctx, { x: bx, y: by, r: 9, seed: 0.4, spin: now * 9 }, 1); }
      else { const esc = b.from === 'escort', c0 = esc ? '#b8f090' : '#ffab3c'; PT.orb(gl, bx, by, 42, c0, 0.9); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(bx, by); ctx.rotate(a); const g = ctx.createLinearGradient(-86, 0, 6, 0); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(0.7, FX.rgba(c0, 0.55)); g.addColorStop(1, '#fffbe6'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(9, 0); ctx.quadraticCurveTo(2, -6.5, -86, 0); ctx.quadraticCurveTo(2, 6.5, 9, 0); ctx.fill(); ctx.restore(); }
    });
    /* the ship, and the light it throws on the ground below it */
    const sun = sunAt(f, s0.x, s0.y);
    if (P.near && P.alt < 420 && !f.wrecked) { const k = 1 - P.alt / 420, gx = P.near.x + nx * (P.near.r + 4), gy = P.near.y + ny * (P.near.r + 4); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(gx, gy); ctx.rotate(Math.atan2(ny, nx) + Math.PI / 2); ctx.scale(1, 0.20); PT.orb(ctx, 0, 0, 150, s0.thrusting ? '#ff9a40' : '#ffc880', k * (s0.thrusting ? 0.55 : 0.26)); ctx.restore(); }
    if (!f.wrecked || opts.pic) PT.ship(ctx, gl, s, S, now, { id: 'me', sun, braking: opts.braking, load: f.cargo });
    if (s0.lashT > 0) { const k = s0.lashT / 0.35; ctx.strokeStyle = 'rgba(186,248,146,' + k * 0.4 + ')'; ctx.lineWidth = 2 + 5 * k; ctx.beginPath(); ctx.arc(s.x, s.y, S.lash * (1.06 - k * 0.3), 0, TAU); ctx.stroke(); }
    drawParts(ctx, gl, vis);
    /* coming down: which way the ground is moving under you, and whether that is gentle enough */
    if (!pose && P.near && P.alt < 560 && -((s0.vx - gv[0]) * nx + (s0.vy - gv[1]) * ny) > -26 && !s0.grounded && !f.docked && !f.wrecked) {
      const rx = s0.vx - gv[0], ry = s0.vy - gv[1], vn = -(rx * nx + ry * ny), ok = rel < 150 && vn < 120, near = rel < 210 && vn < 170, c = ok ? '#a6f0a0' : near ? '#ffd36a' : '#ff7a66', al = Math.min(1, (560 - P.alt) / 160) * 0.9, L = Math.min(150, rel * 0.42);
      if (rel > 12) { const a = Math.atan2(ry, rx), r0 = 92; ctx.save(); ctx.globalAlpha = al; ctx.translate(s.x, s.y); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5 / z; ctx.beginPath(); ctx.arc(0, 0, r0, 0, TAU); ctx.stroke(); ctx.rotate(a); ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 3 / z; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r0, 0); ctx.lineTo(r0 + L, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r0 + L + 13 / z, 0); ctx.lineTo(r0 + L - 3 / z, -7 / z); ctx.lineTo(r0 + L - 3 / z, 7 / z); ctx.fill(); ctx.restore(); }
      A.landing = { ok, near, rel, alt: P.alt };
    } else A.landing = null;
    gl.restore(); ctx.restore();

    glow.end(ctx, 0.72);
    if (A.flash) { ctx.fillStyle = 'rgba(222,230,255,' + A.flash + ')'; ctx.fillRect(0, 0, W, H); }
    A.mistK = (A.mistK || 0) + ((f.inMist ? 1 : 0) - (A.mistK || 0)) * Math.min(1, dt * 2);
    if (A.mistK > 0.01) { ctx.fillStyle = 'rgba(196,222,255,' + 0.20 * A.mistK + ')'; ctx.fillRect(0, 0, W, H); }
    if (A.hurt > 0.01) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, 'rgba(255,60,30,0)'); g.addColorStop(1, 'rgba(255,60,30,' + 0.40 * A.hurt + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }

    /* where your jobs are going (and anyone adrift): markers round an oval, so they keep clear of the corners and of each other */
    const cy0 = H * 0.5 + 6, ex = Math.max(90, W / 2 - (W > 720 ? 66 : 50)), ey = Math.max(90, H / 2 - (W > 720 ? 74 : 128)), put = [];
    (opts.targets || []).forEach(t => {
      const pp = t.port ? SP.portPos(SP.port(t.port), f.bodies) : t; if (!pp) return; const sx = SX(pp.x), sy = SY(pp.y); if (sx > 40 && sx < W - 40 && sy > 60 && sy < H - 40) return;
      put.push({ t, a: Math.atan2((sy - cy0) / ey, (sx - W / 2) / ex), d: Math.hypot(pp.x - s0.x, pp.y - s0.y) });
    });
    put.sort((a, b) => a.a - b.a); const gap = W > 720 ? 0.33 : 0.42; for (let k = 0; k < 7; k++) for (let i = 1; i < put.length; i++) { const d = put[i].a - put[i - 1].a; if (d < gap) { const m = (gap - d) / 2; put[i].a += m; put[i - 1].a -= m; } }
    put.forEach(q => {
      const x = W / 2 + Math.cos(q.a) * ex, y = cy0 + Math.sin(q.a) * ey, col = q.t.color || '#ffd36a', ang = Math.atan2(Math.sin(q.a) * ey, Math.cos(q.a) * ex), text = q.t.label, dist = Math.round(q.d / 40) + ' m';
      ctx.save(); ctx.translate(x, y); ctx.save(); ctx.rotate(ang); ctx.fillStyle = 'rgba(8,10,26,.55)'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill(); ctx.strokeStyle = FX.rgba(col, 0.55); ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-5, -7); ctx.lineTo(-2, 0); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.font = '600 12px system-ui, sans-serif'; const wd = Math.max(ctx.measureText(text).width, 40) + 16, left = Math.cos(q.a) > 0.45, right = Math.cos(q.a) < -0.45, tx2 = left ? -22 - wd : right ? 22 : -wd / 2, ty2 = left || right ? -17 : Math.sin(q.a) > 0 ? -54 : 20;
      ctx.fillStyle = 'rgba(8,10,26,.58)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(tx2, ty2, wd, 34, 9); else ctx.rect(tx2, ty2, wd, 34); ctx.fill(); ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText(text, tx2 + wd / 2, ty2 + 14); ctx.fillStyle = 'rgba(230,234,255,.75)'; ctx.font = '11px system-ui, sans-serif'; ctx.fillText(dist, tx2 + wd / 2, ty2 + 28); ctx.restore();
    });
    return { SX, SY, z };
  };
  const theShip = n => /^the /i.test(n) ? n : 'the ' + n;
  A.theShip = theShip;
  /* a ring that fills: vines going across, a tow taking hold */
  function dial(ctx, x, y, r, k) { ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(8,10,26,.5)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#ffdc7a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k)); ctx.stroke(); ctx.restore(); }

  function aurora(ctx, gl, f, w, cam, W, H, z, now, deep) {
    const fx = w.flow[0], fy = w.flow[1];
    const along0 = cam.x * fx + cam.y * fy;
    const span = Math.hypot(W, H) / z * 0.8;
    const bands = [[0, 0.42, '#b070ff'], [0.22, 0.25, '#70e0ff'], [-0.25, 0.2, '#ff80e0']];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!deep) bands.forEach(([off, wid, col], bi) => {
      const pts = [];
      for (let sAl = -span; sAl <= span; sAl += 60) {
        const al = along0 + sAl;
        const wob = Math.sin(al * 0.0016 + now * 0.5 + bi * 2) * w.w * 0.22 + Math.sin(al * 0.004 - now * 0.9 + bi) * w.w * 0.08;
        const across = w.off + off * w.w + wob;
        pts.push([w.nx * across + fx * al, w.ny * across + fy * al]);
      }
      ctx.fillStyle = FX.rgba(col, f.inWave ? 0.16 : 0.11); FX.ribbon(ctx, pts, w.w * wid, w.w * wid);
      ctx.fillStyle = FX.rgba(col, 0.1); FX.ribbon(ctx, pts, w.w * wid * 0.4, w.w * wid * 0.4);
      gl.fillStyle = FX.rgba(col, 0.25); FX.ribbon(gl, pts, w.w * wid * 0.5, w.w * wid * 0.5);
    });
    /* light running along it */
    ctx.strokeStyle = 'rgba(240,220,255,.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < (deep ? 0 : 46); i++) {
      const al = along0 + ((hash(i) * 8000 + now * 460) % 8000 - 4000), across = w.off + (hash(i * 7) - 0.5) * w.w * 0.8;
      const x = w.nx * across + fx * al, y = w.ny * across + fy * al;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - fx * 140, y - fy * 140); ctx.stroke();
    }
    ctx.restore();
    /* RubberMcFly, glowing in the wave */
    f.flies.forEach((m, i) => {
      if (m.got || m.x == null) return;
      const bob = Math.sin(now * 3 + m.ph) * 8, x = m.x, y = m.y + bob;
      FX.orb(gl, x, y, 40, '#ff90f0', 0.9);
      ctx.fillStyle = '#ffe8fc'; ctx.beginPath(); ctx.ellipse(x, y, 8, 6, Math.sin(now * 4 + i) * 0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,250,.6)';
      [-1, 1].forEach(sd => { ctx.beginPath(); ctx.ellipse(x - 2, y + sd * 7, 7, 3 + Math.abs(Math.sin(now * 20 + i)) * 3, sd * 0.6, 0, TAU); ctx.fill(); });
    });
  }

  A.drawLutut = drawLutut;   /* the Rokarvac (rokarvac.html) shows it too */
  /* the Lútut, seen from above: frames rendered from its model (img/lutut/), facing right, turned to its heading.
     Until they have loaded, the old painted Lutut stands in. */
  const LUT = (() => {
    const names = ['fly0', 'fly1', 'fly2', 'fly3', 'fly4', 'fly5', 'glide', 'dive0', 'dive1', 'screech'], im = {};
    const base = (document.currentScript && document.currentScript.src) ? new URL('../img/lutut/', document.currentScript.src).href : 'img/lutut/';   // works from any page that loads this file
    if (typeof Image !== 'undefined') names.forEach(n => { const i = new Image(); i.src = base + n + '.png'; im[n] = i; });
    return { im, ready: () => names.every(n => im[n] && im[n].complete && im[n].naturalWidth > 0) };
  })();
  function drawLutut(ctx, gl, l, now) {
    if (!LUT.ready()) return drawLututOld(ctx, gl, l, now);
    const ang = Math.atan2(l.vy, l.vx) || 0, diving = l.state === 'dive', screech = l.state === 'screech';
    if (diving) { const tg = ctx.createLinearGradient(0, 0, -260, 0); tg.addColorStop(0, 'rgba(60,40,60,.35)'); tg.addColorStop(1, 'rgba(60,40,60,0)'); ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(ang); ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(30, -20); ctx.lineTo(-260, -60); ctx.lineTo(-260, 60); ctx.lineTo(30, 20); ctx.fill(); ctx.restore(); }
    // the wingbeat: six frames round the same beat the old Lutut flapped at
    const ph = ((now * 5 + (l.ph || 0)) / TAU % 1 + 1) % 1;
    const name = screech ? 'screech' : diving ? (l.t > 1.0 ? 'dive0' : 'dive1') : 'fly' + Math.floor(ph * 6);
    const img = LUT.im[name], W = 250, H = W * img.naturalHeight / img.naturalWidth;
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(ang);
    ctx.drawImage(img, -W * 0.58, -H / 2, W, H);
    ctx.restore();
    // the eyes keep their soft glow (bloomed with the rest of the glowing things)
    const eye = '#ffd040';
    gl.save(); gl.translate(l.x, l.y); gl.rotate(ang); FX.orb(gl, W * 0.223, -H * 0.058, 7, eye, 0.45); FX.orb(gl, W * 0.223, H * 0.058, 7, eye, 0.45); gl.restore();   // where the eyes are in the frames
    if (screech) {
      for (let k = 0; k < 3; k++) {
        const rr = ((1.1 - l.t) * 420 + k * 130) % 440;
        ctx.strokeStyle = 'rgba(255,120,130,' + Math.max(0, 0.65 - rr / 680) + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(l.x, l.y, rr, 0, TAU); ctx.stroke();
      }
    }
  }
  function drawLututOld(ctx, gl, l, now) {
    const ang = Math.atan2(l.vy, l.vx) || 0, diving = l.state === 'dive', flap = diving ? 0.15 : Math.sin(now * 5 + l.ph) * 0.5;
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(ang);
    if (diving) { const tg = ctx.createLinearGradient(0, 0, -260, 0); tg.addColorStop(0, 'rgba(60,40,60,.35)'); tg.addColorStop(1, 'rgba(60,40,60,0)'); ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(30, -20); ctx.lineTo(-260, 0); ctx.lineTo(30, 20); ctx.fill(); }
    const body = '#241a26', rim = 'rgba(200,180,255,.5)';
    /* wings: long feathers fanning out */
    [-1, 1].forEach(sd => {
      const span = 110 + flap * 50;
      for (let k = 0; k < 7; k++) {
        const t = k / 6;
        const bx = 14 - t * 40, by = sd * 10;
        const tx = -20 - t * 70 - (1 - t) * 10, ty = sd * (span * (0.55 + t * 0.45) - t * 30);
        ctx.fillStyle = k % 2 ? body : '#2e2232';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + tx) / 2 + 10, (by + ty) / 2, tx, ty); ctx.quadraticCurveTo((bx + tx) / 2 - 14, (by + ty) / 2, bx - 14, by); ctx.fill();
      }
      ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, sd * 8); ctx.quadraticCurveTo(-10, sd * span * 0.7, -40, sd * span * 0.95); ctx.stroke();
    });
    /* body and tail */
    const bg = ctx.createLinearGradient(0, -22, 0, 22);
    bg.addColorStop(0, '#4a3a52'); bg.addColorStop(1, '#140c16');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(52, 0); ctx.quadraticCurveTo(10, -24, -46, 0); ctx.quadraticCurveTo(10, 24, 52, 0); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(-86, -16); ctx.lineTo(-76, 0); ctx.lineTo(-86, 16); ctx.closePath(); ctx.fill();
    /* the head, a hooked beak, the eyes */
    ctx.fillStyle = '#6a5a40'; ctx.beginPath(); ctx.moveTo(50, -5); ctx.quadraticCurveTo(70, -2, 64, 8); ctx.lineTo(50, 4); ctx.fill();
    const eye = diving || l.state === 'screech' ? '#ff4a3a' : '#e0b040';
    ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(42, -6, 3.4, 0, TAU); ctx.arc(42, 6, 3.4, 0, TAU); ctx.fill();
    gl.save(); gl.translate(l.x, l.y); gl.rotate(ang); FX.orb(gl, 42, -6, 14, eye, 0.9); FX.orb(gl, 42, 6, 14, eye, 0.9); gl.restore();
    ctx.restore();
    if (l.state === 'screech') {
      for (let k = 0; k < 3; k++) {
        const rr = ((1.1 - l.t) * 420 + k * 130) % 440;
        ctx.strokeStyle = 'rgba(255,120,130,' + Math.max(0, 0.65 - rr / 680) + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(l.x, l.y, rr, 0, TAU); ctx.stroke();
      }
    }
  }

  /* ---------------- the little map in the corner ---------------- */
  A.minimap = function (ctx, W, H, f, marks, others, fleet) {
    ctx.clearRect(0, 0, W, H);
    const u = Math.min(W, H) / 220, R0 = Math.min(W, H) / 2 - 3 * u, far = Math.max(23000, Math.hypot(f.ship.x - f.bodies.velki.x, f.ship.y - f.bodies.velki.y)), k = R0 / Math.min(40000, far * 1.08);
    const cx = W / 2 - f.bodies.velki.x * k, cy = H / 2 - f.bodies.velki.y * k;
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H / 2, R0, 0, TAU); ctx.clip();
    const bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R0);
    bg.addColorStop(0, 'rgba(24,26,62,.74)'); bg.addColorStop(1, 'rgba(6,7,22,.88)'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(190,200,255,.16)'; ctx.lineWidth = u; SP.BODIES.forEach(b => { if (!b.orbit) return; const c = f.bodies[b.orbit[0]]; ctx.beginPath(); ctx.arc(cx + c.x * k, cy + c.y * k, b.orbit[1] * k, 0, TAU); ctx.stroke(); });
    f.list.forEach(b => drawGlobe(ctx, b, cx + b.x * k, cy + b.y * k, Math.max(b.r < 400 ? 6 * u : 11 * u, b.r * k), f.t));
    (marks || []).forEach(id => { const pp = SP.portPos(SP.port(id), f.bodies); if (!pp) return; const x = cx + pp.x * k, y = cy + pp.y * k; PT.orb(ctx, x, y, 13 * u, '#ffd36a', 0.9); ctx.fillStyle = '#fff2c8'; ctx.beginPath(); ctx.arc(x, y, 3 * u, 0, TAU); ctx.fill(); });
    f.skiffs.forEach(s2 => { if (!s2.saved) { ctx.fillStyle = '#ff7a6a'; ctx.fillRect(cx + s2.x * k - 2 * u, cy + s2.y * k - 2 * u, 4 * u, 4 * u); } });
    (fleet || []).forEach(q => { ctx.fillStyle = '#9fe0a0'; ctx.fillRect(cx + q.x * k - 1.5 * u, cy + q.y * k - 1.5 * u, 3 * u, 3 * u); });
    (f.pirates || []).forEach(p => { if (p.state === 'gone') return; ctx.fillStyle = p.state === 'struck' ? '#ffe2a0' : p.wanted ? '#ff4a4a' : '#c88aff'; const x = cx + p.x * k, y = cy + p.y * k; ctx.beginPath(); ctx.moveTo(x, y - 4.4 * u); ctx.lineTo(x + 4 * u, y + 3 * u); ctx.lineTo(x - 4 * u, y + 3 * u); ctx.fill(); });
    (others || []).forEach(o => { ctx.fillStyle = o.raidingMe ? '#ff5a4a' : o.color || '#8ab0ff'; ctx.beginPath(); ctx.arc(cx + o.x * k, cy + o.y * k, 3 * u, 0, TAU); ctx.fill(); });
    ctx.restore();
    const rim = ctx.createLinearGradient(0, 0, W, H); rim.addColorStop(0, 'rgba(255,226,160,.85)'); rim.addColorStop(0.5, 'rgba(200,170,110,.35)'); rim.addColorStop(1, 'rgba(255,226,160,.55)'); ctx.strokeStyle = rim; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(W / 2, H / 2, R0, 0, TAU); ctx.stroke();
    /* you (pinned to the rim when you are off the chart) */
    let sx = cx + f.ship.x * k, sy = cy + f.ship.y * k;
    const dx = sx - W / 2, dy = sy - H / 2, d = Math.hypot(dx, dy);
    if (d > R0 - 6 * u) { sx = W / 2 + dx / d * (R0 - 8 * u); sy = H / 2 + dy / d * (R0 - 8 * u); ctx.fillStyle = '#ffe2a0'; ctx.font = 'bold ' + 14 * u + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('off the chart', W / 2, H / 2 + R0 * 0.8); }
    PT.orb(ctx, sx, sy, 13 * u, '#ffffff', 0.6); ctx.save(); ctx.translate(sx, sy); ctx.rotate(f.ship.ang); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(8 * u, 0); ctx.lineTo(-5 * u, -5 * u); ctx.lineTo(-2 * u, 0); ctx.lineTo(-5 * u, 5 * u); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  };

  /* the sky painted behind a chart: the same sky you fly through, dimmed so the ink stands out */
  function chartSky(ctx, W, H, ox, oy, now) {
    const p = SP.space && SP.space.ok && SP.space.sky(now); ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
    if (!p) { drawSky(ctx, W, H, { x: ox, y: oy }, 1, now); return; }
    const k = Math.max(W / 1600, H / 1000) * 1.18, w = 1600 * k, h = 1000 * k, mx = (w - W) / 2, my = (h - H) / 2; ctx.globalAlpha = 0.62; ctx.drawImage(p, -mx - Math.max(-mx, Math.min(mx, ox * 0.02)), -my - Math.max(-my, Math.min(my, oy * 0.02)), w, h); ctx.globalAlpha = 1;
  }
  /* ---------------- the chart of the sky (the port screen) ---------------- */
  A.chart = function (ctx, W, H, T, here, marks, now, fleet) {
    const L = SP.layout(T);
    chartSky(ctx, W, H, 0, 0, now); if (SP.space && SP.space.ok) SP.space.grow();
    const k = Math.min(W, H) / 44000;
    const cx = W / 2, cy = H / 2;
    ctx.strokeStyle = 'rgba(255,226,160,.22)'; ctx.lineWidth = 1;
    SP.BODIES.forEach(b => { if (!b.orbit) return; const c = L[b.orbit[0]]; ctx.beginPath(); ctx.arc(cx + c.x * k, cy + c.y * k, b.orbit[1] * k, 0, TAU); ctx.stroke(); });
    const BIG = b => A.mapBig(b, k);
    Object.values(L).forEach(b => {
      const x = cx + b.x * k, y = cy + b.y * k, r = b.r * k * BIG(b);
      drawGlobe(ctx, b, x, y, r, now);
      ctx.fillStyle = 'rgba(240,238,255,.95)'; ctx.font = (b.r < 400 ? '11px' : '13px') + ' Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(b.name, x, b.r >= 400 ? y + r + 15 : y - r - 6);
    });
    SP.portsIn(L).forEach(p => {
      const pp = SP.portPos(p, L), bb = L[p.body], big = BIG(bb);
      const x = cx + (bb.x + (pp.x - bb.x) * big) * k, y = cy + (bb.y + (pp.y - bb.y) * big) * k;
      const mk = marks && marks.has(p.id), ev = SP.portEvent && SP.portEvent(p.id, SP.skyDay(T));
      if (mk) FX.orb(ctx, x, y, 14, '#ffd36a', 0.7);
      ctx.fillStyle = p.id === here ? '#ffffff' : mk ? '#ffd36a' : ev ? '#ffb0e0' : 'rgba(214,214,240,.8)';
      ctx.beginPath(); ctx.arc(x, y, p.id === here ? 5 : mk ? 4 : 2.4, 0, TAU); ctx.fill();
      if (p.id === here) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 9 + Math.sin(now * 3) * 2, 0, TAU); ctx.stroke(); }
    });
    (fleet || []).forEach(sh => { const q = SP.fleetPos(sh, T, L); if (q) { ctx.fillStyle = '#9fe0a0'; ctx.beginPath(); ctx.arc(cx + q.x * k, cy + q.y * k, 2.5, 0, TAU); ctx.fill(); } });
    if (!(SP.space && SP.space.ok)) A.bakeSome();
  };
  /* a world drawn small (charts and the map): the same world you fly round, turned as it is now */
  function drawGlobe(ctx, b, x, y, r, now) {
    const Lk = A.LOOKS[b.look] || A.LOOKS.kalo; if (SP.space && SP.space.ok) { const g = SP.space.globe(b.look, b.rot || 0, now || 0); if (g) { const q = r / 0.41; PT.orb(ctx, x, y, r * 1.7, Lk.air, 0.30); ctx.drawImage(g, x - q / 2, y - q / 2, q, q); return; } }
    const Bk = SP.space && SP.space.ok ? null : bodyArt(b.look);
    PT.orb(ctx, x, y, r * 1.6, Lk.air, 0.3);
    if (Bk) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(b.rot || 0); ctx.drawImage(Bk.alb, -r, -r, r * 2, r * 2); ctx.drawImage(Bk.clo, -r, -r, r * 2, r * 2); ctx.restore();
      ctx.drawImage(Bk.sha, x - r, y - r, r * 2, r * 2); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(Bk.lit, x - r, y - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over';
    } else { const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r); g.addColorStop(0, FX.shade(Lk.sea, 0.3)); g.addColorStop(1, Lk.deep); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  }
  /* how much bigger than life to draw a world at a scale, so it stays readable */
  A.mapBig = function (b, k) { const px = b.r * k; return px >= 22 ? 1 : Math.min(b.r < 400 ? 4 : 3, 22 / Math.max(1, px)); };

  /* ---------------- the sky map ---------------- */
  A.map = function (ctx, W, H, o) {
    const T = o.T, k = o.scale, L = SP.layout(T);
    if (o.extra && o.extra.karn) L.karn = o.extra.karn;
    chartSky(ctx, W, H, o.cx * 0.05, o.cy * 0.05, o.now); if (SP.space && SP.space.ok) SP.space.grow();
    const SX = x => (x - o.cx) * k + W / 2, SY = y => (y - o.cy) * k + H / 2;
    /* a faint grid of the sky's leagues */
    ctx.strokeStyle = 'rgba(160,170,255,.06)'; ctx.lineWidth = 1;
    const step = Math.pow(10, Math.ceil(Math.log10(160 / k)));
    for (let gx = Math.floor((o.cx - W / 2 / k) / step) * step; gx < o.cx + W / 2 / k; gx += step) { ctx.beginPath(); ctx.moveTo(SX(gx), 0); ctx.lineTo(SX(gx), H); ctx.stroke(); }
    for (let gy = Math.floor((o.cy - H / 2 / k) / step) * step; gy < o.cy + H / 2 / k; gy += step) { ctx.beginPath(); ctx.moveTo(0, SY(gy)); ctx.lineTo(W, SY(gy)); ctx.stroke(); }
    /* orbits, and each world's path over the next few minutes */
    SP.BODIES.forEach(b => {
      if (!b.orbit) return;
      const c = L[b.orbit[0]];
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(SX(c.x), SY(c.y), b.orbit[1] * k, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,226,160,.45)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let s = 0; s <= 300; s += 15) { const Lf = SP.layout(T + s), q = Lf[b.id]; s ? ctx.lineTo(SX(q.x), SY(q.y)) : ctx.moveTo(SX(q.x), SY(q.y)); }
      ctx.stroke(); ctx.lineWidth = 1;
    });
    /* the dangerous places */
    const zone = (x, y, r, col, label) => { ctx.fillStyle = FX.rgba(col, 0.12); ctx.strokeStyle = FX.rgba(col, 0.45); ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(SX(x), SY(y), Math.max(8, r * k), 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); if (label && r * k > 14) { ctx.fillStyle = FX.rgba(col, 0.85); ctx.font = '11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(label, SX(x), SY(y) + Math.max(8, r * k) + 12); } };
    const nekh = SP.portPos(SP.port('nekh'), L), ash = SP.portPos(SP.port('ashen'), L);
    zone(nekh.x + nekh.nx * 600, nekh.y + nekh.ny * 600, 800, '#a0a8ff', 'storms');
    zone(ash.x + ash.nx * 300, ash.y + ash.ny * 300, 700, '#c8e0ff', 'oath-mist');
    zone(L.leotik.x, L.leotik.y, L.leotik.r + 1400, '#ff9a40', 'Tyndael & Lutut');
    { const R = SP.body('bolo').orbit[1], vx = SX(L.velki.x), vy = SY(L.velki.y); for (let i = 0; i < 420; i++) { const an = hash(i) * TAU + T * 0.002, d = R + (hash(i * 3) + hash(i * 7) - 1) * 620, x = vx + Math.cos(an) * d * k, y = vy + Math.sin(an) * d * k; if (x < 0 || y < 0 || x > W || y > H) continue; const q = 0.5 + hash(i * 11) * 1.3; ctx.fillStyle = 'rgba(214,200,184,' + (0.25 + hash(i * 5) * 0.4) + ')'; ctx.fillRect(x, y, q, q); } } ctx.lineWidth = 1;
    /* the worlds */
    Object.values(L).forEach(b => {
      const big = A.mapBig(b, k), r = b.r * k * big;
      drawGlobe(ctx, b, SX(b.x), SY(b.y), r, o.now);
      ctx.fillStyle = 'rgba(235,235,255,.92)'; ctx.font = (b.r >= 400 ? 'bold 14px' : '12px') + ' Georgia, serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(6,8,22,.7)'; ctx.strokeText(b.name, SX(b.x), SY(b.y) - r - 10); ctx.fillText(b.name, SX(b.x), SY(b.y) - r - 10);
    });
    /* ports */
    const routeAt = {};
    (o.route || []).forEach((id, i) => { routeAt[id] = i + 1; });
    const dueAt = {};
    (o.hold || []).forEach(j => { dueAt[j.to] = Math.min(dueAt[j.to] || 1e18, j.taken + j.par); });
    const portXY = p => { const pp = SP.portPos(p, L), b = L[p.body], big = A.mapBig(b, k); return [SX(b.x + (pp.x - b.x) * big), SY(b.y + (pp.y - b.y) * big)]; };
    SP.portsIn(L).forEach(p => {
      const [x, y] = portXY(p);
      const inRoute = routeAt[p.id], due = dueAt[p.id];
      if (due != null) FX.orb(ctx, x, y, 18, '#ffd36a', 0.6);
      ctx.fillStyle = p.id === o.here ? '#fff' : inRoute ? '#9fe0ff' : due != null ? '#ffd36a' : 'rgba(210,210,240,.8)';
      ctx.beginPath(); ctx.arc(x, y, inRoute || due != null || p.id === o.here ? 5 : 3.5, 0, TAU); ctx.fill();
      const bodyPx = L[p.body].r * k * A.mapBig(L[p.body], k);
      if (!(inRoute || due != null || p.id === o.here || bodyPx >= 46)) return;      /* names only when there is room for them */
      ctx.font = (inRoute || due != null ? 'bold ' : '') + '11.5px system-ui'; ctx.textAlign = 'left';
      const label = (inRoute ? inRoute + '. ' : '') + p.name + (due != null ? ' · due ' + SP.clockOf(due) : '');
      ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(6,8,22,.75)'; ctx.strokeText(label, x + 8, y + 3); ctx.fillStyle = inRoute ? '#bfeaff' : due != null ? '#ffe2a0' : 'rgba(225,225,250,.85)'; ctx.fillText(label, x + 8, y + 3);
    });
    /* the route */
    if (o.route && o.route.length) {
      ctx.strokeStyle = 'rgba(159,224,255,.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 7]);
      ctx.beginPath();
      let first = true;
      if (o.ship) { ctx.moveTo(SX(o.ship.x), SY(o.ship.y)); first = false; }
      else if (o.here) { const h = SP.port(o.here); if (L[h.body]) { const [x, y] = portXY(h); ctx.moveTo(x, y); first = false; } }
      o.route.forEach(id => { const p = SP.port(id); if (!L[p.body]) return; const [x, y] = portXY(p); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); });
      ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    /* hired skiffs, other pilots, you */
    (o.fleet || []).forEach(sh => { const q = SP.fleetPos(sh, T, L); if (!q) return; ctx.fillStyle = '#9fe0a0'; ctx.beginPath(); ctx.arc(SX(q.x), SY(q.y), 3.5, 0, TAU); ctx.fill(); ctx.font = '10px system-ui'; ctx.fillText(sh.crew, SX(q.x) + 6, SY(q.y) - 4); });
    (o.pirates || []).forEach(p => { if (p.state === 'gone') return; ctx.fillStyle = p.state === 'struck' ? '#ffe2a0' : p.wanted ? '#ff3a3a' : '#c070ff'; ctx.beginPath(); ctx.arc(SX(p.x), SY(p.y), 4, 0, TAU); ctx.fill(); if (p.wanted) { ctx.font = '11px system-ui'; ctx.fillText('☠ ' + p.captain, SX(p.x) + 7, SY(p.y) + 4); } });
    (o.others || []).forEach(p => { ctx.fillStyle = p.color || '#8ab0ff'; ctx.beginPath(); ctx.arc(SX(p.x), SY(p.y), 4, 0, TAU); ctx.fill(); ctx.font = '11px system-ui'; ctx.fillText(p.name, SX(p.x) + 7, SY(p.y) + 4); });
    if (o.ship) {
      const x = SX(o.ship.x), y = SY(o.ship.y);
      FX.orb(ctx, x, y, 22, '#ffffff', 0.5);
      ctx.save(); ctx.translate(x, y); ctx.rotate(o.ship.ang); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.font = 'bold 12px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText('you', x + 12, y - 8);
    }
    if (o.ahead) { ctx.fillStyle = 'rgba(255,226,160,.9)'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('The sky in ' + o.ahead / 60 + ' min (' + SP.clockOf(T) + ')', W / 2, 24); }
    ctx.fillStyle = 'rgba(220,220,255,.55)'; ctx.font = '11px system-ui'; ctx.textAlign = 'left'; if (W > 560) ctx.fillText('Drag to look round. Wheel or buttons to zoom. Tap a port to add it to your route.', 12, H - 12);
    if (!(SP.space && SP.space.ok)) A.bakeSome();
  };
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   DYA'AKARA — ui/token_scene.js
   The painted places behind the creatures on tokens and cards:
   each element has its own (a wood for Ular, deep water for Su,
   burning hills for Eldi, high cloud for Fti). Painted once per
   size and kept. Only looks: nothing here touches the tokens.
   ============================================================ */
(function () {
  'use strict';
  const DYA = window.DYA = window.DYA || {};
  const TAU = Math.PI * 2;
  const PAL = {
    Ular: { sky: ['#dfe0a4', '#8a9a58', '#33431f'], far: '#74884c', mid: '#435c2c', near: '#22341a', ground: ['#5d7434', '#1a2712'], sun: '#fff2b8', mote: '#f6f0a0', rim: '#a9cf7a' },
    Su:   { sky: ['#a6ecec', '#2f8db0', '#0c2f56'], far: '#2b7f9e', mid: '#185a80', near: '#0b3358', ground: ['#2c7590', '#06203a'], sun: '#e4ffff', mote: '#c8fbff', rim: '#7fd0f0' },
    Eldi: { sky: ['#ffdf96', '#e0702c', '#4a1524'], far: '#a5482c', mid: '#642524', near: '#2c1018', ground: ['#7a3420', '#1c0a0c'], sun: '#fff0b0', mote: '#ffb04a', rim: '#ffb070' },
    Fti:  { sky: ['#fff6df', '#c3c2dc', '#626a96'], far: '#d6d2e4', mid: '#a4a8c8', near: '#7a80a8', ground: ['#e4dfe8', '#666d96'], sun: '#ffffff', mote: '#ffffff', rim: '#e8e8f8' },
  };
  const RAR = ['#b0aa9a', '#86b478', '#74a8d2', '#a588d8', '#e0b455', '#dc6a5c', '#7fe4e8'];
  const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const alpha = (hex, a) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

  /* a w × h picture of an element's place; the ground line sits at g of the height */
  function paint(el, w, h, g) {
    const P = PAL[el] || PAL.Ular, c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    const x = c.getContext('2d'), r = seeded(el.length * 7919 + el.charCodeAt(0) * 31), gy = h * g, S = Math.min(w, h);
    let q = x.createLinearGradient(0, 0, 0, gy * 1.1); q.addColorStop(0, P.sky[2]); q.addColorStop(0.55, P.sky[1]); q.addColorStop(1, P.sky[0]); x.fillStyle = q; x.fillRect(0, 0, w, h);
    const sx = w * 0.28, sy = h * (el === 'Su' ? -0.05 : 0.24);
    q = x.createRadialGradient(sx, sy, 0, sx, sy, S * 0.75); q.addColorStop(0, alpha(P.sun, 0.95)); q.addColorStop(0.12, alpha(P.sun, 0.5)); q.addColorStop(1, alpha(P.sun, 0)); x.fillStyle = q; x.fillRect(0, 0, w, h);
    const ridge = (base, amp, col, n, rough) => {
      const f = []; for (let i = 0; i < 5; i++) f.push([r() * TAU, (i + 1) * n * (0.8 + r() * 0.4), 1 / (i + 1)]);
      x.beginPath(); x.moveTo(0, h);
      for (let px = 0; px <= w + 2; px += 2) { let v = 0; for (const k of f) v += Math.sin(px / w * k[1] * TAU + k[0]) * k[2]; if (rough) v += Math.abs(Math.sin(px / w * n * 31)) * rough; x.lineTo(px, base - v * amp); }
      x.lineTo(w, h); x.closePath();
      const e = x.createLinearGradient(0, base - amp * 2, 0, base + amp * 3); e.addColorStop(0, col); e.addColorStop(1, alpha(P.sky[0], 0.85)); x.fillStyle = e; x.fill();
    };
    const mist = (y, a) => { const e = x.createLinearGradient(0, y - h * 0.09, 0, y + h * 0.09); e.addColorStop(0, alpha(P.sky[0], 0)); e.addColorStop(0.5, alpha(P.sky[0], a)); e.addColorStop(1, alpha(P.sky[0], 0)); x.fillStyle = e; x.fillRect(0, y - h * 0.09, w, h * 0.18); };
    if (el === 'Fti') {
      for (let b = 0; b < 4; b++) {
        const y = gy - h * 0.2 + b * h * 0.09;
        for (let i = 0; i < 16; i++) {
          const cx = r() * w, cr = S * (0.06 + r() * 0.1) * (1 + b * 0.25), cy = y + r() * h * 0.05;
          const e = x.createRadialGradient(cx - cr * 0.3, cy - cr * 0.4, 0, cx, cy, cr); e.addColorStop(0, alpha('#ffffff', 0.75)); e.addColorStop(0.6, alpha([P.far, P.mid, P.far, '#eceaf4'][b], 0.6)); e.addColorStop(1, alpha(P.mid, 0)); x.fillStyle = e; x.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
        }
      }
    } else {
      ridge(gy - h * 0.15, h * 0.04, P.far, 1.3, el === 'Eldi' ? 0.8 : 0); mist(gy - h * 0.08, 0.55);
      ridge(gy - h * 0.06, h * 0.034, P.mid, 1.9, el === 'Eldi' ? 0.7 : 0.3); mist(gy - h * 0.01, 0.4);
    }
    if (el === 'Ular') for (let i = 0; i < 7; i++) {       // trunks at the edges, leaving the middle open
      const side = i % 2 ? 1 : -1, tx = w / 2 + side * w * (0.27 + r() * 0.24), tw = S * (0.014 + r() * 0.03);
      const e = x.createLinearGradient(tx - tw, 0, tx + tw, 0); e.addColorStop(0, '#5c5a34'); e.addColorStop(0.4, P.near); e.addColorStop(1, '#121c0e'); x.fillStyle = e;
      x.beginPath(); x.moveTo(tx - tw * 0.8, 0); x.lineTo(tx + tw * 0.8, 0); x.quadraticCurveTo(tx + tw, gy * 0.7, tx + tw * 2, gy + h * 0.03); x.lineTo(tx - tw * 2, gy + h * 0.03); x.quadraticCurveTo(tx - tw, gy * 0.7, tx - tw * 0.8, 0); x.fill();
      x.fillStyle = alpha(P.near, 0.7); for (let k = 0; k < 16; k++) { x.beginPath(); x.ellipse(tx + (r() - 0.5) * S * 0.24, r() * h * 0.13, S * 0.03, S * 0.018, r() * 3, 0, TAU); x.fill(); }
    }
    x.save(); x.globalCompositeOperation = 'lighter';     // shafts of light
    for (let i = 0; i < 5; i++) { const a = w * (-0.05 + i * 0.17 + r() * 0.05), ww = w * (0.03 + r() * 0.06), e = x.createLinearGradient(0, 0, 0, gy); e.addColorStop(0, alpha(P.sun, el === 'Eldi' ? 0.1 : 0.24)); e.addColorStop(1, alpha(P.sun, 0)); x.fillStyle = e; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + ww, 0); x.lineTo(a + ww * 2.4 + w * 0.22, gy); x.lineTo(a + w * 0.2, gy); x.fill(); }
    x.restore();
    /* the ground, lit from the left */
    x.beginPath(); x.moveTo(0, gy + h * 0.02); x.quadraticCurveTo(w * 0.5, gy - h * 0.035, w, gy + h * 0.02); x.lineTo(w, h); x.lineTo(0, h); x.closePath();
    q = x.createLinearGradient(0, gy - h * 0.03, 0, h); q.addColorStop(0, P.ground[0]); q.addColorStop(1, P.ground[1]); x.fillStyle = q; x.fill();
    x.save(); x.clip();
    q = x.createRadialGradient(w * 0.42, gy + h * 0.06, 0, w * 0.42, gy + h * 0.06, S * 0.45); q.addColorStop(0, alpha(P.sun, 0.36)); q.addColorStop(1, alpha(P.sun, 0)); x.fillStyle = q; x.fillRect(0, gy - h * 0.1, w, h);
    const n = Math.round(60 + S * 0.5);
    for (let i = 0; i < n; i++) {
      const u = r(), yy = gy + (h - gy) * u, k = S * (0.006 + u * 0.018), xx = r() * w;
      if (el === 'Ular') { x.strokeStyle = alpha(r() < 0.5 ? '#a9ba5c' : '#24381a', 0.75); x.lineWidth = Math.max(0.6, k * 0.3); x.beginPath(); x.moveTo(xx, yy + k); x.quadraticCurveTo(xx, yy - k, xx + (r() - 0.5) * k * 2.4, yy - k * 2.2); x.stroke(); }
      else if (el === 'Eldi') { x.fillStyle = alpha(r() < 0.3 ? '#ff9a3c' : '#170708', r() * 0.6); x.beginPath(); x.ellipse(xx, yy, k * (1 + r() * 2), k * 0.35, 0.2, 0, TAU); x.fill(); }
      else if (el === 'Su') { x.strokeStyle = alpha('#c4fbff', 0.2 * (1 - u)); x.lineWidth = Math.max(0.6, k * 0.25); x.beginPath(); x.ellipse(xx, yy, k * 3, k * 0.8, r(), r() * 3, 3 + r() * 3); x.stroke(); }
      else { x.fillStyle = alpha(r() < 0.6 ? '#ffffff' : P.near, 0.16); x.beginPath(); x.ellipse(xx, yy, k * 5, k * 1.4, 0, 0, TAU); x.fill(); }
    }
    x.restore();
    for (let i = 0; i < 16; i++) { const k = S * (0.003 + r() * 0.007); x.fillStyle = alpha(P.mote, 0.35 + r() * 0.5); x.beginPath(); x.arc(r() * w, r() * gy, Math.max(0.5, k), 0, TAU); x.fill(); }
    q = x.createRadialGradient(w * 0.46, h * 0.45, S * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.56); q.addColorStop(0, '#05030200'); q.addColorStop(1, '#050302b8'); x.fillStyle = q; x.fillRect(0, 0, w, h);
    return c;
  }

  const wide = new Map(), coins = new Map();
  const keep = (map, key, make, max) => { let v = map.get(key); if (!v) { if (map.size >= max) map.clear(); v = make(); map.set(key, v); } return v; };
  const scene = (el, w, h, g) => keep(wide, [el, w | 0, h | 0, g].join(), () => paint(el, w, h, g || 0.72), 12);

  /* a round token: the place inside a struck metal rim in the rarity's colour */
  function coin(el, s, rar) {
    return keep(coins, [el, s, rar].join(), () => {
      const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), m = s / 2, R = s * 0.462, b = Math.max(1.6, s * 0.032), col = rar == null ? '#c39a58' : RAR[rar] || RAR[0];
      let q = x.createRadialGradient(m, m + s * 0.03, R * 0.9, m, m + s * 0.03, m); q.addColorStop(0, '#000000b0'); q.addColorStop(1, '#00000000'); x.fillStyle = q; x.fillRect(0, 0, s, s);   // its shadow on the card
      x.save(); x.beginPath(); x.arc(m, m, R - b * 0.5, 0, TAU); x.clip(); x.drawImage(paint(el, s, s, 0.7), 0, 0);
      q = x.createRadialGradient(m, m, R * 0.72, m, m, R); q.addColorStop(0, '#00000000'); q.addColorStop(1, '#000000a0'); x.fillStyle = q; x.fillRect(0, 0, s, s); x.restore();
      const metal = x.createLinearGradient(s * 0.15, s * 0.05, s * 0.85, s * 0.95);
      metal.addColorStop(0, '#fff6dc'); metal.addColorStop(0.18, col); metal.addColorStop(0.5, '#33271a'); metal.addColorStop(0.72, col); metal.addColorStop(1, '#1b130b');
      x.lineWidth = b * 1.7; x.strokeStyle = '#0c0704'; x.beginPath(); x.arc(m, m, R - b * 0.2, 0, TAU); x.stroke();
      x.lineWidth = b; x.strokeStyle = metal; x.stroke();
      if (s >= 80) { x.fillStyle = '#0c0704aa'; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; x.beginPath(); x.arc(m + Math.cos(a) * (R - b * 0.2), m + Math.sin(a) * (R - b * 0.2), b * 0.14, 0, TAU); x.fill(); } }
      return c;
    }, 90);
  }

  /* the soft shadow a creature leaves on its token's ground, falling away from the light */
  function shadow(ctx, x, y, r) {
    ctx.save(); ctx.translate(x + r * 0.22, y); ctx.scale(1, 0.24); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.35); g.addColorStop(0, '#0a0503b0'); g.addColorStop(0.55, '#0a050366'); g.addColorStop(1, '#0a050300'); ctx.fillStyle = g; ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8); ctx.restore();
  }

  DYA.tokenScene = { scene, coin, shadow, PAL };
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: LIGHT
   One low sun. Clouds slide their shadows over the field, shafts of
   light come down through the air from the upper left, and the edges
   of the view fall away into shade. During the Sunear'Zikhron it all
   cools toward the storm's teal.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  let shaft = null, cloud = null;
  const h1 = i => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /* a slanting beam, soft on both sides and fading as it falls */
  function shaftPic() {
    if (shaft) return shaft; const c = mk(64, 128), g = c.getContext('2d'), h = g.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(0.3, 'rgba(255,255,255,0.55)'); h.addColorStop(0.42, 'rgba(255,255,255,0.3)'); h.addColorStop(0.62, 'rgba(255,255,255,0.8)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 128);
    g.globalCompositeOperation = 'destination-in'; const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,0.9)'); v.addColorStop(0.6, 'rgba(0,0,0,0.45)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 128); return (shaft = c);
  }
  const tinted = {};
  function tint(pic, col, key) { const k = key + col.join(); if (tinted[k]) return tinted[k]; const c = mk(pic.width, pic.height), g = c.getContext('2d'); g.drawImage(pic, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(' + col.map(Math.round).join() + ')'; g.fillRect(0, 0, c.width, c.height); return (tinted[k] = c); }
  function cloudPic() {
    if (cloud) return cloud; const c = mk(256, 128), g = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const x = 60 + h1(i) * 136, y = 40 + h1(i + 40) * 48, r = 22 + h1(i + 80) * 28, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(0,0,0,0.26)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); }
    return (cloud = c);
  }

  FX.register({
    id: 'lighting', name: 'Light and shade',
    desc: 'Drifting cloud shadows, shafts of sunlight and a soft dark edge around the view.',
    ground(ctx, R, M, env) {
      const P = R.pic && R.pic.P; if (!P || env.dset.quality === 'low') return;
      const W = M.world.w, H = M.world.h * (R.KY || 1), C = tint(cloudPic(), P.shade, 'c'), t = FX.reducedMotion ? 0 : env.t;
      for (let i = 0; i < 3; i++) { const w = 780 + i * 190, x = ((t * (15 + i * 5) + i * 760) % (W + w * 2)) - w * 1.2, y = H * [0.02, 0.44, 0.7][i] + Math.sin(t * 0.05 + i) * 30 - 100; ctx.globalAlpha = Math.min(1, P.cloud * 2.6); ctx.drawImage(C, x, y, w, w * 0.46); }
    },
    world(ctx, R, M, env) {
      const P = R.pic && R.pic.P; if (!P || env.dset.quality === 'low') return;
      const W = M.world.w, H = M.world.h * (R.KY || 1), B = tint(shaftPic(), P.sun, 's'), t = FX.reducedMotion ? 0 : env.t;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = W * (0.02 + i * 0.21) + Math.sin(t * 0.07 + i * 2.1) * 60, w = 110 + (i * 53 % 90), a = P.shaft * (0.55 + 0.45 * Math.sin(t * 0.23 + i * 1.9)) * (1 - i * 0.1); if (a <= 0.01) continue;
        ctx.save(); ctx.globalAlpha = a; ctx.transform(1, 0, 0.55, 1, x, -150); ctx.drawImage(B, 0, 0, w, H * (0.95 - (i % 2) * 0.2) + 150); ctx.restore();
      }
    },
    /* the dark edge is a CSS layer above the canvas: it costs the canvas nothing, and it goes when the match screen goes */
    screen(ctx, R, M) {
      const host = R.canvas.parentNode; if (!host) return; let v = R._fxVignette;
      if (!v || v.parentNode !== host) { v = R._fxVignette = document.createElement('div'); v.setAttribute('aria-hidden', 'true'); v.style.cssText = 'position:absolute;inset:0;pointer-events:none;transition:background 1.2s ease'; host.insertBefore(v, R.canvas.nextSibling); }
      const zik = (M.zikFrac ? M.zikFrac() : 0) > 0;
      if (v._zik !== zik) { v._zik = zik; v.style.background = zik ? 'radial-gradient(ellipse at 46% 44%, rgba(80,220,230,.05) 30%, rgba(6,32,40,.62) 100%)' : 'radial-gradient(ellipse at 40% 38%, rgba(255,214,140,.07) 0%, transparent 46%, rgba(14,8,22,.56) 100%)'; }
    },
  });
})();

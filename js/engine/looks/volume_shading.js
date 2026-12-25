// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Character look: LIGHT ON THE BODY
   Pia'don's star sits low on the upper left: every creature gets a
   warm bright edge on that side, in its exact shape, a cool shade
   on the other, and darkness gathering at its feet where the
   ground takes the light away. Painted only on the creature.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const CL = DYA.charLooks;
  if (!CL) return;
  let sil = null, sx = null;

  CL.register({
    id: 'volumeShading', name: 'Light on the body', heavy: true,
    desc: 'A warm edge of light from the upper left and cool shade below.',
    finish(lctx, o, t, state, px, P) {
      if (!sil) { sil = document.createElement('canvas'); sx = sil.getContext('2d'); }
      if (sil.width < P || sil.height < P) { sil.width = Math.max(P, sil.width); sil.height = Math.max(P, sil.height); }
      const R = o.r * px, d = Math.max(0.8, R * 0.034);
      /* what the body has that its own shape, moved away from the sun, does not cover: the lit edge */
      sx.setTransform(1, 0, 0, 1, 0, 0); sx.globalCompositeOperation = 'copy'; sx.drawImage(lctx.canvas, 0, 0, P, P, 0, 0, P, P);
      sx.globalCompositeOperation = 'destination-out'; sx.drawImage(lctx.canvas, 0, 0, P, P, d, d * 1.1, P, P);
      sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#ffe9b4'; sx.fillRect(0, 0, P, P);
      const c = P / 2, g = lctx.createLinearGradient(c - R, c - R * 1.3, c + R * 0.8, c + R);
      g.addColorStop(0, 'rgba(255,238,196,0.16)'); g.addColorStop(0.45, 'rgba(255,238,196,0)'); g.addColorStop(0.58, 'rgba(18,12,44,0)'); g.addColorStop(1, 'rgba(18,12,44,0.42)');
      lctx.globalCompositeOperation = 'source-atop'; lctx.fillStyle = g; lctx.fillRect(0, 0, P, P);
      lctx.globalCompositeOperation = 'lighter'; lctx.globalAlpha = 0.4; lctx.drawImage(sil, 0, 0, P, P, 0, 0, P, P); lctx.globalAlpha = 1;
      /* waking out of the token: still made of light */
      if (o.glowIn > 0) { lctx.globalCompositeOperation = 'source-atop'; lctx.fillStyle = 'rgba(255,240,200,' + Math.min(1, o.glowIn * 1.1) + ')'; lctx.fillRect(0, 0, P, P); }
    },
  });
})();

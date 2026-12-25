// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: CREATURE SHADOWS
   Every creature stops the light: a dark patch where it touches the
   ground, and a long soft shadow in its own shape stretching away
   from the low sun. Flyers cast theirs further off, which reads as
   height.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  const TAU = Math.PI * 2, K = 0.5;

  /* the shape of each creature, as it was drawn a moment ago (char_looks.js hands it over),
     kept as a small dark picture. Taken a few times a second, not every frame. */
  FX.castFrom = function (o, layer, P, px) {
    const c = o.creature; if (!c) return; const S = FX.shapes || (FX.shapes = new WeakMap()); let q = S.get(c);
    if (!q) { q = { cv: document.createElement('canvas'), n: 0 }; S.set(c, q); }
    if (q.n++ % 2) return;
    const s = Math.min(1, 72 / P), w = Math.max(8, Math.ceil(P * s)); if (q.cv.width !== w) q.cv.width = q.cv.height = w;
    const g = q.cv.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, w); g.drawImage(layer, 0, 0, P, P, 0, 0, w, w);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0a0a20'; g.fillRect(0, 0, w, w); q.size = P / px;
  };

  let blob = null;
  function dark() {
    if (blob) return blob; blob = document.createElement('canvas'); blob.width = blob.height = 64; const g = blob.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(6,6,18,1)'); q.addColorStop(0.5, 'rgba(6,6,18,0.62)'); q.addColorStop(1, 'rgba(6,6,18,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return blob;
  }

  FX.register({
    id: 'contactShadows', name: 'Creature shadows',
    desc: 'Long shadows in the shape of each creature; flyers cast theirs from above.',
    under(ctx, R, M, env) {
      const KY = R.KY || 1, long = env.dset.quality !== 'low', night = R.pic && R.pic.P.night, B = dark();
      for (const c of M.creatures) {
        if (c.dead || c.inHut || c.onTower || c.riding) continue;
        const a = R.anims && R.anims.get(c), x = a ? a.x : c.x, y = (a ? a.y : c.y) * KY, r = R.lookRadius ? R.lookRadius(c) : c.radius * 1.35; if (a && a.born < 0.36) continue;
        const fly = c.sp.tags && c.sp.tags.includes('flyer'), fade = (c.tetherFrac > 0.8 ? Math.max(0.2, 1 - (c.tetherFrac - 0.8) / 0.2) : 1) * (c.camoUntil > M.tick ? 0.35 : 1), foot = y + r * 0.56;
        ctx.globalAlpha = (fly ? 0.34 : 0.62) * fade; const w = r * (fly ? 0.8 : 1.08), sx = fly ? r * 0.7 : r * 0.12, sy = fly ? r * 0.45 : 0; ctx.drawImage(B, x - w + sx, foot - w * 0.36 + sy, w * 2, w * 0.72);
        const q = long && FX.shapes && FX.shapes.get(c); if (!q || !q.size) continue;
        ctx.save(); ctx.globalAlpha = (night ? 0.4 : 0.56) * fade; ctx.translate(x + (fly ? r * 0.7 : 0), foot + (fly ? r * 0.45 : 0)); ctx.transform(1, 0, -0.95, -0.4, 0, 0); ctx.scale(1, -1);
        /* laid over: up the creature becomes away along the ground */
        ctx.transform(1, 0, 0, -1, 0, 0); ctx.drawImage(q.cv, -q.size / 2, -q.size / 2 - r * 0.86, q.size, q.size); ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  });
})();

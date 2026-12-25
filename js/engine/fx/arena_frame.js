// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: ARENA EDGE
   The carved stones that mark the ring of play are part of the
   painted ground. This adds the light that runs along them, which
   warns when a creature nears the edge, and a plain border when
   the painted ground is switched off.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  const TAU = Math.PI * 2;

  FX.register({
    id: 'arenaFrame', name: 'Arena edge',
    desc: 'A border round the ring of play that lights up when a creature comes close.',
    ground(ctx, R, M, env) {
      const W = M.world.w, H = M.world.h * (R.KY || 1), E = 90;
      if (!R.pic) {
        ctx.strokeStyle = '#2a2016'; ctx.lineWidth = 12; ctx.strokeRect(-7, -7, W + 14, H + 14);
        ctx.strokeStyle = '#b8935a'; ctx.lineWidth = 2; ctx.strokeRect(-1, -1, W + 2, H + 2);
      }
      const G = DYA.sprites.halo('#ffdc96');
      ctx.globalCompositeOperation = 'lighter';
      for (const c of M.creatures) {
        if (c.dead || c.inHut) continue;
        const ds = [c.x, W - c.x, c.y, M.world.h - c.y], d = Math.min(ds[0], ds[1], ds[2], ds[3]); if (d > E) continue;
        const i = ds.indexOf(d), y = c.y * (R.KY || 1), a = (1 - d / E) * 0.5; ctx.globalAlpha = a;
        if (i < 2) ctx.drawImage(G, (i ? W : 0) - 16, y - 80, 32, 160); else ctx.drawImage(G, c.x - 110, (i === 3 ? H : 0) - 12, 220, 24);
      }
    },
  });
})();

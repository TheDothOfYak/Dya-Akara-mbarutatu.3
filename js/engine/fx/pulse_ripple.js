// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: PULSE RIPPLES
   When a resource pulse lands, light rolls out over the ground from
   each hoard that gained it.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  const LIFE = 1.2, TAU = Math.PI * 2;

  FX.register({
    id: 'pulseRipple', name: 'Pulse ripples',
    desc: 'A ring of light rolls out from each hoard when resources pulse in.',
    under(ctx, R, M, env) {
      const S = FX.state(R, 'pulseRipple', () => ({ rings: [] })), KY = R.KY || 1;
      for (const e of env.events) {
        if (e.type !== 'pulse') continue;
        const T = M.teams[e.team];
        S.rings.push({ x: e.x, y: e.y, col: ((T && T.color) || '#d9b87a').slice(0, 7), age: 0 });
      }
      const dt = Math.min(0.05, env.dt || 0.016);
      S.rings = S.rings.filter(r => (r.age += dt) < LIFE);
      ctx.globalCompositeOperation = 'lighter';
      for (const r of S.rings) {
        const f = r.age / LIFE, e = 1 - (1 - f) * (1 - f), rad = 46 + e * 190;
        ctx.globalAlpha = (1 - f) * 0.55; ctx.drawImage(DYA.sprites.halo(r.col), r.x - rad, r.y * KY - rad * 0.55, rad * 2, rad * 1.1);
        for (let i = 0; i < 2; i++) { const q = rad * (1 - i * 0.2); ctx.globalAlpha = (1 - f) * (i ? 0.3 : 0.75); ctx.strokeStyle = r.col; ctx.lineWidth = 5 * (1 - f) + 0.8; ctx.beginPath(); ctx.ellipse(r.x, r.y * KY, q, q * 0.52, 0, 0, TAU); ctx.stroke(); }
      }
    },
  });
})();

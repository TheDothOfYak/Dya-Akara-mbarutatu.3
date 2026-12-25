// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: CAMERA SHAKE
   The view jolts when something big falls, a hard blow lands, or the
   ShurgrEdan answers. Brief and small; off when the player's system
   asks for reduced motion. Only the picture moves: clicks and drags
   still land where you aim.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;

  FX.register({
    id: 'cameraShake', name: 'Camera shake',
    desc: 'A short jolt on heavy blows, when big creatures fall or the ShurgrEdan strikes.',
    begin(ctx, R, M, env) {
      const push = R.kick || 0; R.kick = 0; if (FX.reducedMotion) return;
      const S = FX.state(R, 'cameraShake', () => ({ amp: 0, t: 0 }));
      S.amp = Math.max(S.amp, push);
      for (const e of env.events) {
        if (e.type === 'death' && e.c.radius >= 20) S.amp = Math.max(S.amp, Math.min(8, e.c.radius * 0.2));
        else if (e.type === 'hit' && e.c.isBoss && e.amount > e.c.maxHp * 0.04) S.amp = Math.max(S.amp, 4);
      }
      if (S.amp < 0.15) { S.amp = 0; return; }
      /* a swing that dies away, rather than noise: easier on the eyes */
      S.t += env.dt; const a = Math.min(18, S.amp) * Math.min(1, env.cw / 1000);
      ctx.translate(Math.sin(S.t * 71) * a * 0.6 + Math.sin(S.t * 43) * a * 0.4, Math.sin(S.t * 59 + 1) * a * 0.8);
      S.amp *= Math.pow(0.012, Math.min(0.05, env.dt || 0.016));
    },
  });
})();

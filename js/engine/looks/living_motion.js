// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Character look: LIVING MOTION
   Weight. Creatures breathe while idle, bounce with each step, lean
   into a run, draw back before a strike and snap forward into it,
   and buckle when they are hurt. Squash and stretch, held at the
   feet. Rooted things (trees, fields, shards) stay still.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const CL = DYA.charLooks;
  if (!CL) return;
  const STILL = { tree: 1, field: 1, relic: 1, blob: 1, gynge: 1 };

  CL.register({
    id: 'livingMotion', name: 'Living motion',
    desc: 'Breathing at rest, leaning into a run, drawing back and snapping into strikes.',
    pose(ctx, o, t, state) {
      const sp = o.sp, a = o.anim;
      if (state === 'death' || state === 'dormant') return;
      const r = o.r, foot = r * 0.9, still = STILL[sp.rig] || (sp.tags && sp.tags.includes('stationary'));
      const m = CL.kit.go(o, t, state);
      let sx = 1 + m.hurt * 0.12, sy = 1 - m.hurt * 0.13, lean = 0, mx = 0;
      if (!still) {
        const b = m.br * 0.016 * (1 - m.go); sx += b; sy -= b;
        lean = m.go * (m.run ? 0.1 : 0.035) - m.wind * 0.1 + m.hit * 0.12 - m.hurt * 0.14;
        sx += m.hit * 0.1 - m.wind * 0.05; sy += m.wind * 0.05 - m.hit * 0.05; mx = m.lunge * r * 0.42;
        if (a && a.born < 1.1 && a.born > 0.36) { const f = (a.born - 0.36) / 0.74, k = Math.sin(f * 13) * (1 - f) * 0.13; sx += k; sy -= k; }     // it lands and wobbles
        /* turning round: narrow for an instant (render.js), and a little lower */
        if (a && Math.abs(a.turn) < 0.98) sy *= 0.94 + Math.abs(a.turn) * 0.06;
      }
      ctx.translate(mx, foot); ctx.rotate(lean); ctx.scale(sx, sy); ctx.translate(0, -foot);
    },
  });
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: HITS AND FALLS
   Every blow lands with a flash, sparks and a puff of dust, scaled to
   how much it hurt; a heavy one throws a ring of air and holds the
   picture for an instant. A fallen creature goes down in dust and
   gives up a last light in the colour of its element.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  const SP = DYA.species;
  function colorOf(c) { return ((SP.ELEMENT_COLORS && SP.ELEMENT_COLORS[c.element || c.sp.element]) || '#ffe8c8').slice(0, 7); }

  FX.register({
    id: 'hitSparks', name: 'Hit sparks & falls',
    desc: 'A flash and sparks on hits; dust and a rising light when a creature falls.',
    begin(ctx, R, M, env) {
      if (!R.burst) return; const now = env.t, S = FX.state(R, 'hitSparks', () => ({ at: new WeakMap() }));
      for (const e of env.events) {
        const c = e.c;
        if (e.type === 'hit') {
          const a = R.anims.get(c); if (a && a.born < 0.8) continue;
          const f = Math.min(1, e.amount / Math.max(1, c.maxHp)), last = S.at.get(c) || -9, pow = Math.max(f * 1.6, Math.min(1, e.amount / 60));
          if (now - last < 0.09 && f < 0.1) continue; S.at.set(c, now);     // standing in fire is not a string of sword blows
          const r = R.lookRadius(c), s = 0.45 + pow * 1.1, dir = a ? (a.hdir > 0 ? 0 : Math.PI) : null, x = c.x - (a ? a.hdir : 0) * r * 0.45;
          if (e.amount >= 2) R.burst('hit', x, c.y + 1, r * 0.55, s, colorOf(c), dir); else if (Math.random() < 0.4) R.add({ k: 'g', x, y: c.y + 1, z: r * 0.6, life: 0.2, s0: 5, s1: 9, col: colorOf(c), a: 0.6 });
          if (pow > 0.35) { R.burst('dust', c.x, c.y + r * 0.5, 0, 0.35 + pow * 0.4, '#b8a684'); R.burst('shock', x, c.y, r * 0.55, 0.5 + pow * 0.7, '#fff0d0'); }
          if (pow > 0.6) { R.freeze(0.035 + pow * 0.035); R.jolt(1.5 + pow * 4); }
        } else if (e.type === 'death') {
          const r = R.lookRadius(c), k = r / 28, col = colorOf(c);
          R.burst('dust', c.x, c.y + r * 0.5, 0, 0.5 + k * 0.6, '#b8a684'); R.burst('light', c.x, c.y, r * 0.4, 0.7 + k * 0.6, col); R.burst('ring', c.x, c.y, 0, 0.6 + k * 0.6, col);
          R.add({ k: 'g', x: c.x, y: c.y, z: r * 0.6, vz: 46, life: 1.7, col, s0: Math.max(9, r * 0.5), s1: 3, wob: 5, a: 1 });
          if (c.radius >= 26) R.freeze(0.075);
        }
      }
    },
  });
})();

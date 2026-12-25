// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: DAMAGE NUMBERS
   Clear numbers that spring out of a hit, arc away from the blow and
   fade. Bigger share of its life, bigger and hotter number. Small
   chips of damage are added together so the field stays readable.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  const MERGE = 0.45, LIFE = 1.05, MAX = 46, MIN_SHOWN = 2;

  FX.register({
    id: 'damageNumbers', name: 'Damage numbers',
    desc: 'Numbers that pop out for damage and healing (2 or more).',
    world(ctx, R, M, env) {
      const S = FX.state(R, 'damageNumbers', () => ({ list: [] })), L = S.list, KY = R.KY || 1;
      for (const e of env.events) {
        if (e.type !== 'hit' && e.type !== 'heal') continue;
        const heal = e.type === 'heal', open = L.find(n => n.c === e.c && n.heal === heal && n.age < MERGE);
        if (open) { open.v += e.amount; if (e.amount >= 2) open.bump = 0; continue; }
        if (L.length >= MAX) L.shift();
        const a = R.anims && R.anims.get(e.c), r = R.lookRadius ? R.lookRadius(e.c) : e.c.radius * 1.3, dir = heal ? 0 : a ? a.hdir : 1;
        /* the next number from the same creature starts beside the last, never on top of it */
        const near = L.filter(n => n.age < 0.6 && Math.abs(n.x - e.c.x) < 34 && Math.abs(n.y - (e.c.y * KY - r * 1.3)) < 26).length;
        L.push({ c: e.c, heal, v: e.amount, age: 0, bump: 0, x: e.c.x + (near % 2 ? -1 : 1) * near * 15 + dir * 6, y: e.c.y * KY - r * 1.3 - near * 9, vx: dir * 26, vy: heal ? -34 : -96 });
      }
      const dt = Math.min(0.05, env.dt || 0.016), px = 1 / Math.max(0.35, R.scale);     // on a small screen the numbers stay big enough to read
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      let w = 0;
      for (const n of L) {
        n.age += dt; n.bump += dt; if (n.age >= LIFE) continue; L[w++] = n;
        n.x += n.vx * dt; n.y += n.vy * dt; if (!n.heal) n.vy += 190 * dt; n.vx *= 1 - dt * 1.4;
        const v = Math.round(n.v); if (v < MIN_SHOWN) continue;
        const part = n.c.maxHp ? Math.min(1, n.v / n.c.maxHp) : 0, big = part > 0.25, size = Math.max(16 + part * 20, (13 + part * 10) * px);
        const pop = FX.reducedMotion ? 1 : n.bump < 0.09 ? 0.5 + n.bump / 0.09 * 1.0 : n.bump < 0.2 ? 1.5 - (n.bump - 0.09) / 0.11 * 0.5 : 1, s = (n.heal ? '+' : '') + v;
        ctx.globalAlpha = n.age < LIFE * 0.62 ? 1 : 1 - (n.age - LIFE * 0.62) / (LIFE * 0.38);
        ctx.font = '900 ' + Math.round(size * pop) + 'px Georgia, serif';
        ctx.lineWidth = size * 0.26; ctx.strokeStyle = n.heal ? '#0e2a16' : big ? '#4a0f0a' : '#1c1008'; ctx.strokeText(s, n.x, n.y + size * 0.05);
        ctx.fillStyle = n.heal ? '#8ff0a0' : big ? '#ff9a3c' : '#fff0d2'; ctx.fillText(s, n.x, n.y);
        if (big && !n.heal) { ctx.fillStyle = '#ffe28a'; ctx.save(); ctx.beginPath(); ctx.rect(n.x - size * 2, n.y - size, size * 4, size * 0.92); ctx.clip(); ctx.fillText(s, n.x, n.y); ctx.restore(); }
      }
      L.length = w;
    },
  });
})();

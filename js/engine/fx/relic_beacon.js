// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: RELIC BEACONS
   A shaft of light over each Relic, visible across the field, a
   trail of motes behind whoever carries it, and a burst on pickup.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  const TAU = Math.PI * 2, beams = {};
  function beam(col) {
    if (beams[col]) return beams[col]; const c = beams[col] = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d');
    const h = g.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, col + '00'); h.addColorStop(0.36, col + '55'); h.addColorStop(0.5, '#ffffffcc'); h.addColorStop(0.64, col + '55'); h.addColorStop(1, col + '00'); g.fillStyle = h; g.fillRect(0, 0, 32, 128);
    g.globalCompositeOperation = 'destination-in'; const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.7, 'rgba(0,0,0,0.6)'); v.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = v; g.fillRect(0, 0, 32, 128); return c;
  }

  FX.register({
    id: 'relicBeacon', name: 'Relic beacons',
    desc: 'A light column over each Relic, a trail behind whoever carries it, and a flash on pickup.',
    under(ctx, R, M, env) {
      const KY = R.KY || 1, t = env.t, SPR = DYA.sprites;
      if (R.burst) for (const e of env.events) if (e.type === 'relic') { R.burst('ring', e.c.x, e.c.y, 0, 1.8, '#e8d9ff'); R.burst('light', e.c.x, e.c.y, 8, 1.4, '#cbb8f0'); R.burst('shock', e.c.x, e.c.y, 24, 1.2, '#e8d9ff'); }
      ctx.globalCompositeOperation = 'lighter';
      for (const rl of (M.relics || [])) {
        if (rl.disabled || rl.captured) continue;
        const col = (M.teams[rl.ownerTeam] ? M.teams[rl.ownerTeam].color : '#cbb8f0').slice(0, 7), y = rl.y * KY, w = 21 + Math.sin(t * 2.2) * 3, held = rl.carrier != null, h = held ? 120 : 190;
        ctx.globalAlpha = held ? 0.3 : 0.55; ctx.drawImage(beam(col), rl.x - w, y - h, w * 2, h);
        ctx.globalAlpha = 0.6; ctx.drawImage(SPR.halo(col), rl.x - 46, y - 24, 92, 48);
        if (!held) for (let i = 0; i < 5; i++) { const f = (t * 0.32 + i * 0.2) % 1, a = t * 1.3 + i * TAU / 5; ctx.globalAlpha = Math.sin(f * Math.PI) * 0.9; ctx.drawImage(SPR.glow(col), rl.x + Math.cos(a) * 15 - 4, y - f * 96 + Math.sin(a) * 5 - 4, 8, 8); }
        else if (R.add && Math.random() < 0.5) R.add({ k: 'g', x: rl.x + (Math.random() - 0.5) * 14, y: rl.y, z: 14 + Math.random() * 14, vz: 14, life: 1.1, col, s0: 5, s1: 0.8, wob: 4 });
      }
    },
  });
})();

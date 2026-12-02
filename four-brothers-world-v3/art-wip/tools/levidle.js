// © 2026 Isaac Flake. All Rights Reserved.
// The Leviathan's idle and movement animations (3.39): moves switched off so it only cruises, stage 1 then stage 4, recorded
const { open } = require('./game.js'); const path = require('path');
(async () => {
  const out = path.resolve(process.argv[2] || 'levidle'), per = +(process.argv[3] || 12) * 1000;
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' });
  await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1200));
    const M = RW.world.meta, TS = RW.TILE; P.x = M.arena.cx * TS - 200; P.y = M.arena.cy * TS; P.god = true; setInterval(() => { P.hp = P.maxHp ? P.maxHp() : 100; P.breath = 99; P.vx = 0; P.vy = 0; const b = RW.ent.boss; if (window.__follow && b) { P.x = b.x + b.w / 2 - 60; P.y = b.y + b.h / 2 + 40; } else { P.x = M.arena.cx * TS - 200; P.y = M.arena.cy * TS; } }, 16);
    RW.ent.boss = null; RW.ent.maybeSpawnBoss(); await new Promise((r) => setTimeout(r, 3000));
    RW.v3zoom.set(6); RW.world.def.ambientAt = () => 1; RW.v3levMoves.start = () => false;
  });
  for (const [st, z, fol, t] of [[1, 12, 0, per], [1, 4, 1, per * 0.6], [4, 12, 0, per * 0.6], [4, 3, 1, per * 0.6]]) {
    await p.evaluate(([st, z, fol]) => { const b = RW.ent.boss; Object.assign(b, { stage: st, phase: st === 4 ? 3 : 1, shieldsDone: st === 4 ? 2 : 0, shield: 0, v3xf: null, v3stag: 0, v3wind: 0, v3stagN: 3, state: 'cruise', st: 0, dur: 99, v3mv: null }); b.hp = b.maxhp * (st === 4 ? 0.2 : 0.9); b.fx = []; RW.v3zoom.set(z); window.__follow = fol; }, [st, z, fol]);
    await p.waitForTimeout(t);
  }
  console.log('errors:', errs.slice(0, 5).join('\n'), '\nvideo', await p.video().path());
  await p.context().close(); await b.close();
})();

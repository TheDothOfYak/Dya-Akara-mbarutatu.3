// © 2026 Isaac Flake. All Rights Reserved.
// the fire ring stays put when Scaldjaw turns: two stills, facing each way, same camera
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_scaldjaw'); window.__L = L; P.god = true; P.flags = P.flags || {}; P.flags.v3introSJ = 1; RW.v3zoom.set(2); const RX = Math.round(L.x + L.rx * 0.55) * 16 + 8; P.x = RX - 50 * 16; P.y = (L.y + 5) * 16;
    for (let i = 0; i < 60 && !(window.__sj = RW.ent.enemies.find((q) => q.sp === 'v3b_scaldjaw' && !q.dead)); i++) await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => setTimeout(r, 1500)); const R0 = L._sjr; P.x = R0.x - 24 * 16; P.y = R0.y - 6 * 16; await new Promise((r) => setTimeout(r, 1500)); });
  for (const f of [1, -1]) { await p.evaluate((f) => { __sj.v3sj.face = f; }, f); await p.waitForTimeout(300); await p.evaluate((f) => { __sj.v3sj.face = f; }, f); await p.screenshot({ path: process.argv[2] + (f > 0 ? '-r' : '-l') + '.png' }); }
  console.log('errors:', errs.slice(0, 3).join('\n') || 'none'); await b.close();
})();

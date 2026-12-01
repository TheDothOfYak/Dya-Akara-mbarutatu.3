// © 2026 Isaac Flake. All Rights Reserved.
// V3 noclip: you fly, can still swing/use items, and god mode keeps stamina full
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  const r = await p.evaluate(async () => { const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    P.god = true; P.noclip = true; P.stamina = 5; const x0 = P.x, y0 = P.y; let swings = 0; const bs = P.actions; void bs;
    await new Promise((r) => setTimeout(r, 1200)); return { fellBy: Math.round(P.y - y0), stamina: Math.round(P.stamina) + '/' + (P.maxStamina ? P.maxStamina() : '?'), swings }; });
  await p.keyboard.down('KeyD'); await p.waitForTimeout(700); await p.keyboard.up('KeyD');
  const r2 = await p.evaluate(() => Math.round(RW.player.x)); await p.mouse.move(600, 340); await p.mouse.down(); await p.waitForTimeout(500); await p.mouse.up();
  const r3 = await p.evaluate(() => ({ swing: RW.player.swingT || RW.player.attackT || RW.player.mining || 0 }));
  console.log(JSON.stringify(r), r2, JSON.stringify(r3), 'errors:', errs.slice(0, 3).join(' | ') || 'none'); await b.close();
})();

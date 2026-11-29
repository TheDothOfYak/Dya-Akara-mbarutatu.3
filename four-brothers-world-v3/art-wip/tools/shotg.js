// © 2026 Isaac Flake. All Rights Reserved.
const { open } = require('./game.js');
(async () => { const { b, p, errs } = await open({ width: 1100, height: 680 });
  await p.evaluate(async () => { const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1500));
    const W = RW.world, TS = RW.TILE, L = W.meta.v3lairs[3]; let x = L.x + L.rx + 20, y = L.y; for (let k = 0; k < 60 && (W.solid(x, y) || W.solid(x, y - 1)); k++) y--; P.x = x * TS; P.y = (y - 1) * TS; });
  await p.waitForTimeout(2500); await p.screenshot({ path: 'game.png' }); console.log(errs.slice(0, 3).join('\n') || 'no errors'); await b.close(); })();

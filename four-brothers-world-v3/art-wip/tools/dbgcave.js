// © 2026 Isaac Flake. All Rights Reserved.
// prints the blocks round Grindmaw's tunnel (# solid, ~ water, . air)
const { open } = require('./game.js');
(async () => {
  const { b, p } = await open({ width: 1100, height: 680 });
  const r = await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_grindmaw'), W = RW.world, c = L.cave, rows = [];
    for (let y = c.y - 24; y <= c.y + 24; y += 2) { let s = ''; for (let x = c.x - 70; x <= c.x + 20; x++) { const t = RW.TILES[W.get(x, y)]; s += t && t.solid ? '#' : W.isWaterAt(x * 16 + 8, y * 16 + 8) ? '~' : '.'; } rows.push(s); }
    return JSON.stringify(L) + '\n' + rows.join('\n'); });
  console.log(r); await b.close();
})();

// © 2026 Isaac Flake. All Rights Reserved.
// hero's top speed holding A, on land and in water near Grindmaw's lair
const { open } = require('./game.js');
(async () => {
  const { b, p } = await open({ width: 1100, height: 680 });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_grindmaw'); P.god = true; P.x = (L.x + 5) * 16; P.y = (L.y + 2) * 16; await new Promise((r) => setTimeout(r, 400)); window.__v = []; setInterval(() => __v.push(Math.round(P.x)), 250); });
  await p.keyboard.down('KeyA'); await p.waitForTimeout(2500); console.log(await p.evaluate(() => __v.join(' '))); await b.close();
})();

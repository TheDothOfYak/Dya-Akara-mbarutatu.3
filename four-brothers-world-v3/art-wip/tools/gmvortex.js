// © 2026 Isaac Flake. All Rights Reserved.
// Grindmaw's Vortex: distance from the hero to the mill over time, standing still (and optionally holding a key away)
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  await p.addInitScript(() => {}); await p.evaluate(async (pull) => { const process_pull = pull; window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_grindmaw'); P.god = true; P.flags = P.flags || {}; P.flags.v3introGM = 1; P.x = (L.x - 10) * 16; P.y = (L.y + 2) * 16;
    await new Promise((r) => setTimeout(r, 500)); window.__gm = RW.v3callBoss('v3b_grindmaw'); await new Promise((r) => setTimeout(r, 300)); __gm.x = P.x + 400; __gm.y = P.y - 40; __gm.v3gm.gap = 99; __gm.v3gm.mv = { id: 'vortex', t: 0 }; window.__d = []; if (process_pull) RW.v3gmPull = process_pull;
    setInterval(() => { const G = __gm.v3gm, c = __gm.x + __gm.w / 2; __d.push(Math.round(Math.hypot(P.x + 6 - (c + G.face * 88), P.y + 14 - (__gm.y + __gm.h / 2 + 6))) + (G.chew ? 'C' : '') + (P.inWater ? 'w' : '') ); }, 400); }, +(process.argv[3] || 0));
  if (process.argv[2] && process.argv[2] !== '-') { await p.waitForTimeout(1500); await p.keyboard.down(process.argv[2]); }
  await p.waitForTimeout(11000);
  console.log((await p.evaluate(() => __d.join(' '))));
  console.log('errors:', errs.slice(0, 3).join('\n') || 'none'); await b.close();
})();

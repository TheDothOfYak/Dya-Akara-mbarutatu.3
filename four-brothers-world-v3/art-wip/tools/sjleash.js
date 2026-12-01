// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw's leash: woken and hurt, you leave the lair; it follows ~20 blocks, goes back to its ring, sleeps and heals. Also a still of it asleep.
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_scaldjaw'); window.__L = L; P.god = true; P.flags = P.flags || {}; P.flags.v3introSJ = 1; RW.v3zoom.set(2);
    const RX = Math.round(L.x + L.rx * 0.55) * 16 + 8; P.x = RX - 30 * 16; P.y = (L.y + 5) * 16;
    for (let i = 0; i < 60 && !(window.__sj = RW.ent.enemies.find((q) => q.sp === 'v3b_scaldjaw' && !q.dead)); i++) await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => setTimeout(r, 2000)); });
  await p.screenshot({ path: process.argv[2] });
  await p.evaluate(async () => { const P = RW.player, R0 = __L._sjr; window.__log = []; setInterval(() => { const G = __sj.v3sj; __log.push((G.sleep ? 'SLEEP' : G.homing ? 'home' : G.wakeT > 0 ? 'wake' : 'fight') + ' hp' + __sj.hp); }, 500); P.x = R0.x - 12 * 16; P.y = R0.y - 3 * 16; await new Promise((r) => setTimeout(r, 4000)); __sj.hp = Math.round(__sj.maxhp * 0.5); __log.push('LEAVE'); P.x = (__L.x - __L.rx - 40) * 16; });
  await p.waitForTimeout(14000);
  console.log(await p.evaluate(() => __log.join(' | '))); console.log('errors:', errs.slice(0, 3).join('\n') || 'none'); await b.close();
})();

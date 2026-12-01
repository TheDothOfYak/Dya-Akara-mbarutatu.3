// © 2026 Isaac Flake. All Rights Reserved.
// Grindmaw's leash: hurt it, leave the lair past 20 blocks, it should follow then go home to its den and heal; come back, it comes out
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_grindmaw'); window.__L = L; P.god = true; P.noclip = true; P.flags = P.flags || {}; P.flags.v3introGM = 1;
    P.x = L.x * 16; P.y = L.y * 16; for (let i = 0; i < 40 && !(window.__gm = RW.ent.enemies.find((q) => q.sp === 'v3b_grindmaw' && !q.dead)); i++) await new Promise((r) => setTimeout(r, 250)); __gm.hp = Math.round(__gm.maxhp * 0.5);
    window.__log = []; setInterval(() => { const G = __gm.v3gm, q = Math.hypot(((__gm.x + __gm.w / 2) / 16 - L.x) / L.rx, ((__gm.y + __gm.h / 2) / 16 - L.y) / L.ry); __log.push((G.den ? 'DEN' : G.homing ? 'home' : 'out' + (G.outT || 0).toFixed(1)) + ' q' + q.toFixed(2) + ' hp' + __gm.hp); }, 1000); });
  const at = (dx) => p.evaluate((dx) => { const P = RW.player; P.x = (__L.x + __L.rx + dx) * 16; P.y = __L.y * 16; }, dx);
  await p.waitForTimeout(2000); await at(10); await p.waitForTimeout(4000); await at(45); await p.waitForTimeout(9000);
  await p.evaluate(() => { const P = RW.player; P.x = __L.x * 16; P.y = __L.y * 16; }); await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => __log.join(' | '))); console.log('errors:', errs.slice(0, 3).join('\n') || 'none'); await b.close();
})();

// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw circling above you between attacks (3.36): a free fight in god mode, recorded for a GIF
const { open } = require('./game.js');
(async () => {
  const out = process.argv[2] || '/tmp/sjswim';
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_scaldjaw'); P.god = true; P.flags = P.flags || {}; P.flags.v3introSJ = 1; RW.v3zoom.set(3); RW.world.def.ambientAt = () => 0.8; P.x = L.x * 16; P.y = L.y * 16;
    window.__e = RW.v3callBoss('v3b_scaldjaw'); await new Promise((r) => setTimeout(r, 1500)); const G = __e.v3sj; G.sleep = false; G.intro = -1; G.unc = 1; G.gap = 3; });
  await p.waitForTimeout(4000); const t0 = Date.now(); const log = [];
  for (let i = 0; i < 16; i++) { await p.waitForTimeout(1000); log.push(await p.evaluate(() => { const G = __e.v3sj, c = { x: __e.x + __e.w / 2, y: __e.y + __e.h / 2 }; return (G.mv ? G.mv.id : '-') + '@' + Math.round((c.x - RW.player.x) / 16) + ',' + Math.round((c.y - RW.player.y) / 16); })); }
  const vp = await p.video().path(); await p.context().close(); await b.close();
  console.log(log.join(' '), '\nvideo', vp, 'secs', (Date.now() - t0) / 1000, 'errors:', errs.slice(0, 3).join(' | ') || 'none');
})();

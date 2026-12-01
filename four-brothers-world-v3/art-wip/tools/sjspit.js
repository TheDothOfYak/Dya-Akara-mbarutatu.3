// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw's Cinder Spit as a flamethrower (3.36): records it firing three times, both ways, for a GIF preview
const { open } = require('./game.js');
(async () => {
  const out = process.argv[2] || '/tmp/sjspit';
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_scaldjaw'); P.god = true; P.flags = P.flags || {}; P.flags.v3introSJ = 1; RW.v3zoom.set(2); RW.world.def.ambientAt = () => 0.8; P.x = L.x * 16; P.y = L.y * 16;
    window.__e = RW.v3callBoss('v3b_scaldjaw'); await new Promise((r) => setTimeout(r, 1500)); const G = __e.v3sj; G.sleep = false; G.intro = -1; G.unc = 1; G.gap = 999; const bU = RW.player.update; RW.player.update = function () { const r = bU.apply(this, arguments); if (G.hold) { __e.x = RW.player.x + G.hold[0]; __e.y = RW.player.y + G.hold[1]; } return r; }; });
  await p.waitForTimeout(4000); const t0 = Date.now();
  for (const [f, dy] of [[1, 0], [-1, -60]]) {
    await p.evaluate(([f, dy]) => { const P = RW.player; __e.x = P.x - f * 17 * 16 - __e.w / 2; __e.y = P.y + (P.h || 20) - __e.h + dy - 20; const G = __e.v3sj; G.hold = [__e.x - P.x, __e.y - P.y]; G.face = f; G.gap = 999; G.mv = { id: 'cinder_spit', t: 0 }; }, [f, dy]);
    await p.waitForTimeout(7600);
  }
  const vp = await p.video().path(); await p.context().close(); await b.close();
  console.log('video', vp, 'secs', (Date.now() - t0) / 1000, 'errors:', errs.slice(0, 3).join(' | ') || 'none');
})();

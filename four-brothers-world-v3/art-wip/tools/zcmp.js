// © 2026 Isaac Flake. All Rights Reserved.
// tile cache check: ms/frame with the cache on and off at 1.5x/2x/3x, plus screenshots to compare
const { open } = require('./game.js');
const OUT = '/tmp/claude-0/-home-claude/487f649d-d32a-5588-97a6-6ab03d9347da/scratchpad/';
(async () => {
  const { b, p, errs } = await open({ width: 1280, height: 720 });
  await p.evaluate(async () => { const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1500)); RW.v3god = true; });
  const ms = async () => p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(tick); else res((performance.now() - t0) / n); }; requestAnimationFrame(tick); }));
  for (const z of [1.5, 2, 3]) {
    await p.evaluate((z) => RW.v3zoom.set(z), z);
    for (const c of [false, true, false, true]) { await p.evaluate((c) => { RW.v3tileCache.on = c; }, c); await p.waitForTimeout(1500); console.log('zoom', z, 'cache', c, (await ms()).toFixed(1), 'ms/frame'); }
  }
  await p.evaluate(() => { RW.v3zoom.set(2); RW.game.paused = true; });
  for (const c of [false, true]) { await p.evaluate((c) => { RW.v3tileCache.on = c; }, c); await p.waitForTimeout(600); await p.screenshot({ path: OUT + 'zc-' + (c ? 'on' : 'off') + '.png' }); }
  console.log(errs.slice(0, 3).join('\n')); await b.close();
})();

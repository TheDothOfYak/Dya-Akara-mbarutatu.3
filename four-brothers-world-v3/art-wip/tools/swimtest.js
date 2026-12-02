// © 2026 Isaac Flake. All Rights Reserved.
// rock swimming (3.41): walk, sprint and swim up underwater in Grindmaw's flooded lair (boss kept asleep), recorded
const { open } = require('./game.js');
(async () => {
  const out = process.argv[2] || '/tmp/swim';
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    P.god = true; RW.world.def.ambientAt = () => 0.9; const W = RW.world; let spot = null; for (let x = 60; x < W.W - 60 && !spot; x += 3) for (let y = 20; y < 200; y++) { let ok = true; for (let dx = -6; dx <= 60 && ok; dx += 3) for (let dy = -4; dy <= 40 && ok; dy += 3) if (!W.isWaterAt((x + dx) * 16 + 8, (y + dy) * 16 + 8)) ok = false; if (ok) { spot = [x, y]; break; } } window.__spot = spot; P.x = spot[0] * 16; P.y = spot[1] * 16; window.__log = []; setInterval(() => __log.push([Math.round(P.x), Math.round(P.y), Math.round(P.vx), Math.round(P.vy), P.water ? 1 : 0, P.sprinting ? 1 : 0]), 250); });
  await p.waitForTimeout(2500); await p.mouse.click(550, 340, { button: 'right' }).catch(() => {}); await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); const t0 = Date.now();
  await p.keyboard.down('KeyD'); await p.waitForTimeout(1800);
  await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(1800); await p.keyboard.up('ShiftLeft');
  await p.keyboard.down('Space'); await p.waitForTimeout(2200); await p.keyboard.up('Space'); await p.keyboard.up('KeyD');
  await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => JSON.stringify(__spot)), JSON.stringify((await p.evaluate(() => __log)).slice(-30)));
  const vp = await p.video().path(); await p.context().close(); await b.close();
  console.log('video', vp, 'secs', (Date.now() - t0) / 1000, 'errors:', errs.slice(0, 3).join(' | ') || 'none');
})();

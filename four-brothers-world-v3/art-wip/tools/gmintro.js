// © 2026 Isaac Flake. All Rights Reserved.
// Grindmaw's first-meeting cutscene (v3s50) and its new 2.5x lair (v3s22), in a new world. Video + log.
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'gmintro'); fs.mkdirSync(out + '_vid', { recursive: true });
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_grindmaw'); window.__L = L; P.god = true; RW.world.def.ambientAt = () => 0.6; RW.v3zoom.set(2);
    P.flags = P.flags || {}; delete P.flags.v3introGM; P.x = (L.x - L.rx * 0.4) * 16; P.y = (L.y + L.ry * 0.5) * 16;
    await new Promise((r) => setTimeout(r, 1500)); window.__log = []; const t0 = performance.now();
    setInterval(() => { const e = RW.ent.enemies.find((q) => q.sp === 'v3b_grindmaw' && !q.dead); __log.push(((performance.now() - t0) / 1000).toFixed(1) + ':' + (e && e.v3gm ? (e.v3gm.intro >= 0 ? 'I' + e.v3gm.intro.toFixed(1) : 'fight') : 'none') + ' cam' + Math.round(RW.cam.x / 16) + ',' + Math.round(RW.cam.y / 16) + ' P' + Math.round(P.x / 16)); }, 1000); });
  const L = await p.evaluate(() => ({ x: __L.x, y: __L.y, rx: __L.rx, ry: __L.ry, cave: __L.cave }));
  console.log('lair', JSON.stringify(L));
  await p.waitForTimeout(19000);
  console.log((await p.evaluate(() => __log.join('  '))));
  console.log('intro flag:', await p.evaluate(() => RW.player.flags.v3introGM), ' errors:', errs.slice(0, 4).join('\n') || 'none');
  const vp = await p.video().path(); await p.context().close(); await b.close();
  execSync(`ffmpeg -y -loglevel error -i ${vp} -ss 5 -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -an ${out}.mp4`);
})();

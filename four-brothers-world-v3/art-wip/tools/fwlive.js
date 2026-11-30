// © 2026 Isaac Flake. All Rights Reserved.
// The Frondwraith fighting on its own for a while (real time, video), to judge how it moves.
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'fwlive'); fs.mkdirSync(out + '_vid', { recursive: true });
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_frondwraith'); P.god = true; P.noclip = true; RW.world.def.ambientAt = () => 1; RW.v3zoom.set(3);
    setInterval(() => { P.x = L.x * 16 + Math.sin(performance.now() / 2500) * 200; P.y = (L.y + 6) * 16 + Math.cos(performance.now() / 3100) * 80; }, 30);
    await new Promise((r) => setTimeout(r, 9000)); window.__e = RW.v3callBoss('v3b_frondwraith'); window.__log = []; setInterval(() => { const e = RW.ent.list ? null : null; const fw = (RW.ent.enemies || []).find((q) => q.sp === 'v3b_frondwraith'); const G = fw && fw.v3fw; if (G) window.__log.push((G.coil == null ? '-' : G.coil.toFixed(2)) + (G.mv ? ':' + G.mv.id : G.wind > 0 ? ':wind>' + G.next : G.swim ? ':swim' : ':still')); }, 500); });
  await p.waitForTimeout(32000);
  console.log((await p.evaluate(() => window.__log || [])).join('  '));
  console.log('errors:', errs.slice(0, 4).join('\n') || 'none');
  const vp = await p.video().path(); await p.context().close(); await b.close();
  execSync(`ffmpeg -y -loglevel error -i ${vp} -ss 12 -c:v libx264 -profile:v baseline -level 3.1 -preset veryfast -crf 28 -pix_fmt yuv420p -movflags +faststart -vf scale=960:-2 -an ${out}.mp4`);
})();

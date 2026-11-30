// © 2026 Isaac Flake. All Rights Reserved.
// The new Frondwraith (v3s48) in the real game: every move. Video out.
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'gk'); fs.mkdirSync(out + '_vid', { recursive: true });
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' }); const warns = []; p.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text().slice(0, 200)); });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_frondwraith'); P.god = true; P.noclip = true; P.x = (L.x - 22) * 16; P.y = (L.y + L.ry - 5) * 16; RW.world.def.ambientAt = () => 1; RW.v3zoom.set(3); setInterval(() => { P.x = (L.x - 22) * 16 + Math.sin(performance.now() / 900) * 120; P.y = (L.y + L.ry - 5) * 16 - Math.abs(Math.sin(performance.now() / 1400)) * 120; }, 30);
    await new Promise((r) => setTimeout(r, 1200)); window.__gk = RW.v3callBoss('v3b_frondwraith'); window.__log = [];
    setInterval(() => { const G = __gk.v3fw; if (G && G.mv && __log[__log.length - 1] !== G.mv.id) __log.push(G.mv.id); }, 50); });
  const run = async (id, wait) => { await p.evaluate((id) => { const G = __gk.v3fw; G.mv = { id, t: 0 }; G.wind = 0; }, id); await p.waitForTimeout(wait || 2600); };
  await p.waitForTimeout(9000);   // let its frames paint
  for (const id of ['tendril_lash', 'hook_snag', 'ambush_snap', 'silent_coil', 'vanish_in_kelp', 'tendril_cage', 'lure_swarm']) await run(id, 4500);
  for (const id of ['drowned_shrine', 'twelve_hands', 'last_bloom']) await run(id, 7500);
  const st = await p.evaluate(() => [RW.ent.enemies.includes(__gk), Object.keys(RW.v3fw.FR).length, __log.join(',')]);
  console.log('alive/frames painted:', st[0], st[1], '\nmoves seen:', st[2]);
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none'); console.log('warnings:', [...new Set(warns)].slice(0, 6).join('\n'));
  const vp = await p.video().path(); await p.context().close(); await b.close();
  execSync(`ffmpeg -y -loglevel error -i ${vp} -ss 3 -c:v libx264 -profile:v baseline -level 3.1 -preset veryfast -crf 28 -pix_fmt yuv420p -movflags +faststart -vf scale=960:-2 -an ${out}.mp4`);
})();

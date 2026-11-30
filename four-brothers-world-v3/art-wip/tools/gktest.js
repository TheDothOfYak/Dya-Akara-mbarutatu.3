// © 2026 Isaac Flake. All Rights Reserved.
// The new Gravekeeper (v3s47) in the real game: every move, the fists breaking, the change, phase 2. Video out.
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'gk'); fs.mkdirSync(out + '_vid', { recursive: true });
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' }); const warns = []; p.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text().slice(0, 200)); });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_gravekeeper'); P.god = true; P.noclip = true; P.x = (L.x - 22) * 16; P.y = (L.y + L.ry - 5) * 16; RW.world.def.ambientAt = () => 1; RW.v3zoom.set(3); setInterval(() => { P.x = (L.x - 22) * 16 + Math.sin(performance.now() / 900) * 120; P.y = (L.y + L.ry - 5) * 16 - Math.abs(Math.sin(performance.now() / 1400)) * 120; }, 30);
    await new Promise((r) => setTimeout(r, 1200)); window.__gk = RW.v3callBoss('v3b_gravekeeper'); window.__log = [];
    setInterval(() => { const G = __gk.v3gk; if (G && G.mv && __log[__log.length - 1] !== G.mv.id) __log.push(G.mv.id); }, 50); });
  const run = async (id, wait) => { await p.evaluate((id) => { const G = __gk.v3gk; G.mv = { id, t: 0 }; G.wind = 0; }, id); await p.waitForTimeout(wait || 2600); };
  await p.waitForTimeout(1500);
  for (const id of ['fist_throw', 'stomp', 'chain_sweep', 'moonbeam', 'lantern_swing', 'hop', 'great_leap', 'double_fist', 'chain_wall', 'boulder_toss']) await run(id);
  await run('moonfall', 7000);
  // break the fists: first snap the chains (crawl), then destroy
  await p.evaluate(() => { __gk.hands.forEach((h) => { h.hp = h.maxhp * 0.45; }); }); await p.waitForTimeout(3500);
  await p.evaluate(() => { __gk.hands.forEach((h) => { RW.ent.damage(h, 99999); }); }); await p.waitForTimeout(1500);
  const imm = await p.evaluate(() => __gk.v3immune);
  await p.evaluate(() => { __gk.hp = __gk.maxhp * 0.49; }); await p.waitForTimeout(11000);
  for (const id of ['claw_lash', 'chain_lash', 'lurch', 'eye_stare', 'grave_rise', 'crown_of_souls', 'chain_prison']) await run(id, 3000);
  for (const id of ['underworld_gate', 'soul_tide', 'requiem']) await run(id, 5500);
  const st = await p.evaluate(() => [__gk.v3gk.phase, __gk.dead, RW.ent.enemies.includes(__gk), RW.ent.enemies.filter((q) => q.sp === 'v3_gkghost').length, __log.join(',')]);
  console.log('immune after fists:', imm, '| phase/dead/inlist/ghosts:', st.slice(0, 4).join(' '), '\nmoves seen:', st[4]);
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none'); console.log('warnings:', [...new Set(warns)].slice(0, 6).join('\n'));
  const vp = await p.video().path(); await p.context().close(); await b.close();
  execSync(`ffmpeg -y -loglevel error -i ${vp} -ss 3 -c:v libx264 -profile:v baseline -level 3.1 -preset veryfast -crf 28 -pix_fmt yuv420p -movflags +faststart -vf scale=960:-2 -an ${out}.mp4`);
})();

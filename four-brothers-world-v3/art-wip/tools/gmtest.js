// © 2026 Isaac Flake. All Rights Reserved.
// Grindmaw (v3s50) in the real game: every move, then the Vortex catch (chewed, mash Space 20 times, spat out Dizzy). GIF out.
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'gm'); fs.mkdirSync(out + '_vid', { recursive: true });
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' }); const warns = []; p.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text().slice(0, 200)); });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_grindmaw'); window.__L = L; P.god = true; P.noclip = true; RW.world.def.ambientAt = () => 1; RW.v3zoom.set(3);
    RW.player.flags = RW.player.flags || {}; RW.player.flags.v3introGM = 1; window.__hold = setInterval(() => { P.x = (L.x - 12) * 16 + Math.sin(performance.now() / 900) * 120; P.y = (L.y + 4) * 16 - Math.abs(Math.sin(performance.now() / 1400)) * 80; }, 30);
    await new Promise((r) => setTimeout(r, 1200)); window.__gm = RW.v3callBoss('v3b_grindmaw'); window.__log = []; window.__hits = 0; const bh = P.hurt; P.hurt = function () { __hits++; return bh.apply(this, arguments); };
    setInterval(() => { const G = __gm.v3gm; if (G && G.mv && __log[__log.length - 1] !== G.mv.id) __log.push(G.mv.id); }, 50); });
  const run = async (id, wait) => { await p.evaluate((id) => { const G = __gm.v3gm; G.mv = { id, t: 0 }; }, id); await p.waitForTimeout(wait || 3500); };
  await p.waitForTimeout(5000);
  for (const id of ['mill_bite', 'ram', 'brow_bash', 'grinding_charge', 'mill_spin_up', 'last_gnash']) await run(id, id === 'last_gnash' ? 7000 : 4500);
  // the Vortex: let it pull a still hero in
  await p.evaluate(() => { clearInterval(__hold); const P = RW.player; P.noclip = false; window.__gives = []; const g0 = RW.v3status.give; RW.v3status.give = function (k) { __gives.push(k); return g0.apply(this, arguments); }; P.x = (__L.x - 10) * 16; P.y = (__L.y + 2) * 16; __gm.v3gm.mv = null; __gm.v3gm.gap = 99; __gm.x = P.x + 400; __gm.y = P.y - 40; });
  await p.waitForTimeout(600);
  await p.evaluate(() => { window.__dd = []; window.__ddi = setInterval(() => { const P = RW.player, G = __gm.v3gm, c = __gm.x + __gm.w / 2; __dd.push(Math.round(Math.hypot(P.x + 6 - (c + G.face * 88), P.y + 14 - (__gm.y + __gm.h / 2 + 6))) + (G.chew ? 'C' : '') + (G.mv ? '' : '-') + (P.noclip ? 'n' : '')); }, 400); });
  await run('vortex', 8000);
  console.log('vortex d:', await p.evaluate(() => __dd.join(' ')));
  const caught = await p.evaluate(() => !!__gm.v3gm.chew);
  for (let i = 0; i < 20; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(60); }
  await p.waitForTimeout(800);
  const st = await p.evaluate(() => [RW.ent.enemies.includes(__gm), Object.keys(RW.v3gm.FR).length, __log.join(','), !!__gm.v3gm.chew, __gives.join(','), __hits]);
  console.log('alive/frames:', st[0], st[1], '\nmoves seen:', st[2], '\ncaught by vortex:', caught, ' still chewed after 20 presses:', st[3], ' dizzy:', st[4], ' hits taken:', st[5]);
  await p.waitForTimeout(3000);
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none'); console.log('warnings:', [...new Set(warns)].slice(0, 6).join('\n'));
  const vp = await p.video().path(); await p.context().close(); await b.close();
  execSync(`ffmpeg -y -loglevel error -i ${vp} -ss 6 -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -an ${out}.mp4`);
})();

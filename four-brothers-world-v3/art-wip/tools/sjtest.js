// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw (v3s51) in the real game: the cutscene, every move, the shell flip on a vent, Pinned + mash. Video + log.
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'sj'); fs.mkdirSync(out + '_vid', { recursive: true });
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' }); const warns = []; p.on('console', (m) => { if (m.type() === 'warning') warns.push(m.text().slice(0, 200)); });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_scaldjaw'); window.__L = L; P.god = true; P.flags = P.flags || {}; delete P.flags.v3introSJ; RW.v3zoom.set(2);
    P.x = (L.x - 10) * 16; P.y = (L.y + 5) * 16;
    for (let i = 0; i < 60 && !(window.__sj = RW.ent.enemies.find((q) => q.sp === 'v3b_scaldjaw' && !q.dead)); i++) await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => setTimeout(r, 2500)); window.__sleptFirst = !!__sj.v3sj.sleep; const R0 = { x: Math.round(L.x + L.rx * 0.55) * 16 + 8 }; P.x = R0.x - 15 * 16; P.y = (L.y + 5) * 16;   // walk up to its ring: it wakes
    window.__log = []; window.__gives = []; const g0 = RW.v3status.give; RW.v3status.give = function (k) { __gives.push(k); return g0.apply(this, arguments); };
    setInterval(() => { const G = __sj && __sj.v3sj; if (!G) return; const s = G.intro >= 0 ? 'intro' : G.flip > 0 ? 'FLIPPED' : G.pin ? 'PIN' : G.mv ? G.mv.id : '-'; if (__log[__log.length - 1] !== s) __log.push(s); }, 50); });
  await p.waitForTimeout(13000);   // the cutscene (8 s game time)
  const run = async (id, wait) => { await p.evaluate((id) => { const G = __sj.v3sj; G.mv = { id, t: 0 }; G.pin = null; }, id); await p.waitForTimeout(wait || 4000); };
  for (const id of ['flipper_slash', 'cinder_spit', 'neck_lunge', 'ram_charge', 'magma_wake', 'furnace_roar']) await run(id, 5000);
  // Tail Blade: put the hero behind its tail, then mash
  await p.evaluate(() => { const G = __sj.v3sj, c = __sj.x + __sj.w / 2; RW.player.x = c - G.face * 105 * 1.65 - 6; RW.player.y = __sj.y + __sj.h / 2 - 14; G.mv = { id: 'tail_blade', t: 0 }; });
  await p.waitForTimeout(2500); const pinned = await p.evaluate(() => !!__sj.v3sj.pin);
  for (let i = 0; i < 15; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(60); }
  await p.waitForTimeout(500); const freed = await p.evaluate(() => !__sj.v3sj.pin);
  // Molten Shell: move it over a vent and wait for the vent to flip it
  await p.evaluate(() => { const G = __sj.v3sj, v = RW.v3sj.vents(__L)[2]; G.mv = { id: 'molten_shell', t: 0 }; __sj.x = v.x - __sj.w / 2; __sj.y = v.y - __sj.h - 4; RW.player.x = v.x - 6; RW.player.y = v.y - 300; v.t = 0.5; });
  await p.waitForTimeout(5000); const flipped = await p.evaluate(() => __sj.v3sj.flip > 0 || __log.includes('FLIPPED'));
  await run('last_furnace', 8000);
  const st = await p.evaluate(() => [RW.ent.enemies.includes(__sj), Object.keys(RW.v3sj.FR).length, __log.join(','), [...new Set(__gives)].join(',')]);
  console.log('slept first:', await p.evaluate(() => window.__sleptFirst)); console.log('alive/frames:', st[0], st[1], '\nseen:', st[2], '\npinned:', pinned, 'freed:', freed, 'flipped:', flipped, '\nstatuses given:', st[3]);
  console.log('errors:', errs.slice(0, 5).join('\n') || 'none'); console.log('warnings:', [...new Set(warns)].filter((w) => !/willReadFrequently/.test(w)).slice(0, 6).join('\n'));
  const vp = await p.video().path(); await p.context().close(); await b.close();
  execSync(`ffmpeg -y -loglevel error -i ${vp} -ss 3 -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -an ${out}.mp4`);
})();

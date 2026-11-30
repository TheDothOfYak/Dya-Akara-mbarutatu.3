// © 2026 Isaac Flake. All Rights Reserved.
// The Leviathan fighting on its own in each stage (real time, recorded as video). NODE_PATH=$(npm root -g) node levfight.js out [secondsPerStage]
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'levfight'), per = +(process.argv[3] || 22) * 1000; fs.mkdirSync(out + '_vid', { recursive: true });
  const { b, p, errs } = await open({ width: 1100, height: 680 }, { video: out + '_vid' }); await p.evaluate((l) => { window.__lit = l; }, !!process.env.LIT);
  await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1200));
    const M = RW.world.meta, TS = RW.TILE; P.x = M.arena.cx * TS - 300; P.y = M.arena.cy * TS; P.maxHp = () => 99999; P.hp = 99999; setInterval(() => { P.hp = 99999; P.breath = 99; }, 50);
    RW.ent.boss = null; RW.ent.maybeSpawnBoss(); await new Promise((r) => setTimeout(r, 3000));
    RW.v3zoom.set(window.__zoom || 4); if (window.__lit) RW.world.def.ambientAt = () => 1;
    const a = M.arena; setInterval(() => { const pl = RW.player; const tx = a.cx * TS - 300 + Math.sin(performance.now() / 2000) * 250; pl.vx += (tx - pl.x) * 0.05; if (Math.hypot(pl.x - tx, pl.y - a.cy * TS) > 900) { pl.x = tx; pl.y = a.cy * TS; } }, 50);
    window.__log = []; setInterval(() => { const b = RW.ent.boss; if (b && b.v3mv && __log[__log.length - 1] !== b.v3mv.id) __log.push(b.v3mv.id); }, 50);
  });
  const SET = { 1: { stage: 1, phase: 1, sd: 0, hp: 0.9 }, 2: { stage: 2, phase: 2, sd: 1, hp: 0.6 }, 3: { stage: 3, phase: 2, sd: 1, hp: 0.4 }, 4: { stage: 4, phase: 3, sd: 2, hp: 0.2 } };
  for (const s of [1, 2, 3, 4]) {
    await p.evaluate((S) => { const b = RW.ent.boss; Object.assign(b, { stage: S.stage, phase: S.phase, shieldsDone: S.sd, shield: 0, v3xf: null, v3stag: 0, v3wind: 0, v3stagN: 3, state: 'cruise', st: 0, dur: 1, v3mv: null, v3sT: 9, v3uT: 50 }); b.hp = b.maxhp * S.hp; b.fx = []; window.__log.push('-- stage ' + S.stage); }, SET[s]);
    await p.waitForTimeout(per);
  }
  console.log((await p.evaluate(() => window.__log)).join(' '));
  console.log('errors:', errs.slice(0, 5).join('\n'));
  const vp = await p.video().path(); await p.context().close(); await b.close();
  execSync(`ffmpeg -y -loglevel error -i ${vp} -ss 4 -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p ${out}.mp4`);
  execSync(`ffmpeg -y -loglevel error -i ${out}.mp4 -vf "fps=12,scale=520:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" -loop 0 ${out}.gif`);
})();

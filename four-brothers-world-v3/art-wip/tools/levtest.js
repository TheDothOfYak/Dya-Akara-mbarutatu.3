// © 2026 Isaac Flake. All Rights Reserved.
// The Leviathan in the real game: spawns it in the Heart Chamber and records each stage change and a heartbeat.
// NODE_PATH=$(npm root -g) node levtest.js outdir
const { open } = require('./game.js'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const out = path.resolve(process.argv[2] || 'levtest'); fs.mkdirSync(out, { recursive: true });
  const VID = !!process.env.VIDEO; const { b, p, errs } = await open({ width: 1100, height: 680 }, VID ? { video: out + '_vid' } : null);
  await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1500));
    const M = RW.world.meta, TS = RW.TILE; P.x = M.arena.cx * TS - 300; P.y = M.arena.cy * TS; window.__god = setInterval(() => { P.hp = P.maxHp ? P.maxHp() : 999; P.breath = 99; }, 50);
    RW.ent.boss = null; RW.ent.maybeSpawnBoss(); await new Promise((r) => setTimeout(r, 4000));
    if (RW.v3zoom) RW.v3zoom.set(3);
    RW.world.def.ambientAt = () => 1;   // the chamber is pitch dark in the game; lit here so the test can be seen
    window.__cam = setInterval(() => { const b = RW.ent.boss; if (!b || !b.segs) return; const s = b.segs[30]; P.x = s.x - 6; P.y = s.y - 260; P.vx = P.vy = 0; }, 16);   // keep the camera on its middle
  });
  let n = 0;
  const shot = async (k, label) => { for (let i = 0; i < k; i++) { await p.waitForTimeout(200); if (!VID) await p.screenshot({ path: `${out}/${String(n++).padStart(4, '0')}.png` }); } console.log(label, await p.evaluate(() => { const b = RW.ent.boss; return b ? [b.stage, b.state, !!b.v3xf, Math.round(b.hp)] : null; })); };
  await shot(10, 'stage 1');
  await p.evaluate(() => { const b = RW.ent.boss; b.shield = 4; b.hp = b.maxhp * 0.74; });                 // no guardians: the shield breaks -> stage 2
  await shot(40, '1->2');
  await p.evaluate(() => { const b = RW.ent.boss; b.shield = 0; b.shieldsDone = 1; b.hp = b.maxhp * 0.49; });  // -> stage 3
  await shot(40, '2->3');
  await p.evaluate(() => { const b = RW.ent.boss; b.shield = 4; b.hp = b.maxhp * 0.24; });                   // shield breaks again -> stage 4
  await shot(70, '3->4');
  await p.evaluate(() => { const b = RW.ent.boss; b.v3beatT = 19; });
  await shot(20, 'heartbeat');
  console.log(errs.slice(0, 5).join('\n'));
  const vp = VID ? await p.video().path() : null; await p.context().close(); await b.close();
  if (VID) { execSync(`ffmpeg -y -loglevel error -i ${vp} -vf "fps=15,scale=560:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" -loop 0 ${out}.gif`); execSync(`ffmpeg -y -loglevel error -i ${vp} -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p ${out}.mp4`); return; }
  execSync(`ffmpeg -y -loglevel error -framerate 8 -i ${out}/%04d.png -vf "scale=iw*0.6:-1,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse" -loop 0 ${out}.gif`);
})();

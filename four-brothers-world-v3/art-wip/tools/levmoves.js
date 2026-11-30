// © 2026 Isaac Flake. All Rights Reserved.
// Runs every Leviathan move (v3s39) in its own stage in the real game; screenshots each and reports errors.
// NODE_PATH=$(npm root -g) node levmoves.js outdir [stage]
const { open } = require('./game.js'); const fs = require('fs'), path = require('path');
(async () => {
  const out = path.resolve(process.argv[2] || 'levmoves'); fs.mkdirSync(out, { recursive: true }); const only = +process.argv[3] || 0;
  const { b, p, errs } = await open({ width: 1100, height: 680 }); const warns = []; p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') warns.push(m.text().slice(0, 300)); });
  await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1500));
    const M = RW.world.meta, TS = RW.TILE; P.x = M.arena.cx * TS - 300; P.y = M.arena.cy * TS; P.maxHp = () => 99999; P.hp = 99999; window.__god = setInterval(() => { P.hp = 99999; P.breath = 99; }, 50);
    RW.ent.boss = null; RW.ent.maybeSpawnBoss(); await new Promise((r) => setTimeout(r, 3500));
    RW.v3zoom.set(4); RW.world.def.ambientAt = () => 1;
    const a = M.arena; window.__hold = setInterval(() => { const pl = RW.player; if (Math.hypot(pl.x - (a.cx * TS - 300), pl.y - a.cy * TS) > 900) { pl.x = a.cx * TS - 300; pl.y = a.cy * TS; } }, 200);
  });
  const SET = { 1: { stage: 1, phase: 1, sd: 0, hp: 0.9 }, 2: { stage: 2, phase: 2, sd: 1, hp: 0.6 }, 3: { stage: 3, phase: 2, sd: 1, hp: 0.4 }, 4: { stage: 4, phase: 3, sd: 2, hp: 0.2 } };
  const ids = await p.evaluate(() => Object.keys(RW.v3levMoves.M).map((k) => [k, RW.v3levMoves.M[k].s]));
  const res = [];
  for (const [id, s] of ids) {
    if (only && s !== only) continue;
    const snapper = (async () => { for (let i = 0; i < 400; i++) { if (await p.evaluate(() => window.__snap)) { await p.screenshot({ path: `${out}/${s}_${id}.png` }); await p.evaluate(() => { window.__snap = 0; }); return; } await p.waitForTimeout(40); } })();
    const r = await p.evaluate(async ([id, S]) => {
      const b = RW.ent.boss; Object.assign(b, { stage: S.stage, phase: S.phase, shieldsDone: S.sd, shield: 0, v3xf: null, v3stag: 0, v3wind: 0, v3stagN: 3 }); b.hp = b.maxhp * (id === 'last_heartbeat' ? 0.08 : S.hp);
      b.fx = (b.fx || []).filter((f) => f.type !== 'v3shield');
      b.state = 'v3m'; b.v3mv = { id, t: 0 }; const t0 = performance.now(); let shot = 0;
      while (b.state === 'v3m' && b.v3mv && b.v3mv.t < 1.1) { await new Promise((r) => setTimeout(r, 30)); }
      window.__snap = 1; while (window.__snap) await new Promise((r) => setTimeout(r, 30));
      while (b.state === 'v3m' && performance.now() - t0 < 14000) { await new Promise((r) => setTimeout(r, 100)); }
      return { ms: Math.round(performance.now() - t0), state: b.state, st: Object.keys(RW.player.v3st || {}).filter((k) => RW.player.v3st[k] > 0) };
    }, [id, SET[s]]);
    await snapper; res.push([s, id, r.ms, r.state, r.st.join(',')]);
    await p.evaluate(() => { RW.player.v3st = {}; RW.ent.shots.length = 0; });
  }
  res.forEach((r) => console.log(r.join('  ')));
  console.log('pageerrors:', errs.slice(0, 5).join('\n')); console.log('warnings:', [...new Set(warns)].slice(0, 10).join('\n'));
  await b.close();
})();

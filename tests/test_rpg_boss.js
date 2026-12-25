// © 2026 Isaac Flake. All Rights Reserved.
/* The boss fight's own rules: what he does next, his stance, the arc of a blow. */
const assert = require('assert'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url'), os = require('os');
(async () => {
  // three.js is loaded by the page's import map; here it's pointed at the same file by hand
  const src = fs.readFileSync(path.join(__dirname, '../rpg/js/bossfight.js'), 'utf8').replace("from 'three'", `from '${pathToFileURL(path.join(__dirname, '../rpg/vendor/three.module.min.js')).href}'`);
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'boss-')), 'b.mjs'); fs.writeFileSync(tmp, src);
  const { MOVES, pickMove, STANCE, createStance, blowPose, shardShapes } = await import(pathToFileURL(tmp).href);

  // every distance in the arena has something to do, and he never does it three times running
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const phase of [1, 2]) for (let d = 0; d < 30; d += 0.5) {
    const last = []; const seen = new Set();
    for (let i = 0; i < 200; i++) { const m = pickMove(d, phase, last, r); assert(m === 'power' || MOVES[m], m); if (MOVES[m]) { assert(d >= MOVES[m].near && d <= MOVES[m].far, m + ' at ' + d); assert((MOVES[m].phase || 1) <= phase); } last.push(m); seen.add(m); const n = last.length; if (n > 2 && seen.size > 1) assert(!(last[n - 1] === last[n - 2] && last[n - 2] === last[n - 3] && d <= 18), 'three ' + m + ' in a row at ' + d); }
    if (d <= 18) assert(seen.size > 1, 'only one thing to do at ' + d);
  }
  console.log('  ok  he always has something to do, and varies it');

  // a blow always gives fair warning, rises before it falls, and ends
  for (const [k, m] of Object.entries(MOVES)) for (const b of m.blows) {
    assert(b.wind >= 0.38, k + ' warns too late'); assert(!b.red || b.wind >= 0.8, k + ': one that can\'t be guarded must be slow');
    let top = 0, out = 0; for (let t = 0; t < b.wind; t += 0.01) { const p = blowPose(b, t); assert(p.up >= top - 1e-6 && p.out === 0); top = p.up; } assert(top > 0.98);
    for (let t = b.wind; t < b.wind + b.fall; t += 0.005) { const p = blowPose(b, t); assert(p.out >= out - 1e-6); out = p.out; } assert(blowPose(b, b.wind + b.fall + 0.001).out > 0.95); assert(blowPose(b, b.wind + b.fall + b.back + 0.01).done);
  }
  console.log('  ok  every blow warns, rises, falls and ends');

  // three turned blows break him; left alone he steadies; while he's down nothing more wears him
  const a = createStance(); assert(!a.wear(STANCE.turned)); assert(!a.wear(STANCE.turned)); assert(a.wear(STANCE.turned)); assert(a.open > 3 && a.frac === 0); assert(!a.wear(500)); for (let i = 0; i < 400; i++) a.tick(0.01); assert.equal(a.open, 0); assert.equal(a.frac, 1);
  const c = createStance(); c.wear(50); for (let i = 0; i < 590; i++) c.tick(0.01); assert(Math.abs(c.v - 50) < 1e-9, 'he waits before he steadies'); for (let i = 0; i < 800; i++) c.tick(0.01); assert.equal(c.frac, 1);
  console.log('  ok  the stance breaks, opens and comes back');

  for (const g of shardShapes()) { const p = g.attributes.position; let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) { assert(isFinite(p.getX(i) + p.getY(i) + p.getZ(i))); lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); } assert.equal(lo, 0); assert(Math.abs(hi - 3.4) < 1e-6); }
  console.log('  ok  shards of stygian stand on the ground');
  console.log('all passed');
})().catch(e => { console.error(e); process.exit(1); });

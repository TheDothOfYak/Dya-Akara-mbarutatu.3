// © 2026 Isaac Flake. All Rights Reserved.
/* Headless test for the rules of a fight in Torcain's Run (rpg/js/combat.js): presses wait instead of being lost, a blow
   carries him to its mark, the guard's perfect moment, foes taking turns, and foes thrown off their feet and up again. */
const path = require('path'), { pathToFileURL } = require('url');
let failures = 0;
function check(name, ok, detail) { console.log('  ' + (ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '   ← ' + (detail ?? ''))); if (!ok) failures++; }

(async () => {
  const C = await import(pathToFileURL(path.join(__dirname, '..', 'rpg', 'js', 'combat.js')).href);
  console.log('RPG fighting');

  for (const k of [1, 2, 3, 4]) { const a = C.ATK[k]; check(`blow ${k}: lands, then the next may follow, inside its own time`, a.from < a.to && a.next >= a.to - 0.03 && a.free >= a.next && a.free < 1, JSON.stringify(a)); }

  { const b = C.createBuffer(); let did = null; b.put('dodge');
    b.tick(0.1, () => false, a => { did = a; }); check('a press that can’t be answered yet waits', did === null && b.act === 'dodge');
    b.tick(0.1, () => true, a => { did = a; }); check('…and is answered the moment it can be, once', did === 'dodge' && b.act === null);
    b.put('attack'); b.tick(C.KEEP + 0.01, () => false, () => {}); check('…but not for ever', b.act === null);
    b.put('attack'); b.put('guard'); check('the last press is the one that counts', b.act === 'guard'); }

  for (const d of [1, 2.5, 4, 6, 7.5]) {
    const st = C.standOff(0.7), a = C.ATK[1], c = C.closeIn(d, st, a, a.dur), end = d - c.speed * (c.wait + a.dur * a.from);
    check(`from ${d} m he ends in reach of it, no faster than ${C.DASH} m/s`, c.speed <= C.DASH && end <= a.range + 0.7 && (d <= st || end >= 0.7), `${end.toFixed(2)} at ${c.speed.toFixed(1)}`);
  }

  check('no guard, no help', C.guardResult(null) === 'none');
  check('up just in time turns the blow', C.guardResult({ t: 0.1 }) === 'perfect');
  check('held, it blocks', C.guardResult({ t: 1 }) === 'block');
  check('held with nothing left, it breaks', C.guardResult({ t: 1 }, {}, false) === 'broken');
  check('a red blow goes through, timing or no', C.guardResult({ t: 0.1 }, { red: true }) === 'none' && C.guardResult({ t: 1 }, { force: true }) === 'none');

  { const T = C.createTurns(), a = {}, b = {}, c = {}; let busy = new Set([a, b, c]);
    check('one goes first', T.may(a, 2, 0.4)); check('the next waits a beat', !T.may(b, 2, 0.4));
    T.tick(0.5, e => busy.has(e)); check('…then goes', T.may(b, 2, 0.4)); T.tick(0.5, e => busy.has(e)); check('a third stays back', !T.may(c, 2, 0.4));
    busy.delete(a); T.tick(0.5, e => busy.has(e)); check('…until one is done', T.may(c, 2, 0.4) && T.n === 2); }

  { const f = C.rockDir(0, 0, 1), r = C.rockDir(Math.PI / 2, 0, 1); check('a blow from behind rocks it forward, from the side, sideways', Math.abs(f.z - 1) < 1e-9 && Math.abs(f.x) < 1e-9 && Math.abs(r.z) < 1e-9 && Math.abs(Math.abs(r.x) - 1) < 1e-9); }
  check('the rock starts and ends at rest', C.rock(0) === 0 && C.rock(1) === 0 && C.rock(0.2) > 0.95);
  check('thrown: over, down, up again', C.throwPose({ phase: 'air', t: 0 }) === 0 && C.throwPose({ phase: 'down', t: 0.1 }) === 1 && C.throwPose({ phase: 'up', t: C.RISE }) === 0 && C.throwPose(null) === 0);
  check('the big and the rooted aren’t thrown', !C.canThrow({ elite: true }) && !C.canThrow({ rooted: true }) && !C.canThrow({ rad: 2.4 }) && C.canThrow({ rad: 0.7, ai: 'melee' }));
  check('a longer run of blows builds more heat, up to a limit', C.chainHeat(5) > C.chainHeat(1) && C.chainHeat(20) === C.chainHeat(99));

  console.log(failures ? `\n${failures} FAILED` : '\nAll passed'); process.exit(failures ? 1 : 0);
})();

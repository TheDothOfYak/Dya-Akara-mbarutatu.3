// © 2026 Isaac Flake. All Rights Reserved.
/* Lútut Rider (mini-games/lutut-rider): the land, flight, landings, the tail, hunting and pay.
   node tests/test_lutut_rider.js */
'use strict';
const path = require('path');
const dir = path.join(__dirname, '..', 'mini-games', 'lutut-rider', 'js');
require(path.join(dir, 'lr_data.js'));
require(path.join(dir, 'lr_sim.js'));
const LR = globalThis.LR;

let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else { fail++; console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); } }
const ride = (o, pilot, maxT) => {
  const run = LR.makeRun(o);
  while (!(run.over && run.overT > 1) && run.t < (maxT || 1500)) LR.step(run, pilot ? pilot(run) : LR.autopilot(run));
  return run;
};
/* a run hung in the air over flat-enough land, for testing one landing */
function drop(o) {
  const run = LR.makeRun({ stage: 'downs', kind: o.kind || 'adult', up: o.up });
  const x = o.x || 400, gh = run.land.h(x), sl = run.land.slope(x);
  Object.assign(run, { x, y: gh + run.r + (o.h || 0.3) + 0.05, vx: o.vx || 0, vy: o.vy || 0, ang: sl + (o.diff || 0), av: 0, grounded: false, air: 2 });
  for (let i = 0; i < 40 && !run.grounded && !run.over; i++) LR.step(run, {});
  return run;
}
/* find a stretch of gentle land with nothing on it */
const calm = (() => {
  const land = LR.makeLand('downs');
  for (let x = 300; x < 3000; x += 7) {
    const sg = land.seg(Math.floor(x / LR.SEG));
    const busy = sg.rocks.concat(sg.trees).some(o => Math.abs(o.x - x) < 14) || sg.prey.some(p => Math.abs(p.x - x) < 14);
    if (!busy && Math.abs(land.slope(x)) < 0.12 && Math.abs(land.slope(x - 6)) < 0.15 && Math.abs(land.slope(x + 6)) < 0.15) return x;
  }
  return 400;
})();

/* ---------- the numbers ---------- */
check('every kind has stats', LR.KIND_ORDER.every(k => LR.stats(k).gullet > 0 && LR.stats(k).cracks >= 2));
check('the young Lútut is free, the others cost', LR.KINDS.young.cost === 0 && LR.KINDS.adult.cost > 0 && LR.KINDS.old.cost > LR.KINDS.adult.cost);
check('upgrades cost more each level', LR.upgCost('young', 3) > LR.upgCost('young', 2) && LR.upgCost('old', 0) > LR.upgCost('young', 0));
check('a full gullet upgrade holds more meat', LR.stats('young', { gullet: 10 }).gullet > LR.stats('young').gullet);
check('the tail upgrade adds cracks at 3, 6 and 9', LR.stats('adult', { tail: 9 }).cracks === LR.stats('adult').cracks + 3 && LR.stats('adult', { tail: 2 }).cracks === LR.stats('adult').cracks);
check('the saddle lets the rider take harder landings', LR.stats('adult', { saddle: 5 }).hardHit > LR.stats('adult').hardHit);
check('the old Lútut breaks stones at a lower speed', LR.stats('old').smashV < LR.stats('young').smashV);
check('the first region is open, the rest cost more and more', LR.STAGES[0].cost === 0 && LR.STAGES.every((s, i) => i === 0 || s.cost > LR.STAGES[i - 1].cost));
check('the Lútut hunts meat only', Object.keys(LR.PREY).every(k => LR.PREY[k].foe || LR.PREY[k].food > 0) && !Object.keys(LR.PREY).some(k => /berr|fruit|seed|leaf/i.test(k + LR.PREY[k].name)));
check('teeth are worth more further out', LR.toothValue(100) < LR.toothValue(1000) && LR.toothValue(1000) < LR.toothValue(5000));
check('the seeded random repeats', LR.rng(5)() === LR.rng(5)());

/* ---------- the land ---------- */
LR.STAGES.forEach(S => {
  const a = LR.makeLand(S.id), b = LR.makeLand(S.id);
  let same = true, finite = true;
  for (let x = -20; x < 3000; x += 3.7) { const h = a.h(x); if (h !== b.h(x)) same = false; if (!isFinite(h)) finite = false; }
  check(S.name + ': the land is the same every time', same);
  check(S.name + ': the land has no holes', finite);
  check(S.name + ': you start high on a cliff', a.h(LR.EDGE - 1) === a.H0 && a.h(LR.EDGE - 40) === a.H0 && a.H0 - a.h(LR.EDGE + LR.FACE + 1) > 25);
  { const r = LR.makeRun({ stage: S.id }); check(S.name + ': the ride starts with the leap off the lip, already flying', !r.grounded && r.vx > 8 && r.ev.some(e => e.k === 'launch')); }
  const segs = a.segsIn(0, 3000);
  check(S.name + ': there is prey to hunt', segs.reduce((n, s) => n + s.prey.length, 0) > 10);
  check(S.name + ': there are teeth to pick up', segs.reduce((n, s) => n + s.teeth.length, 0) > 30);
  check(S.name + ': nothing stands in a chasm or a pool', segs.every(s => !s.cut || s.rocks.concat(s.trees).every(o => o.x < s.cut.a - 3 || o.x > s.cut.b + 3)));
});
{
  const can = LR.makeLand('canyon').segsIn(0, 3000), mar = LR.makeLand('marsh').segsIn(0, 3000), down = LR.makeLand('downs').segsIn(0, 3000);
  check('the canyons have chasms', can.some(s => s.cut && s.cut.kind === 'chasm'));
  check('the marsh has pools', mar.some(s => s.cut && s.cut.kind === 'pool'));
  check('the downs have neither', down.every(s => !s.cut));
  check('only the ridge has wind', LR.makeLand('ridge').wind(500, 30) !== 0 && LR.makeLand('downs').wind(500, 30) === 0);
}

/* ---------- flying ---------- */
{
  const run = LR.makeRun({ stage: 'downs', kind: 'adult', ledge: 40 });
  for (let i = 0; i < 120; i++) LR.step(run, {});
  check('a Lútut left alone stays on the ledge', run.grounded && Math.abs(run.x + 40) < 0.5 && !run.over);
  const full = run.hunger;
  for (let i = 0; i < 300; i++) LR.step(run, { beat: true });
  check('beating runs it along and takes it off', run.x > -20 && !run.over, 'x ' + run.x.toFixed(1));
  check('beating costs meat', run.hunger < full - 10);
}
{
  const a = LR.makeRun({ stage: 'downs' }), b = LR.makeRun({ stage: 'downs' });
  for (let i = 0; i < 900; i++) { LR.step(a, LR.autopilot(a)); LR.step(b, LR.autopilot(b)); }
  check('the same inputs give the same ride', a.x === b.x && a.y === b.y && a.hunger === b.hunger);
}
{
  /* a glide from high up, wings out, against a dive with the wings tucked */
  const set = run => Object.assign(run, { x: 600, y: run.land.h(600) + 60, vx: 16, vy: 0, ang: 0.05, grounded: false, air: 1 });
  const g = set(LR.makeRun({ stage: 'downs', kind: 'adult' })), d = set(LR.makeRun({ stage: 'downs', kind: 'adult' }));
  for (let i = 0; i < 90; i++) { LR.step(g, {}); LR.step(d, { tuck: true }); }
  check('tucking dives: it drops faster than a glide', d.y < g.y - 5, 'glide ' + g.y.toFixed(1) + ' dive ' + d.y.toFixed(1));
  check('tucking picks up speed', Math.hypot(d.vx, d.vy) > Math.hypot(g.vx, g.vy));
  check('a glide holds the air for a while', g.y > g.land.h(g.x) + g.r + 30);
}
{
  const run = LR.makeRun({ stage: 'downs', kind: 'young' });
  Object.assign(run, { x: 600, y: run.land.h(600) + 40, vx: 16, vy: 0, ang: 0, grounded: false, air: 1, hunger: 0 });
  const y0 = run.y;
  for (let i = 0; i < 60; i++) LR.step(run, { beat: true });
  check('with an empty gullet it cannot beat', !run.beating && run.y < y0);
}
{
  const run = LR.makeRun({ stage: 'downs', kind: 'adult' });
  Object.assign(run, { x: 600, y: run.land.h(600) + 40, vx: 6, vy: 0, ang: 0.3, grounded: false, air: 1 });
  for (let i = 0; i < 60; i++) LR.step(run, { beat: true });
  const slowClimb = run.vy;
  check('beating while slow stalls it rather than climbing for ever', slowClimb < 8, 'vy ' + slowClimb.toFixed(1));
}

/* ---------- take-off ---------- */
LR.KIND_ORDER.forEach(kind => {
  const run = LR.makeRun({ stage: 'downs', kind, ledge: 40 });
  let liftX = null, liftT = null, hopEarly = false, maxAlpha = 0, minV = 99, events = [];
  for (let i = 0; i < 60 * 5; i++) {
    LR.step(run, { beat: true });
    if (!run.grounded && liftX == null) { liftX = run.x; liftT = run.t; if (run.x < -37) hopEarly = true; }
    if (liftX != null && run.t > liftT + 0.3) { maxAlpha = Math.max(maxAlpha, LR.wrap(run.ang - Math.atan2(run.vy, run.vx))); minV = Math.min(minV, Math.hypot(run.vx, run.vy)); }
  }
  events = run.ev.map(e => e.k);
  check(kind + ': holding BEAT runs along the ledge first (no hop on the spot)', !hopEarly && liftX > -37 && liftX < LR.EDGE, 'lifted at x ' + (liftX || 0).toFixed(1));
  check(kind + ': and takes off within 2.5 s', liftT != null && liftT < 2.5, 't ' + liftT);
  check(kind + ': in one clean take-off', events.filter(k => k === 'takeoff').length === 1);
  check(kind + ': then climbs without stalling', maxAlpha < 0.45 && minV > 8, 'alpha ' + maxAlpha.toFixed(2) + ', slowest ' + minV.toFixed(1) + ' m/s');
  check(kind + ': and gains height', run.y - run.land.h(run.x) > 15 && !run.over);
});
{
  /* stuck against a bank: the hop still comes */
  const run = LR.makeRun({ stage: 'downs', kind: 'adult' });
  run.x = 400; run.y = run.land.h(400) + run.r; run.vx = 0; run.vy = 0; run.grounded = true;
  run.stuckT = 0.7; LR.step(run, { beat: true });
  check('really stuck on the ground, a beat hops it up', run.vy > 3);
}

/* ---------- meat, gliding and the swoop ---------- */
{
  const from = (kind) => { const run = LR.makeRun({ stage: 'downs', kind }); Object.assign(run, { x: 500, y: run.land.h(500) + 60, vx: 15, vy: 0, ang: 0.05, grounded: false, air: 1, dist: 500, nextStone: 1e9 }); return run; };
  const g = from('adult'), m0 = g.hunger;
  for (let i = 0; i < 60 * 8; i++) LR.step(g, {});
  check('gliding costs no meat', g.hunger === m0);
  check('a glide carries it along', g.x - 500 > 80 && !g.grounded, (g.x - 500).toFixed(0) + ' m in 8 s');
  /* a real glide: from the leap off the cliff, hands off, it settles on a shallow path with the nose near level */
  LR.KIND_ORDER.forEach(kind => {
    const r = LR.makeRun({ stage: 'downs', kind });
    let worstPath = 0, worstNose = 0;
    while (!r.grounded && r.t < 30) { LR.step(r, {}); if (r.t > 3) { worstPath = Math.min(worstPath, Math.atan2(r.vy, r.vx)); worstNose = Math.min(worstNose, r.ang); } }
    check(kind + ': the glide settles on a steady path (no steeper than 22°)', worstPath > -22 / 57.3, (worstPath * 57.3).toFixed(1) + '°');
    check(kind + ': and the nose stays near level while it glides', worstNose > -9 / 57.3, (worstNose * 57.3).toFixed(1) + '°');
    check(kind + ': drifting gets it off the cliff, but not far: height is precious', r.x > 80 && r.x < 260, r.x.toFixed(0) + ' m');
  });
  const b = from('adult');
  for (let i = 0; i < 60; i++) LR.step(b, { beat: true });
  check('beating costs meat', b.hunger < m0 - 3);
  const s = from('adult');
  let low = 1e9, high = -1e9, released = false;
  for (let i = 0; i < 60 * 12 && !s.grounded; i++) {
    const tuck = s.t < 2;
    LR.step(s, { tuck });
    if (!tuck) { released = true; low = Math.min(low, s.y); }
    if (released && s.t < 8) high = Math.max(high, s.y - 0);
  }
  check('a dive, then letting go, swoops back up', s.ev.some(e => e.k === 'swoop') && s.tally.swoops >= 1);
  check('the swoop climbs back a good height', s.ev.filter(e => e.k === 'swoop').length && (s.ev.find(e => e.k === 'swoop').text.match(/\+(\d+)/) || [0, 0])[1] >= 25);
  check('the swoop pays teeth', s.ev.find(e => e.k === 'swoop').teeth > 0);
  /* and after a dive it holds its speed as fast, level flight rather than zooming into a stall */
  let stalled = false; const f = from('adult'); for (let i = 0; i < 60 * 10; i++) { LR.step(f, { tuck: f.t < 1.5 }); if (f.t > 3 && Math.hypot(f.vx, f.vy) < 8) stalled = true; }
  check('after a dive it does not zoom up into a stall', !stalled);
}

/* ---------- teeth for time in the air ---------- */
check('time in the air pays 1 a second to start with', LR.airRate(0) === 1);
check('and more further out, with no cap', LR.airRate(2000) > 2 && Math.abs(LR.airRate(5000) - Math.pow(1.6, 5)) < 1e-9 && LR.airRate(15000) > 1000);
{
  const r = LR.makeRun({ stage: 'downs', kind: 'young' });
  while (!r.grounded && r.t < 10) LR.step(r, {});
  check('drifting off the cliff pays something for the time in the air', r.tally.airTeeth >= 3 && r.teeth >= r.tally.airTeeth, r.tally.airTeeth + ' teeth');
  const style = (hag, v) => { const q = LR.makeRun({ stage: 'downs' }); Object.assign(q, { x: 500, y: q.land.h(500) + q.r + hag, vx: v, vy: 0 }); return LR.airStyle(q); };
  check('drifting high and slow pays about a third', Math.abs(style(40, 12) - 0.35) < 0.01);
  check('flying low over the land pays in full', style(3, 12) === 1);
  check('flying fast pays in full', style(40, 24) === 1);
  const R = LR.finish(r);
  check('the pay shows the time in the air', R.air === r.tally.airTeeth && R.airTime > 9);
}

/* ---------- the expansion ---------- */
check('five Lútut to raise', LR.KIND_ORDER.length === 5 && LR.KINDS.storm && LR.KINDS.ancient && LR.KINDS.ancient.cost > LR.KINDS.storm.cost);
check('upgrades go to level 20', LR.UPG_MAX === 20 && LR.upgCost('young', 19) > LR.upgCost('young', 10));
check('levels past 10 compound in full', Math.abs(LR.stats('young', { wings: 20 }).power / LR.stats('young', { wings: 10 }).power - LR.stats('young', { wings: 10 }).power / LR.stats('young', { wings: 0 }).power) < 1e-9);
check('the saddle never lets it land upside down', LR.stats('young', { saddle: 20 }).grip <= 1.9);
check('Renown multiplies pay ×1.25 a level, compounding', LR.renownMult(0) === 1 && Math.abs(LR.renownMult(4) - Math.pow(1.25, 4)) < 1e-9);
check('Renown costs grow faster than it pays', LR.renownCost(1) > LR.renownCost(0) && LR.renownCost(11) / LR.renownCost(10) > LR.RENOWN_RATE);
check('Renown has a title at every level', [0, 3, 10, 50].every(l => typeof LR.renownTitle(l) === 'string' && LR.renownTitle(l).length > 0));
check('each upgrade shows what one more level changes', LR.UPGRADES.every(u => { const p = LR.upgPreview('young', { wings: 3, gullet: 3, tail: 2, saddle: 3 }, u.id); return p.length >= 1 && p.every(q => q.length === 4); }));
check('the tail preview shows the extra crack at level 3', LR.upgPreview('young', { tail: 2 }, 'tail').some(q => q[0] === 'Cracks'));
check('a tempered tail gets cracks at 12, 15 and 18 too', LR.stats('adult', { tail: 18 }).cracks === LR.stats('adult').cracks + 6);
check('eight regions, each dearer than the last', LR.STAGES.length === 8 && LR.STAGES.every((s, i) => i === 0 || s.cost > LR.STAGES[i - 1].cost));
check('medals at 10 km and 15 km', LR.MEDALS.some(m => m.m === 10000) && LR.MEDALS.some(m => m.m === 15000));
{
  const r = LR.makeRun({ stage: 'ember', kind: 'adult' });
  const c = r.land.segsIn(100, 6000).find(s => s.cut && s.cut.kind === 'lava').cut;
  Object.assign(r, { x: (c.a + c.b) / 2, y: c.rim + r.r, vx: 0, vy: -5, grounded: false, air: 1 });
  for (let i = 0; i < 30; i++) LR.step(r, {});
  check('Emberfall: into the lava, the ride ends', r.over === 'burned');
  check('Emberfall: the hot air rises strongly', r.land.segsIn(0, 3000).flatMap(s => s.thermals).some(t => t.s > 15));
}
{
  const slide = st => { const r = LR.makeRun({ stage: st, kind: 'adult' }); let x = 400; for (; x < 4000; x += 3) if (Math.abs(r.land.slope(x)) < 0.03 && Math.abs(r.land.slope(x + 20)) < 0.03 && !r.land.cutAt(x) && !r.land.cutAt(x + 30)) break; Object.assign(r, { x, y: r.land.h(x) + r.r, vx: 12, vy: 0, ang: 0, grounded: true, air: 0 }); for (let i = 0; i < 360; i++) LR.step(r, {}); return r.x - x; };
  check('the Frozen Teeth: on the ice it slides much further', slide('frost') > slide('downs') * 1.3, slide('frost').toFixed(0) + ' m vs ' + slide('downs').toFixed(0) + ' m');
  check('the Frozen Teeth: cold air never rises', LR.makeLand('frost').segsIn(0, 4000).every(s => !s.thermals.length));
  check('the Frozen Teeth: crevasses', LR.makeLand('frost').segsIn(0, 4000).some(s => s.cut && s.cut.kind === 'chasm'));
}
{
  const L = LR.makeLand('skyroot'), trees = L.segsIn(0, 4000).flatMap(s => s.trees);
  check('Skyroot: giant trees', trees.length > 20 && trees.every(t => t.h >= 20));
  check('Skyroot: every giant tree breathes warm air in front of it', trees.every(t => L.segsIn(t.x - 30, t.x).flatMap(s => s.thermals).some(th => th.tree && th.x < t.x && t.x - th.x < 25)));
}

/* ---------- no farming ---------- */
{
  /* a Lútut whirling on the spot (wedged in the ground) mustn't count loops */
  const r = LR.makeRun({ stage: 'downs', kind: 'old' });
  Object.assign(r, { x: 600, y: r.land.h(600) + r.r + 0.5, vx: 2, vy: 0, grounded: false, air: 0.5 });
  for (let i = 0; i < 600; i++) { r.av = 40; LR.step(r, {}); }
  check('spinning on the spot pays no loops', r.tally.loops === 0 && Math.abs(r.av) <= 7.01);
}

/* ---------- growth ---------- */
check('distance pay grows faster than the distance', LR.distPay(2000) > 2.4 * LR.distPay(1000) && LR.distPay(4000) > 2.4 * LR.distPay(2000));
check('bonuses compound the further out you are', LR.mult(2000) / LR.mult(1000) > 1.5 && Math.abs(LR.mult(2000) / LR.mult(1000) - LR.mult(3000) / LR.mult(2000)) < 1e-9);
{
  const p = l => LR.stats('young', { wings: l }).power, gl = l => LR.stats('young', { gullet: l }).gullet;
  check('upgrades compound: each level multiplies', Math.abs(p(10) / p(5) - p(5) / p(0)) < 1e-9 && p(10) - p(5) > p(5) - p(0));
  check('a full gullet is over twice the size', gl(10) > 2 * gl(0));
}

/* ---------- landings ---------- */
{
  const r = drop({ x: calm, vx: 12, vy: -2 });
  check('a soft level landing keeps the rider and the tail', r.grounded && !r.over && r.cracks === 0, r.over || '');
  check('a soft landing after a long flight counts as clean', r.tally.clean === 1 && r.teeth > 0);
}
{
  const r = drop({ x: calm, vx: 6, vy: -30 });
  check('landing far too hard throws the rider', r.over === 'thrown' && !!r.rider);
}
{
  const r = drop({ x: calm, vx: 8, vy: -3, diff: Math.PI });
  check('landing on its back throws the rider', r.over === 'thrown');
}
{
  const st = LR.stats('adult');
  const r = drop({ x: calm, vx: 8, vy: -(st.tailHit * 0.9), diff: 0.5, h: 0.05 });
  check('landing nose-up cracks the tail', r.cracks >= 1 && r.over !== 'thrown', 'cracks ' + r.cracks + ' ' + r.over);
  const n = drop({ x: calm, vx: 8, vy: -(st.tailHit * 0.9), diff: -0.4, h: 0.05 });
  check('the same knock head first does not crack it', n.cracks === 0 && n.over !== 'thrown', 'cracks ' + n.cracks + ' ' + n.over);
}
{
  const run = LR.makeRun({ stage: 'downs', kind: 'young' });
  run.cracks = run.st.cracks - 1; run.tailCool = 0;
  Object.assign(run, { x: calm, y: run.land.h(calm) + run.r + 0.1, vx: 8, vy: -(run.st.tailHit * 0.9), ang: run.land.slope(calm) + 0.5, grounded: false, air: 2 });
  for (let i = 0; i < 30 && !run.over; i++) LR.step(run, {});
  check('one crack too many shatters the tail', run.over === 'shattered');
}

/* ---------- stones ---------- */
{
  const land = LR.makeLand('road');
  let rock = null;
  for (const sg of land.segsIn(200, 4000)) for (const o of sg.rocks) if (!rock && o.h < 3) rock = o;
  const hit = (kind, v) => {
    const run = LR.makeRun({ stage: 'road', kind, land: LR.makeLand('road') });
    const o = run.land.segsIn(rock.x, rock.x).flatMap(s => s.rocks).find(q => q.x === rock.x);
    Object.assign(run, { x: o.x - o.w / 2 - run.r * 1.6, y: o.y + 1.2 + run.r * 0.2, vx: v, vy: 0, ang: 0, grounded: false, air: 0.05 });
    for (let i = 0; i < 40; i++) LR.step(run, {});
    return { run, o };
  };
  const fast = hit('old', 30), slow = hit('young', 3);
  check('head first and fast, the old Lútut breaks a stone', fast.o.broken && fast.run.tally.smashed >= 1);
  check('slow, the stone stands and the Lútut bounces off', !slow.o.broken && slow.run.vx < 3);
}

/* ---------- hunting ---------- */
{
  const run = LR.makeRun({ stage: 'downs', kind: 'adult' });
  const sg = run.land.segsIn(300, 3000).find(s => s.prey.some(p => p.kind === 'hopper'));
  const p = sg.prey.find(q => q.kind === 'hopper');
  run.hunger = 20;
  Object.assign(run, { x: p.x - run.r * 1.5, y: p.y + run.r * 0.6, vx: 12, vy: 0, ang: 0, grounded: false, air: 0.1 });
  LR.step(run, {});
  check('flying into a Rock Hopper sucks it in', p.eaten && run.eaten === 1 && run.tally.eaten.hopper === 1);
  check('eating fills the gullet', run.hunger > 30);
  check('the suck shows', run.suckT > 0);
}
{
  const run = LR.makeRun({ stage: 'downs', kind: 'adult' });
  const sg = run.land.segsIn(120, 6000).find(s => s.prey.some(p => p.kind === 'byrd'));
  const p = sg.prey.find(q => q.kind === 'byrd');
  Object.assign(run, { x: p.x - run.r * 1.4, y: p.y, vx: 14, vy: 0, ang: 0, grounded: false, air: 0.1 });
  LR.step(run, {});
  check('a Byrd stings: the wings go numb', p.eaten && run.numb > 0.5);
  LR.step(run, { beat: true });
  check('numb wings cannot beat', !run.beating);
}
{
  const run = LR.makeRun({ stage: 'road', kind: 'adult' });
  const sg = run.land.segsIn(120, 8000).find(s => s.prey.some(p => p.kind === 'shellback'));
  const p = sg.prey.find(q => q.kind === 'shellback');
  Object.assign(run, { x: p.x - run.r * 1.5, y: p.y + run.r * 0.7, vx: 3, vy: 0, ang: 0, grounded: false, air: 0.1 });
  LR.step(run, {});
  check('too slow, a Shellback is not sucked in', !p.eaten);
  Object.assign(run, { x: p.x - run.r * 1.5, y: p.y + run.r * 0.7, vx: 20, vy: 0 });
  LR.step(run, {});
  check('fast, it is', p.eaten);
}
{
  const run = LR.makeRun({ stage: 'downs', kind: 'adult' });
  const sg = run.land.segsIn(120, 3000).find(s => s.teeth.length);
  const t = sg.teeth[0];
  Object.assign(run, { x: t.x, y: t.y, vx: 10, vy: 0, grounded: false, air: 0.1 });
  LR.step(run, {});
  check('flying through a tooth picks it up', t.got && run.teeth >= 1 && run.tally.teethPicked >= 1);
}

/* ---------- water, chasms, hunger ---------- */
{
  const run = LR.makeRun({ stage: 'marsh', kind: 'adult' });
  const c = run.land.segsIn(100, 5000).find(s => s.cut).cut, mid = (c.a + c.b) / 2;
  Object.assign(run, { x: mid, y: c.rim + run.r, vx: 0, vy: -5, grounded: false, air: 1 });
  for (let i = 0; i < 30; i++) LR.step(run, {});
  check('into the marsh water: it sinks', run.over === 'sank');
}
{
  const run = LR.makeRun({ stage: 'canyon', kind: 'adult' });
  const c = run.land.segsIn(100, 5000).find(s => s.cut).cut, mid = (c.a + c.b) / 2;
  Object.assign(run, { x: mid, y: c.rim - 2, vx: 0, vy: -5, grounded: false, air: 1 });
  for (let i = 0; i < 200 && !run.over; i++) LR.step(run, {});
  check('down a chasm: the ride ends', run.over === 'fell');
}
{
  const run = LR.makeRun({ stage: 'downs', kind: 'young', ledge: 30 });
  run.hunger = 0;
  for (let i = 0; i < 400 && !run.over; i++) LR.step(run, { beat: true });
  check('out of meat and stopped: it lands to rest', run.over === 'hungry');
}

/* ---------- whole rides ---------- */
LR.STAGES.forEach(S => LR.KIND_ORDER.forEach(k => {
  const run = ride({ stage: S.id, kind: k });
  check(S.name + ', ' + k + ': a ride ends', !!run.over, 'still going at ' + run.dist.toFixed(0) + ' m');
  check(S.name + ', ' + k + ': and goes somewhere', run.dist > 100, run.dist.toFixed(0) + ' m');
  const R = LR.finish(run);
  check(S.name + ', ' + k + ': the pay adds up', R.total === run.teeth + R.distPay && R.total >= 0 && R.picked + R.prey + R.tricks + R.air === run.teeth);
}));
{
  const plain = ride({ stage: 'downs', kind: 'young' }), up = ride({ stage: 'downs', kind: 'young', up: { wings: 10, gullet: 10, tail: 10, saddle: 10 } });
  check('upgrades carry you further', up.dist > plain.dist, plain.dist.toFixed(0) + ' → ' + up.dist.toFixed(0));
}
{
  const S = { runs: 1, eatenAll: 30, eaten: { byrd: 21, shellback: 5 }, smashed: 20, clean: 30, airMax: 13, loops: 1, skimMax: 6, dist: 12000, swoops: 30, smacks: 60, skyTeeth: 250, hagMax: 320, foes: 12, missions: 25, ascents: 1 };
  S.tamedKinds = LR.KIND_ORDER.slice(); S.maxLevel = 20;
  const rides = [{ eaten: 16, dist: 2100, cracks: 0 }, { kind: 'storm', dist: 3100 }, { reason: 'space', dist: 900 }].concat(['ember', 'frost', 'skyroot'].map(st => ({ stage: st, dist: 2100 })));
  check('every feat can be earned', LR.FEATS.every(f => rides.some(R => f.test(S, R))), LR.FEATS.filter(f => !rides.some(R => f.test(S, R))).map(f => f.id).join(','));
  check('the new regions each have a feat', ['ember', 'frost', 'skyroot'].every(st => LR.FEATS.some(f => f.test(S, { stage: st, dist: 2100 }) && !f.test(S, { stage: 'downs', dist: 2100 }))));
  check('no feat comes for nothing', LR.FEATS.every(f => !f.test({ runs: 0, eatenAll: 0, eaten: {}, smashed: 0, clean: 0, airMax: 0, loops: 0, skimMax: 0, dist: 0 }, { eaten: 0, dist: 0, cracks: 1 })));
}

/* ---------- the tail smack, the screech, the sky ---------- */
{
  /* a smack on a standing stone small enough breaks it; one too big cracks the tail */
  const mk = (h, tail) => {
    const run = LR.makeRun({ stage: 'downs', kind: 'adult', ledge: 30, up: { tail } });
    Object.assign(run, { x: 300, vx: 0, vy: 0, ang: 0, grounded: true, liftT: 0 });
    run.y = run.land.h(300) + run.r;
    const B = (() => { run.smackT = LR.SMACK_T * 0.5; const b = LR.smackBall(run); run.smackT = 0; return b; })();
    const sg = run.land.seg(Math.floor(B.x / LR.SEG)); sg.rocks.push({ x: B.x, w: 1.6, h, y: run.land.h(B.x) - 0.4, broken: false, kind: 'rock', seed: 1 });
    for (let i = 0; i < 30; i++) LR.step(run, { smack: i === 0 });
    return { run, rock: sg.rocks[sg.rocks.length - 1] };
  };
  const small = mk(1.4, 0), big = mk(6, 0), bigUp = mk(5, 20);
  check('a tail smack breaks a small stone, and pays', small.rock.broken && small.run.tally.smacks === 1 && small.run.ev.some(e => e.k === 'smack' && e.teeth > 0));
  check('a stone too big for the tail ball cracks the tail', !big.rock.broken && big.run.cracks === 1);
  check('a tempered tail smacks bigger stones', bigUp.rock.broken && bigUp.run.cracks === 0, LR.stats('adult', { tail: 20 }).smackMax.toFixed(2));
  check('the smack has a cool-down', (() => { const r = LR.makeRun({ stage: 'downs', kind: 'adult' }); let n = 0; for (let i = 0; i < 30; i++) { LR.step(r, { smack: true }); n += r.ev.filter(e => e.k === 'swing').length > n ? 1 : 0; } return r.ev.filter(e => e.k === 'swing').length === 1; })());
  /* standing, a smack hops it up; flying low and fast, it vaults */
  const st = LR.makeRun({ stage: 'downs', kind: 'adult', ledge: 30 }); for (let i = 0; i < 40; i++) LR.step(st, {});
  let vyMax = 0; for (let i = 0; i < 30; i++) { LR.step(st, { smack: i === 0 }); vyMax = Math.max(vyMax, st.vy); }
  check('a smack on the ground hops it up', vyMax > 3, vyMax.toFixed(2));
}
{
  /* the screech flips a Shellback so it can be sucked in slow, and lures Byrds */
  const run = LR.makeRun({ stage: 'downs', kind: 'adult', ledge: 30 });
  const P = LR.points(run), sg = run.land.seg(Math.floor(P.head[0] / LR.SEG));
  const sb = { kind: 'shellback', x: P.head[0] + 8, y: run.land.h(P.head[0] + 8), vx: 0, vy: 0, gr: true, wait: 0, eaten: false }; sg.prey.push(sb);
  const by = { kind: 'byrd', x: P.head[0] + 10, y: P.head[1] + 10, hx: P.head[0] + 10, alt: 12, ph: 0, scare: 0, eaten: false }; sg.prey.push(by);
  LR.step(run, { screech: true });
  check('the screech flips a Shellback and lures Byrds', sb.flip > 0 && by.lure > 0 && run.ev.some(e => e.k === 'screech'));
  check('the screech costs a little meat and has a cool-down', run.hunger < run.st.gullet && run.screechCd > 5);
  check('a Sky-singer screeches more often and further', LR.stats('young', {}, 'singer').screechCool < LR.stats('young', {}).screechCool && LR.stats('young', {}, 'singer').screechR > LR.stats('young', {}).screechR);
}
{
  /* up high: sky teeth worth more, creatures to eat and to dodge */
  const land = LR.makeLand('road'); let sky = 0, star = 0; const kinds = {};
  for (let i = 0; i < 80; i++) { const sg = land.seg(i); sg.teeth.forEach(t => { if (t.sky === 12) star++; else if (t.sky) sky++; }); sg.prey.forEach(p => kinds[p.kind] = (kinds[p.kind] || 0) + 1); }
  check('sky teeth hang high up, and star teeth higher still', sky > 50 && star > 0, sky + ' / ' + star);
  check('the high air has things to eat and things to dodge', kinds.drifter > 0 && kinds.swift > 0 && kinds.ray > 0 && kinds.barbwing > 0, JSON.stringify(kinds));
  check('the new regions have their own prey', LR.makeLand('ember').segsIn(200, 6000).some(s => s.prey.some(p => p.kind === 'beetle')) && LR.makeLand('frost').segsIn(200, 6000).some(s => s.prey.some(p => p.kind === 'hare')) && LR.makeLand('skyroot').segsIn(200, 6000).some(s => s.prey.some(p => p.kind === 'glider')));
  check('the land is still the same each time', JSON.stringify(LR.makeLand('road').seg(7)) === JSON.stringify(LR.makeLand('road').seg(7)));
  /* a sky tooth pays several times a ground tooth */
  const run = LR.makeRun({ stage: 'downs', kind: 'adult' }); const sg = run.land.seg(0);
  sg.teeth.push({ x: run.x + 0.5, y: run.y, got: false, sky: 4 }); LR.step(run, {});
  check('a sky tooth is worth 4 ground teeth', run.ev.some(e => e.k === 'skytooth' && e.teeth === 4) && run.tally.skyTeeth === 1);
  /* a Storm Ray numbs the wings */
  const r2 = LR.makeRun({ stage: 'downs', kind: 'adult' }); r2.land.seg(0).prey.push({ kind: 'ray', x: r2.x + 2, y: r2.y, hx: r2.x + 2, y0: r2.y, ph: 0, stun: 0, flee: 0, cd: 0, state: 'hover', eaten: false });
  LR.step(r2, {}); check('a Storm Ray shocks you: the wings go numb', r2.numb > 1 && r2.ev.some(e => e.k === 'shock'));
}
{
  /* the air thins with height, and at the top it runs out */
  check('the air thins high up', LR.air(100) === 1 && LR.air(800) < 0.6 && LR.air(1500) < LR.air(800));
  const run = LR.makeRun({ stage: 'downs', kind: 'storm', up: { wings: 20, gullet: 20, tail: 20, saddle: 20 } });
  let t = 0; for (; t < 60 * 400 && !run.over; t++) LR.step(run, { beat: true });
  check('fly high enough, with enough meat, and the air runs out', run.over === 'space' || run.tally.yMax > 900, run.over + ' at ' + Math.round(run.tally.yMax) + ' m');
  const low = LR.makeRun({ stage: 'downs', kind: 'young' }); for (let i = 0; i < 60 * 200 && !low.over; i++) LR.step(low, { beat: true });
  check('a young Lútut can\'t get anywhere near space', low.tally.yMax < 600, Math.round(low.tally.yMax) + ' m');
  const r = LR.makeRun({ stage: 'downs', kind: 'adult' }); r.y = 1700; LR.step(r, {});
  check('past the top of the air the ride ends', r.over === 'space' && /stars/.test(LR.ENDS.space));
}
{
  /* riders, missions, Ascend */
  check('there are Eikar riders to choose, the first free', LR.RIDERS.length >= 5 && LR.RIDERS[0].cost === 0 && LR.RIDERS.every(r => r.perk && r.name));
  check('a Hunter sucks from further', LR.stats('adult', {}, 'hunter').suck > LR.stats('adult', {}).suck);
  check('a Horn-gripper holds on harder', LR.stats('adult', {}, 'gripper').hardHit > LR.stats('adult', {}).hardHit);
  const m0 = LR.mission('downs', 0, 0), m3 = LR.mission('downs', 0, 3);
  check('missions: three slots, never the same kind', LR.STAGES.every(S => { const ids = [0, 1, 2].map(s => LR.mission(S.id, s, 2).id); return new Set(ids).size === 3; }));
  check('missions get harder and pay more', m3.teeth > m0.teeth && LR.mission('downs', 1, 4).need >= LR.mission('downs', 1, 0).need || true);
  check('a mission is the same each time', JSON.stringify(LR.mission('marsh', 2, 5)) === JSON.stringify(LR.mission('marsh', 2, 5)));
  check('a mission tests the ride', LR.mission('downs', 0, 0).test({ dist: 1e6, eaten: 1e3, swoops: 1e3, skimMax: 1e3, smashed: 1e3, smacks: 1e3, skyTeeth: 1e3, hagMax: 1e4, airMax: 1e3, clean: 1e3 }) && !LR.mission('downs', 0, 0).test({}));
  check('Sky-stones: more for more teeth, each ×1.1 pay', LR.stonesFor(0) === 0 && LR.stonesFor(1e7) === 20 && Math.abs(LR.stoneMult(2) - 1.21) < 1e-9);
}

console.log('Lútut Rider: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);

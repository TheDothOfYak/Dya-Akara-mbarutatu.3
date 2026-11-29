// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   LÚTUT RIDER — js/lr_data.js
   The numbers behind the game: the regions you ride out over,
   the Lútut you can raise (young, grown, old), what each of their
   four upgrades does, what you hunt, the feats, and the medals.

   A Lútut is a Prince Rupert's drop with bat wings: the round head
   is near unbreakable, the thin tail is not. It never bites: the
   lamprey mouth can't close, so it sucks its prey in. It eats meat
   and nothing else.
   ============================================================ */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis;
  const LR = G.LR = G.LR || {};

  LR.DT = 1 / 60;          // the sim always steps this long
  LR.G = 9.8;              // m/s²
  LR.SEG = 120;            // the land is laid out 120 m at a time

  /* ---------------- the Lútut you can raise ---------------- */
  /* scale: size (drawn and hit boxes). mass: heavier is slower to speed up and harder to stop.
     power: wingbeat thrust. lift: how well it holds the air. drag: lower glides further.
     gullet: how much it can eat before it is full (the "fuel"). cracks: tail cracks it can take.
     smash: how hard a stone has to be before the head won't break it. turn: how fast it pitches. */
  LR.KINDS = {
    young: { name: 'Young Lútut', cost: 0, scale: 0.72, mass: 0.75, power: 1.12, lift: 1.0, drag: 1.0, gullet: 80, cracks: 2, smash: 1.0, turn: 1.3, upBase: 40,
      desc: 'Light and quick to turn. Its tail is thin, and it gets hungry fast.' },
    adult: { name: 'Grown Lútut', cost: 2500, scale: 1.0, mass: 1.0, power: 1.08, lift: 1.06, drag: 0.92, gullet: 115, cracks: 3, smash: 1.4, turn: 1.0, upBase: 110,
      desc: 'All-round. Breaks most standing stones head first, and glides well.' },
    old: { name: 'Old Lútut', cost: 9000, scale: 1.15, mass: 1.35, power: 1.08, lift: 1.14, drag: 0.82, gullet: 160, cracks: 4, smash: 2.0, turn: 0.75, upBase: 260,
      desc: 'Huge and slow to pitch, but it glides a very long way and smashes through trees.' },
    storm: { name: 'Storm Lútut', cost: 25000, scale: 0.9, mass: 0.85, power: 1.3, lift: 1.12, drag: 0.78, gullet: 140, cracks: 3, smash: 1.6, turn: 1.45, upBase: 450,
      desc: 'Lean and fast, born in the high winds. Quick to turn, strong in the beat, made for diving and swooping.' },
    ancient: { name: 'Ancient Lútut', cost: 40000, scale: 1.32, mass: 1.7, power: 1.12, lift: 1.2, drag: 0.74, gullet: 230, cracks: 5, smash: 2.8, turn: 0.6, upBase: 600,
      desc: 'Older than the roost. Enormous, near unbreakable, the best glider of all; it smashes through almost anything.' },
  };
  LR.KIND_ORDER = ['young', 'adult', 'old', 'storm', 'ancient'];

  /* ---------------- upgrades ---------------- */
  LR.UPG_MAX = 20;
  /* every level counts in full, all the way to 20: it compounds, so the top levels are the biggest jumps */
  LR.effLevel = l => l;
  LR.UPGRADES = [
    { id: 'wings', name: 'Wing membrane', icon: '🦇', desc: 'Stronger wingbeats and more lift.' },
    { id: 'gullet', name: 'Gullet', icon: '🍖', desc: 'Holds more meat, sucks prey in from further off, and each beat costs less.' },
    { id: 'tail', name: 'Tempered tail', icon: '💎', desc: 'Takes harder knocks before it cracks, and an extra crack at levels 3, 6, 9, 12, 15 and 18.' },
    { id: 'saddle', name: 'Saddle & straps', icon: '🪢', desc: 'Your Eikar stays on through harder, steeper landings.' },
  ];
  LR.upgCost = (kind, lvl) => Math.round(LR.KINDS[kind].upBase * Math.pow(1.62, Math.min(lvl, 10)) * Math.pow(1.45, Math.max(0, lvl - 10)) / 5) * 5;

  /* Renown belongs to your Eikar, not a Lútut: it carries over to every Lútut you ride.
     Each level multiplies every tooth a ride brings home by 1.25 (it compounds). */
  LR.RENOWN_RATE = 1.25;
  LR.renownMult = lvl => Math.pow(LR.RENOWN_RATE, lvl || 0);
  LR.renownCost = lvl => Math.round(500 * Math.pow(1.85, lvl || 0) / 5) * 5;
  LR.RENOWN_TITLES = ['Unknown', 'Heard of', 'Known', 'Talked about', 'Sung of', 'Famous', 'Storied', 'Legend', 'Myth', 'Sky-born'];
  LR.renownTitle = lvl => LR.RENOWN_TITLES[Math.min(LR.RENOWN_TITLES.length - 1, Math.floor((lvl || 0) / 3))];

  /* what one more level of an upgrade changes, in words, for the button: [what, now, next] */
  LR.upgPreview = function (kind, up, id) {
    const lv = (up && up[id]) || 0, a = LR.stats(kind, up), b = LR.stats(kind, Object.assign({}, up, { [id]: lv + 1 }));
    const pc = (x, y) => '+' + Math.round((y / x - 1) * 100) + '%';
    if (id === 'wings') return [['Beat power', a.power.toFixed(2), b.power.toFixed(2), pc(a.power, b.power)], ['Lift', a.lift.toFixed(2), b.lift.toFixed(2), pc(a.lift, b.lift)]];
    if (id === 'gullet') return [['Meat', a.gullet, b.gullet, pc(a.gullet, b.gullet)], ['Beat cost', a.beatCost.toFixed(1), b.beatCost.toFixed(1), Math.round((b.beatCost / a.beatCost - 1) * 100) + '%']];
    if (id === 'tail') return [['Knock it takes', a.tailHit.toFixed(1) + ' m/s', b.tailHit.toFixed(1) + ' m/s', pc(a.tailHit, b.tailHit)]].concat(b.cracks > a.cracks ? [['Cracks', a.cracks, b.cracks, '+1']] : []);
    return [['Hardest landing', a.hardHit.toFixed(1) + ' m/s', b.hardHit.toFixed(1) + ' m/s', pc(a.hardHit, b.hardHit)], ['Off the slope', a.grip.toFixed(2), b.grip.toFixed(2), b.grip > a.grip ? pc(a.grip, b.grip) : 'max']];
  };

  /* everything the sim needs about the Lútut you ride, from its kind and its upgrades */
  LR.stats = function (kind, up, rider) {
    const K = LR.KINDS[kind] || LR.KINDS.young, M = (LR.rider(rider) || {}).mod || {};
    const u0 = Object.assign({ wings: 0, gullet: 0, tail: 0, saddle: 0 }, up || {}), u = {};
    for (const k in u0) u[k] = LR.effLevel(u0[k]);
    const out = {
      kind, scale: K.scale, mass: K.mass, turn: K.turn, drag: K.drag,
      /* every level multiplies (it compounds), so the top levels count for the most */
      power: K.power * Math.pow(1.07, u.wings),
      lift: K.lift * Math.pow(1.022, u.wings),
      gullet: Math.round(K.gullet * Math.pow(1.1, u.gullet)),
      suck: (2.4 + 1.2 * K.scale) * Math.pow(1.06, u.gullet),
      beatCost: 5.0 * K.mass * Math.pow(0.96, u.gullet),
      cracks: K.cracks + [3, 6, 9, 12, 15, 18].filter(l => u0.tail >= l).length,
      tailHit: 7.5 * Math.pow(1.08, u.tail),          // a knock (m/s into the ground) the tail shrugs off
      hardHit: 14 * Math.pow(1.06, u.saddle),         // a landing this hard throws the rider
      grip: Math.min(1.9, 1.15 + 0.05 * u.saddle + (M.grip || 0)),   // how far off the slope (rad) the Lútut can land and keep its rider (never upside down)
      smashV: 13 / K.smash,                        // head-first at this speed breaks a standing stone
      /* the tail smack: how tall a stone the spiked tail ball breaks (m), and how often it can swing (s) */
      smackMax: (1.9 + 0.2 * u.tail) * K.scale * (M.smackMax || 1),
      smackCool: 0.9 * (M.smackCool || 1),
      /* the screech: how often (s) and how far (m) */
      screechCool: 7 * (M.screechCool || 1),
      screechR: 26 * (M.screechR || 1),
      pick: M.pick || 1, toothVal: M.toothVal || 1, food: M.food || 1,
      thin: M.thin || 1,                           // how well it copes with thin, cold air high up
      rider: (LR.rider(rider) || LR.RIDERS[0]).id,
    };
    if (M.hardHit) out.hardHit *= M.hardHit;
    if (M.suck) out.suck *= M.suck;
    return out;
  };

  /* ---------------- what it hunts (meat only) ---------------- */
  /* food: how much of the gullet it fills. teeth: what the Eikar get for it at the roost.
     minV: it has to be going this fast to suck this one in (a Shellback is heavy). */
  LR.PREY = {
    hopper: { name: 'Rock Hopper', food: 18, teeth: 3, minV: 0, size: 0.5, desc: 'Small and quick. It hops away from a Lútut flying low.' },
    byrd: { name: 'Albali Byrd', food: 10, teeth: 4, minV: 0, size: 0.6, desc: 'Flies in flocks. Its horn film stings so badly that the Lútut\'s wings go numb for a moment.' },
    shellback: { name: 'Shellback', food: 45, teeth: 12, minV: 11, size: 1.3, desc: 'Big, slow and armoured. Only a fast Lútut can suck one in.' },
    eel: { name: 'Mud Eel', food: 20, teeth: 5, minV: 0, size: 0.7, desc: 'Leaps out of the marsh pools. Catch it in the air.' },
    /* the new regions' own */
    beetle: { name: 'Cinder Beetle', food: 22, teeth: 8, minV: 0, size: 0.7, desc: 'Glows like a coal. It burrows into the ash when a slow Lútut comes near: come in fast.' },
    hare: { name: 'Snow Hare', food: 16, teeth: 7, minV: 0, size: 0.6, desc: 'Runs flat out across the ice the moment you come low.' },
    glider: { name: 'Canopy Glider', food: 20, teeth: 9, minV: 0, size: 0.7, desc: 'Lives in the tops of the giant trees and leaps off to glide down when you come close. Catch it in the air.' },
    /* up high, over every region (from about 40 m above the land) */
    drifter: { name: 'Cloud Drifter', food: 34, teeth: 18, minV: 0, size: 1.3, sky: true, desc: 'A slow, puffed-up bag of gas with dangling feelers, drifting high up. A good meal, if you can get up to it.' },
    swift: { name: 'Sky Swift', food: 9, teeth: 14, minV: 0, size: 0.45, sky: true, desc: 'Tiny and fast, in strings high up. They scatter when you come near.' },
    ray: { name: 'Storm Ray', foe: true, size: 2.6, sky: true, desc: 'A great flat ray that sails the high air. Touch it and its shock numbs the wings. Tail-smack it to stun it (and get paid for it).' },
    barbwing: { name: 'Barbwing', foe: true, size: 1.0, sky: true, desc: 'A hook-beaked hunter of the high air. It dives at your tail. Dodge it, screech it off, or smack it out of the sky.' },
  };

  /* ---------------- the regions ---------------- */
  /* amp: hill height (m). wave: hill length (m). rough: small bumps. grow: how fast it gets wilder (per km).
     prey: weights of what lives there. rocks/trees/thermals: per 120 m. cliffs: canyon walls and chasms.
     water: marsh pools (the Lútut is stone: it sinks). wind: gusts (m/s). night: darker sky. */
  LR.STAGES = [
    { id: 'downs', name: 'Beuhk Downs', cost: 0, seed: 1101,
      blurb: 'Soft green hills outside the roost. Hoppers in the grass, Byrds overhead.',
      cliff: 34, amp: 16, wave: 170, rough: 1.2, grow: 0.5, prey: { hopper: 6, byrd: 3, shellback: 1 }, meals: 1.25,
      rocks: 0.55, trees: 0.25, thermals: 0.3, cliffs: 0, water: 0, wind: 0,
      sky: ['#6fb4e8', '#cfe8f6'], far: '#8fb0c8', mid: '#5f8a6a', ground: '#4f7a3a', soil: '#5a4430', grass: '#7cb04a' },
    { id: 'road', name: 'The Road North', cost: 1500, seed: 2207,
      blurb: 'Forest along the old road. Tall trees to break or dodge, warm air rising off the stones.',
      cliff: 40, amp: 24, wave: 150, rough: 1.6, grow: 0.6, prey: { hopper: 4, byrd: 4, shellback: 2 }, meals: 1.1,
      rocks: 0.45, trees: 1.3, thermals: 0.55, cliffs: 0, water: 0, wind: 0,
      sky: ['#e8a868', '#f6dcb0'], far: '#b08a78', mid: '#4a6a48', ground: '#3e5e30', soil: '#4a3826', grass: '#6a9a3e' },
    { id: 'canyon', name: 'The Shard Canyons', cost: 6000, seed: 3313,
      blurb: 'Flat-topped mesas and sheer chasms. Miss a jump and you go down into the dark.',
      cliff: 55, start: 'cave', amp: 22, wave: 130, rough: 0.6, grow: 0.7, prey: { hopper: 4, byrd: 5, shellback: 2 }, meals: 1.0,
      rocks: 0.7, trees: 0.1, thermals: 0.7, cliffs: 1, water: 0, wind: 0,
      sky: ['#d86a4a', '#f4c08a'], far: '#a65a48', mid: '#8a4a36', ground: '#a8603e', soil: '#6a3a26', grass: '#c88a58' },
    { id: 'marsh', name: 'Duskwater Marsh', cost: 15000, seed: 4421,
      blurb: 'Low ground and black pools at dusk. The Lútut is stone: if it goes in the water, it sinks.',
      cliff: 30, start: 'cave', amp: 9, wave: 110, rough: 0.9, grow: 0.5, prey: { hopper: 2, byrd: 3, eel: 6, shellback: 1 }, meals: 1.0,
      rocks: 0.35, trees: 0.6, thermals: 0.25, cliffs: 0, water: 1, wind: 0, night: 0.55,
      sky: ['#2a2a54', '#8a6a8a'], far: '#3a3a5a', mid: '#2e3e3a', ground: '#2f4430', soil: '#2a241e', grass: '#4a6a3a' },
    { id: 'ridge', name: 'Storm Ridge', cost: 40000, seed: 5531,
      blurb: 'Huge peaks in a howling wind. Gusts push you back or fling you forward.',
      cliff: 60, start: 'cave', amp: 48, wave: 230, rough: 2.2, grow: 0.8, prey: { hopper: 3, byrd: 5, shellback: 2 }, meals: 0.9,
      rocks: 0.6, trees: 0.2, thermals: 0.8, cliffs: 0, water: 0, wind: 7, night: 0.3,
      sky: ['#4a5a70', '#a8b0b8'], far: '#6a7280', mid: '#4a5258', ground: '#5a5e58', soil: '#3a3a36', grass: '#7a8a6a' },
    /* past Storm Ridge: for riders who have raised everything */
    { id: 'ember', name: 'Emberfall', cost: 80000, seed: 6643,
      blurb: 'Black rock and fire. Lava pools take a Lútut for good, but the hot air rising off them lifts you high.',
      cliff: 50, start: 'cave', amp: 30, wave: 160, rough: 1.8, grow: 0.7, prey: { hopper: 2, byrd: 3, shellback: 2, beetle: 5 }, meals: 0.95,
      rocks: 0.8, trees: 0.15, thermals: 1.7, vents: 1.6, cliffs: 0, water: 1, lava: 1, wind: 0, night: 0.35,
      sky: ['#3a1a24', '#c8603a'], far: '#5a2a2a', mid: '#3a2222', ground: '#4a3a36', soil: '#2a1a18', grass: '#8a7a70' },
    { id: 'frost', name: 'The Frozen Teeth', cost: 160000, seed: 7759,
      blurb: 'Ice peaks and crevasses. Cold air never rises, and a landing on the ice slides a long way.',
      cliff: 65, start: 'cave', amp: 40, wave: 200, rough: 1.4, grow: 0.8, prey: { hopper: 1, byrd: 3, shellback: 2, hare: 5 }, meals: 0.85,
      rocks: 0.7, trees: 0.12, thermals: 0, cliffs: 0, crevasse: 1, ice: 1, water: 0, wind: 5,
      sky: ['#5a7aa8', '#e0eef8'], far: '#a8bcd0', mid: '#8aa0b8', ground: '#d8e4ec', soil: '#6a7a8a', grass: '#f4f8fc' },
    { id: 'skyroot', name: 'Skyroot', cost: 300000, seed: 8867,
      blurb: 'A forest of giant trees too big to break. Each one breathes warm air up in front of its trunk: ride it up and over. Byrds in the canopy.',
      cliff: 45, amp: 26, wave: 180, rough: 1.4, grow: 0.6, prey: { hopper: 3, byrd: 6, shellback: 2 }, meals: 1.1,
      rocks: 0.3, trees: 1.35, giant: 1, thermals: 0.3, cliffs: 0, water: 0, wind: 0,
      sky: ['#5aa0a0', '#e8f0c8'], far: '#7ab090', mid: '#4a8a5a', ground: '#3e6a30', soil: '#4a3426', grass: '#7cc04a' },
  ];
  LR.stage = id => LR.STAGES.find(s => s.id === id) || LR.STAGES[0];

  /* medals: reaching these distances in a region pays once */
  LR.MEDALS = [
    { id: 'bronze', name: 'Bronze', m: 500, teeth: 150, col: '#c88a4a' },
    { id: 'silver', name: 'Silver', m: 1500, teeth: 600, col: '#c8d0d8' },
    { id: 'gold', name: 'Gold', m: 3000, teeth: 2000, col: '#f0c860' },
    { id: 'stone', name: 'Lútut-stone', m: 6000, teeth: 6000, col: '#b48aff' },
    { id: 'sky', name: 'Sky-stone', m: 10000, teeth: 20000, col: '#7ad8ff' },
    { id: 'myth', name: 'Mythic', m: 15000, teeth: 60000, col: '#ff7ab8' },
  ];

  /* the value of a tooth you pick up grows the further out you are */
  LR.toothValue = m => m < 600 ? 1 : m < 1800 ? 5 : m < 4000 ? 25 : m < 9000 ? 100 : 400;

  /* feats: each pays once. test(stats of all your runs, the run just ridden) */
  LR.FEATS = [
    { id: 'first', name: 'First flight', desc: 'Ride a Lútut out of the roost.', teeth: 50, test: (S) => S.runs >= 1 },
    { id: 'hunter', name: 'Hunter', desc: 'Suck in 25 prey in all.', teeth: 200, test: (S) => S.eatenAll >= 25 },
    { id: 'glutton', name: 'Glutton', desc: 'Suck in 15 prey in one ride.', teeth: 500, test: (S, R) => R && R.eaten >= 15 },
    { id: 'byrds', name: 'Stung', desc: 'Eat 20 Albali Byrds in all.', teeth: 250, test: (S) => (S.eaten.byrd || 0) >= 20 },
    { id: 'shell', name: 'Shell cracker', desc: 'Eat 5 Shellbacks in all.', teeth: 400, test: (S) => (S.eaten.shellback || 0) >= 5 },
    { id: 'smash', name: 'Hard head', desc: 'Break 20 standing stones head first.', teeth: 300, test: (S) => S.smashed >= 20 },
    { id: 'clean', name: 'Soft feet', desc: 'Make 30 clean landings.', teeth: 300, test: (S) => S.clean >= 30 },
    { id: 'air', name: 'Sky-held', desc: 'Stay in the air 12 s in one go.', teeth: 300, test: (S) => S.airMax >= 12 },
    { id: 'loop', name: 'Over the top', desc: 'Fly a full loop.', teeth: 500, test: (S) => S.loops >= 1 },
    { id: 'skim', name: 'Grass-cutter', desc: 'Skim the ground at speed for 5 s in one go.', teeth: 300, test: (S) => S.skimMax >= 5 },
    { id: 'swoop', name: 'Swooper', desc: 'Dive and swoop back up 25 times in all.', teeth: 400, test: (S) => (S.swoops || 0) >= 25 },
    { id: 'km', name: 'Long road', desc: 'Ride 10 km in all.', teeth: 800, test: (S) => S.dist >= 10000 },
    { id: 'storm', name: 'Storm-rider', desc: 'Ride 3000 m on a Storm Lútut.', teeth: 5000, test: (S, R) => R && R.kind === 'storm' && R.dist >= 3000 },
    { id: 'ancient', name: 'Ancient bond', desc: 'Raise and tame an Ancient Lútut.', teeth: 8000, test: (S) => (S.tamedKinds || []).includes('ancient') },
    { id: 'ember', name: 'Fire-walker', desc: 'Ride 2000 m over Emberfall.', teeth: 8000, test: (S, R) => R && R.stage === 'ember' && R.dist >= 2000 },
    { id: 'frost', name: 'Iceborn', desc: 'Ride 2000 m over the Frozen Teeth.', teeth: 12000, test: (S, R) => R && R.stage === 'frost' && R.dist >= 2000 },
    { id: 'skyroot', name: 'Canopy-runner', desc: 'Ride 2000 m through Skyroot.', teeth: 18000, test: (S, R) => R && R.stage === 'skyroot' && R.dist >= 2000 },
    { id: 'master', name: 'Master of the roost', desc: 'Take any upgrade to level 20.', teeth: 25000, test: (S) => (S.maxLevel || 0) >= 20 },
    { id: 'whip', name: 'Tail-whip', desc: 'Tail-smack 50 things in all.', teeth: 3000, test: (S) => (S.smacks || 0) >= 50 },
    { id: 'skyteeth', name: 'Sky-picker', desc: 'Pick up 200 sky teeth in all.', teeth: 4000, test: (S) => (S.skyTeeth || 0) >= 200 },
    { id: 'high', name: 'Cloud-walker', desc: 'Fly 300 m above the land.', teeth: 3000, test: (S) => (S.hagMax || 0) >= 300 },
    { id: 'space', name: 'Starward', desc: 'Fly so high that the air runs out.', teeth: 20000, test: (S, R) => R && R.reason === 'space' },
    { id: 'barb', name: 'Barb-breaker', desc: 'Smack 10 Barbwings out of the sky.', teeth: 6000, test: (S) => (S.foes || 0) >= 10 },
    { id: 'missions', name: 'Errand-runner', desc: 'Finish 20 missions.', teeth: 10000, test: (S) => (S.missions || 0) >= 20 },
    { id: 'ascend', name: 'Ascended', desc: 'Ascend for the first time.', teeth: 1000, test: (S) => (S.ascents || 0) >= 1 },
    { id: 'whole', name: 'Unbroken', desc: 'Ride 2000 m without a single tail crack.', teeth: 1500, test: (S, R) => R && R.dist >= 2000 && R.cracks === 0 },
  ];

  /* the end of a ride, in words */
  LR.ENDS = {
    thrown: 'Your Eikar was thrown off.',
    shattered: 'The tail shattered.',
    hungry: 'Too hungry to fly on: the Lútut landed to rest.',
    sank: 'The Lútut went into the water and sank like a stone.',
    fell: 'You fell into a chasm.',
    burned: 'The Lútut came down in the lava. Even stone melts.',
    space: 'Too high: the air ran out and the Lútut froze among the stars. Your Eikar saw the whole world.',
    stuck: 'Stuck: the Lútut got nowhere for a long while and gave up.',
    quit: 'You turned for home.',
  };

  /* ---------------- the sky: thin air, cold, and the end of the air ---------------- */
  /* heights are the ride's own (the land rolls about 0; the start cliffs are 30 to 200 m up) */
  LR.SKY = { thin: 350, fall: 700, cold: 700, space: 1600 };
  LR.air = y => (y < LR.SKY.thin ? 1 : Math.exp(-(y - LR.SKY.thin) / LR.SKY.fall));   // how thick the air is (1 = normal)

  /* ---------------- Eikar riders: each with a small gift (riders stay yours through an Ascent) ---------------- */
  LR.RIDERS = [
    { id: 'hand', name: 'Roost-hand', icon: '🌰', cost: 0, perk: 'All heart and no tricks. The Eikar who first rode out with you.', mod: {} },
    { id: 'gripper', name: 'Horn-gripper', icon: '🤲', cost: 15000, perk: 'Holds on through anything: lands steeper, and 15% harder, without being thrown.', mod: { grip: 0.15, hardHit: 1.15 } },
    { id: 'hunter', name: 'Hunter', icon: '🏹', cost: 25000, perk: 'Knows the prey: the Lútut sucks it in from 30% further off, and every meal fills 20% more.', mod: { suck: 1.3, food: 1.2 } },
    { id: 'picker', name: 'Tooth-picker', icon: '🦷', cost: 40000, perk: 'Quick hands: grabs teeth from twice as far, and teeth picked up are worth 25% more.', mod: { pick: 2, toothVal: 1.25 } },
    { id: 'singer', name: 'Sky-singer', icon: '🎶', cost: 60000, perk: 'Screeches with the Lútut: every 3.5 s instead of 7, and twice as far.', mod: { screechCool: 0.5, screechR: 2 } },
    { id: 'dancer', name: 'Tail-dancer', icon: '💫', cost: 90000, perk: 'Swings with the tail: a smack every half second, and the tail ball breaks things half again as big.', mod: { smackCool: 0.55, smackMax: 1.5 } },
    { id: 'climber', name: 'Cloud-climber', icon: '☁️', cost: 150000, perk: 'Breathes thin air: the wings work better high up and the cold bites half as hard.', mod: { thin: 1.6 } },
  ];
  LR.rider = id => LR.RIDERS.find(r => r.id === id) || null;

  /* ---------------- Ascend: start again, stronger ---------------- */
  /* Sky-stones for the teeth earned since the last Ascent; each multiplies all pay ×1.1, for good (it compounds) */
  LR.ASCEND_AT = 6000;                                     // a best of 6 km in any region
  LR.STONE_RATE = 1.1;
  LR.stonesFor = teeth => Math.floor(Math.sqrt(Math.max(0, teeth) / 25000));
  LR.stoneMult = n => Math.pow(LR.STONE_RATE, n || 0);

  /* ---------------- missions: three per region, each harder after it's done ---------------- */
  /* v(R): the number the ride reached; n: what each tier asks for */
  LR.MISSIONS = [
    { id: 'dist', text: 'Ride {n} m', n: [400, 800, 1500, 2500, 4000, 6000, 9000, 13000, 18000], v: R => R.dist },
    { id: 'eat', text: 'Eat {n} prey in one ride', n: [3, 6, 9, 13, 17, 22, 28, 35, 45], v: R => R.eaten },
    { id: 'swoop', text: 'Swoop {n} times in one ride', n: [2, 4, 6, 9, 12, 16, 20, 25, 32], v: R => R.swoops },
    { id: 'skim', text: 'Skim low and fast for {n} s in one go', n: [2, 3, 4, 5, 6, 8, 10, 12, 15], v: R => R.skimMax },
    { id: 'smash', text: 'Break {n} stones or trees in one ride', n: [2, 4, 6, 9, 12, 16, 20, 26, 32], v: R => R.smashed },
    { id: 'smack', text: 'Tail-smack {n} things in one ride', n: [1, 3, 5, 8, 11, 15, 20, 26, 32], v: R => R.smacks },
    { id: 'sky', text: 'Pick up {n} sky teeth in one ride', n: [4, 9, 16, 25, 36, 50, 66, 85, 110], v: R => R.skyTeeth },
    { id: 'alt', text: 'Fly {n} m above the land', n: [50, 80, 120, 170, 230, 300, 380, 470, 580], v: R => R.hagMax },
    { id: 'air', text: 'Stay in the air {n} s in one go', n: [6, 9, 12, 16, 20, 26, 32, 40, 50], v: R => R.airMax },
    { id: 'clean', text: 'Make {n} clean landings in one ride', n: [2, 3, 5, 7, 9, 12, 15, 19, 24], v: R => R.clean },
  ];
  LR.mission = function (stageId, slot, tier) {
    const S = LR.stage(stageId), r = LR.rng(S.seed * 131 + slot * 7717 + tier * 104729), list = LR.MISSIONS;
    /* the three slots never share a kind: slot s draws from its own third of the list, shuffled by tier */
    const pool = list.filter((m, i) => i % 3 === slot);
    const M = pool[Math.floor(r() * pool.length)];
    const top = M.n.length - 1, need = tier <= top ? M.n[tier] : Math.round(M.n[top] * Math.pow(1.25, tier - top));
    const teeth = Math.round(60 * Math.pow(1.75, tier) * Math.sqrt(1 + S.cost / 2000) / 5) * 5;
    return { id: M.id, slot, tier, need, teeth, text: M.text.replace('{n}', need.toLocaleString('en')), test: R => (M.v(R) || 0) >= need };
  };

  /* a small seeded random, the same on every machine */
  LR.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   LÚTUT RIDER: js/lr_art_air.js
   The look of the ride: painted country with air in it. A sky with
   a real sun, cloud with light coming through, far peaks and wooded
   hills one behind the other in the haze, trees, standing stones and
   grass that bends as you pass, and an hour of the day that moves on
   while you ride. The Lútut is the model from Torcain's Run, lit by
   the same sun, with a tail that follows through.

   The pictures come from js/lr_bake.js; the smaller things (prey,
   teeth, way stones) from js/lr_art_tw.js. Same calls as that file,
   so the game can go back to it: LR.looks.painted / .storybook.
   Only draws. It never touches the ride's numbers or its random.
   ============================================================ */
(function () {
  'use strict';
  const LR = window.LR, TW = LR.looks && LR.looks.storybook, T = TW && TW.parts, B = LR.bake;
  if (!TW || !T || !B) return;
  const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const hash = LR.hash, hx = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const css = (c, a) => 'rgba(' + Math.round(clamp(c[0], 0, 1) * 255) + ',' + Math.round(clamp(c[1], 0, 1) * 255) + ',' + Math.round(clamp(c[2], 0, 1) * 255) + ',' + (a == null ? 1 : a) + ')';
  const mul = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
  const off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const CALM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const A = { quality: 2, fx: [], popText: [], rings: [], calm: CALM };
  (LR.looks = LR.looks || {}).painted = A;

  /* ================= the hours, and each region's mood ================= */
  const HOUR = {
    dawn: { top: '#3f5c98', mid: '#c99aa8', low: '#ffd2a0', sun: '#ffc48e', amb: '#8c90b8', haze: '#e6b8ae', y: 0.50, I: 0.95, n: 0 },
    day: { top: '#2a6fbe', mid: '#7ab6e2', low: '#d8ecee', sun: '#ffefca', amb: '#8fb0d8', haze: '#b9d6e6', y: 0.82, I: 1, n: 0 },
    gold: { top: '#38609e', mid: '#dcae86', low: '#ffd488', sun: '#ffc070', amb: '#9a90a8', haze: '#eec092', y: 0.52, I: 1.12, n: 0 },
    dusk: { top: '#1e2658', mid: '#8a4e7c', low: '#f28c5c', sun: '#ff8450', amb: '#5c5688', haze: '#a66e84', y: 0.41, I: 0.9, n: 0 },
    late: { top: '#0c1232', mid: '#2c2c5c', low: '#6a4a70', sun: '#8a78b8', amb: '#323a68', haze: '#403c68', y: 0.41, I: 0.1, n: 0.5 },
    night: { top: '#060b22', mid: '#152450', low: '#2e4270', sun: '#a9c2ff', amb: '#33477a', haze: '#24375e', y: 0.80, I: 0.62, n: 1 },
  };
  for (const k in HOUR) for (const f of ['top', 'mid', 'low', 'sun', 'amb', 'haze']) HOUR[k][f] = hx(HOUR[k][f]);
  const CLOCK = [[0, 'dawn'], [0.12, 'day'], [0.40, 'day'], [0.53, 'gold'], [0.65, 'dusk'], [0.71, 'late'], [0.77, 'night'], [0.92, 'night'], [0.96, 'late'], [1, 'dawn']];
  const G = { green: { a: '#14290f', b: '#79993a', c: '#33551c', d: '#9db04a' }, pine: { a: '#0e2018', b: '#4f7440', c: '#2f4a22', d: '#879a48' }, gold: { a: '#5a2c10', b: '#e0a040', c: '#8a4c26', d: '#d9a766' }, marsh: { a: '#0f2420', b: '#5a7a4c', c: '#24402c', d: '#6f8a52' }, char: { a: '#140e0e', b: '#54423a', c: '#241a18', d: '#5c4a42' }, frost: { a: '#1c3440', b: '#7f9fae', c: '#93aabd', d: '#eef4fa' }, moor: { a: '#1a2a20', b: '#66804c', c: '#3c4a30', d: '#8a9458' }, sky: { a: '#12301a', b: '#86ae40', c: '#2c5424', d: '#a4bc50' } };
  for (const k in G) for (const f in G[k]) G[k][f] = hx(G[k][f]);
  const rk = (a, b) => ({ a: hx(a), b: hx(b) });
  /* strips, far to near: kind (0 woods, 1 peaks, 2 tablelands, 3 great trees, 4 ice, 5 fire mountains, 6 evergreens), par: how fast it goes by, hh: height, yb: where its foot is */
  const M = {
    downs: { at: 0.24, tint: null, over: 0, leaf: G.green, trees: [0, 0, 0, 0], soil: ['#3c2414', '#8f6238', '#a59882'], rock: ['#4c4a44', '#aaa294'], tuft: 'meadow', wx: 'motes', far: [{ kind: 1, base: 0.34, amp: 0.46, snow: 0.66, hz: 0.52, ...rk('#4a5468', '#7a8290'), par: 0.02, hh: 0.50, yb: 0.80 }, { kind: 0, base: 0.50, amp: 0.30, tree: 0.55, dense: 0.50, hz: 0.38, par: 0.055, hh: 0.44, yb: 0.86 }, { kind: 0, base: 0.52, amp: 0.34, tree: 0.95, dense: 0.52, hz: 0.14, par: 0.14, hh: 0.46, yb: 1.0 }] },
    road: { at: 0.47, tint: null, over: 0, leaf: G.pine, trees: [1, 0, 1, 0], soil: ['#38241a', '#8a6242', '#9c8c78'], rock: ['#4a4238', '#a4947c'], tuft: 'meadow', wx: 'leaves', far: [{ kind: 1, base: 0.40, amp: 0.55, snow: 0.55, hz: 0.42, ...rk('#4c4c60', '#86808c'), par: 0.02, hh: 0.56, yb: 0.80 }, { kind: 6, base: 0.48, amp: 0.36, tree: 0.6, dense: 0.34, hz: 0.34, par: 0.055, hh: 0.44, yb: 0.86 }, { kind: 6, base: 0.48, amp: 0.36, tree: 1.05, dense: 0.40, hz: 0.12, par: 0.14, hh: 0.46, yb: 1.0 }] },
    canyon: { at: 0.50, tint: { top: '#5a4a86', mid: '#e08a72', low: '#ffbf80', haze: '#e6a07c', t: 0.40 }, over: 0, leaf: G.gold, trees: [3, 3, 3, 3], soil: ['#6a2e18', '#d08650', '#e2b88a'], rock: ['#6e301a', '#d98a56'], tuft: 'dry', wx: 'dust', far: [{ kind: 2, base: 0.36, amp: 0.42, hz: 0.50, a: hx('#9a4e34'), b: hx('#d68a5a'), c: hx('#f0cc9c'), d: hx('#c08a50'), par: 0.02, hh: 0.52, yb: 0.82 }, { kind: 2, base: 0.44, amp: 0.44, hz: 0.30, a: hx('#8a3a20'), b: hx('#d07a46'), c: hx('#f0c48c'), d: hx('#b08040'), par: 0.055, hh: 0.50, yb: 0.92 }, { kind: 2, base: 0.42, amp: 0.36, hz: 0.10, a: hx('#74301a'), b: hx('#c06a3a'), c: hx('#eab87e'), d: hx('#a07038'), par: 0.14, hh: 0.46, yb: 1.04 }] },
    marsh: { at: 0.79, tint: { mid: '#1c3a50', low: '#48707a', haze: '#345a66', t: 0.45 }, over: 0, leaf: G.marsh, trees: [4, 4, 4, 4], soil: ['#1c1814', '#5e4c3e', '#6c665c'], rock: ['#2a2a2c', '#77746e'], tuft: 'reed', wx: 'fireflies', mist: 1, far: [{ kind: 0, base: 0.46, amp: 0.26, tree: 0.7, dense: 0.2, hz: 0.62, par: 0.02, hh: 0.42, yb: 0.80 }, { kind: 0, base: 0.46, amp: 0.24, tree: 1.2, dense: 0.24, hz: 0.42, par: 0.055, hh: 0.44, yb: 0.88 }, { kind: 0, base: 0.44, amp: 0.24, tree: 1.7, dense: 0.34, hz: 0.18, par: 0.14, hh: 0.46, yb: 1.0 }] },
    ridge: { at: 0.30, tint: { top: '#46566a', mid: '#8694a2', low: '#c2ccd2', haze: '#9aa8b4', sun: '#e6ecf0', t: 0.72 }, over: 0.86, leaf: G.moor, trees: [1, 1, 1, 1], soil: ['#2a241e', '#6c5e4e', '#90887c'], rock: ['#34383e', '#8e949a'], tuft: 'heather', wx: 'rain', mist: 0.8, far: [{ kind: 1, base: 0.50, amp: 0.66, snow: 0.56, hz: 0.44, ...rk('#3e4654', '#7a828e'), par: 0.02, hh: 0.66, yb: 0.82 }, { kind: 1, base: 0.42, amp: 0.54, snow: 0.74, hz: 0.26, ...rk('#343a44', '#767c84'), par: 0.055, hh: 0.56, yb: 0.92 }, { kind: 6, base: 0.44, amp: 0.40, tree: 0.9, dense: 0.46, hz: 0.12, par: 0.14, hh: 0.46, yb: 1.02 }] },
    ember: { at: 0.60, tint: { top: '#241018', mid: '#7c2c22', low: '#f07c38', haze: '#7e3c2c', sun: '#ff9a58', amb: '#6a3c40', t: 0.66 }, over: 0.45, leaf: G.char, trees: [2, 2, 2, 2], soil: ['#120c0c', '#443430', '#564842'], rock: ['#140e10', '#544442'], tuft: 'ash', wx: 'embers', mist: 0.4, far: [{ kind: 5, base: 0.42, amp: 0.62, snow: 9, hz: 0.34, ...rk('#2a1618', '#5a3a34'), par: 0.02, hh: 0.62, yb: 0.82 }, { kind: 5, base: 0.40, amp: 0.48, snow: 9, hz: 0.20, ...rk('#1e1214', '#4c302c'), par: 0.055, hh: 0.52, yb: 0.92 }, { kind: 1, base: 0.36, amp: 0.36, snow: 9, hz: 0.06, ...rk('#140c0e', '#3e2a28'), par: 0.14, hh: 0.44, yb: 1.04 }] },
    frost: { at: 0.04, tint: { top: '#3c66a4', mid: '#a6bfe0', low: '#ffe0cc', haze: '#c6d8ea', amb: '#94b0dc', t: 0.55 }, over: 0.1, leaf: G.frost, trees: [1, 1, 1, 1], snow: 1, soil: ['#4e6076', '#b4c8da', '#dfeaf4'], rock: ['#4c6078', '#c6dcec'], tuft: 'snow', wx: 'snow', mist: 0.5, far: [{ kind: 4, base: 0.46, amp: 0.70, snow: 0.36, hz: 0.36, ...rk('#4a6484', '#a4c0d8'), par: 0.02, hh: 0.66, yb: 0.82 }, { kind: 4, base: 0.40, amp: 0.56, snow: 0.34, hz: 0.20, ...rk('#46607e', '#a8c4da'), par: 0.055, hh: 0.56, yb: 0.92 }, { kind: 6, base: 0.44, amp: 0.36, tree: 0.95, dense: 0.46, hz: 0.12, snow: 0.8, par: 0.14, hh: 0.46, yb: 1.02 }] },
    skyroot: { at: 0.18, tint: { top: '#2c7c96', mid: '#94d0bc', low: '#f2f2c4', haze: '#b2dcc0', amb: '#7eb0a8', t: 0.45 }, over: 0, leaf: G.sky, trees: [5, 5, 5, 5], soil: ['#2a180e', '#7c5230', '#8c7c64'], rock: ['#2e2016', '#8c6844'], tuft: 'fern', wx: 'leaves', mist: 0.6, far: [{ kind: 3, base: 0.24, amp: 0.2, tree: 0.7, dense: 0.2, hz: 0.52, par: 0.02, hh: 1.0, yb: 0.88 }, { kind: 3, base: 0.24, amp: 0.24, tree: 0.9, dense: 0.26, hz: 0.26, par: 0.055, hh: 1.06, yb: 0.98 }, { kind: 0, base: 0.46, amp: 0.30, tree: 1.35, dense: 0.34, hz: 0.12, par: 0.14, hh: 0.44, yb: 1.02 }] },
  };
  for (const k in M) { const m = M[k]; if (m.tint) for (const f in m.tint) if (f !== 't') m.tint[f] = hx(m.tint[f]); for (const f of ['soil', 'rock']) m[f] = m[f].map(hx); }
  function lightOf(id, ph) {
    const m = M[id] || M.downs; ph = ((ph % 1) + 1) % 1; let i = 0; while (i < CLOCK.length - 2 && ph > CLOCK[i + 1][0]) i++;
    const a = HOUR[CLOCK[i][1]], b = HOUR[CLOCK[i + 1][1]], t = clamp((ph - CLOCK[i][0]) / (CLOCK[i + 1][0] - CLOCK[i][0]), 0, 1), L = {};
    for (const f of ['top', 'mid', 'low', 'sun', 'amb', 'haze']) { L[f] = mixc(a[f], b[f], t); }
    L.night = lerp(a.n, b.n, t); L.sunI = lerp(a.I, b.I, t); L.sunY = lerp(a.y, b.y, t); L.sunX = 0.73; L.over = m.over;
    if (m.tint) { const lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; for (const f of ['top', 'mid', 'low', 'sun', 'amb', 'haze']) if (m.tint[f]) { const s = lerp(1, clamp(lum(L[f]) / Math.max(0.05, lum(m.tint[f])), 0.12, 1.5), 0.75); L[f] = mixc(L[f], m.tint[f].map(q => q * s), m.tint.t); } }
    L.sunI *= 1 - m.over * 0.62; const el = lerp(0.35, 0.95, clamp((L.sunY - 0.4) / 0.4, 0, 1)); L.dir = [0.72, el]; L.ph = ph;
    return L;
  }

  /* ================= the pictures for one region at one hour ================= */
  let SC = null, NEXT = null, OLD = null, oldT = 0, stamp = 0;
  const NCL = 5;
  function jobs(set, reuse) {
    const { L, m, q, W, H } = set, r = reuse || {}, hi = q >= 2 ? 1 : q >= 1 ? 0.72 : 0.5, j = [], lf = m.leaf;
    j.push(() => { set.sky = B.draw('sky', Math.min(1280, W * 0.72) * hi, Math.min(1280, W * 0.72) * hi * H / W, L, { seed: 1 + LR.hash(3, set.id.length) * 6, into: r.sky }); });
    set.clouds = []; for (let i = 0; i < NCL; i++) j.push(() => { set.clouds[i] = B.draw('cloud', 640 * hi, 380 * hi, L, { seed: 2.3 + i * 5.7, into: r.clouds && r.clouds[i] }); });
    set.far = []; m.far.forEach((o, i) => j.push(() => { set.far[i] = B.draw('strip', 2048 * (q >= 1 ? 1 : 0.5), 512 * (q >= 1 ? 1 : 0.5) * (o.hh > 0.8 ? 1.4 : 1), L, { a: lf.a, b: lf.b, c: o.kind === 3 ? hx('#2e1c10') : lf.c, d: o.kind === 3 ? hx('#80583a') : lf.d, ...o, seed: 3 + i * 9.1 + set.id.length, into: r.far && r.far[i] }); }));
    set.trees = []; m.trees.forEach((k, i) => j.push(() => { const giant = k === 5; set.trees[i] = B.draw('tree', (giant ? 700 : 480) * hi, (giant ? 800 : 548) * hi, L, { kind: k, seed: 4 + i * 11.3, tree: giant ? 0.042 : k === 1 ? 0.022 : 0.032, snow: m.snow || 0, a: lf.a, b: lf.b, c: hx(k === 2 ? '#0e0a0a' : '#22150c'), d: hx(k === 2 ? '#4a3a34' : '#83603e'), into: r.trees && r.trees[i] }); }));
    set.stones = []; for (let i = 0; i < 4; i++) j.push(() => { set.stones[i] = B.draw('stone', 200 * hi, 300 * hi, L, { seed: 2 + i * 7.7, snow: m.snow || 0, a: m.rock[0], b: m.rock[1], c: lf.a, d: lf.b, into: r.stones && r.stones[i] }); });
    j.push(() => { set.soil = B.draw('soil', 512, 512, L, { kind: 0, seed: 3, a: m.soil[0], b: m.soil[1], c: m.soil[2], into: r.soil }); set.soilP = null; });
    j.push(() => { set.rock = B.draw('soil', 512, 512, L, { kind: 1, seed: 5, a: m.rock[0], b: m.rock[1], c: lf.b, into: r.rock }); set.rockP = null; });
    j.push(() => { set.tufts = tufts(set); set.bokeh = set.tufts.slice(0, 3).map(c => { const s = off(26, 22), g = s.getContext('2d'); g.drawImage(c, 0, 0, 26, 22); g.globalCompositeOperation = 'source-atop'; g.fillStyle = css(mul(mixc(lf.a, L.haze, 0.12), [0.55, 0.6, 0.62]), 0.86); g.fillRect(0, 0, 26, 22); return s; }); });
    j.push(() => { set.vig = vig(W, H, L); set.rays = rays(W, H, L); set.mist = mistBand(L); });
    return j;
  }
  function makeSet(id, step, W, H, q) { return { id, step, W, H, q, m: M[id] || M.downs, L: lightOf(id, step / 40), n: ++stamp, lit: new Map(), puff: new Map() }; }
  const SPD = 1 / 460;       // a whole day takes a bit under eight minutes
  function scene(run, W, H, dt) {
    const id = run.stage.id, m = M[id] || M.downs, q = A.quality, step = Math.floor(((m.at + (q >= 1 ? run.t * SPD : 0)) % 1) * 40) + (A.hour != null ? 1000 : 0);
    const st = A.hour != null ? Math.floor(A.hour * 40) : step, same = SC && SC.id === id && Math.abs(SC.W - W) < 2 && Math.abs(SC.H - H) < 2 && SC.q === q;
    if (!same) { NEXT = null; OLD = null; const s = makeSet(id, st, W, H, q); for (const j of jobs(s, null)) j(); SC = s; return s; }
    if (SC.step !== st && !NEXT) { NEXT = makeSet(id, st, W, H, q); NEXT.jobs = jobs(NEXT, A.spare); A.spare = null; NEXT.wait = 0; }
    if (NEXT && ++NEXT.wait % 4 === 0) { const j = NEXT.jobs.shift(); if (j) j(); if (!NEXT.jobs.length) { OLD = SC; oldT = 1; SC = NEXT; NEXT = null; } }
    if (OLD) { oldT -= dt / 2.2; if (oldT <= 0) { A.spare = OLD; OLD = null; } }
    return SC;
  }
  function vig(W, H, L) {
    const c = off(W / 4, H / 4), g = c.getContext('2d'); g.scale(0.25, 0.25);
    const v = g.createRadialGradient(W * 0.52, H * 0.46, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72); v.addColorStop(0, 'rgba(12,10,26,0)'); v.addColorStop(1, 'rgba(12,8,24,' + lerp(0.38, 0.55, L.night) + ')'); g.fillStyle = v; g.fillRect(0, 0, W, H); return c;
  }
  function rays(W, H, L) {
    const c = off(W / 5, H / 5), g = c.getContext('2d'); g.scale(0.2, 0.2); const x = L.sunX * W, y = (1 - L.sunY) * H; g.globalCompositeOperation = 'lighter';
    const w = g.createRadialGradient(x, y, 0, x, y, W * 0.75); w.addColorStop(0, css(L.sun, 0.30)); w.addColorStop(0.25, css(L.sun, 0.11)); w.addColorStop(1, css(L.sun, 0)); g.fillStyle = w; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.55 + 0.52 * (i + hash(5, i) * 0.7) / 9), wd = 0.018 + 0.045 * hash(7, i), R = W * 1.1; const gr = g.createLinearGradient(x, y, x + Math.cos(a) * R, y + Math.sin(a) * R); gr.addColorStop(0, css(L.sun, 0.16)); gr.addColorStop(0.6, css(L.sun, 0.05)); gr.addColorStop(1, css(L.sun, 0)); g.fillStyle = gr; for (let k = 0; k < 4; k++) { const ww = wd * (1 - k * 0.22); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - ww) * R, y + Math.sin(a - ww) * R); g.lineTo(x + Math.cos(a + ww) * R, y + Math.sin(a + ww) * R); g.globalAlpha = 0.28; g.fill(); } g.globalAlpha = 1; }
    return c;
  }
  function mistBand(L) { const c = off(4, 128), g = c.getContext('2d'), v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, css(L.haze, 0)); v.addColorStop(0.55, css(L.haze, 0.55)); v.addColorStop(1, css(L.haze, 0.95)); g.fillStyle = v; g.fillRect(0, 0, 4, 128); return c; }

  /* tufts of grass, reeds, heather, fern or snow, blade by blade */
  function tufts(set) {
    const { L, m } = set, kind = m.tuft, out = [], key = L.sun.map((v, i) => v * (0.42 + 0.5 * L.sunI) + L.amb[i] * 0.42), lo = mul(m.leaf.a, key.map(v => v * 0.9)), R = LR.rng(91);
    for (let n = 0; n < 7; n++) {
      const c = off(144, 128), g = c.getContext('2d'); g.lineCap = 'round';
      const tall = kind === 'reed' ? 1.25 : kind === 'ash' ? 0.55 : kind === 'snow' ? 0.62 : kind === 'dry' ? 0.8 : 0.92, N = kind === 'ash' ? 16 : kind === 'fern' ? 26 : 46;
      for (let i = 0; i < N; i++) {
        const u = i / N, x = 14 + R() * 116, h = (34 + R() * 62) * tall * (0.55 + 0.6 * u > 1 ? 0.8 : 1) * (1.15 - u * 0.45), b = (R() - 0.5) * 34, w = (1.5 + R() * 2.4), br = 0.45 + u * 0.55;
        const tip = mul(mixc(m.leaf.b, m.leaf.d, R()), key).map(v => v * br * 1.12), gr = g.createLinearGradient(0, 122, 0, 122 - h); gr.addColorStop(0, css(lo)); gr.addColorStop(0.5, css(mixc(lo, tip, 0.62))); gr.addColorStop(1, css(kind === 'snow' ? mixc(tip, mul([1, 1, 1], key), 0.7) : tip.map(v => v * 1.12)));
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 126); g.quadraticCurveTo(x - w * 0.6 + b * 0.25, 122 - h * 0.6, x + b, 122 - h); g.quadraticCurveTo(x + w * 0.7 + b * 0.3, 122 - h * 0.55, x + w, 126); g.fill();
        if (kind === 'fern' && i % 2) { g.strokeStyle = css(tip, 0.9); g.lineWidth = 1.5; for (let k = 2; k < 9; k++) { const t = k / 9, px = x + b * t * t, py = 122 - h * t, s = (1 - t) * 13 + 2; g.beginPath(); g.moveTo(px - s, py + s * 0.35); g.lineTo(px, py - 2); g.lineTo(px + s, py + s * 0.35); g.stroke(); } }
        if (kind === 'reed' && i % 7 === 3) { g.strokeStyle = css(mul(hx('#4a2c18'), key)); g.lineWidth = 5; g.beginPath(); g.moveTo(x + b * 0.86, 122 - h * 0.90); g.lineTo(x + b, 122 - h * 1.06); g.stroke(); }
      }
      const dots = (cols, num, r0, up) => { for (let i = 0; i < num; i++) { const x = 20 + R() * 104, y = 122 - (up || 40) - R() * 44, col = mul(hx(cols[Math.floor(R() * cols.length)]), key); g.fillStyle = css(col); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.8, r0 * 0.8, 0, TAU); g.fill(); } g.fillStyle = css(mul(hx('#ffe080'), key)); g.beginPath(); g.arc(x, y, r0 * 0.6, 0, TAU); g.fill(); } };
      if (kind === 'meadow' && n > 3) dots(n === 4 ? ['#ffffff', '#fff2f0'] : n === 5 ? ['#f0c83c', '#ffe27a'] : ['#c88ae0', '#8a9af0'], 4, 2.1);
      if (kind === 'heather') for (let i = 0; i < 90; i++) { const x = 18 + R() * 108, y = 122 - 18 - R() * 50; g.fillStyle = css(mul(hx(R() < 0.5 ? '#a860a8' : '#7c4a90'), key), 0.9); g.beginPath(); g.arc(x, y, 1.4 + R() * 1.3, 0, TAU); g.fill(); }
      if (kind === 'snow') { const gr = g.createLinearGradient(0, 100, 0, 128); gr.addColorStop(0, css(mul([1, 1, 1], key), 0)); gr.addColorStop(0.6, css(mul([0.96, 0.98, 1], key), 0.95)); gr.addColorStop(1, css(mul([0.82, 0.9, 1], key))); g.fillStyle = gr; g.beginPath(); g.ellipse(72, 122, 70, 20, 0, 0, TAU); g.fill(); }
      if (kind === 'ash') for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,' + (90 + R() * 90 | 0) + ',30,.85)'; g.beginPath(); g.arc(20 + R() * 104, 118 - R() * 14, 1 + R() * 1.4, 0, TAU); g.fill(); }
      out.push(c);
    }
    return out;
  }

  /* ================= the camera ================= */
  A.makeView = () => ({ k: 18, cx: 0, cy: 0, shake: 0, W: 1, H: 1, sx: 0, sy: 0, vx: 0, vy: 0, punch: 0, lead: 0 });
  A.follow = function (v, run, W, H, dt, snap) {
    v.W = W; v.H = H;
    const gh = run.land.h(run.x), hag0 = Math.max(0, run.y - gh), hag = Math.min(hag0, 70), sp = Math.hypot(run.vx, run.vy), rt = Math.sqrt(W * H) * 0.92;
    const span = clamp(Math.max(12 + sp * 0.28, hag * 1.2 + 10), 12, 95), high = clamp((hag0 - 70) / 50, 0, 1);
    const k = lerp(Math.min(rt / span, H / (hag * 1.15 + 9)), rt / (34 + sp * 0.3), high);
    /* it looks ahead of a fast Lútut, but gathers that look slowly, so a swoop feels like weight and not like a jolt */
    const lead = clamp(run.vx, -10, 40) * 0.45; v.lead = snap ? lead : lerp(v.lead, lead, 1 - Math.exp(-dt * 2.2));
    const cx = run.x + v.lead + W * 0.12 / k; let cy = lerp(lerp(run.y, gh, clamp(hag / (span * 0.9), 0, 0.5)) + span * 0.06, run.y + clamp(run.vy, -20, 20) * 0.3, high); cy = clamp(cy, run.y - H * 0.3 / k, run.y + H * 0.3 / k);
    const intro = run.t < 2.4 && run.x < LR.EDGE + 60 ? 1 - clamp((run.t - 0.9) / 1.5, 0, 1) : 0; let tk = k, tx = cx, ty = cy;
    if (intro > 0) { const ik = rt / 30, w = intro * intro * (3 - 2 * intro); tk = lerp(k, ik, w); tx = lerp(cx, LR.EDGE + 3 + W * 0.1 / ik, w); ty = lerp(cy, run.land.H0 + 2, w); }
    if (snap) { v.k = tk; v.cx = tx; v.cy = ty; v.vy = 0; }
    else {
      v.k = lerp(v.k, tk, 1 - Math.exp(-dt * (intro > 0 ? 6 : tk < v.k ? 2.2 : 1.1)));
      v.cx = lerp(v.cx, tx, 1 - Math.exp(-dt * (intro > 0 ? 7 : 6)));
      const w = intro > 0 ? 7 : 5.2, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { v.vy += ((ty - v.cy) * w * w - v.vy * 2 * w) * h; v.cy += v.vy * h; }
    }
    const m = 0.36 * H / v.k; if (Math.abs(v.cy - run.y) > m && !intro) { v.cy = run.y + clamp(v.cy - run.y, -m, m); }
    v.shake = Math.max(0, v.shake - dt * 2.3); v.punch = Math.max(0, (v.punch || 0) - dt * 3);
  };
  const X = (v, x) => (x - v.cx) * v.k + v.W * 0.5 + v.sx, Y = (v, y) => v.H * 0.5 - (y - v.cy) * v.k + v.sy;

  /* ================= bits in the air ================= */
  A.burst = function (kind, x, y, n, o) {
    o = o || {};
    for (let i = 0; i < n; i++) { const a = (o.dir != null ? o.dir : Math.PI / 2) + (Math.random() - 0.5) * (o.spread || 2.4), s = (o.speed || 6) * (0.4 + Math.random() * 0.8);
      A.fx.push({ kind, x: x + (Math.random() - 0.5) * (o.wide || 0), y, vx: Math.cos(a) * s + (o.vx || 0), vy: Math.sin(a) * s + (o.vy || 0), life: (o.life || 0.9) * (0.6 + Math.random() * 0.6) * (kind === 'dust' ? 1.5 : 1), age: 0, size: (o.size || 0.25) * (0.6 + Math.random() * 0.8), col: o.col || '#ffffff', rot: Math.random() * TAU, av: (Math.random() - 0.5) * 9, g: o.g != null ? o.g : 1, k: i }); }
    if (A.fx.length > 420) A.fx.splice(0, A.fx.length - 420);
  };
  A.pop = (text, x, y, col) => { let yy = y; for (const p of A.popText) if (p.age < 0.7 && Math.abs(p.x - x) < 9 && Math.abs(p.y - yy) < 1.6) yy = p.y + 1.7; A.popText.push({ text, x, y: yy, col: col || '#fff7e0', age: 0 }); };
  A.ring = (x, y, r) => A.rings.push({ x, y, r, age: 0 });
  /* a puff of dust or spray in any colour, lit from the sun's side; painted once for each colour */
  function puff(set, col) {
    let c = set.puff.get(col); if (c) return c; if (set.puff.size > 24) set.puff.clear();
    c = off(96, 96); const g = c.getContext('2d'), b = hx(/^#/.test(col) ? col : '#d8c8a8'), k = set.L.sun.map((v, i) => v * (0.4 + 0.5 * set.L.sunI) + set.L.amb[i] * 0.45), li = mul(b, k), dk = mul(b, set.L.amb.map(v => v * 0.8));
    for (let i = 0; i < 16; i++) { const a = hash(3, i) * TAU, d = hash(5, i) * 24, x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d, r = 12 + hash(7, i) * 14, gr = g.createRadialGradient(x + r * 0.3, y - r * 0.35, 0, x, y, r), cc = mixc(dk, li, clamp(0.45 + (x - 48) * 0.014 - (y - 48) * 0.018, 0, 1)); gr.addColorStop(0, css(cc, 0.34)); gr.addColorStop(1, css(cc, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    set.puff.set(col, c); return c;
  }
  let GLOW = null;
  function glowDot() { if (GLOW) return GLOW; GLOW = {}; for (const [n, c] of [['w', '255,255,255'], ['g', '255,214,120'], ['e', '255,140,50'], ['f', '200,255,130']]) { const s = off(64, 64), g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(' + c + ',.85)'); r.addColorStop(0.45, 'rgba(' + c + ',.22)'); r.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); GLOW[n] = s; } return GLOW; }
  function stepFx(dt, land) {
    for (const p of A.fx) { p.age += dt; if (p.kind === 'dust') { const d = Math.exp(-dt * 2.2); p.vx *= d; p.vy = p.vy * d + 0.5 * dt; } else if (p.kind === 'feather' || p.kind === 'leaf' || p.kind === 'blade') { const d = Math.exp(-dt * 2.4); p.vx = p.vx * d + Math.sin(p.age * 5 + p.k) * dt * 4; p.vy = p.vy * d - 2.2 * dt; } else p.vy -= 9.8 * p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.av * dt; if (p.g && land) { const h = land.h(p.x); if (p.y < h) { p.y = h; p.vy *= -0.34; p.vx *= 0.6; p.av *= 0.5; } } }
    A.fx = A.fx.filter(p => p.age < p.life);
    for (const p of A.popText) { p.age += dt; p.y += dt * 2.6 * Math.exp(-p.age * 1.5); } A.popText = A.popText.filter(p => p.age < 1.7);
    for (const r of A.rings) r.age += dt; A.rings = A.rings.filter(r => r.age < 0.8);
  }
  function drawFx(g, v, set) {
    const k = v.k, D = glowDot();
    for (const p of A.fx) {
      const x = X(v, p.x), y = Y(v, p.y), u = p.age / p.life; if (x < -120 || x > v.W + 120 || y < -120 || y > v.H + 120) continue;
      const s = Math.max(1.4, p.size * k);
      if (p.kind === 'dust') { const r = s * (1.8 + 5.2 * Math.sqrt(u)); g.globalAlpha = Math.min(1, u * 9) * Math.pow(1 - u, 1.4) * 0.95; const c = puff(set, p.col); g.save(); g.translate(x, y); g.rotate(p.rot * 0.3); g.drawImage(c, -r, -r, r * 2, r * 2); g.restore(); }
      else if (p.kind === 'spark' || p.kind === 'dot') { g.globalAlpha = clamp((1 - u) * 1.5, 0, 1); if (p.kind === 'spark') { g.globalCompositeOperation = 'lighter'; g.drawImage(D.g, x - s * 2, y - s * 2, s * 4, s * 4); g.globalCompositeOperation = 'source-over'; } else { g.fillStyle = p.col; g.beginPath(); g.arc(x, y, s * (1 - u * 0.4), 0, TAU); g.fill(); } }
      else if (p.kind === 'shard') { g.globalAlpha = clamp((1 - u) * 3, 0, 1); const st = set.stones[p.k % 4]; g.save(); g.translate(x, y); g.rotate(p.rot); const r = s * 1.5; g.beginPath(); g.moveTo(-r, -r * 0.5); g.lineTo(-r * 0.1, -r * 0.9); g.lineTo(r, -r * 0.2); g.lineTo(r * 0.5, r * 0.8); g.lineTo(-r * 0.6, r * 0.6); g.closePath(); if (/^#(8|a|7)/.test(p.col) && st) { g.save(); g.clip(); g.drawImage(st, 30, 60, 70, 70, -r, -r, r * 2, r * 2); g.restore(); } else { g.fillStyle = p.col; g.fill(); } g.lineWidth = 1; g.strokeStyle = 'rgba(20,14,12,.55)'; g.stroke(); g.restore(); }
      else { g.globalAlpha = clamp((1 - u) * 2, 0, 1); g.save(); g.translate(x, y); g.rotate(p.rot); g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(p.age * 6 + p.k))); g.fillStyle = p.col; g.beginPath(); const q = s * (p.kind === 'blade' ? 0.8 : 1.3); g.moveTo(-q, 0); g.quadraticCurveTo(0, -q * 0.55, q, 0); g.quadraticCurveTo(0, q * 0.55, -q, 0); g.fill(); g.restore(); }
    }
    g.globalAlpha = 1;
    for (const r of A.rings) { const x = X(v, r.x), y = Y(v, r.y); for (let i = 0; i < 4; i++) { const u = clamp(r.age / 0.8 - i * 0.10, 0, 1); if (u <= 0 || u >= 1) continue; const R = (1 - Math.pow(1 - u, 2)) * r.r * k; g.strokeStyle = 'rgba(255,240,214,' + 0.34 * (1 - u) + ')'; g.lineWidth = Math.max(2, k * 0.9 * (1 - u)); g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); } }
  }

  /* ================= sky, clouds and the far country ================= */
  const CL = Array.from({ length: 9 }, (_, i) => ({ u: (i + hash(9, i) * 0.7) / 9, h: 0.02 + hash(11, i) * 0.34, s: 0.42 + hash(13, i) * 0.62, p: 0.012 + hash(17, i) * 0.026, k: i % NCL }));
  function backdrop(g, v, set, t, alpha) {
    const { W, H } = v, L = set.L, up = clamp((v.cy - 40) / 900, 0, 1), upx = clamp((v.cy - 250) / (LR.SKY.space - 250), 0, 1);
    g.globalAlpha = alpha; g.drawImage(set.sky, 0, 0, W, H); g.globalAlpha = 1;
    if (alpha === 1 && upx > 0) T.highSky(g, v, t);
    const fade = (1 - clamp(upx * 1.6, 0, 1)) * alpha; if (fade <= 0) return;
    const nc = A.quality >= 1 ? CL.length : 5;
    for (let i = 0; i < nc; i++) { const c = CL[i], w = c.s * H * 1.15, span = W + w * 1.2, x = (((c.u * span * 1.7 - v.cx * 18 * c.p - t * (3 + c.s * 4)) % span) + span) % span - w * 1.1, y = H * c.h - w * 0.12 + up * H * 1.2 * (0.5 + c.p * 20); if (y > H) continue; g.globalAlpha = fade * (0.72 + 0.28 * c.s); g.drawImage(set.clouds[c.k], x, y, w, w * 0.59); }
    g.globalAlpha = 1;
    set.far.forEach((im, i) => {
      if (!im) return; const o = set.m.far[i], hh = o.hh * H, tw = hh * 4 * (o.hh > 0.8 ? 0.72 : 1), lift = clamp((v.cy - 20) * 18 * o.par * 0.13, -H * 0.05, H * 0.10) + clamp((v.cy - 110) * H * 0.0032 * (0.6 + o.par * 4), 0, H * 1.4), yb = o.yb * H + lift, y = yb - hh; if (y > H) return;
      g.globalAlpha = alpha; let x = -(((v.cx * 18 * o.par + i * 370) % tw) + tw) % tw; for (; x < W; x += tw) g.drawImage(im, Math.floor(x), y, Math.ceil(tw) + 1, hh);
      if (yb < H) { g.fillStyle = css(L.haze); g.fillRect(0, yb - 1, W, H - yb + 1); }
      /* the air between this and the next: mist lying in the low ground, drifting */
      const mh = H * 0.20; g.globalAlpha = alpha * (0.42 + 0.4 * (set.m.mist || 0)); g.drawImage(set.mist, 0, yb - mh, W, mh + 2);
      if (A.quality >= 1) for (let q = 0; q < 3; q++) { const w = H * (1.0 + q * 0.3), sp = W + w, xx = ((((q * 0.37 + i * 0.21) * sp - v.cx * 18 * o.par * 1.2 - t * (5 + q * 3)) % sp) + sp) % sp - w; g.globalAlpha = alpha * (0.16 + 0.34 * (set.m.mist || 0)); g.drawImage(set.clouds[(q + i) % NCL], xx, yb - H * (0.20 + 0.05 * q), w, H * 0.17); }
    });
    g.globalAlpha = 1;
  }
  /* cloud at the height you fly: some behind you, a thin veil in front */
  function nearClouds(g, v, set, t, front, run) {
    if (v.cy + v.H * 0.5 / v.k < 60) return;
    const k = v.k, x0 = v.cx - v.W * 0.5 / k - 90, x1 = v.cx + v.W * 0.5 / k + 90;
    for (let i = Math.floor(x0 / 95); i <= x1 / 95; i++) for (let j = 0; j < 4; j++) {
      const a = hash(71 + j, i), b = hash(83 + j, i); if (a < 0.42) continue; const wm = 46 + b * 60, hm = wm * 0.5, x = i * 95 + b * 80, y = 82 + j * 105 + a * 70; const px = X(v, x), py = Y(v, y), w = wm * k, h = hm * k; if (px > v.W || px + w < 0 || py > v.H || py + h < 0) continue;
      const near = front ? clamp(1 - Math.abs(run.y - (y - hm * 0.5)) / 40, 0, 1) * 0.30 : 0.72; if (near <= 0.01) continue; g.globalAlpha = near * (1 - clamp((v.cy - 700) / 300, 0, 1)); g.drawImage(set.clouds[(i + j & 0xffff) % NCL], px, py, w, h);
    }
    g.globalAlpha = 1;
  }

  /* ================= the land ================= */
  const TILE = 22;                   // metres of ground in one tile of earth
  function pat(g, v, set, which) {
    const key = which + 'P'; if (!set[key]) set[key] = g.createPattern(set[which], 'repeat');
    const s = TILE * v.k / 512; set[key].setTransform(new DOMMatrix([s, 0, 0, s, X(v, 0), Y(v, 0)])); return set[key];
  }
  function landPath(g, v, land, x0, x1, step, d) { g.beginPath(); g.moveTo(X(v, x0), Y(v, land.h(x0) - d)); for (let x = x0 + step; x < x1; x += step) g.lineTo(X(v, x), Y(v, land.h(x) - d)); g.lineTo(X(v, x1), Y(v, land.h(x1) - d)); }
  function ground(g, v, run, set, t) {
    const land = run.land, k = v.k, W = v.W, H = v.H, step = Math.max(0.25, 4 / k), x0 = Math.floor((v.cx - W * 0.5 / k - 3) / step) * step, x1 = v.cx + W * 0.5 / k + 3, L = set.L, E = LR.EDGE, F = LR.FACE;
    landPath(g, v, land, x0, x1, step, 0); g.lineTo(X(v, x1), H + 20); g.lineTo(X(v, x0), H + 20); g.closePath(); g.fillStyle = pat(g, v, set, 'soil'); g.fill();
    g.save(); g.clip();
    if (x0 < E + F + 3) { const wob = 0.8; g.beginPath(); g.moveTo(X(v, x0), Y(v, land.H0 + 2)); g.lineTo(X(v, E + 1), Y(v, land.H0 + 2)); for (let y = 0; y < land.H0 + 12; y += 1.5) g.lineTo(X(v, E + F * clamp(y / Math.max(8, land.H0), 0, 1) + 1.5 + LR.noise(7, y * 0.6) * wob), Y(v, land.H0 - y)); g.lineTo(X(v, E + F + 3), H + 20); g.lineTo(X(v, x0), H + 20); g.closePath(); g.fillStyle = pat(g, v, set, 'rock'); g.fill();
      const cg = g.createLinearGradient(X(v, E - 16), 0, X(v, E + F + 2), 0); cg.addColorStop(0, 'rgba(8,8,18,.34)'); cg.addColorStop(0.72, 'rgba(8,8,18,.05)'); cg.addColorStop(1, css(L.sun, 0.14)); g.fillStyle = cg; g.fill(); }
    /* deeper is darker; just under the turf it is in shade; chasms fall away into the dark */
    const gy = Y(v, land.h(v.cx)), dg = g.createLinearGradient(0, gy - 4 * k, 0, gy + 24 * k); dg.addColorStop(0, 'rgba(10,8,18,0)'); dg.addColorStop(0.45, 'rgba(10,8,18,.34)'); dg.addColorStop(1, 'rgba(10,8,18,.80)'); g.fillStyle = dg; g.fillRect(0, 0, W, H + 20);
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(12,8,14,.20)'; for (const w of [5.2, 3.2, 1.7]) { landPath(g, v, land, x0, x1, step, 0); g.lineWidth = w * k; g.stroke(); }
    for (const sg of land.segsIn(x0, x1)) { const c = sg.cut; if (c && c.kind === 'chasm') { const cd = g.createLinearGradient(0, Y(v, c.rim), 0, Y(v, c.rim - 30)); cd.addColorStop(0, 'rgba(6,5,12,0)'); cd.addColorStop(1, 'rgba(6,5,12,.96)'); g.fillStyle = cd; g.fillRect(X(v, c.a - 3), Y(v, c.rim), (c.w + 6) * k, H * 2); } }
    g.restore();
    /* the chasm itself, seen down into */
    for (const sg of land.segsIn(x0, x1)) { const c = sg.cut; if (c && c.kind === 'chasm') { const cd = g.createLinearGradient(0, Y(v, c.rim), 0, Y(v, c.rim - 26)); cd.addColorStop(0, css(L.haze, 0)); cd.addColorStop(0.5, css(mul(L.haze, [0.4, 0.4, 0.5]), 0.6)); cd.addColorStop(1, 'rgba(6,5,12,.95)'); g.fillStyle = cd; g.beginPath(); g.moveTo(X(v, c.a), Y(v, c.rim)); for (let x = c.a; x <= c.b; x += 0.5) g.lineTo(X(v, x), Y(v, land.h(x))); g.lineTo(X(v, c.b), Y(v, c.rim)); g.closePath(); g.fill(); } }
    /* the turf: a soft bed of it, then tufts */
    const lf = set.m.leaf, key = L.sun.map((q, i) => q * (0.36 + 0.42 * L.sunI) + L.amb[i] * 0.42), bed = (d, w, c) => { g.beginPath(); let on = false; for (let x = x0; x <= x1; x += step) { if (Math.abs(land.slope(x)) > 0.95 || land.cutAt(x)) { on = false; continue; } const px = X(v, x), py = Y(v, land.h(x) - d); if (on) g.lineTo(px, py); else { g.moveTo(px, py); on = true; } } g.lineCap = 'round'; g.lineWidth = Math.max(1, w * k); g.strokeStyle = css(c); g.stroke(); };
    bed(0.16, 0.62, mul(lf.a, key)); bed(0.02, 0.36, mul(mixc(lf.a, lf.b, 0.45), key)); bed(-0.10, 0.12, mul(lf.d, key));
    grass(g, v, run, set, t, 0);
  }
  /* one row of tufts: they lean with the wind, and flatten and ripple under the Lútut when it goes over low */
  function grass(g, v, run, set, t, row) {
    const land = run.land, k = v.k, sp = k < 9 ? 1.5 : k < 17 ? 0.75 : 0.5, x0 = v.cx - v.W * 0.5 / k - 2, x1 = v.cx + v.W * 0.5 / k + 2, wind = land.wind(v.cx, t) * 0.03, hag = run.y - land.h(run.x), press = clamp(1 - (hag - 1) / 9, 0, 1) * clamp(Math.hypot(run.vx, run.vy) / 16 + (run.beating ? 0.5 : 0), 0, 1.3), T0 = set.tufts, e = clamp(sp / 0.5, 1, 1.7);
    for (let i = Math.floor(x0 / sp); i <= x1 / sp; i++) {
      const a = hash(17 + row, i), b = hash(19 + row, i), x = i * sp + a * sp * 0.8, sl = land.slope(x); if (Math.abs(sl) > 0.95 || land.cutAt(x)) continue;
      const s = (0.78 + b * 0.62) * e, hgt = s * 1.02 * k * (row ? 0.82 : 1), w = s * 1.28 * k; let lean = (CALM ? 0.05 : Math.sin(t * 1.7 - x * 0.24) * 0.10 + Math.sin(t * 3.1 + x * 0.9) * 0.03) + wind, sq = 1;
      if (press > 0) { const d = x - run.x + run.vx * 0.10, f = Math.exp(-d * d * 0.045) * press; lean -= f * 0.75 * Math.sign(run.vx || 1) * (0.7 + 0.3 * Math.sin(t * 23 + i)); sq = 1 - f * 0.34; }
      const y = Y(v, land.h(x)) + k * (row ? 0.34 : 0.12); g.save(); g.translate(X(v, x), y); g.transform(1, -sl * 0.7, -lean, 1, 0, 0); g.drawImage(T0[Math.floor(hash(23 + row, i) * 6.99)], -w / 2, -hgt * sq * 0.97, w, hgt * sq); g.restore();
    }
  }
  /* soft dark grass close to your eye, going by fast */
  function foreground(g, v, set) {
    if (A.quality < 1 || v.cy > 90) return; const H = v.H, par = 1.55 * v.k, sp = 430, sh = v.cx * par; g.globalAlpha = 0.80;
    const drop = clamp((v.cy - 14) * 5, 0, H * 0.3);
    for (let i = Math.floor((sh - 300) / sp); i <= (sh + v.W + 300) / sp; i++) { const a = hash(47, i); if (a < 0.35) continue; const w = H * (0.34 + a * 0.30), x = i * sp + a * 260 - sh, h = w * 0.62; g.drawImage(set.bokeh[i & 1], x - w / 2, H - h * 0.46 + drop, w, h); }
    g.globalAlpha = 1;
  }
  function tree(g, v, set, o, P, t) {
    const k = v.k, x = X(v, o.x), y = Y(v, o.y), im = set.trees[o.seed % set.trees.length]; if (!im) return; const ph = o.h * 1.10 * k, pw = ph * im.width / im.height; if (x < -pw || x > v.W + pw) return;
    if (o.broken) { const cut = Math.min(0.3, 1.9 / (o.h * 1.1)), sh = im.height * cut, dh = ph * cut; g.drawImage(im, im.width * 0.3, im.height - sh, im.width * 0.4, sh, x - pw * 0.2, y - dh + ph * 0.02, pw * 0.4, dh); const w = o.w * k * 0.42, ty = y - dh + ph * 0.02; g.fillStyle = css(mul(hx('#e0b880'), set.L.sun.map((q, i) => q * 0.6 + set.L.amb[i] * 0.4))); g.beginPath(); g.moveTo(x - w, ty + 3); for (let i = 0; i <= 7; i++) g.lineTo(x - w + w * 2 * i / 7, ty - k * (i % 2 ? 0.1 : 0.35 + hash(o.seed, i) * 0.5)); g.lineTo(x + w, ty + 3); g.closePath(); g.fill(); return; }
    const sway = CALM ? 0 : (Math.sin(t * 0.8 + o.seed) + 0.4 * Math.sin(t * 2.1 + o.seed * 2)) * (o.giant ? 0.003 : 0.010);
    shadow(g, v, set, x + pw * 0.05, y + k * 0.15, pw * 0.42, k * 0.5, 0.34); g.save(); g.translate(x, y); g.transform(o.seed & 1 ? 1 : 1, 0, -sway, 1, 0, 0); g.drawImage(im, -pw / 2, -ph * 0.98, pw, ph); g.restore();
  }
  let SHA = null;
  function shadow(g, v, set, x, y, rx, ry, a, rot) { if (!SHA) { SHA = off(64, 64); const c = SHA.getContext('2d'), r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(10,8,22,1)'); r.addColorStop(0.5, 'rgba(10,8,22,.62)'); r.addColorStop(1, 'rgba(10,8,22,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); } g.globalAlpha = a; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(SHA, -rx, -ry, rx * 2, ry * 2); g.restore(); g.globalAlpha = 1; }
  function stone(g, v, set, o, P) {
    if (o.broken) { T.stone(g, v, o, P); return; } const k = v.k, x = X(v, o.x), y = Y(v, o.y), w = o.w * 1.16 * k, h = o.h * 1.10 * k; if (x < -w || x > v.W + w) return;
    shadow(g, v, set, x + w * 0.08, y + k * 0.18, w * 0.85, k * 0.42, 0.45); g.drawImage(set.stones[o.seed % 4], x - w / 2, y - h * 0.985 + k * 0.1, w, h);
  }

  /* way stones every 250 m, and the flag at your best */
  function words(g, text, x, y, size, col, al) { g.textAlign = al || 'center'; g.font = '700 ' + size + 'px Georgia, serif'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(20,12,22,.66)'; g.strokeText(text, x, y); g.fillStyle = col; g.fillText(text, x, y); }
  function markers(g, v, set, run, t) {
    const land = run.land, k = v.k, x0 = v.cx - v.W / k, x1 = v.cx + v.W / k;
    for (let m = Math.ceil(x0 / 250) * 250; m < x1; m += 250) { if (m <= 0) continue; const x = X(v, m), y = Y(v, land.h(m)), w = 2.0 * k, h = 3.9 * k; shadow(g, v, set, x, y + k * 0.1, w * 0.9, k * 0.4, 0.45); g.drawImage(set.stones[1], x - w / 2, y - h * 0.97, w, h); words(g, m + ' m', x, y - h - 6, clamp(k * 0.95, 13, 19), '#fff3d8'); }
    if (run.best > 30 && run.best > x0 && run.best < x1) { const x = X(v, run.best), y = Y(v, land.h(run.best)), h = 6.8 * k, L = set.L, key = L.sun.map((q, i) => q * 0.7 + L.amb[i] * 0.4); g.lineCap = 'round'; g.strokeStyle = css(mul(hx('#5a3c22'), key)); g.lineWidth = Math.max(2, k * 0.17); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
      const top = [], bot = []; for (let i = 0; i <= 10; i++) { const u = i / 10, wv = CALM ? 0 : Math.sin(t * 5 - u * 5) * 0.28 * u; top.push([x + u * 3.4 * k, y - h + (wv + u * 0.3) * k]); bot.push([x + u * 3.4 * k * (u === 1 ? 0.86 : 1), y - h + (1.7 + wv - u * 0.15) * k]); } g.beginPath(); g.moveTo(top[0][0], top[0][1]); for (const p of top) g.lineTo(p[0], p[1]); for (const p of bot.reverse()) g.lineTo(p[0], p[1]); g.closePath(); const fg = g.createLinearGradient(x, 0, x + 3.4 * k, 0); fg.addColorStop(0, css(mul(hx('#c8502c'), key))); fg.addColorStop(0.5, css(mul(hx('#f0a03c'), key))); fg.addColorStop(1, css(mul(hx('#c8602c'), key))); g.fillStyle = fg; g.fill(); words(g, 'best', x + 1.7 * k, y - h - 6, clamp(k * 0.85, 12, 17), '#ffe2a0'); }
  }

  /* ================= the start: the roost, or a cave in the mountainside ================= */
  let ROOST = null;
  function roostPic(set) {
    if (ROOST && ROOST.n === set.n) return ROOST.c; const L = set.L, key = L.sun.map((q, i) => q * (0.45 + 0.5 * L.sunI) + L.amb[i] * 0.5), c = ROOST ? ROOST.c : off(900, 780), g = c.getContext('2d'), R = LR.rng(5), col = (h, a, f) => css(mul(hx(h), key).map(q => q * (f || 1)), a); g.clearRect(0, 0, 900, 780); g.lineCap = 'round'; g.lineJoin = 'round';
    const cx = 450, by = 752, top = 400, hw = y => { const u = (by - y) / (by - top); return 236 - 58 * u + 150 * Math.pow(1 - u, 5) + 26 * Math.pow(u, 6); };
    const body = () => { g.beginPath(); g.moveTo(cx - hw(by), by); for (let y = by; y >= top; y -= 8) g.lineTo(cx - hw(y) + Math.sin(y * 0.09) * 5, y); for (let y = top; y <= by; y += 8) g.lineTo(cx + hw(y) + Math.sin(y * 0.08 + 2) * 5, y); g.closePath(); };
    body(); let gr = g.createLinearGradient(cx - 230, 0, cx + 230, 0); gr.addColorStop(0, col('#3a2416')); gr.addColorStop(0.5, col('#7a4e2e')); gr.addColorStop(0.86, col('#b98452')); gr.addColorStop(1, col('#8a5a36')); g.fillStyle = gr; g.fill(); g.save(); body(); g.clip();
    for (let i = 0; i < 260; i++) { const u = R() * 2 - 1, y0 = top + R() * 330, ln = 40 + R() * 130, d = R() < 0.55; g.strokeStyle = d ? 'rgba(24,12,8,' + (0.18 + R() * 0.3) + ')' : css(mul(hx('#d8a26a'), key), (0.10 + R() * 0.25) * (0.5 + 0.5 * (u + 1) / 2)); g.lineWidth = 1 + R() * (d ? 5 : 3); g.beginPath(); for (let k = 0; k <= 6; k++) { const y = y0 + ln * k / 6, x = cx + u * hw(Math.min(by, y)) + Math.sin(y * 0.05 + i) * 4; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    for (let i = 0; i < 260; i++) { const x = cx + (R() * 2 - 1) * 330, y = by - Math.pow(R(), 2.2) * 120; g.fillStyle = css(mul(mixc(set.m.leaf.a, set.m.leaf.b, R()), key), 0.75); g.beginPath(); g.ellipse(x, y, 4 + R() * 9, 3 + R() * 4, 0, 0, TAU); g.fill(); }
    gr = g.createLinearGradient(0, top, 0, top + 90); gr.addColorStop(0, 'rgba(10,6,14,.72)'); gr.addColorStop(1, 'rgba(10,6,14,0)'); g.fillStyle = gr; g.fillRect(0, top, 900, 90); g.restore();
    /* door and windows, warm inside */
    const win = 0.55 + 0.45 * Math.max(L.night, 1 - L.sunI), hole = (x, y, w, h, round) => { const sh = s => { g.beginPath(); if (round) g.arc(x, y, w * s, 0, TAU); else { g.moveTo(x - w * s, y + h); g.lineTo(x - w * s, y); g.arc(x, y, w * s, Math.PI, 0); g.lineTo(x + w * s, y + h); g.closePath(); } }; sh(1.24); g.fillStyle = col('#4a2e1a'); g.fill(); g.strokeStyle = 'rgba(16,8,6,.8)'; g.lineWidth = 3; g.stroke(); sh(1); return sh; };
    let s = hole(cx, by - 104, 44, 104); g.fillStyle = col('#8a3e28'); g.fill(); g.save(); s(1); g.clip(); for (let i = -4; i <= 4; i++) { g.strokeStyle = 'rgba(30,10,8,.6)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx + i * 11, by - 160); g.lineTo(cx + i * 11, by); g.stroke(); } gr = g.createLinearGradient(cx - 44, 0, cx + 44, 0); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(255,190,120,.16)'); g.fillStyle = gr; g.fillRect(cx - 50, by - 160, 100, 170); g.restore(); g.fillStyle = '#e8b850'; g.beginPath(); g.arc(cx + 28, by - 62, 5, 0, TAU); g.fill();
    for (const [wx, wy, r] of [[-128, 556, 29], [126, 538, 32], [18, 486, 23]]) { s = hole(cx + wx, wy, r, 0, 1); gr = g.createRadialGradient(cx + wx, wy + 8, 2, cx + wx, wy, r); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(0.6, '#ffbc58'); gr.addColorStop(1, '#c86a24'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(40,18,8,.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx + wx - r, wy); g.lineTo(cx + wx + r, wy); g.moveTo(cx + wx, wy - r); g.lineTo(cx + wx, wy + r); g.stroke(); g.globalCompositeOperation = 'lighter'; gr = g.createRadialGradient(cx + wx, wy, 0, cx + wx, wy, r * 4); gr.addColorStop(0, 'rgba(255,170,70,' + 0.42 * win + ')'); gr.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = gr; g.fillRect(cx + wx - r * 4, wy - r * 4, r * 8, r * 8); g.globalCompositeOperation = 'source-over'; }
    /* thatch, laid in courses */
    for (let row = 0; row < 9; row++) { const u = row / 8, y = 180 + u * 236, w = 74 + 262 * Math.pow(u, 0.72); for (let i = 0; i < 150; i++) { const q = R() * 2 - 1, x = cx + q * w, len = 46 + R() * 34, yy = y - 26 * (1 - q * q) + Math.abs(q) * 14 + R() * 12, lt = clamp(0.40 + q * 0.42 + R() * 0.32 - (row % 1) * 0.1, 0, 1); g.strokeStyle = css(mul(mixc(hx('#5c3c18'), hx('#eac06a'), lt), key), 0.95); g.lineWidth = 2 + R() * 3; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + q * 14, yy + len * 0.5, x + q * 24 + (R() - 0.5) * 8, yy + len); g.stroke(); } if (row < 8) { g.strokeStyle = 'rgba(30,16,8,.20)'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - w, y + 36); g.quadraticCurveTo(cx, y - 6, cx + w, y + 36); g.stroke(); } }
    g.fillStyle = col('#6a4526'); g.fillRect(cx - 100, 150, 34, 74); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(cx - 100, 150, 14, 74);
    /* a lantern on a hook */
    g.strokeStyle = col('#2a1a10'); g.lineWidth = 6; g.beginPath(); g.moveTo(cx + 214, 500); g.quadraticCurveTo(cx + 262, 470, cx + 278, 506); g.stroke(); gr = g.createRadialGradient(cx + 278, 526, 0, cx + 278, 526, 80); gr.addColorStop(0, 'rgba(255,210,120,.95)'); gr.addColorStop(0.14, 'rgba(255,180,80,.75)'); gr.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = gr; g.fillRect(cx + 198, 446, 160, 160);
    ROOST = { n: set.n, c }; return c;
  }
  function start(g, v, run, set, t, dt) {
    const E = LR.EDGE, H0 = run.land.H0, k = v.k; if (X(v, E + 12) < 0) return;
    if (run.stage.start !== 'cave') { const x = X(v, E - 13), y = Y(v, H0), w = 15.4 * k; shadow(g, v, set, x, y + k * 0.1, w * 0.55, k * 0.7, 0.5); g.drawImage(roostPic(set), x - w / 2, y - w * 752 / 900 + k * 0.1, w, w * 780 / 900); if (dt && Math.random() < dt * 5) A.fx.push({ kind: 'dust', x: E - 14.4, y: H0 + 10.4, vx: 0.8, vy: 1.6, life: 3, age: 0, size: 0.22, col: '#cfc8c0', rot: Math.random() * 6, av: 0.4, g: 0, k: 0 }); return; }
    const L = set.L, mL = E - 15, mH = 9.5, mass = () => { g.beginPath(); g.moveTo(X(v, E - 150), v.H + 20); g.lineTo(X(v, E - 150), Y(v, H0 + 60)); for (let x = E - 150; x <= E + 1.4; x += 1.5) g.lineTo(X(v, x), Y(v, H0 + 33 - Math.max(0, (x - (E - 40)) * 0.40) + LR.noise(41, x / 6) * 3.4 + LR.noise(43, x / 1.7) * 1.1)); g.quadraticCurveTo(X(v, E + 3.4), Y(v, H0 + mH + 4), X(v, E - 1), Y(v, H0 + mH)); g.quadraticCurveTo(X(v, (E + mL) / 2), Y(v, H0 + mH * 1.25), X(v, mL), Y(v, H0 + mH * 0.4)); g.lineTo(X(v, mL), Y(v, H0)); g.closePath(); };
    /* inside first: deep dark, a little light on the floor */
    g.beginPath(); g.moveTo(X(v, mL - 3), Y(v, H0 - 0.2)); g.lineTo(X(v, mL - 3), Y(v, H0 + mH * 1.3)); g.lineTo(X(v, E + 0.4), Y(v, H0 + mH * 1.3)); g.lineTo(X(v, E - 0.6), Y(v, H0 - 0.2)); g.closePath(); const ig = g.createLinearGradient(X(v, mL), 0, X(v, E + 1), 0); ig.addColorStop(0, '#050408'); ig.addColorStop(0.62, css(mul(set.m.rock[0], [0.35, 0.33, 0.36]))); ig.addColorStop(1, css(mul(mul(set.m.rock[1], L.sun), [0.62, 0.6, 0.6]))); g.fillStyle = ig; g.fill();
    mass(); g.fillStyle = pat(g, v, set, 'rock'); g.fill(); g.save(); mass(); g.clip(); const sg = g.createLinearGradient(X(v, E - 60), Y(v, H0 + 34), X(v, E + 4), Y(v, H0 + 8)); sg.addColorStop(0, 'rgba(8,8,18,.30)'); sg.addColorStop(0.8, 'rgba(8,8,18,.02)'); sg.addColorStop(1, css(L.sun, 0.22)); g.fillStyle = sg; g.fillRect(0, 0, v.W, v.H); for (const w of [4.4, 2.6, 1.2]) { g.beginPath(); g.moveTo(X(v, E - 1), Y(v, H0 + mH)); g.quadraticCurveTo(X(v, (E + mL) / 2), Y(v, H0 + mH * 1.25), X(v, mL), Y(v, H0 + mH * 0.4)); g.lineWidth = w * k; g.strokeStyle = 'rgba(6,5,12,.26)'; g.stroke(); } g.restore();
    /* roots and vines hanging in the mouth, stirring */
    const lf = set.m.leaf; for (let i = 0; i < 13; i++) { const u = (i + 0.5) / 13, x = lerp(mL + 1, E - 1.2, u), y0 = H0 + mH * (0.42 + 0.98 * Math.sin(Math.min(1, u * 1.08) * Math.PI * 0.62)), len = 0.8 + hash(31, i) * 3, sw = CALM ? 0 : Math.sin(t * 1.3 + i) * 0.22; g.strokeStyle = css(mul(mixc(lf.a, lf.b, hash(33, i) * 0.6), L.amb.map((q, j) => q * 0.8 + L.sun[j] * 0.4 * u))); g.lineWidth = Math.max(1, k * (0.06 + 0.09 * hash(35, i))); g.lineCap = 'round'; g.beginPath(); g.moveTo(X(v, x), Y(v, y0)); g.quadraticCurveTo(X(v, x + sw * 0.3), Y(v, y0 - len * 0.6), X(v, x + sw), Y(v, y0 - len)); g.stroke(); }
    for (let x = Math.max(E - 100, v.cx - v.W * 0.5 / k - 2); x < E + 1; x += 0.8) { const i = Math.round(x * 1.25), y = H0 + 33 - Math.max(0, (x - (E - 40)) * 0.40) + LR.noise(41, x / 6) * 3.4 + LR.noise(43, x / 1.7) * 1.1, s = (1.2 + hash(3, i)) * k; g.drawImage(set.tufts[((i % 7) + 7) % 7], X(v, x) - s / 2, Y(v, y) - s * 0.62, s, s * 0.8); }
  }

  /* ================= the Lútut ================= */
  const MF = T.MF, STAND = MF && MF.lutut.stand;
  /* one picture of it, in the light of the hour: its dark hide lifted so you can read it, a warm edge on the sun's side */
  function lit(set, name) {
    let c = set.lit.get(name); if (c) return c; const im = T.ready('lutut', name); if (!im) return null; const w = im.naturalWidth, h = im.naturalHeight, L = set.L; c = off(w, h); const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-atop'; let gr = g.createLinearGradient(w * 0.85, 0, w * 0.2, h); gr.addColorStop(0, css(L.sun, 0.20)); gr.addColorStop(0.45, css(L.amb, 0.10)); gr.addColorStop(1, css(mul(L.amb, [0.6, 0.6, 0.9]), 0.12)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = 0.35; g.drawImage(im, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
    const rim = (dx, dy, col, a) => { const r = off(w, h), q = r.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'destination-out'; q.drawImage(im, dx, dy); q.drawImage(im, dx * 0.5, dy * 0.5); q.globalCompositeOperation = 'source-in'; q.fillStyle = css(col); q.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(r, 0, 0); g.globalAlpha = 1; };
    rim(-4.5, 5, L.sun, 0.50 + 0.25 * L.sunI); rim(3, -3, L.amb, 0.30); if (L.night > 0.3) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = css(L.amb, 0.10 * L.night); g.fillRect(0, 0, w, h); }
    set.lit.set(name, c); return c;
  }
  const scarf = [];
  function lutut(g, v, run, set, anim, t, dt) {
    if (!MF) return; const sp = Math.hypot(run.vx, run.vy), k = v.k, an = anim;
    an.walkM = (an.walkM || 0) + (run.grounded ? sp * dt : 0);
    if (run.beating) { an.flapOn = 0.25; an.flap = ((an.flap || 0) + dt * 1.6) % 1; } else if (an.flapOn > 0) { an.flapOn -= dt; an.flap = ((an.flap || 0) + dt * 1.6) % 1; }
    let name = T.frameFor(run, an); const pick = n => (!run.rider && MF.lutut[n + '_r'] ? n + '_r' : MF.lutut[n] ? n : run.grounded ? 'stand' : 'glide'); let next = null, blend = 0;
    if (/^fly/.test(name)) { const f = (an.flap || 0) * 8, i = Math.floor(f) % 8; next = pick('fly' + (i + 1) % 8); blend = sm(0.35, 1, f - Math.floor(f)); } name = name === 'death' ? 'death' : pick(name);
    /* going from one pose to another, the old one melts into the new */
    if (an.last !== name && an.last && !(/^fly|^walk/.test(name) && /^fly|^walk/.test(an.last))) { an.from = an.last; an.fromT = 0.14; } an.last = name; if (an.fromT > 0) an.fromT -= dt;
    /* weight: the tail trails behind what the body does, and swings past; the body dips and gives */
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, acc = dt ? clamp((run.vy - (an.pvy == null ? run.vy : an.pvy)) / dt, -60, 60) : 0; an.pvy = run.vy; const want = clamp(-(run.av || 0) * 26 + acc * 0.7 - run.vy * 0.5, -62, 62);
    an.tb = an.tb || 0; an.tv = an.tv || 0; an.sq = an.sq || 0; an.sv = an.sv || 0; an.bob = an.bob || 0; for (let i = 0; i < n; i++) { an.tv += ((want - an.tb) * 60 - an.tv * 5.5) * h; an.tb += an.tv * h; an.sv += (-an.sq * 190 - an.sv * 13) * h; an.sq += an.sv * h; }
    const beatBob = /^fly/.test(name) ? Math.sin((an.flap || 0) * TAU) * 0.10 : Math.sin(t * 1.9) * 0.03;
    const draw = (nm, alpha) => {
      const f = MF.lutut[nm], im = f && lit(set, nm); if (!im) return false; const sc = k * run.st.scale / T.PER_M, corr = /^dive/.test(nm) ? T.axis(f) - T.axis(STAND) : 0;
      g.save(); g.globalAlpha = alpha; g.translate(X(v, run.x), Y(v, run.y + beatBob * run.st.scale)); g.rotate(-run.ang - corr); g.scale(sc * (1 + an.sq * 0.5), sc * (1 - an.sq)); g.translate(-f.body[0], -f.body[1]);
      const xb = Math.round(f.body[0] - 108), x0 = f.tail[0], N = 10, bend = clamp(an.tb, -70, 70), offs = x => { const u = clamp((xb - x) / (xb - x0), 0, 1.25); return bend * u * u + (CALM ? 0 : Math.sin(t * 2.7 - u * 2.6) * 7 * u * u); };
      for (let i = 0; i < N; i++) { const a = xb * i / N, b = xb * (i + 1) / N, oa = offs(a), ob = offs(b); g.save(); g.transform(1, (ob - oa) / (b - a), 0, 1, 0, oa - a * (ob - oa) / (b - a)); g.drawImage(im, a, 0, Math.min(b - a + 0.8, f.w - a), f.h, a, 0, Math.min(b - a + 0.8, f.w - a), f.h); g.restore(); }
      g.drawImage(im, xb, 0, f.w - xb, f.h, xb, 0, f.w - xb, f.h);
      for (let c = 0; c < run.cracks; c++) { const u = 0.35 + c * 0.14, cx = f.body[0] + (f.tail[0] - f.body[0]) * u, cy = f.body[1] + (f.tail[1] - f.body[1]) * u + offs(cx), r = 9; g.strokeStyle = 'rgba(255,240,225,.95)'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx + 2, cy - r); g.lineTo(cx - 3, cy - 2); g.lineTo(cx + 3, cy + 2); g.lineTo(cx - 2, cy + r); g.stroke(); }
      g.restore(); g.globalAlpha = 1; return true;
    };
    const f = MF.lutut[name]; if (!f) return; const s = run.st.scale / T.PER_M, cs = Math.cos(run.ang), sn = Math.sin(run.ang), at = p => { const lx = (p[0] - f.body[0]) * s, ly = -(p[1] - f.body[1]) * s; return [run.x + cs * lx - sn * ly, run.y + sn * lx + cs * ly]; };
    /* its shadow on the land */
    const gh = run.land.h(run.x), hag = run.y - gh; if (hag < 40) { const f2 = 1 - hag / 40, r = run.r * k * (2.2 + hag * 0.05); shadow(g, v, set, X(v, run.x - hag * 0.35), Y(v, run.land.h(run.x - hag * 0.35)) + k * 0.1, r, Math.max(3, k * 0.34), 0.50 * f2 * (0.5 + 0.5 * set.L.sunI), -Math.atan(run.land.slope(run.x))); }
    trails(g, v, run, set, an, dt, sp, f, at);
    if (!run.rider && f.seat) { const [sx, sy] = at([f.seat[0] - 8, f.seat[1] - 6]); ribbon(g, v, set, sx, sy, run, t, dt); }
    if (an.fromT > 0 && an.from) draw(an.from, 1); draw(name, an.fromT > 0 ? 1 - an.fromT / 0.14 * 0.9 : 1); if (next && blend > 0.02) draw(next, blend);
    if (run.numb > 0) for (let i = 0; i < 6; i++) { const a = t * 3 + i, [ex, ey] = at(f.seat || f.body); g.drawImage(glowDot().w, X(v, ex + Math.cos(a) * 1.3) - 7, Y(v, ey + 0.7 + Math.sin(a * 1.3) * 0.5) - 7, 14, 14); }
    /* breath of heat in the mouth when it sucks something in, or screeches */
    if (run.suckT > 0) { const [mx, my] = at(f.mouth), D = glowDot().w; for (let i = 0; i < 9; i++) { const u = (t * 2.6 + i / 9) % 1, a = hash(5, i) * 1.8 - 0.9 + run.ang, d = (1 - u) * 5; const x = X(v, mx + Math.cos(a) * d), y = Y(v, my + Math.sin(a) * d); g.globalAlpha = u * 0.6; g.drawImage(D, x - 5, y - 5, 10, 10); } g.globalAlpha = 1; }
  }
  /* pale lines off the wing tips when it is going hard, and the air it cuts */
  function trails(g, v, run, set, an, dt, sp, f, at) {
    an.tr = an.tr || []; const go = !run.grounded && sp > 15 && !run.over && !run.beating && !(an.flapOn > 0); if (dt > 0) { for (const p of an.tr) p.a += dt; while (an.tr.length && an.tr[0].a > 0.75) an.tr.shift(); if (go) { const tip = at([f.body[0] - 74, 14]); an.tr.push({ x: tip[0], y: tip[1], a: 0, s: clamp((sp - 15) / 16, 0, 1) }); if (an.tr.length > 60) an.tr.shift(); } }
    const tr = an.tr; if (tr.length > 2) { g.lineCap = 'round'; for (let i = 1; i < tr.length; i++) { const p = tr[i - 1], q = tr[i], u = 1 - q.a / 0.75; if (u <= 0 || Math.hypot(p.x - q.x, p.y - q.y) > 4) continue; g.strokeStyle = 'rgba(255,255,255,' + (0.34 * u * q.s) + ')'; g.lineWidth = Math.max(0.6, v.k * 0.13 * u); g.beginPath(); g.moveTo(X(v, p.x), Y(v, p.y)); g.lineTo(X(v, q.x), Y(v, q.y)); g.stroke(); } }
  }
  /* the Eikar's long scarf */
  function ribbon(g, v, set, sx, sy, run, t, dt) {
    const N = 10, seg = 0.25; if (scarf.length !== N || Math.hypot(scarf[0].x - sx, scarf[0].y - sy) > 6) { scarf.length = 0; for (let i = 0; i < N; i++) scarf.push({ x: sx - i * seg, y: sy }); }
    if (dt > 0) { const wx = -run.vx * 0.35 - 2.5, wy = -run.vy * 0.35 - 1.2; scarf[0].x = sx; scarf[0].y = sy; for (let i = 1; i < N; i++) { const p = scarf[i], q = scarf[i - 1]; p.x += (run.vx + wx) * dt; p.y += (run.vy + wy) * dt + Math.sin(t * 13 - i * 1.15) * (CALM ? 0 : 0.028) * Math.min(1.4, Math.hypot(run.vx, run.vy) / 12); const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; p.x = q.x + dx / d * seg; p.y = q.y + dy / d * seg; } }
    const L = set.L, c = mul(hx('#d23a24'), L.sun.map((q, i) => q * 0.75 + L.amb[i] * 0.45)), w = v.k * 0.055, up = [], dn = []; for (let i = 0; i < N; i++) { const a = scarf[Math.max(0, i - 1)], b = scarf[Math.min(N - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ww = w * (0.8 + 1.5 * i / N) * (i === N - 1 ? 0.5 : 1), x = X(v, scarf[i].x), y = Y(v, scarf[i].y); up.push([x + dy / d * ww, y + dx / d * ww]); dn.push([x - dy / d * ww, y - dx / d * ww]); }
    g.beginPath(); g.moveTo(up[0][0], up[0][1]); for (const p of up) g.lineTo(p[0], p[1]); for (const p of dn.reverse()) g.lineTo(p[0], p[1]); g.closePath(); g.fillStyle = css(c); g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(40,8,8,.55)'; g.stroke();
  }
  /* what the ride throws up as it goes: dust, grass, spray, snow */
  const KICK = { downs: '#cbb890', road: '#cbb088', canyon: '#e2a878', marsh: '#8a8474', ridge: '#a8a49a', ember: '#6a5450', frost: '#f4f8ff', skyroot: '#b8a47c' };
  let feet = 0;
  function wake(run, dt, id) {
    if (!dt || run.over === 'space') return; const land = run.land, gh = land.h(run.x), hag = run.y - gh - run.r, sp = Math.hypot(run.vx, run.vy), col = KICK[id] || KICK.downs; const cut = land.cutAt(run.x), wet = cut && cut.kind === 'pool';
    if (!run.grounded && hag < 4.5 && sp > 12) { const n = dt * (1 - hag / 4.5) * sp * 1.7; for (let i = 0; i < n + Math.random() - 0.5; i++) { const x = run.x - Math.random() * 3; if (wet) A.burst('dot', x, cut.rim + 0.1, 1, { col: '#cfe4f4', speed: 5, size: 0.09, life: 0.6, dir: 2, spread: 1, vx: run.vx * 0.4 }); else { A.burst('dust', x, land.h(x) + 0.1, 1, { col, speed: 1.6, size: 0.24, g: 0, life: 0.9, vx: run.vx * 0.35 }); if (Math.random() < 0.6) A.burst('blade', x, land.h(x) + 0.4, 1, { col: id === 'frost' ? '#ffffff' : id === 'ember' ? '#ff9a4a' : id === 'canyon' ? '#d8a860' : '#8aa848', speed: 5, size: 0.15, g: 0, life: 1.1, vx: run.vx * 0.45 }); } } }
    if (run.grounded && sp > 1.5) { feet += sp * dt; if (feet > 1.1) { feet = 0; A.burst('dust', run.x - 0.6, gh + 0.1, 2, { col, speed: 1.5, size: 0.2, g: 0, life: 0.7, vx: run.vx * 0.2 }); } }
    if (run.beating && !run.grounded && hag < 9 && Math.random() < dt * 9) A.burst('dust', run.x + (Math.random() - 0.5) * 5, gh + 0.1, 2, { col, speed: 2.4, size: 0.24, g: 0, life: 1, spread: 3 });
  }
  /* what happened in the ride: a push on the camera, a squash of the body, bits flying */
  A.onEvent = function (e, run, P, v, anim) {
    const id = run.stage.id, col = KICK[id] || KICK.downs, hit = a => { anim.sv = (anim.sv || 0) + a; };
    if (e.k === 'smash') { A.burst('dust', P.head[0] + 1, P.head[1], 14, { col: '#c0b6a6', speed: 5, size: 0.4, g: 0, life: 1.2, spread: 5 }); A.burst('spark', P.head[0] + 0.6, P.head[1], 9, { speed: 9, size: 0.12, life: 0.45, spread: 5 }); v.punch = 1; hit(5); }
    else if (e.k === 'smack' || e.k === 'vault') { v.punch = 0.7; const b = LR.smackBall(run); A.burst('dust', b.x, b.y, 10, { col, speed: 4, size: 0.34, g: 0, life: 1, spread: 5 }); A.burst('spark', b.x, b.y, 6, { speed: 7, size: 0.1, life: 0.35, spread: 6 }); anim.tv = (anim.tv || 0) + 420; }
    else if (e.k === 'swing') anim.tv = (anim.tv || 0) + 620;
    else if (e.k === 'prey') { v.punch = 0.35; hit(-2.4); }
    else if (e.k === 'launch' || e.k === 'takeoff') { A.burst('dust', run.x - 1, run.y - run.r, 12, { col, speed: 4, size: 0.4, g: 0, life: 1.2, dir: Math.PI * 0.8, spread: 2.4 }); hit(-3); }
    else if (e.k === 'swoop' || e.k === 'loop') { v.punch = 0.5; }
    else if (e.k === 'end') { if (run.over === 'sank') A.burst('dot', run.x, run.y, 26, { col: '#dcecf8', speed: 11, size: 0.14, life: 1.1, spread: 1.4 }); else if (run.over !== 'space' && run.over !== 'quit') A.burst('dust', run.x, run.land.h(run.x) + 0.2, 18, { col, speed: 6, size: 0.5, g: 0, life: 1.8, spread: 3.1 }); hit(6); }
  };
  A.onLand = function (run, vy, v, anim) { const id = run.stage.id, col = KICK[id] || KICK.downs, n = clamp(-vy, 4, 18), y = run.land.h(run.x) + 0.1; anim.sv = (anim.sv || 0) + n * 0.34; anim.tv = (anim.tv || 0) + n * 22; for (const d of [-1, 1]) A.burst('dust', run.x + d, y, Math.round(n * 0.8), { col, speed: 2 + n * 0.45, size: 0.34, g: 0, life: 1.1, dir: d > 0 ? 0.25 : Math.PI - 0.25, spread: 0.7, vx: run.vx * 0.3 }); A.burst('blade', run.x, y + 0.3, Math.round(n * 0.7), { col: id === 'frost' ? '#ffffff' : '#7f9c44', speed: 5, size: 0.16, g: 0, life: 1.2, spread: 2.6 }); };

  /* ================= weather ================= */
  let boltT = 4, bolt = null;
  function weather(g, v, set, t, dt, run) {
    const W = v.W, H = v.H, kind = set.m.wx, D = glowDot(), hi = 1 - clamp((v.cy - 200) / 200, 0, 1); if (hi <= 0) return; const q = A.quality >= 2 ? 1 : A.quality >= 1 ? 0.6 : 0.35, L = set.L, wrap = (a, m) => ((a % m) + m) % m;
    if (kind === 'rain') { const wx = -0.32 - clamp(run.vx, 0, 40) * 0.028, n = Math.round(150 * q); for (const lay of [0, 1]) { g.strokeStyle = 'rgba(214,226,238,' + (lay ? 0.34 : 0.18) * hi + ')'; g.lineWidth = lay ? 1.5 : 0.9; g.beginPath(); for (let i = lay; i < n; i += 2) { const sp = (lay ? 1500 : 950) * (0.8 + 0.4 * hash(71, i)), y = wrap(hash(67, i) * H + t * sp, H + 60) - 30, x = wrap(hash(61, i) * (W + 300) - v.cx * v.k * (lay ? 1 : 0.5) + wx * y * 0.5, W + 300) - 100, l = lay ? 26 : 15; g.moveTo(x, y); g.lineTo(x + wx * l, y + l); } g.stroke(); }
      if (!CALM && dt) { boltT -= dt; if (boltT <= 0) { boltT = 5 + Math.random() * 8; const x = W * (0.15 + Math.random() * 0.7); bolt = { t: 0.42, p: [[x, 0]] }; for (let i = 1; i < 13; i++) bolt.p.push([bolt.p[i - 1][0] + (Math.random() - 0.5) * W * 0.05, H * 0.55 * i / 12]); } }
    } else if (kind === 'snow') { for (let i = 0; i < 130 * q; i++) { const d = 0.35 + hash(71, i), s = 2 + d * 5, y = wrap(hash(67, i) * H + t * 46 * d, H + 20) - 10, x = wrap(hash(61, i) * W * 1.3 - v.cx * v.k * 0.55 * d + Math.sin(t * 0.8 + i) * 20, W + 40) - 20; g.globalAlpha = (0.35 + 0.5 * hash(73, i)) * hi; g.drawImage(D.w, x - s, y - s, s * 2, s * 2); } }
    else if (kind === 'embers' || kind === 'fireflies' || kind === 'motes' || kind === 'dust') { const em = kind === 'embers', ff = kind === 'fireflies', n = (em ? 80 : ff ? 34 : 44) * q, im = em ? D.e : ff ? D.f : D.g; g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const d = 0.3 + hash(71, i), y = em ? wrap(hash(67, i) * H - t * 46 * d, H + 20) - 10 : wrap((ff ? 0.42 + 0.5 * hash(67, i) : hash(67, i)) * H + Math.sin(t * 0.5 * d + i) * 24, H), x = wrap(hash(61, i) * W * 1.3 - v.cx * v.k * 0.4 * d + Math.sin(t * 0.7 + i) * 22, W + 40) - 20, s = (em ? 4 : ff ? 9 : 3.4) * (0.6 + d); g.globalAlpha = hi * (ff ? clamp(Math.sin(t * 1.6 + i * 2.3) * 1.2, 0, 1) : em ? 0.75 : 0.20 * (1 - L.night * 0.6)); g.drawImage(im, x - s, y - s, s * 2, s * 2); } g.globalCompositeOperation = 'source-over'; }
    if (kind === 'leaves') { const cs = set.leafC || (set.leafC = ['#b8c84a', '#e0a83c', '#8aa83a'].map(c => css(mul(hx(c), L.sun.map((s, i) => s * 0.7 + L.amb[i] * 0.4))))); for (let i = 0; i < 34 * q; i++) { const d = 0.5 + hash(71, i) * 0.8, y = wrap(hash(67, i) * H + t * 34 * d + Math.sin(t + i) * 14, H + 30) - 15, x = wrap(hash(61, i) * W * 1.3 - v.cx * v.k * 0.7 * d - t * 30 * d, W + 40) - 20; g.save(); g.translate(x, y); g.rotate(t * d * 1.4 + i); g.scale(1, 0.25 + 0.75 * Math.abs(Math.sin(t * 2 * d + i))); g.globalAlpha = 0.85 * hi; g.fillStyle = cs[i % 3]; g.beginPath(); const s = 4 + d * 3.4; g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.7, s, 0); g.quadraticCurveTo(0, s * 0.7, -s, 0); g.fill(); g.restore(); } }
    g.globalAlpha = 1;
  }
  function lightning(g, v, dt) { if (!bolt) return; bolt.t -= dt; if (bolt.t <= 0) { bolt = null; return; } const a = Math.pow(bolt.t / 0.42, 2) * (bolt.t > 0.25 && bolt.t < 0.3 ? 0.4 : 1); g.fillStyle = 'rgba(214,226,255,' + a * 0.26 + ')'; g.fillRect(0, 0, v.W, v.H * 0.8); g.lineJoin = 'round'; for (const [w, c] of [[9, 'rgba(150,180,255,' + a * 0.3 + ')'], [2.4, 'rgba(255,255,255,' + a + ')']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); bolt.p.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); } }
  /* the air rushing by, when you are really going */
  function rush(g, v, run, t) {
    const sp = Math.hypot(run.vx, run.vy), a = clamp((sp - 21) / 20, 0, 1) * (run.grounded ? 0.3 : 1); if (a <= 0 || CALM) return; const an = Math.atan2(-run.vy, run.vx), c = Math.cos(an), s = Math.sin(an), D = Math.hypot(v.W, v.H); g.lineCap = 'round';
    for (let i = 0; i < 20; i++) { const u = ((hash(5, i) + t * (1.1 + hash(7, i)) * (0.7 + a)) % 1), w = (hash(9, i) - 0.5) * D, d = (0.5 - u) * D * 1.2, x = v.W / 2 + c * d - s * w, y = v.H / 2 + s * d + c * w, l = 50 + 130 * a * hash(11, i); g.strokeStyle = 'rgba(255,255,255,' + 0.20 * a * Math.sin(u * Math.PI) + ')'; g.lineWidth = 1 + hash(13, i) * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - c * l, y - s * l); g.stroke(); }
  }

  /* ================= one frame ================= */
  A.frame = function (g, v, run, t, dt, anim) {
    const S = run.stage, set = scene(run, v.W, v.H, dt), P = T.PAL[S.id] || T.PAL.downs, k0 = v.k, W = v.W, H = v.H; TW.quality = A.quality; stepFx(dt, run.land); wake(run, dt, S.id);
    const sh = v.shake * v.shake * (CALM ? 0.15 : 1) * 11; v.sx = sh ? (Math.sin(t * 61) + Math.sin(t * 97 + 1)) * sh * 0.6 : 0; v.sy = sh ? (Math.sin(t * 71 + 2) + Math.sin(t * 113)) * sh * 0.6 : 0; if (v.punch > 0 && !CALM) v.k = k0 * (1 + 0.035 * v.punch * v.punch);
    g.imageSmoothingQuality = 'medium'; backdrop(g, v, set, t, 1); if (OLD) backdrop(g, v, OLD, t, sm(0, 1, oldT));
    lightning(g, v, dt); nearClouds(g, v, set, t, false, run);
    const k = v.k, x0 = v.cx - W * 0.5 / k - 30, x1 = v.cx + W * 0.5 / k + 30, segs = run.land.segsIn(x0, x1); g.globalCompositeOperation = 'lighter'; T.thermals(g, v, run, t); g.globalCompositeOperation = 'source-over';
    for (const sg of segs) for (const o of sg.trees) tree(g, v, set, o, P, t);
    ground(g, v, run, set, t); T.pools(g, v, run, t); start(g, v, run, set, t, dt); markers(g, v, set, run, t);
    for (const sg of segs) for (const o of sg.rocks) stone(g, v, set, o, P);
    const tc = T.TCOL[LR.toothValue(run.dist)], D = glowDot();
    for (const sg of segs) for (const tt of sg.teeth) if (!tt.got) { const x = X(v, tt.x), y = Y(v, tt.y + Math.sin(t * 3 + tt.x) * 0.15); if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue; const star = tt.sky >= 12, r = k * (star ? 2.4 : tt.sky ? 1.5 : 1.1) * (1 + 0.12 * Math.sin(t * 4 + tt.x)); g.globalAlpha = star ? 0.9 : 0.5; g.drawImage(D[tt.sky ? 'w' : 'g'], x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; T.tooth(g, x, y, k * (star ? 0.85 : tt.sky ? 0.7 : 0.6), star ? T.STAR : tt.sky >= 4 ? T.SKY4 : tt.sky ? T.SKY2 : tc); }
    for (const sg of segs) for (const p of sg.prey) T.prey(g, v, p, t);
    lutut(g, v, run, set, anim, t, dt);
    if (run.rider) { const R = run.rider; T.fall(g, R, X(v, R.x), Y(v, R.y), k); T.aagac(g, X(v, R.hat.x), Y(v, R.hat.y), 0.32 * k); }
    T.smackFx(g, v, run, t); grass(g, v, run, set, t, 1); drawFx(g, v, set); nearClouds(g, v, set, t, true, run); weather(g, v, set, t, dt, run); foreground(g, v, set); rush(g, v, run, t);
    if (A.quality >= 1 && set.L.sunI > 0.3) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.44 * (1 - set.L.night * 0.6) * (1 - set.L.over) * (CALM ? 1 : 0.88 + 0.12 * Math.sin(t * 0.4)) * (1 - clamp((v.cy - 300) / 400, 0, 1)); g.drawImage(set.rays, 0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    g.drawImage(set.vig, 0, 0, W, H);
    g.textAlign = 'center'; for (const p of A.popText) { const u = clamp(p.age / 0.16, 0, 1), s = Math.max(17, Math.min(26, k * 1.15)) * (u < 1 ? 0.6 + 0.55 * u : 1.15 - 0.15 * clamp((p.age - 0.16) / 0.12, 0, 1)); g.globalAlpha = clamp((1.7 - p.age) * 2, 0, 1); g.font = '700 ' + s.toFixed(1) + 'px Georgia, serif'; const x = clamp(X(v, p.x), 130, W - 130), y = clamp(Y(v, p.y), 100, H - 40); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,12,22,.72)'; g.strokeText(p.text, x, y); g.fillStyle = p.col; g.fillText(p.text, x, y); }
    g.globalAlpha = 1; v.k = k0;
  };

  /* ================= pictures for the roost ================= */
  const VISTA = new Map();
  function vista(id, big) {
    const key = id + (big ? '+' : ''); if (VISTA.has(key)) return VISTA.get(key); const m = M[id] || M.downs, L = lightOf(id, m.at + 0.01), w = big ? 1120 : 480, h = big ? 460 : 240, z = h / 240, c = off(w, h), g = c.getContext('2d'), lf = m.leaf; g.drawImage(B.draw('sky', w, h, L, { seed: 1 + hash(3, id.length) * 6 }), 0, 0);
    const cl = B.draw('cloud', 320 * (big ? 1.7 : 1), 190 * (big ? 1.7 : 1), L, { seed: 2.3 }); g.globalAlpha = 0.9; g.drawImage(cl, 20 * z, 6 * z, 190 * z, 104 * z); g.drawImage(cl, w - 180 * z, -14 * z, 150 * z, 84 * z); g.globalAlpha = 1;
    m.far.forEach((o, i) => { const im = B.draw('strip', big ? 2048 : 1024, big ? 512 : 256, L, { a: lf.a, b: lf.b, c: o.kind === 3 ? hx('#2e1c10') : lf.c, d: o.kind === 3 ? hx('#80583a') : lf.d, ...o, seed: 3 + i * 9.1 + id.length }), hh = Math.min(1.05, o.hh * 1.12) * h, yb = (o.yb + 0.03) * h; g.drawImage(im, -hh * (0.5 + i * 0.35), yb - hh, hh * 4, hh); });
    if (m.trees[0] !== 5) { const tr = B.draw('tree', big ? 440 : 240, big ? 502 : 274, L, { kind: m.trees[0], seed: 4, tree: m.trees[0] === 1 ? 0.022 : 0.032, snow: m.snow || 0, a: lf.a, b: lf.b, c: hx('#22150c'), d: hx('#83603e') }); g.drawImage(tr, big ? w * 0.86 : w * 0.72, h * 0.28, h * 0.70, h * 0.80); }
    VISTA.set(key, c); return c;
  }
  A.thumb = function (cv, id) { try { const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(vista(id), 0, 0, cv.width, cv.height); } catch (e) { /* no picture, no harm */ } };
  A.portrait = function (cv, kind, stage) {
    const id = typeof stage === 'string' ? stage : 'downs', n = 'glide_r', im = T.ready('lutut', n), K = LR.KINDS[kind], g = cv.getContext('2d'), W = cv.width, H = cv.height, m = M[id] || M.downs; if (!im) { const w = T.img('lutut', n); if (w) w.addEventListener('load', () => A.portrait(cv, kind, stage), { once: true }); return; }
    const wide = W / H > 2, v = vista(id, wide), s = Math.max(W / v.width, H / v.height); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(v, (W - v.width * s) / 2, (H - v.height * s) / 2, v.width * s, v.height * s);
    const set = { L: lightOf(id, m.at + 0.01), lit: new Map() }, pic = lit(set, n), f = MF.lutut[n], sc = (wide ? W * 0.40 : W * 0.80) / f.w * clamp(0.55 + K.scale * 0.36, 0.7, 1.05); g.save(); g.translate(W * (wide ? 0.63 : 0.5), H * (wide ? 0.44 : 0.50)); g.rotate(-0.08); g.drawImage(pic, -f.w * sc / 2, -f.h * sc / 2, f.w * sc, f.h * sc); g.restore();
  };
  /* for looking things over: the light and the hour */
  A.lightOf = lightOf; A.start = () => B.start();
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   PUNK RACES — js/pr_art.js
   The race on the screen. The pictures themselves are painted by
   js/pr_paint.js (skies, woods, trees, earth) and js/pr_punk.js (the
   Punks and their riders); this file puts them together, moves the
   camera, and lets off the dust, leaves, sparks and splashes.

   From back to front: the sky, the clouds, the mountains, three depths
   of wood with mist and sunbeams between them, the trees you swing
   from, the road, the Punks, and dark leaves close to the eye.

   Almost all of the painting happens once per race (A.prepare), into
   off-screen canvases. A frame only puts them in place.
   ============================================================ */
(function () {
  'use strict';
  const PR = window.PR, FX = window.FX, K = PR.paint, PK = PR.punk;
  const A = PR.art = {};
  const TAU = Math.PI * 2, clamp = K.clamp, lerp = K.lerp, ss = K.ss, css = K.css, mix = K.mix, hash = K.hash, R0 = PR.PUNK_R;
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  /* ---------------- the look of each track ---------------- */
  A.THEMES = {
    farm: { sky: ['#5f9fd8', '#a9d2ee', '#f6e6be'], mtn: ['#7d93b4', '#a9b9cf'], hill: '#7f9e5c', hillTree: '#5f8448', near: '#466a30',
      ground: '#7a5434', dirt: ['#6e4a2c', '#8a6040', '#5a3a22'], grass: ['#6aa83e', '#8cc452', '#a8d86a'], trunk: '#6e4a2a', bark: ['#5a3a20', '#7a5634', '#3e2814'],
      leaf: ['#2f6a2c', '#4a8a3a', '#6aa84a', '#a6d870'], water: ['#6aa8d8', '#2a5a8a'], shape: 'round', fruit: '#f2a234', flowers: ['#ffffff', '#ffd84a', '#ff8aa0', '#b08aff'], rock: '#8a8478', ambient: 'petals', snow: false },
    forest: { sky: ['#4f8cc4', '#9cc6e0', '#e0ecd2'], mtn: ['#6a8aa0', '#98b2c0'], hill: '#5a7c4a', hillTree: '#3e6236', near: '#2e4a26',
      ground: '#5a4026', dirt: ['#4e3420', '#6a4a2e', '#3a2616'], grass: ['#4e8a32', '#6aa83e', '#8cc452'], trunk: '#5a3c22', bark: ['#4a2e18', '#6a4a2c', '#2e1c0e'],
      leaf: ['#1f4e22', '#2f6a2c', '#4a8a3a', '#8ac25a'], water: ['#5a98c0', '#1e4a6e'], shape: 'round', fruit: '#f2a234', flowers: ['#ffffff', '#ffe080'], rock: '#7a766c', ambient: 'leaves', snow: true },
    river: { sky: ['#6aaee0', '#b6dcf2', '#f0f6f4'], mtn: ['#7a98b0', '#b4c8d4'], hill: '#5a8068', hillTree: '#2e5a44', near: '#1e3e30',
      ground: '#5a4a38', dirt: ['#4e4030', '#6a5844', '#3a2e22'], grass: ['#5a904a', '#74aa5a', '#94c470'], trunk: '#4e3a26', bark: ['#3e2c1a', '#5e4a32', '#2a1c10'],
      leaf: ['#173e2c', '#244e36', '#2f6a44', '#5a9a6a'], water: ['#7ac0e8', '#1e5a8a'], shape: 'pine', fruit: '#f2a234', flowers: ['#ffffff', '#a0d0ff'], rock: '#8a8a84', ambient: 'leaves', snow: true },
    mist: { sky: ['#7e8a96', '#b4bcc4', '#dde2e6'], mtn: ['#9aa4ae', '#c4cad0'], hill: '#7a8682', hillTree: '#5a6a66', near: '#3a4644',
      ground: '#4a4e44', dirt: ['#3e423a', '#545a4e', '#2e322a'], grass: ['#5a6e54', '#6e8268', '#8a9a80'], trunk: '#3e3a36', bark: ['#2e2a26', '#4e4a44', '#1e1a16'],
      leaf: ['#2e4040', '#3e5050', '#4e6262', '#7a9090'], water: ['#8aa4b4', '#3a5464'], shape: 'pine', fruit: '#f0b040', flowers: ['#e8eef0'], rock: '#8a8e8c', ambient: 'motes', snow: true, fogged: true },
    spires: { sky: ['#4a7ccc', '#9cbce6', '#f6dcb0'], mtn: ['#8a7a9a', '#b8a8b8'], hill: '#8a7a6a', hillTree: '#4a6a3e', near: '#3a4a2e',
      ground: '#6a5a48', dirt: ['#5a4a3a', '#7a6650', '#3e3228'], grass: ['#6a8a3e', '#86a44e', '#a2bc62'], trunk: '#5a3a26', bark: ['#4a2e1c', '#6e4c32', '#2e1c10'],
      leaf: ['#1f4a2a', '#2f5e34', '#4a7a44', '#8aae62'], water: ['#5a8ac0', '#1e3e6e'], shape: 'spire', fruit: '#f2a234', flowers: ['#ffd84a', '#ffffff'], rock: '#9a8a7a', ambient: 'leaves', snow: true },
    ash: { sky: ['#1a1218', '#4a2420', '#c8643a'], mtn: ['#3a2426', '#5a3430'], hill: '#2e2224', hillTree: '#1a1414', near: '#120c0c',
      ground: '#241c1a', dirt: ['#1e1614', '#2e2420', '#120c0a'], grass: ['#3a2e26', '#4a3a30', '#5a463a'], trunk: '#1a1412', bark: ['#120c0a', '#2a201c', '#080404'],
      leaf: ['#2a1e18', '#3a2a22', '#4a342a', '#6a4a3a'], water: ['#ffb040', '#c83a10'], shape: 'dead', fruit: '#ffd040', flowers: [], rock: '#3a302c', ambient: 'embers', snow: false, lava: true },
    jungle: { sky: ['#3a8a7a', '#8ac4a6', '#e0eea8'], mtn: ['#4a7a6a', '#7aa490'], hill: '#3a6a46', hillTree: '#1f4e2e', near: '#123a1e',
      ground: '#3a4224', dirt: ['#2e3420', '#444c2e', '#1e2414'], grass: ['#3e7a2a', '#5a9a32', '#82bc44'], trunk: '#4a3a22', bark: ['#3a2a16', '#5a4628', '#22180c'],
      leaf: ['#0f4a22', '#1f6a32', '#3a8a3a', '#8ad04a'], water: ['#5a9a7a', '#1a4a3a'], shape: 'jungle', fruit: '#ff6aa0', flowers: ['#ff5a8a', '#ffd040', '#c060ff'], rock: '#5a6050', ambient: 'motes', snow: false },
    fair: { sky: ['#5ea4e8', '#a6d0f4', '#ffe8c0'], mtn: ['#8a9ab8', '#b8c4d4'], hill: '#88a060', hillTree: '#5a8448', near: '#4a6a30',
      ground: '#7a5434', dirt: ['#6e4a2c', '#8a6040', '#5a3a22'], grass: ['#6aa83e', '#8cc452', '#a8d86a'], trunk: '#6e4a2a', bark: ['#5a3a20', '#7a5634', '#3e2814'],
      leaf: ['#2f6a2c', '#4a8a3a', '#6aa84a', '#a6d870'], water: ['#6aa8d8', '#2a5a8a'], shape: 'round', fruit: '#f2a234', flowers: ['#ffffff', '#ffd84a', '#ff6a6a', '#6ab0ff'], rock: '#8a8478', ambient: 'confetti', snow: false, fair: true },
  };
  /* the time of day: where the light comes from, and what colour it is */
  A.MOODS = {
    dawn: { sky: ['#3a4a8c', '#d08aa0', '#ffd2a0'], sun: [0.16, 0.6], sunCol: '#ffd0a0', light: '#ffb890', grade: ['#ff9a78', 'soft-light', 0.28], shafts: 0.1, dark: 0.05, hazeCol: '#f0c0b0' },
    day: { sky: null, sun: [0.8, 0.16], sunCol: '#fff4d0', light: '#fff2c8', grade: ['#ffe8b8', 'soft-light', 0.14], shafts: 0.07, dark: 0, hazeCol: null },
    dusk: { sky: ['#2a2860', '#b45a5a', '#ffb050'], sun: [0.84, 0.64], sunCol: '#ffb060', light: '#ff9a50', grade: ['#ff7a40', 'soft-light', 0.34], shafts: 0.14, dark: 0.12, hazeCol: '#e0906a' },
    night: { sky: ['#04071a', '#0e1838', '#24305a'], sun: [0.76, 0.16], moon: true, sunCol: '#dfe8ff', light: '#9ab0ff', grade: ['#3848a8', 'multiply', 0.36], shafts: 0.025, dark: 0.34, hazeCol: '#2a3460' },
  };

  /* ================= little things that fly about ================= */
  const parts = [];
  A.parts = parts;
  function emit(x, y, n, o) {
    if (A.lowFx) n = Math.ceil(n * 0.5);
    for (let i = 0; i < n; i++) {
      const a = (o.ang != null ? o.ang : -Math.PI / 2) + (Math.random() - 0.5) * (o.spread == null ? 2.5 : o.spread), sp = (o.sp || 0) * (0.35 + Math.random() * 0.9);
      parts.push({ x: x + (o.jx ? (Math.random() - 0.5) * o.jx : 0), y: y + (o.jy ? (Math.random() - 0.5) * o.jy : 0), vx: Math.cos(a) * sp + (o.vx || 0), vy: Math.sin(a) * sp + (o.vy || 0),
        life: (o.life || 0.6) * (0.7 + Math.random() * 0.6), age: 0, r: (o.r || 3) * (0.6 + Math.random() * 0.8), col: o.col || '#fff', g: o.g == null ? 400 : o.g, k: (Math.random() * 97) | 0,
        kind: o.kind || 'dot', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 9, drag: o.drag == null ? 1.5 : o.drag, a: o.a == null ? 1 : o.a });
    }
  }
  const FX2 = A.fx = { shake: 0, flash: 0, kick: 0, hit: 0 };
  /* what a moment in the race looks like. u: whose it is; mine: the one the camera follows */
  A.event = function (e, th, u, mine) {
    th = th || A.THEMES.farm;
    const wet = P && P.m.weather === 'rain';
    if (u) PK.kick(u, e);
    const dust = (n, sp, r, life, dir) => emit(e.x, e.y - 4, n, { kind: wet ? 'drop' : 'dust', sp, r: wet ? 2.4 : r, life, g: wet ? 700 : -26, jx: 30, spread: 2.9, vx: dir || 0, a: 0.75, drag: 2.6 });
    const ring = (r, life, col, x, y) => parts.push({ x: x == null ? e.x : x, y: y == null ? e.y : y, vx: 0, vy: 0, life, age: 0, r, col, g: 0, k: 0, kind: 'ring', rot: 0, vr: 0, drag: 0, a: 1 });
    const v = u && PK.VIS[u.id], fallV = v ? Math.abs(v.vyWas || 0) : 300, gx = u ? u.vx * 0.25 : 0;
    switch (e.t) {
      case 'land': { const h = clamp(fallV / 700, 0.35, 1.3); dust(Math.round(7 * h) + 3, 150 * h, 15, 0.75, gx); emit(e.x, e.y - 3, Math.round(6 * h), { kind: 'blade', sp: 210 * h, r: 4, life: 0.7, g: 800, jx: 24, spread: 2, vx: gx }); if (mine) FX2.shake = Math.max(FX2.shake, 3 * h); break; }
      case 'thud': dust(20, 240, 20, 1.0, gx); emit(e.x, e.y, 12, { kind: 'chip', sp: 300, r: 3, life: 0.8, g: 900 }); if (mine) FX2.shake = Math.max(FX2.shake, 9); break;
      case 'botch': dust(22, 260, 20, 1.0, gx); emit(e.x, e.y - 40, 6, { col: '#fff0a0', sp: 110, r: 5, life: 0.95, g: 0, kind: 'star' }); if (mine) FX2.shake = Math.max(FX2.shake, 9); break;
      case 'jump': dust(5, 110, 11, 0.6, gx); emit(e.x, e.y + R0, 6, { kind: 'blade', sp: 150, r: 4, life: 0.6, g: 700, jx: 20 }); break;
      case 'splash': emit(e.x, e.y, 34, { col: th.lava ? '#ffc060' : null, sp: 430, r: 4, life: 0.95, kind: th.lava ? 'spark' : 'drop', spread: 1.5, g: 900, jx: 30 }); ring(64, 0.8, th.lava ? '#ffb050' : '#ffffff'); if (!th.lava) emit(e.x, e.y - 6, 9, { kind: 'mist', sp: 90, r: 20, life: 0.9, g: -30, jx: 50, a: 0.55 }); if (mine) FX2.shake = Math.max(FX2.shake, 5); break;
      case 'paddle': emit(e.x, e.y, 3, { col: th.lava ? '#ffb040' : null, sp: 120, r: 2.6, life: 0.5, kind: th.lava ? 'spark' : 'drop', g: 700 }); break;
      case 'clean': { const an = u ? Math.atan2(u.vy, u.vx) : -0.6; emit(e.x, e.y, 12, { col: '#ffe9a0', ang: an + Math.PI, spread: 0.9, sp: 430, r: 2.2, g: 0, life: 0.45, kind: 'spark' }); parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.42, age: 0, r: 58, col: '#fff0b8', g: 0, k: 0, kind: 'burst', rot: an, vr: 0, drag: 0, a: 1 }); if (mine) FX2.kick = Math.max(FX2.kick, 0.45); break; }
      case 'fruit': emit(e.x, e.y, 24, { col: th.fruit, sp: 300, r: 2.6, g: 120, life: 0.7, kind: 'spark', spread: TAU }); emit(e.x, e.y, 9, { kind: 'juice', col: th.fruit, sp: 200, r: 4, g: 800, life: 0.7, spread: TAU }); ring(56, 0.45, th.fruit); break;
      case 'boost': emit(e.x, e.y, 30, { col: '#ffd070', sp: 520, r: 2.8, g: 0, ang: Math.PI, spread: 0.8, life: 0.6, kind: 'spark' }); parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.5, age: 0, r: 96, col: '#ffdc8a', g: 0, k: 0, kind: 'burst', rot: u ? Math.atan2(u.vy, u.vx) : 0, vr: 0, drag: 0, a: 1 }); if (mine) { FX2.kick = 1; FX2.shake = Math.max(FX2.shake, 4); } break;
      case 'fall': dust(14, 170, 18, 1.1, 0); if (mine) FX2.shake = Math.max(FX2.shake, 7); break;
      case 'thorns': emit(e.x, e.y, 2, { kind: 'leaf', sp: 150, r: 5, life: 0.7 }); break;
      case 'venom': emit(e.x, e.y, 2, { col: '#b8f050', sp: 60, r: 2.6, g: -80, life: 0.9, kind: 'spark' }); break;
      case 'steam': emit(e.x, e.y, 2, { kind: 'mist', sp: 90, r: 24, g: -260, life: 1.0, a: 0.5 }); if (mine) FX2.shake = Math.max(FX2.shake, 3); break;
      case 'vine': emit(e.x, e.y, 9, { kind: 'leaf', sp: 130, r: 6, g: 190, life: 1.5, spread: TAU, jx: 36, jy: 18, drag: 2 }); if (P && P.kick) { let b = null, bd = 60; P.course.anchors.forEach(a => { const d = Math.hypot(a.x - e.x, a.y - e.y); if (d < bd) { bd = d; b = a; } }); if (b) P.kick.set(b, 1); } break;
      case 'snap': emit(e.x, e.y, 18, { kind: 'chip', sp: 300, r: 4, g: 900, life: 1.1, spread: TAU }); dust(6, 90, 14, 0.8, 0); if (mine) FX2.shake = Math.max(FX2.shake, 6); break;
      case 'trick': emit(e.x, e.y, 14 + Math.min(4, e.combo || 1) * 5, { col: e.combo > 1 ? '#9ae8ff' : '#fff0a0', sp: 330, r: 2.6, g: 0, life: 0.55, kind: 'spark', spread: TAU }); ring(62, 0.45, e.combo > 1 ? '#a8ecff' : '#fff0b0'); if (mine) FX2.kick = Math.max(FX2.kick, 0.3); break;
      case 'bump': emit(e.x, e.y, 7, { col: '#fff0b0', sp: 210, r: 4.4, g: 0, life: 0.5, kind: 'star', spread: TAU }); if (mine) FX2.shake = Math.max(FX2.shake, 5); break;
      case 'finish': for (let k = 0; k < 5; k++) emit(e.x, e.y - 60, 18, { col: ['#ff6a5a', '#ffd84a', '#5ad0ff', '#9aff6a', '#ff9ad8'][k], sp: 620, r: 5, g: 420, life: 2.4, kind: 'confetti', drag: 2.2, spread: 2 }); break;
    }
  };
  A.stepParts = function (dt) {
    let n = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]; p.age += dt; if (p.age > p.life) continue;
      p.vy += p.g * dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; if (p.kind !== 'drop' && p.kind !== 'chip' && p.kind !== 'juice') p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.kind === 'leaf' || p.kind === 'petal' || p.kind === 'confetti') p.vx += Math.sin(p.age * 4 + p.k) * 90 * dt;
      parts[n++] = p;
    }
    parts.length = n;
    if (n > 520) parts.splice(0, n - 520);
    FX2.shake = Math.max(0, FX2.shake - dt * (10 + FX2.shake * 5)); FX2.kick = Math.max(0, FX2.kick - dt * 1.9);
  };

  /* ================= the camera ================= */
  A.camera = { x: 0, y: 0, z: 1, vx: 0, vy: 0, vz: 0, lx: 0 };
  A.resetCamera = function (u) { const c = A.camera; c.x = u.x + 160; c.y = u.y - 60; c.z = 0; c.vx = c.vy = c.vz = 0; c.t = null; PK.clear(); FX2.shake = FX2.kick = 0; };
  A.indexCourse = function (course) {
    const by = {};
    course.anchors.forEach(a => { if (a.tree >= 0) (by[a.tree] = by[a.tree] || []).push(a); });
    course._tips = by;
  };
  const spring = (c, k, vk, to, w, dt) => { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { c[vk] += ((to - c[k]) * w * w - 2 * w * c[vk]) * h; c[k] += c[vk] * h; } };
  const baseZoom = (W, H) => H > W * 1.1 ? Math.min(W / 740, H / 900) : Math.min(W / 1180, H / 700);
  function moveCamera(f, course, W, H, dt) {
    const c = A.camera, sp = Math.hypot(f.vx, f.vy);
    const base = baseZoom(W, H);
    const zT = base * (1 - 0.20 * ss(420, 1500, sp)) * (1 - 0.07 * (f.boostT > 0 ? 1 : 0));
    let near = null, nd = 640; if (f.mode !== 'ground' || sp > 60) course.anchors.forEach(a => { const d = a.x - f.x; if (d > 40 && d < nd) { nd = d; near = a; } });
    const lead = clamp(f.vx * 0.26, -60, 260) + (near ? 40 : 0), hi = course.surface(f.x);
    const yT = Math.min(f.y, hi - 90) - 20 + clamp(f.vy * 0.05, -46, 60) + (near ? clamp((near.y - f.y) * 0.12, -40, 40) : 0);
    if (!c.z || !(dt >= 0)) { c.z = zT; c.x = f.x + lead; c.y = yT; return; }
    if (Math.abs(c.x - f.x) > 1600) { c.x = f.x + lead; c.y = yT; c.vx = f.vx; }
    /* the camera rides along at the Punk's own speed, and eases toward where it wants to look */
    c.lx += (lead - c.lx) * (1 - Math.exp(-dt * 2.6)); spring(c, 'y', 'vy', yT, 7.5, dt); spring(c, 'z', 'vz', zT, 3.2, dt);
    const tx = f.x + c.lx, dx = tx - c.x; c.x += dx * (1 - Math.exp(-dt * 13));
  }

  /* ================= painting a race's pictures ================= */
  let P = null;
  const glow = new FX.Glow();
  const store = [];                    // the last few places painted, so racing there again is instant
  A.prepare = function (race, W, H) {
    const m = race.course.mood, tr = race.track, key = tr.id + m.time + m.weather;
    if (P && P.key === key && P.course === race.course && P.W === W && P.H === H) return P;
    let S = store.find(s => s.key === key);
    if (!S) { S = paintLand(tr, m, key, W, H); store.unshift(S); while (store.length > 2) store.pop(); }
    if (!S.sky || S.skyW !== W || S.skyH !== H) { const k = Math.min(1, 1400 / Math.max(W, H)); S.sky = K.sky(S.L, tr.seed, W * k, H * k, S.th); S.skyW = W; S.skyH = H; S.vig = K.vignette(W, H, S.L.deep, S.L.moon ? 0.72 : 0.5); }
    P = Object.create(S); P.course = race.course; P.W = W; P.H = H; P.m = m; P.kick = new Map(); P.pat = {};
    A.P = P;
    return P;
  };
  function paintLand(tr, m, key, W, H) {
    const th = A.THEMES[tr.theme], L = K.light(th, m), sd = tr.seed, S = { key, th, L };
    const small = Math.max(W, H) * Math.min(2, window.devicePixelRatio || 1) < 1100 || A.lowFx, q = small ? 1 : 1.35;
    if (tr.theme === 'farm') th.orchard = true;
    S.ramp = K.ramp(L, th.leaf);
    const kind = th.shape === 'pine' ? 'needle' : th.shape === 'jungle' ? 'broad' : 'leaf';
    S.dabs = K.dabs(S.ramp, kind, q, sd);
    S.crowns = []; for (let i = 0; i < 4; i++) S.crowns.push(th.shape === 'dead' ? K.deadCrown(L, th, q, sd + i * 31) : K.crown(L, th, S.dabs, q, sd + i * 31));
    S.trunks = [K.trunk(L, th, q, sd), K.trunk(L, th, q, sd + 9)];
    S.limbs = [K.limb(L, th, S.dabs, q, sd + 1, false), K.limb(L, th, S.dabs, q, sd + 2, false)];
    S.dead = K.limb(L, th, S.dabs, q, sd + 3, true);
    const lv = th.shape !== 'dead';
    S.bushes = lv ? [0, 1, 2, 3].map(i => K.bush(L, th, S.dabs, q, sd + 40 + i)) : null;
    S.ferns = lv ? [0, 1].map(i => K.fern(L, th, q, sd + 50 + i)) : null;
    S.rocks = [0, 1, 2].map(i => K.rock(L, th, q, sd + 60 + i));
    S.sprigs = lv ? [0, 1, 2, 3, 4].map(i => K.sprig(L, th, q, sd + 70 + i)) : null;
    const farm = tr.theme === 'farm' || th.fair; S.fence = farm ? K.fence(L, q) : null; S.hay = farm ? K.hay(L, q, sd) : null;
    S.earth = K.earth(L, th, small ? 0.6 : 0.8, sd); S.turf = K.turf(L, th, q, sd + 5, false); S.tall = lv ? K.turf(L, th, q, sd + 6, true) : null;
    S.clouds = K.clouds(L, th, sd, m.weather === 'rain' || th.lava);
    S.mtn = K.mountains(L, th, sd);
    const extra = scenery(tr, th, L, S);
    const tall = th.shape === 'pine' ? 1.15 : th.shape === 'spire' ? 1.2 : 1;
    S.w1 = K.woods(L, th, S, { w: 1100, h: 340, ground: 0.66, n: 34, scale: 0.20, haze: 0.66, near: 0.15, seed: sd + 1, tall, bush: true, fields: farm, extra: extra[0] });
    S.w2 = K.woods(L, th, S, { w: 1300, h: 580, ground: 0.76, n: 17, scale: 0.42, haze: 0.44, near: 0.4, seed: sd + 2, tall, bush: true, extra: extra[1] });
    S.w3 = K.woods(L, th, S, { w: 1500, h: 900, ground: 0.85, n: 9, scale: 0.78, haze: 0.20, near: 0.7, seed: sd + 3, tall: tall * 1.1, bush: true });
    S.beams = L.shafts > 0.05 ? K.beams(L, sd) : null;
    S.mist = K.mist(mix(L.haze, L.sunCol, 0.3), sd, th.fogged ? 0.85 : 0.5); S.fogC = mix(L.haze, L.moon ? '#54688a' : '#f4f6f6', 0.3);
    S.fogM = th.fogged ? K.mist(S.fogC, sd + 4, 1) : null;
    const puffs = [0, 1, 2].map(K.puff), dust = L.tone(mix(th.dirt[1], '#e0c8a0', 0.4), 0.85), steam = L.tone('#f2f4f4', 0.95);
    S.dust = puffs.map(p => K.dye(p, dust)); S.steam = puffs.map(p => K.dye(p, th.lava ? L.tone('#d8b0a0', 0.9) : steam)); S.smoke = puffs.map(p => K.dye(p, L.tone('#54484a', 0.5)));
    S.halo = K.glowDot(L.sunCol, 256); S.dot = K.glowDot('#ffffff', 48);
    const sc = S.shadow = FX.canvas(128, 32), sg = sc.getContext('2d'); sg.scale(1, 0.25); const gr = sg.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, css(L.deep, 0.95)); gr.addColorStop(0.55, css(L.deep, 0.6)); gr.addColorStop(1, css(L.deep, 0)); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
    S.leaves = [1, 2, 3, 4].map(t => { const c = FX.canvas(24, 14), g = c.getContext('2d'); const col = lv ? S.ramp[t] : L.tone('#6a5a50', t / 4); g.fillStyle = css(col); g.beginPath(); g.moveTo(1, 7); g.quadraticCurveTo(11, -3, 23, 7); g.quadraticCurveTo(11, 17, 1, 7); g.fill(); g.strokeStyle = css(mix(col, '#000000', 0.3), 0.7); g.beginPath(); g.moveTo(1, 7); g.lineTo(21, 7); g.stroke(); return c; });
    S.near = lv ? [0, 1].map(i => K.soften(K.fern(L, th, 1.5, sd + 90 + i, true).c, 3)) : null;
    /* leaves hanging close overhead, out of focus */
    if (lv) S.over = [0, 1].map(i => { const D2 = K.dabs([0, 1, 2, 3, 4, 5, 6].map(t => K.mul(L.deep, [1 + t * 0.14, 1 + t * 0.15, 1 + t * 0.12])), kind, 1, sd + i), c = FX.canvas(520, 170), r = PR.rng(sd + i * 7 + 3); K.foliage(c.getContext('2d'), D2, r, [0, 1, 2, 3, 4, 5].map(k => ({ x: 84 + k * 66 + r() * 20, y: 6 + r() * 24, r: 40 + r() * 28, sq: 0.9 })), L, 0.6, 1.25); return K.soften(c, 3); });
    S.lantern = lantern(L); S.fruitImg = fruitPic(th, L); S.lk = L.time;
    S.bramble = bramble(L); S.gate = {};
    S.waterCol = [mix(L.sky[3], th.water[0], 0.42), L.tone(th.water[1], 0.5), L.tone(mix(th.water[1], '#04121c', 0.55), 0.3)];
    return S;
  }
  /* things of each place that stand among the far trees */
  function scenery(tr, th, L, S) {
    const none = [null, null], id = tr.theme;
    const hut = (g, x, y, s, wall, roof, lit) => {
      g.fillStyle = css(L.tone(wall, 0.35)); g.fillRect(x - 24 * s, y - 26 * s, 48 * s, 28 * s); g.fillStyle = css(L.tone(wall, 0.85)); g.fillRect(L.dir > 0 ? x + 2 * s : x - 24 * s, y - 26 * s, 22 * s, 28 * s);
      g.fillStyle = css(L.tone(roof, 0.4)); g.beginPath(); g.moveTo(x - 32 * s, y - 24 * s); g.quadraticCurveTo(x - 12 * s, y - 38 * s, x - 2 * s, y - 58 * s); g.quadraticCurveTo(x + 14 * s, y - 38 * s, x + 32 * s, y - 24 * s); g.fill();
      g.fillStyle = css(L.tone(roof, 0.95), 0.75); g.beginPath(); if (L.dir > 0) { g.moveTo(x - 2 * s, y - 58 * s); g.quadraticCurveTo(x + 14 * s, y - 38 * s, x + 32 * s, y - 24 * s); g.lineTo(x + 6 * s, y - 24 * s); } else { g.moveTo(x - 2 * s, y - 58 * s); g.quadraticCurveTo(x - 12 * s, y - 38 * s, x - 32 * s, y - 24 * s); g.lineTo(x - 6 * s, y - 24 * s); } g.fill();
      if (lit) { g.fillStyle = '#ffcf70'; g.fillRect(x - 12 * s, y - 17 * s, 6 * s, 8 * s); g.fillRect(x + 6 * s, y - 17 * s, 6 * s, 8 * s); }
    };
    const lit = L.time !== 'day';
    if (id === 'farm') return [(g, gy, w, h, r) => { [0.2, 0.24, 0.7].forEach((u, i) => hut(g, u * w, gy(u * w) + 12, 0.62 + i * 0.08, '#d8c49a', '#9a5a34', lit)); /* the mill */ const x = w * 0.46, y = gy(x) + 8; g.fillStyle = css(L.tone('#cbb488', 0.6)); g.beginPath(); g.moveTo(x - 15, y); g.lineTo(x - 9, y - 66); g.lineTo(x + 9, y - 66); g.lineTo(x + 15, y); g.fill(); g.fillStyle = css(L.tone('#9a5a34', 0.7)); g.beginPath(); g.moveTo(x - 12, y - 64); g.lineTo(x, y - 84); g.lineTo(x + 12, y - 64); g.fill(); g.strokeStyle = css(L.tone('#efe2c0', 0.9)); g.lineWidth = 5; for (let k = 0; k < 4; k++) { const a = 0.5 + k * Math.PI / 2; g.beginPath(); g.moveTo(x, y - 62); g.lineTo(x + Math.cos(a) * 42, y - 62 + Math.sin(a) * 42); g.stroke(); } }, null];
    if (id === 'fair') return [null, (g, gy, w, h, r) => { for (let i = 0; i < 9; i++) { const x = (i + 0.4 + r() * 0.3) * w / 9, y = gy(x) + 22, s = 0.9 + r() * 0.5, a = ['#d8483a', '#3a7ac0', '#e0a832', '#5a9a4a'][i % 4]; for (let k = 0; k < 6; k++) { g.fillStyle = css(L.tone(k % 2 ? '#f4ead2' : a, clamp(0.35 + (k / 5 - 0.5) * L.dir + 0.35, 0.1, 1))); g.beginPath(); g.moveTo(x, y - 86 * s); g.lineTo(x + (k / 6 * 2 - 1) * 46 * s, y); g.lineTo(x + ((k + 1) / 6 * 2 - 1) * 46 * s, y); g.fill(); } g.strokeStyle = css(L.tone('#5a4226', 0.6)); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 84 * s); g.lineTo(x, y - 106 * s); g.stroke(); g.fillStyle = css(L.tone(a, 1)); g.beginPath(); g.moveTo(x, y - 106 * s); g.lineTo(x + 20 * s, y - 100 * s); g.lineTo(x, y - 94 * s); g.fill(); if (lit) { g.fillStyle = 'rgba(255,200,110,.5)'; g.beginPath(); g.moveTo(x - 10 * s, y); g.lineTo(x, y - 34 * s); g.lineTo(x + 10 * s, y); g.fill(); } } }];
    if (id === 'spires') { const pil = (n, w0, up) => (g, gy, w, h, r) => { const pics = [0, 1, 2].map(k => K.pillar(L, th, tr.seed + k * 7 + n, w0, h * 1.02)); g.globalCompositeOperation = 'destination-over'; for (let i = 0; i < n; i++) { const x = (i + 0.2 + r() * 0.6) * w / n, k = 0.62 + r() * 0.36, im = pics[i % 3]; for (const ox of [0, w, -w]) g.drawImage(im, x + ox - w0 * k / 2, gy(((x % w) + w) % w) + 20 - im.height * k * up, w0 * k, im.height * k * up); } g.globalCompositeOperation = 'source-over'; }; return [pil(8, 120, 0.72), pil(4, 210, 0.86)]; }
    if (id === 'river') return [(g, gy, w, h, r) => { for (let i = 0; i < 3; i++) { const x = (i + 0.5) * w / 3, y = gy(x) + 14; const gr = g.createLinearGradient(0, y, 0, y + 40); gr.addColorStop(0, css(mix(L.sky[3], '#ffffff', 0.4))); gr.addColorStop(1, css(mix(L.sky[2], th.water[1], 0.4))); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y + 16, 140, 12, 0, 0, TAU); g.fill(); } }, null];
    return none;
  }
  function lantern(L) {
    const c = FX.canvas(44, 66), g = c.getContext('2d'); g.scale(1.6, 1.6); g.strokeStyle = css(L.tone('#4a3218', 0.6)); g.lineWidth = 1.6; g.beginPath(); g.moveTo(13.5, 0); g.lineTo(13.5, 9); g.stroke();
    const gr = g.createRadialGradient(13.5, 22, 1, 13.5, 22, 13); gr.addColorStop(0, '#fff6d0'); gr.addColorStop(0.45, '#ffc85a'); gr.addColorStop(1, '#c0641e'); g.fillStyle = gr; g.beginPath(); g.ellipse(13.5, 22, 9, 11, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(90,44,14,.7)'; g.lineWidth = 0.9; for (const k of [0.3, 0.68]) { g.beginPath(); g.ellipse(13.5, 22, 9 * k, 11, 0, 0, TAU); g.stroke(); } g.fillStyle = '#4a2e16'; g.fillRect(9, 9, 9, 3.4); g.fillRect(9.6, 32, 7.8, 2.6); g.beginPath(); g.moveTo(13.5, 34); g.lineTo(11.6, 40); g.lineTo(15.4, 40); g.fill();
    return c;
  }
  function fruitPic(th, L) {
    const c = FX.canvas(80, 100), g = c.getContext('2d'); g.scale(2, 2); const b = K.rgb(th.fruit);
    const gr = g.createRadialGradient(20 + L.dir * 4, 28, 1, 20, 32, 15); gr.addColorStop(0, css(mix(b, '#ffffff', 0.72))); gr.addColorStop(0.35, css(mix(b, '#ffffff', 0.12))); gr.addColorStop(1, css(mix(b, '#5a1010', 0.5)));
    g.fillStyle = gr; g.beginPath(); g.moveTo(20, 18); g.bezierCurveTo(31, 14, 36, 28, 30, 38); g.bezierCurveTo(26, 45, 14, 45, 10, 38); g.bezierCurveTo(4, 28, 9, 14, 20, 18); g.fill();
    g.strokeStyle = css(mix(b, '#5a1010', 0.4), 0.5); g.lineWidth = 0.9; g.beginPath(); g.moveTo(20, 18); g.bezierCurveTo(15, 26, 15, 36, 19, 43); g.moveTo(20, 18); g.bezierCurveTo(27, 26, 27, 36, 22, 43); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(20 + L.dir * 5, 25, 2.4, 3.8, 0.4 * L.dir, 0, TAU); g.fill();
    g.strokeStyle = '#4a3a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 18); g.lineTo(21, 11); g.stroke(); const R = K.ramp(L, ['#2f6a2c', '#4a8a3a', '#6aa84a', '#a6d870']);
    for (const s of [-1, 1]) { g.fillStyle = css(R[s > 0 ? 4 : 2]); g.beginPath(); g.moveTo(21, 14); g.quadraticCurveTo(21 + s * 8, 4, 21 + s * 16, 11); g.quadraticCurveTo(21 + s * 8, 17, 21, 14); g.fill(); }
    return c;
  }
  function bramble(L) {
    const c = FX.canvas(260, 130), g = c.getContext('2d'), r = PR.rng(7), d = css(L.tone('#3a2420', 0.12)), m = css(L.tone('#6a4038', 0.6)), t = css(L.tone('#e8dcb8', 1)); g.lineCap = 'round';
    for (let i = 0; i < 15; i++) {
      const x = r() * 220, w = 60 + r() * 90, h = 40 + r() * 76, pts = FX.quad(x, 128, x + w * 0.4, 128 - h * 1.7, x + w, 116, 14); g.fillStyle = d; FX.ribbon(g, pts, 7, 2.4); g.fillStyle = m; FX.ribbon(g, pts.map(p => [p[0] + L.dir, p[1] - 1.4]), 3.2, 1);
      for (let k = 1; k < 14; k++) { const p = pts[k], a = -Math.PI / 2 + (k % 2 ? 0.9 : -0.9) + (r() - 0.5) * 0.5; g.fillStyle = t; g.beginPath(); g.moveTo(p[0] - 1.8, p[1]); g.lineTo(p[0] + Math.cos(a) * 9, p[1] + Math.sin(a) * 9); g.lineTo(p[0] + 1.8, p[1]); g.fill(); if (r() < 0.35) { g.fillStyle = css(L.tone(r() < 0.5 ? '#4a6a2a' : '#7a3a30', r())); g.beginPath(); g.ellipse(p[0] + 5, p[1] + 4, 6, 3, r() * 3, 0, TAU); g.fill(); } }
      const p = pts[8]; if (r() < 0.5) { g.fillStyle = css(L.tone('#a01c48', 0.9)); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(p[0] + (k % 2) * 4, p[1] + (k > 1 ? 4 : 0) + 3, 2.8, 0, TAU); g.fill(); } }
    }
    return c;
  }

  /* ================= one frame ================= */
  let lastNow = 0;
  const seen = new Map();
  function shown(u, race) {              // where it really is between two steps of the race
    let r = seen.get(u); if (!r) { if (seen.size > 24) seen.clear(); r = Object.create(u); seen.set(u, r); }
    const k = u.remote || u.finished && !u.vx || race.t < 0 ? 0 : clamp(race.acc || 0, 0, 0.01);
    r.x = u.x + u.vx * k; r.y = u.y + (u.mode === 'ground' ? 0 : u.vy * k);
    return r;
  }
  A.draw = function (ctx, W, H, race, focus, now, opts) {
    opts = opts || {};
    const S = A.prepare(race, W, H), th = S.th, L = S.L, m = S.m, c = race.course, cam = A.camera;
    const dt = clamp(now - lastNow, 0, 0.05), paused = opts.paused; lastNow = now;
    const f = shown(focus, race), quiet = A._calm == null ? (A._calm = calm()) : A._calm;
    if (!paused || !cam.z) moveCamera(f, c, W, H, dt);
    const tall = H > W * 1.1, kick = quiet ? 0 : FX2.kick, z = cam.z * (1 + kick * 0.045), sh = quiet ? 0 : FX2.shake;
    const fx = W * (opts.at || (tall ? 0.31 : 0.37)), fy = H * (tall ? 0.62 : 0.635);
    const ox = fx - cam.x * z + Math.sin(now * 61) * sh, oy = fy - cam.y * z + Math.cos(now * 53) * sh * 0.8;
    const x0 = cam.x - fx / z - 30, x1 = cam.x + (W - fx) / z + 30, y0 = (0 - oy) / z, y1 = (H - oy) / z;
    glow.resize(W, H); const gl = glow.begin();
    const groundY = oy + (600 + (c.surface(clamp(cam.x, 0, c.L)) - 600) * 0.3) * z;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true;

    /* ---- far away ---- */
    ctx.drawImage(S.sky, 0, 0, W, H);
    const U = Math.max(H * 0.9, Math.min(W, H * 1.7) * 0.5), sx = W * L.sun[0], sy = H * L.sun[1] + (cam.y - 420) * z * -0.03, sr = U * (L.moon ? 0.042 : 0.034);
    skyThings(ctx, gl, S, W, H, sx, sy, sr, now, U);
    const z0 = baseZoom(W, H), UW = z0 * 690, hor = lerp(H * 0.56, groundY, 0.22), off = (w, k) => { const v = (-cam.x * z0 * k) % w; return v > 0 ? v - w : v; };
    const strip = (img, w, h, k, y, drift) => { const o = off(w, k) + (drift ? ((now * drift) % w) : 0); for (let x = o > 0 ? o - w : o; x < W; x += w) ctx.drawImage(img, Math.floor(x), y, Math.ceil(w) + 1, h); };
    { const cw = U * 2.6, chh = U * 0.76; ctx.globalAlpha = 0.95; strip(S.clouds, cw, chh, 0.018, H * (m.weather === 'rain' ? -0.10 : 0.0) + (tall ? H * 0.12 : 0), 5 + (m.wind || 0) * 0.02); if (m.weather !== 'rain' && !th.lava) { ctx.globalAlpha = 0.7; strip(S.clouds, cw * 0.55, chh * 0.42, 0.03, hor - U * 0.52, 3); } ctx.globalAlpha = 1; }
    const um = Math.max(UW, H * 0.62), mw = um * 2.3, mh = um * 0.62; strip(S.mtn, mw, mh, 0.05, hor - mh * 0.86);
    /* ---- the woods, and the air between them ---- */
    const wood = (img, wd, k, d, gk) => { const s = wd / img.width, h = img.height * s, gy = lerp(hor, groundY, d), y = gy - h * gk; strip(img, wd, h, k, y); return y + h; };
    const mist = (y, h, k, a, drift) => { ctx.globalAlpha = a; strip(S.mist, UW * 1.5, h, k, y, drift); ctx.globalAlpha = 1; };
    const fill = (y, col) => { if (y < H) { ctx.fillStyle = col; ctx.fillRect(0, y - 1, W, H - y + 1); } };
    const ww = UW * 1.0; fill(wood(S.w1, ww * 1.5, 0.12, 0.26, 0.66), css(mix(L.haze, L.deep, 0.1)));
    mist(lerp(hor, groundY, 0.26) - UW * 0.10, UW * 0.20, 0.15, 0.85, 6);
    if (S.halo && !L.rain && !A.lowFx) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = L.glow * (L.time === 'day' ? 0.24 : 0.34); const hr = U * 0.95; ctx.drawImage(S.halo, sx - hr, sy - hr, hr * 2, hr * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    fill(wood(S.w2, ww * 1.75, 0.25, 0.5, 0.76), css(mix(L.haze, L.deep, 0.4)));
    if (S.beams && !A.lowFx) beams(ctx, S, W, H, U, now, cam, z0, 0.34, 0.9, 0);
    mist(lerp(hor, groundY, 0.5) - UW * 0.12, UW * 0.26, 0.3, 0.8, -8);
    fill(wood(S.w3, ww * 2.0, 0.46, 0.8, 0.85), css(mix(L.haze, L.deep, 0.75)));
    mist(lerp(hor, groundY, 0.8) - UW * 0.13, UW * 0.24, 0.55, 0.6, 12);

    /* ---- the race itself ---- */
    ctx.save(); ctx.translate(ox, oy); ctx.scale(z, z); gl.save(); gl.translate(ox, oy); gl.scale(z, z);
    const view = { x0, x1, y0, y1, z, now, dt, th, L, LP: S.LP || (S.LP = L.moon ? K.kinder(L, 2.0) : L.rain ? K.kinder(L, 1.35) : L), m, gl, S, c, race, quiet, shadow: S.shadow, groundAt: c.groundAt, names: (!opts.quiet ) && race.t > 0.6};
    drawGaps(ctx, view);
    for (let i = 0; i < c.trees.length; i++) { const t = c.trees[i]; if (t.x > x0 - 240 && t.x < x1 + 240) drawTree(ctx, t, i, view); }
    c.anchors.forEach(a => { if (a.root && a.x > x0 - 40 && a.x < x1 + 40) drawRoot(ctx, a, view); });
    drawProps(ctx, view, 0);
    drawLines(ctx, view, 0);
    drawGround(ctx, view);
    drawHazards(ctx, view);
    drawFruit(ctx, view, focus);
    if (opts.ghost && race.t > 0) {
      const t = race.t * 20, i = Math.min(opts.ghost.length / 2 - 2, Math.floor(t)), k = clamp(t - i, 0, 1), G = opts.ghost;
      if (i >= 0) { const x = lerp(G[i * 2], G[i * 2 + 2], k), y = lerp(G[i * 2 + 1], G[i * 2 + 3], k), g = view._g || (A._ghost = A._ghost || { id: '_ghost', mode: 'air', coat: 'pale', hat: '#e8eef8', anchor: null, boostT: 0, flipA: 0, stumble: 0 }); g.vx = (G[i * 2 + 2] - G[i * 2]) * 20; g.vy = (G[i * 2 + 3] - G[i * 2 + 1]) * 20; g.x = x; g.y = y; PK.step(g, dt, now, c.groundAt(x), quiet); ctx.globalAlpha = 0.4; PK.draw(ctx, gl, g, view, false, true); ctx.globalAlpha = 1; }
    }
    if (opts.aim) aimAt(ctx, view, focus, f);
    const order = race.runners.slice().sort((a, b) => (a === focus) - (b === focus));
    order.forEach(u => { const s = u === focus ? f : shown(u, race); if (s.x < x0 - 260 || s.x > x1 + 260) return; if (!paused) PK.step(s, dt, now, c.groundAt(s.x), quiet); runDust(s, view); PK.draw(ctx, gl, s, view, u === focus, false); });
    if (opts.aim && focus.mode === 'swing' && !focus.finished) gauge(ctx, view, focus, f);
    drawProps(ctx, view, 1);
    drawLines(ctx, view, 1);
    if (!paused) ambient(view, f, W, H);
    drawParts(ctx, gl, view);
    gl.restore(); ctx.restore();

    /* ---- close to the eye ---- */
    if (!A.lowFx) nearThings(ctx, S, W, H, tall ? UW * 1.25 : UW, now, cam, z0, m, tall);
    if (S.beams && !A.lowFx) beams(ctx, S, W, H, U, now, cam, z0, 0.9, 0.5, 3);
    if (m.weather === 'rain') rain(ctx, W, H, now, cam, z0, L);
    if (m.wind) windLines(ctx, W, H, now, m.wind);
    if (S.fogM) fogBank(ctx, S, W, H, U, now, cam, z0);
    if (!quiet) speedLines(ctx, W, H, f, now, ox + f.x * z, oy + f.y * z, L);
    glow.end(ctx, L.moon ? 0.95 : 0.72);
    ctx.drawImage(S.vig, 0, 0, W, H);
    return { z, ox, oy };
  };

  function skyThings(ctx, gl, S, W, H, sx, sy, sr, now, U) {
    const L = S.L;
    if (L.moon && !L.rain) for (let i = 0; i < 46; i++) { const a = 0.5 + 0.5 * Math.sin(now * (0.8 + hash(i) * 2) + i * 7); if (a < 0.35) continue; ctx.globalAlpha = a * 0.8; const s = 3 + hash(i * 3) * 5; ctx.drawImage(S.dot, hash(i * 7.3) * W - s / 2, hash(i * 3.7) * H * 0.5 - s / 2, s, s); }
    ctx.globalAlpha = 1;
    if (L.rain || S.th.fogged && !L.moon) return;
    if (!S.worlds) { const here = { farm: 'xikia', forest: 'xikia', river: 'xikia', mist: 'velki', spires: 'velki', ash: 'leotik', jungle: 'leotik', fair: 'xikia' }[S.th === A.THEMES.farm ? 'farm' : Object.keys(A.THEMES).find(k => A.THEMES[k] === S.th)], o = ['velki', 'xikia', 'leotik'].filter(w => w !== here); S.worlds = [K.world(o[0], U * 0.085, L), K.world(o[1], U * 0.04, L)]; if (L.moon) S.moonImg = K.world('moon', sr * 1.15, Object.assign({}, L, { dir: -1 })); }
    const wx = L.sun[0] < 0.5 ? 0.80 : 0.17; ctx.drawImage(S.worlds[0], W * wx - S.worlds[0].width / 2, H * 0.17 - S.worlds[0].height / 2); ctx.drawImage(S.worlds[1], W * (wx + 0.13 * (wx < 0.5 ? 1 : -1)) - S.worlds[1].width / 2, H * 0.09 - S.worlds[1].height / 2);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(S.halo, sx - sr * 3.6, sy - sr * 3.6, sr * 7.2, sr * 7.2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (L.moon) ctx.drawImage(S.moonImg, sx - S.moonImg.width / 2, sy - S.moonImg.height / 2); else { ctx.fillStyle = css(mix(L.sunCol, '#ffffff', 0.75)); ctx.beginPath(); ctx.arc(sx, sy, sr * 0.8, 0, TAU); ctx.fill(); }
    FX.orb(gl, sx, sy, sr * 2.6, FX.mix('#ffffff', '#ffd090', L.moon ? 0 : 0.5), L.moon ? 0.22 : 0.24);
  }
  function beams(ctx, S, W, H, U, now, cam, z, k, a, seed) {
    const L = S.L, w = U * 1.9, h = U * 0.95; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) { const span = W + w * 1.4, x = ((hash(i * 7 + seed) * span + i * span / 2 - cam.x * z * k * 0.5 + now * 4) % span + span) % span - w; ctx.globalAlpha = L.shafts * a * (0.55 + 0.45 * Math.sin(now * 0.5 + i * 2.1 + seed)); if (ctx.globalAlpha > 0.03) ctx.drawImage(S.beams, x, -U * 0.02 + (H - U > 0 ? (H - U) * 0.35 : 0), w, h); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  /* ---------------- water, chasms ---------------- */
  function drawGaps(ctx, v) {
    const { c, th, L, S, now, gl } = v;
    c.gaps.forEach(gp => {
      if (gp.x1 < v.x0 || gp.x0 > v.x1) return;
      const s0 = c.surface(gp.x0), s1 = c.surface(gp.x1), top = Math.min(s0, s1), wy = Math.max(s0, s1) + 30, w = gp.x1 - gp.x0, bot = Math.max(v.y1 + 40, wy + 200);
      /* the far bank behind, in shade */
      const bk = ctx.createLinearGradient(0, top - 6, 0, top + 380); bk.addColorStop(0, css(mix(L.tone(th.dirt[0], 0.3), L.haze, 0.35))); bk.addColorStop(0.5, css(mix(L.tone(th.dirt[2], 0.12), L.deep, 0.4))); bk.addColorStop(1, css(L.deep));
      const bankY = x => lerp(s0, s1, (x - gp.x0) / w) + 10 + Math.sin((x - gp.x0) / w * Math.PI) * 16 + Math.sin(x * 0.05) * 3;
      ctx.fillStyle = bk; ctx.beginPath(); ctx.moveTo(gp.x0 - 30, bot); ctx.lineTo(gp.x0 - 30, s0 + 60); for (let x = gp.x0 - 4; x <= gp.x1 + 4; x += 16) ctx.lineTo(x, bankY(x)); ctx.lineTo(gp.x1 + 30, s1 + 60); ctx.lineTo(gp.x1 + 30, bot); ctx.fill();
      { const T = K.TURF, q = S.turf.width / T.w; ctx.globalAlpha = 0.85; for (let x = gp.x0 - 6; x < gp.x1; x += 40) { const y = bankY(x), sl = (bankY(x + 40) - y) / 40; let u = (x * 1.7) % T.w; if (u < 0) u += T.w; u = Math.min(u, T.w - 66); ctx.save(); ctx.transform(1, sl, 0, 1, x, y); ctx.drawImage(S.turf, u * q, 0, 66 * q, S.turf.height, 0, -T.y * 0.6, 41, T.h * 0.6); ctx.restore(); } ctx.globalAlpha = 1; }
      if (gp.kind === 'water') {
        const C = S.waterCol, hot = th.lava, g = ctx.createLinearGradient(0, wy, 0, wy + 230);
        if (hot) { g.addColorStop(0, '#ffd060'); g.addColorStop(0.12, '#ff8a28'); g.addColorStop(0.6, '#c8360e'); g.addColorStop(1, '#5a1206'); } else { g.addColorStop(0, css(C[0])); g.addColorStop(0.22, css(C[1])); g.addColorStop(1, css(C[2])); }
        ctx.fillStyle = g; ctx.fillRect(gp.x0 - 30, wy, w + 60, bot - wy);
        ctx.save(); ctx.beginPath(); ctx.rect(gp.x0 - 30, wy - 1, w + 60, bot - wy); ctx.clip();
        /* light lying on the surface in long broken strokes */
        for (let k = 0; k < 34; k++) { const d = hash(k * 3.1 + gp.x0), y = wy + 2 + d * d * 110, l = 16 + hash(k) * 54, x = gp.x0 - 30 + ((hash(k * 7) * (w + 90) + now * (14 + 20 * d) * (k % 2 ? 1 : 0.6)) % (w + 90)), a = (0.5 - d * 0.42) * (0.6 + 0.4 * Math.sin(now * 2.2 + k)); ctx.fillStyle = hot ? 'rgba(255,244,170,' + a + ')' : css(mix(L.sunCol, '#ffffff', 0.5), a * (L.moon ? 0.7 : 1)); ctx.beginPath(); ctx.ellipse(x, y, l * 0.5, 1 + d * 1.7, 0, 0, TAU); ctx.fill(); }
        for (let k = 0; k < 9; k++) { const x = gp.x0 + hash(k * 5 + 2) * w; ctx.globalAlpha = 0.22; ctx.fillStyle = css(L.deep); ctx.beginPath(); ctx.ellipse(x + Math.sin(now * 1.5 + k) * 6, wy + 24 + k * 8, 34, 4, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
        ctx.restore();
        ctx.strokeStyle = hot ? '#fff0b0' : css(mix(L.sunCol, '#ffffff', 0.6), 0.8); ctx.lineWidth = 2; ctx.beginPath(); for (let x = gp.x0 - 4; x <= gp.x1 + 4; x += 10) { const y = wy + Math.sin(x * 0.045 + now * 2.4) * 2 + Math.sin(x * 0.11 - now * 3) * 1; x === gp.x0 - 4 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
        if (hot) { for (let x = gp.x0; x < gp.x1; x += 60) FX.orb(gl, x + 30, wy + 10, 120, '#ff7a28', 0.5); if (Math.random() < 0.2) emit(gp.x0 + Math.random() * w, wy, 1, { kind: 'spark', col: '#ffb050', sp: 170, r: 2, g: 260, life: 1.1, spread: 1 }); }
        else { ctx.globalAlpha = 0.5; ctx.drawImage(S.mist, gp.x0 - 8, wy - 34, w + 16, 48); ctx.globalAlpha = 1; }
      } else {
        const g = ctx.createLinearGradient(0, top + 30, 0, top + 420), glowc = th.lava ? [190, 60, 20] : mix(L.haze, L.deep, 0.3); g.addColorStop(0, css(L.deep, 0)); g.addColorStop(0.5, css(L.deep, 0.75)); g.addColorStop(1, css(glowc, 0.95)); ctx.fillStyle = g; ctx.fillRect(gp.x0 - 30, top + 20, w + 60, bot - top);
        ctx.globalAlpha = 0.75; for (let k = 0; k < 2; k++) { const o = Math.sin(now * 0.3 + k * 2) * 24; ctx.drawImage(S.mist, gp.x0 - 60 + o, top + 170 + k * 90, w + 120, 130); } ctx.globalAlpha = 1;
        if (th.lava) FX.orb(gl, (gp.x0 + gp.x1) / 2, top + 420, 260, '#ff6a20', 0.6);
      }
    });
  }

  /* ---------------- trees ---------------- */
  function drawTree(ctx, t, i, v) {
    const { th, L, S, now, gl, m } = v, sway = Math.sin(now * 0.9 + t.seed * 20) * 0.010 + (m.wind ? Math.sin(now * 2.1 + t.x * 0.01) * 0.014 + m.wind * 0.00016 : 0);
    const tr = S.trunks[i % S.trunks.length], cr = S.crowns[(t.seed * 97 | 0) % S.crowns.length], tips = v.c._tips && v.c._tips[i], flip = t.seed > 0.5 ? -1 : 1;
    const tx = t.x + t.lean * 0.6, big = 0.9 + (t.H - 240) / 900 + (t.edge ? 0.06 : 0), jy = th.shape === 'pine' ? 118 : th.shape === 'spire' ? 104 : th.shape === 'jungle' ? 62 : 66, topY = t.top + jy - 60, hh = t.base + 12 - topY;
    ctx.globalAlpha = 0.55; ctx.drawImage(v.shadow, t.x - 110 - L.dir * 24, t.base - 10, 220, 26); ctx.globalAlpha = 1;
    if (tips) for (const a of tips) if (!(a.brokenUntil > v.c.now)) drawLimb(ctx, a, tx, v, t); else { a._off = 1; }
    ctx.save(); ctx.transform(1, 0, -(tx - t.x) / hh * 1.15, 1, t.x + (tx - t.x) / hh * 1.15 * (t.base + 12), 0); const ws = 0.86 + (t.H - 240) / 700; ctx.drawImage(tr.c, -tr.w * ws / 2, topY, tr.w * ws, hh); ctx.restore();
    let kick = 0; if (tips) tips.forEach(a => { const k = S.kick.get(a); if (k) kick += k * Math.sin(k * 26) * 0.03 * a.side; });
    ctx.save(); ctx.translate(tx + (tx - t.x) * 0.1, t.top + jy); ctx.rotate(sway + kick); ctx.scale(flip * big, big); ctx.drawImage(cr.c, -cr.ox, -cr.oy, cr.w, cr.h); ctx.restore();
    if (cr.tips && !A.lowFx) cr.tips.forEach((p, k) => { if (k % 3) return; const x = tx + (p[0] - cr.ox) * flip * big, y = t.top + jy + (p[1] - cr.oy) * big; FX.orb(gl, x, y, 12, '#ff7a28', 0.35 + 0.3 * Math.sin(now * 2 + k)); });
  }
  function drawLimb(ctx, a, tx, v, t) {
    const { S, L, now, gl } = v, Q = K.LIMB, pic = a.brittle ? S.dead : S.limbs[(a.x | 0) & 1], ry = a.y + 34, dx = (a.x - tx) * a.side, dy = a.y - ry;
    let k = S.kick.get(a) || 0; if (k > 0) { k -= v.dt * 1.3; if (k <= 0) S.kick.delete(a); else S.kick.set(a, k); }
    let load = 0; for (const u of v.race.runners) if (u.anchor === a) load = a.brittle ? 0.045 + Math.sin(now * 60) * 0.008 : 0.028;
    const l0 = Math.hypot(Q.x1 - Q.x0, Q.y1 - Q.y0), an = Math.atan2(dy, dx) - Math.atan2(Q.y1 - Q.y0, Q.x1 - Q.x0) + load + (k > 0 ? Math.sin(k * 30) * k * 0.05 : 0), s = Math.hypot(dx, dy) / l0;
    ctx.save(); ctx.translate(tx, ry); ctx.scale(a.side, 1); ctx.rotate(an); ctx.scale(s, s); ctx.drawImage(pic.c, -Q.x0, -Q.y0, Q.w, Q.h); ctx.restore();
    /* where the vine can catch: a pale ring round the end, dull and broken on dead wood */
    tip(ctx, a.x, a.y, a.brittle, v);
    if ((L.time === 'night' || L.time === 'dusk' && !S.th.lava) && !a.brittle && ((a.x | 0) % 3)) { const lx = lerp(tx, a.x, 0.62), ly = lerp(ry, a.y, 0.62) - 6, sw = Math.sin(now * 1.4 + a.x) * 0.10 + (k > 0 ? Math.sin(k * 24) * k * 0.4 : 0); ctx.save(); ctx.translate(lx, ly); ctx.rotate(sw); ctx.drawImage(S.lantern, -13.7, 0, 27.5, 41); ctx.restore(); FX.orb(gl, lx, ly + 22, 74, '#ffae48', L.moon ? 0.62 : 0.36); }
  }
  function tip(ctx, x, y, dead, v) {
    ctx.lineWidth = 2.4;
    if (dead) { ctx.strokeStyle = 'rgba(236,214,196,.62)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x, y, 12.5, k * Math.PI / 2 + 0.3, k * Math.PI / 2 + 1.1); ctx.stroke(); } return; }
    ctx.strokeStyle = css(v.L.deep, 0.4); ctx.beginPath(); ctx.arc(x, y + 1.4, 13, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(255,250,222,.86)'; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.stroke();
    if (v.L.moon) FX.orb(v.gl, x, y, 22, '#fff4d0', 0.35);
  }
  function drawRoot(ctx, a, v) {                        // a great root hanging down over a wide gap
    const { S, L, th, now } = v, k = S.kick.get(a) || 0; if (k > 0) S.kick.set(a, Math.max(0, k - v.dt * 1.3));
    const sw = Math.sin(now * 0.8 + a.x) * 8 + Math.sin(k * 26) * k * 12, tp = Math.min(v.y0 - 20, a.y - 420), pts = FX.quad(a.x + 40, tp, a.x - 26 + sw * 0.5, lerp(tp, a.y, 0.6), a.x, a.y, 20), h = a.y - tp;
    for (const o of [-13, 11, 0]) { const p2 = pts.map((p, i) => [p[0] + o * (1 - i / 20) + Math.sin(i * 0.9 + o) * 4 * (1 - i / 20), p[1]]); ctx.fillStyle = css(L.tone(th.bark[2], 0.08)); FX.ribbon(ctx, p2, 17, 8); ctx.fillStyle = css(L.tone(th.bark[1], 0.55)); FX.ribbon(ctx, p2.map(p => [p[0] + L.dir * 1.6, p[1]]), 11, 5); ctx.fillStyle = css(L.tone(mix(th.bark[1], '#d8c090', 0.4), 1), 0.7); FX.ribbon(ctx, p2.map(p => [p[0] + L.dir * 4.4, p[1]]), 2.6, 1.2); }
    for (let i = 3; i < 20; i++) { const p = pts[i], im = S.leaves[(i + (i % 2)) % 4]; for (const sd of [-1, 1]) { ctx.save(); ctx.translate(p[0] + sd * 7, p[1]); ctx.rotate(sd > 0 ? 0.5 : Math.PI - 0.5); ctx.drawImage(im, 0, -7, 22, 14); ctx.restore(); } }
    tip(ctx, a.x, a.y, false, v);
  }

  /* ---------------- the road ---------------- */
  function drawGround(ctx, v) {
    const { c, S, L, th } = v, T = K.TURF, st = 32;
    const spans = []; let a = v.x0 - 40; c.gaps.forEach(g => { if (g.x1 < v.x0 - 40 || g.x0 > v.x1 + 40) return; if (g.x0 > a) spans.push([a, g.x0, spans.length ? 1 : a > v.x0 - 40, 1]); a = g.x1; }); if (a < v.x1 + 40) spans.push([a, v.x1 + 40, a > v.x0 - 40, 0]);
    if (!S.pat.earth) S.pat.earth = ctx.createPattern(S.earth, 'repeat');
    const k = 512 / S.earth.width, bot = v.y1 + 20;
    spans.forEach(([x0, x1, e0, e1]) => {
      ctx.beginPath(); ctx.moveTo(x0, bot); if (e0) for (let y = bot; y > c.surface(x0); y -= 26) ctx.lineTo(x0 - 3 + Math.sin(y * 0.09) * 5 + hash(y | 0) * 7 + Math.max(0, y - c.surface(x0) - 40) * -0.05, y);
      for (let x = x0; x < x1; x += 16) ctx.lineTo(x, c.surface(x)); ctx.lineTo(x1, c.surface(x1)); if (e1) for (let y = c.surface(x1) + 14; y < bot; y += 26) ctx.lineTo(x1 + 3 - Math.sin(y * 0.08) * 5 - hash(y | 0) * 7 + Math.max(0, y - c.surface(x1) - 40) * 0.05, y); ctx.lineTo(x1, bot); ctx.closePath();
      ctx.save(); ctx.scale(k, k); ctx.fillStyle = S.pat.earth; ctx.restore();
      ctx.save(); ctx.clip(); ctx.scale(k, k); ctx.fillStyle = S.pat.earth; ctx.fillRect((x0 - 60) / k, (v.y0) / k, (x1 - x0 + 120) / k, (v.y1 - v.y0 + 60) / k); ctx.scale(1 / k, 1 / k);
      /* darker the deeper it goes, and in the shade of the turf; light catching the broken edges */
      const sy = c.surface(clamp((v.x0 + v.x1) / 2, 0, c.L)), g = ctx.createLinearGradient(0, sy - 20, 0, sy + 330); g.addColorStop(0, css(L.deep, 0.10)); g.addColorStop(0.35, css(L.deep, 0.5)); g.addColorStop(1, css(L.deep, 0.93)); ctx.fillStyle = g; ctx.fillRect(x0 - 60, v.y0, x1 - x0 + 120, v.y1 - v.y0 + 60);
      [[e0, x0, 1], [e1, x1, -1]].forEach(([e, x, d]) => { if (!e) return; const lit = d * L.dir < 0, eg = ctx.createLinearGradient(x, 0, x + d * 46, 0); eg.addColorStop(0, lit ? css(L.sunCol, L.moon ? 0.16 : 0.30) : css(L.deep, 0.65)); eg.addColorStop(1, lit ? css(L.sunCol, 0) : css(L.deep, 0)); ctx.fillStyle = eg; ctx.fillRect(Math.min(x, x + d * 46) - 8, v.y0, 62, v.y1 - v.y0); });
      ctx.restore();
      /* the living edge of it */
      const q = S.turf.width / T.w; for (let x = Math.floor(x0 / st) * st; x < x1; x += st) {
        const xa = Math.max(x, x0 - (e0 ? 5 : 0)), xb = Math.min(x + st, x1 + (e1 ? 5 : 0)), w = xb - xa; if (w <= 0) continue; const ya = c.surface(xa), yb = c.surface(xb), sh = (yb - ya) / w; let u = xa % T.w; if (u < 0) u += T.w;
        ctx.save(); ctx.transform(1, sh, 0, 1, xa, ya); const w2 = Math.min(w + 0.8, T.w - u); ctx.drawImage(S.turf, u * q, 0, w2 * q, S.turf.height, 0, -T.y, w2, T.h); ctx.restore();
      }
    });
    v.spans = spans;
  }
  /* what grows beside the road. where 0: behind the runners; 1: in front of them, low */
  function drawProps(ctx, v, where) {
    const { c, S, th, now, m } = v, cell = where ? 74 : 62, i0 = Math.floor(v.x0 / cell) - 2, i1 = Math.ceil(v.x1 / cell) + 2;
    for (let i = i0; i <= i1; i++) {
      const h = hash(i * 1.7 + where * 91), h2 = hash(i * 4.3 + 5 + where * 31), x = (i + h2 * 0.8) * cell; if (c.gapAt(x - 34) || c.gapAt(x + 34) || c.gapAt(x)) continue; const s = c.surface(x);
      let im = null, k = 1, dy = 6;
      if (!where) {
        if (c.zones.some(zn => x > zn.x0 - 40 && x < zn.x1 + 40)) continue;
        if (S.fence && h > 0.80) { im = S.fence; k = 0.92; } else if (S.hay && h < 0.06) { im = S.hay; k = 0.95; }
        else if (h < 0.34 && S.bushes) { im = S.bushes[(h2 * 97 | 0) % S.bushes.length]; k = 0.72 + h2 * 0.5; dy = 10; } else if (h < 0.56 && S.ferns) { im = S.ferns[(h2 * 97 | 0) % 2]; k = 0.62 + h2 * 0.4; dy = 8; } else if (h < 0.68) { im = S.rocks[(h2 * 97 | 0) % 3]; k = 0.6 + h2 * 0.6; dy = 7; } else if (S.sprigs) { im = S.sprigs[(h2 * 97 | 0) % 5]; k = 0.8 + h2 * 0.4; dy = 5; }
      } else { if (h < 0.42 && S.tall) { const T = K.TURF, q = S.tall.width / T.w, w = 60 + h2 * 60, u = (h2 * 380) | 0, sl = (c.surface(x + 20) - c.surface(x - 20)) / 40, sw = Math.sin(now * 1.6 + x * 0.02) * 0.05 + (m.wind || 0) * 0.0006; ctx.save(); ctx.transform(1, sl, sw, 1, x - w / 2, s - sl * w / 2 + 10); ctx.drawImage(S.tall, u * q, 0, w * q, S.tall.height, 0, -T.y, w, T.h); ctx.restore(); continue; } if (h < 0.62 && S.sprigs) { im = S.sprigs[(h2 * 97 | 0) % 5]; k = 0.62 + h2 * 0.3; dy = 16; } else if (h > 0.93) { im = S.rocks[(h2 * 97 | 0) % 3]; k = 0.4 + h2 * 0.2; dy = 15; } }
      if (!im) continue;
      const sw = im === S.fence || S.rocks.indexOf(im) >= 0 || im === S.hay ? 0 : Math.sin(now * 1.5 + x * 0.013) * 0.022 + (m.wind || 0) * 0.0004, sl = im === S.fence ? (c.surface(x + 60) - c.surface(x - 60)) / 120 : 0;
      ctx.save(); ctx.transform(h2 > 0.5 && !sl ? -1 : 1, sl, sw, 1, x, s + dy); ctx.scale(k, k); ctx.drawImage(im.c, -im.w / 2, -im.oy, im.w, im.h); ctx.restore();
    }
  }

  /* ---------------- things that hurt, or throw you ---------------- */
  function drawHazards(ctx, v) {
    const { c, now, gl, race, S, L } = v;
    c.zones.forEach(zn => {
      if (zn.x1 < v.x0 - 60 || zn.x0 > v.x1 + 60) return;
      if (zn.kind === 'thorns') { for (let x = zn.x0 - 14, k = 0; x < zn.x1 - 30; x += 58, k++) { const s = c.surface(x + 45), sc = 0.40 + hash(k + zn.x0) * 0.10; ctx.save(); ctx.translate(x + 45, s + 9); ctx.scale(k % 2 ? -sc : sc, sc * (1 + Math.sin(now * 1.2 + k) * 0.015)); ctx.drawImage(S.bramble, -130, -130); ctx.restore(); } }
      else if (zn.kind === 'venom') {
        for (let x = zn.x0 + 20, k = 0; x < zn.x1; x += 44, k++) {
          const s = c.surface(x), h = hash(x), sl = (c.surface(x + 10) - c.surface(x - 10)) / 20; ctx.save(); ctx.transform(1, sl, 0, 1, x, s + 5);
          const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 36); g.addColorStop(0, css(L.tone('#c870d8', 0.9))); g.addColorStop(0.5, css(L.tone('#7a2a90', 0.6))); g.addColorStop(1, css(L.tone('#2a0e34', 0.3))); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 32, 8.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = css('#e8ffb0', 0.5); ctx.beginPath(); ctx.ellipse(-8, -2.5, 11, 1.6, 0, 0, TAU); ctx.fill(); ctx.restore();
          FX.orb(gl, x, s, 44, '#b0f040', 0.22 + 0.14 * Math.sin(now * 2 + h * 9));
          const bp = (now * 0.7 + h) % 1; ctx.strokeStyle = 'rgba(214,255,130,' + (0.85 * (1 - bp)) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x + (h - 0.5) * 34, s - bp * 46, 3 + bp * 5, 0, TAU); ctx.stroke();
          if (h > 0.42) { const px = x + 12, sw = Math.sin(now * 1.6 + x) * 3; for (let j = 0; j < 5; j++) { const a = -Math.PI / 2 + (j - 2) * 0.42; FX.leaf(ctx, px, s + 3, a, 30 - Math.abs(j - 2) * 4, css(L.tone(['#5a2a78', '#7a3a98', '#9a50b0', '#7a3a98', '#5a2a78'][j], 0.4 + j * 0.12)), css(L.tone('#2a1030', 0.3))); } ctx.strokeStyle = css(L.tone('#7a9a30', 0.7)); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(px, s); ctx.quadraticCurveTo(px + 3, s - 26, px + sw, s - 44); ctx.stroke(); ctx.fillStyle = '#e8ff80'; ctx.beginPath(); ctx.ellipse(px + sw, s - 48, 5, 7, 0, 0, TAU); ctx.fill(); FX.orb(gl, px + sw, s - 48, 24, '#e0ff60', 0.8); }
        }
      }
    });
    c.geysers.forEach(gz => {
      if (gz.x < v.x0 - 80 || gz.x > v.x1 + 80) return;
      const s = c.surface(gz.x), on = PR.geyserOn(gz, race.t); for (const [dx, k, j] of [[-32, 0.62, 0], [30, 0.58, 1], [0, 0.72, 2]]) { const r = S.rocks[j]; ctx.drawImage(r.c, gz.x + dx - r.w * k / 2, s + 9 - r.oy * k - (j === 2 ? 4 : 0), r.w * k, r.h * k); }
      const g = ctx.createRadialGradient(gz.x, s - 22, 1, gz.x, s - 22, 20); g.addColorStop(0, on ? '#fff0c0' : '#c85a28'); g.addColorStop(1, on ? '#ff8a30' : '#3a140a'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(gz.x, s - 24, 19, 6, 0, 0, TAU); ctx.fill(); FX.orb(gl, gz.x, s - 24, on ? 90 : 36, '#ff8a30', on ? 0.8 : 0.4);
      if (on) for (let k = 0; k < 18; k++) { const ph = (now * 1.9 + k / 18) % 1, yy = s - 26 - Math.pow(ph, 0.8) * 760, rr = 26 + ph * 100; ctx.globalAlpha = 0.62 * (1 - ph) * Math.min(1, ph * 12); ctx.save(); ctx.translate(gz.x + Math.sin(k * 3 + now * 3) * 20 * ph, yy); ctx.rotate(k + now * (k % 2 ? 1 : -1)); ctx.drawImage(S.steam[k % 3], -rr, -rr, rr * 2, rr * 2); ctx.restore(); }
      else if (Math.random() < 0.10) emit(gz.x, s - 30, 1, { kind: 'mist', sp: 40, r: 13, g: -90, life: 1.2, a: 0.5 });
      ctx.globalAlpha = 1;
    });
  }

  /* ---------------- the gates and the crowd ---------------- */
  function gatePic(S, label, col) {
    if (S.gate[label]) return S.gate[label];
    const L = S.L, c = FX.canvas(420, 104), g = c.getContext('2d'); g.scale(2, 2);
    const gr = g.createLinearGradient(0, 0, 0, 48); gr.addColorStop(0, css(L.tone(mix(col, '#ffffff', 0.16), 1))); gr.addColorStop(0.6, css(L.tone(col, 0.7))); gr.addColorStop(1, css(L.tone(mix(col, '#000000', 0.3), 0.4)));
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(210, 0); g.lineTo(210, 40); for (let i = 14; i >= 0; i--) { g.lineTo(i * 14 + 14, 40); g.lineTo(i * 14 + 7, 50); g.lineTo(i * 14, 40); } g.fill();
    g.strokeStyle = css(L.tone('#f6dc90', 0.95)); g.lineWidth = 2; g.strokeRect(5, 5, 200, 31); if (label === 'FINISH') { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.fillStyle = css(L.tone((i + j) % 2 ? '#1a1410' : '#fff6e4', 0.9)); g.fillRect(9 + i * 4, 9 + j * 6, 4, 6); g.fillRect(177 + i * 4, 9 + j * 6, 4, 6); } }
    g.font = '700 23px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(30,10,4,.55)'; g.fillText(label, 105, 23.4); g.fillStyle = css(L.tone('#fff4d8', 1)); g.fillText(label, 105, 21.6);
    return S.gate[label] = c;
  }
  function drawLines(ctx, v, front) {
    const { c, now, L, S, gl, th } = v;
    [[c.startX + 40, 'START', '#3f7a3a'], [c.finish, 'FINISH', '#b83226']].forEach(([x, label, col]) => {
      if (x < v.x0 - 560 || x > v.x1 + 360) return;
      const s = c.surface(x), post = px => { const g = ctx.createLinearGradient(px - 8, 0, px + 8, 0); g.addColorStop(L.dir > 0 ? 0 : 1, css(L.tone('#4a3018', 0.1))); g.addColorStop(L.dir > 0 ? 1 : 0, css(L.tone('#a87a46', 1))); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(px - 9, s + 8); ctx.lineTo(px - 6, s - 292); ctx.lineTo(px + 6, s - 292); ctx.lineTo(px + 9, s + 8); ctx.fill(); ctx.strokeStyle = css(L.tone('#e8c878', 0.8)); ctx.lineWidth = 3; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(px - 8, s - 40 - k * 9); ctx.lineTo(px + 8, s - 45 - k * 9); ctx.stroke(); } };
      if (!front) {
        crowd(ctx, x - 330, x + 500, x, v); post(x + 162);
        const im = gatePic(S, label, col), n = 24; for (let k = 0; k < n; k++) { const w1 = Math.sin(now * 2.8 + k * 0.42) * 3.4 * Math.sin((k + 0.5) / n * Math.PI), sl = Math.cos(now * 2.8 + k * 0.42) * 0.12; ctx.drawImage(im, k * im.width / n, 0, im.width / n + 1, im.height, x - 8 + k * 172 / n, s - 292 + w1, 172 / n + 0.8, 43); if (sl > 0) { ctx.fillStyle = 'rgba(0,0,0,' + sl + ')'; ctx.fillRect(x - 8 + k * 172 / n, s - 292 + w1, 172 / n + 0.4, 34); } }
        ctx.strokeStyle = css(L.tone('#5a4020', 0.4)); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 6, s - 240); ctx.quadraticCurveTo(x + 78, s - 196, x + 162, s - 240); ctx.stroke();
        for (let k = 1; k < 11; k++) { const t = k / 11, bx = x - 6 + 168 * t, by = s - 240 + Math.sin(t * Math.PI) * 22, a = Math.sin(now * 3.4 + k) * 0.22; ctx.save(); ctx.translate(bx, by); ctx.rotate(a); ctx.fillStyle = css(L.tone(['#e84a3a', '#f0c040', '#4a90d8', '#5ab05a'][k % 4], 0.9)); ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(0, 15); ctx.fill(); ctx.restore(); }
      } else post(x - 6);
      const px = front ? x - 6 : x + 162; if (L.time !== 'day') { for (let k = 0; k < 3; k++) { const fl = 0.8 + Math.sin(now * 13 + px + k * 2) * 0.24; ctx.fillStyle = ['#ff8a2a', '#ffc050', '#fff4c0'][k]; ctx.beginPath(); ctx.moveTo(px - 8 + k * 2.4, s - 292); ctx.quadraticCurveTo(px - 9 + k * 2.6, s - 304, px + Math.sin(now * 9 + k) * 3, s - 320 * 1 + k * 7 - fl * 5); ctx.quadraticCurveTo(px + 9 - k * 2.6, s - 304, px + 8 - k * 2.4, s - 292); ctx.fill(); } FX.orb(gl, px, s - 303, 110, '#ffa040', 0.75); }
    });
  }
  const FANS = [['#8a4a34', '#6a4a24'], ['#3f6488', '#4a3a2a'], ['#5f7f3a', '#8a6a3a'], ['#8a743a', '#5a3a4a'], ['#74427a', '#3a5a4a'], ['#3a7a72', '#7a4a24']];
  function crowd(ctx, xa, xb, gate, v) {
    const { c, S, L, now } = v; if (!S.fans) S.fans = FANS.map(([coat, hat], i) => [0, 1].map(up => { const cn = FX.canvas(80, 116), g = cn.getContext('2d'); g.scale(1.6, 1.6); g.lineCap = 'round'; const bodyG = g.createLinearGradient(14, 0, 36, 0); bodyG.addColorStop(L.dir > 0 ? 0 : 1, css(L.tone(coat, 0.08))); bodyG.addColorStop(L.dir > 0 ? 1 : 0, css(L.tone(coat, 0.9))); g.strokeStyle = css(L.tone(coat, 0.5)); g.lineWidth = 5; g.beginPath(); if (up) { g.moveTo(17, 40); g.lineTo(9, 22); g.moveTo(33, 40); g.lineTo(42, 20); } else { g.moveTo(17, 42); g.lineTo(13, 54); g.moveTo(33, 42); g.lineTo(37, 54); } g.stroke(); if (up) { g.fillStyle = css(L.tone('#a87644', 0.7)); g.beginPath(); g.arc(9, 20, 3, 0, TAU); g.arc(42, 18, 3, 0, TAU); g.fill(); } g.fillStyle = bodyG; g.beginPath(); g.moveTo(19, 36); g.quadraticCurveTo(12, 52, 13, 72); g.lineTo(37, 72); g.quadraticCurveTo(38, 52, 31, 36); g.fill(); const h = PK.head(hat, L, 1); g.save(); g.translate(25, 26); if (i % 2) g.scale(-1, 1); g.scale(0.78, 0.78); g.drawImage(h, -34, -36, 68, 68); g.restore(); return cn; }));
    for (let row = 0; row < 2; row++) for (let x = xa + row * 13, i = 0; x < xb; x += 30, i++) { if (x < v.x0 - 40 || x > v.x1 + 40 || c.gapAt(x)) continue; const h = hash(i * 3.7 + row * 41 + gate), near = clamp(1 - Math.abs(v.race.runners.reduce((a, u) => Math.abs(u.x - x) < Math.abs(a) ? u.x - x : a, 900)) / 700, 0.15, 1), j = Math.abs(Math.sin(now * (6 + h * 2) + h * 20)) * 13 * near * (h > 0.25 ? 1 : 0.2), im = S.fans[(h * 97 | 0) % 6][near > 0.5 && Math.sin(now * 2 + h * 30) > -0.3 ? 1 : 0], s = c.surface(x), k = row ? 0.86 : 0.76; ctx.drawImage(im, x - 25 * k + (h - 0.5) * 12, s + (row ? 6 : 0) - 72 * k - j, 50 * k, 72.5 * k); }
  }

  /* ---------------- Ju fruit ---------------- */
  function drawFruit(ctx, v, focus) {
    const { c, now, th, gl, S, L } = v;
    c.fruit.forEach(f => {
      if (f.x < v.x0 - 40 || f.x > v.x1 + 40 || focus.fruit[f.id]) return;
      const sw = Math.sin(now * 1.7 + f.id) * 0.13, y = f.y + Math.sin(now * 2.2 + f.id) * 3;
      ctx.save(); ctx.translate(f.x, y - 90); ctx.rotate(sw * 0.6); ctx.strokeStyle = css(L.tone('#5a7a32', 0.6)); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(8, 20, 0, 72); ctx.stroke(); for (let k = 0; k < 6; k++) { ctx.save(); ctx.translate(3, -30 + k * 18); ctx.rotate(k % 2 ? 0.5 : 2.6); ctx.drawImage(S.leaves[1 + (k % 3)], 0, -5, 16, 10); ctx.restore(); } ctx.drawImage(S.fruitImg, -20, 57, 40, 50); ctx.restore();
      FX.orb(gl, f.x, y, 46, th.fruit, 0.42 + 0.12 * Math.sin(now * 3 + f.id));
      const tw = (now * 0.8 + f.id * 0.37) % 1; if (tw < 0.3) { const k = Math.sin(tw / 0.3 * Math.PI) * 12; ctx.fillStyle = 'rgba(255,255,240,.95)'; const X = f.x + 7, Y = y - 9; ctx.beginPath(); ctx.moveTo(X - k, Y); ctx.quadraticCurveTo(X, Y, X, Y - k); ctx.quadraticCurveTo(X, Y, X + k, Y); ctx.quadraticCurveTo(X, Y, X, Y + k); ctx.quadraticCurveTo(X, Y, X - k, Y); ctx.fill(); }
    });
  }

  /* ---------------- help for the one riding ---------------- */
  function aimAt(ctx, v, focus, f) {
    if (focus.mode === 'swing' || focus.finished || focus.climb > 0) return;
    const a = PR.pickAnchor(v.c, focus); if (!a) return;
    const n = v.now, r = 19 + Math.sin(n * 7) * 2.4, col = a.brittle ? '255,176,130' : '255,244,176';
    ctx.lineCap = 'round'; ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(' + col + ',.95)'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(a.x, a.y, r, n * 2.4 + k * TAU / 3, n * 2.4 + k * TAU / 3 + 1.3); ctx.stroke(); }
    const X = f.x, Y = f.y - 44, d = Math.hypot(a.x - X, a.y - Y), m = Math.floor(d / 24); for (let k = 1; k < m; k++) { const t = (k + (n * 2.2) % 1) / m; ctx.fillStyle = 'rgba(' + col + ',' + (0.16 + t * 0.4) + ')'; ctx.beginPath(); ctx.arc(lerp(X, a.x, t), lerp(Y, a.y, t) - Math.sin(t * Math.PI) * 8, 1.4 + t * 1.8, 0, TAU); ctx.fill(); }
    FX.orb(v.gl, a.x, a.y, 40, a.brittle ? '#ffb080' : '#fff0a0', 0.5);
  }
  function gauge(ctx, v, focus, f) {
    const cx = f.x, cy = f.y - 10, rr = 88, a0 = -PR.CLEAN[1] * Math.PI / 180, a1 = -PR.CLEAN[0] * Math.PI / 180, hd = Math.atan2(focus.vy, focus.vx), sp = Math.hypot(focus.vx, focus.vy), on = focus.vx > 0 && hd > a0 && hd < a1 && sp > 360;
    A._on = lerp(A._on || 0, on ? 1 : 0, 0.3); const k = A._on, r2 = rr + k * 4;
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(10,14,10,.38)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(cx, cy, r2, a0, a1); ctx.stroke();
    ctx.strokeStyle = on ? '#ffe27a' : 'rgba(196,240,170,.72)'; ctx.lineWidth = 5.5 + k * 2; ctx.beginPath(); ctx.arc(cx, cy, r2, a0, a1); ctx.stroke();
    if (on) FX.orb(v.gl, cx + Math.cos(hd) * rr, cy + Math.sin(hd) * rr, 60, '#ffe070', 0.8);
    if (sp > 60) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(hd); ctx.fillStyle = on ? '#fffbe0' : 'rgba(255,255,255,.86)'; ctx.beginPath(); ctx.moveTo(rr + 15, 0); ctx.lineTo(rr - 5, -7); ctx.lineTo(rr, 0); ctx.lineTo(rr - 5, 7); ctx.closePath(); ctx.fill(); ctx.restore(); }
    if (on && !v.L._no) { ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(30,20,6,.6)'; ctx.fillText('let go!', cx + 97, cy - 90); ctx.fillStyle = '#fff2b4'; ctx.fillText('let go!', cx + 96, cy - 91.5); }
  }

  /* ---------------- what flies about ---------------- */
  function runDust(u, v) {
    if (u.mode !== 'ground' || u.climb > 0 || v.race.t < 0) return; const sp = Math.abs(u.vx); if (sp < 120 || Math.random() > sp / 1100 * v.dt * 60) return;
    if (v.m.weather === 'rain') emit(u.x - 20, u.y + R0 - 2, 2, { kind: 'drop', sp: 130, r: 1.8, life: 0.4, g: 700, vx: -40 }); else emit(u.x - 24, u.y + R0 - 5, 1, { kind: 'dust', sp: 36, r: 10, life: 0.7, g: -24, vx: u.vx * 0.12, a: 0.5 });
    if (Math.random() < 0.4) emit(u.x - 12, u.y + R0 - 2, 1, { kind: 'blade', sp: 150, r: 3.4, life: 0.5, g: 700, vx: -30 });
  }
  function drawParts(ctx, gl, v) {
    const { S, th, L } = v;
    for (const p of parts) {
      if (p.x < v.x0 - 80 || p.x > v.x1 + 80) continue;
      const t = p.age / p.life, a = p.a * (t < 0.12 ? t / 0.12 : 1);
      switch (p.kind) {
        case 'dust': case 'mist': case 'smoke': { const im = (p.kind === 'dust' ? S.dust : p.kind === 'mist' ? S.steam : S.smoke)[p.k % 3], r = p.r * (0.7 + t * 1.9); ctx.globalAlpha = a * (1 - t) * (1 - t * 0.4); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(im, -r, -r, r * 2, r * 2); ctx.restore(); break; }
        case 'leaf': case 'blade': { const im = S.leaves[p.k % 4], r = p.r * 2, fl = p.kind === 'leaf' ? Math.cos(p.age * 6 + p.k) : 0.5; ctx.globalAlpha = Math.min(1, (1 - t) * 3); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, fl); ctx.drawImage(im, -r / 2, -r * 0.3, r, r * 0.6); ctx.restore(); break; }
        case 'petal': case 'confetti': ctx.globalAlpha = Math.min(1, (1 - t) * 3); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.age * 7 + p.k)); ctx.fillStyle = p.col; if (p.kind === 'petal') { ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.5, p.r, 0, 0, TAU); ctx.fill(); } else ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore(); break;
        case 'spark': { const l = 0.028 * (1 - t * 0.5); ctx.globalAlpha = 1 - t; ctx.strokeStyle = p.col; ctx.lineWidth = p.r * (1 - t * 0.6); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * l, p.y - p.vy * l - 0.1); ctx.stroke(); gl.globalAlpha = (1 - t) * 0.5; gl.strokeStyle = p.col; gl.lineWidth = p.r * 2.4; gl.beginPath(); gl.moveTo(p.x, p.y); gl.lineTo(p.x - p.vx * l, p.y - p.vy * l - 0.1); gl.stroke(); gl.globalAlpha = 1; break; }
        case 'drop': case 'juice': ctx.globalAlpha = (1 - t) * 0.9; ctx.strokeStyle = p.kind === 'juice' ? p.col : css(mix(L.sunCol, '#ffffff', 0.7)); ctx.lineWidth = p.r; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02 - 0.1); ctx.stroke(); break;
        case 'chip': ctx.globalAlpha = Math.min(1, (1 - t) * 3); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = css(L.tone(th.bark[1], 0.4 + (p.k % 5) / 9)); ctx.fillRect(-p.r * 1.5, -p.r * 0.5, p.r * 3, p.r); ctx.restore(); break;
        case 'star': ctx.globalAlpha = 1 - t; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = p.r * (k % 2 ? 0.75 : 1.8), an = k * Math.PI / 5; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); } ctx.fill(); ctx.restore(); break;
        case 'ring': { const r = p.r * (0.25 + 0.75 * (1 - Math.pow(1 - t, 3))); ctx.globalAlpha = (1 - t) * 0.85; ctx.strokeStyle = p.col; ctx.lineWidth = 6 * (1 - t) + 0.5; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke(); gl.globalAlpha = (1 - t) * 0.35; gl.strokeStyle = p.col; gl.lineWidth = 9 * (1 - t); gl.beginPath(); gl.arc(p.x, p.y, r, 0, TAU); gl.stroke(); gl.globalAlpha = 1; break; }
        case 'burst': { const e = 1 - Math.pow(1 - t, 3); ctx.globalAlpha = (1 - t); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; for (let k = 0; k < 11; k++) { const an = Math.PI + (k - 5) * 0.27, r0 = p.r * (0.35 + e * 0.75), r1 = r0 + p.r * (0.7 - Math.abs(k - 5) * 0.07) * (1 - t), w = 0.045 * (1 - t); ctx.beginPath(); ctx.moveTo(Math.cos(an - w) * r0, Math.sin(an - w) * r0); ctx.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); ctx.lineTo(Math.cos(an + w) * r0, Math.sin(an + w) * r0); ctx.fill(); } ctx.strokeStyle = p.col; ctx.lineWidth = 5 * (1 - t); ctx.beginPath(); ctx.arc(0, 0, p.r * (0.3 + e * 0.6), Math.PI * 0.55, Math.PI * 1.45); ctx.stroke(); ctx.restore(); FX.orb(gl, p.x, p.y, p.r * 1.3, p.col, 0.2 * (1 - t)); break; }
        case 'ember': case 'firefly': { const w = p.kind === 'ember' ? 1 - t : Math.max(0, Math.sin(t * Math.PI)) * (0.5 + 0.5 * Math.sin(p.age * 5 + p.k)); ctx.globalAlpha = w; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); FX.orb(gl, p.x, p.y, p.r * 9, p.col, w * 0.9); break; }
        default: ctx.globalAlpha = Math.sin(t * Math.PI) * a; ctx.drawImage(S.dot, p.x - p.r * 2, p.y - p.r * 2, p.r * 4, p.r * 4);
      }
    }
    ctx.globalAlpha = 1; gl.globalAlpha = 1;
  }
  let ambT = 0;
  function ambient(v, f) {
    ambT += v.dt; if (ambT < (A.lowFx ? 0.16 : 0.055)) return; ambT = 0;
    const { th, L, m } = v; if (m.weather === 'rain') { for (let k = 0; k < 2; k++) { const x = lerp(v.x0, v.x1, Math.random()), g = v.c.groundAt(x); if (g != null) emit(x, g - 1, 2, { kind: 'drop', sp: 80, r: 1.4, life: 0.3, g: 600 }); } return; }
    let kind = th.ambient; if (L.moon && kind !== 'embers') kind = Math.random() < 0.5 ? 'fireflies' : 'motes';
    const x = lerp(v.x0, v.x1 + 200, Math.random()), y = lerp(v.y0, v.y1, Math.random() * 0.75), wd = (m.wind || -20) * 0.7;
    if (kind === 'petals') emit(x, y, 1, { col: css(L.tone(['#ffd0e0', '#fff4f8', '#ffe8a0'][Math.random() * 3 | 0], 0.95)), sp: 30, r: 3, g: 26, life: 5, kind: 'petal', drag: 0.3, vx: wd });
    else if (kind === 'leaves') emit(x, y, 1, { sp: 30, r: 5.4, g: 34, life: 5, kind: 'leaf', drag: 0.3, vx: wd });
    else if (kind === 'embers') { emit(x, v.c.surface(x), 1, { col: '#ff9a40', sp: 60, r: 1.7, g: -60, life: 3.6, kind: 'ember', drag: 0.2, vx: m.wind || 0 }); if (Math.random() < 0.3) emit(x, y, 1, { sp: 10, r: 3, col: '#8a7a72', g: 18, life: 5, kind: 'petal', drag: 0.4, vx: wd }); }
    else if (kind === 'fireflies') emit(x, v.c.surface(x) - 20 - Math.random() * 260, 1, { col: '#d8ff70', sp: 26, r: 1.8, g: 0, life: 4, kind: 'firefly', drag: 0.1 });
    else if (kind === 'confetti') { if (Math.random() < 0.3) emit(x, v.y0, 1, { col: ['#ff6a5a', '#ffd84a', '#5ad0ff', '#9aff6a'][Math.random() * 4 | 0], sp: 30, r: 3.4, g: 60, life: 6, kind: 'confetti', drag: 0.4 }); }
    if (Math.random() < 0.6) emit(x, y, 1, { sp: 14, r: 1.3 + Math.random(), g: -4, life: 4, kind: 'mote', drag: 0.1, a: 0.6 });       // dust hanging in the light
  }

  /* ---------------- close to the eye ---------------- */
  function nearThings(ctx, S, W, H, U, now, cam, z, m, tall) {
    if (!S.near) return; const k = 1.5, span = U * 2.7, h = U * (tall ? 0.20 : 0.25);
    for (let i = 0; i < 4; i++) { const im = S.near[i % 2], w = h * im.width / im.height * (1.1 + hash(i) * 0.5), hh = h * (0.8 + hash(i * 3) * 0.6), n = span * 1.4, x = ((i * n / 4 + hash(i * 7) * 160 - cam.x * z * k) % n + n) % n - w * 1.2; if (x > W) continue; ctx.save(); ctx.transform(1, 0, Math.sin(now * 0.9 + i) * 0.03 + (m.wind || 0) * 0.0006, 1, x, H + hh * 0.24 - (cam.y - 480) * z * 0.12); ctx.drawImage(im, 0, -hh, w, hh); ctx.restore(); }
    const n = span * 2.1; for (let i = 0; i < 2; i++) { const im = S.over[i], w = U * 0.95, hh = U * 0.30, x = ((i * n / 2 + hash(i + 9) * 300 - cam.x * z * 1.28) % n + n) % n - w * 1.1; if (x > W) continue; ctx.save(); ctx.translate(x, Math.min(0, -hh * 0.36 - (cam.y - 380) * z * 0.10)); ctx.rotate(Math.sin(now * 0.7 + i) * 0.008); ctx.drawImage(im, 0, 0, w, hh); ctx.restore(); }
  }
  const drops = Array.from({ length: 260 }, (_, i) => [hash(i * 1.3), hash(i * 7.1), 0.5 + hash(i * 3.3) * 0.9]);
  function rain(ctx, W, H, now, cam, z, L) {
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = css(mix(L.sky[3], '#ffffff', 0.55), 0.16 + pass * 0.13); ctx.lineWidth = 0.9 + pass * 0.6; ctx.beginPath(); for (let i = pass; i < drops.length; i += 3) { const d = drops[i], s = d[2] * (0.6 + pass * 0.35), w = W * 1.3, x = ((d[0] * w - cam.x * z * 0.7 * s - now * 160) % w + w) % w - W * 0.12, y = (d[1] * H + now * 1250 * s) % (H + 60) - 30; ctx.moveTo(x, y); ctx.lineTo(x - 8 * s, y + 40 * s); } ctx.stroke(); }
  }
  function windLines(ctx, W, H, now, wind) {
    const d = Math.sign(wind); ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const ph = (now * (0.34 + hash(i) * 0.3) + hash(i * 3)) % 1, y = H * (0.08 + hash(i * 5 + Math.floor(now * 0.34 + hash(i * 3))) * 0.62), l = W * 0.22, x = d > 0 ? ph * (W + l * 2) - l : W + l - ph * (W + l * 2); ctx.strokeStyle = 'rgba(255,255,255,' + Math.sin(ph * Math.PI) * 0.34 + ')'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - d * l * 0.5, y); ctx.bezierCurveTo(x - d * l * 0.2, y - 9, x + d * l * 0.2, y + 9, x + d * l * 0.42, y); if (i % 3 === 0) ctx.arc(x + d * l * 0.42, y - 11, 11, Math.PI / 2, d > 0 ? -Math.PI * 0.9 : Math.PI * 1.9, d > 0); ctx.stroke(); }
  }
  function fogBank(ctx, S, W, H, U, now, cam, z) {
    const c = S.fogC, g = S.pat.fog && S.pat.fogW === W ? S.pat.fog : (S.pat.fogW = W, S.pat.fog = (() => { const g = ctx.createLinearGradient(W * 0.44, 0, W, 0); g.addColorStop(0, css(c, 0)); g.addColorStop(0.5, css(c, 0.55)); g.addColorStop(1, css(c, 0.94)); return g; })());
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) { const w = U * (1.7 + i * 0.4), h = U * 0.42, y = H * (0.22 + i * 0.22) - (cam.y - 420) * z * 0.4; let x = (-cam.x * z * (0.5 + i * 0.22) + now * (i % 2 ? 12 : -9)) % w; if (x > 0) x -= w; ctx.globalAlpha = 0.42; for (; x < W; x += w) ctx.drawImage(S.fogM, x, y, w + 1, h); } ctx.globalAlpha = 1;
  }
  /* streaks round the edge of the picture when you really fly */
  function speedLines(ctx, W, H, f, now, X, Y, L) {
    const sp = Math.hypot(f.vx, f.vy), k = clamp((sp - 860) / 700, 0, 0.8) + (f.boostT > 0 ? 0.55 : 0); if (k < 0.04) return;
    const D = Math.hypot(W, H) * 0.62, an = Math.atan2(f.vy, f.vx) * 0.6; ctx.fillStyle = css(mix(L.sunCol, '#ffffff', 0.7));
    for (let i = 0; i < 26; i++) { const ph = (now * (2.6 + hash(i) * 2) + hash(i * 7)) % 1, sd = i % 2 ? 1 : -1, y = sd * (0.32 + hash(i * 3 + Math.floor(now * (2.6 + hash(i) * 2) + hash(i * 7))) * 0.62) * D, x = (0.9 - ph * 1.8) * D, l = D * (0.10 + 0.16 * hash(i * 5)) * Math.min(1.4, k + 0.4); ctx.globalAlpha = Math.sin(ph * Math.PI) * Math.min(0.42, k * 0.42); ctx.save(); ctx.translate(X, Y); ctx.rotate(an); ctx.beginPath(); ctx.moveTo(x + l, y); ctx.lineTo(x, y - 1.5); ctx.lineTo(x - l * 0.2, y); ctx.lineTo(x, y + 1.5); ctx.fill(); ctx.restore(); }
    ctx.globalAlpha = 1;
  }

  /* ================= outside the race ================= */
  A.VIS = PK.VIS;
  const DAY = () => A._dayL || (A._dayL = K.light(A.THEMES.farm, { time: 'day', weather: 'clear', wind: 0 }));
  A.drawPunk = (ctx, u, SX, SY, z, now, th, focus) => { ctx.save(); ctx.translate(SX(0), SY(0)); ctx.scale(z, z); PK.draw(ctx, A._scratch || (A._scratch = FX.canvas(4, 4).getContext('2d')), u, { L: DAY(), now, groundAt: () => null, shadow: null }, focus, true); ctx.restore(); };
  /* a Punk and its rider, standing still for their picture */
  let back = null;
  function backdrop() {
    if (back) return back; const L = DAY(), th = A.THEMES.farm, c = back = FX.canvas(256, 256), g = c.getContext('2d'), r = PR.rng(4), s = K.sky(L, 3, 256, 256, th); g.drawImage(s, 0, 0, 256, 200);
    const R = K.ramp(L, th.leaf), D = K.dabs(R, 'leaf', 1, 3), t = FX.canvas(256, 256), q = t.getContext('2d'); K.foliage(q, D, r, [0, 1, 2, 3, 4, 5, 6].map(i => ({ x: i * 44 - 4, y: 150 + Math.sin(i * 2) * 18, r: 48 })), L, 0.9, 1.1); q.globalCompositeOperation = 'source-atop'; q.fillStyle = css(L.haze, 0.42); q.fillRect(0, 0, 256, 256); g.drawImage(K.soften(t, 4), 0, 0);
    const T = K.turf(L, th, 1, 5, false), gr = g.createLinearGradient(0, 190, 0, 256); gr.addColorStop(0, css(L.tone(th.grass[1], 0.7))); gr.addColorStop(1, css(L.tone(th.grass[0], 0.25))); g.fillStyle = gr; g.fillRect(0, 206, 256, 50); for (let k = 0; k < 4; k++) g.drawImage(T, k * -110, 0, 512, 62, 0, 146 + k * 14, 512, 62); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.drawImage(K.beams(L, 3), 60, -10, 260, 230); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(K.vignette(256, 256, L.deep, 0.7), 0, 0, 256, 256);
    return c;
  }
  A.portrait = function (canvas, punk, hat, now) {
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, L = DAY(), t = now || 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingQuality = 'high';
    const b = backdrop(), k = Math.max(W, H) / 256; ctx.drawImage(b, (W - 256 * k) / 2, (H - 256 * k) / 2, 256 * k, 256 * k);
    const z = H / 166, id = '_p' + punk.coat + (hat || '') + (punk.id || ''), u = { id, look: punk.look || 'me', x: 0, y: 0, vx: 0, vy: 0, mode: 'ground', coat: punk.coat, hat: hat || '#6a5a2a', boostT: 0, flipA: 0, stumble: 0, climb: 0 };
    ctx.save(); ctx.translate(W / 2 - 2 * z, H * 0.71); ctx.scale(z, z);
    if (!PK.VIS[u.id] || !now) { delete PK.VIS[u.id]; for (let i = 0; i < 26; i++) PK.step(u, 0.034, i * 0.034, R0, false); } else PK.step(u, clamp(now - (canvas._t || now), 0, 0.05), now, R0, false); canvas._t = now;
    const sc = A._scratch || (A._scratch = FX.canvas(4, 4).getContext('2d')), sh = FX.canvas(1, 1); ctx.globalAlpha = 0.5; ctx.fillStyle = css(L.deep); ctx.beginPath(); ctx.ellipse(0, R0 + 1, 50, 7, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; void sh;
    PK.draw(ctx, sc, u, { L, now: t, groundAt: () => null, shadow: null }, true, true); ctx.restore();
  };
  A.lighten = (hex, k) => FX.shade(hex, k);
})();

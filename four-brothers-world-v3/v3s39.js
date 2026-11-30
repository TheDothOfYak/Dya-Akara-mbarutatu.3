// © 2026 Isaac Flake. All Rights Reserved.
// v3s39 (3.30.0): the Leviathan's moves, McKay's picks only (art-wip/LEVIATHAN-MOVES.md), and the status effects they leave.
// Pace: a basic move about every 3 s, a special every 12 s, an ultimate every 60 s; a wind-up before each, no names.
// Balance ("same as Terraria"): a fully grown, well-armoured hero dies to about 7 basic hits; weaker heroes fewer.
// v3s38 hands the boss to RW.v3levMoves.start / .run when it leaves its cruise; v3s4 still runs cruise, shields and stages.
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world, U = RW.ui;
  if (!E || !P) return;
  const LEV = 'gemscale_leviathan', K = 3, NSEG = 100, GAPW = 66, HC = 33;
  const inRock = () => WD.def && WD.def.id === 'rock';
  const isLev = (b) => b && b.sp === LEV && inRock();
  const segR = (i) => (34 - 24 * Math.pow(i / NSEG, 1.3)) * K;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const head = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const pc = () => ({ x: P.x + 6, y: P.y + 14 });
  const arena = () => { const c = WD.meta && WD.meta.arena, T = RW.TILE; return c ? { cx: c.cx * T + 8, cy: c.cy * T + 8, rx: c.rx * T, ry: c.ry * T } : null; };
  const floorAt = (x) => { const a = arena(); if (!a) return x; const u = clamp((x - a.cx) / a.rx, -0.98, 0.98); return a.cy + a.ry * Math.sqrt(1 - u * u) - 30; };
  const roofAt = (x) => { const a = arena(); if (!a) return x; const u = clamp((x - a.cx) / a.rx, -0.98, 0.98); return a.cy - a.ry * Math.sqrt(1 - u * u) + 30; };
  // (3.30.2) you are in the fight only while alive and inside the Heart Chamber (a little past its edge)
  const away = () => { if (P.dead || !inRock()) return true; const a = arena(); if (!a) return true; const p = pc(), dx = (p.x - a.cx) / (a.rx + 500), dy = (p.y - a.cy) / (a.ry + 500); return dx * dx + dy * dy > 1; };
  function clearAll(b) { if (b) { (b.fx || []).forEach((f) => { if (f.type === 'v3z') f.z.length = 0; if (f.type === 'v3bm') f.l.length = 0; if (f.type === 'v3col') f.l.length = 0; }); b.fx = (b.fx || []).filter((f) => f.type !== 'v3dark' && f.type !== 'v3hide'); } for (let i = E.shots.length - 1; i >= 0; i--) if (E.shots[i].v3mine) E.shots.splice(i, 1); }
  const inside = (x, y, m) => { const a = arena(); if (!a) return { x, y }; const rx = a.rx - m, ry = a.ry - m; let dx = (x - a.cx) / rx, dy = (y - a.cy) / ry; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } return { x: a.cx + dx * rx, y: a.cy + dy * ry }; };

  // ---- damage (raw, before armour: 100/(100 + 8 x defence)) ----
  const BASIC = 150, SPECIAL = 200, ULT = 260, CONTACT = 90, STAGEM = [1, 1, 1.05, 1.1, 1.18];
  const D = (b, base, k) => Math.round(base * (k || 1) * STAGEM[b.stage || 1]);

  // =============================== status effects on your hero ===============================
  // McKay: the blinding ones 2-6 s, most 10-15 s.
  const ST = {
    gem_cut: { name: 'Gem-Cut', t: 10, col: '#e8c040', bleed: 3 },
    swept: { name: 'Swept', t: 10, col: '#5fe0c8' },
    dazed: { name: 'Dazed', t: 10, col: '#c8b8ff' },
    frostbite: { name: 'Frostbite', t: 12, col: '#9adcf6' },
    brittle: { name: 'Brittle', t: 12, col: '#d8f4ff' },
    light_marked: { name: 'Light-Marked', t: 12, col: '#ffffff' },
    numb: { name: 'Numb', t: 12, col: '#8cc0de' },
    snow_blind: { name: 'Snow-Blind', t: 3, col: '#ffffff', blind: 1 },
    bone_pierced: { name: 'Bone-Pierced', t: 15, col: '#e8e0c8', bleed: 3 },
    bloodied: { name: 'Bloodied', t: 12, col: '#c83a3a' },
    red_sight: { name: 'Red Sight', t: 5, col: '#ff3a3a', blind: 1 },
    bone_locked: { name: 'Bone-Locked', t: 15, col: '#c8c0a8' },
    burning: { name: 'Burning', t: 12, col: '#ff8a3a', bleed: 4 },
    overheated: { name: 'Overheated', t: 10, col: '#ffb070' },
    scorched: { name: 'Scorched Armour', t: 12, col: '#c83a20' },
    smoke_blind: { name: 'Smoke-Blind', t: 4, col: '#6a6060', blind: 1 },
    branded: { name: 'Branded', t: 15, col: '#ff5a3a' },
  };
  P.v3st = P.v3st || {};
  let lockN = 0;
  function giveSt(id) {
    const s = ST[id]; if (!s || P.dead) return;
    const had = P.v3st[id] > 0; P.v3st[id] = s.t;
    if (id === 'bone_locked' && !had) lockN = 0;
    if (!had && RW.fx) RW.fx.text(P.x + 6, P.y - 20, s.name, s.col);
  }
  const has = (id) => P.v3st[id] > 0;
  RW.v3status = { give: giveSt, has, ST };
  // hits through here: Brittle makes the next one hurt half again, then it's gone
  function hurt(d, x, src, st) {
    if (P.dead) return;
    const before = P.hp, inv = P.invulnT > 0;
    if (has('brittle') && !inv) { d = Math.round(d * 1.5); P.v3st.brittle = 0; }
    P.hurt(d, Math.sign(pc().x - x) || 1, src || 'levmove');
    if (st && !inv && P.hp < before) giveSt(st);
  }
  // Space presses free you from Bone-Locked (McKay: 30 presses)
  window.addEventListener('keydown', (e) => { if (e.code === 'Space' && has('bone_locked') && !e.repeat) { lockN++; if (lockN >= 30) { P.v3st.bone_locked = 0; RW.fx && RW.fx.text(P.x + 6, P.y - 20, 'Free!', '#ffffff'); } } });
  // slower moving (Frostbite), slower swings (Numb), weaker armour (Scorched Armour)
  { const bMM = P.moveMul; P.moveMul = function () { const m = bMM ? bMM.apply(this, arguments) : 1; return has('frostbite') ? m * 0.6 : m; }; }
  if (P.startSwing) { const bS = P.startSwing; P.startSwing = function () { const r = bS.apply(this, arguments); if (has('numb')) { P.swingT *= 1.4; P.swingDur *= 1.4; } return r; }; }
  { const bDef = P.defense; P.defense = function () { const d = bDef.apply(this, arguments); return has('scorched') ? Math.floor(d * 0.5) : d; }; }
  let lastHp = null, bleedT = 0, pushT = 0;
  function tickSt(dt) {
    if (P.dead) { P.v3st = {}; lastHp = null; lockN = 0; return; }
    for (const k in P.v3st) if (P.v3st[k] > 0) P.v3st[k] = Math.max(0, P.v3st[k] - dt);
    // bleeding and burning: damage over time, straight past armour
    bleedT += dt;
    if (bleedT >= 1) { bleedT = 0; let dmg = 0; for (const k in P.v3st) if (P.v3st[k] > 0 && ST[k].bleed) dmg += ST[k].bleed;
      if (dmg) { P.hp -= dmg; RW.fx.text(P.x + 6, P.y - 6, '-' + dmg, has('burning') ? '#ff8a3a' : '#c83a3a'); if (P.hp <= 0 && P.die) P.die(); } }
    // Bloodied: healing does half
    if (lastHp != null && P.hp > lastHp && has('bloodied')) P.hp = lastHp + (P.hp - lastHp) * 0.5;
    lastHp = P.hp;
    // Swept: the currents throw you about. Dazed: your controls wobble.
    pushT -= dt;
    if (pushT <= 0 && (has('swept') || has('dazed'))) { pushT = has('swept') ? 0.7 : 0.45;
      if (has('swept')) { P.vx += rnd(-320, 320); P.vy += rnd(-220, 120); }
      if (has('dazed')) { P.vx = -P.vx * 0.8 + rnd(-140, 140); } }
    // Bone-Locked: pinned
    if (has('bone_locked')) { P.vx = 0; P.vy = 0; }
    // Overheated blocks the dash (the dash trinkets read this)
    P.v3noDash = has('overheated');
    drawHud();
  }
  if (P.update) { const bU = P.update; P.update = function (dt) { const r = bU.apply(this, arguments); if (has('bone_locked')) { P.vx = 0; P.vy = 0; } return r; }; }

  // the status chips, under the health bars
  let hud = null;
  function drawHud() {
    if (typeof document === 'undefined') return;
    if (!hud) { hud = document.createElement('div'); hud.id = 'v3status'; hud.style.cssText = 'position:fixed;left:12px;top:104px;z-index:30;display:flex;flex-direction:column;gap:3px;font:12px ui-monospace,monospace;pointer-events:none'; document.body.appendChild(hud); }
    const on = Object.keys(P.v3st).filter((k) => P.v3st[k] > 0);
    const html = on.map((k) => `<div style="background:#0c0a10e0;border:1px solid ${ST[k].col};color:${ST[k].col};padding:2px 6px">${ST[k].name} ${Math.ceil(P.v3st[k])}s${k === 'bone_locked' ? ` · mash SPACE ${lockN}/30` : ''}</div>`).join('');
    if (hud._h !== html) { hud._h = html; hud.innerHTML = html; }
  }

  // =============================== the moves ===============================
  const fxGet = (b, type) => (b.fx || []).find((f) => f.type === type);
  const fxSet = (b, type, o) => { b.fx = (b.fx || []).filter((f) => f.type !== type); if (o) b.fx.push(Object.assign({ type, t: 0 }, o)); return o; };
  const zones = (b) => (fxGet(b, 'v3z') || fxSet(b, 'v3z', { z: [] })).z;
  const beams = (b) => (fxGet(b, 'v3bm') || fxSet(b, 'v3bm', { l: [] })).l;
  const cols = (b) => (fxGet(b, 'v3col') || fxSet(b, 'v3col', { l: [] })).l;
  const hide = (b, on) => fxSet(b, 'v3hide', on ? { x: 1 } : null);
  const dark = (b, col) => fxSet(b, 'v3dark', col ? { col } : null);
  // zone kinds: fire, ice, blood, fog, mine, smoke. They hurt (and leave a status) while you stand in them.
  const ZK = { fire: { dmg: 0.16, st: 'burning' }, ice: { dmg: 0.12, st: 'frostbite' }, blood: { dmg: 0.1, st: 'bloodied' }, fog: { dmg: 0, st: 'red_sight' }, smoke: { dmg: 0, st: 'smoke_blind' }, mine: { dmg: 0, st: null } };
  const zone = (b, kind, x, y, r, life, o) => { const z = zones(b); if (z.length > 90) z.shift(); z.push(Object.assign({ kind, x: Math.round(x), y: Math.round(y), r, life, t: 0 }, o || {})); };
  const COL = { gem: ['#e0525a', '#4fa8f0', '#5fd98a', '#a86ef0', '#f2c94c'], ice: ['#bfeaff', '#ffffff', '#6aa8cc'], light: ['#ffffff', '#d8f4ff', '#9adcf6'], bone: ['#e8e0c8', '#c8c0a8', '#948c70'], blood: ['#8a1a1e', '#c83a3a', '#4a0a14'], fire: ['#ff5a3a', '#ffb070', '#ffe0a0'] };
  function shot(b, x, y, ang, v, dmg, kind, col, o) {
    E.shots.push(Object.assign({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 3.5, owner: 'e', dmg, kind: kind || 'bshard', color: col || '#ffffff', v3mine: 1 }, o || {}));
  }
  const mouth = (b) => { const h = head(b); return { x: h.x + Math.cos(b.ang) * 40 * K, y: h.y + Math.sin(b.ang) * 40 * K }; };
  function follow(b) { let x0 = b.x + b.w / 2, y0 = b.y + b.h / 2; for (const s of b.segs) { const dx = s.x - x0, dy = s.y - y0, d = Math.hypot(dx, dy) || 1; s.x = x0 + dx / d * GAPW; s.y = y0 + dy / d * GAPW; x0 = s.x; y0 = s.y; } }
  function steer(b, dt, tx, ty, spd, turn, free) {
    const h = head(b); let da = Math.atan2(ty - h.y, tx - h.x) - (b.ang || 0);
    while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
    b.ang = (b.ang || 0) + clamp(da, -turn * dt, turn * dt); if (RW.v3levNeck) RW.v3levNeck(b);
    spd *= RW.v3levSwim ? RW.v3levSwim(b) : 1;   // McKay: 1/3 of the original speed in stages 1-3, 1/2 in stage 4
    let nx = h.x + Math.cos(b.ang) * spd * dt, ny = h.y + Math.sin(b.ang) * spd * dt;
    if (!free) { const q = inside(nx, ny, 34 * K); nx = nx + (q.x - nx) * 0.5; ny = ny + (q.y - ny) * 0.5; }
    b.x = nx - b.w / 2; b.y = ny - b.h / 2; b.face = Math.cos(b.ang) >= 0 ? 1 : -1; b.v3spd = spd; follow(b);
  }
  // put the head somewhere new with the body laid out straight behind it (only while hidden)
  function place(b, x, y, ang) { b.ang = ang; b.x = x - b.w / 2; b.y = y - b.h / 2; b.segs.forEach((s, i) => { s.x = x - Math.cos(ang) * GAPW * (i + 1); s.y = y - Math.sin(ang) * GAPW * (i + 1); }); }
  // hits from the head (once a move) and from a stretch of the body (now and then)
  function headHit(b, m, dmg, st, r) { if (m.hit || fxGet(b, 'v3hide')) return; const h = head(b), p = pc(); if (Math.hypot(p.x - h.x, p.y - h.y) < (r || 68 * K * 0.6)) { m.hit = 1; hurt(dmg, h.x, 'levmove', st); } }
  function bodyHit(b, m, i0, i1, dmg, st, dt) { m.bcd = (m.bcd || 0) - (dt || 0); if (m.bcd > 0 || fxGet(b, 'v3hide')) return; const p = pc();
    for (let i = i0; i <= Math.min(i1, b.segs.length - 1); i++) { const s = b.segs[i]; if (Math.hypot(p.x - s.x, p.y - s.y) < segR(i) + 26) { m.bcd = 0.8; hurt(dmg, s.x, 'levmove', st); return; } } }
  const swim = () => 1;   // speeds below are the original ones; steer() scales them (v3s38's SWIM)
  const ahead = (b, d) => { const p = pc(), h = head(b), a = Math.atan2(p.y - h.y, p.x - h.x); return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }; };

  // --- building blocks (m = this move's own state; c = the pace) ---
  const lunge = (o) => (b, m, dt, c) => {   // pull back is the wind-up; then it lunges and bites
    const p = pc(), spd = (o.spd || 1500) * swim(b) * c.k;
    if (m.t < 0.05 && o.pre) o.pre(b, m);
    if (m.t < (o.dur || 0.9)) { const q = m.t < 0.25 ? p : (m.lock || (m.lock = ahead(b, 300))); steer(b, dt, q.x, q.y, spd, o.turn || 1.8); headHit(b, m, D(b, BASIC, o.k), o.st); if (o.trail) o.trail(b, m, dt); return false; }
    if (!m.after && o.after) { m.after = 1; o.after(b, m); }
    steer(b, dt, p.x, p.y, spd * 0.3, 2); return m.t > (o.dur || 0.9) + 0.3;
  };
  const snap = (o) => (b, m, dt, c) => {   // whips round and snaps behind itself
    if (m.t < 0.4) { b.ang += (m.dir || (m.dir = Math.random() < 0.5 ? 1 : -1)) * 7.8 * dt; if (RW.v3levNeck) RW.v3levNeck(b); const h = head(b); steer(b, dt, h.x + Math.cos(b.ang) * 50, h.y + Math.sin(b.ang) * 50, 260 * swim(b), 20); headHit(b, m, D(b, BASIC), o.st, 68 * K * 0.9); return false; }
    if (!m.after) { m.after = 1; const h = head(b); if (o.ring) for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; zone(b, o.ring, h.x + Math.cos(a) * 260, h.y + Math.sin(a) * 260, 70, 4); } }
    steer(b, dt, pc().x, pc().y, 200 * swim(b), 2); return m.t > 0.8;
  };
  const pass = (o) => (b, m, dt, c) => {   // a fast pass that brings a stretch of its body through where you are
    const p = pc(); if (!m.tgt) { const h = head(b), a = Math.atan2(p.y - h.y, p.x - h.x); m.tgt = { x: p.x + Math.cos(a) * 1400, y: p.y + Math.sin(a) * 1400 * 0.6 }; }
    steer(b, dt, m.tgt.x, m.tgt.y, (o.spd || 1400) * swim(b) * c.k, 1.4);
    bodyHit(b, m, o.i0, o.i1, D(b, BASIC, o.k), o.st, dt); if (o.trail) o.trail(b, m, dt);
    return m.t > (o.dur || 1.6);
  };
  const volley = (o) => (b, m, dt, c) => {   // hangs back and shoots
    const p = pc(), h = head(b); steer(b, dt, p.x + (h.x < p.x ? -900 : 900), p.y - 200, 220 * swim(b), 2.4);
    if (m.t > (m.n || 0) * (o.gap || 0.35) + 0.15 && (m.n || 0) < (o.n || 3)) { m.n = (m.n || 0) + 1; o.fire(b, m); RW.audio && RW.audio.sfx(o.sfx || 'crystal'); }
    return m.t > (o.n || 3) * (o.gap || 0.35) + 0.6;
  };
  const dive = (o) => (b, m, dt, c) => {   // gone below, a warning under you, then it bursts up through the floor
    const p = pc(), n = o.n || 1, per = 2.3, i = Math.floor(m.t / per), t = m.t - i * per;
    if (i >= n) { hide(b, false); steer(b, dt, p.x, p.y - 400, 300 * swim(b), 2); return m.t > n * per + 0.4; }
    if (t < 0.7) { if (!m['d' + i]) { m['d' + i] = 1; m.hit = 0; } const h = head(b); steer(b, dt, h.x + Math.cos(b.ang) * 100, floorAt(h.x) + 200, 900 * swim(b), 4, true); if (t > 0.45) hide(b, true); return false; }
    if (t < 1.5) { if (!m['w' + i]) { m['w' + i] = 1; m.wx = o.where ? o.where(b, m).x : p.x; zone(b, 'warn', m.wx, floorAt(m.wx), 160, 0.9); } return false; }
    if (!m['u' + i]) { m['u' + i] = 1; hide(b, false); place(b, m.wx, floorAt(m.wx) + 500, -Math.PI / 2); RW.fx.shake(7, 0.5); if (o.burst) o.burst(b, m); }
    const h = head(b); steer(b, dt, h.x, h.y - 400, 1700 * swim(b) * c.k + 300, 1, true); headHit(b, m, D(b, SPECIAL, o.k), o.st); return false;
  };
  const vanish = (o) => (b, m, dt, c) => {   // slips away, strikes from the side
    const p = pc();
    if (m.t < 0.4) { if (!m.v) { m.v = 1; const h = head(b); if (o.on) o.on(b, m, h); } steer(b, dt, head(b).x, head(b).y, 100, 2); return false; }
    if (m.t < 1.4) { hide(b, true); if (!m.s) { m.s = 1; m.side = Math.random() < 0.5 ? -1 : 1; } zone(b, 'warn', p.x - m.side * 520, p.y, 90, 0.12); return false; }
    if (!m.go) { m.go = 1; hide(b, false); place(b, p.x - m.side * 1500, p.y, m.side > 0 ? 0 : Math.PI); }
    const h = head(b); steer(b, dt, h.x + m.side * 300, p.y, 1700 * swim(b) * c.k + 300, 0.6, true); headHit(b, m, D(b, SPECIAL, o.k), o.st);
    if (o.trail) o.trail(b, m, dt); return m.t > 2.6;
  };
  const coil = (o) => (b, m, dt, c) => {   // curls round to cut off a side, or round you, or round the room
    const p = pc(), a = arena();
    if (!m.c) { m.c = o.where(b, p, a); m.a = Math.atan2(head(b).y - m.c.y, head(b).x - m.c.x); }
    const R = o.r0 + (o.r1 - o.r0) * clamp(m.t / (o.dur || 4), 0, 1); m.a += (o.om || 1.2) * dt * (b.stage === 4 ? 1.6 : 1);
    steer(b, dt, m.c.x + Math.cos(m.a) * R, m.c.y + Math.sin(m.a) * R, R * (o.om || 1.2) * 1.5 * (b.stage === 4 ? 1.6 : 1) + 200, 4);
    bodyHit(b, m, 0, NSEG - 1, D(b, SPECIAL, 0.8), o.st, dt); if (o.tick) o.tick(b, m, dt);
    return m.t > (o.dur || 4);
  };
  const inhale = (o) => (b, m, dt, c) => {   // draws the water in, then blows it out
    const p = pc(), mo = mouth(b);
    if (m.t < 1.6) { steer(b, dt, p.x + (head(b).x < p.x ? -700 : 700), p.y, 120 * swim(b), 3); b.ang = Math.atan2(p.y - mo.y, p.x - mo.x); if (RW.v3levNeck) RW.v3levNeck(b);
      const dx = mo.x - p.x, dy = mo.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 1800) { const pull = Math.min(700, 500000 / (d + 300)); P.vx += dx / d * pull * dt * 2; P.vy += dy / d * pull * dt * 2; }
      if (Math.random() < dt * 30) RW.fx.spawn({ x: p.x + rnd(-200, 200), y: p.y + rnd(-200, 200), vx: dx * 0.6, vy: dy * 0.6, life: 0.6, color: '#bfeaff', add: true, kind: 'bubble' }); return false; }
    if (!m.f) { m.f = 1; o.blow(b, m, mo, Math.atan2(p.y - mo.y, p.x - mo.x)); RW.fx.shake(5, 0.4); }
    return m.t > 2.3;
  };
  const columns = (o) => (b, m, dt, c) => {   // shafts or bursts along the floor, warned first
    const p = pc(); steer(b, dt, p.x + Math.cos(m.t) * 900, p.y - 500, 220 * swim(b), 2);
    const n = o.n || 8, gap = o.gap || 0.35;
    if (m.t > (m.k || 0) * gap && (m.k || 0) < n) { m.k = (m.k || 0) + 1; const xs = o.xs ? o.xs(b, m) : [p.x + rnd(-500, 500)]; xs.forEach((x) => cols(b).push({ x: Math.round(x), w: o.w || 90, t: 0, warn: o.warn || 0.9, life: (o.warn || 0.9) + 0.5, kind: o.kind, up: !!o.up, st: o.st, dmg: D(b, ULT, o.k || 0.6) })); }
    return m.t > n * gap + (o.warn || 0.9) + 0.6;
  };
  const rain = (b, n, kind, col, st, k, spread) => { const p = pc(); for (let i = 0; i < n; i++) { const x = spread ? arena().cx + rnd(-arena().rx * 0.9, arena().rx * 0.9) : p.x + rnd(-700, 700); shot(b, x, roofAt(x), Math.PI / 2, 60, D(b, BASIC, k || 0.4), 'rain', pick(col), { grav: 520, warn: 0.6 + Math.random() * 1.2, life: 6, v3st: st }); } };
  const fan = (b, x, y, a0, n, spread, v, k, kind, col, st, o) => { for (let i = 0; i < n; i++) shot(b, x, y, a0 + (n > 1 ? (i - (n - 1) / 2) * spread : 0), v, D(b, BASIC, k), kind, pick(col), Object.assign({ v3st: st }, o || {})); };
  const ring = (b, x, y, n, v, k, kind, col, st, a0) => { for (let i = 0; i < n; i++) shot(b, x, y, (a0 || 0) + i / n * 6.283, v, D(b, BASIC, k), kind, pick(col), { v3st: st }); };
  const aimAt = (x, y) => { const p = pc(); return Math.atan2(p.y - y, p.x - x); };
  const spiral = (o) => (b, m, dt, c) => {   // round the whole chamber, closing in
    const a = arena(), dur = o.dur || 6;
    if (m.t < dur) { m.a = (m.a == null ? Math.atan2(head(b).y - a.cy, head(b).x - a.cx) : m.a) + (o.om || 1.0) * dt * (b.stage === 4 ? 1.5 : 1);
      const k = 0.85 - 0.5 * (m.t / dur); steer(b, dt, a.cx + Math.cos(m.a) * a.rx * k, a.cy + Math.sin(m.a) * a.ry * k, (o.om || 1.0) * a.rx * k * 1.4 * (b.stage === 4 ? 1.5 : 1), 4);
      bodyHit(b, m, 0, NSEG - 1, D(b, ULT, 0.7), o.st, dt); if (o.tick) o.tick(b, m, dt); return false; }
    return lunge({ spd: 1700, dur: 0.9, k: 1.4, st: o.st })(b, Object.assign(m, { t: m.t - dur }), dt, c) && (m.t += dur, true) || (m.t += dur, false);
  };
  const hunt = (o) => (b, m, dt, c) => {   // the lights go: only its eyes (or its glow) show, and it hunts
    if (!m.d) { m.d = 1; dark(b, o.col); }
    const n = o.n || 3, per = o.per || 2.2, i = Math.floor(m.t / per), t = m.t - i * per, p = pc();
    if (i >= n) { dark(b, null); hide(b, false); return true; }
    if (o.hidden && t < per * 0.45) hide(b, true); else hide(b, false);
    if (t < per * 0.45) { steer(b, dt, p.x + Math.cos(i * 2.3) * 1000, p.y + Math.sin(i * 2.3) * 600, 600 * swim(b) + 200, 3); m.hit = 0; return false; }
    steer(b, dt, p.x, p.y, 1700 * swim(b) * c.k + 300, 2.2); headHit(b, m, D(b, ULT, 0.7), o.st); return false;
  };

  // --- every picked move, by stage ---
  const M = {
    // ===== stage 1: teal and gems =====
    head_strike: { s: 1, c: 'b', ch: 1, run: lunge({ st: 'dazed' }) },
    tail_crack: { s: 1, c: 'b', run: (b, m, dt, c) => { const tl = b.segs[NSEG - 1], p = pc(); steer(b, dt, p.x + Math.cos(m.t * 2) * 700, p.y - 300, 400 * swim(b), 3);
      if (m.t > 0.5 && !m.f) { m.f = 1; RW.fx.shake(4, 0.3); RW.audio && RW.audio.sfx('swing'); fan(b, tl.x, tl.y, aimAt(tl.x, tl.y), 5, 0.12, 700, 0.5, 'spark', COL.gem, 'swept'); } return m.t > 1.2; } },
    fin_slice: { s: 1, c: 'b', ch: 1, run: pass({ i0: 0, i1: 14, st: null, dur: 1.4 }) },
    gem_shot: { s: 1, c: 'b', r: 1, run: volley({ n: 3, fire: (b, m) => { const s = b.segs[8 + m.n * 9]; fan(b, s.x, s.y, aimAt(s.x, s.y), 3, 0.09, 520, 0.4, 'bshard', COL.gem, 'gem_cut'); } }) },
    snap_turn: { s: 1, c: 'b', run: snap({ st: null }) },
    deep_dive: { s: 1, c: 's', run: dive({ st: 'dazed' }) },
    gem_trail: { s: 1, c: 's', run: pass({ i0: 0, i1: 8, dur: 2.6, spd: 900, trail: (b, m, dt) => { m.g = (m.g || 0) + dt; if (m.g > 0.22) { m.g = 0; const s = b.segs[20]; zone(b, 'mine', s.x, s.y, 40, 1.6, { boom: 'gem' }); } } }) },
    sweep_pass: { s: 1, c: 's', ch: 1, run: (b, m, dt, c) => { const a = arena(); if (!m.d) { m.d = head(b).x < a.cx ? 1 : -1; } steer(b, dt, a.cx + m.d * a.rx * 1.2, pc().y, 1300 * swim(b) * c.k + 200, 1.6); bodyHit(b, m, 0, NSEG - 1, D(b, SPECIAL), 'swept', dt); return m.t > 3; } },
    coil_snare: { s: 1, c: 's', run: coil({ where: (b, p, a) => ({ x: p.x + (p.x < a.cx ? 700 : -700), y: p.y }), r0: 600, r1: 420, st: 'swept' }) },
    shadow_pass: { s: 1, c: 's', ch: 1, run: vanish({ st: 'dazed' }) },
    abyssal_spiral: { s: 1, c: 'u', run: spiral({ st: 'swept' }) },
    living_wall: { s: 1, c: 'u', run: (b, m, dt, c) => { const a = arena(); if (!m.d) { m.d = pc().x < a.cx ? -1 : 1; m.x0 = a.cx - m.d * a.rx * 0.9; }
      const u = clamp(m.t / 4.5, 0, 1), x = m.x0 + m.d * u * a.rx * 1.8, y = a.cy + a.ry * 0.55 * Math.sin(u * Math.PI * 6);
      if (m.t < 4.5) steer(b, dt, x, y, 1400, 6); else steer(b, dt, head(b).x, head(b).y + 10, 30, 1);
      bodyHit(b, m, 0, NSEG - 1, D(b, ULT, 0.7), 'gem_cut', dt);
      if (m.t > 4.5 && m.t < 7 && (m.g = (m.g || 0) + dt) > 0.6) { m.g = 0; const s = pick(b.segs); fan(b, s.x, s.y, aimAt(s.x, s.y), 1, 0, 480, 0.4, 'bshard', COL.gem, 'gem_cut'); }
      return m.t > 7.5; } },

    // ===== stage 2: cold light, ice =====
    frost_bite: { s: 2, c: 'b', ch: 1, run: lunge({ st: 'frostbite', after: (b) => { const h = head(b); for (let k = 0; k < 6; k++) zone(b, 'ice', h.x + rnd(-200, 200), h.y + rnd(-200, 200), 80, 3); } }) },
    light_shard: { s: 2, c: 'b', r: 1, run: volley({ n: 2, gap: 0.6, fire: (b) => { const mo = mouth(b); shot(b, mo.x, mo.y, aimAt(mo.x, mo.y), 380, D(b, BASIC, 0.5), 'orb', '#ffffff', { v3home: 2.2, v3st: 'light_marked', life: 4 }); } }) },
    horn_gore: { s: 2, c: 'b', ch: 1, run: lunge({ st: 'brittle', k: 1.15, spd: 1600 }) },
    frost_snap: { s: 2, c: 'b', run: snap({ st: 'frostbite', ring: 'ice' }) },
    cold_flick: { s: 2, c: 'b', r: 1, run: volley({ n: 1, fire: (b) => { const mo = mouth(b); fan(b, mo.x, mo.y, aimAt(mo.x, mo.y), 9, 0.1, 560, 0.35, 'bshard', COL.ice, 'numb'); } }) },
    light_prism: { s: 2, c: 's', run: (b, m, dt) => { const a = arena(), p = pc(); steer(b, dt, a.cx + Math.cos(m.t) * a.rx * 0.7, a.cy - a.ry * 0.4, 250 * swim(b), 2);
      const L = beams(b); L.length = 0; const n = 4, R = Math.min(a.rx, a.ry) * 0.75, rot = m.t * 0.45, cx = (m.cx = m.cx || p.x), cy = (m.cy = m.cy || p.y);
      for (let i = 0; i < n; i++) { const a0 = rot + i / n * 6.283, a1 = rot + (i + 1) / n * 6.283; L.push({ ax: cx + Math.cos(a0) * R, ay: cy + Math.sin(a0) * R * 0.7, bx: cx + Math.cos(a1) * R, by: cy + Math.sin(a1) * R * 0.7, warn: m.t < 1 ? 1 : 0, col: '#d8f4ff', st: 'snow_blind', dmg: D(b, SPECIAL, 0.6) }); L.push({ ax: cx, ay: cy, bx: cx + Math.cos(a0) * R, by: cy + Math.sin(a0) * R * 0.7, warn: m.t < 1 ? 1 : 0, col: '#9adcf6', st: 'snow_blind', dmg: D(b, SPECIAL, 0.6) }); }
      if (m.t > 5.5) { L.length = 0; return true; } return false; } },
    twin_dive: { s: 2, c: 's', run: dive({ n: 2, st: 'frostbite', burst: (b, m) => { for (let k = 0; k < 5; k++) zone(b, 'ice', m.wx + rnd(-220, 220), floorAt(m.wx) - rnd(0, 120), 80, 4); } }) },
    the_long_breath: { s: 2, c: 's', run: inhale({ blow: (b, m, mo, a) => fan(b, mo.x, mo.y, a, 15, 0.07, 640, 0.45, 'bshard', COL.ice, 'frostbite') }) },
    cold_shadow: { s: 2, c: 's', ch: 1, run: vanish({ st: 'frostbite', on: (b, m, h) => { RW.fx.flash('#d8f4ff', 0.25); const p = pc(); if (Math.hypot(p.x - h.x, p.y - h.y) < 900) giveSt('snow_blind'); } }) },
    avalanche_of_light: { s: 2, c: 'u', run: columns({ n: 12, gap: 0.3, kind: 'light', st: 'snow_blind', xs: () => [pc().x + rnd(-400, 400), pc().x + rnd(-900, 900)] }) },
    starless_cold: { s: 2, c: 'u', run: hunt({ col: '#04060c', n: 3, st: 'frostbite' }) },
    glacial_slam: { s: 2, c: 'u', run: (b, m, dt, c) => { const p = pc(); if (m.t < 1.2) { steer(b, dt, p.x, floorAt(p.x) + 100, 1500 * swim(b) + 300, 2.4); headHit(b, m, D(b, ULT, 0.8), 'frostbite'); return false; }
      if (!m.s) { m.s = 1; m.x = head(b).x; RW.fx.shake(14, 0.8); RW.audio && RW.audio.sfx('roar'); }
      const k = Math.floor((m.t - 1.2) / 0.12); while ((m.k || 0) < Math.min(k, 16)) { m.k = (m.k || 0) + 1; [-1, 1].forEach((d) => { const x = m.x + d * m.k * 120; zone(b, 'ice', x, floorAt(x) - 30, 90, 6, { wave: 1 }); }); }
      steer(b, dt, head(b).x, head(b).y - 200, 200, 2); return m.t > 3.4; } },
    cold_swarm: { s: 2, c: 'u', run: (b, m, dt) => { const p = pc(); steer(b, dt, p.x + 1000, p.y - 400, 250 * swim(b), 2);
      if (!m.f) { m.f = 1; for (let i = 0; i < 24; i++) { const s = b.segs[(i * 4) % NSEG]; shot(b, s.x, s.y, rnd(0, 6.283), 120, D(b, BASIC, 0.35), 'orb', pick(COL.ice), { life: 9, v3fish: 1, v3home: 0.9, warn: 0, v3delay: 1.5 + i * 0.12, v3st: 'frostbite' }); } }
      return m.t > 4; } },

    // ===== stage 3: bone and blood =====
    skull_bite: { s: 3, c: 'b', ch: 1, run: lunge({ st: 'bone_pierced', pre: (b) => { const h = head(b); zone(b, 'blood', h.x, h.y, 200, 2.5); } }) },
    rib_rake: { s: 3, c: 'b', ch: 1, run: pass({ i0: 15, i1: 60, st: 'bone_pierced', dur: 1.8 }) },
    blood_swell: { s: 3, c: 'b', r: 1, run: volley({ n: 1, fire: (b) => { const s = b.segs[25]; zone(b, 'blood', s.x, s.y, 170, 4, { vx: Math.cos(aimAt(s.x, s.y)) * 260, vy: Math.sin(aimAt(s.x, s.y)) * 260 }); } }) },
    great_horn_gore: { s: 3, c: 'b', ch: 1, run: lunge({ st: 'bone_pierced', k: 1.2, spd: 1650, dur: 1 }) },
    jaw_rake: { s: 3, c: 'b', run: lunge({ st: 'bone_pierced', k: 0.9, dur: 0.6, spd: 1300 }) },
    blood_dive: { s: 3, c: 's', run: dive({ st: 'bloodied', where: () => ({ x: pc().x + rnd(-500, 500) }), burst: (b, m) => zone(b, 'blood', m.wx, floorAt(m.wx) - 100, 320, 4) }) },
    bloody_wake: { s: 3, c: 's', ch: 1, run: pass({ i0: 0, i1: 10, dur: 2.6, spd: 1000, st: 'bloodied', trail: (b, m, dt) => { m.g = (m.g || 0) + dt; if (m.g > 0.18) { m.g = 0; const s = b.segs[12]; zone(b, 'fog', s.x, s.y, 220, 5); } } }) },
    rib_cage_trap: { s: 3, c: 's', run: coil({ where: (b, p) => ({ x: p.x, y: p.y }), r0: 520, r1: 330, st: 'bone_locked', om: 1.5 }) },
    blood_inhale: { s: 3, c: 's', run: inhale({ blow: (b, m, mo, a) => { for (let i = 0; i < 6; i++) { const aa = a + (i - 2.5) * 0.14; zone(b, 'blood', mo.x, mo.y, 150, 3.5, { vx: Math.cos(aa) * 520, vy: Math.sin(aa) * 520 }); } } }) },
    hunt_in_the_fog: { s: 3, c: 's', ch: 1, run: vanish({ st: 'bone_pierced', on: (b, m, h) => { for (let k = 0; k < 8; k++) zone(b, 'fog', h.x + rnd(-400, 400), h.y + rnd(-300, 300), 260, 4); } }) },
    red_tide: { s: 3, c: 'u', run: hunt({ col: '#1a0204', n: 4, st: 'bloodied', hidden: true }) },
    ossuary: { s: 3, c: 'u', run: columns({ n: 6, gap: 0.5, kind: 'bone', up: true, st: 'bone_pierced', xs: (b) => [0, 1, 2].map(() => { const s = b.segs[(Math.random() * 80) | 0]; return s.x; }).concat([pc().x]) }) },
    hunt_in_the_dark: { s: 3, c: 'u', run: hunt({ col: '#020204', n: 3, per: 2.6, st: 'red_sight', hidden: true }) },
    spine_rake: { s: 3, c: 'u', run: (b, m, dt) => { const a = arena(); if (!m.d) m.d = head(b).x < a.cx ? 1 : -1; const x = head(b).x + m.d * 300; steer(b, dt, x, roofAt(x) + 120, 900 * swim(b) + 200, 3);
      if ((m.g = (m.g || 0) + dt) > 0.12 && m.t > 0.8) { m.g = 0; const s = b.segs[(Math.random() * 40) | 0]; shot(b, s.x + rnd(-60, 60), s.y + 60, Math.PI / 2, 80, D(b, BASIC, 0.5), 'rain', pick(COL.bone), { grav: 520, life: 5, v3st: 'bone_pierced' }); }
      if (Math.abs(head(b).x - a.cx) > a.rx * 0.8 && m.t > 1.5) m.d = -m.d; return m.t > 6; } },

    // ===== stage 4: burning (McKay: mostly charges, super fast) =====
    molten_chomp: { s: 4, c: 'b', ch: 1, run: lunge({ st: 'burning', spd: 1900, after: (b) => { const h = head(b); for (let k = 0; k < 5; k++) zone(b, 'fire', h.x + rnd(-160, 160), h.y + rnd(-160, 160), 80, 3); } }) },
    fire_whip: { s: 4, c: 'b', run: (b, m, dt) => { const tl = b.segs[NSEG - 1], p = pc(); steer(b, dt, p.x + Math.cos(m.t * 3) * 600, p.y - 200, 900, 3);
      if (m.t > 0.4 && !m.f) { m.f = 1; const a = aimAt(tl.x, tl.y); for (let k = 1; k < 9; k++) zone(b, 'fire', tl.x + Math.cos(a) * k * 110, tl.y + Math.sin(a) * k * 110, 70, 3.5); fan(b, tl.x, tl.y, a, 3, 0.1, 800, 0.5, 'fire', COL.fire, 'burning'); } return m.t > 1; } },
    sail_slash: { s: 4, c: 'b', ch: 1, run: pass({ i0: 0, i1: NSEG - 1, st: 'burning', spd: 1800, dur: 1.3 }) },
    heat_pulse: { s: 4, c: 'b', r: 1, run: (b, m, dt) => { steer(b, dt, pc().x + 800, pc().y, 500, 2); if (!m.f && m.t > 0.3) { m.f = 1; b.v3heart = Math.max(b.v3heart || 0, 0.6); const s = b.segs[HC]; ring(b, s.x, s.y, 16, 420, 0.4, 'fire', COL.fire, 'burning'); } return m.t > 0.9; } },
    spike_burst: { s: 4, c: 'b', run: (b, m, dt) => { steer(b, dt, pc().x, pc().y, 600, 2); if (!m.f && m.t > 0.35) { m.f = 1; for (let i = 20; i < 56; i += 4) { const s = b.segs[i]; const a = Math.atan2(s.y - b.segs[i - 1].y, s.x - b.segs[i - 1].x); [-1, 1].forEach((d) => shot(b, s.x, s.y, a + d * Math.PI / 2, 520, D(b, BASIC, 0.45), 'bshard', pick(COL.bone), { v3st: 'scorched' })); } RW.fx.shake(4, 0.3); } return m.t > 0.9; } },
    burning_snap: { s: 4, c: 'b', ch: 1, run: snap({ st: 'burning', ring: 'fire' }) },
    ember_flick: { s: 4, c: 'b', r: 1, run: volley({ n: 1, fire: (b) => { const mo = mouth(b); fan(b, mo.x, mo.y, aimAt(mo.x, mo.y), 11, 0.09, 620, 0.35, 'fire', COL.fire, 'burning'); } }) },
    eyes_of_fire: { s: 4, c: 's', run: (b, m, dt) => { const p = pc(), mo = mouth(b); steer(b, dt, p.x + (head(b).x < p.x ? -900 : 900), p.y, 100, 2); if (m.a0 == null) m.a0 = aimAt(mo.x, mo.y) - 0.6;
      const L = beams(b); L.length = 0; const sw = m.a0 + clamp((m.t - 0.8) / 2.2, 0, 1) * 1.2;
      for (let i = 0; i < 5; i++) { const a = sw + (i - 2) * 0.22; L.push({ ax: mo.x, ay: mo.y, bx: mo.x + Math.cos(a) * 2600, by: mo.y + Math.sin(a) * 2600, warn: m.t < 0.8 ? 1 : 0, col: '#ff6a3a', st: 'burning', dmg: D(b, SPECIAL, 0.6) }); }
      if (m.t > 3.2) { L.length = 0; return true; } return false; } },
    meteor_dive: { s: 4, c: 's', ch: 1, run: (b, m, dt, c) => { const p = pc();
      if (m.t < 0.9) { const h = head(b); steer(b, dt, h.x, roofAt(h.x) - 600, 1800, 4, true); if (m.t > 0.6) hide(b, true); return false; }
      if (m.t < 1.9) { m.wx = p.x; zone(b, 'warn', m.wx, floorAt(m.wx), 220, 0.12); return false; }
      if (!m.d) { m.d = 1; hide(b, false); place(b, m.wx, roofAt(m.wx) - 400, Math.PI / 2); }
      const h = head(b); steer(b, dt, h.x, h.y + 400, 2400, 1, true); headHit(b, m, D(b, SPECIAL, 1.2), 'burning');
      if (h.y > floorAt(h.x) - 60 && !m.l) { m.l = 1; RW.fx.shake(14, 0.8); for (let k = -5; k <= 5; k++) zone(b, 'fire', h.x + k * 110, floorAt(h.x + k * 110) - 20, 90, 4); ring(b, h.x, h.y - 60, 12, 500, 0.4, 'fire', COL.fire, 'burning', Math.PI); }
      return m.t > 3; } },
    fire_wake: { s: 4, c: 's', ch: 1, run: pass({ i0: 0, i1: 8, st: 'burning', spd: 1900, dur: 2.2, trail: (b, m, dt) => { m.g = (m.g || 0) + dt; if (m.g > 0.1) { m.g = 0; const s = b.segs[6]; zone(b, 'fire', s.x, s.y, 90, 4); } } }) },
    burning_sweep: { s: 4, c: 's', ch: 1, run: (b, m, dt, c) => { const a = arena(); if (!m.d) m.d = head(b).x < a.cx ? 1 : -1; steer(b, dt, a.cx + m.d * a.rx * 1.2, pc().y, 2000, 1.6); bodyHit(b, m, 0, NSEG - 1, D(b, SPECIAL), 'burning', dt);
      if ((m.g = (m.g || 0) + dt) > 0.08) { m.g = 0; const s = b.segs[10]; zone(b, 'fire', s.x, s.y, 100, 4); } return m.t > 2.4; } },
    inferno_roar: { s: 4, c: 's', run: (b, m, dt) => { steer(b, dt, head(b).x, head(b).y - 30, 60, 1); if (!m.f) { m.f = 1; RW.audio && RW.audio.sfx('roar'); RW.fx.shake(12, 1.2); rain(b, 16, 'rain', COL.fire, 'burning', 0.5); brandFlare(); } return m.t > 1.8; } },
    burning_coil: { s: 4, c: 's', run: coil({ where: (b, p, a) => ({ x: a.cx, y: a.cy }), r0: 900, r1: 700, st: 'burning', om: 1.4, tick: (b, m, dt) => { if ((m.g = (m.g || 0) + dt) > 0.4) { m.g = 0; const s = pick(b.segs); zone(b, 'fire', s.x, s.y - 80, 80, 2.5); } } }) },
    heart_exposed: { s: 4, c: 's', run: (b, m, dt) => { steer(b, dt, pc().x + 900, pc().y, 200, 2); b.v3bare = Math.max(b.v3bare || 0, m.t < 1.6 ? 0.3 : 0);
      if (m.t > 1.6 && !m.f) { m.f = 1; b.v3heart = 1; const s = b.segs[HC]; ring(b, s.x, s.y, 22, 520, 0.6, 'fire', COL.fire, 'burning'); RW.fx.shake(8, 0.5); } return m.t > 2.4; } },
    smoke_pass: { s: 4, c: 's', ch: 1, run: vanish({ st: 'burning', on: (b, m, h) => { for (let k = 0; k < 10; k++) zone(b, 'smoke', h.x + rnd(-400, 400), h.y + rnd(-300, 300), 240, 3); const p = pc(); if (Math.hypot(p.x - h.x, p.y - h.y) < 900) giveSt('smoke_blind'); } }) },
    the_final_spiral: { s: 4, c: 'u', run: spiral({ st: 'burning', om: 1.3, tick: (b, m, dt) => { if ((m.g = (m.g || 0) + dt) > 0.25) { m.g = 0; const h = head(b), a = arena(); shot(b, h.x, h.y, Math.atan2(a.cy - h.y, a.cx - h.x), 420, D(b, BASIC, 0.5), 'fire', pick(COL.fire), { v3st: 'burning' }); } } }) },
    molten_rain: { s: 4, c: 'u', run: (b, m, dt) => { const a = arena(); steer(b, dt, a.cx + Math.cos(m.t * 1.2) * a.rx * 0.7, a.cy - a.ry * 0.5, 900, 3); if ((m.g = (m.g || 0) + dt) > 0.5 && m.t < 5) { m.g = 0; rain(b, 8, 'rain', COL.fire, 'burning', 0.45, true); } return m.t > 6.5; } },
    magma_heart: { s: 4, c: 'u', run: columns({ n: 5, gap: 1.0, kind: 'magma', up: true, st: 'burning', warn: 0.8, xs: (b) => { b.v3heart = 1; const p = pc(); return [p.x, p.x + rnd(-700, -200), p.x + rnd(200, 700), pc().x + rnd(-1200, 1200)]; } }) },
    heartfire_nova: { s: 4, c: 'u', run: (b, m, dt) => { steer(b, dt, head(b).x + Math.cos(b.ang) * 100, head(b).y, 300, 1.5); const k = Math.floor((m.t - 0.5) / 0.9);
      while ((m.k || 0) <= Math.min(k, 3) && m.t > 0.5) { const s = b.segs[HC]; b.v3heart = 1; RW.fx.shake(9, 0.4); ring(b, s.x, s.y, 26, 380 + (m.k || 0) * 60, 0.5, 'fire', COL.fire, 'burning', (m.k || 0) * 0.12); m.k = (m.k || 0) + 1; } return m.t > 4.2; } },
    burning_sail_sweep: { s: 4, c: 'u', run: (b, m, dt) => { const a = arena(); if (!m.d) { m.d = head(b).x < a.cx ? 1 : -1; m.n = 0; } steer(b, dt, a.cx + m.d * a.rx * 1.25, a.cy + Math.sin(m.t * 2) * a.ry * 0.3, 2100, 1.4); bodyHit(b, m, 0, NSEG - 1, D(b, ULT, 0.7), 'scorched', dt);
      if ((m.g = (m.g || 0) + dt) > 0.07) { m.g = 0; const s = b.segs[30]; zone(b, 'fire', s.x, s.y - 60, 100, 5); }
      if (m.d * (head(b).x - a.cx) > a.rx * 0.95 && m.n < 2) { m.d = -m.d; m.n++; } return m.t > 6; } },
    eruption: { s: 4, c: 'u', run: (b, m, dt) => { const p = pc(); if (m.t < 1.1) { steer(b, dt, p.x, floorAt(p.x) + 100, 1900, 2.6); headHit(b, m, D(b, ULT, 0.8), 'burning'); return false; }
      if (!m.s) { m.s = 1; m.x = head(b).x; RW.fx.shake(16, 1); } steer(b, dt, head(b).x, head(b).y - 300, 600, 2);
      const k = Math.floor((m.t - 1.1) / 0.18); while ((m.k || 0) < Math.min(k, 9)) { m.k = (m.k || 0) + 1; [-1, 1].forEach((d) => cols(b).push({ x: Math.round(m.x + d * m.k * 160), w: 80, t: 0, warn: 0.6, life: 1.6, kind: 'magma', up: true, st: 'burning', dmg: D(b, ULT, 0.6) })); }
      return m.t > 3.6; } },
    last_heartbeat: { s: 4, c: 'u', once: 1, low: 1, run: (b, m, dt) => { const p = pc(); steer(b, dt, p.x + Math.cos(m.t) * 900, p.y + Math.sin(m.t) * 500, 1400, 3); b.v3bare = 0.5;
      if ((m.g = (m.g || 0) + dt) > 0.35) { m.g = 0; b.v3heart = 1; rain(b, 3, 'rain', COL.fire, 'burning', 0.4, true); const s = pick(b.segs); zone(b, 'fire', s.x, s.y, 100, 3); }
      if (b.v3lhHit) { U.toast && U.toast('Its heart falters!'); return true; } return m.t > 10; } },
  };
  // statuses McKay picked for each stage that no move above gives on its own come from the shots and zones
  // (gem_cut: gem shots; frostbite/numb/brittle/light_marked/snow_blind; bloodied/red_sight/bone_locked/bone_pierced; burning/overheated/scorched/smoke_blind/branded)
  ['molten_chomp', 'burning_snap', 'sail_slash'].forEach((id) => { M[id].st2 = 'overheated'; });
  ['fire_whip', 'meteor_dive', 'burning_sweep'].forEach((id) => { M[id].st2 = 'branded'; });

  // Branded: a burn that flares each time it roars or winds up
  function brandFlare() { if (has('branded') && !P.dead) { P.hp -= 8; RW.fx.text(P.x + 6, P.y - 10, '-8', '#ff5a3a'); RW.fx.burst && RW.fx.burst(P.x + 6, P.y + 10, COL.fire, 8, 80, { add: true, kind: 'glow', life: 0.4 }); if (P.hp <= 0 && P.die) P.die(); } }

  // ---- choosing: an ultimate every 60 s, a special every 12 s, a basic otherwise; stage 4 mostly charges ----
  function choose(b) {
    const s = b.stage || 1, frac = b.hp / b.maxhp;
    const of = (cat) => Object.keys(M).filter((k) => M[k].s === s && M[k].c === cat && !(M[k].once && (b.v3once || {})[k]) && !(M[k].low && frac > 0.1));
    let cat = 'b';
    if (b.shield) { const l = of('b').filter((k) => M[k].r); return l.length ? pick(l) : null; }
    if (s === 4 && frac <= 0.1 && !(b.v3once || {}).last_heartbeat) return 'last_heartbeat';
    if ((b.v3uT || 0) >= 60) cat = 'u'; else if ((b.v3sT || 0) >= 12) cat = 's';
    let l = of(cat).filter((k) => k !== b.v3last && k !== 'last_heartbeat'); if (!l.length) l = of(cat);
    if (!l.length) return null;
    let w = l.map((k) => (s === 4 && M[k].ch ? 3 : 1)), tot = w.reduce((a, x) => a + x, 0), r = Math.random() * tot;
    for (let i = 0; i < l.length; i++) { r -= w[i]; if (r <= 0) return l[i]; } return l[0];
  }
  function start(b) {
    if (away()) return false;
    const id = choose(b); if (!id) return false;
    const mv = M[id]; b.state = 'v3m'; b.st = 0; b.v3mv = { id, t: 0 }; b.v3last = id;
    if (mv.c === 'u') { b.v3uT = 0; b.v3sT = Math.max(0, (b.v3sT || 0) - 4); } else if (mv.c === 's') b.v3sT = 0;
    if (mv.once) (b.v3once = b.v3once || {})[id] = 1;
    b.v3lhHit = 0; brandFlare(); return true;
  }
  const fast = (b) => (b.phase === 3 ? 1.35 : b.stage === 3 ? 1.25 : b.phase === 2 ? 1.15 : 1);
  function end(b, kk) {
    const m = b.v3mv; hide(b, false); dark(b, null); beams(b).length = 0; b.v3mv = null;
    b.state = 'cruise'; b.st = 0;
    // the gap until the next move, in v3s4's slowed clock: about 3 s from one basic to the next
    const realGap = Math.max(0.4, 3 - (m ? m.t : 0)), k = kk;
    b.dur = realGap * k * fast(b);
  }
  function run(b, dt, kk) {
    const m = b.v3mv; if (!m || !M[m.id]) { end(b, kk); return; }
    if (away()) { clearAll(b); end(b, kk); return; }   // you died or left: it stops, and what it left behind goes
    b.t = (b.t || 0) + dt; b.hitT = (b.hitT || 0) - dt; (b.fx || []).forEach((f) => { f.t += dt; });
    m.t += dt;
    let done = false; try { done = M[m.id].run(b, m, dt, { k: Math.min(1.6, kk) }); } catch (e) { done = true; if (window.console) console.warn('lev move', m.id, e); }
    if (m.hit && M[m.id].st2 && !m.st2) { m.st2 = 1; giveSt(M[m.id].st2); }
    // touching its head always hurts; in stage 4 its spikes too
    if (!fxGet(b, 'v3hide') && !P.dead) { const p = pc(), h = head(b); let near = Math.hypot(p.x - h.x, p.y - h.y) < 68 * K * 0.6;
      if (!near && b.stage === 4) for (let i = 0; i < NSEG && !near; i += 2) { const s = b.segs[i]; near = Math.hypot(p.x - s.x, p.y - s.y) < segR(i); }
      if (near) hurt(D(b, CONTACT), h.x, 'leviathan'); }
    if (done) end(b, kk);
  }
  RW.v3levMoves = { start, run, M, choose };

  // ---- what every hero feels from the zones, beams and columns (also on a friend's screen) ----
  let zcd = 0, bcd = 0, ccd = 0;
  function feel(b, dt) {
    if (away()) { clearAll(b); return; }
    const p = pc(); zcd -= dt; bcd -= dt; ccd -= dt;
    const Z = zones(b);
    for (let i = Z.length - 1; i >= 0; i--) { const z = Z[i]; z.t += dt; if (z.vx) { z.x += z.vx * dt; z.y += z.vy * dt; z.vx *= 1 - dt * 0.6; z.vy *= 1 - dt * 0.6; }
      if (z.kind === 'mine' && z.t >= z.life) { ring(b, z.x, z.y, 6, 360, 0.35, 'bshard', COL.gem, 'gem_cut', Math.random()); RW.fx.burst && RW.fx.burst(z.x, z.y, COL.gem, 10, 120, { add: true, kind: 'glow', life: 0.4 }); }
      if (z.t >= z.life) { Z.splice(i, 1); continue; }
      const kd = ZK[z.kind]; if (!kd || P.dead) continue;
      if (Math.hypot(p.x - z.x, p.y - z.y) < z.r) { if (kd.st) giveSt(kd.st); if (kd.dmg && zcd <= 0) { zcd = 0.6; hurt(D(b, BASIC, kd.dmg), z.x, 'levzone'); } }
      if (z.kind === 'fire' && Math.random() < dt * 3) RW.fx.light(z.x, z.y, 0.9, 0.4, 0.1);
    }
    beams(b).forEach((l) => { if (l.warn || bcd > 0 || P.dead) return; const dx = l.bx - l.ax, dy = l.by - l.ay, L2 = dx * dx + dy * dy || 1, t = clamp(((p.x - l.ax) * dx + (p.y - l.ay) * dy) / L2, 0, 1);
      if (Math.hypot(p.x - (l.ax + dx * t), p.y - (l.ay + dy * t)) < 40) { bcd = 0.5; hurt(l.dmg, l.ax + dx * t, 'levbeam', l.st); } });
    const C = cols(b); for (let i = C.length - 1; i >= 0; i--) { const q = C[i]; q.t += dt; if (q.t > q.life) { C.splice(i, 1); continue; }
      if (q.t > q.warn && !q.hit && !P.dead && Math.abs(p.x - q.x) < q.w * 0.6) { q.hit = 1; if (ccd <= 0) { ccd = 0.3; hurt(q.dmg, q.x, 'levcol', q.st); P.vy = -420; } }
      if (q.t > q.warn && !q.sh) { q.sh = 1; RW.fx.shake(3, 0.2); } }
    // my shots: homing (more when you're Light-Marked), late starters (the ice-fish) and their statuses
    E.shots.forEach((s) => { if (!s.v3mine) return;
      if (s.v3delay > 0) { s.v3delay -= dt; s.vx *= 1 - dt * 2; s.vy *= 1 - dt * 2; if (s.v3delay <= 0) { const a = Math.atan2(p.y - s.y, p.x - s.x); s.vx = Math.cos(a) * 520; s.vy = Math.sin(a) * 520; } return; }
      const hm = (s.v3home || 0) + (has('light_marked') ? 1.2 : 0);
      if (hm) { const sp = Math.hypot(s.vx, s.vy) || 1, a = Math.atan2(s.vy, s.vx), w = Math.atan2(p.y - s.y, p.x - s.x); let da = w - a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; const na = a + clamp(da, -hm * dt, hm * dt); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; }
      if (s.v3st && !(s.warn > 0) && !P.dead && P.invulnT <= 0 && Math.abs(s.x - p.x) < P.w / 2 + 3 && Math.abs(s.y - (P.y + P.h / 2)) < P.h / 2 + 3) giveSt(s.v3st);
    });
  }

  // ---- the outer loop: status ticks, move clocks, feeling the effects ----
  const baseUp = E.updateBoss;
  E.updateBoss = function (dt) {
    const r = baseUp.apply(this, arguments), b = E.boss;
    if (RW.game && RW.game.playing) tickSt(dt);
    if (!isLev(b) || b.dead || !b.segs) { if (away()) clearAll(b && b.sp === LEV ? b : null); return r; }
    if (!b.v3xf && b.state !== 'emerge') { b.v3sT = (b.v3sT || 0) + dt; b.v3uT = (b.v3uT || 0) + dt; }
    if (b.v3wind > 0 && !b.v3brandW) { b.v3brandW = 1; brandFlare(); } if (!(b.v3wind > 0)) b.v3brandW = 0;
    feel(b, dt);
    return r;
  };
  // the heart, hit in Last Heartbeat, ends it
  const baseDamage = E.damage;
  E.damage = function (e, d) { const r = baseDamage.apply(this, arguments); if (isLev(e) && e.v3mv && e.v3mv.id === 'last_heartbeat' && e.segs) { const p = pc(), s = e.segs[HC]; if (Math.hypot(p.x - s.x, p.y - s.y) < segR(HC) + 70) e.v3lhHit = 1; } return r; };
  // the old contact damage (cruising) on the new scale
  if (RW.SPECIES[LEV]) RW.SPECIES[LEV].dmg = CONTACT;

  // ---- drawing: zones, beams, columns and warnings in the boss's frame; darkness and blinding over the screen ----
  const baseFx = RW.v3levFxDraw;
  RW.v3levFxDraw = function (g, b, ox, oy, time) {
    if (baseFx) try { baseFx.apply(this, arguments); } catch (e) { /* old effects */ }
    const px = 6, sq = (x, y, s, c) => { g.fillStyle = c; g.fillRect(Math.round((x + ox) / px) * px - s / 2, Math.round((y + oy) / px) * px - s / 2, s, s); };
    g.save();
    zones(b).forEach((z) => { const life = 1 - z.t / z.life, n = Math.max(4, Math.round(z.r / 14));
      if (z.kind === 'warn') { g.globalAlpha = 0.5 + 0.4 * Math.sin(time * 20); g.strokeStyle = '#ff3a2a'; g.lineWidth = 6; g.strokeRect(Math.round(z.x + ox - z.r), Math.round(z.y + oy - 24), z.r * 2, 24); g.globalAlpha = 1; return; }
      const C = z.kind === 'fire' ? COL.fire : z.kind === 'ice' ? COL.ice : z.kind === 'blood' ? COL.blood : z.kind === 'fog' ? ['#3a0a10', '#5a1418', '#2a0408'] : z.kind === 'smoke' ? ['#2a2626', '#3a3434', '#1a1818'] : COL.gem;
      g.globalAlpha = Math.min(1, life * 2) * (z.kind === 'fog' || z.kind === 'smoke' ? 0.55 : z.kind === 'blood' ? 0.7 : 0.85);
      if (z.kind === 'fire') g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < n; k++) { const a = k * 2.399 + z.t * (z.kind === 'fire' ? 3 : 0.6), rr = z.r * Math.sqrt((k + 0.5) / n), s = z.kind === 'mine' ? 12 : 18 + (k % 3) * 6; sq(z.x + Math.cos(a) * rr * 0.8, z.y + Math.sin(a) * rr * 0.8 - (z.kind === 'fire' ? (time * 40 + k * 9) % 30 : 0), s, C[k % C.length]); }
      if (z.kind === 'mine') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.5 * Math.sin(time * 18); sq(z.x, z.y, 18, '#ffffff'); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; });
    beams(b).forEach((l) => { g.globalCompositeOperation = 'lighter'; g.globalAlpha = l.warn ? 0.25 + 0.2 * Math.sin(time * 25) : 0.9; g.strokeStyle = l.col; g.lineWidth = l.warn ? 4 : 18; g.beginPath(); g.moveTo(l.ax + ox, l.ay + oy); g.lineTo(l.bx + ox, l.by + oy); g.stroke(); if (!l.warn) { g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; });
    cols(b).forEach((q) => { const fl = floorAt(q.x), rf = roofAt(q.x), warn = q.t < q.warn;
      const C = q.kind === 'light' ? COL.light : q.kind === 'bone' ? COL.bone : COL.fire;
      if (warn) { g.globalAlpha = 0.35 + 0.3 * Math.sin(time * 22); g.fillStyle = C[0]; if (q.up) g.fillRect(Math.round(q.x + ox - q.w / 2), Math.round(fl + oy - 12), q.w, 12); else g.fillRect(Math.round(q.x + ox - 3), Math.round(rf + oy), 6, fl - rf); g.globalAlpha = 1; return; }
      const k = clamp((q.t - q.warn) / 0.15, 0, 1), fade = clamp((q.life - q.t) / 0.4, 0, 1), top = q.up ? fl - (fl - rf) * 0.55 * k : rf, bot = q.up ? fl : rf + (fl - rf) * k;
      g.globalAlpha = fade; if (q.kind !== 'bone') g.globalCompositeOperation = 'lighter';
      for (let y = top; y < bot; y += px * 3) { const w = q.w * (q.kind === 'bone' ? 0.3 + 0.7 * (bot - y) / (bot - top + 1) : 0.7 + 0.3 * Math.sin(y * 0.05 + time * 20)); g.fillStyle = C[((y / 18) | 0) % C.length]; g.fillRect(Math.round(q.x + ox - w / 2), Math.round(y + oy), Math.round(w), px * 3); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; });
    // the ice-fish: little glowing fish over their orbs
    E.shots.forEach((q) => { if (!q.v3fish) return; g.save(); g.translate(Math.round(q.x + ox), Math.round(q.y + oy)); g.rotate(Math.atan2(q.vy, q.vx)); g.fillStyle = '#6aa8cc'; g.fillRect(-14, -5, 22, 10); g.fillStyle = '#d8f4ff'; g.fillRect(-10, -3, 16, 5); g.fillStyle = '#bfeaff'; g.fillRect(-22, -8, 8, 16); g.fillStyle = '#05070c'; g.fillRect(3, -2, 3, 3); g.restore(); });
    g.restore();
  };
  // darkness (Starless Cold, Red Tide, Hunt in the Dark) and the blinding statuses, over everything
  if (RW.fx && RW.fx.drawOver) { const bO = RW.fx.drawOver; RW.fx.drawOver = function (g, cam) {
    const r = bO.apply(this, arguments), b = E.boss, cw = g.canvas.width, ch = g.canvas.height;
    const dk = isLev(b) && fxGet(b, 'v3dark');
    const m = g.getTransform(), toScr = (x, y) => ({ x: m.a * (x - cam.x) + m.c * (y - cam.y) + m.e, y: m.b * (x - cam.x) + m.d * (y - cam.y) + m.f });
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    if (dk) { const me = toScr(P.x + 6, P.y + 14), eye = RW.v3levEye ? toScr(RW.v3levEye.x, RW.v3levEye.y) : null;
      const gr = g.createRadialGradient(me.x, me.y, 30, me.x, me.y, 260); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, dk.col); g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      if (eye && !fxGet(b, 'v3hide')) { g.globalCompositeOperation = 'lighter'; const er = 40, e2 = g.createRadialGradient(eye.x, eye.y, 2, eye.x, eye.y, er); e2.addColorStop(0, dk.col === '#04060c' ? 'rgba(160,220,255,0.9)' : 'rgba(255,40,30,0.95)'); e2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e2; g.fillRect(eye.x - er, eye.y - er, er * 2, er * 2); g.globalCompositeOperation = 'source-over'; } }
    const vign = (col, a) => { const gr = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.25, cw / 2, ch / 2, Math.max(cw, ch) * 0.7); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, col.replace('A', a)); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); };
    if (has('frostbite')) vign('rgba(120,190,255,A)', 0.45);
    if (has('red_sight')) vign('rgba(120,0,0,A)', 0.85);
    if (has('smoke_blind')) { g.fillStyle = `rgba(20,18,18,${0.5 * Math.min(1, P.v3st.smoke_blind)})`; g.fillRect(0, 0, cw, ch); vign('rgba(10,8,8,A)', 0.9); }
    if (has('snow_blind')) { g.fillStyle = `rgba(255,255,255,${0.85 * Math.min(1, P.v3st.snow_blind / 3)})`; g.fillRect(0, 0, cw, ch); }
    if (has('bone_locked')) { g.fillStyle = '#e8e0c8'; g.font = 'bold 22px ui-monospace,monospace'; g.textAlign = 'center'; g.fillText(`MASH SPACE  ${lockN}/30`, cw / 2, ch * 0.3); }
    g.restore(); return r;
  }; }
})(window.RW);

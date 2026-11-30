// © 2026 Isaac Flake. All Rights Reserved.
// v3s47 (3.31.0): the Gravekeeper rebuilt with McKay's approved art (v3s46 BOSSART) and his picked moves
// (art-wip/GRAVEKEEPER-MOVES.md). One health bar (shown as its name only), phase 2 at 50%.
//  * Phase 1, the Moon Guardian: a stone guardian with a halo of moon spikes and two stone fists on chains (the left one
//    holds a cold lantern). It can't be hurt while a fist is still whole. A fist whose chain snaps (at half its health)
//    crawls after you on its own, as strong as before. Once both fists are broken the full moon in its chest is open.
//    Losing the lantern makes it angrier (faster).
//    Moves: Fist Throw, Stomp, Chain Sweep, Moonbeam, Lantern Swing, Hop / Great Leap, Double Fist, Chain Wall,
//    Boulder Toss / Moonfall. Statuses: Chilled, Dazzled, Chained.
//  * At 50% it shudders and crumbles top-down into big boulders that stay on the floor; bone hands burst up and the
//    chained god hauls itself out of the bones.
//  * Phase 2, the chained god: Claw Lash, Chain Lash, Lurch, Eye Stare / Grave Rise, Crown of Souls, Chain Prison /
//    Underworld Gate, Soul Tide, Requiem (both call the drowned souls: small pale ghosts that die in one hit).
//    Statuses: Grave Chill, Soul-Drained.
//  * About 300 rupees lie in heaps on the chamber floor; grab them any time. They come back each time it does.
// Pace (McKay: slower than the Leviathan): a basic move about every 4 s, a special every 16 s, an ultimate every 75 s.
// Damage: a hero geared for the Boneyard dies to about 5 basic hits.
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world, U = RW.ui, TS = RW.TILE;
  const BA = window.BOSSART;
  if (!E || !P || !BA || !E.behaviors || !E.behaviors.v3rb) return;
  const GK = 'v3b_gravekeeper', LAN = 'v3b_gk_lantern', ANC = 'v3b_gk_anchor';
  const S = 0.8;                         // world units per art pixel (the art is 20 px per block)
  const S2 = S * 1.4;                    // the chained god, drawn 1.4x the Moon Guardian (McKay: bigger)
  const BASIC = 110, SPECIAL = 150, ULT = 200, CONTACT = 70;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const pc = () => ({ x: P.x + 6, y: P.y + 14 });
  const ctr = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });
  const lair = () => ((WD.meta && WD.meta.v3lairs) || []).find((l) => l.boss === GK);
  const say = (t) => U.toast && U.toast(t);
  const ST = RW.v3status && RW.v3status.ST, give = (k) => RW.v3status && RW.v3status.give(k), has = (k) => RW.v3status && RW.v3status.has(k);
  // its statuses (McKay: most last 10-15 s, the blinding ones 2-6 s)
  if (ST) Object.assign(ST, {
    chilled: { name: 'Chilled', t: 12, col: '#bfe8ff' },
    dazzled: { name: 'Dazzled', t: 3, col: '#ffffff', blind: 1 },
    chained: { name: 'Chained', t: 4, col: '#9aa0b0' },
    grave_chill: { name: 'Grave Chill', t: 12, col: '#8ac8e8', bleed: 3 },
    soul_drained: { name: 'Soul-Drained', t: 12, col: '#a8b8ff' },
  });
  { const bMM = P.moveMul; P.moveMul = function () { const m = bMM ? bMM.apply(this, arguments) : 1; return has('chilled') ? m * 0.65 : m; }; }
  let lastHp = null;
  function hurt(d, x, st) { if (P.dead) return; const before = P.hp, inv = P.invulnT > 0; P.hurt(Math.round(d), Math.sign(pc().x - x) || 1, 'Gravekeeper'); if (st && !inv && P.hp < before) give(st); }
  const floorY = (x) => { const l = lair(); if (!l) return 0; const tx = Math.floor(x / TS); for (let ty = l.y; ty < l.y + l.ry + 6; ty++) { const t = RW.TILES[WD.get(tx, ty)]; if (t && t.solid) return ty * TS; } return (l.y + l.ry - 2) * TS; };
  const roofY = (x) => { const l = lair(); if (!l) return 0; const tx = Math.floor(x / TS); for (let ty = l.y; ty > l.y - l.ry - 6; ty--) { const t = RW.TILES[WD.get(tx, ty)]; if (t && t.solid) return (ty + 1) * TS; } return (l.y - l.ry + 2) * TS; };
  const shot = (o) => E.shots.push(Object.assign({ life: 4, owner: 'e', kind: 'bshard', v3gk: 1 }, o));
  const MOON = ['#e4eaf2', '#b4d8f0', '#79d6ef'], BONE = ['#e8e0c8', '#c8c0a4', '#8a8470'], SOUL = ['#d6f8ff', '#a8e0f0', '#79d6ef'];

  // ---- the drowned souls it calls: small, pale, one hit ----
  if (RW.register && RW.register.species && !RW.SPECIES.v3_gkghost) {
    const D = RW.art.drawers;
    D.v3gkghost = () => [0, 1, 2].map((f) => { const c = document.createElement('canvas'); c.width = 14; c.height = 16; const g = c.getContext('2d'); c.ctx = g;
      const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
      for (let y = 0; y < 16; y++) for (let x = 0; x < 14; x++) { const dx = (x - 6.5) / 6, dy = (y - 6) / 6; if (y < 9 ? dx * dx + dy * dy < 1 : Math.abs(dx) < 1 - (y - 9) / 9 && ((x + f + y) % 3 !== 0 || y < 12)) px(x, y, y < 3 ? '#f4fdff' : y < 10 ? '#cdeef8' : '#8fcfe4'); }
      px(4, 5, '#0c1820'); px(4, 6, '#0c1820'); px(9, 5, '#0c1820'); px(9, 6, '#0c1820'); px(6, 9, '#2a4a58'); px(7, 9, '#2a4a58');
      RW.art.outline && RW.art.outline(c, '#1a3a48'); return c; });
    RW.register.species({ id: 'v3_gkghost', type: 'monsters', name: 'Drowned Soul', world: 'rock', role: 'enemy', status: 'active', art: { draw: 'v3gkghost' }, w: 12, h: 14, hp: 1, dmg: 16, speed: 150, behavior: 'v3gkghost', drops: [], blurb: 'A drowned soul the Gravekeeper calls up. One hit sends it back.' });
    E.behaviors.v3gkghost = function (e, dt) { e.t = (e.t || 0) + dt; const p = pc(), c = ctr(e), a = Math.atan2(p.y - c.y, p.x - c.x) + Math.sin(e.t * 3 + (e.ph || 0)) * 0.6, sp = 130 * (e.v3str || 1);
      e.vx = RW.lerp(e.vx || 0, Math.cos(a) * sp, Math.min(1, dt * 2)); e.vy = RW.lerp(e.vy || 0, Math.sin(a) * sp, Math.min(1, dt * 2)); e.x += e.vx * dt; e.y += e.vy * dt; e.face = e.vx > 0 ? 1 : -1;
      if (Math.random() < dt * 3) RW.fx.spawn({ x: c.x, y: c.y + 4, vx: 0, vy: 10, life: 0.6, color: '#a8e0f0', add: true, kind: 'glow', size: 1 }); RW.fx.light(c.x, c.y, 0.12, 0.25, 0.3);
      if ((e.life = (e.life == null ? 18 : e.life) - dt) <= 0) e.dead = true; };
  }
  function ghosts(e, n, str) { const c = ctr(e); for (let i = 0; i < n; i++) { const g = E.spawnEnemy('v3_gkghost', c.x + rnd(-220, 220), c.y - rnd(40, 240)); if (g) { g.provoked = true; g.v3summon = true; g.ph = Math.random() * 6; g.v3str = str || 1; if (str > 1) g.dmg = Math.round((g.dmg || 16) * str); } } }

  // ---- body geometry ----
  const W1 = 200, H1 = 330;   // its hit box (world units)
  // McKay: in phase 1 it stays on the flat part of the floor (not up the slanted sides of the chamber)
  let flatC = null;
  function flat() { const l = lair(); if (!l) return null; if (flatC && flatC.l === l) return flatC; let lo = -1e9; const ys = []; for (let x = (l.x - l.rx) * TS; x <= (l.x + l.rx) * TS; x += TS) { const y = floorY(x); ys.push([x, y]); if (y > lo) lo = y; }
    const ok = ys.filter(([, y]) => y >= lo - TS * 1.5).map(([x]) => x); return (flatC = { l, x0: Math.min(...ok), x1: Math.max(...ok) + TS }); }
  function keepFlat(e) { if (e.v3gk.phase !== 1) return; const F = flat(); if (!F) return; const c = ctr(e), lo = F.x0 + e.w / 2, hi = F.x1 - e.w / 2; if (hi > lo) e.x = clamp(c.x, lo, hi) - e.w / 2; }
  function settle(e) {   // stand on the lair floor, centred where it is
    if (e.v3gk.air) return; keepFlat(e); const c = ctr(e), f = floorY(c.x), k = e.v3gk.phase >= 2 ? 1.4 : 1; e.w = W1 * k; e.h = H1 * k; e.x = c.x - e.w / 2; e.y = f - e.h;
  }
  const sockets = (e, pose) => { const b = body(e, 0, pose).c; return b.sock.map(([sx, sy]) => ({ x: ctr(e).x + (sx - b.cx) * S, y: e.y + e.h - (b.feet - sy) * S })); };
  // the art, cached (moonBody caches itself per pose/breath/charge/spikes; the god per frame/charge)
  function body(e, f, pose) { const G = e.v3gk; return { c: BA.moonBody(f, { pose: pose || G.pose || 'stand', step: G.step ? 1 : 0, spikes: G.spikes, charge: G.wind > 0 ? 1 : 0 }) }; }
  const godC = {};
  function god(f, ch, noArms) { const k = f + '|' + (ch ? 1 : 0) + '|' + (noArms ? 1 : 0); return godC[k] || (godC[k] = BA.godPx(f, { risen: true, charge: ch ? 1 : 0, noArms: !!noArms })); }

  // ---- the hands ----
  const HANDS = [LAN, ANC];
  function handsOf(e) { return (e.hands || []).filter((h) => h && !h.dead && E.enemies.includes(h)); }
  function attached(e) { return handsOf(e).filter((h) => !h.v3free); }
  function placeHand(h, x, y) { h.x = x - h.w / 2; h.y = y - h.h / 2; h.vx = 0; h.vy = 0; }

  // ---- the moves ----
  const M1 = {
    // basic
    fist_throw: { c: 'b', need: 1, run(e, m, dt) { const h = m.h || (m.h = pick(attached(e))); if (!h) return true; const p = pc();
      if (!m.tg) m.tg = { x: p.x, y: p.y }; const home = homeOf(e, h);
      if (m.t < 0.55) { const k = m.t / 0.55; placeHand(h, home.x + (m.tg.x - home.x) * k * k, home.y + (m.tg.y - 40 - home.y) * k * k); return false; }
      if (m.t < 0.75) { placeHand(h, m.tg.x, m.tg.y); if (!m.hit) { m.hit = 1; RW.fx.shake(7, 0.3); RW.audio && RW.audio.sfx('slam'); RW.fx.debris && RW.fx.debris(m.tg.x, m.tg.y + 20, BONE, 10); if (Math.hypot(p.x - m.tg.x, p.y - m.tg.y) < 70) hurt(BASIC, m.tg.x); } return false; }
      const k = clamp((m.t - 0.75) / 0.6, 0, 1); placeHand(h, m.tg.x + (home.x - m.tg.x) * k, m.tg.y + (home.y - m.tg.y) * k); return m.t > 1.4; } },
    stomp: { c: 'b', run(e, m, dt) { e.v3gk.step = m.t > 0.25 && m.t < 0.5; if (m.t > 0.45 && !m.f) { m.f = 1; RW.fx.shake(9, 0.4); RW.audio && RW.audio.sfx('slam'); e.v3gk.waves.push({ x: ctr(e).x, y: e.y + e.h, d: -1, t: 0 }, { x: ctr(e).x, y: e.y + e.h, d: 1, t: 0 }); } return m.t > 1; } },
    chain_sweep: { c: 'b', need: 1, run(e, m, dt) { const h = m.h || (m.h = pick(attached(e))); if (!h) return true; const s = h.sp === LAN ? -1 : 1, c = ctr(e), R = 260, a = s > 0 ? -0.2 + (m.t / 1.2) * Math.PI * 1.2 : Math.PI + 0.2 - (m.t / 1.2) * Math.PI * 1.2;
      placeHand(h, c.x + Math.cos(a) * R, e.y + e.h - 40 + Math.max(-140, Math.sin(a) * 60)); const p = pc(); if (!m.hit && Math.hypot(p.x - (h.x + h.w / 2), p.y - (h.y + h.h / 2)) < 60) { m.hit = 1; hurt(BASIC * 0.9, h.x); P.vx = s * 380; P.vy = -200; } return m.t > 1.2; } },
    moonbeam: { c: 'b', run(e, m, dt) { const G = e.v3gk; if (G.spikes <= 0) return true; const b = body(e, 0).c, hx = ctr(e).x + (b.halo[0] - b.cx) * S, hy = e.y + e.h - (b.feet - b.halo[1]) * S, p = pc();
      if (!m.a) { m.a = Math.atan2(p.y - hy, p.x - hx); G.spikes--; G.regrow = 10; }
      G.beams = [{ ax: hx, ay: hy, bx: hx + Math.cos(m.a) * 2400, by: hy + Math.sin(m.a) * 2400, warn: m.t < 0.5, col: '#e4f4ff' }];
      if (m.t > 0.5 && !m.hit && lineHit(G.beams[0], p, 34)) { m.hit = 1; hurt(BASIC * 0.8, hx, 'dazzled'); }
      if (m.t > 0.8) { G.beams = []; return true; } return false; } },
    lantern_swing: { c: 'b', need: 'lan', run(e, m, dt) { const h = handsOf(e).find((q) => q.sp === LAN && !q.v3free); if (!h) return true; const c = ctr(e), home = homeOf(e, h), a = Math.PI + 0.6 - Math.sin(clamp(m.t / 1, 0, 1) * Math.PI) * 1.4;
      placeHand(h, c.x + Math.cos(a) * 200, home.y + Math.sin(a) * 120 - 40);
      if (m.t > 0.4 && m.t < 0.8 && (m.g = (m.g || 0) + dt) > 0.06) { m.g = 0; const hc = ctr(h), p = pc(), aa = Math.atan2(p.y - hc.y, p.x - hc.x) + rnd(-0.3, 0.3); shot({ x: hc.x, y: hc.y, vx: Math.cos(aa) * 360, vy: Math.sin(aa) * 360, dmg: Math.round(BASIC * 0.3), color: pick(SOUL), v3st: 'chilled' }); }
      return m.t > 1.1; } },
    hop: { c: 'b', run(e, m, dt) { const p = pc(), G = e.v3gk; if (!m.d) m.d = Math.sign(p.x - ctr(e).x) || 1; if (m.t < 0.25) G.pose = 'crouch'; else if (m.t < 0.75) { G.pose = 'air'; G.air = 1; const k = (m.t - 0.25) / 0.5; e.x += m.d * 260 * dt; keepFlat(e); e.y = floorY(ctr(e).x) - e.h - Math.sin(k * Math.PI) * 90; } else { if (!m.l) { m.l = 1; G.air = 0; G.pose = 'land'; settle(e); RW.fx.shake(6, 0.3); } } if (m.t > 1) { G.pose = 'stand'; return true; } return false; } },
    // special
    great_leap: { c: 's', run(e, m, dt) { const G = e.v3gk, p = pc();
      if (m.t < 0.6) { G.pose = 'crouch'; return false; }
      if (m.t < 1.4) { G.pose = 'air'; G.air = 1; const k = (m.t - 0.6) / 0.8, top = roofY(ctr(e).x) + 40; e.y = RW.lerp(floorY(ctr(e).x) - e.h, top, Math.sin(k * Math.PI / 2)); m.tx = p.x; return false; }
      if (m.t < 2.0) { const F = flat(); if (F) m.tx = clamp(m.tx, F.x0 + e.w / 2, F.x1 - e.w / 2); G.warn = { x: m.tx, w: 260 }; e.x += (m.tx - ctr(e).x) * Math.min(1, dt * 4); return false; }
      if (!m.l) { e.y += 2600 * dt; if (e.y + e.h >= floorY(ctr(e).x)) { m.l = 1; G.air = 0; G.warn = null; settle(e); G.pose = 'land'; land(e, true); } return false; }
      if (m.t > 2.8 || (m.lt = (m.lt || 0) + dt) > 0.6) { G.pose = 'stand'; return true; } return false; } },
    double_fist: { c: 's', need: 2, run(e, m, dt) { const hs = attached(e); if (hs.length < 2) return true; const p = pc(); if (!m.tg) m.tg = { x: p.x, y: p.y };
      hs.forEach((h, i) => { const s = h.sp === LAN ? -1 : 1, home = homeOf(e, h); let x, y;
        if (m.t < 0.6) { const k = m.t / 0.6; x = RW.lerp(home.x, m.tg.x + s * 180, k); y = RW.lerp(home.y, m.tg.y, k); }
        else if (m.t < 0.85) { const k = (m.t - 0.6) / 0.25; x = m.tg.x + s * 180 * (1 - k * k); y = m.tg.y; }
        else { const k = clamp((m.t - 1.1) / 0.6, 0, 1); x = RW.lerp(m.tg.x + s * 14, home.x, k); y = RW.lerp(m.tg.y, home.y, k); }
        placeHand(h, x, y); });
      if (m.t > 0.85 && !m.hit) { m.hit = 1; RW.fx.shake(10, 0.4); RW.audio && RW.audio.sfx('slam'); if (Math.abs(p.x - m.tg.x) < 60 && Math.abs(p.y - m.tg.y) < 60) hurt(SPECIAL, m.tg.x); }
      return m.t > 1.8; } },
    chain_wall: { c: 's', run(e, m, dt) { const G = e.v3gk, l = lair(), p = pc(); if (!m.y) m.y = p.y; const x0 = (l.x - l.rx) * TS, x1 = (l.x + l.rx) * TS, sock = sockets(e)[m.t % 2 < 1 ? 0 : 1];
      G.chainLines = [{ ax: x0, ay: m.y, bx: x1, by: m.y, warn: m.t < 0.8 }, { ax: sock.x, ay: sock.y, bx: m.t < 0.8 ? sock.x : x1, by: m.y, warn: m.t < 0.8 }];
      if (m.t > 0.8 && lineHit(G.chainLines[0], p, 18) && (m.cd = (m.cd || 0) - dt) <= 0) { m.cd = 0.8; hurt(SPECIAL * 0.6, p.x, 'chained'); }
      if (m.t > 3.6) { G.chainLines = []; return true; } return false; } },
    boulder_toss: { c: 's', run(e, m, dt) { const c = ctr(e), p = pc(); if (m.t < 0.7) { e.v3gk.pose = 'crouch'; if (Math.random() < dt * 20) RW.fx.debris && RW.fx.debris(c.x, e.y + e.h, BONE, 1); return false; }
      if (!m.f) { m.f = 1; e.v3gk.pose = 'stand'; const sx = c.x, sy = e.y + 40, T = 1.2; shot({ x: sx, y: sy, vx: (p.x - sx) / T, vy: (p.y - sy) / T - 0.5 * 520 * T, grav: 520, dmg: SPECIAL, kind: 'rain', color: '#6a6253', life: 4, v3boulder: 1, size: 3 }); RW.audio && RW.audio.sfx('slam'); }
      return m.t > 1.4; } },
    // ultimate
    moonfall: { c: 'u', run(e, m, dt) { const G = e.v3gk, p = pc(), l = lair();
      if (m.t < 0.7) { G.pose = 'crouch'; return false; }
      if (m.t < 1.3) { G.pose = 'air'; G.air = 1; G.hidden = m.t > 1.1; e.y = Math.max(roofY(ctr(e).x) - e.h * 0.5, e.y - 1800 * dt); return false; }
      if (m.t < 5.3) { G.hidden = true; e.y = roofY(ctr(e).x) - e.h * 0.5; /* out of sight at the roof, not far away: far-off enemies are removed */ const k = Math.floor((m.t - 1.3) / 0.35); while ((m.k || 0) <= k) { m.k = (m.k || 0) + 1; const x = (m.k % 3 === 0 ? p.x : (l.x + rnd(-l.rx, l.rx) * 0.9) * TS); G.cols.push({ x, w: 70, t: 0, warn: 0.8, life: 1.3, dmg: ULT * 0.6 }); } return false; }
      if (!m.d) { m.d = 1; const F = flat(), tx = F ? clamp(p.x, F.x0 + e.w / 2, F.x1 - e.w / 2) : p.x; e.x = tx - e.w / 2; G.hidden = false; G.warn = { x: tx, w: 260 }; e.y = roofY(tx) - e.h * 0.5; }
      if (!m.l) { if (m.t > 5.8) { e.y += 3000 * dt; if (e.y + e.h >= floorY(ctr(e).x)) { m.l = 1; G.air = 0; G.warn = null; settle(e); land(e, true, ULT); } } return false; }
      if ((m.lt = (m.lt || 0) + dt) > 0.7) { G.pose = 'stand'; return true; } return false; } },
  };
  const M2 = {
    claw_lash: { c: 'b', run(e, m, dt) { const c = ctr(e), p = pc(); if (!m.d) m.d = Math.sign(p.x - c.x) || 1; e.v3gk.slash = m.t > 0.45 && m.t < 0.75 ? { x: c.x + m.d * 150, y: e.y + e.h * 0.6, d: m.d, k: (m.t - 0.45) / 0.3 } : null;
      if (m.t > 0.5 && !m.hit && Math.abs(p.x - (c.x + m.d * 170)) < 170 && p.y > e.y + e.h * 0.2) { m.hit = 1; hurt(BASIC, c.x); } return m.t > 1; } },
    chain_lash: { c: 'b', run(e, m, dt) { const G = e.v3gk, c = ctr(e), p = pc(); if (!m.d) m.d = Math.sign(p.x - c.x) || 1; const fy = e.y + e.h - 10;
      G.chainLines = [{ ax: c.x, ay: e.y + e.h * 0.5, bx: c.x + m.d * 700, by: fy, warn: m.t < 0.6 }]; if (m.t > 0.6 && !m.hit && lineHit(G.chainLines[0], p, 22)) { m.hit = 1; hurt(BASIC, c.x, 'grave_chill'); }
      if (m.t > 1.1) { G.chainLines = []; return true; } return false; } },
    lurch: { c: 'b', run(e, m, dt) { const p = pc(); if (!m.d) m.d = Math.sign(p.x - ctr(e).x) || 1; if (m.t > 0.3 && m.t < 0.8) { e.x += m.d * 420 * dt; if (Math.random() < dt * 20) RW.fx.debris && RW.fx.debris(ctr(e).x, e.y + e.h, BONE, 1); } if (m.t > 0.8 && !m.s) { m.s = 1; RW.fx.shake(5, 0.3); } return m.t > 1.1; } },
    eye_stare: { c: 'b', run(e, m, dt) { const G = e.v3gk, c = ctr(e), p = pc(); G.stare = m.t < 1.2 ? m.t / 1.2 : 0; if (m.t > 1.0 && !m.hit) { m.hit = 1; RW.fx.flash('#d6f8ff', 0.2); if (Math.hypot(p.x - c.x, p.y - c.y) < 700) hurt(BASIC * 0.5, c.x, 'soul_drained'); } return m.t > 1.4; } },
    grave_rise: { c: 's', run(e, m, dt) { const G = e.v3gk, p = pc();
      if (m.t < 0.9) { G.sink = m.t / 0.9; return false; }
      if (m.t < 2.0) { G.hidden = true; m.tx = p.x; G.warn = { x: m.tx, w: 240 }; return false; }
      if (!m.u) { m.u = 1; G.hidden = false; G.warn = null; e.x = m.tx - e.w / 2; settle(e); G.sink = 1; RW.fx.shake(10, 0.5); RW.fx.debris && RW.fx.debris(m.tx, e.y + e.h, BONE, 24); if (Math.abs(p.x - m.tx) < 150) { hurt(SPECIAL, m.tx); P.vy = -520; } }
      G.sink = Math.max(0, 1 - (m.t - 2.0) / 0.6); if (m.t > 2.7) { G.sink = 0; return true; } return false; } },
    crown_of_souls: { c: 's', run(e, m, dt) { const G = e.v3gk, c = ctr(e), p = pc(), hx = c.x, hy = e.y + 30; G.wind = Math.max(G.wind, m.t < 0.6 ? 0.3 : 0);
      if (m.t > 0.6 && !m.f) { m.f = 1; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i - 4.5) * 0.3; shot({ x: hx, y: hy, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, dmg: Math.round(BASIC * 0.4), color: pick(SOUL), kind: 'orb', life: 5, v3home: 1.2, v3st: 'grave_chill' }); } }
      if (m.t > 0.6 && m.t < 1.6) { G.beams = [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.atan2(p.y - hy, p.x - hx) + (i - 2.5) * 0.28; return { ax: hx, ay: hy, bx: hx + Math.cos(a) * 2400, by: hy + Math.sin(a) * 2400, warn: m.t < 1.0, col: '#d6f8ff' }; }); if (m.t > 1.0 && !m.hit && G.beams.some((b) => lineHit(b, p, 26))) { m.hit = 1; hurt(SPECIAL * 0.7, hx, 'grave_chill'); } }
      if (m.t > 1.6) { G.beams = []; return true; } return false; } },
    chain_prison: { c: 's', run(e, m, dt) { const G = e.v3gk, l = lair(), p = pc(); if (!m.cx) { m.cx = p.x; m.cy = p.y; }
      const R = 700; G.chainLines = [-0.9, -0.3, 0.3, 0.9].flatMap((o) => [{ ax: m.cx - R, ay: m.cy + o * 300 - R * 0.6, bx: m.cx + R, by: m.cy + o * 300 + R * 0.6, warn: m.t < 1 }, { ax: m.cx - R, ay: m.cy + o * 300 + R * 0.6, bx: m.cx + R, by: m.cy + o * 300 - R * 0.6, warn: m.t < 1 }]);
      if (m.t > 1 && (m.cd = (m.cd || 0) - dt) <= 0 && G.chainLines.some((q) => lineHit(q, p, 16))) { m.cd = 0.7; hurt(SPECIAL * 0.5, p.x, 'grave_chill'); }
      if (m.t > 4.5) { G.chainLines = []; return true; } return false; } },
    underworld_gate: { c: 'u', run(e, m, dt) { const G = e.v3gk, p = pc(); if (!m.x) m.x = p.x; G.gate = { x: m.x, r: Math.min(1, m.t / 1) * 420 };
      const k = Math.floor((m.t - 1) / 0.4); while (m.t > 1 && (m.k || 0) <= Math.min(k, 9)) { m.k = (m.k || 0) + 1; G.cols.push({ x: m.x + rnd(-400, 400), w: 70, t: 0, warn: 0.6, life: 1.4, dmg: ULT * 0.6, kind: 'hand', st: 'grave_chill', up: 1 }); G.cols.push({ x: pc().x, w: 70, t: 0, warn: 0.6, life: 1.4, dmg: ULT * 0.6, kind: 'hand', st: 'grave_chill', up: 1 }); }
      if (m.t > 5.5) { G.gate = null; return true; } return false; } },
    soul_tide: { c: 'u', run(e, m, dt) { const l = lair(), p = pc(); if (!m.d) { m.d = p.x > ctr(e).x ? 1 : -1; ghosts(e, 6, 1); say('A tide of drowned souls sweeps the chamber!'); }
      if (m.t < 3.5 && (m.g = (m.g || 0) + dt) > 0.07) { m.g = 0; const x0 = (l.x - m.d * l.rx) * TS, y = (l.y + rnd(-l.ry, l.ry) * 0.85) * TS; if (Math.abs(y - p.y) > 50 || Math.random() < 0.5) shot({ x: x0, y, vx: m.d * 520, vy: rnd(-20, 20), dmg: Math.round(BASIC * 0.35), color: pick(SOUL), kind: 'orb', life: 6, v3st: 'soul_drained' }); }
      return m.t > 4; } },
    requiem: { c: 'u', run(e, m, dt) { const G = e.v3gk; G.wind = 0.4; if (!m.f) { m.f = 1; ghosts(e, 10, 1.5); say('The runes sing. The souls grow stronger.'); G.requiem = 12; }
      if ((m.g = (m.g || 0) + dt) > 1 && m.t < 4) { m.g = 0; const p = pc(); if (Math.hypot(p.x - ctr(e).x, p.y - ctr(e).y) < 900) give('grave_chill'); RW.fx.shake(3, 0.3); }
      return m.t > 4; } },
  };
  function lineHit(l, p, r) { const dx = l.bx - l.ax, dy = l.by - l.ay, L2 = dx * dx + dy * dy || 1, t = clamp(((p.x - l.ax) * dx + (p.y - l.ay) * dy) / L2, 0, 1); return !l.warn && Math.hypot(p.x - (l.ax + dx * t), p.y - (l.ay + dy * t)) < r; }
  function land(e, big, dmg) { const G = e.v3gk, c = ctr(e), p = pc(); RW.fx.shake(big ? 16 : 8, 0.7); RW.audio && RW.audio.sfx('slam');
    G.waves.push({ x: c.x, y: e.y + e.h, d: -1, t: 0, big: 1 }, { x: c.x, y: e.y + e.h, d: 1, t: 0, big: 1 });
    if (Math.abs(p.x - c.x) < e.w / 2 + 30 && p.y > e.y) hurt(dmg || SPECIAL, c.x);
    if (big) for (let i = 0; i < 10; i++) { const x = c.x + rnd(-600, 600); shot({ x, y: roofY(x), vx: 0, vy: 60, grav: 520, warn: 0.5 + Math.random(), dmg: Math.round(BASIC * 0.4), kind: 'rain', color: pick(['#6a6253', '#867c69', '#504a3f']), life: 5 }); } }
  // where each fist rests: hanging below its shoulder socket, swaying a little
  function homeOf(e, h) { const s = sockets(e), i = h.sp === LAN ? 0 : 1, so = s[i]; return { x: so.x + (i ? 40 : -40) + Math.sin((e.t || 0) * 1.4 + i * 2) * 6, y: so.y + 110 + Math.cos((e.t || 0) * 1.2 + i) * 6 }; }

  // ---- choosing (slower than the Leviathan) ----
  function choose(e) {
    const G = e.v3gk, L = G.phase === 1 ? M1 : M2, na = attached(e).length, lan = handsOf(e).some((h) => h.sp === LAN && !h.v3free);
    const ok = (k) => { const n = L[k].need; return !n || (n === 'lan' ? lan : na >= n); };
    let cat = G.uT >= 75 ? 'u' : G.sT >= 16 ? 's' : 'b';
    let l = Object.keys(L).filter((k) => L[k].c === cat && ok(k) && k !== G.last); if (!l.length) l = Object.keys(L).filter((k) => L[k].c === 'b' && ok(k)), cat = 'b';
    const id = pick(l); if (cat === 'u') { G.uT = 0; G.sT = Math.max(0, G.sT - 6); } else if (cat === 's') G.sT = 0; G.last = id; return id;
  }

  // ---- the brain ----
  function init(e) {
    const G = e.v3gk = { phase: 1, pose: 'stand', spikes: 12, regrow: 0, beams: [], chainLines: [], cols: [], waves: [], boulders: [], uT: 30, sT: 8, gap: 2, mv: null, wind: 0, angry: 0, stagN: 0 };
    e.customDraw = true; e.v3own = true; settle(e); e.v3immune = true;
    const fighters = 1 + ((RW.net && RW.net.peers && RW.net.peers.size) || 0);
    (e.hands || []).forEach((h) => { h.v3own = true; h.customDraw = true; h.hp = h.maxhp = Math.round(2500 * (1 + 0.35 * (fighters - 1))); const hm = homeOf(e, h); placeHand(h, hm.x, hm.y); });   // McKay: 2,500 each
    coins(e); return G;
  }
  function ai(e, dt) {
    const G = e.v3gk || init(e), p = pc(), frac = e.hp / e.maxhp;
    e.t = (e.t || 0) + dt; e.vx = 0; e.vy = 0; e.face = 1;
    G.uT += dt; G.sT += dt; if (G.regrow > 0 && (G.regrow -= dt) <= 0 && G.spikes < 12) { G.spikes++; if (G.spikes < 12) G.regrow = 10; }
    if (G.requiem > 0) G.requiem -= dt;
    effects(e, dt);
    // phase 1 -> 2 at half health: shudder, crumble, the god climbs out (it can't be hurt meanwhile)
    if (G.phase === 1 && frac <= 0.5 && !G.xf) { G.xf = { t: 0 }; G.mv = null; G.beams = []; G.chainLines = []; handsOf(e).forEach((h) => { h.hp = 0; h.dead = true; }); e.v3immune = true; say('The Moon Guardian shudders...'); }
    if (G.xf) { transition(e, dt); return; }
    // stagger every 30% lost, and angrier after
    if (G.stagN < 3 && frac <= [0.85, 0.55, 0.25][G.stagN]) { G.stagN++; G.angry++; G.stag = 1; G.mv = null; RW.fx.shake(8, 0.5); say('The Gravekeeper reels... and comes back angrier.'); }
    if (G.stag > 0) { G.stag -= dt; return; }
    // phase 1: can't be hurt while a fist is whole
    if (G.phase === 1) {
      const hs = handsOf(e); e.v3immune = hs.length > 0;
      if (!G.lanternGone && !hs.some((h) => h.sp === LAN)) { G.lanternGone = true; G.angry++; say('The lantern is gone. The guardian grows angrier!'); }
      hs.forEach((h) => { if (!h.v3free && h.hp <= h.maxhp * 0.5) { h.v3free = true; say((h.sp === LAN ? 'The lantern fist' : 'The anchor fist') + ' snaps its chain and crawls after you!'); RW.fx.shake(6, 0.3); } });
      hs.forEach((h) => { if (h.v3free) crawl(e, h, dt); else if (!G.mv || !(G.mv.h === h || (G.mv.id === 'double_fist'))) { const hm = homeOf(e, h); const c = ctr(h); placeHand(h, RW.lerp(c.x, hm.x, Math.min(1, dt * 6)), RW.lerp(c.y, hm.y, Math.min(1, dt * 6))); } });
    }
    const k = (1 + 0.5 * (1 - frac)) * (1 + 0.15 * G.angry);
    if (G.mv) {
      G.mv.t += dt * k; let done = false; const L = G.phase === 1 ? M1 : M2;
      try { done = !L[G.mv.id] || L[G.mv.id].run(e, G.mv, dt * k); } catch (err) { done = true; if (window.console) console.warn('gk move', G.mv.id, err); }
      if (done) { G.mv = null; G.pose = 'stand'; G.air = 0; G.hidden = false; G.warn = null; G.slash = null; G.stare = 0; G.sink = 0; if (!G.air) settle(e); G.gap = 4 / k; }
    } else if (G.wind > 0) { G.wind -= dt; if (G.wind <= 0 && G.next) G.mv = { id: G.next, t: 0 }; }
    else if ((G.gap -= dt) <= 0 && !P.dead) { G.next = choose(e); G.wind = 0.6 / Math.sqrt(k); RW.audio && RW.audio.sfx('roar'); }
    // contact
    if (!G.hidden && !P.dead && p.x > e.x && p.x < e.x + e.w && p.y > e.y && p.y < e.y + e.h && (G.ccd = (G.ccd || 0) - dt) <= 0) { G.ccd = 0.8; hurt(CONTACT, ctr(e).x); }
  }
  function crawl(e, h, dt) {   // a free fist drags itself along the floor after you, and lunges
    const c = ctr(h), p = pc(), fy = floorY(c.x); h.cr = (h.cr || 0) + dt;
    if ((h.lt = (h.lt || 2.5) - dt) <= 0 && Math.abs(p.x - c.x) < 260) { h.lt = 2.5; h.lun = 0.5; h.ld = Math.sign(p.x - c.x) || 1; }
    let x = c.x, y = fy - h.h / 2;
    if (h.lun > 0) { h.lun -= dt; x += h.ld * 520 * dt; y -= Math.sin((0.5 - h.lun) / 0.5 * Math.PI) * 80; if (!h.lh && Math.hypot(p.x - x, p.y - y) < 50) { h.lh = 1; hurt(BASIC, x); } } else { h.lh = 0; x += (Math.sign(p.x - c.x) || 0) * 90 * dt * (0.6 + 0.4 * Math.abs(Math.sin(h.cr * 4))); }
    placeHand(h, x, y);
  }
  function effects(e, dt) {
    const G = e.v3gk, p = pc();
    // floor shockwaves
    for (let i = G.waves.length - 1; i >= 0; i--) { const w = G.waves[i]; w.t += dt; w.x += w.d * 700 * dt; if (!w.hit && Math.abs(p.x - w.x) < 30 && Math.abs(p.y + 14 - w.y) < 50) { w.hit = 1; hurt(BASIC * (w.big ? 0.8 : 0.6), w.x); P.vy = -380; } if (w.t > 1.3) G.waves.splice(i, 1); }
    // columns (moonbeams from the roof, hands from the floor)
    for (let i = G.cols.length - 1; i >= 0; i--) { const q = G.cols[i]; q.t += dt; if (q.t > q.life) { G.cols.splice(i, 1); continue; } if (q.t > q.warn && !q.hit && Math.abs(p.x - q.x) < q.w * 0.6) { q.hit = 1; hurt(q.dmg, q.x, q.st || 'dazzled'); if (q.up) P.vy = -420; } }
    // the boulder it throws breaks into rocks when it lands
    E.shots.forEach((s) => { if (s.v3boulder && !s.split && (s.life < 0.1 || RW.TILES[WD.get(Math.floor(s.x / TS), Math.floor((s.y + 8) / TS))].solid)) { s.split = 1; s.life = 0; for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.35; shot({ x: s.x, y: s.y - 6, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, grav: 500, dmg: Math.round(BASIC * 0.35), kind: 'rain', color: '#6a6253', life: 3 }); } RW.fx.shake(6, 0.3); } });
    // statuses from its shots
    E.shots.forEach((s) => { if (s.v3gk && s.v3st && !(s.warn > 0) && P.invulnT <= 0 && Math.abs(s.x - p.x) < 10 && Math.abs(s.y - p.y) < 16) give(s.v3st); if (s.v3gk && s.v3home) { const sp = Math.hypot(s.vx, s.vy) || 1, a = Math.atan2(s.vy, s.vx), w = Math.atan2(p.y - s.y, p.x - s.x); let da = w - a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; const na = a + clamp(da, -s.v3home * dt, s.v3home * dt); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; } });
    // Chained: dragged toward it
    if (has('chained')) { const c = ctr(e), a = Math.atan2(c.y - p.y, c.x - p.x); P.vx += Math.cos(a) * 600 * dt; P.vy += Math.sin(a) * 400 * dt; }
  }
  // Soul-Drained: healing does half
  { const bU = P.update; P.update = function () { const h0 = P.hp, r = bU.apply(this, arguments); if (has('soul_drained') && P.hp > h0 && lastHp != null) P.hp = h0 + (P.hp - h0) * 0.5; lastHp = P.hp; return r; }; }

  // ---- 1 -> 2: shudder, crumble into boulders top-down, rumble, bone hands burst up, it hauls itself out ----
  function transition(e, dt) {
    const G = e.v3gk, X = G.xf, c = ctr(e); X.t += dt; const t = X.t;
    if (t < 1.4) { X.shake = 1; if (Math.random() < dt * 8) RW.fx.shake(3, 0.2); return; }
    if (!X.crumbled) { X.crumbled = 1; X.shake = 0; G.phase = 1.5; RW.fx.shake(14, 1.2); RW.audio && RW.audio.sfx('slam'); say('The Moon Guardian crumbles!');
      const fy = e.y + e.h; for (let i = 0; i < 14; i++) { const r = rnd(18, 42), x = c.x + rnd(-150, 150); G.boulders.push({ x, y: e.y + 40 + (i / 14) * (e.h - 80), vy: 0, vx: rnd(-90, 90), r, fy: floorY(x) - r * 0.6, t: i * 0.08, col: pick(['#2a2e3a', '#373c4a', '#474d5e', '#1f222c']) }); } }
    G.boulders.forEach((b) => { if ((b.t -= dt) > 0) return; if (b.y < b.fy) { b.vy += 900 * dt; b.y += b.vy * dt; b.x += b.vx * dt; } else { b.y = b.fy; b.vx *= 0.8; if (Math.abs(b.vy) > 80) { b.vy = -b.vy * 0.25; RW.fx.shake(2, 0.1); } else b.vy = 0; } });
    if (t < 4.2) { if (Math.random() < dt * 6) RW.fx.shake(2, 0.2); return; }
    // the god climbs out: from under the floor in four heaves, arms last
    if (!X.rise) { X.rise = 1; G.phase = 2; say('Something claws its way up out of the bones!'); RW.audio && RW.audio.sfx('roar'); }
    const k = clamp((t - 4.2) / 4.8, 0, 1), heave = Math.floor(k * 4), sub = k * 4 - heave, eased = (heave + Math.min(1, sub * 1.6)) / 4;
    G.rise = eased; if (sub < 0.08 && !X['h' + heave]) { X['h' + heave] = 1; RW.fx.shake(8, 0.4); RW.fx.debris && RW.fx.debris(c.x, e.y + e.h, BONE, 18); }
    if (t > 9.4) { G.xf = null; G.rise = 1; e.v3immune = false; G.gap = 2; G.uT = 40; G.sT = 10; say('The chained god stands.'); }
  }

  // ---- about 300 rupees in heaps on the floor, back every time it is ----
  function coins(e) { const l = lair(); if (!l) return; for (let i = 0; i < 8; i++) { const x = (l.x + (i - 3.5) / 4 * l.rx * 0.85) * TS + rnd(-20, 20); E.dropItem && E.dropItem('coin', 36 + ((i * 7) % 9), x, floorY(x) - 8); } }

  // ---- hook into v3s25: its body and fists are ours now ----
  const baseB = E.behaviors.v3rb;
  E.behaviors.v3rb = function (e, dt) {
    if (e.sp === GK) { ai(e, dt); return; }
    if (e.sp === LAN || e.sp === ANC) { e.t = (e.t || 0) + dt; const b = e.body; if (!b || b.dead || !E.enemies.includes(b)) { e.dead = true; } return; }   // moved by the body
    return baseB.apply(this, arguments);
  };
  // damage numbers + a stone/bone spark on every hit it takes
  const bD = E.damage;
  E.damage = function (e, d) { const r = bD.apply(this, arguments); if (e && (e.sp === GK || e.sp === LAN || e.sp === ANC) && !e.v3immune) { const c = ctr(e); RW.fx.burst && RW.fx.burst(c.x + rnd(-20, 20), c.y + rnd(-20, 20), e.sp === GK && e.v3gk && e.v3gk.phase === 2 ? BONE : ['#b4bccb', '#e4eaf2', '#474d5e'], 6, 90, { life: 0.4 }); } return r; };

  // ---- drawing ----
  function drawImg(g, img, x, y, sc) { g.drawImage(img, Math.round(x), Math.round(y), Math.round(img.width * sc), Math.round(img.height * sc)); }
  function chain(g, ox, oy, x0, y0, x1, y1) { g.save(); g.translate(ox, oy); g.scale(S, S); BA.gkChain(g, x0 / S, y0 / S, x1 / S, y1 / S, Math.max(0, 30 - Math.hypot(x1 - x0, y1 - y0) / S * 0.05)); g.restore(); }
  function drawGK(g, e, ox, oy, time) {
    const G = e.v3gk; if (!G) return; const c = ctr(e), f = Math.floor((time || 0) * 6) % 12, fy = e.y + e.h;
    g.save(); g.imageSmoothingEnabled = false;
    // floor decoration: offerings (a snapped sword, candles, an old lantern) and the fallen boulders
    const l = lair(); if (l) { const x0 = l.x * TS; [[-0.7, 'sword'], [-0.45, 'candles'], [0.5, 'lantern'], [0.72, 'candles']].forEach(([k, what]) => { const x = x0 + k * l.rx * TS, y = floorY(x) + oy; const X = Math.round(x + ox);
      if (what === 'sword') { g.fillStyle = '#8a8e98'; g.fillRect(X - 2, y - 34, 4, 30); g.fillStyle = '#5a4a3a'; g.fillRect(X - 9, y - 38, 18, 4); g.fillRect(X - 2, y - 50, 4, 12); g.save(); g.translate(X + 14, y - 3); g.rotate(-0.2); g.fillStyle = '#8a8e98'; g.fillRect(-12, -2, 18, 3); g.restore(); }
      if (what === 'candles') [-10, -2, 7].forEach((dx, i) => { const h = 10 + i * 4; g.fillStyle = '#d8d0b8'; g.fillRect(X + dx, y - h, 4, h); g.fillStyle = (time * 8 + i) % 2 < 1 ? '#ffe08a' : '#ffc060'; g.fillRect(X + dx + 1, y - h - 4, 2, 4); RW.fx.light(x + dx, floorY(x) - h, 0.4, 0.3, 0.15); });
      if (what === 'lantern') { g.fillStyle = '#3a3a42'; g.fillRect(X - 6, y - 16, 12, 14); g.fillStyle = '#7ad8ef'; g.fillRect(X - 4, y - 13, 8, 8); RW.fx.light(x, floorY(x) - 10, 0.15, 0.4, 0.5); } }); }
    G.boulders.forEach((b) => { if (b.t > 0) return; const X = Math.round(b.x + ox), Y = Math.round(b.y + oy); g.fillStyle = '#0c0d12'; g.beginPath(); g.ellipse(X, Y, b.r + 2, b.r * 0.75 + 2, 0, 0, 6.283); g.fill(); g.fillStyle = b.col; g.beginPath(); g.ellipse(X, Y, b.r, b.r * 0.75, 0, 0, 6.283); g.fill(); g.fillStyle = '#5c6376'; g.fillRect(X - b.r * 0.5, Y - b.r * 0.5, b.r * 0.6, 3); });
    // warnings
    if (G.warn) { g.globalAlpha = 0.45 + 0.35 * Math.sin(time * 20); g.fillStyle = '#ff4a3a'; g.fillRect(Math.round(G.warn.x - G.warn.w / 2 + ox), Math.round(floorY(G.warn.x) - 6 + oy), G.warn.w, 6); g.globalAlpha = 1; }
    if (G.gate) { g.fillStyle = 'rgba(4,8,14,0.8)'; g.beginPath(); g.ellipse(G.gate.x + ox, floorY(G.gate.x) + oy, G.gate.r, 30, 0, 0, 6.283); g.fill(); }
    if (!G.hidden) {
      if (G.phase === 1) {
        const hs = handsOf(e), sk = sockets(e), shake = G.xf && G.xf.shake ? rnd(-3, 3) : 0;
        // chains behind the body
        hs.forEach((h) => { if (h.v3free) return; const i = h.sp === LAN ? 0 : 1, hc = ctr(h); chain(g, ox, oy, sk[i].x + shake, sk[i].y, hc.x, h.y + 6); });
        const b = body(e, f).c; drawImg(g, b, c.x - b.cx * S + ox + shake, fy - b.feet * S + oy, S);
        if (G.wind > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 * (0.5 + 0.5 * Math.sin(time * 30)); drawImg(g, b, c.x - b.cx * S + ox, fy - b.feet * S + oy, S); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
        [0, 1].forEach((i) => { if (!hs.some((h) => (h.sp === LAN ? 0 : 1) === i && !h.v3free)) chain(g, ox, oy, sk[i].x, sk[i].y, sk[i].x + (i ? 8 : -8), sk[i].y + 30); });   // snapped chain ends
        hs.forEach((h) => { const hc = ctr(h), s = h.sp === ANC ? 1 : -1, fist = BA.moonFist(s, G.wind > 0); drawImg(g, fist, hc.x - fist.ax * S + ox, h.y - fist.ay * S + oy, S);
          if (h.sp === LAN) { const L = BA.moonLantern(true); drawImg(g, L, hc.x - L.width * S / 2 + ox + Math.sin(time * 2) * 3, h.y + (fist.height - 10) * S + oy, S); RW.fx.light(hc.x, h.y + fist.height * S, 0.25, 0.6, 0.75); }
          if (h.hitT > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; drawImg(g, fist, hc.x - fist.ax * S + ox, h.y - fist.ay * S + oy, S); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } });
        if (!hs.length) RW.fx.light(c.x, e.y + e.h * 0.45, 0.4, 0.6, 0.8);   // the open moon
        RW.fx.light(c.x, e.y + 60, 0.2, 0.35, 0.45);
      } else if (G.phase === 2) {
        const S = S2, gg = god(f, G.wind > 0 || G.stare > 0, G.rise != null && G.rise < 1), FEET = gg.oy + 322 * 1.5, CX = gg.ox + 150 * 1.5;   // McKay: bigger than the Moon Guardian
        const sink = (G.rise != null && G.rise < 1 ? (1 - G.rise) : G.sink || 0) * gg.height * S;
        g.save(); g.beginPath(); g.rect(-99999, -99999, 199998, fy + oy + 99999 - 2); g.clip();   // it comes up out of the floor
        drawImg(g, gg, c.x - CX * S + ox, fy - FEET * S + oy + sink, S);
        if (G.wind > 0 || G.stare > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25; drawImg(g, gg, c.x - CX * S + ox, fy - FEET * S + oy + sink, S); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
        g.restore();
        if (G.rise != null && G.rise < 1) for (const s of [-1, 1]) { const hx = c.x + s * 130 + ox, hy = fy - 20 + oy; g.fillStyle = BONE[1]; for (let k = 0; k < 4; k++) g.fillRect(Math.round(hx + k * 6 - 10), Math.round(hy - 26 - (k % 2) * 6), 4, 26); g.fillStyle = BONE[2]; g.fillRect(Math.round(hx - 14), Math.round(hy - 6), 30, 8); }
        RW.fx.light(c.x, e.y + e.h * 0.4, 0.2, 0.4, 0.55);
        if (G.slash) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(214,248,255,0.85)'; g.lineWidth = 8; g.beginPath(); g.arc(c.x + ox, G.slash.y + oy, 200, G.slash.d > 0 ? -1.2 + G.slash.k * 1.6 : Math.PI + 1.2 - G.slash.k * 1.6, G.slash.d > 0 ? -0.6 + G.slash.k * 1.6 : Math.PI + 0.6 - G.slash.k * 1.6); g.stroke(); g.globalCompositeOperation = 'source-over'; }
      }
    }
    // beams, chains across the room, columns, shockwaves
    G.beams.forEach((l) => { g.globalCompositeOperation = 'lighter'; g.globalAlpha = l.warn ? 0.3 + 0.2 * Math.sin(time * 25) : 0.9; g.strokeStyle = l.col; g.lineWidth = l.warn ? 3 : 14; g.beginPath(); g.moveTo(l.ax + ox, l.ay + oy); g.lineTo(l.bx + ox, l.by + oy); g.stroke(); if (!l.warn) { g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke(); for (let k = 0; k <= 8; k++) RW.fx.light(l.ax + (l.bx - l.ax) * k / 8, l.ay + (l.by - l.ay) * k / 8, 0.5, 0.6, 0.7); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; });
    G.chainLines.forEach((l) => { if (l.warn) { g.globalAlpha = 0.4; g.strokeStyle = '#ff6a5a'; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(l.ax + ox, l.ay + oy); g.lineTo(l.bx + ox, l.by + oy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; } else chain(g, ox, oy, l.ax, l.ay, l.bx, l.by); });
    G.cols.forEach((q) => { const fl = floorY(q.x), rf = roofY(q.x), X = Math.round(q.x + ox); if (q.t < q.warn) { g.globalAlpha = 0.35 + 0.3 * Math.sin(time * 22); g.fillStyle = q.up ? '#ff6a5a' : '#d6f8ff'; if (q.up) g.fillRect(X - q.w / 2, fl - 8 + oy, q.w, 8); else g.fillRect(X - 2, rf + oy, 4, fl - rf); g.globalAlpha = 1; return; }
      const k = clamp((q.t - q.warn) / 0.15, 0, 1), fade = clamp((q.life - q.t) / 0.4, 0, 1); g.globalAlpha = fade;
      if (q.up) { for (let i = 0; i < 4; i++) { const hgt = (40 + i * 22) * k; g.fillStyle = i % 2 ? BONE[1] : BONE[2]; g.fillRect(X - q.w / 2 + i * q.w / 4, Math.round(fl - hgt + oy), q.w / 4 - 2, Math.round(hgt)); } }
      else { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(214,248,255,0.8)'; g.fillRect(X - q.w / 2, rf + oy, q.w, (fl - rf) * k); g.fillStyle = '#ffffff'; g.fillRect(X - q.w / 6, rf + oy, q.w / 3, (fl - rf) * k); g.globalCompositeOperation = 'source-over'; RW.fx.light(q.x, (fl + rf) / 2, 0.5, 0.6, 0.7); }
      g.globalAlpha = 1; });
    G.waves.forEach((w) => { const X = Math.round(w.x + ox), Y = Math.round(w.y + oy), a = 1 - w.t / 1.3; g.globalAlpha = a; g.fillStyle = BONE[1]; for (let k = 0; k < 4; k++) g.fillRect(X - w.d * k * 10 - 4, Y - (w.big ? 26 : 16) + k * 4, 8, (w.big ? 26 : 16) - k * 4); g.globalAlpha = 1; });
    g.restore();
  }
  // v3s25's drawing skips enemies marked v3own; we draw after it (still before the light)
  const bWater = WD.drawWater;
  WD.drawWater = function (g, cam, vw, vh, time) {
    const r = bWater.apply(this, arguments);
    const e = E.enemies.find((q) => q.sp === GK && !q.dead && q.v3gk); if (!e) return r;
    try { drawGK(g, e, -Math.round(cam.x), -Math.round(cam.y), time || performance.now() / 1000); } catch (err) { if (window.console) console.warn('gk draw', err); }
    // McKay: no health bar for bosses, only the name
    const bar = document.getElementById('v3rbbar'); if (bar) { const f = bar.querySelector('.f'); if (f && f.parentElement) f.parentElement.style.display = 'none'; const n = bar.querySelector('.n'); if (n) n.textContent = 'The Gravekeeper' + (e.v3immune && e.v3gk.phase === 1 && handsOf(e).length ? ' (break its fists first)' : ''); }
    return r;
  };
  // Dazzled: a white flash fading back (over everything)
  if (RW.fx && RW.fx.drawOver) { const bO = RW.fx.drawOver; RW.fx.drawOver = function (g) { const r = bO.apply(this, arguments); if (has('dazzled') && P.v3st) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(240,248,255,${0.85 * Math.min(1, P.v3st.dazzled / 3)})`; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); } return r; }; }
  RW.v3gk = { M1, M2, ai };
})(window.RW);

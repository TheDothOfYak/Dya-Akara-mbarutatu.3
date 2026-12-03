// © 2026 Isaac Flake. All Rights Reserved.
// v3s48 (3.32.0): the Frondwraith rebuilt (1.5x bigger, in a 1.5x bigger lair (v3s22); no red warnings; swims in slow S-curves with
// sudden surges, tilts with its swim, circles closer before it strikes and rears back first) with McKay's approved art (v3s46 BOSSART.frondwraith: the long kelp serpent that
// unwinds as it swims) and his picked moves (art-wip/FRONDWRAITH-MOVES.md, "more moves based on stealth"). One phase,
// 6,000 health, staggers every 30% and comes back angrier. No health bar, only its name.
//  * Basic: Tendril Lash, Hook Snag, Ambush Snap, Silent Coil. Special: Vanish in the Kelp, Tendril Cage, Lure Swarm.
//    Ultimate: The Drowned Shrine (the chamber fills with kelp and you go blind: find the mask before it strikes),
//    Twelve Hands, Last Bloom (low health).
//  * Status: Blindness (dark kelp-green fog closing in, only a small circle round you, 5 s), only from the Drowned Shrine.
// Its frames are slow to paint, so they are painted ahead, one per spare moment, while you are in Rock World.
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world, U = RW.ui, TS = RW.TILE, BA = window.BOSSART;
  if (!E || !P || !BA || !BA.frondwraith || !E.behaviors || !E.behaviors.v3rb) return;
  const FW = 'v3b_frondwraith', SC = 2.25;   // world units per art pixel (McKay: 1.5x bigger)
  const BASIC = 32, SPECIAL = 45, ULT = 60, CONTACT = 24, HP = 6000;   // a Kelp-geared hero dies to about 8 basic hits
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const pc = () => ({ x: P.x + 6, y: P.y + 14 }), ctr = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });
  const lair = () => ((WD.meta && WD.meta.v3lairs) || []).find((l) => l.boss === FW);
  const say = (t) => U.toast && U.toast(t);
  const ST = RW.v3status && RW.v3status.ST, give = (k) => RW.v3status && RW.v3status.give(k), has = (k) => RW.v3status && RW.v3status.has(k);
  if (ST) ST.blind = { name: 'Blindness', t: 5, col: '#6a9a4a', blind: 1 };
  const KELP = ['#1a3214', '#2a4a1e', '#3a6a2a', '#5a8a3a'], GOLD = ['#ffd964', '#f0b030', '#fff0a0'];
  function hurt(d, x, st) { if (P.dead) return; const b0 = P.hp, inv = P.invulnT > 0; P.hurt(Math.round(d), Math.sign(pc().x - x) || 1, 'Frondwraith'); if (st && !inv && P.hp < b0) give(st); }
  const shot = (o) => E.shots.push(Object.assign({ life: 4, owner: 'e', kind: 'bshard', v3fw: 1 }, o));
  const lineHit = (l, p, r) => { const dx = l.bx - l.ax, dy = l.by - l.ay, L2 = dx * dx + dy * dy || 1, t = clamp(((p.x - l.ax) * dx + (p.y - l.ay) * dy) / L2, 0, 1); return Math.hypot(p.x - (l.ax + dx * t), p.y - (l.ay + dy * t)) < r; };
  const inLair = (x, y, m) => { const l = lair(); if (!l) return { x, y }; const cx = l.x * TS + 8, cy = l.y * TS + 8, rx = l.rx * TS - (m || 0), ry = l.ry * TS - (m || 0); let dx = (x - cx) / rx, dy = (y - cy) / ry; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } return { x: cx + dx * rx, y: cy + dy * ry }; };
  const floorY = (x) => { const l = lair(); if (!l) return 0; const tx = Math.floor(x / TS); for (let ty = l.y; ty < l.y + l.ry + 6; ty++) { const t = RW.TILES[WD.get(tx, ty)]; if (t && t.solid) return ty * TS; } return (l.y + l.ry) * TS; };

  // ---- frames, painted ahead (about a third of a second each) ----
  const FR = {}, KEYS = [];
  [0, 1, 2, 3].forEach((f) => ['rest', 'swim', 'open', 'charge'].forEach((k) => KEYS.push(k + f)));
  [0, 1, 2, 3].forEach((f) => ['u1', 'u2'].forEach((k) => KEYS.push(k + f)));   // 3.32 (McKay): in-between frames for coiling and uncoiling
  const opts = (k) => (k === 'swim' ? { unwind: 1, moving: 1 } : k === 'u1' ? { unwind: 0.33, moving: 0.33 } : k === 'u2' ? { unwind: 0.67, moving: 0.67 } : k === 'open' ? { open: 1 } : k === 'charge' ? { charge: 1 } : {});
  let qi = 0;
  function paintNext() { if (qi >= KEYS.length) return; const k = KEYS[qi++]; try { FR[k] = BA.frondwraith(+k.slice(-1), opts(k.slice(0, -1))); } catch (e) { FR[k] = null; } }
  const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 60));
  // 3.35 (lag): frames are painted only near this boss's lair, and only in the browser's spare time
  const nearLair = () => { const l = lair(); if (!l) return false; const p = pc(); return Math.abs(p.x / TS - l.x) < l.rx + 80 && Math.abs(p.y / TS - l.y) < l.ry + 60; };
  (function tick(dl) { if (WD.def && WD.def.id === 'rock' && RW.game && RW.game.playing && qi < KEYS.length && nearLair() && (!dl || dl.timeRemaining() > 6)) paintNext(); if (qi < KEYS.length) idle(tick, { timeout: 1500 }); })();
  function frame(kind, f) { const k = kind + f; if (FR[k]) return FR[k]; if (kind === 'u1' && FR['rest' + f]) return FR['rest' + f]; if (kind === 'u2' && FR['swim' + f]) return FR['swim' + f]; if (FR['rest' + f]) return FR['rest' + f]; for (const q of KEYS) if (FR[q]) return FR[q]; FR[k] = BA.frondwraith(f, opts(kind)); return FR[k]; }

  // ---- the moves (one phase, slower than the Leviathan) ----
  const M = {
    tendril_lash: { c: 'b', run(e, m, dt) { const c = ctr(e), p = pc(); if (!m.a) m.a = Math.atan2(p.y - c.y, p.x - c.x); const L = { ax: c.x, ay: c.y, bx: c.x + Math.cos(m.a) * 420, by: c.y + Math.sin(m.a) * 420, warn: m.t < 0.45 };
      e.v3fw.lines = [L]; if (!L.warn && !m.hit && lineHit(L, p, 22)) { m.hit = 1; hurt(BASIC, c.x); } if (m.t > 0.8) { e.v3fw.lines = []; return true; } return false; } },
    hook_snag: { c: 'b', run(e, m, dt) { const c = ctr(e), p = pc(); if (!m.a) m.a = Math.atan2(p.y - c.y, p.x - c.x); const reach = Math.min(1, m.t / 0.4) * 460, L = { ax: c.x, ay: c.y, bx: c.x + Math.cos(m.a) * reach, by: c.y + Math.sin(m.a) * reach, warn: m.t < 0.4, hook: 1 };
      e.v3fw.lines = [L]; if (!m.hit && m.t > 0.4 && lineHit(L, p, 24)) { m.hit = 1; hurt(BASIC * 0.7, c.x); }
      if (m.hit && m.t < 1.2) { const a = Math.atan2(c.y - p.y, c.x - p.x); P.vx += Math.cos(a) * 1500 * dt; P.vy += Math.sin(a) * 1100 * dt; e.v3fw.lines = [{ ax: c.x, ay: c.y, bx: p.x, by: p.y, hook: 1 }]; }
      if (m.t > 1.2) { e.v3fw.lines = []; return true; } return false; } },
    ambush_snap: { c: 'b', run(e, m, dt) { const G = e.v3fw, p = pc();
      if (m.t < 0.6) { G.alpha = 1 - m.t / 0.6; return false; }
      if (!m.go) { m.go = 1; const s = (P.face || 1) > 0 ? -1 : 1, q = inLair(p.x + s * 180, p.y - 20, 60); e.x = q.x - e.w / 2; e.y = q.y - e.h / 2; G.face = -s; }
      G.alpha = Math.min(1, (m.t - 0.6) / 0.25); G.open = 1; if (m.t > 0.8 && m.t < 1.1) { const c = ctr(e), a = Math.atan2(p.y - c.y, p.x - c.x); e.x += Math.cos(a) * 700 * dt; e.y += Math.sin(a) * 700 * dt; if (!m.hit && Math.hypot(p.x - c.x, p.y - c.y) < 90) { m.hit = 1; hurt(BASIC * 1.2, c.x); } }
      if (m.t > 1.4) { G.alpha = 1; G.open = 0; return true; } return false; } },
    silent_coil: { c: 'b', run(e, m, dt) { const G = e.v3fw, p = pc(); if (!m.x) m.x = p.x; if (m.t < 0.9) { G.warn = { x: m.x, w: 120 }; return false; }
      if (!m.f) { m.f = 1; G.warn = null; G.cols.push({ x: m.x, w: 90, t: 0, life: 0.7 }); if (Math.abs(p.x - m.x) < 60 && p.y > floorY(m.x) - 200) { hurt(BASIC, m.x); P.vy = -480; } }
      return m.t > 1.3; } },
    vanish_in_kelp: { c: 's', run(e, m, dt) { const G = e.v3fw, p = pc();
      if (m.t < 0.7) { G.alpha = 1 - m.t / 0.7; return false; }
      if (!m.spots) { const l = lair(); m.spots = [0, 1, 2, 3, 4].map(() => inLair((l.x + rnd(-1, 1) * l.rx) * TS, (l.y + rnd(-1, 1) * l.ry) * TS, 80)); m.real = (Math.random() * 5) | 0; }
      if (m.t < 3.4) { G.alpha = 0; G.lures = m.spots.map((s, i) => ({ x: s.x, y: s.y, on: Math.sin(m.t * (i === m.real ? 9 : 5) + i) > 0 })); return false; }
      if (!m.go) { m.go = 1; G.lures = null; const s = m.spots[m.real]; e.x = s.x - e.w / 2; e.y = s.y - e.h / 2; }
      G.alpha = 1; G.open = 1; const c = ctr(e), a = Math.atan2(p.y - c.y, p.x - c.x); if (m.t < 4) { e.x += Math.cos(a) * 800 * dt; e.y += Math.sin(a) * 800 * dt; if (!m.hit && Math.hypot(p.x - c.x, p.y - c.y) < 100) { m.hit = 1; hurt(SPECIAL, c.x); } }
      if (m.t > 4.2) { G.open = 0; return true; } return false; } },
    tendril_cage: { c: 's', run(e, m, dt) { const G = e.v3fw, p = pc(); if (!m.c) m.c = { x: p.x, y: p.y }; const R = 360 * (1 - clamp((m.t - 0.8) / 1.0, 0, 0.85)), gap = m.gap == null ? (m.gap = (Math.random() * 12) | 0) : m.gap;
      G.lines = []; for (let i = 0; i < 12; i++) { if (i === gap) continue; const a = i / 12 * 6.283; G.lines.push({ ax: m.c.x + Math.cos(a) * (R + 120), ay: m.c.y + Math.sin(a) * (R + 120), bx: m.c.x + Math.cos(a) * R, by: m.c.y + Math.sin(a) * R, warn: m.t < 0.8 }); }
      if (m.t > 1.8 && !m.hit) { m.hit = 1; if (Math.hypot(p.x - m.c.x, p.y - m.c.y) < R + 60) { const ang = Math.atan2(p.y - m.c.y, p.x - m.c.x), ga = gap / 12 * 6.283; let d = Math.abs(ang - ga); d = Math.min(d, 6.283 - d); if (d > 0.4) hurt(SPECIAL, m.c.x); } }
      if (m.t > 2.2) { G.lines = []; return true; } return false; } },
    lure_swarm: { c: 's', run(e, m, dt) { const c = ctr(e); if (!m.f) { m.f = 1; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.5; shot({ x: c.x, y: c.y - 30, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, dmg: Math.round(BASIC * 0.6), kind: 'orb', color: pick(GOLD), life: 4, v3home: 1.6, v3lure: 1 }); } } return m.t > 1; } },
    drowned_shrine: { c: 'u', run(e, m, dt) { const G = e.v3fw, p = pc();
      if (!m.f) { m.f = 1; G.shrine = 0; give('blind'); say('The chamber fills with kelp. Find the mask!'); m.hp = e.hp; const l = lair(), q = inLair((l.x + rnd(-0.7, 0.7) * l.rx) * TS, (l.y + rnd(-0.5, 0.5) * l.ry) * TS, 120); e.x = q.x - e.w / 2; e.y = q.y - e.h / 2; }
      G.shrine = Math.min(1, m.t / 1.2); G.alpha = 0.25; if (m.t < 6) { if (m.t % 2 < dt) give('blind'); if (e.hp < m.hp - e.maxhp * 0.02) { say('You found the mask!'); G.shrine = 0; G.alpha = 1; G.stag = 1.2; return true; } return false; }
      if (!m.s) { m.s = 1; G.alpha = 1; G.open = 1; if (Math.hypot(p.x - ctr(e).x, p.y - ctr(e).y) < 2000) hurt(ULT, ctr(e).x); RW.fx.shake(10, 0.5); }
      if (m.t > 6.6) { G.shrine = 0; G.open = 0; return true; } return false; } },
    twelve_hands: { c: 'u', run(e, m, dt) { const G = e.v3fw, l = lair(), p = pc(); const k = Math.floor(m.t / 0.3);
      while ((m.k || 0) <= Math.min(k, 11)) { m.k = (m.k || 0) + 1; const tx = m.k % 3 === 0 ? p.x : (l.x + rnd(-0.9, 0.9) * l.rx) * TS, ty = m.k % 3 === 0 ? p.y : (l.y + rnd(-0.8, 0.8) * l.ry) * TS, a = rnd(0, 6.283); G.strikes.push({ ax: tx - Math.cos(a) * 300, ay: ty - Math.sin(a) * 300, bx: tx + Math.cos(a) * 300, by: ty + Math.sin(a) * 300, t: 0 }); }
      return m.t > 4.4; } },
    last_bloom: { c: 'u', low: 1, run(e, m, dt) { const G = e.v3fw, c = ctr(e), p = pc(); G.bloom = Math.min(1, m.t / 0.8); if (!m.f) { m.f = 1; say('The kelp blooms and pulls everything in!'); }
      if (m.t < 5) { const a = Math.atan2(c.y - p.y, c.x - p.x); P.vx += Math.cos(a) * 520 * dt; P.vy += Math.sin(a) * 420 * dt; if ((m.g = (m.g || 0) + dt) > 0.8) { m.g = 0; if (Math.hypot(p.x - c.x, p.y - c.y) < 200) hurt(SPECIAL * 0.6, c.x); } }
      if (m.t > 5.3) { G.bloom = 0; return true; } return false; } },
  };
  function choose(e) { const G = e.v3fw, frac = e.hp / e.maxhp; let cat = G.uT >= 75 ? 'u' : G.sT >= 16 ? 's' : 'b';
    if (frac <= 0.25 && !G.bloomed) { G.bloomed = 1; G.uT = 0; return 'last_bloom'; }
    const l = Object.keys(M).filter((k) => M[k].c === cat && !M[k].low && k !== G.last); const id = pick(l.length ? l : Object.keys(M).filter((k) => M[k].c === 'b'));
    if (cat === 'u') { G.uT = 0; G.sT = Math.max(0, G.sT - 6); } else if (cat === 's') G.sT = 0; G.last = id; return id; }

  // ---- the brain ----
  function ai(e, dt) {
    const G = e.v3fw || (e.v3fw = { lines: [], strikes: [], cols: [], uT: 30, sT: 8, gap: 2, mv: null, wind: 0, angry: 0, stagN: 0, alpha: 1, face: 1, f: 0 });
    if (!G.init) { G.init = 1; e.customDraw = true; e.v3own = true; const fighters = 1 + ((RW.net && RW.net.peers && RW.net.peers.size) || 0); e.hp = e.maxhp = Math.round(HP * (1 + 0.35 * (fighters - 1))); e.w = 390; e.h = 225; }
    const p = pc(), c = ctr(e), frac = e.hp / e.maxhp; e.t = (e.t || 0) + dt; e.v3immune = false; G.uT += dt; G.sT += dt;
    if (G.pc) { const vx = (c.x - G.pc.x) / Math.max(dt, 1e-3), vy = (c.y - G.pc.y) / Math.max(dt, 1e-3), want = G.wind > 0 ? -0.45 : clamp(Math.atan2(vy, Math.abs(vx) + 60) * 0.8, -0.5, 0.5); G.tilt = RW.lerp(G.tilt || 0, want, Math.min(1, dt * 4)); } G.pc = { x: c.x, y: c.y };
    // 3.32 (McKay): coils up (about 1 s) when it stops to wait or hide, before a big strike, and during Silent Coil and Tendril Cage;
    // uncoils to swim, and springs out fast when a big strike it coiled for begins
    { const mid = G.mv && (G.mv.id === 'silent_coil' || G.mv.id === 'tendril_cage'), big = G.wind > 0 && G.next && M[G.next] && M[G.next].c !== 'b';
      const want = mid || big || (G.alpha < 0.3) || (!G.mv && !G.swim && !(G.wind > 0)) ? 0 : 1, spring = G.mv && G.mv.big && G.mv.t < 0.4;
      if (G.coil == null) G.coil = 1; G.coil += clamp(want - G.coil, -dt, dt * (spring ? 4 : 1)); }
    // strikes (Twelve Hands) and coil columns
    for (let i = G.strikes.length - 1; i >= 0; i--) { const s = G.strikes[i]; s.t += dt; if (s.t > 0.6 && !s.hit) { s.hit = 1; if (lineHit(s, p, 24)) hurt(ULT * 0.6, s.ax); RW.fx.shake(3, 0.15); } if (s.t > 1) G.strikes.splice(i, 1); }
    for (let i = G.cols.length - 1; i >= 0; i--) { const q = G.cols[i]; q.t += dt; if (q.t > q.life) G.cols.splice(i, 1); }
    E.shots.forEach((s) => { if (s.v3fw && s.v3home) { const sp = Math.hypot(s.vx, s.vy) || 1, a = Math.atan2(s.vy, s.vx), w = Math.atan2(p.y - s.y, p.x - s.x); let da = w - a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; const na = a + clamp(da, -s.v3home * dt, s.v3home * dt); s.vx = Math.cos(na) * sp * 1.01; s.vy = Math.sin(na) * sp * 1.01; if (s.v3lure && Math.hypot(p.x - s.x, p.y - s.y) < 40) { s.life = 0; RW.fx.burst && RW.fx.burst(s.x, s.y, GOLD, 12, 120, { add: true, kind: 'glow', life: 0.4 }); hurt(s.dmg, s.x); } } });
    if (G.stagN < 3 && frac <= [0.7, 0.4, 0.1][G.stagN]) { G.stagN++; G.angry++; G.stag = 1.1; G.mv = null; G.lines = []; G.alpha = 1; G.shrine = 0; G.lures = null; RW.fx.shake(6, 0.4); say('The Frondwraith reels... and comes back angrier.'); }
    if (G.stag > 0) { G.stag -= dt; e.vx *= 0.9; e.vy *= 0.9; return; }
    const k = (1 + 0.5 * (1 - frac)) * (1 + 0.15 * G.angry);
    if (G.mv) { G.mv.t += dt * k; let done = false; try { done = !M[G.mv.id] || M[G.mv.id].run(e, G.mv, dt * k); } catch (err) { done = true; if (window.console) console.warn('fw move', G.mv.id, err); } if (done) { G.mv = null; G.alpha = 1; G.open = 0; G.warn = null; G.lines = []; G.lures = null; G.gap = 4 / k; } }
    else {
      // between moves: drifts round you at a distance, the kelp coils unwinding as it swims
      // McKay: slow sinuous S-curves, then sudden fast surges; it circles closer and closer before it strikes, and rears back
      const close = clamp(1 - Math.max(0, G.gap) / 4, 0, 1), R = 380 - 180 * close;   // the ring tightens as the next strike nears
      e.oa = (e.oa || Math.random() * 6) + dt * 0.42 * k;
      G.surgeT = (G.surgeT == null ? 2.5 : G.surgeT) - dt; if (G.surgeT <= 0) { G.surge = 0.45; G.surgeT = rnd(2.2, 4); }
      const wob = Math.sin(e.t * 1.7) * 90, want = { x: p.x + Math.cos(e.oa) * R + Math.cos(e.oa + 1.57) * wob, y: p.y + Math.sin(e.oa) * R * 0.55 + Math.sin(e.oa + 1.57) * wob * 0.6 };
      let q = inLair(want.x, want.y, 90);
      if (G.wind > 0) { const aw = Math.atan2(c.y - p.y, c.x - p.x); q = inLair(c.x + Math.cos(aw) * 60, c.y - 70, 90); }   // rears back, head up
      const a = Math.atan2(q.y - c.y, q.x - c.x), base = (G.surge > 0 ? 520 : 110) * k, sp = Math.min(base, Math.hypot(q.x - c.x, q.y - c.y) * 3);
      if (G.surge > 0) G.surge -= dt;
      e.x += Math.cos(a) * sp * dt; e.y += Math.sin(a) * sp * dt; G.swim = sp > 40; G.face = (G.wind > 0 ? p.x > c.x : Math.cos(a) > 0) ? 1 : -1;
      if (G.wind > 0) { G.wind -= dt; if (G.wind <= 0 && G.next) G.mv = { id: G.next, t: 0, big: M[G.next] && M[G.next].c !== 'b' }; } else if ((G.gap -= dt) <= 0 && !P.dead) { G.next = choose(e); G.wind = (M[G.next] && M[G.next].c !== 'b' ? 1.05 : 0.6) / Math.sqrt(k); /* a big strike waits for the coil */ RW.audio && RW.audio.sfx('roar'); }
    }
    const q2 = inLair(ctr(e).x, ctr(e).y, 70); e.x = q2.x - e.w / 2; e.y = q2.y - e.h / 2;
    if (G.alpha > 0.5 && !P.dead && Math.abs(p.x - ctr(e).x) < e.w * 0.4 && Math.abs(p.y - ctr(e).y) < e.h * 0.4 && (G.ccd = (G.ccd || 0) - dt) <= 0) { G.ccd = 0.8; hurt(CONTACT, ctr(e).x); }
  }
  // can't be hit while it is gone into the kelp
  const bD = E.damage;
  E.damage = function (e, d) { if (e && e.sp === FW && e.v3fw && e.v3fw.alpha < 0.3 && !e.v3fw.shrine) return; const r = bD.apply(this, arguments); if (e && e.sp === FW) { const c = ctr(e); RW.fx.burst && RW.fx.burst(c.x + rnd(-30, 30), c.y + rnd(-20, 20), KELP, 6, 90, { life: 0.4 }); } return r; };
  const baseB = E.behaviors.v3rb;
  E.behaviors.v3rb = function (e, dt) { if (e.sp === FW) { ai(e, dt); return; } return baseB.apply(this, arguments); };

  // ---- drawing ----
  function draw(g, e, ox, oy, time) {
    const G = e.v3fw; if (!G) return; const c = ctr(e), f = Math.floor((time || 0) * 3) % 4;
    g.save(); g.imageSmoothingEnabled = false;
    // 3.32 (McKay): no red warning areas for its attacks
    const tend = (l, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(l.ax + ox, l.ay + oy); const mx = (l.ax + l.bx) / 2 + Math.sin(time * 6) * 20, my = (l.ay + l.by) / 2 + Math.cos(time * 5) * 20; g.quadraticCurveTo(mx + ox, my + oy, l.bx + ox, l.by + oy); g.stroke(); };
    G.lines.forEach((l) => { if (l.warn) { /* no red warning (McKay) */ } else { tend(l, 9, KELP[1]); tend(l, 4, KELP[3]); if (l.hook) { g.fillStyle = GOLD[1]; g.fillRect(Math.round(l.bx + ox - 4), Math.round(l.by + oy - 4), 8, 8); } } });
    G.strikes.forEach((s) => { if (s.t < 0.6) { /* no red warning (McKay) */ } else { g.globalAlpha = 1 - (s.t - 0.6) / 0.4; tend(s, 10, KELP[2]); g.globalAlpha = 1; } });
    G.cols.forEach((q) => { const fl = floorY(q.x), h = 200 * Math.sin(Math.min(1, q.t / q.life) * Math.PI); g.fillStyle = KELP[2]; g.fillRect(Math.round(q.x - q.w / 2 + ox), Math.round(fl - h + oy), q.w, Math.round(h)); g.fillStyle = KELP[3]; g.fillRect(Math.round(q.x - 6 + ox), Math.round(fl - h + oy), 12, Math.round(h)); });
    if (G.lures) G.lures.forEach((l) => { if (l.on) { g.fillStyle = GOLD[0]; g.fillRect(Math.round(l.x + ox - 3), Math.round(l.y + oy - 3), 6, 6); RW.fx.light(l.x, l.y, 0.5, 0.42, 0.15); } });
    if (G.alpha > 0.02) {
      const cl = G.coil == null ? 1 : G.coil, kind = G.open || (G.mv && G.mv.id === 'ambush_snap') ? 'open' : cl > 0.83 ? 'swim' : cl > 0.5 ? 'u2' : cl > 0.17 ? 'u1' : G.wind > 0 ? 'charge' : 'rest', img = frame(kind, f);
      if (img) { const w = img.width * SC, h = img.height * SC; g.globalAlpha = G.alpha; g.translate(Math.round(c.x + ox), Math.round(c.y + oy)); if (G.face < 0) g.scale(-1, 1); g.rotate(G.tilt || 0); g.drawImage(img, -Math.round(w / 2), -Math.round(h / 2), Math.round(w), Math.round(h));
        if (e.hitT > 0 || G.wind > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3 * G.alpha; g.drawImage(img, -Math.round(w / 2), -Math.round(h / 2), Math.round(w), Math.round(h)); } }
      RW.fx.light(c.x, c.y, 0.25, 0.32, 0.18);
    }
    g.restore();
    const bar = document.getElementById('v3rbbar'); if (bar) { const fl = bar.querySelector('.f'); if (fl && fl.parentElement) fl.parentElement.style.display = 'none'; }
  }
  const bWater = WD.drawWater;
  WD.drawWater = function (g, cam, vw, vh, time) { const r = bWater.apply(this, arguments); const e = E.enemies.find((q) => q.sp === FW && !q.dead && q.v3fw); if (e) try { draw(g, e, -Math.round(cam.x), -Math.round(cam.y), time || performance.now() / 1000); } catch (err) { if (window.console) console.warn('fw draw', err); } return r; };
  // the Drowned Shrine's kelp over the chamber, and Blindness: dark kelp-green closing in, a small circle round you
  if (RW.fx && RW.fx.drawOver) { const bO = RW.fx.drawOver; RW.fx.drawOver = function (g, cam) { const r = bO.apply(this, arguments); const e = E.enemies.find((q) => q.sp === FW && !q.dead && q.v3fw);
    const blind = has('blind'), sh = e && e.v3fw.shrine; if (!blind && !sh) return r;
    const m = g.getTransform(), sx = m.a * (P.x + 6 - cam.x) + m.e, sy = m.d * (P.y + 14 - cam.y) + m.f; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const cw = g.canvas.width, ch = g.canvas.height;
    const k = blind ? Math.min(1, P.v3st.blind / 1.5) : 0, R = 60 + (1 - Math.max(k, (sh || 0) * 0.6)) * 600, gr = g.createRadialGradient(sx, sy, R * 0.5, sx, sy, R);
    gr.addColorStop(0, 'rgba(10,26,8,0)'); gr.addColorStop(1, 'rgba(10,26,8,0.97)'); g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
    if (sh && e) { const ex = m.a * (ctr(e).x - cam.x) + m.e, ey = m.d * (ctr(e).y - 20 - cam.y) + m.f; g.fillStyle = 'rgba(200,190,150,0.35)'; g.fillRect(ex - 6, ey - 8, 12, 14); }   // the mask, faint, somewhere in the dark
    g.restore(); return r; }; }
  RW.v3fw = { M, FR };
})(window.RW);

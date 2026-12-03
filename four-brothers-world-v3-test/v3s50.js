// © 2026 Isaac Flake. All Rights Reserved.
// v3s50 (3.33.0): Grindmaw rebuilt with McKay's approved art (v3s46 BOSSART.grindmaw: the stonehide shark with a spinning mill
// of hooked teeth in its face) and his picked moves. The first boss, kept easy to teach how boss fights work: 2,000 health,
// about 15 hits to kill a Coral-geared hero, one phase, staggers every 30% and comes back angrier. No health bar, only its name.
// No red warnings: every attack has a tell instead (McKay 2026-11-30):
//  * the mill whirs faster (sound + spin) before bites, it pulls back before Ram / Grinding Charge, rears up before Brow Bash,
//    and water swirls round it before the Vortex.
//  * Basic: Mill Bite (Bleed 4 s), Ram (big knockback), Brow Bash (slams its brow down, a short shockwave along the floor).
//    Special: Grinding Charge (across the lair, no blocks broken), Mill Spin-up (spins up, then 2 lunges; Dizzy if hit).
//    Ultimate: Vortex Suck-in (pulls for about 6 s; swim/run hard away to escape, a dash stalls it; caught = chewed until you
//    mash Space 20 times, then spat out Dizzy), Last Gnash (below 15%: 8 fast bites).
//  * Dizzy: your controls wobble for 8 s. Between attacks it darts round you like a shark. Drawn about 16x8 blocks.
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world, U = RW.ui, TS = RW.TILE, BA = window.BOSSART;
  if (!E || !P || !BA || !BA.grindmaw || !E.behaviors || !E.behaviors.v3rb) return;
  const GM = 'v3b_grindmaw', SC = 2.2;   // world units per art pixel: the body is about 16 blocks long
  const WAVEH = 48, WAVET = 0.6;   // Brow Bash's shockwave (McKay): taller, harder to jump; 400 a second for 0.6 s = 15 blocks each way
  const BASIC = 15, SPECIAL = 21, ULT = 28, CONTACT = 11, HP = 2000, MASH = 20;   // full Coral set (def 14, 47% gets through), 110 health: about 15 basic hits
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const pc = () => ({ x: P.x + 6, y: P.y + 14 }), ctr = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });
  const lair = () => ((WD.meta && WD.meta.v3lairs) || []).find((l) => l.boss === GM);
  const say = (t) => U.toast && U.toast(t), sfx = (n) => RW.audio && RW.audio.sfx && RW.audio.sfx(n);
  const ST = RW.v3status && RW.v3status.ST, give = (k) => RW.v3status && RW.v3status.give(k), has = (k) => RW.v3status && RW.v3status.has(k);
  if (ST) { ST.gm_bleed = { name: 'Bleeding', t: 4, col: '#d84a4a', bleed: 3 }; ST.dizzy = { name: 'Dizzy', t: 8, col: '#e0c070' }; }
  const CORAL = ['#e86a5a', '#ff9a7a', '#ffd0b0'], GRIT = ['#8a6a56', '#c8b09a', '#5a4038'], WATER = ['#9ad8e8', '#d8f4ff', '#5aa8c8'];
  function hurt(d, x, st) { if (P.dead) return false; const b0 = P.hp, inv = P.invulnT > 0; P.hurt(Math.round(d), Math.sign(pc().x - x) || 1, 'Grindmaw'); if (st && !inv && P.hp < b0) give(st); return P.hp < b0; }
  const inLair = (x, y, m) => { const l = lair(); if (!l) return { x, y }; const cx = l.x * TS + 8, cy = l.y * TS + 8, rx = l.rx * TS - (m || 0), ry = l.ry * TS - (m || 0); let dx = (x - cx) / rx, dy = (y - cy) / ry; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } return { x: cx + dx * rx, y: cy + dy * ry }; };
  const floorY = (x, y0) => { const l = lair(); if (!l) return y0 + 200; const tx = Math.floor(x / TS); for (let ty = Math.max(l.y - l.ry, Math.floor(y0 / TS)); ty < l.y + l.ry + 6; ty++) { const t = RW.TILES[WD.get(tx, ty)]; if (t && t.solid) return ty * TS; } return (l.y + l.ry) * TS; };
  // the mill's centre in the world (art: mill at 110,45 in a 140x84 picture, centre 70,42)
  const mouth = (e) => { const c = ctr(e), G = e.v3gm, f = G ? G.face : 1, a = G ? G.tilt || 0 : 0, z = 1 - 0.35 * ((G && G.depth) || 0), dx = 40 * SC * z, dy = 3 * SC * z; return { x: c.x + f * (dx * Math.cos(a) - dy * Math.sin(a)), y: c.y + dx * Math.sin(a) + dy * Math.cos(a) }; };

  // ---- frames: 12 swim frames per look, painted ahead in spare moments ----
  const FR = {}, KEYS = [], LOOKS = ['n', 'o', 'c', 'f', 'fo'];
  LOOKS.forEach((k) => { for (let f = 0; f < 12; f++) KEYS.push(k + f); });
  const opts = (k) => ({ open: k === 'o' || k === 'fo' ? 1 : 0, charge: k === 'c' ? 1 : 0, frenzy: k === 'f' || k === 'fo' ? 1 : 0 });
  let qi = 0;
  const paintKey = (k) => { const m = /^([a-z]+)(\d+)$/.exec(k); try { FR[k] = BA.grindmaw(+m[2], opts(m[1])); } catch (err) { FR[k] = null; } };
  const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 60));
  // 3.35 (lag): frames are painted only near this boss's lair, and only in the browser's spare time
  const nearLair = () => { const l = lair(); if (!l) return false; const p = pc(); return Math.abs(p.x / TS - l.x) < l.rx + 80 && Math.abs(p.y / TS - l.y) < l.ry + 60; };
  (function tick(dl) { if (WD.def && WD.def.id === 'rock' && RW.game && RW.game.playing && qi < KEYS.length && nearLair() && (!dl || dl.timeRemaining() > 6)) paintKey(KEYS[qi++]); if (qi < KEYS.length) idle(tick, { timeout: 1500 }); })();
  function frame(look, f) { const k = look + f; if (!(k in FR)) paintKey(k); return FR[k] || FR['n' + f] || null; }

  // the den picture's geometry (must match denArt below): art pixels are 4 world units
  const DEN_G = { P: 4, W: 112, H: 132, CY: 66, HX: 26, HY: 66, HRX: 30, HRY: 40,
    left: (y) => { const v = (y - 66) / 64; return 3 + 44 * Math.pow(Math.abs(v), 2.8) + 2 * Math.sin(y * 0.31) + 1.5 * Math.sin(y * 0.77); } };
  DEN_G.bulge = (x, y) => ((x - DEN_G.HX) / (DEN_G.HRX + 10)) ** 2 + ((y - DEN_G.HY) / (DEN_G.HRY + 9)) ** 2 <= 1;
  DEN_G.inHole = (x, y) => x >= DEN_G.left(y) + 1 && ((x - DEN_G.HX) / DEN_G.HRX) ** 2 + ((y - DEN_G.HY) / DEN_G.HRY) ** 2 <= 1 + 0.06 * Math.sin(Math.atan2(y - DEN_G.HY, x - DEN_G.HX) * 5);
  // McKay's cave picture as pixel art (copy of art-wip/denart.js, approved 2026-11-30)
  (function (root) {
    'use strict';
    const RK = ['#0c1014', '#1a2026', '#2e3840', '#3e4a52', '#56646a', '#748085', '#90999d'];
    const CO = ['#8a2e2a', '#c84a40', '#e86a5a', '#ff9a7a', '#ffd0b0'];
    function denArt(seed) {
      const W = 112, H = 132, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
      let h = seed || 7; const r = () => { h = (h * 9301 + 49297) % 233280; return h / 233280; };
      const px = (x, y, col) => { if (x >= 0 && y >= 0 && x < W && y < H) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); } };
      const rect = (x, y, w, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)); };
      // --- the mound: attached to the wall on the right, bulging out to the left, lumpy outline ---
      const CY = 66, left = (y) => { const v = (y - CY) / 64; return 3 + 44 * Math.pow(Math.abs(v), 2.8) + 2 * Math.sin(y * 0.31) + 1.5 * Math.sin(y * 0.77); };
      for (let y = 0; y < H; y++) { const x0 = Math.max(0, Math.round(left(y))); for (let x = x0; x < W; x++) { const n = r(); px(x, y, n < 0.08 ? RK[3] : n > 0.96 ? RK[1] : RK[2]);   /* McKay: no wavy lines */ } px(x0, y, RK[0]); px(x0 + 1, y, RK[1]); }
      // lumps and ledges on the mound face (like the picture's rock body), lit from the upper left
      for (let i = 0; i < 14; i++) { const y = 6 + r() * (H - 12), x = Math.max(left(y) + 3, 62 + r() * 44), w = 5 + r() * 8, hh = 3 + r() * 5;   // irregular lumps, not bricks
        for (let yy = 0; yy < hh; yy++) { const cut = Math.round(Math.abs(yy - hh / 2) * 0.8 + r()), ww = w - cut * 2; if (ww < 2) continue; rect(x + cut, y + yy, ww, 1, yy === 0 ? RK[4] : RK[3]); px(x + cut, y + yy, RK[4]); px(x + cut + ww, y + yy, RK[1]); } rect(x + 2, y + hh, w - 3, 1, RK[0]); }
      // --- the opening: an oval hole, 80 px (20 blocks) tall, open on the left to the lair ---
      const HX = 26, HY = CY, HRX = 30, HRY = 40, inHole = (x, y) => x >= left(y) + 1 && ((x - HX) / HRX) ** 2 + ((y - HY) / HRY) ** 2 <= 1 + 0.06 * Math.sin(Math.atan2(y - HY, x - HX) * 5);   /* opens at the mound's own edge, between its top and bottom lips */
      for (let y = HY - HRY - 2; y <= HY + HRY + 2; y++) for (let x = 0; x < HX + HRX + 2; x++) if (inHole(x, y)) {
        // inside: the far wall goes back at an angle: the upper inner wall is lit, the core is black, lower and further back
        // McKay: you can see inside: the cave's rock going back, seen slightly from the side; it gets darker toward the back (right, a
        // little low), the ceiling and back wall catch some light from the lair
        const ux = (x - HX) / HRX, uy = (y - HY) / HRY, back = Math.hypot((ux - 0.45) * 1.1, uy - 0.1), k = Math.max(0, Math.min(1, back / 0.95));
        const shades = ['#040507', '#0a0d11', '#12171c', RK[1], RK[2], RK[3]]; let si = Math.floor(k * 4.2);   /* (no lighter band at the top: McKay) */ if (r() < 0.1) si += r() < 0.5 ? -1 : 1;
        px(x, y, shades[Math.max(0, Math.min(5, si))]);
      }
      // --- chunky stones round the top, back and bottom of the opening (open on the left) ---
      const stones = []; for (let a = -1.75; a <= 1.75; a += 0.2 + r() * 0.06) { const rr = 1.04 + r() * 0.06, sx = HX + Math.cos(a) * HRX * rr, sy = HY + Math.sin(a) * HRY * rr; if (sx < left(sy) - 2) continue; stones.push([sx, sy, 7 + r() * 6, 6 + r() * 5, a]); }
      stones.forEach(([sx, sy, w, hh]) => {   // McKay: natural rock, not blocks: lumpy rounded shapes in the mound's own colours
      const rx = w / 2, ry = hh / 2, ph = r() * 6.28, sh = r() < 0.5 ? 0 : 1;
      for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) { const a = Math.atan2(y, x), rr = 1 + 0.18 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 5 + ph * 2), d = Math.hypot(x / rx, y / ry) / rr; if (d > 1.08) continue;
        let col = d > 0.92 ? RK[1] : (x + y) < -rx * 0.5 ? RK[3 + sh] : (x + y) > rx * 0.6 ? RK[2] : RK[3]; if (r() < 0.07) col = RK[2]; px(sx + x, sy + y, col); }
    });
      // --- coral instead of moss: clumps on the stones and along the top of the mound ---
      const coral = (x, y, n) => { for (let i = 0; i < n; i++) { const cx = x + (r() - 0.5) * 8, cy = y + (r() - 0.5) * 3; rect(cx, cy, 2 + r() * 3, 2, CO[1 + Math.floor(r() * 3)]); if (r() < 0.4) px(cx, cy - 1, CO[3]); if (r() < 0.15) px(cx + 1, cy - 2, CO[4]); } };
      stones.forEach(([sx, sy, w, hh, a]) => { if (r() < 0.22 && Math.sin(a) < 0.6) coral(sx, sy - hh / 2, 2); });   /* McKay: less coral */
      for (let x = 0; x < W; x += 7 + r() * 8) { let y = 0; while (y < H && left(y) > x) y++; if (y < H && r() < 0.3) coral(x, y + 1, 2); }
      // --- rubble spilling from the bottom lip ---
      for (let i = 0; i < 22; i++) { const a = 0.9 + r() * 0.9, d = 1.05 + r() * 0.35, x = HX + Math.cos(a) * HRX * d - r() * 14, y = HY + Math.sin(a) * HRY * d + r() * 6, s = 2 + r() * 3;
        for (let yy = -1; yy <= s; yy++) for (let xx = -1; xx <= s + 1; xx++) { const d = Math.hypot((xx - s / 2) / (s / 2 + 0.6), (yy - s / 2) / (s / 2 + 0.3)); if (d > 1.05) continue; px(x + xx, y + yy, d > 0.85 ? RK[1] : xx + yy < s * 0.6 ? RK[3] : RK[2]); } }   /* natural pebbles, not squares */
      return c;
    }
    root.denArt = denArt;
  })(typeof window !== 'undefined' ? window : globalThis);
  // ---- Grindmaw's den (McKay): a cave inside the right wall of its lair, at mid-height where that wall is upright (nothing
  // sticks out of the floor), about 15 blocks tall at the mouth, a tunnel about 24 blocks back to a round pocket; solid Coral
  // rock round it from above down to the bottom of the layer and thick behind; a big brow of rock overhanging the mouth.
  // Carved after every other generator has run, so nothing cuts into it. New worlds only. ----
  { const def = RW.WORLDS && RW.WORLDS.rock, L = RW.v3ringsLib;
    if (def && def.generate && L) { const prevGen = def.generate; def.generate = function () { const out = prevGen.apply(this, arguments); try { if (out && out.meta && out.meta.v3rings && out.fg && out.meta.v3lairs) carveDen(out); } catch (err) { console.warn('gm den', err); } return out; }; }
    function carveDen(out) {
      const gm = out.meta.v3lairs.find((l) => l.boss === GM); if (!gm) return; const W = L.W, fg = out.fg, ROCK = L.ROCK[5], WATER = RW.T.water;
      const set = (x, y, t) => { if (x > 2 && y > 2 && x < W - 3 && y < L.H - 4) { const r = L.regionAt(x, y); if (r.j === 5 && !r.seal) fg[y * W + x] = t; } };
      const inE = (x, y) => ((x - gm.x) / gm.rx) ** 2 + ((y - gm.y) / gm.ry) ** 2 <= 1;
      const ty = gm.y, x0 = gm.x + gm.rx - 1, x1 = x0 + 32;
      for (let y = ty - 18; y < L.H - 4; y++) { if (y > ty + 20 && L.regionAt(x0, y).j !== 5) break; for (let x = gm.x + Math.round(gm.rx * 0.8); x <= x1 + 18; x++) if (!inE(x, y)) set(x, y, ROCK); }
      /* McKay: you can't swim in; the cave is painted on the rock face, going back into the screen */
      // no brow, and no rock between the lair and the mouth: the lair water flows straight in (McKay)
      for (let x = gm.x + Math.round(gm.rx * 0.8); x <= x0 + 4; x++) { const b1 = Math.round(Math.sin(x * 1.7) * 0.7), b2 = Math.round(Math.cos(x * 1.3) * 0.7); for (let dy = -7 + b1; dy <= 7 + b2; dy++) if (!inE(x, ty + dy)) set(x, ty + dy, WATER); }   /* you can swim 4 blocks in; then dark rock */
      // McKay 18:45: his cave picture (art-wip/denart.js), facing left into the lair, set into the right wall; the mound that bulges
      // out of the wall is real rock; the front of the doorway is water (swim a little way in), behind that solid
      const AX = (x0 - 5) * TS, AY = ty * TS + 8 - DEN_G.CY * DEN_G.P;
      for (let y = Math.floor(AY / TS); y <= Math.floor((AY + DEN_G.H * DEN_G.P) / TS); y++) for (let x = Math.floor(AX / TS); x <= Math.floor((AX + DEN_G.W * DEN_G.P) / TS); x++) {
        const ax = (x * TS + 8 - AX) / DEN_G.P, ay = (y * TS + 8 - AY) / DEN_G.P; if (ay < 0 || ay >= DEN_G.H || ax < 0) continue;
        if (DEN_G.inHole(ax, ay)) set(x, y, ax < DEN_G.HX + 6 ? WATER : ROCK); else if (ax >= DEN_G.left(ay) && DEN_G.bulge(ax, ay)) set(x, y, ROCK); }   /* only a small bulge round the opening sticks out */
      gm.cave = { x: x0 + 9, y: ty, mx: x0, painted: 1, art: 1, ax: AX, ay: AY };   /* painted from one block before the first rock column, so the water runs straight in */   /* the rock face starts at x0 + 2; the hole is painted from there 15 blocks in */
    }
  }

  // ---- McKay 2026-11-30: all the deep layers (Coral and below) about 50% darker; your own light stays the same ----
  { const def = RW.WORLDS && RW.WORLDS.rock, L = RW.v3ringsLib;
    if (def && def.ambientAt && L) { const bA = def.ambientAt; def.ambientAt = function (x, y) { const v = bA.apply(this, arguments); return L.on && y >= L.CUT ? v * 0.5 : v; }; } }

  // ---- small helpers for the moves ----
  // dart toward a point for a while; true when it reached it or the time ran out
  const dartTo = (e, q, sp, dt) => { const c = ctr(e), dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy); if (d < 8) return true; const s = Math.min(sp * dt, d); e.x += dx / d * s; e.y += dy / d * s; e.v3gm.face = dx >= 0 ? 1 : -1; return false; };
  const bitHit = (e, r) => { const m = mouth(e), p = pc(); return Math.hypot(p.x - m.x, p.y - m.y) < r; };
  // one bite: whir (tell), dart at you with the mill open, snap
  function bite(e, m, dt, o) {
    const G = e.v3gm, p = pc(), T = o.wind;
    if (m.t < T) { G.spin = 1 + 2.5 * (m.t / T); if ((m.wh = (m.wh || 0) - dt) <= 0) { m.wh = 0.09; sfx('mine'); } G.face = p.x >= ctr(e).x ? 1 : -1; return false; }
    if (!m.aim) { const c = ctr(e), a = Math.atan2(p.y - c.y, p.x - c.x); const reach = Math.hypot(p.x - c.x, p.y - c.y) + (o.far ? 520 : 60); m.aim = { x: c.x + Math.cos(a) * reach, y: c.y + Math.sin(a) * reach }; sfx('lunge'); }
    G.open = 1; G.spin = 3.5; const q = inLair(m.aim.x, m.aim.y, 60); const arrived = dartTo(e, q, o.sp, dt);
    if (!m.hit && bitHit(e, 70)) { m.hit = 1; if (hurt(o.dmg, ctr(e).x, o.st)) { sfx('fang'); RW.fx.shake(3, 0.15); } }
    return arrived || m.t > T + o.time;
  }

  // ---- the moves (McKay's picks; slower than the Leviathan) ----
  const M = {
    mill_bite: { c: 'b', run(e, m, dt) { const r = bite(e, m, dt, { wind: 0.7, sp: 650, time: 0.45, dmg: BASIC, st: 'gm_bleed' }); if (r) { e.v3gm.open = 0; e.v3gm.spin = 1; } return r && m.t > 0.9; } },
    ram: { c: 'b', run(e, m, dt) { const G = e.v3gm, p = pc(), c = ctr(e);
      if (m.t < 0.8) { if (!m.dir) m.dir = p.x >= c.x ? 1 : -1; G.face = m.dir; e.x -= m.dir * 120 * dt; return false; }   // pulls back (tell)
      if (!m.go) { m.go = 1; sfx('charge'); m.a = Math.atan2(clamp(p.y - c.y, -120, 120), m.dir * 300); }
      const nx = e.x + Math.cos(m.a) * 720 * dt, ny = e.y + Math.sin(m.a) * 720 * dt, q = inLair(nx + e.w / 2, ny + e.h / 2, 80); if (Math.hypot(q.x - e.w / 2 - nx, q.y - e.h / 2 - ny) > 2 && m.t > 1.1) m.wall = 1; e.x = q.x - e.w / 2; e.y = q.y - e.h / 2;   /* McKay: it rams right across the lair, until it reaches the wall */
      if (!m.hit && Math.abs(p.x - c.x) < e.w * 0.5 && Math.abs(p.y - c.y) < e.h * 0.6) { m.hit = 1; if (hurt(BASIC * 1.2, c.x)) { P.vx = m.dir * 900; P.vy = -350; RW.fx.shake(5, 0.25); sfx('hit'); } }
      return m.wall || m.t > 3.6; } },
    brow_bash: { c: 'b', run(e, m, dt) { const G = e.v3gm, p = pc(), c = ctr(e);
      if (m.t < 0.85) { G.face = p.x >= c.x ? 1 : -1; G.rear = Math.min(1, m.t / 0.6); e.y -= 70 * dt; return false; }   // rears up (tell)
      if (!m.fl) m.fl = floorY(c.x, c.y);
      if (!m.slam) { G.rear = Math.max(-0.4, G.rear - dt * 8); e.y += 900 * dt; if (e.y + e.h * 0.8 >= m.fl || m.t > 1.4) { m.slam = 1; e.y = Math.min(e.y, m.fl - e.h * 0.8); const mx = mouth(e).x; G.waves.push({ x: mx, y: m.fl, d: -1, t: 0 }, { x: mx, y: m.fl, d: 1, t: 0 }); RW.fx.shake(7, 0.35); sfx('break'); RW.fx.burst && RW.fx.burst(mx, m.fl - 4, GRIT, 26, 220, { life: 0.6 }); } return false; }
      G.rear = Math.min(0, G.rear + dt * 2); return m.t > 2.1; } },
    grinding_charge: { c: 's', run(e, m, dt) { const G = e.v3gm, p = pc(), c = ctr(e), l = lair();
      if (!m.side) { m.side = p.x >= c.x ? -1 : 1; m.y = clamp(p.y, l.y * TS - l.ry * TS * 0.5, l.y * TS + l.ry * TS * 0.6); }
      if (m.t < 1.3) { const q = inLair((l.x + m.side * l.rx) * TS, m.y, 120); dartTo(e, q, 380, dt); G.face = -m.side; G.spin = 1 + m.t * 2; return false; }   // pulls back to one side (tell)
      if (!m.go) { m.go = 1; sfx('roar'); RW.fx.shake(4, 0.3); }
      G.open = 1; G.spin = 4; const q = inLair((l.x - m.side * l.rx) * TS, m.y, 120), done = dartTo(e, q, 820, dt);
      if (!m.hit && Math.abs(p.x - c.x) < e.w * 0.5 && Math.abs(p.y - c.y) < e.h * 0.6) { m.hit = 1; if (hurt(SPECIAL, c.x)) { P.vx = -m.side * 800; P.vy = -300; RW.fx.shake(6, 0.3); } }
      if ((m.gr = (m.gr || 0) - dt) <= 0) { m.gr = 0.05; const mo = mouth(e); RW.fx.burst && RW.fx.burst(mo.x, mo.y, GRIT, 3, 160, { life: 0.5 }); }
      if (done || m.t > 3.6) { G.open = 0; G.spin = 1; return true; } return false; } },
    mill_spin_up: { c: 's', run(e, m, dt) { const G = e.v3gm, p = pc();
      if (m.t < 1.3) { G.spin = 1 + 4 * (m.t / 1.3); G.chg = m.t / 1.3; G.face = p.x >= ctr(e).x ? 1 : -1; if ((m.wh = (m.wh || 0) - dt) <= 0) { m.wh = 0.13 - 0.08 * m.t / 1.3; sfx('mine'); } return false; }
      G.chg = 0; m.n = m.n || 0; if (!m.b) m.b = { t: 0 };   /* each lunge: a short whir again, then the dart */
      m.b.t += dt; const done = bite(e, m.b, dt, { wind: 0.3, sp: 820, time: 0.85, dmg: SPECIAL * 0.8, st: 'dizzy', far: 1 });
      if (done && m.b.t > 1.5) { m.n++; m.b = null; G.open = 0; } return m.n >= 2; } },
    vortex: { c: 'u', run(e, m, dt) { const G = e.v3gm, p = pc(), mo = mouth(e);
      if (m.t < 1.5) { G.swirl = m.t / 1.5; G.spin = 1 + 3 * (m.t / 1.5); { const s0 = ctr(e).x >= p.x ? 1 : -1; m.to = inLair(p.x + s0 * 170, p.y - 10, 90); } dartTo(e, m.to, 300, dt);   /* keeps tracking you through the tell */ G.face = p.x >= ctr(e).x ? 1 : -1; if (!m.say) { m.say = 1; say('The water swirls round Grindmaw\'s mill...'); } return false; }   // tell
      if (!m.go) { m.go = 1; sfx('roar'); }
      G.swirl = 1; G.open = 1; G.spin = 5;
      if (m.t < 7.5 && !G.chew) {
        const dx = mo.x - p.x, dy = mo.y - p.y, d = Math.hypot(dx, dy) || 1, dash = P.v3dashT > 0;   // a dash stalls the pull (dash trinkets)
        if (!dash && d < 900) { const v = RW.v3gmPull || 50, nx = P.x + dx / d * v * dt, ny = P.y + dy / d * v * 0.6 * dt; if (!WD.solid(Math.floor((nx + 6) / TS), Math.floor((P.y + 14) / TS))) P.x = nx; if (!WD.solid(Math.floor((P.x + 6) / TS), Math.floor((ny + 14) / TS))) P.y = ny; }   /* drawn in at about 85% of a rock's swim speed, so swimming hard away escapes */
        if (d < 90) { G.chew = { n: 0, t: 0, tick: 0.2 }; sfx('fang'); say('Chewed! Mash SPACE to break free!'); }
        if ((m.rk = (m.rk || 0) - dt) <= 0) { m.rk = 0.06; const a = rnd(0, 6.283), r = rnd(200, 500); G.debris.push({ x: mo.x + Math.cos(a) * r, y: mo.y + Math.sin(a) * r, t: 0, c: pick(GRIT) }); }
        return false;
      }
      if (G.chew) return false;   // the chewing ends the move when you break free
      G.swirl = Math.max(0, G.swirl - dt); G.open = 0; G.spin = 1; return m.t > 8; } },
    last_gnash: { c: 'u', low: 1, run(e, m, dt) { const G = e.v3gm; G.frenzy = 1; if (!m.say) { m.say = 1; say('Grindmaw gnashes in a frenzy!'); sfx('roar'); }
      m.n = m.n || 0; if (!m.b) m.b = { t: 0 }; m.b.t += dt; const done = bite(e, m.b, dt, { wind: 0.25, sp: 900, time: 0.35, dmg: BASIC * 0.8, st: 'gm_bleed' });
      if (done && m.b.t > 0.6) { m.n++; m.b = null; G.open = 0; } return m.n >= 8; } },
  };
  function choose(e) { const G = e.v3gm, frac = e.hp / e.maxhp; const cat = G.uT >= 75 ? 'u' : G.sT >= 16 ? 's' : 'b';
    if (frac <= 0.15 && !G.gnashed) { G.gnashed = 1; G.uT = 0; return 'last_gnash'; }
    const l = Object.keys(M).filter((k) => M[k].c === cat && !M[k].low && k !== G.last), id = pick(l.length ? l : Object.keys(M).filter((k) => M[k].c === 'b'));
    if (cat === 'u') { G.uT = 0; G.sT = Math.max(0, G.sT - 6); } else if (cat === 's') G.sT = 0; G.last = id; return id; }

  // ---- the first meeting (McKay 2026-11-30): a 12 s cutscene, first time only, can't be skipped. The camera pans slowly to
  // the dark den in the far wall and you can't move; rumbling and gravel; deep in the den the mill whirs with the brow and eye
  // glinting above it, then its head slowly creeps forward; it bursts out and roars, its name big on the screen; the camera
  // follows it as it swims at you, then settles back on you and the fight starts. ----
  const CUT = { on: false, cam: null, t: 0 };
  const caveOf = (l) => (l.cave && l.cave.art ? { x: l.cave.ax + (DEN_G.HX + 10) * DEN_G.P + 40 * SC, y: l.cave.ay + DEN_G.HY * DEN_G.P - 3 * SC, mx: l.cave.ax + (DEN_G.left(DEN_G.HY) + 2) * DEN_G.P, art: 1 } : l.cave && l.cave.blob ? (() => { const S = biteShape(l); return { x: S.bx, y: S.by, mx: l.cave.mx * TS + 8 }; })() : l.cave ? { x: l.cave.x * TS + 8, y: l.cave.y * TS + 8, mx: l.cave.mx * TS + 8 } : { x: (l.x + l.rx - 3) * TS, y: (l.y + l.ry * 0.45) * TS, mx: (l.x + l.rx - 8) * TS });
  const T_PAN = 3, T_MILL = 3.8, T_CREEP = 7, T_BURST = 8.8, T_FOLLOW = 11.2, T_END = 12;
  function intro(e, dt) {
    const G0 = e.v3gm; if (G0.burstReal != null) G0.burstReal += dt; const slow = G0.burstReal != null && G0.burstReal < 1 ? 0.3 : 1; dt *= slow;   // 1 s of slow motion as it bursts out (McKay)
    const G = e.v3gm, l = lair(), cv = caveOf(l), p = pc(), t = (G.intro += dt); CUT.on = true; CUT.t = t; P.invulnT = Math.max(P.invulnT || 0, 0.5);
    if (!CUT.cam) { CUT.cam = { x: p.x, y: p.y }; CUT.hold = { x: P.x, y: P.y }; }
    const home = { x: cv.x, y: cv.y };   // deep in the den, at the vanishing point (it faces out)
    let focus = { x: (cv.mx + cv.x) / 2, y: cv.y };
    if (t < T_BURST) {
      G.face = p.x < cv.x ? -1 : 1; G.tilt = 0; G.open = 0;
      const creep = clamp((t - T_CREEP) / (T_BURST - T_CREEP), 0, 1);
      e.x = home.x - e.w / 2 + G.face * (cv.art ? 14 * DEN_G.P : home.x - (cv.mx - 4 * TS)) * creep; e.y = home.y - e.h / 2; G.depth = cv.art ? 0 : 1 - creep;   /* creeps out of the depth toward the mouth, growing */
      G.eye = clamp((t - 6) / 0.8, 0, 1);   // its eye lights up red in the dark before it comes out
      RW.v3camZoom = 1 + 0.3 * clamp((t - T_PAN * 0.8) / (T_BURST - T_PAN * 0.8), 0, 1);   // the camera slowly pushes in on the cave
      G.reveal = t < T_MILL ? 0 : 0.25 + 0.75 * creep; G.glow = clamp((t - T_MILL) / 1.5, 0, 1); G.spin = 1 + 3 * clamp((t - T_MILL) / 3, 0, 1) + 1.5 * creep;
      if (t >= T_PAN * 0.8) {   // rumbling, gravel falling round the den mouth, the mill whirring up in the dark
        if ((G.rmb = (G.rmb || 0) - dt) <= 0) { G.rmb = 0.12; RW.fx.shake(1 + 0.8 * (t - T_PAN * 0.8), 0.2); RW.fx.burst && RW.fx.burst(cv.mx + rnd(-60, 120), cv.y - rnd(70, 120), GRIT, 3, 50, { life: 0.9 }); }
        if (t > T_MILL && (G.wh = (G.wh || 0) - dt) <= 0) { G.wh = Math.max(0.08, 0.34 - 0.05 * (t - T_MILL)); sfx('mine'); }
      }
    } else {
      G.reveal = null; G.glow = 0; G.depth = 0;
      if (!G.burst0) { G.burst0 = 1; G.burstReal = 0; G.eye = 0; RW.v3camZoom = 1; sfx('roar'); sfx('break'); RW.fx.shake(16, 1.1); CUT.title = t;   // bursts out: the camera snaps back, a big shake, bubbles and rocks blasting out
        if (RW.fx.burst) { for (let i = 0; i < 4; i++) RW.fx.burst(cv.mx - i * 20, cv.y + rnd(-60, 60), GRIT.concat(CORAL), 30, 480, { life: 1.1 }); RW.fx.burst(cv.mx, cv.y, WATER, 60, 360, { life: 1.4, kind: 'glow', add: true }); } }
      G.open = t < T_BURST + 1.6 ? 1 : 0; G.spin = t < T_BURST + 1.6 ? 4 : 1.5;
      if (t < T_BURST + 1.5) dartTo(e, inLair(cv.mx - 300, cv.y - 30, 80), 620, dt);
      else { const s0 = ctr(e).x >= p.x ? 1 : -1; dartTo(e, inLair(p.x + s0 * 280, p.y - 20, 80), 300, dt); }
      focus = t < T_FOLLOW ? ctr(e) : p;
    }
    const rate = t < T_PAN ? 1.1 : t >= T_FOLLOW ? 3 : 2.5;
    CUT.cam.x = RW.lerp(CUT.cam.x, focus.x, Math.min(1, dt * rate)); CUT.cam.y = RW.lerp(CUT.cam.y, focus.y, Math.min(1, dt * rate));
    if (t >= T_END || P.dead) { RW.v3camZoom = 1; G.intro = -1; G.reveal = null; G.glow = 0; G.open = 0; G.spin = 1; G.gap = 1.5; CUT.on = false; CUT.cam = null; if (P.flags) P.flags.v3introGM = 1; }
  }
  // ---- leaving the lair (McKay): it follows you about 20 blocks past the lair edge, then swims back into its den and heals to
  // full; it waits there in the dark until you come back in, then bursts out again (no cutscene) ----
  const lairQ = (x, y) => { const l = lair(); if (!l) return 0; return Math.hypot((x / TS - l.x) / l.rx, (y / TS - l.y) / l.ry); };
  function leash(e, dt) {
    const G = e.v3gm, l = lair(), p = pc(); if (!l) return false;
    const pq = lairQ(p.x, p.y), lim = 1 + 20 / l.rx;   // 20 blocks past the edge (along the long axis)
    if (G.den) {   // waiting in the den
      const cv = caveOf(l); dartTo(e, { x: cv.x, y: cv.y }, 300, dt); G.face = -1; G.reveal = 0.4; G.depth = cv.art ? 0 : Math.min(1, (G.depth || 0) + dt * 2); G.spin = 1.5; G.open = 0; e.v3immune = true;
      if (Math.hypot(p.x - cv.mx, p.y - cv.y) < 15 * TS && !P.dead) { G.den = false; G.reveal = null; G.emerge = 1; G.gap = 1.2; sfx('roar'); RW.fx.shake(6, 0.4); }
      return true;
    }
    if (G.homing) { const cv = caveOf(l), q = { x: cv.x, y: cv.y }; G.depth = cv.art ? 0 : clamp(1 - (Math.hypot(ctr(e).x - q.x, ctr(e).y - q.y) - 0) / 260, 0, 1); G.mv = null; G.open = 0; G.spin = 1; e.v3immune = true; if (dartTo(e, q, 420, dt) || Math.hypot(ctr(e).x - q.x, ctr(e).y - q.y) < 30) { G.homing = false; G.den = true; e.hp = e.maxhp; G.stagN = 0; G.angry = 0; G.gnashed = 0; G.frenzy = 0; G.uT = 25; G.sT = 6; } return true; }
    if (pq <= 1) { G.outT = 0; return false; }
    // you're outside: it follows you out, up to about 20 blocks past the edge
    G.outT = (G.outT || 0) + dt; G.mv = null; G.open = 0; G.chg = 0; G.swirl = 0; G.rear = 0;
    if (pq > lim + 0.05 || G.outT > 8 || P.dead) { G.homing = true; return true; }
    const c = ctr(e), cx = l.x * TS + 8, cy = l.y * TS + 8; let tx = p.x, ty = p.y; const q = Math.hypot((tx - cx) / (l.rx * TS * lim), (ty - cy) / (l.ry * TS * lim)); if (q > 1) { tx = cx + (tx - cx) / q; ty = cy + (ty - cy) / q; }
    dartTo(e, { x: tx, y: ty }, 260, dt); void c; return true;
  }
  // the game's own boss banner would show at the start; the cutscene shows the name big when it bursts out instead
  if (U.banner) { const bB = U.banner; U.banner = function (name) { if (name === 'Grindmaw' && P.flags && !P.flags.v3introGM) return; return bB.apply(this, arguments); }; }
  // you can't move during it
  if (P.update) { const bU0 = P.update; P.update = function (dt) { if (CUT.on && CUT.hold) { P.x = CUT.hold.x; P.y = CUT.hold.y; P.vx = 0; P.vy = 0; return; } return bU0.apply(this, arguments); }; }
  // the camera: the game eases it toward you each frame, then calls audio.tick; this puts it on the cutscene's focus instead
  if (RW.audio && RW.audio.tick) { const bT = RW.audio.tick; RW.audio.tick = function () { if (CUT.on && CUT.cam && RW.view && RW.cam) { RW.cam.x = CUT.cam.x - RW.view.w / 2; RW.cam.y = CUT.cam.y - RW.view.h / 2; } return bT.apply(this, arguments); }; }
  // the Field Guide picture (McKay): the approved art, mill open
  { const D = RW.art && RW.art.drawers; if (D) { D['v3rb_' + GM] = () => [BA.grindmaw(3, { open: 1 })]; if (RW.art._spCache) delete RW.art._spCache[GM]; } }

  // ---- the brain ----
  function ai(e, dt) {
    const G = e.v3gm || (e.v3gm = { waves: [], debris: [], uT: 25, sT: 6, gap: 2.5, mv: null, angry: 0, stagN: 0, face: 1, spin: 1, rear: 0, swirl: 0, chew: null });
    if (!G.init) { G.init = 1; e.customDraw = true; e.v3own = true; const fighters = 1 + ((RW.net && RW.net.peers && RW.net.peers.size) || 0); e.hp = e.maxhp = Math.round(HP * (1 + 0.35 * (fighters - 1))); e.w = 220; e.h = 80; }
    if (G.intro == null) G.intro = P.flags && !P.flags.v3introGM && lair() ? 0 : -1;
    if (G.intro >= 0) { e.v3immune = true; intro(e, dt); return; }
    if (!G.chew && leash(e, dt)) { G.pc = null; return; }
    if (G.depth > 0) G.depth = Math.max(0, G.depth - dt * 2);   // growing back to full size as it comes out
    const p = pc(), c = ctr(e), frac = e.hp / e.maxhp; e.t = (e.t || 0) + dt; e.v3immune = false; G.uT += dt; G.sT += dt;
    // swim tilt from its velocity (head up/down along its path), and rearing for Brow Bash
    if (G.pc) { const vx = (c.x - G.pc.x) / Math.max(dt, 1e-3), vy = (c.y - G.pc.y) / Math.max(dt, 1e-3), want = clamp(Math.atan2(vy, Math.abs(vx) + 80) * 0.7, -0.45, 0.45) - (G.rear || 0) * 0.6; G.tilt = RW.lerp(G.tilt || 0, want, Math.min(1, dt * 6)); G.speed = Math.hypot(vx, vy); } G.pc = { x: c.x, y: c.y };
    // shockwaves along the floor (Brow Bash) and debris drawn into the mill (Vortex)
    for (let i = G.waves.length - 1; i >= 0; i--) { const w = G.waves[i]; w.t += dt; w.x += w.d * 400 * dt; if (!w.hit && Math.abs(p.x - w.x) < 34 && p.y > w.y - WAVEH - 16 && p.y < w.y + 10) { w.hit = 1; if (hurt(BASIC, w.x)) P.vy = -320; } if (w.t > WAVET || WD.solid(Math.floor(w.x / TS), Math.floor((w.y - 8) / TS))) G.waves.splice(i, 1); }
    { const mo = mouth(e); for (let i = G.debris.length - 1; i >= 0; i--) { const d = G.debris[i]; d.t += dt; const dx = mo.x - d.x, dy = mo.y - d.y, L = Math.hypot(dx, dy) || 1, sp = 260 + 500 * d.t; d.x += (dx / L * sp - dy / L * 120) * dt; d.y += (dy / L * sp + dx / L * 120) * dt; if (L < 20 || d.t > 2) G.debris.splice(i, 1); } }
    // chewed: you are held in the mill until you mash Space 20 times, then spat out Dizzy
    if (G.chew) { const ch = G.chew, mo = mouth(e); ch.t += dt; G.open = 1; G.spin = 5; P.x = mo.x - 6; P.y = mo.y - 14; P.vx = 0; P.vy = 0;
      if ((ch.tick -= dt) <= 0) { ch.tick = 0.6; hurt(BASIC * 0.35, mo.x); RW.fx.burst && RW.fx.burst(mo.x, mo.y, CORAL, 5, 120, { life: 0.3 }); }
      if (ch.n >= MASH || ch.t > 12 || P.dead) { G.chew = null; if (!P.dead) { P.vx = G.face * 700; P.vy = -360; give('dizzy'); say('Spat out! You\'re dizzy.'); RW.fx.text && RW.fx.text(P.x + 6, P.y - 20, 'Free!', '#ffffff'); } if (G.mv && G.mv.id === 'vortex') G.mv.t = 7.5; G.open = 0; }
      return; }
    if (G.stagN < 3 && frac <= [0.7, 0.4, 0.1][G.stagN]) { G.stagN++; G.angry++; G.stag = 1.1; G.mv = null; G.open = 0; G.swirl = 0; G.rear = 0; G.spin = 1; G.chg = 0; RW.fx.shake(6, 0.4); say('Grindmaw reels... and comes back angrier.'); }
    if (G.stag > 0) { G.stag -= dt; G.spin = 0.3; return; }
    const k = (1 + 0.4 * (1 - frac)) * (1 + 0.12 * G.angry);
    if (G.mv) { G.mv.t += dt * k; let done = false; try { done = !M[G.mv.id] || M[G.mv.id].run(e, G.mv, dt * k); } catch (err) { done = true; if (window.console) console.warn('gm move', G.mv.id, err); } if (done) { G.mv = null; G.open = 0; G.spin = 1; G.rear = 0; G.chg = 0; G.swirl = 0; G.gap = 4.5 / k; } }
    else {
      // between moves: darts round you like a shark: a fast pass to a point beside you, a glide, then the next pass
      G.passT = (G.passT || 0) - dt;
      if (G.passT <= 0 || !G.to) { const side = Math.random() < 0.5 ? -1 : 1, r = rnd(200, 330); G.to = inLair(p.x + side * r, p.y + rnd(-120, 90), 110); G.passT = rnd(1.1, 1.8); G.burst = 0.5; }
      const sp = (G.burst > 0 ? 520 : 150) * k; G.burst -= dt; dartTo(e, G.to, sp, dt);
      if ((G.gap -= dt) <= 0 && !P.dead) { G.mv = { id: choose(e), t: 0 }; }
    }
    const q2 = inLair(ctr(e).x, ctr(e).y, 60); e.x = q2.x - e.w / 2; e.y = q2.y - e.h / 2;
    if (!P.dead && !G.chew && Math.abs(p.x - ctr(e).x) < e.w * 0.42 && Math.abs(p.y - ctr(e).y) < e.h * 0.45 && (G.ccd = (G.ccd || 0) - dt) <= 0) { G.ccd = 0.8; hurt(CONTACT, ctr(e).x); }
  }
  window.addEventListener('keydown', (ev) => { if (ev.code !== 'Space' || ev.repeat) return; const e = E.enemies.find((q) => q.sp === GM && !q.dead && q.v3gm && q.v3gm.chew); if (e) { e.v3gm.chew.n++; sfx('punch'); } });
  // Dizzy: your controls wobble (like Dazed)
  if (P.update) { const bU = P.update; let wob = 0; P.update = function (dt) { const r = bU.apply(this, arguments); if (has('dizzy') && !P.dead) { if ((wob -= dt) <= 0) { wob = 0.45; P.vx = -P.vx * 0.8 + rnd(-140, 140); } } return r; }; }
  const bD = E.damage;
  E.damage = function (e) { const r = bD.apply(this, arguments); if (e && e.sp === GM) { const c = ctr(e); RW.fx.burst && RW.fx.burst(c.x + rnd(-40, 40), c.y + rnd(-15, 15), GRIT, 5, 100, { life: 0.35 }); } return r; };
  const baseB = E.behaviors.v3rb;
  E.behaviors.v3rb = function (e, dt) { if (e.sp === GM) { ai(e, dt); return; } return baseB.apply(this, arguments); };

  // ---- drawing ----
  // in the dark den only what its own glow lights shows: the mill and the brow/eye above it first, then (k up to 1) its head
  const LIT = document.createElement('canvas'), lg = LIT.getContext('2d');
  function lit(img, k) { if (LIT.width !== img.width || LIT.height !== img.height) { LIT.width = img.width; LIT.height = img.height; } lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, LIT.width, LIT.height); lg.drawImage(img, 0, 0);
    lg.globalCompositeOperation = 'destination-in'; const r0 = 8 + 50 * k, gr = lg.createRadialGradient(108, 38, r0 * 0.35, 108, 38, r0); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');   /* unlit parts vanish into the dark */ lg.fillStyle = gr; lg.fillRect(0, 0, LIT.width, LIT.height); lg.globalCompositeOperation = 'source-over'; return LIT; }
  function draw(g, e, ox, oy, time) {
    const G = e.v3gm; if (!G) return; const c = ctr(e);
    G.ph = (G.ph || 0) + Math.min(0.05, Math.max(0, time - (G.lt || time))) * (4 + 3 * (G.spin || 1) + (G.speed || 0) / 60); G.lt = time;   // the mill (and tail) turns faster as it whirs
    const f = Math.floor(G.ph) % 12, look = G.frenzy ? (G.open ? 'fo' : 'f') : G.open ? 'o' : G.chg > 0.3 ? 'c' : 'n', img = frame(look, f);
    g.save(); g.imageSmoothingEnabled = false;
    // the Vortex: water swirling into the mill (the tell, then the pull)
    if (G.swirl > 0) { const mo = mouth(e); g.globalAlpha = 0.55 * G.swirl; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283 + time * 3, r = 40 + ((i * 37 + time * 260) % 360); g.fillStyle = WATER[i % 3]; g.fillRect(Math.round(mo.x + Math.cos(a + r / 90) * r + ox), Math.round(mo.y + Math.sin(a + r / 90) * r * 0.8 + oy), 3, 3); } g.globalAlpha = 1; }
    G.debris.forEach((d) => { g.fillStyle = d.c; g.fillRect(Math.round(d.x + ox - 2), Math.round(d.y + oy - 2), 5, 5); });
    G.waves.forEach((w) => { const h = WAVEH * (1 - 0.6 * w.t / WAVET); g.fillStyle = GRIT[1]; g.fillRect(Math.round(w.x - 10 + ox), Math.round(w.y - h + oy), 20, Math.round(h)); g.fillStyle = GRIT[0]; g.fillRect(Math.round(w.x - 16 + ox), Math.round(w.y - 6 + oy), 32, 6); });
    if (G.eye > 0 && G.reveal != null) { const a = G.tilt || 0, f2 = G.face || 1, ex = c.x + f2 * 26 * SC, ey = c.y - 7 * SC, pul = 0.8 + 0.2 * Math.sin(time * 6); g.globalAlpha = G.eye * pul; g.fillStyle = '#ff3a3a'; g.fillRect(Math.round(ex + ox - 4), Math.round(ey + oy - 1), 8, 3); g.globalAlpha = 0.35 * G.eye * pul; g.fillRect(Math.round(ex + ox - 9), Math.round(ey + oy - 4), 18, 9); g.globalAlpha = 1; RW.fx.light(ex, ey, 0.9 * G.eye, 0.12 * G.eye, 0.1 * G.eye); void a; }
    if (G.glow > 0 && G.reveal != null) { const mo = mouth(e), pul = 0.75 + 0.25 * Math.sin(time * 9), r = (10 + 18 * G.glow) * pul; [[r * 1.9, 0.12], [r * 1.3, 0.25], [r, 0.5], [r * 0.5, 0.8]].forEach(([rr, a], i) => { g.globalAlpha = a * G.glow; g.fillStyle = i === 3 ? CORAL[2] : CORAL[i % 2]; g.beginPath(); g.arc(Math.round(mo.x + ox), Math.round(mo.y + oy), rr, 0, 6.283); g.fill(); }); g.globalAlpha = 1; RW.fx.light(mo.x, mo.y, 0.9 * G.glow, 0.45 * G.glow, 0.3 * G.glow); }
    const pic = img && G.reveal != null ? lit(img, G.reveal) : img, dz = G.depth || 0, l0 = lair();
    if (l0 && l0.cave && l0.cave.art && c.x + e.w / 2 > l0.cave.ax + DEN_G.left(DEN_G.HY) * DEN_G.P) { const c0 = l0.cave, hx = c0.ax + DEN_G.HX * DEN_G.P + ox, hy = c0.ay + DEN_G.HY * DEN_G.P + oy; g.beginPath(); g.rect(c0.ax + DEN_G.left(DEN_G.HY) * DEN_G.P + ox - 4000, hy - 4000, 4000, 8000); g.ellipse(hx, hy, DEN_G.HRX * DEN_G.P, DEN_G.HRY * DEN_G.P, 0, 0, 6.283); g.clip(); } else if (dz > 0.02 && l0 && l0.cave && l0.cave.blob) { const S = biteShape(l0); g.beginPath(); g.rect(S.cx + ox - 4000, S.cy + oy - 4000, 4000, 8000); for (let i = 0; i <= 48; i++) { const th = -Math.PI + i / 48 * 2 * Math.PI, rr = S.rad(th) * 0.97; if (i === 0) g.moveTo(S.cx + Math.cos(th) * rr + ox, S.cy + Math.sin(th) * rr + oy); else g.lineTo(S.cx + Math.cos(th) * rr + ox, S.cy + Math.sin(th) * rr + oy); } g.clip(); } else if (dz > 0.02 && l0 && l0.cave && l0.cave.painted) { const hx = l0.cave.mx * TS + ox, hy = (l0.cave.y - 7.5) * TS + oy; g.beginPath(); g.rect(hx - 4000, hy - 4000, 4000, 8000 + 15 * TS); g.rect(hx, hy - 5 * TS, (l0.cave.deep || 15) * TS, 25 * TS); g.clip(); }   // inside the hole, or out in the lair
    if (pic && !(G.reveal === 0)) { const w = pic.width * SC, h = pic.height * SC; g.translate(Math.round(c.x + ox), Math.round(c.y + oy)); if (G.face < 0) g.scale(-1, 1); if (dz > 0) g.scale(1 - 0.35 * dz, 1 - 0.35 * dz); g.rotate(G.tilt || 0); g.drawImage(pic, -Math.round(w / 2), -Math.round(h / 2), Math.round(w), Math.round(h));
      if (e.hitT > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; g.drawImage(img, -Math.round(w / 2), -Math.round(h / 2), Math.round(w), Math.round(h)); } }
    g.restore();
    RW.fx.light(c.x, c.y, 0.2, 0.35, 0.3);
    // McKay: a faint glow of its own in the dark deep layers: the mill and the red eye light it up a little
    if (G.reveal == null) { const mo = mouth(e), ex = c.x + (G.face || 1) * 26 * SC, ey = c.y - 7 * SC; RW.fx.light(mo.x, mo.y, 0.55, 0.28, 0.2); RW.fx.light(ex, ey, 0.4, 0.08, 0.06); g.save(); g.globalAlpha = 0.8; g.fillStyle = '#ff3a3a'; g.fillRect(Math.round(ex + ox - 3), Math.round(ey + oy - 1), 6, 2); g.restore(); }
    const bar = document.getElementById('v3rbbar'); if (bar) { const fl = bar.querySelector('.f'); if (fl && fl.parentElement) fl.parentElement.style.display = 'none'; }
  }
  const bWater = WD.drawWater;
  // the den (McKay): a cave entrance in the lair's far wall that looks 3D: inside it gets darker in steps going back (black at
  // the back), its inner walls are shaded darker in the same steps, a pale cave-water-blue rim lights the opening, a brow of
  // rock overhangs the mouth (real blocks, v3s22), a shadow falls on the floor in front; broken teeth and bones at the
  // entrance and grind marks on the rock round the mouth. The whole far wall of the lair gets the same depth: each rock face
  // toward the lair water has a lit edge and a darker band behind it. Worked out once per world from the blocks.
  let DEN = null;
  function denOf(l) {
    if (DEN && DEN.l === l) return DEN; if (l.cave.painted) PD = null; const c = l.cave, cells = [], inner = [], rim = [], teeth = [], marks = [], shadow = [], wall = [];
    const wet = (x, y) => !WD.solid(x, y) && WD.isWaterAt(x * TS + 8, y * TS + 8), x1 = c.x + 9, q = (x, y) => Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry);
    const STEP = (k) => Math.min(4, Math.floor(k * 5)) / 4;   // 5 stepped shades
    const isDen = {}; for (let y = c.y - 8; y <= c.y + 8; y++) for (let x = c.mx - 1; x <= x1; x++) if (wet(x, y) && (q(x, y) > 0.97 || x >= c.mx + 3)) { const k = STEP(clamp((x - c.mx) / (x1 - c.mx), 0, 1)); cells.push([x, y, k]); isDen[x + ',' + y] = k; }
    for (let y = c.y - 9; y <= c.y + 9; y++) for (let x = c.mx - 5; x <= x1 + 1; x++) { if (!WD.solid(x, y)) continue; const n = [[1, 0, 'l'], [-1, 0, 'r'], [0, 1, 't'], [0, -1, 'b']].filter(([dx, dy]) => isDen[(x + dx) + ',' + (y + dy)] != null);
      if (!n.length) continue; const k = Math.max(...n.map(([dx, dy]) => isDen[(x + dx) + ',' + (y + dy)])); if (x > c.mx + 1) inner.push([x, y, k]); else rim.push([x, y, n.map((v) => v[2])]); }
    for (let x = c.mx - 12; x <= c.mx + 1; x++) for (let y = c.y; y <= c.y + 12; y++) if (wet(x, y) && WD.solid(x, y + 1)) { shadow.push([x, y + 1, 1 - (c.mx + 1 - x) / 13]); break; }
    let h = 7; const r = (n) => { h = (h * 9301 + 49297) % 233280; return h / 233280 * n; };
    for (let x = c.mx - 6; x <= c.mx + 9; x++) for (let y = c.y; y <= c.y + 10; y++) if (wet(x, y) && WD.solid(x, y + 1)) { for (let k = 0; k < 2; k++) if (r(1) < 0.7) teeth.push([x * TS + r(14), (y + 1) * TS, 5 + r(7), r(1) < 0.25, r(1) < 0.5 ? 1 : -1]); break; }
    for (let y = c.y - 10; y <= c.y + 10; y++) for (let x = c.mx - 4; x <= c.mx + 8; x++) if (WD.solid(x, y) && (wet(x - 1, y) || wet(x + 1, y) || wet(x, y - 1) || wet(x, y + 1)) && r(1) < 0.45) marks.push([x * TS + 2 + r(4), y * TS + 2 + r(5)]);
    // the lair's far wall: rock faces toward the lair water in its far half
    for (let y = l.y - l.ry - 2; y <= l.y + l.ry + 2; y++) for (let x = Math.round(l.x + l.rx * 0.45); x <= l.x + l.rx + 3; x++) { if (!WD.solid(x, y) || isDen[(x - 1) + ',' + y] != null) continue; const f = []; if (wet(x - 1, y) && q(x - 1, y) <= 1.02) f.push('l'); if (wet(x, y - 1) && q(x, y - 1) <= 1.02) f.push('t'); if (wet(x, y + 1) && q(x, y + 1) <= 1.02) f.push('b'); if (f.length) wall.push([x, y, f]); }
    DEN = { l, cells, inner, rim, teeth, marks, shadow, wall }; return DEN;
  }
  function drawDen(g, ox, oy) { const l = lair(); if (!l || !l.cave) return; if (l.cave.painted) return paintedDen(g, l, ox, oy); const D = denOf(l), c = l.cave;
    if ((l.x + l.rx + 16) * TS + ox < -50 || (l.x) * TS + ox > 8000) return;
    g.save();
    // the far wall's depth: a lit edge on each face toward the water and a darker band just behind it
    D.wall.forEach(([x, y, f]) => { const X = x * TS + ox, Y = y * TS + oy; f.forEach((s2) => {
      if (s2 === 'l') { g.fillStyle = 'rgba(150,200,225,0.28)'; g.fillRect(X, Y, 2, TS); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(X + 2, Y, 4, TS); }
      if (s2 === 't') { g.fillStyle = 'rgba(150,200,225,0.32)'; g.fillRect(X, Y, TS, 2); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(X, Y + 2, TS, 4); }
      if (s2 === 'b') { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(X, Y + TS - 4, TS, 4); } }); });
    // the shadow it casts on the floor in front of the mouth
    D.shadow.forEach(([x, y, k]) => { g.fillStyle = 'rgba(0,0,0,' + (0.5 * k).toFixed(2) + ')'; g.fillRect(x * TS + ox, y * TS - 6 + oy, TS, 10); });
    // inside: darker in steps going back; inner walls in the same steps
    D.cells.forEach(([x, y, k]) => { g.fillStyle = 'rgba(1,3,5,' + (0.45 + 0.53 * k).toFixed(2) + ')'; g.fillRect(x * TS + ox, y * TS + oy, TS, TS); });
    D.inner.forEach(([x, y, k]) => { g.fillStyle = 'rgba(1,2,4,' + (0.35 + 0.6 * k).toFixed(2) + ')'; g.fillRect(x * TS + ox, y * TS + oy, TS, TS); });
    // the lit rim round the opening (pale cave-water blue), on the faces toward the hole
    D.rim.forEach(([x, y, f]) => { const X = x * TS + ox, Y = y * TS + oy; g.fillStyle = 'rgba(170,215,235,0.55)';
      f.forEach((s2) => { if (s2 === 'l') g.fillRect(X + TS - 3, Y, 3, TS); if (s2 === 'r') g.fillRect(X, Y, 3, TS); if (s2 === 't') g.fillRect(X, Y + TS - 3, TS, 3); if (s2 === 'b') g.fillRect(X, Y, TS, 3); }); });
    g.strokeStyle = 'rgba(20,14,16,0.7)'; g.lineWidth = 1; D.marks.forEach(([x, y]) => { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(Math.round(x + i * 3 + ox) + 0.5, Math.round(y + oy) + 0.5); g.lineTo(Math.round(x + i * 3 + 5 + ox) + 0.5, Math.round(y + 9 + oy) + 0.5); g.stroke(); } });
    D.teeth.forEach(([x, y, L, bone, s]) => { const X = Math.round(x + ox), Y = Math.round(y + oy); if (bone) { g.fillStyle = '#d8cfc0'; g.fillRect(X - 6, Y - 2, 12, 2); g.fillRect(X - 7, Y - 4, 3, 4); g.fillRect(X + 5, Y - 4, 3, 4); return; }
      g.fillStyle = '#2a1c18'; g.beginPath(); g.moveTo(X - 3, Y); g.lineTo(X + 3, Y); g.lineTo(X + s * 2, Y - L - 1); g.closePath(); g.fill(); g.fillStyle = '#c8b09a'; g.beginPath(); g.moveTo(X - 2, Y); g.lineTo(X + 2, Y); g.lineTo(X + s * 2, Y - L); g.closePath(); g.fill(); });
    g.restore(); }
  // the painted cave (McKay): on the solid rock face, about 15 blocks across and the same height all the way, stepped frames
  // shrinking toward a black vanishing point so it looks like it goes back behind the blocks. A pale blue lit rim, teeth and
  // bones on the bottom lip, grind marks round it, a shadow below. The far wall of the lair still gets its lit edges.
  let PD = null;
  function paintedDen(g, l, ox, oy) {
    if (l.cave.art) return artDen(g, l, ox, oy);
    if (l.cave.blob) return blobDen(g, l, ox, oy);
    if (l.cave.side) return sideDen(g, l, ox, oy);
    const c = l.cave, DP = c.deep || 15, X0 = c.mx * TS, Y0 = (c.y - 7.5) * TS, Wd = DP * TS, Ht = 15 * TS, VX = X0 + (DP - 2) * TS, VY = c.y * TS + 8;   /* McKay: deeper in, the tunnel bends away from the chamber, 30 blocks back */
    if (X0 + Wd + ox < -50 || X0 + ox > 8000) return;
    if (!PD || PD.l !== l) { let h = 11; const r = (n) => { h = (h * 9301 + 49297) % 233280; return h / 233280 * n; }; const teeth = [], marks = [], jag = [];
      for (let i = 0; i < 10; i++) teeth.push([X0 + 6 + r(7.5 * TS), 5 + r(8), r(1) < 0.3, r(1) < 0.5 ? 1 : -1]); const coral = []; for (let i = 0; i < 6; i++) coral.push([1 + Math.floor(r(9)), r(1) < 0.5, 0.2 + r(0.6), 6 + r(8)]);
      for (let i = 0; i < 9; i++) marks.push([X0 - 6 + r(Wd + 12), r(1) < 0.5 ? Y0 - 20 + r(14) : Y0 + Ht + 4 + r(14)]);
      for (let k = 0; k <= 6; k++) jag.push([r(6) - 3, r(6) - 3, r(6) - 3, r(6) - 3]);
      const wall = denOf(l).wall; PD = { l, teeth, marks, jag, wall, coral }; }
    g.save();
    PD.wall.forEach(([x, y, f]) => { if (Math.abs(y - c.y) <= 8 && x >= c.mx - 3 && x <= c.mx + DP) return; const X = x * TS + ox, Y = y * TS + oy; f.forEach((s2) => { if (s2 === 'l') { g.fillStyle = 'rgba(150,200,225,0.28)'; g.fillRect(X, Y, 2, TS); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(X + 2, Y, 4, TS); } if (s2 === 't') { g.fillStyle = 'rgba(150,200,225,0.32)'; g.fillRect(X, Y, TS, 2); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(X, Y + 2, TS, 4); } if (s2 === 'b') { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(X, Y + TS - 4, TS, 4); } }); });
    // stepped rings going back: blocky arches, each smaller and darker toward the vanishing point, lit along their upper edge
    const N = 14, OX = X0 + 7.5 * TS, OY = Y0 + Ht / 2, ORX = 7.5 * TS, ORY = Ht / 2;
    for (let k = 0; k <= N; k++) { const t = k / N, e2 = Math.pow(t, 0.75); if (1 - 0.88 * e2 < 0.45) { /* McKay: no skinny far end; the tunnel ends here in black */ break; } const cx = OX + (VX - OX) * Math.pow(t, 1.3), cy = OY + (VY - OY) * e2, rx = ORX * (1 - 0.88 * e2), ry = ORY * (1 - 0.86 * e2), jg = PD.jag[Math.min(6, k)], last = 1 - 0.88 * Math.pow((k + 1) / N, 0.75) < 0.45;
      const fk = last ? 0 : Math.pow(1 - t, 1.6), col = `rgb(${Math.round(3 + 17 * fk)},${Math.round(5 + 38 * fk)},${Math.round(8 + 70 * fk)})`, hi = k === 0 ? 'rgba(0,0,0,0)' : `rgba(150,200,225,${(0.2 * (1 - t)).toFixed(2)})`;   /* lair water blue at the mouth, black at the back */
      for (let yy = cy - ry; yy < cy + ry; yy += 4) { const v = Math.abs((yy + 2 - cy) / ry), top = yy + 2 < cy, hw = rx * Math.pow(Math.max(0, 1 - Math.pow(v, top ? 2 : 6)), top ? 0.5 : 1 / 6) + (top ? 0 : jg[0] * 0.5);   // a rounded arch on top, square at the bottom
        if (hw < 2) continue; const xa = Math.round((cx - hw) / 4) * 4, xb = Math.round((cx + hw) / 4) * 4, Y = Math.round(yy / 4) * 4; g.fillStyle = col; g.fillRect(xa + ox, Y + oy, xb - xa, 4);
        if (top && k < N) { g.fillStyle = hi; g.fillRect(xa + ox, Y + oy, 4, 4); g.fillRect(xb - 4 + ox, Y + oy, 4, 4); } }
      if (k < N) { const Yt = Math.round((cy - ry) / 4) * 4; g.fillStyle = hi; g.fillRect(Math.round((cx - rx * 0.4) / 4) * 4 + ox, Yt + oy, Math.round(rx * 0.8 / 4) * 4, 3); } }
    // the lit rim round the opening (pale cave-water blue) and the hole's outline
    // hide the edge line where the lair water meets the painted mouth (the water runs straight in)
    { const t0 = 'rgb(20,43,78)'; g.fillStyle = t0; for (let yy = OY - ORY; yy < OY + ORY; yy += 4) { const v = Math.abs((yy + 2 - OY) / ORY), top = yy + 2 < OY, hw = ORX * Math.pow(Math.max(0, 1 - Math.pow(v, top ? 2 : 6)), top ? 0.5 : 1 / 6); if (hw < 2) continue; const xa = Math.round((OX - hw) / 4) * 4, Y = Math.round(yy / 4) * 4; g.fillRect(xa - 8 + ox, Y + oy, 12, 4); } }
    // coral bits and bumps on the inner walls, glowing faintly (McKay: a few)
    PD.coral.forEach(([k, up, f, sz]) => { const t = k / N, e2 = Math.pow(t, 0.75), cx = OX + (VX - OX) * Math.pow(t, 1.3), cy = OY + (VY - OY) * e2, rx = ORX * (1 - 0.88 * e2), ry = ORY * (1 - 0.86 * e2), x = Math.round((cx + (f - 0.5) * rx) / 4) * 4, y = Math.round((cy + (up ? -1 : 1) * ry * 0.92) / 4) * 4, a = 0.85 - 0.6 * t, z = Math.max(4, Math.round(sz * (1 - 0.6 * t) / 4) * 4);
      g.fillStyle = `rgba(232,106,90,${a.toFixed(2)})`; g.fillRect(x + ox, y - (up ? 0 : z) + oy, z, z); g.fillStyle = `rgba(255,154,122,${(a * 0.8).toFixed(2)})`; g.fillRect(x + 4 + ox, y - (up ? -z : 2 * z) + oy, Math.max(4, z - 4), 4); RW.fx.light(x + z / 2, y, 0.18 * a, 0.08 * a, 0.05 * a); });
    g.strokeStyle = 'rgba(20,14,16,0.7)'; g.lineWidth = 1; PD.marks.forEach(([x, y]) => { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(Math.round(x + i * 3 + ox) + 0.5, Math.round(y + oy) + 0.5); g.lineTo(Math.round(x + i * 3 + 5 + ox) + 0.5, Math.round(y + 9 + oy) + 0.5); g.stroke(); } });
    // teeth and bones on the bottom lip
    const ly = Y0 + Ht; PD.teeth.forEach(([x, L, bone, s2]) => { const X = Math.round(x + ox), Y = Math.round(ly + oy); if (bone) { g.fillStyle = '#d8cfc0'; g.fillRect(X - 6, Y - 2, 12, 2); g.fillRect(X - 7, Y - 4, 3, 4); g.fillRect(X + 5, Y - 4, 3, 4); return; }
      g.fillStyle = '#2a1c18'; g.beginPath(); g.moveTo(X - 3, Y); g.lineTo(X + 3, Y); g.lineTo(X + s2 * 2, Y - L - 1); g.closePath(); g.fill(); g.fillStyle = '#c8b09a'; g.beginPath(); g.moveTo(X - 2, Y); g.lineTo(X + 2, Y); g.lineTo(X + s2 * 2, Y - L); g.closePath(); g.fill(); });
    g.restore();
  }
  // the side-on version (McKay: not so 3D, like a sideways cave, not getting deep so fast): about 30 blocks going right, nearly the
  // same height all the way, rough bumpy floor and ceiling, the lair water blue at the mouth fading to black at the back
  function sideDen(g, l, ox, oy) {
    const c = l.cave, DP = c.deep || 30, X0 = c.mx * TS, CY = c.y * TS + 8, HH = 7.5 * TS, Wd = DP * TS, RK = ['#1a2026', '#2e3840', '#3e4a52', '#56646a', '#748085'];
    if (!PD || PD.l !== l) { let h = 13; const r = (n) => { h = (h * 9301 + 49297) % 233280; return h / 233280 * n; }; const teeth = [], coral = [], bt = [], bb = [], stones = [], bones = [];
      const n = DP * 4 + 1; let jt = 0, jb = 0;
      for (let i = 0; i < n; i++) { const t = i / (n - 1), flare = (1 - Math.min(1, t / 0.18)) * 1.6 * TS;   // the mouth flares wider at the entrance
        if (i % 4 === 0) { jt = Math.round((r(12) - 6) / 4) * 4; jb = Math.round((r(12) - 6) / 4) * 4; }   // chunky steps
        const wt = 3 * TS * (0.6 * Math.sin(i * 0.05 + 1.3) + 0.4 * Math.sin(i * 0.13 + 0.4)), wb = 3 * TS * (0.6 * Math.sin(i * 0.045 + 3.1) + 0.4 * Math.sin(i * 0.12 + 2.2));   // big slow waves, about 3 blocks
        bt.push(Math.round((wt * 0.5 - flare + jt) / 4) * 4); bb.push(Math.round((wb * 0.5 + flare + jb) / 4) * 4); }
      for (let i = 0; i < 10; i++) teeth.push([X0 + 4 + r(6 * TS), 5 + r(8), r(1) < 0.3, r(1) < 0.5 ? 1 : -1]);
      for (let i = 0; i < 6; i++) coral.push([X0 + (3 + r(DP - 8)) * TS, r(1) < 0.5, 6 + r(8)]);
      // chunky stones lining the top and bottom edges near the mouth, some with coral on them
      for (const up of [1, 0]) { let x = X0 + r(6); while (x < X0 + Wd * 0.55) { const w = 12 + Math.round(r(10) / 4) * 4, hgt = 10 + Math.round(r(8) / 2) * 2; stones.push([x, up, w, hgt, r(1) < 0.45, r(1)]); x += w + 2 + r(6); } }
      // bones and teeth all round the lair floor
      { const q = (x, y) => Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry); for (let k = 0; k < 400 && bones.length < 18; k++) { const x = Math.round(l.x + (r(2) - 1) * l.rx), y0 = Math.round(l.y); let y = y0; while (y < l.y + l.ry + 4 && !WD.solid(x, y)) y++; if (WD.solid(x, y) && !WD.solid(x, y - 1) && q(x, y - 1) <= 1 && !bones.some((b2) => Math.abs(b2[0] - x * TS) < 40)) bones.push([x * TS + r(12), y * TS, 5 + r(7), r(1) < 0.4, r(1) < 0.5 ? 1 : -1]); } }
      PD = { l, teeth, coral, bt, bb, stones, bones, wall: denOf(l).wall }; }
    const tooth = ([x, Y0, L, bone, s2]) => { const X = Math.round(x + ox), Y = Math.round(Y0 + oy); if (bone) { g.fillStyle = '#d8cfc0'; g.fillRect(X - 6, Y - 2, 12, 2); g.fillRect(X - 7, Y - 4, 3, 4); g.fillRect(X + 5, Y - 4, 3, 4); return; }
      g.fillStyle = '#2a1c18'; g.beginPath(); g.moveTo(X - 3, Y); g.lineTo(X + 3, Y); g.lineTo(X + s2 * 2, Y - L - 1); g.closePath(); g.fill(); g.fillStyle = '#c8b09a'; g.beginPath(); g.moveTo(X - 2, Y); g.lineTo(X + 2, Y); g.lineTo(X + s2 * 2, Y - L); g.closePath(); g.fill(); };
    g.save();
    PD.bones.forEach(tooth);
    if (X0 + Wd + ox < -50 || X0 + ox > 8000) { g.restore(); return; }
    PD.wall.forEach(([x, y, f]) => { if (Math.abs(y - c.y) <= 13 && x >= c.mx - 3 && x <= c.mx + DP) return; const X = x * TS + ox, Y = y * TS + oy; f.forEach((s2) => { if (s2 === 'l') { g.fillStyle = 'rgba(150,200,225,0.28)'; g.fillRect(X, Y, 2, TS); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(X + 2, Y, 4, TS); } if (s2 === 't') { g.fillStyle = 'rgba(150,200,225,0.32)'; g.fillRect(X, Y, TS, 2); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(X, Y + 2, TS, 4); } if (s2 === 'b') { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(X, Y + TS - 4, TS, 4); } }); });
    const n = PD.bt.length, edge = (i) => { const t = i / (n - 1), shrink = Math.round(t * 0.6 * TS / 4) * 4, end = t > 0.93 ? Math.round((t - 0.93) / 0.07 * HH / 4) * 4 : 0; return [Math.round((CY - HH) / 4) * 4 + PD.bt[i] + shrink + end, Math.round((CY + HH) / 4) * 4 + PD.bb[i] - shrink - end]; };
    for (let i = 0; i < n; i++) { const X = X0 + i * 4, t = i / (n - 1), fk = Math.pow(1 - t, 1.25), [top, bot] = edge(i); if (bot <= top) continue;
      g.fillStyle = `rgb(${Math.round(3 + 17 * fk)},${Math.round(5 + 38 * fk)},${Math.round(8 + 70 * fk)})`; g.fillRect(X + ox, top + oy, 4, bot - top);
      // the angle (McKay's picture): near the mouth you see the cave's inner wall running back along the top, lit rock, and a
      // little of its floor; the dark core sits deeper in and lower
      const wall = Math.round(Math.max(0, 1 - t / 0.4) * 2.6 * TS / 4) * 4, flr = Math.round(Math.max(0, 1 - t / 0.3) * 1.2 * TS / 4) * 4;
      if (wall > 0) { g.fillStyle = RK[2]; g.fillRect(X + ox, top + oy, 4, wall); g.fillStyle = RK[3]; g.fillRect(X + ox, top + oy, 4, Math.min(wall, 4)); g.fillStyle = RK[1]; g.fillRect(X + ox, top + wall - 4 + oy, 4, 4); }
      if (flr > 0) { g.fillStyle = RK[1]; g.fillRect(X + ox, bot - flr + oy, 4, flr); g.fillStyle = RK[2]; g.fillRect(X + ox, bot - flr + oy, 4, 4); }
      g.fillStyle = `rgba(0,0,0,${(0.3 + 0.3 * t).toFixed(2)})`; g.fillRect(X + ox, bot - 4 + oy, 4, 4); }
    // chunky stones lining the edges, fading deeper in; coral on some
    PD.stones.forEach(([x, up, w, hgt, cor, sh]) => { const i = Math.max(0, Math.min(n - 1, Math.round((x - X0) / 4))), [top, bot] = edge(i), t = i / (n - 1), a = 1 - t * 1.2; if (a <= 0) return;
      const X = Math.round(x / 4) * 4 + ox, Y = (up ? top - Math.round(hgt * 0.45) : bot - Math.round(hgt * 0.55)) + oy; g.globalAlpha = a;
      g.fillStyle = RK[0]; g.fillRect(X - 2, Y - 2, w + 4, hgt + 4); g.fillStyle = RK[2]; g.fillRect(X, Y, w, hgt); g.fillStyle = sh < 0.5 ? RK[3] : RK[4]; g.fillRect(X, Y, w - 4, 4); g.fillRect(X, Y, 4, hgt - 4); g.fillStyle = RK[1]; g.fillRect(X + 4, Y + hgt - 4, w - 4, 4); g.fillRect(X + w - 4, Y + 4, 4, hgt - 4);
      if (cor) { g.fillStyle = '#e86a5a'; g.fillRect(X + 2, Y - 4, Math.max(6, w - 6), 6); g.fillStyle = '#ff9a7a'; g.fillRect(X + 4, Y - 6, Math.max(4, w - 12), 4); }
      g.globalAlpha = 1; });
    PD.coral.forEach(([x, up, sz]) => { const i = Math.max(0, Math.min(n - 1, Math.round((x - X0) / 4))), t = i / (n - 1), [top, bot] = edge(i), a = 0.85 - 0.6 * t, z = Math.max(4, Math.round(sz / 4) * 4), y = up ? top : bot - z;
      g.fillStyle = `rgba(232,106,90,${a.toFixed(2)})`; g.fillRect(Math.round(x / 4) * 4 + ox, y + oy, z, z); g.fillStyle = `rgba(255,154,122,${(a * 0.8).toFixed(2)})`; g.fillRect(Math.round(x / 4) * 4 + 4 + ox, y + (up ? z : -4) + oy, Math.max(4, z - 4), 4); RW.fx.light(x + z / 2, y, 0.18 * a, 0.08 * a, 0.05 * a); });
    PD.teeth.forEach(([x, L, bone, s2]) => { const i = Math.max(0, Math.min(n - 1, Math.round((x - X0) / 4))); tooth([x, edge(i)[1], L, bone, s2]); });
    g.restore();
  }
  // the bite (McKay 18:30): an uneven rounded hole taken out of the wall; through it you see the cave going on BEHIND the wall,
  // a darker second layer of rock (like a background wall) that gets darker toward the back; darker worn rock round the rim.
  // Painted once per world into a picture (2-unit pixels), then just drawn.
  const BITE = { cx: 6, R: 7.6, back: [3.2, 0.6] };   // in blocks from the den's mouth column: centre x, radius, back point offset
  let BP = null;
  function biteShape(l) { const c = l.cave, cx = (c.mx + BITE.cx) * TS, cy = c.y * TS + 8, R0 = BITE.R * TS; let h = 29; const r = () => { h = (h * 9301 + 49297) % 233280; return h / 233280; };
    const a1 = r() * 6.28, a2 = r() * 6.28, a3 = r() * 6.28, J = []; for (let i = 0; i < 48; i++) J.push((r() - 0.5) * 0.08);
    const rad = (th) => { const i = Math.floor(((th + Math.PI) / (2 * Math.PI)) * 48) % 48; return R0 * (1 + 0.06 * Math.sin(2 * th + a1) + 0.05 * Math.sin(3 * th + a2) + 0.03 * Math.sin(7 * th + a3) + J[i] * 0.6); };
    return { cx, cy, R0, rad, bx: cx + BITE.back[0] * TS, by: cy + BITE.back[1] * TS }; }
  function biteImg(l) {
    if (BP && BP.l === l) return BP; const S = biteShape(l), P2 = 2, M = S.R0 * 1.45, w = Math.ceil(M * 2 / P2), cv = document.createElement('canvas'); cv.width = w * P2; cv.height = w * P2; const q = cv.getContext('2d');
    let h = 31; const r = () => { h = (h * 9301 + 49297) % 233280; return h / 233280; };
    const rimW = 1.1 * TS, base = [70, 84, 92], deep = [6, 9, 12];
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = S.cx - M + i * P2 + 1, y = S.cy - M + j * P2 + 1, dx = x - S.cx, dy = y - S.cy, th = Math.atan2(dy, dx), rr = S.rad(th), d = Math.hypot(dx, dy), n = r(); if (Math.hypot((x / TS - l.x) / l.rx, (y / TS - l.y) / l.ry) <= 1 && !WD.solid(Math.floor(x / TS), Math.floor(y / TS))) continue;   /* not over the lair's own water: it opens straight onto it */
      if (d < rr) {
        // the back layer: rock behind the wall, darker toward the back point, shaded under the wall's top edge
        const kb = Math.max(0, 1 - Math.hypot(x - S.bx, y - S.by) / (S.R0 * 1.25)), under = dy < 0 ? Math.max(0, (d / rr - 0.62) / 0.38) * 0.5 : 0, lit = dx < 0 && dy < 0 ? Math.max(0, (d / rr - 0.7) / 0.3) * 0.25 : 0;
        const tex = (Math.sin(x * 0.21 + y * 0.07) * 0.5 + Math.sin(y * 0.33 - x * 0.05) * 0.5) * 0.08 + (n - 0.5) * 0.12, f = Math.max(0, 0.95 + tex + lit - under) * (1 - 0.85 * Math.pow(kb, 1.2));
        q.fillStyle = `rgb(${Math.round(deep[0] + (base[0] - deep[0]) * f)},${Math.round(deep[1] + (base[1] - deep[1]) * f)},${Math.round(deep[2] + (base[2] - deep[2]) * f)})`; q.fillRect(i * P2, j * P2, P2, P2);
      } else if (d < rr + rimW * (0.7 + 0.6 * n * n)) {
        // darker worn rock round the rim, ragged
        const k = (d - rr) / rimW, a = 0.75 * (1 - k) + 0.1; if (n < 0.12) continue; q.fillStyle = `rgba(14,18,22,${Math.min(0.85, a).toFixed(2)})`; q.fillRect(i * P2, j * P2, P2, P2);
      } }
    BP = { l, cv, x: S.cx - M, y: S.cy - M, S }; return BP;
  }
  let ADEN = null;
  function artDen(g, l, ox, oy) {
    const c = l.cave;
    if (!ADEN || ADEN.l !== l) { const a = window.denArt ? window.denArt(7) : null; if (!a) return; const q = a.getContext('2d'), d = q.getImageData(0, 0, a.width, a.height);
      // McKay: the big rock part behind is flat with the wall: drawn only where the wall really is; a small bulge round the opening
      for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) { if (DEN_G.bulge(x, y)) continue; const wx = c.ax + x * DEN_G.P + 2, wy = c.ay + y * DEN_G.P + 2; if (!WD.solid(Math.floor(wx / TS), Math.floor(wy / TS))) d.data[(y * a.width + x) * 4 + 3] = 0; }
      q.putImageData(d, 0, 0); a.l = l; ADEN = a; }
    g.save(); g.imageSmoothingEnabled = false;
    if (!(c.ax + ADEN.width * DEN_G.P + ox < -50 || c.ax + ox > 8000)) g.drawImage(ADEN, Math.round(c.ax + ox), Math.round(c.ay + oy), ADEN.width * DEN_G.P, ADEN.height * DEN_G.P);
    // bones and teeth all round the lair floor
    if (!l._bones) { let h = 17; const r = () => { h = (h * 9301 + 49297) % 233280; return h / 233280; }; const q = (x, y) => Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry); l._bones = []; for (let k = 0; k < 400 && l._bones.length < 18; k++) { const x = Math.round(l.x + (r() * 2 - 1) * l.rx); let y = Math.round(l.y); while (y < l.y + l.ry + 4 && !WD.solid(x, y)) y++; if (WD.solid(x, y) && !WD.solid(x, y - 1) && q(x, y - 1) <= 1 && !l._bones.some((b2) => Math.abs(b2[0] - x * TS) < 40)) l._bones.push([x * TS + r() * 12, y * TS, 5 + r() * 7, r() < 0.4, r() < 0.5 ? 1 : -1]); } }
    l._bones.forEach(([x, Y0, L, bone, s2]) => { const X = Math.round(x + ox), Y = Math.round(Y0 + oy); if (bone) { g.fillStyle = '#d8cfc0'; g.fillRect(X - 6, Y - 2, 12, 2); g.fillRect(X - 7, Y - 4, 3, 4); g.fillRect(X + 5, Y - 4, 3, 4); return; }
      g.fillStyle = '#2a1c18'; g.beginPath(); g.moveTo(X - 3, Y); g.lineTo(X + 3, Y); g.lineTo(X + s2 * 2, Y - L - 1); g.closePath(); g.fill(); g.fillStyle = '#c8b09a'; g.beginPath(); g.moveTo(X - 2, Y); g.lineTo(X + 2, Y); g.lineTo(X + s2 * 2, Y - L); g.closePath(); g.fill(); });
    g.restore();
  }
  function blobDen(g, l, ox, oy) {
    const B = biteImg(l); if (B.x + B.cv.width + ox < -50 || B.x + ox > 8000) return;
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(B.cv, Math.round(B.x + ox), Math.round(B.y + oy));
    // teeth and bones on the bottom of the hole, and all round the lair floor
    if (!B.teeth || !B.bones) { let h = 17; const r = () => { h = (h * 9301 + 49297) % 233280; return h / 233280; }; B.teeth = []; for (let i = 0; i < 8; i++) { const th = Math.PI * (0.25 + r() * 0.5), rr = B.S.rad(th) * 0.92; B.teeth.push([B.S.cx + Math.cos(th) * rr, B.S.cy + Math.sin(th) * rr, 5 + r() * 7, r() < 0.3, r() < 0.5 ? 1 : -1]); }
      const q = (x, y) => Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry); B.bones = []; for (let k = 0; k < 400 && B.bones.length < 18; k++) { const x = Math.round(l.x + (r() * 2 - 1) * l.rx); let y = Math.round(l.y); while (y < l.y + l.ry + 4 && !WD.solid(x, y)) y++; if (WD.solid(x, y) && !WD.solid(x, y - 1) && q(x, y - 1) <= 1 && !B.bones.some((b2) => Math.abs(b2[0] - x * TS) < 40)) B.bones.push([x * TS + r() * 12, y * TS, 5 + r() * 7, r() < 0.4, r() < 0.5 ? 1 : -1]); } }
    const tooth = ([x, Y0, L, bone, s2]) => { const X = Math.round(x + ox), Y = Math.round(Y0 + oy); if (bone) { g.fillStyle = '#d8cfc0'; g.fillRect(X - 6, Y - 2, 12, 2); g.fillRect(X - 7, Y - 4, 3, 4); g.fillRect(X + 5, Y - 4, 3, 4); return; }
      g.fillStyle = '#2a1c18'; g.beginPath(); g.moveTo(X - 3, Y); g.lineTo(X + 3, Y); g.lineTo(X + s2 * 2, Y - L - 1); g.closePath(); g.fill(); g.fillStyle = '#c8b09a'; g.beginPath(); g.moveTo(X - 2, Y); g.lineTo(X + 2, Y); g.lineTo(X + s2 * 2, Y - L); g.closePath(); g.fill(); };
    B.teeth.forEach(tooth); B.bones.forEach(tooth);
    g.restore();
  }
  // the lighting pass leaves the den's rock faces without a lit rim (v3s12)
  RW.v3noRim = (x, y) => { const l = lair(); if (!l || !l.cave) return false; if (l.cave.art) { const ax = (x * TS + 8 - l.cave.ax) / DEN_G.P, ay = (y * TS + 8 - l.cave.ay) / DEN_G.P; return ax >= 0 && ay >= 0 && ax < DEN_G.W && ay < DEN_G.H && ax >= DEN_G.left(ay) - 1; } if (!(l.cave.side || l.cave.blob)) return false; const c = l.cave; return x >= c.mx - 1 && x <= c.mx + (c.deep || 30) && Math.abs(y - c.y) <= 13; };
  // a block changed near the den: work it out again
  if (WD.setTile) { const bS = WD.setTile; WD.setTile = function () { DEN = null; PD = null; if (BP) BP.bones = null; return bS.apply(this, arguments); }; }
  WD.drawWater = function (g, cam, vw, vh, time) { const r = bWater.apply(this, arguments); try { if (WD.def && WD.def.id === 'rock') drawDen(g, -Math.round(cam.x), -Math.round(cam.y)); } catch (err) { /* ignore */ } const e = E.enemies.find((q) => q.sp === GM && !q.dead && q.v3gm); if (e) try { draw(g, e, -Math.round(cam.x), -Math.round(cam.y), time || performance.now() / 1000); } catch (err) { if (window.console) console.warn('gm draw', err); } return r; };
  // "MASH SPACE n/20" while chewed
  if (RW.fx && RW.fx.drawOver) { const bO = RW.fx.drawOver; RW.fx.drawOver = function (g) { const r = bO.apply(this, arguments);
    if (CUT.on && CUT.title != null) { const tt = CUT.t - CUT.title, a = clamp(Math.min(tt / 0.4, (3.4 - tt) / 0.6), 0, 1); if (a > 0) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const W = g.canvas.width, H = g.canvas.height; g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = '#000000a0'; g.fillRect(0, H * 0.18, W, H * 0.17); g.fillStyle = '#ffd0b0'; g.font = 'bold ' + Math.round(H * 0.085) + 'px ui-monospace,monospace'; g.fillText('GRINDMAW', W / 2, H * 0.28); g.fillStyle = '#e8a890'; g.font = Math.round(H * 0.03) + 'px ui-monospace,monospace'; g.fillText('the Stonehide Shark', W / 2, H * 0.325); g.restore(); } }
    const e = E.enemies.find((q) => q.sp === GM && !q.dead && q.v3gm && q.v3gm.chew); if (!e) return r;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ffd0b0'; g.font = 'bold 22px ui-monospace,monospace'; g.textAlign = 'center'; g.fillText(`MASH SPACE  ${e.v3gm.chew.n}/${MASH}`, g.canvas.width / 2, g.canvas.height * 0.3); g.restore(); return r; }; }
  RW.v3gm = { M, FR };
})(window.RW);

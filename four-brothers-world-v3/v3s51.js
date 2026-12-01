// © 2026 Isaac Flake. All Rights Reserved.
// v3s51 (3.34.0): Scaldjaw rebuilt with McKay's approved art (v3s46 BOSSART.scaldjaw: the long-necked boiling-shell beast) and
// his picked moves (art-wip/HANDOFF.md "Scaldjaw answers"). 11,000 health, about 7 hits kill a Kelp-geared hero, one phase,
// staggers every 30% and comes back angrier. No health bar, only its name. No red warnings: every attack has a tell.
//  * Basic: Flipper Slash (raises a flipper first), Tail Blade (stabs you into the floor: Pinned, mash Space 15 times),
//    Cinder Spit (throat glows orange, then a stream of embers for 1 s).
//  * Special: Neck Lunge (pulls its neck back, jaw glowing), Ram Charge (scrapes the floor, steam from its nostrils; charges
//    across the lair leaving a Magma Wake of hot water that Scalds you; dazed 2 s if it hits a wall), Magma Wake (a fast
//    sweep past you leaving hot water).
//  * Ultimate: Furnace Roar (a cone of boiling water in front of it: Scalded), Molten Shell (the shell glows red-hot: it only
//    takes 20% damage and hitting it Scalds you; lure it over one of the 5 floor vents and the vent's next blast flips it
//    belly-up: double damage for 8 s, flailing and slowly sinking, then it rolls back with a roar and a burst of steam).
//    Last Furnace (below 15%): its shell cracks and glows, all vents keep erupting, and it charges again and again.
//  * Statuses: Scalded 12 s (burn), Steamed 4 s (fog), Pinned until you mash Space 15 times.
//  * Between attacks it crawls along the lair floor, sometimes swimming up at you.
//  * First meeting (8 s, first time only): a geyser bursts up right under you and throws you up (no damage), then it rises out
//    of the steam below.
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player, WD = RW.world, U = RW.ui, TS = RW.TILE, BA = window.BOSSART;
  if (!E || !P || !BA || !BA.scaldjaw || !E.behaviors || !E.behaviors.v3rb) return;
  const SJ = 'v3b_scaldjaw', SC = 1.65;   // world units per art pixel: about 20 blocks long
  const BASIC = 36, SPECIAL = 50, ULT = 66, CONTACT = 26, HP = 11000, MASH = 15;   // Kelp set (def 16, 44% gets through), 110 health: about 7 basic hits
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const pc = () => ({ x: P.x + 6, y: P.y + 14 }), ctr = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });
  const lair = () => ((WD.meta && WD.meta.v3lairs) || []).find((l) => l.boss === SJ);
  const say = (t) => U.toast && U.toast(t), sfx = (n) => RW.audio && RW.audio.sfx && RW.audio.sfx(n);
  const ST = RW.v3status && RW.v3status.ST, give = (k) => RW.v3status && RW.v3status.give(k), has = (k) => RW.v3status && RW.v3status.has(k);
  if (ST) { ST.scalded = { name: 'Scalded', t: 12, col: '#ff7a3a', bleed: 3 }; ST.steamed = { name: 'Steamed', t: 4, col: '#e8e8f0' }; }
  const scaldFor = (s) => { if (!P.v3st) return; if (!has('scalded')) give('scalded'); P.v3st.scalded = Math.max(P.v3st.scalded || 0, s); };   // the Magma Wake only Scalds you for 4 s
  const HOT = ['#ff4a1a', '#ff8a3a', '#ffc070', '#fff0c0'], STEAM = ['#e8e8f0', '#c8d0d8', '#ffffff'], GRIT = ['#5a4038', '#8a6a56', '#3a2a24'];
  function hurt(d, x, st) { if (P.dead) return false; const b0 = P.hp, inv = P.invulnT > 0; P.hurt(Math.round(d), Math.sign(pc().x - x) || 1, 'Scaldjaw'); if (st && !inv && P.hp < b0) give(st); return P.hp < b0; }
  const inLair = (x, y, m) => { const l = lair(); if (!l) return { x, y }; const cx = l.x * TS + 8, cy = l.y * TS + 8, rx = l.rx * TS - (m || 0), ry = l.ry * TS - (m || 0); let dx = (x - cx) / rx, dy = (y - cy) / ry; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } return { x: cx + dx * rx, y: cy + dy * ry }; };
  const floorY = (x, y0) => { const l = lair(); const tx = Math.floor(x / TS); for (let ty = Math.max(0, Math.floor(y0 / TS)); ty < (l ? l.y + l.ry + 8 : y0 / TS + 60); ty++) { const t = RW.TILES[WD.get(tx, ty)]; if (t && t.solid) return ty * TS; } return l ? (l.y + l.ry) * TS : y0 + 400; };
  // the art: 230x155 px (scale 1.25 built in); the head/mouth is at about (200, 72), the tail tip at about (8, 80), the middle (115, 77)
  // 3.36 (McKay: attacks line up with the mouth): the real snout, measured from the art (art-wip/tools/artmouth.js): tip at +89 px,
  // jaw gap at -24 px from the middle (+109 lunging); turned with the body's tilt
  // 3.36 (McKay): for the flamethrower only the head and the front of the neck turn (the body stays still): the neck from art x +10
  // turns half the angle about NP1, the head from x +30 the other half about NP2 (art px from the middle, measured on the picture)
  const NP1 = [10, -13.5], NP2 = [30, -22.5], rotAb = (x, y, px, py, a) => { const cs = Math.cos(a), sn = Math.sin(a), dx = x - px, dy = y - py; return [px + dx * cs - dy * sn, py + dx * sn + dy * cs]; };
  const tilt = (G) => (G ? (G.swimUp || 0) * -0.25 + (G.tailUp || 0) * 0.08 : 0);
  const mouth = (e) => { const c = ctr(e), G = e.v3sj, f = G ? G.face : 1, lu = G ? Math.max(0, G.lunge || 0) : 0, a = tilt(G), hA = (G && G.headA) || 0;
    let [dx, dy] = [(84 + 22 * lu) * SC, -24 * SC]; if (hA) { [dx, dy] = rotAb(dx, dy, NP2[0] * SC, NP2[1] * SC, hA / 2); [dx, dy] = rotAb(dx, dy, NP1[0] * SC, NP1[1] * SC, hA / 2); }
    return { x: c.x + f * (dx * Math.cos(a) - dy * Math.sin(a)), y: c.y + dx * Math.sin(a) + dy * Math.cos(a) }; };
  // the world direction the head points along when turned by hA (local: + is down, for either facing)
  const headDir = (e) => { const G = e.v3sj, a = ((G && G.headA) || 0) + tilt(G); return Math.atan2(Math.sin(a), G.face * Math.cos(a)); };
  const tailAt = (e) => { const c = ctr(e), f = e.v3sj ? e.v3sj.face : 1; return { x: c.x - f * 105 * SC, y: c.y + 3 * SC }; };

  // ---- frames: 12 per look, painted ahead in spare moments ----
  const FR = {}, KEYS = [], LOOKS = ['s', 'n', 'o', 'c', 'l', 'p'];   /* s: swimming, flippers swept back (3.36) */
  LOOKS.forEach((k) => { for (let f = 0; f < 12; f++) KEYS.push(k + f); });
  const opts = (k) => ({ open: k === 'o' || k === 'l' ? 1 : 0, gape: k === 'o' ? 1 : 0, charge: k === 'c' || k === 'l' ? 1 : 0, lunge: k === 'l' ? 1 : 0, push: k === 'p' ? 1 : 0, swim: k === 's' ? 1 : 0 });
  let qi = 0;
  const paintKey = (k) => { const m = /^([a-z]+)(\d+)$/.exec(k); try { FR[k] = BA.scaldjaw(+m[2], opts(m[1])); } catch (err) { FR[k] = null; } };
  const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 60));
  // 3.35 (lag): frames are painted only near this boss's lair, and only in the browser's spare time
  const nearLair = () => { const l = lair(); if (!l) return false; const p = pc(); return Math.abs(p.x / TS - l.x) < l.rx + 80 && Math.abs(p.y / TS - l.y) < l.ry + 60; };
  (function tick(dl) { if (WD.def && WD.def.id === 'rock' && RW.game && RW.game.playing && qi < KEYS.length && nearLair() && (!dl || dl.timeRemaining() > 6)) paintKey(KEYS[qi++]); if (qi < KEYS.length) idle(tick, { timeout: 1500 }); })();
  function frame(look, f) { const k = look + f; if (!(k in FR)) paintKey(k); return FR[k] || FR['n' + f] || null; }
  // belly-up (McKay's approved preview, art-wip/tools/sjflip2.js): rolled onto its back, the head curling up, lit from above,
  // the flippers flailing (4 frames)
  const BELLY = {};
  function bellyUp(f4) {
    if (BELLY[f4]) return BELLY[f4]; const a = BA.scaldjaw(f4 * 3, { push: f4 / 3 }), w = a.width, h = a.height, NX = Math.round(w * 0.52);
    const c = document.createElement('canvas'); c.width = w + 40; c.height = h + 70; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.save(); g.translate(20, 40 + h); g.scale(1, -1);
    g.save(); g.beginPath(); g.rect(0, 0, NX + 2, h); g.clip(); g.drawImage(a, 0, 0); g.restore();
    g.save(); g.translate(NX, h * 0.5); g.rotate(0.5); g.beginPath(); g.rect(-2, -h, w, h * 2); g.clip(); g.drawImage(a, -NX, -h * 0.5); g.restore();
    g.restore();
    g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(255,220,190,0.16)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    BELLY[f4] = c; return c;
  }
  // asleep, curled up like a dog (McKay's pick A, art-wip/tools/sjcurl.js): the approved picture sliced into 1-pixel strips along
  // its spine and laid round a low oval on the floor, every strip upright (belly down, flippers out on the floor), the far side
  // first. u = 0 curled .. 1 straight (it uncurls over about 1 s as the geyser erupts).
  const CURL = {};
  function curlPic(u) {
    const key = Math.round(u * 4); if (CURL[key]) return CURL[key]; const uu = key / 4;
    const K = 1.25, a = BA.scaldjaw(3, {}), W = a.width, H = a.height;
    const lift = (x) => { const NECK = 92, HEAD = 134, v = Math.max(0, Math.min(1, (x - (NECK - 6)) / (HEAD - (NECK - 6)))); return 28 * v * v * (3 - 2 * v); };
    const spineY = (X) => (66 - lift(X / K)) * K; let spineLen = 0; { let py = spineY(0); for (let X = 1; X < W; X++) { const y = spineY(X); spineLen += Math.hypot(1, y - py); py = y; } }
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const sweep = Math.PI * 1.5, FL = 0.42, RX = spineLen / sweep * 1.18, RY = RX * FL, CX = W / 2, CY = H * 0.62, a0 = Math.PI * 0.15, pts = [];
    { let s2 = 0, ang = a0, x0 = CX + Math.cos(ang) * RX, y0 = CY + Math.sin(ang) * RY; for (let k = 0; k < 4000 && s2 < spineLen + 4; k++) { ang -= 0.002; const x1 = CX + Math.cos(ang) * RX, y1 = CY + Math.sin(ang) * RY; s2 += Math.hypot(x1 - x0, y1 - y0); pts.push([x1, y1, s2, Math.atan2(y1 - y0, x1 - x0)]); x0 = x1; y0 = y1; } }
    const strips = []; let sp = 0, py = spineY(0), j = 0;
    for (let X = 0; X < W; X++) { const y = spineY(X); sp += Math.hypot(1, y - py); py = y; while (j < pts.length - 1 && pts[j][2] < sp) j++; const [cx, cy, , th] = pts[j];
      // blend the curled place with the straight one as it uncurls
      const sx = X, sy = y, px = cx + (sx - cx) * uu, pyy = (cy - 30) + (sy - (cy - 30)) * uu, dx = Math.cos(th) * (1 - uu) + uu; strips.push([X, y, px, pyy, dx]); }
    strips.sort((p1, p2) => p1[3] - p2[3]).forEach(([X, y, px, pyy, dx]) => { g.save(); g.translate(px, pyy); g.scale(dx < 0 ? -1 : 1, 1); g.drawImage(a, X, 0, 1, H, 0, -y, Math.max(1.6, Math.abs(dx) * 1.6 + 0.6), H); g.restore(); });
    CURL[key] = c; return c;
  }
  // the red-hot shell glow (Molten Shell): the frame lit orange, pulsing
  const GLOW = document.createElement('canvas'), gg = GLOW.getContext('2d');
  function glowOf(img, k) { if (GLOW.width !== img.width || GLOW.height !== img.height) { GLOW.width = img.width; GLOW.height = img.height; } gg.globalCompositeOperation = 'source-over'; gg.clearRect(0, 0, GLOW.width, GLOW.height); gg.drawImage(img, 0, 0); gg.globalCompositeOperation = 'source-atop'; gg.fillStyle = `rgba(255,${Math.round(90 + 60 * k)},30,${(0.35 + 0.25 * k).toFixed(2)})`; gg.fillRect(0, 0, GLOW.width, GLOW.height); return GLOW; }

  // asleep, only the seams along its body glow with each breath (McKay): the art's own warm (red/orange) pixels, brightened
  const SEAM = new WeakMap();
  function seamOf(img) { let s2 = SEAM.get(img); if (s2) return s2; s2 = document.createElement('canvas'); s2.width = img.width; s2.height = img.height; const q = s2.getContext('2d'); q.drawImage(img, 0, 0); const d = q.getImageData(0, 0, s2.width, s2.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const r = a[i], g = a[i + 1], b = a[i + 2]; if (a[i + 3] && r > 60 && r > g * 1.45 && r > b * 1.6) { a[i] = 255; a[i + 1] = Math.min(255, 90 + g); a[i + 2] = 30; } else a[i + 3] = 0; }
    q.putImageData(d, 0, 0); SEAM.set(img, s2); return s2; }
  // pixel-art flames (McKay: pixel style, tall and splitting), 6 frames painted once: 16x34 px, two or three tongues that split at
  // the top, a white-yellow core low down, orange, then red tips
  const FLAME = [];
  function flameFrames() { if (FLAME.length) return FLAME; const W = 16, H = 34, cols = ['#fff6c8', '#ffd860', '#ffa030', '#ff6a20', '#e83a14', '#a8200c'];
    for (let f = 0; f < 6; f++) { const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); const ph = f / 6 * 6.283;
      const tips = [[4 + Math.round(Math.sin(ph) * 1), 0.78 + 0.18 * Math.sin(ph + 1)], [8 + Math.round(Math.sin(ph + 2) * 1), 1], [12 + Math.round(Math.sin(ph + 4) * 1), 0.7 + 0.2 * Math.sin(ph + 3)]];
      for (let x = 0; x < W; x++) { let hgt = 0; tips.forEach(([tx, k]) => { const d = Math.abs(x - tx); hgt = Math.max(hgt, H * k * Math.max(0, 1 - Math.pow(d / 4.2, 1.6))); });
        hgt = Math.round(hgt + Math.sin(x * 1.7 + ph * 2) * 1.5); for (let y = 0; y < hgt; y++) { const k = y / H, cx = Math.abs(x - 8) / 8, band = k + cx * 0.35; const ci = band < 0.18 ? 0 : band < 0.32 ? 1 : band < 0.5 ? 2 : band < 0.66 ? 3 : band < 0.82 ? 4 : 5; q.fillStyle = cols[ci]; q.fillRect(x, H - 1 - y, 1, 1); } }
      FLAME.push(c); }
    return FLAME; }
  const flick = (t, i) => 0.62 + 0.22 * Math.sin(t * 11 + i * 2.3) + 0.16 * Math.sin(t * 23.7 + i * 5.1);   // fire flicker

  // ---- the 5 vents across the lair floor (McKay) ----
  function vents(l) { if (l._sjv) return l._sjv; l._sjv = [-0.7, -0.35, 0, 0.35, 0.7].map((k, i) => { const x = Math.round((l.x + k * l.rx * 0.9)) * TS + 8; return { x, y: floorY(x, l.y * TS), t: 1 + i * 0.9, on: 0 }; }); return l._sjv; }
  const VENT_H = 10 * TS, VENT_T = 0.9;
  // its resting place (McKay): a ring of glowing magma about 15 blocks across on the floor at the far end of the lair, the big
  // geyser in the middle; it sleeps there. Just looks: the ring doesn't hurt.
  function ringOf(l) { if (l._sjr) return l._sjr; const x = (l.ring ? l.ring.x : Math.round(l.x + l.rx * 0.55)) * TS + 8, fy = l.ring ? l.ring.y * TS : floorY(x, l.y * TS); let cy = fy - TS; while (cy > (l.y - l.ry - 4) * TS && !WD.solid(Math.floor(x / TS), Math.floor(cy / TS))) cy -= TS; l._sjr = { x, y: fy, top: cy + TS, r: 13 * TS }; return l._sjr; }
  const WAKE_R = 20 * TS;
  // McKay 23:57: the ring sits on flat ground: the floor under it is levelled into a flat rock shelf about 20 blocks wide, with
  // the water cleared above it. Done when a world is made, after every other generator (new worlds).
  { const def = RW.WORLDS && RW.WORLDS.rock, L = RW.v3ringsLib;
    if (def && def.generate && L) { const prevGen = def.generate; def.generate = function () { const out = prevGen.apply(this, arguments); try { if (out && out.meta && out.meta.v3rings && out.fg && out.meta.v3lairs) shelf(out); } catch (err) { console.warn('sj shelf', err); } return out; }; }
    function shelf(out) {
      const l = out.meta.v3lairs.find((q) => q.boss === SJ); if (!l) return; const W = L.W, fg = out.fg, ROCK = L.ROCK[3], WATER = RW.T.water, solid = (x, y) => { const t = RW.TILES[fg[y * W + x]]; return !!(t && t.solid); };
      const set = (x, y, t) => { if (x > 2 && y > 2 && x < W - 3 && y < L.H - 4) { const r = L.regionAt(x, y); if (r.j === 3 && !r.seal) fg[y * W + x] = t; } };
      const cx = Math.round(l.x + l.rx * 0.55); let fy = l.y; while (fy < l.y + l.ry + 10 && !solid(cx, fy)) fy++;   // the floor under the ring's middle
      for (let x = cx - 16; x <= cx + 16; x++) { for (let y = fy; y <= fy + 3; y++) set(x, y, ROCK); for (let y = fy - 14; y < fy; y++) set(x, y, WATER); }
      for (let x = cx - 19; x <= cx + 19; x++) if (Math.abs(x - cx) > 16) { const k = Math.abs(x - cx) - 16; for (let y = fy - 14 + k * 3; y < fy; y++) if (y < fy - k) set(x, y, WATER); for (let y = fy; y <= fy + 3 - k; y++) set(x, y, ROCK); }   // ramps down at the ends
      l.ring = { x: cx, y: fy };
    }
  }

  // ---- moves ----
  const towardWall = (e, dir) => { const l = lair(); return { x: (l.x + dir * l.rx) * TS, y: ctr(e).y }; };
  // floor moves (Ram Charge, Molten Shell, Last Furnace) go down to the lair floor first; it levels out as it lands
  // close moves swoop down from above at you (0.5 s, fast) so they reach
  const swoop = (e, tx, ty, dt) => { const c = ctr(e), q = inLair(tx, ty, e.w * 0.3); e.x += (q.x - c.x) * Math.min(1, dt * 9); e.y += (q.y - c.y) * Math.min(1, dt * 9); };
  const toFloor = (e, dt) => { const c = ctr(e), G = e.v3sj, fy = floorY(c.x, c.y - e.h); e.y += (fy - e.h * 0.8 - e.y) * Math.min(1, dt * 3); G.swimUp = (G.swimUp || 0) * Math.max(0, 1 - dt * 4); };
  const crawlTo = (e, x, sp, dt) => { const c = ctr(e), dx = x - c.x; if (Math.abs(dx) < 6) return true; e.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt); e.v3sj.face = dx > 0 ? 1 : -1; return false; };
  const M = {
    flipper_slash: { c: 'b', run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e);
      if (m.t < 0.65) { G.look = 'p'; G.face = p.x >= c.x ? 1 : -1; if (m.t < 0.5) swoop(e, p.x - G.face * 60 * SC, p.y - 20 * SC, dt); return false; }   // raises a flipper (tell); 3.36: swoops down at you from above in 0.5 s
      G.look = 'n'; if (!m.go) { m.go = 1; sfx('swing'); m.d = G.face; } if (m.t < 0.95) e.x += m.d * 520 * dt;
      if (!m.hit && Math.abs(p.x - (c.x + m.d * 60 * SC)) < 70 * SC && Math.abs(p.y - (c.y + 20 * SC)) < 50 * SC) { m.hit = 1; hurt(BASIC, c.x); }
      return m.t > 1.2; } },
    tail_blade: { c: 'b', run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e);
      if (m.t < 0.7) { G.face = p.x >= c.x ? -1 : 1; G.tailUp = Math.min(1, m.t / 0.5); if (m.t < 0.5) { const t0 = tailAt(e), q = ctr(e); swoop(e, q.x + (p.x - t0.x), q.y + (p.y - 10 - t0.y), dt); } return false; }   // turns its tail to you and lifts it (tell)
      if (!m.go) { m.go = 1; sfx('lunge'); } G.tailUp = Math.max(-0.6, 1 - (m.t - 0.7) * 8); const t = tailAt(e);
      if (!m.hit && Math.hypot(p.x - t.x, p.y - t.y) < 70) { m.hit = 1; const inv = P.invulnT > 0; hurt(BASIC, t.x); if (!inv && !P.dead) { G.pin = { n: 0, t: 0, tick: 0.4 }; say('Pinned! Mash SPACE to break free!'); RW.fx.shake(5, 0.3); } }
      if (m.t > 1.3) { G.tailUp = 0; return true; } return false; } },
    cinder_spit: { c: 'b', run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e);
      if (m.t < 0.7) { G.look = 'c'; G.face = p.x >= c.x ? 1 : -1; G.throat = m.t / 0.7; return false; }   // its throat glows orange (tell)
      // McKay: a wave of flame like a flamethrower from its mouth: one solid wavy sheet, about 20 blocks long, 4 s in a pattern you can
      // learn: a fan of 3 jets, always straight (at where you were when it started), then high, then low, 45 degrees apart. Its body
      // stays still; only the head and front of the neck turn, 0.3 s before each jet so you can see where it's going. About 4 burning
      // embers per breath trail steam bubbles and shatter into glowing bits
      G.look = 'o'; G.throat = 1; const T = m.t - 0.7;
      if (m.aimL == null) { const mo = mouth(e), wa = Math.atan2(p.y - mo.y, (p.x - mo.x) * G.face); m.aimL = clamp(wa - tilt(G), -0.5, 0.5); }
      const jet = Math.min(2, Math.floor(T / 1.4)), ph = T - jet * 1.4, on = T < 4.2 && ph >= 0.3, want0 = T < 4.2 ? clamp(m.aimL + [0, -0.79, 0.79][jet], -1.2, 1.2) : 0;
      // McKay: close to the floor it fires flatter: never steeper than a line that meets the floor about 14 blocks out
      const mo0 = mouth(e), fl = floorY(mo0.x + G.face * 10 * TS, mo0.y), maxDn = fl != null ? Math.atan2(Math.max(0, fl - mo0.y - 8), 14 * TS) - tilt(G) : 9, want = Math.min(want0, Math.max(maxDn, -0.2));
      G.headA = (G.headA || 0) + (want - (G.headA || 0)) * Math.min(1, dt * 12);
      if (on && (m.s = (m.s || 0) - dt) <= 0) { m.s = 0.025; const mo = mouth(e), a = headDir(e), sp = 600; G.flames.push({ x: mo.x, y: mo.y, a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0,   /* McKay: less glitchy: same speed, no jitter */ life: rnd(0.85, 1.05), k: (Math.random() * 6) | 0, j: (m.uid = m.uid || Math.random()) + jet }); }
      if (on && (m.em = (m.em == null ? 0.3 : m.em) - dt) <= 0) { m.em = 1; const mo = mouth(e), a = headDir(e) + rnd(-0.12, 0.12), sp = rnd(330, 420); G.embers.push({ x: mo.x, y: mo.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, rot: rnd(0, 6.3), vr: rnd(-6, 6) }); }
      if (T > 4.5) { G.throat = 0; return true; } return false; } },
    neck_lunge: { c: 's', run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e);
      if (m.t < 0.9) { G.look = 'c'; G.face = p.x >= c.x ? 1 : -1; G.lunge = -0.5 * Math.min(1, m.t / 0.5); e.x -= G.face * 40 * dt; return false; }   // pulls its neck back, jaw glowing (tell)
      if (!m.go) { m.go = 1; sfx('lunge'); m.a = Math.atan2(p.y - mouth(e).y, p.x - mouth(e).x); }
      G.look = 'l'; G.lunge = 1; if (m.t < 1.25) { e.x += Math.cos(m.a) * 700 * dt; e.y += Math.sin(m.a) * 500 * dt; }
      const mo = mouth(e); if (!m.hit && Math.hypot(p.x - mo.x, p.y - mo.y) < 70) { m.hit = 1; if (hurt(SPECIAL, mo.x)) { sfx('fang'); RW.fx.shake(5, 0.25); } }
      if (m.t > 1.6) { G.lunge = 0; G.look = 'n'; return true; } return false; } },
    ram_charge: { c: 's', run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e);
      if (!m.dir) m.dir = p.x >= c.x ? 1 : -1;
      if (m.t < 1.1) { G.face = m.dir; G.look = 'n'; toFloor(e, dt); if ((m.s = (m.s || 0) - dt) <= 0) { m.s = 0.08; const mo = mouth(e); RW.fx.burst && RW.fx.burst(mo.x, mo.y, STEAM, 3, 120, { life: 0.6 }); RW.fx.burst && RW.fx.burst(c.x, floorY(c.x, c.y) - 2, GRIT, 2, 90, { life: 0.5 }); } return false; }   // scrapes the floor, steam from its nostrils (tell)
      if (!m.go) { m.go = 1; sfx('roar'); }
      G.look = 'o'; const before = e.x; e.x += m.dir * 760 * dt; const q = inLair(ctr(e).x, ctr(e).y, e.w * 0.45); e.x = q.x - e.w / 2;
      if ((m.w = (m.w || 0) - dt) <= 0) { m.w = 0.05; G.wake.push({ x: c.x - m.dir * 80 * SC, y: c.y + rnd(-30, 30), t: 0, life: 4 }); }   // the Magma Wake
      if (!m.hit && Math.abs(p.x - c.x) < e.w * 0.45 && Math.abs(p.y - c.y) < e.h * 0.5) { m.hit = 1; if (hurt(SPECIAL, c.x)) { P.vx = m.dir * 800; P.vy = -300; RW.fx.shake(7, 0.3); } }
      if (Math.abs(e.x - before) < 1 && m.t > 1.3) { G.stag = 2; G.dazed = 2; sfx('break'); RW.fx.shake(10, 0.5); say('Scaldjaw slams into the wall, dazed!'); return true; }   // hit a wall: dazed 2 s
      return m.t > 4.5; } },
    magma_wake: { c: 's', run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e);
      if (!m.path) { const s = c.x < p.x ? 1 : -1; m.path = [{ x: p.x - s * 120, y: p.y - 160 }, { x: p.x + s * 260, y: p.y + 40 }, { x: p.x + s * 420, y: p.y - 60 }]; m.i = 0; }
      if (m.t < 0.6) { G.look = 'c'; return false; }
      G.look = 'o'; const q = inLair(m.path[m.i].x, m.path[m.i].y, e.w * 0.45), dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy) || 1; e.x += dx / d * Math.min(d, 620 * dt); e.y += dy / d * Math.min(d, 620 * dt); G.face = dx >= 0 ? 1 : -1;
      if (d < 20) m.i++; if ((m.w = (m.w || 0) - dt) <= 0) { m.w = 0.05; G.wake.push({ x: c.x - G.face * 80 * SC, y: c.y + rnd(-30, 30), t: 0, life: 4 }); }
      if (!m.hit && Math.abs(p.x - c.x) < e.w * 0.4 && Math.abs(p.y - c.y) < e.h * 0.45) { m.hit = 1; hurt(SPECIAL * 0.8, c.x); }
      return m.i >= m.path.length || m.t > 4.5; } },
    furnace_roar: { c: 'u', run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e);
      if (m.t < 1.2) { G.look = 'c'; G.face = p.x >= c.x ? 1 : -1; G.throat = m.t / 1.2; if (!m.say) { m.say = 1; say('Scaldjaw draws a furnace breath...'); } return false; }
      if (!m.go) { m.go = 1; sfx('roar'); RW.fx.shake(8, 1.2); }
      G.look = 'o'; G.cone = 1; const mo = mouth(e), dx = (p.x - mo.x) * G.face, dy = p.y - mo.y;
      if (dx > 0 && dx < 360 && Math.abs(dy) < dx * 0.6 + 30 && (m.h = (m.h || 0) - dt) <= 0) { m.h = 0.5; hurt(ULT * 0.35, mo.x, 'scalded'); }
      if (m.t > 2.8) { G.cone = 0; G.throat = 0; return true; } return false; } },
    molten_shell: { c: 'u', run(e, m, dt) { const G = e.v3sj, p = pc();
      if (!m.f) { m.f = 1; G.shell = 1; say('Scaldjaw\'s shell glows red-hot! Lure it over a vent!'); sfx('roar'); }
      if (G.flip > 0) return false;   // the flip runs from the brain
      if (!G.shell) return true;
      crawlTo(e, p.x, 70, dt); G.look = 'n'; toFloor(e, dt);   // crawls slowly after you, so you can lead it over a vent
      if (m.t > 14) { G.shell = 0; return true; } return false; } },
    last_furnace: { c: 'u', low: 1, run(e, m, dt) { const G = e.v3sj, p = pc(), c = ctr(e); G.cracked = 1;
      if (!m.say) { m.say = 1; say('Scaldjaw\'s shell cracks open, glowing! Every vent erupts!'); sfx('roar'); RW.fx.shake(10, 1); }
      // charges again and again
      if (!m.c || m.c.done) { m.n = (m.n || 0) + 1; m.c = { t: 0, dir: p.x >= c.x ? 1 : -1 }; }
      const ch = m.c; ch.t += dt; G.face = ch.dir; toFloor(e, dt);
      if (ch.t > 0.5) { const before = e.x; e.x += ch.dir * 820 * dt; const q = inLair(ctr(e).x, ctr(e).y, e.w * 0.45); e.x = q.x - e.w / 2; if ((ch.w = (ch.w || 0) - dt) <= 0) { ch.w = 0.05; G.wake.push({ x: c.x - ch.dir * 80 * SC, y: c.y + rnd(-30, 30), t: 0, life: 4 }); }
        if (!ch.hit && Math.abs(p.x - c.x) < e.w * 0.45 && Math.abs(p.y - c.y) < e.h * 0.5) { ch.hit = 1; if (hurt(SPECIAL, c.x)) { P.vx = ch.dir * 800; P.vy = -300; } }
        if ((Math.abs(e.x - before) < 1 && ch.t > 0.7) || ch.t > 3) { ch.done = 1; RW.fx.shake(6, 0.3); } }
      return m.n > 5 && ch.done; } },
  };
  function choose(e) { const G = e.v3sj, frac = e.hp / e.maxhp; const cat = G.uT >= 75 ? 'u' : G.sT >= 16 ? 's' : 'b';
    if (frac <= 0.15 && !G.lastF) { G.lastF = 1; G.uT = 0; return 'last_furnace'; }
    const l = Object.keys(M).filter((k) => M[k].c === cat && !M[k].low && k !== G.last), id = pick(l.length ? l : Object.keys(M).filter((k) => M[k].c === 'b'));
    if (cat === 'u') { G.uT = 0; G.sT = Math.max(0, G.sT - 6); } else if (cat === 's') G.sT = 0; G.last = id; return id; }

  // ---- the first meeting: 8 s, first time only. A geyser bursts up right under you and throws you up (no damage), then it rises
  // out of the steam below. You can't move; the camera follows it, then settles on you. ----
  const CUT = { on: false, cam: null, t: 0 };
  function intro(e, dt) {
    const G = e.v3sj, p = pc(), l = lair(), R0 = ringOf(l), t = (G.intro += dt); CUT.on = true; CUT.t = t; P.invulnT = Math.max(P.invulnT || 0, 0.5);
    if (!CUT.cam) { CUT.cam = { x: p.x, y: p.y }; CUT.hold = { x: P.x, y: P.y }; }
    let focus = { x: R0.x, y: R0.y - 5 * TS };
    if (t < 1.6) { if ((G.rmb = (G.rmb || 0) - dt) <= 0) { G.rmb = 0.1; RW.fx.shake(1 + t * 2, 0.2); RW.fx.burst && RW.fx.burst(R0.x + rnd(-40, 40), R0.y - 4, STEAM, 3, 80, { life: 0.7 }); } }   // the ring rumbles
    if (t >= 1.6 && !G.gey) { G.gey = 1; sfx('break'); RW.fx.shake(10, 0.6); G.sleep = false; G.unc = 0; }
    if (G.unc != null && G.unc < 1) G.unc = Math.min(1, G.unc + dt);   // uncurls over about 1 s
    if (t >= 1.6) { G.geyser = t < 4.6 ? 1 : Math.max(0, 1 - (t - 4.6) * 0.7); G.steam = t < 5.2 ? 1 : Math.max(0, (G.steam || 0) - dt); }
    if (t >= 1.9 && t < 5.2) { const ty = R0.y - 8 * TS - e.h / 2; e.y += (ty - e.y) * Math.min(1, dt * 1.1); e.x += (R0.x - e.w / 2 - e.x) * Math.min(1, dt * 2); G.face = p.x >= R0.x ? 1 : -1; G.look = t > 4.3 ? 'o' : 'n'; RW.v3camZoom = 1 + 0.15 * Math.min(1, (t - 1.9) / 2); focus = ctr(e); }   // it rises out of the steam on the geyser
    if (t >= 4.4 && !G.roared) { G.roared = 1; sfx('roar'); RW.fx.shake(12, 0.9); CUT.title = t; RW.v3camZoom = 1; }
    if (t >= 5.2) focus = t < 6.8 ? ctr(e) : p;
    CUT.cam.x = RW.lerp(CUT.cam.x, focus.x, Math.min(1, dt * 2.5)); CUT.cam.y = RW.lerp(CUT.cam.y, focus.y, Math.min(1, dt * 2.5));
    if (t >= 8 || P.dead) { G.intro = -1; G.geyser = 0; G.steam = 0; CUT.on = false; CUT.cam = null; RW.v3camZoom = 1; if (P.flags) P.flags.v3introSJ = 1; G.gap = 1.5; G.sleep = false; }
  }
  if (U.banner) { const bB = U.banner; U.banner = function (name) { if (name === 'Scaldjaw' && P.flags && !P.flags.v3introSJ) return; return bB.apply(this, arguments); }; }
  if (P.update) { const bU0 = P.update; P.update = function (dt) { if (CUT.on && CUT.hold) { P.x = CUT.hold.x; P.y = CUT.hold.y; P.vx = 0; P.vy = 0; return; } return bU0.apply(this, arguments); }; }
  if (RW.audio && RW.audio.tick) { const bT = RW.audio.tick; RW.audio.tick = function () { if (CUT.on && CUT.cam && RW.view && RW.cam) { RW.cam.x = CUT.cam.x - RW.view.w / 2; RW.cam.y = CUT.cam.y - RW.view.h / 2; } return bT.apply(this, arguments); }; }
  { const D = RW.art && RW.art.drawers; if (D) { D['v3rb_' + SJ] = () => [BA.scaldjaw(3, { open: 1 })]; if (RW.art._spCache) delete RW.art._spCache[SJ]; } }

  // ---- the brain ----
  function ai(e, dt) {
    const G = e.v3sj || (e.v3sj = { flames: [], embers: [], bits: [], wake: [], uT: 25, sT: 6, gap: 2.5, mv: null, angry: 0, stagN: 0, face: 1, look: 'n' });
    if (!G.init) { G.init = 1; e.customDraw = true; e.v3own = true; const fighters = 1 + ((RW.net && RW.net.peers && RW.net.peers.size) || 0); e.hp = e.maxhp = Math.round(HP * (1 + 0.35 * (fighters - 1))); e.w = 300; e.h = 130; }
    // asleep in its ring until you come within about 20 blocks; the first time that starts the cutscene, after that the geyser
    // erupts and it rises (McKay)
    if (G.sleep == null) G.sleep = !!lair();
    if (G.intro == null) G.intro = -1;
    if (G.sleep) { const R0 = ringOf(lair()), p0 = pc(); e.v3immune = true; e.x += (R0.x - e.w / 2 - e.x) * Math.min(1, dt * 2); e.y += (R0.y - e.h * 0.62 - e.y) * Math.min(1, dt * 2); G.face = -1; G.look = 'n'; G.breath = (G.breath || 0) + dt;
      if ((G.bub = (G.bub || 0) - dt) <= 0) { G.bub = rnd(0.6, 1.4); const mo = mouth(e); RW.fx.burst && RW.fx.burst(mo.x, mo.y - 6, ['#c8e8f0', '#e8f4ff'], 2, 30, { life: 1.6 }); }
      if (G.intro < 0 && !P.dead && Math.hypot(p0.x - R0.x, p0.y - R0.y) < WAKE_R) { if (P.flags && !P.flags.v3introSJ) G.intro = 0; else { G.sleep = false; G.wakeT = 2.4; sfx('break'); RW.fx.shake(9, 0.5); } }
      if (G.intro < 0) return; }
    if (G.intro >= 0) { e.v3immune = true; intro(e, dt); return; }
    if (G.wakeT > 0) { const R0 = ringOf(lair()); G.wakeT -= dt; G.unc = Math.min(1, (2.4 - G.wakeT) / 1); G.geyser = 1; e.v3immune = true; e.y += (R0.y - 8 * TS - e.h / 2 - e.y) * Math.min(1, dt * 1.6); if (G.wakeT <= 0) { G.geyser = 0; sfx('roar'); RW.fx.shake(10, 0.6); G.gap = 1.2; } return; }
    // leaving the lair: it follows you about 20 blocks past the edge, then goes back to sleep in its ring and heals (McKay)
    { const l0 = lair(), p0 = pc(); if (l0 && !G.pin) { const q = Math.hypot((p0.x / TS - l0.x) / l0.rx, (p0.y / TS - l0.y) / l0.ry), lim = 1 + 20 / l0.rx;
      if (G.homing) { const R0 = ringOf(l0), c0 = ctr(e), dx = R0.x - c0.x, dy = R0.y - e.h * 0.62 - c0.y, d = Math.hypot(dx, dy) || 1; e.x += dx / d * Math.min(d, 380 * dt); e.y += dy / d * Math.min(d, 380 * dt); G.face = dx >= 0 ? 1 : -1; e.v3immune = true; G.mv = null;
        if (d < 24) { G.homing = false; G.sleep = true; e.hp = e.maxhp; G.stagN = 0; G.angry = 0; G.lastF = 0; G.cracked = 0; G.shell = 0; G.uT = 25; G.sT = 6; } return; }
      if (q > 1) { G.outT = (G.outT || 0) + dt; G.mv = null; G.shell = 0; if (q > lim + 0.05 || G.outT > 8 || P.dead) { G.homing = true; return; } const c0 = ctr(e); crawlTo(e, p0.x, 240, dt); e.y += (p0.y - c0.y) * Math.min(1, dt); return; } else G.outT = 0; } }
    const l = lair(), p = pc(), c = ctr(e), frac = e.hp / e.maxhp; e.t = (e.t || 0) + dt; e.v3immune = false; G.uT += dt; G.sT += dt;
    // the vents: each erupts in turn (all of them, over and over, during Last Furnace)
    if (l) vents(l).forEach((v) => { v.t -= dt; if (v.t <= 0) { v.on = VENT_T; v.t = G.cracked ? 1.2 + Math.random() * 0.4 : 4.5; sfx('dust'); }
      if (v.on > 0) { v.on -= dt; if ((v.p = (v.p || 0) - dt) <= 0) { v.p = 0.05; RW.fx.burst && RW.fx.burst(v.x + rnd(-14, 14), v.y - rnd(0, VENT_H), STEAM.concat(HOT.slice(1, 3)), 2, 140, { life: 0.5 }); }
        if (Math.abs(p.x - v.x) < 26 && p.y > v.y - VENT_H && p.y < v.y + 4 && (v.hc = (v.hc || 0) - dt) <= 0) { v.hc = 0.6; P.vy = Math.min(P.vy, -420); give('steamed'); hurt(BASIC * 0.25, v.x); }
        // a vent blast under its glowing shell flips it belly-up (McKay)
        if (G.shell && !(G.flip > 0) && Math.abs(c.x - v.x) < 70 && v.y - (e.y + e.h) < 3 * TS) { G.flip = 8; G.shell = 0; G.mv = null; sfx('break'); RW.fx.shake(10, 0.6); say('The vent flips Scaldjaw onto its back!'); } } });
    // the Magma Wake: hot water that Scalds you for 4 s
    for (let i = G.wake.length - 1; i >= 0; i--) { const w = G.wake[i]; w.t += dt; if (Math.hypot(p.x - w.x, p.y - w.y) < 34 && (G.wc = (G.wc || 0) - dt) <= 0) { G.wc = 0.5; scaldFor(4); } if (w.t > w.life) G.wake.splice(i, 1); }
    // the flamethrower: flame puffs burn you (Scalded) while they're hot; embers shatter on you or on rock into glowing bits that fall
    for (let i = G.flames.length - 1; i >= 0; i--) { const f = G.flames[i]; f.t += dt; { const sol = (x, y) => WD.solid(Math.floor(x / TS), Math.floor(y / TS)), nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;   /* reaches about 20 blocks */
        if (sol(nx, ny)) {   // McKay: it splashes and spreads along the rock (both ways), a few blocks, then dies; just for looks, it doesn't burn
          if (!f.spl) { f.spl = 1; const hitY = sol(f.x, ny), sp2 = Math.max(260, Math.hypot(f.vx, f.vy) * 0.6), dir = (G.sd = -(G.sd || 1)); f.nrm = hitY ? (f.vy > 0 ? 0 : Math.PI) : (f.vx > 0 ? -Math.PI / 2 : Math.PI / 2);
            if (hitY) { f.vx = dir * sp2; f.vy = 0; } else { f.vy = dir * sp2; f.vx = 0; } f.life = Math.min(f.life, f.t + 0.4); }
          else { f.vx = 0; f.vy = 0; } }
        else { f.x = nx; f.y = ny; } const dr = f.spl ? 3 : 0.9; f.vx *= 1 - dr * dt; f.vy *= 1 - dr * dt; } const r = 12 + 44 * Math.min(1, f.t / f.life);   /* the thicker sheet */
      if (!f.spl && f.t < f.life * 0.8 && Math.hypot(p.x - f.x, p.y - f.y) < r && (G.fc = (G.fc || 0) - dt) <= 0) { G.fc = 0.25; hurt(BASIC * 0.14, f.x, 'scalded');   /* McKay: a bit less per touch (the sheet is big) */ }
      if (f.t > f.life) G.flames.splice(i, 1); }
    const shatter = (x, y) => { for (let k = 0; k < 9; k++) G.bits.push({ x, y, vx: rnd(-120, 120), vy: rnd(-160, 20), t: 0, life: rnd(0.8, 1.4), c: pick(HOT) }); };
    for (let i = G.embers.length - 1; i >= 0; i--) { const m2 = G.embers[i]; m2.t += dt; m2.x += m2.vx * dt; m2.y += m2.vy * dt; m2.vy += 70 * dt; m2.rot += m2.vr * dt;
      if ((m2.b = (m2.b || 0) - dt) <= 0) { m2.b = 0.05; RW.fx.burst && RW.fx.burst(m2.x - m2.vx * 0.02, m2.y - m2.vy * 0.02, ['#c8e8f0', '#e8f4ff', '#a8d0e0'], 1, 30, { life: 0.9 }); }   // steam bubbles behind it
      if (Math.hypot(p.x - m2.x, p.y - m2.y) < 18) { hurt(BASIC * 0.3, m2.x, 'scalded'); shatter(m2.x, m2.y); G.embers.splice(i, 1); continue; }
      if (m2.t > 2.2 || WD.solid(Math.floor(m2.x / TS), Math.floor(m2.y / TS))) { shatter(m2.x, m2.y); G.embers.splice(i, 1); } }
    for (let i = G.bits.length - 1; i >= 0; i--) { const b2 = G.bits[i]; b2.t += dt; b2.x += b2.vx * dt; b2.y += b2.vy * dt; b2.vy += 220 * dt; b2.vx *= 1 - 2 * dt; if (b2.t > b2.life) G.bits.splice(i, 1); }
    // Pinned by its Tail Blade: held to the floor until you mash Space 15 times
    if (G.pin) { const pn = G.pin, t = tailAt(e); pn.t += dt; P.x = t.x - 6; P.y = Math.min(t.y, floorY(t.x, t.y - 40) - 28); P.vx = 0; P.vy = 0;
      if ((pn.tick -= dt) <= 0) { pn.tick = 0.6; hurt(BASIC * 0.12, t.x); }
      if (pn.n >= MASH || pn.t > 10 || P.dead) { G.pin = null; G.tailUp = 0; if (!P.dead) { P.vy = -300; RW.fx.text && RW.fx.text(P.x + 6, P.y - 20, 'Free!', '#ffffff'); } }
      return; }
    // flipped belly-up: flails and slowly sinks, takes double damage; after 8 s it rolls back with a roar and a burst of steam
    if (G.flip > 0) { G.flip -= dt; e.y = Math.min(e.y + 25 * dt, floorY(c.x, e.y) - e.h * 0.6);
      if (G.flip <= 0) { G.flip = 0; sfx('roar'); RW.fx.shake(8, 0.5); RW.fx.burst && RW.fx.burst(c.x, c.y, STEAM, 50, 300, { life: 1.2 }); if (Math.hypot(p.x - c.x, p.y - c.y) < 260) give('steamed'); G.gap = 1.5; }
      return; }
    if (G.stagN < 3 && frac <= [0.7, 0.4, 0.1][G.stagN]) { G.stagN++; G.angry++; G.stag = 1.1; G.mv = null; G.look = 'n'; G.lunge = 0; G.throat = 0; G.cone = 0; G.tailUp = 0; G.shell = 0; RW.fx.shake(6, 0.4); say('Scaldjaw reels... and comes back angrier.'); }
    if (G.stag > 0) { G.stag -= dt; if (G.dazed > 0) G.dazed -= dt; return; }
    const k = (1 + 0.4 * (1 - frac)) * (1 + 0.12 * G.angry);
    if (G.mv) { G.bend = (G.bend || 0) * Math.max(0, 1 - dt * 5); G.hd0 = null; G.mv.t += dt * k; let done = false; try { done = !M[G.mv.id] || M[G.mv.id].run(e, G.mv, dt * k); } catch (err) { done = true; if (window.console) console.warn('sj move', G.mv.id, err); }
      if (done) { G.mv = null; G.look = 'n'; G.lunge = 0; G.throat = 0; G.cone = 0; G.tailUp = 0; G.gap = 4.5 / k; } }
    else {
      // 3.36 (McKay): between attacks it doesn't sit on the floor: it circles above you like a shark, flippers swept back, gliding
      // round an oval about 13 blocks out and 9 blocks over you (it goes down to the floor only for its floor moves)
      if (G.headA) { G.headA *= Math.max(0, 1 - dt * 8); if (Math.abs(G.headA) < 0.01) G.headA = 0; }
      G.orb = (G.orb == null ? (c.x < p.x ? Math.PI : 0) : G.orb) + dt * 0.45 * (G.orbDir || (G.orbDir = 1));
      const q0 = inLair(p.x + Math.cos(G.orb) * 13 * TS, p.y - 9 * TS + Math.sin(G.orb) * 2.5 * TS, e.w * 0.5), dx = q0.x - c.x, dy = q0.y - c.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(d * 2, 280 * k);
      const vx = dx / d * sp, vy = dy / d * sp; e.x += vx * dt; e.y += vy * dt; G.look = 's';
      if (G.gap < 0.6) G.face = p.x >= c.x ? 1 : -1; else if (Math.abs(vx) > 30) G.face = vx > 0 ? 1 : -1;   // faces where it swims, turns to you just before it attacks
      G.swimUp = clamp((G.swimUp || 0) + (clamp(-vy / 200, -0.8, 1.2) - (G.swimUp || 0)) * Math.min(1, dt * 3), -0.8, 1.2);   // banks into the turn
      { const hd = Math.atan2(vy, Math.abs(vx) + 1); if (G.hd0 != null) G.bend = clamp((G.bend || 0) + (clamp(-(hd - G.hd0) / Math.max(dt, 0.001) * 0.8, -1, 1) - (G.bend || 0)) * Math.min(1, dt * 4), -1, 1); G.hd0 = hd; }   // neck and tail follow the curve
      if (Math.random() < dt * 0.05) G.orbDir = -G.orbDir;   // now and then it turns round
      if ((G.gap -= dt) <= 0 && !P.dead) G.mv = { id: choose(e), t: 0 };
    }
    const q2 = inLair(ctr(e).x, ctr(e).y, e.h * 0.4); e.x = q2.x - e.w / 2; e.y = q2.y - e.h / 2;
    if (!P.dead && Math.abs(p.x - ctr(e).x) < e.w * 0.42 && Math.abs(p.y - ctr(e).y) < e.h * 0.45 && (G.ccd = (G.ccd || 0) - dt) <= 0) { G.ccd = 0.8; hurt(CONTACT, ctr(e).x); }
  }
  window.addEventListener('keydown', (ev) => { if (ev.code !== 'Space' || ev.repeat) return; const e = E.enemies.find((q) => q.sp === SJ && !q.dead && q.v3sj && q.v3sj.pin); if (e) { e.v3sj.pin.n++; sfx('punch'); } });
  // damage: 20% in its glowing shell (and hitting it Scalds you), double when flipped
  const bD = E.damage;
  E.damage = function (e, d) { if (e && e.sp === SJ && e.v3sj) { const G = e.v3sj; if (G.intro >= 0 || G.sleep || G.wakeT > 0 || G.homing) return; if (G.shell) { d = Math.max(1, Math.round(d * 0.2)); if ((G.sc = (G.sc || 0)) <= 0) { give('scalded'); } arguments[1] = d; } else if (G.flip > 0) { arguments[1] = Math.round(d * 2); } }
    const r = bD.apply(this, arguments); if (e && e.sp === SJ) { const c = ctr(e); RW.fx.burst && RW.fx.burst(c.x + rnd(-40, 40), c.y + rnd(-15, 15), e.v3sj && e.v3sj.shell ? HOT : GRIT, 5, 100, { life: 0.35 }); } return r; };
  // its embers Scald you
  if (E.updateShots) { const bS = E.updateShots; E.updateShots = function () { const p = pc(); E.shots.forEach((s) => { if (s.v3sj && s.v3st && s.life > 0 && P.invulnT <= 0 && Math.abs(s.x - p.x) < 10 && Math.abs(s.y - p.y) < 16) give(s.v3st); }); return bS.apply(this, arguments); }; }
  const baseB = E.behaviors.v3rb;
  E.behaviors.v3rb = function (e, dt) { if (e.sp === SJ) { ai(e, dt); return; } return baseB.apply(this, arguments); };

  // ---- drawing ----
  let RING_FRONT = null;
  // McKay: the fire ring is its own thing in the world (not tied to the boss): drawn from the lair, the back half before the boss
  // and the front half after it
  function drawRing(g, ox, oy, time) { const l = lair(); if (!l || !WD.def || WD.def.id !== 'rock') return;
    g.save(); g.imageSmoothingEnabled = false;
    // its ring of glowing magma and the big geyser in the middle (just looks)
    if (l) { const R0 = ringOf(l); if (R0.x + R0.r + ox < -100 || R0.x - R0.r + ox > g.canvas.width * 2) { g.restore(); return; }
      // a warm glow over the whole ring
      { const fk = flick(time, 7), gr = g.createRadialGradient(R0.x + ox, R0.y - 20 + oy, 10, R0.x + ox, R0.y - 20 + oy, R0.r * 1.5); gr.addColorStop(0, `rgba(255,140,40,${(0.22 * fk).toFixed(2)})`); gr.addColorStop(0.6, `rgba(255,80,20,${(0.1 * fk).toFixed(2)})`); gr.addColorStop(1, 'rgba(255,60,10,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(R0.x - R0.r * 1.6 + ox, R0.y - R0.r * 1.3 + oy, R0.r * 3.2, R0.r * 1.6); g.globalCompositeOperation = 'source-over'; }
      // the ring of burning magma: back half first, then the front; each a lump of magma with real flame tongues on it
      const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; pts.push([R0.x + Math.cos(a) * R0.r, R0.y - 3 + Math.sin(a) * 2.6 * TS, i, Math.sin(a)]); } pts.sort((p1, p2) => p1[3] - p2[3]);
      RING_FRONT = pts.filter((q) => q[3] >= 0);   // McKay: the ring goes round the boss: the front half is drawn after its body
      pts.filter((q) => q[3] < 0).forEach(([x, y, i]) => ringFlame(g, ox, oy, time, x, y, i));
      // embers rising off it
      if ((ringOf.e = (ringOf.e || 0) - 1) <= 0) { ringOf.e = 3; const a = Math.random() * 6.283; RW.fx.burst && RW.fx.burst(R0.x + Math.cos(a) * R0.r, R0.y - 10, ['#ffd070', '#ff8a3a', '#ff4a1a'], 2, 60, { life: 1.4, kind: 'glow', add: true }); }
      { const X = Math.round(R0.x + ox), Y = Math.round(R0.y + oy), fk = flick(time, 55);   // the big glowing crater the geyser comes out of
        g.fillStyle = '#3a140a'; g.fillRect(X - 52, Y - 8, 104, 8); g.fillStyle = '#1a0806'; g.fillRect(X - 44, Y - 7, 88, 7); g.fillStyle = '#5a1a0a'; g.fillRect(X - 56, Y - 10, 8, 4); g.fillRect(X + 48, Y - 10, 8, 4);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.7 * fk; g.fillStyle = '#ff6a20'; g.fillRect(X - 36, Y - 6, 72, 4); g.fillStyle = '#ffd060'; g.fillRect(X - 20, Y - 5, 40, 3); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; RW.fx.light(R0.x, R0.y - 12, 0.9 * fk, 0.38 * fk, 0.08); }
      g.fillStyle = '#1a0a06'; g.fillRect(Math.round(R0.x + ox - 18), Math.round(R0.y + oy - 5), 36, 5); g.fillStyle = HOT[0]; g.fillRect(Math.round(R0.x + ox - 10), Math.round(R0.y + oy - 4), 20, 3); { const fk = flick(time, 99); RW.fx.light(R0.x, R0.y - 8, 1.0 * fk, 0.42 * fk, 0.08); } }
    g.restore(); }

  function ringFlame(g, ox, oy, time, x, y, i) { const fl = flick(time, i), X = Math.round(x + ox), Y = Math.round(y + oy);
    g.fillStyle = '#3a0e06'; g.fillRect(X - 7, Y - 3, 14, 6); g.fillStyle = '#ff5a1a'; g.fillRect(X - 5, Y - 3, 10, 3);
    g.globalCompositeOperation = 'lighter'; const FF = flameFrames(), fr = FF[(Math.floor(time * 10) + i * 2) % FF.length], sc2 = 0.75 + 0.45 * fl;
    g.globalAlpha = 0.62 + 0.12 * fl; g.drawImage(fr, X - Math.round(8 * sc2), Y - 2 - Math.round(34 * sc2), Math.round(16 * sc2), Math.round(34 * sc2)); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (i % 2 === 0) RW.fx.light(x, y - 10, 0.72 * fl, 0.32 * fl, 0.09 * fl); }
  function draw(g, e, ox, oy, time) {
    const G = e.v3sj; if (!G) return; const c = ctr(e), l = lair();
    g.save(); g.imageSmoothingEnabled = false;
    // vents and their eruptions
    if (l) vents(l).forEach((v) => { const X = Math.round(v.x + ox), Y = Math.round(v.y + oy); g.fillStyle = '#2a1a14'; g.fillRect(X - 14, Y - 6, 28, 6); const fk = flick(time, v.x); g.fillStyle = HOT[0]; g.globalAlpha = fk; g.fillRect(X - 6, Y - 4, 12, 3); g.globalAlpha = 1; RW.fx.light(v.x, v.y - 6, 0.65 * fk, 0.26 * fk, 0.05 * fk);
      if (v.on > 0) { const k = v.on / VENT_T; for (let i = 0; i < 26; i++) { const yy = Y - ((i * 37 + time * 900) % VENT_H), w2 = 10 + (Y - yy) * 0.08; g.globalAlpha = 0.55 * k; g.fillStyle = STEAM[i % 3]; g.fillRect(Math.round(X - w2 / 2 + Math.sin(i + time * 9) * 6), Math.round(yy), Math.round(w2), 6); } g.globalAlpha = 1; } });
    // the Magma Wake
    G.wake.forEach((w) => { const a = 1 - w.t / w.life; g.globalAlpha = 0.45 * a; g.fillStyle = HOT[(Math.floor(w.t * 10 + w.x) % 3)]; g.fillRect(Math.round(w.x + ox - 10), Math.round(w.y + oy - 6 + Math.sin(time * 5 + w.x) * 3), 20, 12); g.globalAlpha = 1; if (w.t < 1) RW.fx.light(w.x, w.y, 0.25 * a, 0.1 * a, 0.02); });
    // the geyser erupting from the middle of the ring
    if (G.geyser > 0 && l) { const R0 = ringOf(l), X = Math.round(R0.x + ox), Y = Math.round(R0.y + oy), GH = Math.max(11 * TS, R0.y - R0.top); for (let i = 0; i < 110; i++) { const yy = Y - ((i * 29 + time * 1400) % GH), w2 = 48 + (Y - yy) * 0.2;   /* McKay: about 3x, a huge column up to the lair ceiling */ g.globalAlpha = 0.6 * G.geyser; g.fillStyle = STEAM[i % 3]; g.fillRect(Math.round(X - w2 / 2 + Math.sin(i * 2 + time * 11) * 16), Math.round(yy), Math.round(w2), 14); } g.globalAlpha = 1; }
    // the body
    const f = Math.floor((G.ph = (G.ph || 0) + 0.12)) % 12;
    let img = null, flip = G.flip > 0;
    if (!G.hide) { img = flip ? bellyUp(Math.floor(time * 8) % 4) : G.sleep ? curlPic(0) : G.unc != null && G.unc < 1 ? curlPic(G.unc) : frame(G.look || 'n', f); if (img && G.shell) img = glowOf(img, 0.5 + 0.5 * Math.sin(time * 6)); }
    if (img) { const w = img.width * SC, h = img.height * SC * (G.sleep ? 1 + 0.03 * Math.sin((G.breath || 0) * 1.6) : 1); g.save(); g.translate(Math.round(c.x + ox), Math.round(c.y + oy)); G.faceS = G.faceS == null ? G.face : G.faceS + clamp(G.face - G.faceS, -2 * (1 / 60), 2 * (1 / 60)); { const fs = Math.abs(G.faceS) < 0.08 ? 0.08 * Math.sign(G.faceS || G.face) : G.faceS; g.scale(fs, 1); }   /* 3.36: turns round smoothly over about 1 s */ g.rotate((G.swimUp || 0) * -0.25 + (G.tailUp || 0) * 0.08);
      const hA = !flip && !G.sleep && G.headA ? G.headA : 0, sx = w / img.width, sx0 = () => sx, X0 = -Math.round(w / 2), Y0 = -Math.round(h / 2), W0 = Math.round(w), H0 = Math.round(h);
      const bd = !hA && !flip && !G.sleep ? (G.bend || 0) : 0;
      if (!hA && Math.abs(bd) > 0.03) { const SW2 = 4, half = img.width / 2; for (let sx = 0; sx < img.width; sx += SW2) { const u = (sx + SW2 / 2 - half) / half, dy = -bd * 14 * SC * u * u; g.drawImage(img, sx, 0, SW2, img.height, X0 + sx * sx0(), Y0 + dy, SW2 * sx0() + 0.6, H0); } }   /* McKay: the neck and tail follow the curve as it circles */
      else if (!hA) g.drawImage(img, X0, Y0, W0, H0);
      else { /* McKay: only the head and the front of the neck turn: body | neck (half the angle) | head (the rest) */
        const x1 = NP1[0] * SC, x2 = NP2[0] * SC, piece = (cx0, cx1, rot) => { g.save(); rot(); g.beginPath(); g.rect(cx0, Y0 - 40, cx1 - cx0, H0 + 80); g.clip(); g.drawImage(img, X0, Y0, W0, H0); g.restore(); };
        const r1 = () => { g.translate(NP1[0] * SC, NP1[1] * SC); g.rotate(hA / 2); g.translate(-NP1[0] * SC, -NP1[1] * SC); }, r2 = () => { r1(); g.translate(NP2[0] * SC, NP2[1] * SC); g.rotate(hA / 2); g.translate(-NP2[0] * SC, -NP2[1] * SC); };
        piece(X0 - 4, x1 + 2, () => {}); piece(x1 - 6, x2 + 2, r1); piece(x2 - 6, -X0 + 4, r2); }
      if (G.sleep && !flip && !G.shell) { const br = 0.5 + 0.5 * Math.sin((G.breath || 0) * 1.6); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 + 0.6 * br; g.drawImage(seamOf(img), -Math.round(w / 2), -Math.round(h / 2), Math.round(w), Math.round(h)); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; RW.fx.light(c.x, c.y, 0.35 * br, 0.12 * br, 0.04); }
      if (e.hitT > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; g.drawImage(img, -Math.round(w / 2), -Math.round(h / 2), Math.round(w), Math.round(h)); } g.restore(); }
    // the flamethrower: pixel flames that grow, turn deep red and fade; burning embers with dark crust and glowing cracks; falling bits
    // McKay (3.36): one solid, wavy sheet of fire, bigger and thicker: a ribbon through the flame puffs (oldest = furthest), its width
    // growing with age and rippling, in four layers (deep red edge -> orange -> yellow -> white-hot core), the tail end tapering off,
    // with pixel flame tongues licking off its edges
    // McKay (3.36): chunky pixels: the sheets are drawn into a small picture at 1 pixel per quarter block (4 units), the edges made
    // hard (no soft see-through rim), then blown up without smoothing
    if (G.flames.length > 1) { let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; G.flames.forEach((f) => { bx0 = Math.min(bx0, f.x); by0 = Math.min(by0, f.y); bx1 = Math.max(bx1, f.x); by1 = Math.max(by1, f.y); });
      const PXU = 4, MG = 110; bx0 = Math.floor((bx0 - MG) / PXU) * PXU; by0 = Math.floor((by0 - MG) / PXU) * PXU; const pw = Math.ceil((bx1 + MG - bx0) / PXU), ph = Math.ceil((by1 + MG - by0) / PXU);
      const FC = draw.fc || (draw.fc = document.createElement('canvas')); if (FC.width < pw || FC.height < ph) { FC.width = Math.max(FC.width, pw); FC.height = Math.max(FC.height, ph); }
      const q = FC.getContext('2d', { willReadFrequently: true }); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, pw, ph); q.globalAlpha = 1; q.setTransform(1 / PXU, 0, 0, 1 / PXU, -bx0 / PXU, -by0 / PXU); q.imageSmoothingEnabled = false;
      const gS = g, ox0 = ox, oy0 = oy; { const g = q, ox = 0, oy = 0;
      { const FF0 = flameFrames(); G.flames.forEach((f, i) => { if (!f.spl) return; const k = 1 - Math.max(0, (f.life - f.t) / 0.4), sz = 1.5 - 0.6 * k; g.save(); g.translate(Math.round(f.x), Math.round(f.y)); g.rotate(f.nrm || 0); g.globalAlpha = 1 - k * 0.7; g.drawImage(FF0[(f.k + Math.floor(f.t * 14)) % FF0.length], -Math.round(8 * sz), -Math.round(34 * sz) + 4, Math.round(16 * sz), Math.round(34 * sz)); g.restore(); if (i % 5 === 0) RW.fx.light(f.x, f.y - 8, 0.5, 0.2, 0.05); }); g.globalAlpha = 1; }   /* the splash: fire licking off the rock */
      const jets = {}; G.flames.forEach((f) => { (jets[f.j] = jets[f.j] || []).push(f); });   /* one sheet per jet of the fan */
    Object.keys(jets).forEach((jk) => { const JL = jets[jk].filter((f) => !f.spl);
    if (JL.length > 1) { const FF = flameFrames(), L = JL.slice().sort((a, b) => b.t - a.t), n = L.length, sn = (v) => v;
      const side = (sc) => { const lf = [], rt = []; L.forEach((f, i) => { const k = Math.min(1, f.t / f.life), an = f.a != null ? f.a : Math.atan2(f.vy, f.vx), tip = i < 3 ? (i + 1) / 4 : 1, w = (10 + 52 * k) * (1 + 0.3 * Math.sin(time * 9 - f.t * 11) + 0.12 * Math.sin(time * 14 - f.t * 19)) * tip * sc;   /* smooth waves rolling out along the sheet */   /* McKay: wavier edges */
        lf.push([sn(f.x + ox - Math.sin(an) * w), sn(f.y + oy + Math.cos(an) * w)]); rt.push([sn(f.x + ox + Math.sin(an) * w * (1 + 0.3 * Math.sin(time * 8 - f.t * 13 + 2))), sn(f.y + oy - Math.cos(an) * w)]); }); return lf.concat(rt.reverse()); };
      /* McKay: bluer at the mouth: each layer fades from blue-white at the jaw to its fire colour further out */
      const firing = G.mv && G.mv.id === 'cinder_spit' && L[n - 1].t < 0.1, m0 = firing ? mouth(e) : L[n - 1], m1 = L[0], gx0 = m0.x + ox, gy0 = m0.y + oy, gx1 = m1.x + ox, gy1 = m1.y + oy;
      g.save(); [[1, '#8a1a0a', '#2a4ab0', 0.8], [0.78, '#e8501a', '#4a8af0', 0.9], [0.52, '#ffa830', '#a0d0ff', 0.95], [0.26, '#fff0b0', '#f0faff', 1]].forEach(([sc, col, blue, al]) => { const pts = side(sc), gr = g.createLinearGradient(gx0, gy0, gx1, gy1); gr.addColorStop(0, firing ? blue : col);   /* the blue only while it's still coming out of the jaw */ gr.addColorStop(0.28, col); gr.addColorStop(1, col); g.globalAlpha = al; g.fillStyle = gr; g.beginPath(); pts.forEach(([x, y], q) => (q ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); });
      L.forEach((f, i) => { const k = Math.min(1, f.t / f.life); if (i % 4 || k > 0.75 || f.stuck) return; const sz = 0.9 + 1.4 * k, an = f.a != null ? f.a : Math.atan2(f.vy, f.vx), o = (i % 2 ? 1 : -1) * (10 + 44 * k); g.save(); g.translate(Math.round(f.x + ox - Math.sin(an) * o), Math.round(f.y + oy + Math.cos(an) * o)); g.rotate(an + Math.PI / 2 + (i % 2 ? 0.5 : -0.5)); g.globalAlpha = 0.85 * Math.pow(1 - k / 0.75, 1.2); g.drawImage(FF[(f.k + Math.floor(f.t * 14)) % FF.length], -Math.round(8 * sz), -Math.round(20 * sz), Math.round(16 * sz), Math.round(34 * sz)); g.restore(); if (i % 6 === 0) RW.fx.light(f.x, f.y, 0.6, 0.26, 0.06); });
      g.restore(); } });
      }
      const id = q.getImageData(0, 0, pw, ph), d = id.data; for (let k2 = 3; k2 < d.length; k2 += 4) { const al = d[k2]; if (al < 90) d[k2] = 0; else { const m3 = 255 / al; d[k2 - 3] = Math.min(255, d[k2 - 3] * m3); d[k2 - 2] = Math.min(255, d[k2 - 2] * m3); d[k2 - 1] = Math.min(255, d[k2 - 1] * m3); d[k2] = al > 200 ? 255 : 215; } }
      q.putImageData(id, 0, 0); gS.save(); gS.imageSmoothingEnabled = false; gS.drawImage(FC, 0, 0, pw, ph, Math.round(bx0 + ox0), Math.round(by0 + oy0), pw * PXU, ph * PXU); gS.restore(); }
    G.embers.forEach((m2) => { const X = Math.round(m2.x + ox), Y = Math.round(m2.y + oy); g.save(); g.translate(X, Y); g.rotate(m2.rot); g.fillStyle = '#2a120a'; g.fillRect(-8, -7, 16, 14); g.fillRect(-6, -9, 12, 18); g.fillStyle = '#5a2010'; g.fillRect(-6, -6, 12, 11);
      g.fillStyle = '#ff7a20'; g.fillRect(-5, -1, 8, 2); g.fillRect(1, -5, 2, 6); g.fillStyle = '#ffd060'; g.fillRect(-2, -1, 3, 2); g.restore(); RW.fx.light(m2.x, m2.y, 0.6, 0.26, 0.06); });
    G.bits.forEach((b2) => { const a = 1 - b2.t / b2.life; g.globalAlpha = a; g.fillStyle = b2.c; g.fillRect(Math.round(b2.x + ox - 2), Math.round(b2.y + oy - 2), 4, 4); g.globalAlpha = 1; });
    // throat glow, cracked glowing shell, the Furnace Roar's cone of boiling water
    if (G.throat > 0) { const mo = mouth(e); RW.fx.light(mo.x - G.face * 30, mo.y + 10, 0.9 * G.throat, 0.4 * G.throat, 0.1 * G.throat); }
    if (G.cracked) RW.fx.light(c.x, c.y, 0.8, 0.3, 0.08);
    if (G.shell) RW.fx.light(c.x, c.y, 0.9, 0.35, 0.08);
    if (G.cone) { const mo = mouth(e); for (let i = 0; i < 40; i++) { const d = (i * 47 + time * 700) % 360, sp = (Math.sin(i * 7.3) * 0.6) * d; g.globalAlpha = 0.6 * (1 - d / 360); g.fillStyle = i % 2 ? STEAM[0] : HOT[2]; g.fillRect(Math.round(mo.x + G.face * d + ox), Math.round(mo.y + sp + oy), 7, 7); } g.globalAlpha = 1; RW.fx.light(mo.x + G.face * 120, mo.y, 0.6, 0.3, 0.1); }
    if (!G.hide) { const mo = mouth(e); RW.fx.light(c.x, c.y, 0.55, 0.26, 0.12); RW.fx.light(c.x - G.face * 60 * SC, c.y, 0.4, 0.18, 0.08); RW.fx.light(mo.x, mo.y, 0.5, 0.22, 0.1); }   // a faint glow of its own in the dark (like Grindmaw): head, throat and body
    g.restore();
    const bar = document.getElementById('v3rbbar'); if (bar) { const fl = bar.querySelector('.f'); if (fl && fl.parentElement) fl.parentElement.style.display = 'none'; }
  }
  const bWater = WD.drawWater;
  WD.drawWater = function (g, cam, vw, vh, time) { const r = bWater.apply(this, arguments), ox = -Math.round(cam.x), oy = -Math.round(cam.y), tm = time || performance.now() / 1000; RING_FRONT = null;
    try { drawRing(g, ox, oy, tm); } catch (err) { if (window.console) console.warn('sj ring', err); }
    const e = E.enemies.find((q) => q.sp === SJ && !q.dead && q.v3sj); if (e) try { draw(g, e, ox, oy, tm); } catch (err) { if (window.console) console.warn('sj draw', err); }
    if (RING_FRONT) try { g.save(); RING_FRONT.forEach(([x, y, i]) => ringFlame(g, ox, oy, tm, x, y, i)); g.restore(); } catch (err) { /* ignore */ }
    return r; };
  // Steamed fog, "MASH SPACE" while pinned, and the cutscene title
  if (RW.fx && RW.fx.drawOver) { const bO = RW.fx.drawOver; RW.fx.drawOver = function (g, cam) { const r = bO.apply(this, arguments);
    const e = E.enemies.find((q) => q.sp === SJ && !q.dead && q.v3sj), W = g.canvas.width, H = g.canvas.height;
    if (has('steamed') || (e && e.v3sj.steam > 0)) { const k = has('steamed') ? Math.min(1, P.v3st.steamed / 1) : e.v3sj.steam * 0.3; const m = g.getTransform(), sx = m.a * (P.x + 6 - cam.x) + m.e, sy = m.d * (P.y + 14 - cam.y) + m.f; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const gr = g.createRadialGradient(sx, sy, 60, sx, sy, 60 + (1 - k) * 500 + 80); gr.addColorStop(0, 'rgba(230,232,240,0)'); gr.addColorStop(1, `rgba(220,224,232,${(0.85 * k).toFixed(2)})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }
    if (e && e.v3sj.pin) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ffd0b0'; g.font = 'bold 22px ui-monospace,monospace'; g.textAlign = 'center'; g.fillText(`MASH SPACE  ${e.v3sj.pin.n}/${MASH}`, W / 2, H * 0.3); g.restore(); }
    if (CUT.on && CUT.title != null) { const tt = CUT.t - CUT.title, a = clamp(Math.min(tt / 0.4, (3.4 - tt) / 0.6), 0, 1); if (a > 0) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = '#000000a0'; g.fillRect(0, H * 0.18, W, H * 0.17); g.fillStyle = '#ffc070'; g.font = 'bold ' + Math.round(H * 0.085) + 'px ui-monospace,monospace'; g.fillText('SCALDJAW', W / 2, H * 0.28); g.fillStyle = '#ff8a3a'; g.font = Math.round(H * 0.03) + 'px ui-monospace,monospace'; g.fillText('the Boiling Shell', W / 2, H * 0.325); g.restore(); } }
    return r; }; }
  RW.v3sj = { M, FR, vents };
})(window.RW);

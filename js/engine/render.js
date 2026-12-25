// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   DYA'AKARA — engine/render.js
   Canvas renderer for matches. It only ever READS the match.

   The field is seen at a slant: a step "down" the field covers
   KY of a step across it, so there is room for a horizon and
   things can stand up and hide one another. Inside draw() the
   canvas is in "field units": x is the match's x, and a match y
   is drawn at y * KY. Things that stand up are drawn unsquashed
   from their foot; flat things on the ground use ry = r * KY.

   What makes it feel alive, all of it drawing only:
   - the match moves 20 times a second; creatures and shots glide
     between those steps
   - every creature has a small record (R.anim) of how it moves:
     steps taken, turning, wind-up and strike, being hurt, waking
   - particles (R.burst) for dust, sparks, light and chips
   - a big blow holds the picture for a few hundredths of a second
     (the match itself never stops)
   ============================================================ */
(function () {
  'use strict';
  const U = DYA.util, SPR = DYA.sprites, SP = DYA.species;
  const TAU = Math.PI * 2, KY = 0.8;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, f) => a + (b - a) * f;
  const backOut = f => 1 + 2.7 * Math.pow(f - 1, 3) + 1.7 * Math.pow(f - 1, 2);

  function Renderer(canvas, match) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.match = match;
    this.t = 0;
    this.scale = 1; this.ox = 0; this.oy = 0; this.KY = KY;
    this.camX = null; this.panAt = -99;
    this.anims = new WeakMap(); this.parts = []; this.seenFx = new WeakSet(); this.shots = new Map();
    this.hold = 0; this.lastHold = -9; this.frames = 0;
  }

  /* how the field sits in the window. Tall, narrow windows (a phone held upright) show part of
     the field at a time, and the view slides along it. */
  Renderer.prototype.resize = function () {
    const c = this.canvas, M = this.match;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this.dpr = dpr;
    const W = M.world.w, H = M.world.h * KY, tall = h > w * 1.05;
    if (tall) {
      this.scale = Math.max(w / (W + 60), h * 0.5 / H);
      this.oy = h * 0.2;
    } else {
      this.scale = Math.min(w / (W + 60), h * (h < 480 ? 0.88 : 0.81) / H);
      this.oy = Math.max((h - H * this.scale) * 0.47, h * (h < 480 ? 0.07 : 0.085));
    }
    const fw = W * this.scale;
    this.vw = Math.max(w, fw + 90 * this.scale); this.vh = h;     // the whole picture may be wider than the window
    this.vox = (this.vw - fw) / 2;
    const span = this.vw - w;
    if (this.camX == null || span <= 0) this.camX = span / 2;
    this.camX = clamp(this.camX, 0, Math.max(0, span)); this.span = Math.max(0, span);
    this.ox = this.vox - this.camX;
  };

  Renderer.prototype.toWorld = function (px, py) {
    return { x: (px - this.ox) / this.scale, y: (py - this.oy) / (this.scale * KY) };
  };
  Renderer.prototype.toScreen = function (wx, wy) {
    return { x: wx * this.scale + this.ox, y: wy * this.scale * KY + this.oy };
  };
  /* slide the view by this many screen px (a finger dragging the field); returns whether it could move */
  Renderer.prototype.pan = function (dx) {
    if (!this.span) return false;
    this.camX = clamp(this.camX + dx, 0, this.span); this.panAt = this.t; return true;
  };
  Renderer.prototype.follow = function (dt) {     // left alone, the view drifts to where the fighting is
    if (!this.span || this.t - this.panAt < 3.5) return;
    let sx = 0, n = 0;
    for (const c of this.match.creatures) if (!c.dead) { const w = c.state === 'attack' || c.state === 'special' || c.carryingRelic ? 4 : 0.4; sx += c.x * w; n += w; }
    const goal = n ? sx / n * this.scale + this.vox - this.canvas.clientWidth / 2 : this.span / 2;
    this.camX += (clamp(goal, 0, this.span) - this.camX) * Math.min(1, dt * 0.9);
  };

  function settings() {
    const me = DYA.state && DYA.state.me;
    return (me && me.settings.display) || { quality: 'high', particles: true, bioluminescence: true, holographic: true, colorblind: false };
  }
  const still = () => !!(DYA.matchFx && DYA.matchFx.reducedMotion);

  /* Sunear'Zikhron — the memory storm passes deterministically */
  function zikhronActive(M) { return Math.floor(M.time / 60) % 5 === 4; }

  /* how big a creature is drawn: the small ones a little larger than life, so they can be seen */
  function look(c) { return c.radius * 1.3 + 16; }
  Renderer.prototype.lookRadius = look;

  /* ================= HOW EACH CREATURE MOVES ================= */
  Renderer.prototype.anim = function (c) { return this.anims.get(c); };
  Renderer.prototype.track = function (dt) {
    const R = this, M = R.match, al = clamp((M.acc || 0) / 0.05, 0, 1);
    for (const c of M.creatures) {
      let a = R.anims.get(c);
      if (!a) {
        a = { px: c.x, py: c.y, cx: c.x, cy: c.y, x: c.x, y: c.y, tick: M.tick, turn: c.facing < 0 ? -1 : 1, walk: Math.random() * 6, sp: 0, state: c.state, st: 9, wind: 0, strike: 9, hurt: 9, hdir: 1, hp: c.hp, ghost: c.hp, born: R.frames > 3 && !c.dead ? 0 : 9, dead: 0, lean: 0, cd: c.attackCd || 0, from: null, landed: false };
        if (a.born === 0) {
          const T = M.teams[c.team], h = T && T.controller !== 'wild' && T.hoard;
          if (h && Math.hypot(h.x - c.x, h.y - c.y) > 30) a.from = { x: h.x, y: h.y }; else a.from = { x: c.x - 40, y: c.y - 60 };
        }
        R.anims.set(c, a);
      }
      if (a.tick !== M.tick) {
        a.px = a.cx; a.py = a.cy; a.cx = c.x; a.cy = c.y; a.tick = M.tick;
        if (Math.hypot(a.cx - a.px, a.cy - a.py) > 60) { a.px = a.cx; a.py = a.cy; }     // it blinked there: no gliding
      }
      const ox = a.x, oy = a.y;
      a.x = lerp(a.px, a.cx, al); a.y = lerp(a.py, a.cy, al);
      const mv = Math.hypot(a.x - ox, a.y - oy), r = look(c);
      a.sp += (Math.min(400, mv / Math.max(dt, 0.004)) - a.sp) * Math.min(1, dt * 9);
      a.walk += mv / (r * 0.24);                                              // legs turn with the ground covered, so feet do not slide
      const want = c.facing < 0 ? -1 : 1; a.turn += clamp(want - a.turn, -dt * 11, dt * 11);
      a.lean += ((mv > 0.05 ? clamp((a.x - ox) / Math.max(dt, 0.004) / 160, -1, 1) : 0) - a.lean) * Math.min(1, dt * 8);
      a.st += dt; if (c.state !== a.state) { a.state = c.state; a.st = 0; if (c.state === 'special') a.strike = 0; }
      const cd = c.attackCd || 0; if (cd > a.cd + 0.15) a.strike = 0; a.cd = cd; a.strike += dt;
      const w = c.state === 'attack' && cd < 0.3 && !c.dead ? 1 - Math.max(0, cd) / 0.3 : 0; a.wind += (w - a.wind) * Math.min(1, dt * 22);
      a.hurt += dt; if (c.hp < a.hp - 0.5) { a.hurt = 0; const s = c.lastHitBy; a.hdir = s && s.x != null ? (s.x < c.x ? 1 : -1) : -want; a.hpow = clamp((a.hp - c.hp) / Math.max(1, c.maxHp) * 4, 0.25, 1); }
      a.hp = c.hp; if (a.hurt > 0.35) a.ghost += (c.hp - a.ghost) * Math.min(1, dt * 5); if (a.ghost < c.hp) a.ghost = c.hp;
      if (a.born < 9) { a.born += dt; if (a.born > 1.2) a.born = 9; }
      if (c.dead) a.dead += dt;
    }
  };

  /* ================= PARTICLES =================
     k: g light, d dust, c chip, s spark, r ring on the ground, w ring in the air, m rising mote, f flame */
  const MAXP = 520;
  Renderer.prototype.add = function (p) { if (this.parts.length < MAXP) { p.age = 0; p.z = p.z || 0; p.vx = p.vx || 0; p.vy = p.vy || 0; p.vz = p.vz || 0; this.parts.push(p); } };
  const rnd = (a, b) => a + Math.random() * (b - a);
  /* burst(what, x, y, height, how big, colour) */
  Renderer.prototype.burst = function (kind, x, y, z, s, col, dir) {
    const R = this, low = settings().quality === 'low' ? 0.45 : 1, n = v => Math.max(1, Math.round(v * low));
    if (kind === 'hit') {
      R.add({ k: 'g', x, y, z, s0: 15 * s, s1: 34 * s, life: 0.13, col: '#fff0cc', a: 0.95 });
      R.add({ k: 'x', x, y, z, s0: 16 * s, s1: 40 * s, life: 0.17, col, rot: Math.random() * TAU, a: 1 });
      for (let i = 0; i < n(6 + s * 6); i++) { const a = dir != null ? dir + rnd(-0.9, 0.9) : Math.random() * TAU, v = rnd(80, 230) * (0.6 + s * 0.5); R.add({ k: 's', x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.4, vz: rnd(20, 150), g: 420, life: rnd(0.22, 0.5), col: Math.random() < 0.45 ? '#fff2cc' : col, s0: rnd(1.1, 2.3) }); }
    } else if (kind === 'dust') {
      for (let i = 0; i < n(5 + s * 5); i++) { const a = Math.random() * TAU, v = rnd(16, 60) * s; R.add({ k: 'd', x, y, z: z + rnd(0, 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: rnd(4, 26), life: rnd(0.5, 1.1), col, s0: rnd(7, 13) * s, s1: rnd(20, 34) * s, a: 0.55, v: Math.random() * 4 }); }
    } else if (kind === 'chips') {
      for (let i = 0; i < n(5 + s * 5); i++) { const a = Math.random() * TAU, v = rnd(40, 130) * s; R.add({ k: 'c', x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: rnd(60, 190), g: 560, life: rnd(0.6, 1.1), col, s0: rnd(1.4, 3.4), rot: Math.random() * TAU, vr: rnd(-12, 12) }); }
    } else if (kind === 'light') {
      for (let i = 0; i < n(6 + s * 6); i++) { const a = Math.random() * TAU, d = rnd(4, 20) * s; R.add({ k: 'g', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, z, vz: rnd(24, 70), vx: rnd(-8, 8), life: rnd(0.6, 1.2), col, s0: rnd(4, 8), s1: 1, a: 0.95, wob: rnd(2, 6) }); }
    } else if (kind === 'ring') R.add({ k: 'r', x, y, s0: 8 * s, s1: 62 * s, life: 0.5, col, a: 0.8 });
    else if (kind === 'shock') R.add({ k: 'w', x, y, z, s0: 6 * s, s1: 46 * s, life: 0.26, col, a: 0.7 });
  };
  function chipShape(ctx, s) { ctx.beginPath(); ctx.moveTo(-s, -s * 0.5); ctx.lineTo(s * 0.4, -s); ctx.lineTo(s, s * 0.3); ctx.lineTo(-s * 0.2, s * 0.9); ctx.closePath(); }
  Renderer.prototype.drawParts = function (ctx, dt, flat) {     // flat: only what lies on the ground (drawn under the creatures)
    const P = this.parts; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if ((p.k === 'r') !== flat) { P[w++] = p; continue; }
      p.age += dt; if (p.age >= p.life) continue; P[w++] = p;
      const f = p.age / p.life, s = p.s1 != null ? lerp(p.s0, p.s1, 1 - (1 - f) * (1 - f)) : p.s0;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g) p.vz -= p.g * dt;
      if (p.z < 0 && p.g) { p.z = 0; p.vz *= -0.35; p.vx *= 0.5; p.vy *= 0.5; }
      if (p.k === 'd') { const d = Math.pow(0.06, dt); p.vx *= d; p.vy *= d; p.vz *= d; }
      const x = p.x + (p.wob ? Math.sin(p.age * 5 + p.s0) * p.wob : 0), y = p.y * KY - p.z;
      switch (p.k) {
        case 'g': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (p.a || 1) * (1 - f * f); ctx.drawImage(SPR.glow(p.col), x - s, y - s, s * 2, s * 2); ctx.globalCompositeOperation = 'source-over'; break;
        case 'd': ctx.globalAlpha = p.a * (1 - f) * Math.min(1, f * 8 + 0.3); ctx.drawImage(SPR.puff(p.col, p.v), x - s, y - s * 0.9, s * 2, s * 1.8); break;
        case 'c': ctx.save(); ctx.globalAlpha = Math.min(1, (1 - f) * 3); ctx.translate(x, y); ctx.rotate(p.rot += p.vr * dt); ctx.fillStyle = p.col; chipShape(ctx, s); ctx.fill(); ctx.restore(); break;
        case 's': { ctx.globalAlpha = 1 - f; ctx.strokeStyle = p.col; ctx.lineWidth = s * (1 - f * 0.6); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.035, y - (p.vy * KY - p.vz) * 0.035); ctx.stroke(); break; }
        case 'x': { ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - f; const L = s, q = s * 0.16 * (1 - f); ctx.fillStyle = '#fff6dc'; ctx.beginPath(); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, rr = j % 2 ? q : L * (j % 4 ? 0.6 : 1); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.fill(); ctx.restore(); break; }
        case 'r': ctx.globalAlpha = p.a * (1 - f); ctx.strokeStyle = p.col; ctx.lineWidth = 5 * (1 - f) + 0.6; ctx.beginPath(); ctx.ellipse(x, y, s, s * KY * 0.62, 0, 0, TAU); ctx.stroke(); break;
        case 'w': ctx.globalAlpha = p.a * (1 - f); ctx.strokeStyle = p.col; ctx.lineWidth = 6 * (1 - f) + 0.5; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.stroke(); break;
      }
      ctx.globalAlpha = 1;
    }
    P.length = w;
  };

  /* the light ring under each creature, in its side's colour */
  const rings = {};
  function ring(col) {
    if (rings[col]) return rings[col];
    const c = rings[col] = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), h = col.slice(0, 7);
    const q = g.createRadialGradient(64, 64, 26, 64, 64, 63); q.addColorStop(0, h + '00'); q.addColorStop(0.62, h + '30'); q.addColorStop(0.8, h + '66'); q.addColorStop(1, h + '00'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = h; g.lineWidth = 4.5; g.beginPath(); g.arc(64, 64, 50, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,250,230,0.75)'; g.lineWidth = 1.4; g.beginPath(); g.arc(64, 64, 52, Math.PI * 0.95, Math.PI * 1.6); g.stroke();
    g.fillStyle = h; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; g.save(); g.translate(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); g.rotate(a); g.fillRect(-7, -5, 14, 10); g.restore(); }
    return c;
  }

  /* a slow machine gets a lighter picture by itself: creatures repaint less often, then the mist goes, then the
     light shafts. It never swings back and forth: once lightened, it only comes back after a long smooth spell. */
  const HEAVY = [[], [], ['ambientMotes'], ['ambientMotes', 'lighting']];
  Renderer.prototype.pace = function (dt) {
    if (dt <= 0 || dt > 0.2) return;
    this.ema = (this.ema || 1 / 60) + (dt - (this.ema || 1 / 60)) * 0.03; const l = this.load || 0; this.paceT = (this.paceT || 0) + dt;
    if (this.t < 2) return;
    if (this.ema > 1 / 38 && l < 3 && this.paceT > 2.5) { this.load = l + 1; this.paceT = 0; }
    else if (this.ema < 1 / 56 && l > 0 && this.paceT > 25) { this.load = l - 1; this.paceT = 0; }
    else return;
    this.lite = HEAVY[this.load];
  };

  Renderer.prototype.draw = function (dt) {
    const R = this, M = R.match, ctx = R.ctx; dt = dt > 0 ? Math.min(dt, 0.25) : 0;
    if (R.hold > 0) { R.hold -= dt; R.owed = Math.min(0.12, (R.owed || 0) + dt); return; }     // a heavy blow: the picture holds for an instant
    if (R.owed) { dt = Math.min(0.12, dt + R.owed); R.owed = 0; }
    R.t += dt; R.frames++;
    R.pace(dt);
    R.follow(dt); R.resize();
    const dpr = R.dpr, cw = R.canvas.clientWidth, ch = R.canvas.clientHeight;
    if (cw < 2 || ch < 2) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dset = settings();
    const zik = zikhronActive(M);
    R.track(dt);
    /* match visual plug-ins (engine/match_fx.js + engine/fx/*) */
    const FX = DYA.matchFx, ST = DYA.stage;
    if (FX) { FX.frame(R, M, dset, dt, cw, ch); FX.run('begin', ctx, R, M); }
    readEffects(R, M, dset);

    /* ------- the place ------- */
    const pic = ST ? ST.get(R, M) : null; R.pic = pic;
    if (pic) ST.drawGround(ctx, R, pic);
    else {
      ctx.fillStyle = '#14110c'; ctx.fillRect(-30, -30, cw + 60, ch + 60);
      const T = M.terrain, g = ctx.createLinearGradient(0, R.oy, 0, ch); g.addColorStop(0, SPR.shade(T.ground, 14)); g.addColorStop(1, SPR.shade(T.ground, -22));
      ctx.fillStyle = g; ctx.fillRect(-30, R.oy - 20, cw + 60, ch - R.oy + 50);
    }

    ctx.translate(R.ox, R.oy);
    ctx.scale(R.scale, R.scale);
    const zf = M.zikFrac ? M.zikFrac() : (zik ? 1 : 0);
    if (zf > 0) drawStorm(ctx, R, M, zf);
    if (FX) FX.run('ground', ctx, R, M);

    /* ------- water, bogs, scorched ground ------- */
    if (pic) { ctx.save(); ctx.scale(1, KY); ST.drawPools(ctx, pic, R.t, still()); ctx.restore(); }
    for (const z of M.zones) drawZone(ctx, z, R, pic);

    R.drawParts(ctx, dt, true);
    if (FX) FX.run('under', ctx, R, M);
    R.drawRings(ctx);

    /* ------- everything that stands up, far things first ------- */
    const L = R._list || (R._list = []); L.length = 0;
    if (pic) for (const p of pic.props) L.push({ y: p.y, k: 0, o: p });
    M.teams.forEach((Tm, i) => { if (Tm.controller !== 'wild') L.push({ y: Tm.hoard.y + 12, k: 1, o: Tm, i }); });
    for (const s of M.structures) L.push({ y: s.y + (s.type === 'wall' ? (s.vertical !== false ? (s.h || 84) / 2 : 6) : 8), k: 2, o: s });
    for (const rl of (M.relics || [])) if (!rl.disabled && !rl.captured) L.push({ y: rl.y + (rl.carrier != null ? 2 : 0), k: 3, o: rl });
    for (const c of M.creatures) {
      if (c.inHut || c.onTower) continue;   // sheltering in the Hut / garrisoned inside a tower — not drawn on the field
      if (c.dead && (M.tick - c.deadTick) / 50 >= 1) continue;
      /* a rider sits at its mount's position: draw it just after, on top */
      L.push({ y: R.anims.get(c).y + (c.riding ? 1 : 0), k: 4, o: c });
    }
    for (const z of M.zones) if (z.type === 'fire') L.push({ y: z.y, k: 5, o: z });
    L.sort((a, b) => a.y - b.y);
    for (const e of L) {
      if (e.k === 4) drawCreature(ctx, R, M, e.o, dset, zik);
      else if (e.k === 0) drawProp(ctx, R, M, e.o, dt, dset);
      else if (e.k === 1) drawHoard(ctx, R, M, e.o, e.i, pic);
      else if (e.k === 2) { ctx.save(); drawStructure(ctx, e.o, M, R); ctx.restore(); }
      else if (e.k === 3) drawRelic(ctx, R, M, e.o);
      else drawFire(ctx, R, e.o, dset);
    }

    /* ------- resource orbs, morsels, swarm remains ------- */
    for (const o of M.orbs) drawOrb(ctx, R, M, o);
    for (const r of M.remnants) for (let i = 0; i < 6; i++) { const x = r.x + Math.sin(i * 2.1) * 9, y = r.y * KY + Math.cos(i * 1.3) * 5; ctx.fillStyle = i % 2 ? '#7d7325' : '#d6c64a'; ctx.beginPath(); ctx.ellipse(x, y, 2.4, 1.6, i, 0, TAU); ctx.fill(); }
    for (const pk of (M.pickups || [])) drawPickup(ctx, R, pk);

    drawShots(ctx, R, M);
    for (const e of M.effects) { const age = M.time - e.t0 + (M.acc || 0); if (age <= e.dur && age >= 0) drawEffect(ctx, e, age / e.dur, R, dset); }
    R.drawParts(ctx, dt, false);
    drawBars(ctx, R, M, dset);
    if (FX) FX.run('world', ctx, R, M);

    ctx.restore(); ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (pic) ST.drawFront(ctx, R, pic);
    if (FX) FX.run('screen', ctx, R, M);
    ctx.restore();
  };

  /* the Sunear'Zikhron: memory-wave ribbons, glyph motes, cyan wash */
  function drawStorm(ctx, R, M, zf) {
    const W = M.world.w, H = M.world.h * KY;
    ctx.fillStyle = 'rgba(60,200,214,' + (0.1 * zf) + ')'; ctx.fillRect(-400, -200, W + 800, H + 400);
    ctx.globalCompositeOperation = 'lighter';
    for (let w = 0; w < 3; w++) {
      const by = ((R.t * (30 + w * 14) + w * 300) % (H + 260)) - 130;
      for (let p = 0; p < 2; p++) {
        ctx.strokeStyle = 'rgba(104,224,232,' + ((p ? 0.34 : 0.09) * zf) + ')'; ctx.lineWidth = p ? 2.2 : 26 - w * 5; ctx.beginPath();
        for (let x = -60; x <= W + 60; x += 40) { const y = by + Math.sin(x * 0.008 + R.t * (1.1 + w * 0.4)) * 30; x === -60 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    const mrng = new U.Rng(0xF00D);
    ctx.fillStyle = '#c8f6fa'; ctx.font = '15px Georgia';
    for (let i = 0; i < 34; i++) {
      const sx = mrng.next() * W, sy = mrng.next() * H, spd = 40 + mrng.next() * 70, mx = (sx + R.t * spd) % W, my = sy + Math.sin(R.t * 1.3 + i) * 14;
      ctx.globalAlpha = 0.6 * zf * (0.3 + 0.7 * Math.abs(Math.sin(R.t * 0.9 + i)));
      ctx.fillText(['ᛃ', 'ᛗ', 'ᛟ', '᛫', 'ᛝ'][i % 5], mx, my);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------- ground zones ---------------- */
  const wob = (ctx, x, y, r, ry, seed, t) => { ctx.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, k = r * (0.93 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 - seed * 2 + t * 0.7)); const px = x + Math.cos(a) * k, py = y + Math.sin(a) * k * ry; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); };
  function drawZone(ctx, z, R, pic) {
    const y = z.y * KY, t = R.t;
    if (z.type === 'water' && !(pic && pic.pools.some(p => p.z === z))) {
      const g = ctx.createRadialGradient(z.x, y, z.r * 0.2, z.x, y, z.r); g.addColorStop(0, '#1f6f94ee'); g.addColorStop(0.85, '#4fa6b0cc'); g.addColorStop(1, '#e8f4e844');
      ctx.fillStyle = g; wob(ctx, z.x, y, z.r, 0.56, z.x, 0); ctx.fill();
    } else if (z.type === 'forest' && !pic) {
      ctx.fillStyle = '#24381ecc'; wob(ctx, z.x, y, z.r, 0.64, z.x, 0); ctx.fill();
    } else if (z.type === 'bog') {
      ctx.fillStyle = 'rgba(30,34,14,0.5)'; wob(ctx, z.x + 2, y + 2, z.r * 1.08, 0.6, z.x, t); ctx.fill();
      const g = ctx.createRadialGradient(z.x - z.r * 0.3, y - z.r * 0.2, 0, z.x, y, z.r); g.addColorStop(0, '#c6e85a'); g.addColorStop(0.45, '#7ba531'); g.addColorStop(1, '#38521a');
      ctx.globalAlpha = 0.88; ctx.fillStyle = g; wob(ctx, z.x, y, z.r * 0.96, 0.56, z.x, t); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(240,255,170,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(z.x, y, z.r * 0.8, z.r * 0.45, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
      for (let i = 0; i < 6; i++) { const f = (t * 0.5 + i * 0.37) % 1, a = i * 2.4 + z.x, bx = z.x + Math.cos(a) * z.r * 0.55, by = y + Math.sin(a) * z.r * 0.3, s = 2 + f * (3.5 + i % 3); if (f < 0.86) { ctx.fillStyle = 'rgba(214,244,120,0.55)'; ctx.beginPath(); ctx.arc(bx, by - s * 0.4, s, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,230,0.8)'; ctx.beginPath(); ctx.arc(bx - s * 0.35, by - s * 0.8, s * 0.25, 0, TAU); ctx.fill(); } else { ctx.strokeStyle = 'rgba(214,244,120,' + (1 - f) * 5 + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(bx, by, s * (1 + (f - 0.86) * 5), s * 0.5, 0, 0, TAU); ctx.stroke(); } }
    } else if (z.type === 'fire') {
      ctx.fillStyle = 'rgba(20,10,8,0.5)'; wob(ctx, z.x, y, z.r * 0.95, 0.5, z.x, 0); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + Math.sin(t * 13 + z.x) * 0.1; const g = z.r * 2.1; ctx.drawImage(SPR.halo('#ff7a22'), z.x - g, y - g * 0.55, g * 2, g * 1.1); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }
  function drawFire(ctx, R, z, dset) {
    const y = z.y * KY, n = 7, fade = z.life != null ? clamp(z.life / 1.2, 0.25, 1) : 1;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const a = i * 2.4 + z.x, d = z.r * (0.2 + (i % 3) * 0.24), x = z.x + Math.cos(a) * d, yy = y + Math.sin(a) * d * 0.5; ctx.globalAlpha = 0.92; SPR.flame(ctx, x, yy + 3, (26 + (i * 13 % 17)) * fade * (z.r / 34) ** 0.5, R.t, i + z.x); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (dset.particles && Math.random() < 0.22) R.add({ k: 'g', x: z.x + rnd(-z.r, z.r) * 0.6, y: z.y + rnd(-10, 10), z: 10, vz: rnd(40, 90), life: rnd(0.6, 1.1), col: '#ff9a3a', s0: rnd(2, 4), s1: 0.6, wob: 5 });
  }

  /* ---------------- trees, rocks, banners ---------------- */
  const CLOTH = ['#8a1c1c', '#31576b', '#43572f'];
  function drawProp(ctx, R, M, p, dt, dset) {
    const y = p.y * KY, t = R.t;
    if (p.live === 'embers') { if (dset.particles && Math.random() < 0.09) R.add({ k: 'g', x: p.x + rnd(-14, 14), y: p.y + rnd(-6, 6), z: 0, vz: rnd(26, 60), life: rnd(0.9, 1.8), col: '#ff9a3a', s0: rnd(2, 4.5), s1: 0.5, wob: 8 }); return; }
    if (p.live === 'banner') { drawBanner(ctx, p.x, y, 78 * p.s, CLOTH[p.seed % 3], t + p.seed); return; }
    /* a tall thing fades a little while a creature is behind it */
    if (p.tall) {
      let hid = false; const w = p.s.w * p.z * 0.4, h = p.s.h * p.z * 0.8;
      for (const c of M.creatures) { if (c.dead) continue; const a = R.anims.get(c), dy = (p.y - a.y) * KY; if (dy > 0 && dy < h && Math.abs(a.x - p.x) < w) { hid = true; break; } }
      p.fade = p.fade == null ? 1 : p.fade + ((hid ? 0.42 : 1) - p.fade) * Math.min(1, dt * 6);
    }
    const s = p.s, sw = p.sway && !still() ? Math.sin(t * 0.9 + p.seed) * p.sway + Math.sin(t * 2.3 + p.seed * 1.7) * p.sway * 0.35 : 0;
    ctx.save(); ctx.globalAlpha = p.fade == null ? 1 : p.fade; ctx.translate(p.x, y); if (sw) ctx.transform(1, 0, -sw, 1, 0, 0); ctx.scale(p.z, p.z);
    ctx.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h); ctx.restore();
    if (p.glow && dset.bioluminescence !== false) { const g = (p.glow === '#ff8a2e' ? 74 : 40) * p.z * (1 + Math.sin(t * 1.8 + p.seed) * 0.08); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.34; ctx.drawImage(SPR.halo(p.glow), p.x - g, y - s.h * p.z * 0.55 - g, g * 2, g * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  }
  /* a hanging cloth that ripples in the wind */
  function drawBanner(ctx, x, y, h, col, t) {
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3c2a1c'; ctx.lineWidth = h * 0.055; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    ctx.strokeStyle = '#a8845a'; ctx.lineWidth = h * 0.016; ctx.beginPath(); ctx.moveTo(x - h * 0.014, y); ctx.lineTo(x - h * 0.014, y - h); ctx.stroke();
    const w = h * 0.4, top = y - h * 0.95, bot = h * 0.52, N = 7, wv = u => Math.sin(t * 3.2 - u * 4.4) * u * h * 0.035;
    for (let i = 0; i < N; i++) {
      const u = i / N, v = (i + 1) / N, x0 = x + u * w, x1 = x + v * w + 0.4, sl = Math.cos(t * 3.2 - u * 4.4) * u;
      ctx.fillStyle = SPR.shade(col, Math.round(18 - sl * 46 - u * 10));
      const y0 = top + wv(u), y1 = top + wv(v), e = q => bot - Math.abs(q - 0.5) * h * 0.14;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 + e(v)); ctx.lineTo(x0, y0 + e(u)); ctx.fill();
    }
    ctx.fillStyle = '#e8c274'; ctx.beginPath(); ctx.arc(x + w * 0.5, top + bot * 0.45 + wv(0.5), h * 0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d9b260'; ctx.beginPath(); ctx.arc(x, y - h * 1.02, h * 0.035, 0, TAU); ctx.fill();
  }

  /* ---------------- hoards ---------------- */
  function label(ctx, x, y, text, col) {
    ctx.font = '600 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width / 2 + 13;
    ctx.fillStyle = 'rgba(16,11,8,0.72)'; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w + 8, y - 11); ctx.lineTo(x + w - 8, y - 11); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 8, y + 11); ctx.lineTo(x - w + 8, y + 11); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = '#fff4dc'; ctx.fillText(text, x, y + 0.5); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  function drawHoard(ctx, R, M, Tm, i, pic) {
    const x = Tm.hoard.x, y = Tm.hoard.y * KY, t = R.t, h = pic && pic.hoards.find(q => q.T === Tm);
    ctx.globalAlpha = 0.5; ctx.drawImage(ring(Tm.color), x - 104, y - 62, 208, 124); ctx.globalAlpha = 1;
    if (h) {
      const lamp = d => { const s = pic.lantern; ctx.drawImage(s.cv, x + d - s.ax, y - 10 - s.ay, s.w, s.h); SPR.flame(ctx, x + d + 9, y - 10 - 36, 9, t, d); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.62 + Math.sin(t * 9 + d) * 0.05 + Math.sin(t * 23 + d) * 0.03; ctx.drawImage(SPR.halo('#ffb050'), x + d + 9 - 46, y - 52 - 46, 92, 92); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
      lamp(-88); drawBanner(ctx, x + 38, y - 16, 74, Tm.color, t + i * 2); ctx.drawImage(h.s.cv, x - h.s.ax, y - h.s.ay, h.s.w, h.s.h); lamp(78);
      /* gold catching the light */
      if (!still()) for (let k = 0; k < 3; k++) { const f = (t * 0.6 + k * 0.33 + i * 0.2) % 1, a = Math.sin(f * Math.PI), sx = x - 22 + ((k * 37 + Math.floor(t * 0.6 + k * 0.33) * 23) % 46), sy = y - 14 + ((k * 17 + Math.floor(t * 0.6 + k * 0.33) * 11) % 18); ctx.globalAlpha = a; ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - 5 * a, sy); ctx.lineTo(sx + 5 * a, sy); ctx.moveTo(sx, sy - 5 * a); ctx.lineTo(sx, sy + 5 * a); ctx.stroke(); }
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = Tm.color + '44'; ctx.beginPath(); ctx.ellipse(x, y, 70, 40, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a6f42'; ctx.beginPath(); ctx.ellipse(x, y, 26, 14, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8c274'; for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.ellipse(x - 14 + k * 3.6, y - 6 + Math.sin(k * 2.7) * 4, 3.4, 2, 0, 0, TAU); ctx.fill(); }
    }
    /* the player's name floats above their hoard, so every side of a multi-team Brawl is named on the field */
    if (Tm.name) label(ctx, x, y - 106, Tm.name, Tm.color);
  }

  /* ---------------- resource orbs and morsels ---------------- */
  function drawOrb(ctx, R, M, o) {
    const age = M.time - o.t0 + (M.acc || 0); if (age > 3 || age < 0) return;
    const col = SP.ELEMENT_COLORS[o.el] || '#ffffff', T = M.teams[o.team], h = T && T.hoard, f = clamp((age - 0.75) / 1.1, 0, 1), e = f * f * (3 - 2 * f);
    const y0 = o.y * KY - Math.min(1, age * 3) * 34 - Math.sin(age * 3 + o.x) * 4;
    const x = h ? lerp(o.x, h.x, e) : o.x, y = h ? lerp(y0, h.y * KY - 20, e) - Math.sin(e * Math.PI) * 26 : y0, s = (11 + Math.sin(age * 8) * 1.5) * Math.min(1, age * 5) * (1 - clamp((f - 0.85) / 0.15, 0, 1));
    if (s <= 0.2) return;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9; ctx.drawImage(SPR.halo(col), x - s * 3, y - s * 3, s * 6, s * 6); ctx.drawImage(SPR.glow(col), x - s, y - s, s * 2, s * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, s * 0.95, s * 0.3, age * 2, 0, TAU); ctx.stroke();
    if (f > 0 && Math.random() < 0.3) R.add({ k: 'g', x, y: y / KY, z: 0, life: 0.45, col, s0: 4, s1: 0.5, a: 0.7 });
  }
  function drawPickup(ctx, R, pk) {
    const bob = Math.sin(R.t * 2.4 + pk.id) * 2, x = pk.x, y = pk.y * KY + bob - 4;
    ctx.fillStyle = 'rgba(8,8,20,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, pk.y * KY + 4, 9, 3.2, 0, 0, TAU); ctx.fill();
    if (pk.kind === 'food') {
      const g = ctx.createRadialGradient(x - 3, y - 3, 0, x, y, 9); g.addColorStop(0, '#d9a860'); g.addColorStop(1, '#5e3f1c'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 8, 6, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b8d67a'; ctx.beginPath(); ctx.ellipse(x + 3, y - 5, 5, 2.6, -0.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#86a84c'; ctx.beginPath(); ctx.ellipse(x - 2, y - 6, 4, 2, 0.5, 0, TAU); ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(SPR.halo('#c48ae8'), x - 20, y - 20, 40, 40); const s = 7 + Math.sin(R.t * 4 + pk.id) * 1.4; ctx.drawImage(SPR.glow('#c48ae8'), x - s, y - s, s * 2, s * 2); ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#ecd8ff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 5, R.t * 3, R.t * 3 + 4); ctx.stroke();
    }
  }

  /* ---------------- relics (one per side): a cut crystal in a ring of metal ---------------- */
  function drawRelic(ctx, R, M, rl) {
    const t = R.t, own = M.teams[rl.ownerTeam] ? M.teams[rl.ownerTeam].color : '#cbb8f0', held = rl.carrier != null, car = held && M.creatures.find(c => c.id === rl.carrier || c === rl.carrier), a = car && R.anims.get(car);
    const x = a ? a.x : rl.x, gy = (a ? a.y : rl.y) * KY, lift = held ? (car ? look(car) * 1.7 : 30) : 24 + Math.sin(t * 1.9) * 4, y = gy - lift;
    if (!held) {
      ctx.fillStyle = 'rgba(8,8,22,0.4)'; ctx.beginPath(); ctx.ellipse(x + 7, gy + 5, 19, 7, 0.1, 0, TAU); ctx.fill();
      const g = ctx.createLinearGradient(x - 15, 0, x + 15, 0); g.addColorStop(0, '#d8ccb4'); g.addColorStop(0.5, '#8d8272'); g.addColorStop(1, '#443c44'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, gy + 3, 16, 7, 0, 0, Math.PI); ctx.lineTo(x - 13, gy - 5); ctx.ellipse(x, gy - 5, 13, 5, 0, Math.PI, 0, true); ctx.lineTo(x + 16, gy + 3); ctx.fill();
      ctx.fillStyle = '#efe4cc'; ctx.beginPath(); ctx.ellipse(x, gy - 5, 13, 5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.6; ctx.fillStyle = own; ctx.beginPath(); ctx.ellipse(x, gy - 5, 9, 3.3, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75 + Math.sin(t * 2.6) * 0.1; ctx.drawImage(SPR.halo('#b79af0'), x - 44, y - 44, 88, 88); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(x, y);
    /* the far half of the metal ring, the crystal, then the near half */
    const rg = (s, e) => { ctx.strokeStyle = '#6d5526'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.ellipse(0, 1, 17, 5.6, 0.32 + Math.sin(t) * 0.1, s, e); ctx.stroke(); ctx.strokeStyle = '#ffe6a4'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(-0.4, 0.2, 17, 5.6, 0.32 + Math.sin(t) * 0.1, s, e); ctx.stroke(); };
    rg(Math.PI, TAU);
    const N = 6, H = 19, W = 9.5, sp = t * 0.9;
    for (let i = 0; i < N; i++) {
      const a0 = sp + i / N * TAU, a1 = sp + (i + 1) / N * TAU, m = (a0 + a1) / 2; if (Math.sin(m) < 0) continue;
      const x0 = Math.cos(a0) * W, x1 = Math.cos(a1) * W, L = 0.5 - Math.cos(m) * 0.6, c = SPR.shade(i % 2 ? '#9a7ae0' : own, Math.round(L * 90 - 20));
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -H); ctx.lineTo(x0, -4); ctx.lineTo(x1, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = SPR.shade(c.slice(0, 7), -34); ctx.beginPath(); ctx.moveTo(0, H * 0.8); ctx.lineTo(x0, -4); ctx.lineTo(x1, -4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,250,255,0.55)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -H); ctx.lineTo(x0, -4); ctx.lineTo(0, H * 0.8); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(SPR.glow('#d8c4ff'), -9, -14, 14, 14); ctx.globalCompositeOperation = 'source-over';
    rg(0, Math.PI); ctx.restore();
  }

  /* ---------------- creatures ---------------- */
  function drawCreature(ctx, R, M, c, dset, zik) {
    const a = R.anims.get(c), r = look(c);
    let alpha = 1, state = c.dead ? 'death' : c.state;
    if (c.dead) { alpha = clamp(1.25 - (M.tick - c.deadTick + (M.acc || 0) / 0.05) / 40, 0, 1); if (alpha <= 0) return; }
    else if (c.tetherFrac > 0.8) alpha = Math.max(0.12, 1 - (c.tetherFrac - 0.8) / 0.2);      // tether fade per design doc
    if (c.camoUntil > M.tick) alpha *= 0.35;
    const biolumOn = dset.bioluminescence && ((c.sp.features.biolum && c.speciesId !== 'rubbermcfly') || c.sp.features.biolumTail || (c.speciesId === 'rubbermcfly' && zik) || c.sp.features.glow);
    /* a mounted rider is drawn seated on its mount's back, with a quick hop-up when it first climbs on */
    let x = a.x, y = a.y * KY - r * 0.3, sz = 1, grow = 1;
    if (c.riding) {
      const rr = (c.rideR || c.radius) * 1.3 + 16, p = clamp((M.tick - (c.mountedAt || 0)) / 7, 0, 1), e = 1 - (1 - p) * (1 - p);
      y -= rr * 0.86 * e + Math.sin(p * Math.PI) * rr * 0.35; sz = 0.82;
    }
    /* thrown in as a token: it flies, lands, cracks open with light, and the creature rises out of it */
    if (a.born < 9 && a.from) {
      const F = 0.36;
      if (a.born < F) {
        const f = a.born / F, tx = lerp(a.from.x, x, f), ty = lerp(a.from.y * KY - 20, a.y * KY, f), hgt = Math.sin(f * Math.PI) * 92;
        ctx.fillStyle = 'rgba(8,8,20,' + (0.2 + f * 0.2) + ')'; ctx.beginPath(); ctx.ellipse(tx + hgt * 0.5, ty + hgt * 0.2, 11, 4, 0, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(SPR.halo((M.teams[c.team] || {}).color || '#d9b87a'), tx - 32, ty - hgt - 32, 64, 64); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        SPR.drawCoin(ctx, tx, ty - hgt, 13, R.t * 5, c.sp, {});
        if (Math.random() < 0.7) R.add({ k: 'g', x: tx, y: ty / KY, z: hgt, life: 0.35, col: '#ffd98a', s0: 5, s1: 1, a: 0.7 });
        return;
      }
      if (!a.landed) { a.landed = true; const col = SP.ELEMENT_COLORS[c.sp.element] || '#ffe0a0', k = 0.6 + r / 40; R.burst('dust', a.x, a.y + r * 0.4, 0, k, '#b8a684'); R.burst('ring', a.x, a.y, 0, k * 1.2, '#ffe6b0'); R.burst('light', a.x, a.y, 6, k, col); R.add({ k: 'g', x: a.x, y: a.y, z: r * 0.5, s0: r, s1: r * 2.6, life: 0.4, col, a: 1 }); if (c.radius >= 26) R.jolt(5); }
      const f = clamp((a.born - F) / 0.46, 0, 1); sz *= clamp(backOut(f), 0.05, 1.2); grow = f;
      const w = r * 1.5 * (1 - f); if (w > 0.5) { const top = y - r * 2.6, g = ctx.createLinearGradient(0, a.y * KY + r * 0.5, 0, top); g.addColorStop(0, 'rgba(255,240,200,' + 0.75 * (1 - f) + ')'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w, a.y * KY + r * 0.4); ctx.lineTo(x - w * 0.5, top); ctx.lineTo(x + w * 0.5, top); ctx.lineTo(x + w, a.y * KY + r * 0.4); ctx.fill(); }
      if (f < 0.55) state = 'dormant';
    }
    ctx.save();
    ctx.translate(x, y + r * 0.9 * (1 - sz));
    /* struck: knocked back a little, then it settles */
    if (a.hurt < 0.3 && !c.dead) { const f = a.hurt / 0.3; ctx.translate(a.hdir * Math.sin(f * Math.PI) * (1 - f) * r * 0.4 * (a.hpow || 0.5), 0); }
    const T = M.teams[c.team], seal = T ? T.seal : null;
    SPR.draw(ctx, {
      sp: c.sp, r: r * sz, state,
      indiv: c.tok && DYA.token.physique ? DYA.token.physique(c.tok) : null,
      t: R.t, phase: c.animPhase, facing: c.facing, turn: Math.abs(a.turn) < 0.14 ? (a.turn < 0 ? -0.14 : 0.14) : a.turn,
      teamColor: null, seal: dset.sealBadges ? seal : null, sealBadge: dset.sealBadges,
      alpha, shimmer: dset.holographic && !c.dead, biolum: biolumOn, heat: c.heat, swarmFrac: c.swarmFrac,
      /* the mount does NOT draw the generic acorn rider — its real rider (Archer, Spear, Keilia…) is
         drawn as its own creature, seated above */
      heads: c.headsLeft, hasRider: !!c.hasRider && !c.riderUnit,
      charged: c.mem && c.mem.charge >= 1, hasRelic: !!c.carryingRelic,
      creature: c,   // read-only, for character looks (e.g. hit flash)
      anim: a, glowIn: grow < 1 ? 1 - grow : 0, cast: true, frame: R.frames, every: (a.sp > 26 || a.wind > 0.05 || a.strike < 0.5 || a.hurt < 0.4 ? 2 : 4) + (R.load || 0) + (M.creatures.length > 26 ? 1 : 0),
    });
    ctx.restore();
    /* dust from running feet */
    if (dset.particles && !c.dead && c.state === 'run' && a.sp > 60 && !(c.sp.tags || []).includes('flyer') && Math.random() < 0.06 + c.radius * 0.003) R.add({ k: 'd', x: a.x - a.turn * r * 0.6, y: a.y + r * 0.6, vx: -a.turn * 14, vz: 8, life: 0.7, col: '#b8a684', s0: r * 0.22, s1: r * 0.7, a: 0.35, v: Math.random() * 4 });
  }
  /* rings, in the side's colour, under everything that stands */
  Renderer.prototype.drawRings = function (ctx) {
    const M = this.match;
    for (const c of M.creatures) {
      if (c.dead || c.inHut || c.onTower || c.riding) continue; const a = this.anims.get(c); if (!a || (a.born < 0.4)) continue;
      const T = M.teams[c.team], col = M.mode === 'hunt' && c.team === 1 ? '#9c3a3a' : T ? T.color : null; if (!col) continue;
      const r = look(c) * 1.32, y = a.y * KY + look(c) * 0.52; ctx.globalAlpha = c.camoUntil > M.tick ? 0.2 : 0.62; ctx.drawImage(ring(col), a.x - r, y - r * 0.44, r * 2, r * 0.88);
      if (T && T.seal && c.radius > 12) { ctx.save(); ctx.globalAlpha = 0.24; ctx.translate(a.x, y); ctx.scale(1, 0.44); SPR.drawSeal(ctx, 0, 0, r * 0.7, T.seal); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  };

  /* health bars and small signs above heads */
  function drawBars(ctx, R, M, dset) {
    for (const c of M.creatures) {
      if (c.dead || c.inHut || c.onTower) continue;
      const a = R.anims.get(c); if (!a || a.born < 0.8) continue; const r = look(c), x = a.x, top = a.y * KY - r * 1.75 - 6;
      /* a mounted rider shows no bar: it can't be hit up there, and the mount carries the pair's */
      if (!c.riding && c.hp < c.maxHp && !c.sp.tags.includes('inert')) {
        const w = Math.max(30, r * 1.7), h = c.isBoss ? 7 : 5, f = clamp(c.hp / c.maxHp, 0, 1), g = clamp(a.ghost / c.maxHp, 0, 1), y = top - h;
        ctx.fillStyle = 'rgba(14,9,6,0.82)'; ctx.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, h + 3);
        ctx.fillStyle = '#fff2d8'; ctx.fillRect(x - w / 2, y, w * g, h);
        const col = dset.colorblind ? (f > 0.4 ? '#3ba7e1' : '#e8d24a') : (f > 0.55 ? '#5fc25a' : f > 0.25 ? '#e2b53a' : '#d4474c');
        ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * f, h); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x - w / 2, y, w * f, h * 0.36);
        const T = M.teams[c.team]; if (T) { ctx.fillStyle = T.color; ctx.beginPath(); ctx.moveTo(x - w / 2 - 7, y + h / 2); ctx.lineTo(x - w / 2 - 2.5, y - 1.5); ctx.lineTo(x - w / 2 + 2, y + h / 2); ctx.lineTo(x - w / 2 - 2.5, y + h + 1.5); ctx.fill(); }
      }
      if (c.isBoss) { ctx.font = 'bold 20px serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#1a0c0a'; ctx.strokeText('☠', x, top - 12); ctx.fillStyle = '#ffe8d8'; ctx.fillText('☠', x, top - 12); ctx.textAlign = 'left'; }
      if (c.stunnedUntil > M.tick) for (let i = 0; i < 3; i++) { const q = R.t * 4 + i * TAU / 3, sx = x + Math.cos(q) * r * 0.8, sy = top + 8 + Math.sin(q) * r * 0.22; ctx.save(); ctx.translate(sx, sy); ctx.rotate(q); ctx.fillStyle = '#ffe88a'; ctx.beginPath(); for (let j = 0; j < 10; j++) { const u = j / 10 * TAU, s = j % 2 ? 2 : 5; ctx.lineTo(Math.cos(u) * s, Math.sin(u) * s); } ctx.fill(); ctx.restore(); }
    }
  }

  /* ---------------- shots ---------------- */
  function drawShots(ctx, R, M) {
    const al = clamp((M.acc || 0) / 0.05, 0, 1), now = R.frames;
    for (const p of M.projectiles) {
      let q = R.shots.get(p); if (!q) { q = { px: p.x - p.vx * 0.05, py: p.y - p.vy * 0.05, x: p.x, y: p.y, tick: M.tick }; R.shots.set(p, q); }
      if (q.tick !== M.tick) { q.px = q.x; q.py = q.y; q.x = p.x; q.y = p.y; q.tick = M.tick; } q.seen = now; q.p = p;
      const x = q.dx = lerp(q.px, q.x, al), wy = q.dy = lerp(q.py, q.y, al), y = wy * KY - 6, a = Math.atan2(p.vy * KY, p.vx);
      if (p.type === 'jet') {
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(SPR.halo('#58b8e8'), x - 22, y - 22, 44, 44); ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); const g = ctx.createLinearGradient(-34, 0, 9, 0); g.addColorStop(0, 'rgba(150,220,250,0)'); g.addColorStop(1, 'rgba(228,250,255,0.95)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-36, 0); ctx.quadraticCurveTo(-6, -8, 7, -6); ctx.arc(5, 0, 6, -1.2, 1.2); ctx.quadraticCurveTo(-6, 8, -36, 0); ctx.fill(); ctx.restore();
        if (Math.random() < 0.6) R.add({ k: 'c', x, y: wy, z: 8, vx: rnd(-20, 20), vy: rnd(-20, 20), vz: rnd(10, 50), g: 300, life: 0.4, col: '#c8efff', s0: rnd(1, 2), rot: 0, vr: 0 });
        continue;
      }
      const big = p.type === 'hanii', L = big ? 30 : 19;
      ctx.strokeStyle = 'rgba(8,8,20,0.3)'; ctx.lineWidth = big ? 3 : 2; ctx.beginPath(); ctx.moveTo(x + 9 - Math.cos(a) * L, wy * KY + 11 - Math.sin(a) * L); ctx.lineTo(x + 9, wy * KY + 11); ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      const tr = ctx.createLinearGradient(-L * 2.6, 0, 0, 0); tr.addColorStop(0, 'rgba(255,240,206,0)'); tr.addColorStop(1, big ? 'rgba(255,226,160,0.62)' : 'rgba(255,244,214,0.42)'); ctx.fillStyle = tr; ctx.beginPath(); ctx.moveTo(-L * 2.6, 0); ctx.lineTo(0, -2.4); ctx.lineTo(0, 2.4); ctx.fill();
      ctx.strokeStyle = '#4a3018'; ctx.lineWidth = big ? 3.4 : 2.4; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(3, 0); ctx.stroke(); ctx.strokeStyle = '#c89a5c'; ctx.lineWidth = big ? 1.4 : 1; ctx.beginPath(); ctx.moveTo(-L, -0.7); ctx.lineTo(3, -0.7); ctx.stroke();
      ctx.fillStyle = '#f4f6fa'; ctx.beginPath(); ctx.moveTo(big ? 15 : 9, 0); ctx.lineTo(1, big ? -4.6 : -3.2); ctx.lineTo(3, 0); ctx.fill(); ctx.fillStyle = '#8e96a4'; ctx.beginPath(); ctx.moveTo(big ? 15 : 9, 0); ctx.lineTo(1, big ? 4.6 : 3.2); ctx.lineTo(3, 0); ctx.fill();
      if (!big) { ctx.fillStyle = (M.teams[p.team] || {}).color || '#eee'; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L - 4, -3.4); ctx.lineTo(-L + 3, -3.4); ctx.lineTo(-L + 6, 0); ctx.lineTo(-L + 3, 3.4); ctx.lineTo(-L - 4, 3.4); ctx.fill(); }
      ctx.restore();
    }
    for (const [p, q] of R.shots) if (q.seen !== now) { R.shots.delete(p); if (q.dx != null && q.p.x > 4 && q.p.x < M.world.w - 4) { if (p.type === 'jet') { R.burst('hit', q.dx, q.dy, 8, 0.8, '#7fd0f4'); R.burst('light', q.dx, q.dy, 4, 0.6, '#7fd0f4'); } else R.burst('chips', q.dx, q.dy, 8, p.type === 'hanii' ? 0.7 : 0.35, '#c89a5c'); } }
  }

  /* a push to the camera; engine/fx/camera_shake.js turns it into movement */
  Renderer.prototype.jolt = function (p) { if (DYA.ui && DYA.ui.buzz) DYA.ui.buzz(p); this.kick = Math.max(this.kick || 0, p); };
  /* hold the picture on a heavy blow */
  Renderer.prototype.freeze = function (sec) { if (still() || this.t - this.lastHold < 0.7) return; this.lastHold = this.t; this.hold = Math.min(0.09, sec); };

  /* first sight of each new effect: throw its particles once */
  function readEffects(R, M, dset) {
    for (const e of M.effects) {
      if (R.seenFx.has(e)) continue; R.seenFx.add(e);
      if (M.time - e.t0 > 0.4) continue;
      switch (e.type) {
        case 'shurgredan': R.jolt(16); R.burst('chips', e.x, e.y, 6, 2.2, '#8a7a5c'); R.burst('dust', e.x, e.y, 0, 2.4, '#b8a684'); R.burst('ring', e.x, e.y, 0, 3, '#fff0c0'); break;
        case 'heal': R.burst('light', e.x, e.y, 0, 1, '#7ae88a'); break;
        case 'teleport': R.burst('light', e.x, e.y, 4, 0.9, '#9a6af0'); R.burst('shock', e.x, e.y, 10, 0.6, '#c8a8ff'); break;
        case 'electric': R.burst('hit', e.x, e.y, 12, 1.1, '#7ec8e3'); R.jolt(2.5); break;
        case 'swarmBurst': for (let i = 0; i < 22; i++) { const a = Math.random() * TAU, v = rnd(60, 190); R.add({ k: 'c', x: e.x, y: e.y, z: 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: rnd(20, 110), g: 160, life: rnd(0.5, 1), col: ['#c2b23a', '#3b9ae1', '#e8842c', '#4caf50'][i % 4], s0: 2, rot: 0, vr: 9 }); } break;
        case 'buff': if (Math.random() < 0.7) R.burst('light', e.x, e.y, 2, 0.6, '#ffd860'); break;
        case 'plant': R.burst('dust', e.x, e.y, 0, 0.6, '#8a7450'); R.burst('light', e.x, e.y, 0, 0.5, '#a8dc78'); break;
        case 'steal': for (let i = 0; i < 6; i++) R.add({ k: 'c', x: e.x, y: e.y, z: 4, vx: rnd(-50, 50), vy: rnd(-20, 20), vz: rnd(80, 170), g: 420, life: 0.8, col: i % 2 ? '#ffe09a' : '#d9a23a', s0: 2.4, rot: 0, vr: 10 }); break;
        case 'headLost': R.burst('light', e.x, e.y, 10, 1.2, '#e8f0ff'); R.jolt(3); break;
        case 'bogForm': R.burst('dust', e.x, e.y, 0, 0.9, '#9ac23a'); break;
      }
    }
  }

  /* ---------------- structures ---------------- */
  /* masonry: rows of blocks, each a little different, lit from the left */
  function blocks(g, x, y, w, h, col, seed, bh) {
    const rng = new U.Rng(seed + 1), H = bh || 6; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = SPR.shade(col, -62); g.fillRect(x, y, w, h);
    for (let r = 0, yy = y; yy < y + h; yy += H, r++) for (let xx = x - (r % 2) * H * 0.9; xx < x + w;) { const bw = H * (1.3 + rng.next() * 1.1), u = (xx + bw / 2 - x) / w, L = Math.round(34 - u * 74 + (rng.next() - 0.5) * 24 - (yy - y) / h * 12); g.fillStyle = SPR.shade(col, L); g.fillRect(xx + 0.5, yy + 0.5, bw - 1, H - 1); g.fillStyle = SPR.shade(col, L + 26); g.fillRect(xx + 0.5, yy + 0.5, bw - 1, 1); xx += bw; }
    g.restore();
  }
  function roof(g, x, y, w, h, col) { const n = 9; for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; g.fillStyle = SPR.shade(col, Math.round(40 - u * 92 + (i % 2) * 8)); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - w / 2 + w * u, y); g.lineTo(x - w / 2 + w * v + 0.4, y); g.fill(); } g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - w / 2, y, w, 2.5); }
  const built = {};
  /* one picture per kind of building; ax, ay is its foot */
  function building(key, w, h, ax, ay, fn) {
    if (built[key]) return built[key];
    const k = 2, cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); const g = cv.getContext('2d'); g.scale(k, k); g.translate(ax, ay); fn(g); return (built[key] = { cv, ax, ay, w, h });
  }
  function drawStructure(ctx, s, M, R) {
    const t = R.t, ST = DYA.stage, teamCol = M.teams[s.team] ? M.teams[s.team].color : '#999999', up = !!s.upgraded;
    ctx.translate(s.x, s.y * KY); let barTop = -50;
    const shadow = b => { if (ST && R.pic) ST.castShadow(ctx, b, 0, 0, 1, 0.42); else { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(8, 3, b.w * 0.5, 8, 0, 0, TAU); ctx.fill(); } };
    const place = b => { shadow(b); ctx.drawImage(b.cv, -b.ax, -b.ay, b.w, b.h); };
    const flag = (x, y, h) => { ctx.strokeStyle = '#3c2a1c'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke(); for (let i = 0; i < 5; i++) { const u = i / 5, v = (i + 1) / 5, q = z => Math.sin(t * 5 - z * 4 + s.x) * z * 2.2; ctx.fillStyle = SPR.shade(teamCol, Math.round(16 - Math.cos(t * 5 - u * 4 + s.x) * 26 * u)); ctx.beginPath(); ctx.moveTo(x + u * 17, y - h + q(u) + u * 2.6); ctx.lineTo(x + v * 17 + 0.3, y - h + q(v) + v * 2.6); ctx.lineTo(x + v * 17 + 0.3, y - h + 10 + q(v) - v * 2.6); ctx.lineTo(x + u * 17, y - h + 10 + q(u) - u * 2.6); ctx.fill(); } };
    const lit = (x, y, r) => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + Math.sin(t * 8 + x + s.x) * 0.06; ctx.drawImage(SPR.halo('#ffb050'), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
    if (s.kind === 'tower' || s.kind === 'cone') {
      const cap = s.capacity || 1, occ = s.occupants ? s.occupants.length : 0, bw = 22 + cap * 7, bh = 48 + cap * 9;
      /* how far it can shoot: a faint line on the ground, or a forward cone */
      ctx.save(); ctx.scale(1, KY);
      if (s.kind === 'cone') {
        const cr = s.coneRange || s.far || 120, h = s.coneHalf || 0.6, d = s.coneDir || 0, g = ctx.createRadialGradient(0, 0, 6, 0, 0, cr); g.addColorStop(0, teamCol + '3c'); g.addColorStop(1, teamCol + '00');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, cr, d - h, d + h); ctx.closePath(); ctx.fill(); ctx.strokeStyle = teamCol + '44'; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 6; ctx.strokeStyle = teamCol + '22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, s.far || 240, 0, TAU); ctx.stroke();
        ctx.strokeStyle = teamCol + (up ? '4a' : '34'); ctx.beginPath(); ctx.arc(0, 0, s.close || 80, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
      const b = building('t' + cap + up, bw + 34, bh + 66, bw / 2 + 17, bh + 54, g => {
        const c = up ? '#c2ab7c' : '#8d7d66', a = bw / 2;
        g.fillStyle = SPR.shade(c, -70); g.beginPath(); g.ellipse(0, 2, a + 7, 6, 0, 0, TAU); g.fill();
        blocks(g, -a, -bh, bw, bh + 3, c, cap * 7 + (up ? 3 : 0));
        blocks(g, -a - 5, -9, bw + 10, 13, SPR.shade(c, -10), 5); if (up) { blocks(g, -a - 6, -bh * 0.5, 7, bh * 0.5, c, 9); blocks(g, a - 1, -bh * 0.5, 7, bh * 0.5, SPR.shade(c, -40), 11); }
        g.fillStyle = '#1a1410'; g.beginPath(); g.moveTo(-5, 3); g.lineTo(-5, -12); g.arc(0, -12, 5, Math.PI, 0); g.lineTo(5, 3); g.fill();
        g.fillStyle = '#ffce78'; g.fillRect(-1.4, -bh * 0.62, 2.8, 9);
        blocks(g, -a - 6, -bh - 11, bw + 12, 13, SPR.shade(c, 4), 21); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-a - 1, -bh + 2, bw + 2, 3);
        if (up) blocks(g, -a + 2, -bh - 25, bw - 4, 15, c, 31);
        const dt = up ? -bh - 25 : -bh - 11, cw = up ? bw - 4 : bw + 12; for (let i = 0; i * 8 < cw - 3; i++) blocks(g, -cw / 2 + i * 8, dt - 6, 5, 7, SPR.shade(c, 8), 40 + i, 7);
        if (up) { g.strokeStyle = '#ecc25e'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-a - 6, -bh + 2); g.lineTo(a + 6, -bh + 2); g.moveTo(-a + 2, -bh - 10); g.lineTo(a - 2, -bh - 10); g.stroke(); }
      });
      place(b); const deck = up ? -bh - 31 : -bh - 17, manned = Math.max(occ, s.permManned || 0);
      /* one small archer on the deck for each seat taken; an empty seat stays a dark notch */
      for (let i = 0; i < cap; i++) { const x = -((cap - 1) * 5.5) + i * 11; if (i < manned) { const y = deck - 1 + Math.sin(t * 2 + i) * 0.6; SPR.drawMiniAcorn(ctx, x, y, 7, t, '#c8a05c', '#6d4a2e'); ctx.fillStyle = teamCol; ctx.fillRect(x - 3.4, y + 2, 6.8, 2); } else { ctx.fillStyle = 'rgba(20,14,10,0.6)'; ctx.beginPath(); ctx.arc(x, deck + 2, 2.4, 0, TAU); ctx.fill(); } }
      flag(bw / 2 + 2, deck + 6, 22); if (up) flag(-bw / 2 - 2, deck + 6, 22); lit(0, -bh * 0.55, 20); barTop = deck - 24;
    } else if (s.kind === 'wallTower') {
      const th = up ? 46 : 36; ctx.save(); ctx.scale(1, KY); ctx.strokeStyle = teamCol + '2c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, s.range || 50, 0, TAU); ctx.stroke(); ctx.restore();
      place(building('w' + up, 46, th + 24, 23, th + 16, g => { const c = up ? '#b8a37a' : '#84765f'; g.fillStyle = SPR.shade(c, -70); g.beginPath(); g.ellipse(0, 2, 17, 5, 0, 0, TAU); g.fill(); blocks(g, -12, -th, 24, th + 3, c, 3); blocks(g, -15, -th - 6, 30, 9, SPR.shade(c, 6), 4); for (let i = 0; i < 4; i++) blocks(g, -15 + i * 8.3, -th - 12, 5, 7, SPR.shade(c, 10), 6 + i, 7); g.fillStyle = '#ffce78'; g.fillRect(-1.2, -th + 9, 2.4, 10); if (up) { g.strokeStyle = '#ecc25e'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-15, -th + 3); g.lineTo(15, -th + 3); g.stroke(); } }));
      ctx.fillStyle = teamCol; ctx.fillRect(-5, -th + 22, 10, 7); if (up) flag(13, -th - 6, 18); lit(0, -th + 14, 14); barTop = -th - (up ? 34 : 22);
    } else if (s.isHut) {
      const l2 = s.level >= 2;
      place(building('h' + l2, 104, 84, 52, 72, g => {
        if (l2) { blocks(g, -36, -36, 72, 40, '#a39a88', 8, 7); for (let i = 0; i < 6; i++) blocks(g, -38 + i * 13, -45, 9, 10, '#b2a996', 20 + i, 9); g.strokeStyle = '#ecc25e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-37, -35); g.lineTo(37, -35); g.stroke(); }
        else { for (let i = 0; i < 8; i++) { const L = 24 - i * 9; g.fillStyle = SPR.shade('#8a6a44', L); g.fillRect(-32 + i * 8, -28, 7.4, 32); g.fillStyle = SPR.shade('#8a6a44', L + 18); g.fillRect(-32 + i * 8, -28, 1, 32); } roof(g, 0, -26, 82, 30, '#7a5636'); }
        g.fillStyle = '#20160e'; g.beginPath(); g.moveTo(-9, 4); g.lineTo(-9, -14); g.arc(0, -14, 9, Math.PI, 0); g.lineTo(9, 4); g.fill(); g.fillStyle = 'rgba(255,186,92,0.75)'; g.beginPath(); g.ellipse(0, -5, 5, 8, 0, 0, TAU); g.fill();
        for (const x of [-22, 22]) { g.fillStyle = '#ffcf80'; g.fillRect(x - 4, -18, 8, 7); g.fillStyle = '#3a281a'; g.fillRect(x - 0.6, -18, 1.2, 7); g.fillRect(x - 4, -15, 8, 1); }
      }));
      lit(0, -6, 34); flag(0, l2 ? -44 : -52, l2 ? 26 : 18); barTop = l2 ? -78 : -76; if (l2) { ctx.fillStyle = '#ffe9b4'; ctx.font = 'bold 9px Georgia'; ctx.fillText('II', 5, -61); }
    } else if (s.type === 'wall') {
      /* a battlemented stone wall; merlons stand along the enemy-facing side, gold-trimmed at Level 2 */
      const w = s.w || 24, h = s.h || 84, vert = s.vertical !== false, face = s.face || 1, tall = 24, c = up ? '#c6bda8' : '#948b7c';
      place(building(['W', w, h, vert, face, up].join(), w + 30, h * KY + tall + 26, w / 2 + 15, h * KY / 2 + tall + 16, g => {
        const H = h * KY, a = w / 2, b = H / 2; g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-a - 2, b - 2, w + 4, 5);
        blocks(g, -a, b - tall, w, tall + 2, SPR.shade(c, -14), Math.round(w + h), 7);                      // the side that faces us
        const g2 = g.createLinearGradient(-a, -b - tall, a, b - tall); g2.addColorStop(0, SPR.shade(c, 38)); g2.addColorStop(1, SPR.shade(c, -6)); g.fillStyle = g2; g.fillRect(-a, -b - tall, w, H);   // the walk along the top
        g.strokeStyle = SPR.shade(c, -44) + '88'; g.lineWidth = 0.8; for (let y = -b - tall + 8; y < b - tall; y += 9) { g.beginPath(); g.moveTo(-a, y); g.lineTo(a, y); g.stroke(); } for (let x = -a + 9; x < a; x += 11) { g.beginPath(); g.moveTo(x, -b - tall); g.lineTo(x, b - tall); g.stroke(); }
        const mer = (x, y) => { blocks(g, x - 4.5, y - 9, 9, 10, SPR.shade(c, 6), Math.round(x * 3 + y), 5); g.fillStyle = SPR.shade(c, 52); g.fillRect(x - 4.5, y - 11, 9, 3); };
        if (vert) { const x = face > 0 ? a - 4 : -a + 4; for (let y = -b - tall + 12; y <= b - tall; y += 15) mer(x, y); } else { const y = face > 0 ? b - tall : -b - tall + 9; for (let x = -a + 6; x <= a - 4; x += 15) mer(x, y); }
        if (up) { g.strokeStyle = '#ecc25e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-a, b - tall + 0.5); g.lineTo(a, b - tall + 0.5); g.stroke(); }
      }));
      ctx.fillStyle = teamCol; const b = h * KY / 2; if (vert) { ctx.fillRect(-4, b - 18, 8, 11); } else for (let x = -w / 2 + 14; x < w / 2 - 6; x += 30) ctx.fillRect(x - 4, b - 18, 8, 11);
      if (s.trapped) { ctx.fillStyle = '#dfe4ec'; ctx.strokeStyle = '#4a4e58'; ctx.lineWidth = 0.6; for (let i = -2; i <= 2; i++) { ctx.beginPath(); if (vert) { const y = i * b * 0.4 - 4, ex = face > 0 ? w / 2 : -w / 2; ctx.moveTo(ex, y - 3); ctx.lineTo(ex + face * 12, y - 1); ctx.lineTo(ex, y + 3); } else { const x = i * w * 0.2; ctx.moveTo(x - 3, b); ctx.lineTo(x, b + face * 11); ctx.lineTo(x + 3, b); } ctx.fill(); ctx.stroke(); } }
      barTop = -b - 42;
    } else if (s.type === 'ward') {
      const rr = (s.radius || 66) * (1 + Math.sin(t * 2.4) * 0.03); ctx.save(); ctx.scale(1, KY);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(SPR.halo(teamCol), -rr * 1.2, -rr * 1.2, rr * 2.4, rr * 2.4); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = teamCol + 'cc'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, rr * 0.86, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#fff4d8'; ctx.font = '13px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let i = 0; i < 10; i++) { ctx.save(); ctx.rotate(i / 10 * TAU + t * 0.25); ctx.translate(0, -rr * 0.93); ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2 + i); ctx.fillText('ᛃᛗᛟᛝᚱ'[i % 5], 0, 0); ctx.restore(); }
      ctx.restore();
      /* the dome above it */
      const g = ctx.createLinearGradient(0, -rr * 0.9, 0, 0); g.addColorStop(0, teamCol + '30'); g.addColorStop(1, teamCol + '04'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.86, 0, Math.PI, TAU); ctx.fill(); ctx.strokeStyle = '#ffffff44'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, rr * 0.97, rr * 0.83, 0, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; barTop = -rr * 0.86 - 10;
    }
    if (s.hp < s.maxHp) { const f = clamp(s.hp / s.maxHp, 0, 1); ctx.fillStyle = 'rgba(14,9,6,0.82)'; ctx.fillRect(-23, barTop - 1, 46, 6); ctx.fillStyle = '#e2b53a'; ctx.fillRect(-22, barTop, 44 * f, 4); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-22, barTop, 44 * f, 1.4); if (f < 0.4) SPR.flame(ctx, -8, barTop + 40, 18, t, s.x); }
  }

  /* ---------------- abilities ---------------- */
  /* a stream of soft lights from (0,0) to (len,0), widening: every breath is made of these */
  function stream(ctx, len, f, t, cols, wide) {
    const head = clamp(f * 2.6, 0, 1), tail = clamp((f - 0.45) * 1.9, 0, 1), n = 20;
    for (let i = 0; i < n; i++) { const u = tail + (head - tail) * (i / (n - 1)), s = (5 + u * wide) * (0.8 + 0.3 * Math.sin(i * 7.1 + t * 21)), y = Math.sin(u * 7 - t * 17 + i) * u * wide * 0.36; ctx.globalAlpha = 0.72 * (1 - u * 0.45) * (1 - f * 0.5); ctx.drawImage(SPR.glow(cols[i % cols.length]), u * len - s, y - s, s * 2, s * 2); }
  }
  const BREATH = { Eldi: ['#ff6a1a', '#ffb52e', '#ff8a24'], Su: ['#3b9ae1', '#8fe0ff', '#5cc0f0'], Fti: ['#e8e08a', '#ffffff', '#c8e8d8'], Ular: ['#8fbf3f', '#cfe86a', '#6a9a34'] };
  function drawEffect(ctx, e, f, R, dset) {
    const t = R.t, x = e.x, y = e.y * KY, inv = 1 - f;
    ctx.save();
    switch (e.type) {
      case 'rock': {     // a thrown stone, arcing over with its shadow running under it
        const rx = lerp(e.x, e.tx, f), gy = lerp(e.y, e.ty, f) * KY, h = Math.sin(f * Math.PI) * 58; ctx.fillStyle = 'rgba(8,8,20,' + (0.4 - h * 0.003) + ')'; ctx.beginPath(); ctx.ellipse(rx + h * 0.5, gy + 6 + h * 0.2, 7, 3, 0, 0, TAU); ctx.fill();
        ctx.translate(rx, gy - h); ctx.rotate(f * 9); ctx.fillStyle = '#5c554c'; ctx.beginPath(); ctx.moveTo(-8, 3); ctx.lineTo(-4, -6); ctx.lineTo(5, -6); ctx.lineTo(8, 3); ctx.lineTo(1, 7); ctx.fill(); ctx.fillStyle = '#b5ac9c'; ctx.beginPath(); ctx.moveTo(-8, 3); ctx.lineTo(-4, -6); ctx.lineTo(5, -6); ctx.lineTo(0, -1); ctx.fill();
        if (f > 0.9) { R._rock = R._rock || new WeakSet(); if (!R._rock.has(e)) { R._rock.add(e); R.burst('chips', e.tx, e.ty, 6, 0.8, '#9a9184'); R.burst('dust', e.tx, e.ty, 0, 0.6, '#b8a684'); } }
        break;
      }
      case 'breath': {
        const dx = e.tx - e.x, dy = (e.ty - e.y) * KY, len = Math.hypot(dx, dy); ctx.translate(x, y - 10); ctx.rotate(Math.atan2(dy, dx)); ctx.globalCompositeOperation = 'lighter';
        const C = BREATH[e.el] || BREATH.Eldi; ctx.globalAlpha = inv * 0.5; ctx.drawImage(SPR.halo(C[0]), -20, -len * 0.4, len * 1.5, len * 0.8); stream(ctx, len, f, t, C, 24);
        if (e.el === 'Eldi') { ctx.globalAlpha = inv; for (let i = 0; i < 5; i++) { ctx.save(); ctx.translate(len * (0.35 + i * 0.14) * clamp(f * 2.6, 0, 1), 6); ctx.rotate(Math.PI / 2 * 0.72); SPR.flame(ctx, 0, 0, 24 + i * 5, t, i * 3); ctx.restore(); } }
        break;
      }
      case 'screech': {
        for (let i = 0; i < 5; i++) { const k = (f * 1.3 - i * 0.12); if (k <= 0 || k > 1) continue; const r = 14 + k * 150; ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = i % 2 ? '#ffe88a' : '#fff8dc'; ctx.lineWidth = 7 * (1 - k) + 1; for (const s of [0, Math.PI]) { ctx.beginPath(); for (let j = -8; j <= 8; j++) { const a = s + j * 0.085, q = r + Math.sin(j * 1.9 + t * 40) * 3; j === -8 ? ctx.moveTo(x + Math.cos(a) * q, y - 14 + Math.sin(a) * q * 0.8) : ctx.lineTo(x + Math.cos(a) * q, y - 14 + Math.sin(a) * q * 0.8); } ctx.stroke(); } }
        break;
      }
      case 'teleport': {     // the Duat opens, a slit of violet dark, and shuts
        const h = 46 * Math.sin(Math.min(1, f * 1.4) * Math.PI), w = 12 * inv; ctx.translate(x, y - 14); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = inv; ctx.drawImage(SPR.halo('#7a4ae8'), -40, -46, 80, 92); ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1; ctx.fillStyle = '#12081e'; ctx.beginPath(); ctx.moveTo(0, -h); ctx.quadraticCurveTo(w, 0, 0, h); ctx.quadraticCurveTo(-w, 0, 0, -h); ctx.fill(); ctx.strokeStyle = '#c9a8ff'; ctx.lineWidth = 1.8; ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.globalAlpha = inv; ctx.strokeStyle = '#a57cf4'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 14 + f * 26 + i * 5, t * 6 + i * 2, t * 6 + i * 2 + 1.5); ctx.stroke(); }
        break;
      }
      case 'shurgredan': {   // the sky answers: three claws of light
        const hit = clamp(f / 0.1, 0, 1), a = f < 0.1 ? 1 : Math.pow(1 - (f - 0.1) / 0.9, 1.6); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y);
        for (let i = -1; i <= 1; i++) for (let p = 0; p < 2; p++) { const w = (p ? 5 : 20) * (0.6 + a * 0.5), top = -900, tx = i * 74 + 90, bx = i * 17; const yy = lerp(top, 6, hit); ctx.globalAlpha = a * (p ? 1 : 0.42); ctx.fillStyle = p ? '#fffbe8' : '#ffb648'; ctx.beginPath(); ctx.moveTo(tx - w * 2, top); ctx.lineTo(tx + w * 2, top); ctx.quadraticCurveTo(tx * 0.4 + bx + w, yy * 0.5, bx + 1, yy); ctx.quadraticCurveTo(tx * 0.4 + bx - w, yy * 0.5, tx - w * 2, top); ctx.fill(); }
        ctx.globalAlpha = a; ctx.drawImage(SPR.glow('#ffd27a'), -120, -78, 240, 156); ctx.globalAlpha = a * 0.7; ctx.drawImage(SPR.halo('#ff9a3a'), -260, -160, 520, 320);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, inv * 2); ctx.strokeStyle = '#3a1c10'; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + 0.3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q + 0.2) * 30, Math.sin(q + 0.2) * 18); ctx.lineTo(Math.cos(q) * 62, Math.sin(q) * 36); ctx.stroke(); }
        break;
      }
      case 'heal': {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = inv; ctx.drawImage(SPR.halo('#6ae08a'), x - 40, y - 34, 80, 56); ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + t * 1.6, px = x + Math.cos(a) * 18, py = y + Math.sin(a) * 8 - f * 38; ctx.globalAlpha = Math.sin(Math.min(1, f * 1.2) * Math.PI) * 0.95; ctx.fillStyle = '#d2ffd0'; ctx.fillRect(px - 1.6, py - 5, 3.2, 10); ctx.fillRect(px - 5, py - 1.6, 10, 3.2); }
        break;
      }
      case 'buff': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = inv * 0.75; for (let i = 0; i < 2; i++) { const k = clamp(f * 1.4 - i * 0.25, 0, 1); ctx.strokeStyle = i ? '#fff2b0' : '#e8c23a'; ctx.lineWidth = 3 * (1 - k) + 0.6; ctx.beginPath(); ctx.ellipse(x, y + 6 - k * 34, 22 - k * 6, 8 - k * 2, 0, 0, TAU); ctx.stroke(); } break;
      case 'tongue': {
        const k = Math.sin(clamp(f * 1.15, 0, 1) * Math.PI), sy = y - 14, ex = lerp(x, e.tx, k), ey = lerp(sy, e.ty * KY - 8, k), mx = (x + ex) / 2, my = (sy + ey) / 2 - 16 * k + Math.sin(t * 30) * 3; ctx.lineCap = 'round';
        for (const [w, c] of [[8, '#7a2c38'], [5.4, '#e07a84'], [1.8, '#ffc6c4']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, sy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke(); } ctx.fillStyle = '#e88a90'; ctx.beginPath(); ctx.arc(ex, ey, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd6d2'; ctx.beginPath(); ctx.arc(ex - 2, ey - 2.4, 2.2, 0, TAU); ctx.fill();
        break;
      }
      case 'dive': {
        const ex = lerp(e.x, e.tx, Math.min(1, f * 1.6)), ey = lerp(e.y, e.ty, Math.min(1, f * 1.6)) * KY - 14, a = Math.atan2(ey - y, ex - x); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fff8e6'; ctx.lineCap = 'round';
        for (let i = -2; i <= 2; i++) { ctx.globalAlpha = inv * (0.5 - Math.abs(i) * 0.12); ctx.lineWidth = 3.4 - Math.abs(i); const ox = -Math.sin(a) * i * 8, oy = Math.cos(a) * i * 8; ctx.beginPath(); ctx.moveTo(x + ox + (ex - x) * f * 0.7, y - 14 + oy + (ey - y + 14) * f * 0.7); ctx.lineTo(ex + ox * 0.6, ey + oy * 0.6); ctx.stroke(); }
        break;
      }
      case 'electric': {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = inv; ctx.drawImage(SPR.halo('#58b8f0'), x - 62, y - 56, 124, 96); const sd = Math.floor(t * 24);
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + (sd % 7) * 0.4; let px = x, py = y - 8; const pts = [[px, py]]; for (let s = 0; s < 5; s++) { px += Math.cos(a) * 11 + (gh(sd + i * 9 + s) - 0.5) * 16; py += Math.sin(a) * 8 + (gh(sd * 3 + i * 5 + s) - 0.5) * 13; pts.push([px, py]); } for (const [w, c] of [[5, 'rgba(70,170,255,0.4)'], [1.6, '#f0fbff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, j) => j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); } }
        break;
      }
      case 'plant': {
        const k = Math.min(1, f * 1.8), h = 26 * backOut(k); ctx.globalAlpha = Math.min(1, inv * 3); ctx.strokeStyle = '#6a9a44'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6, y - h * 0.5, x + 1, y - h); ctx.stroke(); ctx.fillStyle = '#a8d66a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * 6 * k, y - h * 0.86, 7 * k, 3 * k, s * -0.6, 0, TAU); ctx.fill(); }
        break;
      }
      case 'bogForm': ctx.globalAlpha = inv; ctx.strokeStyle = '#c6ec5a'; ctx.lineWidth = 6 * inv + 1; ctx.beginPath(); ctx.ellipse(x, y, f * 56, f * 34, 0, 0, TAU); ctx.stroke(); break;
      case 'biolum': { const col = (e.col || '#68e0e8').slice(0, 7), s = 20 + f * 110; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = inv * 0.85; ctx.drawImage(SPR.halo(col), x - s, y - s * 0.8, s * 2, s * 1.6); ctx.strokeStyle = col; ctx.lineWidth = 4 * inv + 0.6; for (let i = 0; i < 3; i++) { ctx.globalAlpha = inv * (0.8 - i * 0.24); ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, s * (0.9 - i * 0.22)), Math.max(1, s * (0.62 - i * 0.15)), 0, 0, TAU); ctx.stroke(); } break; }
      case 'breathSu': ctx.globalAlpha = inv; for (let i = 0; i < 6; i++) { const bx = x + Math.sin(i * 2.3 + t * 3) * 12, by = y - f * 40 - i * 5, s = 2 + i % 3 * 1.4; ctx.strokeStyle = '#c4ecff'; ctx.lineWidth = 1.2; ctx.fillStyle = 'rgba(110,190,240,0.4)'; ctx.beginPath(); ctx.arc(bx, by, s, 0, TAU); ctx.fill(); ctx.stroke(); } break;
      case 'swarmBurst': ctx.globalAlpha = inv * 0.7; ctx.strokeStyle = '#e8d860'; ctx.lineWidth = 3 * inv + 0.5; ctx.beginPath(); ctx.ellipse(x, y, 10 + f * 96, 6 + f * 58, 0, 0, TAU); ctx.stroke(); break;
      case 'headLost': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = inv; ctx.drawImage(SPR.glow('#cfe0ff'), x - 22, y - 30 - f * 34, 44, 44); break;
    }
    ctx.restore();
  }
  function gh(i) { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); }

  /* ---------------- circular minimap ---------------- */
  Renderer.prototype.drawMinimap = function (ctx2, size) {
    const M = this.match;
    ctx2.clearRect(0, 0, size, size);
    ctx2.save();
    /* circular clip */
    ctx2.beginPath(); ctx2.arc(size / 2, size / 2, size / 2 - 2, 0, TAU); ctx2.clip();
    ctx2.fillStyle = SPR.shade(M.terrain.ground, -25);
    ctx2.fillRect(0, 0, size, size);
    /* the painted field itself, small, from the stage picture */
    const P = this.pic, ST = DYA.stage;
    if (P && ST && P.cv) {
      if (this.mapOf !== P) {
        const k = P.cv.width / (P.cw + 2 * ST.PAD), m = document.createElement('canvas'); m.width = m.height = size; const g = m.getContext('2d'), z = size / M.world.w, hh = M.world.h * z, top = (size - hh) / 2;
        const sx0 = (this.vox + ST.PAD) * k, sy0 = (this.oy + ST.PAD) * k, sw = M.world.w * this.scale * k, sh = M.world.h * KY * this.scale * k;
        g.imageSmoothingQuality = 'high'; g.filter = 'brightness(1.25) saturate(1.15)';
        g.save(); g.translate(0, top); g.scale(1, -1); g.drawImage(P.cv, sx0, sy0, sw, sh * 0.3, 0, 0, size, hh * 0.3); g.restore();
        g.save(); g.translate(0, top + hh); g.scale(1, -1); g.drawImage(P.cv, sx0, sy0 + sh * 0.7, sw, sh * 0.3, 0, -hh * 0.3, size, hh * 0.3); g.restore();
        g.drawImage(P.cv, sx0, sy0, sw, sh, 0, top, size, hh);
        g.filter = 'none'; const v = g.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size / 2); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000a'); g.fillStyle = v; g.fillRect(0, 0, size, size);
        this.mapCv = m; this.mapOf = P;
      }
      ctx2.drawImage(this.mapCv, 0, 0);
    }
    const sx = size / M.world.w, sy = size / M.world.h;
    const s = Math.min(sx, sy);
    const ox = (size - M.world.w * s) / 2, oy = (size - M.world.h * s) / 2;
    /* zones */
    M.zones.forEach(z => {
      ctx2.fillStyle = z.type === 'water' ? '#3b9ae188' : z.type === 'bog' ? '#8fbf3f66' : z.type === 'forest' ? '#3c553088' : '#e8842c66';
      ctx2.beginPath(); ctx2.arc(ox + z.x * s, oy + z.y * s, z.r * s, 0, TAU); ctx2.fill();
    });
    /* hoards */
    M.teams.forEach(T => {
      if (T.controller === 'wild') return;
      ctx2.fillStyle = T.color;
      ctx2.beginPath(); ctx2.arc(ox + T.hoard.x * s, oy + T.hoard.y * s, 5, 0, TAU); ctx2.fill();
    });
    /* relics */
    (M.relics || []).forEach(rl => {
      if (rl.disabled || rl.captured) return;
      ctx2.fillStyle = M.teams[rl.ownerTeam] ? M.teams[rl.ownerTeam].color : '#cbb8f0';
      ctx2.save();
      ctx2.translate(ox + rl.x * s, oy + rl.y * s);
      ctx2.rotate(Math.PI / 4);
      ctx2.fillRect(-3, -3, 6, 6);
      ctx2.restore();
    });
    /* creatures */
    M.creatures.forEach(c => {
      if (c.dead) return;
      ctx2.fillStyle = M.mode === 'hunt' && c.team === 1 ? '#e05252' : (M.teams[c.team] ? M.teams[c.team].color : '#ccc');
      ctx2.beginPath(); ctx2.arc(ox + c.x * s, oy + c.y * s, c.isBoss ? 5 : 3, 0, TAU); ctx2.fill(); ctx2.strokeStyle = '#000b'; ctx2.lineWidth = 1; ctx2.stroke();
    });
    ctx2.restore();
    /* rim */
    ctx2.strokeStyle = '#d9b87a66'; ctx2.lineWidth = 2;
    ctx2.beginPath(); ctx2.arc(size / 2, size / 2, size / 2 - 2, 0, TAU); ctx2.stroke();
  };

  DYA.render = { Renderer };
})();

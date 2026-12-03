// © 2026 Isaac Flake. All Rights Reserved.
// v3s53 (3.39.0): the Leviathan's idle and movement animations (McKay 2026-12-01). Each frame this works out `b.v3an`, which
// v3s38's drawing reads: breathing (the lengths swell and settle), looking round at you, the jaw working (opens a little, snaps
// shut, grinds), the fins rippling faster and wider with speed, the sail rippling down the body, stronger S-waves when it turns,
// the mane's spines lifting when it speeds up or turns. Between attacks (its cruise) it now and then coils round itself for a
// few seconds, or bursts forward with its fins tucked and glides. Everything gets wilder each stage (faster, bigger, more often).
(function (RW) {
  'use strict';
  const E = RW.ent, P = RW.player;
  if (!E || !E.updateBoss) return;
  const isLev = (b) => b && b.v3 && b.segs && !b.mirror && RW.world && RW.world.def && RW.world.def.id === 'rock';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = (a) => { while (a > Math.PI) a -= 6.283; while (a < -Math.PI) a += 6.283; return a; };
  const head = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const rnd = (a, b) => a + Math.random() * (b - a);
  // the body follows the head at its own spacing (measured once from the body)
  function follow(b, from) {
    const G = b.v3gapW || (b.v3gapW = Math.hypot(b.segs[1].x - b.segs[0].x, b.segs[1].y - b.segs[0].y) || 40);
    let x0 = b.x + b.w / 2, y0 = b.y + b.h / 2; if (from) { x0 = b.segs[from - 1].x; y0 = b.segs[from - 1].y; }
    for (const s of b.segs.slice(from || 0)) { const dx = s.x - x0, dy = s.y - y0, d = Math.hypot(dx, dy) || 1; s.x = x0 + dx / d * G; s.y = y0 + dy / d * G; x0 = s.x; y0 = s.y; }
  }
  // McKay: the body follows where the head WAS (its path), not straight toward where it is now. The head's path is kept as a
  // trail of points; every length sits its own distance back along it. A jump (it hides and comes up somewhere else) starts a
  // fresh trail from the body as it lies.
  function trail(b) {
    const G = b.v3gapW || (b.v3gapW = Math.hypot(b.segs[1].x - b.segs[0].x, b.segs[1].y - b.segs[0].y) || 40), h = head(b), n = b.segs.length;
    let T = b.v3trail; const last = T && T[0];
    if (!T || !last || Math.hypot(h.x - last.x, h.y - last.y) > G * 4) { T = b.v3trail = [{ x: h.x, y: h.y }].concat(b.segs.map((q) => ({ x: q.x, y: q.y }))); return; }
    if (Math.hypot(h.x - last.x, h.y - last.y) > 2) T.unshift({ x: h.x, y: h.y }); else { last.x = h.x; last.y = h.y; }
    let i = 0, acc = 0, want = G;
    for (let k = 0; k < T.length - 1 && i < n; k++) { const a = T[k], c = T[k + 1], L = Math.hypot(c.x - a.x, c.y - a.y);
      while (i < n && acc + L >= want) { const u = L ? (want - acc) / L : 0; b.segs[i].x = a.x + (c.x - a.x) * u; b.segs[i].y = a.y + (c.y - a.y) * u; i++; want += G; }
      acc += L; if (i >= n) { T.length = k + 2; break; } }
    if (i < n) follow(b, i);   // the trail is shorter than the body (just started): the rest hangs on as before
  }
  const base = E.updateBoss;
  E.updateBoss = function (dt) {
    const b = E.boss;
    if (!isLev(b) || b.dead) return base.apply(this, arguments);
    const h0 = head(b), a0 = b.ang || 0, r = base.apply(this, arguments);
    if (!E.boss || E.boss !== b || b.dead) return r;
    const W = 1 + 0.3 * ((b.stage || 1) - 1);   // McKay: wilder each stage
    const A = b.v3an || (b.v3an = { look: 0, jaw: 0, jt: rnd(1.5, 3), burst: 0, bt: rnd(4, 7), coil: 0, ct: rnd(16, 22) });
    const idle = b.state === 'cruise' && !(b.v3wind > 0) && !(b.v3stag > 0) && !b.v3xf;
    let h1 = head(b);
    // McKay: gentler turns while it cruises: the head swings round at most about 0.9 rad a second (a bit more in later stages)
    if (idle) { const da = wrap((b.ang || 0) - a0), mx = 0.9 * (0.85 + 0.15 * W) * dt; if (Math.abs(da) > mx) { const d = Math.hypot(h1.x - h0.x, h1.y - h0.y); b.ang = a0 + Math.sign(da) * mx; b.x = h0.x + Math.cos(b.ang) * d - b.w / 2; b.y = h0.y + Math.sin(b.ang) * d - b.h / 2; b.face = Math.cos(b.ang) >= 0 ? 1 : -1; h1 = head(b); } }
    // ---- coil: loops round itself for a few seconds while it waits ----
    if (idle && A.coil <= 0 && A.burst <= 0 && (A.ct -= dt) <= 0) { A.coil = rnd(2.2, 3.2) * (0.8 + 0.2 * W); A.cdir = Math.random() < 0.5 ? -1 : 1; A.ct = rnd(18, 24) / (0.8 + 0.2 * W); }   // McKay: rarely, about every 20 s
    if (A.coil > 0) {
      if (!idle) A.coil = 0;
      else { A.coil -= dt; b.st = Math.max(0, (b.st || 0) - dt);   // holds its cruise while it coils
        const sp = Math.max(160, Math.hypot(h1.x - h0.x, h1.y - h0.y) / Math.max(dt, 1e-3)); b.ang = a0 + A.cdir * 1.6 * (0.8 + 0.2 * W) * dt;
        b.x = h0.x + Math.cos(b.ang) * sp * dt - b.w / 2; b.y = h0.y + Math.sin(b.ang) * sp * dt - b.h / 2; b.face = Math.cos(b.ang) >= 0 ? 1 : -1; follow(b); h1 = head(b); }
    }
    // ---- bursts of speed: fins tucked, it shoots forward, then glides ----
    if (idle && A.burst <= 0 && A.coil <= 0 && (A.bt -= dt) <= 0) { A.burst = 0.6 + 0.9; A.bt = rnd(8, 12) / (0.8 + 0.2 * W); }
    if (A.burst > 0) { A.burst -= dt; const shoot = A.burst > 0.9, k = shoot ? 0.9 * (0.8 + 0.2 * W) : -0.15;   // 0.6 s burst, then a 0.9 s glide
      if (idle) { const d = Math.hypot(h1.x - h0.x, h1.y - h0.y); b.x += Math.cos(b.ang) * d * k; b.y += Math.sin(b.ang) * d * k; follow(b); h1 = head(b); } }
    trail(b); h1 = head(b);
    // ---- what the drawing reads ----
    const spd = Math.hypot(h1.x - h0.x, h1.y - h0.y) / Math.max(dt, 1e-3), turn = Math.abs(wrap((b.ang || 0) - a0)) / Math.max(dt, 1e-3), sk = clamp(spd / 500, 0, 1), bursting = A.burst > 0.9;
    A.wave = 1 + Math.min(0.5, turn * 0.3) * (0.8 + 0.2 * W) + (bursting ? 0.25 : 0); A.wf = 1 + (bursting ? 0.15 : 0) + 0.06 * (W - 1);   // McKay: less frantic
    A.rip = spd > 60 ? 2.2 * (0.8 + 0.2 * W) * (0.4 + sk) : 0;
    A.fa = 1 + 0.7 * sk * (0.8 + 0.2 * W); A.ff = 1 + 0.5 * sk * (0.8 + 0.2 * W); A.tuck = bursting ? 1 : 0;
    A.br = idle ? 0.03 * (0.8 + 0.2 * W) : 0.01; A.brf = 1.1 * (0.85 + 0.15 * W);
    A.flare = bursting || turn > 1.8 || A.coil > 0 ? 1 : 0;
    // looks round at you when it isn't attacking: the head turns toward you a little, and tilts slowly
    let want = 0; if (idle && P && !P.dead) { const p = { x: P.x + 6, y: P.y + 10 }; want = clamp(wrap(Math.atan2(p.y - h1.y, p.x - h1.x) - (b.ang || 0)), -0.18, 0.18) + Math.sin((b.t || 0) * 0.6) * 0.04 * W; }   // McKay: small head turns
    A.look += (want - A.look) * Math.min(1, dt * 1.2);
    // the jaw works now and then: opens a little, snaps shut, or grinds
    if (idle) { if ((A.jt -= dt) <= 0) { A.jk = ['open', 'snap', 'grind'][(Math.random() * 3) | 0]; A.jd = 0; A.jt = rnd(2, 4) / W; }
      if (A.jk) { A.jd += dt; const d = A.jd;
        if (A.jk === 'open') { A.jaw = d < 0.9 ? 2 : 0; if (d > 0.9) A.jk = null; }
        else if (A.jk === 'snap') { A.jaw = d < 0.35 ? 3 : 0; if (d === dt) RW.fx && RW.fx.shake && RW.fx.shake(1.5, 0.1); if (d > 0.35) { A.jk = null; if (RW.audio && RW.audio.sfx) RW.audio.sfx('swing'); } }
        else { A.jaw = Math.floor(d * 10 * W) % 2; if (d > 0.9) { A.jk = null; A.jaw = 0; } } } }
    else { A.jaw = 0; A.jk = null; }
    return r;
  };
  // McKay: zoomed far out (4x+, where the game skips the light layer) the Leviathan still hides in the dark: everything but a
  // pool round you sinks into murky blue-grey haze and then black, so its far lengths are a dim shape with soft edges, and only
  // what your own light reaches is clear (its glowing eye and parts still show: they are drawn after this by v3s40)
  if (RW.fx && RW.fx.drawOver) { const bo = RW.fx.drawOver; RW.fx.drawOver = function (g, cam) {
    const b = E.boss; let ok = false; try { ok = b && !b.dead && isLev(b) && RW.v3zoom && RW.v3zoom.far() && cam && P; } catch (e) { ok = false; }
    if (ok) { const m = g.getTransform(), sx = m.a * (P.x + 6 - cam.x) + m.e, sy = m.d * (P.y + 10 - cam.y) + m.f, R = 13 * (RW.TILE || 16) * m.a, cw = g.canvas.width, ch = g.canvas.height;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const gr = g.createRadialGradient(sx, sy, R * 0.45, sx, sy, R * 2.4);
      gr.addColorStop(0, 'rgba(6,12,20,0)'); gr.addColorStop(0.3, 'rgba(26,42,58,0.45)'); gr.addColorStop(0.65, 'rgba(10,18,28,0.86)'); gr.addColorStop(1, 'rgba(3,5,9,0.96)');
      g.fillStyle = gr; g.fillRect(0, 0, cw, ch); g.restore(); }
    return bo.apply(this, arguments); }; }
})(window.RW);

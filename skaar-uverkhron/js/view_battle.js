// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/view_battle.js
   The battle on screen: a hex field seen at a slant, painted
   for the ground it is fought on, the town walls in a siege,
   creatures that move, strike, shoot and fall, the hero's songs,
   and the controls for whoever's turn it is.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, D = SU.data, S = SU.state, RU = SU.rules, A = SU.art, BT = SU.battle, HX = SU.hex;
  const U = SU.ui, el = U.el, btn = U.btn;
  const BV = SU.battleView = {};
  const BS = SU.battleScene, P = SU.paint;
  const rgba = A.rgba;

  /* control(side) → 'human' | 'ai' | 'remote'; done(report).
     net (online battles): { send(cmd), next() → cmd or null }. Both devices run the same
     battle from the same state; only a person's choices travel, the dice agree. */
  BV.start = function (B, control, done, net) {
    BV.net = net || null;
    BV.B = B; BV.control = control; BV.done = done; BV.anims = []; BV.pos = {}; BV.off = {}; BV.mode = null; BV.hover = null; BV.over = false; BV.G = null; BV.opt = null; BV.paths = null; BV.peek = null; BV.floats = []; BV.cur = null; BS.clear();
    B.units.forEach(u => { u._n = u.n; u._hp = u.hpTop; u._dying = 0; });
    const scr = document.getElementById('battle'); scr.innerHTML = ''; scr.classList.remove('hidden');
    SU.mapView.hidden = true;
    BV.cv = el('canvas', { cls: 'bg' }); scr.appendChild(BV.cv);
    BV.sideL = el('div', { cls: 'bside l panel' }); BV.sideR = el('div', { cls: 'bside r panel' }); scr.appendChild(BV.sideL); scr.appendChild(BV.sideR);
    BV.logEl = el('div', { cls: 'blog' }); scr.appendChild(BV.logEl);
    BV.bar = el('div', { cls: 'bbar' }); scr.appendChild(BV.bar);
    BV.card = el('div', { cls: 'panel unitcard hidden' }); scr.appendChild(BV.card);
    BV.cv.onmousemove = e => { const r = BV.cv.getBoundingClientRect(); BV.mx = e.clientX - r.left; BV.my = e.clientY - r.top; BV.hover = pick(BV.mx, BV.my); const ch = (BV.chips || []).find(c => BV.mx >= c.x && BV.mx <= c.x + c.s && BV.my >= c.y && BV.my <= c.y + c.s); BV.peek = ch ? ch.uid : null; hoverCard(e); };
    BV.cv.onmouseleave = () => { BV.hover = null; BV.card.classList.add('hidden'); };
    BV.cv.onclick = e => { const r = BV.cv.getBoundingClientRect(); click(pick(e.clientX - r.left, e.clientY - r.top), e.clientX - r.left, e.clientY - r.top); };
    BV.cv.oncontextmenu = e => { e.preventDefault(); const B = BV.B, h = BV.hover; const u = B && h && BT.unitAt(B, h.c, h.r); if (!u) return;
      if (u.kind === 'cap') SU.dialogs.captainCard(u.cap); else SU.dialogs.creatureCard(u.cr, { stack: { cr: u.cr, n: u.n, hpTop: u.hpTop } }); };
    drainAnims();
    renderBar();
    if (!BV.raf) { const loop = now => { BV.raf = requestAnimationFrame(loop); if (!document.getElementById('battle').classList.contains('hidden')) frame(now); }; BV.raf = requestAnimationFrame(loop); }
    BV.t0 = performance.now(); BV.last = BV.t0;
    setTimeout(tick, 300);
  };
  SU.on('screenkey', e => {
    if (document.getElementById('battle').classList.contains('hidden') || !BV.B) return;
    const k = e.key.toLowerCase(); if (!humanTurn()) return;
    if (k === 'w') act({ type: 'wait' }); else if (k === 'd' || k === ' ') act({ type: 'defend' }); else if (k === 's') songMenu(); else if (k === 'escape') { BV.mode = null; renderBar(); }
  });

  /* ======================= geometry =======================
     The field is laid out by battle_scene.js: it lies at a slant, further rows are smaller,
     and on a tall screen it is turned so your army stands at the bottom. */
  function geo() {
    const w = BV.cv.clientWidth, h = BV.cv.clientHeight, B = BV.B;
    if (BV.G && BV.G.w === w && BV.G.h === h && BV.G.B === B) return BV.G;
    const G = BS.geo(w, h, B); G.B = B; BV.paths = null; return (BV.G = G);
  }
  function center(c, r, G) { const q = BS.cell(c, r); return BS.at(G || geo(), q[0], q[1]); }
  BV.at = (c, r) => center(c, r);
  const keyed = (t, kb, ps) => [t + ' ', el('span', { cls: 'kb-hint', text: '(' + kb + ')' }), el('span', { cls: 'ps-hint', text: ps })];
  function pick(mx, my) {
    const G = geo(), B = BV.B; let best = null, bd = 1e9;
    for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = center(c, r, G); const d = Math.hypot(mx - p.x, (my - p.y) / G.ys) / p.R; if (d < bd) { bd = d; best = { c, r }; } }
    return bd < 1 ? best : null;
  }
  /* the middle of a unit's whole footprint (big creatures cover several hexes), in field places */
  function footOffset(u) {
    const cells = BT.cellsOf(u, u.c, u.r); if (cells.length === 1) return [0, 0];
    const h = BS.cell(u.c, u.r); let x = 0, y = 0;
    cells.forEach(([c, r]) => { const q = BS.cell(c, r); x += q[0]; y += q[1]; });
    return [x / cells.length - h[0], y / cells.length - h[1]];
  }
  function unitCenter(u, G) {
    G = G || geo();
    const p = BV.pos[u.uid], b = p || BS.cell(u.c, u.r), o = footOffset(u), d = BV.off && BV.off[u.uid], q = BS.at(G, b[0] + o[0], b[1] + o[1]);
    if (d) { q.x += d.x; q.y += d.y; } q.lift = ((p && p[2]) || 0) * q.R + (d && d.z || 0); return q;
  }

  /* ======================= animation queue ======================= */
  function drainAnims() { const B = BV.B; while (B.anim.length) BV.anims.push(B.anim.shift()); }
  function animating() { return BV.anims.length > 0 || BV.cur; }
  const unitOf = uid => BV.B.units.find(x => x.uid === uid);
  /* the way a stack walks: round the stones, trees, walls and other stacks, hex by hex */
  function wayFor(u, a) {
    const B = BV.B, from = a.from, to = a.to, straight = [from, to]; if (a.fly || (u.shape && u.shape[0] * u.shape[1] > 2)) return straight;
    const K = (c, r) => c + ',' + r, goal = K(to[0], to[1]), seen = new Map([[K(from[0], from[1]), null]]), q = [from];
    while (q.length) { const at = q.shift(); if (K(at[0], at[1]) === goal) { const out = []; let k = at; while (k) { out.unshift(k); k = seen.get(K(k[0], k[1])); } return out; }
      for (const [c, r] of HX.neighbors(at[0], at[1])) { const k = K(c, r); if (seen.has(k) || c < 0 || r < 0 || c >= B.cols || r >= B.rows) continue;
        if (k !== goal) { if (B.obstacles.has(k)) continue; const w = B.siege && B.siege.cells.get(k); if (w && w.hp > 0 && !(w.gate && u.side === 1)) continue; const o = BT.unitAt(B, c, r); if (o && o !== u) continue; }
        seen.set(k, at); q.push([c, r]); } }
    return straight;
  }
  const DUR = { hit: 560, shoot: 420, dmg: 130, blink: 380, song: 620, tower: 380, wall: 420, boulder: 560, luck: 220, chaos: 480, rise: 900, heal: 260, bog: 200 };
  function startAnim(a, now) {
    a.t0 = now; const u = a.uid != null && unitOf(a.uid); let d = DUR[a.kind] || 200;
    if (a.kind === 'move' && u) { a.way = wayFor(u, a); const far = HX.dist(a.from[0], a.from[1], a.to[0], a.to[1]); d = a.fly ? 260 + far * 62 : 150 + (a.way.length - 1) * 105; d = Math.min(d, 1150); }
    if (a.kind === 'shoot' || a.kind === 'tower') { const t = unitOf(a.target), f = a.kind === 'tower' ? a.from : u ? [u.c, u.r] : null; if (t && f) d = 200 + HX.dist(f[0], f[1], t.c, t.r) * 26 + (a.kind === 'shoot' ? 150 : 0); }
    a.dur = SU.ui.fast ? d * 0.5 : d;
  }
  const hue = u => { const C = u && u.kind !== 'cap' && D.CREATURES[u.cr]; return { tyndael: '#ff9a3a', apibuta: '#ff8a3a', malsti: '#b48aff', ver: '#c8b4ff', kaloeik: '#a8c0ff', nekh: '#58c8ff', stryx: '#a8ff8a', mcfly: '#c8ffb0', vyrenalur: '#fff0c0', lutut: '#ffd060', naga: '#6ae0e8', kipsu: '#7afff0' }[C && C.art] || '#ffd890'; };
  function stepAnims(now) {
    const G = geo();
    if (!BV.cur && BV.anims.length) { BV.cur = BV.anims.shift(); startAnim(BV.cur, now); }
    const a = BV.cur; if (!a) return;
    const k = Math.min(1, (now - a.t0) / a.dur), u = a.uid != null && unitOf(a.uid);
    if (a.kind === 'move' && u) {
      const w = a.way, n = w.length - 1, e = a.fly || n < 2 ? k * k * (3 - 2 * k) : k < 0.12 ? k * k / 0.12 / 1.76 : k > 0.88 ? 1 - (1 - k) * (1 - k) / 0.12 / 1.76 : (k - 0.06) / 0.88, f = Math.min(n - 1e-6, Math.max(0, e) * n), i = Math.floor(f), p = BS.cell(w[i][0], w[i][1]), q = BS.cell(w[i + 1][0], w[i + 1][1]), m = f - i, r = BS.cell(...w[Math.max(0, i - 1)]), s = BS.cell(...w[Math.min(n, i + 2)]);
      const cr = j => 0.5 * (2 * p[j] + (q[j] - r[j]) * m + (2 * r[j] - 5 * p[j] + 4 * q[j] - s[j]) * m * m + (3 * p[j] - r[j] - 3 * q[j] + s[j]) * m * m * m);
      const hops = Math.max(1, Math.round(n)), z = a.fly ? Math.sin(k * Math.PI) * (0.9 + n * 0.12) : Math.abs(Math.sin(k * Math.PI * hops * 1.5)) * 0.2;
      BV.pos[u.uid] = [cr(0), cr(1), z]; const dx = q[0] - p[0], back = G.port ? 0 : dx; if (Math.abs(back) > 0.3) u._face = back > 0 ? 1 : -1;
      const st = Math.floor(k * hops * 1.5); if (!a.fly && st !== a._st) { a._st = st; const c = unitCenter(u, G); BS.puff(c.x, c.y, c.R * 0.34, dustCol(), 3); }
      if (k >= 1) { delete BV.pos[u.uid]; u._face = null; const c = unitCenter(u, G); BS.puff(c.x, c.y, c.R * 0.5, dustCol(), a.fly ? 7 : 4); }
    }
    if (a.kind === 'blink' && u) { u._alpha = k < 0.5 ? 1 - k * 2 : (k - 0.5) * 2; const c = unitCenter(u, G); if (!a._seen) { a._seen = true; BS.ring(c.x, c.y, c.R * 1.3, '#a48cff'); } if (!a._two && k > 0.5) { a._two = true; BS.ring(c.x, c.y, c.R * 1.5, '#c8b8ff'); BS.motes(c.x, c.y, c.R, '#b8a0ff', 12); } if (k >= 1) u._alpha = 1; }
    if ((a.kind === 'hit' || a.kind === 'shoot' || a.kind === 'boulder' || a.kind === 'wall') && u) { u._pose = 'attack'; u._poseT = k; if (k >= 1) u._pose = null; }
    if (a.kind === 'hit' && u) { const tu = unitOf(a.target);
      if (tu) { const p = center(u.c, u.r, G), q = center(tu.c, tu.r, G), L = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)), dx = (q.x - p.x) / L, dy = (q.y - p.y) / L, R = p.R; if (Math.abs(dx) > 0.2) u._face = dx > 0 ? 1 : -1;
        /* draw back, spring, land, and step home */
        const m = k < 0.24 ? -0.24 * Math.sin(k / 0.24 * Math.PI / 2) : k < 0.44 ? SU.lerp(-0.24, 0.95, Math.pow((k - 0.24) / 0.2, 2)) : 0.95 * Math.pow(1 - (k - 0.44) / 0.56, 1.7);
        BV.off[u.uid] = { x: dx * R * m, y: dy * R * m, z: k > 0.24 && k < 0.6 ? Math.sin((k - 0.24) / 0.36 * Math.PI) * R * 0.3 : 0 };
        if (k >= 0.43 && !a._struck) { a._struck = true; if (SU.controls) SU.controls.rumble(110, 0.5); tu._flash = 1; tu._reel = 1; tu._reelDir = [dx, dy]; const c = unitCenter(tu, G), x = c.x - dx * R * 0.3, y = c.y - R * 0.75; BS.slash(x - dx * R * 0.35, y, R * 0.95, Math.atan2(dy, dx)); BS.sparks(x, y, R * 0.8, hue(u), 14, Math.atan2(dy, dx)); BS.puff(c.x, c.y, R * 0.6, dustCol(), 5); BS.shake(R * 0.11); buzz(70, 0.5); if (!SU.ui.fast) a.t0 += 45; }
        if (k >= 1) { delete BV.off[u.uid]; u._face = null; } } }
    if (a.kind === 'shoot' && !a._struck) { const tu = unitOf(a.target); if (u && tu) { const dx = center(tu.c, tu.r, G).x - center(u.c, u.r, G).x; if (Math.abs(dx) > 2) u._face = dx > 0 ? 1 : -1; }
      if (k >= 0.96) { a._struck = true; if (u) u._face = null; if (tu) { tu._flash = 1; tu._reel = 0.6; const p = u ? center(u.c, u.r, G) : center(tu.c, tu.r, G), q = unitCenter(tu, G), L = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)); tu._reelDir = [(q.x - p.x) / L, (q.y - p.y) / L]; BS.sparks(q.x, q.y - q.R * 0.7, q.R * 0.7, hue(u), 12); BS.shake(q.R * 0.07); buzz(50, 0.35); } } }
    if (a.kind === 'tower' && k >= 0.96 && !a._struck) { a._struck = true; const tu = unitOf(a.target); if (tu) { const q = unitCenter(tu, G); tu._flash = 1; tu._reel = 0.5; tu._reelDir = [-1, 0]; BS.sparks(q.x, q.y - q.R * 0.7, q.R * 0.7, '#d8c8ff', 12); } }
    if ((a.kind === 'boulder' || a.kind === 'wall') && a.to && !a._struck && k >= (a.kind === 'boulder' ? 0.96 : 0.5)) { a._struck = true; const q = center(a.to[0], a.to[1], G); BS.puff(q.x, q.y - q.R * 0.6, q.R, '#b0a4a8', 12); BS.chips(q.x, q.y - q.R * 0.9, q.R, '#8a7e90', 16); BS.shake(q.R * 0.26); buzz(160, 0.9); }
    if (a.kind === 'rise' && u) { if (!a._seen) { a._seen = true; u._n = a.nAfter; u._hp = a.hpAfter; u._dying = 0; u._rise = 0; const c = unitCenter(u, G); BS.ring(c.x, c.y, c.R * 1.7, '#ffe6a0'); BS.motes(c.x, c.y, c.R * 1.2, '#ffe6a0', 30); } u._rise = k; if (k >= 1) u._rise = null; }
    if (a.kind === 'chaos' && u) { u._pose = 'chaos'; if (!a._seen) { a._seen = true; const c = unitCenter(u, G); BS.motes(c.x, c.y - c.R, c.R * 1.4, '#b48aff', 26); BS.shake(c.R * 0.12); } if (k >= 1) u._pose = null; }
    if (a.kind === 'dmg' && !a._seen) { a._seen = true; const t = unitOf(a.uid); if (t) { const c = unitCenter(t, G); t._flash = 1; const big = a.killed ? Math.min(1, 0.35 + a.killed / Math.max(1, t.startN) * 1.4) : 0.15; if (a.nAfter != null) { t._n = a.nAfter; t._hp = a.hpAfter; if (a.nAfter <= 0) { t._dying = 1; BS.puff(c.x, c.y, c.R, dustCol(), 12); BS.motes(c.x, c.y - c.R * 0.4, c.R, '#bcd8ff', 22); BS.shake(c.R * 0.2); buzz(140, 0.8); } } BS.shake(c.R * 0.18 * big); BS.motes(c.x, c.y - c.R * 0.5, c.R * 0.8, '#ffd8a0', Math.min(12, a.killed || 0));
      float({ uid: a.uid, text: '-' + a.amount, sub: a.killed ? a.killed + (a.killed === 1 ? ' falls' : ' fall') : '', t0: now, big }); } }
    if (a.kind === 'luck' && !a._seen) { a._seen = true; float({ uid: a.uid, text: '✦ luck', t0: now, col: '#a8f8a0' }); const t = unitOf(a.uid); if (t) { const c = unitCenter(t, G); BS.motes(c.x, c.y - c.R * 0.4, c.R, '#a8f8a0', 12); } }
    if (a.kind === 'heal' && !a._seen) { a._seen = true; const t = unitOf(a.uid); if (t) { t._hp = t.hpTop; t._n = t.n; float({ uid: a.uid, text: '+' + a.amount, t0: now, col: '#a8f8a0' }); const c = unitCenter(t, G); BS.ring(c.x, c.y, c.R * 1.2, '#a8ffb0'); BS.motes(c.x, c.y, c.R, '#a8ffb0', 16); } }
    if (a.kind === 'bog' && !a._seen) { a._seen = true; float({ uid: a.uid, text: '≋ acid', t0: now, col: '#c8f878' }); const t = unitOf(a.uid); if (t) { const c = unitCenter(t, G); BS.motes(c.x, c.y, c.R, '#b8f060', 14); } }
    if (a.kind === 'song' && !a._seen) { a._seen = true; const tu = a.target != null && unitOf(a.target), c = tu ? unitCenter(tu, G) : BS.at(G, G.FW / 2, 10), h = heroSpot(a.side, G); a.fromP = h; a.toP = c; BS.motes(h.x, h.y - h.R, h.R, '#c8b8ff', 20); BS.ring(h.x, h.y, h.R * 1.4, '#c8b8ff'); }
    if (a.kind === 'song' && k >= 0.55 && !a._two) { a._two = true; const c = a.toP; BS.ring(c.x, c.y, c.R * (a.target != null ? 1.8 : 7), '#b8a0ff'); BS.motes(c.x, c.y - c.R * 0.4, c.R * (a.target != null ? 1.2 : 5), '#d8ccff', a.target != null ? 26 : 60); }
    if (k >= 1) BV.cur = null;
  }
  function float(f) { const L = BV.floats = BV.floats || [], same = L.filter(x => x.uid === f.uid && f.t0 - x.t0 < 420).length; f.row = same; L.push(f); }
  const dustCol = () => ({ snow: '#ffffff', sand: '#ecd09a', ash: '#6a5a58', dusk: '#7a6a9a', moon: '#c8c4d4', swamp: '#7a8060' }[BV.B.terrain] || '#c0a880');
  const buzz = (ms, s) => { if (root.FlakePad && root.FlakePad.rumble && !SU.paint.calm()) root.FlakePad.rumble(ms, s); };

  /* ======================= drawing ======================= */
  /* what the stack whose turn it is can do: worked out once a turn, not every frame */
  function options(act) {
    const B = BV.B, key = [act.uid, B.round, B.queue.length, act.c, act.r, act.waited, act.skirmished, B.units.length, B.log.length].join(':');
    if (BV.opt && BV.opt.key === key && BV.opt.B === B) return BV.opt;
    const reach = BT.reach(B, act), shoot = BT.canShoot(B, act), hits = new Set();
    B.units.forEach(t => { if (t.n > 0 && t.side !== act.side && (shoot || BT.attackSpots(B, act, t).length)) hits.add(t.uid); });
    BV.paths = null; return (BV.opt = { key, B, reach, shoot, hits });
  }
  function frame(now) {
    const B = BV.B; if (!B) return;
    const dt = Math.min(64, now - BV.last); BV.last = now; const t = (now - BV.t0) / 1000;
    stepAnims(now);
    if (!animating()) B.units.forEach(u => { if (!(u._dying > 0)) { u._n = u.n; u._hp = u.hpTop; } });
    B.units.forEach(u => { if (u._dying > 0) u._dying = Math.max(0, u._dying - dt / 750); if (u._reel > 0) u._reel = Math.max(0, u._reel - dt / 260); });
    const cw = BV.cv.clientWidth, ch = BV.cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); if (!cw || !ch) return;
    if (BV.cv.width !== Math.round(cw * dpr) || BV.cv.height !== Math.round(ch * dpr)) { BV.cv.width = Math.round(cw * dpr); BV.cv.height = Math.round(ch * dpr); }
    const g = BV.cv.getContext('2d'), sh = BS.shakeBy(dt / 1000); g.setTransform(dpr, 0, 0, dpr, 0, 0); BV.dpr = dpr;
    const G = geo(); if (sh[0] || sh[1]) { g.translate(G.w / 2, G.h / 2); g.scale(1.012, 1.012); g.translate(-G.w / 2 + sh[0], -G.h / 2 + sh[1]); }
    BS.drawBack(g, G, B, t, dpr);
    const act = !animating() && BT.activeUnit(B), mine = act && humanTurn(), opt = mine ? options(act) : null, reach = opt && opt.reach;
    if (reach && !BV.paths) { const p = new Path2D(); reach.forEach(q => { if (q.c === act.c && q.r === act.r) return; BS.hex(p, G, q.c, q.r, 0.9); }); BV.paths = p; }
    if (reach) { g.fillStyle = 'rgba(176,255,140,' + (0.13 + 0.03 * Math.sin(t * 2.4)) + ')'; g.fill(BV.paths); g.strokeStyle = 'rgba(222,255,190,0.5)'; g.lineWidth = Math.max(1, G.R * 0.035); g.stroke(BV.paths); }
    /* the Vyrenalur's trail, and acid bogs (yours, or ones somebody has stepped in) */
    if (B.trail) Object.entries(B.trail).forEach(([k, v]) => { if (v.until < B.round) return; const [c, rr] = k.split(',').map(Number), left = (v.until - B.round + 1) / 4, p = center(c, rr, G);
      g.beginPath(); BS.hex(g, G, c, rr, 0.9); g.fillStyle = 'rgba(255,246,200,' + (0.1 + 0.18 * left + 0.05 * Math.sin(t * 3 + c)) + ')'; g.fill(); P.glow(g, p.x, p.y, p.R * 0.9, '#fff0b8', 0.25 * left); });
    (B.bogs || []).forEach(bg => { if (!bg.revealed && BV.control(bg.side) !== 'human') return; bg.cells.forEach(k => { const [c, rr] = k.split(',').map(Number), p = center(c, rr, G);
      g.beginPath(); BS.hex(g, G, c, rr, 0.92); g.fillStyle = bg.revealed ? 'rgba(110,170,30,0.55)' : 'rgba(120,170,40,0.22)'; g.fill(); g.strokeStyle = 'rgba(200,250,100,0.55)'; g.lineWidth = 1.2; g.stroke(); if (bg.revealed) P.glow(g, p.x, p.y, p.R * 0.9, '#a8f040', 0.3);
      for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i * 0.37 + c * 0.13) % 1, bx = p.x + Math.sin(i * 2.1 + c) * p.R * 0.4, by = p.y + Math.cos(i * 3 + rr) * p.R * 0.2; g.strokeStyle = 'rgba(220,255,140,' + (1 - q) * 0.8 + ')'; A.ell(g, bx, by, p.R * 0.14 * q + 0.5, p.R * 0.09 * q + 0.4); g.stroke(); } }); });
    /* the pointer, in the map's colours: green where you can step, red where you can't */
    if (BV.hover && mine) { const k = BV.hover.c + ',' + BV.hover.r, there = BT.unitAt(B, BV.hover.c, BV.hover.r);
      const col = there ? (there.side !== act.side ? '255,150,60' : '255,236,190') : reach && reach.has(k) ? '170,255,140' : '235,80,70';
      g.beginPath(); BS.hex(g, G, BV.hover.c, BV.hover.r, 0.95); g.fillStyle = 'rgba(' + col + ',0.2)'; g.fill(); g.strokeStyle = 'rgba(' + col + ',0.95)'; g.lineWidth = Math.max(2, G.R * 0.07); g.stroke(); }
    /* things on the field, back to front */
    const items = [];
    if (!G.port || G.h > 700) [0, 1].forEach(s => { const h = B.sides[s].heroId && U.st.heroes[B.sides[s].heroId]; if (h) { const p = heroSpot(s, G); items.push({ y: p.y - G.h * 2, fn: () => drawHero(g, h, s, p, t) }); } });
    B.obstacles.forEach(k => { const [c, rr] = k.split(',').map(Number); items.push({ y: center(c, rr, G).y, fn: () => { const q = center(c, rr, G), hid = B.units.some(u => { if (u.n <= 0) return false; const p = unitCenter(u, G); return p.y < q.y + 1 && q.y - p.y < q.R * 2.2 && Math.abs(p.x - q.x) < q.R * 1.1; }); g.globalAlpha = hid ? 0.5 : 1; BS.obstacle(g, G, B.obstacleKind, c, rr, dpr); g.globalAlpha = 1; } }); });
    if (B.siege) { const sd = B.sides[1], col = sd.owner >= 0 ? U.st.players[sd.owner].color : D.NEUTRAL_COLOR; B.siege.cells.forEach(w => items.push({ y: center(w.c, w.r, G).y - (w.hp > 0 ? 1 : 6), fn: () => BS.wallCell(g, G, w, t, col, dpr) })); B.siege.towers.forEach(tw => items.push({ y: center(tw.c, tw.r, G).y, fn: () => BS.towerAt(g, G, tw, t) })); }
    const raising = BV.mode && BV.mode.kind === 'song' && D.SONGS[BV.mode.song].target === 'body';
    B.units.forEach(u => {
      const shownDead = (u._n != null ? u._n : u.n) <= 0, p = unitCenter(u, G);
      if (shownDead && !(u._dying > 0)) { if (!u.raised && !u.spent) items.push({ y: p.y - G.h, fn: () => drawBody(g, u, p, G, raising && BT.activeUnit(B) && BT.canRaise(B, u, BT.activeUnit(B).side, BT.raiseEnemyOk(U.st, B, BT.activeUnit(B).side)), t) }); return; }
      items.push({ y: p.y, fn: () => drawUnit(g, u, p, G, t, act, opt) });
    });
    items.sort((a, b) => a.y - b.y).forEach(i => i.fn());
    drawShots(g, G, now, t);
    BS.drawBits(g, dt / 1000);
    BS.drawFront(g, G, B, t);
    /* counts and marks go on top, so no one's number is hidden */
    B.units.forEach(u => { if ((u._n != null ? u._n : u.n) > 0 && !(u._dying > 0)) drawBadge(g, u, unitCenter(u, G), G, t, act); });
    /* floating numbers: they pop, hang, and fade */
    BV.floats = (BV.floats || []).filter(f => now - f.t0 < 1350);
    BV.floats.forEach(f => { const u = unitOf(f.uid); if (!u) return; const p = unitCenter(u, G), k = (now - f.t0) / 1350, pop = k < 0.09 ? 0.5 + k / 0.09 * 0.85 : k < 0.18 ? 1.35 - (k - 0.09) / 0.09 * 0.35 : 1, s = Math.max(15, G.R * (0.56 + (f.big || 0) * 0.42)) * pop, y = p.y - p.R * (1.75 + f.row * 0.7) - Math.pow(k, 0.6) * p.R * 1.05, x = Math.min(G.w - 40, Math.max(40, p.x));
      g.save(); g.globalAlpha = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35; g.textAlign = 'center'; g.lineJoin = 'round'; g.font = 'bold ' + Math.round(s) + 'px Georgia'; g.lineWidth = s * 0.22; g.strokeStyle = 'rgba(24,8,16,0.9)'; g.strokeText(f.text, x, y); const gr = g.createLinearGradient(0, y - s * 0.8, 0, y); if (f.col) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, f.col); } else { gr.addColorStop(0, '#fff2c0'); gr.addColorStop(1, '#ff7a4a'); } g.fillStyle = gr; g.fillText(f.text, x, y);
      if (f.sub) { const z = Math.max(11, G.R * 0.36); g.font = 'bold ' + Math.round(z) + 'px Georgia'; g.lineWidth = z * 0.26; g.strokeText(f.sub, x, y + z * 1.05); g.fillStyle = '#ffd8c8'; g.fillText(f.sub, x, y + z * 1.05); } g.restore(); });
    B.units.forEach(u => { if (u._flash) u._flash = Math.max(0, u._flash - dt / 200); });
    /* hover: what would happen */
    if (BV.hover && mine) drawIntent(g, G, act);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); drawOrder(g, G, t);
  }
  /* who acts next: the rest of this round, in a row along the top */
  function drawOrder(g, G, t) {
    const B = BV.B; if (B.over) { BV.chips = []; return; } const a = BT.activeUnit(B), list = (a ? [a] : []).concat(B.queue.map(unitOf)).filter((u, i, l) => u && u.n > 0 && l.indexOf(u) === i);
    const S = G.port ? 34 : G.small ? 32 : 46, room = G.port ? G.w - 20 : G.w - 560, max = Math.max(3, Math.floor((room - S * 0.4) / (S + 4))), show = list.slice(0, max), W = show.length * (S + 4) + S * 0.3; let x = (G.w - W) / 2; const y = G.port ? 62 : 8; BV.chips = [];
    show.forEach((u, i) => { const s = i ? S : S * 1.3, sd = B.sides[u.side], col = sd.owner >= 0 ? U.st.players[sd.owner].color : D.NEUTRAL_COLOR, sp = u._spr;
      g.save(); g.beginPath(); g.roundRect ? g.roundRect(x, y, s, s, 7) : g.rect(x, y, s, s); const gr = g.createLinearGradient(0, y, 0, y + s); gr.addColorStop(0, i ? 'rgba(46,34,40,0.86)' : 'rgba(116,82,30,0.94)'); gr.addColorStop(1, 'rgba(16,10,18,0.9)'); g.fillStyle = gr; g.fill(); g.save(); g.clip();
      if (sp) { const q = sp.sc * BV.dpr * 2.1, wide = u.cr && D.CREATURES[u.cr].art === 'nekh' ? 0.8 : 0; g.drawImage(sp.c, sp.x - q / 2 + wide * q, sp.y - q * 0.9, q, q, x, y, s, s); }
      g.fillStyle = col; g.fillRect(x, y + s - 4, s, 4); g.restore(); g.lineWidth = i ? 1 : 2; g.strokeStyle = i ? 'rgba(217,184,122,0.55)' : '#ffe3a3'; g.stroke();
      const n = u.kind === 'cap' ? '★' : String(u._n != null ? u._n : u.n); g.font = 'bold ' + (G.port || G.small ? 11 : 13) + 'px Georgia'; g.textAlign = 'right'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(n, x + s - 4, y + s - 7); g.fillStyle = '#fff0c8'; g.fillText(n, x + s - 4, y + s - 7); g.restore();
      BV.chips.push({ x, y, s, uid: u.uid }); x += s + 4; });
  }
  /* a hero does not fight: they watch from behind their own lines, and sing */
  function heroSpot(side, G) { const p = G.port ? { x: side ? G.w - 34 : 34, y: side ? G.top + G.R * 0.4 : G.foot + 10, s: 1, R: G.R } : { x: side ? G.w - G.R * 1.25 : G.R * 1.25, y: G.top + G.R * 0.1, s: 0.9, R: G.R * 0.9 }; return p; }
  const heroU = [{ uid: 901 }, { uid: 902 }];
  function drawHero(g, h, side, p, t) {
    const sd = BV.B.sides[side], col = sd.owner >= 0 ? U.st.players[sd.owner].color : D.NEUTRAL_COLOR, sc = p.R * 1.75, singing = BV.cur && BV.cur.kind === 'song' && BV.cur.side === side, s = BS.sprite(heroU[side], sc, q => A.mountedHero(q, 0, 0, sc, h, col, t, side ? -1 : 1), { t, dpr: BV.dpr, air: BS.air(BV.B), pose: singing ? 'sing' : null });
    BS.shadow(g, s, p.x, p.y, BV.dpr, 0.28); if (singing) P.glow(g, p.x, p.y - p.R, p.R * 2.4, '#b8a0ff', 0.7); BS.put(g, s, p.x, p.y, BV.dpr);
  }
  /* what flies between them */
  function drawShots(g, G, now, t) {
    const a = BV.cur, B = BV.B; if (!a) return; const k0 = Math.min(1, (now - a.t0) / a.dur);
    if (a.kind === 'song' && a.fromP && k0 < 0.6) { const k = k0 / 0.6; for (let i = 0; i < 7; i++) { const q = Math.min(1, Math.max(0, k * 1.35 - i * 0.05)), x = SU.lerp(a.fromP.x, a.toP.x, q), y = SU.lerp(a.fromP.y - a.fromP.R * 1.4, a.toP.y - a.toP.R * 0.5, q) - Math.sin(q * Math.PI) * G.R * 2 + Math.sin(q * 9 + i) * G.R * 0.3; P.glow(g, x, y, G.R * (0.55 - i * 0.05), '#c0a8ff', 0.9 - i * 0.1); } return; }
    if (a.kind !== 'shoot' && a.kind !== 'tower' && a.kind !== 'boulder') return;
    const wind = a.kind === 'shoot' ? 0.3 : a.kind === 'boulder' ? 0.25 : 0; if (k0 < wind) return; const k = (k0 - wind) / (1 - wind);
    const src = a.kind === 'tower' ? center(a.from[0], a.from[1], G) : unitCenter(unitOf(a.uid), G), tu = a.kind === 'boulder' ? null : unitOf(a.target), to = a.kind === 'boulder' ? center(a.to[0], a.to[1], G) : unitCenter(tu, G);
    const y0 = src.y - src.R * (a.kind === 'tower' ? 3 : 0.95), y1 = to.y - to.R * 0.65, arc = G.R * (a.kind === 'boulder' ? 3.4 : 0.5 + Math.abs(to.x - src.x) / G.R * 0.07), at = q => [SU.lerp(src.x, to.x, q), SU.lerp(y0, y1, q) - Math.sin(q * Math.PI) * arc], [x, y] = at(k), [x2, y2] = at(Math.max(0, k - 0.03)), an = Math.atan2(y - y2, x - x2), cr = a.cr && D.CREATURES[a.cr], art = cr && cr.art, R = SU.lerp(src.R, to.R, k);
    /* its shadow runs along the ground under it */
    A.contact(g, x, SU.lerp(src.y, to.y, k), R * 0.24, R * 0.09, 0.35); g.save();
    if (a.kind === 'boulder') { const p = P.prop('rock', 3, Math.round(R * 0.9)); g.translate(x, y); g.rotate(k * 7); g.drawImage(p.c, -p.x, -p.y + p.h * 0.32); }
    else if (art === 'tyndael' || art === 'apibuta') { for (let i = 8; i >= 0; i--) { const q = at(Math.max(0, k - i * 0.026)); P.glow(g, q[0] + Math.sin(i * 3 + t * 30) * R * 0.06, q[1], R * (0.62 - i * 0.05), i > 3 ? '#ff5a1a' : '#ffb040', 0.8 - i * 0.07); } P.glow(g, x, y, R * 0.32, '#fff8d8', 1); }
    else if (art === 'sprengju') { for (let i = 0; i < 5; i++) { const q = at(Math.max(0, k - i * 0.02)), ox = Math.sin(i * 2.3 + k * 9) * R * 0.34, oy = Math.cos(i * 1.7 + k * 7) * R * 0.26; P.glow(g, q[0] + ox, q[1] + oy, R * 0.4, '#ffb43a', 0.6); g.save(); g.translate(q[0] + ox, q[1] + oy); g.rotate(an); g.scale(R / 26, R / 26); g.fillStyle = '#d8601c'; g.beginPath(); g.moveTo(9, 0); g.quadraticCurveTo(0, -5, -5, -3.4); g.lineTo(-5, 3.4); g.quadraticCurveTo(0, 5, 9, 0); g.fill(); g.fillStyle = '#ffb060'; g.beginPath(); g.moveTo(8, -0.6); g.quadraticCurveTo(0, -4, -5, -3); g.lineTo(-5, -0.8); g.fill(); g.fillStyle = '#7ac050'; g.fillRect(-9, -2.4, 4, 1.6); g.fillRect(-10, 0, 5, 1.6); g.restore(); } }
    else if (art === 'ver') { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const q = at(Math.max(0, k - i * 0.04)); g.strokeStyle = 'rgba(200,180,255,' + (0.9 - i * 0.16) + ')'; g.lineWidth = R * 0.08; g.beginPath(); g.ellipse(q[0], q[1], R * (0.14 + i * 0.05), R * (0.34 + i * 0.09), an, -1.5, 1.5); g.stroke(); } P.glow(g, x, y, R * 0.6, '#b8a0ff', 0.7); }
    else { const col = a.kind === 'tower' ? '#d8c8ff' : hue(unitOf(a.uid)); const gr = g.createLinearGradient(x, y, x - Math.cos(an) * R * 1.8, y - Math.sin(an) * R * 1.8); gr.addColorStop(0, 'rgba(255,255,240,0.95)'); gr.addColorStop(1, A.rgba(col, 0)); g.strokeStyle = gr; g.lineWidth = R * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(an) * R * 1.8, y - Math.sin(an) * R * 1.8); g.stroke(); g.translate(x, y); g.rotate(an); g.strokeStyle = '#5a3c24'; g.lineWidth = R * 0.06; g.beginPath(); g.moveTo(0, 0); g.lineTo(-R * 0.6, 0); g.stroke(); g.fillStyle = '#f4f0ff'; g.beginPath(); g.moveTo(R * 0.2, 0); g.lineTo(-R * 0.04, -R * 0.09); g.lineTo(-R * 0.04, R * 0.09); g.fill(); g.fillStyle = col; g.beginPath(); g.moveTo(-R * 0.6, 0); g.lineTo(-R * 0.72, -R * 0.1); g.lineTo(-R * 0.5, 0); g.lineTo(-R * 0.72, R * 0.1); g.fill(); }
    g.restore();
  }
  /* how big each creature stands on the field (its body is drawn the same size when it falls) */
  const SIZE = { malsti: 2.3, punk: 1.7, uff: 2.1, velnur: 1.9, ver: 1.75, harkal: 1.45, kaloeik: 1.55, tyndael: 1.6, xiweik: 2.5, lutut: 2.1, nekh: 2.7, kuni: 1.5, naga: 1.5, ularnaga: 1.9, mcfly: 2, sprengju: 2.1, speareikar: 1.9, stryx: 1.45, albali: 2.1, tonguatjis: 2.1, saklaypunk: 1.8, apibuta: 2.9, sruvorn: 1.9, vyrenalur: 2.5, kipsu: 2.1 };
  function spriteOf(u, p, G, t, extra) {
    const B = BV.B, sd = B.sides[u.side], col = sd.owner >= 0 ? U.st.players[sd.owner].color : D.NEUTRAL_COLOR, f = u._face || (u.side === 0 ? 1 : -1), o = Object.assign({ t, dpr: BV.dpr, air: BS.air(B), pose: u._pose, moving: !!BV.pos[u.uid], flash: u._flash || 0 }, extra); let s;
    /* one size for its sheet wherever it stands: it is only scaled as it moves nearer or further */
    if (u.kind === 'cap') { const sc = G.R * 1.75; s = BS.sprite(u, sc, g => A.captain(g, 0, 0, sc, u.cap, col, t + u.uid, f, u._pose), o); s.sc = sc; return s; }
    const C = D.CREATURES[u.cr], sc = G.R * (SIZE[C.art] || 1.6), nk = C.art === 'nekh', long = nk ? (G.port ? 1.7 : 3.9) : 1; if (nk) { o.wide = G.port ? 5 : 9.5; }
    s = BS.sprite(u, sc, g => A.creature(g, C.art, nk ? f * G.R * (G.port ? 0.8 : 3.9) : 0, nk ? G.R * 0.5 : 0, sc, { t: t + u.uid * 0.7, f, moving: !!BV.pos[u.uid], tint: C.tint || (C.upgraded ? 1 : 0), pose: u._pose, poseT: u._poseT, color: col, noShadow: true, flat: nk, stretch: long }), o); s.sc = sc; return s;
  }
  function drawUnit(g, u, p, G, t, act, opt) {
    const B = BV.B, sd = B.sides[u.side], col = sd.owner >= 0 ? U.st.players[sd.owner].color : D.NEUTRAL_COLOR, isAct = act && act.uid === u.uid, dpr = BV.dpr;
    const sw = (u.shape || [1, 1])[0], sh = (u.shape || [1, 1])[1], long = 0.8 + (sw - 1) * 0.85, deep = 0.42 * (1 + (sh - 1) * 1.6), rx = p.R * (G.port ? 0.8 + (sh - 1) * 0.75 : long), ry = p.R * (G.port ? 0.42 + (sw - 1) * 0.5 : deep), f = u._face || (u.side === 0 ? 1 : -1), dying = u._dying > 0;
    const s = spriteOf(u, p, G, t, dying ? { fade: 1 - u._dying } : null), z = p.s, reel = u._reel > 0 && u._reelDir ? [u._reelDir[0] * p.R * 0.26 * u._reel, u._reelDir[1] * p.R * 0.26 * u._reel] : [0, 0], flying = u.fly ? p.R * 0.12 : 0, faded = u.abil && u.abil.includes('fade') && B.round % 2 === 0, sy = sh > 1 ? p.R * 0.35 : 0;
    /* the base: a coloured ring under each stack, a pool of gold under the one whose turn it is */
    g.save(); A.contact(g, p.x, p.y, rx * 1.15, ry * 1.1, 0.5 - Math.min(0.3, p.lift / p.R * 0.2));
    if (isAct) { P.glow(g, p.x, p.y, rx * 1.9, '#ffd878', 0.42 + 0.14 * Math.sin(t * 4)); A.ell(g, p.x, p.y, rx * 1.1 + 3, ry * 1.1 + 2); g.strokeStyle = 'rgba(255,236,170,' + (0.75 + Math.sin(t * 4) * 0.25) + ')'; g.lineWidth = Math.max(2, p.R * 0.09); g.stroke(); }
    else if (opt && opt.hits.has(u.uid)) { P.glow(g, p.x, p.y, rx * 1.5, '#ff7a3a', 0.3 + 0.1 * Math.sin(t * 3)); A.ell(g, p.x, p.y, rx * 1.08 + 2, ry * 1.08 + 1.5); g.strokeStyle = 'rgba(255,160,80,' + (0.7 + Math.sin(t * 3) * 0.2) + ')'; g.lineWidth = Math.max(1.5, p.R * 0.055); g.stroke(); }
    if (BV.peek === u.uid) { A.ell(g, p.x, p.y, rx * 1.25 + 4, ry * 1.25 + 3); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke(); }
    A.ell(g, p.x, p.y, rx, ry); g.strokeStyle = 'rgba(10,4,20,0.55)'; g.lineWidth = Math.max(3, p.R * 0.12); g.stroke(); g.strokeStyle = rgba(col, 0.95); g.lineWidth = Math.max(1.6, p.R * 0.06); g.stroke();
    g.globalAlpha = dying ? 0.1 : faded ? 0.12 : 0.34; const L = p.lift; g.save(); g.transform(z, 0, 0, z, p.x + L * 0.5, p.y + L * 0.3 + sy); BS.shadow(g, s, 0, 0, dpr, g.globalAlpha); g.restore();
    g.globalAlpha = (u._alpha != null ? u._alpha : (u.temp ? 0.85 : 1)) * (faded ? 0.34 : 1); g.translate(p.x + reel[0], p.y + reel[1] + sy - L - flying); g.scale(z, z);
    if (dying) { const k = 1 - u._dying, e = k * k * (3 - 2 * k); g.globalAlpha = 1 - e * 0.3; g.rotate(-f * e * 1.35); }
    if (u._rise != null) { g.globalAlpha = Math.min(1, 0.2 + u._rise); g.rotate(-f * (1 - u._rise) * 1.35); }
    if (u._pose === 'attack' && u._poseT < 0.24) g.scale(1.05, 0.95);
    BS.put(g, s, 0, 0, dpr); g.restore();
  }
  /* the number on a stack, its health if it stands alone, and what is on it */
  function drawBadge(g, u, p, G, t, act) {
    const B = BV.B, sd = B.sides[u.side], col = sd.owner >= 0 ? U.st.players[sd.owner].color : D.NEUTRAL_COLOR, txt = u.kind === 'cap' ? '★' : String(u._n != null ? u._n : u.n), fs = Math.max(11, p.R * 0.42), H = fs * 1.32, y = p.y + p.R * 0.14 - (p.lift || 0) * 0.3; g.save();
    g.font = 'bold ' + Math.round(fs) + 'px Georgia'; const tw = g.measureText(txt).width + fs * 0.75, bx = Math.max(2, Math.min(G.w - tw - 2, p.x + (u.side === 0 ? p.R * 0.3 : -p.R * 0.3 - tw)));
    g.beginPath(); g.roundRect ? g.roundRect(bx, y, tw, H, H * 0.28) : g.rect(bx, y, tw, H); g.fillStyle = 'rgba(8,3,14,0.55)'; g.save(); g.translate(1.5, 2); g.fill(); g.restore(); const gr = g.createLinearGradient(0, y, 0, y + H); gr.addColorStop(0, A.shade(col, u.kind === 'cap' ? -20 : -30)); gr.addColorStop(1, A.shade(col, -72)); g.fillStyle = gr; g.fill(); g.lineWidth = 1.2; g.strokeStyle = act && act.uid === u.uid ? '#ffe9a8' : A.shade(col, 45); g.stroke();
    g.fillStyle = '#fff4d4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, bx + tw / 2, y + H * 0.54);
    if (u.kind === 'cap' || (u._n != null ? u._n : u.n) === 1) { const w = p.R * 1.05, h = Math.max(3, p.R * 0.1), k = Math.max(0, (u._hp != null ? u._hp : u.hpTop) / u.hp), x = p.x - w / 2, yy = y + H + 3; g.fillStyle = 'rgba(8,3,14,0.85)'; g.fillRect(x - 1, yy - 1, w + 2, h + 2); g.fillStyle = k > 0.5 ? '#9ae070' : k > 0.25 ? '#f0c050' : '#f0705a'; g.fillRect(x, yy, w * k, h); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, yy, w * k, h * 0.4); }
    const icons = []; if (u.fx.stun) icons.push('✶'); if (u.fx.slow) icons.push('⇣'); if (u.fx.quick) icons.push('⇡'); if (u.fx.shroud) icons.push('☁'); if (u.fx.burn) icons.push('🔥'); if (u.defending) icons.push('⛨'); if (u.fx.ward) icons.push('◈'); if (u.fx.bound) icons.push('⛓'); if (u.fx.stuck > 0) icons.push('≋'); if (u.ammo) icons.push('🥕' + BT.ammoLeft(u));
    if (icons.length) { g.font = Math.round(Math.max(11, p.R * 0.36)) + 'px Georgia'; g.lineWidth = 3; g.strokeStyle = 'rgba(10,4,20,0.85)'; g.strokeText(icons.join(' '), p.x, p.y - p.R * 1.95); g.fillStyle = '#fff'; g.fillText(icons.join(' '), p.x, p.y - p.R * 1.95); }
    if (act && act.uid === u.uid) { const s = p.R * 0.24, yy = p.y - p.R * (2.25 + 0.12 * Math.sin(t * 4)) - (icons.length ? p.R * 0.4 : 0); g.beginPath(); g.moveTo(p.x - s, yy - s * 0.8); g.lineTo(p.x, yy + s * 0.7); g.lineTo(p.x + s, yy - s * 0.8); g.lineTo(p.x, yy - s * 0.3); g.closePath(); g.fillStyle = '#ffe9a0'; g.strokeStyle = 'rgba(60,24,8,0.9)'; g.lineWidth = 2; g.stroke(); g.fill(); }
    g.restore();
  }
  /* where a stack fell: its bodies stay on the field */
  function drawBody(g, u, p, G, canRaise, t) {
    const f = u.side === 0 ? 1 : -1, sw = (u.shape || [1, 1])[0]; let s = u._body, dpr = BV.dpr;
    if (!s || s.at !== G.R + '|' + dpr) { const C = u.kind !== 'cap' && D.CREATURES[u.cr], sc = u.kind === 'cap' ? G.R * 1.6 : G.R * (SIZE[C.art] || 1.6) * 0.92, tmp = { uid: 0 }; u._spr = null;
      s = u._body = BS.sprite(tmp, sc, q => { if (C) A.creature(q, C.art, 0, 0, sc, { t: 0, f, tint: C.tint || (C.upgraded ? 1 : 0), noShadow: true, flat: C.art === 'nekh' }); else A.captain(q, 0, 0, sc, u.cap, '#3a3a3a', 0, f); }, { t: 0, dpr, air: BS.air(BV.B), fade: 1, wide: C && C.art === 'nekh' ? 5 : 3.7 }); s.at = G.R + '|' + dpr; }
    g.save(); A.contact(g, p.x, p.y + p.R * 0.05, p.R * (0.8 + (sw - 1) * 0.8), p.R * 0.3, 0.42);
    if (canRaise) { P.glow(g, p.x, p.y, p.R * 1.6, '#a48cff', 0.5 + Math.sin(t * 5) * 0.2); A.ell(g, p.x, p.y, p.R, p.R * 0.45); g.strokeStyle = 'rgba(216,204,255,0.9)'; g.lineWidth = 2; g.stroke(); }
    g.globalAlpha = 0.6; g.translate(p.x, p.y); g.scale(p.s, p.s); g.rotate(-f * 1.35); BS.put(g, s, 0, 0, dpr); g.restore();
  }
  function drawIntent(g, G, act) {
    const B = BV.B, h = BV.hover, tgt = BT.unitAt(B, h.c, h.r);
    if (tgt && tgt.side !== act.side) {
      const shoot = BT.canShoot(B, act), p = unitCenter(tgt, G), spot = !shoot && bestSpot(act, tgt); if (!shoot && !spot) return;
      if (spot) { g.beginPath(); BS.hex(g, G, spot.c, spot.r, 0.84); g.fillStyle = 'rgba(255,160,70,0.28)'; g.fill(); g.strokeStyle = 'rgba(255,180,90,0.98)'; g.lineWidth = Math.max(2, G.R * 0.08); g.stroke(); }
      const est = BT.estimate(U.st, B, act, tgt, shoot), n = Math.min(tgt.n, Math.floor(est / tgt.hp)), y = p.y - p.R * 2.1, fs = Math.max(13, G.R * 0.4), tx = (shoot ? '➶ ' : '⚔ ') + '~' + est + (n ? '  (' + n + ' fall)' : ''); g.save(); g.font = 'bold ' + Math.round(fs) + 'px Georgia'; const w = g.measureText(tx).width + fs * 1.2, x = Math.min(G.w - w / 2 - 6, Math.max(w / 2 + 6, p.x)); g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - fs, w, fs * 1.6, fs * 0.4) : g.rect(x - w / 2, y - fs, w, fs * 1.6); g.fillStyle = 'rgba(36,14,12,0.88)'; g.fill(); g.strokeStyle = '#ffb070'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#ffe6c0'; g.textAlign = 'center'; g.fillText(tx, x, y + fs * 0.18); g.restore();
    }
  }
  function bestSpot(u, t) {
    const B = BV.B, spots = BT.attackSpots(B, u, t); if (!spots.length) return null;
    if (BV.mx == null) return spots[0];
    const G = geo(); let best = spots[0], bd = 1e9;
    spots.forEach(s => { const p = center(s.c, s.r, G); const d = Math.hypot(p.x - BV.mx, p.y - BV.my) + s.d * 4; if (d < bd) { bd = d; best = s; } });
    return best;
  }
  function hoverCard(e) {
    const B = BV.B, h = BV.hover; const u = h && BT.unitAt(B, h.c, h.r);
    const body = !u && h && BT.bodyAt(B, h.c, h.r);
    if (body) { const C = D.CREATURES[body.cr]; BV.card.innerHTML = '<b>Here lie ' + body.startN + ' ' + U.esc(C.plural) + '</b> (' + U.esc(B.sides[body.side].label) + ')<br><span class="muted">A song of Rekindling could raise some of them.</span>'; BV.card.classList.remove('hidden'); BV.card.style.left = Math.min(window.innerWidth - 240, e.clientX + 16) + 'px'; BV.card.style.top = Math.max(10, e.clientY - 80) + 'px'; return; }
    if (!u) { BV.card.classList.add('hidden'); return; }
    const sd = B.sides[u.side], act = BT.activeUnit(B);
    const lines = [];
    const notes = []; if (u.ammo) notes.push(BT.ammoLeft(u) + ' Sprengju in the pouch'); if (u.fx.bound) notes.push('bound by vines'); if (u.fx.stuck > 0) notes.push('stuck'); if (u.abil && u.abil.includes('fade') && B.round % 2 === 0) notes.push('in shadow: nothing can touch it this round');
    if (notes.length) lines.push('<span class="gold">' + notes.join(' · ') + '</span>');
    if (u.kind === 'cap') lines.push('<b>Captain ' + U.esc(u.name) + '</b> — ' + D.CAPTAIN_RANKS[u.cap.rank].name, 'Health ' + u.hpTop + ' / ' + u.hp + ' · Attack ' + u.atk + ' · Defense ' + u.def, D.CAPTAIN_ABIL[u.cap.abil].name + ': ' + D.CAPTAIN_ABIL[u.cap.abil].desc);
    else { const C = D.CREATURES[u.cr]; lines.push('<b>' + u.n + ' ' + C.plural + '</b> (' + U.esc(sd.label) + ')', 'Attack ' + u.atk + ' · Defense ' + u.def + ' · Damage ' + C.dmg[0] + '–' + C.dmg[1], 'Health ' + u.hpTop + ' / ' + u.hp + ' · Speed ' + u.spd + (u.ranged ? ' · Shots ' + u.shots : ''), 'Morale ' + (u.morale == null ? 60 : u.morale) + ' (' + BT.moraleWord(u.morale == null ? 60 : u.morale) + ')' + (B.el === C.el ? ' · comfortable here' : '')); }
    if (act && act.side !== u.side && humanTurn()) { const shoot = BT.canShoot(B, act); const est = BT.estimate(U.st, B, act, u, shoot); lines.push('<span class="gold">' + (shoot ? 'Shoot' : 'Attack') + ': about ' + est + ' damage, ' + Math.min(u.n, Math.floor(est / u.hp)) + '–' + Math.min(u.n, Math.ceil(est / u.hp)) + ' fall</span>'); }
    BV.card.innerHTML = lines.join('<br>'); BV.card.classList.remove('hidden');
    BV.card.style.left = Math.min(window.innerWidth - 240, e.clientX + 16) + 'px'; BV.card.style.top = Math.max(10, e.clientY - 80) + 'px';
  }

  /* ======================= controls ======================= */
  function humanTurn() { const B = BV.B, u = BT.activeUnit(B); return !!(u && !B.over && BV.control(u.side) === 'human' && !animating()); }
  BV._act = a => act(a);   /* for the tests */
  BV._sing = (song, target, c, r) => doSing(song, target, c, r);
  function act(a) { if (!humanTurn()) return; const r = BT.act(U.st, BV.B, a); if (!r.ok) { if (r.why) U.toast(r.why); return; } send({ k: 'act', a: { type: a.type, t: a.target ? a.target.uid : null, c: a.c, r: a.r } }); BV.mode = null; after(); }
  function send(cmd) { if (BV.net) BV.net.send(cmd); }
  /* a move made on the other player's device */
  function applyRemote(cmd) {
    const B = BV.B, U_ = uid => uid == null ? null : B.units.find(x => x.uid === uid) || null;
    if (cmd.k === 'act') return BT.act(U.st, B, Object.assign({}, cmd.a, { target: U_(cmd.a.t) }));
    if (cmd.k === 'sing') return BT.sing(U.st, B, cmd.side, cmd.song, U_(cmd.t), cmd.c, cmd.r);
    if (cmd.k === 'surr') return BT.surrender(U.st, B, cmd.side, cmd.cost);
    return { ok: false };
  }
  function after() { drainAnims(); renderBar(); setTimeout(tick, 60); }
  function click(h, mx, my) {
    const B = BV.B; if (!h || !humanTurn()) return;
    const u = BT.activeUnit(B), t = BT.unitAt(B, h.c, h.r);
    if (BV.mode) return modeClick(h, t);
    if (t && t.side === u.side && t !== u && u.abil && u.abil.includes('heal') && BT.adjacent(u, t) && t.hpTop < t.hp) { act({ type: 'heal', target: t }); return; }
    if (t && t.side !== u.side) { if (BT.canShoot(B, u)) act({ type: 'shoot', target: t }); else { const s = bestSpot(u, t); if (s) act({ type: 'attack', target: t, c: s.c, r: s.r }); else U.toast('Out of reach.'); } return; }
    if (B.siege && u.side === 0) { const w = B.siege.cells.get(h.c + ',' + h.r); if (w && w.hp > 0) { act({ type: 'wall', c: h.c, r: h.r }); return; } }
    if (!t || t === u) { if (!t) act({ type: 'move', c: h.c, r: h.r }); }
  }
  function modeClick(h, t) {
    const B = BV.B, m = BV.mode, sd = BT.activeUnit(B).side;
    if (m.kind === 'song') {
      const S_ = D.SONGS[m.song];
      if (S_.target === 'body') { const bd = BT.bodyAt(BV.B, h.c, h.r); if (!bd) { U.toast('Click where one of your fallen stacks lies.'); return; } doSing(m.song, bd); return; }
      if (S_.target === 'allyMove') { if (!m.target) { if (t && t.side === sd) { m.target = t; U.toast('Now click where they should go.'); } return; } doSing(m.song, m.target, h.c, h.r); return; }
      doSing(m.song, t); return;
    }
    if (m.kind === 'shift') { if (!m.target) { if (t && t.side === sd && t.shape[0] * t.shape[1] === 1 && t.uid !== BT.activeUnit(B).uid) { m.target = t; U.toast('Now click where they should go.'); } return; } act({ type: 'shift', target: m.target, c: h.c, r: h.r }); return; }
    if (m.kind === 'boulder') { const w = B.siege && B.siege.cells.get(h.c + ',' + h.r); if (w && w.hp > 0) act({ type: 'boulder', c: h.c, r: h.r }); return; }
  }
  function doSing(song, target, c, r) {
    const B = BV.B, side = BT.activeUnit(B).side;
    const res = BT.sing(U.st, B, side, song, target, c, r);
    if (!res.ok) { U.toast(res.why || 'That song cannot go there.'); return; }
    send({ k: 'sing', side, song, t: target ? target.uid : null, c, r });
    BV.mode = null; after();
  }
  function songMenu() {
    const B = BV.B, u = BT.activeUnit(B); if (!u) return;
    if (!BT.canSingNow(U.st, B, u.side)) { U.toast(B.sides[u.side].hushed ? 'You are hushed this round.' : 'You have sung this round already.'); return; }
    const h = U.st.heroes[B.sides[u.side].heroId];
    const songs = h.songs.filter(s => D.SONGS[s].where === 'battle');
    const m = U.modal([el('h2', { text: h.name + ' sings' }), el('p', { cls: 'small muted', text: 'Breath ' + Math.round(h.breath) + '. One song a round.' }),
      el('div', { cls: 'col' }, songs.map(sid => { const s = D.SONGS[sid]; const ok = h.breath >= s.breath && RU.canSing(U.st, h, sid);
        return el('div', { cls: 'row frame' }, [el('div', { style: { flex: 1 } }, [el('b', { text: s.name }), el('div', { cls: 'small muted', text: s.desc })]), el('span', { cls: 'small', text: s.breath + ' Breath' }), btn('Sing', () => { m.close(); if (s.target === 'none') doSing(sid, null); else { BV.mode = { kind: 'song', song: sid }; U.toast({ ally: 'Click one of your stacks.', allyMove: 'Click one of your stacks.', enemy: 'Click an enemy stack.', enemyArea: 'Click an enemy stack.', captain: 'Click one of your captains.', body: 'Click where one of your fallen stacks lies.' }[s.target]); renderBar(); } }, 'duat', null)].map(x => { if (x && x.tagName === 'BUTTON' && !ok) x.disabled = true; return x; })); })),
      el('div', { cls: 'acts' }, [btn('Close', () => m.close())])]);
  }
  const tapWord = () => document.body.classList.contains('fpad-on') ? 'pick' : root.matchMedia && root.matchMedia('(pointer: coarse)').matches ? 'tap' : 'click';
  function renderBar() {
    const B = BV.B, u = BT.activeUnit(B), st = U.st;
    const side = i => { const s = B.sides[i], h = s.heroId && st.heroes[s.heroId], col = s.owner >= 0 ? st.players[s.owner].color : D.NEUTRAL_COLOR;
      return [h ? U.portrait(h.people, h.look, col, 40) : null, el('div', {}, [el('b', { text: s.label }), el('div', { cls: 'small muted', text: h ? 'Breath ' + Math.round(h.breath) + (s.sung ? ' · sang this round' : '') : (s.owner < 0 ? 'The wilds' : '') })])]; };
    BV.sideL.innerHTML = ''; side(0).forEach(x => x && BV.sideL.appendChild(x));
    BV.sideR.innerHTML = ''; side(1).forEach(x => x && BV.sideR.appendChild(x));
    BV.logEl.innerHTML = B.log.slice(-40).map(l => '<div>' + U.esc(l) + '</div>').join(''); BV.logEl.scrollTop = 1e6;
    BV.bar.innerHTML = '';
    if (B.over) return;
    const mine = u && BV.control(u.side) === 'human';
    if (u) { const who = u.kind === 'cap' ? 'Captain ' + u.name : u.n + ' ' + u.name; BV.bar.appendChild(el('div', { cls: 'who' }, [el('span', { text: (mine ? 'Your move: ' : BV.control(u.side) === 'remote' ? (st.players[B.sides[u.side].owner] || {}).name + ' is choosing: ' : 'Their move: ') + who }), el('small', { text: 'Round ' + B.round + (mine ? ' · ' + tapWord() + (BT.canShoot(B, u) ? ' an enemy to shoot' : ' a lit hex to move, or an enemy to attack') : '') })])); }
    if (!mine) return;
    if (u.abil && u.abil.includes('heal')) BV.bar.appendChild(el('span', { cls: 'small muted', text: 'Click a hurt ally beside it to restore it.' }));
    if (u.skirmished) BV.bar.appendChild(el('span', { cls: 'small muted', text: 'They have ridden: shoot, or defend.' }));
    BV.bar.appendChild(btn(keyed('Wait', 'W', 'R1'), () => act({ type: 'wait' }), '', 'Act later this round'));
    BV.bar.appendChild(btn(keyed('Defend', 'D', 'L1'), () => act({ type: 'defend' }), '', '+30% defense until its next turn'));
    const sd = B.sides[u.side], h = sd.heroId && st.heroes[sd.heroId];
    if (h && h.songs.some(s => D.SONGS[s].where === 'battle')) BV.bar.appendChild(btn(keyed('Sing', 'S', '△'), songMenu, 'duat'));
    if (BT.canShift(B, u)) BV.bar.appendChild(btn('Shift an ally', () => { BV.mode = { kind: 'shift' }; U.toast('Click one of your single-hex stacks.'); }, 'duat', 'Kalo’Eik with a Naelst Velki: move an ally through the Duat'));
    if (B.siege && u.side === 0 && u.abil && u.abil.includes('boulder')) BV.bar.appendChild(btn('Hurl a boulder', () => { BV.mode = { kind: 'boulder' }; U.toast('Click a piece of wall.'); }));
    if (BV.mode) BV.bar.appendChild(btn('Cancel', () => { BV.mode = null; renderBar(); }));
    BV.bar.appendChild(el('span', { cls: 'spacer' }));
    if (h && sd.owner >= 0) BV.bar.appendChild(btn('Surrender', () => surrender(u.side), 'danger', 'Pay to leave the field with your hero and army'));
  }
  function surrender(side) {
    const B = BV.B, st = U.st, other = B.sides[1 - side];
    const base = BT.surrenderCost(st, B, side);
    const go = cost => { const r = BT.surrender(st, B, side, cost); if (!r.ok) { U.toast(r.why); return; } send({ k: 'surr', side, cost }); after(); };
    if (BV.net) { U.confirm('Surrender?', 'Pay ' + base + ' gold to leave the field. Your hero and army go home.', () => go(base)); return; }
    if (other.owner >= 0 && st.players[other.owner].kind === 'human' && other.owner !== B.sides[side].owner) {
      /* the other player names the price */
      const inp = el('input', { cls: 'inp', type: 'number', value: base, min: 0, step: 100 });
      const m = U.modal([el('h2', { text: B.sides[side].label + ' wishes to surrender' }), el('p', { text: st.players[other.owner].name + ', name your price.' }), inp, el('div', { cls: 'acts' }, [btn('Refuse', () => m.close()), btn('Accept', () => { m.close(); const c = Math.max(0, +inp.value || 0); if (st.players[B.sides[side].owner].res.gold < c) { U.toast('They cannot pay that much.'); return; } go(c); }, 'primary')])], { dismiss: false });
    } else U.confirm('Surrender?', 'Pay ' + base + ' gold to leave the field. Your hero and army go home.', () => go(base));
  }

  /* ======================= the loop ======================= */
  BV.kick = () => setTimeout(tick, 30);
  function tick() {
    const B = BV.B; if (!B || BV.over) return;
    if (animating()) { setTimeout(tick, 60); return; }
    if (B.over) return finish();
    const u = BT.activeUnit(B); if (!u) return finish();
    renderBar();
    if (BV.control(u.side) === 'remote') {
      const cmd = BV.net && BV.net.next();
      if (!cmd) { setTimeout(tick, 400); return; }
      const r = applyRemote(cmd); if (!r || !r.ok) console.warn('A move from the other device did not fit', cmd);
      drainAnims(); renderBar(); setTimeout(tick, 60); return;
    }
    if (BV.control(u.side) === 'ai') { setTimeout(() => { if (BV.over || !BT.activeUnit(B) || animating()) { setTimeout(tick, 60); return; } BT.aiMove(U.st, B); drainAnims(); renderBar(); setTimeout(tick, 60); }, SU.ui.fast ? 80 : 260); }
  }
  function finish() {
    if (BV.over) return; BV.over = true;
    const B = BV.B; renderBar();
    setTimeout(() => {
      const rep = BT.finish(U.st, B);
      SU.dialogs.battleReport(rep, B, () => { document.getElementById('battle').classList.add('hidden'); SU.mapView.hidden = !document.getElementById('town').classList.contains('hidden'); BV.B = null; BV.G = null; BV.opt = null; BS.free(); BS.clear(); if (BV.done) BV.done(rep, B); });
    }, 700);
  }
})(typeof window !== 'undefined' ? window : globalThis);

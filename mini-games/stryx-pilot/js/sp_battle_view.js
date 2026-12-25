// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   STRYX PILOT — js/sp_battle_view.js
   The boarding battle screen. Both hulls side by side under the
   open sky, gangplanks and vines across the gap, every stack a
   little figure with its count beside it, an initiative bar along
   the bottom, and your Stryx's orders to hand. Point at a stack to
   see what an attack would do; the side you point from is the side
   you attack from.
   ============================================================ */
(function () {
  'use strict';
  const SP = window.SP, FX = window.FX, B = SP.Battle;
  const TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const V = SP.battleView = {};
  let S = null, opts = null, cv = null, ctx = null, W = 0, H = 0, DPR = 1, raf = 0;
  let anim = [], animT = 0, cur = null, hover = null, pending = 0, casting = null, auto = false, popups = [], shownWinner = false;
  const pos = {};           // unit id → drawn position (for tweening)
  const fade = {};          // unit id → death fade
  const flash = {};

  /* ---------------- geometry ---------------- */
  let HS = 30, OX = 0, OY = 0;     // hex size and offset
  const SQ = 0.78;                  // squash the grid a little, for a deck seen from above and in front
  function hexXY(c, r) { const w = Math.sqrt(3) * HS; return [OX + c * w + (r & 1 ? w / 2 : 0), OY + r * HS * 1.5 * SQ]; }
  function pickHex(x, y) {
    let best = null, bd = 1e9;
    for (let c = 0; c < B.COLS; c++) for (let r = 0; r < B.ROWS; r++) { const [hx, hy] = hexXY(c, r); const d = Math.hypot(hx - x, (hy - y) / SQ); if (d < bd) { bd = d; best = [c, r]; } }
    return bd < HS * 1.05 ? best : null;
  }
  function layout() {
    const r = cv.getBoundingClientRect(); DPR = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const top = Math.min(120, H * 0.17), bottom = Math.min(40, H * 0.06);
    HS = Math.min((W - 40) / (Math.sqrt(3) * (B.COLS + 0.5)), (H - top - bottom) / ((B.ROWS - 1) * 1.5 * SQ + 1.9));
    const gw = Math.sqrt(3) * HS * (B.COLS + 0.5), gh = (B.ROWS - 1) * 1.5 * HS * SQ;
    OX = (W - gw) / 2 + Math.sqrt(3) * HS / 2; OY = top + (H - top - bottom - gh) / 2 + HS * 0.6;
  }
  function hexPath(x, y, s) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; const px = x + Math.cos(a) * s, py = y + Math.sin(a) * s * SQ; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); }

  /* ---------------- open and close ---------------- */
  /* o: { S, title, foeName, foeShip, onEnd(result) } */
  V.open = function (o) {
    opts = o; S = o.S; cv = $('bcv'); ctx = cv.getContext('2d');
    anim = []; popups = []; sparks.length = 0; shots.length = 0; fx.length = 0; shake = 0; stage = null; hover = null; cursorOn = false; casting = null; auto = false; shownWinner = false; pending = 0;
    Object.keys(pos).forEach(k => delete pos[k]); Object.keys(fade).forEach(k => delete fade[k]);
    S.units.forEach(u => { pos[u.id] = hexXY(u.c, u.r); });
    $('battle').classList.remove('hidden');
    $('bTitle').textContent = o.title || 'Boarding!';
    $('bResult').classList.add('hidden');
    layout(); S.units.forEach(u => { pos[u.id] = hexXY(u.c, u.r); });
    takeEvents();
    buildButtons();
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame);
  };
  V.close = function () { cancelAnimationFrame(raf); stage = null; $('battle').classList.add('hidden'); S = null; };
  V.isOpen = () => !!S;

  function buildButtons() {
    const bar = $('bButtons'); bar.innerHTML = '';
    const mk = (txt, fn, id, title) => { const b = document.createElement('button'); b.className = 'btn small'; b.innerHTML = txt; b.type = 'button'; if (id) b.id = id; if (title) b.title = title; b.addEventListener('click', fn); bar.appendChild(b); return b; };
    const hint = (k, p) => ' <span class="muted"><span class="kb-hint">' + k + '</span><span class="ps-hint">' + p + '</span></span>';
    mk('⏳ Wait' + hint('W', 'L1'), () => mine() && act({ t: 'wait' }), 'bWait', 'Act later this round');
    mk('🛡 Defend' + hint('D', '□'), () => mine() && act({ t: 'defend' }), 'bDef', 'Stand ready: harder to hurt until your next turn');
    mk('🌿 Orders' + hint('O', '△'), toggleOrders, 'bOrd', 'Your Stryx gives one order a round');
    mk('⚙ Auto' + hint('A', 'touchpad'), setAuto, 'bAuto', 'Let your crew fight on their own');
    mk('✂ Cut the vines' + hint('Esc', 'options'), flee, 'bFlee', 'Retreat');
  }
  function setAuto() { auto = !auto; $('bAuto').classList.toggle('on', auto); }
  function flee() { if (!S || S.winner) return; SP.ask('Cut the vines and pull away? The battle is lost, but your ship gets clear.', 'Cut them', () => { if (!S || S.winner) return; B.retreat(S); takeEvents(); }, 'Fight on'); }
  V.back = function () { $('bOrders').classList.add('hidden'); casting = null; };
  let ordersSig = '';
  function toggleOrders() {
    const box = $('bOrders');
    if (!box.classList.contains('hidden')) { box.classList.add('hidden'); casting = null; return; }
    fillOrders();
  }
  function fillOrders() {
    const box = $('bOrders');
    ordersSig = (mine() ? 1 : 0) + ':' + S.will + ':' + S.castThisRound;
    box.innerHTML = '<div class="small muted">Will ' + S.will + ' of ' + S.maxWill + (S.castThisRound ? ' · already given an order this round' : '') + '</div>';
    SP.ORDERS.forEach(o => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small order';
      b.innerHTML = '<b>' + o.name + '</b> · ' + o.will + ' will<br><span class="muted">' + o.about + '</span>';
      b.disabled = !B.canCast(S, o) || !mine();
      b.addEventListener('click', () => { casting = o; box.classList.add('hidden'); say('Choose a target for ' + o.name + '.'); });
      box.appendChild(b);
    });
    box.classList.remove('hidden');
  }
  function say(t) { $('bLog').textContent = t; }

  /* ---------------- events → animations ---------------- */
  function takeEvents() {
    while (S.events.length) {
      const e = S.events.shift();
      anim.push(e);
    }
  }
  const nameOf = u => u ? (B.T(u).short || B.T(u).name) + (u.side === 'B' ? ' (theirs)' : '') : '?';
  function popup(x, y, text, col, big) { popups.push({ x, y, text, col, t: 0, big }); }
  function stepAnim(dt) {
    if (!anim.length) return false;
    const e = anim[0];
    animT += dt;
    const done = () => { anim.shift(); animT = 0; };
    if (e.t === 'move') {
      const per = 0.11, i = Math.min(e.path.length - 1, Math.floor(animT / per)), k = (animT % per) / per;
      const a = hexXY(e.path[i][0], e.path[i][1]), b = e.path[Math.min(e.path.length - 1, i + 1)];
      const bb = hexXY(b[0], b[1]);
      pos[e.id] = [a[0] + (bb[0] - a[0]) * k, a[1] + (bb[1] - a[1]) * k - Math.sin(k * Math.PI) * 4];
      if (animT >= per * (e.path.length - 1)) { const u = B.unit(S, e.id); pos[e.id] = hexXY(u.c, u.r); done(); }
      return true;
    }
    if (e.t === 'hit') {
      if (!e.shown) {
        e.shown = true;
        const a = B.unit(S, e.att), d = B.unit(S, e.def), pa = pos[e.att], pd = pos[e.def];
        if (e.ranged) { for (let k = 0; k < Math.min(4, a ? a.n : 1); k++) shots.push({ x: pa[0] - k * 5, y: pa[1] - HS * 0.7 + k * 3, tx: pd[0] + (k - 1) * 6, ty: pd[1] - HS * 0.5, t: -k * 0.10, kind: a && B.T(a).duat ? 'knife' : 'stone' }); }
        else lunge[e.att] = { tx: pd[0], ty: pd[1], t: 0 };
        setTimeout(() => {
          if (!S) return;
          flash[e.def] = 0.4; const big = Math.min(1, e.dmg / 40 + (e.kills ? 0.35 : 0)); burst(pd[0], pd[1] - HS * 0.5, 8 + Math.round(big * 16), e.lucky ? '#ffe070' : '#ffc890', 130 + big * 150); shake = Math.max(shake, (e.ranged ? 1.5 : 3) + big * 6); if (!e.ranged) fx.push({ kind: 'slash', x: pd[0], y: pd[1] - HS * 0.5, t: 0, dir: pd[0] >= pa[0] ? 1 : -1 }); buzz(90, 0.25 + big * 0.6);
          popup(pd[0], pd[1] - HS, '−' + e.dmg + (e.kills ? '   ' + e.kills + ' down' : ''), e.lucky ? '#ffe070' : '#ffb0a0', e.lucky);
          if (e.lucky) popup(pd[0], pd[1] - HS * 1.8, 'Lucky strike!', '#ffe070');
          say(nameOf(a) + (e.retaliation ? ' strike back at ' : e.ranged ? ' shoot ' : ' attack ') + nameOf(d) + ': ' + e.dmg + ' harm' + (e.kills ? ', ' + e.kills + ' fall.' : '.'));
          SFX(e.ranged ? 'shoot' : 'hit');
        }, e.ranged ? 370 : 185);
      }
      if (animT > (e.ranged ? 0.62 : 0.50)) done();
      return true;
    }
    if (e.t === 'miss') { if (!e.shown) { e.shown = true; const d = pos[e.def]; popup(d[0], d[1] - HS, 'passes through!', '#c8d8f0'); } if (animT > 0.4) done(); return true; }
    if (e.t === 'death') { fade[e.id] = fade[e.id] || 0.001; if (animT > 0.25) done(); return true; }
    if (e.t === 'cast' || e.t === 'captain') {
      if (!e.shown) {
        e.shown = true; SFX('cast'); shake = Math.max(shake, 3);
        const t = e.target ? pos[e.target] : null;
        const name = e.t === 'cast' ? (SP.ORDERS.find(o => o.id === e.order) || {}).name : (SP.CAPT_ORDERS.find(o => o.id === e.order) || {}).name;
        say((e.t === 'cast' ? 'Your Stryx: ' : (opts.foeName || 'The captain') + ': ') + name + '!');
        if (t) fx.push({ kind: e.order, x: t[0], y: t[1], t: 0 });
        (e.hits || []).forEach(h => { const p = pos[h.id]; if (p) { flash[h.id] = 0.4; fx.push({ kind: e.order, x: p[0], y: p[1], t: 0 }); if (h.kills) popup(p[0], p[1] - HS, h.kills + ' down', '#ffb0a0'); } });
        if (e.order === 'step' && e.id) pos[e.id] = hexXY(e.to[0], e.to[1]);
      }
      if (animT > 0.7) done();
      return true;
    }
    if (e.t === 'morale') { if (!e.shown) { e.shown = true; const p = pos[e.id]; popup(p[0], p[1] - HS * 1.4, 'Good morale!', '#b8f090', true); } if (animT > 0.5) done(); return true; }
    if (e.t === 'round') { if (!e.shown) { e.shown = true; popup(W / 2, 46, 'Round ' + e.n, '#ffe2a0', true); } if (animT > 0.35) done(); return true; }
    if (e.t === 'surrender') { if (!e.shown) { e.shown = true; popup(W / 2, H / 2, 'They strike their colours!', '#ffe2a0', true); } if (animT > 1.2) done(); return true; }
    if (e.t === 'wait') { const u = B.unit(S, e.id); say(nameOf(u) + ' wait.'); done(); return true; }
    if (e.t === 'defend') { const u = B.unit(S, e.id); say(nameOf(u) + ' stand ready.'); done(); return true; }
    done(); return true;
  }

  /* ---------------- the player's clicks ---------------- */
  const mine = () => S && !S.winner && !anim.length && B.unit(S, S.turn) && B.unit(S, S.turn).side === 'A' && !auto;
  function act(a) { if (B.act(S, a)) { casting = null; takeEvents(); return true; } return false; }
  /* what a click on this hex would do */
  function intent(c, r, mx, my) {
    const u = B.unit(S, S.turn); if (!u) return null;
    const there = B.at(S, c, r);
    if (casting) {
      if (!there) return null;
      if (casting.target === 'enemy' && there.side !== 'B') return null;
      if ((casting.target === 'ally') && there.side !== 'A') return null;
      return { t: 'cast', id: casting.id, target: there.id };
    }
    const opt = B.options(S, u);
    if (there && there.side === 'B') {
      if (opt.shots.indexOf(there.id) >= 0) return { t: 'shoot', target: there.id, exp: B.expected(S, u, there, true) };
      const ats = opt.attacks.filter(a => a.target === there.id);
      if (!ats.length) return null;
      /* attack from the side the pointer is on */
      let best = ats[0], bd = 1e9;
      ats.forEach(a => { const p = hexXY(a.from[0], a.from[1]); const d = Math.hypot(p[0] - mx, p[1] - my); if (d < bd) { bd = d; best = a; } });
      return { t: 'attack', target: there.id, c: best.from[0], r: best.from[1], exp: B.expected(S, u, there, false) };
    }
    const o = opt.reach[B.key(c, r)];
    if (o && o.d > 0 && !o.through) return { t: 'move', c, r };
    return null;
  }
  function onMove(e) {
    if (!S) return;
    const rc = cv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
    const h = pickHex(x, y);
    cursorOn = false; hover = h ? { c: h[0], r: h[1], x, y, it: mine() ? intent(h[0], h[1], x, y) : null } : null;
    const u = h ? B.at(S, h[0], h[1]) : null;
    $('bInfo').innerHTML = u ? info(u) : '';
  }
  /* the hex cursor, for arrow keys and a controller: it steps from hex to hex, and strikes from the side nearest your crew */
  let cursorOn = false;
  function aimAt(c, r) { const u = B.unit(S, S.turn), p = u ? pos[u.id] || hexXY(u.c, u.r) : hexXY(c, r); cursorOn = true; hover = { c, r, x: p[0], y: p[1], it: mine() ? intent(c, r, p[0], p[1]) : null }; const q = B.at(S, c, r); $('bInfo').innerHTML = q ? info(q) : ''; }
  function stepCursor(dc, dr) { const u = B.unit(S, S.turn); let c = hover ? hover.c : u ? u.c : 3, r = hover ? hover.r : u ? u.r : 3; c = Math.max(0, Math.min(B.COLS - 1, c + dc)); r = Math.max(0, Math.min(B.ROWS - 1, r + dr)); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); aimAt(c, r); }
  function press() { if (!hover) { stepCursor(0, 0); return; } if (cursorOn) aimAt(hover.c, hover.r); doIt(); }
  function onClick(e) {
    onMove(e); doIt();
  }
  function doIt() {
    if (!mine() || !hover || !hover.it) return;
    const it = hover.it;
    if (it.t === 'cast') { if (B.cast(S, it.id, it.target)) { casting = null; takeEvents(); } return; }
    act(it);
  }
  function info(u) {
    const T = B.T(u);
    return '<b>' + u.n + ' ' + T.name + '</b>' + (u.side === 'B' ? ' <span class="muted">(theirs)</span>' : '') +
      '<br>attack ' + T.atk + ' · defence ' + T.def + (u.defending ? ' (+30%)' : '') + ' · harm ' + T.dmg[0] + '–' + T.dmg[1] + ' · health ' + u.hp + '/' + T.hp + ' · speed ' + B.speed(u) + (T.shots ? ' · shots ' + u.shots : '') +
      (u.rootT > 0 ? ' · <i>bound by roots</i>' : '') + '<br><span class="muted">' + T.about + '</span>';
  }

  const SFX = k => { if (SP.sound) SP.sound.play({ hit: 'slash' }[k] || k); };
  const buzz = (ms, k) => { if (window.FlakePad) window.FlakePad.rumble(ms, k); };

  /* ---------------- the loop ---------------- */
  let last = 0;
  const shots = [], lunge = {}, fx = [];
  function frame(t) {
    if (!S) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    const busy = stepAnim(dt);
    if (!busy) {
      takeEvents();
      if (!anim.length && !S.winner) {
        const u = B.unit(S, S.turn);
        if (u && (u.side === 'B' || auto)) { pending += dt; if (pending > (auto ? 0.25 : 0.45)) { pending = 0; B.aiStep(S); takeEvents(); } }
        else pending = 0;
      }
      if (!anim.length && S.winner && !shownWinner) { shownWinner = true; setTimeout(showResult, 500); }
    }
    draw(t / 1000, dt);
    queueBar();
    /* the orders panel follows whose turn it is */
    if (!$('bOrders').classList.contains('hidden') && ordersSig !== (mine() ? 1 : 0) + ':' + S.will + ':' + S.castThisRound) fillOrders();
  }

  /* ---------------- drawing ---------------- */
  const PT = SP.paint, calm = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const sparks = []; let shake = 0, stage = null, stageSig = '';
  function burst(x, y, n, col, sp, up) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - (up || 60), t: 0, life: 0.35 + Math.random() * 0.5, r: 1.2 + Math.random() * 2, col }); } if (sparks.length > 260) sparks.splice(0, sparks.length - 260); }
  /* everything that stands still, painted once: the sky, both hulls, the planks across */
  function paintStage() {
    const c = FX.canvas(Math.round(W * DPR), Math.round(H * DPR)), g = c.getContext('2d'), r = SP.rng(77); g.scale(DPR, DPR);
    const pic = SP.space && SP.space.ok && SP.space.sky(0);
    if (pic) { const k = Math.max(W / 1600, H / 1000); g.drawImage(pic, (W - 1600 * k) / 2, (H - 1000 * k) / 2, 1600 * k, 1000 * k); g.fillStyle = 'rgba(60,70,150,.10)'; g.fillRect(0, 0, W, H); }
    else { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0c1032'); q.addColorStop(1, '#3a2c5c'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    /* cloud lying below the ships */
    for (let i = 0; i < 26; i++) { const sz = HS * (6 + r() * 8), x = r() * W, y = H * (0.55 + r() * 0.6); g.globalAlpha = 0.16 + r() * 0.16; g.drawImage(PT.mist(i % 2), x - sz / 2, y - sz / 2, sz, sz * 0.7); } g.globalAlpha = 1;
    const [lx] = hexXY(-0.6, 3), [mx] = hexXY(B.COLS / 2 - 0.5, 3), [rx] = hexXY(B.COLS - 0.4, 3), top = hexXY(0, 0)[1] - HS * 1.25, bot = hexXY(0, B.ROWS - 1)[1] + HS * 1.2;
    deck(g, lx, mx - HS * 0.8, top, bot, '#8a5a36', '#5c2a1c', '#a85c38', false, r); deck(g, mx + HS * 0.8, rx, top, bot, opts.foeHull === '#3a4a5a' ? '#7d8b98' : opts.foeHull === '#4a3420' ? '#8a6a42' : '#66546a', FX.shade(opts.foeHull || '#3a2a34', 0.02), FX.shade(opts.foeHull || '#3a2a34', 0.35), true, r);
    /* vines and planks over the drop */
    for (let c2 = 0; c2 < B.COLS; c2++) for (let q = 0; q < B.ROWS; q++) if (S.cells[B.key(c2, q)].t === 'plank') { const [x, y] = hexXY(c2, q), w = HS * 1.75, h = HS * 0.42; g.fillStyle = 'rgba(0,0,10,.45)'; g.fillRect(x - w, y - h + 9, w * 2, h * 2); for (let k = 0; k < 11; k++) { const px = x - w + k * w * 2 / 11, j = (r() - 0.5) * 3; g.fillStyle = FX.mix('#5a3a20', '#a87c4c', r()); g.fillRect(px + 0.6, y - h + j, w * 2 / 11 - 1.2, h * 2); g.fillStyle = 'rgba(255,230,190,.25)'; g.fillRect(px + 0.6, y - h + j, w * 2 / 11 - 1.2, 1.4); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px + 0.6, y + h + j - 2, w * 2 / 11 - 1.2, 2.5); } [-1, 1].forEach(sd => { g.strokeStyle = '#2c4a1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - w, y + sd * h); g.quadraticCurveTo(x, y + sd * h + 6, x + w, y + sd * h); g.stroke(); g.strokeStyle = '#7fae4a'; g.lineWidth = 2; g.stroke(); for (let k = 0; k < 7; k++) FX.leaf(g, x - w + r() * w * 2, y + sd * h + 3, r() * TAU, HS * 0.22, k % 2 ? '#6f9f45' : '#8fc05a'); }); }
    for (let q = 0; q < B.ROWS; q += 2) { const a = hexXY(B.COLS / 2 - 1.5, q), b = hexXY(B.COLS / 2 + 0.5, q); g.lineCap = 'round'; [[6, '#1c3012'], [3.6, '#4d7a30'], [1.2, '#a8d070']].forEach(z => { g.lineWidth = z[0]; g.strokeStyle = z[1]; g.beginPath(); g.moveTo(a[0], a[1] - HS * 0.8); g.quadraticCurveTo((a[0] + b[0]) / 2, a[1] - HS * 0.1, b[0], b[1] - HS * 0.8); g.stroke(); }); for (let k = 1; k < 6; k++) { const t = k / 6, x = a[0] + (b[0] - a[0]) * t, y = a[1] - HS * 0.8 + Math.sin(t * Math.PI) * HS * 0.35; FX.leaf(g, x, y, r() * TAU, HS * 0.24, k % 2 ? '#6f9f45' : '#93c25c'); } }
    /* faint hexes, worn into the boards */
    for (let c2 = 0; c2 < B.COLS; c2++) for (let q = 0; q < B.ROWS; q++) { const t = S.cells[B.key(c2, q)].t; if (t === 'gap') continue; const [x, y] = hexXY(c2, q); g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * HS * 0.95, y + Math.sin(a) * HS * 0.95 * SQ); } g.closePath(); g.strokeStyle = 'rgba(20,8,4,.30)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,236,200,.16)'; g.lineWidth = 1; g.stroke(); }
    const v = g.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.4, W / 2, H * 0.48, Math.hypot(W, H) * 0.58); v.addColorStop(0, 'rgba(4,4,16,0)'); v.addColorStop(1, 'rgba(4,4,16,.62)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    const sun = g.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(W, H) * 0.8); sun.addColorStop(0, 'rgba(255,196,120,.34)'); sun.addColorStop(0.5, 'rgba(255,170,100,.09)'); sun.addColorStop(1, 'rgba(255,170,100,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = sun; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    return c;
  }
  function deck(g, x0, x1, top, bot, wood, bark, barkHi, foe, r) {
    const w = x1 - x0, mid = (top + bot) / 2, n = FX.noise(foe ? 9 : 4), path = o => { g.beginPath(); g.moveTo(x0 + w * 0.07 - o, top - o); g.lineTo(x1 - w * 0.05 + o, top - o); g.quadraticCurveTo(x1 + w * 0.03 + o * 1.4, mid, x1 - w * 0.05 + o, bot + o); g.lineTo(x0 + w * 0.07 - o, bot + o); g.quadraticCurveTo(x0 - w * 0.06 - o * 1.4, mid, x0 + w * 0.07 - o, top - o); g.closePath(); };
    /* the flank of the hull below the rail, going down into the dark */
    for (let k = 14; k >= 0; k--) { g.save(); g.translate(0, k * HS * 0.10); path(HS * 0.55 - k * HS * 0.028); g.fillStyle = FX.mix(FX.shade(bark, -0.12), '#07060f', k / 15); g.fill(); g.restore(); }
    /* the thick lip of living bark */
    path(HS * 0.55); g.fillStyle = bark; g.fill(); g.save(); path(HS * 0.55); g.clip(); for (let i = 0; i < 900; i++) { const a = r() * TAU, k = 0.94 + r() * 0.2, x = (x0 + x1) / 2 + Math.cos(a) * w * 0.56 * k, y = mid + Math.sin(a) * (bot - top) * 0.60 * k; g.strokeStyle = r() < 0.5 ? FX.rgba(barkHi, 0.5) : 'rgba(10,4,6,.4)'; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6 - Math.sin(a) * 15, y + Math.cos(a) * 9); g.stroke(); } g.restore();
    path(HS * 0.16); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 7; g.stroke(); g.strokeStyle = FX.rgba(barkHi, 0.75); g.lineWidth = 2; path(HS * 0.5); g.stroke();
    g.save(); path(0); g.clip(); g.fillStyle = wood; g.fillRect(x0 - w, top - 10, w * 3, bot - top + 20);
    const ph = HS * 0.42; for (let j = 0; top + j * ph < bot + ph; j++) { const y = top + j * ph; let x = x0 - 20 - r() * 120; while (x < x1 + 20) { const L = HS * (2.6 + r() * 2.6), d = r(); g.fillStyle = d < 0.5 ? 'rgba(20,8,6,' + (0.06 + d * 0.34) + ')' : 'rgba(255,224,180,' + (d - 0.5) * 0.34 + ')'; g.fillRect(x, y, L, ph); for (let k = 0; k < 5; k++) { g.strokeStyle = r() < 0.6 ? 'rgba(30,12,6,.22)' : 'rgba(255,230,190,.12)'; g.lineWidth = 0.7; const yy = y + 2 + r() * (ph - 4), xa = x + r() * L * 0.5; g.beginPath(); g.moveTo(xa, yy); g.bezierCurveTo(xa + L * 0.15, yy + (r() - 0.5) * 3, xa + L * 0.3, yy + (r() - 0.5) * 3, xa + L * 0.45, yy); g.stroke(); } g.fillStyle = 'rgba(16,6,4,.7)'; g.fillRect(x, y, 1.6, ph); g.beginPath(); g.arc(x + 6, y + ph * 0.3, 1, 0, TAU); g.arc(x + 6, y + ph * 0.72, 1, 0, TAU); g.arc(x + L - 5, y + ph * 0.5, 1, 0, TAU); g.fill(); x += L; } g.fillStyle = 'rgba(16,6,4,.62)'; g.fillRect(x0 - 20, y, w + 60, 1.6); g.fillStyle = 'rgba(255,232,196,.15)'; g.fillRect(x0 - 20, y + 1.8, w + 60, 1.1); }
    /* stains, moss, the shade of the rail, warm light from the star */
    for (let i = 0; i < 9; i++) { const x = x0 + r() * w, y = top + r() * (bot - top), q = HS * (0.8 + r() * 1.8), k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, 'rgba(20,10,10,.24)'); k.addColorStop(1, 'rgba(20,10,10,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); } void n;
    const s1 = g.createLinearGradient(0, top, 0, bot); s1.addColorStop(0, 'rgba(8,4,16,.62)'); s1.addColorStop(0.11, 'rgba(8,4,16,.10)'); s1.addColorStop(0.75, 'rgba(8,4,16,0)'); s1.addColorStop(1, 'rgba(8,4,16,.40)'); g.fillStyle = s1; g.fillRect(x0 - w, top, w * 3, bot - top); const s2 = g.createLinearGradient(x0, 0, x1, 0); s2.addColorStop(0, 'rgba(8,4,16,.45)'); s2.addColorStop(0.10, 'rgba(255,200,130,.10)'); s2.addColorStop(0.6, 'rgba(255,200,130,0)'); s2.addColorStop(1, 'rgba(8,4,16,.34)'); g.fillStyle = s2; g.fillRect(x0 - w, top, w * 3, bot - top); g.restore();
    /* posts along the back rail, with lanterns and leaves */
    for (let i = 0; i <= 7; i++) { const x = x0 + w * (0.09 + i * 0.118), y = top - HS * 0.18; g.fillStyle = '#1a0c08'; g.fillRect(x - 4, y - HS * 0.62, 8, HS * 0.75); g.fillStyle = barkHi; g.fillRect(x - 3, y - HS * 0.62, 3.4, HS * 0.72); if (i % 3 === 1) { g.fillStyle = '#2a1a10'; g.fillRect(x - 6, y - HS * 1.05, 12, HS * 0.42); g.fillStyle = foe ? '#c8a0ff' : '#ffdc90'; g.fillRect(x - 4, y - HS * 1.0, 8, HS * 0.32); } } g.fillStyle = '#1a0c08'; g.fillRect(x0 + w * 0.08, top - HS * 0.84, w * 0.85, 7); g.fillStyle = barkHi; g.fillRect(x0 + w * 0.08, top - HS * 0.84, w * 0.85, 3);
    if (!foe) for (let i = 0; i < 60; i++) { const a = r() < 0.7; const x = a ? x0 + w * (0.05 + r() * 0.9) : x0 + (r() - 0.6) * HS * 0.6, y = a ? (r() < 0.45 ? top - HS * 0.6 : bot + HS * 0.42) + (r() - 0.5) * HS * 0.4 : top + r() * (bot - top); FX.leaf(g, x, y, r() * TAU, HS * (0.22 + r() * 0.2), ['#3f6a2a', '#5f8f3a', '#86b450'][i % 3]); }
    else for (let i = 0; i < 9; i++) { const x = x0 + w * (0.08 + i * 0.105), y = bot + HS * 0.4; g.fillStyle = '#0e0a14'; g.beginPath(); g.moveTo(x - HS * 0.2, y); g.lineTo(x, y + HS * 0.95); g.lineTo(x + HS * 0.2, y); g.fill(); g.fillStyle = FX.rgba(barkHi, 0.6); g.beginPath(); g.moveTo(x - HS * 0.2, y); g.lineTo(x, y + HS * 0.95); g.lineTo(x - HS * 0.04, y); g.fill(); }
  }
  function draw(now, dt) {
    const sig = W + 'x' + H + ':' + (opts.foeHull || '') + (SP.space && SP.space.ok ? 1 : 0); if (!stage || stageSig !== sig) { stage = paintStage(); stageSig = sig; }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); shake = Math.max(0, shake - dt * (shake * 7 + 8)); const sh = calm ? 0 : shake; ctx.drawImage(stage, 0, 0, W, H); ctx.translate(Math.sin(now * 71) * sh, Math.cos(now * 57) * sh * 0.7); if (sh > 0.4) ctx.drawImage(stage, 0, 0, W, H);
    for (let i = 0; i < 6; i++) { const sz = HS * (5 + (i % 3) * 2), x = ((i * 331 + now * (9 + i * 3)) % (W + sz * 2)) - sz, y = H * (0.80 + 0.05 * (i % 4)); ctx.globalAlpha = 0.17; ctx.drawImage(PT.mist(i % 2), x - sz / 2, y - sz / 2, sz, sz * 0.6); } ctx.globalAlpha = 1;
    /* lantern light, flickering */
    ctx.globalCompositeOperation = 'lighter'; const [lx0] = hexXY(-0.6, 3), [mx0] = hexXY(B.COLS / 2 - 0.5, 3), [rx0] = hexXY(B.COLS - 0.4, 3), ty0 = hexXY(0, 0)[1] - HS * 2.3; [[lx0, mx0 - HS * 0.8, '#ffb050'], [mx0 + HS * 0.8, rx0, '#a878ff']].forEach((q, a) => [1, 4, 7].forEach(i => PT.orb(ctx, q[0] + (q[1] - q[0]) * (0.09 + i * 0.118), ty0, HS * 1.7, q[2], 0.42 + 0.06 * Math.sin(now * 9 + i * 3 + a)))); ctx.globalCompositeOperation = 'source-over';
    const u = S.winner ? null : B.unit(S, S.turn);
    if (u && !anim.length) {
      const [ux, uy] = pos[u.id] || hexXY(u.c, u.r), pl = 0.5 + 0.5 * Math.sin(now * 4);
      hexPath(ux, uy, HS * 0.96); ctx.fillStyle = u.side === 'A' ? 'rgba(255,220,110,' + (0.24 + pl * 0.16) + ')' : 'rgba(255,110,110,.28)'; ctx.fill(); ctx.strokeStyle = u.side === 'A' ? '#ffe6a0' : '#ff9a90'; ctx.lineWidth = 2.4; ctx.stroke();
      if (u.side === 'A' && !auto) {
        const opt = B.options(S, u);
        if (hover) hover.it = intent(hover.c, hover.r, hover.x, hover.y);
        opt.moves.forEach(o => { const [x, y] = hexXY(o.c, o.r); hexPath(x, y, HS * 0.88); ctx.fillStyle = 'rgba(150,220,255,.17)'; ctx.fill(); ctx.strokeStyle = 'rgba(180,230,255,.30)'; ctx.lineWidth = 1; ctx.stroke(); });
        if (!casting) { const can = {}; opt.shots.forEach(id => { can[id] = 1; }); opt.attacks.forEach(a => { can[a.target] = 1; }); Object.keys(can).forEach(id => { const v = B.unit(S, isNaN(id) ? id : +id); if (!v) return; const [x, y] = pos[v.id]; hexPath(x, y, HS * 0.93); ctx.strokeStyle = 'rgba(255,110,84,' + (0.55 + pl * 0.3) + ')'; ctx.lineWidth = 2.4; ctx.stroke(); }); }
        if (hover && hover.it && !casting) {
          const it = hover.it;
          if (it.t === 'move' || it.t === 'attack') {
            const p = B.path(opt.reach, it.c, it.r); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            [['rgba(30,14,0,.6)', 7], ['rgba(255,236,170,.95)', 3.4]].forEach(z => { ctx.strokeStyle = z[0]; ctx.lineWidth = z[1]; ctx.setLineDash([9, 8]); ctx.lineDashOffset = -now * 40; ctx.beginPath(); p.forEach((q, i) => { const [x, y] = hexXY(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }); ctx.setLineDash([]);
            const [x, y] = hexXY(it.c, it.r); hexPath(x, y, HS * 0.9); ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 2.5; ctx.stroke();
          }
          if (it.t === 'attack' || it.t === 'shoot') { const tgt = B.unit(S, it.target), [tx, ty] = pos[tgt.id]; hexPath(tx, ty, HS * 0.96); ctx.fillStyle = 'rgba(255,80,60,.42)'; ctx.fill(); }
        }
        if (casting) S.units.forEach(v => { if (!v.alive) return; const ok = (casting.target === 'enemy' && v.side === 'B') || (casting.target === 'ally' && v.side === 'A') || casting.target === 'area'; if (!ok) return; const [x, y] = pos[v.id]; hexPath(x, y, HS * 0.96); ctx.fillStyle = 'rgba(160,255,120,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(180,255,140,' + (0.55 + Math.sin(now * 6) * 0.35) + ')'; ctx.lineWidth = 3; ctx.stroke(); });
      }
    }
    if (cursorOn && hover && !S.winner) { const [x, y] = hexXY(hover.c, hover.r), k = 1 + Math.sin(now * 6) * 0.04; hexPath(x, y, HS * 1.03 * k); ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#fff3c0'; ctx.lineWidth = 3; ctx.stroke(); }
    /* masts, crates and crews together, back rows first */
    const things = S.units.filter(v => v.alive || (fade[v.id] && fade[v.id] < 1)).map(v => ({ y: (pos[v.id] || [0, 0])[1], v }));
    Object.values(S.cells).forEach(c => { if (c.t === 'mast' || c.t === 'crate') { const [x, y] = hexXY(c.c, c.r); things.push({ y: y - 1, c, x }); } });
    things.sort((a, b) => a.y - b.y).forEach(o => {
      if (o.c) { if (o.c.t === 'mast') mast(o.x, o.y, o.c.c > B.COLS / 2, now); else crate(o.x, o.y, o.c.c * 7 + o.c.r); return; }
      const v = o.v; let [x, y] = pos[v.id] || hexXY(v.c, v.r); if (fade[v.id]) fade[v.id] += dt * 1.5;
      const L = lunge[v.id]; let lean = 0;
      if (L) { L.t += dt * 3.0; const q = Math.min(1, L.t), k = q < 0.28 ? -0.10 * Math.sin(q / 0.28 * Math.PI) : Math.sin((q - 0.28) / 0.72 * Math.PI) * 0.62; x += (L.tx - x) * k; y += (L.ty - y) * k; lean = k; if (L.t >= 1) delete lunge[v.id]; }
      const mv = anim.length && anim[0].t === 'move' && anim[0].id === v.id;
      ctx.globalAlpha = fade[v.id] ? Math.max(0, 1 - fade[v.id]) : 1; crowd(v, x, y, now, mv, lean); ctx.globalAlpha = 1;
    });
    S.units.forEach(v => { if (v.alive) { const [x, y] = pos[v.id] || hexXY(v.c, v.r); badge(v, x, y); } });
    /* missiles, orders taking hold, sparks, numbers */
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.t += dt * 2.6; if (s.t < 0) continue;
      const k = Math.min(1, s.t), x = s.x + (s.tx - s.x) * k, y = s.y + (s.ty - s.y) * k - Math.sin(k * Math.PI) * HS * 1.5, k0 = Math.max(0, k - 0.12), px = s.x + (s.tx - s.x) * k0, py = s.y + (s.ty - s.y) * k0 - Math.sin(k0 * Math.PI) * HS * 1.5;
      const g = ctx.createLinearGradient(px, py, x, y), cc = s.kind === 'knife' ? '190,150,255' : '255,226,180'; g.addColorStop(0, 'rgba(' + cc + ',0)'); g.addColorStop(1, 'rgba(' + cc + ',.85)'); ctx.strokeStyle = g; ctx.lineWidth = s.kind === 'knife' ? 5 : 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      if (s.kind === 'knife') { PT.orb(ctx, x, y, 18, '#a080ff', 0.7); ctx.save(); ctx.translate(x, y); ctx.rotate(s.t * 24); ctx.fillStyle = '#f2eeff'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(0, -4, 11, 0); ctx.quadraticCurveTo(0, 3, -10, 0); ctx.fill(); ctx.restore(); }
      else { ctx.fillStyle = '#8d8478'; ctx.beginPath(); ctx.arc(x, y, HS * 0.13, 0, TAU); ctx.fill(); ctx.fillStyle = '#e4dccc'; ctx.beginPath(); ctx.arc(x - 1.4, y - 1.4, HS * 0.06, 0, TAU); ctx.fill(); }
      if (s.t >= 1) shots.splice(i, 1);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt * (f.kind === 'slash' ? 4 : 1.5); const a = Math.max(0, 1 - f.t);
      if (f.kind === 'slash') { ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.dir, 1); ctx.rotate(-0.5); const r = HS * 0.95, a0 = -1.7 + f.t * 1.5; for (let k = 0; k < 7; k++) { ctx.globalAlpha = a * (1 - k / 7); ctx.strokeStyle = k < 2 ? '#ffffff' : '#ffd9a0'; ctx.lineWidth = HS * 0.16 * (1 - k / 8); ctx.beginPath(); ctx.arc(0, 0, r - k, a0 - k * 0.12, a0 + 0.5); ctx.stroke(); } ctx.restore(); ctx.globalAlpha = 1; }
      else if (f.kind === 'flare' || f.kind === 'storm') { const c = f.kind === 'flare' ? '#ff9a30' : '#a080ff'; PT.orb(ctx, f.x, f.y - HS * 0.4, HS * (1.2 + f.t * 2.6), c, a); PT.orb(ctx, f.x, f.y - HS * 0.4, HS * (0.6 + f.t * 1.2), '#fff4d8', a * a); ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = 5 * a; ctx.beginPath(); ctx.ellipse(f.x, f.y, HS * (0.5 + f.t * 2.2), HS * (0.5 + f.t * 2.2) * SQ, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (f.kind === 'lash' || f.kind === 'roots') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, a * 2); for (let k = 0; k < 7; k++) { const an = k / 7 * TAU + f.t * (f.kind === 'lash' ? 7 : 0.8), L = HS * (0.4 + Math.sin(Math.min(1, f.t * 1.6) * Math.PI * (f.kind === 'lash' ? 1 : 0.5)) * 0.95), pts = FX.quad(f.x + Math.cos(an) * 5, f.y + 3, f.x + Math.cos(an + 0.7) * L * 0.8, f.y - HS * 0.7, f.x + Math.cos(an) * L, f.y - (f.kind === 'lash' ? HS * 0.5 : HS * 0.1) + Math.sin(an) * L * 0.5, 9); ctx.fillStyle = k % 2 ? '#4d7a30' : '#86b84e'; FX.ribbon(ctx, pts, HS * 0.16, 1); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; }
      else if (f.kind === 'rally' || f.kind === 'gust') { for (let k = 0; k < 14; k++) { const ang = k / 14 * TAU + f.t * 2; PT.orb(ctx, f.x + Math.cos(ang) * HS * (0.5 + f.t * 0.5), f.y - f.t * HS * 1.8 * (0.5 + (k % 3) * 0.3) + Math.sin(ang) * HS * 0.3, 9, f.kind === 'rally' ? '#b8f090' : '#c8e8ff', a); } PT.orb(ctx, f.x, f.y - HS * 0.5, HS * 1.5, f.kind === 'rally' ? '#b8f090' : '#c8e8ff', a * 0.5); }
      else PT.orb(ctx, f.x, f.y - HS * 0.4, HS * 1.6, '#ffffff', a);
      if (f.t >= 1) fx.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.t += dt; if (p.t > p.life) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; const a = 1 - p.t / p.life; ctx.globalAlpha = a; ctx.strokeStyle = p.col; ctx.lineWidth = p.r; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (u && !anim.length && u.side === 'A' && !auto && hover && hover.it && !casting && (hover.it.t === 'attack' || hover.it.t === 'shoot')) { const it = hover.it, tgt = B.unit(S, it.target), [tx, ty] = pos[tgt.id], kills = Math.floor(Math.max(0, it.exp - tgt.hp) / B.T(tgt).hp) + (it.exp >= tgt.hp ? 1 : 0); tip(tx, ty - HS * 2.1, (it.t === 'shoot' ? '🏹 ' : '⚔ ') + 'about ' + it.exp + ' harm, ' + Math.min(tgt.n, kills) + ' may fall'); }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i]; p.t += dt; const a = Math.max(0, Math.min(1, 2 - p.t * 1.4)), pk = p.t < 0.12 ? 0.6 + p.t / 0.12 * 0.65 : Math.max(1, 1.25 - (p.t - 0.12) * 2.2);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.max(60, Math.min(W - 60, p.x)), p.y - (1 - Math.pow(1 - Math.min(1, p.t / 1.5), 2)) * 34); ctx.scale(pk, pk); ctx.font = 'bold ' + (p.big ? Math.min(30, W * 0.05) : 18) + 'px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10,6,20,.85)'; ctx.strokeText(p.text, 0, 0); ctx.fillStyle = p.col; ctx.fillText(p.text, 0, 0); ctx.restore();
      if (p.t > 1.5) popups.splice(i, 1);
    }
    Object.keys(flash).forEach(k => { flash[k] -= dt; if (flash[k] <= 0) delete flash[k]; });
    const wt = 'Will ' + S.will + '/' + S.maxWill; if ($('bWill').textContent !== wt) $('bWill').textContent = wt;
  }
  function tip(x, y, text) {
    ctx.font = 'bold 13px system-ui'; const w = ctx.measureText(text).width + 20; x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, x)); y = Math.max(22, y);
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, y - 17, w, 26, 9); else ctx.rect(x - w / 2, y - 17, w, 26); ctx.fillStyle = 'rgba(14,14,38,.92)'; ctx.fill(); ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center'; ctx.fillText(text, x, y + 1);
  }
  function mast(x, y, foe, now) {
    const h = HS * 4.2, w = HS * 0.14, dir = foe ? -1 : 1; ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x + HS * 0.35, y + 3, HS * 0.75, HS * 0.26, 0, 0, TAU); ctx.fill();
    const im = PT.sailArt(foe ? 'bt' + (opts.foeSail || '') : 'me', foe ? FX.rgba(opts.foeSail || '#4a2a5a', 0.96) : 'rgba(255,196,84,.97)', foe ? FX.rgba(FX.shade(opts.foeSail || '#4a2a5a', 0.28), 0.9) : 'rgba(255,222,136,.86)', foe ? 'rgba(10,4,12,.5)' : 'rgba(140,72,18,.55)', foe);
    ctx.save(); ctx.translate(x, y - HS * 1.25); ctx.globalAlpha *= 0.86; ctx.scale(-dir, 1); PT.sail(ctx, im, HS * 2.9, HS * 2.9, -0.10, -1, now * 1.6 + (foe ? 2 : 0), 5, 8); ctx.restore();
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, foe ? '#7a6880' : '#b8764a'); g.addColorStop(0.45, foe ? '#4a3a50' : '#6e3a22'); g.addColorStop(1, '#1c0e10'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w * 0.7, y - h); ctx.lineTo(x - w * 1.1, y - HS * 0.5); ctx.quadraticCurveTo(x - w * 1.2, y - HS * 0.1, x - w * 3, y + HS * 0.14); ctx.quadraticCurveTo(x, y + HS * 0.30, x + w * 3, y + HS * 0.14); ctx.quadraticCurveTo(x + w * 1.2, y - HS * 0.1, x + w * 1.1, y - HS * 0.5); ctx.lineTo(x + w * 0.7, y - h); ctx.fill();
  }
  function crate(x, y, sd) {
    const s = HS * 0.5, h = s * 1.25; ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(x + s * 0.4, y + s * 0.35, s * 1.35, s * 0.5, 0, 0, TAU); ctx.fill(); const y0 = y + s * 0.4;
    [['#c79a62', [[-s, -h], [s, -h], [s * 0.86, -h - s * 0.55], [-s * 0.86, -h - s * 0.55]]], ['#8a6136', [[-s, 0], [s, 0], [s, -h], [-s, -h]]]].forEach(q => { ctx.fillStyle = q[0]; ctx.beginPath(); q[1].forEach((p, i) => i ? ctx.lineTo(x + p[0], y0 + p[1]) : ctx.moveTo(x + p[0], y0 + p[1])); ctx.closePath(); ctx.fill(); });
    for (let i = 0; i < 5; i++) { ctx.fillStyle = (i + sd) % 2 ? 'rgba(255,226,180,.12)' : 'rgba(30,12,4,.18)'; ctx.fillRect(x - s + i * s * 0.4, y0 - h, s * 0.38, h); } ctx.strokeStyle = '#4a2c14'; ctx.lineWidth = HS * 0.07; ctx.strokeRect(x - s, y0 - h, s * 2, h); ctx.beginPath(); ctx.moveTo(x - s, y0); ctx.lineTo(x + s, y0 - h); ctx.stroke(); ctx.strokeStyle = 'rgba(255,230,190,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - s, y0 - h); ctx.lineTo(x + s, y0 - h); ctx.stroke();
  }
  /* a stack is a small crowd: up to four of them, the front one nearest you */
  function crowd(v, x, y, now, moving, lean) {
    const look = B.T(v).look, solo = look === 'captain' || look === 'stryx', k = solo ? 1 : v.n >= 12 ? 4 : v.n >= 6 ? 3 : v.n >= 2 ? 2 : 1, face = v.side === 'A' ? 1 : -1, at = [[0, 0], [-0.48, -0.20], [0.10, -0.40], [-0.66, 0.16]].slice(0, k).map((o, i) => [o[0] * face, o[1], i]).sort((a, b) => a[1] - b[1]);
    at.forEach(o => figure(v, x + (k > 1 ? 0.14 * face * HS : 0) + o[0] * HS, y + o[1] * HS * SQ, now + o[2] * 0.7, moving, lean, o[2]));
    if (v.defending) { ctx.strokeStyle = 'rgba(170,210,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y - HS * 0.45, HS * 0.82, HS * 0.95, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); PT.orb(ctx, x, y - HS * 0.5, HS, '#90b8ff', 0.22); }
    if (v.rootT > 0) for (let q = 0; q < 6; q++) { const a = q / 6 * TAU, pts = FX.quad(x + Math.cos(a) * HS * 0.75, y + Math.sin(a) * HS * 0.45, x + Math.cos(a + 0.8) * HS * 0.8, y - HS * 0.35, x + Math.cos(a + 1.5) * HS * 0.25, y - HS * 0.75, 8); ctx.fillStyle = q % 2 ? '#4d7a30' : '#7fae4a'; FX.ribbon(ctx, pts, HS * 0.12, 1); }
  }
  /* one fighter, about 44 units tall, feet at 0,0, facing right */
  function figure(v, x, y, now, moving, lean, idx) {
    const T = B.T(v), s = HS / 27, face = v.side === 'A' ? 1 : -1, look = T.look, ph = now * (moving ? 13 : 2.2) + v.id * 2.3 + idx * 1.9, fl = flash[v.id] > 0.22, dark = v.side === 'B';
    const breathe = Math.sin(ph) * (moving ? 1.6 : 0.5), step = moving ? Math.sin(ph) * 4.4 : 0;
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.36)'; ctx.beginPath(); ctx.ellipse(4 * s, 1.5 * s, 13 * s, 4.4 * s, 0, 0, TAU); ctx.fill(); ctx.scale(face * s, s); if (lean) ctx.rotate(lean * 0.34); if (flash[v.id]) ctx.translate(-flash[v.id] * 12, 0);
    const lit = c => fl ? '#fff6e8' : c, sh = (c, k) => fl ? '#fff0dc' : FX.shade(c, k), limb = (pts, w, c) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; [[w + 1.5, 'rgba(14,8,14,.85)'], [w, lit(c)]].forEach(q => { ctx.lineWidth = q[0]; ctx.strokeStyle = q[1]; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }); ctx.lineWidth = w * 0.3; ctx.strokeStyle = 'rgba(255,240,210,.35)'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0] - w * 0.2, p[1] - w * 0.2) : ctx.moveTo(p[0] - w * 0.2, p[1] - w * 0.2)); ctx.stroke(); };
    const blob = (pth, c, k) => { ctx.beginPath(); pth(); ctx.closePath(); const g = ctx.createLinearGradient(-9 * face, -34, 9 * face, -4); g.addColorStop(0, sh(c, 0.24)); g.addColorStop(0.55, lit(c)); g.addColorStop(1, sh(c, -0.30)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(14,8,14,.75)'; ctx.lineWidth = k || 1; ctx.stroke(); };
    if (look === 'shade') { ctx.globalAlpha *= 0.82; ctx.globalCompositeOperation = 'lighter'; PT.orb(ctx, 0, -20, 30, '#8ab8ff', 0.6); ctx.globalCompositeOperation = 'source-over'; const g = ctx.createLinearGradient(0, -44, 0, 2); g.addColorStop(0, 'rgba(236,246,255,.95)'); g.addColorStop(0.5, 'rgba(150,186,236,.72)'); g.addColorStop(1, 'rgba(110,150,220,0)'); ctx.fillStyle = fl ? '#fff' : g; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-13 + Math.sin(ph) * 2, -22, -7, -34); ctx.quadraticCurveTo(0, -46, 7, -34); ctx.quadraticCurveTo(13, -20, 11 + Math.sin(ph + 1) * 2, 0); for (let i = 4; i >= -4; i--) ctx.lineTo(i * 2.5, (i % 2 ? -7 : 1) + Math.sin(ph + i) * 2); ctx.fill(); ctx.fillStyle = '#1a2448'; ctx.beginPath(); ctx.ellipse(3, -34, 1.5, 2.2, 0, 0, TAU); ctx.ellipse(-2, -34, 1.4, 2, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(220,236,255,.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(6, -24); ctx.quadraticCurveTo(14, -26, 18, -32 + Math.sin(ph) * 3); ctx.stroke(); ctx.restore(); return; }
    if (look === 'stryx') {
      for (let k = 0; k < 6; k++) { const a = -2.7 + k * 0.45, w = Math.sin(ph * 1.2 + k) * 4, pts = FX.quad(-6 + k * 2.4, -16, Math.cos(a) * 18, -26 + Math.sin(a) * 10, Math.cos(a) * 24 + w, -20 + Math.sin(a) * 22, 9); ctx.fillStyle = k % 2 ? '#4d7a30' : '#7fae4a'; FX.ribbon(ctx, pts, 4, 0.8); FX.leaf(ctx, pts[8][0], pts[8][1], a, 7, '#8fc05a'); }
      blob(() => { ctx.moveTo(-19, -7); ctx.quadraticCurveTo(-20, -18, -9, -21); ctx.quadraticCurveTo(4, -25, 15, -18); ctx.quadraticCurveTo(22, -11, 16, -4); ctx.quadraticCurveTo(0, 3, -19, -7); }, '#97907f', 1.2); ctx.strokeStyle = 'rgba(40,34,30,.55)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-12, -17); ctx.lineTo(-3, -10); ctx.lineTo(5, -13); ctx.moveTo(-3, -10); ctx.lineTo(-5, -3); ctx.stroke(); ctx.fillStyle = 'rgba(96,140,60,.85)'; [[-9, -18, 6], [6, -19, 5], [12, -8, 4]].forEach(m => { ctx.beginPath(); ctx.ellipse(m[0], m[1], m[2], m[2] * 0.42, 0.2, 0, TAU); ctx.fill(); }); ctx.restore(); return;
    }
    const big = look === 'keilia' ? 1.32 : look === 'captain' ? 1.2 : look === 'karnen' ? 0.88 : 1; ctx.scale(big, big);
    const skin = look === 'kalo' ? '#d5daf0' : dark && look !== 'bravo' && look !== 'gunner' ? '#7a6880' : '#a87c50', col = T.col, trou = FX.shade(col, -0.38), hy = -34.5 + breathe * 0.7, sw = Math.sin(ph * 0.9) * 1.6, act = lean > 0.12 ? 1 : 0;
    /* cloak, behind */
    if (look === 'captain' || look === 'dusk' || look === 'duskK' || look === 'keilia') blob(() => { ctx.moveTo(-3, -29); ctx.quadraticCurveTo(-13 - sw, -18, -13 - sw * 2 - (moving ? 5 : 0), -2); ctx.lineTo(-7 - sw, -4); ctx.lineTo(-3, -1); ctx.lineTo(4, -5); ctx.lineTo(4, -28); }, look === 'captain' ? '#7a2430' : look === 'keilia' ? '#57466e' : '#30233e');
    /* far arm, legs, near leg */
    limb([[2, -27], [6, -21 + breathe], [9 + act * 3, -23 - act * 4]], 3.4, sh(col, -0.2));
    limb([[-1.8, -14], [-3.5 - step * 0.6, -7], [-4 - step, -0.8]], 4.2, trou); limb([[2.2, -14], [4 + step * 0.6, -7.4], [4.4 + step, -0.8]], 4.4, sh(trou, 0.08)); ctx.fillStyle = lit('#2c1a12'); [[-4 - step, 0], [4.4 + step, 0]].forEach(p => { ctx.beginPath(); ctx.ellipse(p[0] + 1.4, p[1] - 1, 3.8, 2.1, 0, 0, TAU); ctx.fill(); });
    /* coat, belt */
    blob(() => { ctx.moveTo(-6.4, -28); ctx.quadraticCurveTo(0, -31.5, 6.4, -28); ctx.quadraticCurveTo(8.4, -20, 6.4, -14); ctx.lineTo(7.4, -9.5); ctx.quadraticCurveTo(0, -7, -7.4, -9.5); ctx.lineTo(-6.4, -14); ctx.quadraticCurveTo(-8.2, -20, -6.4, -28); }, col); ctx.fillStyle = lit('#3a2214'); ctx.fillRect(-6.6, -16, 13.2, 2.6); ctx.fillStyle = '#ffdf90'; ctx.fillRect(0.4, -16.2, 2.8, 3); ctx.strokeStyle = 'rgba(255,240,214,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0.5, -29); ctx.lineTo(1.2, -17); ctx.stroke();
    if (look === 'captain') { ctx.fillStyle = '#ffd66a'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(3.4, -27 + i * 3.4, 0.9, 0, TAU); ctx.fill(); } ctx.fillRect(-7.6, -29, 4, 2); ctx.fillRect(4, -29, 4, 2); }
    /* head: brow, eye, nose, ears */
    blob(() => { ctx.ellipse(0.4, hy, 5.4, 6.1, 0.06, 0, TAU); }, skin); ctx.fillStyle = lit(sh(skin, -0.12)); ctx.beginPath(); ctx.moveTo(5.2, hy - 1); ctx.lineTo(7.6, hy + 1.2); ctx.lineTo(5.2, hy + 1.8); ctx.fill(); ctx.fillStyle = '#170c0a'; ctx.beginPath(); ctx.ellipse(3.1, hy - 0.8, 0.95, 1.35, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(3.2, hy - 1.7, 0.7, 0.7); ctx.strokeStyle = 'rgba(40,16,14,.7)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(2.6, hy + 3.1); ctx.lineTo(4.8, hy + 2.8); ctx.stroke();
    if (look === 'eikar') { blob(() => { ctx.moveTo(-7, hy - 2); ctx.quadraticCurveTo(-5, hy - 9.5, 1, hy - 9.5); ctx.quadraticCurveTo(7, hy - 9, 7.4, hy - 2.6); }, '#6e4a26'); ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(1, hy - 9); ctx.lineTo(2, hy - 13); ctx.stroke(); }
    else if (look === 'karnen') { blob(() => { ctx.moveTo(-6.4, hy - 1.5); ctx.quadraticCurveTo(-3, hy - 9, 4, hy - 7); ctx.lineTo(6.6, hy - 2.6); }, '#c84a3a'); limb([[-5.6, hy - 2], [-11 - sw, hy + 1], [-13 - sw * 2, hy + 5]], 1.8, '#c84a3a'); }
    else if (look === 'kalo') { ctx.strokeStyle = lit('#f2f5ff'); ctx.lineWidth = 2; ctx.lineCap = 'round'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-3 + i * 1.6, hy - 5); ctx.quadraticCurveTo(-6 + i * 1.8, hy - 9, -7 + i * 2.6 - sw, hy - 11 + Math.abs(i - 2)); ctx.stroke(); } }
    else if (look === 'dusk' || look === 'duskK') { blob(() => { ctx.moveTo(-7.4, hy + 5); ctx.quadraticCurveTo(-9, hy - 9, 1, hy - 10.5); ctx.quadraticCurveTo(7, hy - 9, 7, hy - 2); ctx.quadraticCurveTo(2, hy - 5, -0.6, hy + 1); ctx.lineTo(-1, hy + 6); }, '#30233e'); PT.orb(ctx, 3.4, hy - 0.6, 5, '#c890ff', 0.95); }
    else if (look === 'bravo' || look === 'gunner') { blob(() => { ctx.moveTo(-10, hy - 2.6); ctx.quadraticCurveTo(-6, hy - 5, -5.4, hy - 9.6); ctx.quadraticCurveTo(0, hy - 12, 5.6, hy - 9.4); ctx.quadraticCurveTo(6, hy - 5, 10, hy - 3.4); ctx.quadraticCurveTo(0, hy - 0.8, -10, hy - 2.6); }, '#4a3322'); ctx.fillStyle = '#c8a050'; ctx.fillRect(-5.4, hy - 5.6, 11, 1.4); }
    else if (look === 'captain') { blob(() => { ctx.moveTo(-12, hy - 4); ctx.quadraticCurveTo(-5, hy - 13, 1, hy - 13.6); ctx.quadraticCurveTo(8, hy - 12, 12, hy - 5); ctx.quadraticCurveTo(0, hy - 1.4, -12, hy - 4); }, '#241826'); ctx.strokeStyle = '#ffd66a'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-11, hy - 4.2); ctx.quadraticCurveTo(0, hy - 2, 11, hy - 5); ctx.stroke(); limb([[-4, hy - 10], [-10, hy - 15 - sw], [-15, hy - 13 - sw]], 2.4, '#e05a4a'); }
    else if (look === 'keilia') { blob(() => { ctx.moveTo(-6, hy); ctx.quadraticCurveTo(-7, hy - 9, 1, hy - 9.4); ctx.quadraticCurveTo(7, hy - 8, 6.4, hy - 1); ctx.lineTo(2, hy - 3); }, '#8a8f9c'); }
    /* near arm and what it holds */
    const ax = 10 + act * 7, ay = -23 + breathe - act * 5; const steel = (x0, y0, x1, y1, w) => { ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(14,8,20,.85)'; ctx.lineWidth = w + 1.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + 3, (y0 + y1) / 2 + 3, x1, y1); ctx.stroke(); ctx.strokeStyle = lit('#dfe4f2'); ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.3; ctx.stroke(); };
    if (look === 'eikar') limb([[ax - 3, ay + 7], [ax + 3, ay - 15]], 2.8, '#94683a');
    if (look === 'dusk' || look === 'captain' || look === 'bravo') { steel(ax, ay, ax + 8, ay - 17, 2.6); ctx.fillStyle = '#d8a848'; ctx.fillRect(ax - 2.4, ay - 2, 5.4, 1.8); }
    if (look === 'duskK') { [-0.5, 0, 0.5].forEach(a => steel(ax, ay, ax + Math.cos(-0.9 + a) * 9, ay + Math.sin(-0.9 + a) * 9, 1.5)); }
    if (look === 'kalo') { limb([[ax, ay], [ax + 3, ay - 9]], 1.8, '#8a6a3a'); ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax + 3, ay - 9); ctx.quadraticCurveTo(ax - 2, ay - 15, ax - 6 + sw, ay - 14); ctx.stroke(); ctx.fillStyle = '#9ab0d8'; ctx.beginPath(); ctx.arc(ax - 6 + sw, ay - 14, 2.2, 0, TAU); ctx.fill(); }
    if (look === 'gunner') { limb([[ax - 7, ay + 3], [ax + 4, ay - 1]], 3.2, '#6e4a28'); limb([[ax + 2, ay - 0.6], [ax + 13, ay - 4]], 2.2, '#8f96a6'); }
    if (look === 'karnen') { steel(ax, ay, ax + 9, ay - 9, 2); ctx.strokeStyle = '#d8bf88'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(-7, -17, 5, 0, TAU); ctx.arc(-7, -17, 3.2, 0, TAU); ctx.stroke(); }
    limb([[-4.4, -26.5], [1 + act * 3, -20.5 + breathe], [ax, ay]], 3.8, sh(col, 0.10)); ctx.fillStyle = lit(skin); ctx.beginPath(); ctx.arc(ax, ay, 2.3, 0, TAU); ctx.fill();
    if (look === 'keilia') { const bx = 8 + act * 5; blob(() => { ctx.moveTo(bx, -36); ctx.quadraticCurveTo(bx + 7, -39, bx + 13, -35); ctx.lineTo(bx + 12, -8); ctx.quadraticCurveTo(bx + 6, -1, bx + 1, -8); }, '#a07c46', 1.6); ctx.strokeStyle = '#5c3e1c'; ctx.lineWidth = 1.2; [3.4, 6.6, 9.8].forEach(q => { ctx.beginPath(); ctx.moveTo(bx + q, -36); ctx.lineTo(bx + q - 0.4, -6); ctx.stroke(); }); ctx.fillStyle = '#d5dae8'; ctx.beginPath(); ctx.arc(bx + 6.5, -22, 3.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx + 5.6, -23, 1.2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function badge(v, x, y) {
    const t = String(v.n), fs = Math.max(12, Math.round(HS * 0.44)); ctx.font = 'bold ' + fs + 'px system-ui'; const w = Math.max(fs * 1.5, ctx.measureText(t).width + 12), h = fs * 1.36, bx = x - w / 2, by = y + HS * 0.30, T = B.T(v), k = Math.max(0, Math.min(1, v.hp / T.hp));
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, h * 0.34); else ctx.rect(bx, by, w, h); ctx.fillStyle = v.side === 'A' ? '#7a5320' : '#6a1e34'; ctx.fill(); ctx.strokeStyle = v.side === 'A' ? '#ffd890' : '#ff9ab0'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(bx + 4, by + h - 4.2, w - 8, 2.4); ctx.fillStyle = k > 0.4 ? '#a6f0a0' : '#ff9a70'; ctx.fillRect(bx + 4, by + h - 4.2, (w - 8) * k, 2.4);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(t, x, by + h * 0.70);
  }
  /* the initiative bar: who goes next */
  let lastQ = '';
  function queueBar() {
    const ids = [S.turn].concat(S.queue).concat(S.waited).filter((id, i, a) => a.indexOf(id) === i).map(id => B.unit(S, id)).filter(u => u && u.alive).slice(0, 12);
    const sig = ids.map(u => u.id + ':' + u.n).join(',') + '|' + S.round;
    if (sig === lastQ) return; lastQ = sig;
    const q = $('bQueue'); q.innerHTML = '';
    ids.forEach((u, i) => {
      const d = document.createElement('div'); d.className = 'qi ' + (u.side === 'A' ? 'mine' : 'foe') + (i === 0 ? ' now' : '');
      d.innerHTML = '<b>' + u.n + '</b> ' + (B.T(u).short || B.T(u).name) + '<br><span>spd ' + B.speed(u) + '</span>';
      q.appendChild(d);
    });
  }

  /* ---------------- the end ---------------- */
  function showResult() {
    const box = $('bResult'); box.innerHTML = ''; box.classList.remove('hidden');
    const won = S.winner === 'A';
    SFX(won ? 'win' : 'lose');
    const lost = {};
    S.units.filter(u => u.side === 'A').forEach(u => { lost[u.type] = (lost[u.type] || 0) + (u.n0 - u.n); });
    const lossText = Object.keys(lost).filter(k => lost[k] > 0).map(k => lost[k] + ' ' + SP.UNITS[k].short).join(', ');
    const h = document.createElement('h2'); h.textContent = S.fled ? 'You cut the vines' : S.surrendered ? 'They strike their colours!' : won ? 'Victory!' : 'Your crew is beaten';
    box.appendChild(h);
    const p = document.createElement('p'); p.textContent = (won ?  (n => n.charAt(0).toUpperCase() + n.slice(1))(SP.art.theShip(opts.foeShip || 'ship')) + ' is yours to take.' : S.fled ? 'You pulled clear. The pirates keep their ship.' : 'The pirates hold their deck and throw your vines back across.') + (lossText ? ' You lost ' + lossText + '.' : ' You lost nobody.');
    box.appendChild(p);
    const choices = document.createElement('div'); choices.className = 'row';
    const done = (r) => { V.close(); opts.onEnd(r); };
    const join = S.joiners;
    let takeJoin = !!join;
    if (won && join) {
      const jp = document.createElement('label'); jp.className = 'small';
      jp.innerHTML = '<input type="checkbox" checked> ' + join.n + ' ' + SP.UNITS[join.type].name + ' offer to sign on with you';
      jp.querySelector('input').addEventListener('change', e => { takeJoin = e.target.checked; });
      box.appendChild(jp);
    }
    const mk = (t, fn, cls) => { const b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.textContent = t; b.type = 'button'; b.addEventListener('click', fn); choices.appendChild(b); };
    if (won) {
      mk('Take her into your fleet', () => done({ won: true, take: true, joiners: takeJoin ? join : null }), 'primary');
      mk('Strip her for loot and let her go', () => done({ won: true, take: false, joiners: takeJoin ? join : null }));
    } else mk('Back to the sky', () => done({ won: false, fled: !!S.fled }), 'primary');
    box.appendChild(choices);
  }

  /* ---------------- input wiring ---------------- */
  window.addEventListener('resize', () => { if (S) { layout(); S.units.forEach(u => { pos[u.id] = hexXY(u.c, u.r); }); } });
  window.addEventListener('keydown', e => {
    if (!S || $('battle').classList.contains('hidden')) return;
    if (!$('askbox').classList.contains('hidden')) return;
    const k = e.key.toLowerCase(), DIR = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0], padup: [0, -1], paddown: [0, 1], padleft: [-1, 0], padright: [1, 0] }[k], onBtn = e.isTrusted && document.activeElement && document.activeElement.tagName === 'BUTTON';
    if (!$('bResult').classList.contains('hidden')) return;
    if (DIR) { stepCursor(DIR[0], DIR[1]); e.preventDefault(); }
    if ((k === ' ' || k === 'enter') && !onBtn) { press(); e.preventDefault(); }
    if (k === 'w' || k === 'q') mine() && act({ t: 'wait' });
    if (k === 'd' || k === 'e') mine() && act({ t: 'defend' });
    if (k === 'o' || k === 'r') toggleOrders();
    if (k === 'a' || k === 'm') setAuto();
    if (k === 'f') V.back();
    if (k === 'escape') { if (casting || !$('bOrders').classList.contains('hidden')) V.back(); else flee(); }
    e.stopImmediatePropagation();
  }, true);
  setTimeout(() => {
    const c = $('bcv'); if (!c) return;
    c.addEventListener('pointermove', onMove);
    c.addEventListener('pointerdown', onClick);
  }, 0);
})();

// © 2026 Isaac Flake. All Rights Reserved.
// test-menu.js (V1 copy of V2 v2s30.js): an F9 test menu (McKay 2026-12-01), the same in V1 (copied there as test-menu.js) and V2. Everyone can use it, in solo
// and multiplayer. God mode (no damage, no dying, stamina never runs out), noclip (fly through everything with WASD, Shift for
// fast, and you can still attack and use items), teleport (other worlds, and places in this one: spawn, villages, dens, the
// boss arena, the rift...), give any item, call the boss, set the time of day, set the weather.
(function (RW) {
  'use strict';
  const P = RW.player, E = RW.ent, U = RW.ui, TS = RW.TILE || 16;
  if (!P || typeof document === 'undefined' || RW.__testMenu) return; RW.__testMenu = 1;
  const say = (t) => U && U.toast && U.toast(t);
  const css = document.createElement('style');
  css.textContent = '#bwtest{position:fixed;right:12px;top:60px;width:340px;max-height:86vh;overflow:auto;z-index:80;background:rgba(14,12,20,.96);border:1px solid #4a3a70;border-radius:8px;padding:10px;color:#e8e0f0;font:12px monospace}'
    + '#bwtest.hide{display:none}#bwtest h3{margin:0 0 6px;font-size:14px;color:#c0a8ff}#bwtest .row{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 8px}'
    + '#bwtest button{background:#241c36;color:#e8e0f0;border:1px solid #4a3a70;border-radius:4px;padding:3px 7px;font:12px monospace;cursor:pointer}#bwtest button.on{background:#4a3a90}'
    + '#bwtest input,#bwtest select{background:#120e1a;color:#fff;border:1px solid #4a3a70;border-radius:4px;padding:3px;font:12px monospace}#bwtest .lab{color:#9a90b0;margin-top:6px}';
  document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'bwtest'; box.className = 'hide'; document.body.appendChild(box);
  const el = (tag, txt, on) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (on) e.onclick = on; return e; };
  const row = (...k) => { const r = el('div'); r.className = 'row'; r.append(...k); return r; };
  const lab = (t) => { const d = el('div', t); d.className = 'lab'; return d; };
  const T = { god: false, noclip: false };

  // ---- god mode: no damage, no dying, stamina never runs out ----
  const full = () => (P.maxHp ? P.maxHp() : P.maxhp || 100);
  const bH = P.hurt; P.hurt = function () { if (T.god) return; return bH.apply(this, arguments); };
  const bD = P.die; P.die = function () { if (T.god) { P.hp = full(); return; } return bD.apply(this, arguments); };
  // ---- noclip: the game's own update still runs (attacks, items), then your position is set by the noclip move ----
  let shift = false; window.addEventListener('keydown', (e) => { if (e.key === 'Shift') shift = true; }, true); window.addEventListener('keyup', (e) => { if (e.key === 'Shift') shift = false; }, true);
  const key = {}; window.addEventListener('keydown', (e) => { key[e.code] = true; }, true); window.addEventListener('keyup', (e) => { key[e.code] = false; }, true); window.addEventListener('blur', () => { for (const k in key) key[k] = false; shift = false; });
  const bU = P.update; P.update = function (dt) {
    const x0 = P.x, y0 = P.y, r = bU.apply(this, arguments);
    if (T.noclip && !P.dead) { const sp = (shift ? 60 : 15) * TS, ax = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), ay = (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp || key.Space ? 1 : 0), W = RW.world;
      P.x = Math.max(0, Math.min(((W && W.W) || 9999) * TS - 2 * TS, x0 + ax * sp * dt)); P.y = Math.max(0, Math.min(((W && W.H) || 9999) * TS - 3 * TS, y0 + ay * sp * dt)); P.vx = 0; P.vy = 0; if (ax) P.face = ax; }
    if (T.god && !P.dead) { if (P.hp < full()) P.hp = full(); if (P.maxStamina) { P.stamina = P.maxStamina(); P.exhausted = false; } if (P.breath != null) P.breath = typeof P.maxBreath === 'function' ? P.maxBreath() : (typeof P.maxBreath === 'number' ? P.maxBreath : P.breath); }
    return r;
  };

  // ---- time of day: the day is 480 real seconds; the sky reads Date.now ----
  const realNow = Date.now.bind(Date); let tshift = 0; Date.now = () => realNow() + tshift;
  const setTime = (f) => { const t = ((Date.now() / 1000) % 480) / 480; tshift += (((f - t) % 1) + 1) % 1 * 480000; say('Time set.'); };

  // ---- places in this world: anything in the world's notes with a position ----
  function places() {
    const W = RW.world, m = (W && W.meta) || {}, out = [];
    const add = (name, x, y) => { if (typeof x === 'number' && isFinite(x)) out.push([name, x, typeof y === 'number' && isFinite(y) ? y : null]); };
    if (m.spawn) add('Spawn', m.spawn.x, m.spawn.y); if (W && W.spawn) add('Spawn', W.spawn.x, W.spawn.y);
    const ac = arenaC(); if (ac) add('Boss arena', ac.x, ac.y); if (m.riftAt) add('Rift', m.riftAt.x, m.riftAt.y); if (m.goldChest) add('Gold chest', m.goldChest.x, m.goldChest.y);
    (m.villages || []).forEach((v, i) => add('Village ' + (i + 1), v.x != null ? v.x : v.cx, v.y));
    if (m.village) add('Village', m.village.x != null ? m.village.x : m.village.cx, m.village.y);
    (m.dens || []).forEach((d, i) => add('Den ' + (i + 1), d.x != null ? d.x : d.cx, d.y));
    if (m.jv) add('Tanglehold', m.jv.x != null ? m.jv.x : 609, m.jv.y);
    if (m.cl) add('Cloudtop', m.cl.x != null ? m.cl.x : 430, m.cl.top != null && typeof m.cl.top === 'number' ? m.cl.top : 30);
    if (W && W.def && W.def.id === 'fuzzy' && W.W >= 1100) { add('Sunbake Desert', 120); add('Tuftwood village', 318); add('Tall Peaks', 480); add('Tanglehold', 609); add('Gnarlroot\'s Hollow', 704); add('Deep Tanglewood', 860); add('Woolly Highlands', 1050); }
    const seen = {}; return out.filter(([n, x]) => { const k = n + '|' + Math.round(x); if (seen[k]) return false; seen[k] = 1; return true; });
  }
  // the boss arena's middle: an oval (cx, cy) in some worlds, a box (x0..x1, y0..y1) in others; else the boss's own spot
  function arenaC() { const W = RW.world, m = (W && W.meta) || {}, A = m.arena || (W && W.def && W.def.boss && W.def.boss.arena), at = W && W.def && W.def.boss && W.def.boss.at; if (A && A.cx != null) return { x: A.cx, y: A.cy }; if (A && A.x0 != null) return { x: (A.x0 + A.x1) / 2, y: A.y1 != null ? (A.y0 + A.y1) / 2 : null }; if (at) return { x: at.x, y: at.y }; return null; }
  // stand at tile (tx, ty), or on the ground at tx if no ty: the first open spot with ground under it
  function goTo(tx, ty) {
    const W = RW.world, sol = (x, y) => (W.solid ? W.solid(x, y) : !!(RW.TILES[W.get(x, y)] || {}).solid); tx = Math.round(tx);
    let y = ty != null ? Math.round(ty) : 2; if (ty == null) { while (y < W.H - 4 && !sol(tx, y + 1)) y++; } else { while (y > 2 && (sol(tx, y) || sol(tx, y - 1))) y--; }
    P.x = tx * TS + 2; P.y = (y - 1) * TS - 4; P.vx = 0; P.vy = 0; say('Teleported.');
  }

  function open() {
    box.innerHTML = ''; box.append(el('h3', 'Test menu (F9)'));
    const gb = el('button', 'God mode: ' + (T.god ? 'on' : 'off'), () => { T.god = !T.god; P.god = T.god; open(); }); if (T.god) gb.className = 'on';
    const nb = el('button', 'Noclip: ' + (T.noclip ? 'on' : 'off'), () => { T.noclip = !T.noclip; open(); }); if (T.noclip) nb.className = 'on';
    box.append(row(gb, nb, el('button', 'Full health', () => { P.hp = full(); })));
    box.append(lab('Noclip: WASD / arrows to fly, Shift for fast. You can still attack and use items.'));
    // worlds
    if (RW.WORLDS && RW.game && RW.game.travel) { box.append(lab('Go to a world')); box.append(row(...Object.keys(RW.WORLDS).map((id) => el('button', RW.WORLDS[id].name || id, () => { RW.game.travel(id); box.classList.add('hide'); })))); }
    // places here
    const pl = places(); if (pl.length) { box.append(lab('Teleport (this world)')); box.append(row(...pl.map(([n, x, y]) => el('button', n, () => goTo(x, y))))); }
    // the boss
    const m = (RW.world && RW.world.meta) || {};
    if (arenaC() && E && E.maybeSpawnBoss) box.append(row(el('button', 'Call the boss', () => { if (RW.state) RW.state.bossDead = false; const ac = arenaC(); goTo(ac.x, ac.y); setTimeout(() => { E.maybeSpawnBoss(); if (!E.boss) say('Stand in the arena to wake it.'); }, 200); })));
    // items
    if (RW.ITEMS && P.add) { box.append(lab('Give an item')); const sel = el('select'), n = el('input'); n.type = 'number'; n.value = 1; n.min = 1; n.style.width = '56px';
      Object.keys(RW.ITEMS).map((id) => [id, RW.ITEMS[id].name || id]).sort((a, b) => a[1].localeCompare(b[1])).forEach(([id, nm]) => { const o = el('option', nm); o.value = id; sel.append(o); });
      sel.style.maxWidth = '200px'; box.append(row(sel, n, el('button', 'Give', () => { const left = P.add(sel.value, Math.max(1, +n.value || 1)); say(left > 0 ? 'Bag full.' : 'Given.'); }))); }
    // time and weather
    box.append(lab('Time of day'));
    box.append(row(...[['Dawn', 0.26], ['Noon', 0.5], ['Dusk', 0.74], ['Midnight', 0]].map(([nm, f]) => el('button', nm, () => setTime(f)))));
    if (RW.v2setWeather) { box.append(lab('Weather')); box.append(row(...['clear', 'clouds', 'rain', 'storm', 'fog'].map((k) => el('button', k, () => { RW.v2setWeather(k); say('Weather: ' + k + ' (changes in a moment).'); })))); }
    box.append(row(el('button', 'Close (F9)', () => box.classList.add('hide'))));
    box.classList.remove('hide');
  }
  window.addEventListener('keydown', (e) => { if (e.code !== 'F9') return; e.preventDefault(); if (box.classList.contains('hide')) open(); else box.classList.add('hide'); });
})(window.RW);

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/controls.js
   Playing with a PS4 controller or the keyboard alone.
   The arrow keys and the right stick glide over the map. A gold
   square (the D-pad, the left stick, or Shift and the arrows)
   points at one tile, or at one hex in battle, and ✕ or Enter
   does what a click there would do. It only ever presses things
   a mouse could press, so it changes nothing about the rules.
   The controller itself is read by ../js/flake/pad.js.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, U = SU.ui, V = SU.mapView, el = U.el, C = SU.controls = { bar: false };
  const $ = id => document.getElementById(id), shown = id => { const e = $(id); return !!e && !e.classList.contains('hidden'); };
  const held = {}, cur = { x: 0, y: 0, on: false }, hex = { c: 0, r: 0, uid: null, on: false }; let box = null, vx = 0, vy = 0, last = 0, raf = 0, wait = 0;
  const DIR = { PadUp: [0, -1], PadDown: [0, 1], PadLeft: [-1, 0], PadRight: [1, 0] }, PAN = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], CamUp: [0, -1], CamDown: [0, 1], CamLeft: [-1, 0], CamRight: [1, 0] };
  const place = () => U.modalOpen() || document.querySelector('.overlay') ? 'dialog' : SU.sketch.mapOpen() ? 'paper' : shown('battle') ? 'battle' : shown('town') ? 'town' : shown('title') ? 'title' : shown('game') && U.st ? 'map' : 'none';

  /* ---------- the square on the map ---------- */
  function point() { if (cur.on) { V.hover = { x: cur.x, y: cur.y }; SU.emit('hover', V.hover); } }
  function begin() { if (cur.on) return; const a = U.selectedArmy(); if (a && a.layer === V.layer) { cur.x = a.x; cur.y = a.y; } else { cur.x = Math.floor(V.cam.x); cur.y = Math.floor(V.cam.y); } cur.on = true; }
  function step(dx, dy) {
    if (V.worlds) return worldStep(dx, dy);
    begin(); const L = U.st.layers[V.layer]; cur.x = SU.clamp(cur.x + dx, 0, L.w - 1); cur.y = SU.clamp(cur.y + dy, 0, L.h - 1); point();
  }
  let wi = -1; function worldStep(dx, dy) { const pl = SU.sketch._worldPl || []; if (!pl.length) return; const o = pl[wi] || { x: V.w / 2, y: V.h / 2 }; let best = -1, bs = 1e9; pl.forEach((p, i) => { const a = (p.x - o.x) * dx + (p.y - o.y) * dy; if (i === wi || a < 4) return; const s = a + Math.abs((p.x - o.x) * dy - (p.y - o.y) * dx) * 2; if (s < bs) { bs = s; best = i; } }); if (best >= 0) { wi = best; SU.emit('worldshover', SU.sketch.worldsHover(pl[wi].x, pl[wi].y)); } }
  function press(info) {
    if (V.worlds) { const p = (SU.sketch._worldPl || [])[wi]; if (p) { V.enterWorld(p); cur.on = false; } return; }
    if (!cur.on) { begin(); point(); return; } const t = { x: cur.x, y: cur.y }; if (!info) { SU.emit('mapclick', t); return; } const r = V.cv.getBoundingClientRect(); SU.emit('mapinfo', Object.assign(t, { sx: r.left + (cur.x + 1 - V.cam.x) * V.ts + V.w / 2, sy: r.top + (cur.y - V.cam.y) * V.ts + V.h / 2 }));
  }
  /* close a note that was pinned open; true if there was one */
  function unpin() { if (!U._pinned) return false; U._pinned = false; document.querySelectorAll('.tip.pinned').forEach(t => t.classList.remove('pinned')); U.tip(null); return true; }

  /* ---------- the hex in battle ---------- */
  const BV = () => SU.battleView;
  function mouse(kind) { const b = BV(), p = b.at(hex.c, hex.r), r = b.cv.getBoundingClientRect(); b.cv.dispatchEvent(new MouseEvent(kind, { bubbles: true, cancelable: true, clientX: r.left + p.x, clientY: r.top + p.y, button: kind === 'contextmenu' ? 2 : 0 })); }
  function atUnit() { const B = BV().B, u = B && SU.battle.activeUnit(B); if (u && hex.uid !== u.uid + ':' + B.round) { hex.uid = u.uid + ':' + B.round; hex.c = u.c; hex.r = u.r; } }
  function hexStep(dx, dy) { const b = BV(), B = b.B; if (!B) return; atUnit(); hex.on = true; const o = b.at(hex.c, hex.r); let best = null, bs = 1e9;
    for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { if (c === hex.c && r === hex.r) continue; const p = b.at(c, r), a = (p.x - o.x) * dx + (p.y - o.y) * dy; if (a < o.R * 0.35) continue; const s = a + Math.abs((p.x - o.x) * dy - (p.y - o.y) * dx) * 1.7; if (s < bs) { bs = s; best = [c, r]; } }
    if (best) { hex.c = best[0]; hex.r = best[1]; } mouse('mousemove'); }

  /* ---------- gliding ---------- */
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; raf = 0; const p = place(), map = p === 'map' && !C.bar; let tx = 0, ty = 0;
    if (map && !V.worlds) for (const k in held) if (PAN[k]) { tx += PAN[k][0]; ty += PAN[k][1]; }
    const sp = 15 * 44 / V.ts, q = 1 - Math.exp(-dt * 11); vx += (SU.clamp(tx, -1, 1) * sp - vx) * q; vy += (SU.clamp(ty, -1, 1) * sp - vy) * q; if (Math.abs(vx) + Math.abs(vy) > 0.05) { V.cam.x += vx * dt; V.cam.y += vy * dt; } else vx = vy = 0;
    /* a direction held down keeps stepping */
    const d = Object.keys(DIR).filter(k => held[k]); if (d.length && (map || (p === 'battle' && !C.bar))) { wait -= dt; if (wait <= 0) { wait = 0.085; const x = d.reduce((s, k) => s + DIR[k][0], 0), y = d.reduce((s, k) => s + DIR[k][1], 0); if (x || y) (map ? step : hexStep)(Math.sign(x), Math.sign(y)); } }
    if (cur.on && p === 'map' && !V.worlds) {
      /* the land follows the square when it nears the edge */
      const mx = Math.max(1, V.w / V.ts / 2 - 2.5), my = Math.max(1, V.h / V.ts / 2 - 2.5), ex = cur.x + 0.5 - V.cam.x, ey = cur.y + 0.5 - V.cam.y;
      if (tx || ty) { const nx = Math.round(V.cam.x - 0.5 + SU.clamp(ex, -mx, mx)), ny = Math.round(V.cam.y - 0.5 + SU.clamp(ey, -my, my)), L = U.st.layers[V.layer]; if (nx !== cur.x || ny !== cur.y) { cur.x = SU.clamp(nx, 0, L.w - 1); cur.y = SU.clamp(ny, 0, L.h - 1); point(); } }
      else if (!V.anim) { const f = 1 - Math.exp(-dt * 10); if (Math.abs(ex) > mx) V.cam.x += (ex - Math.sign(ex) * mx) * f; if (Math.abs(ey) > my) V.cam.y += (ey - Math.sign(ey) * my) * f; }
      if (!box) { box = el('div', { id: 'tilecur' }); $('mapwrap').appendChild(box); } box.style.display = ''; box.style.width = box.style.height = V.ts + 'px'; box.style.transform = `translate(${(cur.x - V.cam.x) * V.ts + V.w / 2}px,${(cur.y - V.cam.y) * V.ts + V.h / 2}px)`;
    } else if (box) box.style.display = 'none';
    if (cur.on || vx || vy || Object.keys(held).length) go();
  }
  function go() { if (!raf) { if (!last || performance.now() - last > 200) last = performance.now(); raf = requestAnimationFrame(loop); } }
  /* a real mouse takes over again */
  document.addEventListener('mousemove', e => { if (e.isTrusted) { cur.on = false; hex.on = false; if (box) box.style.display = 'none'; } });

  /* ---------- keys ---------- */
  const key = k => { const o = { key: k, code: k, bubbles: true, cancelable: true }; document.dispatchEvent(new KeyboardEvent('keydown', o)); document.dispatchEvent(new KeyboardEvent('keyup', o)); };
  function padPress(k) {
    const p = place(); if (p === 'dialog' || p === 'none' || p === 'title') return;
    if (unpin()) { if (k !== 'PadSquare') return; }
    if (p === 'paper') { if (k === 'PadL1') key('ArrowLeft'); else if (k === 'PadR1') key('ArrowRight'); else if (k === 'PadCircle' || k === 'PadPad') key('Escape'); return; }
    if (k === 'PadL2' && p === 'battle') { C.bar = !C.bar; return; }
    if (p === 'battle') { if (C.bar) return; atUnit(); if (k === 'PadCross') { if (!hex.on) { hex.on = true; mouse('mousemove'); } else mouse('click'); } else if (k === 'PadSquare') { mouse('mousemove'); mouse('contextmenu'); } else if (k === 'PadTriangle') key('s'); else if (k === 'PadL1') key('d'); else if (k === 'PadR1') key('w'); else if (k === 'PadCircle') key('Escape'); return; }
    if (p !== 'map') return;
    if (k === 'PadL1') { C.bar = !C.bar; return; }
    if (C.bar) return;
    if (k === 'PadCross') press(false); else if (k === 'PadSquare') press(true); else if (k === 'PadTriangle') { U.nextArmy(); cur.on = false; begin(); go(); } else if (k === 'PadCircle') { V.path = null; if (V.worlds) { V.showWorlds(false); U.refresh(); } }
    else if (k === 'PadR1') key('h'); else if (k === 'PadL2') V.zoom(-1); else if (k === 'PadR2') V.zoom(1); else if (k === 'PadPad' || k === 'PadShare') $('endturn').click(); else if (k === 'PadL3') key('g'); else if (k === 'PadR3') key('m');
  }
  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const p = place(), arrow = /^Arrow/.test(e.key);
    if (/^(Pad|Cam)/.test(e.key)) { if (DIR[e.key]) { held[e.key] = 1; wait = 0.26; if (p === 'map') step(...DIR[e.key]); else if (p === 'battle') hexStep(...DIR[e.key]); go(); } else if (PAN[e.key]) { held[e.key] = 1; go(); } else padPress(e.key); e.stopPropagation(); return; }
    if (e.key === 'Escape' && C.bar) { C.bar = false; e.stopPropagation(); return; }
    if (p === 'battle' && arrow) { hexStep(...PAN[e.key]); e.preventDefault(); return; }
    if (p === 'battle' && e.key === 'Enter' && hex.on && e.target.tagName !== 'BUTTON') { mouse('click'); return; }
    if (p !== 'map') return;
    if (arrow) { e.preventDefault(); if (e.shiftKey) { step(...PAN[e.key]); go(); } else { held[e.key] = 1; go(); } }
    else if (e.key === 'Enter' && cur.on && e.target.tagName !== 'BUTTON') { press(false); e.stopPropagation(); } else if (e.key === 'i' && cur.on) press(true); else if (e.key === 'Escape' && unpin()) e.stopPropagation();
  }, true);
  window.addEventListener('keyup', e => { delete held[e.key]; }, true); window.addEventListener('blur', () => { for (const k in held) delete held[k]; });

  /* ---------- the controller ---------- */
  const PICK = '.bcard,.slot,.sub,.rtile,.litem,.pg-row:not(.hd),.sl-row,.talk-opt,.relslot,.skillchip.click,.reg-row'; const memos = {}; let at = 0;
  function menu() {
    const p = place(); if (C.bar && p !== 'map' && p !== 'battle') C.bar = false; let r = null;
    if (p === 'dialog') { const o = document.querySelectorAll('.overlay'); r = o[o.length - 1]; } else if (p === 'title') r = $('pregame') || $('title'); else if (p === 'town') { const pg = $('town').querySelector('.town-page:not(.hidden)'); r = pg || $('town'); } else if (C.bar) r = p === 'battle' ? BV().bar : $('side');
    if (!r) return null;
    /* each page remembers its own place */
    const head = r.querySelector('h1,h2'), id = p + (C.bar ? 'bar' : '') + (head ? head.textContent : ''), memo = memos[id], now = performance.now(), f = r.querySelector('.fpad-focus'); if (f) { if (now - at > 120) { at = now; r.querySelectorAll(PICK).forEach(e => { if (!e.hasAttribute('data-pad')) e.setAttribute('data-pad', ''); }); const all = [...r.querySelectorAll('button,[data-pad]')]; memos[id] = { i: all.indexOf(f), text: f.textContent }; } }
    else { /* the page was drawn again: put the highlight back where it was */
      r.querySelectorAll(PICK).forEach(e => { if (!e.hasAttribute('data-pad')) e.setAttribute('data-pad', ''); }); if (memo) { const all = [...r.querySelectorAll('button,[data-pad]')], e = all.find(x => x.textContent === memo.text) || all[memo.i]; if (e) { r.querySelectorAll('[data-pad=first]').forEach(x => x.setAttribute('data-pad', '')); e.setAttribute('data-pad', 'first'); } }
      else { const b = r.querySelector('.tp-body'), e = b && (b.querySelector('.bcard.ok') || b.querySelector('button:not(:disabled),[data-pad]')); if (e) e.setAttribute('data-pad', 'first'); } }
    return r;
  }
  function back() { if (C.bar) { C.bar = false; return; } const pg = $('pregame'); if (place() === 'title') { const b = pg && [...pg.querySelectorAll('.pg-head .btn, .pg-foot .btn')].find(x => /back|cancel|title/i.test(x.textContent)); if (b) b.click(); return; } key('Escape'); }
  /* a list of choices: ✕ goes to the next one */
  document.addEventListener('click', e => { const s = e.target; if (e.isTrusted || !s || s.tagName !== 'SELECT' || !s.options.length) return; let i = s.selectedIndex; do i = (i + 1) % s.options.length; while (s.options[i].disabled && i !== s.selectedIndex); s.selectedIndex = i; s.dispatchEvent(new Event('change', { bubbles: true })); });
  document.addEventListener('DOMContentLoaded', () => {
    const hints = [['✕', 'go'], ['□', 'look'], ['△', 'next army'], ['L1', 'buttons'], ['R1', 'hero'], ['L2 R2', 'zoom'], ['touch pad', 'end turn']]; $('mapwrap').appendChild(el('div', { cls: 'padbar' }, hints.map(([b, t]) => el('span', {}, [el('b', { text: b + ' ' }), t]))));
    if (!root.FlakePad) return; const k = {}; ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'l3', 'r3', 'share', 'pad'].forEach(n => { k[n] = 'Pad' + n[0].toUpperCase() + n.slice(1); }); ['Up', 'Down', 'Left', 'Right'].forEach(d => { k[d.toLowerCase()] = k['ls' + d] = 'Pad' + d; k['rs' + d] = 'Cam' + d; }); k.options = 'Escape';
    root.FlakePad.init({ keys: k, menu, back, menuKeys: { options: 'Escape', l1: 'PadL1', l2: 'PadL2' }, target: document });
  });
  C.rumble = (ms, s) => { if (root.FlakePad && document.body.classList.contains('fpad-on')) root.FlakePad.rumble(ms, s); };
})(typeof window !== 'undefined' ? window : globalThis);

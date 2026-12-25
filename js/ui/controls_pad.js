// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   DYA'AKARA — ui/controls_pad.js
   PS4 controller, finger and keyboard comfort, on top of the
   screens that are already there:
     - in a battle: left stick aims a ring on the field, ✕ throws
       the picked token there, △ picks the next one, □ readies the
       middle card, L1 / R1 turn the wheel, OPTIONS pauses
     - in menus: a highlight moves between everything that can be
       pressed (js/flake/pad.js), ✕ presses, ○ goes back
     - a finger can slide the field when it is wider than the phone
     - cards tilt toward the pointer
   ============================================================ */
(function () {
  'use strict';
  const DYA = window.DYA, U = DYA.util, UI = DYA.ui;
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const padOn = () => document.body.classList.contains('fpad-on');
  const seen = el => !!el && el.isConnected && el.getClientRects().length > 0;

  /* ---------- everything that can be clicked can also be reached ---------- */
  const NATIVE = /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/;
  function tag(el) {
    if (el.nodeType !== 1 || NATIVE.test(el.tagName) || typeof el.onclick !== 'function' || el.hasAttribute('tabindex')) return;
    if (el.classList.contains('modal-back') || el.closest('#matchScreen') && !el.closest('.match-overlay')) return;
    el.setAttribute('tabindex', '0'); if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    if (el.classList.contains('back-arrow') && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', 'Back');
  }
  const fresh = new Set(); let queued = false;
  new MutationObserver(list => {
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) fresh.add(n);
    if (!queued && fresh.size) { queued = true; setTimeout(() => { queued = false; for (const n of fresh) if (n.isConnected) { tag(n); n.querySelectorAll('*').forEach(tag); } fresh.clear(); }, 40); }
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('role') === 'button' && !NATIVE.test(e.target.tagName)) { e.preventDefault(); e.target.click(); }
  });

  /* ---------- battle ---------- */
  let play = null, ring = null, hints = null, pick = 0, away = null;
  const now = () => { const s = document.getElementById('matchScreen'); return s && s._play || null; };
  function usable(P) { const l = P.readied(); return l.length ? Math.min(pick, l.length - 1) : -1; }
  function throwPicked(P) {
    const l = P.readied(); let i = usable(P); if (i < 0) return;
    if (P.cooling(l[i])) { const j = l.findIndex(en => !P.cooling(en)); if (j >= 0) i = j; }     // the picked one is not ready yet: throw one that is
    P.throwSlot(i);
  }
  const DO = {
    DyaThrow: throwPicked,
    DyaNext: P => { const n = P.readied().length; if (n) { pick = (usable(P) + 1) % n; DYA.audio.play('click'); } },
    DyaPrev: P => { const n = P.readied().length; if (n) { pick = (usable(P) - 1 + n) % n; DYA.audio.play('click'); } },
    DyaReady: P => P.ready(), DyaLeft: P => P.wheel(-1), DyaRight: P => P.wheel(1),
    DyaPause: P => P.pause(), DyaSwitch: P => P.controlBoth && P.switchSide(),
  };
  document.addEventListener('keydown', e => {
    const f = DO[e.code]; if (!f) return;
    const P = now(); if (!P) return;
    e.preventDefault(); if (P.busy()) return; f(P);
  });
  function build(P) {
    const scr = document.getElementById('matchScreen');
    ring = U.el('div', { cls: 'aim-ring', 'aria-hidden': 'true' }, [U.el('i'), U.el('b')]); scr.appendChild(ring);
    hints = U.el('div', { cls: 'pad-hints ps-hint', html: '<span><b>L</b> aim</span><span><b>✕</b> throw</span><span><b>△</b> next token</span><span><b>□</b> ready</span><span><b>L1 R1</b> wheel</span>' }); scr.appendChild(hints);
    drag(P); play = P; pick = 0; away = null;
  }
  let lastT = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0); lastT = t;
    const P = now();
    if (!P) { play = null; return; }
    if (P !== play) build(P);
    const R = P.renderer, on = padOn(), a = P.aim();
    if (on && !P.busy()) {
      let gx = 0, gy = 0;
      try { for (const g of navigator.getGamepads()) if (g && g.connected) for (const k of [0, 2]) { const x = g.axes[k] || 0, y = g.axes[k + 1] || 0; if (Math.hypot(x, y) > 0.18 && Math.hypot(x, y) > Math.hypot(gx, gy)) { gx = x; gy = y; } } } catch (e) { /* not allowed */ }
      const m = Math.min(1, Math.hypot(gx, gy));
      if (m > 0.18) { const v = (m - 0.18) / 0.82, sp = 1250 * v * v / m; P.aimAt(U.clamp(a.x + gx * sp * dt, 20, P.match.world.w - 20), U.clamp(a.y + gy * sp * dt, 20, P.match.world.h - 20)); }
    }
    const show = !P.busy() && !P.match.paused && (on ? P.readied().length > 0 || P.isDuel : P.placing());
    ring.classList.toggle('on', show);
    if (show) {
      const q = P.aim(), s = R.toScreen(q.x, q.y);
      ring.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px)';
      if (R.span) {       // keep the ring in the window; hold the view still while a finger is choosing a place
        const w = P.canvas.clientWidth, edge = 60; if (on) R.pan(s.x < edge ? s.x - edge : s.x > w - edge ? s.x - w + edge : 0); else R.pan(0);
      }
    }
    const els = P.slotEls(), i = on ? usable(P) : -1; els.forEach((el, k) => el.classList.toggle('pad-pick', k === i));
  }
  requestAnimationFrame(frame);

  /* a finger slides the field on a phone held upright */
  function drag(P) {
    let x0 = null, last = 0, moved = false;
    P.canvas.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; last = x0; moved = false; }, { passive: true });
    P.canvas.addEventListener('touchmove', e => {
      if (x0 == null) return; const x = e.touches[0].clientX;
      if (!moved && Math.abs(x - x0) < 10) return; moved = true;
      if (P.renderer.pan(last - x) && e.cancelable) e.preventDefault(); last = x;
    }, { passive: false });
  }

  /* ---------- menus ---------- */
  function menu() {
    const backs = [...document.querySelectorAll('.modal-back')].filter(seen); if (backs.length) return backs[backs.length - 1];
    const tut = document.querySelector('.tut-spot'); if (seen(tut)) return tut;
    const s = document.getElementById('matchScreen');
    if (s) { const o = [...s.querySelectorAll('.match-overlay')].filter(seen); if (o.length) return o[o.length - 1]; if (s._play) return null; return s; }
    const n = document.getElementById('notifPanel'); if (seen(n)) return n;
    const app = document.getElementById('app'), pg = app.querySelector('.screen');
    if (pg && pg !== page) {       // a new page: the highlight starts in the page, not in the bar above it
      page = pg; pageAt = performance.now(); setTimeout(() => {
        const l = [...pg.querySelectorAll('.menu-nav .btn, .play-card, .tok-card, .btn.primary, button, [tabindex="0"]')].filter(q => !q.closest('.topbar') && !q.classList.contains('back-arrow') && !q.disabled && seen(q));
        const f = l.find(q => q.matches('.menu-nav .btn, .play-card')) || l.find(q => q.matches('.tok-card')) || l[0]; if (f && !pg.querySelector('[data-pad="first"]')) f.setAttribute('data-pad', 'first');
      }, 60);
    }
    return performance.now() - pageAt < 120 ? null : app;
  }
  let page = null, pageAt = 0;
  function back() {
    const r = menu(); if (!r) return;
    if (r.classList.contains('modal-back')) { r.click(); return; }
    if (r.classList.contains('match-overlay')) { const b = [...r.querySelectorAll('button')].find(q => q.textContent === 'Resume'); if (b) b.click(); return; }
    if (r.id === 'notifPanel') { const b = document.querySelector('.bell'); if (b) b.click(); return; }
    const l = [...r.querySelectorAll('.back-arrow')].filter(seen); if (l.length) l[l.length - 1].click();
    else if (r.id === 'matchScreen') { const b = [...r.querySelectorAll('button')].find(q => q.textContent === 'Leave'); if (b) b.click(); }
  }
  if (window.FlakePad) FlakePad.init({
    keys: { cross: 'DyaThrow', triangle: 'DyaNext', square: 'DyaReady', l1: 'DyaLeft', r1: 'DyaRight', left: 'DyaLeft', right: 'DyaRight', up: 'DyaPrev', down: 'DyaNext', r2: 'DyaThrow', options: 'DyaPause', pad: 'DyaSwitch', share: 'DyaSwitch' },
    menu, back, hint: '✕ choose, ○ back',
    menuKeys: { options: 'DyaPause' },
  });
  /* a buzz on heavy blows (js/engine/render.js calls this) */
  UI.buzz = p => { if (window.FlakePad && padOn() && !calm && p >= 5) FlakePad.rumble(60 + p * 8, Math.min(1, p / 18)); };

  /* ---------- cards lean toward the pointer ---------- */
  if (!calm && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let cur = null;
    document.addEventListener('pointermove', e => {
      const c = e.target.closest && e.target.closest('.tok-card, .play-card');
      if (cur && cur !== c) { cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); }
      cur = c || null; if (!c) return;
      const b = c.getBoundingClientRect(), u = U.clamp((e.clientX - b.left) / b.width, 0, 1), v = U.clamp((e.clientY - b.top) / b.height, 0, 1);
      c.style.setProperty('--ry', ((u - 0.5) * 16).toFixed(1) + 'deg'); c.style.setProperty('--rx', ((0.5 - v) * 14).toFixed(1) + 'deg');
      c.style.setProperty('--px', (u * 100).toFixed(0) + '%'); c.style.setProperty('--py', (v * 100).toFixed(0) + '%');
    }, { passive: true });
  }

  /* a fine leather grain for panels and pages, made once */
  try {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128); let s = 7;
    const n = []; for (let i = 0; i < 128 * 128; i++) { s = (s * 1664525 + 1013904223) >>> 0; n.push(s / 4294967296 - 0.5); }
    const at = (i, j) => n[((j + 128) % 128) * 128 + (i + 128) % 128];
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const v = at(i, j) + at(i + 1, j) + at(i, j + 1) - at(i - 1, j - 1) - at(i - 1, j), k = (j * 128 + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v > 0 ? 255 : 0; d.data[k + 3] = Math.min(255, Math.abs(v) * 14); }
    x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', 'url(' + c.toDataURL() + ')');
  } catch (e) { /* plain panels, then */ }
})();

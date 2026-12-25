// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   FLAKE GAMES — js/flake/pad.js
   PS4 (and any standard) controller support for the games.

   It reads the controller and turns its buttons into the keys
   the game already listens for, so a game needs no new input
   code. While a menu is open, the D-pad / left stick moves a
   highlight between the menu's buttons, ✕ presses one and
   ○ goes back.

     FlakePad.init({
       keys:  { cross: 'Space', l2: 'ArrowLeft', lsLeft: 'ArrowLeft', ... },  // pad input -> key code(s)
       menus: ['#pausebox', '#results', '#ui'],   // first visible one is the open menu
       menuKeys: { options: 'Escape' },            // keys still sent while a menu is open
       back: 'Escape',                             // ○ in a menu: a key code, or a function
     });
     FlakePad.rumble(ms, strength)                 // a buzz, where the controller can

   Pad inputs: cross circle square triangle l1 r1 l2 r2 share options
   l3 r3 up down left right ps pad, and the sticks lsLeft lsRight
   lsUp lsDown rsLeft rsRight rsUp rsDown.
   While a controller is in use the page's <body> has the class
   `fpad-on`, so a game can show ✕ ○ □ △ hints instead of keys.
   ============================================================ */
(function () {
  'use strict';
  const BTN = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'share', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'pad'];
  const STICK = [['lsLeft', 'lsRight'], ['lsUp', 'lsDown'], ['rsLeft', 'rsRight'], ['rsUp', 'rsDown']];
  const ON = 0.5, OFF = 0.35;   // sticks: past ON to press, back under OFF to let go (no chatter)

  let cfg = null, held = {}, sent = {}, inMenu = false, focusEl = null, repeat = {}, running = false, lastT = 0, pads = [];

  const keyOf = code => code === 'Space' ? ' ' : /^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : /^Digit\d$/.test(code) ? code.slice(5)
    : /^(Shift|Control|Alt|Meta)(Left|Right)$/.test(code) ? code.replace(/(Left|Right)$/, '') : code;
  const KC = { Space: 32, Enter: 13, Escape: 27, Tab: 9, Backspace: 8, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ShiftLeft: 16, ShiftRight: 16, ControlLeft: 17, ControlRight: 17, AltLeft: 18, AltRight: 18 };
  const keyCodeOf = code => KC[code] || (/^Key[A-Z]$/.test(code) ? code.charCodeAt(3) : /^Digit\d$/.test(code) ? 48 + +code[5] : /^F\d+$/.test(code) ? 111 + +code.slice(1) : 0);

  function sendKey(code, down) {
    const k = code + '';
    if (down) { if (sent[k]) return; sent[k] = 1; } else { if (!sent[k]) return; delete sent[k]; }
    let ev;
    try { ev = new KeyboardEvent(down ? 'keydown' : 'keyup', { code: k, key: keyOf(k), bubbles: true, cancelable: true }); } catch (e) { return; }
    const kc = keyCodeOf(k);
    try { Object.defineProperty(ev, 'keyCode', { get: () => kc }); Object.defineProperty(ev, 'which', { get: () => kc }); } catch (e) { /* fine */ }
    const t = (cfg && cfg.target) || (document.activeElement && document.activeElement !== document.body && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) ? document.activeElement : document);
    t.dispatchEvent(ev);
  }
  const codes = v => v == null ? [] : Array.isArray(v) ? v : [v];
  function releaseAll() { for (const k of Object.keys(sent)) sendKey(k, false); }

  /* ---------- reading the controller ---------- */
  function read() {
    const now = {};
    let list = [];
    try { list = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch (e) { /* not allowed */ }
    pads = list.filter(g => g && g.connected);
    for (const g of pads) {
      g.buttons.forEach((b, i) => { const p = typeof b === 'object' ? (b.pressed || b.value > 0.5) : b > 0.5; if (p && BTN[i]) now[BTN[i]] = 1; });
      STICK.forEach((names, a) => {
        const v = g.axes[a] || 0, name = names[v < 0 ? 0 : 1], was = held[name];
        if (Math.abs(v) > (was ? OFF : ON)) now[name] = 1;
      });
    }
    return now;
  }

  /* ---------- menus ---------- */
  const shown = el => !!el && !el.classList.contains('hidden') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  function menuRoot() {
    if (!cfg) return null;
    if (typeof cfg.menu === 'function') { const r = cfg.menu(); return r === true ? document.body : r || null; }
    for (const s of cfg.menus || []) { const el = typeof s === 'string' ? document.querySelector(s) : s; if (shown(el)) return el; }
    return null;
  }
  const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"]), [data-pad]';
  function items(root) {
    return [...root.querySelectorAll(SEL)].filter(el => !el.disabled && !el.closest('[inert]') && shown(el) && el.getAttribute('data-pad') !== 'skip');
  }
  function setFocus(el) {
    if (focusEl && focusEl !== el) focusEl.classList.remove('fpad-focus');
    focusEl = el || null;
    if (!focusEl) return;
    focusEl.classList.add('fpad-focus');
    try { focusEl.focus({ preventScroll: true }); } catch (e) { /* fine */ }
    try { focusEl.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* fine */ }
  }
  function ensureFocus(root) {
    if (focusEl && root.contains(focusEl) && shown(focusEl) && !focusEl.disabled) return;
    const list = items(root);
    setFocus(list.find(el => el.getAttribute('data-pad') === 'first') || list.find(el => el.classList.contains('primary')) || list[0]);   // data-pad="first": where the highlight starts
  }
  function move(root, dx, dy) {
    const list = items(root);
    if (!focusEl || !list.includes(focusEl)) { ensureFocus(root); return; }
    if (focusEl.tagName === 'INPUT' && focusEl.type === 'range' && dx) {
      const st = +focusEl.step || 1; focusEl.value = +focusEl.value + dx * st;
      focusEl.dispatchEvent(new Event('input', { bubbles: true })); focusEl.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const a = focusEl.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bestS = Infinity;
    for (const el of list) {
      if (el === focusEl) continue;
      const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const along = dx ? (bx - ax) * dx : (by - ay) * dy;
      if (along <= 2) continue;
      const side = dx ? Math.abs(by - ay) : Math.abs(bx - ax);
      // overlap on the other axis counts as straight ahead
      const overlap = dx ? (b.bottom > a.top && b.top < a.bottom) : (b.right > a.left && b.left < a.right);
      const s = along + (overlap ? 0 : side * 2.5);
      if (s < bestS) { bestS = s; best = el; }
    }
    if (best) setFocus(best);
  }
  function press(el) {
    if (!el) return;
    if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) { el.click(); return; }
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') { el.focus(); return; }
    el.click();
  }
  function back() {
    const b = cfg && cfg.back;
    if (typeof b === 'function') b();
    else if (b) { sendKey(b, true); sendKey(b, false); }
  }

  /* ---------- each frame ---------- */
  function tick(t) {
    if (!running) return;
    const dt = Math.min(0.1, ((t || 0) - lastT) / 1000 || 0); lastT = t || 0;
    const now = read();
    const root = menuRoot();
    const nowMenu = !!root;
    if (nowMenu !== inMenu) {
      inMenu = nowMenu;
      if (inMenu) releaseAll(); else setFocus(null);
      // what's held through the change does nothing until it's let go and pressed again
      for (const k in now) held[k] = 2;
    }
    const used = Object.keys(now).length > 0;
    if (used) document.body && document.body.classList.add('fpad-on');

    for (const k of new Set([...Object.keys(now), ...Object.keys(held)])) {
      const was = held[k], is = now[k];
      if (is && !was) down(k, root);
      else if (!is && was) { if (was !== 2) up(k); delete held[k]; delete repeat[k]; }
      if (is && !was) held[k] = 1;
      // menu directions repeat while held
      if (is && inMenu && held[k] === 1 && DIR[k]) {
        repeat[k] = (repeat[k] ?? 0.4) - dt;
        if (repeat[k] <= 0) { repeat[k] = 0.12; move(root, DIR[k][0], DIR[k][1]); }
      }
    }
    if (inMenu && root && document.body.classList.contains('fpad-on')) ensureFocus(root);
    if (pads.length || Object.keys(held).length) requestAnimationFrame(tick);
    else running = false;
  }
  const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], lsUp: [0, -1], lsDown: [0, 1], lsLeft: [-1, 0], lsRight: [1, 0] };
  function down(k, root) {
    if (inMenu) {
      if (cfg.menuKeys && cfg.menuKeys[k] != null) { codes(cfg.menuKeys[k]).forEach(c => sendKey(c, true)); return; }
      if (DIR[k]) { move(root, DIR[k][0], DIR[k][1]); return; }
      if (k === 'cross') { ensureFocus(root); press(focusEl); return; }
      if (k === 'circle') { back(); return; }
      return;
    }
    codes(cfg.keys && cfg.keys[k]).forEach(c => sendKey(c, true));
  }
  function up(k) {
    const list = inMenu ? cfg.menuKeys && cfg.menuKeys[k] : cfg.keys && cfg.keys[k];
    // a key is only let go when no other held input still holds it
    for (const c of codes(list)) {
      const still = Object.keys(held).some(o => o !== k && held[o] === 1 && codes(inMenu ? cfg.menuKeys && cfg.menuKeys[o] : cfg.keys && cfg.keys[o]).includes(c));
      if (!still) sendKey(c, false);
    }
  }

  function start() { if (running || !cfg) return; running = true; lastT = performance.now(); requestAnimationFrame(tick); }

  function injectCss() {
    if (document.getElementById('fpad-css')) return;
    const s = document.createElement('style'); s.id = 'fpad-css';
    s.textContent = '.fpad-focus{outline:3px solid #ffd54a !important;outline-offset:2px;box-shadow:0 0 0 6px rgba(255,213,74,.25) !important}' +
      '.ps-hint{display:none}body.fpad-on .ps-hint{display:inline}body.fpad-on .kb-hint{display:none}' +
      '#fpad-toast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99999;background:rgba(20,18,14,.88);color:#fff;font:600 14px system-ui,sans-serif;padding:8px 14px;border-radius:10px;pointer-events:none;transition:opacity .4s}';
    (document.head || document.documentElement).appendChild(s);
  }
  function toast(msg) {
    if (!document.body) return;
    let el = document.getElementById('fpad-toast');
    if (!el) { el = document.createElement('div'); el.id = 'fpad-toast'; document.body.appendChild(el); }
    el.textContent = msg; el.style.opacity = '1';
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.style.opacity = '0'; }, 3000);
  }

  const FlakePad = {
    init(opts) {
      cfg = Object.assign({ keys: {}, menus: [], menuKeys: {}, back: 'Escape' }, opts || {});
      injectCss();
      addEventListener('gamepadconnected', e => { toast('🎮 Controller connected' + (cfg.hint ? ' — ' + cfg.hint : '')); start(); });
      addEventListener('gamepaddisconnected', () => { releaseAll(); held = {}; setFocus(null); document.body && document.body.classList.remove('fpad-on'); });
      addEventListener('keydown', e => { if (e.isTrusted && document.body) document.body.classList.remove('fpad-on'); }, true);
      addEventListener('pointerdown', e => { if (e.isTrusted && document.body) { document.body.classList.remove('fpad-on'); setFocus(null); } }, true);
      try { if (navigator.getGamepads && [...navigator.getGamepads()].some(g => g && g.connected)) start(); } catch (e) { /* fine */ }
      return FlakePad;
    },
    rumble(ms, strength) {
      const s = strength == null ? 0.6 : Math.max(0, Math.min(1, strength));
      for (const g of pads) {
        const a = g && g.vibrationActuator;
        if (a && a.playEffect) try { a.playEffect('dual-rumble', { duration: ms || 120, strongMagnitude: s, weakMagnitude: Math.min(1, s + 0.2) }).catch(() => {}); } catch (e) { /* fine */ }
      }
    },
    get active() { return pads.length > 0; },
    _tick: tick, _state: () => ({ held, sent, inMenu, focusEl }),
  };
  window.FlakePad = FlakePad;
})();

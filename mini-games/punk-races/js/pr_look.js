// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   PUNK RACES — js/pr_look.js
   What the menus are made of: the little drawn pictures on the
   buttons, the sounds (made here, nothing is loaded), the question
   box, and the race that goes by behind the menus.
   ============================================================ */
(function () {
  'use strict';
  const PR = window.PR, A = PR.art;
  const K = PR.look = {};

  /* ================= little pictures ================= */
  const g = (id, a, b) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';
  const DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + g('igGold', '#ffe9a8', '#c98a2c') + g('igLeaf', '#b8e07a', '#3f7a35') + g('igRind', '#ffb04e', '#b9500f') + g('igSky', '#bfe6ff', '#4a86c4') + g('igWood', '#d9a868', '#6d4522') + g('igPaper', '#fff4d6', '#d3b684') + g('igRed', '#ff9a7a', '#a8301f') + g('igSil', '#ffffff', '#8d9aa8') + g('igBrz', '#ffcf9c', '#9a5524') + '</defs></svg>';
  const ST = 'stroke="#2b1a0c" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
  const cup = c => '<path d="M14 9h20v9c0 8-4 13-10 13S14 26 14 18z" fill="url(#' + c + ')" ' + ST + '/><path d="M14 12H7c0 7 3 11 8 11M34 12h7c0 7-3 11-8 11" fill="none" stroke="#2b1a0c" stroke-width="5" stroke-linecap="round"/><path d="M14 12H7c0 7 3 11 8 11M34 12h7c0 7-3 11-8 11" fill="none" stroke="#e2ae4c" stroke-width="2" stroke-linecap="round"/><path d="M21 31h6v5h5v5H16v-5h5z" fill="url(#igWood)" ' + ST + '/><path d="M18 12v7c0 4 1 6 3 8" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>';
  const medal = c => '<path d="M15 5l7 15M33 5l-7 15" stroke="#b8402e" stroke-width="7" stroke-linecap="butt"/><path d="M15 5l7 15M33 5l-7 15" stroke="#f0c8a0" stroke-width="2"/><circle cx="24" cy="29" r="13" fill="url(#' + c + ')" ' + ST + '/><circle cx="24" cy="29" r="8.6" fill="none" stroke="#2b1a0c" stroke-opacity=".35" stroke-width="1.6"/><path d="M24 22.5l2 4.3 4.7.6-3.5 3.2.9 4.6-4.1-2.3-4.1 2.3.9-4.6-3.5-3.2 4.7-.6z" fill="#fff" fill-opacity=".75"/>';
  const I = {
    cup: cup('igGold'), gold: medal('igGold'), silver: medal('igSil'), bronze: medal('igBrz'),
    friends: '<circle cx="24" cy="24" r="17" fill="url(#igSky)" ' + ST + '/><path d="M9 20c5-1 7 3 11 2s4-7 9-8 8 1 9 3M12 34c3-4 8-3 11-1s8 1 12-1" fill="none" stroke="#4b8a3c" stroke-width="5" stroke-linecap="round"/><circle cx="15" cy="17" r="3.6" fill="#ffd76a" ' + ST + '/><circle cx="33" cy="30" r="3.6" fill="#ff9a5a" ' + ST + '/><path d="M18 19l12 9" stroke="#fff" stroke-width="2.2" stroke-dasharray="2 3.4" stroke-linecap="round"/>',
    flag: '<path d="M12 6v37" stroke="#2b1a0c" stroke-width="6" stroke-linecap="round"/><path d="M12 6v37" stroke="#b98850" stroke-width="2.6" stroke-linecap="round"/><path d="M14 8c8-4 14 4 24 0v18c-10 4-16-4-24 0z" fill="#fff6e2" ' + ST + '/><path d="M14 8c3-1.500 5-1.500 8-.6v6c-3-.9-5-.9-8 .6zM22 13.400c3 1 5 1.800 8 1.900v6c-3-.1-5-.9-8-1.900zM30 9.300c3 .2 5-.2 8-1.300v6c-3 1.100-5 1.500-8 1.300zM14 20c3-1.500 5-1.500 8-.6v6c-3-.9-5-.9-8 .6zM30 21.300c3 .2 5-.2 8-1.300v6c-3 1.100-5 1.500-8 1.300z" fill="#2b1a0c"/>',
    clock: '<path d="M20 4h8v5h-8z" fill="url(#igWood)" ' + ST + '/><circle cx="24" cy="26" r="16" fill="url(#igGold)" ' + ST + '/><circle cx="24" cy="26" r="11.500" fill="#fff8e6" stroke="#2b1a0c" stroke-opacity=".4"/><path d="M24 17v9l6 4" fill="none" stroke="#a8301f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    ticket: '<path d="M6 17l30-9 3 9a4 4 0 0 0 2.400 7.600L44 33 14 42l-2.500-8A4 4 0 0 0 9 26z" fill="url(#igRed)" ' + ST + '/><path d="M31 11l2 7M34 21.500l2 7M37 32l1 4" stroke="#ffe9c8" stroke-width="2" stroke-dasharray="3 3"/><path d="M19 20l1.800 4 4.400.3-3.300 2.900 1.100 4.300-3.800-2.300-3.700 2.400 1-4.300-3.400-2.800 4.400-.4z" fill="#ffe08a" stroke="#6d2417"/>',
    punk: '<path d="M24 15c-3-5 1-9 6-9" fill="none" stroke="#2b1a0c" stroke-width="7" stroke-linecap="round"/><path d="M24 15c-3-5 1-9 6-9" fill="none" stroke="#8f7a3a" stroke-width="3.400" stroke-linecap="round"/><ellipse cx="24" cy="28" rx="18" ry="14" fill="url(#igRind)" ' + ST + '/><path d="M24 14c-5 5-5 23 0 28M24 14c5 5 5 23 0 28M17 15.500c-8 6-8 19-1 25M31 15.500c8 6 8 19 1 25" fill="none" stroke="#8a3a0a" stroke-width="1.700" stroke-opacity=".75"/><path d="M24 15c-6-4-13-2-16 4 6 2 12 1 16-4zM24 15c6-3 12-1 15 5-6 1-11-1-15-5z" fill="url(#igLeaf)" ' + ST + '/>',
    sprout: '<path d="M12 31h24l-3 12H15z" fill="url(#igWood)" ' + ST + '/><path d="M10 28h28v5H10z" fill="url(#igWood)" ' + ST + '/><path d="M24 28V15" stroke="#2b1a0c" stroke-width="6"/><path d="M24 28V15" stroke="#69a548" stroke-width="2.800"/><path d="M24 18C14 19 9 13 9 6c9-1 15 4 15 12zM24 15c0-8 6-12 15-11 0 8-6 12-15 11z" fill="url(#igLeaf)" ' + ST + '/>',
    scroll: '<path d="M12 8h24v28c0 4-3 6-6 6H12z" fill="url(#igPaper)" ' + ST + '/><path d="M12 8c-4 0-6 2-6 5s2 4 6 4M12 42c4 0 6-3 6-6h22c0 4-3 6-7 6z" fill="#d3b684" ' + ST + '/><path d="M18 16h13M18 22h13M18 28h8" stroke="#7a4c24" stroke-width="2.600" stroke-linecap="round"/>',
    help: '<circle cx="24" cy="24" r="17" fill="url(#igLeaf)" ' + ST + '/><path d="M18 19c0-8 13-8 13 0 0 5-6.500 5-6.500 10" fill="none" stroke="#2b1a0c" stroke-width="7" stroke-linecap="round"/><path d="M18 19c0-8 13-8 13 0 0 5-6.500 5-6.500 10" fill="none" stroke="#fff8e0" stroke-width="3.600" stroke-linecap="round"/><circle cx="24.500" cy="35" r="2.700" fill="#fff8e0" stroke="#2b1a0c" stroke-width="1.500"/>',
    coin: '<circle cx="24" cy="24" r="17" fill="url(#igGold)" ' + ST + '/><circle cx="24" cy="24" r="12" fill="none" stroke="#7c4f12" stroke-opacity=".6" stroke-width="2"/><path d="M24 15c5 0 7 4 7 9s-3 9-7 9-7-4-7-9 2-9 7-9zM24 15v-4" fill="none" stroke="#7c4f12" stroke-width="2.600" stroke-linecap="round"/><path d="M12 19c2-4 5-6 9-7" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.600" stroke-linecap="round"/>',
    bolt: '<path d="M27 3L9 27h12l-4 18 20-26H25z" fill="url(#igGold)" ' + ST + '/>',
    flip: '<path d="M38 24a14 14 0 1 1-5-10.700" fill="none" stroke="#2b1a0c" stroke-width="9" stroke-linecap="round"/><path d="M38 24a14 14 0 1 1-5-10.700" fill="none" stroke="#fff3d2" stroke-width="4.600" stroke-linecap="round"/><path d="M36 4v13H23z" fill="#fff3d2" ' + ST + '/>',
    lock: '<path d="M15 22v-6c0-12 18-12 18 0v6" fill="none" stroke="#2b1a0c" stroke-width="8"/><path d="M15 22v-6c0-12 18-12 18 0v6" fill="none" stroke="#b9c2c9" stroke-width="3.600"/><rect x="9" y="21" width="30" height="22" rx="5" fill="url(#igGold)" ' + ST + '/><path d="M24 29v6" stroke="#2b1a0c" stroke-width="5" stroke-linecap="round"/>',
    back: '<path d="M27 9L12 24l15 15M13 24h26" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    home: '<path d="M7 24L24 8l17 16M12 21v19h9V29h6v11h9V21" fill="none" stroke="currentColor" stroke-width="4.400" stroke-linecap="round" stroke-linejoin="round"/>',
    sound: '<path d="M7 18v12h8l10 9V9L15 18zM32 17c4 4 4 10 0 14M37 12c7 7 7 17 0 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
    mute: '<path d="M7 18v12h8l10 9V9L15 18zM33 18l10 12M43 18L33 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
    pause: '<path d="M17 11v26M31 11v26" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>',
    vine: '<path d="M8 6c12 4 6 14 16 18s4 14 16 18" fill="none" stroke="#2b1a0c" stroke-width="9" stroke-linecap="round"/><path d="M8 6c12 4 6 14 16 18s4 14 16 18" fill="none" stroke="#7cb24a" stroke-width="4.600" stroke-linecap="round"/><path d="M19 14c2-8 9-9 14-7-2 7-8 9-14 7zM22 25c-7-2-12 2-13 8 7 2 12-2 13-8zM31 31c0-7 6-10 12-9 0 7-6 11-12 9z" fill="url(#igLeaf)" ' + ST + '/>',
  };
  document.body.insertAdjacentHTML('afterbegin', DEFS);
  K.icon = (name, size, cls) => { const s = document.createElement('span'); s.className = 'ic ' + (cls || ''); s.setAttribute('aria-hidden', 'true'); s.style.width = s.style.height = (size || 24) + 'px'; s.innerHTML = '<svg viewBox="0 0 48 48">' + (I[name] || '') + '</svg>'; return s; };
  K.iconHtml = (name, size) => K.icon(name, size).outerHTML;

  /* ================= sounds ================= */
  let AC = null, out = null, noise = null, wind = null, wet = null, muted = false;
  try { muted = localStorage.getItem('pr_sound') === 'off'; } catch (e) { /* fine */ }
  function audio() {
    if (muted) return null;
    try {
      if (!AC) {
        AC = new (window.AudioContext || window.webkitAudioContext)(); out = AC.createGain(); out.gain.value = 0.9;
        const c = AC.createDynamicsCompressor(); out.connect(c); c.connect(AC.destination);
        noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const delay = AC.createDelay(0.5), fb = AC.createGain(), lp = AC.createBiquadFilter(); wet = AC.createGain(); delay.delayTime.value = 0.13; fb.gain.value = 0.34; lp.type = 'lowpass'; lp.frequency.value = 2600; wet.gain.value = 0.32; wet.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(out);
      }
      if (AC.state === 'suspended') AC.resume();
      return AC;
    } catch (e) { return null; }
  }
  function tone(f, d, o) {
    const a = audio(); if (!a) return; o = o || {}; const t = a.currentTime + (o.at || 0), s = a.createOscillator(), v = a.createGain();
    s.type = o.type || 'triangle'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(o.vol || 0.06, t + (o.in || 0.006)); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(v); v.connect(out); if (o.wet) v.connect(wet); s.start(t); s.stop(t + d + 0.02);
  }
  function hiss(f, d, o) {
    const a = audio(); if (!a) return; o = o || {}; const t = a.currentTime + (o.at || 0), s = a.createBufferSource(), b = a.createBiquadFilter(), v = a.createGain();
    s.buffer = noise; s.loop = true; b.type = o.type || 'bandpass'; b.Q.value = o.q || 1.2; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(o.vol || 0.1, t + (o.in || 0.01)); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(b); b.connect(v); v.connect(out); s.start(t, Math.random()); s.stop(t + d + 0.02);
  }
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568, 1760];
  const S = K.sfx = {
    vine: () => { hiss(900, 0.16, { to: 3800, vol: 0.13, q: 2 }); tone(210, 0.10, { to: 520, vol: 0.05 }); hiss(5200, 0.20, { at: 0.07, vol: 0.035, type: 'highpass' }); },
    release: () => hiss(1500, 0.34, { to: 420, vol: 0.10, q: 0.8, in: 0.05 }),
    clean: n => { const k = Math.min(SCALE.length - 3, Math.max(0, (n || 1) - 1)); tone(SCALE[k], 0.32, { vol: 0.07, wet: 1, type: 'sine' }); tone(SCALE[k + 2], 0.42, { at: 0.07, vol: 0.06, wet: 1, type: 'sine' }); hiss(2400, 0.4, { to: 700, vol: 0.09, in: 0.03 }); },
    boost: () => { hiss(300, 0.8, { to: 2600, vol: 0.24, q: 0.7, in: 0.08 }); tone(90, 0.6, { to: 260, vol: 0.10, type: 'sawtooth' }); tone(784, 0.5, { at: 0.05, vol: 0.04, wet: 1, type: 'sine' }); },
    ready: () => { tone(880, 0.16, { vol: 0.045, type: 'sine' }); tone(1318, 0.26, { at: 0.09, vol: 0.045, type: 'sine', wet: 1 }); },
    fruit: () => { hiss(1400, 0.09, { to: 500, vol: 0.14 }); [659, 988, 1318].forEach((f, i) => tone(f, 0.2, { at: 0.03 + i * 0.05, vol: 0.05, type: 'sine', wet: 1 })); },
    splash: () => { hiss(900, 0.7, { to: 300, vol: 0.26, q: 0.5 }); tone(160, 0.22, { to: 60, vol: 0.12, type: 'sine' }); hiss(3800, 0.5, { at: 0.08, vol: 0.05 }); },
    land: k => { tone(130, 0.13, { to: 55, vol: 0.10 * (k || 1), type: 'sine' }); hiss(700, 0.13, { to: 240, vol: 0.08 * (k || 1) }); },
    thud: () => { tone(110, 0.3, { to: 38, vol: 0.24, type: 'sine' }); hiss(480, 0.3, { to: 140, vol: 0.2 }); },
    fall: () => { tone(420, 0.7, { to: 90, vol: 0.07 }); hiss(1200, 0.7, { to: 200, vol: 0.08 }); },
    jump: () => tone(170, 0.16, { to: 380, vol: 0.06, type: 'sine' }),
    count: () => tone(392, 0.16, { vol: 0.09, wet: 1 }),
    go: () => { [523, 659, 784].forEach(f => tone(f, 0.6, { vol: 0.055, wet: 1 })); hiss(600, 0.5, { to: 3000, vol: 0.09 }); },
    flip: () => hiss(700, 0.36, { to: 2200, vol: 0.09, in: 0.1, q: 1.6 }),
    trick: n => { const k = Math.min(6, (n || 1)); [0, 2, 4].forEach((d, i) => tone(SCALE[Math.min(9, k + d - 1)], 0.28, { at: i * 0.055, vol: 0.055, type: 'sine', wet: 1 })); },
    snap: () => { hiss(2200, 0.07, { to: 600, vol: 0.3, q: 0.6 }); tone(190, 0.1, { to: 70, vol: 0.14, type: 'square' }); hiss(1500, 0.12, { at: 0.06, vol: 0.12 }); },
    bump: () => { tone(150, 0.12, { to: 75, vol: 0.14, type: 'sine' }); hiss(900, 0.06, { vol: 0.07 }); },
    finish: () => { [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.38]].forEach(([f, t]) => { tone(f, 0.5, { at: t, vol: 0.09, wet: 1 }); tone(f / 2, 0.5, { at: t, vol: 0.04 }); }); hiss(1400, 1.8, { at: 0.25, vol: 0.055, in: 0.4, q: 0.4 }); },
    click: () => { tone(420, 0.06, { to: 640, vol: 0.045 }); hiss(2600, 0.04, { vol: 0.03 }); },
    coin: () => { tone(1180, 0.09, { vol: 0.05, type: 'sine' }); tone(1760, 0.3, { at: 0.06, vol: 0.05, type: 'sine', wet: 1 }); },
    no: () => tone(200, 0.16, { to: 140, vol: 0.07 }),
  };
  /* the air rushing by, louder the faster you go; and the rain */
  K.wind = function (sp, rain) {
    if (muted || !AC) return;
    if (!wind) { const mk = (type, f, q) => { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), v = AC.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b); b.connect(v); v.connect(out); s.start(); return { b, v }; }; wind = { a: mk('bandpass', 500, 0.8), r: mk('highpass', 2600, 0.3) }; }
    const k = Math.min(1, Math.max(0, (sp - 180) / 1100)), t = AC.currentTime; wind.a.v.gain.setTargetAtTime(k * k * 0.13, t, 0.10); wind.a.b.frequency.setTargetAtTime(340 + k * 900, t, 0.10); wind.r.v.gain.setTargetAtTime(rain ? 0.022 : 0, t, 0.3);
  };
  K.isMuted = () => muted;
  K.setMuted = function (v) { muted = v; try { localStorage.setItem('pr_sound', v ? 'off' : 'on'); } catch (e) { /* fine */ } if (AC) { if (v) AC.suspend(); else AC.resume(); } if (!v) { audio(); S.click(); } };

  /* ================= a question, asked in the game's own way ================= */
  K.ask = function (o) {
    return new Promise(done => {
      const old = document.getElementById('ask'); if (old) old.remove();
      const box = document.createElement('div'); box.id = 'ask'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      const card = document.createElement('div'); card.className = 'card'; box.appendChild(card); const was = document.activeElement;
      const h = document.createElement('h2'); h.textContent = o.title; card.appendChild(h); if (o.text) { const p = document.createElement('p'); p.textContent = o.text; card.appendChild(p); }
      let inp = null; const end = v => { box.remove(); try { was && was.focus && was.focus({ preventScroll: true }); } catch (e) { /* fine */ } done(v); };
      const row = document.createElement('div'); row.className = 'row center';
      const b = (t, cls, fn) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn ' + cls; x.textContent = t; x.addEventListener('click', () => { S.click(); fn(); }); return x; };
      if (o.input != null) { inp = document.createElement('input'); inp.className = 'txt'; inp.value = o.input; inp.maxLength = o.max || 18; inp.setAttribute('aria-label', o.title); card.appendChild(inp); if (o.another) card.appendChild(Object.assign(b('Surprise me', 'small', () => { inp.value = o.another(); }), { id: 'askAnother' })); }
      const yes = b(o.yes || 'Yes', o.danger ? 'danger' : 'primary', () => end(inp ? inp.value : true)), no = b(o.no || 'No', '', () => end(null)); no.id = 'askNo'; row.appendChild(yes); row.appendChild(no); card.appendChild(row);
      box.addEventListener('pointerdown', e => { if (e.target === box) end(null); }); box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); end(null); } else if (e.key === 'Enter' && e.target === inp) end(inp.value); });
      document.body.appendChild(box); (inp && matchMedia('(pointer: fine)').matches ? inp : yes).focus(); if (inp) inp.select();
    });
  };

  /* ================= a race going by behind the menus ================= */
  let show = null, tick = 0;
  K.show = {
    start(track, riders, mood) { const race = PR.makeRace(track, riders, { seed: 7 }); if (mood) race.course.mood = mood; race.t = -0.2; A.indexCourse(race.course); show = { race, focus: race.runners[0], t: 0, first: true }; A.resetCamera(show.focus); A.parts.length = 0; return show; },
    stop() { show = null; }, get on() { return !!show; }, get race() { return show && show.race; },
    /* returns true once the race behind is over, and a new one is wanted */
    frame(ctx, W, H, DPR, dt, now, still) {
      if (!show) return false; const r = show.race;
      if (still && !show.first) return false;
      if (still) for (let i = 0; i < 260; i++) PR.tick(r, 1 / 60); else { tick += dt; if (++show.t % 2 && !show.first) return false; PR.tick(r, Math.min(0.06, tick) * 0.8); }
      const th = A.THEMES[r.track.theme]; if (r.t > 1 && !show.held) { const st = PR.standings(r); show.focus = st[Math.min(1, st.length - 1)]; show.held = 1; }
      r.runners.forEach(u => { u.events.forEach(e => A.event(e, th, u, false)); u.events.length = 0; }); A.stepParts(Math.min(0.06, tick)); tick = 0;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); A.draw(ctx, W, H, r, show.focus, now, { quiet: true, at: W > 900 ? 0.62 : 0.5 }); show.first = false;
      return show.focus.finished || r.done;
    },
  };
})();

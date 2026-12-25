// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   STRYX PILOT — js/sp_sound.js
   Every sound in the game, made on the spot: the seed's roar and
   the wind over the sails (both follow how you fly), thunder, the
   cannon, wood taking a knock, bells for good news, and a slow,
   quiet music of the sky underneath. M on the menus or the 🔊 button
   turns it all off, and this browser remembers.
   ============================================================ */
(function () {
  'use strict';
  const SP = window.SP, Z = SP.sound = {};
  let AC = null, out = null, noise = null, bed = null, lastHit = 0;
  Z.off = false; try { Z.off = localStorage.getItem('sp_quiet') === '1'; } catch (e) { /* fine */ }
  function ready() {
    if (AC) return true;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      const squash = AC.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.connect(AC.destination);
      out = AC.createGain(); out.gain.value = Z.off ? 0 : 0.9; out.connect(squash);
      noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.6 + w * 0.4; d[i] = b * 1.4; }
    } catch (e) { AC = null; return false; }
    return true;
  }
  const wake = () => { if (ready() && AC.state === 'suspended') AC.resume().catch(() => {}); };
  ['pointerdown', 'keydown'].forEach(k => window.addEventListener(k, wake, { passive: true }));
  Z.toggle = function () { Z.off = !Z.off; try { localStorage.setItem('sp_quiet', Z.off ? '1' : '0'); } catch (e) { /* fine */ } if (ready()) out.gain.setTargetAtTime(Z.off ? 0 : 0.9, AC.currentTime, 0.05); return Z.off; };
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(f, d, type, v, to, at, a) { const t = AC.currentTime + (at || 0), o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, a || 0.006, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + (a || 0) + 0.05); }
  function hiss(d, v, f0, f1, q, at, kind, a) { const t = AC.currentTime + (at || 0), s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; s.loop = true; b.type = kind || 'bandpass'; b.Q.value = q || 0.8; b.frequency.setValueAtTime(f0, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, a || 0.006, v, d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + (a || 0) + 0.05); }
  const bell = (f, at, v) => { tone(f, 1.1, 'sine', v || 0.07, 0, at); tone(f * 2.76, 0.5, 'sine', (v || 0.07) * 0.28, 0, at); tone(f * 5.4, 0.18, 'sine', (v || 0.07) * 0.14, 0, at); };
  const S = {
    hit: n => { const k = Math.min(1, 0.4 + (n || 5) / 26); tone(150, 0.26, 'sine', 0.34 * k, 42); hiss(0.20, 0.30 * k, 900, 220, 0.7); hiss(0.07, 0.20 * k, 3200, 1500, 1.5, 0.01); tone(330, 0.07, 'triangle', 0.10 * k, 180, 0.015); },
    boost: () => { hiss(0.9, 0.34, 260, 1500, 0.6); tone(62, 0.7, 'sawtooth', 0.10, 150); hiss(0.5, 0.12, 2600, 700, 0.7, 0.12); },
    lash: () => { hiss(0.16, 0.24, 700, 3800, 1.4); hiss(0.05, 0.30, 4200, 2600, 1, 0.14); },
    pop: () => { tone(620, 0.08, 'triangle', 0.09, 1500); hiss(0.18, 0.13, 2600, 900, 1); },
    cannon: () => { tone(170, 0.30, 'sine', 0.42, 38); hiss(0.26, 0.32, 1300, 160, 0.6); hiss(0.7, 0.08, 500, 120, 0.5, 0.08); },
    thud: () => { tone(120, 0.20, 'sine', 0.24, 46); hiss(0.22, 0.20, 1500, 300, 0.7); },
    mcfly: () => { [1180, 1570, 2090].forEach((f, i) => tone(f, 0.24, 'sine', 0.045, f * 1.02, i * 0.055)); },
    dock: () => { [392, 494, 587, 784].forEach((f, i) => bell(f, i * 0.10, 0.075)); },
    touch: () => { tone(92, 0.22, 'sine', 0.24, 48); hiss(0.5, 0.15, 700, 180, 0.5); },
    screech: () => { [0, 0.02].forEach((at, i) => { tone(2100 + i * 130, 0.8, 'sawtooth', 0.035, 780, at, 0.05); }); hiss(0.7, 0.10, 3600, 1300, 3, 0, null, 0.05); },
    bolt: () => { hiss(0.10, 0.5, 5200, 1700, 0.5); hiss(1.9, 0.42, 420, 60, 0.5, 0.05, 'lowpass'); tone(56, 1.3, 'sine', 0.24, 30, 0.05); },
    wreck: () => { S.hit(26); for (let i = 0; i < 7; i++) { hiss(0.16, 0.26, 500 + Math.random() * 1700, 240, 2, 0.1 + i * 0.13 + Math.random() * 0.06); tone(230 - i * 18, 0.16, 'triangle', 0.09, 90, 0.1 + i * 0.13); } tone(74, 1.7, 'sine', 0.26, 26, 0.1); },
    alarm: () => { [0, 0.2, 0.4].forEach(at => { tone(740, 0.13, 'triangle', 0.10, 0, at); tone(554, 0.13, 'triangle', 0.08, 0, at + 0.09); }); },
    karn: () => { [262, 330, 392, 523, 659, 784].forEach((f, i) => bell(f, i * 0.19, 0.08)); },
    coin: () => { bell(988, 0, 0.05); bell(1319, 0.07, 0.05); },
    tick: () => tone(660, 0.07, 'triangle', 0.05),
    grow: () => { [330, 415, 494].forEach((f, i) => tone(f, 0.5, 'triangle', 0.05, f * 1.01, i * 0.07, 0.03)); },
    slash: () => { hiss(0.12, 0.26, 2600, 5200, 2); hiss(0.10, 0.26, 900, 300, 0.8, 0.08); tone(140, 0.14, 'sine', 0.24, 60, 0.08); tone(2300, 0.22, 'sine', 0.03, 2100, 0.07); },
    shoot: () => { hiss(0.16, 0.18, 1500, 4200, 2.4); },
    cast: () => { [392, 523, 659].forEach((f, i) => tone(f, 0.7, 'sine', 0.05, f * 1.5, i * 0.05, 0.05)); hiss(0.7, 0.08, 700, 3200, 2); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => bell(f, i * 0.12, 0.09)); },
    lose: () => { [392, 349, 294].forEach((f, i) => tone(f, 0.6, 'triangle', 0.08, f * 0.97, i * 0.22, 0.03)); },
  };
  Z.play = function (k, n) { if (Z.off || !ready() || AC.state !== 'running' || !S[k]) return; if (k === 'hit' || k === 'thud') { const t = AC.currentTime; if (t - lastHit < 0.05) return; lastHit = t; } try { S[k](n); } catch (e) { /* no sound */ } };
  /* the bed under it all: the seed, the wind, the rain of a storm, and the slow music */
  function make() {
    const loop = (kind, f, q) => { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; s.loop = true; b.type = kind; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(); return { b, g }; };
    const o = AC.createOscillator(), og = AC.createGain(), ob = AC.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 46; ob.type = 'lowpass'; ob.frequency.value = 190; og.gain.value = 0; o.connect(ob); ob.connect(og); og.connect(out); o.start();
    bed = { seed: loop('lowpass', 420, 0.8), low: { o, g: og }, wind: loop('bandpass', 700, 0.9), chord: 0, next: 0 };
  }
  /* o: { on, thrust, boost, air (0..1), storm (0..1) } */
  Z.fly = function (o) {
    if (!AC || AC.state !== 'running') return; if (!bed) { if (!o.on) return; make(); } const t = AC.currentTime, k = o.on ? 1 : 0;
    bed.seed.g.gain.setTargetAtTime(k * (o.thrust ? (o.boost ? 0.30 : 0.15) : 0.012), t, 0.07); bed.seed.b.frequency.setTargetAtTime(o.boost ? 1100 : o.thrust ? 520 : 200, t, 0.1);
    bed.low.g.gain.setTargetAtTime(k * (o.thrust ? 0.055 : 0.004), t, 0.08); bed.low.o.frequency.setTargetAtTime(o.boost ? 70 : 46, t, 0.15);
    bed.wind.g.gain.setTargetAtTime(k * Math.min(0.16, o.air * 0.15 + o.storm * 0.12), t, 0.25); bed.wind.b.frequency.setTargetAtTime(420 + o.air * 900, t, 0.3);
  };
  const CH = [[110, 165, 220, 277], [98, 147, 196, 247], [87, 131, 220, 262], [123, 185, 247, 294]];
  function music() {
    if (Z.off || !AC || AC.state !== 'running' || document.hidden) return; const c = CH[Math.floor(performance.now() / 9000) % CH.length];
    c.forEach((f, i) => { const t = AC.currentTime + i * 0.35, o = AC.createOscillator(), g = AC.createGain(), b = AC.createBiquadFilter(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004); b.type = 'lowpass'; b.frequency.value = 620; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.017, t + 3.5); g.gain.linearRampToValueAtTime(0.0001, t + 10.5); o.connect(b); b.connect(g); g.connect(out); o.start(t); o.stop(t + 10.6); });
    if (Math.random() < 0.7) bell(c[3] * (Math.random() < 0.5 ? 2 : 3), 2 + Math.random() * 3, 0.012);
  }
  setInterval(music, 9000);
})();

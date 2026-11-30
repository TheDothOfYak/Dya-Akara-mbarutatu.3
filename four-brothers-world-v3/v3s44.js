// © 2026 Isaac Flake. All Rights Reserved.
// v3s44 (3.30.0): smoother common fish (McKay): Creepy Fish, Spiky Fish and Lurker (and the Skeleton Fish that copies
// the Creepy Fish) keep their size, colours and pixel style, but get smooth curved bodies instead of blocky ones and
// 8 swimming frames: a wave runs from the head down the body to the tail, which sways the most.
(function (RW) {
  'use strict';
  const A = RW.art, E = RW.ent;
  if (!A || !A.drawers || !E) return;
  const D = A.drawers, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.ctx = c.getContext('2d'); return c; };
  const N = 8;
  const CFG = {
    small: { w: 26, h: 12, body: '#6d8a9a', dark: '#465f6d', belly: '#a8bcc2', spot: '#dfe8dc', eye: '#ff4a3a', spikes: 0, lure: 0, hands: 1 },
    spiky: { w: 30, h: 14, body: '#5f6f86', dark: '#3e4a60', belly: '#9aa6b8', spot: '#d8d0e8', eye: '#ffd23a', spikes: 1, lure: 0, hands: 1 },
    lurker: { w: 44, h: 18, body: '#3e4b5c', dark: '#262f3c', belly: '#6d7a88', spot: '#a8c0b0', eye: '#ffe36a', spikes: 1, lure: 1, hands: 0 },
  };
  const lighten = (h, k) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.round(v + (255 - v) * k); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; };
  function fishFrame(cfg, f) {
    const oy = cfg.lure ? 6 : 0, W = cfg.w, H = cfg.h, c = mk(W, H + oy + 2), g = c.ctx, mid = oy + H / 2 + 0.5;
    const ph = f / N * Math.PI * 2, px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    // half thickness along the fish (t: 0 tail tip -> 1 snout): a thin spear tail swelling into a round head
    const half = (t) => Math.max(t <= 0.72 ? Math.pow(t / 0.72, 2) * H * 0.3 : 0, t > 0.5 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.7) / 0.29, 2))) * H * 0.42 : 0);
    // the wave: nothing at the head, most at the tail
    const sway = (t) => Math.sin(ph - t * 5.2) * Math.pow(1 - t, 1.5) * H * 0.26;
    const top = [], bot = [];
    for (let x = 0; x < W; x++) {
      const t = (x + 0.5) / W, cy = mid + sway(t), hh = half(t);
      const y0 = Math.round(cy - hh), y1 = Math.round(cy + hh); top[x] = y0; bot[x] = y1;
      for (let y = y0; y <= y1; y++) { const u = (y - y0) / Math.max(1, y1 - y0); px(x, y, u < 0.2 ? lighten(cfg.body, 0.15) : u < 0.55 ? cfg.body : u < 0.62 ? cfg.dark : cfg.belly); }
    }
    // tail fin: a small fan at the tip, flicking with the wave
    const tf = Math.round(Math.sin(ph) * 2);
    for (let k = 0; k < 4; k++) { px(0, Math.round(mid + sway(0)) - 1 - k + tf, cfg.dark); px(0, Math.round(mid + sway(0)) + 1 + k + tf, cfg.dark); if (k < 3) { px(1, Math.round(mid + sway(0.04)) - 1 - k + tf, cfg.body); px(1, Math.round(mid + sway(0.04)) + 1 + k + tf, cfg.body); } }
    const hx = Math.floor(W * 0.74), hy = Math.round(mid + sway(0.74));
    // spots on the head dome
    for (let k = 0; k < 6; k++) { const sx = hx - 3 + ((k * 5) % 8), sy = top[Math.min(W - 1, sx)] + 1 + (k % 2); if (sy < hy) px(sx, sy, cfg.spot); }
    // eye, snout line, gill slits
    px(hx + 3, hy - 2, cfg.eye); px(hx + 4, hy - 2, '#1a1014'); px(hx + 3, hy - 3, lighten(cfg.eye, 0.4));
    for (let x = hx + 5; x < W - 1; x++) px(x, hy + 1, cfg.dark);
    for (let k = 0; k < 2; k++) { const gx = hx - 3 + k * 2; for (let y = hy - 1; y <= hy; y++) px(gx, y, cfg.dark); }
    // back fin, rising and falling a little
    const bf = Math.round(Math.sin(ph + 1) * 0.8);
    for (let k = 0; k < 5; k++) { const x = hx - 6 + k, h = k < 3 ? k + 1 : 5 - k; for (let y = 1; y <= h + bf; y++) px(x, top[x] - y, y === h + bf ? cfg.dark : cfg.body); }
    // spines along the back (spiky ones), riding the wave
    if (cfg.spikes) for (let x = 4; x < hx - 2; x += 3) { px(x, top[x] - 1, cfg.dark); px(x, top[x] - 2, cfg.spot); px(x, bot[x] + 1, cfg.dark); }
    // the little grabbing hands paddle
    if (cfg.hands) { const k = Math.round(Math.sin(ph * 2) * 1), yb = bot[hx - 2] + 1; px(hx - 2, yb, cfg.belly); px(hx - 3 + k, yb + 1, cfg.belly); px(hx - 1 + k, yb + 1, cfg.belly); }
    // the lurker's lure on a curved stalk, bobbing
    if (cfg.lure) { const b = Math.round(Math.sin(ph) * 1); for (let k = 0; k <= 6; k++) { const x = hx + 2 + k, y = Math.round(top[hx + 2] - k * 0.9 + (k * k) * 0.08) + (k > 4 ? b : 0); px(x, y, cfg.dark); } const lx = hx + 9, ly = Math.round(top[hx + 2] - 3.6 + b); px(lx, ly, '#d8ffb0'); px(lx + 1, ly, '#d8ffb0'); px(lx, ly - 1, '#ffffff'); px(lx + 1, ly + 1, '#a8e080'); }
    A.outline(c, '#11161e');
    return c;
  }
  const baseFish = D.fish;
  D.fish = function (o) { const cfg = CFG[o.v || 'small']; if (!cfg) return baseFish.apply(this, arguments); const out = []; for (let f = 0; f < N; f++) out.push(fishFrame(cfg, f)); return out; };
  // drop any cached fish pictures so they're redrawn
  const FISH = ['creepy_fish', 'spiky_fish', 'lurker_fish', 'v3_skelfish'];
  if (A._spCache) FISH.forEach((id) => { delete A._spCache[id]; });
  // 8 frames: swim through them at about 12 a second (the base only ever uses 2)
  const bU = E.updateEnemies;
  if (bU) E.updateEnemies = function (dt) { const r = bU.apply(this, arguments); E.enemies.forEach((e) => { if (FISH.indexOf(e.sp) >= 0 && e.fr == null) { const n = A.species(e.sp).length; e.frame = Math.floor(e.t * (Math.hypot(e.vx || 0, e.vy || 0) > 20 ? 12 : 7)) % n; } }); return r; };
})(window.RW);

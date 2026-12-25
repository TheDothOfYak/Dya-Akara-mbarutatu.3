// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   PUNK RACES — js/pr_punk.js
   A Punk and its Eikar rider, painted and alive: a ribbed pumpkin
   (no eyes, no mouth) shaded pixel by pixel in the light of the
   hour, leafy vines growing from the top round the stem that swing
   and trail with real weight, a body that squashes when it lands
   and stretches when it flies, and a rider who leans, looks, grins
   and whose scarf streams behind.

   Only the look lives here. Where a Punk is and how fast it goes
   comes from js/pr_sim.js.
   ============================================================ */
(function () {
  'use strict';
  const PR = window.PR, FX = window.FX, K = PR.paint;
  const PK = PR.punk = {};
  const TAU = Math.PI * 2, clamp = K.clamp, lerp = K.lerp, ss = K.ss, css = K.css, mix = K.mix, nz = K.nz;
  const R0 = PR.PUNK_R, BIG = 1.46, R = R0 * BIG;       // drawn a little bigger than the simulation's circle
  PK.R = R;
  const Q = 2.2;                                          // how finely the parts are painted
  const RIDER = { me: '#2f62a8', tessa: '#9a3f2a', oddo: '#5d5a2c', sefi: '#24727f', brakk: '#74622c', neka: '#2b6640', lun: '#454380', ama: '#b0702a' };
  const SCARF = { me: '#e8483a', tessa: '#f0c060', oddo: '#d86a3a', sefi: '#f0e8d8', brakk: '#4a8ac0', neka: '#e8b040', lun: '#b0a0f0', ama: '#d84a5a' };

  /* friends online: a coat and scarf picked by who they are */
  const OTHER = [['#5b4a84', '#f0b040'], ['#2f7a68', '#f06a50'], ['#a04a62', '#c8e0a0'], ['#3f5a9a', '#ffe08a'], ['#7a5a2a', '#7ad0d8']];
  const tag = id => { let h = 0; id = String(id); for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % OTHER.length; };

  /* ================= the painted parts, kept by colour and light ================= */
  const store = new Map();
  function keep(key, make) { let v = store.get(key); if (!v) { if (store.size > 160) store.clear(); v = make(); store.set(key, v); } return v; }
  const lk = L => L.key || (L.key = L.time + (L.rain ? 'r' : '') + L.dir + L.li.map(v => v.toFixed(2)).join());

  function body(coat, L) {
    return keep('b' + coat + lk(L), () => {
      const C = PR.COATS[coat] || PR.COATS.orange, s = Math.ceil(R * 2.5 * Q), ribs = 11;
      const rind = K.rgb(C.rind), rib = K.rgb(C.rib), green = K.rgb(C.vine), glow = coat === 'ember' ? [255, 176, 60] : coat === 'night' ? [150, 120, 255] : null;
      const lx = L.dir * 0.56, ly = -0.60, lz = 0.57, seed = coat.length * 0.31 + coat.charCodeAt(0) * 0.017;
      const c = K.pixels(s, s, (px, py, o) => {
        const x = (px - s / 2) / Q / (R * 1.07), y = (py - s / 2) / Q / (R * 0.93);
        const an = Math.atan2(y, x), wob = 1 - 0.022 * Math.abs(Math.cos(an * 4.5 + 0.4)), d2 = (x * x + y * y) / (wob * wob);
        if (d2 >= 1) { o[3] = 0; return; }
        const z = Math.sqrt(1 - d2), phi = Math.atan2(x, 0.56 * y + 0.83 * z), pole = -0.83 * y + 0.56 * z, t = phi / TAU * ribs + 0.5, f = t - Math.floor(t);
        const bulge = Math.sin(f * Math.PI), h = Math.pow(bulge, 0.5), near = ss(0.80, 0.99, pole);
        const tilt = (f - 0.5) * 2, amp = 0.62 * (1 - near * 0.7) * Math.pow(Math.abs(tilt), 1.5) * Math.sign(tilt);
        let nx = x + Math.cos(phi) * amp, ny = y - Math.sin(phi) * 0.56 * amp, nZ = z - Math.sin(phi) * 0.83 * amp;
        const g1 = nz(phi * 0.9 + seed, pole * 0.42), g2 = nz(phi * 2.6 + seed, pole * 1.3); nx += (g2 - 0.5) * 0.16; ny += (g1 - 0.5) * 0.12;
        const nl = Math.hypot(nx, ny, nZ) || 1; nx /= nl; ny /= nl; nZ /= nl;
        let col = mix(rib, rind, clamp(h * 1.25 - 0.18 + (g1 - 0.5) * 0.5, 0, 1));
        if (coat === 'striped') col = mix(col, rib, ss(0.42, 0.5, Math.abs(f - 0.5) + (g2 - 0.5) * 0.14) * 0.9);
        if (coat === 'wild') col = mix(col, [66, 84, 40], ss(0.5, 0.68, g1) * 0.6);
        col = mix(col, mix(green, [40, 44, 20], 0.3), near * 0.55 + ss(0.62, 0.92, pole + (g2 - 0.5) * 0.3) * 0.22);
        if (g2 > 0.74) col = mix(col, [255, 240, 200], 0.16);
        const df = clamp((nx * lx + ny * ly + nZ * lz + 0.28) / 1.28, 0, 1), ao = (0.42 + 0.58 * h) * (0.62 + 0.38 * ss(1.0, 0.1, y)) * (1 - near * 0.35);
        const k = clamp(Math.pow(df, 1.15) * 1.12 * ao + 0.02, 0, 1);
        const out = L.tone(col, k);
        const hx = lx, hy = ly, hz = lz + 1, hl = Math.hypot(hx, hy, hz), sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nZ * hz) / hl), 26) * (L.rain ? 0.62 : 0.4) * ao;
        const rim = Math.pow(1 - z, 2.6) * clamp(x * L.dir * 0.9 - y * 0.55 + 0.2, 0, 1) * (L.moon ? 0.55 : 0.75);
        const under = ss(0.35, 1, y) * (1 - z) * 0.18;                    // a little light coming back up off the grass
        for (let i = 0; i < 3; i++) o[i] = Math.min(255, out[i] + L.sunCol[i] * (sp + rim * 0.55) + [90, 120, 60][i] * under);
        if (glow) { const cr = Math.abs(nz(phi * 1.1 + seed, pole * 0.55 + 0.3) * 2 - 1); const e = ss(0.10, 0.0, cr) * (0.5 + 0.5 * (1 - h)) + ss(0.16, 0, bulge) * 0.4; for (let i = 0; i < 3; i++) o[i] = lerp(o[i], glow[i], clamp(e, 0, 0.95)); }
        o[3] = 255 * clamp((1 - Math.sqrt(d2)) * R * Q * 0.85, 0, 1);
      });
      /* the stem, ridged and curling forward: it is the saddle's pommel too */
      const g = c.getContext('2d'); g.translate(s / 2, s / 2); g.scale(Q, Q);
      const pts = FX.quad(0, -R * 0.74, -R * 0.05, -R * 1.10, R * 0.25, -R * 1.20, 12);
      const dk = L.tone(C.stem, 0.12), md = L.tone(C.stem, 0.6), li = L.tone(mix(C.stem, '#f0e0a0', 0.35), 1);
      g.fillStyle = css(dk); FX.ribbon(g, pts, 13, 6.6); g.fillStyle = css(md); FX.ribbon(g, pts.map(p => [p[0] + L.dir * 0.9, p[1] - 0.5]), 9.6, 5);
      g.fillStyle = css(li, 0.8); FX.ribbon(g, pts.map(p => [p[0] + L.dir * 2.4, p[1] - 0.9]), 2.6, 1.4); g.fillStyle = css(dk, 0.6); FX.ribbon(g, pts.map(p => [p[0] - L.dir * 1.6, p[1]]), 1.2, 0.8);
      const e = pts[12]; g.fillStyle = css(li); g.beginPath(); g.ellipse(e[0], e[1], 1.7, 3.4, 0.12, 0, TAU); g.fill();
      return { c, s: s / Q };
    });
  }

  /* the saddle blanket: woven, with a border and tassels */
  function blanket(hat, L) {
    return keep('k' + hat + lk(L), () => {
      const W = R * 1.7, H = R * 0.95, c = FX.canvas(W * Q, H * Q), g = c.getContext('2d'); g.scale(Q, Q); g.lineCap = 'round';
      const shape = (k) => { g.beginPath(); g.moveTo(W * (0.10 + k), H * 0.20); g.quadraticCurveTo(W * 0.5, -H * 0.10 + k * H, W * (0.90 - k), H * 0.18); g.quadraticCurveTo(W * (0.96 - k), H * 0.46, W * (0.90 - k), H * (0.70 - k)); g.quadraticCurveTo(W * 0.5, H * (0.50 - k), W * (0.10 + k), H * (0.74 - k)); g.quadraticCurveTo(W * (0.03 + k), H * 0.46, W * (0.10 + k), H * 0.20); g.closePath(); };
      const gr = g.createLinearGradient(L.dir > 0 ? 0 : W, 0, L.dir > 0 ? W : 0, H * 0.3); gr.addColorStop(0, css(L.tone(hat, 0.22))); gr.addColorStop(0.6, css(L.tone(hat, 0.72))); gr.addColorStop(1, css(L.tone(mix(hat, '#ffffff', 0.12), 1)));
      shape(0); g.fillStyle = css(L.tone('#1a1008', 0.1), 0.5); g.save(); g.translate(0, 2.4); g.fill(); g.restore(); g.fillStyle = gr; g.fill();
      g.save(); g.clip(); const y2 = L.tone('#f2d58a', 0.86), r2 = L.tone(mix(hat, '#000000', 0.45), 0.4);
      for (let i = 0; i < 26; i++) { g.strokeStyle = css(r2, 0.34); g.lineWidth = 0.7; g.beginPath(); g.moveTo(W * i / 25, 0); g.lineTo(W * i / 25 + 2, H); g.stroke(); }
      for (let i = 0; i < 9; i++) { const x = W * (0.12 + i * 0.095), y = H * 0.36 + Math.sin(i / 8 * Math.PI) * -H * 0.07; g.fillStyle = css(i % 2 ? y2 : r2, 0.9); g.beginPath(); g.moveTo(x - 3.4, y); g.lineTo(x, y - 4); g.lineTo(x + 3.4, y); g.lineTo(x, y + 4); g.fill(); }
      g.restore(); shape(0.03); g.strokeStyle = css(y2, 0.95); g.lineWidth = 1.7; g.stroke();
      for (let i = 0; i < 11; i++) { const t = i / 10, x = lerp(W * 0.10, W * 0.90, t), y = H * 0.72 - Math.sin(t * Math.PI) * H * 0.115; g.strokeStyle = css(i % 2 ? y2 : L.tone(hat, 0.9)); g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 5.5); g.stroke(); }
      return { c, w: W, h: H };
    });
  }

  /* the rider's head: acorn skin, a marking under the eye, and the Aagac. mood 0: calm, 1: glad, 2: worried */
  const HS = 34;     // the picture is 2 HS wide
  function head(hat, L, face) {
    return keep('h' + hat + face + lk(L), () => {
      const c = FX.canvas(HS * 2 * Q, HS * 2 * Q), g = c.getContext('2d'); g.scale(Q, Q); g.translate(HS, HS + 7); g.lineCap = 'round'; g.lineJoin = 'round';
      const D = L.dir, sk = '#b98650', dk = L.tone('#6e4524', 0.12), md = L.tone(sk, 0.62), li = L.tone(mix(sk, '#ffe2b0', 0.4), 1);
      const nut = () => { g.beginPath(); g.moveTo(-12, -4); g.bezierCurveTo(-13.5, 6, -8, 13.4, 1.6, 14.6); g.bezierCurveTo(10, 14, 14.4, 7, 13.2, -4); g.quadraticCurveTo(0, -9, -12, -4); g.closePath(); };
      const gr = g.createRadialGradient(D * 5, -1, 1, 0, 2, 17); gr.addColorStop(0, css(li)); gr.addColorStop(0.5, css(md)); gr.addColorStop(1, css(dk)); nut(); g.fillStyle = gr; g.fill();
      g.save(); g.clip(); /* the grain of an acorn */
      for (let i = 0; i < 15; i++) { const x = -13 + i * 1.9; g.strokeStyle = css(i % 2 ? dk : li, 0.17); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, -6); g.quadraticCurveTo(x * 1.12, 5, x * 0.4 + 1, 15); g.stroke(); }
      g.fillStyle = css(dk, 0.45); g.fillRect(-15, -9, 32, 5.6);                       // the hat's shadow
      g.restore();
      nut(); g.strokeStyle = css(L.sunCol, 0.35); g.lineWidth = 0.9; g.save(); g.beginPath(); g.rect(D > 0 ? 3 : -16, -10, 13, 26); g.clip(); nut(); g.stroke(); g.restore();
      /* eyes, looking ahead */
      const eye = (x, y, s) => { g.fillStyle = css(L.tone('#fff6e4', 1)); g.beginPath(); g.ellipse(x, y, 2.9 * s, face === 2 ? 3.9 * s : 3.5 * s, 0, 0, TAU); g.fill(); g.fillStyle = css(L.tone('#2a1408', 0.5)); g.beginPath(); g.ellipse(x + 0.9 * s, y + 0.2, 1.75 * s, 2.3 * s, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 1.5 * s, y - 0.8, 0.72 * s, 0, TAU); g.fill();
        g.strokeStyle = css(dk, 0.9); g.lineWidth = 1; g.beginPath(); if (face === 2) { g.moveTo(x - 2.6, y - 4.4); g.lineTo(x + 2.6, y - 5.8); } else if (face === 1) { g.moveTo(x - 2.6, y - 4.6); g.quadraticCurveTo(x, y - 6.2, x + 2.8, y - 4.6); } else { g.moveTo(x - 2.8, y - 3.6); g.quadraticCurveTo(x, y - 4.6, x + 2.8, y - 3.4); } g.stroke(); };
      eye(2.6, 1.2, 1); eye(10.0, 1.0, 0.82);
      g.strokeStyle = css(L.tone('#4a2410', 0.3)); g.lineWidth = 1.15; g.beginPath(); g.moveTo(0.2, 6.2); g.quadraticCurveTo(2.6, 7.6, 5.2, 6.1); g.moveTo(1.6, 8.2); g.lineTo(3.8, 8.1); g.stroke();   // the marking beneath the eye
      if (face === 1) { g.fillStyle = css(L.tone('#5a1e14', 0.4)); g.beginPath(); g.moveTo(5.4, 9.2); g.quadraticCurveTo(9, 10.2, 11.4, 7.8); g.quadraticCurveTo(10.4, 12.6, 7.6, 12.4); g.quadraticCurveTo(5.8, 12, 5.4, 9.2); g.fill(); g.fillStyle = css(L.tone('#fff4e0', 1)); g.fillRect(6.6, 9.4, 3.8, 1.1); }
      else if (face === 2) { g.fillStyle = css(L.tone('#5a1e14', 0.4)); g.beginPath(); g.ellipse(8, 10.3, 1.9, 2.5, 0, 0, TAU); g.fill(); }
      else { g.strokeStyle = css(L.tone('#5a2a18', 0.3)); g.lineWidth = 1.2; g.beginPath(); g.moveTo(6, 10.2); g.quadraticCurveTo(8.6, 11, 10.6, 9.2); g.stroke(); }
      /* the Aagac: rows of overlapping scales under a stalk */
      const cap = () => { g.beginPath(); g.moveTo(-16.4, -2.6); g.bezierCurveTo(-17, -14, -8, -20.6, 0.4, -20.8); g.bezierCurveTo(9.4, -20.6, 17.6, -13.6, 17, -2.8); g.quadraticCurveTo(0, -7.4, -16.4, -2.6); g.closePath(); };
      g.strokeStyle = css(L.tone('#3c2814', 0.3)); g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, -19); g.quadraticCurveTo(0, -24, -3.4, -26.6); g.stroke(); g.strokeStyle = css(L.tone('#8a6a3e', 0.9)); g.lineWidth = 1.2; g.beginPath(); g.moveTo(D * 0.7, -19.5); g.quadraticCurveTo(D * 0.7, -24, -3.2 + D * 0.4, -26.4); g.stroke();
      const cg = g.createRadialGradient(D * 7, -15, 1, 0, -9, 21); cg.addColorStop(0, css(L.tone(mix(hat, '#ffffff', 0.24), 1))); cg.addColorStop(0.5, css(L.tone(hat, 0.62))); cg.addColorStop(1, css(L.tone(mix(hat, '#000000', 0.35), 0.1)));
      cap(); g.fillStyle = cg; g.fill(); g.save(); g.clip();
      for (let row = 0; row < 6; row++) { const y = -18.4 + row * 3.1, n = 5 + row * 1.6, w = 5.5 + row * 2.6; for (let i = -1; i <= n; i++) { const x = lerp(-w, w, (i + (row % 2 ? 0.5 : 0)) / (n - 0.5)) * 1.05; const kk = clamp(0.5 + x / 17 * D * 0.5 - row * 0.02, 0, 1); g.fillStyle = css(L.tone(mix(hat, kk > 0.5 ? '#ffffff' : '#000000', Math.abs(kk - 0.5) * 0.34), kk), 0.85); g.strokeStyle = css(L.tone(mix(hat, '#000000', 0.62), 0.1), 0.75); g.lineWidth = 0.65; g.beginPath(); g.moveTo(x - 2.5, y); g.quadraticCurveTo(x - 2.3, y + 4, x, y + 5); g.quadraticCurveTo(x + 2.3, y + 4, x + 2.5, y); g.closePath(); g.fill(); g.stroke(); } }
      g.restore(); g.strokeStyle = css(L.tone(mix(hat, '#000000', 0.5), 0.1)); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-16.2, -2.8); g.quadraticCurveTo(0, -7.6, 16.8, -3); g.stroke();
      g.strokeStyle = css(L.sunCol, L.moon ? 0.35 : 0.5); g.lineWidth = 1.1; g.beginPath(); if (D > 0) { g.moveTo(5, -20); g.quadraticCurveTo(15, -16.6, 16.6, -5); } else { g.moveTo(-4, -20); g.quadraticCurveTo(-15, -16.6, -16, -5); } g.stroke();
      return c;
    });
  }
  function torso(col, L) {
    return keep('t' + col + lk(L), () => {
      const c = FX.canvas(30 * Q, 32 * Q), g = c.getContext('2d'); g.scale(Q, Q); g.translate(15, 3);
      const gr = g.createLinearGradient(-9 * L.dir, 0, 9 * L.dir, 0); gr.addColorStop(0, css(L.tone(col, 0.1))); gr.addColorStop(0.55, css(L.tone(col, 0.6))); gr.addColorStop(1, css(L.tone(mix(col, '#ffffff', 0.18), 1)));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-5, 0); g.bezierCurveTo(-10, 5, -10.6, 14, -9, 24); g.quadraticCurveTo(0, 28, 9.4, 24); g.bezierCurveTo(10, 14, 9, 5, 5, 0); g.closePath(); g.fill();
      g.strokeStyle = css(L.tone(mix(col, '#000000', 0.5), 0.2), 0.6); g.lineWidth = 0.8; g.beginPath(); g.moveTo(3, 2); g.quadraticCurveTo(5, 12, 3.6, 24); g.moveTo(-4, 6); g.quadraticCurveTo(-6, 14, -4.5, 23); g.stroke();
      g.fillStyle = css(L.tone('#4a2c14', 0.45)); g.beginPath(); g.moveTo(-9.8, 15); g.quadraticCurveTo(0, 18.6, 9.8, 15); g.lineTo(9.7, 18.6); g.quadraticCurveTo(0, 22, -9.6, 18.6); g.fill(); g.fillStyle = css(L.tone('#f0c860', 1)); g.fillRect(2.6, 16.6, 3.8, 3.8);
      return c;
    });
  }
  function leafSprite(col, L, lit) {
    return keep('l' + col + lit + lk(L), () => {
      const c = FX.canvas(18 * Q, 10 * Q), g = c.getContext('2d'); g.scale(Q, Q);
      const a = L.tone(col, lit ? 0.95 : 0.4), b = L.tone(mix(col, '#000000', 0.3), lit ? 0.4 : 0.1);
      g.fillStyle = css(b); g.beginPath(); g.moveTo(0.5, 5); g.quadraticCurveTo(8, -1.4, 17.5, 5); g.quadraticCurveTo(8, 11.4, 0.5, 5); g.fill(); g.fillStyle = css(a); g.beginPath(); g.moveTo(0.5, 5); g.quadraticCurveTo(8, -1, 17.5, 5); g.quadraticCurveTo(8, 5.6, 0.5, 5); g.fill();
      g.strokeStyle = css(mix(a, '#ffffff', 0.35), 0.8); g.lineWidth = 0.6; g.beginPath(); g.moveTo(1, 5); g.lineTo(16, 5); g.stroke();
      return c;
    });
  }
  function nameTag(name, col) {
    return keep('n' + name + col, () => {
      const t = FX.canvas(4, 4).getContext('2d'), font = '700 26px system-ui, -apple-system, Segoe UI, sans-serif'; t.font = font; const w = t.measureText(name).width + 34, c = FX.canvas(w, 36), g = c.getContext('2d');
      g.font = font; g.textBaseline = 'middle'; g.fillStyle = 'rgba(12,14,16,.42)'; g.beginPath(); g.moveTo(18, 0); g.arc(w - 18, 18, 18, -Math.PI / 2, Math.PI / 2); g.arc(18, 18, 18, Math.PI / 2, Math.PI * 1.5); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(17, 18, 6, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.94)'; g.fillText(name, 28, 19); return c;
    });
  }

  /* ================= what lags behind: springs and ropes ================= */
  const VIS = PK.VIS = {};
  PK.clear = () => { Object.keys(VIS).forEach(k => delete VIS[k]); };
  const LEGS = [ // where each vine leaves the stem, how long it is, and whether it hangs in front
    { x: -0.10, l: 1.9, s: -1, f: 0 }, { x: 0.10, l: 1.85, s: 1, f: 0 }, { x: -0.14, l: 2.05, s: -1, f: 0 }, { x: 0.15, l: 2.0, s: 1, f: 0 },
    { x: -0.16, l: 2.15, s: -1, f: 0 }, { x: 0.18, l: 2.1, s: 1, f: 0 }, { x: -0.24, l: 2.0, s: -1, f: 1 }, { x: 0.26, l: 1.95, s: 1, f: 1 },
  ];
  const SEG = 7;
  function fresh(u) {
    const v = { x: u.x, y: u.y, rot: 0, rotV: 0, sq: 0, sqV: 0, ry: 0, ryV: 0, headA: 0, legs: [], scarf: [], gait: 0, since: 9, freeT: 9, trail: [], glad: 0, arm: 0, mode: u.mode, t: 0 };
    LEGS.forEach(l => { const pts = []; for (let i = 0; i <= SEG; i++) { const y = u.y - R + i * l.l * R / SEG, x = u.x + l.s * Math.sin(i / SEG * 2.4) * R * 1.05; pts.push([x, y, x, y]); } v.legs.push(pts); });
    for (let i = 0; i < 8; i++) { const x = u.x - i * 5, y = u.y - R * 1.6 + i * 2; v.scarf.push([x, y, x, y]); }
    return v;
  }
  /* something just happened to this Punk: kick the springs */
  PK.kick = function (u, ev) {
    const v = VIS[u.id]; if (!v) return;
    switch (ev.t) {
      case 'land': { const h = clamp(Math.abs(v.vyWas || 300) / 900, 0.15, 1); v.sqV -= 5.2 * h; v.ryV += 150 * h; break; }
      case 'thud': v.sqV -= 7.5; v.ryV += 220; v.glad = -0.7; break;
      case 'botch': v.sqV -= 6; v.rotV += 9; v.glad = -1; break;
      case 'jump': v.sqV += 4.4; v.ryV -= 90; break;
      case 'vine': v.since = 0; v.sqV += 2.4; v.ryV -= 70; break;
      case 'clean': v.glad = 0.8; v.sqV += 4.6; v.arm = 1; break;
      case 'trick': v.glad = 1; v.sqV -= 2.2; v.arm = 1; break;
      case 'boost': v.sqV += 6.5; v.glad = 0.9; v.ryV += 60; break;
      case 'bump': v.sqV -= 3.4; v.rotV += (Math.random() - 0.5) * 6; break;
      case 'splash': v.sqV -= 4; v.glad = -0.6; break;
      case 'snap': v.glad = -1; v.sqV += 2; break;
      case 'fall': v.glad = -1; break;
      case 'finish': v.glad = 3; v.arm = 3; break;
    }
  };
  function rope(pts, x0, y0, len, dt, g, drag, wind, E, pull) {
    const seg = len / (pts.length - 1), k = Math.max(0, 1 - drag * dt);
    pts[0][0] = pts[0][2] = x0; pts[0][1] = pts[0][3] = y0;
    for (let i = 1; i < pts.length; i++) { const p = pts[i], vx = (p[0] - p[2]) * k + wind * dt * dt, vy = (p[1] - p[3]) * k + g * dt * dt; p[2] = p[0]; p[3] = p[1]; p[0] += vx; p[1] += vy; }
    if (pull) { const p = pts[pts.length - 1]; p[0] += (pull[0] - p[0]) * pull[2]; p[1] += (pull[1] - p[1]) * pull[2]; }
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, e = (d - seg) / d;
        if (i === 1) { b[0] -= dx * e; b[1] -= dy * e; } else { a[0] += dx * e * 0.5; a[1] += dy * e * 0.5; b[0] -= dx * e * 0.5; b[1] -= dy * e * 0.5; }
      }
      if (E) for (let i = 1; i < pts.length; i++) { const p = pts[i], dx = (p[0] - E[0]) / E[2], dy = (p[1] - E[1]) / E[3], d = dx * dx + dy * dy; if (d < 1 && d > 0.0001) { const s = 1 / Math.sqrt(d); p[0] = E[0] + dx * s * E[2]; p[1] = E[1] + dy * s * E[3]; } if (E[4] != null && p[1] > E[4]) p[1] = E[4]; }
    }
  }
  /* move everything that lags along by dt seconds */
  PK.step = function (u, dt, now, ground, still) {
    let v = VIS[u.id]; if (!v || Math.hypot(v.x - u.x, v.y - u.y) > 380) v = VIS[u.id] = fresh(u);
    v.x = u.x; v.y = u.y; v.t += dt; v.since += dt; v.freeT += dt; v.arm = Math.max(0, v.arm - dt); v.glad += (0 - v.glad) * Math.min(1, dt * 1.1);
    if (u.anchor) { v.ax = u.anchor.x; v.ay = u.anchor.y; v.hung = true; } else if (v.hung) { v.hung = false; v.freeT = 0; }
    if (u.vy) v.vyWas = u.vy;
    const sp = Math.hypot(u.vx, u.vy), run = u.mode === 'ground' && !u.climb, swing = u.mode === 'swing';
    const bar = v.bar = run ? clamp(sp / 330, 0, 1.6) : 0; v.gait += dt * (run ? 5 + sp * 0.024 : 3);
    /* which way it leans */
    let rt = run ? clamp(u.vx / 2600, 0, 0.2) + Math.sin(v.gait * 2 + 0.6) * 0.06 * bar : swing && u.anchor ? Math.atan2(u.x - u.anchor.x, Math.max(20, u.y - u.anchor.y)) * -0.46 : u.mode === 'swim' ? Math.sin(now * 3) * 0.1 : clamp(u.vy / 1500, -0.42, 0.5);
    if (u.stumble > 0) rt += Math.sin(now * 22) * 0.16;
    const n = Math.max(1, Math.min(6, Math.ceil(dt / 0.0085))), h = dt / n;
    const top = R * 0.86;
    for (let s = 0; s < n; s++) {
      v.rotV += ((rt - v.rot) * 210 - v.rotV * 19) * h; v.rot += v.rotV * h;
      const st = swing || u.mode === 'air' ? clamp((sp - 260) / 3600, 0, 0.17) + (u.boostT > 0 ? 0.1 : 0) : 0;
      v.sqV += ((st - v.sq) * 430 - v.sqV * 15) * h; v.sq = clamp(v.sq + v.sqV * h, -0.34, 0.32);
      v.ryV += (-v.ry * 520 - v.ryV * 20) * h; v.ry = clamp(v.ry + v.ryV * h, -9, 7);
      const rot = v.rot + (u.flipA || 0), bob = run ? Math.abs(Math.sin(v.gait)) * 6 * Math.min(1, bar) : 0, cx = u.x, cy = u.y - (BIG - 1) * R0 - bob;
      const tx = cx + Math.sin(rot) * top, ty = cy - Math.cos(rot) * top, cr = Math.cos(rot), sr = Math.sin(rot);
      const E = [cx, cy, R * 1.06, R * 0.95, ground != null && u.mode !== 'swim' ? ground - 1 : null];
      LEGS.forEach((l, k) => {
        let pull = null;
        if (run) { const ph = v.gait + k * TAU / 8 * 3, sw = Math.sin(ph) * R * (0.45 + 0.65 * Math.min(1, bar)), lift = Math.max(0, Math.cos(ph)) * R * 0.5 * Math.min(1, bar); pull = [cx + l.s * R * (l.f ? 1.25 : 0.46 + (k % 3) * 0.24) + sw * (bar > 0.1 ? 1 : 0), (ground != null ? ground : u.y + R0) - 1 - lift, 0.30]; }
        else if (u.mode === 'swim') pull = [cx + l.s * R * 1.1 + Math.sin(now * 9 + k) * R * 0.5, cy + R * 0.8 + Math.cos(now * 9 + k) * 6, 0.12];
        else if (u.flipA) pull = [cx + l.s * R * 0.8 * cr, cy + R * 0.9, 0.10];
        rope(v.legs[k], tx + l.x * R * cr, ty + l.x * R * sr + 2, l.l * R * (run ? 1.02 : 1), h, 1150, 5.2, still ? Math.sin(now * 1.1 + k) * 30 : -30, l.f ? [cx, cy, R * 0.92, R * 0.8, E[4]] : E, pull);
      });
      const nxk = cx + Math.cos(rot) * (-R * 0.22) + Math.sin(rot) * (R * 1.62), nyk = cy + Math.sin(rot) * (-R * 0.22) - Math.cos(rot) * (R * 1.62) + v.ry;
      rope(v.scarf, nxk, nyk, 46, h, 420, 6.5, -260 + Math.sin(now * 7 + v.scarf[3][0] * 0.02) * 360, null, null);
      v.scarf[7][3] += Math.sin(now * 11) * 0.12;
    }
    /* a ribbon of light left by speed */
    v.trail.push([u.x, u.y - 8, u.boostT > 0 ? 1 : clamp((sp - 620) / 500, 0, 0.55)]); if (v.trail.length > 26) v.trail.shift();
    return v;
  };

  /* ================= drawing one ================= */
  function vineTones(coat, L) { const C = PR.COATS[coat] || PR.COATS.orange; return keep('v' + coat + lk(L), () => ({ dk: css(L.tone(C.vine, 0.08)), md: css(L.tone(C.vine, 0.55)), li: css(L.tone(mix(C.vine, '#d8f090', 0.42), 1)), col: C.vine })); }
  function drawVine(ctx, pts, w0, w1, T, L, n0, lit) {
    ctx.fillStyle = T.dk; FX.ribbon(ctx, pts, w0 + 1.6, w1 + 1); ctx.fillStyle = T.md; FX.ribbon(ctx, pts, w0, w1);
    ctx.fillStyle = T.li; ctx.globalAlpha *= 0.62; FX.ribbon(ctx, pts.map(p => [p[0] + L.dir * w0 * 0.2, p[1] - w0 * 0.16]), w0 * 0.3, w1 * 0.3); ctx.globalAlpha /= 0.62;
    const a = leafSprite(T.col, L, 1), b = leafSprite(T.col, L, 0);
    for (let i = n0; i < pts.length - 1; i += 2) { const p = pts[i], q = pts[i + 1], an = Math.atan2(q[1] - p[1], q[0] - p[0]), sd = i % 4 < 2 ? 1 : -1, s = 0.62 + (i % 3) * 0.1; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(an + sd * 0.85); ctx.drawImage(sd * L.dir > 0 ? a : b, 0, -5 * s, 18 * s, 10 * s); ctx.restore(); }
  }
  function smooth(pts) { const o = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 2; k++) { const t = k / 2, t2 = t * t, t3 = t2 * t; o.push([0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3), 0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)]); } } o.push(pts[pts.length - 1]); return o; }
  function leg(ctx, pts, T, L, far) {
    const p = smooth(pts); drawVine(ctx, p, far ? 5.6 : 6.4, 2, T, L, 3);
    const e = p[p.length - 1], q = p[p.length - 3], s = e[0] > q[0] ? 1 : -1; ctx.strokeStyle = T.md; ctx.lineWidth = 1.9; ctx.beginPath(); ctx.arc(e[0] + s * 2.6, e[1] - 2.6, 3, Math.PI * 0.5, Math.PI * 0.5 - s * TAU * 0.74, s > 0); ctx.stroke();
  }

  PK.draw = function (ctx, gl, u, view, focus, ghost) {
    const L = view.LP || view.L, now = view.now, v = VIS[u.id] || PK.step(u, 0.016, now, u.y + R0), T = vineTones(u.coat, L), hat = u.hat || '#6a5a2a';
    const run = u.mode === 'ground', swing = u.mode === 'swing', sp = Math.hypot(u.vx || 0, u.vy || 0);
    const bob = run ? Math.abs(Math.sin(v.gait)) * 6 * Math.min(1, v.bar || 0) : 0, cx = u.x, cy = u.y - (BIG - 1) * R0 - bob, rot = v.rot + (u.flipA || 0);
    const topX = cx + Math.sin(rot) * R * 0.92, topY = cy - Math.cos(rot) * R * 0.92;

    if (!ghost) {
      /* the shadow on the ground below */
      const gy = view.groundAt(u.x);
      if (gy != null && u.mode !== 'swim') { const h = Math.max(0, gy - (u.y + R0)), k = clamp(1 - h / 460, 0.12, 1), w = R * (1.5 + h / 420); ctx.globalAlpha = 0.5 * k; ctx.drawImage(view.shadow, cx - w, gy - 6 - 3 * k, w * 2, 16); ctx.globalAlpha = 1; }
      /* the ribbon of light behind a fast one */
      const tr = v.trail, last = tr[tr.length - 1];
      if (tr.length > 5 && last && (last[2] > 0.02 || tr[8] && tr[8][2] > 0.02)) {
        const hot = u.boostT > 0 || tr.some(p => p[2] === 1), col = hot ? [255, 206, 96] : mix(L.sunCol, '#ffffff', 0.4);
        for (let i = 2; i < tr.length; i += 1) { const a = tr[i - 1], b = tr[i], k = i / tr.length, al = Math.min(a[2], b[2]) * k * k * ss(1, 0.72, k); if (al < 0.02 || Math.abs(a[0] - b[0]) > 90) continue; gl.lineCap = 'butt'; gl.strokeStyle = css(col, al * 0.42); gl.lineWidth = R * 0.9 * k; gl.beginPath(); gl.moveTo(a[0], a[1]); gl.lineTo(b[0], b[1]); gl.stroke(); ctx.lineCap = 'butt'; for (const o of [-0.62, 0, 0.62]) { ctx.strokeStyle = css(mix(col, '#ffffff', 0.55), al * (o ? 0.34 : 0.5)); ctx.lineWidth = R * (o ? 0.10 : 0.2) * k; ctx.beginPath(); ctx.moveTo(a[0], a[1] + o * R * k); ctx.lineTo(b[0], b[1] + o * R * k); ctx.stroke(); } }
      }
    }
    ctx.lineCap = 'round';
    /* the vines at the back */
    for (let k = 0; k < 6; k++) leg(ctx, v.legs[k], T, L, true);

    /* the vine it swings on: it shoots out, wraps, hums, and whips home again when let go */
    if (swing && u.anchor || (v.freeT < 0.24 && v.ax != null)) {
      const ax = swing ? u.anchor.x : v.ax, ay = swing ? u.anchor.y : v.ay, out = swing ? Math.min(1, v.since / 0.075) : 1 - Math.pow(v.freeT / 0.24, 0.7);
      const ex = lerp(topX, ax, out), ey = lerp(topY, ay, out), dx = ex - topX, dy = ey - topY, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      const amp = swing ? 13 * Math.exp(-v.since * 5.5) : 26 * (1 - out) + 8, wn = swing ? 2.5 : 1.6, pts = []; const sag = swing ? Math.max(0, (u.len || d) - d) * 0.4 : 0;
      for (let i = 0; i <= 18; i++) { const t = i / 18, w = Math.sin(t * Math.PI * wn - now * 46) * amp * Math.sin(t * Math.PI); pts.push([topX + dx * t + nx * w, topY + dy * t + ny * w + Math.sin(t * Math.PI) * sag]); }
      drawVine(ctx, pts, 8, swing ? 4.6 : 3, T, L, 3);
      if (swing && out >= 1) { ctx.strokeStyle = T.dk; ctx.lineWidth = 5; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(ax - 5 + k * 5, ay, 3.4, 8, 0.28, 0, TAU); ctx.stroke(); } ctx.strokeStyle = T.md; ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(ax - 5 + k * 5, ay, 3.4, 8, 0.28, 0, TAU); ctx.stroke(); } }
    }

    /* the body, stretched along the way it is going */
    const va = sp > 60 ? Math.atan2(u.vy, u.vx) : 0, air = !run && u.mode !== 'swim', s = v.sq + (run ? Math.cos(v.gait * 2) * 0.022 * Math.min(1, v.bar || 0) : Math.sin(now * 2.4 + cx * 0.001) * 0.008);
    ctx.save(); ctx.translate(cx, cy);
    if (air) { ctx.rotate(va); ctx.scale(1 + s, 1 - s * 0.72); ctx.rotate(-va); } else { ctx.translate(0, -s * R * 0.9); ctx.scale(1 - s * 0.8, 1 + s); }
    ctx.rotate(rot);
    const B = body(u.coat, L); ctx.drawImage(B.c, -B.s / 2, -B.s / 2, B.s, B.s);
    const bl = blanket(hat, L); ctx.drawImage(bl.c, -R * 1.12, -R * 1.02, bl.w, bl.h);
    ctx.restore();
    if ((u.coat === 'ember' || u.coat === 'night') && !ghost) FX.orb(gl, cx, cy, R * 1.5, u.coat === 'ember' ? '#ff8a30' : '#7a58ff', 0.20 + 0.08 * Math.sin(now * 4));

    /* by night a little lantern swings from the back of the saddle */
    if (L.moon && !ghost && view.S) { const lx = cx - Math.cos(rot) * R * 0.95 + Math.sin(rot) * R * 0.5, ly = cy - Math.sin(rot) * R * 0.95 - Math.cos(rot) * R * 0.5; ctx.save(); ctx.translate(lx, ly); ctx.rotate(clamp((u.vx || 0) / 1500, -0.7, 0.9) + Math.sin(now * 5) * 0.08); ctx.drawImage(view.S.lantern, -8, 0, 16, 24); ctx.restore(); FX.orb(gl, lx, ly + 14, 64, '#ffb050', focus ? 0.62 : 0.4); }

    /* the rider */
    const lean = clamp((u.vx || 0) / 1900, -0.2, 0.42) + (swing ? 0.1 : 0) - (u.boostT > 0 ? -0.22 : 0) + clamp(v.rotV * -0.02, -0.12, 0.12), who = u.look || u.id, col = RIDER[who] || OTHER[tag(who)][0], sc = SCARF[who] || OTHER[tag(who)][1];
    const seat = () => { ctx.save(); ctx.translate(cx, cy + v.ry * 0.55 + (s < 0 ? -s * R * 0.7 : -s * R * 0.4)); ctx.rotate(rot); ctx.translate(-R * 0.30, -R * 0.93); ctx.rotate(lean); };
    /* the scarf goes behind them */
    const sp2 = smooth(v.scarf.map(p => [p[0], p[1]])); ctx.fillStyle = css(L.tone(sc, 0.16)); FX.ribbon(ctx, sp2.map(p => [p[0], p[1] + 1.6]), 8.4, 6.4); ctx.fillStyle = css(L.tone(sc, 0.86)); FX.ribbon(ctx, sp2, 7.4, 5.4); ctx.fillStyle = css(L.tone(mix(sc, '#ffffff', 0.4), 1), 0.7); FX.ribbon(ctx, sp2.map(p => [p[0], p[1] - 2]), 1.8, 1.2);
    seat();
    const wave = v.arm > 0 ? Math.min(1, v.arm * 3) : 0, skin = css(L.tone('#a87644', 0.62)), skinD = css(L.tone('#6e4524', 0.1)), slv = css(L.tone(col, 0.5)), slvD = css(L.tone(mix(col, '#000000', 0.3), 0.1));
    const bone = (pts, w, a) => { ctx.strokeStyle = a; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
    /* the far arm: up in the air when things go well */
    { const ay = wave ? -34 - Math.sin(now * 16) * 3 : -17, ax = wave ? -13 : 13; bone([[-1, -20], [ax * 0.7, lerp(-14, -30, wave)], [ax, ay]], 5.6, slvD); ctx.fillStyle = skinD; ctx.beginPath(); ctx.arc(ax, ay, 3.1, 0, TAU); ctx.fill(); }
    const tz = torso(col, L); ctx.drawImage(tz, -15, -27, 30, 32);
    /* the near leg, over the blanket */
    bone([[-1, -2], [9, 4], [7, 15]], 7.4, slvD); bone([[-1, -2.6], [9, 3.2], [7, 14]], 5.4, css(L.tone(mix(col, '#3a2a1a', 0.45), 0.55))); ctx.fillStyle = css(L.tone('#4a2c14', 0.4)); ctx.beginPath(); ctx.ellipse(9.6, 16.4, 5.8, 3.2, 0.16, 0, TAU); ctx.fill(); ctx.fillStyle = css(L.tone('#8a5a30', 0.9)); ctx.beginPath(); ctx.ellipse(10, 15.2, 4, 1.3, 0.16, 0, TAU); ctx.fill();
    /* the head, with a will of its own */
    const face = v.glad > 0.12 || (u.boostT > 0) ? 1 : v.glad < -0.12 || u.vy > 900 ? 2 : 0;
    ctx.save(); ctx.translate(1.5, -26 - v.ry * 0.25); ctx.rotate(-rot * 0.42 * (u.flipA ? 0 : 1) - lean * 0.5 + Math.sin(now * 1.7 + cx * 0.002) * 0.035); ctx.drawImage(head(hat, L, face), -HS, -HS - 14, HS * 2, HS * 2); ctx.restore();
    /* the near arm holds the stem */
    bone([[2, -19], [12, -11], [R * 0.44, -R * 0.24]], 6.6, slvD); bone([[2, -19.6], [12, -11.6], [R * 0.44 - 2, -R * 0.24 - 0.6]], 4.8, slv); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(R * 0.47, -R * 0.25, 3.4, 0, TAU); ctx.fill();
    ctx.restore();
    /* the vines in front */
    for (let k = 6; k < 8; k++) leg(ctx, v.legs[k], T, L, false);

    if (!ghost && u.draft) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (let k = 0; k < 5; k++) { const yy = cy - R * 1.1 + k * R * 0.55, ph = (now * 3.4 + k * 0.37) % 1; ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.7; ctx.beginPath(); ctx.moveTo(cx + R * (2.2 - ph * 4.4), yy); ctx.quadraticCurveTo(cx + R * (1.8 - ph * 4.4), yy - 3, cx + R * (1.1 - ph * 4.4), yy); ctx.stroke(); } ctx.globalAlpha = 1; }
    if (!focus && u.rider && !ghost && view.names) { const c = nameTag(u.rider, (PR.COATS[u.coat] || PR.COATS.orange).rind), h = 17, w = c.width / c.height * h; ctx.globalAlpha = 0.9; ctx.drawImage(c, cx - w / 2, cy - R * 2.95 - h, w, h); ctx.globalAlpha = 1; }
  };
  PK.head = head; PK.body = body;
})();

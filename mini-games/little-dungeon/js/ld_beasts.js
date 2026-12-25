// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   LITTLE DUNGEON — js/ld_beasts.js
   Every Guardian and creature of the dungeon, modelled with
   ld_sculpt.js. They all stand on y = 0 and look to the right;
   the stage mirrors the ones who face left.

     LD.beasts.get(species, { side, L, key, guardian, heads })  -> figure
     LD.beasts.draw(ctx, figure, t, pose)
   pose: { wind 0..1 drawing back, hit 0..1 the blow, hurt 0..1,
           cast 0..1, tint }
   The kinds are the ones already in js/data/species.js.
   ============================================================ */
(function () {
  'use strict';
  const FX = window.FX, K = window.PR.paint, LD = window.LD, SC = LD.sculpt, BE = LD.beasts = {};
  const { E, T, curve, vine, vineRamp, teeth, quill, eye, leafAt } = SC, { clamp, lerp, ss, nz, mix, mul, css, hash } = K;
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const KINDS = {};
  const line = (g, pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  const under = (y0, y1) => (x, y) => ss(y0, y1, y);

  /* ================= the Eikar ================= */
  const HEROES = {
    tanoc: { nut: '#b0622c', nut2: '#7a3c1a', cap: '#5a3520', cloth: '#5d7a35', trim: '#d9b45a', cape: '#40582a', weapon: 'sword', build: 1.08, brow: -0.24, mark: 'stripe' },
    kiet: { nut: '#e2c48c', nut2: '#b98f55', cap: '#8a6438', cloth: '#dfe6f2', trim: '#6fa4d8', cape: '#8fb8e0', weapon: 'bow', build: 0.95, brow: 0.12, mark: 'blaze' },
    buhkon: { nut: '#c9a03c', nut2: '#8c6420', cap: '#6b4a22', cloth: '#a8401e', trim: '#ffbf5a', cape: '#6e2414', weapon: 'flask', build: 1.02, brow: 0.05, mark: 'spots', beard: 1 },
    phorus: { nut: '#a04a34', nut2: '#6c2a20', cap: '#4c2f2a', cloth: '#1f6a8c', trim: '#8fe0e8', cape: '#164a68', weapon: 'spear', build: 1.1, brow: -0.12, mark: 'socks' },
    plain: { nut: '#c8965a', nut2: '#8e5f30', cap: '#6d4a2e', cloth: '#7c6a44', trim: '#d9c080', cape: '#5c4c30', weapon: 'spear', build: 0.95, brow: -0.1 },
  };
  function eikar(o) {
    const H = HEROES[o.guardian] || HEROES.plain, B = H.build;
    const cloth = { c: H.cloth, c2: mix(H.cloth, '#000000', 0.35), tex: 'cloth', pat: under(-52, -30) }, trim = { c: H.trim, tex: 'none', gloss: 0.7, sharp: 18 };
    const nut = { c: H.nut, c2: H.nut2, tex: 'nut', gloss: 0.34, sharp: 20, pat: (x, y) => { let k = ss(-70, -40, y) * 0.5; if (H.mark === 'spots') { const d = Math.hypot(((x + 60) % 17) - 8, ((y + 200) % 15) - 7); k += d < 3.4 && y < -88 && x < 6 ? 0.8 : 0; } if (H.mark === 'stripe') k += ss(6, 2, Math.abs(x + 22 + (y + 90) * 0.25)) * 0.8; if (H.mark === 'blaze') k -= ss(9, 4, Math.hypot((x - 26) * 0.6, y + 98)) * 0.9; return k; } };
    const leg = (x, z) => [T([[x, -34, 9.5], [x + 1, -14, 8]], { m: 0, z }), E(x + 4, -6, 13, 8, { m: 1, z: z + 3, d: 9 })], boots = [cloth, { c: '#4a2f1c', c2: '#2c1a10', tex: 'skin', gloss: 0.3, pat: under(-8, 0) }];
    const hand = { c: H.nut, c2: H.nut2, tex: 'nut', gloss: 0.25 };
    const parts = [
      { id: 'cape', live: 'cape' },
      { id: 'armB', b: [T([[-20, -72, 8], [-31, -58, 7.5], [-27, -46, 7]], { m: 0 }), E(-26, -42, 8.5, 8, { m: 1, z: 2 })], m: [cloth, hand], piv: [-20, -72], k: 4 },
      { id: 'legB', b: leg(-13, -6), m: boots, piv: [-13, -36], k: 3 }, { id: 'legF', b: leg(13, 0), m: boots, piv: [13, -36], k: 3 },
      { id: 'body', b: [E(0, -84, 36, 41, { d: 34 }), E(0, -54, 34, 25, { d: 34, m: 1, z: 1, k: 2 }), T([[-36, -61, 3.6, 14], [-18, -57, 3.8, 32], [2, -55.5, 4, 37], [22, -57.5, 3.8, 30], [36, -61, 3.4, 12]], { m: 2, k: 2 }), E(4, -55, 7, 6.5, { m: 2, z: 36, d: 4, k: 1 }), T([[-26, -108, 3, 14], [-6, -84, 3.6, 30], [16, -62, 3.6, 32]], { m: 3, k: 2 })], m: [nut, cloth, trim, { c: '#5a3a22', c2: '#3a2414', tex: 'wood', gloss: 0.2 }], k: 5, piv: [0, -34], after: (g, L) => face(g, L, H) },
      { id: 'cap', on: 'body', b: [E(0, -112, 43, 19, { d: 38, m: 0 }), E(0, -122, 36, 24, { d: 34, m: 0, k: 12 }), T([[-3, -142, 4.6, 8], [-7, -153, 3.6, 8], [-3, -161, 3.2, 8]], { m: 1, k: 6 }), T([[-42, -107, 4.4, 6], [-22, -101, 4.8, 27], [4, -99, 5, 35], [28, -101.5, 4.8, 24], [43, -107, 4.2, 5]], { m: 1, k: 3 })], m: [{ c: H.cap, c2: mix(H.cap, '#1a0e08', 0.45), tex: 'cap', s: 11, gloss: 0.16, pat: under(-128, -100) }, { c: mix(H.cap, '#e0b070', 0.25), tex: 'wood', gloss: 0.2 }], piv: [0, -108] },
    ];
    if (H.beard) parts.push({ id: 'beard', on: 'body', b: [E(20, -76, 17, 12, { d: 12 }), E(23, -64, 12, 14, { d: 10 }), E(8, -76, 11, 8, { d: 9 }), E(24, -84, 10, 4, { d: 14, z: 5 })], m: [{ c: '#f0dcc0', c2: '#b8956a', tex: 'fur', pat: under(-80, -52) }], rag: 0.4, piv: [20, -80] });
    parts.push({ id: 'armF', b: [T([[24, -58, 8.6, 14], [35, -49, 8, 20], [42, -46, 7.4, 24]], { m: 0 }), E(47, -45, 9, 8.5, { m: 1, z: 26 }), E(25, -60, 10.5, 8, { m: 2, z: 14, d: 10, r: 0.35 })], m: [cloth, hand, H.weapon === 'sword' ? { c: '#9aa4ae', c2: '#59626c', tex: 'plate', s: 7, gloss: 0.9, pat: under(-64, -54) } : trim], piv: [24, -58], k: 5 });
    parts.push({ id: 'weapon', on: 'armF', before: 'armF', piv: [45, -57], off: [2, 12], box: { sword: [36, -166, 74, -30], bow: [16, -128, 82, 14], flask: [26, -112, 74, -40], spear: [-44, -196, 130, 60] }[H.weapon], draw: (g, L) => weapon(g, L, H) });
    return {
      h: 160 * B, w: 96, scale: B, parts, H, eyes: [{ on: 'body', x: 12, y: -88, r: 6.4, sq: 1.25 }, { on: 'body', x: 30, y: -87, r: 5.4, sq: 1.3 }],
      anim(P, t, s) {
        const b = sin(t * 2.1), a = s.hit, w = s.wind, W = H.weapon;
        P.body = { y: b * 1.3, r: b * 0.012 - w * 0.13 + a * 0.2 + s.hurt * -0.2, sy: 1 + b * 0.012 - a * 0.03 }; P.cap = { y: s.hurt * -7 + Math.max(0, sin(t * 2.1 - 0.7)) * -1.1, r: s.hurt * -0.16 };
        P.armF = { y: b * 1.2, r: b * 0.035 + (W === 'sword' ? -w * 1.25 + a * 1.25 : W === 'spear' ? w * 0.18 - a * 0.1 : W === 'flask' ? -w * 1.5 + a * 0.6 : -w * 0.12) - (s.cast || 0) * 0.9, x: W === 'spear' ? -w * 18 + a * 40 : W === 'bow' ? -a * 4 : 0 };
        P.armB = { r: -b * 0.05 + (W === 'bow' ? -w * 0.4 : w * 0.3 - a * 0.4) - (s.cast || 0) * 0.7 }; P.weapon = { x: 2, y: 12, r: W === 'sword' ? 0.34 + a * 0.75 : W === 'spear' ? 0.92 + w * 0.2 + a * 0.26 : W === 'flask' ? w * 0.3 + b * 0.05 : 0 };
        P.legB = { r: w * 0.14 - a * 0.42 }; P.legF = { r: -w * 0.1 + a * 0.4 }; if (H.beard) P.beard = { r: b * 0.02 + a * 0.05 };
      },
      live: {
        cape(g, f, t, s, L) {
          const w = sin(t * 1.7) * 4 + sin(t * 2.9) * 2 - s.hit * 26 + s.wind * 8, col = H.cape, R = [css(L.tone(mix(col, '#000000', 0.3), 0.1)), css(L.tone(col, 0.5)), css(L.tone(mix(col, '#ffffff', 0.12), 0.95))];
          const e = i => -30 - i * 9 + w * (0.6 + i * 0.16), by = i => -10 - i * 5 + sin(t * 2.2 + i * 1.3) * 2.4 - s.hit * 12;
          g.fillStyle = R[0]; g.beginPath(); g.moveTo(14, -80); g.quadraticCurveTo(-14, -90, -30, -76); g.quadraticCurveTo(-46, -46, e(3), by(3)); for (let i = 2; i >= -3; i--) g.quadraticCurveTo(e(i + 0.5), by(i + 0.5) + 5, e(i), by(i) + (i & 1 ? 2 : 0)); g.lineTo(16, -52); g.fill();
          g.save(); g.clip(); for (let i = 0; i < 4; i++) { const x = e(i - 0.6); g.fillStyle = R[i & 1 ? 1 : 2]; g.globalAlpha = i & 1 ? 0.75 : 0.42; g.beginPath(); g.moveTo(-18 - i * 3, -84); g.quadraticCurveTo(-26 - i * 6, -46, x, by(i) + 8); g.lineTo(x + 7, by(i) + 8); g.quadraticCurveTo(-18 - i * 5, -46, -11 - i * 3, -84); g.fill(); } g.globalAlpha = 0.8; g.strokeStyle = css(L.tone(H.trim, 0.8)); g.lineWidth = 3; g.beginPath(); g.moveTo(e(3), by(3)); for (let i = 2; i >= -3; i--) g.quadraticCurveTo(e(i + 0.5), by(i + 0.5) + 5, e(i), by(i) + (i & 1 ? 2 : 0)); g.stroke(); g.restore();
        },
      },
      top(g, f, t, s, L) {
        if (H.weapon === 'bow' && (s.wind > 0.05 || s.hit > 0)) { const P = f.P.armF || {}, d = s.wind * 30; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(49 + (P.x || 0), -104); g.lineTo(46 - d, -45); g.lineTo(49 + (P.x || 0), 14); g.stroke(); if (s.wind > 0.1 && s.hit < 0.1) { g.strokeStyle = '#caa36a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(46 - d, -45); g.lineTo(90 - d, -45); g.stroke(); g.fillStyle = '#e8f0ff'; g.beginPath(); g.moveTo(98 - d, -45); g.lineTo(88 - d, -49); g.lineTo(88 - d, -41); g.fill(); } }
        if (H.weapon === 'flask') { const k = 0.5 + 0.5 * sin(t * 3); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45 + 0.2 * k; const P = f.at('weapon', 50, -66); g.drawImage(GLOW('#ff8a30'), P[0] - 26, P[1] - 26, 52, 52); g.restore(); }
      },
    };
  }
  function face(g, L, H) {
    g.lineCap = 'round';
    g.fillStyle = css(L.tone(mix(H.nut, '#ff7a50', 0.4), 0.8), 0.45); g.beginPath(); g.ellipse(5, -77, 5.5, 3.2, 0, 0, TAU); g.ellipse(36 - 1, -76, 3.2, 2.8, 0, 0, TAU); g.fill();
    g.fillStyle = css(L.tone(mix(H.nut, '#ffffff', 0.12), 1)); g.beginPath(); g.ellipse(23, -79, 4, 3.2, 0.1, 0, TAU); g.fill(); g.fillStyle = css(L.tone(H.nut2, 0.2), 0.55); g.beginPath(); g.ellipse(23, -76.6, 3.6, 1.6, 0.1, 0, TAU); g.fill();
    if (!H.beard) { g.strokeStyle = css(L.tone(H.nut2, 0.05)); g.lineWidth = 2; g.beginPath(); g.moveTo(14, -69.5); g.quadraticCurveTo(22, -65.5 + H.brow * 6, 30, -70.5); g.stroke(); }
    g.strokeStyle = css(L.tone(mix(H.cap, '#1a0c06', 0.4), 0.3)); g.lineWidth = 3.1; g.beginPath(); g.moveTo(4, -97.5 + H.brow * 6); g.lineTo(18, -97 - H.brow * 10); g.moveTo(25, -96.5 - H.brow * 10); g.lineTo(35, -96 + H.brow * 6); g.stroke();
  }
  function weapon(g, L, H) {
    const steel = (x0, x1) => { const r = g.createLinearGradient(x0, 0, x1, 0); r.addColorStop(0, css(L.tone('#8894a4', 0.4))); r.addColorStop(0.46, css(L.tone('#e6eef8', 1))); r.addColorStop(0.54, css(L.tone('#6a7686', 0.5))); r.addColorStop(1, css(L.tone('#c4d0de', 0.9))); return r; };
    const tr = css(L.tone(H.trim, 0.95)), tl = css(L.tone(mix(H.trim, '#3a200a', 0.5), 0.4)), w0 = css(L.tone('#6a4526', 0.8)), w1 = css(L.tone('#3a2414', 0.3));
    if (H.weapon === 'sword') {
      g.fillStyle = steel(37.5, 52.5); g.beginPath(); g.moveTo(38, -70); g.lineTo(39.5, -148); g.lineTo(45, -164); g.lineTo(50.5, -148); g.lineTo(52, -70); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.7; g.stroke();
      g.strokeStyle = css(L.tone('#7ac25a', 0.9), 0.75); g.lineWidth = 1.3; for (let i = 0; i < 4; i++) { const y = -84 - i * 16; g.beginPath(); g.moveTo(45, y); g.lineTo(48, y - 5); g.lineTo(45, y - 10); g.lineTo(42, y - 5); g.closePath(); g.stroke(); }
      g.fillStyle = tl; g.beginPath(); g.moveTo(26 + 10, -72); g.quadraticCurveTo(45, -63, 54, -72); g.lineTo(58, -68); g.quadraticCurveTo(45, -58, 32 + 4, -66); g.fill(); g.fillStyle = tr; g.fillRect(35, -71, 21, 4.4); g.fillStyle = w1; g.fillRect(42, -67, 6.4, 24); g.fillStyle = w0; for (let i = 0; i < 5; i++) g.fillRect(42, -66 + i * 4.6, 6.4, 2.6); g.fillStyle = tr; g.beginPath(); g.arc(45.2, -40, 5, 0, TAU); g.fill();
    } else if (H.weapon === 'bow') {
      const pts = FX.quad(46, -118, 88, -57, 46, 4, 24); line(g, pts, 6.6, w1); line(g, pts, 4.4, w0); line(g, pts.map(p => [p[0] - 1, p[1] - 0.8]), 1.4, css(L.tone('#c89a60', 1)));
      g.fillStyle = tr; [[46, -118], [46, 4]].forEach(p => { g.beginPath(); g.arc(p[0], p[1], 3.6, 0, TAU); g.fill(); }); g.fillStyle = css(L.tone(H.cape, 0.8)); g.fillRect(62.5, -66, 7.6, 18); quill(g, 47, -4, 1.9, 22, 4, '#ffffff', '#8fb8e0', L); g.strokeStyle = 'rgba(240,246,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(47, -116); g.lineTo(47, 2); g.stroke();
    } else if (H.weapon === 'flask') {
      const r = g.createRadialGradient(47, -72, 1, 50, -66, 17); r.addColorStop(0, '#fff2b0'); r.addColorStop(0.4, '#ff9a34'); r.addColorStop(1, '#a8280c'); g.fillStyle = 'rgba(220,240,255,.28)'; g.beginPath(); g.arc(50, -67, 17, 0, TAU); g.fill(); g.fillStyle = r; g.beginPath(); g.arc(50, -67, 14, -0.35, Math.PI + 0.35); g.fill(); g.strokeStyle = 'rgba(235,248,255,.85)'; g.lineWidth = 1.6; g.beginPath(); g.arc(50, -67, 17, 0, TAU); g.stroke(); g.fillStyle = 'rgba(230,245,255,.5)'; g.fillRect(45, -96, 10, 14); g.strokeRect(45, -96, 10, 13); g.fillStyle = w0; g.fillRect(44, -103, 12, 9); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(42.5, -73, 2.2, 5.5, 0.5, 0, TAU); g.fill();
    } else {
      const sh = g.createLinearGradient(42, 0, 48, 0); sh.addColorStop(0, w1); sh.addColorStop(0.5, w0); sh.addColorStop(1, w1); g.fillStyle = sh; g.fillRect(42.6, -150, 5, 196); g.fillStyle = steel(35, 55); g.beginPath(); g.moveTo(45, -192); g.quadraticCurveTo(57, -170, 50, -152); g.lineTo(40, -152); g.quadraticCurveTo(33, -170, 45, -192); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = tr; g.fillRect(39, -154, 12, 6); g.fillStyle = css(L.tone(H.cape, 0.9)); g.beginPath(); g.moveTo(41, -147); g.quadraticCurveTo(28, -138, 32, -122); g.quadraticCurveTo(38, -134, 45, -136); g.fill(); g.fillStyle = tr; g.fillRect(41.4, 40, 7.4, 8);
    }
  }
  KINDS.eikar = eikar;

  /* ================= creatures of the water ================= */
  KINDS.raf_krabbi = () => {
    const red = { c: '#c8424a', c2: '#e89a78', tex: 'plate', s: 15, gloss: 0.62, sharp: 22, pat: (x, y) => ss(-44, -24, y) * 0.9 }, leg = { c: '#a83440', c2: '#5e1c2a', tex: 'plate', s: 11, gloss: 0.5, pat: (x, y) => ss(-26, 0, y) };
    const L1 = (sx, x, up, f, z) => T([[sx * 34, -40, 6.5, z], [sx * x, -up, 5.4, z], [sx * f, -18, 3.8, z], [sx * (f + 4), 0, 1.6, z]], { m: 0 });
    const claw = (cx, cy, id) => ({ id, k: 5, m: [red, leg, { c: '#f2d0b0', c2: '#e08a6a', tex: 'skin', gloss: 0.5 }], b: [T([[34, -46, 8], [cx - 26, cy + 22, 8], [cx - 16, cy + 8, 9]], { m: 1 }), E(cx, cy, 25, 17, { r: -0.35, d: 17, z: 5 }), T([[cx + 10, cy - 10, 11, 6], [cx + 30, cy - 15, 7.5, 6], [cx + 42, cy - 5, 2.4, 6]], { m: 0 })], piv: [34, -46] });
    const pinch = (cx, cy, id, on) => ({ id, on, before: on, k: 4, m: [red], b: [T([[cx + 8, cy + 8, 8.5], [cx + 26, cy + 9, 6.4], [cx + 38, cy, 2]], { m: 0 })], piv: [cx + 6, cy + 6] });
    return {
      h: 112, w: 150, parts: [
        { id: 'legsB', b: [L1(-1, 58, 58, 74, 0), L1(1, 54, 56, 66, 0)], m: [leg], k: 3, piv: [0, -40] }, pinch(56, -76, 'pinB', 'clawB'), claw(56, -76, 'clawB'), { id: 'legsM', b: [L1(-1, 52, 52, 60, 0), L1(1, 50, 52, 54, 0)], m: [leg], k: 3, piv: [0, -40] },
        { id: 'body', b: [E(0, -44, 56, 27, { d: 36 }), E(0, -56, 42, 21, { d: 34 }), E(24, -38, 26, 14, { d: 26, z: 14 }), E(-34, -60, 9, 7, { z: 20 }), E(-8, -74, 9, 7, { z: 14 }), T([[14, -66, 4, 20], [16, -84, 3.4, 20], [17, -92, 3.2, 20]], { m: 1 }), T([[32, -62, 4, 20], [36, -80, 3.4, 20], [38, -88, 3.2, 20]], { m: 1 })], m: [red, leg], k: 10, piv: [0, -30], after(g, L) { g.strokeStyle = css(L.tone('#4a1420', 0.1)); g.lineWidth = 2; g.beginPath(); g.moveTo(16, -33); g.quadraticCurveTo(30, -26, 45, -34); g.stroke(); teeth(g, 20, -31.5, 41, -32, 6, 4, L, 2.5); } },
        { id: 'legsF', b: [L1(-1, 42, 46, 44, 0), L1(1, 40, 46, 40, 0)], m: [leg], k: 3, piv: [0, -40] }, pinch(82, -46, 'pinF', 'clawF'), claw(82, -46, 'clawF'),
      ], eyes: [{ on: 'body', x: 17, y: -97, r: 6, c: '#8fe8ff', lo: '#0c3a5a' }, { on: 'body', x: 39, y: -93, r: 5.6, c: '#8fe8ff', lo: '#0c3a5a' }],
      anim(P, t, s) { const b = sin(t * 2.4), sn = Math.max(0, sin(t * 1.3)) ** 6; P.body = { y: b * 1.6, sy: 1 + b * 0.02, r: -s.wind * 0.12 + s.hit * 0.12 }; P.legsB = { sx: 1 + b * 0.012 }; P.legsF = { sx: 1 - b * 0.014 }; P.clawF = { r: b * 0.05 - s.wind * 0.6 + s.hit * 0.25, x: s.hit * 14, y: b * 1.6 }; P.clawB = { r: -b * 0.06 - s.wind * 0.4 + s.hit * 0.3, x: s.hit * 10, y: b * 1.4 }; P.pinF = { r: 0.1 + sn * 0.35 + s.wind * 0.55 - s.hit * 0.2 }; P.pinB = { r: 0.14 + s.wind * 0.55 - s.hit * 0.2 + Math.max(0, sin(t * 1.3 + 2)) ** 6 * 0.3 }; },
      top(g, f, t, s) { if ((t * 1.7 % 1) < 0.16 || s.wind > 0.3) { const a = f.at('clawF', 122, -52), b = f.at('clawB', 96, -84); bolt(g, a[0], a[1], b[0], b[1], '#aeeaff', Math.floor(t * 22)); } },
    };
  };
  function bolt(g, x0, y0, x1, y1, col, seed) { g.save(); g.globalCompositeOperation = 'lighter'; const p = [[x0, y0]]; for (let i = 1; i < 7; i++) { const u = i / 7; p.push([lerp(x0, x1, u) + (hash(seed + i * 7) - 0.5) * 15, lerp(y0, y1, u) + (hash(seed * 3 + i) - 0.5) * 15]); } p.push([x1, y1]); [[5, 0.22], [2, 0.75], [0.9, 1]].forEach(([w, a]) => { g.strokeStyle = w < 1 ? '#fff' : col; g.globalAlpha = a; g.lineWidth = w; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); }); g.restore(); }
  BE.bolt = bolt;

  const fin = (pts, c1, c2, rays) => (g, L) => { const b = pts.reduce((m, p) => [Math.min(m[0], p[1]), Math.max(m[1], p[1])], [1e9, -1e9]), r = g.createLinearGradient(0, b[0], 0, b[1]); r.addColorStop(0, css(L.tone(c1, 1))); r.addColorStop(1, css(L.tone(c2, 0.25))); g.fillStyle = r; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i += 2) g.quadraticCurveTo(pts[i][0], pts[i][1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1]); g.fill(); g.save(); g.clip(); g.strokeStyle = css(L.tone(c2, 0.05), 0.5); g.lineWidth = 1.2; const o = rays || pts[0]; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(o[0] + cos(a) * 90, o[1] + sin(a) * 90); g.stroke(); } g.restore(); };
  KINDS.harkal = () => {
    const sk = { c: '#5b7f94', c2: '#cfdcd8', tex: 'skin', gloss: 0.5, sharp: 18, pat: (x, y) => ss(-62, -46, y + Math.abs(x) * 0.06) }, scar = g => { g.strokeStyle = 'rgba(236,214,206,.75)'; g.lineWidth = 2.2; [[-6, -92, 10, -76], [4, -94, 19, -79], [-34, -80, -25, -66], [44, -96, 54, -84]].forEach(l => { g.beginPath(); g.moveTo(l[0], l[1]); g.quadraticCurveTo(l[0] + 7, l[1] + 4, l[2], l[3]); g.stroke(); }); };
    return {
      h: 118, w: 168, fly: 14, parts: [
        { id: 'tail', box: [-122, -112, -60, -30], draw: fin([[-66, -70], [-88, -86], [-116, -108], [-102, -80], [-98, -70], [-104, -56], [-114, -34], [-86, -52], [-66, -68]], '#6f96aa', '#2f4654', [-64, -70]), piv: [-68, -70] },
        { id: 'finB', box: [-6, -64, 48, -18], draw: fin([[14, -58], [30, -40], [4, -20], [2, -40], [-2, -58]], '#4e7084', '#24343e', [10, -60]), piv: [8, -56] },
        { id: 'dors', box: [-34, -138, 34, -84], draw: fin([[-24, -90], [-22, -118], [-4, -136], [4, -112], [26, -92]], '#7ba2b4', '#2e4450', [0, -84]), piv: [0, -90] },
        { id: 'jaw', b: [T(curve([[22, -58, 12, 0], [50, -52, 13, 4], [78, -54, 9, 4], [92, -60, 5, 2]], 4), {})], m: [{ c: '#c8d6d2', c2: '#8aa4ac', tex: 'skin', gloss: 0.4, pat: (x, y) => ss(-52, -64, y) }], piv: [26, -62], after(g, L) { g.save(); g.scale(1, -1); teeth(g, 44, 62, 90, 64, 9, 9, L); g.restore(); } },
        { id: 'body', b: [T(curve([[-78, -70, 7], [-48, -72, 18], [-10, -74, 29], [34, -76, 32], [70, -78, 24], [98, -76, 11]], 5), {}), E(54, -90, 9, 5, { z: 20, d: 8 })], m: [sk], k: 8, piv: [-10, -70], after(g, L) { const r = g.createLinearGradient(0, -68, 0, -52); r.addColorStop(0, '#3a0c12'); r.addColorStop(1, '#12040a'); g.fillStyle = r; g.beginPath(); g.moveTo(34, -58); g.quadraticCurveTo(66, -70, 101, -69); g.quadraticCurveTo(80, -50, 40, -48); g.fill(); teeth(g, 44, -61, 100, -69, 12, 9, L, -2); scar(g); g.strokeStyle = css(L.tone('#20343e', 0.1), 0.8); g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(10 + i * 7, -88); g.quadraticCurveTo(4 + i * 7, -76, 9 + i * 7, -64); g.stroke(); } } },
        { id: 'finF', box: [-22, -66, 34, 0], draw: fin([[14, -60], [22, -36], [-14, -4], [-12, -34], [-8, -60]], '#86aebe', '#2c424e', [4, -62]), piv: [2, -58] },
      ], eyes: [{ on: 'body', x: 58, y: -84, r: 5.4, c: '#ffd24a', lo: '#6a3a08', slit: 1 }],
      anim(P, t, s) { const b = sin(t * 2.3), w = sin(t * 4.2); P.body = { r: b * 0.035 - s.wind * 0.2 + s.hit * 0.1, y: -s.wind * 6 }; P.jaw = { r: 0.05 + Math.max(0, b) * 0.05 + s.wind * 0.55 - s.hit * 0.06, on: 'body' }; P.tail = { r: w * 0.22 + s.hit * sin(t * 30) * 0.3, on: 'body' }; P.finF = { r: b * 0.22 - s.hit * 0.5, on: 'body' }; P.finB = { r: -b * 0.2, on: 'body' }; P.dors = { r: b * 0.03, on: 'body' }; },
    };
  };
  KINDS.hvaleia = () => {
    const sk = { c: '#2f6590', c2: '#d8e4dc', tex: 'skin', gloss: 0.55, sharp: 16, pat: (x, y) => ss(-62, -40, y + x * 0.05) * 0.95 };
    return {
      h: 176, w: 270, fly: 8, parts: [
        { id: 'tail', b: [T(curve([[-78, -84, 28], [-112, -92, 19], [-138, -112, 13], [-150, -132, 11]], 5), {}), E(-156, -146, 25, 23, { z: 4 }), ...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = i / 7 * TAU + 0.4; return T([[-156 + cos(a) * 18, -146 + sin(a) * 17, 7, 8], [-156 + cos(a) * 36, -146 + sin(a) * 34, 1.6, 6]], { m: 1, k: 3 }); })], m: [sk, { c: '#c9b894', c2: '#8a7450', tex: 'wood', gloss: 0.3 }], piv: [-84, -86] },
        { id: 'finB', box: [6, -62, 74, 6], draw: fin([[20, -52], [52, -34], [56, 0], [26, -8], [2, -46]], '#2a5474', '#14283a', [16, -56]), piv: [16, -50] },
        { id: 'jaw', b: [T(curve([[26, -46, 23], [66, -38, 22, 4], [100, -44, 15, 4], [118, -56, 8, 2]], 4), {})], m: [sk], piv: [30, -56], after(g, L) { g.save(); g.scale(1, -1); teeth(g, 56, 56, 116, 62, 9, 13, L); g.restore(); g.strokeStyle = css(L.tone('#8fa4a4', 0.3), 0.6); g.lineWidth = 1.6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40 + i * 6, -30 + i * 3); g.quadraticCurveTo(76, -20 + i * 2.4, 108 - i * 3, -38 + i * 3); g.stroke(); } } },
        { id: 'body', b: [T(curve([[-92, -84, 24], [-50, -92, 48], [4, -96, 60], [58, -94, 53], [104, -82, 28], [124, -76, 13]], 5), {}), ...[-58, -34, -10, 14].map((x, i) => E(x, -146 - i * 3, 9, 6, { z: 8, d: 7 }))], m: [sk], k: 14, piv: [0, -80], after(g, L) { const r = g.createLinearGradient(0, -70, 0, -38); r.addColorStop(0, '#4a0f1a'); r.addColorStop(1, '#10040a'); g.fillStyle = r; g.beginPath(); g.moveTo(40, -52); g.quadraticCurveTo(80, -66, 130, -70); g.quadraticCurveTo(104, -36, 52, -34); g.fill(); teeth(g, 52, -57, 128, -70, 11, 14, L, -2); g.fillStyle = css(L.tone('#0e2032', 0)); [-58, -34, -10, 14].forEach((x, i) => { g.beginPath(); g.ellipse(x, -150 - i * 3, 5, 2.4, -0.1, 0, TAU); g.fill(); }); g.fillStyle = css(L.tone('#9ec8d8', 1), 0.35); for (let i = 0; i < 46; i++) { const x = -80 + hash(i) * 150, y = -140 + hash(i * 3.7) * 56; g.beginPath(); g.arc(x, y, 1 + hash(i * 9) * 2.6, 0, TAU); g.fill(); } } },
        { id: 'finF', box: [-44, -64, 40, 20], draw: fin([[20, -56], [26, -22], [-30, 14], [-30, -20], [-20, -58]], '#3f7ea6', '#173048', [0, -60]), piv: [0, -54] },
      ], eyes: [[50, -100, 7.5], [70, -98, 8.5], [90, -92, 6.4], [34, -104, 5.4], [60, -114, 5], [80, -110, 4.6]].map((e, i) => ({ on: 'body', x: e[0], y: e[1], r: e[2], c: '#7ff0e0', lo: '#063a44', slit: 1, d: i * 0.17 })),
      anim(P, t, s) { const b = sin(t * 1.4); P.body = { y: b * 3, r: b * 0.02 - s.wind * 0.14 + s.hit * 0.1 }; P.jaw = { on: 'body', r: 0.05 + Math.max(0, b) * 0.05 + s.wind * 0.4 - s.hit * 0.05 }; P.tail = { on: 'body', r: sin(t * 1.4 - 1) * 0.1 - s.hit * 0.2 }; P.finF = { on: 'body', r: sin(t * 1.4 + 0.6) * 0.24 }; P.finB = { on: 'body', r: -sin(t * 1.4) * 0.2 }; },
      top(g, f, t) { const k = (t * 0.35) % 1; if (k < 0.5) { g.save(); g.globalAlpha = (0.5 - k) * 0.9; for (let i = 0; i < 4; i++) { const p = f.at('body', -58 + i * 24, -154 - i * 3), r = 8 + k * 34; g.drawImage(PUFF(), p[0] - r - k * 14, p[1] - r - k * 60, r * 2, r * 2); } g.restore(); } },
    };
  };
  const grothyn = (c, c2, vA, vB) => () => ({
    h: 124, w: 150, parts: [
      { id: 'foot', b: [E(6, -10, 54, 12, { d: 22 }), E(36, -14, 26, 12, { d: 20, z: 8 })], m: [{ c: mix(c, '#d8c8a0', 0.45), c2: mix(c, '#1a1410', 0.5), tex: 'skin', gloss: 0.5, pat: under(-16, 0) }], piv: [0, 0] },
      { id: 'shell', b: [E(-10, -54, 60, 48, { d: 46 }), E(-34, -62, 34, 36, { d: 40, z: 6 }), T(curve([[30, -78, 9, 24], [46, -52, 10, 26], [40, -24, 9, 24], [10, -12, 8, 22], [-30, -12, 8, 20]], 5), { m: 1, k: 5 }), ...[0, 1, 2, 3, 4].map(i => { const a = -2.9 + i * 0.48; return T([[-14 + cos(a) * 50, -54 + sin(a) * 40, 7, 8], [-14 + cos(a) * 68, -54 + sin(a) * 57, 2, 4]], { m: 1, k: 6 }); })], m: [{ c, c2, tex: 'shell', cx: -20, cy: -58, s: 17, gloss: 0.45, sharp: 14, pat: (x, y) => ss(-60, -14, y) * 0.8 + (nz(x * 0.02, y * 0.02) - 0.5) }, { c: mix(c, '#efe0b8', 0.5), c2: c, tex: 'wood', gloss: 0.4 }], k: 12, piv: [0, -6], after(g) { const r = g.createRadialGradient(36, -44, 2, 34, -44, 28); r.addColorStop(0, '#050307'); r.addColorStop(0.75, 'rgba(8,5,8,.92)'); r.addColorStop(1, 'rgba(8,5,8,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(33, -45, 14, 24, 0.12, 0, TAU); g.fill(); } },
      { id: 'vine', live: 'vine' },
    ], eyes: [],
    anim(P, t, s) { const b = sin(t * 1.8); P.shell = { sy: 1 + b * 0.012, r: b * 0.012 - s.wind * 0.1 + s.hit * 0.08 + s.hurt * -0.08, y: s.hurt * 5 }; },
    live: { vine(g, f, t, s, L) { const R = f.vR || (f.vR = vineRamp(L, vA, vB, f.side)), n = 20, p = [[32, -46]], h = s.hit, w = s.wind; let a = -0.5 - w * 1.0 + h * 0.5, x = 32, y = -46; for (let i = 1; i < n; i++) { const u = i / n; a += (sin(t * 1.9 - u * 4) * 0.045 + (u < 0.45 ? -0.085 : 0.15) * (1 - h) + w * -0.03) + h * 0.012; const l = 6 + h * 5; x += cos(a) * l; y += sin(a) * l; p.push([x, y]); } vine(g, p, 11, 4.5, R, 4); const e = p[n - 1]; for (let k = -1; k <= 1; k++) leafAt(g, e[0], e[1], a + k * (0.5 + 0.2 * sin(t * 2)) * (1 - h * 0.6), 18, 6.5, R[k ? 1 : 2], R[3]); } },
    top(g, f, t) { const k = 0.5 + 0.5 * sin(t * 0.8); g.fillStyle = 'rgba(190,255,220,' + (0.35 + k * 0.4) + ')'; g.beginPath(); g.ellipse(34, -56, 2.2, 3, 0, 0, TAU); g.ellipse(41, -55, 1.8, 2.6, 0, 0, TAU); g.fill(); },
  });
  KINDS.su_grothyn = grothyn('#4d86a6', '#22485e', '#1f6a6a', '#7ae0c8'); KINDS.ular_grothyn = grothyn('#7a8a4a', '#3c4a22', '#2e5c2a', '#a4d060');

  /* ================= creatures of the ground ================= */
  KINDS.rodak = () => {
    const sk = { c: '#30303c', c2: '#5c4e50', tex: 'skin', gloss: 0.34, sharp: 9, pat: under(-34, -20) }, lg = (x, z, i) => ({ id: 'l' + i + (z < 0 ? 'b' : 'f'), b: [T([[x, -38, 7.5, z], [x + 4, -20, 5, z], [x - 1, -8, 3.8, z]], {}), E(x + 3, -3, 7, 3.6, { z: z + 2, d: 5 })], m: [sk], k: 4, piv: [x, -38] });
    return {
      h: 78, w: 156, parts: [
        ...[-44, -12, 22].map((x, i) => lg(x, -8, i)), { id: 'tail', b: [T(curve([[-60, -46, 9], [-82, -50, 6], [-104, -60, 4], [-124, -56, 1.6]], 5), {})], m: [sk], piv: [-60, -46] },
        { id: 'body', b: [T(curve([[-62, -44, 12], [-36, -48, 17], [0, -46, 15], [30, -48, 18], [46, -52, 13]], 5), {}), ...[-46, -28, -10, 8, 26].map(x => E(x, -62 + Math.abs(x) * 0.03, 5, 5, { z: 5, d: 5 }))], m: [sk], k: 9, piv: [0, -44], after(g, L) { g.strokeStyle = css(L.tone('#0a0a10', 0), 0.6); g.lineWidth = 1.8; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-22 + i * 9, -52); g.quadraticCurveTo(-26 + i * 9, -44, -21 + i * 9, -35); g.stroke(); } } },
        ...[-36, -4, 32].map((x, i) => lg(x, 8, i)), { id: 'jaw', b: [T([[52, -46, 7], [74, -42, 5], [88, -43, 2.6]], {})], m: [sk], piv: [54, -49], after(g, L) { g.save(); g.scale(1, -1); teeth(g, 64, 45, 88, 45, 6, 6, L); g.restore(); } },
        { id: 'head', b: [T([[40, -52, 13], [54, -56, 13.5]], {}), T([[56, -55, 11], [76, -52, 8], [92, -51, 4.4]], {}), T([[48, -64, 5], [38, -74, 1.6]], {}), T([[57, -66, 4.6], [50, -78, 1.5]], {})], m: [sk], k: 7, piv: [44, -52], after(g, L) { teeth(g, 68, -47.5, 93, -48.5, 7, 7, L); g.fillStyle = '#08080c'; g.beginPath(); g.ellipse(93, -53, 3, 2.4, 0, 0, TAU); g.fill(); } },
      ], eyes: [{ on: 'head', x: 63, y: -59, r: 4.6, c: '#ffe04a', lo: '#7a5200', slit: 1, sq: 0.8, rot: 0.25 }],
      anim(P, t, s) { const b = sin(t * 3); P.body = { y: b * 1.2 + s.wind * 7, r: s.wind * 0.08 - s.hit * 0.07 }; P.head = { y: b * 1.8 + s.wind * 9, r: sin(t * 1.1) * 0.06 + s.wind * 0.12 - s.hit * 0.16, x: s.hit * 12 - s.wind * 6 }; P.jaw = { x: P.head.x, y: P.head.y, r: P.head.r + 0.06 + Math.max(0, sin(t * 2)) * 0.05 + s.wind * 0.5 }; P.tail = { r: sin(t * 2.6) * 0.18 - s.hit * 0.3 }; for (let i = 0; i < 3; i++) { P['l' + i + 'f'] = { r: s.hit * (i - 1) * -0.5 + s.wind * 0.1 }; P['l' + i + 'b'] = { r: s.hit * (i - 1) * 0.5 }; } },
    };
  };
  const punk = (c, c2, vA, vB, o) => () => ({
    h: 124, w: 124, parts: [
      { id: 'vb', live: 'back' },
      { id: 'body', b: [E(0, -52, 24, 37, { d: 40 }), E(-19, -51, 21, 36, { d: 35 }), E(19, -51, 21, 36, { d: 35 }), E(-35, -50, 15, 31, { d: 24 }), E(35, -50, 15, 31, { d: 24 }), T([[0, -84, 9, 20], [-3, -96, 6, 20], [-10, -104, 5, 20]], { m: 1, k: 5 })], m: [{ c, c2, tex: 'skin', gloss: 0.42, sharp: 16, pat: (x, y) => ss(-46, -14, y) * 0.7 + (nz(x * 0.03, y * 0.02) - 0.5) * 0.9, glow: o.glow, eg: (x, y) => { const a = Math.abs(nz(x * 0.014 + 0.4, y * 0.014) - 0.5); return ss(0.03, 0.004, a); }, ge: 0.9 }, { c: vA, c2: vB, tex: 'wood' }], k: 3, piv: [0, -16] },
      { id: 'vf', live: 'front' },
    ], eyes: [],
    anim(P, t, s) { const b = sin(t * 2.2); P.body = { y: b * 2 + s.wind * 8, r: sin(t * 1.4) * 0.04 - s.wind * 0.2 + s.hit * 0.22, sy: 1 + b * 0.02 - s.wind * 0.08, sx: 1 - b * 0.014 + s.wind * 0.05 }; },
    live: {
      back(g, f, t, s, L) { const R = f.vR || (f.vR = vineRamp(L, vA, vB, f.side)); legs(g, f, t, s, R, [-1, 1], 0.55); legs(g, f, t, s, R, [-1, 1], 1); arm(g, t + 1.7, s, R, -12, -82, -2.1, 0.85); arm(g, t, s, R, 12, -82, -0.9, 1); },
      front(g, f, t, s, L) { if (o.thorn) return; g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const k = (t * 0.4 + i / 6) % 1; g.globalAlpha = 0.4 * (1 - k); const r = 7 + k * 12; g.drawImage(GLOW('#a050ff'), sin(i * 2.4 + t) * 40 - r, -10 - k * 110 - r, r * 2, r * 2); } g.restore(); },
    },
  });
  function legs(g, f, t, s, R, sides, k) { const by = -20 + ((f.P.body && f.P.body.y) || 0); sides.forEach((d, i) => { const st = sin(t * 2.2 + i * 2 + k * 5) * 3, x0 = d * (12 + k * 10), x1 = d * (28 + k * 38) - s.hit * 20 * d + st * 0.3, kx = d * (44 + k * 30), ky = -40 - k * 16 + st; vine(g, FX.quad(x0, by, kx, ky, x1, -3, 14), 11 * k + 2, 6, R, 5); g.fillStyle = R[1]; g.beginPath(); g.ellipse(x1 + d * 4, -3, 9, 4, 0, 0, TAU); g.fill(); }); }
  function arm(g, t, s, R, x, y, a0, k) { const p = [[x, y]]; let a = a0 - s.wind * 0.8 + s.hit * 1.1; for (let i = 1; i < 20; i++) { const u = i / 20; a += sin(t * 2 - u * 5) * 0.05 + (1 - s.hit) * (u > 0.6 ? 0.36 : 0.02) * k * (a0 < -1.5 ? -1 : 1); const l = (4.6 + s.hit * 4.5) * k; x += cos(a) * l; y += sin(a) * l; p.push([x, y]); } vine(g, p, 8 * k, 3, R, 4); }
  KINDS.wild_punk = punk('#d9741c', '#8a3408', '#2a5a22', '#8fd050', { thorn: 1 }); KINDS.malsti_punk = punk('#5b3484', '#1c0e30', '#2a1840', '#9a5cd8', { glow: '#b060ff' });
  KINDS.sru_vorn = () => {
    const fur = { c: '#7a6448', c2: '#3a2c1e', tex: 'fur', pat: (x, y) => ss(-54, -22, y) * 0.8 + (nz(x * 0.014, y * 0.01) - 0.5) * 1.2 }, horn = { c: '#e8dcb8', c2: '#8a7044', tex: 'wood', gloss: 0.5, pat: (x, y) => nz(x * 0.03, y * 0.03) }, sk = { c: '#5c4d38', c2: '#2c2218', tex: 'scale', s: 8, gloss: 0.3, pat: under(-24, 0) };
    const lg = (x, z, id) => ({ id, b: [T([[x, -50, 19, z], [x + 7, -26, 14, z], [x + 2, -10, 11, z]], { m: 0, k: 8 }), E(x + 8, -6, 17, 7.5, { m: 1, z: z + 4, d: 11 }), ...[0, 1, 2].map(i => T([[x + 14 + i * 4, -6 + i, 3.6, z + 9], [x + 24 + i * 3, -1, 1.2, z + 8]], { m: 2, k: 2 }))], m: [fur, sk, horn], rag: 1, piv: [x, -50] });
    return {
      h: 142, w: 262, parts: [
        { id: 'tail', b: [T(curve([[-84, -58, 24], [-116, -52, 16], [-142, -64, 12], [-158, -84, 11]], 5), { rag: 1 }), E(-162, -98, 24, 23, { m: 1, z: 6 }), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * TAU; return T([[-162 + cos(a) * 17, -98 + sin(a) * 17, 7, 9], [-162 + cos(a) * 40, -98 + sin(a) * 39, 1.4, 5]], { m: 2, k: 3 }); })], m: [fur, sk, horn], piv: [-86, -56] },
        lg(-58, -14, 'l1b'), lg(48, -14, 'l2b'),
        { id: 'body', b: [T(curve([[-92, -58, 25], [-56, -70, 38], [-8, -72, 42], [40, -74, 41], [74, -70, 28]], 5), {}), ...[-80, -58, -36, -14, 8, 30, 52].map((x, i) => T([[x, -104 - sin(i / 6 * Math.PI) * 10, 9, 6], [x - 13, -128 - sin(i / 6 * Math.PI) * 14, 2, 4]], { m: 1, k: 5 }))], m: [fur, horn], rag: 1.5, k: 13, piv: [0, -50] },
        lg(-72, 10, 'l1f'), lg(38, 12, 'l2f'),
        { id: 'jaw', b: [T(curve([[76, -54, 14], [104, -46, 13], [128, -50, 7]], 4), {})], m: [sk], piv: [80, -60], after(g, L) { g.save(); g.scale(1, -1); teeth(g, 96, 56, 128, 56, 6, 9, L); g.restore(); } },
        { id: 'head', b: [T(curve([[64, -74, 28], [88, -78, 27], [112, -72, 18], [132, -68, 11]], 4), { m: 0 }), E(100, -92, 16, 7, { m: 0, z: 14, r: 0.25 }), T([[74, -100, 7, 6], [66, -118, 2, 4]], { m: 2, k: 4 }), T(curve([[112, -62, 6.4, 18], [126, -56, 6, 20], [140, -68, 4.4, 20], [142, -86, 1.4, 18]], 5), { m: 2, k: 2 })], m: [Object.assign({}, fur, { amp: 0.7 }), sk, horn], rag: 0.8, k: 9, piv: [70, -72], after(g, L) { g.fillStyle = '#0a0706'; g.beginPath(); g.ellipse(139, -70, 4, 3, 0.2, 0, TAU); g.fill(); teeth(g, 98, -58, 132, -59, 6, 8, L); } },
      ], eyes: [{ on: 'head', x: 103, y: -83, r: 5.6, c: '#b8f04a', lo: '#2a4a08', slit: 1, sq: 0.85 }],
      anim(P, t, s) { const b = sin(t * 1.6); P.body = { sy: 1 + b * 0.016, y: s.wind * 6, r: -s.hit * 0.03 }; P.head = { y: b * 2 + s.wind * 14, r: b * 0.03 + s.wind * 0.18 - s.hit * 0.28, x: s.hit * 14 - s.wind * 10 }; P.jaw = { x: P.head.x, y: P.head.y, r: P.head.r + 0.05 + Math.max(0, sin(t * 1.6 + 1)) * 0.07 + s.wind * 0.42 }; P.tail = { r: sin(t * 1.6 - 1) * 0.09 - s.hit * 0.3 + s.wind * 0.12 }; P.l1b = { r: s.hit * 0.3 }; P.l2f = { r: -s.hit * 0.36 }; P.l2b = { r: -s.hit * 0.24 }; P.l1f = { r: s.hit * 0.26 }; },
      top(g, f, t) { for (let i = 0; i < 3; i++) { const k = (t * 0.55 + i / 3) % 1, p = f.at('jaw', 122 - i * 8, -42); g.globalAlpha = k < 0.85 ? 0.9 : (1 - k) * 6; g.fillStyle = '#a4e83a'; g.beginPath(); g.ellipse(p[0], p[1] + k * k * 40, 2.2, 3 + k * 3, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(240,255,200,.9)'; g.beginPath(); g.arc(p[0] - 0.7, p[1] + k * k * 40, 0.8, 0, TAU); g.fill(); } g.globalAlpha = 1; },
    };
  };
  KINDS.makari_swarm = () => {
    const bug = (c, c2, id) => ({ id, hide: 1, b: [E(-5, 0, 12, 8.5, { d: 9 }), E(7, 0, 6.6, 6, { d: 7, m: 1 }), T([[11, -3, 1.6, 3], [18, -8, 0.8, 3]], { m: 1, k: 1 }), T([[11, 2, 1.6, 3], [19, 0, 0.8, 3]], { m: 1, k: 1 }), ...[-8, -2, 4].map(x => T([[x, 6, 1.5], [x - 3, 13, 0.8]], { m: 1, k: 1 }))], m: [{ c, c2, tex: 'none', gloss: 1, sharp: 12, pat: (x, y) => (Math.abs((x + 30) % 7 - 3.5) < 1.2 ? 0.9 : 0) }, { c: '#3a2c14', tex: 'none', gloss: 0.6 }], k: 2, piv: [0, 0], after(g) { g.fillStyle = '#ff5a2a'; g.beginPath(); g.arc(9.5, -2, 1.8, 0, TAU); g.fill(); } });
    return {
      h: 118, w: 120, fly: 1, parts: [bug('#d8c23a', '#5c4a10', 'a'), bug('#7ab84a', '#1e4a1c', 'b'), bug('#e08a34', '#6a2a0c', 'c')], eyes: [], anim() { },
      top(g, f, t, s) { const N = 19, l = []; for (let i = 0; i < N; i++) { const a = i * 2.4 + t * (0.9 + (i % 5) * 0.23), r = 16 + (i * 37 % 44), k = sin(t * 1.1 + i * 1.7); l.push([cos(a) * r * (1 - s.wind * 0.5) + s.hit * (30 + (i % 7) * 13), -58 + sin(a) * r * 0.72 * (1 - s.wind * 0.4) + k * 7, sin(a + 1), a, i]); } l.sort((a, b) => a[2] - b[2]); l.forEach(([x, y, z, a, i]) => { const p = f.part('abc'[i % 3]), sc = 0.72 + z * 0.24; g.save(); g.translate(x, y); g.rotate(sin(t * 3 + i) * 0.4); g.scale(sc * (cos(a + 1.57) < -0.2 && !s.hit ? -1 : 1), sc); g.globalAlpha = 0.5 + 0.3 * sin(t * 70 + i); g.fillStyle = 'rgba(240,250,255,.8)'; const fl = sin(t * 60 + i) * 5; g.beginPath(); g.ellipse(-6, -11, 4.5, 10 + fl * 0.4, -0.5, 0, TAU); g.ellipse(2, -11, 4, 9 - fl * 0.4, 0.4, 0, TAU); g.fill(); g.globalAlpha = 1; g.drawImage(p.c, p.x, p.y, p.w, p.h); g.restore(); }); },
    };
  };
  KINDS.stryx = () => ({
    h: 128, w: 150, parts: [
      { id: 'vb', live: 'back' },
      { id: 'body', b: [E(0, -34, 62, 38, { d: 40 }), E(-14, -64, 42, 32, { d: 36 }), E(18, -58, 36, 30, { d: 36, z: 4 }), E(-40, -26, 30, 26, { d: 30, z: 6 }), E(38, -24, 30, 24, { d: 30, z: 8 })], m: [{ c: '#8d8678', c2: '#5c7a3e', tex: 'stone', s: 25, pat: (x, y, nx, ny) => ss(0.35, 0.8, -ny + (nz(x * 0.02, y * 0.02) - 0.5) * 0.9) * 0.9 }], k: 7, piv: [0, 0], after(g, L) { g.strokeStyle = css(L.tone('#1a1612', 0)); g.lineWidth = 4; g.beginPath(); g.moveTo(2, -38); g.quadraticCurveTo(20, -42, 38, -37); g.stroke(); [[10, -54, 8], [32, -56, 7]].forEach(e => { g.fillStyle = 'rgba(6,8,4,.85)'; g.beginPath(); g.ellipse(e[0], e[1], e[2], e[2] * 0.7, 0, 0, TAU); g.fill(); }); } },
      { id: 'vf', live: 'front' },
    ], eyes: [], anim(P, t, s) { const b = sin(t * 1.3); P.body = { sy: 1 + b * 0.012 - s.wind * 0.06, r: s.hit * 0.07 - s.hurt * 0.06 }; },
    live: {
      back(g, f, t, s, L) { const R = f.vR || (f.vR = vineRamp(L, '#2f5e2a', '#a0d864', f.side)); [[-26, -84, -2.0, 0.9], [22, -80, -1.15, 1]].forEach(([x, y, a, k], i) => long(g, t + i * 2, s, R, x, y, a, k)); },
      front(g, f, t, s) { const R = f.vR; [[-46, -36, -2.7, 0.8], [6, -88, -1.5, 1.15], [48, -40, -0.6, 1]].forEach(([x, y, a, k], i) => long(g, t + 1 + i * 1.6, s, R, x, y, a, k)); g.save(); g.globalCompositeOperation = 'lighter'; const k = 0.6 + 0.3 * sin(t * 2); g.globalAlpha = k; [[10, -54], [32, -56]].forEach(e => { const p = f.at('body', e[0], e[1]); g.drawImage(GLOW('#7cff8a'), p[0] - 15, p[1] - 15, 30, 30); g.fillStyle = '#d8ffe0'; g.beginPath(); g.arc(p[0] + 1, p[1], 2.5, 0, TAU); g.fill(); }); g.restore(); },
    },
  });
  function long(g, t, s, R, x, y, a, k) { const p = [[x, y]], h = s.hit, dir = cos(a) >= 0 ? 1 : -1; let A = a - s.wind * 0.6 * dir; for (let i = 1; i < 18; i++) { const u = i / 18; A += sin(t * 1.7 - u * 4.5) * 0.06 + (u < 0.5 ? -0.02 : 0.12) * dir * (1 - h) + h * (0 - A) * 0.12; const l = (4.8 + h * 4) * k; x += cos(A) * l; y += sin(A) * l; p.push([x, y]); } vine(g, p, 9 * k, 3, R, 3); }
  KINDS.kipsu = () => {
    const f = { c: '#b87c44', c2: '#f0dcb8', tex: 'fur', amp: 0.7, pat: (x, y) => ss(-34, -22, y) * 0.9 }, lg = (x, z, id) => ({ id, b: [T([[x, -34, 8.5, z], [x + 2, -16, 5.6, z], [x, -6, 5, z]], {}), E(x + 3, -3, 7, 4, { z: z + 2, d: 5, m: 1 })], m: [f, { c: '#5a3820', tex: 'fur', amp: 0.4 }], k: 4, piv: [x, -34] });
    return {
      h: 98, w: 126, parts: [
        { id: 'tail', b: [T(curve([[-34, -44, 9], [-54, -56, 16], [-68, -80, 20], [-62, -106, 13], [-48, -116, 4]], 6), {})], m: [{ c: '#a86c38', c2: '#e8f4d8', tex: 'fur', glow: '#58e8c8', eg: (x, y) => { const a = (y + x * 0.4) / 13, k = a - Math.floor(a); return ss(0.3, 0.05, Math.abs(k - 0.5)) * ss(-50, -74, y) * 0.8; }, ge: 0.9, pat: (x, y) => ss(-86, -112, y) }], rag: 1.1, piv: [-34, -42] },
        lg(-24, -8, 'l1b'), lg(20, -8, 'l2b'), { id: 'body', b: [T(curve([[-30, -40, 15], [-6, -42, 16], [20, -44, 15], [30, -52, 12]], 5), {})], m: [f], rag: 0.9, k: 8, piv: [0, -36] }, lg(-30, 8, 'l1f'), lg(26, 8, 'l2f'),
        { id: 'head', b: [E(40, -66, 17, 14.5, { d: 15 }), T([[48, -62, 9, 4], [62, -58, 6, 5], [69, -57, 4, 5]], {}), T([[32, -76, 7, 2], [26, -96, 2.4, 0]], { k: 5 }), T([[44, -78, 7, 6], [45, -99, 2.4, 3]], { k: 5 }), E(56, -56, 9, 5, { m: 1, z: 8, d: 5 })], m: [Object.assign({}, f, { pat: (x, y) => ss(-62, -54, y) }), { c: '#f4e4c4', tex: 'fur', amp: 0.4 }], rag: 0.5, k: 8, piv: [28, -56], after(g, L) { g.fillStyle = '#1c100c'; g.beginPath(); g.ellipse(72, -58.5, 3.4, 2.7, 0, 0, TAU); g.fill(); g.strokeStyle = '#3a2014'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(71, -55); g.quadraticCurveTo(64, -50.5, 57, -52.5); g.stroke(); g.strokeStyle = 'rgba(255,250,235,.6)'; g.lineWidth = 0.7; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(65, -55 + i); g.lineTo(82, -60 + i * 5); g.stroke(); } g.fillStyle = css(L.tone('#e8a890', 0.7), 0.7); [[28, -88], [44.5, -90]].forEach(p => { g.beginPath(); g.ellipse(p[0], p[1], 2.2, 7, -0.15, 0, TAU); g.fill(); }); } },
      ], eyes: [{ on: 'head', x: 48, y: -68, r: 4.6 }],
      anim(P, t, s) { const b = sin(t * 2.6); P.body = { y: b * 0.8 + s.wind * 5 }; P.head = { y: b * 1.4 + s.wind * 6, r: sin(t * 0.9) * 0.07 + s.wind * 0.12 - s.hit * 0.14, x: s.hit * 8 }; P.tail = { r: sin(t * 1.9) * 0.14 - s.hit * 0.35 - (s.cast || 0) * 0.3 }; P.l2f = { r: -s.hit * 0.6 }; P.l2b = { r: -s.hit * 0.4 }; P.l1f = { r: s.hit * 0.5 }; P.l1b = { r: s.hit * 0.4 }; },
      top(g, fg, t) { const p = fg.at('tail', -62, -90); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3 + 0.12 * sin(t * 2); g.drawImage(GLOW('#58e8c8'), p[0] - 40, p[1] - 40, 80, 80); g.restore(); },
    };
  };
  KINDS.tyndael = () => ({
    h: 128, w: 150, fly: 16, parts: [
      { id: 'wb', live: 'wingB' }, { id: 'crown', live: 'crown' },
      { id: 'feet', b: [T([[-9, -24, 4.4], [-11, -8, 3], [-6, -4, 3]], {}), T([[9, -24, 4.4], [8, -8, 3], [13, -4, 3]], {})], m: [{ c: '#ff9a34', tex: 'none', glow: '#ff7a1a', eg: () => 0.5 }], piv: [0, -26] },
      { id: 'body', b: [E(0, -54, 34, 33, { d: 34 })], m: [{ c: '#ffb23a', c2: '#ff5a14', tex: 'skin', gloss: 0.4, pat: (x, y) => Math.hypot((x - 6) / 34, (y + 56) / 34) * 1.1 + (nz(x * 0.02, y * 0.02) - 0.5) * 0.8, glow: '#ffa030', eg: (x, y) => 0.95 - Math.hypot(x / 34, (y + 54) / 34) * 0.6, ge: 0.75 }], piv: [0, -54], after(g) { g.strokeStyle = '#7a2404'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(10, -44); g.quadraticCurveTo(17, -39, 25, -44); g.stroke(); } },
      { id: 'wf', live: 'wingF' },
    ], eyes: [{ on: 'body', x: 9, y: -57, r: 5.6 }, { on: 'body', x: 25, y: -57, r: 5 }],
    anim(P, t, s) { const b = sin(t * 2.6); P.body = { y: b * 2, r: -s.wind * 0.2 + s.hit * 0.2 }; P.feet = { y: b * 2, r: b * 0.12 - s.hit * 0.4 }; },
    live: {
      crown(g, f, t, s) { g.save(); g.globalCompositeOperation = 'lighter'; const p = f.at('body', 0, -60); g.globalAlpha = 0.55; g.drawImage(GLOW('#ff8a24'), p[0] - 90, p[1] - 90, 180, 180); for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.29, fl = 0.8 + 0.34 * sin(t * 9 + i * 2.1 + k) + s.wind * 0.6, l = (44 - k * 11) * fl * (1 - Math.abs(i - 4) * 0.07), bx = p[0] + cos(a) * 24, by = p[1] + sin(a) * 24, tx = bx + cos(a) * l + sin(t * 6 + i) * 5, ty = by + sin(a) * l, w = 8.5 - k * 2.2; g.globalAlpha = [0.5, 0.6, 0.8][k]; g.fillStyle = ['#ff4a10', '#ff9a24', '#ffe890'][k]; g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(bx - w * 1.1 + (tx - bx) * 0.5, by + (ty - by) * 0.4, tx, ty); g.quadraticCurveTo(bx + w * 1.2 + (tx - bx) * 0.4, by + (ty - by) * 0.4, bx + w, by); g.fill(); } g.restore(); },
      wingB(g, f, t, s) { flutter(g, t + 0.3, s, -14, -66, 0.8, 1); }, wingF(g, f, t, s) { flutter(g, t, s, -12, -58, 1, 0); },
    },
  });
  function flutter(g, t, s, x, y, k, far) { const a = sin(t * 7) * 0.45 - s.hit * 0.5; g.save(); g.translate(x, y + sin(t * 2.6) * 2); g.rotate((far ? -2.35 : -2.9) + a * (far ? 0.7 : 1)); g.scale(k, k); const r = g.createLinearGradient(0, 0, 86, 0); r.addColorStop(0, '#ff8a3a'); r.addColorStop(0.35, '#e8407a'); r.addColorStop(0.68, '#8a48d8'); r.addColorStop(1, '#3ab8e8'); g.fillStyle = r; g.globalAlpha = far ? 0.7 : 0.92; g.beginPath(); g.moveTo(0, -3); g.bezierCurveTo(22, -38, 70, -40, 88, -16); g.bezierCurveTo(80, -4, 72, 0, 74, 12); g.bezierCurveTo(56, 12, 52, 20, 46, 26); g.bezierCurveTo(28, 24, 10, 14, 0, 4); g.fill(); g.strokeStyle = 'rgba(255,230,190,.65)'; g.lineWidth = 1.4; [[84, -16], [72, 10], [46, 24], [60, -30]].forEach(p => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(p[0] * 0.5, p[1] * 0.3 - 6, p[0], p[1]); g.stroke(); }); g.fillStyle = 'rgba(255,245,200,.75)'; [[66, -16, 5], [54, 6, 4], [38, -12, 4.5]].forEach(p => { g.beginPath(); g.arc(p[0], p[1], p[2], 0, TAU); g.fill(); }); g.restore(); }

  /* ================= creatures of the air ================= */
  const byrd = o => () => {
    const S = o.s || 1, fe = { c: o.c, c2: o.c2, tex: 'feather', s: 11 * S, pat: (x, y) => ss(-60, -34, y) * 0.8 + (nz(x * 0.02, y * 0.02) - 0.5) * (o.feral ? 1.5 : 0.7) }, lg = { c: o.leg, c2: '#6a4410', tex: 'plate', s: 5, gloss: 0.4 };
    const foot = (x, z, id) => ({ id, b: [T([[x - 2, -46, 9, z], [x + 2, -30, 5, z], [x - 1, -4, 3.4, z]], { m: 1 }), E(x - 3, -46, 11, 12, { m: 0, z }), ...[-0.5, 0.1, 0.6].map(a => T([[x, -4, 3.2, z + 2], [x + 9 * cos(a), -4 + 3 * a, 2.6, z + 4], [x + 18 * cos(a), -1 + 4 * a, 1.2, z + 3]], { m: 1, k: 2 })), T([[x, -4, 2.8, z], [x - 11, -1, 1.2, z]], { m: 1, k: 2 })], m: [fe, lg], k: 4, piv: [x, -44] });
    const wing = (id, far) => ({ id, box: [-124, -132, 40, 8], piv: [4, -88], draw(g, L) { const c1 = far ? mix(o.w1, o.w2, 0.5) : o.w1; for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) { const u = i / (8 - r), a = Math.PI * (0.96 - u * 0.36) + r * 0.05, l = (r === 0 ? 100 - u * 34 : r === 1 ? 66 - u * 16 : 42 - u * 8) * (o.feral ? 0.82 + hash(i * 3 + r) * 0.3 : 1), x = 4 - u * (r === 0 ? 34 : 28), y = -96 + u * 20 + r * 4; quill(g, x, y, a, l, (r === 0 ? 8.6 : 8) * (1 - r * 0.08), r === 2 ? mix(c1, '#ffffff', 0.12) : c1, o.w2, L, r === 0 ? o.tip : null); } } });
    return {
      h: (o.horn ? 168 : 150) * S, w: 150, scale: S, parts: [
        wing('wb', 1), { id: 'tail', box: [-108, -84, -14, -20], piv: [-28, -56], draw(g, L) { for (let i = 0; i < 6; i++) quill(g, -24, -56, Math.PI - 0.32 + i * 0.13, 76 - Math.abs(i - 2.5) * 5, 7.5, o.w1, o.w2, L, o.tip); } },
        foot(-4, -8, 'fb'), foot(12, 6, 'ff'),
        { id: 'body', b: [E(-6, -66, 36, 29, { r: -0.42, d: 30 }), E(12, -80, 25, 25, { d: 27 }), T([[18, -88, 19], [27, -108, 14], [32, -122, 13]], {})], m: [fe], k: 14, rag: 0.7, piv: [0, -50] },
        { id: 'jaw', on: 'head', b: [T([[44, -121, 4.6, 4], [58, -117, 3, 4], [66, -115, 1.4, 4]], {})], m: [{ c: o.beak, c2: '#7a3c0a', tex: 'none', gloss: 0.6 }], piv: [42, -122] },
        ...(o.horn ? [{ id: 'horns', on: 'head', b: [0, 1, 2, 3, 4].map(i => { const a = -2.42 + i * 0.36; return T(curve([[34 + cos(a) * 10, -128 + sin(a) * 9, 4.6, 4 - Math.abs(i - 2) * 2], [34 + cos(a) * 27, -128 + sin(a) * 27, 3.6, 4], [34 + cos(a - 0.12) * 45, -128 + sin(a - 0.12) * 44, 1.5, 2]], 4), { k: 2 }); }), m: [{ c: o.horn, c2: mix(o.horn, '#2a0408', 0.6), tex: 'wood', gloss: 1, sharp: 12, pat: (x, y) => ss(-150, -128, y), glow: o.film, eg: () => 0.2 }], piv: [34, -124] }] : []),
        { id: 'head', b: [E(34, -124, 17, 15, { d: 16 }), T(curve([[44, -127, 7, 5], [58, -127, 5.4, 6], [70, -121, 3, 6], [71, -114, 1.2, 5]], 4), { m: 1, k: 3 })].concat(o.horn ? [] : [E(38, -133, 12, 4.4, { r: 0.2, z: 9, d: 7 })]), m: [Object.assign({}, fe, { s: 7, amp: 0.6 }), { c: o.beak, c2: mix(o.beak, '#3a1604', 0.6), tex: 'none', gloss: 0.7, pat: (x) => ss(58, 72, x) }], k: 6, rag: 0.4, piv: [28, -116], after(g) { g.strokeStyle = 'rgba(40,14,4,.7)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(44, -121.5); g.quadraticCurveTo(56, -120, 66, -117.5); g.stroke(); g.fillStyle = '#2a1004'; g.beginPath(); g.ellipse(53, -129, 1.8, 1, 0.1, 0, TAU); g.fill(); } }, wing('wf', 0),
      ], eyes: [{ on: 'head', x: 40, y: -126.5, r: 4.4, c: o.eye, lo: '#4a1a04', rot: 0.1 }],
      anim(P, t, s) { const b = sin(t * 2.2), fl = sin(t * 13); P.body = { y: b * 1.6 - s.wind * 9, r: b * 0.02 - s.wind * 0.22 + s.hit * 0.36 }; P.head = { y: b * 1.8 - s.wind * 13, r: (Math.floor(t * 0.7) % 3 === 1 ? 0.1 : 0) + sin(t * 0.8) * 0.05 + s.hit * 0.4 - s.wind * 0.14, x: s.hit * 22 - s.wind * 7 }; P.jaw = { r: s.wind * 0.42 + s.hurt * 0.3 + Math.max(0, sin(t * 0.7)) ** 20 * 0.3 }; const up = s.wind * 1.7 - s.hit * 0.6, k = Math.max(s.wind, s.hurt, s.hit); P.wf = { r: 0.24 + b * 0.05 + up + fl * 0.14 * k, y: P.body.y, on: null }; P.wb = { r: 0.44 + b * 0.05 + up * 0.9 + fl * 0.12 * k, y: P.body.y }; P.tail = { r: -b * 0.06 + s.hit * 0.3, y: P.body.y }; P.ff = { r: -s.wind * 0.3 + s.hit * -0.6 }; P.fb = { r: s.hit * 0.4 }; },
    };
  };
  KINDS.albali_byrd = byrd({ c: '#f4f0e4', c2: '#c4bca8', w1: '#fbf8ee', w2: '#a8a294', tip: '#c04038', horn: '#d83a34', film: '#ff8a80', beak: '#f0a830', leg: '#e0a038', eye: '#ffb84a' });
  KINDS.kuni_byrd_wild = byrd({ c: '#96713a', c2: '#e2c88a', w1: '#a47c42', w2: '#3e2a14', tip: '#2c1c0e', beak: '#e8b04a', leg: '#c8923a', eye: '#ffd84a', s: 1.02 });
  KINDS.albali_villtur = byrd({ c: '#8c8070', c2: '#3c3430', w1: '#857866', w2: '#241c1c', tip: '#7a1418', horn: '#9c1c20', film: '#ff3a28', beak: '#a82a22', leg: '#7a5a3a', eye: '#ff4a2a', feral: 1 });
  KINDS.lutut = () => {
    const sk = { c: '#5a5672', c2: '#262334', tex: 'carved', gloss: 0.22, sharp: 14, glow: '#b8a4ff', ge: 0.34, pat: (x, y) => ss(-70, -34, y) * 0.8 }, horn = { c: '#d8ceb8', c2: '#6a5c50', tex: 'wood', gloss: 0.5 };
    const wing = (id, far) => ({ id, box: [-150, -206, 40, -30], piv: [-2, -92], draw(g, L) {
      const j = [-52, -176], tips = [[-146, -186], [-142, -128], [-112, -78], [-66, -52]], r = g.createLinearGradient(-20, -180, -90, -50); r.addColorStop(0, css(L.tone(far ? '#4a4460' : '#6c6490', 0.9))); r.addColorStop(0.6, css(L.tone(far ? '#322c46' : '#4c4468', 0.55))); r.addColorStop(1, css(L.tone('#241f34', 0.25)));
      g.fillStyle = r; g.beginPath(); g.moveTo(0, -96); g.quadraticCurveTo(-20, -150, j[0], j[1]); g.quadraticCurveTo(-100, -200, tips[0][0], tips[0][1]); for (let i = 1; i < 4; i++) { const a = tips[i - 1], b = tips[i]; g.quadraticCurveTo((a[0] + b[0]) / 2 + 22, (a[1] + b[1]) / 2 + 4, b[0], b[1]); } g.quadraticCurveTo(-34, -60, -4, -72); g.fill();
      g.save(); g.clip(); g.strokeStyle = css(L.tone('#a898d8', 0.8), 0.25); g.lineWidth = 1; for (let i = 0; i < 40; i++) { const x = -140 + hash(i) * 130, y = -190 + hash(i * 5) * 130; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y + 12, x + 3, y + 24); g.stroke(); } g.restore();
      const B = (p, w) => { FX.ribbon(g, p, w, w * 0.4); }; g.fillStyle = css(L.tone('#3a3448', 0.4)); const bones = [FX.quad(0, -94, -18, -148, j[0], j[1], 12)].concat(tips.map((q, i) => FX.quad(j[0], j[1], (j[0] + q[0]) / 2 - 6, (j[1] + q[1]) / 2 - 12 + i * 3, q[0], q[1], 14))); bones.forEach((p, i) => B(p, i ? 5 : 12)); g.fillStyle = css(L.tone('#8a82a8', 1)); bones.forEach((p, i) => B(p.map(q => [q[0] + L.dir * 0.8, q[1] - 1.2]), i ? 2 : 6)); g.fillStyle = css(L.tone('#e0d4bc', 1)); g.beginPath(); g.moveTo(-50, -178); g.lineTo(-44, -196); g.lineTo(-57, -182); g.fill();
    } });
    return {
      h: 190, w: 236, parts: [
        wing('wb', 1), { id: 'tail', b: [T(curve([[-50, -58, 19], [-86, -52, 12], [-116, -66, 9], [-132, -88, 7]], 5), {}), E(-136, -100, 14, 13, { z: 4 }), ...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = i / 7 * TAU; return T([[-136 + cos(a) * 9, -100 + sin(a) * 9, 5, 6], [-136 + cos(a) * 27, -100 + sin(a) * 26, 1.2, 4]], { m: 1, k: 2 }); })], m: [sk, horn], piv: [-52, -58] },
        ...[[-26, -8, 'l1b'], [30, -8, 'l2b']].map(l => leg(l[0], l[1], l[2])),
        { id: 'body', b: [T(curve([[-54, -58, 25], [-20, -70, 40], [22, -76, 42], [46, -82, 32]], 5), {})], m: [sk], k: 12, piv: [0, -50] },
        ...[[-38, 10, 'l1f'], [18, 12, 'l2f']].map(l => leg(l[0], l[1], l[2])),
        { id: 'jaw', b: [T(curve([[42, -60, 19], [76, -48, 19, 3], [108, -52, 12, 3], [120, -64, 5, 2]], 4), {})], m: [sk], piv: [48, -72], after(g, L) { g.save(); g.scale(1, -1); teeth(g, 62, 64, 120, 68, 10, 15, L); g.restore(); } },
        { id: 'head', b: [T(curve([[40, -92, 32], [70, -98, 29], [102, -92, 18], [122, -86, 9]], 5), {}), E(80, -116, 17, 7, { r: 0.2, z: 16 }), T(curve([[46, -118, 9, 4], [34, -142, 6, 2], [44, -164, 1.6, 0]], 5), { m: 1, k: 4 }), T(curve([[64, -122, 8, 12], [58, -146, 5.4, 10], [70, -164, 1.5, 8]], 5), { m: 1, k: 4 })], m: [sk, horn], k: 10, piv: [40, -88], after(g, L) { const r = g.createLinearGradient(0, -86, 0, -56); r.addColorStop(0, '#5c0f1c'); r.addColorStop(1, '#0e0308'); g.fillStyle = r; g.beginPath(); g.moveTo(46, -72); g.quadraticCurveTo(86, -80, 128, -84); g.quadraticCurveTo(104, -50, 56, -54); g.fill(); teeth(g, 58, -76, 126, -84, 12, 17, L, -1); } },
        wing('wf', 0),
      ], eyes: [{ on: 'head', x: 82, y: -104, r: 7.4, c: '#ffd23a', lo: '#7a3a00', slit: 1, sq: 0.86, rot: 0.15 }],
      anim(P, t, s) { const b = sin(t * 1.7); P.body = { y: b * 2, r: -s.wind * 0.06 }; P.head = { y: b * 3 - s.wind * 4, x: s.hit * 18 - s.wind * 10, r: b * 0.03 - s.wind * 0.2 + s.hit * 0.12 }; P.jaw = { x: P.head.x, y: P.head.y, r: P.head.r + 0.04 + Math.max(0, sin(t * 1.7 + 1)) * 0.06 + s.wind * 0.55 - s.hit * 0.1 }; P.wf = { r: b * 0.08 - 0.05 + s.wind * 0.35 - s.hit * 0.55 }; P.wb = { r: b * 0.07 + 0.26 + s.wind * 0.3 - s.hit * 0.5 }; P.tail = { r: sin(t * 1.7 - 1) * 0.1 - s.hit * 0.25 }; P.l2f = { r: -s.hit * 0.3 }; P.l1f = { r: s.hit * 0.25 }; },
    };
    function leg(x, z, id) { return { id, b: [T([[x, -46, 16, z], [x + 6, -22, 11, z], [x + 2, -8, 8, z]], {}), E(x + 8, -5, 14, 6, { z: z + 3, d: 8 }), ...[0, 1, 2].map(i => T([[x + 14 + i * 3, -5 + i, 3, z + 7], [x + 24 + i * 2, -1, 1, z + 6]], { m: 1, k: 2 }))], m: [sk, horn], k: 6, piv: [x, -46] }; }
  };

  /* ================= the great serpents ================= */
  const naga = o => fg => {
    const sk = { c: o.c, c2: o.belly, tex: 'scale', s: 11, gloss: 0.7, sharp: 14, pat: (x, y, nx, ny) => ss(0.25, 0.7, ny) * 0.8, glow: o.lit, eg: (x, y) => { const a = nz(x * 0.012, y * 0.012); return ss(0.62, 0.7, a) * 0.7; }, ge: o.lit ? 0.7 : 0 }, bone = { c: o.spine, c2: mix(o.spine, '#201808', 0.5), tex: 'wood', gloss: 0.5, glow: o.lit, eg: () => 0.4, ge: o.lit ? 0.6 : 0 };
    const n = clamp(fg.heads || 3, 1, 5), parts = [], HN = [[-34, -80, 0.84, -0.2, 'far'], [30, -74, 0.94, 0.34, 'low'], [0, -92, 1.12, 0, 'main'], [-60, -70, 0.7, -0.45, 'x'], [46, -60, 0.72, 0.6, 'y']].slice(0, n).sort((a, b) => a[2] - b[2]);
    parts.push({ id: 'tail', b: [T(curve([[-70, -24, 24], [-116, -20, 17], [-150, -34, 12], [-166, -62, 9], [-158, -88, 6]], 6), {})].concat(o.club ? [E(-158, -96, 19, 18, { z: 4 }), ...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = i / 7 * TAU; return T([[-158 + cos(a) * 13, -96 + sin(a) * 13, 6, 8], [-158 + cos(a) * 32, -96 + sin(a) * 31, 1.4, 5]], { m: 1, k: 2 }); })] : [T([[-158, -88, 6, 2], [-176, -112, 2, 0]], { m: 1 }), T([[-158, -88, 6, 2], [-138, -114, 2, 0]], { m: 1 })]), m: [sk, bone], piv: [-76, -24] });
    parts.push({ id: 'coilB', b: [T(curve([[-86, -30, 30], [-40, -62, 34], [24, -66, 34], [72, -40, 30]], 6), {})], m: [sk], k: 8, piv: [0, 0] });
    HN.forEach(([x, y, k, a, id], i) => {
      const N = 'n' + i, on = null;
      parts.push({ id: 'j' + i, on: N, hd: [k], b: [T(curve([[58, -166, 11], [82, -156, 10], [104, -160, 5]], 4), {})], m: [sk], piv: [56, -170], after(g, L) { g.save(); g.scale(1, -1); teeth(g, 72, 164, 103, 164, 6, 9, L); g.restore(); } });
      parts.push({ id: N, on, base: [x, y, k, a], k: 9, piv: [0, 0], b: [T(curve([[0, 20, 25], [-22, -34, 23], [-18, -92, 20], [10, -140, 18], [40, -168, 19]], 7), {}), T(curve([[36, -174, 23], [62, -178, 21], [90, -172, 14], [112, -168, 7]], 5), {}), E(66, -194, 13, 6, { r: 0.2, z: 12 }), ...[0, 1, 2, 3, 4, 5].map(q => { const u = q / 5, px = lerp(-38, 20, u * u) - sin(u * 3) * 6, py = lerp(-20, -186, u); return T([[px + 9, py, 8, -4], [px - 15, py - 14, 1.6, -6]], { m: 1, k: 5 }); }), T([[40, -192, 7, 4], [20, -216, 1.8, 0]], { m: 1, k: 3 }), T([[54, -196, 6, 8], [40, -222, 1.6, 4]], { m: 1, k: 3 })], m: [sk, bone], after(g, L) { const r = g.createLinearGradient(0, -170, 0, -150); r.addColorStop(0, '#5a1020'); r.addColorStop(1, '#0e0308'); g.fillStyle = r; g.beginPath(); g.moveTo(60, -164); g.quadraticCurveTo(88, -168, 116, -166); g.quadraticCurveTo(96, -150, 64, -154); g.fill(); teeth(g, 68, -164, 115, -166, 8, 12, L); g.fillStyle = '#0a0608'; g.beginPath(); g.ellipse(108, -174, 2.6, 1.6, 0.2, 0, TAU); g.fill(); } });
    });
    parts.push({ id: 'coilF', b: [T(curve([[-92, -26, 27], [-46, -20, 31, 10], [16, -22, 33, 16], [70, -26, 29, 10], [96, -44, 22, 0], [78, -62, 17, -8]], 6), {}), ...[-70, -44, -18, 8, 34, 60].map(x => T([[x, -46, 7, 22], [x - 8, -62, 1.6, 20]], { m: 1, k: 4 }))], m: [sk, bone], k: 6, piv: [0, 0] });
    return {
      h: 300, w: 270, parts, eyes: HN.map((q, i) => ({ on: 'n' + i, x: 72, y: -182, r: 6.6, c: o.eye, lo: o.eyeLo, slit: 1, sq: 0.9, rot: 0.15, d: i * 1.1 })),
      anim(P, t, s) { const b = sin(t * 1.2); P.coilF = { sy: 1 + b * 0.02 }; P.coilB = { sy: 1 + b * 0.024 }; P.tail = { r: sin(t * 1.3) * 0.12 }; HN.forEach(([x, y, k, a, id], i) => { const ph = i * 1.9, lead = i === HN.length - 1 ? 1 : 0.6, w = s.wind * lead, h = s.hit * lead; P['n' + i] = { x: x + h * 26 - w * 12, y: y + b * 2, r: a + sin(t * 1.1 + ph) * 0.07 - w * 0.26 + h * 0.44 - s.hurt * 0.12, sx: k, sy: k * (1 + sin(t * 1.4 + ph) * 0.012) }; P['j' + i] = { r: 0.05 + Math.max(0, sin(t * 0.9 + ph)) ** 4 * 0.2 + w * 0.6 - h * 0.05 + (s.cast || 0) * 0.5 }; }); },
      top(g, f, t, s) { HN.forEach((q, i) => { const k = (t * 0.6 + i * 0.37) % 1; if (k > 0.3 || s.wind > 0.2) return; const p = f.at('n' + i, 112, -162), e = f.at('n' + i, 112 + 26 * sin(k / 0.3 * Math.PI), -158 + 4 * sin(t * 26)); g.strokeStyle = '#e0406a'; g.lineWidth = 2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(e[0], e[1]); g.lineTo(e[0] + 7, e[1] - 4); g.moveTo(e[0], e[1]); g.lineTo(e[0] + 7, e[1] + 4); g.stroke(); }); },
    };
  };
  KINDS.su_naga = naga({ c: '#25708f', belly: '#a8e0d8', spine: '#7af0f0', lit: '#3ae0f0', eye: '#e8ff7a', eyeLo: '#2a5a10' });
  KINDS.ular_naga = naga({ c: '#5f7f3a', belly: '#d8c884', spine: '#e0d0a0', club: 1, eye: '#ffb03a', eyeLo: '#6a2404' });

  /* ================= keeping and drawing ================= */
  const glows = {}; function GLOW(c) { return glows[c] || (glows[c] = K.glowDot(c, 64)); } BE.glow = GLOW;
  let puff = null; function PUFF() { return puff || (puff = K.puff(7)); } BE.puff = PUFF;
  const store = new Map();
  BE.kindOf = sp => /_eikar$/.test(sp) ? 'eikar' : KINDS[sp] ? sp : null;
  BE.get = function (species, o) {
    const kind = BE.kindOf(species) || 'eikar', key = [kind, o.guardian || '', o.side || 1, o.key, o.heads || '', o.q || 1.1].join('|'); let f = store.get(key); if (f) { store.delete(key); store.set(key, f); return f; }
    f = KINDS[kind](o); f.side = o.side || 1; f.L = o.L; f.P = {}; f.by = {}; const q = o.q || 1.1;
    f.parts.forEach(p => { if (p.live) return; const s = p.draw ? SC.brush(p, o.L, q, f.side) : SC.bake(p, o.L, q, f.side); p.s = s; f.by[p.id] = p; });
    f.parts.forEach(p => { f.by[p.id] = p; });
    /* a part marked `before` is drawn just before the part it hangs on */
    f.parts.filter(p => p.before).forEach(p => { f.parts.splice(f.parts.indexOf(p), 1); f.parts.splice(f.parts.findIndex(z => z.id === p.before), 0, p); });
    f.part = id => f.by[id].s;
    f.mat = id => { const p = f.by[id], a = f.P[id] || {}, on = a.on || p.on; let m = on ? f.mat(on) : [1, 0, 0, 1, 0, 0]; const px = p.piv ? p.piv[0] : 0, py = p.piv ? p.piv[1] : 0, r = a.r || 0, sx = a.sx == null ? 1 : a.sx, sy = a.sy == null ? 1 : a.sy, c = Math.cos(r), s = Math.sin(r); const A = [c * sx, s * sx, -s * sy, c * sy]; const e = px + (a.x || 0) - A[0] * px - A[2] * py, h = py + (a.y || 0) - A[1] * px - A[3] * py; return [m[0] * A[0] + m[2] * A[1], m[1] * A[0] + m[3] * A[1], m[0] * A[2] + m[2] * A[3], m[1] * A[2] + m[3] * A[3], m[0] * e + m[2] * h + m[4], m[1] * e + m[3] * h + m[5]]; };
    f.at = (id, x, y) => { const m = f.mat(id); return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; };
    store.set(key, f); while (store.size > 26) store.delete(store.keys().next().value);
    return f;
  };
  BE.draw = function (g, f, t, s) {
    s.wind = s.wind || 0; s.hit = s.hit || 0; s.hurt = s.hurt || 0;
    if (f.scale) { g.save(); g.scale(f.scale, f.scale); }
    f.anim(f.P, t, s);
    f.parts.forEach(p => {
      if (p.hide) return;
      if (p.live) { f.live[p.live](g, f, t, s, f.L); return; }
      const m = f.mat(p.id); g.save(); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); g.drawImage(p.s.c, p.s.x, p.s.y, p.s.w, p.s.h);
      for (const e of f.eyes) if (e.on === p.id) { const k = (t * 0.31 + (e.d || 0) * 0.13 + (f.seed || 0)) % 1; eye(g, e, Math.max(k > 0.965 ? 1 : 0, s.hurt > 0.3 ? 0.75 : 0), f.L.dir * f.side); }
      g.restore();
    });
    if (f.top) f.top(g, f, t, s, f.L);
    if (f.scale) g.restore();
  };
})();

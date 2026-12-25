// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Match visual: AIR AND WEATHER
   The air has something in it. Low mist slides over the ground, and
   each place has its own weather: seeds and pollen on the plains,
   falling leaves and fireflies in the forest, snow in the mountains,
   blown sand in the desert, sea rain, embers and ash, slow spores.
   Every mote is worked out from its number and the time, so nothing
   is stored and nothing piles up.
   Delete this file (and its <script> line) to remove it.
   ============================================================ */
(function () {
  'use strict';
  const FX = DYA.matchFx;
  if (!FX) return;
  const TAU = Math.PI * 2;

  const AIR = {
    plains: [{ k: 'fluff', n: 34 }, { k: 'pollen', n: 40 }],
    forest: [{ k: 'leaf', n: 20 }, { k: 'firefly', n: 30 }, { k: 'pollen', n: 24 }],
    mountain: [{ k: 'snow', n: 120 }],
    desert: [{ k: 'sand', n: 60 }, { k: 'pollen', n: 24 }],
    ocean: [{ k: 'rain', n: 70 }, { k: 'spray', n: 26 }],
    eldi_aagac: [{ k: 'ember', n: 58 }, { k: 'ash', n: 44 }],
    elsharyn: [{ k: 'spore', n: 60 }, { k: 'firefly', n: 16 }],
    arpeggio: [{ k: 'pollen', n: 46 }, { k: 'petal', n: 16 }],
    spire_cliffs: [{ k: 'sand', n: 26 }, { k: 'pollen', n: 40 }],
  };
  function airFor(T, P) {
    if (AIR[T.id]) return AIR[T.id];
    return P && P.moss ? AIR.elsharyn : P && P.ember ? AIR.eldi_aagac : P && P.leaf ? AIR.forest : P && P.snow ? AIR.mountain : P && P.dunes ? AIR.desert : P && P.sea ? AIR.ocean : P && P.spiky ? AIR.spire_cliffs : P && P.flag ? AIR.arpeggio : AIR.plains;
  }
  const GLOW = { firefly: '#e8f58a', spore: '#7af0dc', ember: '#ff9a3a', pollen: '#ffe6a8' };
  const h1 = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  /* a long, seamless bank of mist, painted once in the colour of the place */
  const banks = {};
  function bank(col) {
    const key = col.join(); if (banks[key]) return banks[key];
    const c = banks[key] = document.createElement('canvas'); c.width = 1536; c.height = 128; const g = c.getContext('2d'), css = a => 'rgba(' + col.map(Math.round).join() + ',' + a + ')';
    for (let i = 0; i < 80; i++) { const x = h1(i) * 512, y = 40 + h1(i + 90) * 54, r = 20 + h1(i + 200) * 40; for (const q of [-512, 0, 512, 1024, 1536]) { const gr = g.createRadialGradient(x + q, y, 0, x + q, y, r); gr.addColorStop(0, css(0.13)); gr.addColorStop(1, css(0)); g.fillStyle = gr; g.fillRect(x + q - r, y - r, r * 2, r * 2); } }
    return c;
  }
  function mist(ctx, R, M, t, rows, k) {
    const P = R.pic && R.pic.P; if (!P || !P.mist) return; const W = M.world.w, H = M.world.h * (R.KY || 1), B = bank(P.mist);
    rows.forEach((f, i) => {
      const w = 1100 + i * 160, h = 190, sp = 9 + i * 5, y = H * f - h / 2, off = ((t * sp + i * 340) % w + w) % w, breath = 0.75 + 0.25 * Math.sin(t * 0.22 + i * 2);
      ctx.globalAlpha = Math.min(1, P.mistA * k * breath); const tw = (W + 600) / w; ctx.drawImage(B, (512 - off / w * 512) % 512, 0, Math.min(1024, tw * 512), 128, -300, y, Math.min(2, tw) * w, h);
    });
    ctx.globalAlpha = 1;
  }

  FX.register({
    id: 'ambientMotes', name: 'Air and weather', heavy: true,
    desc: 'Mist, drifting seeds, falling leaves, snow, rain, sand or embers, by terrain.',
    under(ctx, R, M, env) { mist(ctx, R, M, FX.reducedMotion ? 0 : env.t, [0.16, 0.5, 0.86], 3.2); },
    world(ctx, R, M, env) {
      const t = FX.reducedMotion ? env.t * 0.25 : env.t, KY = R.KY || 1, W = M.world.w + 260, H = M.world.h * KY + 160, X0 = -130, Y0 = -110, SPR = DYA.sprites, few = env.cw < 700 ? 0.55 : 1;
      mist(ctx, R, M, t * 1.5, [0.3, 0.74], 1.7);
      for (const A of airFor(M.terrain, R.pic && R.pic.P)) {
        const n = Math.round(A.n * few), K = A.k, img = GLOW[K] ? SPR.glow(GLOW[K]) : null;
        if (img) ctx.globalCompositeOperation = 'lighter';
        if (K === 'rain') { ctx.strokeStyle = 'rgba(214,234,246,0.34)'; ctx.lineWidth = 1.2; ctx.beginPath(); }
        if (K === 'sand') { ctx.strokeStyle = 'rgba(255,232,186,0.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); }
        if (K === 'snow' || K === 'spray' || K === 'fluff') { ctx.fillStyle = '#fffdf4'; }
        for (let i = 0; i < n; i++) {
          const a = h1(i + K.length * 100), b = h1(i * 3 + 7 + K.length), c = h1(i * 7 + 31), wrap = (v, m) => ((v % m) + m) % m;
          if (K === 'rain') { const x = X0 + wrap(a * W + t * 90, W), y = Y0 + wrap(b * H + t * (620 + c * 160), H); ctx.moveTo(x, y); ctx.lineTo(x - 3.4, y - 24); continue; }
          if (K === 'sand') { const x = X0 + wrap(a * W + t * (190 + c * 190), W), y = Y0 + b * H + Math.sin(t * 2 + i) * 9, L = 16 + c * 40; ctx.moveTo(x, y); ctx.quadraticCurveTo(x - L / 2, y + Math.sin(t * 3 + i) * 3, x - L, y + 1); continue; }
          if (K === 'snow') { const x = X0 + wrap(a * W + t * (20 + c * 26) + Math.sin(t * 0.8 + i) * 18, W), y = Y0 + wrap(b * H + t * (34 + c * 46), H), s = 1.1 + c * 2.1; ctx.globalAlpha = 0.35 + c * 0.5; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); continue; }
          if (K === 'leaf' || K === 'petal' || K === 'ash') {
            const x = X0 + wrap(a * W + t * (16 + c * 22) + Math.sin(t * 1.1 + i) * 30, W), y = Y0 + wrap(b * H + t * (18 + c * 20), H), turn = t * (1 + c * 2) + i, sz = K === 'ash' ? 1.8 : 4.2 + c * 2.4;
            ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(turn * 0.7) * 1.2 + i); ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(turn))); ctx.globalAlpha = K === 'ash' ? 0.5 : 0.9;
            ctx.fillStyle = K === 'ash' ? '#a89a94' : K === 'petal' ? ['#f3d9b0', '#e8a88a', '#fff0d8'][i % 3] : ['#c8862e', '#a8542a', '#d8b04a', '#7d8a34'][i % 4]; ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.quadraticCurveTo(0, -sz * 0.75, sz, 0); ctx.quadraticCurveTo(0, sz * 0.75, -sz, 0); ctx.fill(); if (K === 'leaf') { ctx.strokeStyle = 'rgba(60,30,10,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.lineTo(sz, 0); ctx.stroke(); } ctx.restore(); continue;
          }
          const up = K === 'ember' ? -46 : K === 'spore' ? -9 : K === 'spray' ? -5 : -2, dr = K === 'ember' ? 16 : K === 'fluff' ? 26 : K === 'spray' ? 34 : 7;
          const x = X0 + wrap(a * W + t * dr * (0.6 + c) + Math.sin(t * 0.7 + i) * 24, W), y = Y0 + wrap(b * H + t * up * (0.6 + c) + Math.cos(t * 0.6 + i * 1.7) * 15, H), tw = 0.3 + 0.7 * Math.abs(Math.sin(t * (0.7 + a) + i));
          if (img) { const s = (K === 'pollen' ? 2.6 : K === 'ember' ? 4.4 : 6) * (0.7 + c * 0.7); ctx.globalAlpha = tw * (K === 'pollen' ? 0.75 : 0.95); ctx.drawImage(img, x - s, y - s, s * 2, s * 2); }
          else { ctx.globalAlpha = 0.5 * tw; ctx.beginPath(); ctx.arc(x, y, 1.2 + c * 1.5, 0, TAU); ctx.fill(); if (K === 'fluff') { ctx.globalAlpha *= 0.4; ctx.beginPath(); ctx.arc(x, y, 3.4 + c * 2, 0, TAU); ctx.fill(); } }
        }
        if (K === 'rain' || K === 'sand') ctx.stroke();
        /* rain strikes the ground */
        if (K === 'rain') { ctx.strokeStyle = 'rgba(230,244,250,0.5)'; ctx.lineWidth = 1; for (let i = 0; i < 26 * few; i++) { const q = t * 1.7 + i * 0.37, f = q % 1, s = Math.floor(q) * 7 + i; ctx.globalAlpha = 1 - f; ctx.beginPath(); ctx.ellipse(h1(s) * (W - 260), h1(s + 50) * (H - 160), 1 + f * 8, 0.4 + f * 3, 0, 0, TAU); ctx.stroke(); } }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
    },
  });
})();

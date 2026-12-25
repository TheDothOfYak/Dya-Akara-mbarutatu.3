// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   DYA'AKARA — engine/sprites.js
   Animated procedural placeholder sprites.

   Per creator's direction:
   - beast-like creatures  → a small four-legged animal rig
   - humanoid creatures    → a small two-legged, two-armed acorn rig
   Species features (wings, extra heads, shells, horns, vines,
   flame…) are layered onto those base rigs so every creature
   reads distinctly while staying an honest placeholder.

   Animation states: idle / walk / run / attack / hit / death /
   dormant + one special per signature behavior.
   Shader treatments per design doc: magical shimmer, per-creature
   bioluminescence, tether fade (alpha handled by caller).
   ============================================================ */
(function () {
  'use strict';
  const SPR = {};
  const TAU = Math.PI * 2;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }
  SPR.shade = shade;

  /* hue-rotate + lighten a hex color (for per-individual coat drift) */
  function hueShift(hex, deg, light) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    h = (h + deg / 360 + 1) % 1;
    l = Math.max(0.05, Math.min(0.92, l + light / 100));
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (tc) => {
      tc = (tc + 1) % 1;
      if (tc < 1 / 6) return p + (q - p) * 6 * tc;
      if (tc < 1 / 2) return q;
      if (tc < 2 / 3) return p + (q - p) * (2 / 3 - tc) * 6;
      return p;
    };
    const to = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
    return '#' + ((to(f(h + 1 / 3)) << 16) | (to(f(h)) << 8) | to(f(h - 1 / 3))).toString(16).padStart(6, '0');
  }
  SPR.hueShift = hueShift;

  /* ============ small painted pictures shared by every effect ============
     made once, then copied: far cheaper than building a gradient each time */
  const bits = {};
  function bit(key, w, h, fn) {
    let c = bits[key]; if (c) return c;
    c = bits[key] = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c;
  }
  /* a soft round light in this colour (hot in the middle) */
  SPR.glow = function (col) {
    return bit('g' + col, 64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 0, 32, 32, 32), c = String(col).slice(0, 7);
      q.addColorStop(0, '#ffffff'); q.addColorStop(0.12, shade(c, 90) + 'e6'); q.addColorStop(0.32, c + '80'); q.addColorStop(0.62, c + '26'); q.addColorStop(1, c + '00');
      g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    });
  };
  /* the same without the hot middle: a tint of light on the ground */
  SPR.halo = function (col) {
    return bit('h' + col, 64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 0, 32, 32, 32), c = String(col).slice(0, 7);
      q.addColorStop(0, c + 'b0'); q.addColorStop(0.4, c + '58'); q.addColorStop(1, c + '00');
      g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    });
  };
  /* a lump of dust or smoke; v picks one of four shapes */
  SPR.puff = function (col, v) {
    v = (v | 0) & 3;
    return bit('p' + col + v, 64, 64, (g) => {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4 + v * 1.7, d = 4 + ((i * 7 + v * 5) % 13), x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d * 0.8, r = 9 + ((i * 5 + v * 3) % 9);
        const q = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r), c = String(col).slice(0, 7);
        q.addColorStop(0, shade(c, i % 3 ? 14 : 34) + '3c'); q.addColorStop(0.6, c + '22'); q.addColorStop(1, c + '00');
        g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
    });
  };
  /* sixteen pictures of a flame, burning in a loop */
  const FN = 16;
  function flameFrame(i, cool) {
    return bit('f' + i + (cool || ''), 40, 60, (g, w, h) => {
      const im = g.createImageData(w, h), D = im.data, ph = i / FN * TAU;
      for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
        const v = 1 - y / h, u = (x - w / 2) / (w / 2);
        const n = Math.sin(v * 7 - ph * 2 + u * 3) * 0.5 + Math.sin(v * 13 - ph * 3 - u * 5 + 2) * 0.32 + Math.sin(v * 21 - ph * 5 + u * 9 + 4) * 0.2;
        const wv = u + Math.sin(v * 5 - ph) * 0.24 * v + n * 0.13 * v, body = Math.sin(Math.PI * Math.pow(Math.min(1, v * 1.02 + 0.06), 0.62)) * 0.82 * (1 - v * 0.42);
        let f = (body - Math.abs(wv)) * 2.4 + n * 0.3 * v; f = Math.max(0, Math.min(1, f)) * Math.min(1, v * 14);
        const a = Math.min(1, f * 2.2), hot = Math.max(0, Math.min(1, f * 1.5 - v * 0.75 + 0.18));
        if (cool) { D[k] = 60 + 190 * hot * hot; D[k + 1] = 150 + 105 * hot; D[k + 2] = 200 + 55 * hot; }
        else { D[k] = 255; D[k + 1] = 74 + 176 * hot; D[k + 2] = 14 + 190 * hot * hot * hot; }
        D[k + 3] = 255 * a * (1 - v * 0.3);
      }
      g.putImageData(im, 0, 0);
    });
  }
  /* x, y: the foot of the flame; s: how tall */
  SPR.flame = function (ctx, x, y, s, t, seed, cool) {
    const n = Math.floor(t * 15 + (seed || 0) * 7.3) % FN;
    ctx.drawImage(flameFrame((n + FN) % FN, cool), x - s * 0.33, y - s, s * 0.66, s);
  };

  /* per-individual species tint, cached — every token wears its own coat */
  const tintCache = {};
  function tintedSpecies(sp, indiv) {
    if (!indiv || (!indiv.hue && !indiv.light)) return sp;
    const key = sp.id + '|' + indiv.hue + '|' + indiv.light;
    let t = tintCache[key];
    if (!t) {
      t = tintCache[key] = Object.assign({}, sp, {
        color: sp.color ? hueShift(sp.color, indiv.hue, indiv.light) : sp.color,
        color2: sp.color2 ? hueShift(sp.color2, indiv.hue * 0.7, indiv.light * 0.6) : sp.color2,
      });
    }
    return t;
  }

  /* identifying markings — spots, a dorsal stripe, a facial blaze, pale
     feet — drawn over the body rigs that can carry them */
  const MARKABLE = { quad: 1, biped: 1, bird: 1, crab: 1, blob: 1, punk: 1 };
  function drawMarking(ctx, o, indiv) {
    if (!indiv || !indiv.marking || indiv.marking === 'none' || !MARKABLE[o.sp.rig || 'quad']) return;
    const r = o.r;
    ctx.save();
    ctx.globalAlpha *= 0.32;
    const dark = shade(o.sp.color || '#8a6f4a', -70), pale = shade(o.sp.color || '#8a6f4a', 80);
    if (indiv.marking === 'spots') {
      ctx.fillStyle = pale;
      for (let i = 0; i < 5; i++) {
        const a = (indiv.markSeed * 0.37 + i * 2.4) % 6.283;
        const rr = ((indiv.markSeed >> (i + 2)) % 7) / 10 + 0.15;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.55 * rr * 1.6, Math.sin(a) * r * 0.4 * rr - r * 0.1, r * 0.11, r * 0.09, 0, 0, TAU);
        ctx.fill();
      }
    } else if (indiv.marking === 'stripe') {
      ctx.strokeStyle = dark;
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.18, r * 0.72, r * 0.5, 0, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (indiv.marking === 'blaze') {
      ctx.fillStyle = pale;
      ctx.beginPath();
      ctx.ellipse(r * 0.52, -r * 0.28, r * 0.2, r * 0.3, -0.4, 0, TAU);
      ctx.fill();
    } else if (indiv.marking === 'socks') {
      ctx.fillStyle = pale;
      [-0.45, -0.12, 0.2, 0.5].forEach(fx => {
        ctx.beginPath();
        ctx.ellipse(r * fx, r * 0.72, r * 0.1, r * 0.13, 0, 0, TAU);
        ctx.fill();
      });
    }
    ctx.restore();
  }

  /* ============ master draw ============ */
  /* o: {sp (species def), r, state, t, phase, facing, teamColor, alpha,
         shimmer (bool), biolum (bool), heat (0..1 tyndael), swarmFrac,
         heads (actual head count), hasRider, quality} */
  SPR.draw = function (ctx, o) {
    /* per-individual look: coat drift + build (display-only — the sim
       never reads these) */
    if (o.indiv) {
      o = Object.assign({}, o, {
        sp: tintedSpecies(o.sp, o.indiv),
        r: o.r * (o.indiv.build || 1),
      });
    }
    const sp = o.sp;
    const state = o.state || 'idle';
    const t = (o.t || 0) + (o.phase || 0);
    ctx.save();
    ctx.globalAlpha = o.alpha != null ? o.alpha : 1;

    /* death: sink + fade handled via alpha by caller; here we squash */
    let squash = 1;
    if (state === 'death') squash = o.anim ? 1 - 0.4 * Math.min(1, o.anim.dead * 4) : 0.6;

    /* bioluminescent under-glow */
    if (o.biolum && (sp.features.biolum || sp.features.biolumTail || sp.features.glow)) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.42 + Math.sin(t * 1.7) * 0.07;
      const G = o.r * 2.1; ctx.drawImage(SPR.halo(sp.color2 || '#68e0e8'), -G, -G * 0.92, G * 2, G * 2); ctx.restore();
    }

    /* team ring (subtle, under the creature) — player's seal engraved inside (§3) */
    if (o.teamColor) {
      if (o.seal) {
        ctx.save();
        ctx.globalAlpha *= 0.4;
        ctx.translate(0, o.r * 0.85);
        ctx.scale(1, 0.45);
        SPR.drawSeal(ctx, 0, 0, o.r * 1.02, o.seal);
        ctx.restore();
      }
      ctx.strokeStyle = o.teamColor;
      ctx.globalAlpha *= 0.55;
      ctx.lineWidth = Math.max(1.5, o.r * 0.12);
      ctx.beginPath(); ctx.ellipse(0, o.r * 0.85, o.r * 1.1, o.r * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = o.alpha != null ? o.alpha : 1;
    }
    /* optional floating seal token above the creature (§3, match-settings toggle) */
    if (o.seal && o.sealBadge && state !== 'death') {
      SPR.drawSeal(ctx, 0, -o.r * 2.1 + Math.sin(t * 2) * 2, o.r * 0.32, o.seal);
    }

    ctx.scale(o.turn != null ? o.turn : o.facing < 0 ? -1 : 1, squash);

    /* the creature's body. Character-look plug-ins (engine/char_looks.js +
       engine/looks/*) may redraw a species or layer shading/outline over it;
       without them this is exactly the original rig. */
    const drawBody = (ctx) => {
      /* admin-uploaded sprite image replaces the procedural rig entirely
         (falls back to the rig until the image has decoded) */
      if (!(sp.spriteImg && drawImageSprite(ctx, o, t, state))) {
        const rig = sp.rig || 'quad';
        if (rig === 'composed' && DYA.parts) DYA.parts.draw(ctx, o, t, state);
        else if (rig === 'quad') drawQuad(ctx, o, t, state);
        else if (rig === 'punk') drawPunk(ctx, o, t, state);
        else if (rig === 'biped') drawBiped(ctx, o, t, state);
        else if (rig === 'flame') drawFlame(ctx, o, t, state);
        else if (rig === 'swarm') drawSwarm(ctx, o, t, state);
        else if (rig === 'tree') drawTree(ctx, o, t, state);
        else if (rig === 'stryx') drawStryx(ctx, o, t, state);
        else if (rig === 'kipsu') drawKipsu(ctx, o, t, state);
        else if (rig === 'mikolo') drawMikolo(ctx, o, t, state);
        else if (rig === 'gynge') drawGynge(ctx, o, t, state);
        else if (rig === 'hvaleia') drawHvaleia(ctx, o, t, state);
        else if (rig === 'lutut') drawLutut(ctx, o, t, state);
        else if (rig === 'blob') drawBlob(ctx, o, t, state);
        else if (rig === 'field') drawField(ctx, o, t, state);
        else if (rig === 'relic') drawRelicShard(ctx, o, t, state);
        else if (rig === 'crab') drawCrab(ctx, o, t, state);
        else if (rig === 'mcfly') drawMcFly(ctx, o, t, state);
        else if (rig === 'bird') drawBird(ctx, o, t, state);
        else drawQuad(ctx, o, t, state);
      }

      /* this individual's identifying marks, over the coat */
      if (o.indiv && state !== 'death') drawMarking(ctx, o, o.indiv);
    };
    if (DYA.charLooks) DYA.charLooks.body(ctx, o, t, state, drawBody);
    else drawBody(ctx);

    ctx.restore();
  };

  /* ============ ADMIN IMAGE SPRITE ============
     A per-species image (data URI) uploaded through the Admin Panel.
     Simple state animation is applied so it still reads on the field:
     idle bob, walk/run gait bounce, attack lunge, dormant slump. */
  const imgCache = {};
  function spriteImage(sp) {
    const key = sp.id + ':' + (sp.spriteImg ? sp.spriteImg.length : 0);
    let entry = imgCache[key];
    if (!entry) {
      entry = imgCache[key] = { img: new Image(), ready: false };
      entry.img.onload = () => { entry.ready = true; };
      entry.img.src = sp.spriteImg;
    }
    return entry.ready ? entry.img : null;
  }
  function drawImageSprite(ctx, o, t, state) {
    const img = spriteImage(o.sp);
    if (!img) return false; /* not decoded yet — caller falls back to the rig */
    const r = o.r;
    const moving = state === 'walk' || state === 'run';
    const bob = state === 'idle' ? Math.sin(t * 2.2) * r * 0.05
      : moving ? Math.abs(Math.sin(t * (state === 'run' ? 14 : 8))) * -r * 0.12 : 0;
    const lunge = state === 'attack' ? Math.max(0, Math.sin(t * 12)) * r * 0.3 : 0;
    const slump = state === 'dormant' ? r * 0.25 : 0;
    const w = r * 2.3, h = r * 2.3 * (img.height / Math.max(1, img.width));
    ctx.drawImage(img, -w / 2 + lunge, -h * 0.72 + bob + slump, w, h);
    return true;
  }

  /* ============ QUADRUPED — "small four-legged animal" ============ */
  function drawQuad(ctx, o, t, state) {
    const sp = o.sp, r = o.r, F = sp.features || {};
    const moving = state === 'walk' || state === 'run';
    const rate = state === 'run' ? 14 : 8;
    const gait = moving ? Math.sin(t * rate) : 0;
    const idleBob = state === 'idle' ? Math.sin(t * 2.2) * r * 0.05 : 0;
    const dormant = state === 'dormant';
    const attackLunge = state === 'attack' ? Math.max(0, Math.sin(t * 12)) * r * 0.35 : 0;

    const bodyW = r * (F.low ? 1.25 : 1.05), bodyH = r * (F.low ? 0.55 : (F.round ? 0.85 : 0.68));
    const y0 = -r * 0.15 + idleBob + (dormant ? r * 0.28 : 0);

    /* --- wings (behind body) --- */
    if (F.wings && !dormant) {
      const flap = state === 'death' ? 0.1 : Math.sin(t * (moving ? 12 : 5)) * 0.7;
      ctx.fillStyle = shade(sp.color, -25) + 'dd';
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(-r * 0.1, y0 - bodyH * 0.5);
        ctx.rotate(side * (0.5 + flap * 0.5) - 0.2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-r * 1.1, -r * (0.7 + 0.2 * side), -r * 1.5, -r * 0.15);
        ctx.quadraticCurveTo(-r * 0.8, r * 0.05, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    }

    /* --- aquatic body plan: fins and tail, never legs (§6) --- */
    if (F.aquatic) {
      const swim = Math.sin(t * (moving ? 9 : 4));
      ctx.fillStyle = shade(sp.color, -18);
      /* tail fin */
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.9, y0);
      ctx.lineTo(-bodyW * 1.35, y0 - r * 0.34 + swim * r * 0.16);
      ctx.lineTo(-bodyW * 1.35, y0 + r * 0.34 + swim * r * 0.16);
      ctx.closePath(); ctx.fill();
      /* side fins */
      ctx.beginPath();
      ctx.moveTo(bodyW * 0.05, y0 + bodyH * 0.5);
      ctx.quadraticCurveTo(bodyW * 0.0 + swim * r * 0.1, y0 + bodyH * 1.15, -bodyW * 0.35, y0 + bodyH * 0.55);
      ctx.closePath(); ctx.fill();
    }
    /* --- 4 legs (never for aquatic or legless species) --- */
    if (!dormant && !F.stationary && !F.aquatic && !F.legless) {
      ctx.strokeStyle = shade(sp.color, -40);
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.lineCap = 'round';
      const legY = y0 + bodyH * 0.4, footY = r * 0.85;
      const legXs = [-bodyW * 0.55, -bodyW * 0.25, bodyW * 0.2, bodyW * 0.5];
      legXs.forEach((lx, i) => {
        const sw = moving ? Math.sin(t * rate + i * Math.PI * 0.9) * r * 0.22 : 0;
        ctx.beginPath();
        ctx.moveTo(lx, legY);
        ctx.lineTo(lx + sw, footY);
        ctx.stroke();
      });
    }

    /* --- tail --- */
    if (F.clubTail && !F.aquatic) {
      /* spiked club tail (Ular Naga): a thick, tapering, mace-tipped tail */
      const wag = Math.sin(t * 3) * 0.16;
      const bx = -bodyW * 0.85, ex = -bodyW * 1.52, ey = y0 + wag * r;
      ctx.strokeStyle = shade(sp.color, -24); ctx.lineWidth = r * 0.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, y0); ctx.quadraticCurveTo((bx + ex) / 2, y0 - r * 0.28 + wag * r, ex, ey); ctx.stroke();
      ctx.fillStyle = shade(sp.color, -36);
      ctx.beginPath(); ctx.arc(ex, ey, r * 0.3, 0, TAU); ctx.fill();
      ctx.strokeStyle = shade(sp.color, -62); ctx.lineWidth = Math.max(1, r * 0.06); ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU;
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(a) * r * 0.28, ey + Math.sin(a) * r * 0.28);
        ctx.lineTo(ex + Math.cos(a) * r * 0.48, ey + Math.sin(a) * r * 0.48);
        ctx.stroke();
      }
    } else if (F.ballTail) {
      const wag = Math.sin(t * 3) * 0.2;
      ctx.strokeStyle = shade(sp.color, -30); ctx.lineWidth = r * 0.14;
      ctx.beginPath(); ctx.moveTo(-bodyW * 0.9, y0); ctx.quadraticCurveTo(-bodyW * 1.3, y0 - r * 0.3 + wag * r, -bodyW * 1.5, y0 + wag * r); ctx.stroke();
      ctx.fillStyle = shade(sp.color, -50);
      ctx.beginPath(); ctx.arc(-bodyW * 1.5, y0 + wag * r, r * 0.28, 0, TAU); ctx.fill();
      // spikes
      ctx.strokeStyle = shade(sp.color, -70); ctx.lineWidth = Math.max(1, r * 0.05);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU;
        ctx.beginPath(); ctx.moveTo(-bodyW * 1.5 + Math.cos(a) * r * 0.26, y0 + wag * r + Math.sin(a) * r * 0.26);
        ctx.lineTo(-bodyW * 1.5 + Math.cos(a) * r * 0.4, y0 + wag * r + Math.sin(a) * r * 0.4); ctx.stroke();
      }
    } else if (F.fluffTail) {
      const wag = Math.sin(t * 4) * 0.3;
      ctx.fillStyle = F.biolumTail && o.biolum ? sp.color2 : shade(sp.color, 15);
      ctx.beginPath(); ctx.ellipse(-bodyW * 1.05, y0 - r * 0.25 + wag * r * 0.5, r * 0.42, r * 0.26, -0.5 + wag, 0, TAU); ctx.fill();
      if (F.biolumTail && o.biolum) {
        ctx.fillStyle = '#ffffff55';
        ctx.beginPath(); ctx.ellipse(-bodyW * 1.05, y0 - r * 0.25 + wag * r * 0.5, r * 0.18, r * 0.1, -0.5 + wag, 0, TAU); ctx.fill();
      }
    } else if (!F.round && !F.stationary) {
      const wag = Math.sin(t * (moving ? 6 : 2.5)) * 0.25;
      ctx.strokeStyle = shade(sp.color, -20); ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath(); ctx.moveTo(-bodyW * 0.85, y0); ctx.quadraticCurveTo(-bodyW * 1.2, y0 - r * 0.2 + wag * r, -bodyW * 1.35, y0 - r * 0.05 + wag * r * 1.4); ctx.stroke();
    }

    /* --- body --- */
    const grd = ctx.createLinearGradient(0, y0 - bodyH, 0, y0 + bodyH);
    grd.addColorStop(0, shade(sp.color, 22));
    grd.addColorStop(1, shade(sp.color, -18));
    ctx.fillStyle = grd;
    const undul = F.aquatic ? Math.sin(t * 6) * 0.05 : 0;
    ctx.beginPath(); ctx.ellipse(attackLunge * 0.3, y0, bodyW, bodyH * (dormant ? 0.75 : 1), undul, 0, TAU); ctx.fill();

    /* scaled, armored hide — overlapping reptilian scales, clipped to the body */
    if (F.scaled) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(attackLunge * 0.3, y0, bodyW, bodyH * (dormant ? 0.75 : 1), undul, 0, TAU); ctx.clip();
      ctx.strokeStyle = shade(sp.color, -30) + 'aa'; ctx.lineWidth = Math.max(1, r * 0.028);
      const sc = r * 0.22;
      let row = 0;
      for (let ry = -1.1; ry <= 1.2; ry += 0.55, row++) {
        const cy2 = y0 + ry * bodyH * 0.75;
        const rowOff = (row % 2) ? sc * 0.5 : 0;
        for (let cx = -bodyW - sc; cx < bodyW + sc; cx += sc) {
          ctx.beginPath(); ctx.arc(cx + rowOff, cy2 - sc * 0.4, sc * 0.55, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        }
      }
      ctx.restore();
    }

    /* rocky / carved / scars / plates texture */
    if (F.rocky || F.carved) {
      ctx.strokeStyle = shade(sp.color, -55) + '88'; ctx.lineWidth = Math.max(1, r * 0.05);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * bodyW * 0.5, y0 + Math.sin(a) * bodyH * 0.5);
        ctx.lineTo(Math.cos(a) * bodyW * 0.2, y0 + Math.sin(a) * bodyH * 0.1);
        ctx.stroke();
      }
    }
    if (F.scars) {
      ctx.strokeStyle = shade(sp.color, 45) + '99'; ctx.lineWidth = Math.max(1, r * 0.04);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(-bodyW * 0.4 + i * bodyW * 0.3, y0 - bodyH * 0.4);
        ctx.lineTo(-bodyW * 0.25 + i * bodyW * 0.3, y0 + bodyH * 0.3); ctx.stroke();
      }
    }
    /* matted fur — shaggy tufts along the back/perimeter (Sru Vorn) */
    if (F.fur) {
      ctx.strokeStyle = shade(sp.color, -18); ctx.lineWidth = Math.max(1, r * 0.05); ctx.lineCap = 'round';
      const n = 16;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (i / (n - 1)) * Math.PI;                 // top perimeter
        const px = Math.cos(a) * bodyW * 0.96, py = y0 + Math.sin(a) * bodyH * 0.96;
        const jit = 0.7 + 0.6 * ((Math.sin(i * 71.3) * 0.5) + 0.5);
        ctx.beginPath(); ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a) * r * 0.16 * jit, py + Math.sin(a) * r * 0.16 * jit - r * 0.02);
        ctx.stroke();
      }
    }
    /* ridge along back (naga/hvaleia) */
    if (F.ridge) {
      ctx.fillStyle = shade(sp.color2 || sp.color, -10);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * bodyW * 0.28 - r * 0.1, y0 - bodyH * 0.85);
        ctx.lineTo(i * bodyW * 0.28, y0 - bodyH * 1.35);
        ctx.lineTo(i * bodyW * 0.28 + r * 0.1, y0 - bodyH * 0.85);
        ctx.fill();
      }
    }
    /* blowholes (hvaleia) */
    if (F.blowholes) {
      ctx.fillStyle = shade(sp.color, -60);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(-bodyW * 0.3 + i * bodyW * 0.3, y0 - bodyH * 0.7, r * 0.07, 0, TAU); ctx.fill();
      }
      if (state === 'special') { // jet blast
        ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = r * 0.1;
        for (let i = 0; i < 3; i++) {
          const h = (0.6 + 0.4 * Math.sin(t * 20 + i)) * r;
          ctx.beginPath(); ctx.moveTo(-bodyW * 0.3 + i * bodyW * 0.3, y0 - bodyH * 0.75);
          ctx.lineTo(-bodyW * 0.3 + i * bodyW * 0.3, y0 - bodyH * 0.75 - h); ctx.stroke();
        }
      }
    }
    /* vines (punks/stryx) */
    if (F.vines) {
      ctx.strokeStyle = sp.color2 || '#3f7d3a'; ctx.lineWidth = Math.max(1.5, r * 0.09);
      const n = 3;
      for (let i = 0; i < n; i++) {
        const a = -0.6 + i * 0.5;
        const wob = Math.sin(t * 3 + i * 2) * 0.3 + (state === 'attack' ? Math.sin(t * 15) * 0.8 : 0);
        ctx.beginPath();
        ctx.moveTo(bodyW * 0.2 - i * bodyW * 0.3, y0 - bodyH * 0.7);
        ctx.quadraticCurveTo(
          bodyW * 0.4 - i * bodyW * 0.3 + wob * r, y0 - bodyH * 0.7 - r * 0.7,
          bodyW * (0.7 + (state === 'attack' ? 0.5 : 0)) - i * bodyW * 0.35 + wob * r * 1.5, y0 - bodyH * 0.3 - r * (0.9 + 0.2 * Math.sin(t * 2 + i)));
        ctx.stroke();
      }
    }

    /* --- head(s) --- (shell-dwellers like the Grothyn show no head) --- */
    const headCount = F.noHead ? 0 : (o.heads || (F.heads ? F.heads[0] : 1));
    const headR = r * (F.bigJaw ? 0.42 : 0.34) * (headCount > 1 ? 0.8 : 1);
    for (let h = 0; h < headCount; h++) {
      const spread = headCount > 1 ? (h - (headCount - 1) / 2) * 0.55 : 0;
      const hx = bodyW * 0.8 + attackLunge + (headCount > 1 ? Math.abs(spread) * -r * 0.15 : 0);
      const hy = y0 - bodyH * 0.55 - (headCount > 1 ? r * 0.45 : r * 0.15) + spread * r * 0.55 + (dormant ? r * 0.3 : 0) + Math.sin(t * 2.5 + h * 1.7) * r * 0.04;
      if (F.serpent || headCount > 1) { // neck
        ctx.strokeStyle = shade(sp.color, -8); ctx.lineWidth = headR * 1.05;
        ctx.beginPath();
        ctx.moveTo(bodyW * 0.4, y0 - bodyH * 0.2);
        ctx.quadraticCurveTo(bodyW * 0.65, hy + r * 0.2, hx, hy);
        ctx.stroke();
      }
      ctx.fillStyle = h === 0 ? shade(sp.color, 12) : shade(sp.color, 12 - h * 8);
      ctx.beginPath(); ctx.arc(hx, hy, headR, 0, TAU); ctx.fill();
      /* serpent head: extend into a wedge snout with a hooded brow */
      if (F.serpent) {
        ctx.fillStyle = h === 0 ? shade(sp.color, 12) : shade(sp.color, 12 - h * 8);
        ctx.beginPath(); ctx.ellipse(hx + headR * 0.68, hy + headR * 0.12, headR * 0.72, headR * 0.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = shade(sp.color, -14);
        ctx.beginPath(); ctx.ellipse(hx + headR * 0.22, hy - headR * 0.42, headR * 0.52, headR * 0.26, -0.3, 0, TAU); ctx.fill();
      }
      /* first-head marker for nagas (near-invincible) */
      if (h === 0 && headCount > 1) {
        ctx.strokeStyle = (sp.color2 || '#fff') + 'cc'; ctx.lineWidth = Math.max(1, r * 0.05);
        ctx.beginPath(); ctx.arc(hx, hy, headR * 1.15, 0, TAU); ctx.stroke();
      }
      /* eye */
      if (!dormant) {
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath(); ctx.arc(hx + headR * 0.4, hy - headR * 0.15, Math.max(1, headR * 0.18), 0, TAU); ctx.fill();
        if (F.manyEyes) {
          for (let e = 0; e < 3; e++) {
            ctx.beginPath(); ctx.arc(hx + headR * (0.1 - e * 0.25), hy - headR * (0.3 + e * 0.12), Math.max(1, headR * 0.12), 0, TAU); ctx.fill();
          }
        }
      } else {
        ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(hx + headR * 0.2, hy - headR * 0.1); ctx.lineTo(hx + headR * 0.6, hy - headR * 0.1); ctx.stroke();
      }
      /* jaw / mouth strike */
      if (F.mouth || F.bigJaw) {
        const open = state === 'attack' || state === 'special' ? 0.5 + 0.3 * Math.sin(t * 14) : (dormant ? 0 : 0.08);
        ctx.fillStyle = shade(sp.color, -65);
        ctx.beginPath();
        ctx.moveTo(hx + headR * 0.2, hy + headR * 0.25);
        ctx.lineTo(hx + headR * (1.1 + open * 0.3), hy + headR * (0.05 - open));
        ctx.lineTo(hx + headR * (1.1 + open * 0.3), hy + headR * (0.45 + open));
        ctx.closePath(); ctx.fill();
      }
      /* serpent maw: fangs + a flicking forked tongue */
      if (F.serpent && !dormant) {
        const striking = state === 'attack' || state === 'special';
        const open = striking ? 0.35 + 0.25 * Math.sin(t * 14) : 0.05;
        ctx.strokeStyle = shade(sp.color, -62); ctx.lineWidth = Math.max(1, headR * 0.16); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hx + headR * 0.35, hy + headR * 0.42);
        ctx.lineTo(hx + headR * 1.32, hy + headR * (0.34 + open));
        ctx.stroke();
        ctx.fillStyle = '#f2ecd8';
        for (const fx of [0.72, 1.02]) {
          ctx.beginPath();
          ctx.moveTo(hx + headR * fx, hy + headR * 0.4);
          ctx.lineTo(hx + headR * (fx + 0.05), hy + headR * (0.78 + open * 1.4));
          ctx.lineTo(hx + headR * (fx + 0.16), hy + headR * 0.42);
          ctx.closePath(); ctx.fill();
        }
        if (striking || Math.sin(t * 2.4 + h * 2.3) > 0.72) {
          const ext = headR * (1.0 + 0.6 * Math.abs(Math.sin(t * 11 + h)));
          const bx = hx + headR * 1.3, by = hy + headR * 0.5;
          ctx.strokeStyle = '#c23a52'; ctx.lineWidth = Math.max(1, headR * 0.09); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + ext, by + headR * 0.05); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx + ext, by + headR * 0.05); ctx.lineTo(bx + ext + headR * 0.22, by - headR * 0.1);
          ctx.moveTo(bx + ext, by + headR * 0.05); ctx.lineTo(bx + ext + headR * 0.22, by + headR * 0.2);
          ctx.stroke();
        }
      }
      /* tusks */
      if (F.tusks && h === 0) {
        ctx.strokeStyle = '#e8e0c8'; ctx.lineWidth = Math.max(2, r * 0.08);
        ctx.beginPath(); ctx.moveTo(hx + headR * 0.5, hy + headR * 0.4); ctx.quadraticCurveTo(hx + headR * 1.2, hy + headR * 0.5, hx + headR * 1.3, hy - headR * 0.2); ctx.stroke();
      }
      /* horns (albali — five) */
      if (F.horns && h === 0) {
        ctx.strokeStyle = sp.color2 || '#b03030'; ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const a = -1.9 + i * 0.28;
          ctx.beginPath(); ctx.moveTo(hx, hy - headR * 0.4);
          ctx.lineTo(hx + Math.cos(a) * headR * 1.3, hy - headR * 0.4 + Math.sin(a) * headR * 1.3);
          ctx.stroke();
        }
      }
      /* ears (kipsu) */
      if (F.ears && h === 0) {
        ctx.fillStyle = shade(sp.color, 5);
        for (const s of [-0.45, 0.15]) {
          ctx.beginPath();
          ctx.moveTo(hx + headR * s, hy - headR * 0.7);
          ctx.lineTo(hx + headR * (s + 0.15), hy - headR * 1.5);
          ctx.lineTo(hx + headR * (s + 0.45), hy - headR * 0.6);
          ctx.fill();
        }
      }
      /* tongue (tonguatjis special) */
      if (F.tongue && (state === 'special' || state === 'attack')) {
        const ext = (0.5 + 0.5 * Math.sin(t * 10)) * r * 3.2;
        ctx.strokeStyle = sp.color2 || '#d46a6a'; ctx.lineWidth = Math.max(2, r * 0.09);
        ctx.beginPath(); ctx.moveTo(hx + headR * 0.9, hy + headR * 0.2);
        ctx.quadraticCurveTo(hx + headR + ext * 0.5, hy + headR * 0.2 - r * 0.15, hx + headR + ext, hy + headR * 0.15);
        ctx.stroke();
        ctx.fillStyle = sp.color2 || '#d46a6a';
        ctx.beginPath(); ctx.arc(hx + headR + ext, hy + headR * 0.15, r * 0.12, 0, TAU); ctx.fill();
      }
    }

    /* shell over body */
    if (F.shell) {
      ctx.fillStyle = shade(sp.color, -25);
      ctx.beginPath(); ctx.ellipse(-bodyW * 0.1, y0 - bodyH * 0.25, bodyW * 0.85, bodyH * 0.95, 0, Math.PI, TAU); ctx.fill();
      ctx.strokeStyle = shade(sp.color, -50); ctx.lineWidth = Math.max(1, r * 0.05);
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.ellipse(-bodyW * 0.1, y0 - bodyH * 0.25, bodyW * 0.85 * i / 4, bodyH * 0.95 * i / 4, 0, Math.PI, TAU); ctx.stroke();
      }
    }
    /* grothyn stalk = breath weapon port on shell top */
    if (F.stalk) {
      ctx.strokeStyle = sp.color2; ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath(); ctx.moveTo(-bodyW * 0.1, y0 - bodyH * 1.1);
      ctx.quadraticCurveTo(-bodyW * 0.1 + Math.sin(t * 2) * r * 0.15, y0 - bodyH * 1.5, -bodyW * 0.1, y0 - bodyH * 1.8);
      ctx.stroke();
      ctx.fillStyle = sp.color2;
      ctx.beginPath(); ctx.arc(-bodyW * 0.1, y0 - bodyH * 1.8, r * 0.12, 0, TAU); ctx.fill();
    }
    /* single long vine — the Grothyn's one weapon and hand, reaching from the
       shell; lashes forward when it strikes */
    if (F.singleVine) {
      const vcol = sp.color2 || '#5f7a45';
      const lash = (state === 'attack' || state === 'special') ? Math.max(0, Math.sin(t * 13)) : 0;
      const ang = -0.5 + Math.sin(t * 1.5) * 0.15 - lash * 0.7;
      const ext = 1 + lash * 0.5, reach = r * 1.7;
      const ox = bodyW * 0.2, oy = y0 - bodyH * 0.7;
      const tipX = ox + Math.cos(ang) * reach * ext, tipY = oy + Math.sin(ang) * reach * ext;
      const midX = ox + Math.cos(ang) * reach * 0.5 * ext - Math.sin(ang) * r * 0.22;
      const midY = oy + Math.sin(ang) * reach * 0.5 * ext;
      ctx.strokeStyle = shade(vcol, -6); ctx.lineWidth = Math.max(2, r * 0.11); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
      ctx.beginPath(); ctx.arc(tipX, tipY, r * 0.1, ang, ang + Math.PI * 1.4 * (lash > 0 ? 1 : 0.6)); ctx.stroke();
      ctx.fillStyle = shade(vcol, -10);
      ctx.beginPath(); ctx.ellipse(midX, midY, r * 0.13, r * 0.06, ang, 0, TAU); ctx.fill();
    }
    /* acid saliva — green drool dripping from the maw (Sru Vorn) */
    if (F.acid && !dormant && state !== 'death') {
      ctx.fillStyle = (sp.color2 || '#8fbf3f') + 'cc';
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.8 + i * 0.4) % 1;
        const dx = bodyW * (0.72 + i * 0.1), dy = y0 - bodyH * 0.05 + ph * r * 0.6;
        ctx.beginPath(); ctx.ellipse(dx, dy, r * 0.05, r * 0.08 + ph * r * 0.03, 0, 0, TAU); ctx.fill();
      }
    }
    /* rider (acorn on back) */
    if ((F.rider || o.hasRider) && !dormant) {
      drawMiniAcorn(ctx, -bodyW * 0.15, y0 - bodyH * 1.15 + idleBob, r * 0.4, t, '#c8a05c', '#6d4a2e');
    }
  }

  /* ============ PUNK — pumpkin body, vines-as-legs + grasping vines ============
     Per creator's direction: a large ribbed pumpkin. From the stem crown sprout
     4 vine-legs that drape to the ground and walk, plus 2-4 grasping vine-arms
     that reach, lift, and swing from branches.

     Data-driven via sp.punk (every field optional — sensible Punk defaults):
       { legs, arms, ribs, bodyW, bodyH, legWidth, armWidth,
         legReach, armReach, bodyColor, vineColor }
     Editable live in tools/sprite-designer.html; exported straight into a
     species def or the Admin Panel features JSON. */
  function drawPunk(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const P = sp.punk || {};
    const legs = P.legs != null ? P.legs : 4;
    const arms = P.arms != null ? P.arms : 3;
    const ribs = P.ribs != null ? P.ribs : 6;
    const bodyW = r * (P.bodyW != null ? P.bodyW : 0.98);
    const bodyH = r * (P.bodyH != null ? P.bodyH : 0.84);
    const legW = Math.max(2, r * (P.legWidth != null ? P.legWidth : 0.12));
    const armW = Math.max(1.5, r * (P.armWidth != null ? P.armWidth : 0.1));
    const legReach = P.legReach != null ? P.legReach : 1.0;
    const armReach = P.armReach != null ? P.armReach : 1.0;
    const bodyCol = P.bodyColor || sp.color || '#d97c2b';
    const vineCol = P.vineColor || sp.color2 || '#3f7d3a';

    const moving = state === 'walk' || state === 'run';
    const rate = state === 'run' ? 13 : 7;
    const idleBob = state === 'idle' ? Math.sin(t * 2.2) * r * 0.05 : 0;
    const limp = state === 'dormant' || state === 'death';
    const attack = state === 'attack' || state === 'special';
    const y0 = -r * 0.08 + idleBob + (limp ? r * 0.22 : 0);
    const footY = r * 0.92;
    const crownY = y0 - bodyH * 0.78;

    /* ---- vine LEGS (drawn behind the body, draping to the ground) ---- */
    for (let i = 0; i < legs; i++) {
      const f = legs === 1 ? 0.5 : i / (legs - 1);      // 0..1 across the crown
      const dir = f < 0.5 ? -1 : 1;
      // every vine sprouts from the stem cluster, then fans out to its foot
      const ox = (f - 0.5) * bodyW * 0.16;
      const oy = crownY + Math.abs(f - 0.5) * bodyH * 0.05;
      const step = moving ? Math.sin(t * rate + i * Math.PI * 0.7) : 0;
      const lift = moving ? Math.max(0, step) * r * 0.18 : 0;
      const swayX = limp ? 0 : (moving ? step * r * 0.12 : Math.sin(t * 1.8 + i) * r * 0.025);
      const fx = (f - 0.5) * bodyW * 2.0 * legReach + swayX;
      const fy = footY - lift + (limp ? r * 0.06 : 0);
      const midX = (ox + fx) / 2 + dir * bodyW * 0.4;
      const midY = (oy + fy) / 2 + Math.sin(t * 2 + i) * r * 0.025;
      ctx.strokeStyle = shade(vineCol, -18); ctx.lineWidth = legW; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.bezierCurveTo(ox + (midX - ox) * 0.4, midY - r * 0.1, midX, midY, fx, fy);
      ctx.stroke();
      /* curled foot tip */
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx + dir * r * 0.12, fy + r * 0.02, fx + dir * r * 0.05, fy - r * 0.1);
      ctx.stroke();
    }

    /* ---- pumpkin BODY ---- */
    const grd = ctx.createLinearGradient(0, y0 - bodyH, 0, y0 + bodyH);
    grd.addColorStop(0, shade(bodyCol, 26));
    grd.addColorStop(1, shade(bodyCol, -22));
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.ellipse(0, y0, bodyW, bodyH * (limp ? 0.86 : 1), 0, 0, TAU); ctx.fill();
    /* ribs — pumpkin grooves: longitude curves that hug the body surface out
       to the rim (widest ribs reach ~the edge) and converge at the stem and
       base. Following the ellipse (x = px·√(1−v²)) keeps them inside the
       silhouette so they never poke out. */
    const bh = bodyH * (limp ? 0.86 : 1);
    ctx.strokeStyle = shade(bodyCol, -32) + 'cc'; ctx.lineWidth = Math.max(1, r * 0.045); ctx.lineCap = 'round';
    for (let i = 0; i < ribs; i++) {
      const frac = ribs === 1 ? 0 : (i / (ribs - 1)) * 2 - 1;   // -1..1 across the face
      const px = frac * bodyW * 0.98;                            // reach out to the rim
      ctx.beginPath();
      const N = 16;
      for (let k = 0; k <= N; k++) {
        const v = -1 + 2 * (k / N);
        const x = px * Math.sqrt(Math.max(0, 1 - v * v));
        const y = y0 + v * bh;
        k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    /* stem at the crown */
    ctx.strokeStyle = shade(vineCol, -34); ctx.lineWidth = Math.max(3, r * 0.14); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, y0 - bodyH * 0.86);
    ctx.quadraticCurveTo(r * 0.05, y0 - bodyH * 1.1, r * 0.14, y0 - bodyH * 1.28);
    ctx.stroke();

    /* Punks are faceless pumpkins — no eyes or mouth. */

    /* ---- Eikar / Keilia rider, seated on the crown (design: the pair fights
       as one unit; a Domestic Punk carries the 'mount' tag) ---- */
    if ((sp.features.rider || o.hasRider) && state !== 'death') {
      drawMiniAcorn(ctx, bodyW * 0.06, y0 - bodyH * 0.6 + idleBob, r * 0.42, t, '#c8a05c', '#6d4a2e');
    }

    /* ---- grasping vine ARMS (in front, reaching up/out) ---- */
    for (let i = 0; i < arms; i++) {
      const spread = arms === 1 ? 0 : (i / (arms - 1) - 0.5);   // -0.5..0.5
      const reach = r * 1.05 * armReach;
      let ang = -Math.PI / 2 + spread * 1.5 + Math.sin(t * 2.3 + i * 1.7) * 0.22;
      let ext = 1;
      if (attack) {
        const lash = Math.max(0, Math.sin(t * 12 - i));
        ang = -0.2 + spread * 0.4 - lash * 0.5;             // lash forward (+x)
        ext = 1 + lash * 0.55;
      } else if (limp) {
        ang = 0.5 + spread * 0.4; ext = 0.7;                 // droop
      }
      const ox = spread * bodyW * 0.14, oy = crownY;  // also from the stem cluster
      const tipX = ox + Math.cos(ang) * reach * ext;
      const tipY = oy + Math.sin(ang) * reach * ext;
      const midX = ox + Math.cos(ang) * reach * 0.5 * ext - Math.sin(ang) * r * 0.12;
      const midY = oy + Math.sin(ang) * reach * 0.5 * ext;
      ctx.strokeStyle = shade(vineCol, 8); ctx.lineWidth = armW; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();
      /* curled grasping tip */
      const curl = attack ? 1.0 : 0.5 + Math.sin(t * 3 + i) * 0.2;
      ctx.beginPath(); ctx.arc(tipX, tipY, r * 0.09, ang, ang + Math.PI * 1.4 * curl); ctx.stroke();
      /* leaf partway along */
      ctx.fillStyle = shade(vineCol, -10);
      ctx.beginPath(); ctx.ellipse(midX, midY, r * 0.1, r * 0.05, ang, 0, TAU); ctx.fill();
    }
  }

  /* ============ ACORN BIPED — "two-legged two-armed acorn" ============ */
  function drawBiped(ctx, o, t, state) {
    const sp = o.sp, r = o.r, F = sp.features || {};
    const moving = state === 'walk' || state === 'run';
    const rate = state === 'run' ? 13 : 8;
    const gait = moving ? Math.sin(t * rate) : 0;
    const idleBob = state === 'idle' ? Math.sin(t * 2.4) * r * 0.04 : 0;
    const attackSwing = state === 'attack' ? Math.sin(t * 14) : 0;
    const bodyR = r * 0.62;
    const y0 = -r * 0.25 + idleBob;

    /* legs */
    ctx.strokeStyle = shade(sp.color, -45); ctx.lineWidth = Math.max(2, r * 0.13); ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const sw = moving ? gait * s * r * 0.2 : 0;
      ctx.beginPath();
      ctx.moveTo(s * bodyR * 0.35, y0 + bodyR * 0.7);
      ctx.lineTo(s * bodyR * 0.35 + sw, r * 0.9);
      ctx.stroke();
    }
    /* Uff stalk legs are longer + wobbly */
    if (F.stalkLegs) { /* drawn by same code; body sits higher via y0 tweak below */ }

    /* hair armor cape (Keilia) — covers the back */
    if (F.hairArmor) {
      ctx.fillStyle = shade(sp.color2 || '#4a4238', -10);
      ctx.beginPath();
      ctx.moveTo(-bodyR * 0.9, y0 - bodyR * 0.7);
      ctx.quadraticCurveTo(-bodyR * 1.5, y0 + bodyR * 0.5, -bodyR * 0.9, y0 + bodyR * 1.4);
      ctx.lineTo(-bodyR * 0.2, y0 + bodyR * 0.9);
      ctx.closePath(); ctx.fill();
    }

    /* acorn body — rounded bottom, cap on top */
    const grd = ctx.createLinearGradient(0, y0 - bodyR, 0, y0 + bodyR);
    grd.addColorStop(0, shade(sp.color, 25));
    grd.addColorStop(1, shade(sp.color, -20));
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(-bodyR * 0.85, y0 - bodyR * 0.1);
    ctx.quadraticCurveTo(-bodyR * 0.9, y0 + bodyR, 0, y0 + bodyR);
    ctx.quadraticCurveTo(bodyR * 0.9, y0 + bodyR, bodyR * 0.85, y0 - bodyR * 0.1);
    ctx.closePath(); ctx.fill();

    /* face on the acorn body */
    ctx.fillStyle = '#241a10';
    ctx.beginPath(); ctx.arc(bodyR * 0.25, y0 + bodyR * 0.1, Math.max(1, r * 0.07), 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(bodyR * 0.55, y0 + bodyR * 0.1, Math.max(1, r * 0.07), 0, TAU); ctx.fill();
    /* Eikar eye markings */
    if (sp.family === 'Eikar') {
      ctx.strokeStyle = '#241a1099'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bodyR * 0.2, y0 + bodyR * 0.25); ctx.lineTo(bodyR * 0.32, y0 + bodyR * 0.38); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bodyR * 0.5, y0 + bodyR * 0.25); ctx.lineTo(bodyR * 0.62, y0 + bodyR * 0.38); ctx.stroke();
    }
    /* striped head/neck for Uff */
    if (F.longNeck) {
      ctx.strokeStyle = sp.color; ctx.lineWidth = r * 0.16;
      const nod = Math.sin(t * 3) * 0.2;
      ctx.beginPath(); ctx.moveTo(0, y0 - bodyR * 0.5);
      ctx.quadraticCurveTo(r * 0.3, y0 - r * 1.0, r * (0.5 + nod), y0 - r * 1.2); ctx.stroke();
      ctx.fillStyle = sp.color2 || '#8a4a2e';
      ctx.beginPath(); ctx.arc(r * (0.5 + nod), y0 - r * 1.25, r * 0.22, 0, TAU); ctx.fill();
      ctx.strokeStyle = shade(sp.color2 || '#8a4a2e', 40); ctx.lineWidth = Math.max(1, r * 0.05);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(r * (0.5 + nod), y0 - r * 1.25, r * (0.08 + i * 0.06), -1, 1); ctx.stroke();
      }
    }

    /* acorn cap (integral to their being) — or triangle hat for Karnen */
    if (F.triangleHat) {
      ctx.fillStyle = sp.color2 || '#7a3b3b';
      ctx.beginPath();
      ctx.moveTo(-bodyR * 0.9, y0 - bodyR * 0.15);
      ctx.lineTo(0, y0 - bodyR * 1.5);
      ctx.lineTo(bodyR * 0.9, y0 - bodyR * 0.15);
      ctx.closePath(); ctx.fill();
    } else if (!F.longNeck) {
      ctx.fillStyle = sp.color2 || '#6d4a2e';
      ctx.beginPath();
      ctx.ellipse(0, y0 - bodyR * 0.25, bodyR * 0.95, bodyR * 0.5, 0, Math.PI, TAU);
      ctx.fill();
      /* cap texture */
      ctx.strokeStyle = shade(sp.color2 || '#6d4a2e', -25); ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(i * bodyR * 0.3, y0 - bodyR * 0.3); ctx.lineTo(i * bodyR * 0.32, y0 - bodyR * 0.6); ctx.stroke();
      }
      /* stem */
      ctx.strokeStyle = shade(sp.color2 || '#6d4a2e', -35); ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath(); ctx.moveTo(0, y0 - bodyR * 0.72); ctx.lineTo(bodyR * 0.12, y0 - bodyR * 1.05); ctx.stroke();
    }

    /* arms + weapon */
    ctx.strokeStyle = shade(sp.color, -45); ctx.lineWidth = Math.max(2, r * 0.12);
    const armY = y0 + bodyR * 0.05;
    if (F.petalArms) {
      /* Uff — spiky vine petals, flail when special/attack */
      const flail = (state === 'attack' || state === 'special') ? Math.sin(t * 18) * 1.2 : Math.sin(t * 2.5) * 0.2;
      ctx.strokeStyle = shade(sp.color, -20);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const a = s * (0.5 + i * 0.4) + flail * s;
          ctx.beginPath(); ctx.moveTo(s * bodyR * 0.7, armY);
          ctx.lineTo(s * bodyR * 0.7 + Math.cos(a) * r * 0.75, armY - Math.abs(Math.sin(a)) * r * 0.75);
          ctx.stroke();
        }
      }
    } else {
      /* back arm */
      ctx.beginPath(); ctx.moveTo(-bodyR * 0.7, armY);
      ctx.lineTo(-bodyR * 1.1, armY + bodyR * 0.4 + gait * r * 0.08); ctx.stroke();
      /* front arm holds weapon */
      const wx = bodyR * 0.95, wy = armY + bodyR * 0.15;
      ctx.beginPath(); ctx.moveTo(bodyR * 0.7, armY); ctx.lineTo(wx, wy); ctx.stroke();
      drawWeapon(ctx, F.weapon, wx, wy, r, t, attackSwing, state);
    }
  }

  function drawWeapon(ctx, weapon, x, y, r, t, swing, state) {
    ctx.save();
    ctx.translate(x, y);
    if (weapon === 'sword') {
      ctx.rotate(-0.6 + swing * 1.4);
      ctx.strokeStyle = '#c9ccd4'; ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 1.1); ctx.stroke();
      ctx.strokeStyle = '#6d4a2e'; ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.beginPath(); ctx.moveTo(-r * 0.14, -r * 0.16); ctx.lineTo(r * 0.14, -r * 0.16); ctx.stroke();
    } else if (weapon === 'spear') {
      ctx.rotate(-0.25 + swing * 0.9);
      ctx.strokeStyle = '#8a6f4a'; ctx.lineWidth = Math.max(2, r * 0.07);
      ctx.beginPath(); ctx.moveTo(0, r * 0.5); ctx.lineTo(0, -r * 1.5); ctx.stroke();
      ctx.fillStyle = '#c9ccd4';
      ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 1.45); ctx.lineTo(0, -r * 1.8); ctx.lineTo(r * 0.1, -r * 1.45); ctx.fill();
    } else if (weapon === 'bow') {
      ctx.rotate(0.15);
      const draw = state === 'attack' ? 0.5 + 0.5 * Math.sin(t * 12) : 0.15;
      ctx.strokeStyle = '#6d4a2e'; ctx.lineWidth = Math.max(2, r * 0.07);
      ctx.beginPath(); ctx.arc(0, 0, r * 0.75, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#e8e3d4'; ctx.lineWidth = 1;
      const bx = Math.cos(1.25) * r * 0.75, by = Math.sin(1.25) * r * 0.75;
      ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(-draw * r * 0.5, 0); ctx.lineTo(bx, by); ctx.stroke();
      if (state === 'attack') {
        ctx.strokeStyle = '#a8a29a';
        ctx.beginPath(); ctx.moveTo(-draw * r * 0.5, 0); ctx.lineTo(r * 0.8, 0); ctx.stroke();
      }
    } else if (weapon === 'hammer') {
      ctx.rotate(-0.5 + swing * 1.2);
      ctx.strokeStyle = '#8a6f4a'; ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.95); ctx.stroke();
      ctx.fillStyle = '#9aa0ab';
      ctx.fillRect(-r * 0.3, -r * 1.25, r * 0.6, r * 0.35);
    } else if (weapon === 'flask') {
      const shake = state === 'special' ? Math.sin(t * 16) * 0.2 : 0;
      ctx.rotate(shake);
      ctx.fillStyle = '#7ec8e388';
      ctx.beginPath(); ctx.moveTo(-r * 0.12, -r * 0.1); ctx.lineTo(-r * 0.2, r * 0.25); ctx.lineTo(r * 0.2, r * 0.25); ctx.lineTo(r * 0.12, -r * 0.1); ctx.fill();
      ctx.strokeStyle = '#e8e3d4'; ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.25); ctx.lineTo(-r * 0.1, -r * 0.05); ctx.moveTo(r * 0.1, -r * 0.25); ctx.lineTo(r * 0.1, -r * 0.05); ctx.stroke();
    }
    ctx.restore();
  }

  function drawMiniAcorn(ctx, x, y, r, t, col, capCol) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.05);
    ctx.quadraticCurveTo(-r * 0.65, r * 0.7, 0, r * 0.7);
    ctx.quadraticCurveTo(r * 0.65, r * 0.7, r * 0.6, -r * 0.05);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = capCol;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.15, r * 0.68, r * 0.38, 0, Math.PI, TAU); ctx.fill();
    ctx.restore();
  }
  SPR.drawMiniAcorn = drawMiniAcorn;

  /* ============ TYNDAEL — living flame ============ */
  function drawFlame(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const heat = o.heat != null ? o.heat : 0.7;
    const hover = Math.sin(t * 3) * r * 0.12;
    const flick = Math.sin(t * 11) * 0.15 + Math.sin(t * 23) * 0.08;
    /* wings — many-colored */
    for (const s of [-1, 1]) {
      const flap = Math.sin(t * 7) * 0.5;
      const g = ctx.createLinearGradient(0, 0, s * r * 1.6, -r);
      g.addColorStop(0, sp.color + 'ee');
      g.addColorStop(0.6, '#e84a8a99');
      g.addColorStop(1, '#7a4ae855');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(0, hover);
      ctx.rotate(s * (0.25 + flap * 0.35));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * r * 1.4, -r * 1.1, s * r * 1.8, -r * 0.2);
      ctx.quadraticCurveTo(s * r * 0.9, r * 0.25, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    /* round flame body */
    const bg = ctx.createRadialGradient(0, hover, r * 0.1, 0, hover, r * (0.75 + flick));
    bg.addColorStop(0, '#fff3c8');
    bg.addColorStop(0.4, sp.color2 || '#ffd24a');
    bg.addColorStop(1, sp.color + (heat > 0.6 ? 'ff' : 'cc'));
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, hover, r * (0.7 + flick * 0.5), 0, TAU); ctx.fill();
    /* eyes */
    ctx.fillStyle = '#2a1005';
    ctx.beginPath(); ctx.arc(r * 0.2, hover - r * 0.1, r * 0.09, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.45, hover - r * 0.1, r * 0.09, 0, TAU); ctx.fill();
    /* crown of fire — size/color reflects heat & age */
    const crownN = 3 + Math.round(heat * 4);
    for (let i = 0; i < crownN; i++) {
      const a = -Math.PI / 2 + (i - (crownN - 1) / 2) * 0.35;
      const fh = r * (0.5 + heat * 0.6) * (0.7 + 0.3 * Math.sin(t * 9 + i * 2));
      ctx.strokeStyle = 'hsl(' + (20 + heat * 30 - i * 6) + ',95%,' + (55 + heat * 12) + '%)';
      ctx.lineWidth = Math.max(2, r * 0.12); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.5, hover + Math.sin(a) * r * 0.55);
      ctx.lineTo(Math.cos(a) * (r * 0.5 + fh), hover + Math.sin(a) * (r * 0.55 + fh));
      ctx.stroke();
    }
    /* dangling legs that never touch the ground */
    ctx.strokeStyle = sp.color; ctx.lineWidth = Math.max(2, r * 0.09);
    for (const s of [-0.3, 0.3]) {
      ctx.beginPath(); ctx.moveTo(s * r, hover + r * 0.6);
      ctx.lineTo(s * r + Math.sin(t * 4 + s * 8) * r * 0.1, hover + r * 1.1); ctx.stroke();
    }
    /* breath fire special */
    if (state === 'special' || state === 'attack') {
      const g = ctx.createLinearGradient(r * 0.5, hover, r * 2.6, hover);
      g.addColorStop(0, '#fff3c8ee'); g.addColorStop(1, sp.color + '00');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(r * 0.5, hover);
      ctx.lineTo(r * 2.6, hover - r * 0.7 * (0.8 + 0.2 * Math.sin(t * 17)));
      ctx.lineTo(r * 2.6, hover + r * 0.7 * (0.8 + 0.2 * Math.cos(t * 15)));
      ctx.closePath(); ctx.fill();
    }
  }

  /* ============ MAKARI SWARM ============ */
  function drawSwarm(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const frac = o.swarmFrac != null ? o.swarmFrac : 1;
    const n = Math.max(2, Math.round(14 * frac));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t * (1.2 + (i % 3) * 0.4);
      const rad = r * (0.4 + 0.6 * ((i * 37 % 10) / 10)) * (state === 'attack' ? 1.2 : 1);
      const x = Math.cos(a + Math.sin(t * 2 + i) * 0.6) * rad;
      const y = Math.sin(a * 1.3 + t) * rad * 0.7;
      const cols = ['#c2b23a', '#3b9ae1', '#e8842c', '#4caf50'];
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, r * 0.09), 0, TAU); ctx.fill();
      /* tiny wings */
      ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 2, y - 2); ctx.lineTo(x + 2, y - 3 + Math.sin(t * 30 + i) * 1.5); ctx.stroke();
    }
  }

  /* ============ TREE (Albali Aagac) ============ */
  function drawTree(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const sway = Math.sin(t * 1.2) * 0.04;
    ctx.strokeStyle = sp.color2 || '#6d4a2e'; ctx.lineWidth = r * 0.28; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.quadraticCurveTo(sway * r * 2, 0, sway * r * 4, -r * 0.7); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const bx = sway * r * 4 + (i - 1) * r * 0.5, by = -r * (0.6 + i * 0.15);
      ctx.fillStyle = shade(sp.color, i * 8 - 8);
      ctx.beginPath(); ctx.arc(bx, by, r * (0.55 - i * 0.08), 0, TAU); ctx.fill();
    }
    /* fruit dots */
    ctx.fillStyle = '#d9a441';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(Math.sin(i * 2.1) * r * 0.5 + sway * r * 4, -r * 0.65 + Math.cos(i * 1.7) * r * 0.3, r * 0.07, 0, TAU); ctx.fill();
    }
  }

  /* ============ STRYX — living stone with vine limbs ============
     Same craggy stone boulder as the Gynge (stone armor, cracks, moss, biolum
     eyes when awake), but with 3–4 grasping vines sprouting from its crown:
     they sway while it watches and lash out to its reach when it strikes.
     Stationary and legless. Colors: sp.color = stone, sp.color2 = vine/moss. */
  function drawStryx(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const stone = sp.color || '#7d766a';
    const vine = sp.color2 || '#4d7a44';
    const dormant = state === 'dormant';
    const dead = state === 'death';
    const attack = state === 'attack' || state === 'special';
    const awake = !dormant && !dead;

    /* Gynge-style stone boulder */
    const { base, bw, bh } = rockBody(ctx, r, stone, vine, dead);

    /* biolum eyes peer from the stone when awake */
    if (awake) {
      const blink = Math.sin(t * 0.7 + (o.phase || 0) * 5) > 0.95 ? 0.15 : 1;
      for (const dx of [-0.24, 0.26]) {
        const ex = dx * bw, ey = base - bh * 0.55;
        const eg = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, r * 0.16);
        eg.addColorStop(0, '#eafff0'); eg.addColorStop(0.5, vine); eg.addColorStop(1, vine + '00');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.13, r * 0.1 * blink, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#141810';
        ctx.beginPath(); ctx.arc(ex + (attack ? r * 0.04 : r * 0.02), ey, Math.max(1, r * 0.045) * blink, 0, TAU); ctx.fill();
      }
    }

    /* vines from the crown, lying over the stone until they lash */
    const vineN = 4, reach = r * 1.2, topY = base - bh;
    for (let i = 0; i < vineN; i++) {
      const spread = i / (vineN - 1) - 0.5;               // -0.5..0.5
      const ox = spread * bw * 0.6;
      const oy = topY + Math.abs(spread) * bh * 0.3;      // centre vines sit higher on the crown
      let ang, ext;
      if (attack) {
        const lash = Math.max(0, Math.sin(t * 12 - i * 1.1));
        ang = -0.2 + spread * 0.5 - lash * 0.55;          // whip forward
        ext = 1 + lash * 1.0;
      } else if (dormant) {
        ang = 0.75 + spread * 0.5; ext = 0.5;             // coil down over the stone
      } else if (dead) {
        ang = 0.95 + spread * 0.3; ext = 0.55;            // wilt
      } else {
        ang = Math.PI / 2 - spread * 2.1 + Math.sin(t * 1.6 + i * 1.7) * 0.08;   // draped down over the stone, stirring (never up like horns)
        ext = 0.85;
      }
      const tipX = ox + Math.cos(ang) * reach * ext, tipY = oy + Math.sin(ang) * reach * ext;
      const midX = ox + Math.cos(ang) * reach * 0.5 * ext - Math.sin(ang) * r * 0.16;
      const midY = oy + Math.sin(ang) * reach * 0.5 * ext;
      ctx.strokeStyle = shade(vine, (i % 2) ? 6 : -10); ctx.lineWidth = Math.max(1.5, r * 0.1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
      ctx.fillStyle = shade(vine, 4); ctx.beginPath(); ctx.arc(tipX, tipY, Math.max(1, r * 0.06), 0, TAU); ctx.fill();   // a bud, not a curl
      if (!dead) { ctx.fillStyle = shade(vine, -6); ctx.beginPath(); ctx.ellipse(midX, midY, r * 0.12, r * 0.06, ang, 0, TAU); ctx.fill(); }
    }
  }

  /* ============ KIPSU — pack weasel-fox with a patterned biolum tail ========
     "A weasel's face, a fox's ears, and a fluffy bioluminescent tail whose
     pattern is unique to each individual." A low, sleek, curious pack animal:
     bounding gait, swivelling ears, and a bushy tail that carries this
     individual's glow pattern (rings / waves / spots / spiral / twin-stripe,
     chosen from its stable markSeed so it reads the same on card, field and
     in the Vakarborac). The tail only lights when bioluminescence is on;
     otherwise the pattern reads as pale fur markings. */
  const KIPSU_PATTERNS = ['rings', 'waves', 'spots', 'spiral', 'twin-stripe'];
  function kipsuNormal(pts, i) {
    const n = pts.length, a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1;
    return [-dy / L, dx / L];
  }
  function drawKipsu(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const coat = sp.color || '#a3703f';
    const glow = sp.color2 || '#68e0c8';
    const moving = state === 'walk' || state === 'run';
    const rate = state === 'run' ? 14 : 8;
    const idleBob = state === 'idle' ? Math.sin(t * 2.4) * r * 0.05 : 0;
    const dormant = state === 'dormant';
    const dead = state === 'death';
    const attack = state === 'attack' || state === 'special';
    const lunge = attack ? Math.max(0, Math.sin(t * 12)) * r * 0.3 : 0;
    const biolumOn = !!o.biolum;
    const bodyW = r * 0.9, bodyH = r * 0.5;   // low + sleek
    const y0 = -r * 0.05 + idleBob + (dormant ? r * 0.3 : 0);
    const pat = KIPSU_PATTERNS[(o.indiv && o.indiv.markSeed != null ? o.indiv.markSeed : 0) % 5];

    /* ---- legs (behind body): bounding gait; tucked away when curled ---- */
    if (!dormant && !dead) {
      ctx.strokeStyle = shade(coat, -42); ctx.lineWidth = Math.max(2, r * 0.13); ctx.lineCap = 'round';
      const legY = y0 + bodyH * 0.5, footY = r * 0.82;
      [-bodyW * 0.55, -bodyW * 0.28, bodyW * 0.22, bodyW * 0.5].forEach((lx, i) => {
        const sw = moving ? Math.sin(t * rate + i * Math.PI * 0.9) * r * 0.24 : Math.sin(t * 2 + i) * r * 0.02;
        ctx.beginPath(); ctx.moveTo(lx, legY); ctx.lineTo(lx + sw, footY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(lx + sw - r * 0.06, footY); ctx.lineTo(lx + sw + r * 0.09, footY); ctx.stroke();
      });
    }

    /* ---- tail: bushy plume carrying the biolum pattern ---- */
    const wag = dead ? 0 : Math.sin(t * (moving ? 7 : 3)) * 0.22;
    const tBaseX = -bodyW * 0.78, tBaseY = y0;
    let tCX, tCY, tEX, tEY;
    if (dormant) { tCX = -bodyW * 0.15; tCY = y0 - r * 0.55; tEX = bodyW * 0.55; tEY = y0 - r * 0.05; }   // curls over the body
    else if (dead) { tCX = -bodyW * 1.15; tCY = y0 + r * 0.25; tEX = -bodyW * 1.4; tEY = r * 0.7; }        // limp to the ground
    else { tCX = -bodyW * 1.3; tCY = y0 - r * 0.45 + wag * r; tEX = -bodyW * 1.55; tEY = y0 - r * 0.6 + wag * r * 1.3; }
    const N = 8, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, m = 1 - u;
      pts.push([m * m * tBaseX + 2 * m * u * tCX + u * u * tEX, m * m * tBaseY + 2 * m * u * tCY + u * u * tEY]);
    }
    const wfn = (u) => r * (0.13 + 0.42 * u);   // thin at the root, bushy at the tip
    /* plume outline */
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const [nx, ny] = kipsuNormal(pts, i), w = wfn(i / N);
      top.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
      bot.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
    }
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(top[i][0], top[i][1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    const tg = ctx.createLinearGradient(tBaseX, y0, tEX, tEY);
    tg.addColorStop(0, shade(coat, -6)); tg.addColorStop(1, shade(coat, 14));
    ctx.fillStyle = tg; ctx.fill();
    /* pattern, clipped inside the plume */
    ctx.save(); ctx.clip();
    const patCol = biolumOn ? glow : shade(coat, 24);
    ctx.strokeStyle = patCol; ctx.fillStyle = patCol;
    ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.lineCap = 'round';
    if (biolumOn) { ctx.shadowColor = glow; ctx.shadowBlur = r * 0.45; }
    if (pat === 'rings') {
      for (let i = 2; i <= N; i += 2) { const [nx, ny] = kipsuNormal(pts, i), w = wfn(i / N) * 1.1; ctx.beginPath(); ctx.moveTo(pts[i][0] - nx * w, pts[i][1] - ny * w); ctx.lineTo(pts[i][0] + nx * w, pts[i][1] + ny * w); ctx.stroke(); }
    } else if (pat === 'twin-stripe') {
      for (const s of [-0.45, 0.45]) { ctx.beginPath(); for (let i = 0; i <= N; i++) { const [nx, ny] = kipsuNormal(pts, i), w = wfn(i / N); const x = pts[i][0] + nx * w * s, y = pts[i][1] + ny * w * s; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
    } else if (pat === 'waves') {
      ctx.beginPath(); for (let i = 0; i <= N; i++) { const [nx, ny] = kipsuNormal(pts, i), w = wfn(i / N) * 0.6 * Math.sin(i * 1.5); const x = pts[i][0] + nx * w, y = pts[i][1] + ny * w; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    } else if (pat === 'spots') {
      for (let i = 1; i <= N; i++) { const [nx, ny] = kipsuNormal(pts, i), s = (i % 2 ? 0.4 : -0.4) * wfn(i / N); ctx.beginPath(); ctx.arc(pts[i][0] + nx * s, pts[i][1] + ny * s, r * 0.09, 0, TAU); ctx.fill(); }
    } else { /* spiral — concentric arcs near the bushy tip */
      const c = pts[N - 1]; for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(c[0], c[1], r * 0.12 * k, t * 0.5 + k, t * 0.5 + k + Math.PI * 1.4); ctx.stroke(); }
    }
    ctx.shadowBlur = 0;
    ctx.restore();
    /* glowing pale tip pom (unclipped, so its bloom shows) */
    const tip = pts[N];
    if (biolumOn) { ctx.shadowColor = glow; ctx.shadowBlur = r * 0.8; }
    ctx.fillStyle = biolumOn ? '#eafffb' : shade(coat, 30);
    ctx.beginPath(); ctx.arc(tip[0], tip[1], r * 0.15, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;

    /* ---- head placement (tucks in when curled) ---- */
    let hx, hy; const hr = r * 0.3;
    if (dormant) { hx = bodyW * 0.45; hy = y0 + r * 0.06; }
    else { hx = bodyW * 0.9 + lunge; hy = y0 - bodyH * 0.35 + Math.sin(t * 2.4) * r * 0.03; }

    /* ---- fox ears (behind the head so it overlaps their base) ---- */
    if (!dead) {
      const swiv = dormant ? 0 : Math.sin(t * 1.8) * 0.12;
      for (const s of [-0.5, 0.15]) {
        const bx = hx + hr * s, by = hy - hr * 0.5;
        const tipX = bx + hr * (s < 0 ? -0.15 : 0.35) + (dormant ? (s < 0 ? -0.5 : 0.5) * hr : swiv * hr * 2);
        const tipY = by - hr * (dormant ? 0.35 : 1.35);   // folded back when curled
        ctx.fillStyle = shade(coat, 2);
        ctx.beginPath();
        ctx.moveTo(bx - hr * 0.28, by);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(bx + hr * 0.32, by);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = shade(coat, 26);   // inner ear
        ctx.beginPath();
        ctx.moveTo(bx - hr * 0.1, by - hr * 0.05);
        ctx.lineTo((bx + tipX) / 2, (by + tipY) / 2);
        ctx.lineTo(bx + hr * 0.14, by - hr * 0.05);
        ctx.closePath(); ctx.fill();
      }
    }

    /* ---- body (sleek) + pale belly ---- */
    const grd = ctx.createLinearGradient(0, y0 - bodyH, 0, y0 + bodyH);
    grd.addColorStop(0, shade(coat, 20)); grd.addColorStop(1, shade(coat, -16));
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.ellipse(lunge * 0.3, y0, bodyW, bodyH * (dormant ? 1.15 : 1), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(coat, 34) + 'aa';
    ctx.beginPath(); ctx.ellipse(bodyW * 0.22 + lunge * 0.3, y0 + bodyH * 0.32, bodyW * 0.55, bodyH * 0.48, 0, 0, TAU); ctx.fill();

    /* ---- head + weasel snout ---- */
    ctx.fillStyle = shade(coat, 12);
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.fill();
    /* elongated snout */
    const snX = hx + hr * (dormant ? 0.2 : 0.85), snY = hy + hr * 0.28;
    ctx.beginPath(); ctx.ellipse(snX, snY, hr * 0.6, hr * 0.42, dormant ? 0.3 : 0, 0, TAU); ctx.fill();
    /* nose */
    ctx.fillStyle = '#1c130c';
    ctx.beginPath(); ctx.arc(snX + hr * 0.5, snY, Math.max(1.2, hr * 0.16), 0, TAU); ctx.fill();
    /* whiskers */
    if (!dormant && !dead) {
      ctx.strokeStyle = '#e8e0d066'; ctx.lineWidth = 1;
      for (const wy of [-0.15, 0.1, 0.35]) { ctx.beginPath(); ctx.moveTo(snX + hr * 0.35, snY + hr * wy); ctx.lineTo(snX + hr * 1.3, snY + hr * (wy - 0.15)); ctx.stroke(); }
    }
    /* eye — big + curious; closes when curled or dead; narrows on a strike */
    if (dormant || dead) {
      ctx.strokeStyle = '#1c130c'; ctx.lineWidth = Math.max(1, hr * 0.12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx + hr * 0.05, hy - hr * 0.1); ctx.lineTo(hx + hr * 0.5, hy - hr * 0.1); ctx.stroke();
    } else {
      const eyH = attack ? 0.6 : 1;
      ctx.fillStyle = '#1c130c';
      ctx.beginPath(); ctx.ellipse(hx + hr * 0.35, hy - hr * 0.08, hr * 0.2, hr * 0.24 * eyH, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffffcc';
      ctx.beginPath(); ctx.arc(hx + hr * 0.29, hy - hr * 0.18, hr * 0.07, 0, TAU); ctx.fill();
    }
  }

  /* ============ MIKOLO MOKO — small snake-bodied relic thief ============
     "A small, snake-bodied, single-minded thief" — the premier Relic runner.
     Fast and sinuous unburdened (a travelling S-wave, flicking forked tongue,
     slit thief's eyes), and hunched low, slow and strained when hauling the
     Relic. Coils up to lurk and wait. Camouflage (its only defense) is the
     caller's alpha fade; here we just read as a sleek, sneaky serpent. */
  function mikoloNormal(pts, i) {
    const n = pts.length, a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1;
    return [-dy / L, dx / L];
  }
  function drawMikolo(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const coat = sp.color || '#7a9455';
    const belly = shade(coat, 30);
    const mark = sp.color2 || '#55703a';
    const moving = state === 'walk' || state === 'run';
    const running = state === 'run';
    const dormant = state === 'dormant';
    const dead = state === 'death';
    const attack = state === 'attack' || state === 'special';
    const carrying = !!o.hasRelic;

    /* --- snake head (reused by the coiled + extended poses) --- */
    function head(hx, hy, hr, ang, closed) {
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
      ctx.fillStyle = shade(coat, 14);
      ctx.beginPath(); ctx.ellipse(0, 0, hr * 1.15, hr * 0.8, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hr * 0.72, hr * 0.1, hr * 0.55, hr * 0.5, 0, 0, TAU); ctx.fill();   // snout
      ctx.fillStyle = mark;                                                                              // dark crown marking
      ctx.beginPath(); ctx.ellipse(-hr * 0.1, -hr * 0.16, hr * 0.72, hr * 0.34, 0, 0, TAU); ctx.fill();
      if (closed) {
        ctx.strokeStyle = '#161009'; ctx.lineWidth = Math.max(1, hr * 0.1); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hr * 0.02, -hr * 0.28); ctx.lineTo(hr * 0.34, -hr * 0.28); ctx.stroke();
      } else {
        ctx.fillStyle = '#f2d84a';                                                                       // slit thief's eye
        ctx.beginPath(); ctx.ellipse(hr * 0.16, -hr * 0.28, hr * 0.24, hr * 0.17, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#161009'; ctx.lineWidth = Math.max(1, hr * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hr * 0.16, -hr * 0.43); ctx.lineTo(hr * 0.16, -hr * 0.13); ctx.stroke();
      }
      ctx.fillStyle = '#161009';                                                                         // nostril
      ctx.beginPath(); ctx.arc(hr * 1.08, hr * 0.04, Math.max(0.8, hr * 0.06), 0, TAU); ctx.fill();
      /* forked tongue — tastes the air when unburdened & alert */
      if (!carrying && !closed && (attack || Math.sin(t * 3 + (o.phase || 0)) > 0.5)) {
        const ext = hr * (1.05 + 0.8 * Math.abs(Math.sin(t * 13)));
        const bx = hr * 1.15, by = hr * 0.14;
        ctx.strokeStyle = '#c23a52'; ctx.lineWidth = Math.max(1, hr * 0.1); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + ext, by); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx + ext, by); ctx.lineTo(bx + ext + hr * 0.28, by - hr * 0.16);
        ctx.moveTo(bx + ext, by); ctx.lineTo(bx + ext + hr * 0.28, by + hr * 0.16);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* --- coiled at rest (lurking / waiting) --- */
    if (dormant) {
      const cy = r * 0.2, turns = 2.3, steps = 46, maxR = r * 0.7;
      for (let i = steps; i >= 0; i--) {
        const f = i / steps, ang = f * turns * TAU;
        const x = Math.cos(ang) * maxR * (0.25 + 0.75 * f);
        const y = cy + Math.sin(ang) * maxR * (0.25 + 0.75 * f) * 0.55;
        ctx.fillStyle = shade(coat, -14 + (1 - f) * 26);
        ctx.beginPath(); ctx.arc(x, y, r * (0.09 + 0.12 * f), 0, TAU); ctx.fill();
      }
      head(maxR * 0.24, cy - r * 0.04, r * 0.24, 0.15, true);
      return;
    }

    /* --- extended body: a travelling S-wave --- */
    const speed = running ? 9 : moving ? 6 : (carrying ? 1.6 : 2.6);
    const humps = carrying ? 1.1 : 1.7;
    const amp = (carrying ? 0.08 : running ? 0.4 : moving ? 0.32 : 0.2) * r;
    const ground = r * 0.34;                                   // lies low to the ground
    const frontLift = dead ? 0 : (carrying ? r * 0.2 : r * 0.6);   // neck/head rears up
    const x0 = -r * 1.35, x1 = r * (carrying ? 0.72 : 0.95);
    const N = 12, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const taper = 0.55 + 0.45 * (1 - u);                    // tail waves the most
      const wob = dead ? 0 : Math.sin(u * Math.PI * humps * 2 - t * speed) * amp * taper;
      pts.push([x0 + (x1 - x0) * u, ground + wob - frontLift * (u * u)]);
    }
    const wfn = (u) => r * (0.05 + 0.2 * u);                   // pointy tail → thick neck

    /* body outline */
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const [nx, ny] = mikoloNormal(pts, i), w = wfn(i / N);
      top.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
      bot.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i <= N; i++) ctx.lineTo(top[i][0], top[i][1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    const grd = ctx.createLinearGradient(0, ground - r * 0.3, 0, ground + r * 0.3);
    grd.addColorStop(0, shade(coat, 16)); grd.addColorStop(1, shade(coat, -14));
    ctx.fillStyle = grd; ctx.fill();
    /* pale belly along the underside */
    ctx.strokeStyle = belly + '88'; ctx.lineWidth = Math.max(1, r * 0.045); ctx.lineCap = 'round';
    ctx.beginPath(); for (let i = 0; i <= N; i++) { const p = bot[i]; i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.stroke();
    /* dorsal diamond markings */
    if (!dead) {
      ctx.fillStyle = mark + 'dd';
      for (let i = 2; i < N; i += 2) {
        const p = pts[i], w = wfn(i / N);
        const a = Math.atan2(pts[i + 1][1] - pts[i - 1][1], pts[i + 1][0] - pts[i - 1][0]);
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(0, -w * 0.6); ctx.lineTo(w * 0.5, 0); ctx.lineTo(0, w * 0.6); ctx.lineTo(-w * 0.5, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    /* head, angled along the neck */
    const hd = pts[N], pv = pts[N - 1];
    head(hd[0], hd[1], r * 0.3, Math.atan2(hd[1] - pv[1], hd[0] - pv[0]) + (carrying ? 0.25 : 0), dead);
  }

  /* ============ GYNGE — living rock that erupts and bites ============
     "A living creature of rock that erupts up from the ground... utterly
     motionless until something warm or vibrating comes close — then its mouth
     opens like a cave and it strikes." Dormant it reads as an inert craggy
     boulder; awake, biolum eyes kindle in a crack; striking, a cave-maw yawns
     open with stone teeth and an inner glow. Fully stationary — no legs. */
  function gyngeHash(i) { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); }
  /* shared craggy stone boulder (Gynge + Stryx): silhouette, cracks, moss.
     Returns its {base, bw, bh} so callers can place a maw, eyes or vines. */
  function rockBody(ctx, r, rock, mossCol, dead) {
    const base = r * 0.85, bw = r * 1.12, bh = r * 1.05;
    const M = 10, pts = [[-bw, base]];
    for (let i = 0; i <= M; i++) {
      const ang = Math.PI * (1 - i / M), rr = 0.8 + 0.24 * gyngeHash(i + 3);
      pts.push([Math.cos(ang) * bw * rr, base - Math.sin(ang) * bh * (0.85 + 0.28 * gyngeHash(i + 9))]);
    }
    pts.push([bw, base]);
    const grd = ctx.createLinearGradient(0, base - bh, 0, base);
    grd.addColorStop(0, shade(rock, 20)); grd.addColorStop(1, shade(rock, -22));
    ctx.fillStyle = grd;
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(rock, -48) + '99'; ctx.lineWidth = Math.max(1, r * 0.04); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo((gyngeHash(i + 20) - 0.5) * bw * 1.2, base - bh * (0.2 + 0.5 * gyngeHash(i + 30)));
      ctx.lineTo((gyngeHash(i + 40) - 0.5) * bw, base - bh * 0.02);
      ctx.stroke();
    }
    if (!dead && mossCol) {
      ctx.fillStyle = shade(mossCol, -30) + '66';
      for (let i = 0; i < 4; i++) {
        const a = gyngeHash(i + 50);
        ctx.beginPath(); ctx.ellipse((a - 0.5) * bw * 1.1, base - bh * (0.75 + 0.15 * a), r * 0.12, r * 0.06, 0, 0, TAU); ctx.fill();
      }
    }
    return { base, bw, bh };
  }
  function drawGynge(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const rock = sp.color || '#8a8578';
    const glow = sp.color2 || '#7fe0a0';
    const dormant = state === 'dormant';
    const dead = state === 'death';
    const striking = state === 'attack' || state === 'special';
    const awake = !dormant && !dead;
    const { base, bw, bh } = rockBody(ctx, r, rock, glow, dead);

    /* cave-maw across the lower face */
    const open = striking ? 0.42 + 0.32 * Math.sin(t * 12) : (awake ? 0.05 : 0);
    const my = base - bh * 0.3, mw = bw * 0.6, mh = bh * (0.07 + open * 0.72);
    if (open > 0.12) {   // inner throat glow (biolum)
      const ig = ctx.createRadialGradient(0, my, 2, 0, my, mw);
      ig.addColorStop(0, glow + 'cc'); ig.addColorStop(1, glow + '00');
      ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(0, my, mw * 1.1, mh * 1.4, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#100d0a';
    ctx.beginPath(); ctx.ellipse(0, my, mw, mh, 0, 0, TAU); ctx.fill();
    if (open > 0.08) {   // stone teeth top + bottom
      ctx.fillStyle = shade(rock, 8);
      const teeth = 6;
      for (let i = 0; i < teeth; i++) {
        const tx = -mw * 0.82 + (i / (teeth - 1)) * mw * 1.64;
        ctx.beginPath(); ctx.moveTo(tx - mw * 0.09, my - mh); ctx.lineTo(tx, my - mh * 0.3); ctx.lineTo(tx + mw * 0.09, my - mh); ctx.fill();
        ctx.beginPath(); ctx.moveTo(tx - mw * 0.09, my + mh); ctx.lineTo(tx, my + mh * 0.3); ctx.lineTo(tx + mw * 0.09, my + mh); ctx.fill();
      }
    }

    /* biolum eyes peer from an upper crack when awake */
    if (awake) {
      const blink = Math.sin(t * 0.7 + (o.phase || 0) * 5) > 0.95 ? 0.15 : 1;
      for (const dx of [-0.26, 0.24]) {
        const ex = dx * bw, ey = base - bh * 0.62;
        const eg = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, r * 0.16);
        eg.addColorStop(0, '#eafff0'); eg.addColorStop(0.5, glow); eg.addColorStop(1, glow + '00');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.14, r * 0.11 * blink, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0d1410';
        ctx.beginPath(); ctx.arc(ex + r * 0.03, ey, Math.max(1, r * 0.045) * blink, 0, TAU); ctx.fill();
      }
    }
  }

  /* ============ HVALEIA — many-eyed leviathan of water and air ============
     "An enormous, many-eyed hunter of the open water and the air above it,
     with a row of blowholes and a heavy clubbed tail." Hovers (never legs),
     a big rounded body with a dorsal ridge (its one soft spot beneath it),
     side flippers, a row of eyes for all-around vision, blowholes that spout
     on a jet, and a heavy spiked club tail that answers everything else. */
  function drawHvaleia(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const skin = sp.color || '#33658a';
    const lite = sp.color2 || '#68e0e8';
    const moving = state === 'walk' || state === 'run';
    const dead = state === 'death';
    const jetting = state === 'special';
    const striking = state === 'attack';
    const hover = dead ? 0 : Math.sin(t * 2.2) * r * 0.06;
    const undel = Math.sin(t * (moving ? 5 : 2.6)) * 0.04;
    const y0 = -r * 0.05 + hover;
    const bw = r * 1.28, bh = r * 0.72;

    /* heavy spiked club tail (rear-left), swings on a strike */
    const swing = striking ? Math.sin(t * 12) * 0.5 : Math.sin(t * 2.5) * 0.12;
    const tbx = -bw * 0.85, tex = -bw * 1.5, tey = y0 + swing * r;
    ctx.strokeStyle = shade(skin, -20); ctx.lineWidth = r * 0.26; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tbx, y0); ctx.quadraticCurveTo((tbx + tex) / 2, y0 - r * 0.2 + swing * r, tex, tey); ctx.stroke();
    ctx.fillStyle = shade(skin, -32);
    ctx.beginPath(); ctx.arc(tex, tey, r * 0.34, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(skin, -55); ctx.lineWidth = Math.max(1, r * 0.06);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(tex + Math.cos(a) * r * 0.32, tey + Math.sin(a) * r * 0.32); ctx.lineTo(tex + Math.cos(a) * r * 0.52, tey + Math.sin(a) * r * 0.52); ctx.stroke(); }

    /* side flippers */
    const fin = Math.sin(t * (moving ? 6 : 3)) * 0.2;
    ctx.fillStyle = shade(skin, -14);
    for (const s of [0.5, -0.2]) {
      ctx.save(); ctx.translate(bw * 0.1, y0 + bh * 0.55); ctx.rotate(0.5 + s + fin);
      ctx.beginPath(); ctx.ellipse(0, r * 0.3, r * 0.16, r * 0.42, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }

    /* body */
    const grd = ctx.createLinearGradient(0, y0 - bh, 0, y0 + bh);
    grd.addColorStop(0, shade(skin, 20)); grd.addColorStop(1, shade(skin, -20));
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.ellipse(0, y0, bw, bh, undel, 0, TAU); ctx.fill();
    /* pale underside (the soft spot) */
    ctx.fillStyle = shade(lite, 10) + '55';
    ctx.beginPath(); ctx.ellipse(-bw * 0.05, y0 + bh * 0.42, bw * 0.8, bh * 0.42, 0, 0, TAU); ctx.fill();

    /* dorsal ridge along the back */
    ctx.fillStyle = shade(skin, -30);
    for (let i = -2; i <= 2; i++) {
      const bx = i * bw * 0.26;
      const surf = Math.sqrt(Math.max(0, 1 - (bx / bw) * (bx / bw)));
      ctx.beginPath();
      ctx.moveTo(bx - r * 0.1, y0 - bh * surf); ctx.lineTo(bx, y0 - bh * surf - r * 0.24); ctx.lineTo(bx + r * 0.1, y0 - bh * surf);
      ctx.closePath(); ctx.fill();
    }
    /* blowholes on top — spout when jetting */
    for (let i = 0; i < 3; i++) {
      const bx = -bw * 0.28 + i * bw * 0.3;
      ctx.fillStyle = shade(skin, -55);
      ctx.beginPath(); ctx.arc(bx, y0 - bh * 0.72, r * 0.06, 0, TAU); ctx.fill();
      if (jetting) {
        const h = (0.7 + 0.4 * Math.sin(t * 18 + i)) * r;
        const sg = ctx.createLinearGradient(bx, y0 - bh * 0.8, bx, y0 - bh * 0.8 - h);
        sg.addColorStop(0, '#bfe8ffcc'); sg.addColorStop(1, '#bfe8ff00');
        ctx.strokeStyle = sg; ctx.lineWidth = r * 0.12; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, y0 - bh * 0.78); ctx.lineTo(bx + Math.sin(t * 9 + i) * r * 0.1, y0 - bh * 0.78 - h); ctx.stroke();
      }
    }

    /* many eyes down the flank — all-around vision */
    if (!dead) {
      const blink = Math.sin(t * 0.6 + (o.phase || 0)) > 0.96 ? 0.15 : 1;
      const eyeXs = [bw * 0.72, bw * 0.5, bw * 0.24, -bw * 0.04, -bw * 0.32];
      const eyeYs = [y0 - bh * 0.15, y0 - bh * 0.4, y0 - bh * 0.5, y0 - bh * 0.45, y0 - bh * 0.32];
      for (let i = 0; i < eyeXs.length; i++) {
        const er = r * (i === 0 ? 0.14 : 0.1);
        ctx.fillStyle = '#f0f4ea';
        ctx.beginPath(); ctx.ellipse(eyeXs[i], eyeYs[i], er, er * blink, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#12202a';
        ctx.beginPath(); ctx.arc(eyeXs[i] + er * 0.3, eyeYs[i], Math.max(1, er * 0.5) * blink, 0, TAU); ctx.fill();
      }
    }
    /* wide jaw at the front, opens on a strike */
    const jaw = striking ? 0.4 + 0.3 * Math.sin(t * 13) : 0.08;
    ctx.fillStyle = shade(skin, -62);
    ctx.beginPath();
    ctx.moveTo(bw * 0.62, y0 + bh * 0.05);
    ctx.lineTo(bw * (1.02 + jaw * 0.2), y0 + bh * (0.02 - jaw));
    ctx.lineTo(bw * (1.02 + jaw * 0.2), y0 + bh * (0.35 + jaw));
    ctx.lineTo(bw * 0.62, y0 + bh * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eef2e6';   // baleen/teeth
    for (let i = 0; i < 5; i++) { const tx = bw * (0.7 + i * 0.06); ctx.beginPath(); ctx.moveTo(tx, y0 + bh * 0.06); ctx.lineTo(tx + r * 0.03, y0 + bh * (0.06 + jaw * 0.6)); ctx.lineTo(tx + r * 0.06, y0 + bh * 0.06); ctx.fill(); }
  }

  /* ============ LÚTUT — winged maw-beast, apex flyer ============
     A vast round-bodied predator that is mostly gaping fanged mouth: glowing
     eyes and a crown of horns over an enormous toothed maw, tattered brown
     bat-wings with a wrist claw, tiny clawed legs, and a long spiked mace
     tail (with a little face on the ball). Hovers; never lands. */
  function drawLutut(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const body = sp.color || '#6d6a80';
    const dark = sp.color2 || '#44415c';
    const moving = state === 'walk' || state === 'run';
    const dormant = state === 'dormant';
    const dead = state === 'death';
    const screech = state === 'special';
    const rage = state === 'attack' || screech;
    const hover = dead ? 0 : Math.sin(t * (moving ? 4.5 : 2.5)) * r * 0.06;
    const cx = 0, cy = -r * 0.02 + hover + (dormant ? r * 0.22 : 0) + (dead ? r * 0.16 : 0);
    const R = r * 0.8;
    const flap = dead ? -0.5 : Math.sin(t * (moving || rage ? 11 : 5)) * (moving || rage ? 0.6 : 0.32);

    /* ---- wings (behind): big tattered brown membrane, sweeping up & out,
           with the finger struts and a wrist claw ---- */
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(cx - R * 0.1, cy - R * 0.62);
      ctx.rotate(s * (0.32 + flap * 0.5));
      const span = R * 2.9;
      const fh = (i) => -R * (1.12 - i * 0.2);          // finger tip heights (top one tallest)
      const mg = ctx.createLinearGradient(0, -R, s * span, -R * 0.2);
      mg.addColorStop(0, '#42311f'); mg.addColorStop(1, '#70552f');
      ctx.fillStyle = mg;
      const f = [0.36, 0.62, 0.82, 1.0];
      ctx.beginPath(); ctx.moveTo(0, R * 0.1);
      ctx.lineTo(s * span * f[0], fh(0));                 // leading edge up to the top finger
      for (let i = 0; i < f.length - 1; i++) {            // scalloped trailing edge between fingers
        const fx = s * span * f[i], fy = fh(i), nx = s * span * f[i + 1], ny = fh(i + 1);
        ctx.quadraticCurveTo((fx + nx) / 2, (fy + ny) / 2 + R * 0.42, nx, ny);
      }
      ctx.quadraticCurveTo(s * span * 0.55, R * 0.6, s * span * 0.2, R * 0.4);   // wing root fold
      ctx.quadraticCurveTo(s * span * 0.06, R * 0.2, 0, R * 0.1);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(dark, -12); ctx.lineWidth = Math.max(1.5, R * 0.05); ctx.lineCap = 'round';
      for (let i = 0; i < f.length; i++) { ctx.beginPath(); ctx.moveTo(0, R * 0.1); ctx.lineTo(s * span * f[i], fh(i)); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(s * span * f[0], fh(0)); ctx.quadraticCurveTo(s * span * (f[0] + 0.1), fh(0) - R * 0.26, s * span * (f[0] - 0.02), fh(0) - R * 0.22); ctx.stroke();  // wrist claw
      ctx.fillStyle = '#0000002e';    // tattered thin patches / holes
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(s * span * (0.4 + i * 0.12), -R * (0.35 + (i % 2) * 0.28), R * 0.09, R * 0.06, 0, 0, TAU); ctx.fill(); }
      ctx.restore();
    }

    /* ---- spiked mace tail (behind, curling down-back) ---- */
    {
      const sway = dead ? 0.4 : Math.sin(t * 2) * 0.2;
      const bx = cx - R * 0.66, by = cy + R * 0.2;
      const ex = cx - R * 1.55, ey = cy + R * (1.05 + sway);
      const mx = cx - R * 1.5, my = cy + R * (0.35 + sway * 0.5);
      ctx.strokeStyle = shade(body, -18); ctx.lineWidth = R * 0.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      ctx.fillStyle = shade(dark, 2);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * R * 0.24, ey + Math.sin(a) * R * 0.24); ctx.lineTo(ex + Math.cos(a - 0.13) * R * 0.5, ey + Math.sin(a - 0.13) * R * 0.5); ctx.lineTo(ex + Math.cos(a + 0.13) * R * 0.5, ey + Math.sin(a + 0.13) * R * 0.5); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = shade(body, -26); ctx.beginPath(); ctx.arc(ex, ey, R * 0.28, 0, TAU); ctx.fill();
    }

    /* ---- little clawed legs dangling under the body ---- */
    ctx.strokeStyle = shade(body, -30); ctx.lineWidth = Math.max(2, R * 0.13); ctx.lineCap = 'round';
    [-0.42, -0.14, 0.14, 0.42].forEach((lx, i) => {
      const x = cx + lx * R, topY = cy + R * 0.58, botY = cy + R * (0.98 + 0.05 * Math.sin(t * 3 + i));
      ctx.lineWidth = Math.max(2, R * 0.13);
      ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x + R * 0.04, botY); ctx.stroke();
      ctx.lineWidth = Math.max(1, R * 0.045);
      for (const c of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x + R * 0.04, botY); ctx.lineTo(x + R * 0.04 + c * R * 0.08, botY + R * 0.13); ctx.stroke(); }
    });

    /* ---- body: big round warty mass ---- */
    const grd = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.2, cx, cy, R * 1.12);
    grd.addColorStop(0, shade(body, 16)); grd.addColorStop(1, shade(body, -30));
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(body, -14);
    for (let i = 0; i < 14; i++) { const a = gyngeHash(i) * TAU, rr = R * (0.42 + gyngeHash(i + 20) * 0.52); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; ctx.beginPath(); ctx.arc(x, y, R * (0.035 + gyngeHash(i + 40) * 0.05), 0, TAU); ctx.fill(); }
    ctx.fillStyle = shade(dark, -2);   // back spikes along the top ridge
    for (let i = -2; i <= 1; i++) { const a = -Math.PI * 0.5 + i * 0.32 - 0.4; const bx = cx + Math.cos(a) * R * 0.94, by = cy + Math.sin(a) * R * 0.94; ctx.beginPath(); ctx.moveTo(bx - R * 0.06, by); ctx.lineTo(bx + Math.cos(a) * R * 0.2, by + Math.sin(a) * R * 0.2); ctx.lineTo(bx + R * 0.06, by); ctx.closePath(); ctx.fill(); }

    /* ---- horns: a dark crown on top ---- */
    [[-0.62, 0.72, -0.55], [-0.24, 1.35, -0.12], [0.24, 1.4, 0.14], [0.62, 0.72, 0.55], [-0.02, 0.55, -0.95]].forEach(([hx, hlen, lean]) => {
      const bx = cx + hx * R * 0.72, by = cy - R * 0.7;
      ctx.fillStyle = shade(dark, 8);
      ctx.beginPath();
      ctx.moveTo(bx - R * 0.09, by);
      ctx.quadraticCurveTo(bx + lean * R * 0.32, by - R * hlen * 0.7, bx + lean * R * 0.42, by - R * hlen);
      ctx.quadraticCurveTo(bx + lean * R * 0.1, by - R * hlen * 0.5, bx + R * 0.09, by);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(dark, 26);
      ctx.beginPath(); ctx.moveTo(bx + lean * R * 0.42, by - R * hlen); ctx.lineTo(bx + lean * R * 0.34, by - R * hlen * 0.72); ctx.lineTo(bx + lean * R * 0.5, by - R * hlen * 0.78); ctx.closePath(); ctx.fill();
    });

    /* ---- the maw: giant gaping fanged mouth at the front ---- */
    const gape = dead ? 0.12 : dormant ? 0.05 : rage ? 0.85 + 0.18 * Math.sin(t * 13) : 0.34 + 0.05 * Math.sin(t * 2.2);
    const upA = -gape * 0.4, loA = gape;   // opens mostly downward
    ctx.fillStyle = '#1b0a0e';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(upA) * R * 0.08, cy + Math.sin(upA) * R * 0.08);
    ctx.lineTo(cx + Math.cos(upA) * R * 1.02, cy + Math.sin(upA) * R * 1.02);
    ctx.arc(cx, cy, R * 1.02, upA, loA);
    ctx.closePath(); ctx.fill();
    const midA = (upA + loA) / 2;
    ctx.fillStyle = '#7a2233';   // throat / tongue
    ctx.beginPath(); ctx.ellipse(cx + Math.cos(midA) * R * 0.6, cy + Math.sin(midA) * R * 0.6, R * 0.3, R * (0.12 + gape * 0.18), midA, 0, TAU); ctx.fill();
    const teeth = (ang, dir) => {
      ctx.fillStyle = '#e9e3d0';
      for (let i = 2; i <= 9; i++) {
        const d = R * (i / 10), bx = cx + Math.cos(ang) * d, by = cy + Math.sin(ang) * d;
        const tl = R * 0.15 * (0.6 + (i % 2) * 0.5), p = ang + dir * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(bx - Math.cos(ang) * R * 0.04, by - Math.sin(ang) * R * 0.04);
        ctx.lineTo(bx + Math.cos(p) * tl, by + Math.sin(p) * tl);
        ctx.lineTo(bx + Math.cos(ang) * R * 0.04, by + Math.sin(ang) * R * 0.04);
        ctx.closePath(); ctx.fill();
      }
    };
    teeth(upA, 1); teeth(loA, -1);

    /* ---- eyes: glowing yellow, over the maw ---- */
    if (!dead && !dormant) {
      ctx.strokeStyle = shade(dark, -12); ctx.lineWidth = Math.max(2, R * 0.09); ctx.lineCap = 'round';   // brow
      ctx.beginPath(); ctx.moveTo(cx + R * 0.24, cy - R * 0.52); ctx.quadraticCurveTo(cx + R * 0.52, cy - R * 0.66, cx + R * 0.82, cy - R * 0.34); ctx.stroke();
      for (const [ex, ey] of [[R * 0.4, -R * 0.42], [R * 0.66, -R * 0.3]]) {
        const gx = cx + ex, gy = cy + ey;
        const eg = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, R * 0.2);
        eg.addColorStop(0, '#fff3b0'); eg.addColorStop(0.4, '#ffc21e'); eg.addColorStop(1, '#ff7a0e00');
        ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(gx, gy, R * 0.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1a1008'; ctx.beginPath(); ctx.ellipse(gx + R * 0.02, gy, R * 0.03, R * 0.075, 0, 0, TAU); ctx.fill();
      }
    } else {
      ctx.strokeStyle = shade(dark, -18); ctx.lineWidth = Math.max(1.5, R * 0.06);
      for (const [ex, ey] of [[R * 0.4, -R * 0.42], [R * 0.66, -R * 0.3]]) { ctx.beginPath(); ctx.moveTo(cx + ex - R * 0.08, cy + ey); ctx.lineTo(cx + ex + R * 0.08, cy + ey); ctx.stroke(); }
    }

    /* ---- screech rings ---- */
    if (screech) {
      ctx.strokeStyle = '#fff6d0';
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.5 + i * 0.33) % 1;
        ctx.globalAlpha = (1 - ph) * 0.6; ctx.lineWidth = Math.max(1, R * 0.05);
        ctx.beginPath(); ctx.arc(cx + R * 0.95, cy + Math.sin(midA) * R * 0.5, R * (0.3 + ph * 1.3), -0.6, 0.6); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ============ BLOB (buds, fruit, sprengju) ============ */
  function drawBlob(ctx, o, t, state) {
    const sp = o.sp, r = o.r, F = sp.features || {};
    const col = sp.color || '#8a6f4a', col2 = sp.color2 || col;
    const fruit = F.fruit;                 // 'strike' | 'pace' | 'mend' | 'guard' | undefined
    const puls = 1 + Math.sin(t * 3) * 0.06;
    const R = r * 0.75 * puls;

    /* Skith Grass (pace): a wind-bleached bundle of blades, no orb */
    if (fruit === 'pace') {
      ctx.strokeStyle = shade(col, -8); ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.lineCap = 'round';
      const blades = 7;
      for (let i = 0; i < blades; i++) {
        const f = i / (blades - 1) - 0.5, sway = Math.sin(t * 2.2 + i) * 0.2;
        ctx.beginPath();
        ctx.moveTo(f * r * 0.5, r * 0.7);
        ctx.quadraticCurveTo(f * r * 0.8 + sway * r, -r * 0.1, f * r * 0.6 + sway * r * 1.6, -r * 0.85);
        ctx.stroke();
      }
      ctx.fillStyle = shade(col2, 12);
      for (let i = 0; i < blades; i += 2) { const f = i / (blades - 1) - 0.5; ctx.beginPath(); ctx.arc(f * r * 0.6 + Math.sin(t * 2.2 + i) * r * 0.2, -r * 0.85, r * 0.08, 0, TAU); ctx.fill(); }
      return;
    }

    /* body: a faceted stone (guard) or a soft orb (everything else) */
    const g = ctx.createRadialGradient(-R * 0.25, -R * 0.25, R * 0.1, 0, 0, R);
    g.addColorStop(0, shade(col, fruit === 'guard' ? 24 : 30));
    g.addColorStop(1, shade(col, fruit === 'guard' ? -26 : -15));
    ctx.fillStyle = g;
    if (fruit === 'guard') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, rr = R * (0.92 + 0.12 * ((i * 37 % 10) / 10)); const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.92; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(col, -42); ctx.lineWidth = Math.max(1, r * 0.04); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-R * 0.35, -R * 0.4); ctx.lineTo(0, 0); ctx.lineTo(R * 0.4, -R * 0.18); ctx.moveTo(0, 0); ctx.lineTo(-R * 0.12, R * 0.5); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    }

    /* Mirrordew (mend): reflective dewdrop + expanding ripple */
    if (fruit === 'mend') {
      ctx.fillStyle = '#ffffff88';
      ctx.beginPath(); ctx.ellipse(-R * 0.25, -R * 0.3, R * 0.28, R * 0.18, -0.5, 0, TAU); ctx.fill();
      const rr = (t * 0.4) % 1;
      ctx.save(); ctx.globalAlpha *= (1 - rr) * 0.7;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, r * 0.03);
      ctx.beginPath(); ctx.arc(0, 0, R * (0.4 + rr * 0.7), 0, TAU); ctx.stroke();
      ctx.restore();
    }
    /* Ember Root (strike): hot core + rising ember flecks */
    if (fruit === 'strike') {
      const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, R * 0.55);
      cg.addColorStop(0, '#fff3c8aa'); cg.addColorStop(1, col2 + '00');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, R * 0.55, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.9 + i * 0.3) % 1;
        ctx.save(); ctx.globalAlpha *= (1 - ph) * 0.9;
        ctx.fillStyle = col2 || '#ffb03a';
        ctx.beginPath(); ctx.arc(Math.sin(i * 2 + t) * R * 0.4, -ph * r * 1.05, r * 0.05, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    /* stem (not on the stone fruit) */
    if (fruit !== 'guard') {
      ctx.strokeStyle = col2; ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -R * 0.95); ctx.quadraticCurveTo(r * 0.2, -R * 1.25, r * 0.1, -R * 1.4); ctx.stroke();
    }
    /* generic glow highlight (Sprengju, Albali bud/fruit, etc.) */
    if (F.glow && !fruit) {
      ctx.fillStyle = '#ffffff88';
      ctx.beginPath(); ctx.arc(-R * 0.25, -R * 0.25, R * 0.22, 0, TAU); ctx.fill();
    }
  }

  /* ============ JU FIELD ============ */
  function drawField(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU;
      const x = Math.cos(a) * r * 0.7, y = Math.sin(a) * r * 0.45;
      /* carrot top */
      ctx.strokeStyle = sp.color2; ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath(); ctx.moveTo(x, y - r * 0.1); ctx.lineTo(x - r * 0.06, y - r * 0.28); ctx.moveTo(x, y - r * 0.1); ctx.lineTo(x + r * 0.07, y - r * 0.3); ctx.stroke();
      /* carrot body */
      ctx.fillStyle = sp.color;
      ctx.beginPath(); ctx.moveTo(x - r * 0.09, y - r * 0.1); ctx.lineTo(x, y + r * 0.22); ctx.lineTo(x + r * 0.09, y - r * 0.1); ctx.closePath(); ctx.fill();
    }
  }

  /* ============ RELIC SHARD (sprengju shaving) ============ */
  function drawRelicShard(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const hover = Math.sin(t * 2.2) * r * 0.1;
    ctx.save(); ctx.translate(0, hover); ctx.rotate(Math.sin(t * 1.1) * 0.15);
    const g = ctx.createLinearGradient(-r * 0.4, -r * 0.6, r * 0.4, r * 0.6);
    g.addColorStop(0, shade(sp.color, 35)); g.addColorStop(1, shade(sp.color, -30));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.75); ctx.lineTo(r * 0.4, -r * 0.1); ctx.lineTo(r * 0.15, r * 0.7); ctx.lineTo(-r * 0.3, r * 0.35); ctx.lineTo(-r * 0.35, -r * 0.25);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = sp.color2 + 'cc'; ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.stroke();
    /* rune */
    ctx.strokeStyle = sp.color2;
    ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.3); ctx.lineTo(r * 0.1, 0); ctx.lineTo(-r * 0.1, r * 0.3); ctx.stroke();
    ctx.restore();
  }

  /* ============ CRAB (Raf Krabbi) ============ */
  function drawCrab(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const moving = state === 'walk' || state === 'run';
    const scuttle = moving ? Math.sin(t * 16) : 0;
    const y0 = 0;
    /* legs — 3 per side */
    ctx.strokeStyle = shade(sp.color, -35); ctx.lineWidth = Math.max(1.5, r * 0.09); ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const sw = moving ? Math.sin(t * 16 + i * 2) * 0.25 : 0.05;
        ctx.beginPath();
        ctx.moveTo(s * r * 0.5, y0 + r * 0.1 - i * r * 0.12);
        ctx.lineTo(s * (r * 0.95 + Math.abs(sw) * r * 0.2), y0 + r * 0.55 - i * r * 0.1 + sw * r * 0.15);
        ctx.stroke();
      }
    }
    /* plated body */
    const g = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.4);
    g.addColorStop(0, shade(sp.color, 20)); g.addColorStop(1, shade(sp.color, -25));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, y0, r * 0.75, r * 0.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(sp.color, -50); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, y0, r * 0.5, r * 0.32, 0, 0, TAU); ctx.stroke();
    /* eyes on stalks */
    ctx.strokeStyle = shade(sp.color, -40); ctx.lineWidth = Math.max(1, r * 0.06);
    for (const s of [-0.25, 0.25]) {
      ctx.beginPath(); ctx.moveTo(s * r, y0 - r * 0.4); ctx.lineTo(s * r, y0 - r * 0.7); ctx.stroke();
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(s * r, y0 - r * 0.72, Math.max(1, r * 0.08), 0, TAU); ctx.fill();
    }
    /* claws */
    const snap = state === 'attack' ? Math.abs(Math.sin(t * 18)) : 0.15;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * r * 0.85, y0 - r * 0.05);
      ctx.rotate(s * -0.35);
      ctx.fillStyle = shade(sp.color, 8);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.32, r * 0.22, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(sp.color, -15);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.1); ctx.lineTo(s * r * 0.4, -r * (0.25 + snap * 0.25)); ctx.lineTo(s * r * 0.3, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, r * 0.08); ctx.lineTo(s * r * 0.42, r * (0.2 + snap * 0.1)); ctx.lineTo(s * r * 0.3, 0); ctx.fill();
      ctx.restore();
    }
    /* electric arcs when charged / special */
    if (state === 'special' || (o.charged && Math.sin(t * 8) > 0)) {
      ctx.strokeStyle = sp.color2 || '#7ec8e3'; ctx.lineWidth = Math.max(1, r * 0.06);
      for (let i = 0; i < 4; i++) {
        const a = t * 5 + i * TAU / 4;
        let x = Math.cos(a) * r * 0.6, y = Math.sin(a) * r * 0.4;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let sgm = 0; sgm < 3; sgm++) {
          x += (Math.sin(t * 31 + i + sgm * 7) * r * 0.25);
          y -= r * 0.18;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  /* ============ RUBBERMCFLY — ball, beak, butterfly wings, two legs (§6) ============ */
  function drawMcFly(ctx, o, t, state) {
    const sp = o.sp, r = o.r;
    const hover = Math.sin(t * 3.2) * r * 0.1;
    const flap = Math.sin(t * 10);
    /* butterfly wings — two pairs, colorful */
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.18, hover - r * 0.1);
      ctx.rotate(side * flap * 0.45);
      const wg = ctx.createRadialGradient(side * r * 0.5, -r * 0.2, 2, side * r * 0.5, -r * 0.2, r * 0.75);
      wg.addColorStop(0, '#e8a4d8dd'); wg.addColorStop(0.6, sp.color2 + 'cc'); wg.addColorStop(1, '#68e0e866');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.ellipse(side * r * 0.55, -r * 0.3, r * 0.52, r * 0.34, side * 0.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(side * r * 0.45, r * 0.18, r * 0.36, r * 0.24, side * -0.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffffff44'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.1); ctx.lineTo(side * r * 0.8, -r * 0.4); ctx.stroke();
      ctx.restore();
    }
    /* two little legs */
    ctx.strokeStyle = shade(sp.color, -45); ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.lineCap = 'round';
    for (const side of [-0.3, 0.3]) {
      ctx.beginPath(); ctx.moveTo(side * r, hover + r * 0.45);
      ctx.lineTo(side * r + Math.sin(t * 5 + side * 9) * r * 0.06, hover + r * 0.85); ctx.stroke();
    }
    /* ball body */
    const bg = ctx.createRadialGradient(-r * 0.15, hover - r * 0.15, 2, 0, hover, r * 0.55);
    bg.addColorStop(0, shade(sp.color, 30)); bg.addColorStop(1, shade(sp.color, -12));
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, hover, r * 0.52, 0, TAU); ctx.fill();
    /* beak */
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.moveTo(r * 0.42, hover - r * 0.05);
    ctx.lineTo(r * 0.78, hover + r * 0.03 + (state === 'special' ? Math.sin(t * 12) * r * 0.05 : 0));
    ctx.lineTo(r * 0.42, hover + r * 0.14);
    ctx.closePath(); ctx.fill();
    /* eyes */
    ctx.fillStyle = '#241a10';
    ctx.beginPath(); ctx.arc(r * 0.2, hover - r * 0.12, Math.max(1, r * 0.08), 0, TAU); ctx.fill();
  }

  /* ============ BIRD RIG — Kuni & Albali Byrds read as real birds (§6) ============ */
  function drawBird(ctx, o, t, state) {
    const sp = o.sp, r = o.r, F = sp.features || {};
    const moving = state === 'walk' || state === 'run';
    const idleBob = state === 'idle' ? Math.sin(t * 2.4) * r * 0.05 : 0;
    const attackLunge = state === 'attack' || state === 'special' ? Math.max(0, Math.sin(t * 12)) * r * 0.3 : 0;
    const y0 = -r * 0.15 + idleBob;
    const flap = Math.sin(t * (moving || state === 'special' ? 13 : 4.5));
    /* far wing */
    ctx.fillStyle = shade(sp.color, -28);
    ctx.save();
    ctx.translate(-r * 0.1, y0 - r * 0.25);
    ctx.rotate(-0.35 - flap * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.9, -r * 0.75, -r * 1.45, -r * 0.28);
    ctx.quadraticCurveTo(-r * 0.85, 0.06 * r, 0, 0);
    ctx.fill();
    ctx.restore();
    /* tail feathers */
    ctx.fillStyle = shade(sp.color, -16);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, y0 + r * 0.1);
      ctx.lineTo(-r * (1.15 + Math.abs(i) * 0.05), y0 + r * 0.28 + i * r * 0.14 + flap * r * 0.03);
      ctx.lineTo(-r * 0.55, y0 + r * 0.3);
      ctx.closePath(); ctx.fill();
    }
    /* legs + talons */
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = Math.max(1.5, r * 0.09); ctx.lineCap = 'round';
    for (const side of [-0.18, 0.22]) {
      const sw = moving ? Math.sin(t * 12 + side * 20) * r * 0.12 : 0;
      ctx.beginPath(); ctx.moveTo(side * r, y0 + r * 0.55);
      ctx.lineTo(side * r + sw, r * 0.85); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(side * r + sw - r * 0.09, r * 0.88); ctx.lineTo(side * r + sw + r * 0.12, r * 0.88); ctx.stroke();
    }
    /* body — upright bird oval */
    const grd = ctx.createLinearGradient(0, y0 - r * 0.6, 0, y0 + r * 0.6);
    grd.addColorStop(0, shade(sp.color, 22)); grd.addColorStop(1, shade(sp.color, -16));
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.ellipse(attackLunge * 0.3, y0, r * 0.52, r * 0.66, -0.18, 0, TAU); ctx.fill();
    /* breast feather texture */
    ctx.strokeStyle = shade(sp.color, -30) + '66'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(r * 0.12, y0 + r * 0.1 + i * r * 0.14, r * 0.2, 0.6, 2.4); ctx.stroke();
    }
    /* head + beak */
    const hx = r * 0.42 + attackLunge, hy = y0 - r * 0.62;
    ctx.fillStyle = shade(sp.color, 14);
    ctx.beginPath(); ctx.arc(hx, hy, r * 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = F.feral ? '#8a2a2a' : '#d9a441';
    ctx.beginPath();
    ctx.moveTo(hx + r * 0.22, hy - r * 0.06);
    ctx.lineTo(hx + r * (0.62 + (state === 'attack' ? 0.1 : 0)), hy + r * 0.05);
    ctx.lineTo(hx + r * 0.22, hy + r * 0.14);
    ctx.closePath(); ctx.fill();
    /* hooked tip for raptors */
    ctx.beginPath(); ctx.moveTo(hx + r * 0.6, hy + r * 0.02); ctx.lineTo(hx + r * 0.56, hy + r * 0.16); ctx.lineTo(hx + r * 0.46, hy + r * 0.08); ctx.fill();
    /* eye */
    ctx.fillStyle = '#241a10';
    ctx.beginPath(); ctx.arc(hx + r * 0.06, hy - r * 0.06, Math.max(1, r * 0.07), 0, TAU); ctx.fill();
    /* Albali: five horns with healing film */
    if (F.horns) {
      ctx.strokeStyle = sp.color2 || '#b03030'; ctx.lineWidth = Math.max(1.5, r * 0.06); ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const a = -2.1 + i * 0.3;
        ctx.beginPath(); ctx.moveTo(hx, hy - r * 0.2);
        ctx.lineTo(hx + Math.cos(a) * r * 0.55, hy - r * 0.2 + Math.sin(a) * r * 0.55); ctx.stroke();
      }
    }
    /* near wing */
    ctx.fillStyle = shade(sp.color, -8);
    ctx.save();
    ctx.translate(r * 0.05, y0 - r * 0.2);
    ctx.rotate(-0.25 + flap * 0.55);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 1.0, -r * 0.85, -r * 1.55, -r * 0.3);
    ctx.quadraticCurveTo(-r * 0.9, r * 0.1, 0, 0);
    ctx.fill();
    /* wing feather lines */
    ctx.strokeStyle = shade(sp.color, -35) + '88'; ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(-r * 0.2 * i, -r * 0.05 * i);
      ctx.lineTo(-r * (1.3 - 0.1 * i), -r * (0.4 - 0.06 * i)); ctx.stroke();
    }
    ctx.restore();
    /* rider */
    if (F.rider || o.hasRider) drawMiniAcorn(ctx, -r * 0.12, y0 - r * 0.75, r * 0.34, t, '#c8a05c', '#6d4a2e');
  }

  /* ============ PLAYER SEAL — engraved coin crest (§3) ============ */
  const sealCache = {};
  SPR.PATTERNS = ['runes', 'laurel', 'dots', 'waves', 'chevrons', 'stars', 'vines', 'knots', 'rope', 'guilloche', 'scales', 'sunrays', 'diamonds'];
  /* struck-metal finishes — each is a full palette for the coin */
  SPR.SEAL_METALS = [
    { id: 'gold', label: 'Gold', disc: '#241d14', base: '#c9a25f', light: '#f7e9bd', dark: '#8a6f42', engrave: '#f2dfa4' },
    { id: 'silver', label: 'Silver', disc: '#1b1f26', base: '#b8c0cc', light: '#f2f6fb', dark: '#6f7885', engrave: '#e9eff7' },
    { id: 'bronze', label: 'Bronze', disc: '#20160e', base: '#b5763f', light: '#eab586', dark: '#6e4321', engrave: '#edc199' },
    { id: 'obsidian', label: 'Obsidian', disc: '#120c1e', base: '#6a4ab0', light: '#cebcf5', dark: '#2c1c4a', engrave: '#dccbf7' },
    { id: 'verdigris', label: 'Verdigris', disc: '#0e1f18', base: '#3f9d7a', light: '#a6f3d2', dark: '#1e4f3c', engrave: '#c9f4e0' },
    { id: 'crimson', label: 'Crimson', disc: '#1e0d0a', base: '#b0463a', light: '#f2a898', dark: '#5a1710', engrave: '#f4c8bb' },
  ];
  SPR.SEAL_EMBLEMS = [
    { id: 'acorn', label: 'Acorn' }, { id: 'flame', label: 'Flame' }, { id: 'wave', label: 'Tide' },
    { id: 'leaf', label: 'Leaf' }, { id: 'gust', label: 'Gale' }, { id: 'star', label: 'Star' },
    { id: 'skull', label: 'Skull' }, { id: 'crystal', label: 'Relic' }, { id: 'serpent', label: 'Serpent' },
  ];
  function sealMetal(id) { return SPR.SEAL_METALS.find(m => m.id === id) || SPR.SEAL_METALS[0]; }

  SPR.drawSeal = function (ctx, x, y, R, seal, opts) {
    seal = seal || { avatarIdx: 0, patterns: [] };
    opts = opts || {};
    const key = [seal.avatarIdx || 0, seal.metal || 'gold', seal.emblem || 'acorn', (seal.patterns || []).join(','), Math.round(R)].join('|');
    let cv = sealCache[key];
    if (!cv) {
      cv = document.createElement('canvas');
      const S = Math.max(24, Math.ceil(R * 2));
      cv.width = S; cv.height = S;
      renderSeal(cv.getContext('2d'), S / 2, seal);
      sealCache[key] = cv;
    }
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    ctx.drawImage(cv, x - R, y - R, R * 2, R * 2);
    ctx.restore();
  };

  /* ---- central emblems (line-art motifs, drawn in the current style) ---- */
  const EMBLEM_FN = {
    acorn(ctx, r, seal) {
      const idx = (seal && seal.avatarIdx) || 0;
      ctx.save(); ctx.translate(0, -r * 0.13);   // centre the acorn in the coin face
      const a = r * 0.6;
      ctx.beginPath();
      ctx.moveTo(-a, -a * 0.1); ctx.quadraticCurveTo(-a * 1.05, a * 1.05, 0, a * 1.05); ctx.quadraticCurveTo(a * 1.05, a * 1.05, a, -a * 0.1); ctx.stroke();
      if (idx % 5 === 4) { ctx.beginPath(); ctx.moveTo(-a * 1.05, -a * 0.05); ctx.lineTo(0, -a * 1.35); ctx.lineTo(a * 1.05, -a * 0.05); ctx.stroke(); }
      else { ctx.beginPath(); ctx.ellipse(0, -a * 0.14, a * 1.08, a * 0.48, 0, Math.PI, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -a * 0.58); ctx.lineTo(a * 0.16, -a * 0.92); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(-a * 0.35, a * 0.22, a * 0.09, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(a * 0.35, a * 0.22, a * 0.09, 0, TAU); ctx.fill();
      ctx.restore();
    },
    flame(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.bezierCurveTo(r * 0.6, -r * 0.15, r * 0.42, r * 0.7, 0, r * 0.78);
      ctx.bezierCurveTo(-r * 0.42, r * 0.7, -r * 0.6, -r * 0.15, 0, -r * 0.85);
      ctx.closePath(); ctx.fill();
    },
    wave(ctx, r) { for (let k = -1; k <= 1; k++) { const y = k * r * 0.36; ctx.beginPath(); ctx.moveTo(-r * 0.75, y); ctx.quadraticCurveTo(-r * 0.37, y - r * 0.28, 0, y); ctx.quadraticCurveTo(r * 0.37, y + r * 0.28, r * 0.75, y); ctx.stroke(); } },
    leaf(ctx, r) {
      ctx.beginPath(); ctx.moveTo(0, -r * 0.82); ctx.quadraticCurveTo(r * 0.6, -r * 0.05, 0, r * 0.82); ctx.quadraticCurveTo(-r * 0.6, -r * 0.05, 0, -r * 0.82); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.6); ctx.lineTo(0, r * 0.6); ctx.stroke();
      for (let k = 0; k < 2; k++) { const y = -r * 0.25 + k * r * 0.38; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(r * 0.28, y - r * 0.18); ctx.moveTo(0, y); ctx.lineTo(-r * 0.28, y - r * 0.18); ctx.stroke(); }
    },
    gust(ctx, r) { for (let k = 0; k < 3; k++) { const y = -r * 0.42 + k * r * 0.42; ctx.beginPath(); ctx.moveTo(-r * 0.72, y); ctx.quadraticCurveTo(r * 0.45, y - r * 0.18, r * 0.5, y - r * 0.42); ctx.stroke(); ctx.beginPath(); ctx.arc(r * 0.46, y - r * 0.5, r * 0.13, 0.6, TAU); ctx.stroke(); } },
    star(ctx, r) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 ? r * 0.34 : r * 0.82; const x = Math.cos(a) * rad, y = Math.sin(a) * rad; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.fill(); },
    skull(ctx, r) {
      ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.55, Math.PI, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.12); ctx.lineTo(-r * 0.48, r * 0.34); ctx.lineTo(r * 0.48, r * 0.34); ctx.lineTo(r * 0.55, -r * 0.12); ctx.stroke();
      ctx.beginPath(); for (const dx of [-0.28, 0, 0.28]) { ctx.moveTo(r * dx, r * 0.34); ctx.lineTo(r * dx, r * 0.58); } ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.02, r * 0.16, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.02, r * 0.16, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, r * 0.08); ctx.lineTo(-r * 0.08, r * 0.26); ctx.lineTo(r * 0.08, r * 0.26); ctx.closePath(); ctx.fill();
    },
    crystal(ctx, r) {
      ctx.beginPath(); ctx.moveTo(0, -r * 0.82); ctx.lineTo(r * 0.5, -r * 0.2); ctx.lineTo(r * 0.3, r * 0.8); ctx.lineTo(-r * 0.3, r * 0.8); ctx.lineTo(-r * 0.5, -r * 0.2); ctx.closePath(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.2); ctx.lineTo(r * 0.5, -r * 0.2);
      ctx.moveTo(0, -r * 0.82); ctx.lineTo(-r * 0.16, -r * 0.2); ctx.lineTo(-r * 0.3, r * 0.8);
      ctx.moveTo(0, -r * 0.82); ctx.lineTo(r * 0.16, -r * 0.2); ctx.lineTo(r * 0.3, r * 0.8);
      ctx.moveTo(-r * 0.16, -r * 0.2); ctx.lineTo(0, r * 0.8);
      ctx.moveTo(r * 0.16, -r * 0.2); ctx.lineTo(0, r * 0.8);
      ctx.stroke();
    },
    serpent(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.5);
      ctx.bezierCurveTo(-r * 0.2, r * 0.2, -r * 0.9, -r * 0.3, -r * 0.2, -r * 0.5);
      ctx.bezierCurveTo(r * 0.5, -r * 0.7, r * 0.7, -r * 0.1, r * 0.35, r * 0.1);
      ctx.stroke();
      /* head + forked tongue */
      ctx.beginPath(); ctx.ellipse(r * 0.4, r * 0.16, r * 0.18, r * 0.13, 0.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.5, r * 0.28); ctx.lineTo(r * 0.72, r * 0.42); ctx.moveTo(r * 0.62, r * 0.3); ctx.lineTo(r * 0.72, r * 0.42); ctx.stroke();
    },
  };
  function drawSealEmblem(ctx, id, r, M, seal) {
    const fn = EMBLEM_FN[id] || EMBLEM_FN.acorn;
    const paint = (col, dx, dy, lw) => {
      ctx.save(); ctx.translate(dx, dy);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      fn(ctx, r, seal); ctx.restore();
    };
    paint(M.dark, r * 0.05, r * 0.06, Math.max(1, r * 0.11));   // incised shadow
    paint(M.engrave, 0, 0, Math.max(1, r * 0.09));              // struck highlight
  }

  function renderSeal(ctx, R, seal) {
    const M = sealMetal(seal && seal.metal);
    const pats = ((seal && seal.patterns) || []).slice(0, 2);
    /* metallic rim (lit from the upper-left) */
    const rim = ctx.createRadialGradient(R * 0.62, R * 0.55, R * 0.1, R, R, R);
    rim.addColorStop(0, M.light); rim.addColorStop(0.55, M.base); rim.addColorStop(1, M.dark);
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(R, R, R * 0.98, 0, TAU); ctx.fill();
    /* recessed inner face */
    const face = ctx.createRadialGradient(R * 0.72, R * 0.6, R * 0.1, R, R, R * 0.85);
    face.addColorStop(0, shade(M.disc, 20)); face.addColorStop(1, M.disc);
    ctx.fillStyle = face; ctx.beginPath(); ctx.arc(R, R, R * 0.85, 0, TAU); ctx.fill();
    /* beveled rim: bright arc up-left, shadow arc down-right */
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, R * 0.05);
    ctx.strokeStyle = M.light + 'dd'; ctx.beginPath(); ctx.arc(R, R, R * 0.905, Math.PI * 0.95, Math.PI * 1.75); ctx.stroke();
    ctx.strokeStyle = M.dark + 'dd'; ctx.beginPath(); ctx.arc(R, R, R * 0.905, Math.PI * -0.05, Math.PI * 0.75); ctx.stroke();
    /* inner engraved ring */
    ctx.strokeStyle = M.engrave + '99'; ctx.lineWidth = Math.max(0.7, R * 0.02);
    ctx.beginPath(); ctx.arc(R, R, R * 0.58, 0, TAU); ctx.stroke();
    /* engraved pattern rings */
    pats.forEach((p, pi) => { const rr = R * (pats.length === 1 ? 0.735 : pi === 0 ? 0.79 : 0.66); drawPatternRing(ctx, R, rr, p, M); });
    /* central emblem */
    ctx.save(); ctx.translate(R, R); drawSealEmblem(ctx, (seal && seal.emblem) || 'acorn', R * 0.46, M, seal); ctx.restore();
    /* specular gleam sweeping across the struck metal */
    ctx.save();
    ctx.beginPath(); ctx.arc(R, R, R * 0.98, 0, TAU); ctx.clip();
    const gl = ctx.createLinearGradient(R * 0.1, 0, R * 1.7, R * 2);
    gl.addColorStop(0.42, '#ffffff00'); gl.addColorStop(0.5, '#ffffff55'); gl.addColorStop(0.57, '#ffffff00');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, R * 2, R * 2);
    ctx.restore();
  }

  /* a sinuous band that follows the ring (radius oscillates around rr) */
  function ringWave(ctx, R, rr, lobes, amp, phase) {
    const seg = 160;
    ctx.beginPath();
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * TAU, r2 = rr + Math.sin(a * lobes + phase) * amp;
      const x = R + Math.cos(a) * r2, y = R + Math.sin(a) * r2;
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  /* continuous decorative BANDs wrapped seamlessly around the ring */
  const RING_BAND = {
    waves(ctx, R, rr) { ringWave(ctx, R, rr, 16, R * 0.05, 0); },
    guilloche(ctx, R, rr) { ringWave(ctx, R, rr, 18, R * 0.055, 0); ringWave(ctx, R, rr, 18, R * 0.055, Math.PI); },
    rope(ctx, R, rr) { ringWave(ctx, R, rr, 26, R * 0.04, 0); ringWave(ctx, R, rr, 26, R * 0.04, Math.PI); },
    vines(ctx, R, rr) {
      ringWave(ctx, R, rr, 11, R * 0.05, 0);
      const n = 22;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, cr = rr + Math.sin(a * 11) * R * 0.05;
        const x = R + Math.cos(a) * cr, y = R + Math.sin(a) * cr;
        if (i % 2 === 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -R * 0.03, R * 0.032, R * 0.014, 0.6, 0, TAU); ctx.fill(); ctx.restore(); }
        else { ctx.beginPath(); ctx.arc(x, y, R * 0.013, 0, TAU); ctx.fill(); }
      }
    },
  };
  /* repeated STAMP motifs (drawn at each ring position, tangent-oriented) */
  const RING_STAMP = {
    runes: { n: 18, draw(ctx, u, i) { ctx.strokeRect(-u * 0.45, -u, u * 0.9, u * 2); ctx.beginPath(); ctx.moveTo(-u * 0.45, -u * 0.3); ctx.lineTo(u * 0.45, i % 2 ? -u * 0.85 : u * 0.1); ctx.moveTo(-u * 0.45, u * 0.4); ctx.lineTo(u * 0.45, i % 3 ? u * 0.9 : u * 0.15); ctx.stroke(); } },
    laurel: { n: 22, draw(ctx, u) { for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0, s * u * 0.5, u * 0.28, u * 0.72, s * 0.5, 0, TAU); ctx.fill(); } } },
    dots: { n: 26, draw(ctx, u, i) { ctx.beginPath(); ctx.arc(0, 0, i % 2 ? u * 0.5 : u * 0.28, 0, TAU); ctx.fill(); } },
    chevrons: { n: 20, draw(ctx, u) { ctx.beginPath(); ctx.moveTo(-u * 0.7, u * 0.5); ctx.lineTo(0, -u * 0.6); ctx.lineTo(u * 0.7, u * 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-u * 0.7, u * 0.95); ctx.lineTo(0, -u * 0.15); ctx.lineTo(u * 0.7, u * 0.95); ctx.stroke(); } },
    stars: {
      n: 16, draw(ctx, u, i) {
        if (i % 2) { ctx.beginPath(); ctx.arc(0, 0, u * 0.26, 0, TAU); ctx.fill(); return; }
        ctx.beginPath();
        for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 ? u * 0.36 : u * 0.9; k ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); }
        ctx.closePath(); ctx.fill();
      },
    },
    knots: { n: 15, draw(ctx, u) { ctx.beginPath(); ctx.arc(-u * 0.34, 0, u * 0.5, -0.7, Math.PI + 0.7); ctx.stroke(); ctx.beginPath(); ctx.arc(u * 0.34, 0, u * 0.5, Math.PI - 0.7, TAU + 0.7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, u * 0.2, 0, TAU); ctx.stroke(); } },
    scales: { n: 24, draw(ctx, u) { ctx.beginPath(); ctx.arc(0, u * 0.45, u * 0.62, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); } },
    sunrays: { n: 30, draw(ctx, u, i) { ctx.lineWidth = Math.max(0.6, u * (i % 2 ? 0.16 : 0.26)); ctx.beginPath(); ctx.moveTo(0, -u * (i % 2 ? 0.5 : 0.95)); ctx.lineTo(0, u * 0.65); ctx.stroke(); } },
    diamonds: { n: 20, draw(ctx, u) { ctx.beginPath(); ctx.moveTo(0, -u * 0.85); ctx.lineTo(u * 0.5, 0); ctx.lineTo(0, u * 0.85); ctx.lineTo(-u * 0.5, 0); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, u * 0.13, 0, TAU); ctx.fill(); } },
  };

  function drawPatternRing(ctx, R, rr, pattern, M) {
    const paint = (col, dx, dy) => {
      ctx.save(); ctx.translate(dx, dy);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(0.7, R * 0.028); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const band = RING_BAND[pattern];
      if (band) band(ctx, R, rr);
      else {
        const S = RING_STAMP[pattern] || RING_STAMP.dots, u = R * 0.072;
        for (let i = 0; i < S.n; i++) {
          const a = i / S.n * TAU;
          ctx.save();
          ctx.translate(R + Math.cos(a) * rr, R + Math.sin(a) * rr);
          ctx.rotate(a + Math.PI / 2);
          S.draw(ctx, u, i, S.n);
          ctx.restore();
        }
      }
      ctx.restore();
    };
    paint(M.dark, R * 0.015, R * 0.02);   // incised shadow
    paint(M.engrave, 0, 0);               // struck highlight
  }

  /* ============ token coin (loading screen, market, okid) ============ */
  SPR.drawCoin = function (ctx, x, y, R, t, sp, opts) {
    opts = opts || {};
    ctx.save();
    ctx.translate(x, y);
    const wobble = Math.cos(t * (opts.spinRate || 1.6));
    const w = Math.max(0.08, Math.abs(wobble));
    ctx.scale(w, 1);
    /* rim */
    const g = ctx.createLinearGradient(-R, -R, R, R);
    g.addColorStop(0, '#d9b87a'); g.addColorStop(0.5, '#8a6f42'); g.addColorStop(1, '#5c4a2c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2f1d';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4d3f28';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, TAU); ctx.fill();
    /* engraved creature (only on "front" face) */
    if (wobble > 0.15 && sp) {
      SPR.draw(ctx, { sp, r: R * 0.45, state: 'idle', t, facing: 1, alpha: 0.9, shimmer: false, biolum: false });
    } else if (wobble <= 0.15) {
      /* back face: vein pattern where NgAkara was poured */
      ctx.strokeStyle = '#68e0e877'; ctx.lineWidth = Math.max(1, R * 0.04);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU + 0.4;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4, Math.cos(a + 0.5) * R * 0.7, Math.sin(a + 0.5) * R * 0.7);
        ctx.stroke();
      }
    }
    /* rim runes */
    ctx.fillStyle = '#d9b87a66';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU + t * 0.1;
      ctx.save();
      ctx.translate(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillRect(-R * 0.02, -R * 0.04, R * 0.04, R * 0.08);
      ctx.restore();
    }
    ctx.restore();
  };

  /* ============ avatar portraits (illustrated acorn folk) ============ */
  SPR.AVATAR_COUNT = 17;
  SPR.drawAvatar = function (ctx, idx, size) {
    const rng = new DYA.util.Rng(1000 + idx * 77);
    const skin = ['#c8a05c', '#b8905c', '#d4b078', '#a3814e', '#9c8f7d', '#c9995c'][idx % 6];
    const cap = ['#6d4a2e', '#4a4238', '#7a3f1c', '#43572f', '#5a3a75', '#31576b'][(idx * 3 + 1) % 6];
    const bg = ['#2a2f3a', '#33658a22', '#4caf5022', '#e8842c22', '#5a3a7533', '#1e3f57'][(idx * 5 + 2) % 6];
    ctx.save();
    ctx.fillStyle = bg || '#2a2f3a';
    ctx.fillRect(0, 0, size, size);
    ctx.translate(size / 2, size * 0.58);
    const r = size * 0.33;
    /* acorn head/body portrait */
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.1);
    ctx.quadraticCurveTo(-r * 1.05, r * 1.1, 0, r * 1.1);
    ctx.quadraticCurveTo(r * 1.05, r * 1.1, r, -r * 0.1);
    ctx.closePath(); ctx.fill();
    /* eyes + markings */
    ctx.fillStyle = '#241a10';
    const eyeY = r * 0.25, eyeDx = r * 0.35;
    ctx.beginPath(); ctx.arc(-eyeDx, eyeY, r * 0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(eyeDx, eyeY, r * 0.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#241a1088'; ctx.lineWidth = Math.max(1, size * 0.012);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * eyeDx - r * 0.08, eyeY + r * 0.2);
      ctx.lineTo(s * eyeDx + r * 0.08, eyeY + r * 0.35); ctx.stroke();
      if (idx % 3 === 0) { ctx.beginPath(); ctx.moveTo(s * eyeDx + r * 0.1, eyeY + r * 0.2); ctx.lineTo(s * eyeDx - r * 0.05, eyeY + r * 0.38); ctx.stroke(); }
    }
    /* mouth */
    ctx.strokeStyle = '#241a10aa'; ctx.lineWidth = Math.max(1, size * 0.014);
    ctx.beginPath();
    if (idx % 4 === 0) ctx.arc(0, r * 0.62, r * 0.18, 0.2, Math.PI - 0.2);
    else if (idx % 4 === 1) { ctx.moveTo(-r * 0.15, r * 0.68); ctx.lineTo(r * 0.15, r * 0.68); }
    else if (idx % 4 === 2) ctx.arc(0, r * 0.85, r * 0.16, Math.PI + 0.4, TAU - 0.4);
    else { ctx.moveTo(-r * 0.12, r * 0.66); ctx.quadraticCurveTo(0, r * 0.74, r * 0.12, r * 0.64); }
    ctx.stroke();
    /* cap — style varies */
    ctx.fillStyle = cap;
    if (idx % 5 === 4) { // pointed
      ctx.beginPath(); ctx.moveTo(-r * 1.05, 0); ctx.lineTo(0, -r * 1.5); ctx.lineTo(r * 1.05, 0); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(0, -r * 0.12, r * 1.08, r * (0.5 + (idx % 3) * 0.1), 0, Math.PI, TAU); ctx.fill();
      ctx.strokeStyle = shade(cap, -25); ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.3, -r * 0.15); ctx.lineTo(i * r * 0.34, -r * 0.5); ctx.stroke(); }
      ctx.strokeStyle = shade(cap, -35); ctx.lineWidth = Math.max(2, size * 0.02);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.6); ctx.lineTo(r * 0.15, -r * 0.95); ctx.stroke();
    }
    /* accessories by index */
    if (idx >= 7 && idx % 2 === 1) { // eyepatch
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(eyeDx, eyeY, r * 0.16, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = Math.max(1, size * 0.012);
      ctx.beginPath(); ctx.moveTo(eyeDx - r * 0.2, eyeY - r * 0.1); ctx.lineTo(r * 0.95, -r * 0.05); ctx.stroke();
    }
    if (idx >= 10 && idx % 3 === 0) { // guild pin
      ctx.fillStyle = '#d9b87a';
      ctx.beginPath(); ctx.arc(-r * 0.7, r * 0.85, r * 0.12, 0, TAU); ctx.fill();
    }
    if (idx >= 13) { // stygian sheen
      ctx.strokeStyle = '#7a4ae866'; ctx.lineWidth = Math.max(2, size * 0.02);
      ctx.beginPath(); ctx.arc(0, r * 0.05, r * 1.25, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  };

  /* ============ Guild seal ============ */
  SPR.drawGuildSeal = function (ctx, x, y, R) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#8a1c1c';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d9b87a'; ctx.lineWidth = Math.max(1.5, R * 0.09);
    ctx.beginPath(); ctx.arc(0, 0, R * 0.82, 0, TAU); ctx.stroke();
    /* three planets */
    ctx.fillStyle = '#d9b87a';
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * TAU / 3;
      ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.42, Math.sin(a) * R * 0.42, R * (0.2 - i * 0.04), 0, TAU); ctx.fill();
    }
    ctx.restore();
  };

  /* shared with character-look plug-ins that redraw a species (engine/looks/*) */
  SPR.drawMarking = drawMarking;
  DYA.sprites = SPR;
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   DYA'AKARA — engine/char_looks.js
   Plug-in slots for how creatures and people are drawn —
   everywhere: on the field, on cards, in the Vakarborac.

   Every character improvement lives in its OWN file in
   js/engine/looks/ and registers itself here. To remove one:
     1. delete its file from js/engine/looks/
     2. delete its <script> line from dya-akara.html (and mini-games/little-dungeon/index.html)
   A species redesign that is removed falls back to the original
   drawing. Each one can also be switched off per player in
   Settings → Display → Character looks.

   Display-only: looks never touch the simulation.
   An admin-uploaded sprite image always wins over any redesign.

   A look may provide any of:
     species: ['id', ...] or (sp) => bool, with
     draw(ctx, o, t, state)        replaces the body drawing for those species
     pose(ctx, o, t, state)        adjusts the transform before the body is drawn
     finish(lctx, o, t, state, px) a finishing pass on the body's own layer:
                                   lctx is in device pixels (identity transform),
                                   px = device pixels per local unit. Use
                                   'source-atop' to paint only on the body.
     under(ctx, o, t, state, layer, px)
                                   draws behind the body layer, in device pixels
                                   centred on the body
     wants(o, t, state)            optional: return false when a finish/under
                                   pass has nothing to do this frame, so the
                                   body is drawn directly (much cheaper)
   ============================================================ */
(function () {
  'use strict';
  const CL = { list: [] };

  CL.register = function (def) {
    if (!def || !def.id) return;
    CL.list = CL.list.filter(d => d.id !== def.id).concat([def]);
  };

  function dset() {
    const me = DYA.state && DYA.state.me;
    return (me && me.settings && me.settings.display) || {};
  }
  CL.enabled = function (def) {
    const d = dset();
    if (d.charLooks && d.charLooks[def.id] === false) return false;
    if (def.heavy && d.quality === 'low') return false;
    return true;
  };
  function matches(def, sp) {
    if (!def.species) return true;
    return typeof def.species === 'function' ? !!def.species(sp) : def.species.indexOf(sp.id) >= 0;
  }

  /* one shared layer canvas (drawing is synchronous, so reuse is safe) */
  let layer = null, lctx = null, depth = 0;
  const kept = new WeakMap();      // creature → its last finished picture
  /* body shapes that reach further than ~2.3 radii from their centre */
  const WIDE = { lutut: 3.4, hvaleia: 3.2, tree: 3, quad: 2.9, bird: 2.8, mcfly: 2.6, flame: 2.8, biped: 2.8, punk: 2.7, composed: 2.6, mikolo: 2.6, kipsu: 2.6, crab: 2.5 };
  const MAX_PX = 900;

  function safe(def, fn) {
    try { fn(); }
    catch (e) { def._broken = true; if (window.console) console.warn('[char look] ' + def.id + ' switched off:', e); }
  }

  CL.body = function (ctx, o, t, state, drawOriginal) {
    const sp = o.sp;
    const active = CL.list.filter(d => !d._broken && CL.enabled(d) && (!d.species || matches(d, sp)));
    /* which body to draw: a species redesign, unless the admin uploaded art */
    const redesign = sp.spriteImg ? null : active.find(d => d.draw && d.species);
    const drawBodyRaw = (c) => {
      for (const d of active) if (d.pose) safe(d, () => d.pose(c, o, t, state));
      if (redesign) {
        let ok = true;
        safe(redesign, () => { redesign.draw(c, o, t, state); });
        if (redesign._broken) ok = false;
        if (!ok) drawOriginal(c);
        else if (o.indiv && state !== 'death' && DYA.sprites.drawMarking && redesign.markings) DYA.sprites.drawMarking(c, o, o.indiv);
      } else drawOriginal(c);
    };

    const finishers = active.filter(d => (d.finish || d.under) && (!d.wants || d.wants(o, t, state)));
    const m = ctx.getTransform ? ctx.getTransform() : null;
    const px = m ? Math.hypot(m.a, m.b) : 1;
    const E = o.r * (WIDE[sp.rig] || 2.3);            // half-extent of the layer, local units
    const P = Math.ceil(2 * E * px);
    /* small icons, nested draws, or nothing to finish: draw directly */
    if (!finishers.length || !m || depth > 0 || P < 14 || P > MAX_PX || typeof document === 'undefined') {
      ctx.save(); drawBodyRaw(ctx); ctx.restore();
      return;
    }
    /* On the field, each creature keeps its finished picture and is repainted every second or third frame,
       in turn; in between, the picture just moves. Looks the same, costs far less. */
    let store = null, fresh = true;
    if (o.creature && o.cast) {
      store = kept.get(o.creature); if (!store) { store = { cv: document.createElement('canvas'), g: null, P: 0, lights: [], at: -99 }; store.g = store.cv.getContext('2d'); kept.set(o.creature, store); }
      const f = o.frame || 0, a = o.anim, quick = a && (a.strike < 0.1 || a.hurt < 0.05 || a.born < 1);
      fresh = store.P !== P || store.state !== state || Math.abs(store.a - m.a) > 0.02 || Math.abs(store.d - m.d) > 0.02 || quick || f - store.at >= (o.every || 2) || f < store.at;
      if (fresh) { store.P = P; store.a = m.a; store.d = m.d; store.state = state; store.at = f - (store.at < 0 ? (o.creature.id | 0) % 2 : 0); if (store.cv.width !== P + 4) store.cv.width = store.cv.height = P + 4; }
    } else {
      if (!layer) { layer = document.createElement('canvas'); lctx = layer.getContext('2d'); }
      if (layer.width < P + 4 || layer.height < P + 4) { layer.width = Math.max(P + 4, layer.width); layer.height = Math.max(P + 4, layer.height); }
    }
    const L = store ? store.cv : layer, g = store ? store.g : lctx;
    depth++;
    try {
      let lights = store ? store.lights : [];
      if (fresh) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        g.clearRect(0, 0, P + 4, P + 4);
        /* same rotation/scale/flip as the real canvas, origin at the layer centre */
        g.setTransform(m.a, m.b, m.c, m.d, P / 2, P / 2);
        const was = K.hold();
        try { g.save(); drawBodyRaw(g); g.restore(); } finally { lights = K.take(was); }
        g.setTransform(1, 0, 0, 1, 0, 0);
        for (const d of finishers) if (d.finish) {
          g.save(); safe(d, () => d.finish(g, o, t, state, px, P)); g.restore();
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        }
        if (store) store.lights = lights;
        /* on the field, the shape drawn here is also the shape of its shadow */
        if (o.cast && DYA.matchFx && DYA.matchFx.castFrom) DYA.matchFx.castFrom(o, L, P, px);
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, m.e, m.f);
      for (const d of finishers) if (d.under) { ctx.save(); safe(d, () => d.under(ctx, o, t, state, L, px, P)); ctx.restore(); }
      ctx.translate(-P / 2, -P / 2); K.lay(ctx, lights, true); ctx.drawImage(L, 0, 0, P, P, 0, 0, P, P); K.lay(ctx, lights, false);
      ctx.restore();
    } finally { depth--; }
  };

  /* ---- shared helper: a weapon that floats beside its bearer ----
     For species redesigns drawn without hands — their weapons and
     tools simply float.
     (x, y) is where the weapon hovers; s = size unit; swing 0..1. */
  const TAU = Math.PI * 2;
  function shadeOf(hex, amt) { return DYA.sprites && DYA.sprites.shade ? DYA.sprites.shade(hex, amt) : hex; }
  CL.drawFloatingWeapon = function (ctx, weapon, x, y, s, t, state) {
    const atk = state === 'attack' || state === 'special';
    const hover = Math.sin(t * 2.6) * s * 0.06;
    ctx.save();
    ctx.translate(x, y + hover);
    /* faint lift-glow under the floating weapon */
    const gl = ctx.createRadialGradient(0, s * 0.55, 0, 0, s * 0.55, s * 0.5);
    gl.addColorStop(0, 'rgba(255,236,190,0.22)'); gl.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(0, s * 0.55, s * 0.5, s * 0.16, 0, 0, TAU); ctx.fill();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (weapon === 'sword') {                      /* tuun */
      ctx.rotate(atk ? -1.2 + Math.max(0, Math.sin(t * 14)) * 2.1 : -0.35 + Math.sin(t * 1.8) * 0.05);
      const bg = ctx.createLinearGradient(-s * 0.08, 0, s * 0.08, 0);
      bg.addColorStop(0, '#9aa0ab'); bg.addColorStop(0.5, '#f1f3f7'); bg.addColorStop(1, '#8a909b');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.moveTo(-s * 0.07, -s * 0.2); ctx.lineTo(0, -s * 1.25); ctx.lineTo(s * 0.07, -s * 0.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b8903e'; ctx.lineWidth = Math.max(1.5, s * 0.08);
      ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.2); ctx.lineTo(s * 0.2, -s * 0.2); ctx.stroke();
      ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = Math.max(1.5, s * 0.09);
      ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.lineTo(0, s * 0.08); ctx.stroke();
      ctx.fillStyle = '#d9b87a'; ctx.beginPath(); ctx.arc(0, s * 0.12, s * 0.05, 0, TAU); ctx.fill();
    } else if (weapon === 'spear') {               /* the Hanii */
      ctx.rotate(atk ? 1.25 + Math.max(0, Math.sin(t * 12)) * 0.15 : 0.12 + Math.sin(t * 1.7) * 0.04);
      const thrust = atk ? Math.max(0, Math.sin(t * 12)) * s * 0.35 : 0;
      ctx.translate(0, -thrust);
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = Math.max(1.5, s * 0.07);
      ctx.beginPath(); ctx.moveTo(0, s * 0.7); ctx.lineTo(0, -s * 1.3); ctx.stroke();
      ctx.strokeStyle = '#d9b87a'; ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.beginPath(); ctx.moveTo(0, -s * 1.12); ctx.lineTo(0, -s * 1.22); ctx.stroke();
      ctx.fillStyle = '#e4e7ec';
      ctx.beginPath(); ctx.moveTo(-s * 0.11, -s * 1.28); ctx.lineTo(0, -s * 1.7); ctx.lineTo(s * 0.11, -s * 1.28); ctx.closePath(); ctx.fill();
    } else if (weapon === 'bow') {                 /* saka and akalay */
      const pull = atk ? 0.5 + 0.5 * Math.sin(t * 10) : 0.12;
      ctx.rotate(0.1 + Math.sin(t * 1.6) * 0.04);
      ctx.strokeStyle = '#6d4a2e'; ctx.lineWidth = Math.max(1.8, s * 0.08);
      ctx.beginPath(); ctx.arc(-s * 0.1, 0, s * 0.8, -1.2, 1.2); ctx.stroke();
      const bx = -s * 0.1 + Math.cos(1.2) * s * 0.8, by = Math.sin(1.2) * s * 0.8;
      ctx.strokeStyle = '#efe8d6'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(-pull * s * 0.55, 0); ctx.lineTo(bx, by); ctx.stroke();
      if (atk) {
        ctx.strokeStyle = '#a8845a'; ctx.lineWidth = Math.max(1, s * 0.04);
        ctx.beginPath(); ctx.moveTo(-pull * s * 0.55, 0); ctx.lineTo(s * 0.85, 0); ctx.stroke();
        ctx.fillStyle = '#d6d9df'; ctx.beginPath(); ctx.moveTo(s * 0.85, -s * 0.07); ctx.lineTo(s * 1.02, 0); ctx.lineTo(s * 0.85, s * 0.07); ctx.fill();
      }
    } else if (weapon === 'flask') {               /* a Chemist's vials */
      const wob = Math.sin(t * 3.2) * 0.2 + (atk ? Math.sin(t * 16) * 0.4 : 0);
      [[0, 0, 1, '#9be07a'], [-s * 0.42, -s * 0.35, 0.65, '#c48ae8']].forEach(([fx, fy, k, liquid], i) => {
        ctx.save(); ctx.translate(fx, fy + Math.sin(t * 2.2 + i * 2) * s * 0.06); ctx.rotate(wob * (i ? -1 : 1));
        const w = s * 0.3 * k;
        ctx.fillStyle = 'rgba(220,240,255,0.35)'; ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = Math.max(1, s * 0.035);
        ctx.beginPath(); ctx.moveTo(-w * 0.3, -w * 1.2); ctx.lineTo(-w * 0.3, -w * 0.5); ctx.lineTo(-w, w * 0.6);
        ctx.quadraticCurveTo(0, w * 1.05, w, w * 0.6); ctx.lineTo(w * 0.3, -w * 0.5); ctx.lineTo(w * 0.3, -w * 1.2); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = liquid;
        ctx.beginPath(); ctx.moveTo(-w * 0.72, w * 0.25); ctx.lineTo(-w * 0.95, w * 0.6); ctx.quadraticCurveTo(0, w * 1.0, w * 0.95, w * 0.6); ctx.lineTo(w * 0.72, w * 0.25); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6d4a2e'; ctx.fillRect(-w * 0.34, -w * 1.4, w * 0.68, w * 0.26);
        ctx.restore();
      });
    } else if (weapon === 'hammer') {              /* a Kalo-made builder's hammer */
      ctx.rotate(atk ? -1.3 + Math.max(0, Math.sin(t * 11)) * 1.9 : -0.25 + Math.sin(t * 1.5) * 0.05);
      ctx.strokeStyle = '#6d4a2e'; ctx.lineWidth = Math.max(2, s * 0.1);
      ctx.beginPath(); ctx.moveTo(0, s * 0.35); ctx.lineTo(0, -s * 0.85); ctx.stroke();
      const hg = ctx.createLinearGradient(0, -s * 1.15, 0, -s * 0.8);
      hg.addColorStop(0, '#c9cdd6'); hg.addColorStop(1, '#6f7580');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.rect(-s * 0.32, -s * 1.12, s * 0.64, s * 0.3); ctx.fill();
      ctx.strokeStyle = '#68e0e8aa'; ctx.lineWidth = Math.max(1, s * 0.03);     /* the Kalo's Stygian inlay */
      ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.97); ctx.lineTo(s * 0.2, -s * 0.97); ctx.stroke();
    }
    ctx.restore();
  };
  CL.shade = shadeOf;

  /* ================= THE PAINT BOX =================
     Shared by every redrawn creature (engine/looks/living_beasts.js and
     friends). One light, high on the upper left of the SCREEN whichever way
     the creature faces; warm where it falls, cool where it does not.
       K.go(o, t, state)     call first: returns how the creature is moving
       K.part(c, path, box, colour, {tex, a, s, rim})   one shaded shape
       K.limb / K.sm / K.ell / K.poly                   shapes (Path2D)
       K.eye(...)            an eye that looks, blinks and catches the light */
  const K = CL.kit = {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, f) => a + (b - a) * f;
  K.clamp = clamp; K.lerp = lerp; K.TAU = Math.PI * 2;
  const cols = new Map();
  const rgb = h => { h = h.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h.slice(0, 6), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const hx = a => '#' + a.map(v => ('0' + Math.round(clamp(v, 0, 255)).toString(16)).slice(-2)).join('');
  K.mix = (a, b, f) => { const k = a + b + f; let v = cols.get(k); if (!v) { const x = rgb(a), y = rgb(b); v = hx(x.map((q, i) => q + (y[i] - q) * f)); if (cols.size > 6000) cols.clear(); cols.set(k, v); } return v; };
  const tones = new Map();
  function tone(col) {
    let v = tones.get(col); if (v) return v;
    const c = rgb(col), m = (a, b, f) => a.map((q, i) => q + (b[i] - q) * f);
    v = { hi: hx(m(c.map(q => q * 1.16 + 26), [255, 232, 186], 0.2)), mid: hx(c), lo: hx(m(c.map(q => q * 0.42), [34, 26, 66], 0.34)), rim: hx(m(c, [255, 244, 214], 0.72)), dk: hx(m(c.map(q => q * 0.2), [16, 10, 30], 0.5)) };
    if (tones.size > 3000) tones.clear(); tones.set(col, v); return v;
  }
  K.tone = tone;
  let LX = -1;
  K.go = function (o, t, state) {
    LX = (o.turn != null ? o.turn < 0 : o.facing < 0) ? 1 : -1;
    const a = o.anim, mv = state === 'walk' || state === 'run', run = state === 'run', m = { L: LX, run: run ? 1 : 0 };
    m.dead = state === 'death'; m.dorm = state === 'dormant'; m.rest = m.dead || m.dorm;
    m.w = a ? a.walk : mv ? t * (run ? 13 : 8) : 0; m.go = m.rest ? 0 : a ? clamp(a.sp / 42, 0, 1) : mv ? 1 : 0;
    let wind = 0, hit = 0;
    if (a) { wind = a.wind || 0; const s = a.strike; hit = s < 0.06 ? s / 0.06 : s < 0.36 ? 1 - (s - 0.06) / 0.3 : 0; }
    else if (state === 'attack') { const u = (t * 1.1) % 1; wind = u < 0.45 ? u / 0.45 : 0; hit = u < 0.45 ? 0 : u < 0.52 ? (u - 0.45) / 0.07 : Math.max(0, 1 - (u - 0.52) / 0.34); }
    if (m.rest) wind = hit = 0;
    wind = wind * wind * (3 - 2 * wind); hit = hit * hit * (3 - 2 * hit); wind *= 1 - hit;
    m.wind = wind; m.hit = hit; m.lunge = hit - wind * 0.36;
    m.spec = state === 'special' && !m.rest ? (a ? clamp(a.st * 5, 0, 1) : 0.6 + 0.4 * Math.sin(t * 5)) : 0;
    m.hurt = m.rest ? 0 : a ? clamp(1 - a.hurt / 0.32, 0, 1) : state === 'hit' ? 0.8 : 0;
    m.lag = a ? -a.lean : m.go ? -0.6 : 0;                    // trailing things stream behind
    m.br = m.dead ? 0 : Math.sin(t * (m.dorm ? 1 : 2.1)); m.blink = m.rest || m.hurt > 0.5 ? 1 : ((t * 0.31 + (o.phase || 0) * 0.17) % 1) < 0.035 ? 1 : 0;
    m.bob = m.go * Math.abs(Math.sin(m.w)) * (run ? 0.1 : 0.05);
    return m;
  };
  /* where a foot is in its step: x -1..1, up 0..1 */
  K.step = (m, ph) => { const a = m.w + ph; return { x: Math.cos(a) * m.go, up: Math.max(0, -Math.sin(a)) * m.go }; };

  K.ell = (x, y, rx, ry, rot) => { const p = new Path2D(); p.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, K.TAU); return p; };
  K.poly = pts => { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return p; };
  /* a smooth closed outline drawn towards each point in turn */
  K.sm = pts => { const p = new Path2D(), n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (!i) { const z = pts[n - 1]; p.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } p.quadraticCurveTo(a[0], a[1], x, y); } p.closePath(); return p; };
  /* points along a curve through [x, y, width] knots */
  K.curve = (P, n) => { const out = []; n = n || 5; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = i ? 1 : 0; j <= n; j++) { const f = j / n, f2 = f * f, f3 = f2 * f, q = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f3); out.push([q(0), q(1), Math.max(0.01, lerp(b[2], c[2], f))]); } } return out; };
  /* a tapering limb through [x, y, width] knots, rounded at both ends */
  K.limb = (P, n) => {
    const C = K.curve(P, n), L = [], R = [], N = C.length;
    for (let i = 0; i < N; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = C[i][2] / 2; L.push([C[i][0] - dy / d * w, C[i][1] + dx / d * w]); R.push([C[i][0] + dy / d * w, C[i][1] - dx / d * w]); }
    const p = new Path2D(), e = C[N - 1], s = C[0]; p.moveTo(L[0][0], L[0][1]); for (let i = 1; i < N; i++) p.lineTo(L[i][0], L[i][1]);
    const ang = Math.atan2(L[N - 1][1] - e[1], L[N - 1][0] - e[0]); p.arc(e[0], e[1], e[2] / 2, ang, ang - Math.PI, true); for (let i = N - 2; i >= 0; i--) p.lineTo(R[i][0], R[i][1]);
    const an2 = Math.atan2(R[0][1] - s[1], R[0][0] - s[0]); p.arc(s[0], s[1], s[2] / 2, an2, an2 - Math.PI, true); p.closePath();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of C) { x0 = Math.min(x0, q[0] - q[2] / 2); x1 = Math.max(x1, q[0] + q[2] / 2); y0 = Math.min(y0, q[1] - q[2] / 2); y1 = Math.max(y1, q[1] + q[2] / 2); }
    p.box = [x0, y0, x1 - x0, y1 - y0]; p.pts = C; return p;
  };

  /* ---- surfaces: small seamless tiles of light and dark marks ---- */
  const tiles = {};
  function tile(kind) {
    if (tiles[kind]) return tiles[kind];
    const N = 96, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); let sd = kind.length * 7919; const R = () => { sd = (sd * 16807 + 11) % 2147483647; return sd / 2147483647; };
    const all = fn => { for (const x of [-N, 0, N]) for (const y of [-N, 0, N]) { g.save(); g.translate(x, y); fn(); g.restore(); } };
    g.lineCap = 'round';
    if (kind === 'fur') for (let i = 0; i < 190; i++) { const x = R() * N, y = R() * N, l = 9 + R() * 11, b = R() * 5 - 1, lt = R() < 0.45; all(() => { g.strokeStyle = lt ? 'rgba(255,240,206,0.34)' : 'rgba(20,8,20,0.34)'; g.lineWidth = 0.8 + (i % 3) * 0.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - l * 0.6, y + b, x - l, y + l * 0.5); g.stroke(); }); }
    else if (kind === 'scale') for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { const x = i * 16 + (j % 2) * 8, y = j * 12, v = R(); all(() => { const q = g.createLinearGradient(x + 8, y - 5, x - 8, y + 9); q.addColorStop(0, 'rgba(255,248,214,' + (0.26 + v * 0.2) + ')'); q.addColorStop(0.5, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(10,4,24,0.5)'); g.fillStyle = q; g.beginPath(); g.moveTo(x + 8, y - 6); g.quadraticCurveTo(x - 6, y - 8, x - 9, y + 1); g.quadraticCurveTo(x - 6, y + 8, x + 8, y + 6); g.fill(); }); }
    else if (kind === 'feather') for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { const x = i * 16 + (j % 2) * 8, y = j * 12, v = R(); all(() => { g.fillStyle = v < 0.5 ? 'rgba(255,248,230,0.14)' : 'rgba(20,10,24,0.1)'; g.beginPath(); g.ellipse(x - 3, y + 2, 11, 5.4, -0.5, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(20,8,20,0.42)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x - 3, y + 2, 11, 5.4, -0.5, 1.2, 3.7); g.stroke(); }); }
    else if (kind === 'stone') { for (let i = 0; i < 46; i++) { const x = R() * N, y = R() * N, s = 5 + R() * 14, a = R() * 6.283, lt = R(); all(() => { g.fillStyle = lt < 0.5 ? 'rgba(255,246,224,0.16)' : 'rgba(12,8,28,0.2)'; g.beginPath(); for (let k = 0; k < 5; k++) { const q = a + k * 1.257; g.lineTo(x + Math.cos(q) * s * (0.6 + 0.4 * ((k * 7 + i) % 3) / 2), y + Math.sin(q) * s * 0.7); } g.fill(); }); } for (let i = 0; i < 7; i++) { let x = R() * N, y = R() * N, a = R() * 6; const P = [[x, y]]; for (let k = 0; k < 5; k++) { a += (R() - 0.5) * 1.6; x += Math.cos(a) * 9; y += Math.sin(a) * 9; P.push([x, y]); } all(() => { g.strokeStyle = 'rgba(10,6,20,0.6)'; g.lineWidth = 1.3; g.beginPath(); P.forEach((q, k) => k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); }); } }
    else if (kind === 'skin') for (let i = 0; i < 70; i++) { const x = R() * N, y = R() * N, s = 2 + R() * 7, lt = R() < 0.4; all(() => { g.fillStyle = lt ? 'rgba(255,244,214,0.15)' : 'rgba(16,6,24,0.17)'; g.beginPath(); g.ellipse(x, y, s * 1.3, s, 0.4, 0, 6.283); g.fill(); }); }
    else if (kind === 'bark') for (let i = 0; i < 60; i++) { const x = R() * N, y = R() * N, l = 12 + R() * 30, lt = R() < 0.4, w = R() * 6 - 3; all(() => { g.strokeStyle = lt ? 'rgba(255,232,190,0.3)' : 'rgba(18,8,10,0.45)'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w, y + l / 2, x, y + l); g.stroke(); }); }
    else if (kind === 'cloth') { g.strokeStyle = 'rgba(20,8,10,0.2)'; g.lineWidth = 1; for (let i = 0; i < N; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, N); g.moveTo(0, i); g.lineTo(N, i); g.stroke(); } }
    return (tiles[kind] = g.createPattern(c, 'repeat'));
  }

  /* one shape, lit: warm above on the sun's side, cool and dark below, texture, and an edge that catches the light */
  K.part = function (c, p, box, col, op) {
    op = op || 0; const b = box || p.box, x = b[0], y = b[1], w = b[2], h = b[3], T = tone(col), cx = x + w / 2, big = Math.max(w, h);
    const g = c.createLinearGradient(cx + LX * w * 0.36, y - h * 0.04, cx - LX * w * 0.32, y + h * 1.02); g.addColorStop(0, T.hi); g.addColorStop(0.42, T.mid); g.addColorStop(1, T.lo);
    c.fillStyle = g; c.fill(p);
    if (op.flat) return; c.save(); c.clip(p);
    if (op.tex) { const s = (op.s || big * 0.8) / 96; c.save(); c.translate(x, y); if (op.rot) c.rotate(op.rot); c.scale(s, s); c.globalAlpha *= op.a == null ? (op.tex === 'skin' ? 0.34 : op.tex === 'stone' ? 0.8 : 0.9) : op.a; c.fillStyle = tile(op.tex); c.fillRect(-300 - w / s, -300 - h / s, 600 + w * 3 / s, 600 + h * 3 / s); c.restore(); }
    const e = c.createLinearGradient(cx + LX * w * 0.5, y, cx - LX * w * 0.5, y + h); e.addColorStop(0, T.rim + 'b0'); e.addColorStop(0.3, T.rim + '20'); e.addColorStop(0.55, T.dk + '00'); e.addColorStop(1, T.dk + 'cc');
    c.strokeStyle = e; c.lineWidth = op.rim || big * 0.09; c.lineJoin = 'round'; c.stroke(p); c.restore();
  };
  /* a cone: horn, claw, tooth, thorn. From (x, y), pointing along a, l long, w wide, curving by b */
  K.horn = function (c, x, y, a, l, w, b, col) {
    const cs = Math.cos(a), sn = Math.sin(a), tx = x + cs * l - sn * b * l, ty = y + sn * l + cs * b * l, mx = x + cs * l * 0.55, my = y + sn * l * 0.55, T = tone(col), side = (sn * w) * LX < 0;
    c.fillStyle = side ? T.hi : T.mid; c.beginPath(); c.moveTo(x - sn * w, y + cs * w); c.quadraticCurveTo(mx - sn * w * 0.7, my + cs * w * 0.7, tx, ty); c.quadraticCurveTo(mx, my, x, y); c.fill();
    c.fillStyle = side ? T.lo : T.hi; if (!side) c.fillStyle = T.lo; c.beginPath(); c.moveTo(x + sn * w, y - cs * w); c.quadraticCurveTo(mx + sn * w * 0.7, my - cs * w * 0.7, tx, ty); c.quadraticCurveTo(mx, my, x, y); c.fill();
  };
  /* e: { iris, slit, lid, glow, white } ; dx moves the gaze */
  K.eye = function (c, x, y, s, m, e) {
    e = e || {}; const T = tone(e.lid || '#4a3826');
    c.fillStyle = T.dk; c.beginPath(); c.ellipse(x, y, s * 1.24, s * 1.16, 0, 0, K.TAU); c.fill();
    if (m.blink) { c.strokeStyle = T.hi; c.lineWidth = s * 0.3; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - s * 0.3, s * 0.8, 0.5, 2.64); c.stroke(); return; }
    if (e.glow) K.light(c, x, y, s * 3, e.iris, 0.5);
    c.fillStyle = e.white || e.iris || '#e8a83a'; c.beginPath(); c.ellipse(x, y, s, s * 0.95, 0, 0, K.TAU); c.fill();
    if (e.white) { c.fillStyle = e.iris; c.beginPath(); c.arc(x + s * 0.2, y, s * 0.66, 0, K.TAU); c.fill(); }
    c.fillStyle = 'rgba(30,8,10,0.4)'; c.beginPath(); c.ellipse(x, y - s * 0.62, s * 0.96, s * 0.44, 0, 0, K.TAU); c.fill();
    c.fillStyle = '#0d0808'; c.beginPath(); c.ellipse(x + s * (e.white ? 0.24 : 0.14), y + s * 0.04, s * (e.slit ? 0.2 : 0.42), s * (e.slit ? 0.74 : 0.44), 0, 0, K.TAU); c.fill();
    c.fillStyle = '#fffdf2'; c.beginPath(); c.arc(x + LX * s * 0.34, y - s * 0.36, s * 0.24, 0, K.TAU); c.fill();
    if (e.brow) { c.strokeStyle = T.mid; c.lineWidth = s * 0.62; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - s * 1.1, y - s * (0.86 + e.brow * 0.34)); c.lineTo(x + s * 1.2, y - s * (0.86 - e.brow * 0.5)); c.stroke(); }
  };
  /* Light is not part of the body: on a layer it would be outlined and shaded like flesh. So while a layer is
     being painted, lights are written down, and laid on the real canvas afterwards: wide ones behind the body,
     small ones over it. */
  let later = null;
  K.hold = () => { const was = later; later = []; return was; };
  K.take = was => { const l = later; later = was; return l; };
  K.lay = function (ctx, list, behind) {
    for (const q of list) { if (q.back !== behind) continue; const m = q.m; ctx.save(); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f); if (q.add) ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= q.al; ctx.drawImage(q.im, q.x - q.s, q.y - q.s, q.s * 2, q.s * 2); ctx.restore(); }
  };
  K.soft = function (c, im, x, y, s, a) { if (later) { later.push({ m: c.getTransform(), im, x, y, s, al: c.globalAlpha * (a == null ? 1 : a), back: false, add: false }); return; } c.save(); c.globalAlpha *= a == null ? 1 : a; c.drawImage(im, x - s, y - s, s * 2, s * 2); c.restore(); };
  K.light = function (c, x, y, s, col, a) { if (later) { later.push({ m: c.getTransform(), im: DYA.sprites.halo(col), x, y, s, al: c.globalAlpha * (a == null ? 1 : a), back: s >= 0.85, add: true }); return; } c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= a == null ? 1 : a; c.drawImage(DYA.sprites.halo(col), x - s, y - s, s * 2, s * 2); c.restore(); };
  /* repeatable odd numbers, so marks stay where they are from frame to frame */
  K.rnd = i => { const s = Math.sin(i * 78.233 + 1.7) * 43758.5453; return s - Math.floor(s); };

  DYA.charLooks = CL;
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/view_map.js
   The adventure map on screen: ground painted as an old map (watercolour on parchment, inked coasts)
   and baked in chunks, roads, trees and mountains,
   objects and armies in depth order, the storm, soft fog of war,
   the path preview, panning and zooming.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, D = SU.data, S = SU.state, A = SU.art, RU = SU.rules, P = SU.paint;
  const V = SU.mapView = {};
  const CH = 12;                 // tiles per baked chunk
  const ZOOMS = [28, 36, 44, 54];

  V.init = function (canvas, mini) {
    V.cv = canvas; V.ctx = canvas.getContext('2d');
    V.mini = mini; V.mctx = mini ? mini.getContext('2d') : null;
    V.zoomI = 2; V.ts = ZOOMS[V.zoomI]; V._lastTs = V.ts;
    V.cam = { x: 10, y: 10 }; V.layer = 0;
    V.chunks = {}; V.fields = {}; V.fog = null; V.fogKey = '';
    V.path = null; V.hover = null; V.anim = null; V.t0 = performance.now();
    V.resize();
    window.addEventListener('resize', V.resize);
    if (window.ResizeObserver) new ResizeObserver(() => V.resize()).observe(canvas);
    bindInput();
    requestAnimationFrame(frame);
  };
  V.resize = function () {
    const r = V.cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    V.dpr = dpr; V.cv.width = Math.max(1, Math.round(r.width * dpr)); V.cv.height = Math.max(1, Math.round(r.height * dpr));
    V.w = r.width; V.h = r.height;
  };
  V.setGame = function (st) { V.st = st; V.roughs = {}; V.chunks = {}; V.fields = {}; V.fog = null; V.miniCache = null; V.worlds = false; if (SU.sketch) SU.sketch.reset(); };
  SU.on('washout', e => { if (e && e.x != null) V.touch(e.layer, e.x, e.y); else V.touch(); });
  V.viewer = () => V.st ? (SU.ui && SU.ui.viewer != null ? SU.ui.viewer : V.st.current) : 0;
  V.setLayer = function (li) { if (V.layer === li) return; V.layer = li; V.fog = null; V.miniCache = null; V.path = null; SU.emit('layer', li); };
  /* zoomed all the way out: the worlds themselves, turning */
  V.showWorlds = function (on) { V.worlds = on; V.path = null; SU.emit('worlds', on); };
  /* go down from the worlds view to one world (or moon) */
  V.enterWorld = function (p) {
    V.showWorlds(false); V.setLayer(p.li); V.zoomI = 0; V.ts = ZOOMS[0]; pruneChunks();
    if (p.moon) { V.cam.x = p.moon.x + 0.5; V.cam.y = p.moon.y + 0.5; }
    else { const st = V.st, me = V.viewer(); const t = S.townsOf(st, me).find(o => o.layer === p.li) || Object.values(st.armies).find(a => !a.dead && a.owner === me && a.layer === p.li); const L = st.layers[p.li];
      if (t) { V.cam.x = t.x + 0.5; V.cam.y = t.y + 0.5; } else { V.cam.x = L.w / 2; V.cam.y = L.h / 2; } }
    SU.emit('layer', p.li); if (SU.ui) SU.ui.refresh();
  };
  V.centerOn = function (layer, x, y, instant) { V.setLayer(layer); V.cam.x = x + 0.5; V.cam.y = y + 0.5; };
  V.zoom = function (d, px, py) {
    if (V.worlds) { if (d > 0) V.showWorlds(false); return; }
    if (d < 0 && V.zoomI === 0 && !V.paintMode && SU.sketch) { V.showWorlds(true); return; }
    const ni = SU.clamp(V.zoomI + d, 0, ZOOMS.length - 1); if (ni === V.zoomI) return;
    const before = V.screenToTile(px != null ? px : V.w / 2, py != null ? py : V.h / 2, true);
    V.zoomI = ni; V.ts = ZOOMS[ni]; pruneChunks();
    const after = V.screenToTile(px != null ? px : V.w / 2, py != null ? py : V.h / 2, true);
    V.cam.x += before.fx - after.fx; V.cam.y += before.fy - after.fy;
  };
  V.screenToTile = function (sx, sy, frac) {
    const fx = V.cam.x + (sx - V.w / 2) / V.ts, fy = V.cam.y + (sy - V.h / 2) / V.ts;
    return frac ? { fx, fy } : { x: Math.floor(fx), y: Math.floor(fy) };
  };
  V.tileToScreen = (x, y) => ({ x: (x - V.cam.x) * V.ts + V.w / 2, y: (y - V.cam.y) * V.ts + V.h / 2 });

  /* ======================= the painted ground =======================
     js/ground.js paints the land in pieces of 12 × 12 tiles, a little at a time. Here we keep the pieces,
     ask for the ones nearest the middle of the view first, and let the least used go. Until a piece is
     ready a rough picture of the land stands in, and the piece fades in over it. */
  const GR = SU.ground;
  V.MASS = GR.MASS; const MASS = GR.MASS;
  const pieceQ = () => (V.dpr > 1.25 ? 56 : 44);
  let asking = 0;
  /* the land changed here (or everywhere): paint those pieces again, showing the old ones till then */
  V.touch = function (li, x, y) { V.roughs = {}; Object.keys(V.chunks).forEach(k => { const [l, cx, cy] = k.split(':').map(Number); if (li == null || (l === li && x >= cx * CH - 3 && x < cx * CH + CH + 3 && y >= cy * CH - 3 && y < cy * CH + CH + 3)) V.chunks[k].stale = true; }); V.miniCache = null; };
  function pruneChunks() {}
  function wantChunk(li, cx, cy) {
    const k = li + ':' + cx + ':' + cy, st = V.st, store = V.chunks, old = store[k]; if (old) old.stale = false;
    asking++; GR.ask(st, li, cx, cy, pieceQ(), pc => { asking--; if (!pc || V.st !== st || V.chunks !== store) return; pc.used = V.t || 0; if (old) pc.at = -9999; store[k] = pc;
      const keys = Object.keys(store), cap = V.dpr > 1.25 ? 26 : 48; if (keys.length > cap) { keys.sort((a, b) => store[a].used - store[b].used); if (store[keys[0]].used < (V.t || 0) - 1) delete store[keys[0]]; } });
  }
  function drawGround(ctx, ox, oy, ts, x0, y0, x1, y1, t, L) {
    const li = V.layer, need = [], now = performance.now(), show = [];
    const cx0 = Math.max(0, Math.floor(x0 / CH)), cx1 = Math.min(Math.floor((L.w - 1) / CH), Math.floor(x1 / CH)), cy0 = Math.max(0, Math.floor(y0 / CH)), cy1 = Math.min(Math.floor((L.h - 1) / CH), Math.floor(y1 / CH));
    let gap = false;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const pc = V.chunks[li + ':' + cx + ':' + cy]; if (pc) { pc.used = t; show.push([pc, cx, cy]); if (now - pc.at < 420) gap = true; }
      if (!pc || pc.stale) { if (!pc) gap = true; need.push([Math.hypot((cx + 0.5) * CH - V.cam.x, ((cy + 0.5) * CH - V.cam.y) * 1.3), cx, cy]); } }
    ctx.imageSmoothingEnabled = true;
    if (gap) { V.roughs = V.roughs || {}; const r = V.roughs[li] || (V.roughs[li] = GR.sketch(V.st, li)); ctx.imageSmoothingQuality = 'low'; ctx.drawImage(r, ox, oy, L.w * ts, L.h * ts); }
    show.forEach(([pc, cx, cy]) => { const X = Math.round(ox + cx * CH * ts), Y = Math.round(oy + cy * CH * ts), X2 = Math.round(ox + (cx + 1) * CH * ts), Y2 = Math.round(oy + (cy + 1) * CH * ts), a = (now - pc.at) / 420; if (a < 1) ctx.globalAlpha = Math.max(0, a); ctx.drawImage(pc.c, X, Y, X2 - X, Y2 - Y); ctx.globalAlpha = 1; });
    if (need.length && asking < 2) { need.sort((a, b) => a[0] - b[0]); wantChunk(li, need[0][1], need[0][2]); }
    drawWater(ctx, ox, oy, ts, t, show);
  }
  /* sunlight moving on the water, and the surf */
  let wl = null;
  function drawWater(ctx, ox, oy, ts, t, show) {
    const wet = show.filter(s => s[0].mask); if (!wet.length) return; if (P.calm()) t = 0;
    const w = Math.ceil(V.w / 2), h = Math.ceil(V.h / 2); if (!wl || wl.width !== w || wl.height !== h) wl = A.canvas(w, h);
    let bx0 = 1e9, by0 = 1e9, bx1 = 0, by1 = 0; wet.forEach(([pc, cx, cy]) => { bx0 = Math.min(bx0, ox + cx * CH * ts); by0 = Math.min(by0, oy + cy * CH * ts); bx1 = Math.max(bx1, ox + (cx + 1) * CH * ts); by1 = Math.max(by1, oy + (cy + 1) * CH * ts); }); bx0 = Math.max(0, bx0 >> 1); by0 = Math.max(0, by0 >> 1); bx1 = Math.min(w, Math.ceil(bx1 / 2)); by1 = Math.min(h, Math.ceil(by1 / 2)); if (bx1 <= bx0 || by1 <= by0) return;
    const g = wl.getContext('2d'), put = (c2, pc, img, cx, cy, k) => { const q = ts / pc.MS; c2.drawImage(img, (ox + cx * CH * ts - q) * k, (oy + cy * CH * ts - q) * k, pc.mn * q * k, pc.mn * q * k); };
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); wet.forEach(([pc, cx, cy]) => { g.save(); g.beginPath(); g.rect(Math.round((ox + cx * CH * ts) / 2), Math.round((oy + cy * CH * ts) / 2), CH * ts / 2 + 0.5, CH * ts / 2 + 0.5); g.clip(); put(g, pc, pc.mask, cx, cy, 0.5); g.restore(); });
    const wash = (sx, sy, dx, dy) => { const p = g.createPattern(GR.glint(), 'repeat'), k = ts / 44; g.save(); g.scale(k * sx, k * sy); g.translate((ox / 2) / (k * sx) + dx, (oy / 2) / (k * sy) + dy); g.fillStyle = p; g.fillRect(-(ox / 2) / (k * sx) - dx, -(oy / 2) / (k * sy) - dy, w / (k * sx) + 1, h / (k * sy) + 1); g.restore(); };
    g.globalCompositeOperation = 'source-in'; wash(0.62, 0.5, t * 5, t * 2); g.globalCompositeOperation = 'destination-in'; wash(0.85, 0.62, -t * 6, t * 3.4);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95; ctx.drawImage(wl, bx0, by0, bx1 - bx0, by1 - by0, bx0 * 2, by0 * 2, (bx1 - bx0) * 2, (by1 - by0) * 2); ctx.restore();
    const a = 0.5 + 0.5 * Math.sin(t * 1.1), b = 0.5 + 0.5 * Math.sin(t * 1.1 + 2.2); ctx.save(); wet.forEach(([pc, cx, cy]) => { ctx.globalAlpha = 0.2 + a * 0.7; put(ctx, pc, pc.f0, cx, cy, 1); ctx.globalAlpha = 0.1 + b * 0.6; put(ctx, pc, pc.f1, cx, cy, 1); }); ctx.restore();
  }
  /* past the last tile the sea runs out into mist */
  function worldEdge(ctx, ox, oy, ts, L) {
    const X0 = ox, Y0 = oy, X1 = ox + L.w * ts, Y1 = oy + L.h * ts, m = ts * 3.2, c = '64,92,118'; if (X0 < -m && Y0 < -m && X1 > V.w + m && Y1 > V.h + m) return;
    const side = (x, y, w, h, gx0, gy0, gx1, gy1) => { if (w <= 0 || h <= 0) return; const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1); g.addColorStop(0, 'rgba(' + c + ',1)'); g.addColorStop(0.4, 'rgba(' + c + ',0.62)'); g.addColorStop(1, 'rgba(' + c + ',0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); };
    if (X0 > -m) side(0, 0, X0 + m, V.h, X0, 0, X0 + m, 0); if (X1 < V.w + m) side(X1 - m, 0, V.w - X1 + m, V.h, X1, 0, X1 - m, 0); if (Y0 > -m) side(0, 0, V.w, Y0 + m, 0, Y0, 0, Y0 + m); if (Y1 < V.h + m) side(0, Y1 - m, V.w, V.h - Y1 + m, 0, Y1, 0, Y1 - m);
  }
  /* cloud shadows sliding over the land */
  function drawShade(ctx, ox, oy, ts, t) {
    if (V.paintMode || V.layer === 3) return; if (P.calm()) t = 0; const c = GR.cloudShade(), n = 22 * ts, px = (((ox + t * ts * 0.42) % n) + n) % n - n, py = (((oy + t * ts * 0.12) % n) + n) % n - n;
    for (let y = py; y < V.h; y += n) for (let x = px; x < V.w; x += n) ctx.drawImage(c, x, y, n + 0.5, n + 0.5);
  }
  /* and the clouds that throw them, thin where you are looking so they never hide what matters */
  function drawClouds(ctx, ox, oy, ts, t) {
    if (V.paintMode || V.layer === 3) return; if (P.calm()) t = 0; const cs = GR.clouds(), WX = 46, WY = 30, pu = V.t - (V.lastMove || -9) < 1 ? 0.6 : 1; ctx.save();
    for (let i = 0; i < 9; i++) { const sc = [1, 1.35, 0.8, 1.6, 1.1][i % 5], bx = (i * 17.3 + t * 0.42 * (0.9 + (i % 3) * 0.12)) , by = i * 11.7 + Math.sin(i * 5) * 4 + t * 0.1; const W = 8.5 * sc * ts, H = 4.8 * sc * ts;
      const x = ((((bx + ox / ts * 1.12) % WX) + WX) % WX - 8) * ts, y = ((((by + oy / ts * 1.12) % WY) + WY) % WY - 4) * ts; if (x > V.w || y > V.h || x + W < 0 || y + H < 0) continue;
      const near = Math.hypot((x + W / 2 - V.w / 2) / V.w * 2, (y + H / 2 - V.h / 2) / V.h * 2); ctx.globalAlpha = SU.clamp(0.1 + near * 0.55, 0.12, 0.66) * pu; ctx.drawImage(cs[i % cs.length], x, y, W, H); }
    ctx.restore();
  }
  /* birds crossing, with their shadows on the ground */
  function drawBirds(ctx, ox, oy, ts, t) {
    if (V.paintMode || V.layer === 3 || P.calm()) return; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let f = 0; f < 3; f++) { const per = 60 + f * 17, k = ((t + f * 23) % per) / per, x0 = (k * 1.6 - 0.3) * V.w, y0 = V.h * (0.2 + f * 0.27) + Math.sin(k * 9 + f) * 40 - k * 60; for (let i = 0; i < 4 + f; i++) { const x = x0 - Math.abs(i - 2) * 15 - i * 3, y = y0 + (i - 2) * 13, w = Math.sin(t * 7 + i * 1.3) * 3.4, s = 5.2; const wing = (X, Y) => { ctx.beginPath(); ctx.moveTo(X - s, Y - w); ctx.quadraticCurveTo(X - s * 0.4, Y - w * 0.2 - 1, X, Y); ctx.quadraticCurveTo(X + s * 0.4, Y - w * 0.2 - 1, X + s, Y - w); ctx.stroke(); };
        ctx.strokeStyle = 'rgba(14,14,40,0.22)'; ctx.lineWidth = 2; wing(x + 26, y + 40); ctx.strokeStyle = 'rgba(34,26,34,0.9)'; ctx.lineWidth = 1.7; wing(x, y); } }
    ctx.restore();
  }
  /* everything that stands on the land is drawn on its own small sheet, lit from the west like the hills,
     and kept: only a few sheets are painted again in each frame */
  let budget = 0; const sheets = new Map();
  function standing(ctx, key, px, py, ts, wide, tall, foot, every, draw) {
    const dpr = V.dpr, w = Math.ceil(wide * ts * dpr), h = Math.ceil(tall * ts * dpr), sig = w + 'x' + h; let s = sheets.get(key);
    if (!s || s.sig !== sig) { s = { sig, c: A.canvas(w, h), sh: A.canvas(Math.ceil(w / 3), Math.ceil(h / 3)), t: -99 }; sheets.set(key, s); if (sheets.size > 170) { for (const [k, v] of sheets) { if (v.used < V.t - 2) { sheets.delete(k); if (sheets.size < 130) break; } } } }
    s.used = V.t; const X = w / 2, Y = h * foot;
    if (s.t < 0 || (V.t - s.t > every && budget > 0)) { budget--; s.t = V.t; if (!V._pen || V._pen.width < w || V._pen.height < h) V._pen = A.canvas(Math.max(w, V._pen ? V._pen.width : 0), Math.max(h, V._pen ? V._pen.height : 0)); const b = V._pen.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, V._pen.width, V._pen.height); b.setTransform(dpr, 0, 0, dpr, X, Y); A.bare = true; b.save(); draw(b); b.restore(); A.bare = false;
      P.light(s.c.getContext('2d'), V._pen, w, h, { clear: true, edge: Math.max(1, ts * dpr * 0.022), rough: 0.08 });
      const q = s.sh.getContext('2d'); q.globalCompositeOperation = 'copy'; q.drawImage(s.c, 0, 0, s.sh.width, s.sh.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#0c0a2a'; q.fillRect(0, 0, s.sh.width, s.sh.height); }
    ctx.save(); ctx.globalAlpha = 0.42; ctx.transform(1, 0, -0.62, -0.26, px, py); ctx.drawImage(s.sh, -X / dpr, -Y / dpr, w / dpr, h / dpr); ctx.restore();
    ctx.drawImage(s.c, px - X / dpr, py - Y / dpr, w / dpr, h / dpr);
  }

  /* ======================= fog ======================= */
  function fogCanvas() {
    const st = V.st, L = st.layers[V.layer], P = st.players[V.viewer()];
    if (!V.fog || V.fog.width !== L.w + 2) { V.fog = A.canvas(L.w + 2, L.h + 2); V.fogImg = V.fog.getContext('2d').createImageData(L.w + 2, L.h + 2); }
    const E = P.explored[V.layer], d = V.fogImg.data;
    for (let y = -1; y <= L.h; y++) for (let x = -1; x <= L.w; x++) {
      const o = ((y + 1) * (L.w + 2) + x + 1) * 4;
      const seen = x >= 0 && y >= 0 && x < L.w && y < L.h && E[y * L.w + x];
      d[o] = 5; d[o + 1] = 4; d[o + 2] = 10; d[o + 3] = seen ? 0 : 255;
    }
    V.fog.getContext('2d').putImageData(V.fogImg, 0, 0);
    return V.fog;
  }

  /* ======================= drawing ======================= */
  function frame(now) {
    requestAnimationFrame(frame);
    if (!V.st || V.hidden || V.w < 2 || V.h < 2) return;    /* nothing to draw on while another screen is up */
    const t =(now - V.t0) / 1000; V.t = t;
    stepAnim(now); GR.tick(9); budget = 5;
    const ctx = V.ctx, st = V.st, L = st.layers[V.layer], ts = V.ts;
    ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    if (V.worlds && SU.sketch) { SU.sketch.drawWorlds(ctx, V.w, V.h, t); drawMini(); return; }
    const SK = !V.paintMode && st.regions && SU.sketch ? SU.sketch : null;
    ctx.fillStyle = V.layer === 3 ? '#070612' : '#17485a'; ctx.fillRect(0, 0, V.w, V.h);
    if (V.layer === 3) drawStars(ctx, t);
    const x0 = Math.floor(V.cam.x - V.w / 2 / ts) - 1, y0 = Math.floor(V.cam.y - V.h / 2 / ts) - 1;
    const x1 = Math.ceil(V.cam.x + V.w / 2 / ts) + 1, y1 = Math.ceil(V.cam.y + V.h / 2 / ts) + 3;
    const ox = V.w / 2 - V.cam.x * ts, oy = V.h / 2 - V.cam.y * ts;
    drawGround(ctx, ox, oy, ts, x0, y0, x1, y1, t, L);
    /* floods the storm left behind */
    if (st.floods && st.floods.length) { ctx.fillStyle = 'rgba(90,140,170,0.32)'; st.floods.forEach(f => { if (f.l !== V.layer || f.until < st.day || f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) return; ctx.beginPath(); ctx.ellipse(ox + (f.x + 0.5) * ts, oy + (f.y + 0.55) * ts, ts * 0.62, ts * 0.42, 0, 0, Math.PI * 2); ctx.fill(); }); }
    /* territory borders and names */
    if (SK) SK.drawBorders(ctx, ox, oy, ts, V.layer, x0, y0, x1, y1);
    /* reachable path preview, under everything that stands up */
    drawPath(ctx, ox, oy, ts, t);
    /* things that stand up, row by row */
    const E = st.players[V.viewer()].explored[V.layer];
    const seen = (x, y) => S.inside(L, x, y) && E[y * L.w + x];
    const rows = {};
    const add = (y, fn) => { (rows[y] = rows[y] || []).push(fn); };
    for (let y = Math.max(0, y0); y <= Math.min(L.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(L.w - 1, x1); x++) {
      const ob = L.ob[y * L.w + x]; if (!ob || !seen(x, y) || (!V.spriteObstacles && MASS[S.OB_NAMES[ob]])) continue;
      const sp = A.obstacle(S.OB_NAMES[ob], L.v[y * L.w + x], ts);
      add(y, () => ctx.drawImage(sp.c, Math.round(ox + x * ts - sp.ox), Math.round(oy + y * ts - sp.oy)));
    }
    const VP = V.st.players[V.viewer()], elshEye = !!(VP && VP.faction === 'elsharyn');
    const vis = SK ? SK.visible(st, V.viewer()) : null, VI = vis && vis[V.layer];
    const inSight = (x, y) => !VI || (S.inside(L, x, y) && VI[y * L.w + x]);
    const mem = VP && VP.mem || {};
    /* treasure you were told of: an X where to dig */
    (VP && VP.treasure || []).forEach(id => { const o = st.objects[id]; if (!o || !o.buried || o.layer !== V.layer || o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) return;
      add(o.y, () => { const cx = ox + (o.x + 0.5) * ts, cy = oy + (o.y + 0.6) * ts, k = ts * 0.22; ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = ts * 0.12; ctx.beginPath(); ctx.moveTo(cx - k, cy - k); ctx.lineTo(cx + k, cy + k); ctx.moveTo(cx + k, cy - k); ctx.lineTo(cx - k, cy + k); ctx.stroke();
        ctx.strokeStyle = '#c02a1a'; ctx.lineWidth = ts * 0.08; ctx.stroke(); ctx.restore(); }); });
    Object.values(st.objects).forEach(o => {
      if (o.layer !== V.layer || o.gone || (o.hidden && !(o.type === 'core' && elshEye)) || (o.type === 'glimmer' && o.owner !== V.viewer()) || o.x < x0 - 3 || o.x > x1 + 3 || o.y < y0 || o.y > y1 + 3) return;
      if (!seen(o.x, o.y) && !(o.type === 'town' && seen(o.x, o.y - 1))) return;
      /* out of sight: as you remember it (who held it when you last looked) */
      const shown = !inSight(o.x, o.y) && o.owner !== undefined && o.owner !== V.viewer() && mem[o.id] !== undefined && mem[o.id] !== o.owner ? Object.assign({}, o, { owner: mem[o.id] }) : o;
      const big = o.type === 'town' || o.type === 'keep' || o.type === 'urverk' || o.type === 'mine' || o.type === 'village';
      add(o.y, () => standing(ctx, o.id, ox + (o.x + 0.5) * ts, oy + (o.y + 0.86) * ts, ts, o.type === 'town' ? 5.4 : big ? 4 : 2.6, o.type === 'town' ? 5.2 : big ? 3.8 : 2.6, o.type === 'town' ? 0.8 : 0.72, 0.13, b => A.object(b, st, shown, -0.5 * ts, -0.86 * ts, ts, t)));
    });
    Object.values(st.armies).forEach(a => {
      if (a.dead || a.layer !== V.layer || a.x < x0 || a.x > x1 || a.y < y0 || a.y > y1 || a.temp) return;
      if (!seen(a.x, a.y)) return;
      /* armies that move about are only seen where you can see now; guards and settled bands stay where you saw them */
      if (a.owner !== V.viewer() && !inSight(a.x, a.y) && (a.owner >= 0 || a.roam || a.travellers || a.mcfly)) return;
      let ax = a.x, ay = a.y;
      if (V.anim && V.anim.army === a.id) { ax = V.anim.fx; ay = V.anim.fy; }
      add(Math.ceil(ay), () => drawArmy(ctx, a, ox + ax * ts, oy + ay * ts, ts, t));
    });
    Object.keys(rows).map(Number).sort((a, b) => a - b).forEach(y => rows[y].forEach(fn => fn()));
    drawDust(ctx, ox, oy, ts, t);
    drawShade(ctx, ox, oy, ts, t);
    /* land you remember but cannot see now */
    if (SK) SK.drawMemory(ctx, ox, oy, ts, V.layer);
    drawBirds(ctx, ox, oy, ts, t);
    /* the storm */
    drawStorm(ctx, ox, oy, ts, t);
    /* land you have not seen: the old drawing everyone carries (the editor shows everything) */
    if (SK) SK.drawOverlay(ctx, ox, oy, ts, V.layer);
    else if (!V.paintMode) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      const fc = fogCanvas(); ctx.drawImage(fc, 0, 0, fc.width, fc.height, ox - ts, oy - ts, fc.width * ts, fc.height * ts); }
    if (V.layer !== 3) worldEdge(ctx, ox, oy, ts, L);
    drawClouds(ctx, ox, oy, ts, t);
    /* warm light from the west, and soft dark corners */
    if (!V._vig || V._vig.w !== V.w || V._vig.h !== V.h || V._vig.l !== V.layer) { const c = A.canvas(160, 90), g = c.getContext('2d'), gr = g.createRadialGradient(0, 0, 0, 20, 20, 150); gr.addColorStop(0, 'rgba(255,214,140,0.3)'); gr.addColorStop(0.5, 'rgba(255,196,130,0.09)'); gr.addColorStop(1, 'rgba(255,190,130,0)'); g.fillStyle = gr; g.fillRect(0, 0, 160, 90); V._vig = { w: V.w, h: V.h, s: c }; const v = P.vignette(V.w, V.h, 0.4, '#120a1e'); g.drawImage(v, 0, 0, 160, 90); if (V.layer === 3) { g.clearRect(0, 0, 160, 90); g.drawImage(v, 0, 0, 160, 90); } V._vig.l = V.layer; }
    ctx.drawImage(V._vig.s, 0, 0, V.w, V.h);
    /* the storm on the horizon when it is off the screen, and its lightning lighting the sky */
    stormFar(ctx, ox, oy, ts, t);
    /* where the picked army can go today, and what blocks it */
    if (V.showWay) drawWay(ctx, ox, oy, ts, x0, y0, x1, y1, t);
    /* the pointer: reachable (green), later (gold), through a fight (orange), or not at all (red cross) */
    const hm = V.hoverMark;
    if (V.hover && S.inside(L, V.hover.x, V.hover.y)) {
      const kind = hm && hm.kind, col = { ok: '120,230,110', later: '240,200,90', fight: '255,150,60', no: '235,80,70' }[kind] || '255,236,190';
      const hx = hm && kind ? hm.x : V.hover.x, hy = hm && kind ? hm.y : V.hover.y;
      /* a soft patch of light on the ground and a rounded frame */
      { const X = ox + hx * ts, Y = oy + hy * ts, b = P.calm() ? 0 : Math.sin(t * 4), glow = { ok: '#78e66e', later: '#f0c85a', fight: '#ff963c', no: '#eb5046' }[kind] || '#ffecbe';
        P.glow(ctx, X + ts / 2, Y + ts / 2, ts * 0.8, glow, 0.3);
        const frame = () => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(X + 2 - b, Y + 2 - b, ts - 4 + b * 2, ts - 4 + b * 2, ts * 0.16); else ctx.rect(X + 2, Y + 2, ts - 4, ts - 4); ctx.stroke(); };
        ctx.strokeStyle = 'rgba(12,8,4,0.55)'; ctx.lineWidth = 4.5; frame(); ctx.strokeStyle = 'rgba(' + col + ',0.95)'; ctx.lineWidth = 2.2; frame(); }
      if (kind === 'no' && hm.why !== 'unexplored') { ctx.lineWidth = Math.max(2, ts * 0.06); ctx.lineCap = 'round'; const k = ts * 0.22, cx = ox + hx * ts + ts / 2, cy = oy + hy * ts + ts / 2;
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth += 2; ctx.beginPath(); ctx.moveTo(cx - k, cy - k); ctx.lineTo(cx + k, cy + k); ctx.moveTo(cx + k, cy - k); ctx.lineTo(cx - k, cy + k); ctx.stroke();
        ctx.strokeStyle = 'rgba(' + col + ',1)'; ctx.lineWidth -= 2; ctx.stroke(); ctx.lineCap = 'butt'; }
      if (kind === 'fight' && hm.at) markTile(ctx, ox, oy, ts, hm.at.x, hm.at.y, '255,150,60', '⚔', t);
      if (kind === 'no' && hm.block) markTile(ctx, ox, oy, ts, hm.block.x, hm.block.y, '235,80,70', '!', t);
    }
    if (V.blockMark && performance.now() < V.blockMark.until) markTile(ctx, ox, oy, ts, V.blockMark.x, V.blockMark.y, '235,80,70', '!', t);
    drawMini();
  }
  /* a pulsing ring on a tile with a sign in it */
  function markTile(ctx, ox, oy, ts, x, y, col, sign, t) {
    const cx = ox + x * ts + ts / 2, cy = oy + y * ts + ts / 2, r = ts * (0.42 + Math.sin(t * 5) * 0.04);
    ctx.strokeStyle = 'rgba(' + col + ',0.95)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(cx, cy - ts * 0.48, ts * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(' + col + ',1)'; ctx.font = 'bold ' + Math.round(ts * 0.22) + 'px Georgia'; ctx.textAlign = 'center'; ctx.fillText(sign, cx, cy - ts * 0.4);
  }
  /* the way overlay: green where the picked army can walk today, orange beside guards, red stripes where nobody walks */
  function drawWay(ctx, ox, oy, ts, x0, y0, x1, y1, t) {
    const st = V.st, L = st.layers[V.layer], a = SU.ui && SU.ui.selectedArmy && SU.ui.selectedArmy(), E = st.players[V.viewer()].explored[V.layer];
    let R = null;
    if (a && a.layer === V.layer && !a.dead) { const key = a.id + ':' + a.x + ',' + a.y + ':' + a.mp + ':' + st.day + ':' + Object.keys(st.armies).length + ':' + Object.keys(st.objects).length;
      if (V._reachKey !== key) { V._reachKey = key; V._reach = SU.rules.reach(st, a); } R = V._reach; }
    if (!V._hatch) { const c = A.canvas(16, 16), g = c.getContext('2d'); g.strokeStyle = 'rgba(235,80,70,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(-4, 20); g.lineTo(20, -4); g.moveTo(12, 20); g.lineTo(20, 12); g.stroke(); V._hatch = ctx.createPattern(c, 'repeat'); }
    for (let y = Math.max(0, y0); y <= Math.min(L.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(L.w - 1, x1); x++) {
      const i = y * L.w + x; if (!E[i]) continue;
      const px = ox + x * ts, py = oy + y * ts;
      const thing = S.objAt(st, V.layer, x, y) || S.armyAt(st, V.layer, x, y);
      if (!thing && SU.rules.blockedBy(st, V.layer, x, y, a && a.layer === V.layer ? a : null)) { ctx.fillStyle = 'rgba(120,20,20,0.22)'; ctx.fillRect(px, py, ts, ts); ctx.save(); ctx.translate(px, py); ctx.fillStyle = V._hatch; ctx.fillRect(0, 0, ts, ts); ctx.restore(); continue; }
      if (R && R.cost[i] < Infinity) { ctx.fillStyle = R.stop[i] ? 'rgba(255,150,60,0.38)' : thing ? 'rgba(140,255,120,0.16)' : 'rgba(140,255,120,0.3)'; ctx.fillRect(px, py, ts, ts);
        /* the edge of today's reach, drawn as a line */
        ctx.strokeStyle = 'rgba(170,255,150,0.95)'; ctx.lineWidth = 2; ctx.beginPath();
        const out = (dx, dy) => { const xx = x + dx, yy = y + dy; return !S.inside(L, xx, yy) || !(R.cost[yy * L.w + xx] < Infinity); };
        if (out(0, -1)) { ctx.moveTo(px, py); ctx.lineTo(px + ts, py); } if (out(0, 1)) { ctx.moveTo(px, py + ts); ctx.lineTo(px + ts, py + ts); }
        if (out(-1, 0)) { ctx.moveTo(px, py); ctx.lineTo(px, py + ts); } if (out(1, 0)) { ctx.moveTo(px + ts, py); ctx.lineTo(px + ts, py + ts); }
        ctx.stroke(); }
    }
  }
  /* the dark between the moons: a river of stars, and Velki hanging far below */
  function drawStars(ctx, t) {
    if (!V.stars || V.stars.w !== V.w || V.stars.h !== V.h) { const W = Math.ceil(V.w * 0.75), H = Math.ceil(V.h * 0.75), R = SU.makeRng(5), c = P.sky(W, H, { top: '#0a0820', mid: '#0c0a26', low: '#150e30', sun: [0.9, 1.1], sunCol: '#4a3a70', glow: 0.5, stars: 520, seed: 5, river: [0.6, 0.5, 1] }), g = c.getContext('2d'), w = P.world(H * 0.62, Object.assign({}, P.WORLDS.velki, { lx: -0.8, ly: -0.5, lz: 0.2 })); g.globalAlpha = 0.72; g.drawImage(w, W * 0.98 - w.width / 2, H * 1.12 - w.height / 2); g.globalAlpha = 1; const tw = []; for (let i = 0; i < 26; i++) tw.push([R.next(), R.next(), R.range(3, 8), R.next() * 6]); V.stars = { w: V.w, h: V.h, c, tw }; }
    ctx.drawImage(V.stars.c, 0, 0, V.w, V.h); if (!P.calm()) V.stars.tw.forEach(([x, y, r, p]) => P.glow(ctx, x * V.w, y * V.h, r, '#dfe4ff', 0.35 + Math.sin(t * 1.4 + p) * 0.35));
  }
  /* an army on the land: its owner's ring, a turning gold ring when picked, then the lit figure */
  function drawArmy(ctx, a, px, py, ts, t) {
    const cx = px + ts / 2, gy = py + ts * 0.86, col = S.color(V.st, a.owner), sel = SU.ui && SU.ui.selected === a.id, moving = V.anim && V.anim.army === a.id;
    if (a.owner >= 0 && !a.wild && !a.boat) { ctx.fillStyle = A.rgba(col, 0.2); A.ell(ctx, cx, gy, ts * 0.38, ts * 0.15); ctx.fill(); ctx.strokeStyle = 'rgba(20,8,20,0.45)'; ctx.lineWidth = Math.max(3, ts * 0.085); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.6, ts * 0.045); ctx.stroke(); }
    if (sel) { P.glow(ctx, cx, gy, ts * 0.85, '#ffc860', 0.3 + Math.sin(t * 3) * 0.1); ctx.save(); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = Math.max(2, ts * 0.05); ctx.setLineDash([ts * 0.3, ts * 0.14]); ctx.lineDashOffset = -t * ts * 0.35; A.ell(ctx, cx, gy, ts * 0.5, ts * 0.2); ctx.stroke(); ctx.restore(); }
    if (moving && V.t - (V._dust || 0) > 0.1 && !a.boat) { V._dust = V.t; (V.dust = V.dust || []).push({ x: (V.anim.fx + 0.5 - (V.anim.to ? (V.anim.to[0] - V.anim.from[0]) * 0.3 : 0)), y: V.anim.fy + 0.88, t, k: Math.random() }); }
    if (V.dust) V.dust = V.dust.filter(d => t - d.t < 0.9);
    standing(ctx, a.id, cx, gy, ts, 2.8, 2.8, 0.76, moving ? 0.028 : 0.1, b => drawArmyBody(b, a, -0.5 * ts, -0.86 * ts, ts, t));
  }
  function drawDust(ctx, ox, oy, ts, t) { (V.dust || []).forEach(d => { const k = (t - d.t) / 0.9; if (k < 0 || k > 1) return; ctx.globalAlpha = (1 - k) * 0.4; const r = ts * (0.12 + k * 0.32); ctx.drawImage(P.puff('#d8c09a'), ox + d.x * ts - r, oy + d.y * ts - r - k * ts * 0.16, r * 2, r * 2); }); ctx.globalAlpha = 1; }
  function drawArmyBody(ctx, a, px, py, ts, t) {
    const st = V.st, cx = px + ts / 2, gy = py + ts * 0.86, col = S.color(st, a.owner);
    const h = S.heroOf(st, a);
    if (a.caravan) { A.caravan(ctx, a, px, py, ts, t, col, false); return; }
    if (a.boat) { A.boat(ctx, a, px, py - ts * 0.1, ts, t, col); }
    if (h) { const moving = V.anim && V.anim.army === a.id; A.mountedHero(ctx, cx, gy - (a.boat ? ts * 0.25 : 0), ts * 0.78, Object.assign({ moving }, h), col, t, a.face || 1); }
    else if (a.wild) {
      const stacks = S.stacksIn(a.slots).filter(s => s.n > 0).sort((p, q) => D.CREATURES[q.cr].tier - D.CREATURES[p.cr].tier);
      const c = stacks[0] && D.CREATURES[stacks[0].cr];
      if (c) { const big = c.tier >= 7 ? 0.95 : c.tier >= 4 ? 0.85 : 0.75; A.creature(ctx, c.art, cx, gy, ts * big, { t: t + a.x, f: (a.x + a.y) % 2 ? 1 : -1, tint: c.tint || (c.upgraded ? 1 : 0) }); }
      if (a.herd) { ctx.fillStyle = 'rgba(160,220,120,0.9)'; ctx.font = 'bold ' + Math.round(ts * 0.26) + 'px Georgia'; ctx.textAlign = 'center'; ctx.fillText('♣', cx + ts * 0.32, py + ts * 0.25); }
      if (a.travellers) { ctx.strokeStyle = '#4a3220'; ctx.lineWidth = Math.max(1, ts * 0.04); ctx.beginPath(); ctx.moveTo(cx + ts * 0.3, gy); ctx.lineTo(cx + ts * 0.3, gy - ts * 0.55); ctx.stroke(); ctx.fillStyle = '#efe2c0'; ctx.beginPath(); ctx.moveTo(cx + ts * 0.3, gy - ts * 0.55); ctx.lineTo(cx + ts * 0.48, gy - ts * 0.48); ctx.lineTo(cx + ts * 0.3, gy - ts * 0.4); ctx.fill(); }
    } else {
      const cap = S.captainsIn(S.slotsOf(st, a))[0];
      if (cap) A.captain(ctx, cx, gy, ts * 0.62, cap, col, t, a.face || 1);
      else { const s0 = S.stacksIn(a.slots).find(x => x.n > 0); if (s0) A.creature(ctx, D.CREATURES[s0.cr].art, cx, gy, ts * 0.7, { t, f: a.face || 1 }); }
      A.flag(ctx, cx + ts * 0.2, gy - ts * 0.1, ts * 0.32, col, t);
      if (a.merc) { ctx.fillStyle = '#ffd24a'; ctx.font = 'bold ' + Math.round(ts * 0.22) + 'px Georgia'; ctx.textAlign = 'center'; ctx.fillText('¤', cx - ts * 0.3, py + ts * 0.3); }
    }

  }
  function drawPath(ctx, ox, oy, ts, t) {
    const p = V.path; if (!p || !p.steps || p.layer !== V.layer) return;
    /* which day each step is walked on, and where each night falls */
    let mp = p.mp, day = 0; const dayOf = [];
    p.steps.forEach(s => { if (mp < s.cost && mp < p.mpMax) { day++; mp = p.mpMax; } mp -= s.cost; dayOf.push(day); });
    const nights = [];
    /* the way itself: a lit trail over the land, with arrowheads running along it towards the end */
    const C = q => [ox + q.x * ts + ts / 2, oy + q.y * ts + ts / 2], a0 = V.st.armies[p.army], pts = [C(a0 || p.steps[0])].concat(p.steps.map(C)), GREEN = '#80ec70', GOLD = '#f6ce60', end0 = pts.length - 1;
    p.steps.forEach((s, i) => { if (i < p.steps.length - 1 && dayOf[i + 1] !== dayOf[i]) nights.push({ cx: pts[i + 1][0], cy: pts[i + 1][1], n: dayOf[i] + 1 }); });
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const trail = (from, to) => { ctx.beginPath(); ctx.moveTo(pts[from][0], pts[from][1]); for (let i = from + 1; i <= to; i++) { const q = pts[i], n = pts[i + 1]; if (i < to) ctx.quadraticCurveTo(q[0], q[1], (q[0] + n[0]) / 2, (q[1] + n[1]) / 2); else ctx.lineTo(q[0], q[1]); } };
    const today = dayOf.filter(d => d === 0).length, line = (c, a, w) => { ctx.strokeStyle = A.rgba(c, a); ctx.lineWidth = w; ctx.stroke(); };
    [[0, today, GREEN], [today, end0, GOLD]].filter(q => q[1] > q[0]).forEach(([f, l, c]) => { trail(f, l); line('#0e0804', 0.42, ts * 0.26); line(c, 0.34, ts * 0.18); line(c, 0.9, Math.max(1.5, ts * 0.05)); });
    const run = P.calm() ? 0.5 : (t * 1.5) % 1;
    for (let i = 0; i < end0; i++) { const u = pts[i], v = pts[i + 1]; ctx.save(); ctx.translate(u[0] + (v[0] - u[0]) * run, u[1] + (v[1] - u[1]) * run); ctx.rotate(Math.atan2(v[1] - u[1], v[0] - u[0]));
      ctx.beginPath(); ctx.moveTo(-ts * 0.09, -ts * 0.13); ctx.lineTo(ts * 0.07, 0); ctx.lineTo(-ts * 0.09, ts * 0.13); line('#0e0804', 0.6, ts * 0.13); line(dayOf[i] === 0 ? GREEN : GOLD, 1, ts * 0.065); ctx.restore(); }
    /* the place it leads to, with a sign for what waits there */
    if (end0 > 0) { const e = pts[end0], c = p.target === 'battle' ? '#ff7846' : dayOf[dayOf.length - 1] === 0 ? GREEN : GOLD, r = ts * 0.25, sign = { battle: '⚔', talk: '❝', visit: '✦', meet: '⇄' }[p.target];
      P.glow(ctx, e[0], e[1], ts * 0.8, c, 0.55); ctx.beginPath(); ctx.arc(e[0], e[1], r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(24,14,8,0.86)'; ctx.fill(); line(c, 1, Math.max(2, ts * 0.06)); ctx.fillStyle = c;
      if (sign) { ctx.font = 'bold ' + Math.round(ts * 0.3) + 'px Georgia'; ctx.textAlign = 'center'; ctx.fillText(sign, e[0], e[1] + ts * 0.1); } else { ctx.beginPath(); ctx.arc(e[0], e[1], r * 0.4, 0, Math.PI * 2); ctx.fill(); } }
    ctx.restore();
    /* the end of each day's march: a numbered camp */
    const tag = (cx, cy, txt, col) => { ctx.font = 'bold ' + Math.round(ts * 0.24) + 'px Georgia'; const w = Math.max(ts * 0.34, ctx.measureText(txt).width + ts * 0.14);
      ctx.fillStyle = 'rgba(20,14,8,0.85)'; ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - w / 2, cy - ts * 0.62, w, ts * 0.3, ts * 0.08) : ctx.rect(cx - w / 2, cy - ts * 0.62, w, ts * 0.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.fillText(txt, cx, cy - ts * 0.4); };
    nights.forEach(nt => tag(nt.cx, nt.cy, 'day ' + nt.n, '#f0c85a'));
    const end = p.steps[p.steps.length - 1]; if (end && dayOf[dayOf.length - 1] > 0) tag(ox + end.x * ts + ts / 2, oy + end.y * ts + ts / 2, SU.plural(dayOf[dayOf.length - 1] + 1, 'day'), '#ffe3a3');
  }
  /* the Sunear'Zikhron: a turning monster of weather. It darkens the land for miles around,
     its cloud arms wheel round a calm, lit eye, rain sweeps under it, and its lightning lights the sky */
  function drawStorm(ctx, ox, oy, ts, t) {
    const s = V.st.storm; if (!s || s.layer !== V.layer) return;
    const cx = ox + (s.x + 0.5) * ts, cy = oy + (s.y + 0.5) * ts, r = s.r * ts, eye = (s.eye || 1.6) * ts;
    if (cx + r * 2 < 0 || cy + r * 2 < 0 || cx - r * 2 > V.w || cy - r * 2 > V.h) return;
    ctx.save();
    /* the land darkens and greys as you come near */
    const dk = ctx.createRadialGradient(cx, cy, eye, cx, cy, r * 1.9);
    dk.addColorStop(0, 'rgba(12,16,44,0.05)'); dk.addColorStop(0.2, 'rgba(12,14,44,0.5)'); dk.addColorStop(0.52, 'rgba(14,16,44,0.5)'); dk.addColorStop(1, 'rgba(14,18,36,0)');
    ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2); ctx.fill();
    /* the cloud, wound round the eye: its shadow on the land, a slow lower sheet, and the bright one over it */
    const R = SU.makeRng(23), C = GR.storm(), turn = P.calm() ? 0 : t * 0.16, sheet = (rad, a, al, dx, dy) => { ctx.save(); ctx.globalAlpha = al; ctx.translate(cx + dx, cy + dy); ctx.scale(1, 0.88); ctx.rotate(a); ctx.drawImage(C, -rad, -rad, rad * 2, rad * 2); ctx.restore(); };
    sheet(r * 1.34, -turn * 0.7 + 1.1, 0.6, ts * 0.1, ts * 0.1); sheet(r * 1.22, -turn, 0.92, 0, -ts * 0.2);
    /* rain under the clouds */
    ctx.strokeStyle = 'rgba(190,215,255,0.32)'; ctx.lineWidth = 1;
    ctx.beginPath(); for (let i = 0; i < 260; i++) { const a = R.next() * Math.PI * 2, d = Math.sqrt(0.3 + R.next() * 0.9) * r; const px = cx + Math.cos(a) * d, py0 = cy + Math.sin(a) * d * 0.9; const py = py0 + ((t * 380 + i * 37) % (ts * 2)) - ts; ctx.moveTo(px, py); ctx.lineTo(px - 4, py + 13); } ctx.stroke();
    /* the eye: calm, lit from within */
    const eg = ctx.createRadialGradient(cx, cy, 0, cx, cy, eye * 1.6);
    eg.addColorStop(0, 'rgba(255,245,210,0.42)'); eg.addColorStop(0.6, 'rgba(255,245,210,0.14)'); eg.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(cx, cy, eye * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,' + (0.4 + Math.sin(t * 2) * 0.2) + ')'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, eye, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    /* lightning */
    const fl = (t * 0.6) % 6; if (fl < 0.14) { const B = SU.makeRng(Math.floor(t * 0.6 / 6) + 3); ctx.strokeStyle = 'rgba(235,242,255,0.95)'; ctx.lineWidth = 2.2; ctx.beginPath(); let px = cx + B.range(-r, r) * 0.7, py = cy - r * 0.7; ctx.moveTo(px, py); for (let k = 0; k < 7; k++) { px += B.range(-ts, ts); py += ts * 0.8; ctx.lineTo(px, py); } ctx.globalAlpha = 0.25; ctx.lineWidth = 11; ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 2.2; ctx.stroke(); if (!P.calm()) V._flash = 1; }
    ctx.restore();
  }
  /* from far away: a dark smudge on the edge of the view, an arrow and how far; or a word if it is on another world */
  function stormFar(ctx, ox, oy, ts, t) {
    const s = V.st.storm; if (!s) return;
    if (V._flash > 0) { ctx.fillStyle = 'rgba(220,230,255,' + (V._flash * 0.12) + ')'; ctx.fillRect(0, 0, V.w, V.h); V._flash = Math.max(0, V._flash - 0.12); }
    if (s.layer !== V.layer) { const txt = 'The Sunear’Zikhron is on ' + D.LAYERS[s.layer].name; ctx.font = 'italic 12px Georgia'; const w = ctx.measureText(txt).width + 16;
      ctx.fillStyle = 'rgba(14,12,24,0.75)'; ctx.fillRect(V.w - w - 8, V.h - 26, w, 20); ctx.fillStyle = 'rgba(210,220,255,0.95)'; ctx.textAlign = 'right'; ctx.fillText(txt, V.w - 16, V.h - 12); return; }
    const cx = ox + (s.x + 0.5) * ts, cy = oy + (s.y + 0.5) * ts;
    if (cx > -s.r * ts * 0.3 && cy > -s.r * ts * 0.3 && cx < V.w + s.r * ts * 0.3 && cy < V.h + s.r * ts * 0.3) return;
    const mx = V.w / 2, my = V.h / 2, a = Math.atan2(cy - my, cx - mx);
    const k = Math.min(Math.abs((V.w / 2 - 24) / (Math.cos(a) || 1e-6)), Math.abs((V.h / 2 - 24) / (Math.sin(a) || 1e-6)));
    const ex = mx + Math.cos(a) * k, ey = my + Math.sin(a) * k;
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 140); g.addColorStop(0, 'rgba(14,18,36,0.6)'); g.addColorStop(1, 'rgba(14,18,36,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, 140, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = 'rgba(200,215,255,0.9)'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, -9); ctx.lineTo(-2, 0); ctx.lineTo(-6, 9); ctx.closePath(); ctx.fill(); ctx.restore();
    const dist = Math.round(Math.hypot(s.x - V.cam.x, s.y - V.cam.y));
    ctx.fillStyle = 'rgba(220,228,255,0.9)'; ctx.font = 'italic 12px Georgia'; ctx.textAlign = Math.cos(a) > 0.3 ? 'right' : Math.cos(a) < -0.3 ? 'left' : 'center';
    ctx.fillText('the storm · ' + dist + ' tiles', ex - Math.cos(a) * 26, ey - Math.sin(a) * 26 + 4);
  }

  /* ======================= minimap ======================= */
  const MINI_COL = { water: '#2a5f86', grass: '#5d8a3a', dirt: '#8a6a44', rough: '#7c7766', sand: '#d1b77a', snow: '#e3ebf2', swamp: '#4f5e3a', ash: '#5a4740', dusk: '#4a3f66', moon: '#b9b6c8', void: '#05050a' };
  function drawMini() {
    if (!V.mctx || !V.st) return;
    const st = V.st, L = st.layers[V.layer], m = V.mini, g = V.mctx;
    const W = m.width, H = m.height, sc = Math.min(W / L.w, H / L.h), offx = (W - L.w * sc) / 2, offy = (H - L.h * sc) / 2;
    const P = st.players[V.viewer()], E = P.explored[V.layer];
    if (!V.miniCache || V.miniFrame++ % 20 === 0) {
      const c = V.miniCache || A.canvas(W, H); const cg = c.getContext('2d');
      cg.fillStyle = '#05040a'; cg.fillRect(0, 0, W, H);
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x, tc = S.TCODES[L.t[i]];
        /* land you have not seen: the old drawing, in parchment and ink */
        if (!E[i]) { cg.fillStyle = tc === 'void' ? '#1c1828' : tc === 'water' ? '#8c9a92' : L.ob[i] === S.OB.mountain ? '#8a7a58' : '#cdb98a'; cg.fillRect(offx + x * sc, offy + y * sc, Math.ceil(sc), Math.ceil(sc)); continue; }
        cg.fillStyle = L.ob[i] === S.OB.mountain ? '#6a655a' : L.ob[i] && L.ob[i] !== S.OB.rock ? A.shade(MINI_COL[tc], -25) : MINI_COL[tc]; cg.fillRect(offx + x * sc, offy + y * sc, Math.ceil(sc), Math.ceil(sc)); }
      /* the edges of land someone holds */
      if (L.reg && st.regions) for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x, a = L.reg[i]; if (!a || !E[i]) continue; const r = st.regions[V.layer][a - 1]; if (!r || r.owner < 0) continue;
        if ([[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dy]) => { const xx = x + dx, yy = y + dy; return S.inside(L, xx, yy) && L.reg[yy * L.w + xx] && L.reg[yy * L.w + xx] !== a; })) { cg.fillStyle = st.players[r.owner].color; cg.fillRect(offx + x * sc, offy + y * sc, Math.ceil(sc), Math.ceil(sc)); } }
      Object.values(st.objects).forEach(o => { if (o.layer !== V.layer || !E[o.y * L.w + o.x]) return; if (o.type === 'town' || o.type === 'mine' || o.type === 'village') { cg.fillStyle = S.color(st, o.owner); const r = o.type === 'town' ? 2.6 : 1.6; cg.fillRect(offx + (o.x - (o.type === 'town' ? 1 : 0.5)) * sc, offy + (o.y - (o.type === 'town' ? 1.5 : 0.5)) * sc, r * sc, r * sc); } if (o.type === 'urverk') { cg.fillStyle = '#c9b8ff'; cg.fillRect(offx + o.x * sc, offy + o.y * sc, 1.5 * sc, 1.5 * sc); } });
      V.miniCache = c; V.miniFrame = V.miniFrame || 1;
    }
    g.drawImage(V.miniCache, 0, 0);
    Object.values(st.armies).forEach(a => { if (a.dead || a.layer !== V.layer || a.temp || !E[a.y * L.w + a.x] || a.wild) return; g.fillStyle = S.color(st, a.owner); g.fillRect(offx + a.x * sc - 1, offy + a.y * sc - 1, Math.max(3, sc * 1.2), Math.max(3, sc * 1.2)); });
    const s = st.storm; if (s && s.layer === V.layer) { g.strokeStyle = 'rgba(190,210,255,0.7)'; g.lineWidth = 1; g.beginPath(); g.arc(offx + s.x * sc, offy + s.y * sc, s.r * sc, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = '#ffe9b0'; g.lineWidth = 1;
    g.strokeRect(offx + (V.cam.x - V.w / 2 / V.ts) * sc, offy + (V.cam.y - V.h / 2 / V.ts) * sc, V.w / V.ts * sc, V.h / V.ts * sc);
    V.miniMap = { offx, offy, sc };
  }
  /* a small picture of a whole layer, all of it seen: for the new-game screen and the saves */
  V.thumb = function (st, li, W, H) {
    const L = st.layers[li], c = A.canvas(W, H), g = c.getContext('2d');
    const sc = Math.min(W / L.w, H / L.h), offx = (W - L.w * sc) / 2, offy = (H - L.h * sc) / 2;
    g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x; const base = MINI_COL[S.TCODES[L.t[i]]] || '#000';
      g.fillStyle = L.ob[i] === S.OB.mountain ? '#6a655a' : L.ob[i] && L.ob[i] !== S.OB.rock ? A.shade(base, -25) : base; g.fillRect(offx + x * sc, offy + y * sc, Math.ceil(sc), Math.ceil(sc)); }
    Object.values(st.objects).forEach(o => { if (o.layer !== li || o.hidden) return;
      if (o.type === 'town') { g.fillStyle = o.owner >= 0 && st.players[o.owner] ? st.players[o.owner].color : o.start ? '#ffe3a3' : '#cfc6b0'; g.fillRect(offx + (o.x - 1.5) * sc, offy + (o.y - 2) * sc, Math.max(4, 3.5 * sc), Math.max(4, 3.5 * sc)); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(offx + (o.x - 1.5) * sc, offy + (o.y - 2) * sc, Math.max(4, 3.5 * sc), Math.max(4, 3.5 * sc)); }
      else if (o.type === 'mine' || o.type === 'village') { g.fillStyle = o.owner >= 0 && st.players[o.owner] ? st.players[o.owner].color : '#9a9078'; g.fillRect(offx + (o.x - 0.5) * sc, offy + (o.y - 0.5) * sc, Math.max(2, 1.6 * sc), Math.max(2, 1.6 * sc)); }
      else if (o.type === 'urverk') { g.fillStyle = '#c9b8ff'; g.fillRect(offx + o.x * sc, offy + o.y * sc, Math.max(2, 1.5 * sc), Math.max(2, 1.5 * sc)); } });
    return c;
  };
  V.miniClick = function (mx, my) { const m = V.miniMap; if (!m) return; V.cam.x = (mx - m.offx) / m.sc; V.cam.y = (my - m.offy) / m.sc; };
  V.invalidate = function () { V.miniCache = null; };

  /* ======================= movement animation ======================= */
  /* walk an army along steps, calling onStep(x,y) for each; resolves when it stops */
  /* show one step of another player's army; resolves when it has been drawn */
  V.watchStep = function (a, x, y) {
    return new Promise(res => { let sent = false;
      V.walk(a, () => { if (sent) return { stop: true }; sent = true; return { next: [x, y] }; }, () => res());
      if (V.anim) { V.anim.follow = true; V.anim.speed = SU.ui && SU.ui.fast ? 45 : 95; } });
  };
  V.walk = function (a, onStep, onDone) {
    V.anim = { army: a.id, fx: a.x, fy: a.y, from: [a.x, a.y], to: null, t: 0, onStep, onDone, last: performance.now() };
    nextStep();
  };
  function nextStep() {
    const an = V.anim; if (!an) return;
    const r = an.onStep();
    if (!r || r.stop || !r.next) { const done = an.onDone; V.anim = null; if (done) done(r); return; }
    an.from = [an.fx, an.fy]; an.to = r.next; an.t = 0;
  }
  function stepAnim(now) {
    const an = V.anim; if (!an || !an.to) return;
    const dt = Math.min(64, now - an.last); an.last = now;
    an.t += dt / (an.speed || (SU.ui && SU.ui.fast ? 60 : 130));
    const k = Math.min(1, an.t);
    an.fx = SU.lerp(an.from[0], an.to[0], k); an.fy = SU.lerp(an.from[1], an.to[1], k);
    const a = V.st.armies[an.army];
    if (a && (a.owner === V.viewer() || an.follow)) { V.cam.x += (an.fx + 0.5 - V.cam.x) * 0.15; V.cam.y += (an.fy + 0.5 - V.cam.y) * 0.15; }
    if (k >= 1) { an.fx = an.to[0]; an.fy = an.to[1]; an.to = null; nextStep(); }
  }

  /* ======================= input ======================= */
  function bindInput() {
    const cv = V.cv; let drag = null, moved = false;
    let paintLast = null;
    cv.addEventListener('mousedown', e => {
      drag = { x: e.clientX, y: e.clientY, cx: V.cam.x, cy: V.cam.y, btn: e.button }; moved = false;
      if (V.worlds) return;
      if (V.paintMode && e.button === 0) { const r = cv.getBoundingClientRect(); const tt = V.screenToTile(e.clientX - r.left, e.clientY - r.top); paintLast = tt.x + ',' + tt.y; drag.paint = true; SU.emit('mappaint', { x: tt.x, y: tt.y, first: true }); }
    });
    window.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect();
      if (drag && drag.paint) { const r = cv.getBoundingClientRect(); const tt = V.screenToTile(e.clientX - r.left, e.clientY - r.top); const k = tt.x + ',' + tt.y; if (k !== paintLast) { paintLast = k; SU.emit('mappaint', { x: tt.x, y: tt.y, first: false }); } }
      if (V.worlds && e.target === cv) { const txt = SU.sketch.worldsHover(e.clientX - r.left, e.clientY - r.top); SU.emit('worldshover', txt); drag = null; return; }
      else if (drag && (drag.btn === 0 || (drag.btn === 2 && V.paintMode))) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; if (moved) { V.cam.x = drag.cx - dx / V.ts; V.cam.y = drag.cy - dy / V.ts; } }
      if (e.target === cv) { const tt = V.screenToTile(e.clientX - r.left, e.clientY - r.top); if (!V.hover || tt.x !== V.hover.x || tt.y !== V.hover.y) { V.hover = tt; SU.emit('hover', tt); } }
    });
    window.addEventListener('mouseup', e => {
      if (!drag) return; const was = drag; drag = null;
      if (moved || was.paint) return;
      const r = cv.getBoundingClientRect(); if (e.target !== cv) return;
      if (V.worlds) { const p = SU.sketch.worldsHit(e.clientX - r.left, e.clientY - r.top); if (p) V.enterWorld(p); return; }
      const tt = V.screenToTile(e.clientX - r.left, e.clientY - r.top);
      if (was.btn === 2) SU.emit('mapinfo', { x: tt.x, y: tt.y, sx: e.clientX, sy: e.clientY });
      else SU.emit('mapclick', Object.assign(tt, { shift: e.shiftKey || e.ctrlKey || e.metaKey }));
    });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); V.zoom(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    /* touch: one finger pans or taps, long press for info */
    let tch = null;
    let pinch = 0; const span = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    cv.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = span(e); tch = null; } if (e.touches.length !== 1) return; const t0 = e.touches[0]; tch = { x: t0.clientX, y: t0.clientY, cx: V.cam.x, cy: V.cam.y, moved: false, at: Date.now() }; }, { passive: true });
    cv.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { const s = span(e), r = cv.getBoundingClientRect(); if (s > pinch * 1.28 || s < pinch / 1.28) { V.zoom(s > pinch ? 1 : -1, (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top); pinch = s; } e.preventDefault(); return; } if (!tch || e.touches.length !== 1) return; const t0 = e.touches[0]; const dx = t0.clientX - tch.x, dy = t0.clientY - tch.y; if (Math.abs(dx) + Math.abs(dy) > 10) tch.moved = true; if (tch.moved) { V.cam.x = tch.cx - dx / V.ts; V.cam.y = tch.cy - dy / V.ts; } e.preventDefault(); }, { passive: false });
    cv.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = 0; if (!tch) return; const t = tch; tch = null; if (t.moved) return; const r = cv.getBoundingClientRect();
      if (V.worlds) { const p = SU.sketch.worldsHit(t.x - r.left, t.y - r.top); if (p) V.enterWorld(p); return; }
      const tt = V.screenToTile(t.x - r.left, t.y - r.top);
      if (Date.now() - t.at > 550) SU.emit('mapinfo', { x: tt.x, y: tt.y, sx: t.x, sy: t.y }); else SU.emit('mapclick', tt); });
    if (V.mini) { const mc = e => { const r = V.mini.getBoundingClientRect(); V.miniClick((e.clientX - r.left) * V.mini.width / r.width, (e.clientY - r.top) * V.mini.height / r.height); };
      let md = false; V.mini.addEventListener('mousedown', e => { md = true; mc(e); }); window.addEventListener('mousemove', e => { if (md) mc(e); }); window.addEventListener('mouseup', () => md = false); }
    window.addEventListener('keydown', e => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (V.hidden) { SU.emit('key', e); return; }
      const k = e.key;
      if (/^Arrow/.test(k)) return;    /* gliding over the map is in controls.js */
      if (k === '+' || k === '=') V.zoom(1); else if (k === '-') V.zoom(-1);
      else SU.emit('key', e);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);

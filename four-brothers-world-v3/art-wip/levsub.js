// © 2026 Isaac Flake. All Rights Reserved.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2000, height: 1300 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const fs = require('fs'), path = require('path'), ROOT = '/home/claude/dya-akara-mbarutatu.3';
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
  await p.route('http://game.local/**', (r) => {
    const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  for (const pat of ['**fonts.googleapis**','**fonts.gstatic**','**peerjs**','**supabase**','**/js/config.js','**account.js','**broadcast.js']) await p.route(pat, r => r.abort());
  await p.addInitScript(() => { window.__v3direct = true; window.__v3rings = true; });
  await p.goto('http://game.local/four-brothers-world-v3/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.RW && RW.v3levArt && RW.v3art, null, { timeout: 30000 });
  await p.addScriptTag({ path: 'levbody.js' });



  for (const KIND of (process.env.KINDS || '1to2,2to3').split(',')) {
  await p.evaluate((kind) => { const old = document.getElementById('xf'); if (old) old.remove();
    const A = RW.v3levArt, K = 3, PX = 5, NSEG = RW.v3lev.NSEG, GAPW = 66, L = window.LEVNEW;
    const segR = (i) => (34 - 24 * Math.pow(i / NSEG, 1.3)) * K, bucket = (r) => Math.max(3, Math.round(r / PX / 2) * 2);
    const W = 1200, H = kind === '2to3' ? 540 : 420, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.id = 'xf';
    Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999 }); document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const cache = {}, get = (kind, st, R, v) => { const k = kind + st + ':' + R + ':' + v; if (!cache[k]) { const T = A.THEMES[st]; cache[k] = kind === 'seg' ? L.paintSeg(T, R, v, st) : kind === 'tail' ? L.paintTail(T, R, st) : L.paintFin(T, R); } return cache[k]; };
    const N = 100, SC = 0.17, GAP = GAPW * SC, S0 = kind === '1to2' ? 1 : 2, S1 = S0 + 1;
    let blood = []; const GR2 = 1.06; let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v);
    const rng2 = (sd) => { let q = sd || 1; return () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; };
    window.frame = (f, dt) => {
      dt = dt || 1;
      g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
      const front = (f - 8) * 2.2;                              // where the change has reached, in lengths (head = 0)
      const pts = [[W - 110, 210]]; let x = pts[0][0], y = pts[0][1];
      for (let i = 0; i < N; i++) { const ang = Math.PI + Math.sin(i * 0.16 - f * 0.18) * 0.32; x += Math.cos(ang) * GAP; y += Math.sin(ang) * GAP; pts.push([x, y]); }
      const angAt = (i) => Math.atan2(pts[i][1] - pts[i + 1][1], pts[i][0] - pts[i + 1][0]);
      const drawRot = (img, x, y, ang, ax, ay, s, alpha) => { g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(ang); g.scale(PX * SC * s, PX * SC * s); g.drawImage(img, -ax, -ay); g.restore(); };
      const mixAt = (i) => Math.max(0, Math.min(1, (front - i) / 4));   // a soft edge six lengths long
      const both = (kind, i, R, v, ax, ay, ox, oy) => { const m = mixAt(i), a = get(kind, S0, R, v), b = get(kind, S1, R, v), an = angAt(i), sw = 1 + Math.max(0, 1 - Math.abs(front - i - 2) / 4) * 0.18;
        if (m < 1) drawRot(a, pts[i + 1][0], pts[i + 1][1], an, a[ax], a[ay] + (oy || 0), sw, 1);
        if (m > 0) drawRot(b, pts[i + 1][0], pts[i + 1][1], an, b[ax], b[ay] + (oy || 0), sw, m); };
      { const i = N - 1, R = bucket(segR(i) * 0.9); both('tail', i, R, 0, 'cx', 'cy'); }
      for (let i = N - 1; i >= 0; i--) {
        const R = bucket(segR(i)), v = i % 4 === 1 ? 1 : i % 2 === 0 ? 0 : 2;
        both('seg', i, R, v, 'cx', 'cy');
        if (i === 3 || i === 9) both('fin', i, Math.round(R * 0.9), 0, 'ox', 'oy', 0, -R * 0.3);
        const d = front - i;
        if (kind === '1to2' && d > -1 && d < 5) {   // a wave of cold light: the gems flare and burn out, horns push out of the plates
          const [px, py] = pts[i + 1], k = Math.max(0, 1 - Math.abs(d - 1.5) / 3), an = angAt(i), u = R * PX * SC;
          g.save(); g.globalCompositeOperation = 'lighter';
          const gr = g.createRadialGradient(px, py, 1, px, py, u * 2.2); gr.addColorStop(0, `rgba(150,170,255,${0.5 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px - u * 2.2, py - u * 2.2, u * 4.4, u * 4.4);
          g.globalAlpha = k; g.fillStyle = '#ffe070'; g.translate(px, py); g.rotate(an); g.fillRect(-3, -u * 0.75, 4, 4); g.fillRect(4, -u * 0.7, 3, 3); g.restore();
          if (v === 0 && R >= 18 && d > 0.5) { const grow = Math.min(1, (d - 0.5) / 3); g.save(); g.translate(px, py); g.rotate(an); g.fillStyle = '#020204'; g.beginPath(); g.moveTo(-3, -u * 0.8); g.lineTo(-u * 0.5 * grow - 2, -u * (0.8 + 1.1 * grow)); g.lineTo(4, -u * 0.8); g.fill(); g.fillStyle = '#c8c0d4'; g.beginPath(); g.moveTo(-2, -u * 0.8); g.lineTo(-u * 0.5 * grow - 1, -u * (0.8 + 1.0 * grow)); g.lineTo(3, -u * 0.8); g.fill(); g.restore(); }
        }
      }
      const R = bucket(segR(0) * 1.15), ha = A.sprite('head', S0, R, 1 + (Math.floor(f) % 2 ? 10 : 0)), hb = A.sprite('head', S1, R, 1 + (Math.floor(f) % 2 ? 10 : 0)), m = mixAt(0);
      drawRot(ha, pts[0][0], pts[0][1], angAt(0), ha.cx, ha.cy, 1, 1); if (m > 0) drawRot(hb, pts[0][0], pts[0][1], angAt(0), hb.cx, hb.cy, 1, m);
      blood = blood.filter((p) => (p.life -= 0.011 * dt) > 0); blood.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= Math.pow(0.97, dt); p.r += 0.45 * dt; g.globalAlpha = p.life * 0.7; g.fillStyle = '#1a0408'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); g.globalAlpha = p.life * 0.5; g.fillStyle = '#4a0c14'; g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.2, p.r * 0.6, 0, 6.283); g.fill(); g.globalAlpha = 1; });
      g.fillStyle = '#9aa4b8'; g.font = '15px ui-sans-serif,system-ui,sans-serif'; g.textBaseline = 'top';
      g.fillText(kind === '1to2' ? 'stage 1 → 2: a wave of cold light runs down it, the gems flare and burn out, horns push out' : 'stage 2 → 3', 16, 14);
    };

    // (3.28) McKay's second take on 2 -> 3: it swims in and stops; its belly bursts and a thick cloud of blood
    // swallows it. For about seven seconds it stays there: you see its dark shape thrashing, red-lit eyes and seams,
    // glimpses of skin tearing, and torn pieces of skin rain down out of the cloud to the floor. Then it swims out,
    // already in stage 3, bones bare, blood streaming off its open ribs as a trail.
    if (kind === '2to3') {
      const FLOOR = H - 26, T_IN = 12, T_BURST = 14, T_HIDE = 22, T_OUT = 106;   // old-frame times (10 per second); the change ends at 84, then it waits ~2 s in the cloud
      const headX = (f) => f < T_IN ? 560 + 300 * ease(clamp(f / T_IN)) : f < T_OUT ? 860 : 860 + 760 * Math.pow(clamp((f - T_OUT) / 30), 1.6);
      let puffs = [], trail = [], pieces = [], seed2 = 21; const rr = () => { seed2 = (seed2 * 16807) % 2147483647; return seed2 / 2147483647; };
      const stageMix = (i, f) => clamp((f - 40 - (i / N) * 34) / 10);          // it changes inside the cloud, head first
      window.frame = (f, dt) => {
        dt = dt || 1;
        g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#0c0a12'; g.fillRect(0, FLOOR, W, H - FLOOR); g.fillStyle = '#16121c'; for (let x = 0; x < W; x += 6) g.fillRect(x, FLOOR + ((x * 7) % 5), 4, 2);
        const hidden = f >= T_BURST && f < T_OUT + 6, thrash = clamp((f - T_BURST) / 6) * (1 - clamp((f - T_OUT + 4) / 8));
        const pts = [[headX(f), 200]]; let x = pts[0][0], y = pts[0][1];
        // (3.28) McKay: in the cloud it idles calmly: a slow, gentle sway, like it is resting while it changes
        for (let i = 0; i < N; i++) { const ang = Math.PI + Math.sin(i * 0.16 - f * (0.18 - thrash * 0.1)) * (0.3 - thrash * 0.12) + Math.sin(f * 0.06) * 0.03 * thrash; x += Math.cos(ang) * GAP; y += Math.sin(ang) * GAP; pts.push([x, y]); }
        const angAt = (i) => Math.atan2(pts[i][1] - pts[i + 1][1], pts[i][0] - pts[i + 1][0]);
        const BL = window.__bl || (window.__bl = document.createElement('canvas')); BL.width = W; BL.height = H; const bg = BL.getContext('2d'); bg.imageSmoothingEnabled = false;
        const drawRot = (img, x, y, ang, ax, ay, s, alpha) => { bg.save(); bg.globalAlpha = alpha; bg.translate(x, y); bg.rotate(ang); bg.scale(PX * SC * s, PX * SC * s); bg.drawImage(img, -ax, -ay); bg.restore(); };
        const belly = (i) => { const R = bucket(segR(i)), u = R * PX * SC * 1.06, an = angAt(i), [px, py] = pts[i + 1]; return [px - Math.sin(an) * u * 0.6, py + Math.cos(an) * u * 0.6, u]; };
        // the body: stage 2 crossfading to stage 3 while hidden
        const both = (kind_, i, R, v, ax, ay, oy) => { const m = stageMix(i, f), a = get(kind_, S0, R, v), b = get(kind_, S1, R, v), an = angAt(i);
          if (m < 1) drawRot(a, pts[i + 1][0], pts[i + 1][1], an, a[ax], a[ay] + (oy || 0), 1, 1);
          if (m > 0) drawRot(b, pts[i + 1][0], pts[i + 1][1], an, b[ax], b[ay] + (oy || 0), 1, m); };
        { const i = N - 1, R = bucket(segR(i) * 0.9); both('tail', i, R, 0, 'cx', 'cy'); }
        for (let i = N - 1; i >= 0; i--) { const R = bucket(segR(i)), v = i % 4 === 1 ? 1 : i % 2 === 0 ? 0 : 2; both('seg', i, R, v, 'cx', 'cy'); if (i === 3 || i === 9) both('fin', i, Math.round(R * 0.9), 0, 'ox', 'oy', -R * 0.3); }
        { const R = bucket(segR(0) * 1.15), m = stageMix(0, f), sw = Math.floor(f) % 2 ? 10 : 0, ha = A.sprite('head', S0, R, (hidden ? 4 : 1) + sw), hb = A.sprite('head', S1, R, (hidden ? 4 : 1) + sw);
          drawRot(ha, pts[0][0], pts[0][1], angAt(0), ha.cx, ha.cy, 1, 1); if (m > 0) drawRot(hb, pts[0][0], pts[0][1], angAt(0), hb.cx, hb.cy, 1, m); }
        g.drawImage(BL, 0, 0);
        // its shadow: the same shape in black, drawn over the cloud so it shows through as a dark thrashing form
        const SL = window.__sl || (window.__sl = document.createElement('canvas')); SL.width = W; SL.height = H; const sg = SL.getContext('2d'); sg.drawImage(BL, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#0a0204'; sg.fillRect(0, 0, W, H);
        // the burst: a split runs the length of the belly and blood gushes out of it
        if (f >= T_BURST - 2 && f < T_HIDE) { const k = clamp((f - T_BURST + 2) / 4); g.save(); g.strokeStyle = '#eaf6fa'; g.lineWidth = 2; g.beginPath(); for (let i = 1; i < 80 * k; i++) { const [bx, by] = belly(i); i > 1 ? g.lineTo(bx, by) : g.moveTo(bx, by); } g.stroke(); g.restore(); }
        if (f >= T_BURST && f < T_OUT - 10 && rr() < (f < T_HIDE + 4 ? 3 : 0.8) * dt) for (let k = 0; k < (f < T_HIDE + 4 ? 5 : 2); k++) { const i = Math.floor(rr() * 82), [bx, by, u] = belly(i), sp = f < T_HIDE + 4 ? 2.6 : 1; puffs.push({ x: bx + (rr() - 0.5) * u * 2, y: by - u * 0.5, vx: (rr() - 0.5) * 2.2 * sp, vy: (rr() - 0.5) * 2.4 * sp, r: u * 0.8, R: 80 + rr() * 90, life: 1, ph: rr() * 6.28, dk: rr() }); }
        // the shadow inside: red eyes and seams glowing through the cloud, skin tearing at its edges
        // (pieces of torn skin come out of the cloud and rain down to the floor, where they stay)
        if (f > 30 && f < T_OUT + 8 && rr() < 0.5 * dt) { const i = 2 + Math.floor(rr() * 80), [bx, by, u] = belly(i); pieces.push({ x: bx + (rr() - 0.5) * 40, y: by + 40 + rr() * 60, vx: (rr() - 0.5) * 0.8, vy: 1 + rr() * 0.6, rot: rr() * 6, vr: (rr() - 0.5) * 0.12, w: u * (1.4 + rr() * 1.8), h: u * (0.8 + rr() * 0.7), seed: Math.floor(rr() * 1e6), rest: false }); const P_ = pieces[pieces.length - 1]; P_.loot = pieces.filter((q) => q.loot).length < 4 && pieces.length % 6 === 3; if (P_.loot) { P_.w *= 1.4; P_.h *= 1.3; } }
        // clouds: the burst cloud stays where it was; once it swims out, fresh blood streams off its open ribs
        if (f >= T_OUT && rr() < 3 * dt) for (let k = 0; k < 3; k++) { const i = 4 + Math.floor(rr() * 40), [bx, by, u] = belly(i); trail.push({ x: bx, y: by - u * 0.3, vx: -0.4 - rr() * 0.6, vy: 0.1 + rr() * 0.25, r: u * 0.5, R: 28 + rr() * 26, life: 1 }); }
        const stepPuff = (p, grow, fade) => { p.x += (p.vx + Math.sin(f * 0.07 + (p.ph || 0)) * 0.25) * dt; p.y += (p.vy + Math.cos(f * 0.05 + (p.ph || 0)) * 0.18) * dt; p.vx *= Math.pow(0.94, dt); p.vy *= Math.pow(0.94, dt); p.r += (p.R - p.r) * grow * dt; p.life -= fade * dt; };
        // (3.28) McKay: the skin falls out BELOW the cloud while the cloud is still there, so the cloud keeps its
        // bottom well above the floor (LIM) and the pieces are seen dropping through the clear water under it
        const LIM = FLOOR - 190;
        puffs.forEach((p) => { if (f > T_OUT) p.vx += 0.05 * dt * (1 - Math.min(1, Math.abs(p.x - headX(f)) / 900)); stepPuff(p, 0.08, f > T_OUT ? 0.034 : 0); if (p.y + p.r * 0.75 > LIM) { p.y = LIM - p.r * 0.75; p.vy = Math.min(p.vy, 0); } }); trail.forEach((p) => stepPuff(p, 0.06, 0.01));
        puffs = puffs.filter((p) => p.life > 0); trail = trail.filter((p) => p.life > 0);
        // soft billows: each puff is a dark-red gradient that fades to nothing at its edge, darker in the middle, so they
        // pile into a thick shroud where they overlap and thin out into wisps at the edges
        const drawPuffs = (list, dens) => list.forEach((p) => { const a = Math.min(1, p.life) * dens, d = p.dk || 0.5, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          gr.addColorStop(0, `rgba(${22 + d * 26 | 0},4,8,${a})`); gr.addColorStop(0.45, `rgba(${40 + d * 30 | 0},6,12,${a * 0.75})`); gr.addColorStop(0.8, `rgba(60,10,16,${a * 0.28})`); gr.addColorStop(1, 'rgba(60,10,16,0)');
          g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); });
        drawPieces(); drawPuffs(trail, 0.55); drawPuffs(puffs, 0.42); g.globalAlpha = 1;
        if (thrash > 0) { g.globalAlpha = 0.48 * thrash; g.drawImage(SL, 0, 0); g.globalAlpha = 1; }
        if (hidden && f > T_HIDE - 4) {
          const k = clamp((f - T_HIDE + 4) / 6) * (1 - clamp((f - T_OUT) / 6)), [ex, ey] = pts[0], pulse = 0.6 + 0.4 * Math.sin(f * 0.9);
          g.save(); g.globalCompositeOperation = 'lighter';
                    for (let i = 6; i < 80; i += 7) { const [sx, sy] = pts[i + 1], a = k * (0.35 + 0.35 * Math.sin(f * 0.6 + i)); g.fillStyle = `rgba(255,${80 + (i % 3) * 30},50,${a})`; g.fillRect(sx - 2, sy - 2, 4, 4); }
          g.restore();
          // (3.28) no skin shows through the blood: the pieces only appear once they sink out below the cloud
        }
        // torn pieces: tumble down and settle on the floor (drawn behind the cloud, so they show once below it)
        function cloudBottom(x) { let b = -1e9; puffs.forEach((q) => { if (q.life > 0.25 && Math.abs(q.x - x) < q.r * 0.8) b = Math.max(b, q.y + q.r * 0.75); }); return b; }
        function drawPieces() { pieces.forEach((p) => {
          if (!p.rest) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy = Math.min(3.2, p.vy + 0.08 * dt); p.rot += p.vr * dt; if (p.y + p.h * 0.5 > FLOOR + 2) { p.y = FLOOR + 2 - p.h * 0.4; p.rest = true; p.rot = Math.round(p.rot / Math.PI) * Math.PI + (p.seed % 7 - 3) * 0.04; } }
          const vis = clamp((p.y - p.h - cloudBottom(p.x)) / 24); if (vis <= 0) return;
          g.save(); g.globalAlpha = vis;
          const r = rng2(p.seed), pts2 = []; for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, rad = k % 2 ? 0.55 + r() * 0.3 : 0.85 + r() * 0.35; pts2.push([Math.cos(a) * p.w * 0.5 * rad, Math.sin(a) * p.h * 0.5 * rad]); }
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
          g.fillStyle = '#020204'; g.beginPath(); pts2.forEach(([a, b], k) => (k ? g.lineTo(a * 1.12, b * 1.2) : g.moveTo(a * 1.12, b * 1.2))); g.fill();
          g.fillStyle = '#5a6082'; g.beginPath(); pts2.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.fill();
          g.fillStyle = '#c8a8b4'; g.beginPath(); pts2.forEach(([a, b], k) => (k ? g.lineTo(a * 0.9, Math.max(b, 0) * 0.9) : g.moveTo(a * 0.9, Math.max(b, 0) * 0.9))); g.fill();
          g.fillStyle = '#7a1a22'; g.fillRect(-p.w * 0.35, p.h * 0.25, p.w * 0.7, 2);
          g.restore();
          // the few big ones glow: Abyssal Shield Plates you can pick up
          if (p.loot && p.rest) { const k = vis * (0.55 + 0.45 * Math.sin(f * 0.5 + p.seed)); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.w * 0.9); gr.addColorStop(0, `rgba(150,170,255,${0.5 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(p.x - p.w, p.y - p.w, p.w * 2, p.w * 2); g.fillStyle = `rgba(220,230,255,${k})`; g.fillRect(p.x - 1 + Math.sin(f * 0.3 + p.seed) * p.w * 0.3, p.y - p.h * 0.6, 2, 2); }
          g.restore();
        }); }
        // (3.28) McKay: stage 3 has a glowing red eye: the same glow you see through the blood, and it stays once it swims out
        { const m3 = stageMix(0, f), an = angAt(0), ex = pts[0][0] + Math.cos(an) * 10 + Math.sin(an) * 6, ey = pts[0][1] + Math.sin(an) * 10 - Math.cos(an) * 6, pulse = 0.75 + 0.25 * Math.sin(f * 0.9);
          if (m3 > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const eg = g.createRadialGradient(ex, ey, 1, ex, ey, 22); eg.addColorStop(0, `rgba(255,70,40,${0.95 * m3 * pulse})`); eg.addColorStop(0.35, `rgba(220,30,20,${0.45 * m3 * pulse})`); eg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = eg; g.fillRect(ex - 22, ey - 22, 44, 44); g.fillStyle = `rgba(255,210,170,${m3})`; g.fillRect(ex - 2, ey - 1, 4, 2); g.restore(); } }
        g.fillStyle = '#9aa4b8'; g.font = '15px ui-sans-serif,system-ui,sans-serif'; g.textBaseline = 'top';
        g.fillText(f < T_BURST ? 'stage 2 → 3: it stops' : f < T_HIDE ? 'its belly bursts open' : f < 84 ? 'hidden in the blood: it rests while its skin tears away and rains down' : f < T_OUT ? 'stage 3 — it waits in the cloud' : 'it swims out in stage 3, bones bare, trailing blood', 16, 14);
      };
    }
  }, KIND);
  const SUB = 3, F = KIND === '2to3' ? 156 : 8 + Math.ceil(106 / 2.2) + 10;   // (3.28) three drawings per old frame
  fs.rmSync('fr_' + KIND, { recursive: true, force: true }); fs.mkdirSync('fr_' + KIND);
  const STILLS = process.env.STILLS ? process.env.STILLS.split(',').map(Number) : null;   // STILLS=20,40 saves just those old-frame numbers, for checking
  for (let n = 0; n < F * SUB; n++) { await p.evaluate(([f, dt]) => window.frame(f, dt), [n / SUB, 1 / SUB]); if (!STILLS) await p.locator('#xf').screenshot({ path: `fr_${KIND}/${String(n).padStart(4, '0')}.png` }); else if (STILLS.includes(n / SUB)) await p.locator('#xf').screenshot({ path: `still_${KIND}_${n / SUB}.png` }); }
  if (STILLS) continue;
  require('child_process').execSync(`ffmpeg -y -loglevel error -framerate 30 -i fr_${KIND}/%04d.png -vf "scale=iw*0.75:-1:flags=neighbor,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=none" -loop 0 leviathan-${KIND}.gif`);
  }
  await b.close(); console.log(errs.slice(0, 3).join('\n') || 'ok');
})();

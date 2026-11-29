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
    const W = 1200, H = 420, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.id = 'xf';
    Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999 }); document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const cache = {}, get = (kind, st, R, v) => { const k = kind + st + ':' + R + ':' + v; if (!cache[k]) { const T = A.THEMES[st]; cache[k] = kind === 'seg' ? L.paintSeg(T, R, v, st) : kind === 'tail' ? L.paintTail(T, R, st) : L.paintFin(T, R); } return cache[k]; };
    const N = 100, SC = 0.17, GAP = GAPW * SC, S0 = kind === '1to2' ? 1 : 2, S1 = S0 + 1;
    let blood = []; const GR2 = 1.06; let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v);
    // (3.28) McKay: make the shedding obvious. The belly skin comes away as six big sheets, one after another from
    // the head back: the belly splits along the sheet, the sheet peels down from its front end, hangs and swings from
    // its back end while dark blood pours out, then tears off and sinks to the floor, where it stays (the loot plates).
    const SH = kind === '2to3' ? [0, 1, 2, 3, 4, 5].map((k) => ({ a: 4 + k * 15, b: 16 + k * 15, s: 8 + k * 9, chunk: null })) : [];
    const FLOOR = H - 26, TEAR = 34;
    const sheetOf = (i) => { let best = SH[0], bd = 1e9; SH.forEach((S) => { const d = i < S.a ? S.a - i : i > S.b ? i - S.b : 0; if (d < bd) { bd = d; best = S; } }); return best; };
    window.frame = (f, dt) => {
      dt = dt || 1;
      g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
      if (kind === '2to3') { g.fillStyle = '#0c0a12'; g.fillRect(0, FLOOR, W, H - FLOOR); g.fillStyle = '#16121c'; for (let x = 0; x < W; x += 6) g.fillRect(x, FLOOR + ((x * 7) % 5), 4, 2); }
      const front = (f - 8) * 2.2;                              // where the change has reached, in lengths (head = 0)
      const pts = [[W - 110, 210]]; let x = pts[0][0], y = pts[0][1];
      for (let i = 0; i < N; i++) { const ang = Math.PI + Math.sin(i * 0.16 - f * 0.18) * 0.32; x += Math.cos(ang) * GAP; y += Math.sin(ang) * GAP; pts.push([x, y]); }
      const angAt = (i) => Math.atan2(pts[i][1] - pts[i + 1][1], pts[i][0] - pts[i + 1][0]);
      const drawRot = (img, x, y, ang, ax, ay, s, alpha) => { g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(ang); g.scale(PX * SC * s, PX * SC * s); g.drawImage(img, -ax, -ay); g.restore(); };
      const mixAt = (i) => kind === '2to3' ? clamp((f - sheetOf(i).s - 7) / 7) : Math.max(0, Math.min(1, (front - i) / 4));   // a soft edge six lengths long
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
      if (kind === '2to3') {
        const bellyPt = (i) => { const R = bucket(segR(i)), u = R * PX * SC * GR2, an = angAt(i), [px, py] = pts[i + 1]; return [px - Math.sin(an) * u * 0.6, py + Math.cos(an) * u * 0.6, u, an]; };
        const quadsOf = (chain) => { const q = []; for (let j = 0; j < chain.length - 1; j++) { const [x0, y0, T0] = chain[j], [x1, y1, T1] = chain[j + 1], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L; q.push([[x0, y0], [x1, y1], [x1 + nx * T1, y1 + ny * T1], [x0 + nx * T0, y0 + ny * T0]]); } return q; };
        const drawSheet = (quads, alpha) => {
          const path = (qq, k0, k1) => { g.beginPath(); qq.forEach((q) => { const a = [q[0][0] + (q[3][0] - q[0][0]) * k0, q[0][1] + (q[3][1] - q[0][1]) * k0], b = [q[1][0] + (q[2][0] - q[1][0]) * k0, q[1][1] + (q[2][1] - q[1][1]) * k0], c = [q[1][0] + (q[2][0] - q[1][0]) * k1, q[1][1] + (q[2][1] - q[1][1]) * k1], d = [q[0][0] + (q[3][0] - q[0][0]) * k1, q[0][1] + (q[3][1] - q[0][1]) * k1]; g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); }); };
          g.save(); g.globalAlpha = alpha;
          g.strokeStyle = '#020204'; g.lineWidth = 3; g.lineJoin = 'round'; path(quads, 0, 1); g.stroke();
          g.fillStyle = '#5a6082'; path(quads, 0, 0.45); g.fill();                 // its outside: the blue-violet scales
          g.fillStyle = '#8088ac'; path(quads, 0, 0.12); g.fill();                 // lit edge
          g.fillStyle = '#c8a8b4'; path(quads, 0.45, 0.82); g.fill();              // the raw pale underside
          g.fillStyle = '#7a1a22'; path(quads, 0.82, 1); g.fill();                 // flesh still clinging to it
          g.fillStyle = '#020204'; quads.forEach((q, j) => { if (j % 2) { g.beginPath(); g.moveTo(...q[0]); g.lineTo((q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2); g.lineTo((q[0][0] + q[1][0]) / 2 + 1, (q[0][1] + q[1][1]) / 2); g.fill(); } });   // scale seams
          const e = quads[quads.length - 1]; g.beginPath(); g.moveTo(...e[1]); g.lineTo(e[1][0] + 3, e[1][1] + 4); g.lineTo((e[1][0] + e[2][0]) / 2, (e[1][1] + e[2][1]) / 2); g.lineTo(e[2][0] + 2, e[2][1] + 3); g.lineTo(...e[2]); g.fill();   // torn front edge
          g.restore();
        };
        SH.forEach((S) => {
          const P = f - S.s; if (P < 0) return;
          const idx = []; for (let i = S.b; i >= S.a; i--) idx.push(i);             // hinge (tail end) first, free end (head end) last
          const base = idx.map(bellyPt);
          // the split: a dark cut running along the sheet, then a raw wound that stays
          g.save(); g.lineCap = 'round';
          const cut = clamp(P / 6); g.strokeStyle = P < 7 ? '#eaf6fa' : '#3a0a10'; g.lineWidth = P < 7 ? 2 : 4;
          { const on = base.filter((_, j) => P >= 7 || j / (base.length - 1) >= 1 - cut - 1e-6); g.beginPath(); on.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
          if (P >= 7) { g.strokeStyle = '#7a1a22'; g.lineWidth = 2; g.beginPath(); base.forEach(([x, y, u, an], j) => { const ox = -Math.sin(an) * 2, oy = Math.cos(an) * 2; j ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy); }); g.stroke(); }
          g.restore();
          // blood pours from the wound while the sheet hangs and for a while after
          if (P > 8 && P < TEAR + 22) { const n = rnd() < 1.4 * dt ? 1 : 0; for (let k = 0; k < n; k++) { const [x, y, u] = base[Math.floor(rnd() * base.length)]; blood.push({ x, y: y + 3, vx: -0.3 - rnd() * 0.5, vy: 0.25 + rnd() * 0.35, r: u * 0.35, life: 1 }); } }
          if (P < 6) return;
          if (P < TEAR) {
            // peeling: the sheet swings down about its back end, its front end first, then hangs and swings
            const peel = ease(clamp((P - 6) / 12)), sway = Math.sin(P * 0.32) * 0.2 * clamp((P - 14) / 6), B = peel * 1.35 + sway;
            const chain = [[base[0][0], base[0][1], base[0][2] * 1.25]]; let [x, y] = base[0];
            for (let j = 1; j < base.length; j++) { const dx = base[j][0] - base[j - 1][0], dy = base[j][1] - base[j - 1][1], L = Math.hypot(dx, dy), a0 = Math.atan2(dy, dx), a = a0 + B * (0.35 + 0.65 * j / base.length); x += Math.cos(a) * L; y += Math.sin(a) * L; chain.push([x, y, base[j][2] * (1.25 - 0.35 * j / base.length)]); }
            S.last = chain; drawSheet(quadsOf(chain), 1);
          } else {
            if (!S.chunk) { const c = S.last; const cx = c.reduce((t, p) => t + p[0], 0) / c.length, cy = c.reduce((t, p) => t + p[1], 0) / c.length; const ax = Math.atan2(c[c.length - 1][1] - c[0][1], c[c.length - 1][0] - c[0][0]), flat = (ax > Math.PI / 2 ? Math.PI : ax < -Math.PI / 2 ? -Math.PI : 0) - ax, d = FLOOR - 10 - cy, tl = (-0.4 + Math.sqrt(0.16 + 0.18 * Math.max(10, d))) / 0.09; S.chunk = { cx, cy, rel: c.map(([x, y, T]) => [x - cx, y - cy, T]), vx: -0.5 - rnd() * 0.5, flat, tl, land: null }; }
            const C = S.chunk; let tau = P - TEAR; if (C.land != null) tau = Math.min(tau, C.land);
            const place = (t) => { const r = C.flat * ease(clamp(t / C.tl)) + Math.sin(t * 0.2) * 0.06 * (1 - clamp(t / C.tl)), ox = C.cx + C.vx * t, oy = C.cy + 0.4 * t + 0.045 * t * t; return C.rel.map(([x, y, T]) => [ox + x * Math.cos(r) - y * Math.sin(r), oy + x * Math.sin(r) + y * Math.cos(r), T]); };
            let ch = place(tau); if (C.land == null && Math.max(...ch.map((p) => p[1])) > FLOOR + 4) { C.land = tau; }
            drawSheet(quadsOf(ch), 1);
          }
        });
      }
      const R = bucket(segR(0) * 1.15), ha = A.sprite('head', S0, R, 1 + (Math.floor(f) % 2 ? 10 : 0)), hb = A.sprite('head', S1, R, 1 + (Math.floor(f) % 2 ? 10 : 0)), m = mixAt(0);
      drawRot(ha, pts[0][0], pts[0][1], angAt(0), ha.cx, ha.cy, 1, 1); if (m > 0) drawRot(hb, pts[0][0], pts[0][1], angAt(0), hb.cx, hb.cy, 1, m);
      blood = blood.filter((p) => (p.life -= 0.011 * dt) > 0); blood.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= Math.pow(0.97, dt); p.r += 0.45 * dt; g.globalAlpha = p.life * 0.7; g.fillStyle = '#1a0408'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); g.globalAlpha = p.life * 0.5; g.fillStyle = '#4a0c14'; g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.2, p.r * 0.6, 0, 6.283); g.fill(); g.globalAlpha = 1; });
      g.fillStyle = '#9aa4b8'; g.font = '15px ui-sans-serif,system-ui,sans-serif'; g.textBaseline = 'top';
      g.fillText(kind === '1to2' ? 'stage 1 → 2: a wave of cold light runs down it, the gems flare and burn out, horns push out' : (f < 14 ? 'stage 2 → 3: its belly splits open' : f < 60 ? 'the skin peels down, hangs, and tears away in big sheets' : 'the sheets sink to the floor (Abyssal Shield Plates); the bones are bare'), 16, 14);
    };
  }, KIND);
  const SUB = 3, F = KIND === '2to3' ? 150 : 8 + Math.ceil(106 / 2.2) + 10;   // (3.28) three drawings per old frame
  fs.rmSync('fr_' + KIND, { recursive: true, force: true }); fs.mkdirSync('fr_' + KIND);
  const STILLS = process.env.STILLS ? process.env.STILLS.split(',').map(Number) : null;   // STILLS=20,40 saves just those old-frame numbers, for checking
  for (let n = 0; n < F * SUB; n++) { await p.evaluate(([f, dt]) => window.frame(f, dt), [n / SUB, 1 / SUB]); if (!STILLS) await p.locator('#xf').screenshot({ path: `fr_${KIND}/${String(n).padStart(4, '0')}.png` }); else if (STILLS.includes(n / SUB)) await p.locator('#xf').screenshot({ path: `still_${KIND}_${n / SUB}.png` }); }
  if (STILLS) continue;
  require('child_process').execSync(`ffmpeg -y -loglevel error -framerate 30 -i fr_${KIND}/%04d.png -vf "scale=iw*0.75:-1:flags=neighbor,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=none" -loop 0 leviathan-${KIND}.gif`);
  }
  await b.close(); console.log(errs.slice(0, 3).join('\n') || 'ok');
})();

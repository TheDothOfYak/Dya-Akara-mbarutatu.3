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
    let flakes = [], dropped = {}, blood = []; const GR2 = 1.06;
    window.frame = (f) => {
      g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
      const front = (f - 8) * 2.2;                              // where the change has reached, in lengths (head = 0)
      const pts = [[W - 110, 210]]; let x = pts[0][0], y = pts[0][1];
      for (let i = 0; i < N; i++) { const ang = Math.PI + Math.sin(i * 0.16 - f * 0.18) * 0.32; x += Math.cos(ang) * GAP; y += Math.sin(ang) * GAP; pts.push([x, y]); }
      const angAt = (i) => Math.atan2(pts[i][1] - pts[i + 1][1], pts[i][0] - pts[i + 1][0]);
      const drawRot = (img, x, y, ang, ax, ay, s, alpha) => { g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(ang); g.scale(PX * SC * s, PX * SC * s); g.drawImage(img, -ax, -ay); g.restore(); };
      const mixAt = (i) => kind === '2to3' ? Math.max(0, Math.min(1, (front - i - 2.4) / 1.6)) : Math.max(0, Math.min(1, (front - i) / 4));   // a soft edge six lengths long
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
        if (kind === '2to3' && d > -0.5 && d < 6) {   // the stomach splits open along the belly, then falls away and the bones show
          const [px, py] = pts[i + 1], an = angAt(i), u = R * PX * SC * GR2;
          g.save(); g.translate(px, py); g.rotate(an);
          if (d < 2) { const k = Math.min(1, (d + 0.5) / 1.2); g.fillStyle = '#3a0c10'; g.fillRect(-u * 0.9, u * 0.55, u * 1.8 * k, 3); g.fillStyle = '#eaf6fa'; g.fillRect(-u * 0.9, u * 0.6, u * 1.8 * k, 1.5); }   // the cut, opening tail-ward
          if (d > 0.8 && d < 2.8) {   // the belly skin peels away and hangs, curling down, pale on its underside
            const k = (d - 0.8) / 2, ang = k * 1.1, L = u * 1.9, T = u * 0.45;
            g.save(); g.translate(u * 0.9, u * 0.6); g.rotate(ang);
            g.fillStyle = '#020204'; g.fillRect(-L - 1, -1, L + 2, T + 2);
            g.fillStyle = '#5a6082'; g.fillRect(-L, 0, L, T); g.fillStyle = '#c8b8c8'; g.fillRect(-L, T * 0.55, L, T * 0.45);   // the raw pale underside
            g.fillStyle = '#5a1418'; g.fillRect(-L, 0, L, 2);
            for (let j = 1; j < 4; j++) { g.fillStyle = '#020204'; g.fillRect(-L + j * L / 4, 0, 1, T); }
            for (let j = 0; j < 5; j++) { g.fillStyle = '#020204'; g.fillRect(-L + j * L / 5, T - 1, L / 10, 3); }   // torn edge
            g.restore();
            g.fillStyle = '#3a0a10'; g.fillRect(-u * 0.9, u * 0.5, u * 1.8, 3);   // the raw wound it leaves
          }
          g.restore();
          if (d >= 2.8 && !dropped[i]) { dropped[i] = true; if (i % 4 === 0) flakes.push({ x: px, y: py + u * 0.7, vx: (Math.random() - 0.5) * 0.8, vy: 0.4, r: an, vr: (Math.random() - 0.5) * 0.05, w: u * 4.2, h: u * 1.1, life: 2.4, belly: true }); for (let k = 0; k < 3; k++) blood.push({ x: px + (Math.random() - 0.5) * u, y: py + u * 0.7, vx: (Math.random() - 0.5) * 0.6, vy: 0.3 + Math.random() * 0.4, r: u * 0.4, life: 1 }); for (let k = 0; k < 4; k++) flakes.push({ x: px + (Math.random() - 0.5) * u, y: py + u * 0.6, vx: (Math.random() - 0.5) * 1.5, vy: 0.6, r: Math.random() * 6, vr: 0.1, w: 4, h: 3, life: 1 }); }
        }
      }
      const R = bucket(segR(0) * 1.15), ha = A.sprite('head', S0, R, 1 + (f % 2 ? 10 : 0)), hb = A.sprite('head', S1, R, 1 + (f % 2 ? 10 : 0)), m = mixAt(0);
      drawRot(ha, pts[0][0], pts[0][1], angAt(0), ha.cx, ha.cy, 1, 1); if (m > 0) drawRot(hb, pts[0][0], pts[0][1], angAt(0), hb.cx, hb.cy, 1, m);
      blood = blood.filter((p) => (p.life -= 0.012) > 0); blood.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy *= 0.97; p.r += 0.5; g.globalAlpha = p.life * 0.45; g.fillStyle = '#1a0408'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); g.globalAlpha = p.life * 0.3; g.fillStyle = '#3a0a10'; g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.2, p.r * 0.6, 0, 6.283); g.fill(); g.globalAlpha = 1; });
      flakes = flakes.filter((p) => (p.life -= 0.02) > 0); flakes.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.r += p.vr || 0.2; g.save(); g.globalAlpha = Math.min(1, p.life); g.translate(p.x, p.y); g.rotate(p.r); const w = p.w || 6, h = p.h || 4; if (p.belly) { g.fillStyle = '#020204'; g.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2); g.fillStyle = '#5a6082'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#727aa0'; g.fillRect(-w / 2, -h / 2, w, 2); g.fillStyle = '#c8b8c8'; g.fillRect(-w / 2, h * 0.1, w, h * 0.4); g.fillStyle = '#5a1418'; g.fillRect(-w / 2, h / 2 - 2, w, 2); for (let k = 1; k < 6; k++) { g.fillStyle = '#020204'; g.fillRect(-w / 2 + k * w / 6, -h / 2, 1, h); } g.fillStyle = '#020204'; for (let k = 0; k < 8; k++) g.fillRect(-w / 2 + k * w / 8, h / 2 - 1, w / 16, 2); } else { g.fillStyle = '#343e5c'; g.fillRect(-w / 2, -h / 2, w, h); } g.restore(); });
      g.fillStyle = '#9aa4b8'; g.font = '15px ui-sans-serif,system-ui,sans-serif'; g.textBaseline = 'top';
      g.fillText(kind === '1to2' ? 'stage 1 → 2: a wave of cold light runs down it, the gems flare and burn out, horns push out' : 'stage 2 → 3: its stomach splits, the skin peels away and falls off, showing the bones', 16, 14);
    };
  }, KIND);
  const F = 8 + Math.ceil(106 / 2.2) + 10;
  fs.rmSync('fr_' + KIND, { recursive: true, force: true }); fs.mkdirSync('fr_' + KIND);
  for (let f = 0; f < F; f++) { await p.evaluate((f) => window.frame(f), f); await p.locator('#xf').screenshot({ path: `fr_${KIND}/${String(f).padStart(3, '0')}.png` }); }
  require('child_process').execSync(`ffmpeg -y -loglevel error -framerate 10 -i fr_${KIND}/%03d.png -vf "scale=iw*0.75:-1:flags=neighbor,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=none" -loop 0 leviathan-${KIND}.gif`);
  }
  await b.close(); console.log(errs.slice(0, 3).join('\n') || 'ok');
})();

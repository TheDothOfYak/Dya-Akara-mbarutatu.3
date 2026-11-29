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
  // (3.30) the stage 4 heartbeat: once every 20 seconds (shortened here), slow and huge: a long build as it glows
  // through the cracks, then one beat that throws a shockwave across the chamber and shakes the screen hard
  await p.evaluate(() => {
    const A = RW.v3levArt, PX = 5, NSEG = RW.v3lev.NSEG, GAPW = 66, L = window.LEVNEW, K = 3;
    const segR = (i) => (34 - 24 * Math.pow(i / NSEG, 1.3)) * K, bucket = (r) => Math.max(3, Math.round(r / PX / 2) * 2);
    const W = 1000, H = 560, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.id = 'hb'; Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999 }); document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; const cache = {};
    const seg = (R, v) => { const k = R + ':' + v; return cache[k] || (cache[k] = L.paintSeg(A.THEMES[4], R, v, 4)); };
    const N = 44, SC = 0.28, HC = 16; let rocks = [];
    window.frame = (n) => {
      // 0-44 build (slow glow), 45 the beat, 45-70 shockwave and shake, then calm
      const beat = n - 45, build = Math.min(1, n / 45), shake = beat >= 0 && beat < 14 ? Math.round((14 - beat) * 1.6) * (beat % 2 ? 1 : -1) : 0;
      g.fillStyle = '#07040a'; g.fillRect(0, 0, W, H);
      if (beat >= 0 && beat < 4) { g.fillStyle = `rgba(255,110,50,${0.35 - beat * 0.08})`; g.fillRect(0, 0, W, H); }
      g.save(); g.translate(shake, Math.round(shake * 0.6));
      const pts = [[860, 250]]; let x = 860, y = 250;
      for (let i = 0; i < N; i++) { const ang = Math.PI + Math.sin(i * 0.3 - n * 0.06) * 0.25; x += Math.cos(ang) * GAPW * SC; y += Math.sin(ang) * GAPW * SC; pts.push([x, y]); }
      let hx = 0, hy = 0;
      for (let i = N - 1; i >= 0; i--) { const R = bucket(segR(i)), v = i % 4 === 1 ? 1 : i % 2 === 0 ? 0 : 2, s = seg(R, v), a = Math.atan2(pts[i][1] - pts[i + 1][1], pts[i][0] - pts[i + 1][0]);
        const swell = i === HC && beat >= 0 && beat < 6 ? 1 + (6 - beat) * 0.03 : 1;
        g.save(); g.translate(pts[i + 1][0], pts[i + 1][1]); g.rotate(a); g.scale(PX * SC * swell, PX * SC * swell); g.drawImage(s, -s.cx, -s.cy); g.restore(); if (i === HC) { hx = pts[i + 1][0]; hy = pts[i + 1][1]; } }
      const hd = A.sprite('head', 4, bucket(segR(0) * 1.15), beat >= 0 && beat < 10 ? 5 : 1); g.save(); g.translate(pts[0][0], pts[0][1]); g.rotate(Math.atan2(pts[0][1] - pts[1][1], pts[0][0] - pts[1][0])); g.scale(PX * SC, PX * SC); g.drawImage(hd, -hd.cx, -hd.cy); g.restore();
      // the heart glowing through the cracks: very slow to build, then the beat
      g.save(); g.globalCompositeOperation = 'lighter';
      const k = beat >= 0 ? Math.max(0, 1 - beat / 10) : build * build * 0.7;
      const gr = g.createRadialGradient(hx, hy, 2, hx, hy, 40 + k * 50); gr.addColorStop(0, `rgba(255,210,140,${0.75 * k})`); gr.addColorStop(0.4, `rgba(255,80,30,${0.45 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(hx - 100, hy - 100, 200, 200);
      // the shockwave: a ring of fire tearing out across the whole chamber
      if (beat >= 0 && beat < 22) { const rr = beat * 46, al = 1 - beat / 22; g.strokeStyle = `rgba(255,140,60,${al})`; g.lineWidth = 10 * al + 2; g.beginPath(); g.arc(hx, hy, Math.max(1, rr), 0, 6.283); g.stroke(); g.strokeStyle = `rgba(255,230,180,${al})`; g.lineWidth = 3; g.beginPath(); g.arc(hx, hy, Math.max(1, rr - 6), 0, 6.283); g.stroke(); }
      g.restore();
      // rocks shaken from the roof on the beat
      if (beat === 1) for (let q = 0; q < 26; q++) rocks.push({ x: Math.random() * W, y: -10, vy: 2 + Math.random() * 3, s: 4 + Math.random() * 6 });
      rocks = rocks.filter((r) => (r.y += (r.vy += 0.35)) < H); rocks.forEach((r) => { g.fillStyle = '#3a2e2a'; g.fillRect(Math.round(r.x), Math.round(r.y), r.s, r.s); g.fillStyle = '#ff7a3a'; g.fillRect(Math.round(r.x), Math.round(r.y), 2, 2); });
      g.restore();
      g.fillStyle = '#9aa4b8'; g.font = '15px sans-serif'; g.fillText(beat < 0 ? 'stage 4: its heart builds very slowly (a beat every 20 s; shortened here)' : beat < 22 ? 'THE BEAT: a shockwave across the chamber, the screen shakes hard' : 'quiet again... 20 s until the next', 16, 24);
    };
  });
  fs.rmSync('fr_heart', { recursive: true, force: true }); fs.mkdirSync('fr_heart');
  for (let f = 0; f < 90; f++) { await p.evaluate((f) => window.frame(f), f); await p.locator('#hb').screenshot({ path: `fr_heart/${String(f).padStart(3, '0')}.png` }); }
  require('child_process').execSync(`ffmpeg -y -loglevel error -framerate 10 -i fr_heart/%03d.png -vf "split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none" -loop 0 leviathan-heartbeat.gif`);
  await b.close(); console.log(errs.slice(0, 3).join('\n') || 'ok');
})();

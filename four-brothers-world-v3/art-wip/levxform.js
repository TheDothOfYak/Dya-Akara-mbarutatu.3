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


  for (const MODE of ['full']) {
  await p.evaluate((mode) => { window.MODE = mode; const old = document.getElementById('xf'); if (old) old.remove();
    const A = RW.v3levArt, K = 3, PX = 5, NSEG = RW.v3lev.NSEG, GAPW = 66, L = window.LEVNEW;
    const segR = (i) => (34 - 24 * Math.pow(i / NSEG, 1.3)) * K, bucket = (r) => Math.max(3, Math.round(r / PX / 2) * 2);
    const W = 1000, H = 1000, CX = 500, CY = 500, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.id = 'xf';
    Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999 }); document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const cache = {};
    const get = (kind, st, R, v) => { const k = kind + st + ':' + R + ':' + v; if (!cache[k]) { const T = A.THEMES[st]; cache[k] = kind === 'seg' ? L.paintSeg(T, R, v, st) : kind === 'tail' ? L.paintTail(T, R, st) : L.paintFin(T, R); } return cache[k]; };
    const N = 100, SC = 0.2, GAP = GAPW * SC;
    // (3.28) McKay: it spirals tighter and tighter into one point in the middle, never over itself. The path is an
    // even spiral whose laps sit LAPGAP apart (wider than the body plus its spines), the head swims in along it and
    // slows as it winds in; at the end the head rests at the centre, coiled like a shell, and holds still.
    const LAPGAP = 100, RMAX = 485, RMIN = 58, path = [], lens = [0];
    for (let th = 0; ; th += 0.004) { const r = RMAX - LAPGAP * th / 6.283; if (r < RMIN) break; path.push([CX + Math.cos(th) * r, CY + Math.sin(th) * r]); if (path.length > 1) { const a = path[path.length - 2], b = path[path.length - 1]; lens.push(lens[lens.length - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } }
    const S_END = lens[lens.length - 1] - 4, S_START = Math.max(N * GAP + 40, S_END - 6400), FE = 96;
    const headS = (f) => { const k = Math.min(1, Math.max(0, f / FE)); return S_START + (S_END - S_START) * (1 - Math.pow(1 - k, 2.2)); };
    const at = (s) => { s = Math.max(0, Math.min(lens[lens.length - 1], s)); let lo = 0, hi = lens.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lens[m] < s) lo = m; else hi = m; } const t = (s - lens[lo]) / ((lens[hi] - lens[lo]) || 1); return [path[lo][0] + (path[hi][0] - path[lo][0]) * t, path[lo][1] + (path[hi][1] - path[lo][1]) * t]; };
    // the open rib cages in the middle of the body are where it starts
    const info = []; for (let i = 0; i < N; i++) { const R = bucket(segR(i)), v = i % 4 === 1 ? 1 : i % 2 === 0 ? 0 : 2; info.push({ R, v, ribs: ((R * 7 + v * 13) | 0) % 5 < 2 }); }
    const cores = info.map((q, i) => (q.ribs && i >= N * 0.3 && i <= N * 0.6 ? i : -1)).filter((i) => i >= 0);
    const MODE = window.MODE || 'full', ALL = MODE === 'simple'; const T0 = 24, RATE = ALL ? 999 : 0.55;   // frames before the first catches; lengths per frame it spreads
    // the heart, deep in the open rib cage at its core: it beats faster and faster, catches fire first, and is shut away as the plates close over it
    const HC = cores[Math.floor(cores.length / 2)];
    let beatPh = 0;
    const drawHeart = ([x, y], ang, q, f, m, dt) => {
      const u = q.R * PX * SC * 1.6, heat = Math.min(1, f / T0), show = 1 - Math.max(0, Math.min(1, (m - 0.45) / 0.45));
      if (show <= 0) return;
      beatPh += (0.25 + heat * 0.55) * dt; const beat = Math.pow(Math.max(0, Math.sin(beatPh)), 4), pulse = 1 + 0.16 * beat, ph = ((beatPh / 6.283) % 1 + 1) % 1;
      const mixc = (a, b, t) => { const p = [1, 3, 5].map((k) => parseInt(a.slice(k, k + 2), 16)), r = [1, 3, 5].map((k) => parseInt(b.slice(k, k + 2), 16)); return 'rgb(' + p.map((v, k) => Math.round(v + (r[k] - v) * t)).join(',') + ')'; };
      g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = show;
      const px = Math.max(1, Math.round(u / 9));
      const blob = (cx, cy, rx, ry, col) => { g.fillStyle = col; for (let yy = -ry; yy <= ry; yy += px) { const w = rx * Math.sqrt(Math.max(0, 1 - (yy / ry) * (yy / ry))); g.fillRect(Math.round((cx - w) / px) * px, Math.round((cy + yy) / px) * px, Math.max(px, Math.round(w * 2 / px) * px), px); } };
      g.fillStyle = mixc('#8a1a1e', '#d0401c', heat); g.fillRect(-u * 0.25, -u * 0.95, u * 0.18, u * 0.55); g.fillRect(u * 0.05, -u * 0.9, u * 0.16, u * 0.5);
      // (3.28) McKay: make the heart more obvious (same size, same place). A dark rim cuts it out of the glow behind it,
      // veins of fire run out from it and pulse, every beat flashes white-hot and throws a ring of light.
      g.strokeStyle = mixc('#5a1410', '#ff7a3a', heat); g.lineWidth = px; g.globalAlpha = show * (0.45 + 0.55 * beat);
      for (let k = 0; k < 5; k++) { const a0 = -2.6 + k * 1.3, L = u * (1.1 + 0.25 * (k % 2)); g.beginPath(); g.moveTo(Math.cos(a0) * u * 0.5, Math.sin(a0) * u * 0.4); g.lineTo(Math.cos(a0 + 0.25) * L * 0.7, Math.sin(a0 + 0.25) * L * 0.6); g.lineTo(Math.cos(a0 - 0.1) * L, Math.sin(a0 - 0.1) * L * 0.8); g.stroke(); }
      g.globalAlpha = show;
      blob(0, 0, u * 0.86 * pulse, u * 0.72 * pulse, '#050203');
      if (ph > 0.2 && ph < 0.75) { const k = (ph - 0.2) / 0.55; g.globalAlpha = show * (1 - k) * (0.4 + 0.6 * heat); g.strokeStyle = '#ffd090'; g.lineWidth = px * 1.5; g.beginPath(); g.ellipse(0, 0, u * (0.7 + k * 1.2), u * (0.6 + k * 1.0), 0, 0, 6.283); g.stroke(); g.globalAlpha = show; }
      blob(0, 0, u * 0.62 * pulse, u * 0.5 * pulse, mixc('#6a0e14', '#a82010', heat));
      blob(-u * 0.12, -u * 0.08, u * 0.42 * pulse, u * 0.32 * pulse, mixc('#c42a2a', '#ff6a24', heat));
      blob(-u * 0.2, -u * 0.16, u * 0.14, u * 0.1, mixc('#ff9a8a', '#fff0c0', heat));
      if (beat > 0.15) { g.globalAlpha = show * beat; blob(-u * 0.1, -u * 0.06, u * 0.3 * pulse, u * 0.22 * pulse, mixc('#ff8a5a', '#fff4d0', heat)); g.globalAlpha = show; }
      g.globalAlpha = show * (0.3 + heat * 0.7); g.fillStyle = '#ff8a4a';
      for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) g.fillRect(Math.round((-u * 0.4 + k * u * 0.3 + j * px) / px) * px, Math.round((-u * 0.1 + j * px * (k % 2 ? 1 : -1)) / px) * px, px, px);
      g.globalAlpha = show; g.fillStyle = '#5e574a';   // (3.28) the ribs in front are thinner and darker, so the heart shows between them
      for (let k = 0; k < 3; k++) g.fillRect(Math.round((-u * 0.6 + k * u * 0.6) / px) * px, -u * 0.8, px, u * 1.6);
      g.restore();
    };
    // (3.28) McKay: the fire reaches the head and the tail at the same moment. Each side of the core spreads at its own
    // pace so both ends catch SPAN frames after it starts.
    const SPAN = 70, c0 = Math.min(...cores), c1 = Math.max(...cores);
    info.forEach((q, i) => { q.t = ALL ? 80 : i < c0 ? T0 + (c0 - i) / c0 * SPAN : i > c1 ? T0 + (i - c1) / (N - 1 - c1) * SPAN : T0 + Math.min(...cores.map((c) => Math.abs(c - i))) * 0.8; });
    const headT = ALL ? 80 : T0 + SPAN;
    let embers = []; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    window.frame = (f, dt) => {
      dt = dt || 1;
      g.fillStyle = '#05040a'; g.fillRect(0, 0, W, H);
      const heat = Math.max(0, Math.min(1, (f - T0) / 50));
      if (heat) { const gr = g.createRadialGradient(CX, CY, 20, CX, CY, 520); gr.addColorStop(0, `rgba(150,40,20,${0.28 * heat})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      const sHead = headS(f);
      const pts = []; for (let i = 0; i <= N; i++) pts.push(at(sHead - i * GAP));
      const angAt = (i) => Math.atan2(pts[i][1] - pts[i + 1][1], pts[i][0] - pts[i + 1][0]);
      const drawRot = (img, x, y, ang, ax, ay, flip, s) => { g.save(); g.translate(x, y); g.rotate(ang); if (flip) g.scale(1, -1); g.scale(PX * SC * s, PX * SC * s); g.drawImage(img, -ax, -ay); g.restore(); };
      { const i = N - 1, a = angAt(i), R = bucket(segR(i) * 0.9), st = f >= info[i].t ? 4 : 3, t = get('tail', st, R, 0); drawRot(t, pts[i + 1][0], pts[i + 1][1], a, t.cx, t.cy, false, 1); }
      const glows = []; let heartAt = null;
      for (let i = N - 1; i >= 0; i--) {
        const q = info[i], a = angAt(i), flip = false, d = f - q.t, m = Math.max(0, Math.min(1, (d + 6) / 12)), burst = Math.max(0, 1 - Math.abs(d) / 6), st = m >= 0.5 ? 4 : 3;
        // a slow crossfade, twelve frames per length, with a gentle swell as the fire passes
        const s3 = get('seg', 3, q.R, q.v), s4 = get('seg', 4, q.R, q.v), sw = 1 + burst * 0.1;
        if (m < 1) drawRot(s3, pts[i + 1][0], pts[i + 1][1], a, s3.cx, s3.cy, flip, sw);
        if (m > 0) { g.globalAlpha = m; drawRot(s4, pts[i + 1][0], pts[i + 1][1], a, s4.cx, s4.cy, flip, sw); g.globalAlpha = 1; }
        if (i === HC) heartAt = [pts[i + 1], a, q, f, m];
        if (i === 3 || i === 9) { const f2 = get('fin', st, Math.round(q.R * 0.9), 0); drawRot(f2, pts[i + 1][0], pts[i + 1][1], a, f2.ox, f2.oy - q.R * 0.3, flip, 1); }
        // the fire wakes inside the open rib cages first, growing before it spreads
        if (q.ribs && cores.includes(i) && i !== HC && f > 2 && d < 0) glows.push([pts[i + 1], Math.min(1, (f - 2) / (T0 - 2)), 30]);
        if (burst > 0.4) { glows.push([pts[i + 1], burst * 0.6, 30]); if (rnd() < 0.35 * dt) embers.push({ x: pts[i + 1][0], y: pts[i + 1][1], vx: (rnd() - 0.5) * 5, vy: -1 - rnd() * 4, life: 1, c: rnd() < 0.5 ? '#ff6a3a' : '#ffc070' }); }
      }
      const pose = f < headT - 8 ? 1 : f < headT ? Math.min(5, 1 + (f - headT + 8) / 2 | 0) : f < headT + 14 ? 5 : 2;
      const hs = f >= headT ? 4 : 3, R = bucket(segR(0) * 1.15), hd = A.sprite('head', hs, R, pose + (Math.floor(f) % 2 ? 10 : 0));
      drawRot(hd, pts[0][0], pts[0][1], angAt(0), hd.cx, hd.cy, false, 1);
      // one cheap pass of light: a few soft glows, added
      g.save(); g.globalCompositeOperation = 'lighter';
      if (MODE !== 'light') glows.forEach(([[x, y], k, r]) => { const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, `rgba(255,200,120,${0.85 * k})`); gr.addColorStop(0.5, `rgba(255,80,30,${0.4 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); });
      g.restore();
      if (heartAt) drawHeart(...heartAt, dt);   // drawn over the glow so it reads clearly
      embers = embers.filter((e) => (e.life -= 0.05 * dt) > 0).slice(MODE === 'full' ? -80 : -20); if (ALL && Math.abs(f - 80) < 1e-6) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,120,60,0.35)'; g.fillRect(0, 0, W, H); g.restore(); }
      embers.forEach((e) => { e.x += e.vx * dt; e.y += e.vy * dt; g.globalAlpha = Math.min(1, e.life * 1.5); g.fillStyle = e.c; g.fillRect(Math.round(e.x / 2) * 2, Math.round(e.y / 2) * 2, 2, 2); });
      g.globalAlpha = 1;
      if (heartAt && heartAt[4] < 0.95) { const [[hx, hy]] = heartAt, Z = 4, S = 46; g.fillStyle = '#05040a'; g.fillRect(W - S * Z - 22, H - S * Z - 22, S * Z + 12, S * Z + 12); g.drawImage(cv, hx - S / 2, hy - S / 2, S, S, W - S * Z - 16, H - S * Z - 16, S * Z, S * Z); g.strokeStyle = '#5a4a40'; g.lineWidth = 2; g.strokeRect(W - S * Z - 16, H - S * Z - 16, S * Z, S * Z); g.fillStyle = '#9aa4b8'; g.font = '13px ui-sans-serif,system-ui,sans-serif'; g.textBaseline = 'top'; g.fillText('its heart, close up', W - S * Z - 16, H - S * Z - 38); }
      g.fillStyle = '#9aa4b8'; g.font = '15px ui-sans-serif,system-ui,sans-serif'; g.textBaseline = 'top';
      g.fillText(f < T0 ? 'fire wakes inside the open rib cages' : f < headT + 6 ? 'it spreads out slowly while it spirals around itself' : 'stage 4 — enraged', 16, 14);
    };
    window.lastT = Math.max(...info.map((q) => q.t));
  }, MODE);
  const F = Math.ceil(await p.evaluate(() => window.lastT)) + 16;
  fs.rmSync('fr_xform_' + MODE, { recursive: true, force: true }); fs.mkdirSync('fr_xform_' + MODE);
  const SUB = 3, STILLS = process.env.STILLS ? process.env.STILLS.split(',').map(Number) : null;   // (3.28) three drawings per old frame
  for (let n = 0; n < F * SUB; n++) { await p.evaluate(([f, dt]) => window.frame(f, dt), [n / SUB, 1 / SUB]); if (!STILLS) await p.locator('#xf').screenshot({ path: `fr_xform_${MODE}/${String(n).padStart(4, '0')}.png` }); else if (STILLS.includes(n / SUB)) await p.locator('#xf').screenshot({ path: `still_xform_${n / SUB}.png` }); }
  if (STILLS) continue;
  require('child_process').execSync(`ffmpeg -y -loglevel error -framerate 30 -i fr_xform_${MODE}/%04d.png -vf "scale=iw*0.6:-1:flags=neighbor,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=none" -loop 0 leviathan-transform-${MODE}.gif`);
  }
  await b.close(); console.log(errs.slice(0, 3).join('\n') || 'ok');
})();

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
  await p.evaluate(() => {
    const A = RW.v3levArt, K = 3, PX = 5, NSEG = RW.v3lev.NSEG, GAPW = 66;
    const segR = (i) => (34 - 24 * Math.pow(i / NSEG, 1.3)) * K, bucket = (r) => Math.max(3, Math.round(r / PX / 2) * 2);
    const cv = document.createElement('canvas'); cv.width = 2000; cv.height = 1300; cv.id = 'levsheet';
    Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999 }); document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = '#05040a'; g.fillRect(0, 0, 2000, 1300);
    const txt = (s, x, y, sz, col, w) => { g.fillStyle = col; g.font = (w || '') + ' ' + sz + 'px ui-sans-serif,system-ui,sans-serif'; g.textBaseline = 'top'; g.fillText(s, x, y); };
    const OLD = { paintSeg: A.paintSeg, paintTail: A.paintTail, paintFin: A.paintFin };
    function serp(stage, paint, ox, oy, sc, nShow, wave, amp) {
      const T = A.THEMES[stage], cache = {};
      const get = (kind, R, v) => { const k = kind + R + ':' + v; if (!cache[k]) cache[k] = kind === 'seg' ? paint.paintSeg(T, R, v, stage) : kind === 'tail' ? paint.paintTail(T, R, stage) : paint.paintFin(T, R); return cache[k]; };
      const pts = [[ox, oy]]; let x = ox, y = oy;
      for (let i = 0; i < nShow; i++) { const ang = Math.PI + Math.sin(i * wave) * amp; x += Math.cos(ang) * GAPW * sc; y += Math.sin(ang) * GAPW * sc; pts.push([x, y]); }
      const drawRot = (img, x, y, ang, ax, ay, flip) => { g.save(); g.translate(x, y); g.rotate(ang); if (flip) g.scale(1, -1); g.scale(PX * sc, PX * sc); g.drawImage(img, -ax, -ay); g.restore(); };
      const angAt = (i) => Math.atan2(pts[i][1] - pts[i + 1][1], pts[i][0] - pts[i + 1][0]);
      if (nShow >= NSEG) { const i = nShow - 1, a = angAt(i), R = bucket(segR(i) * 0.9), t = get('tail', R, 0); drawRot(t, pts[i + 1][0], pts[i + 1][1], a, t.cx, t.cy, Math.cos(a) < 0); }
      for (let i = nShow - 1; i >= 0; i--) {
        const a = angAt(i), R = bucket(segR(i)), v = i % 4 === 1 ? 1 : i % 2 === 0 ? 0 : 2, s = get('seg', R, v), flip = Math.cos(a) < 0;
        drawRot(s, pts[i + 1][0], pts[i + 1][1], a, s.cx, s.cy, flip);
        if (i === 3 || i === 9) { const f = get('fin', Math.round(R * 0.9), 0); drawRot(f, pts[i + 1][0], pts[i + 1][1], a, f.ox, f.oy - R * 0.3, flip); }
      }
      const R = bucket(segR(0) * 1.15), s = A.sprite('head', stage, R, 2); drawRot(s, pts[0][0], pts[0][1], angAt(0) * 0.3, s.cx, s.cy, false);
    }
    txt('The Leviathan — new body, pass 3 (same head)', 30, 20, 30, '#f0ead8', '600');
    txt('The front eight lengths in each stage. It grows every stage: low crest -> tall sail -> torn spiked sail -> burning sail. Great horns from stage 3. Seams and belly glow brighter each stage.', 30, 60, 16, '#9aa4b8');
    txt('stage 1 — low crest, no horns, dark seams', 30, 96, 16, '#d8a24a'); serp(1, window.LEVNEW, 880, 360, 0.5, 8, 0.6, 0.25);
    txt('stage 2 — softer blue-violet, small horns, faint seams', 1010, 96, 16, '#d8a24a'); serp(2, window.LEVNEW, 1760, 360, 0.5, 8, 0.6, 0.25);
    txt('stage 3 — half torn to the ribs, great horns, bright seams', 30, 520, 16, '#d8a24a'); serp(3, window.LEVNEW, 880, 790, 0.5, 8, 0.6, 0.25);
    txt('stage 4 — molten cracks, erupting spikes, burning sail, extra eyes', 1010, 520, 16, '#d8a24a'); serp(4, window.LEVNEW, 1760, 790, 0.5, 8, 0.6, 0.25);
    txt('tail fan, stages 1-4', 30, 960, 16, '#d8a24a');
    [1, 2, 3, 4].forEach((st, i) => { const T = A.THEMES[st], R = bucket(segR(99) * 0.9), t = window.LEVNEW.paintTail(T, R, st); g.drawImage(t, 20 + i * 170, 985, t.width * 5 * 0.62, t.height * 5 * 0.62); });
    txt('front fin', 740, 960, 16, '#d8a24a'); { const f = window.LEVNEW.paintFin(A.THEMES[1], bucket(segR(3) * 0.9)); g.drawImage(f, 740, 990, f.width * 5 * 0.62, f.height * 5 * 0.62); }
    txt('the whole of it, stage 1', 1000, 960, 16, '#d8a24a'); serp(1, window.LEVNEW, 1960, 1130, 0.1, 100, 0.12, 0.55);
    g.fillStyle = '#6b7384'; g.fillRect(1940, 440, 12 * 0.5, 28 * 0.5); txt('you', 1928, 460, 13, '#8fa0b8');
  });
  await p.locator('#levsheet').screenshot({ path: 'leviathan-body.png' });
  await b.close(); console.log(errs.slice(0, 3).join('\n') || 'ok');
})();

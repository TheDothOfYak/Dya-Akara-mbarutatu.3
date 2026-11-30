// © 2026 Isaac Flake. All Rights Reserved.
// Headless game tests: t1 (bridges + chambers), prof (CPU profile), gid (per-frame readbacks), calls (draw calls per frame), shotg (screenshot).
// opens the V3 game headless with the repo served from disk; exports open()
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), ROOT = '/home/claude/dya-akara-mbarutatu.3';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
module.exports.open = async (vp, opts) => {
  const b = await chromium.launch(); const vpp = vp || { width: 1100, height: 680 };
  const p = opts && opts.video ? await (await b.newContext({ viewport: vpp, recordVideo: { dir: opts.video, size: vpp } })).newPage() : await b.newPage({ viewport: vpp });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e.stack || e)));
  await p.route('http://game.local/**', (r) => { const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  for (const pat of ['**fonts.googleapis**', '**fonts.gstatic**', '**peerjs**', '**supabase**', '**/js/config.js', '**account.js', '**broadcast.js']) await p.route(pat, (r) => r.abort());
  await p.addInitScript(() => { window.__v3direct = true; window.__v3rings = true; });
  await p.goto('http://game.local/four-brothers-world-v3/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.RW && RW.game && RW.ent, null, { timeout: 60000 });
  return { b, p, errs };
};

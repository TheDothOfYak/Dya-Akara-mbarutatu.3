// © 2026 Isaac Flake. All Rights Reserved.
// the snout tip of a boss picture: the rightmost solid pixels, relative to the picture's centre (for lining attacks up with mouths)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  await p.evaluate((s) => { new Function(s)(); }, fs.readFileSync(path.join(__dirname, '..', '..', 'v3s46.js'), 'utf8'));
  console.log(await p.evaluate(() => { const out = {}; const jobs = { sj_open: () => window.BOSSART.scaldjaw(3, { open: 1 }), sj: () => window.BOSSART.scaldjaw(3, {}), sj_lunge: () => window.BOSSART.scaldjaw(3, { open: 1, lunge: 1 }), gm: () => window.BOSSART.grindmaw(3, {}) };
    for (const k in jobs) { const c = jobs[k](), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let mx = -1, ys = []; for (let x = c.width - 1; x >= 0 && mx < 0; x--) for (let y = 0; y < c.height; y++) if (d[(y * c.width + x) * 4 + 3] > 0) { mx = x; } for (let y = 0; y < c.height; y++) for (let x = mx - 8; x <= mx; x++) if (d[(y * c.width + x) * 4 + 3] > 0) { ys.push(y); break; }
      out[k] = { size: c.width + 'x' + c.height, snoutX: mx - c.width / 2, yTop: Math.min(...ys) - c.height / 2, yBot: Math.max(...ys) - c.height / 2 }; } return JSON.stringify(out); }));
  await b.close();
})();

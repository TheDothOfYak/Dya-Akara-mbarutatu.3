// © 2026 Isaac Flake. All Rights Reserved.
// Grindmaw before (git HEAD v3s46) and after (working v3s46): the mill squeezed to half width. Normal and open, 4x.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const oldSrc = execSync('git show HEAD:four-brothers-world-v3/v3s46.js', { cwd: path.join(__dirname, '..', '..', '..') }).toString(), newSrc = fs.readFileSync(path.join(__dirname, '..', '..', 'v3s46.js'), 'utf8');
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  const shot = async (src) => { await p.evaluate((s) => { window.BOSSART = null; new Function(s)(); }, src); return p.evaluate(() => [0, 1].map((op) => window.BOSSART.grindmaw(2, { open: op }).toDataURL())); };
  const a = await shot(oldSrc), n = await shot(newSrc);
  const url = await p.evaluate(async ([a, n]) => { const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; }); const A = await Promise.all(a.map(load)), N = await Promise.all(n.map(load)); const S = 4, w = A[0].width * S, h = A[0].height * S, c = document.createElement('canvas'); c.width = w * 2 + 60; c.height = h * 2 + 80; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#16324f'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '20px monospace';
    [[A, 'before'], [N, 'after: mill turned (half width)']].forEach(([L, t], col) => { g.fillText(t, 20 + col * (w + 20), 24); L.forEach((im, row) => g.drawImage(im, 20 + col * (w + 20), 40 + row * (h + 20), w, h)); }); return c.toDataURL(); }, [a, n]);
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();

// © 2026 Isaac Flake. All Rights Reserved.
// preview of art-wip/denart.js: the den big, and at game size beside a lair-water background
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent('<html><body style="margin:0;background:#0b1a26"></body></html>');
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '..', 'denart.js'), 'utf8') });
  const url = await p.evaluate(() => { const a = denArt(7), S = 5, W = a.width * S + 40 + a.width * 2 + 60, H = a.height * S + 40, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = '#16324f'; g.fillRect(0, 0, W, H); g.drawImage(a, 20, 20, a.width * S, a.height * S);
    g.fillStyle = '#1a2026'; g.fillRect(a.width * S + 60 + a.width * 2 - 20, 0, 80, H); g.drawImage(a, a.width * S + 60, 60, a.width * 2, a.height * 2); return c.toDataURL(); });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();

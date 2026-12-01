// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw sleeping coiled (from the approved art): the body as it is, the neck turned about its joint so the head curls round
// and rests on its back. Three bends to choose from.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  await p.evaluate((s) => { new Function(s)(); }, fs.readFileSync(path.join(__dirname, '..', '..', 'v3s46.js'), 'utf8'));
  const url = await p.evaluate(() => {
    function coiled(ang) { const a = window.BOSSART.scaldjaw(0, {}), w = a.width, h = a.height, NX = Math.round(w * 0.55), NY = Math.round(h * 0.42);
      const c = document.createElement('canvas'); c.width = w + 40; c.height = h + 60; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      g.save(); g.translate(20, 50); g.save(); g.beginPath(); g.rect(0, 0, NX + 2, h); g.clip(); g.drawImage(a, 0, 0); g.restore();
      g.save(); g.translate(NX, NY); g.rotate(-ang); if (ang > 1.6) g.scale(1, -1); g.beginPath(); g.rect(-2, -h, w, h * 2); g.clip(); g.drawImage(a, -NX, -NY); g.restore(); g.restore(); return c; }   // the curled head mirrored so it lies the right way up
    const S = 2, L = [[1.9, 'A: neck bent up and back'], [2.5, 'B: head resting on its back'], [3.0, 'C: curled right round']], im = L.map(([a]) => coiled(a)), w = im[0].width, h = im[0].height;
    const c = document.createElement('canvas'); c.width = (w * S + 20) * 3 + 20; c.height = h * S + 60; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#2a1a14'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '18px monospace';
    im.forEach((x, i) => { g.fillText(L[i][1], 20 + i * (w * S + 20), 24); g.drawImage(x, 20 + i * (w * S + 20), 40, w * S, h * S); }); return c.toDataURL(); });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();

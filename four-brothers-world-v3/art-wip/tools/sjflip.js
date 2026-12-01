// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw "flipped onto its side" options from the approved art: A rolled back (belly toward you, head up), B rolled forward (head down)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  await p.evaluate((s) => { new Function(s)(); }, fs.readFileSync(path.join(__dirname, '..', '..', 'v3s46.js'), 'utf8'));
  const url = await p.evaluate(() => { const a = window.BOSSART.scaldjaw(2, {}), S = 2, w = a.width, h = a.height, c = document.createElement('canvas'); c.width = (w * 2 + h * 2) * S + 160; c.height = Math.max(h, w) * S + 70; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#2a1a14'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '18px monospace';
    g.fillText('now', 20, 24); g.drawImage(a, 20, 40, w * S, h * S);
    const side = (x0, ang, label) => { g.fillText(label, x0, 24); g.save(); g.translate(x0 + h * S / 2, 40 + w * S / 2); g.rotate(ang); g.drawImage(a, -w * S / 2, -h * S / 2, w * S, h * S); g.restore(); };
    side(w * S + 60, -Math.PI / 2, 'A: on its side, head up'); side(w * S + h * S + 90, Math.PI / 2, 'B: on its side, head down'); { const x0 = w * S + h * S * 2 + 130; g.fillText('C: rolled belly-up, flippers up', x0, 24); g.save(); g.translate(x0, 40 + h * S); g.scale(1, -1); g.drawImage(a, 0, 0, w * S, h * S); g.restore(); } return c.toDataURL(); });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();

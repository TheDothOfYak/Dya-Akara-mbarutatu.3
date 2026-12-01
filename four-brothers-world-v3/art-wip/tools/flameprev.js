// © 2026 Isaac Flake. All Rights Reserved.
// the pixel flame frames from v3s51 (flameFrames, cut from the file), 6x size, on a dark background
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'v3s51.js'), 'utf8'), i = src.indexOf('  const FLAME = [];'), j = src.indexOf('  const flick = (t, i) =>');
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  const url = await p.evaluate((code) => { const FF = new Function(code + '\nreturn flameFrames();')(), S = 6, c = document.createElement('canvas'); c.width = FF.length * (16 * S + 12) + 12; c.height = 34 * S + 24; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#140a08'; g.fillRect(0, 0, c.width, c.height); FF.forEach((f, k) => g.drawImage(f, 12 + k * (16 * S + 12), 12, 16 * S, 34 * S)); return c.toDataURL(); }, src.slice(i, j));
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();

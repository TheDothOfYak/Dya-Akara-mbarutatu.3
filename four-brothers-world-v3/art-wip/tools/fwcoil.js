// © 2026 Isaac Flake. All Rights Reserved.
// Frondwraith whip tail + coil/uncoil preview: a sheet (coiled, 1/3, 2/3, uncoiled) and GIF frames of the 1 s switch
const { open } = require('./game.js'); const fs = require('fs');
const OUT = '/tmp/claude-0/-home-claude/487f649d-d32a-5588-97a6-6ab03d9347da/scratchpad/fwcoil/';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { b, p, errs } = await open({ width: 1400, height: 900 });
  const shot = async (fn, arg, file) => { const url = await p.evaluate(fn, arg); fs.writeFileSync(OUT + file, Buffer.from(url.split(',')[1], 'base64')); };
  await shot(() => { const BA = window.BOSSART, us = [0, 0.33, 0.67, 1], W = 4 * 470, c = document.createElement('canvas'); c.width = W; c.height = 420; const g = c.getContext('2d'); g.fillStyle = '#0b1a14'; g.fillRect(0, 0, W, 420); g.imageSmoothingEnabled = false; g.font = '20px monospace'; g.fillStyle = '#cfe'; 
    us.forEach((u, i) => { const im = BA.frondwraith(0, { unwind: u, moving: u }); const s = 2; g.drawImage(im, i * 470 + 235 - im.width * s / 2, 200 - im.height * s / 2, im.width * s, im.height * s); g.fillText(['coiled', '1/3', '2/3', 'uncoiled'][i], i * 470 + 20, 400); });
    return c.toDataURL(); }, null, 'sheet.png');
  for (let k = 0; k <= 20; k++) await shot((k) => { const BA = window.BOSSART, u = k <= 10 ? k / 10 : (20 - k) / 10, c = document.createElement('canvas'); c.width = 520; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#0b1a14'; g.fillRect(0, 0, 520, 400); g.imageSmoothingEnabled = false; const im = BA.frondwraith(k & 3, { unwind: u, moving: u, phase: k * 0.3 }); const s = 2.2; g.drawImage(im, 260 - im.width * s / 2, 200 - im.height * s / 2, im.width * s, im.height * s); return c.toDataURL(); }, k, 'f' + String(k).padStart(2, '0') + '.png');
  console.log(errs.slice(0, 3).join('\n') || 'no errors'); await b.close();
})();

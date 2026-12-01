// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw belly-up, more natural: rolled onto its back, the neck and head curling up (not hanging), lit from above again,
// flippers in the air (4 flail frames). Made from the approved art: BOSSART.scaldjaw frames, flipped and bent at the neck.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  await p.evaluate((s) => { new Function(s)(); }, fs.readFileSync(path.join(__dirname, '..', '..', 'v3s46.js'), 'utf8'));
  const url = await p.evaluate(() => {
    function bellyUp(f) {
      const a = window.BOSSART.scaldjaw(f, { push: (f % 4) / 3 }), w = a.width, h = a.height, NX = Math.round(w * 0.52);   // the neck joint, a little past the middle
      const c = document.createElement('canvas'); c.width = w + 40; c.height = h + 70; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      // rolled over: the body flipped top to bottom, lying a little tilted on its back
      g.save(); g.translate(20, 40 + h); g.scale(1, -1);
      g.save(); g.beginPath(); g.rect(0, 0, NX, h); g.clip(); g.drawImage(a, 0, 0); g.restore();
      // the neck and head curl up off the floor instead of hanging: the front part turned about the neck joint
      g.save(); g.translate(NX, h * 0.5); g.rotate(0.5); g.beginPath(); g.rect(0, -h, w, h * 2); g.clip(); g.drawImage(a, -NX, -h * 0.5); g.restore();
      g.restore();
      // lit from above again: lighten the top edge, shade the underside
      g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(255,220,190,0.16)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over';
      return c;
    }
    const S = 2, fr = [0, 3, 6, 9].map(bellyUp), w = fr[0].width, h = fr[0].height, c = document.createElement('canvas'); c.width = (w * S + 20) * 2 + 20; c.height = (h * S + 20) * 2 + 40; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#2a1a14'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '18px monospace'; g.fillText('belly-up, 4 flail frames', 20, 24);
    fr.forEach((im, i) => g.drawImage(im, 20 + (i % 2) * (w * S + 20), 40 + Math.floor(i / 2) * (h * S + 20), w * S, h * S)); return c.toDataURL(); });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();

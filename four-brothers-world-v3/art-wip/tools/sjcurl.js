// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw sleeping curled up like a dog, from the approved art: the picture is sliced into 1-pixel strips along its spine and
// the strips are laid along a curl (tail round the front, neck curled back over, head resting on the tail). Three curl amounts.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  await p.evaluate((s) => { new Function(s)(); }, fs.readFileSync(path.join(__dirname, '..', '..', 'v3s46.js'), 'utf8'));
  const url = await p.evaluate(() => {
    const K = 1.25, a = window.BOSSART.scaldjaw(3, {}), W = a.width, H = a.height;
    // the spine in the picture: y = (66 - lift) * 1.25, the neck rising into the head (as in the painter)
    const lift = (x) => { const NECK = 92, HEAD = 134, u = Math.max(0, Math.min(1, (x - (NECK - 6)) / (HEAD - (NECK - 6)))); return 28 * u * u * (3 - 2 * u); };
    const spineY = (X) => (66 - lift(X / K)) * K, spineLen = (() => { let L = 0, py = spineY(0); for (let X = 1; X < W; X++) { const y = spineY(X); L += Math.hypot(1, y - py); py = y; } return L; })();
    // lying down: the curl is a low oval on the floor (FL = how flat); the tail starts at the front, the body runs along the back
    // of the oval and the neck comes round over the top so the head rests at the front, on the tail
    function curl(sweep, FL) {
      const c = document.createElement('canvas'); c.width = 300; c.height = 200; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      // walk an oval of the right perimeter; a0 = where the tail starts (front, a little low), going round anticlockwise on screen
      const pts = []; const RX = spineLen / sweep * 1.18, RY = RX * FL, CX = 150, CY = 120, a0 = Math.PI * 0.15; let s = 0;
      for (let k = 0, ang = a0, px0 = CX + Math.cos(ang) * RX, py0 = CY + Math.sin(ang) * RY; k < 4000 && s < spineLen + 4; k++) { ang -= 0.002; const px1 = CX + Math.cos(ang) * RX, py1 = CY + Math.sin(ang) * RY; s += Math.hypot(px1 - px0, py1 - py0); pts.push([px1, py1, s, Math.atan2(py1 - py0, px1 - px0)]); px0 = px1; py0 = py1; }
      // side view: every strip stays upright (belly down, flippers out on the floor); the far side of the curl (top of the oval)
      // is drawn first, the near side over it; on the far side the body runs the other way, so those strips are mirrored
      const strips = []; let sp = 0, py = spineY(0), j = 0;
      for (let X = 0; X < W; X++) { const y = spineY(X); sp += Math.hypot(1, y - py); py = y; while (j < pts.length - 1 && pts[j][2] < sp) j++; const [px, pyy, , th] = pts[j]; strips.push([X, y, px, pyy, Math.cos(th)]); }
      strips.sort((p1, p2) => p1[3] - p2[3]).forEach(([X, y, px, pyy, dx]) => { const lift2 = (pyy - CY) * 0.0; g.save(); g.translate(px, pyy - 30 + lift2); g.scale(dx < 0 ? -1 : 1, 1); g.drawImage(a, X, 0, 1, H, 0, -y, Math.max(1.6, Math.abs(dx) * 1.6 + 0.6), H); g.restore(); });
      return c; }
    const L = [[Math.PI * 1.5, 0.42, 'A: curled, lying flat'], [Math.PI * 1.7, 0.5, 'B: curled tighter'], [Math.PI * 1.9, 0.38, 'C: tight, very flat']], im = L.map(([sw, fl]) => curl(sw, fl)), S = 2;
    const c = document.createElement('canvas'); c.width = (300 * S + 20) * 3 + 20; c.height = 200 * S + 50; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#2a1a14'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = '18px monospace';
    im.forEach((x, i) => { g.fillText(L[i][2], 20 + i * (300 * S + 20), 24); g.drawImage(x, 20 + i * (300 * S + 20), 40, 300 * S, 200 * S); }); return c.toDataURL(); });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close();
})();

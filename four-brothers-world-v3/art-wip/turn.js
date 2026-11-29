// © 2026 Isaac Flake. All Rights Reserved.
const { chromium } = require('playwright'); const { execSync } = require('child_process'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 640, height: 440 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + process.cwd() + '/turn.html'); await p.waitForTimeout(200);
  fs.rmSync('fr_turn', { recursive: true, force: true }); fs.mkdirSync('fr_turn');
  for (let i = 0; i < 192; i++) { await p.evaluate((n) => window.draw(n), i); await p.locator('#a').screenshot({ path: `fr_turn/${String(i).padStart(3, '0')}.png` }); }
  execSync(`ffmpeg -y -loglevel error -framerate 36 -i fr_turn/%03d.png -vf "split[s0][s1];[s0]palettegen=max_colors=96[p];[s1][p]paletteuse=dither=none" -loop 0 boss-grindmaw-turning.gif`);
  await b.close(); console.log(errs.length ? errs.join('\n') : 'turn ok');
})();

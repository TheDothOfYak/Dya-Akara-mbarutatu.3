// © 2026 Isaac Flake. All Rights Reserved.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 760, height: 620 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + process.cwd() + '/anim.html');
  await p.waitForTimeout(300);
  for (const name of (process.env.NAMES || 'grindmaw,frondwraith,scaldjaw').split(',')) {
    fs.rmSync('fr_' + name, { recursive: true, force: true }); fs.mkdirSync('fr_' + name);
    for (let s = 0; s < 60; s++) {   // (3.28) triple frames
      await p.evaluate(([n, st]) => window.draw(n, st), [name, s]);
      await p.locator('#a').screenshot({ path: `fr_${name}/${String(s).padStart(2,'0')}.png` });
    }
    execSync(`ffmpeg -y -loglevel error -framerate 12 -i fr_${name}/%02d.png -vf "scale=iw/2:-1:flags=neighbor,split[s0][s1];[s0]palettegen=max_colors=120[p];[s1][p]paletteuse=dither=none" -loop 0 ${process.env.OUT || '.'}/boss-${name}.gif`);
  }
  await b.close();
  console.log(errs.length ? 'ERRORS: ' + errs.slice(0,3).join(' | ') : 'ok');
})();

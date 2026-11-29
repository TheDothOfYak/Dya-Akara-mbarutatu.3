// © 2026 Isaac Flake. All Rights Reserved.
// Makes the Gravekeeper phase 1 GIF: NODE_PATH=$(npm root -g) node golemgif.js out.gif
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => { const out = path.resolve(process.argv[2] || 'golem.gif'), dir = out + '.frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: +(process.env.W || 1000), height: +(process.env.H || 560) } }), errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('file://' + path.resolve(__dirname, process.env.PAGE || 'golemanim.html')); await p.waitForTimeout(300);
  const N = await p.evaluate(() => window.N);
  for (let i = 0; i < N; i++) { await p.evaluate((i) => window.frame(i), i); await p.locator('#a').screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.png` }); }
  await b.close(); if (errs.length) console.log(errs.join('\n'));
  execSync(`ffmpeg -y -loglevel error -framerate 10 -i ${dir}/%03d.png -vf "split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=none" -loop 0 "${out}"`); console.log(N, 'frames');
})();

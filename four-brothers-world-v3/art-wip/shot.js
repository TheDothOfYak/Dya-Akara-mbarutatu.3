// © 2026 Isaac Flake. All Rights Reserved.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 2520 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + process.cwd() + '/preview.html');
  await p.waitForTimeout(500);
  await p.locator('#sheet').screenshot({ path: 'boss-designs.png' });
  await b.close();
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'sheet ok');
})();

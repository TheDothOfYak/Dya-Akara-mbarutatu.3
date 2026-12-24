// © 2026 Isaac Flake. All Rights Reserved.
const { chromium } = require('playwright');
(async () => {
  let b; for (let i = 0; i < 40 && !b; i++) { await new Promise(r => setTimeout(r, 1000)); b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); }
  const p = b.contexts()[0].pages()[0]; p.on('pageerror', e => console.log('ERR', e.message));
  await p.waitForFunction(() => window.__torcain, null, { timeout: +process.argv[3] * 1000 }).catch(() => console.log('never loaded'));
  console.log(await p.evaluate(() => JSON.stringify({ url: location.href, app: window.torcainApp && window.torcainApp.platform, acct: document.getElementById('t-acct').textContent, links: [...document.querySelectorAll('#title a')].map(a => a.textContent), ls: (() => { localStorage.setItem('t', '1'); return localStorage.getItem('t'); })() })));
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); await p.screenshot({ path: process.argv[2], timeout: 30000 }); process.exit(0);
})();

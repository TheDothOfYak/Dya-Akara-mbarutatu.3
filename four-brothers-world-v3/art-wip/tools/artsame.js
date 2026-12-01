// © 2026 Isaac Flake. All Rights Reserved.
// v3s46 before (git HEAD) vs now: every boss painter must give the same pixels; also how long each takes
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
(async () => {
  const oldSrc = execSync('git show HEAD:four-brothers-world-v3/v3s46.js', { cwd: path.join(__dirname, '..', '..', '..') }).toString(), newSrc = fs.readFileSync(path.join(__dirname, '..', '..', 'v3s46.js'), 'utf8');
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<html><body></body></html>');
  const run = (src) => p.evaluate((s) => { new Function(s)(); const B = window.BOSSART, out = {}; const jobs = { gm: () => B.grindmaw(3, { open: 1 }), fw: () => B.frondwraith(1, { unwind: 0.5, moving: 0.5 }), sj: () => B.scaldjaw(5, { open: 1, charge: 1 }), gk: () => B.gravekeeper ? B.gravekeeper(0, {}) : null, mb: () => B.moonBody ? B.moonBody(2, {}) : null };
    for (const k in jobs) { const t0 = performance.now(); let c = null; try { c = jobs[k](); } catch (e) { out[k] = 'ERR ' + e.message; continue; } const ms = performance.now() - t0; if (!c) { out[k] = 'none'; continue; } const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; out[k] = [c.width + 'x' + c.height, h, Math.round(ms)]; } return out; }, src);
  const a = await run(oldSrc), n = await run(newSrc);
  for (const k in a) console.log(k, JSON.stringify(a[k]) === JSON.stringify(n[k]) ? 'n/a' : (a[k][1] === n[k][1] && a[k][0] === n[k][0] ? 'SAME' : 'DIFF'), 'old ms', a[k][2], 'new ms', n[k][2]);
  await b.close();
})();

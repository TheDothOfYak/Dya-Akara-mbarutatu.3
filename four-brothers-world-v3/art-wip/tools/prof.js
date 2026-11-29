// © 2026 Isaac Flake. All Rights Reserved.
const { open } = require('./game.js'); const fs = require('fs');
(async () => {
  const { b, p, errs } = await open({ width: 1280, height: 720 });
  await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1500));
    const W = RW.world, TS = RW.TILE, L = W.meta.v3lairs[3]; let x = L.x + L.rx + 20, y = L.y;
    for (let k = 0; k < 60 && (W.solid(x, y) || W.solid(x, y - 1)); k++) y--;
    P.x = x * TS; P.y = (y - 1) * TS; RW.cam.x = P.x - RW.view.w / 2; RW.cam.y = P.y - RW.view.h / 2;
  });
  const fps = async (label) => { const f = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else res(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(tick); })); console.log(label, 'fps', f.toFixed(1)); };
  const cdp = await p.context().newCDPSession(p);
  const profile = async (label) => {
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
    await p.waitForTimeout(5000);
    const { profile } = await cdp.send('Profiler.stop');
    const self = {}; const total = profile.samples.length; const byId = {}; profile.nodes.forEach((n) => (byId[n.id] = n));
    const cnt = {}; profile.samples.forEach((id) => (cnt[id] = (cnt[id] || 0) + 1));
    for (const id in cnt) { const n = byId[id], cf = n.callFrame, k = (cf.functionName || '(anon)') + ' ' + (cf.url.split('/').pop() || '') + ':' + (cf.lineNumber + 1); self[k] = (self[k] || 0) + cnt[id]; }
    console.log('== ' + label + ' top self time');
    Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 22).forEach(([k, v]) => console.log((100 * v / total).toFixed(1).padStart(5) + '%  ' + k));
  };
  await p.waitForTimeout(2000);
  await fps('normal zoom'); await profile('normal zoom');
  await p.evaluate(() => RW.v3zoom && RW.v3zoom.set(6));
  await p.waitForTimeout(1500);
  await fps('zoomed out 6x'); await profile('zoomed out');
  console.log(errs.slice(0, 3).join('\n')); await b.close();
})();

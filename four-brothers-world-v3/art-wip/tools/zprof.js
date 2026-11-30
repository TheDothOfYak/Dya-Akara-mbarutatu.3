// © 2026 Isaac Flake. All Rights Reserved.
// zoom-out frame cost: ms per frame at each zoom, and the top self time at 2x / 3x
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1280, height: 720 });
  await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1500));
  });
  const ms = async (label) => { const f = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else res((performance.now() - t0) / n); }; requestAnimationFrame(tick); })); console.log(label, f.toFixed(1), 'ms/frame'); };
  const cdp = await p.context().newCDPSession(p);
  const profile = async (label) => {
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
    await p.waitForTimeout(3000);
    const { profile } = await cdp.send('Profiler.stop');
    const self = {}; const total = profile.samples.length; const byId = {}; profile.nodes.forEach((n) => (byId[n.id] = n));
    const cnt = {}; profile.samples.forEach((id) => (cnt[id] = (cnt[id] || 0) + 1));
    for (const id in cnt) { const n = byId[id], cf = n.callFrame, k = (cf.functionName || '(anon)') + ' ' + (cf.url.split('/').pop() || '') + ':' + (cf.lineNumber + 1); self[k] = (self[k] || 0) + cnt[id]; }
    console.log('== ' + label);
    Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(([k, v]) => console.log((100 * v / total).toFixed(1).padStart(5) + '%  ' + k));
  };
  for (const z of (process.argv[2] || '1,1.5,2,3,4').split(',').map(Number)) { await p.evaluate((z) => RW.v3zoom.set(z), z); await p.waitForTimeout(800); await ms('zoom ' + z); }
  await p.evaluate(() => RW.v3zoom.set(2)); await p.waitForTimeout(800); await profile('zoom 2');
  console.log(errs.slice(0, 3).join('\n')); await b.close();
})();

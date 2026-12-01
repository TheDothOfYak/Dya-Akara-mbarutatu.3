// © 2026 Isaac Flake. All Rights Reserved.
// where the time goes during a boss fight in the deep layers (zoom 1): ms/frame and the top self-time functions
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1280, height: 720 });
  await p.evaluate(async (boss) => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === boss); P.god = true; P.flags = P.flags || {}; P.flags.v3introGM = 1; P.flags.v3introSJ = 1; P.x = L.x * 16; P.y = (L.y + 4) * 16;
    window.__e = RW.v3callBoss(boss); await new Promise((r) => setTimeout(r, 3000)); }, process.argv[2] || 'v3b_grindmaw');
  const ms = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else res((performance.now() - t0) / n); }; requestAnimationFrame(tick); }));
  console.log('ms/frame', ms.toFixed(1));
  const cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 300 }); await cdp.send('Profiler.start'); await p.waitForTimeout(4000);
  const { profile } = await cdp.send('Profiler.stop'); const byId = {}; profile.nodes.forEach((n) => (byId[n.id] = n)); const cnt = {}; profile.samples.forEach((id) => (cnt[id] = (cnt[id] || 0) + 1)); const self = {};
  for (const id in cnt) { const cf = byId[id].callFrame, k = (cf.functionName || '(anon)') + ' ' + (cf.url.split('/').pop().split('?')[0] || '') + ':' + (cf.lineNumber + 1); self[k] = (self[k] || 0) + cnt[id]; }
  Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log((100 * v / profile.samples.length).toFixed(1).padStart(5) + '%  ' + k));
  const parent = {}; profile.nodes.forEach((n) => (n.children || []).forEach((c) => (parent[c] = n.id))); const by = {};
  for (const id in cnt) { const cf = byId[id].callFrame; if (!/fillRect|drawImage|getImageData|putImageData/.test(cf.functionName)) continue; const pp = byId[parent[id]]; const k = cf.functionName + ' <- ' + (pp ? (pp.callFrame.functionName || '(anon)') + ' ' + (pp.callFrame.url.split('/').pop().split('?')[0]) + ':' + (pp.callFrame.lineNumber + 1) : '?'); by[k] = (by[k] || 0) + cnt[id]; }
  console.log('--- callers'); Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(([k, v]) => console.log((100 * v / profile.samples.length).toFixed(1).padStart(5) + '%  ' + k));
  console.log('errors:', errs.slice(0, 3).join('\n') || 'none'); await b.close();
})();

// © 2026 Isaac Flake. All Rights Reserved.
const { open } = require('./game.js');
(async () => {
  const { b, p } = await open({ width: 1280, height: 720 });
  await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1500));
    const W = RW.world, TS = RW.TILE, L = W.meta.v3lairs[3]; let x = L.x + L.rx + 20, y = L.y; for (let k = 0; k < 60 && (W.solid(x, y) || W.solid(x, y - 1)); k++) y--; P.x = x * TS; P.y = (y - 1) * TS;
    await new Promise((r) => setTimeout(r, 1500));
    window.__gid = {}; const G = CanvasRenderingContext2D.prototype.getImageData, PU = CanvasRenderingContext2D.prototype.putImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h) { const st = new Error().stack.split('\n')[2].trim().replace(/\?v=\w+/, ''); const k = 'get ' + st + ' ' + w + 'x' + h; __gid[k] = (__gid[k] || 0) + 1; return G.apply(this, arguments); };
    CanvasRenderingContext2D.prototype.putImageData = function (d, x, y) { const st = new Error().stack.split('\n')[2].trim().replace(/\?v=\w+/, ''); const k = 'put ' + st + ' ' + d.width + 'x' + d.height; __gid[k] = (__gid[k] || 0) + 1; return PU.apply(this, arguments); };
    window.__frames = 0; const tick = () => { __frames++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  });
  await p.waitForTimeout(3000);
  const r = await p.evaluate(() => ({ frames: __frames, calls: __gid }));
  console.log('frames', r.frames); Object.entries(r.calls).sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([k, v]) => console.log(v, k));
  await b.close();
})();

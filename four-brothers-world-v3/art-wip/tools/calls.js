// © 2026 Isaac Flake. All Rights Reserved.
const { open } = require('./game.js');
(async () => {
  const { b, p } = await open({ width: 1280, height: 720 });
  const r = await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((r) => setTimeout(r, 1500));
    const W = RW.world, TS = RW.TILE, L = W.meta.v3lairs[3]; let x = L.x + L.rx + 20, y = L.y; for (let k = 0; k < 60 && (W.solid(x, y) || W.solid(x, y - 1)); k++) y--; P.x = x * TS; P.y = (y - 1) * TS;
    await new Promise((r) => setTimeout(r, 1500));
    const C = {}, proto = CanvasRenderingContext2D.prototype;
    ['drawImage', 'fillRect', 'fill', 'stroke', 'save', 'createRadialGradient', 'createLinearGradient', 'clip', 'arc'].forEach((k) => { const f = proto[k]; proto[k] = function () { const st = new Error().stack.split('\n')[2].trim().replace(/\?v=\w+/, '').replace(/^at /, '').replace(/\(http:\/\/game.local\/four-brothers-world-v3\//, '('); const key = k + ' ' + st.replace(/:\d+\)$/, ')'); C[key] = (C[key] || 0) + 1; return f.apply(this, arguments); }; });
    let n = 0; await new Promise((res) => { const t = () => { if (++n < 60) requestAnimationFrame(t); else res(); }; requestAnimationFrame(t); });
    return Object.entries(C).map(([k, v]) => [k, Math.round(v / 60)]).sort((a, b) => b[1] - a[1]).slice(0, 25);
  });
  r.forEach(([k, v]) => console.log(String(v).padStart(6), k)); await b.close();
})();

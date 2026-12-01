// © 2026 Isaac Flake. All Rights Reserved.
// where Scaldjaw's mouth is in the code (red cross) vs the picture, facing both ways, open jaw
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_scaldjaw'); P.god = true; P.flags = P.flags || {}; P.flags.v3introSJ = 1; RW.v3zoom.set(2); RW.world.def.ambientAt = () => 1; P.x = L.x * 16; P.y = (L.y) * 16;
    window.__e = RW.v3callBoss('v3b_scaldjaw'); await new Promise((r) => setTimeout(r, 1500)); const G = __e.v3sj; G.sleep = false; G.intro = -1; G.gap = 999; G.look = 'o';
    const bO = RW.fx.drawOver; RW.fx.drawOver = function (g, cam) { const r = bO.apply(this, arguments); const m = g.getTransform(), c = { x: __e.x + __e.w / 2, y: __e.y + __e.h / 2 }, mo = { x: c.x + G.face * 85 * 1.65, y: c.y - 5 * 1.65 }; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const sx = m.a * (mo.x - cam.x) + m.e, sy = m.d * (mo.y - cam.y) + m.f; g.strokeStyle = '#ff0000'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx - 12, sy); g.lineTo(sx + 12, sy); g.moveTo(sx, sy - 12); g.lineTo(sx, sy + 12); g.stroke(); g.restore(); return r; }; });
  for (const f of [1, -1]) { await p.evaluate((f) => { __e.x = RW.player.x - __e.w / 2; __e.y = RW.player.y - __e.h / 2 - 20; __e.v3sj.face = f; __e.v3sj.look = 'o'; __e.v3sj.mv = null; __e.v3sj.gap = 999; }, f); await p.waitForTimeout(500); await p.evaluate((f) => { __e.v3sj.face = f; }, f); await p.screenshot({ path: process.argv[2] + (f > 0 ? '-r' : '-l') + '.png' }); }
  console.log('errors:', errs.slice(0, 3).join(' | ') || 'none'); await b.close();
})();

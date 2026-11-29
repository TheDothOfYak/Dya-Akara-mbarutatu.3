// © 2026 Isaac Flake. All Rights Reserved.
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open();
  const r = await p.evaluate(async () => {
    const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start();
    await new Promise((res) => setTimeout(res, 1500));
    const W = RW.world, TS = RW.TILE, T = RW.T, E = RW.ent, out = {};
    out.world = W.def && W.def.name; out.lairs = (W.meta.v3lairs || []).length; out.arena = !!W.meta.arena;
    // a sagging bridge in open air above the player: steps up 1, flat, down 1
    const x0 = Math.floor(P.x / TS) + 3, y0 = Math.floor(P.y / TS) - 12;
    for (let x = x0 - 2; x < x0 + 30; x++) for (let y = y0 - 8; y <= y0 + 3; y++) W.setTile ? W.setTile(x, y, T.air) : W.set(x, y, T.air);
    const st = [0,0,0,-1,-1,-1,-2,-2,-2,-1,-1,-1,0,0,0];
    st.forEach((d, k) => (W.setTile || W.set).call(W, x0 + k, y0 + d, T.walkway));
    const o = { x: x0 * TS + 2, y: y0 * TS - 28 - 0.01, w: 12, h: 28, vx: 90, vy: 0 }; let ground = true, ys = [];
    for (let i = 0; i < 200; i++) { o.vy += 900 / 60; const res = E.move(o, 1 / 60, { step: true, grounded: ground }); ground = res.ground; if (i % 6 === 0) ys.push([Math.round(o.x / TS), +(((o.y + o.h) / TS).toFixed(2))]); if (o.x > (x0 + 14) * TS) break; }
    out.walk = ys;
    // chambers: natural spawns inside a lair get removed
    const L = W.meta.v3lairs && W.meta.v3lairs[0];
    if (L) { out.inLair = RW.v3chamberAt(L.x, L.y); const e = E.spawnEnemy('creepy_fish', L.x * TS, L.y * TS); const n0 = E.enemies.length; E.updateEnemies(0.6); out.removed = n0 - E.enemies.length; out.outside = RW.v3chamberAt(L.x + L.rx + 6, L.y); }
    return out;
  });
  console.log(JSON.stringify(r)); console.log(errs.slice(0, 5).join('\n')); await b.close();
})();

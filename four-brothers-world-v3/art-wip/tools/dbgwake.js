// © 2026 Isaac Flake. All Rights Reserved.
// why doesn't Grindmaw wake? checks the wake conditions in the page
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  const r = await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    window.__sp = []; const bs = RW.ent.spawnEnemy; RW.ent.spawnEnemy = function (id) { __sp.push(id); return bs.apply(this, arguments); }; const bdu = P.update; window.__pu = 0; P.update = function () { __pu++; return bdu.apply(this, arguments); }; const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_grindmaw'); P.x = (L.x - L.rx * 0.4) * 16; P.y = (L.y + L.ry * 0.5) * 16; await new Promise((r) => setTimeout(r, 2000));
    const k = Object.keys(localStorage).filter((x) => /v3bossT/.test(x)).map((x) => x + '=' + localStorage[x]);
    return { sp: __sp.slice(0, 10), pu: __pu, wk: RW.store.get('v3bossT_v3b_grindmaw@w' + (RW.world.wid || ''), 'x'), playing: RW.game.playing, dead: P.dead, P: [Math.round(P.x / 16), Math.round(P.y / 16)], L: [L.x, L.y], en: RW.ent.enemies.filter((q) => /v3b_/.test(q.sp)).map((q) => q.sp + (q.dead ? ':dead' : '')), store: k, solid: RW.world.solid(Math.floor((P.x + 6) / 16), Math.floor((P.y + 14) / 16)) };
  });
  console.log(JSON.stringify(r), errs.slice(0, 3)); await b.close();
})();

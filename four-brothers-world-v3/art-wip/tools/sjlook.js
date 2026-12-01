// © 2026 Isaac Flake. All Rights Reserved.
// Scaldjaw with the lights up, to check it's drawn (and how it looks next to you)
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  await p.evaluate(eval('(' + (async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1000));
    const L = RW.world.meta.v3lairs.find((l) => l.boss === 'v3b_scaldjaw'); P.god = true; P.flags = P.flags || {}; P.flags.v3introSJ = 1; RW.v3zoom.set(2); P.x = (L.x - 10) * 16; P.y = (L.y + 5) * 16;
    if (process_light) RW.world.def.ambientAt = () => 1;
    for (let i = 0; i < 60 && !(window.__sj = RW.ent.enemies.find((q) => q.sp === 'v3b_scaldjaw' && !q.dead)); i++) await new Promise((r) => setTimeout(r, 250));
    __sj.v3sj.gap = 99; __sj.x = P.x + 60; __sj.y = P.y - 60; await new Promise((r) => setTimeout(r, 1500)); }).toString().replace('async () => {', 'async () => { const process_light = ' + (process.argv[3] === 'lit') + ';') + ')'));
  await p.screenshot({ path: process.argv[2] }); console.log('errors:', errs.slice(0, 3).join('\n') || 'none', await p.evaluate(() => [__sj.x, __sj.y, __sj.v3sj.hide, __sj.w].join(','))); await b.close();
})();

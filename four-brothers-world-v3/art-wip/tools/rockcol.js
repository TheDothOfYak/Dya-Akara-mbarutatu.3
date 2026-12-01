// © 2026 Isaac Flake. All Rights Reserved.
// prints the Coral layer rock tile's fields and its picture's main colours
const { open } = require('./game.js');
(async () => {
  const { b, p } = await open({ width: 800, height: 600 });
  console.log(await p.evaluate(async () => { const L = RW.v3ringsLib, id = L.ROCK[5], t = RW.TILES[id]; const im = RW.art.tiles[id] && RW.art.tiles[id][0]; let cols = {};
    if (im) { const d = im.getContext('2d').getImageData(0, 0, im.width, im.height).data; for (let i = 0; i < d.length; i += 4) { const k = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''); cols[k] = (cols[k] || 0) + 1; } }
    return JSON.stringify({ key: t.key, name: t.name, color: t.color || t.c, top: Object.entries(cols).sort((a, b) => b[1] - a[1]).slice(0, 6) }); }));
  await b.close();
})();

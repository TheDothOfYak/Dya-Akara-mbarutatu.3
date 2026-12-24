// © 2026 Isaac Flake. All Rights Reserved.
/* The game's beasts, part by part, written out for fuse.py to melt together.
   NODE_PATH=$(npm root -g) node tools/beasts/extract.js <out folder> [name …]   (needs playwright) */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), out = process.argv[2], only = process.argv.slice(3);
/* builder: [module, surface, seeds to try] */
const LIST = {
  buildKipsu: ['esik_land', 'fur'], buildRodak: ['esik_land', 'hide'], buildKofi: ['esik_land', 'fur'], buildBigMommaKofi: ['esik_land', 'fur'], buildSkorThal: ['esik_land', 'rind'],
  buildDomesticPunk: ['esik_land', 'rind'], buildWildPunk: ['esik_land', 'rind'], buildMalstiPunk: ['esik_land', 'rind'], buildSruVorn: ['esik_land', 'hide'], buildUlarNaga: ['esik_land', 'scales'],
  buildGynge: ['esik_land', 'crag'], buildStryx: ['esik_land', 'crag'], buildTonguatjis: ['esik_land', 'hide'], buildMikoloMoko: ['esik_land', 'scales'], buildUff: ['esik_land', 'hide'],
  buildAlbaliByrd: ['esik_sky', 'feathers'], buildKuniByrd: ['esik_sky', 'feathers'], buildTyndael: ['esik_sky', 'feathers'], buildRubberMcFly: ['esik_sky', 'feathers'],
  buildHvaleia: ['esik_sea', 'hide'], buildHarkal: ['esik_sea', 'hide'], buildSuNaga: ['esik_sea', 'scales'], buildRafKrabbi: ['esik_sea', 'crag'], buildGrothyn: ['esik_sea', 'crag'],
  buildApiButa: ['creatures2', 'hide'], buildCyitor: ['creatures2', 'rind'], buildVyrenalur: ['creatures2', 'fur'], buildAerolhorn: ['creatures2', 'hide'], buildNekhVorran: ['creatures2', 'scales'], buildXiwKatkan: ['creatures2', 'fur'],
};
Object.assign(LIST, { buildKarnen: ['npcs', 'kin'] });
const T = { js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', glb: 'model/gltf-binary' };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('http://v.local/**', r => {
    const u = decodeURIComponent(new URL(r.request().url()).pathname);
    if (u === '/rpg/x.html') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{"three":"/rpg/vendor/three.module.min.js","three/addons/":"/rpg/vendor/addons/"}}</script>' });
    try { r.fulfill({ body: fs.readFileSync(path.join(ROOT, u)), contentType: T[u.split('.').pop()] || 'application/octet-stream' }); } catch (e) { r.fulfill({ status: 404, body: '' }); }
  });
  await p.goto('http://v.local/rpg/x.html');
  for (const [fn, [mod, kind]] of Object.entries(LIST)) {
    if (only.length && !only.includes(fn)) continue;
    const got = await p.evaluate(async ([fn, mod]) => {
      const THREE = await import('three'), M = await import(`/rpg/js/${mod}.js`), B = await import('/rpg/js/beasts.js'), seen = {};
      const variants = fn === 'buildGrothyn' ? ['Ular', 'Eldi', 'Su'].map(element => ({ element })) : fn === 'buildUlarNaga' ? [{ heads: 3 }, { heads: 5 }] : fn === 'buildSuNaga' ? [{ heads: 3 }] : [{}, ...Array.from({ length: 14 }, (_, i) => ({ seed: 1 + i * 7919 })), ...(/Punk|Kuni/.test(fn) ? [{ saddle: true, seed: 9 }, { saddle: true, seed: 23 }, { saddle: true, blanket: 1, seed: 31 }] : [])];
      for (const o of variants) {
        const a = M[fn](o), root = a.root; root.scale.setScalar(1); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
        const parts = B.partsOf(root), sig = B.shapeOf(parts); if (seen[sig]) { seen[sig].n++; continue; }
        const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
        seen[sig] = { n: 1, parts: parts.map(o => { const g = o.geometry, P = new Float32Array(g.attributes.position.count * 3), v = new THREE.Vector3(), c = o.material.map && o.material.userData.ink !== undefined ? new THREE.Color(o.material.userData.ink) : o.material.color, C = g.attributes.color;
          for (let i = 0; i < P.length / 3; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); }
          const vc = new Float32Array(P.length); for (let i = 0; i < P.length / 3; i++) { const k = C && o.material.vertexColors; vc[i * 3] = c.r * (k ? C.getX(i) : 1); vc[i * 3 + 1] = c.g * (k ? C.getY(i) : 1); vc[i * 3 + 2] = c.b * (k ? C.getZ(i) : 1); }
          return { type: g.type, tint: o.material.color.toArray(), map: !!o.material.map, m: o.matrixWorld.toArray(), flip: o.matrixWorld.determinant() < 0, pos: b64(P), col: b64(vc), idx: b64(new Uint32Array(g.index ? g.index.array : Array.from({ length: P.length / 3 }, (_, i) => i))) }; }) };
      }
      return seen;
    }, [fn, mod]).catch(e => { console.log('FAIL', fn, e.message.slice(0, 200)); return {}; });
    const top = Object.entries(got).sort((a, b) => b[1].n - a[1].n);
    console.log(fn, kind, top.map(([s, v]) => s + ' x' + v.n).join('  '));
    top.forEach(([sig, v]) => fs.writeFileSync(path.join(out, fn + '~' + sig + '.json'), JSON.stringify({ name: fn, kind, sig, count: v.n, parts: v.parts })));
  }
  await b.close();
})();

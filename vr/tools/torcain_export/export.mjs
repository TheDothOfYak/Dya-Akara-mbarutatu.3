// Bake Torcain's Run creature builders into GLB files for the VR game.
//   node export.mjs OUTDIR [species ...]
import { seedRandom } from './polyfill.js';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import fs from 'fs';
import path from 'path';

const L = await import('./rpg/js/esik_land.js');
const A = await import('./rpg/js/esik_sky.js');
const W = await import('./rpg/js/esik_sea.js');
const ACT = await import('./rpg/js/actors.js');
const NPC = await import('./rpg/js/npcs.js');

const EIKAR_LOOK = {
  sword_eikar: { skin: '#a8743e', cap: '#4a2a14', weapon: 'axe', emblem: 0xffd27a },
  spear_eikar: { skin: '#b8844a', cap: '#3a2a1a', weapon: 'spear', emblem: 0x9adfff },
  archer_eikar: { skin: '#9a6a3a', cap: '#2a3a1a', weapon: 'spear', emblem: 0x9aff9a },
  chemist_eikar: { skin: '#b07a48', cap: '#3a1a3a', weapon: 'axe', emblem: 0xc8a0ff },
};
const seed = 777;
const B = {
  wild_punk: () => L.buildWildPunk({ seed }), domestic_punk: () => L.buildDomesticPunk({ seed }), malsti_punk: () => L.buildMalstiPunk({ seed }),
  kipsu: () => L.buildKipsu({ seed }), rodak: () => L.buildRodak({ seed }), kofi: () => L.buildKofi({ seed }), big_momma_kofi: () => L.buildBigMommaKofi({ seed }),
  sru_vorn: () => L.buildSruVorn({ seed }), ular_naga: () => L.buildUlarNaga({ heads: 3 }), gynge: () => L.buildGynge(), stryx: () => L.buildStryx({ seed }),
  tonguatjis: () => L.buildTonguatjis(), mikolo_moko: () => L.buildMikoloMoko({ seed }), uff: () => L.buildUff({ seed }),
  albali_byrd: () => A.buildAlbaliByrd({ seed }), albali_villtur: () => A.buildAlbaliByrd({ seed, villtur: true }),
  kuni_byrd: () => A.buildKuniByrd({ seed }), kuni_byrd_wild: () => A.buildKuniByrd({ seed }), kuni_byrd_ridden: () => A.buildKuniByrd({ seed, saddle: true }),
  tyndael: () => A.buildTyndael({ seed }), rubbermcfly: () => A.buildRubberMcFly({ seed }), makari_swarm: () => A.buildMakariSwarm({ seed, moteScale: 4 }),
  hvaleia: () => W.buildHvaleia(), su_naga: () => W.buildSuNaga({ heads: 3 }), harkal: () => W.buildHarkal({ seed }), raf_krabbi: () => W.buildRafKrabbi({ seed }),
  ular_grothyn: () => W.buildGrothyn({ element: 'Ular' }), su_grothyn: () => W.buildGrothyn({ element: 'Su' }), eldi_grothyn: () => W.buildGrothyn({ element: 'Eldi' }),
  fti_grothyn: () => W.buildGrothyn({ element: 'Fti' }),
  albali_aagac: () => W.buildAlbaliAagac({ seed }), albali_bud: () => W.buildAlbaliBud(), albali_fruit: () => W.buildAlbaliFruit(), ju_field: () => W.buildJuField({ seed }),
  sprengju: () => W.buildSprengju(), sprengju_shaving: () => W.buildSprengjuShaving(), skith_grass: () => W.buildSkithGrass({ seed }),
  sword_keilia: () => NPC.buildKeilia({ seed }), spear_keilia: () => NPC.buildKeilia({ seed: seed + 1 }), archer_keilia: () => NPC.buildKeilia({ seed: seed + 2 }),
  builder_keilia: () => NPC.buildKeilia({ seed: seed + 3, hammer: true }), karnen: () => NPC.buildKarnen(),
};
for (const id of Object.keys(EIKAR_LOOK)) {
  const E = EIKAR_LOOK[id];
  B[id] = () => ACT.buildEikar({ skin: E.skin, cap: E.cap, weapon: E.weapon, emblem: E.emblem, marking: 0xf3dca0, build: 1, leg: 0x4a2a14, foot: 0x2a1a0a, beltColor: 0x5a3420 });
}
const FLYERS = new Set(['harkal', 'albali_byrd', 'albali_villtur', 'kuni_byrd', 'kuni_byrd_wild', 'kuni_byrd_ridden', 'tyndael', 'rubbermcfly', 'makari_swarm', 'stryx_flyer']);

function build(id) {
  seedRandom(424242);
  const m = B[id]();
  // keep only what a model file can hold: meshes. Ink outlines, glow sprites, points and lines go.
  const drop = [];
  m.root.traverse(o => { if (o.name === 'outline' || o.isSprite || o.isPoints || o.isLine) drop.push(o); });
  for (const o of drop) o.parent && o.parent.remove(o);
  // instanced meshes become ordinary meshes (Godot does not read the instancing extension)
  const inst = [];
  m.root.traverse(o => { if (o.isInstancedMesh) inst.push(o); });
  for (const im of inst) {
    const g = new THREE.Group(); g.position.copy(im.position); g.quaternion.copy(im.quaternion); g.scale.copy(im.scale);
    const mx = new THREE.Matrix4();
    for (let k = 0; k < im.count; k++) {
      im.getMatrixAt(k, mx);
      const c = new THREE.Mesh(im.geometry, im.material); mx.decompose(c.position, c.quaternion, c.scale); g.add(c);
    }
    im.parent.add(g); im.parent.remove(im);
  }
  let i = 0;
  m.root.traverse(o => { o.name = 'n' + (i++) + (o.isMesh ? 'm' : ''); });
  m.root.name = 'creature';
  return m;
}

const FPS = 30;
function bake(id, name, seconds, stFn, loop) {
  const m = build(id);
  const nodes = [];
  m.root.traverse(o => nodes.push(o));
  // settle first so the first frame is not a pop
  for (let k = 0; k < 30; k++) m.animate(1 / FPS, stFn(0, k / 30 - 1));
  const n = Math.round(seconds * FPS);
  const rec = nodes.map(() => ({ p: [], q: [], s: [] }));
  for (let f = 0; f <= n; f++) {
    const t = f / FPS;
    if (f > 0) m.animate(1 / FPS, stFn(t / seconds, t));
    nodes.forEach((o, j) => { rec[j].p.push(...o.position.toArray()); rec[j].q.push(...o.quaternion.toArray()); rec[j].s.push(...o.scale.toArray()); });
  }
  const times = Array.from({ length: n + 1 }, (_, f) => f / FPS);
  const tracks = [];
  nodes.forEach((o, j) => {
    if (o === m.root) return; // the root never moves: the game places it
    for (const [k, sz, Track] of [['p', 3, THREE.VectorKeyframeTrack], ['q', 4, THREE.QuaternionKeyframeTrack], ['s', 3, THREE.VectorKeyframeTrack]]) {
      const v = rec[j][k];
      if (loop) {
        // ease the last quarter back to the first frame so the loop is seamless
        for (let f = Math.floor(n * 0.75); f <= n; f++) {
          const w = (f - n * 0.75) / (n * 0.25); const e = w * w * (3 - 2 * w);
          for (let c = 0; c < sz; c++) v[f * sz + c] += (v[c] - v[n * sz + c]) * e;
        }
      }
      let moves = false;
      for (let f = 1; f <= n && !moves; f++) for (let c = 0; c < sz; c++) if (Math.abs(v[f * sz + c] - v[c]) > 1e-4) { moves = true; break; }
      if (!moves) continue;
      tracks.push(new Track(o.name + '.' + { p: 'position', q: 'quaternion', s: 'scale' }[k], times, v));
    }
  });
  return new THREE.AnimationClip(name, seconds, tracks);
}

function toStandard(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const conv = (mt) => {
      if (!mt) return mt;
      const s = new THREE.MeshStandardMaterial({
        color: mt.color ? mt.color.clone() : new THREE.Color(1, 1, 1), map: mt.map || null,
        emissive: mt.emissive ? mt.emissive.clone() : new THREE.Color(0, 0, 0), emissiveMap: mt.emissiveMap || null,
        emissiveIntensity: mt.emissiveIntensity ?? 1, transparent: !!mt.transparent, opacity: mt.opacity ?? 1,
        side: mt.side, roughness: 0.8, metalness: 0,
      });
      if (mt.isMeshBasicMaterial) { s.emissive = mt.color.clone(); s.emissiveIntensity = 1; }
      s.name = mt.name || '';
      return s;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
}

async function exportOne(id, outDir) {
  const fly = FLYERS.has(id);
  const atkFn = (u) => { const a = u < 0.25 ? u / 0.25 : u < 0.5 ? 1 : Math.max(0, 1 - (u - 0.5) / 0.35); return { speed: 0, attack: a, swing: a, windup: u < 0.5 ? 0.3 : 0, airborne: fly, onGround: !fly }; };
  const clips = [
    bake(id, 'idle', 4.0, (u, t) => ({ speed: 0, t, onGround: true }), true),
    bake(id, 'walk', 2.0, (u, t) => ({ speed: 1.3, t, onGround: true }), true),
    bake(id, 'run', 1.5, (u, t) => ({ speed: 3.6, t, onGround: true }), true),
    bake(id, 'attack', 0.9, (u, t) => Object.assign(atkFn(u), { t }), false),
    bake(id, 'hurt', 0.45, (u, t) => ({ speed: 0, t, windup: Math.sin(u * Math.PI), onGround: true }), false),
  ];
  if (fly) clips.push(bake(id, 'fly', 2.0, (u, t) => ({ speed: 6, t, airborne: true }), true), bake(id, 'dive', 1.2, (u, t) => ({ speed: 9, t, airborne: true, diving: true }), true));
  const m = build(id);
  toStandard(m.root);
  m.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m.root), size = new THREE.Vector3(); box.getSize(size);
  let tris = 0;
  m.root.traverse(o => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(m.root, { binary: true, animations: clips, onlyVisible: true });
  fs.mkdirSync(path.join(outDir, id), { recursive: true });
  fs.writeFileSync(path.join(outDir, id, 'model.glb'), Buffer.from(glb));
  return { id, bytes: glb.byteLength, tris: Math.round(tris), size: size.toArray().map(v => +v.toFixed(3)), minY: +box.min.y.toFixed(3), clips: clips.map(c => c.name + ':' + c.tracks.length) };
}

const out = process.argv[2];
const ids = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(B);
const rp = path.join(out, '_report.json');
const report = fs.existsSync(rp) ? JSON.parse(fs.readFileSync(rp, 'utf8')) : {};
for (const id of ids) {
  try { const r = await exportOne(id, out); report[id] = r; console.log(JSON.stringify(r)); }
  catch (e) { console.log('FAIL', id, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); }
}
fs.writeFileSync(path.join(out, '_report.json'), JSON.stringify(report, null, 1));

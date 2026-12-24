// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Real things: crates, baskets, barrels, fruit, stumps, scanned
   from real ones (Poly Haven, CC0; packed by tools/props/pack.py
   and pack2.py): props.glb, house.glb, things.glb and more.glb (indoors),
   wild.glb and lean.glb (plants and stones; lean: for far off).
   Only the full game loads them (tier.js). prop(name) gives one,
   standing on the ground at its middle, or null when they aren't
   in, so whoever asks keeps its own plain one to fall back on.
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TIER } from './tier.js';
import { REAL } from './foliage.js';
import { ramp } from './gfx.js';
import { mulberry32 } from './util.js';

const LIB = {}, SIZE = {};
export const propsOn = () => !!LIB.crate;
export const has = name => !!LIB[name];
export const sizeOf = name => SIZE[name];
const SRC = new Map();
export function sourceOf(name) {   // the shapes a thing is made of, for whoever draws many of it: { tall, parts: [[geometry, material, its own place]] }
  if (!LIB[name]) return null;
  if (!SRC.has(name)) { const parts = []; LIB[name].traverse(m => { if (m.isMesh) parts.push([m.geometry, m.material, m.matrixWorld.clone()]); }); SRC.set(name, { tall: SIZE[name].y, parts }); }
  return SRC.get(name);
}
/* a room for brass and glaze to mirror: dim walls, a warm lamp, a bright window (metal with nothing round it is black) */
let _room = null;
function mirrored() {
  if (_room) return _room;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#6b5a48'); g.addColorStop(0.5, '#7d6a54'); g.addColorStop(0.55, '#4a3826'); g.addColorStop(1, '#2a1e14'); c.fillStyle = g; c.fillRect(0, 0, 256, 128);
  for (const [x, y, r, k] of [[60, 40, 26, '255,226,170'], [190, 48, 30, '225,236,255'], [128, 12, 30, '255,206,140']]) { const q = c.createRadialGradient(x, y, 2, x, y, r); q.addColorStop(0, `rgba(${k},1)`); q.addColorStop(0.45, `rgba(${k},0.75)`); q.addColorStop(1, `rgba(${k},0)`); c.fillStyle = q; c.fillRect(0, 0, 256, 128); }
  _room = new THREE.CanvasTexture(cv); _room.colorSpace = THREE.SRGBColorSpace; _room.mapping = THREE.EquirectangularReflectionMapping; return _room;
}
const MATS = new Map();
function dress(s, pack) {
  if (MATS.has(s)) return MATS.get(s);
  const wild = pack === 'wild' || pack === 'big', shiny = !wild && pack !== 'props' && s.metalnessMap, cut = s.alphaTest > 0 || s.transparent;
  const t = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: shiny ? 1 : 0.82, metalness: shiny ? 1 : 0, color: s.map ? 0xffffff : s.color, emissive: s.emissive || 0, emissiveMap: s.emissiveMap || null });
  if (shiny) { t.roughnessMap = s.roughnessMap; t.metalnessMap = s.metalnessMap; t.envMap = mirrored(); t.envMapIntensity = 0.75; }
  if (cut && s.map) { t.alphaTest = 0.45; t.side = THREE.DoubleSide; t.userData.cut = true; }
  /* photographed colours are darker than this world's, and a leaf lets the light through: lift them, and light a plant from above, as the grass is */
  t.onBeforeCompile = sh => {
    if (wild) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = ' + (cut ? 'pow(diffuseColor.rgb, vec3(0.8)) * vec3(1.5, 1.45, 1.1);' : 'pow(diffuseColor.rgb, vec3(0.85)) * 1.9;'));
    if (wild && cut) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.62));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= ' + (wild ? '1.5' : '1.75') + ';');   // lit in the shade, too
  };
  t.customProgramCacheKey = () => 'prop' + (wild ? cut ? 'leaf' : 'w' : '');
  for (const x of [t.map, t.normalMap]) if (x) x.anisotropy = 8;
  MATS.set(s, t); return t;
}
function load(pack, wait) {
  return new Promise(ok => {
    const give = setTimeout(ok, wait);
    new GLTFLoader().load(new URL('../assets/models/' + pack + '.glb', import.meta.url).href, g => {
      for (const o of [...g.scene.children]) {
        if (pack === 'lean') { o.name = 'lean ' + o.name; }
        o.traverse(m => { if (m.isMesh) { m.material = dress(m.material, pack); m.castShadow = m.receiveShadow = true; m.userData.keepFacets = m.userData.noOutline = true; } });
        o.position.set(0, 0, 0); o.updateMatrixWorld(true); SIZE[o.name] = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); LIB[o.name] = o;
      }
      clearTimeout(give); ok();
    }, undefined, e => { console.warn(pack + '.glb did not load', e); clearTimeout(give); ok(); });
  });
}
export function loadProps() {
  if (!TIER.props || !REAL.on || typeof document === 'undefined') return Promise.resolve();
  const now = Promise.all([load('props', 12000), load('wild', 12000), load('lean', 12000)]);
  load('house', 60000); load('things', 60000); load('more', 60000);   // (for indoors: nobody waits for them)
  return now.then(() => { for (const k in LIB) if (k.startsWith('lean ') && LIB[k.slice(5)]) { const near = []; LIB[k.slice(5)].traverse(m => m.isMesh && near.push(m.material)); let i = 0; LIB[k].traverse(m => { if (m.isMesh) m.material = near[i++] || near[0]; }); } });   // (the lean ones wear the near ones' pictures)
}
/* a good many things of many kinds, each kind drawn at once: put(name, …) them, then done(group) */
export class Things {
  constructor() { this.by = new Map(); this.zone = null; }   // zone(x, z, y): which room of a big house (each then drawn, or not, by itself)
  /* size: a number (times its real size) or [w, h, d] in metres, null for "as the others make it"; color: a tint */
  put(name, x, y, z, ry = 0, size = 1, color = null, rx = 0, rz = 0) {
    const S = SIZE[name]; if (!S) return false; let s = size;
    if (Array.isArray(s)) { const f = s.map((v, i) => v == null ? null : v / S.getComponent(i)), k = f.filter(v => v != null), m = k.reduce((a, b) => a + b, 0) / k.length; s = f.map(v => v == null ? m : v); } else s = [s, s, s];
    if (!this.by.has(name)) this.by.set(name, []);
    this.by.get(name).push([new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(...s)), color]); return true;
  }
  done(group, { shadow = true, solid = false } = {}) {
    const out = [], c = new THREE.Color(), M = new THREE.Matrix4();
    const sets = []; for (const [name, all] of this.by) { const Z = new Map(); for (const q of all) { const e = q[0].elements, z = this.zone ? this.zone(e[12], e[14], e[13]) : ''; if (!Z.has(z)) Z.set(z, []); Z.get(z).push(q); } for (const [z, L] of Z) sets.push([name, z, L]); }
    for (const [name, zone, L] of sets) LIB[name].traverse(m => {
      if (!m.isMesh) return;
      const k = new THREE.InstancedMesh(m.geometry, m.material, L.length);
      L.forEach(([mat, col], i) => { k.setMatrixAt(i, M.multiplyMatrices(mat, m.matrixWorld)); k.setColorAt(i, col == null ? c.setScalar(1) : c.set(col)); });
      k.name = 'thing ' + name; k.userData.zone = zone; k.userData.small = Math.max(SIZE[name].x, SIZE[name].y, SIZE[name].z) < 0.45; k.castShadow = shadow; k.receiveShadow = true; k.userData.keepFacets = k.userData.noOutline = true; if (!solid) k.userData.noSolid = true; k.computeBoundingSphere(); group.add(k); out.push(k);
    });
    this.by.clear(); return out;
  }
}
export function prop(name, { s = 1, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0 } = {}) {
  if (!LIB[name]) return null;
  const o = LIB[name].clone(); o.scale.multiplyScalar(s); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o;
}
/* a heap of one thing: many of it, drawn at once */
export function heap(name, spots) {   // spots: [x, y, z, size]
  let src = null; if (LIB[name]) LIB[name].traverse(m => { if (m.isMesh && !src) src = m; });
  if (!src) return null;
  const k = new THREE.InstancedMesh(src.geometry, src.material, spots.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), r = mulberry32(spots.length * 7 + name.length), c = new THREE.Color();
  spots.forEach(([x, y, z, s], i) => { q.setFromEuler(e.set((r() - 0.5) * 1.2, r() * 6.28, (r() - 0.5) * 1.2)); k.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s))); k.setColorAt(i, c.setScalar(0.82 + r() * 0.3)); });
  k.castShadow = k.receiveShadow = true; k.userData.keepFacets = k.userData.noOutline = k.userData.noSolid = true; k.computeBoundingSphere(); return k;
}
/* what a market stall sells, laid out on a table top (3 × 1.4 m, its top at y = 0) */
export function wares(kind) {
  if (!propsOn()) return null;
  const g = new THREE.Group(), r = mulberry32(400 + kind), F = ['apple', 'pomegranate', 'pear', 'lime'], SZ = { apple: 1.25, pomegranate: 1.1, pear: 1.1, lime: 1.4 };
  for (let k = 0; k < 3; k++) {
    const x = -0.98 + k * 0.98, f = F[(kind + k) % 4], spots = [];
    if ((kind + k) % 3 === 2) {   // a crate on its side, spilling
      g.add(prop('crate', { s: 0.62, x, z: 0.1, ry: 0.1 + (r() - 0.5) * 0.4 }));
      for (let i = 0; i < 9; i++) spots.push([x + (r() - 0.5) * 0.5, 0.29 + r() * 0.03, 0.1 + (r() - 0.5) * 0.3, SZ[f]]);
    } else {   // a basket, heaped
      g.add(prop('basket', { s: 1.15, x, z: 0.05, ry: r() * 6 }));
      for (let L = 0; L < 3; L++) for (let i = 0, n = [9, 6, 3][L]; i < n; i++) { const a = i / n * 6.283 + L, d = [0.17, 0.1, 0.05][L]; spots.push([x + Math.cos(a) * d, 0.17 + L * 0.06, 0.05 + Math.sin(a) * d, SZ[f]]); }
    }
    for (let i = 0; i < 3; i++) spots.push([x + (r() - 0.5) * 0.7, 0.0, 0.5 + r() * 0.12, SZ[f]]);   // a few set out in front
    g.add(heap(f, spots));
  }
  g.add(prop('jug', { s: 1.2, x: 1.32, z: -0.42, ry: 2 }), prop('bowl', { s: 1.3, x: -0.5, z: -0.45 }));
  return g;
}
/* an awning: woven cloth that sags between its poles, with a scalloped edge hanging down in front */
export function awning(color, w = 3.5, d = 2.1) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d'), r = mulberry32(color);
  c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#e9dcc0'; for (let i = 0; i < 8; i += 2) c.fillRect(i * 32, 0, 32, 64);
  const col = '#' + new THREE.Color(color).getHexString(); c.fillStyle = col; for (let i = 1; i < 8; i += 2) c.fillRect(i * 32, 0, 32, 64);
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '30,20,10' : '255,250,235'},${r() * 0.07})`; r() < 0.5 ? c.fillRect(r() * 256, 0, 1, 64) : c.fillRect(0, r() * 64, 256, 1); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const nx = 40, nz = 12, P = [], U = [], I = [];
  for (let j = 0; j <= nz + 2; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = Math.min(1, j / nz), x = (u - 0.5) * w, sag = Math.sin(u * Math.PI) * 0.1 * (0.35 + v) + Math.sin(v * Math.PI) * 0.13 + 0.02 * Math.sin(u * 23 + v * 4);
    let y = -sag, z = (v - 0.5) * d;
    if (j > nz) { const f = (j - nz) / 2; y -= f * (0.2 + 0.09 * Math.abs(Math.sin(u * Math.PI * 8))); z += 0.03 * f + 0.02 * Math.sin(u * 40) * f; }
    P.push(x, y, z); U.push(u, v);
  }
  for (let j = 0; j < nz + 2; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: t, side: THREE.DoubleSide, gradientMap: ramp() })); m.userData.noOutline = m.userData.keepFacets = true; m.castShadow = m.receiveShadow = true; return m;
}

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Real trees and plants.

   The trees are grown in Blender out of pictures of real branches
   (tools/foliage/, from Poly Haven scans, CC0), light enough for a
   browser. Each stands in the world at one of three levels:
     near   bark you can walk round and a full crown of branches,
     mid    the same tree with fewer, bigger sprays,
     far    a picture of it that turns to face you.
   A region plants them with forest(scene).put(kind, x, y, z, height,
   colour). Anything still built the old way out of leafy balls and
   cones (hedges, the colossi, the jungle) is re-dressed in the same
   real leaves by smooth.js, through leafPuff() / firCone().

   Turn it all off in the settings ("Realistic look") and the painted
   look comes back, exactly as it was.
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mulberry32 } from './util.js';
import { TIER } from './tier.js';

export const REAL = { on: true, trees: false };   // trees: the grown trees arrived, so nobody needs to build the old ones
export const NO_PUT = { put() { return -1; } };       // takes a leafy ball's place (its dice are still thrown, so every world keeps its layout)
try { if (JSON.parse(localStorage.getItem('torcain-opts') || '{}').real === false) REAL.on = false; } catch (e) { /* private mode */ }

export const FOLIAGE = { near: TIER.near, mid: TIER.mid };   // metres: where one level hands over to the next
const T = { value: 0 };
const base = new URL('../assets/foliage/', import.meta.url).href;
const L = typeof document !== 'undefined' ? new THREE.TextureLoader() : null;
const tex = (url, flipY = true) => {
  if (!L) return null;
  const t = L.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = TIER.maps; t.flipY = flipY; return t;
};
let _leaf, _ground, _far;
const leafTex = () => _leaf || (_leaf = tex(base + 'leaves.webp'));
export const groundTex = () => _ground || (_ground = tex(base + 'ground.webp'));
/* one of four clouds, baked as light really falls through vapour (tools/foliage/clouds.py) */
let _clouds;
export function cloudPicture(k) {
  if (!_clouds) { _clouds = [0, 1, 2, 3].map(i => { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(0.5, 0.496); t.offset.set((i % 2) * 0.5, i < 2 ? 0.502 : 0.002); return t; }); new THREE.ImageLoader().load(base + 'clouds.webp', im => { for (const t of _clouds) { t.image = im; t.needsUpdate = true; } }); }
  return _clouds[k % 4];
}
const farTex = () => _far || (_far = tex(base + 'far.webp'));

/* ---------------- the leaf material ----------------
   Cut-out pictures of leaves, lit as the round crown they belong to and not as flat cards; darker down inside the
   crown, with the sun glowing through when you look toward it. A tree's colour (green, gold, red) tints the real leaf.
   aLeaf = (how much light reaches it, how far it sways, its own beat). */
const LEAF_FRAG = (mean, tint) => `
  #ifdef USE_MAP
    vec4 lfT = texture2D(map, vMapUv);
    vec2 lfPx = vMapUv * vec2(textureSize(map, 0)); vec2 lfDx = dFdx(lfPx), lfDy = dFdy(lfPx);
    float lfMip = max(0.0, 0.5 * log2(max(dot(lfDx, lfDx), dot(lfDy, lfDy))));
    lfT.a *= 1.0 + lfMip * 0.28;                                   // a crown far off keeps its fullness
    float lfLum = dot(lfT.rgb, vec3(0.3, 0.59, 0.11)) / ${mean};
    diffuseColor.b = min(diffuseColor.b, max(diffuseColor.r, diffuseColor.g) * 0.42); diffuseColor.r = max(diffuseColor.r, diffuseColor.g * 0.42);   // the greens of leaves, which are never teal
    lfLum = min(lfLum, 1.9);
    float lfGreen = smoothstep(-0.02, 0.05, lfT.g - max(lfT.r, lfT.b) * 0.92);   // leaf, not twig
    vec3 lfC = 1.45 * mix(lfT.rgb * 1.7, diffuseColor.rgb * lfLum, ${tint} * mix(0.25, 1.0, lfGreen));
    diffuseColor = vec4(lfC, lfT.a);
  #endif`;
export function leafMaterial({ color = 0xffffff, map = leafTex(), mean = '0.105', tint = '0.72', extra = null, key = 'leaf', attr = true } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide });
  if (color && color.isColor) m.color = color; else m.color.set(color);
  m.onBeforeCompile = sh => {
    sh.uniforms.uLfT = T;
    sh.vertexShader = `uniform float uLfT; varying float vLfAo; ${attr ? 'attribute vec3 aLeaf;' : ''}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLfAo = ${attr ? 'aLeaf.x' : '1.0'};
      ${attr ? `{ vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
        #endif
        float ph = uLfT * 1.2 + ip.x * 0.11 + ip.z * 0.07, gust = 0.6 + 0.4 * sin(uLfT * 0.37 + ip.x * 0.02 + ip.z * 0.03);
        transformed.xz += (vec2(sin(ph), cos(ph * 0.8)) * 0.045 + vec2(sin(ph * 3.1 + aLeaf.z * 40.0), cos(ph * 2.7 + aLeaf.z * 31.0)) * 0.028) * gust * aLeaf.y * uLfSway;
        transformed.y += sin(ph * 2.3 + aLeaf.z * 50.0) * 0.02 * gust * aLeaf.y * uLfSway; }` : ''}`);
    sh.uniforms.uLfSway = { value: key === 'leaf' ? 1 : 0.35 };
    sh.vertexShader = 'uniform float uLfSway;\n' + sh.vertexShader;
    sh.fragmentShader = 'varying float vLfAo;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', LEAF_FRAG(mean, tint))
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= vLfAo; reflectedLight.directDiffuse *= mix(0.45, 1.0, vLfAo);
        #if NUM_DIR_LIGHTS > 0
          float lfB = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 3.0);
          float lfS = clamp(dot(normal, directionalLights[0].direction) * 0.5 + 0.6, 0.0, 1.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.1, 0.55) * directionalLights[0].color * (0.05 + 0.3 * lfB) * lfS * vLfAo;
        #endif`);
    if (extra) extra(sh);
  };
  m.customProgramCacheKey = () => 'fl-' + key;
  return m;
}

/* ---------------- real leaves for the old balls and cones ---------------- */
function cards(list, cellRow) {   // [centre, up, side, w, h, normal fn, ao]
  const P = [], N = [], U = [], A = [], I = [], r = mulberry32(list.length * 7 + cellRow), v = new THREE.Vector3();
  for (const [c, up, side, w, h, nf, ao] of list) {
    const b = P.length / 3, col = Math.floor(r() * 4), ph = r();
    for (const [i, j] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      v.copy(c).addScaledVector(side, i * w).addScaledVector(up, j * h); P.push(v.x, v.y, v.z);
      const n = nf(v); N.push(n.x, n.y, n.z); U.push((col + 0.02 + (i + 0.5) * 0.96) / 4, 1 - (cellRow + 0.98 - (j + 0.5) * 0.96) / 3); A.push(ao(v), 0.4 + j * 0.6, ph);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I);
  g.computeBoundingSphere(); return g;
}
const geoCache = new Map();
/* a ball of leaves, radius 1 */
export function leafPuff(full) {
  const lean = full === 'lean'; if (lean) full = false;   // (lean: for far off, a few great sprays)
  const key = 'p' + (lean ? 'lean' : full); if (geoCache.has(key)) return geoCache.get(key);
  const r = mulberry32(91), n = lean ? 15 : full ? 46 : 22, out = [], q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, s = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s), rr = 0.5 + r() * 0.28;
    const up = d.clone().multiplyScalar(0.9).add(new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.5).multiplyScalar(1.1)).normalize();
    const side = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(up).normalize(), w = (lean ? 1.42 : full ? 0.95 : 1.25) * (0.85 + r() * 0.4);
    out.push([d.multiplyScalar(rr), up, side, w, w, v => q.copy(v).add(new THREE.Vector3(0, 0.25, 0)).normalize(), v => Math.min(1, 0.3 + 0.6 * Math.pow(Math.min(1.1, v.length()), 1.5) + 0.12 * v.y)]);
  }
  const g = cards(out, 0); geoCache.set(key, g); return g;
}
/* a cone of fir branches, radius 1 at the foot, height 1, centred like three's own cone */
export function firCone(lean) {
  const key = lean ? 'cl' : 'c', big = lean ? 1.55 : 1; if (geoCache.has(key)) return geoCache.get(key);
  const r = mulberry32(17), out = [], q = new THREE.Vector3(), n = lean ? 20 : 64;
  for (let i = 0; i < n; i++) {
    const t = Math.pow(i / n, 1.15), y = -0.5 + t * 0.97, R = (1 - t) * (0.85 + r() * 0.3) + 0.06, a = i * 2.39996 + r() * 0.4, o = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), s0 = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const up = o.clone().add(new THREE.Vector3(0, -0.05 + t * 0.35, 0)).normalize(), roll = i % 2 ? 0.25 : 1.1, side = s0.clone().multiplyScalar(Math.cos(roll)); side.y += Math.sin(roll) * 0.35;
    out.push([new THREE.Vector3(0, y, 0).addScaledVector(up, R * 0.5), up, side, R * 1.15 * big, R * (lean ? 1.2 : 1), v => q.set(v.x, 0.35, v.z).normalize(), v => Math.min(1, 0.32 + 0.7 * Math.hypot(v.x, v.z) / (R + 0.1))]);
  }
  const g = cards(out, 1); geoCache.set(key, g); return g;
}

/* one long frond, standing where a stretched cone stood (1 wide each way, 1 tall, bent a little) */
export function frondCard() {
  if (geoCache.has('f')) return geoCache.get('f');
  const g = new THREE.PlaneGeometry(2, 1, 1, 4), p = g.attributes.position, u = g.attributes.uv, a = [], n = [];
  for (let i = 0; i < p.count; i++) { const t = u.getY(i); p.setZ(i, (t * t - t) * 1.2); a.push(0.6 + 0.4 * t, t, 0.3); n.push(0, 0.8, 0.6); u.setXY(i, (5.02 + u.getX(i) * 0.96) / 8, 0.49 * t + 0.006); }
  g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geoCache.set('f', g); return g;
}

/* ---------------- the forests ---------------- */
const KINDS = ['broad0', 'broad1', 'broad2', 'broad3', 'fir0', 'fir1', 'fir2', 'fir3'];
const LIB = {};   // broad0..3, fir0..3 → [near bark, near leaf, mid bark, mid leaf]
let libDone; const libReady = new Promise(r => { libDone = r; });
if (REAL.on && typeof document !== 'undefined') {
  leafTex(); groundTex(); farTex();
  const give = setTimeout(libDone, 9000);
  new GLTFLoader().load(base + 'trees.glb', g => {
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const m = /(broad\d|fir\d)_(\d)_(bark|leaf)/.exec(o.name) || /(broad\d|fir\d)_(\d)_(bark|leaf)/.exec(o.parent.name); if (!m) return;
      const c = o.geometry.attributes.color, a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { a[i * 3] = c.getX(i); a[i * 3 + 1] = c.getY(i); a[i * 3 + 2] = c.getZ(i); }
      o.geometry.deleteAttribute('color'); o.geometry.setAttribute('aLeaf', new THREE.BufferAttribute(a, 3));
      (LIB[m[1]] = LIB[m[1]] || [])[+m[2] * 2 + (m[3] === 'leaf' ? 1 : 0)] = o.geometry;
    });
    clearTimeout(give); libDone();
  }, undefined, e => { console.warn('trees.glb did not load', e); clearTimeout(give); libDone(); });
} else libDone();
export const foliageReady = libReady.then(() => { REAL.trees = REAL.on && KINDS.every(k => LIB[k] && LIB[k].filter(Boolean).length === 4); });

function barkMaterial() {
  const tx = new URL('../assets/tex/', import.meta.url).href, a = tex(tx + 'bark_a.jpg', false), n = L.load(tx + 'bark_n.jpg');
  for (const t of [a, n]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  const m = new THREE.MeshLambertMaterial({ map: a, normalMap: n, color: 0xe8dcd0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 aLeaf; varying float vLfAo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLfAo = aLeaf.x;');
  };
  return m;
}
/* the far picture: turned to face you about its own upright, lit as a round tree */
function farMaterial() {
  return leafMaterial({ map: farTex(), mean: '0.115', key: 'far', attr: false, extra: sh => {
    sh.vertexShader = 'attribute float aCell; varying vec2 vFarUv;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
        vec3 fC = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; float fS = length(instanceMatrix[1].xyz), fW = length(instanceMatrix[0].xyz);
        vec2 fD = normalize(cameraPosition.xz - fC.xz + 1e-4); vec3 fR = vec3(fD.y, 0.0, -fD.x);
        vec3 objectNormal = normalize(fR * position.x * 2.4 + vec3(0.0, position.y - 0.25, 0.0) + vec3(fD.x, 0.0, fD.y) * 0.55);`)
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * objectNormal;')
      .replace('#include <project_vertex>', `
        float fM = aCell < 7.5 ? 1.0 : -1.0, fK = mod(aCell, 8.0), fH = fK < 3.5 ? 14.0 : 14.5;
        vec4 fP = vec4(fC + fR * position.x * fH * fW + vec3(0.0, position.y * fH * fS, 0.0), 1.0);
        vMapUv = vec2((mod(fK, 4.0) + 0.5 + position.x * fM * 0.985) / 4.0, 1.0 - (floor(fK / 4.0) + 1.0 - position.y * 0.985) / 2.0);
        vec4 mvPosition = viewMatrix * fP; gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = fP;');
  } });
}

let MATS = null;
export function forest(scene) {
  const list = [], up = new THREE.Vector3(0, 1, 0);
  const group = new THREE.Group(); group.userData.noSolid = true; group.userData.moves = false; group.name = 'forest'; scene.add(group);
  let sets = null, farMesh = null; const last = new THREE.Vector3(1e9, 0, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), rng = mulberry32(4242);
  const mark = m => { m.userData.keepFacets = m.userData.noSolid = m.userData.noOutline = true; m.frustumCulled = false; group.add(m); return m; };
  function build() {
    MATS = MATS || { bark: barkMaterial(), leaf: leafMaterial({ mean: '0.105' }), far: farMaterial() };
    const per = KINDS.map(() => 0); for (const t of list) per[t.k]++;
    sets = KINDS.map((k, i) => {
      const L4 = LIB[k]; if (!L4 || !per[i]) return null;
      const cap = Math.min(per[i], 700);
      return [0, 1].map(l => [0, 1].map(j => {
        const m = mark(new THREE.InstancedMesh(L4[l * 2 + j], j ? MATS.leaf : MATS.bark, cap)); m.castShadow = true; m.receiveShadow = true; m.count = 0;
        if (j) m.setColorAt(0, new THREE.Color(1, 1, 1));
        return m;
      }));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1));
    farMesh = mark(new THREE.InstancedMesh(g, MATS.far, list.length)); farMesh.count = 0; farMesh.receiveShadow = false; farMesh.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  function relay(cam) {
    const N2 = FOLIAGE.near ** 2, M2 = FOLIAGE.mid ** 2, cell = farMesh.geometry.attributes.aCell; let f = 0;
    for (const S of sets) if (S) for (const l of S) for (const m of l) m.count = 0;
    for (const t of list) {
      const d = (t.x - cam.x) ** 2 + (t.z - cam.z) ** 2, S = sets[t.k], l = d < N2 ? 0 : d < M2 ? 1 : 2;
      if (l < 2 && S && S[l][0].count < S[l][0].instanceMatrix.count) {
        const i = S[l][0].count; for (const m of S[l]) { m.setMatrixAt(i, t.m); m.count = i + 1; } S[l][1].setColorAt(i, t.c);
      } else { farMesh.setMatrixAt(f, t.m); farMesh.setColorAt(f, t.c); cell.setX(f, t.k + (t.flip ? 8 : 0)); f++; }
    }
    farMesh.count = f; cell.needsUpdate = true;
    for (const S of [...sets, [[farMesh]]]) if (S) for (const l of S) for (const m of l) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  // drawn always, draws nothing: hears of every frame and where the camera is
  const tick = mark(new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Array(9).fill(0), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })));
  tick.renderOrder = -999;
  tick.onBeforeRender = (r, sc, camera) => {
    T.value = (performance.now() / 1000) % 3600;
    if (!camera.isPerspectiveCamera || !REAL.trees || !list.length) return;
    if (!sets) build();
    if (last.distanceToSquared(camera.position) > 16) { last.copy(camera.position); relay(camera.position); }
  };
  return {
    list,
    /* kind: 'broad' or 'fir'; h: how tall it stands; wide: broader or slimmer than its kind */
    put(kind, x, y, z, h, color, wide = 1) {
      const k = (kind === 'fir' ? 4 : 0) + Math.floor(rng() * 4), sc = h / (kind === 'fir' ? 14.2 : 9.6);
      m4.compose(p.set(x, y - 0.12 * sc, z), q.setFromAxisAngle(up, rng() * 6.283), s.set(sc * wide, sc, sc * wide));
      const c = new THREE.Color(color), hs = {}; c.getHSL(hs); c.setHSL(hs.h, hs.s * 0.82, Math.min(0.5, hs.l * (0.86 + rng() * 0.26)));
      list.push({ k, x, z, m: m4.clone(), c, flip: rng() < 0.5 });
    },
  };
}

/* ---------------- grass and wildflowers ----------------
   A clump: three crossed pictures of real grass. Which plant it is comes from where it stands. */
export function clumpGeometry() {
  if (geoCache.has('g')) return geoCache.get('g');
  const P = [], U = [], C = [], N = [], I = [];
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI + 0.2, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = P.length / 3, o = (k - 1) * 0.12;
    P.push(-c - s * o, 0, -s + c * o, c - s * o, 0, s + c * o, c - s * o, 1, s + c * o, -c - s * o, 1, -s + c * o); U.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let i = 0; i < 4; i++) { N.push(0, 1, 0); C.push(i < 2 ? 0.45 : 1, i < 2 ? 0 : 1, k / 3); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  geoCache.set('g', g); return g;
}
/* vertexMove: the meadow's own wind and parting (terrain.js), written on 'transformed' and mvPosition as it always was */
export function grassMaterial(uniforms, project, key) {
  return leafMaterial({ map: groundTex(), mean: '0.105', tint: '0.6 * vPlant', key, extra: sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'uniform float uTime; uniform vec3 uCam; uniform vec3 uWho; uniform float uFar; varying float vPlant;\nfloat gH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' + sh.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vec2 gP = instanceMatrix[3].xz; float gR = gH(floor(gP * 50.0)), gBed = sin(gP.x * 0.31 + sin(gP.y * 0.23) * 2.0) * sin(gP.y * 0.27 + 1.3);
        bool gFl = gR < 0.012 + 0.10 * smoothstep(0.55, 0.95, gBed);
        float gK = floor(gH(floor(gP * 50.0) + 7.0) * (gFl ? 5.0 : 8.0)); vPlant = gFl ? 0.15 : 1.0;
        vMapUv = vec2((gK + 0.01 + uv.x * 0.98) / 8.0, 1.0 - ((gFl ? 2.0 : 1.0) - 0.018 - uv.y * 0.97) / 2.0);`)
      .replace('#include <project_vertex>', project);
    sh.fragmentShader = 'varying float vPlant;\n' + sh.fragmentShader;
  } });
}

/* the crown of a fire tree: the same real leaves, burning. balls: [x, y, z, radius, colour] — each leafy ball it was made
   of becomes a drift of sprays, bright inside and darker at the edges, that sways with the rest */
export function emberCrown(balls, per = 9, glow = 0x7a2204, lite = false) {
  const m = leafMaterial({ key: 'puff', tint: '0.95', mean: '0.12' }), r = mulberry32(balls.length * 13 + 5); m.emissive.set(glow);
  const k = new THREE.InstancedMesh(leafPuff(!lite), m, balls.length * per), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), v = new THREE.Vector3(), s = new THREE.Vector3();
  let n = 0;
  for (const [x, y, z, R, col, flat = 0.8] of balls) for (let i = 0; i < per; i++) {
    const u = r() * 2 - 1, a = r() * 6.283, w = Math.sqrt(1 - u * u), d = R * (0.35 + 0.6 * r()), S = R * (0.36 + r() * 0.16);
    M.compose(v.set(x + Math.cos(a) * w * d, y + u * d * flat, z + Math.sin(a) * w * d), q.setFromEuler(e.set(r() * 0.6, r() * 6.283, r() * 0.6)), s.set(S, S * 0.85, S));
    k.setMatrixAt(n, M); k.setColorAt(n++, c.set(col).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.6) * 0.16));
  }
  k.castShadow = k.receiveShadow = true; k.userData.keepFacets = k.userData.noOutline = k.userData.noSolid = true; k.computeBoundingSphere(); return k;
}

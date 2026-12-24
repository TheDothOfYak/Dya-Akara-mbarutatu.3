// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Real things: crates, baskets, barrels, fruit, stumps, scanned
   from real ones (Poly Haven, CC0; packed by tools/props/pack.py).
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

const LIB = {};
export const propsOn = () => !!LIB.crate;
export function loadProps() {
  if (!TIER.props || !REAL.on || typeof document === 'undefined') return Promise.resolve();
  return new Promise(ok => {
    const give = setTimeout(ok, 9000);
    new GLTFLoader().load(new URL('../assets/models/props.glb', import.meta.url).href, g => {
      for (const o of [...g.scene.children]) {
        o.traverse(m => {
          if (!m.isMesh) return;
          const s = m.material, t = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.82, metalness: 0, color: 0xffffff, emissive: s.emissive || 0, emissiveMap: s.emissiveMap || null });
          t.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= 1.75;'); };   // lit in the shade as the world round it is
          t.customProgramCacheKey = () => 'prop';
          for (const x of [t.map, t.normalMap]) if (x) x.anisotropy = 8;
          m.material = t; m.castShadow = m.receiveShadow = true; m.userData.keepFacets = m.userData.noOutline = true;
        });
        o.position.set(0, 0, 0); LIB[o.name] = o;
      }
      clearTimeout(give); ok();
    }, undefined, e => { console.warn('props.glb did not load', e); clearTimeout(give); ok(); });
  });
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

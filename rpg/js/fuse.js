// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Fusing what stands still. A house is made of fifty parts, and a
   city of forty houses asked the computer to draw two thousand
   things a frame. Once a house is finished (smooth.js has been over
   its shapes) its parts are cast into a handful: one for everything
   of the same make, each part's colour kept in the casting. It looks
   the same and costs a tenth as much to ask for.

   still(group): this one never moves again, nor do its parts (a part
   that does carries userData.live, and is left alone). The parts
   themselves stay where they were, unseen, for solid.js to bump
   into. Small trim is cast apart, and put away when it is far off.
   ============================================================ */
import * as THREE from 'three';
import { REAL } from './foliage.js';

const waiting = [], cast = [], SMALL = 0.8, NEAR = 85, KNOWN = new Set(['position', 'normal', 'uv', 'color', 'aTone']);
export function still(group) { if (REAL.on) waiting.push({ group, n: 0 }); return group; }

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _v = new THREE.Vector3(), _s = new THREE.Sphere();
const white = new THREE.Color(1, 1, 1);
/* materials that differ in nothing but colour are of one make */
function make(mat) {
  if (!mat.isMeshToonMaterial || mat.map || mat.alphaMap || mat.emissiveMap || mat.transparent || mat.userData.live || (mat.emissive.getHex() && mat.emissiveIntensity) || Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile') || Object.prototype.hasOwnProperty.call(mat, 'onBeforeRender')) return null;
  return [JSON.stringify(mat.defines || {}), mat.side, mat.gradientMap ? mat.gradientMap.uuid : 0, mat.flatShading, mat.fog, mat.polygonOffset, mat.depthWrite].join('|');
}
const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
const heavy = o => { const f = o.userData.smFrom; return !!(f && f.attributes && f.attributes.normal && o.geometry.type !== 'none' && tris(o.userData._hi && o.userData._hi.isBufferGeometry ? o.userData._hi : o.geometry) > Math.max(4000, tris(f) * 8)); };
function fuse(group) {
  const B = new Map(); group.updateWorldMatrix(true, true); _inv.copy(group.matrixWorld).invert();
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.name === 'outline' || !o.visible || Array.isArray(o.material) || o.layers.mask === 0 || !o.geometry.attributes.normal) return;
    for (let q = o; q && q !== group; q = q.parent) if (q.userData.live || !q.visible) return;
    if (Object.keys(o.geometry.attributes).some(k => !KNOWN.has(k)) || o.renderOrder || o.material.transparent) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    _m.multiplyMatrices(_inv, o.matrixWorld); const small = _s.copy(g.boundingSphere).applyMatrix4(_m).radius < SMALL, kind = make(o.material);
    const key = (kind || o.material.uuid) + (o.castShadow ? 'S' : '') + (o.receiveShadow ? 'R' : '') + (small ? 's' : heavy(o) ? 'H' : ''); let b = B.get(key); if (!b) B.set(key, b = { kind, mat: o.material, cast: o.castShadow, recv: o.receiveShadow, small, parts: [] });
    b.parts.push({ o, m: _m.clone() });
  });
  // a roof of real shingles: seen near to; a plain one lies under it, throws the shadow for both, and is all there is from afar
  const jobs = []; for (const [k, b] of B) if (k.endsWith('H')) jobs.push({ ...b, lite: true }, { ...b, cast: false, near: true }); else jobs.push(b);
  const made = [], shape = o => o.userData._hi && o.userData._hi.isBufferGeometry ? o.userData._hi : o.geometry;   // (detail.js may have lent a far part its plainer shape)
  for (const b of jobs) {
    const full = o => b.lite ? o.userData.smFrom : shape(o);
    if (b.parts.length < 2 && !b.lite && !b.near) continue;
    let V = 0, I = 0, tone = false, uv = !!b.mat.map; for (const { o } of b.parts) { const g = full(o); V += g.attributes.position.count; I += g.index ? g.index.count : g.attributes.position.count; if (g.attributes.aTone) tone = true; }
    const paint = !!b.kind || b.mat.vertexColors, P = new Float32Array(V * 3), N = new Float32Array(V * 3), C = paint ? new Float32Array(V * 3) : null, T = tone ? new Float32Array(V) : null, U = uv ? new Float32Array(V * 2) : null, X = V > 65535 ? new Uint32Array(I) : new Uint16Array(I); let v0 = 0, i0 = 0;
    for (const { o, m } of b.parts) {
      const g = full(o), A = g.attributes, n = A.position.count, col = b.kind ? o.material.color : white, own = o.material.vertexColors && A.color; _n3.getNormalMatrix(m);
      for (let i = 0; i < n; i++) {
        _v.fromBufferAttribute(A.position, i).applyMatrix4(m).toArray(P, (v0 + i) * 3); _v.fromBufferAttribute(A.normal, i).applyMatrix3(_n3).normalize().toArray(N, (v0 + i) * 3);
        if (C) { const k = (v0 + i) * 3; C[k] = col.r * (own ? own.getX(i) : 1); C[k + 1] = col.g * (own ? own.getY(i) : 1); C[k + 2] = col.b * (own ? own.getZ(i) : 1); }
        if (T && A.aTone) T[v0 + i] = A.aTone.getX(i); if (U && A.uv) { U[(v0 + i) * 2] = A.uv.getX(i); U[(v0 + i) * 2 + 1] = A.uv.getY(i); }
      }
      const c = g.index ? g.index.count : n, turned = m.determinant() < 0;
      for (let i = 0; i < c; i += 3) { const a = g.index ? g.index.getX(i) : i, d = g.index ? g.index.getX(i + 1) : i + 1, e = g.index ? g.index.getX(i + 2) : i + 2; X[i0++] = v0 + a; X[i0++] = v0 + (turned ? e : d); X[i0++] = v0 + (turned ? d : e); }
      v0 += n; o.layers.mask = 0; o.updateMatrix(); o.matrixAutoUpdate = false;   // (still there for solid.js; no camera draws it)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (T) g.setAttribute('aTone', new THREE.BufferAttribute(T, 1)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.setIndex(new THREE.BufferAttribute(X, 1));
    let mat = b.mat; if (b.kind) { mat = SHARED.get(b.kind); if (!mat) { mat = b.mat.clone(); mat.defines = Object.assign({}, b.mat.defines); mat.color.set(0xffffff); mat.vertexColors = true; SHARED.set(b.kind, mat); } }
    const M = new THREE.Mesh(g, mat); M.name = 'fused'; M.castShadow = b.cast; M.receiveShadow = b.recv; Object.assign(M.userData, { noSolid: true, noOutline: true, keepFacets: true, small: b.small || b.near }); made.push(M);
  }
  for (const M of made) group.add(M);
  if (!made.length) return;
  const at = new THREE.Vector3(); let k = 0; for (const b of B.values()) for (const { o } of b.parts) { at.add(_v.setFromMatrixPosition(o.matrixWorld)); k++; }
  cast.push({ group, small: made.filter(M => M.userData.small), at: at.multiplyScalar(1 / k) });
}
/* loose pieces of a land that never move (a wall's battlements, lamp posts, a stair): those of these materials, or marked
   userData.still, are gathered by the block they stand in and cast like a house. Call it once the land is built */
export function stillLoose(scene, mats = [], block = 48) {
  if (!REAL.on) return; const M = new Set(mats), cells = new Map();
  for (const o of [...scene.children]) {
    if (!o.isMesh || o.isInstancedMesh || !(o.userData.still || M.has(o.material))) continue;
    const k = Math.floor(o.position.x / block) + ',' + Math.floor(o.position.z / block); let g = cells.get(k); if (!g) { cells.set(k, g = new THREE.Group()); g.name = 'loose'; scene.add(g); } g.add(o);
  }
  for (const g of cells.values()) still(g);
}
const SHARED = new Map();   // one material for all of a make, in every house

/* called each frame before drawing, once the shapes are final: a few houses at a time */
export function fuseSome(camera) {
  let left = 5;
  for (let i = 0; i < waiting.length && left; i++) {
    const w = waiting[i]; if (++w.n < 4) continue;
    let q = w.group; while (q.parent) q = q.parent; if (!q.isScene) { if (w.n > 4000) waiting.splice(i--, 1); continue; }
    waiting.splice(i--, 1); fuse(w.group); left--;
  }
  if (camera) for (const c of cast) if (c.small.length) { const d = c.at.distanceTo(camera.position), on = d < (c.small[0].visible ? NEAR + 6 : NEAR); if (on !== c.small[0].visible) for (const M of c.small) M.visible = on; }
}
/* a land put away: forget its houses */
export function forgetFused(scene) { for (let i = cast.length - 1; i >= 0; i--) { let q = cast[i].group; while (q.parent) q = q.parent; if (q === scene) cast.splice(i, 1); } }

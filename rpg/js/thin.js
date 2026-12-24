// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Woods that thin with distance. A land's pines and bushes are one
   great batch of leafy cones and balls, and every one of them, a
   kilometre off or not, was drawn leaf by leaf, twice over (once for
   the shadows). Here a batch is dealt out again each few steps you
   take: near you as it is; further off in fewer, larger sprays; and
   past where shadows reach, casting none.
   The batch itself stays where it was, unseen, still the truth of
   where everything stands.
   ============================================================ */
import * as THREE from 'three';
import { TIER, FULL } from './tier.js';

const fields = [], NEAR = FULL ? 60 : 30, CAST = TIER.shadowSpan * 1.5, STEP = 7, _p = new THREE.Vector3(), _c = new THREE.Vector3();
/* o: an InstancedMesh; lean: the plainer shape for far off (or null: the same shape, only without a shadow) */
export function thin(o, lean, near = 1) {
  if (!o.isInstancedMesh || o.userData.thinned || o.instanceMatrix.count < 150) return;
  o.userData.thinned = true; fields.push({ o, lean, near: NEAR * near, at: new THREE.Vector3(1e9, 0, 0), v: -1, vc: -1, n: -1, parts: null });
}
function deal(f, eye) {
  const o = f.o, n = o.count, src = o.instanceMatrix.array, col = o.instanceColor && o.instanceColor.array;
  if (!f.parts) {
    o.layers.mask = 0;
    f.parts = [[o.geometry, o.castShadow], [f.lean || o.geometry, o.castShadow], [f.lean || o.geometry, false]].map(([g, cast]) => {
      const m = new THREE.InstancedMesh(g, o.material, o.instanceMatrix.count); m.castShadow = cast; m.receiveShadow = o.receiveShadow; m.frustumCulled = false; m.renderOrder = o.renderOrder; m.name = 'thin';
      if (col) m.setColorAt(0, new THREE.Color(1, 1, 1)); Object.assign(m.userData, { _proxy: true, noSolid: true, noOutline: true, keepFacets: true, thinned: true }); m._smQueued = true; m.matrixAutoUpdate = false; m.matrix.copy(o.matrix); o.parent.add(m); return m;
    });
  }
  const N2 = f.near * f.near, C2 = CAST * CAST; o.updateWorldMatrix(true, false); const still = o.matrixWorld.elements.every((v, i) => v === (i % 5 ? 0 : 1));
  const c = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const k = i * 16; if (still) _p.set(src[k + 12], 0, src[k + 14]); else _p.set(src[k + 12], src[k + 13], src[k + 14]).applyMatrix4(o.matrixWorld);
    const dx = _p.x - eye.x, dz = _p.z - eye.z, d = dx * dx + dz * dz, w = d < N2 ? 0 : d < C2 ? 1 : 2, m = f.parts[w], j = c[w]++;
    m.instanceMatrix.array.set(src.subarray(k, k + 16), j * 16); if (col) m.instanceColor.array.set(col.subarray(i * 3, i * 3 + 3), j * 3);
  }
  f.parts.forEach((m, w) => { m.count = c[w]; m.instanceMatrix.needsUpdate = true; if (col) m.instanceColor.needsUpdate = true; });
}
/* before each picture: deal again whatever you have walked away from, or whatever has been changed */
export function thinSome(camera) {
  if (!camera || !fields.length) return; camera.getWorldPosition(_c);
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i], o = f.o; let q = o, seen = true; while (q.parent) { if (!q.visible) seen = false; q = q.parent; }
    if (!q.isScene) { if (f.parts && !o.parent) fields.splice(i--, 1); continue; }
    if (f.root == null) f.root = q;
    if (f.parts) for (const m of f.parts) m.visible = o.visible && m.count > 0;
    if (!seen) continue;
    const v = o.instanceMatrix.version, vc = o.instanceColor ? o.instanceColor.version : 0;
    if (f.v !== v || f.vc !== vc || f.n !== o.count || f.at.distanceToSquared(_c) > STEP * STEP) { deal(f, _c); f.v = v; f.vc = vc; f.n = o.count; f.at.copy(_c); }
  }
}
export function forgetThinned(scene) { for (let i = fields.length - 1; i >= 0; i--) { let q = fields[i].o; while (q.parent) q = q.parent; if (q === scene) fields.splice(i, 1); } }

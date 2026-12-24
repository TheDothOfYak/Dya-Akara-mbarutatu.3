// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   What grows among the grass: ferns and broad leaves in the shade,
   drifts of flowers and dry shrubs in the open, mossy stones,
   windfallen twigs and logs. Scanned plants (wild.glb, CC0; see
   props.js), laid out square by square as the meadow is (it asks,
   terrain.js), always the same ones in the same place. The full
   game only: the light one keeps its plain wildflowers.
   ============================================================ */
import * as THREE from 'three';
import { has, sourceOf } from './props.js';
import { TIER } from './tier.js';
import { REAL } from './foliage.js';
import { fbm, smooth } from './util.js';

/* what may stand together: [weight, names, height it grows to (m), how far off it is still drawn (squares)] */
const SHADE = [[5, ['fern_0', 'fern_1', 'fern_2', 'fern_3'], 0.74, 5], [2, ['anthurium_0', 'anthurium_1', 'anthurium_2', 'anthurium_3'], 0.8, 4], [1.6, ['nettle_4', 'nettle_5', 'nettle_0'], 0.8, 3], [1.2, ['weed_0', 'weed_1', 'weed_3'], 0.24, 2], [1.3, ['twigs_0', 'twigs_1', 'twigs_2'], 0.16, 3], [0.8, ['mossrock2_0', 'mossrock2_2', 'mossrock2_4', 'mossrock2_5'], 0.55, 5], [0.35, ['stump2'], 0.55, 5], [0.3, ['log2'], 0.5, 5]];
const OPEN = [[0.9, ['shrub3_0', 'shrub3_1', 'shrub3_2', 'shrub3_3'], 1.15, 4], [0.7, ['shrub2_1', 'shrub2_2', 'shrub2_0'], 1.25, 4], [0.9, ['nettle_4', 'nettle_5'], 0.8, 3], [0.7, ['weed_0', 'weed_1', 'weed_2'], 0.16, 2], [0.5, ['mossrock2_1', 'mossrock2_3', 'mossrock2_6', 'mossrock2_0'], 0.55, 5], [0.4, ['fern_1', 'fern_3'], 0.75, 4]];
/* and the flowers, one kind to a drift */
const DRIFTS = [['periwinkle_0', 'periwinkle_1', 'periwinkle_2'], ['gazania_5', 'gazania_6', 'gazania_7'], ['ursinia_0', 'ursinia_1', 'ursinia_2'], ['empodium_0', 'empodium_1', 'empodium_2']], TALL = [0.85, 0.5, 0.55, 0.72];
const pickBy = (L, r) => { let t = 0; for (const q of L) t += q[0]; r *= t; for (const q of L) { r -= q[0]; if (r <= 0) return q; } return L[L.length - 1]; };

export function wildGrowth({ group, ok, heightAt, hash, C, shade }) {
  if (!TIER.props || !REAL.on || !has('fern_0')) return null;
  const kinds = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), t = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const lean = (x, z) => { const e = 0.6; n.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize(); return t.setFromUnitVectors(up, n); };
  const beds = (x, z) => [fbm(x * 0.075 + 9, z * 0.075 - 4, 2), fbm(x * 0.045 - 31, z * 0.045 + 12, 2)];   // how thick the undergrowth is, and whether it is a drift of flowers
  /* the grass is short where they stand thick, or you would never see them */
  const low = (x, z, light) => { const b = beds(x, z); return light < 0.72 ? 0.62 - 0.22 * smooth(0.4, 0.55, b[0]) : 1 - 0.45 * Math.max(smooth(0.46, 0.55, b[1]), smooth(0.54, 0.68, b[0])); };
  /* the plants of one square: [name, matrix, how light it stands, how far off it is drawn] */
  function square(cx, cz) {
    const out = [], N = 46;
    for (let i = 0; i < N; i++) {
      const h = k => hash(cx * 3 + 1, cz * 3 - 1, i * 11 + k + 500000), x = (cx + h(1)) * C, z = (cz + h(2)) * C; if (!ok(x, z) || !ok(x + 0.5, z) || !ok(x, z + 0.5)) continue;
      const bed = beds(x, z);
      const light = shade ? shade(x, z) : 1, dark = light < 0.72, wet = bed[0], drift = bed[1];
      let names, tall, far;
      if (!dark && drift > 0.47 && h(3) < (drift - 0.47) * 9) { const k = Math.floor(fbm(x * 0.011 + 70, z * 0.011 + 3, 1) * 13.7) % 4; names = DRIFTS[k]; tall = TALL[k]; far = 4; }
      else { if (h(4) > (dark ? 0.3 + smooth(0.4, 0.55, wet) * 0.6 : 0.1 + smooth(0.52, 0.66, wet) * 0.7)) continue; [, names, tall, far] = pickBy(dark ? SHADE : OPEN, h(5)); }
      const name = names[Math.floor(h(6) * names.length) % names.length], src = sourceOf(name); if (!src) continue;
      const rock = far === 5 && !name.startsWith('fern');
      if (rock && (heightAt(x + 1, z) - heightAt(x - 1, z)) ** 2 + (heightAt(x, z + 1) - heightAt(x, z - 1)) ** 2 > 1.2) continue;   // (nothing heavy stays on a steep bank)
      const k = tall / src.tall * (0.75 + h(7) * 0.55);
      q.setFromAxisAngle(up, h(8) * 6.283); if (rock || tall < 0.2) q.premultiply(lean(x, z));
      out.push([name, M.compose(p.set(x, heightAt(x, z) - (rock ? tall * 0.22 : 0.02), z), q, s.setScalar(k)).clone(), light * (0.85 + h(9) * 0.25), far]);
      if (DRIFTS.includes(names)) for (let j = 0; j < 3; j++) {   // flowers keep close company
        const x2 = x + (h(20 + j) - 0.5) * 1.3, z2 = z + (h(30 + j) - 0.5) * 1.3; if (!ok(x2, z2)) continue; const nm = names[(j + 1) % names.length], sr = sourceOf(nm);
        q.setFromAxisAngle(up, h(40 + j) * 6.283); out.push([nm, M.compose(p.set(x2, heightAt(x2, z2) - 0.02, z2), q, s.setScalar(tall / sr.tall * (0.6 + h(50 + j) * 0.5))).clone(), light, 3]);
      }
    }
    return out;
  }
  function relay(live, ccx, ccz) {
    for (const k of kinds.values()) k.n = 0;
    for (const sq of live.values()) {
      const L = sq.mesh.userData.wild; if (!L) continue; const d = Math.max(Math.abs(sq.cx - ccx), Math.abs(sq.cz - ccz));
      for (const [name, m, light, far] of L) {
        if (d > far) continue; const as = d > 1 && has('lean ' + name) ? 'lean ' + name : name; let k = kinds.get(as);   // (further off, a leaner one)
        if (!k) kinds.set(as, k = { n: 0, cap: 0, parts: [] });
        if (k.n >= k.cap) grow(as, k);
        for (const o of k.parts) { o.setMatrixAt(k.n, M.multiplyMatrices(m, o.userData.own)); o.setColorAt(k.n, c.setScalar(light)); } k.n++;
      }
    }
    for (const k of kinds.values()) for (const o of k.parts) { o.count = k.n; o.visible = k.n > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
  function grow(name, k) {   // room for more of a kind
    const cap = Math.max(48, k.cap * 2), old = k.parts;
    k.parts = sourceOf(name).parts.map(([g, mat, own], i) => {
      const o = new THREE.InstancedMesh(g, mat, cap); o.name = 'wild ' + name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; Object.assign(o.userData, { keepFacets: true, noOutline: true, noSolid: true, own });
      if (old[i]) { for (let j = 0; j < k.n; j++) { old[i].getMatrixAt(j, M); o.setMatrixAt(j, M); old[i].getColorAt(j, c); o.setColorAt(j, c); } group.remove(old[i]); old[i].dispose(); }
      group.add(o); return o;
    }); k.cap = cap;
  }
  return { square, relay, low };
}

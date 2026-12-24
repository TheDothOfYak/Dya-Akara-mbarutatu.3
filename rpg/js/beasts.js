// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Creatures with one skin.

   Every beast in the game is built out of parts (creatures.js,
   esik_*.js …), and those parts are what move. In the full game a
   single sculpted skin is drawn over them instead: the parts
   melted into each other (tools/beasts/), carried by the very
   same parts as its bones, in the parts' own colours, with fur,
   hide, scales, rind or feathers on it. Eyes, horns, claws,
   lights and wings stay as they were built.

   A builder calls sculpt(root) when it has put its beast together.
   Which skin fits is told by what the beast is made of, so nothing
   else needs to know. Anything without a skin is drawn as before.
   ============================================================ */
import * as THREE from 'three';
import { TIER } from './tier.js';
import { REAL } from './foliage.js';

let LIB = null; const TEX = {};
export const beastsOn = () => !!LIB;

/* the parts a skin may be laid over, always in the same order */
export function partsOf(root) {
  const out = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.name === 'outline' || Array.isArray(o.material)) return;
    const m = o.material; if (!m.isMeshToonMaterial || m.transparent || !o.geometry.attributes.position) return;
    if (o.userData.noSkin) return;
    if (m.emissive && m.emissiveIntensity > 0 && Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 0.12) return;   // a light on it
    out.push(o);
  });
  return out;
}
export const shapeOf = parts => { let h = 2166136261; for (const o of parts) { let d = 0; for (let q = o.parent; q; q = q.parent) d++; for (const ch of o.geometry.type + (o.geometry.type === 'BufferGeometry' ? '' : (o.geometry.parameters.radialSegments || o.geometry.parameters.widthSegments || 0)) + ';') h = Math.imul(h ^ ch.charCodeAt(0), 16777619); } return parts.length + '_' + (h >>> 0).toString(36); };

export async function loadBeasts() {
  if (!TIER.beasts || !REAL.on || typeof document === 'undefined') return;
  try {
    const base = new URL('../assets/beasts/', import.meta.url).href, buf = await (await fetch(base + 'beasts.bin')).arrayBuffer();
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o0 = (4 + n + 3) & ~3, L = {};
    for (const [sig, B] of Object.entries(head)) {
      let at = o0 + B.at; const V = B.verts, take = (T, k, pad = 4) => { const a = new T(buf, at, k); at = (at + a.byteLength + pad - 1) & ~(pad - 1); return a; };
      const g = new THREE.BufferGeometry(), q = take(Int16Array, V * 4), pos = new Float32Array(V * 3);
      for (let i = 0; i < V; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = q[i * 4 + c] / 32767 * B.size[c] + B.mid[c];
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, V * 4), 4, true));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, V * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, V * 4), 4, true));
      B.col = take(Uint8Array, V * 4); g.setIndex(new THREE.BufferAttribute(V > 65535 ? take(Uint32Array, B.tris * 3) : take(Uint16Array, B.tris * 3), 1));
      B.g = g; B.inv = B.bones.map(m => new THREE.Matrix4().fromArray(m).invert()); g.computeBoundingSphere(); L[sig] = B;
    }
    const TL = new THREE.TextureLoader();
    await Promise.all(['fur', 'hide', 'scales', 'rind', 'feathers', 'crag'].map(k => TL.loadAsync(base + k + '.webp').then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; TEX[k] = t; })));
    LIB = L;
  } catch (e) { console.warn('the beasts’ skins did not load', e); }
}

/* how much of each surface: one tile's size against the beast's own, how deep its relief, how rough, a sheen along the edge */
const KIND = {
  fur: { s: 0.24, n: 1.1, r: 0.92, sheen: 0.35, shells: 10, len: 0.024 }, hide: { s: 0.34, n: 1.0, r: 0.72, sheen: 0.12 }, scales: { s: 0.22, n: 1.3, r: 0.5, sheen: 0.18 },
  kin: { s: 0.075, n: 0.7, r: 0.82, sheen: 0.15 },
  rind: { s: 0.5, n: 0.55, r: 0.42, sheen: 0.08 }, feathers: { s: 0.26, n: 1.0, r: 0.85, sheen: 0.25 }, crag: { s: 0.4, n: 1.5, r: 0.93, sheen: 0 },
};
function skinMaterial(kind, size, shell) {
  const K = KIND[kind] || KIND.hide, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: K.r, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uBt: { value: TEX[kind] || TEX.hide }, uBs: { value: 1 / (size * K.s) }, uBl: { value: size * (K.len || 0) } });
    sh.vertexShader = `varying vec3 vBp, vBn; varying float vShell; uniform float uBl; ${shell ? 'attribute float aShell, aLong; varying float vLong;' : ''}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBp = position; vBn = normal.xyz; vShell = ${shell ? 'aShell' : '0.0'};
      ${shell ? 'vLong = aLong; transformed += normal.xyz * vShell * uBl * aLong; transformed.y -= vShell * vShell * uBl * aLong * 0.35;' : ''}`);
    sh.fragmentShader = `${shell ? 'varying float vLong;' : ''} varying vec3 vBp, vBn; varying float vShell; uniform sampler2D uBt; uniform float uBs; vec3 bRel; float bH;
      vec4 bTri(vec3 p, vec3 w) { vec4 a = texture2D(uBt, p.zy), b = texture2D(uBt, p.xz), c = texture2D(uBt, p.xy); bRel = vec3(0.0, a.y - 0.5, a.x - 0.5) * w.x + vec3(b.x - 0.5, 0.0, b.y - 0.5) * w.y + vec3(c.x - 0.5, c.y - 0.5, 0.0) * w.z; return a * w.x + b * w.y + c * w.z; }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bw = pow(abs(normalize(vBn)), vec3(5.0)); bw /= bw.x + bw.y + bw.z; vec4 bt = bTri(vBp * uBs, bw); bH = bt.z; vec3 bR1 = bRel;
        float bBig = bTri(vBp * uBs * 0.19 + 0.3, bw).z; bRel = bR1;
        ${shell ? 'float bStr = bTri(vBp * uBs * 2.3, bw).z; if (vShell > 0.0 && (vLong < 0.03 || bStr < 0.3 + vShell * 0.5)) discard; diffuseColor.rgb *= mix(1.0, 0.62 + 0.55 * vShell, clamp(vLong * 3.0, 0.0, 1.0));' : ''}
        diffuseColor.rgb *= mix(0.62, 1.22, bH) * mix(0.8, 1.2, bBig);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 bL = normalize(vBn), bT = bRel - bL * dot(bRel, bL); vec3 dx = dFdx(vBp), dy = dFdy(vBp), vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition);   // from the skin at rest to the skin as it is now bent
          vec3 bN = normalize(cross(dx, dy)); float dd = dot(cross(dx, dy), bN); vec3 rA = cross(dy, bN) / dd, rB = cross(bN, dx) / dd;
          normal = normalize(normal + normalize(vx * dot(rA, bT) + vy * dot(rB, bT) + 1e-6) * length(bT) * ${(K.n * 2).toFixed(2)}); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= 1.7 * mix(0.6, 1.08, bH);
        { float bV = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * bV * bV * bV * ${K.sheen.toFixed(2)}; }`);
  };
  m.customProgramCacheKey = () => 'beast-' + kind + (shell ? 's' : ''); return m;
}
/* fur: the skin again and again, each a little further out, cut away between the hairs; all of it one piece */
function shelled(g, n, long) {
  if (g.userData.shelled) return g.userData.shelled;
  const V = g.attributes.position.count, I = g.index.array, out = new THREE.BufferGeometry(), S = n + 1;
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) { const a = g.attributes[k], b = new a.array.constructor(a.array.length * S); for (let s = 0; s < S; s++) b.set(a.array, s * a.array.length); out.setAttribute(k, new THREE.BufferAttribute(b, a.itemSize, a.normalized)); }
  const sh = new Float32Array(V * S), ln = new Uint8Array(V * S), ix = new Uint32Array(I.length * S); for (let s = 0; s < S; s++) { for (let i = 0; i < V; i++) ln[s * V + i] = long[i * 4 + 3]; sh.fill(s / n, s * V, (s + 1) * V); for (let i = 0; i < I.length; i++) ix[s * I.length + i] = I[i] + s * V; }
  out.setAttribute('aShell', new THREE.BufferAttribute(sh, 1)); out.setAttribute('aLong', new THREE.BufferAttribute(ln, 1, true)); out.setIndex(new THREE.BufferAttribute(ix, 1)); out.boundingSphere = g.boundingSphere; return g.userData.shelled = out;
}

export function sculpt(root) {
  if (!LIB) return null;
  const parts = partsOf(root), B = LIB[shapeOf(parts)]; if (!B) return null;
  // its colours: as sculpted, shifted by whatever this one's own parts are coloured
  const V = B.verts, K = KIND[B.kind] || KIND.hide, S = K.shells ? K.shells + 1 : 1, col = new Float32Array(V * S * 3), sk = B.g.attributes.skinIndex.array, sw = B.g.attributes.skinWeight.array;
  const ratio = B.use.map((p, i) => { const c = parts[p].material.color, r = B.tint[i]; return [c.r / Math.max(r[0], 0.004), c.g / Math.max(r[1], 0.004), c.b / Math.max(r[2], 0.004)].map(v => Math.min(12, v)); });
  for (let i = 0; i < V; i++) for (let c = 0; c < 3; c++) { let f = 0, w = 0; for (let k = 0; k < 4; k++) { const q = sw[i * 4 + k]; f += ratio[sk[i * 4 + k]][c] * q; w += q; } col[i * 3 + c] = Math.pow(B.col[i * 4 + c] / 255, 2.2) * f / (w || 1); }
  for (let s = 1; s < S; s++) col.copyWithin(s * V * 3, 0, V * 3);
  const src = S > 1 ? shelled(B.g, K.shells, B.col) : B.g, g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const size = Math.max(...B.size) * 2, m = skinMaterial(B.kind, size * (B.fine || 1), S > 1), mesh = new THREE.SkinnedMesh(g, m); mesh.name = 'skin';
  mesh.bind(new THREE.Skeleton(B.use.map(p => parts[p]), B.inv), new THREE.Matrix4());
  mesh.castShadow = mesh.receiveShadow = true; mesh.userData.noOutline = mesh.userData.noSolid = mesh.userData.keepFacets = true;
  const bs = src.boundingSphere || (src.computeBoundingSphere(), src.boundingSphere); mesh.boundingSphere = new THREE.Sphere(bs.center.clone(), bs.radius * 1.6); mesh.boundingBox = new THREE.Box3().setFromCenterAndSize(bs.center, new THREE.Vector3().setScalar(bs.radius * 3.2));
  // the parts go unseen, but keep moving (and keep whatever hangs from them)
  for (const p of B.use) { const o = parts[p]; o.geometry = NOTHING; o.userData.keepFacets = o.userData.noOutline = o.userData.under = true; for (const c of o.children) if (c.name === 'outline') c.visible = false; }
  const lead = parts[B.use[0]].material; if (lead.emissive) { m.emissive = lead.emissive; m.emissiveIntensity = lead.emissiveIntensity; }   // struck, it flashes as its parts would
  root.add(mesh); return mesh;
}
const NOTHING = new THREE.BufferGeometry(); NOTHING.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));

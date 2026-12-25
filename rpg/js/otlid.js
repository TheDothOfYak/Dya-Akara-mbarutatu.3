// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Otlið, dressed for the fight. He is the Master of the Keep: a
   mantle of overlapping pinecone scales, a high collar, and nine
   splinters of the Oath Stone that hang in an arc at his back.
   They tell you what he's about to do: they fan out and burn as
   his arm goes up, and drop dull when he's down on one knee.
   Woken, the stygian has grown through him: horns, blades out of
   his shoulders and spine, and light crawling in the cracks.
   ============================================================ */
import * as THREE from 'three';
import { toon, glowSprite } from './gfx.js';
import { shardShapes } from './bossfight.js';

const TAU = Math.PI * 2, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const VEIN = `float vh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(vh(i), vh(i + vec3(1,0,0)), f.x), mix(vh(i + vec3(0,1,0)), vh(i + vec3(1,1,0)), f.x), f.y), mix(mix(vh(i + vec3(0,0,1)), vh(i + vec3(1,0,1)), f.x), mix(vh(i + vec3(0,1,1)), vh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/* light in thin cracks over a dark skin; it runs, slowly, and flares with u.uHeat */
export function veined(mat, color, u, scale = 9, width = 0.055) {
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = function (sh, r) {
    was && was.call(this, sh, r); sh.uniforms.uVT = u.uT; sh.uniforms.uVH = u.uHeat; sh.uniforms.uVC = { value: new THREE.Color(color) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVein;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVein = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vVein; uniform float uVT, uVH; uniform vec3 uVC;\n' + VEIN).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 vq = vVein * ${scale.toFixed(2)}; vq += (vn(vq * 1.7) - 0.5) * 0.9; float va = abs(vn(vq) - 0.5), vb = abs(vn(vq * 2.3 + 11.0) - 0.5);
        float vk = smoothstep(${width.toFixed(3)}, 0.0, va) + 0.45 * smoothstep(${(width * 0.8).toFixed(3)}, 0.0, vb); float run = 0.45 + 0.55 * vn(vVein * 3.0 + vec3(0.0, -uVT * 0.9, uVT * 0.2));
        totalEmissiveRadiance += uVC * vk * run * (0.55 + 1.5 * uVH); }`);
  };
  mat.customProgramCacheKey = () => 'vein' + scale + '/' + width + (mat.isMeshToonMaterial ? 't' : 's'); mat.needsUpdate = true; return mat;
}

/* the Oath relic: a lump broken from the Stone itself, no two faces alike, with the oath still bright in its cracks */
function relicShape() {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3(), cuts = []; let s = 77; const q = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 15; i++) { const y = 1 - 2 * (i + 0.5) / 15, a = i * 2.39996 + q() * 0.6, r = Math.sqrt(1 - y * y); cuts.push([new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), 0.68 + q() * 0.2]); }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1; for (const [n, d] of cuts) { const k = v.dot(n); if (k > 0.05) r = Math.min(r, d / k); } v.multiplyScalar(r); v.y *= 1.22; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
/* one pinecone scale: broad, cupped, with a blunt point and a ridge down the middle. Root at the origin, hanging down -y, showing its face to +z */
function coneScale(w = 0.075, h = 0.15) {
  const P = [], I = [], R = 6, C = 6;
  for (let j = 0; j <= R; j++) { const t = j / R, half = w * (t < 0.62 ? 0.62 + 0.38 * Math.sin(t / 0.62 * Math.PI / 2) : Math.pow(Math.max(0, 1 - (t - 0.62) / 0.38), 0.62)); for (let i = 0; i <= C; i++) { const u = i / C * 2 - 1; P.push(u * half, -t * h, 0.03 * Math.sin(t * Math.PI * 0.8) + 0.018 * (1 - Math.abs(u)) * (1 - t * 0.5) - 0.02 * u * u); } }
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, b = a + 1, c = a + C + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export function dressOtlid(k, stygian) {
  const u = { uT: { value: 0 }, uHeat: { value: 0 } }, col = stygian ? 0xa050ff : 0xffb840, torso = k.body.children[0];
  if (stygian) k.root.traverse(o => { if (o.isMesh && o.name !== 'outline' && o.material && o.material.isMeshToonMaterial && !o.userData.noOutline) { const m = o.material; if (!m.userData.vein) { m.userData.vein = 1; veined(m, col, u, 4.2, 0.022); } } });

  /* the mantle: rows of scales over both shoulders and round the back of the neck, open at the throat */
  const pal = stygian ? [0x1c1626, 0x261c36, 0x151020, 0x30234a] : [0x6b4526, 0x845a30, 0x55371f, 0x9a7238], sm = toon(0xffffff, { side: THREE.DoubleSide }), N = [], rows = [[0.19, 0.525, 0.155, 0.5], [0.245, 0.49, 0.2, 0.75], [0.29, 0.435, 0.235, 1.0]];
  if (stygian) veined(sm, col, u, 7, 0.02);
  rows.forEach(([rx, y, rz, tilt], r) => { const n = 13 + r * 3; for (let i = 0; i < n; i++) { const a = (i + (r % 2) * 0.5) / n * TAU; if (Math.cos(a) > 0.86 - r * 0.02) continue; N.push([Math.sin(a) * rx, y - Math.max(0, Math.cos(a)) * 0.02, Math.cos(a) * rz, a, tilt, 0.92 + ((i * 7 + r * 5) % 5) * 0.05, pal[(i * 5 + r * 3) % 4]]); } });
  const im = new THREE.InstancedMesh(coneScale(), sm, N.length), O = new THREE.Object3D(), c = new THREE.Color(); O.rotation.order = 'YXZ';
  N.forEach(([x, y, z, a, tilt, s, h], i) => { O.position.set(x, y, z); O.rotation.set(-1.15 + tilt * 0.72, a, 0); O.scale.set(s * 1.1, s * 1.05, s); O.updateMatrix(); im.setMatrixAt(i, O.matrix); im.setColorAt(i, c.setHex(h)); }); im.castShadow = true; im.frustumCulled = false; torso.add(im);
  /* the collar: tall scales standing up behind his head */
  const cn = 9, cm = new THREE.InstancedMesh(coneScale(0.062, 0.3), sm, cn); for (let i = 0; i < cn; i++) { const a = Math.PI + (i - (cn - 1) / 2) * 0.27, s = 1 - Math.abs(i - 4) * 0.075; O.position.set(Math.sin(a) * 0.15, 0.5, Math.cos(a) * 0.13); O.rotation.set(Math.PI + 0.42, a, 0); O.scale.set(1, s, 1); O.updateMatrix(); cm.setMatrixAt(i, O.matrix); cm.setColorAt(i, c.setHex(pal[(i * 3) % 4])); } cm.castShadow = true; cm.frustumCulled = false; torso.add(cm);

  /* nine splinters of the Stone at his back */
  const shapes = shardShapes(), oath = new THREE.MeshStandardMaterial({ color: stygian ? 0x15101e : 0x5c4c3a, roughness: 0.42, metalness: 0.2 }); veined(oath, col, u, 0.75, 0.05);
  const arc = new THREE.Group(); arc.position.set(0, 1.42, -0.42); k.root.add(arc); const bits = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(shapes[i % 4], oath), s = 0.115 - Math.abs(i - 4) * 0.008; m.scale.set(s * 0.8, s * 1.45, s * 0.8); m.castShadow = true; arc.add(m); return m; });
  /* stygian has grown through him */
  if (stygian) {
    const dark = new THREE.MeshStandardMaterial({ color: 0x120d1a, roughness: 0.2, metalness: 0.6 }); veined(dark, col, u, 0.8, 0.045); const grow = (parent, x, y, z, rx, rz, s, v, sy = 1) => { const m = new THREE.Mesh(shapes[v % 4], dark); m.position.set(x, y, z); m.rotation.set(rx, v * 1.7, rz, 'ZXY'); m.scale.set(s, s * sy, s); m.castShadow = true; parent.add(m); };
    for (const sd of [-1, 1]) { grow(torso, sd * 0.21, 0.47, -0.02, -0.25, -sd * 0.62, 0.105, 1); grow(torso, sd * 0.27, 0.42, -0.05, -0.5, -sd * 1.05, 0.085, 2 + sd); grow(torso, sd * 0.13, 0.47, -0.1, -0.7, -sd * 0.3, 0.08, 3); grow(k.head, sd * 0.09, 0.24, -0.02, -0.35, -sd * 0.55, 0.062, 1 + sd, 1.25); grow(k.head, sd * 0.045, 0.27, 0.0, -0.15, -sd * 0.2, 0.05, 2); }
    for (let i = 0; i < 4; i++) grow(torso, 0, 0.42 - i * 0.12, -0.12 - i * 0.004, -1.15, (i % 2 ? 0.12 : -0.12), 0.09 - i * 0.012, i);
  }

  const relic = new THREE.Group(), stone = new THREE.Mesh(relicShape(), veined(new THREE.MeshStandardMaterial({ color: stygian ? 0x1b1426 : 0x6d5c48, roughness: 0.75, metalness: 0.05, flatShading: true }), col, u, 2.1, 0.06)); stone.scale.setScalar(0.17); stone.castShadow = true; relic.add(stone); const rg = glowSprite(col, 0.85, 0.35); relic.add(rg); k.root.add(relic);
  const chips = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(shapes[i % 4], oath); m.scale.setScalar(0.022 + (i % 3) * 0.007); relic.add(m); return m; });
  const halo = glowSprite(col, 2.6, 0.16); halo.position.set(0, 1.55, -0.55); k.root.add(halo);
  let fan = 0, dull = 0, T = 0;
  return {
    animate(dt, st) {
      T += dt; const up = st.blow ? st.blow.up : 0, out = st.blow ? st.blow.out : 0, hot = Math.max(up, out * 0.8, st.enraged ? 0.35 : 0), kn = st.kneel || 0;
      fan = damp(fan, up, up > fan ? 9 : 5, dt); dull = damp(dull, kn, 8, dt); u.uT.value = T; u.uHeat.value = damp(u.uHeat.value, Math.max(0, hot * (1 - dull) - dull * 0.35), 10, dt);
      bits.forEach((m, i) => { const o = i - 4, a = o * (0.21 + 0.13 * fan) , r = 0.62 + 0.2 * fan + Math.sin(T * 1.7 + i * 1.3) * 0.02, fall = dull * (0.75 + (i % 3) * 0.12); m.position.set(Math.sin(a) * r, Math.cos(a) * r * (1 - fall) - fall * 1.0, -Math.abs(o) * 0.015 + out * 0.25 - fall * 0.1); m.rotation.set(0.12 - out * 0.5 + fall * 0.9 * (i % 2 ? 1 : -1), T * 0.25 * (i % 2 ? 1 : -1) * (1 - dull) + i, -a + fall * (i % 3 - 1), 'ZXY'); });
      const h = T * 1.1; relic.position.set(Math.cos(h) * 0.85, 1.5 + Math.sin(T * 1.9) * 0.08 - dull * 0.9, Math.sin(h) * 0.85); stone.rotation.set(T * 0.3, T * 0.7, 0); rg.material.opacity = 0.22 + 0.4 * u.uHeat.value;
      chips.forEach((m, i) => { const a = T * (1.2 + i * 0.13) + i * 1.256; m.position.set(Math.cos(a) * 0.27, Math.sin(a * 1.3 + i) * 0.13, Math.sin(a) * 0.27); m.rotation.set(a, a * 0.7, 0); });
      halo.material.opacity = (0.1 + 0.2 * Math.max(0, u.uHeat.value)) * (1 - dull);
    },
  };
}

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Things people put up out of doors: a hide tent on crossed
   poles, a windmill's sails, the boards under a round roof's
   eaves. Shapes only; each land places its own.
   ============================================================ */
import * as THREE from 'three';
import { toon, paint } from './gfx.js';
import { mulberry32 } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
/* a round pole from a to b */
export function pole(a, b, r0, r1, mat, seg = 7) {
  const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}

/* a tent of hides over leaning poles lashed at the top: the cloth sags between them, its hem is pegged out,
   and the front (+z) hangs open. r: how wide it stands, h: to where the poles cross */
export function hideTent({ r = 3, h = 3.4, color = 0x2a2236, seed = 1, poles = 8, foot = 0.35 } = {}) {
  const g = new THREE.Group(), rng = mulberry32(seed * 977 + 5), wood = toon(0x4a3626), cloth = toon(color, { side: THREE.DoubleSide, vertexColors: true });
  const N = poles, A = [...Array(N)].map((_, i) => Math.PI / 2 + (i + 0.5) / N * Math.PI * 2 + (i && i < N - 1 ? (rng() - 0.5) * 0.12 : 0)), R = A.map(() => r * (0.94 + rng() * 0.12));
  const at = (i, t) => V(Math.cos(A[i]) * R[i] * (1 - t) + Math.cos(A[i]) * 0.07 * t, h * t, Math.sin(A[i]) * R[i] * (1 - t) + Math.sin(A[i]) * 0.07 * t);
  for (let i = 0; i < N; i++) g.add(pole(at(i, 0).add(V(0, -foot, 0)), at(i, 1).lerp(at((i + N / 2) % N, 1), 0.5).add(V(-Math.cos(A[i]) * 0.34, 0.5 + rng() * 0.3, -Math.sin(A[i]) * 0.34)), 0.055, 0.035, wood));
  const P = [], C = [], I = [], M = 6, K = 9, T = 0.95;
  for (let i = 0; i < N - 1; i++) {   // (the last gap is the way in)
    const b0 = P.length / 3, tone = 0.8 + rng() * 0.45, sag = 0.1 + rng() * 0.05;
    for (let k = 0; k <= K; k++) for (let j = 0; j <= M; j++) {
      const t = T * k / K, u = j / M, a = at(i, t), b = at(i + 1, t), q = a.clone().lerp(b, u), dip = Math.sin(u * Math.PI);
      const out = Math.hypot(q.x, q.z) || 1, push = -dip * sag * r * (1 - t) * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2)) + 0.07 + (k === 0 ? 0.12 : 0);
      P.push(q.x + q.x / out * push, q.y + (k === 0 ? -foot * 0.3 + dip * 0.07 : 0), q.z + q.z / out * push);
      const s = tone * (0.78 + 0.22 * t + (k % 3 === 0 ? -0.1 : 0)) * (k === 0 ? 0.7 : 1); C.push(s, s, s);
    }
    for (let k = 0; k < K; k++) for (let j = 0; j < M; j++) { const a = b0 + k * (M + 1) + j; I.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
  }
  // the two door flaps, thrown back
  for (const [i, s] of [[N - 1, 1], [0, -1]]) {
    const b0 = P.length / 3, away = V(-Math.sin(A[i]) * s, 0, Math.cos(A[i]) * s);
    for (let k = 0; k <= K; k++) for (let j = 0; j <= 3; j++) {
      const t = T * k / K, u = j / 3, q = at(i, t), w = 0.55 * (1 - t) * u, o = V(q.x, 0, q.z).normalize();
      q.addScaledVector(away, -w * 0.5).addScaledVector(o, 0.1 + w * 0.55 + Math.sin(u * 5 + k) * 0.03 * (1 - t));
      P.push(q.x, q.y - (k === 0 ? foot * 0.2 : 0), q.z); const c = 1.15 - u * 0.25; C.push(c, c, c);
    }
    for (let k = 0; k < K; k++) for (let j = 0; j < 3; j++) { const a = b0 + k * 4 + j; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals();
  const hide = new THREE.Mesh(geo, cloth); hide.userData.noOutline = true; g.add(hide);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 14), toon(0x8a7a5a)); tie.rotation.x = Math.PI / 2; tie.position.y = h * 0.965; g.add(tie);
  for (let i = 0; i < N; i++) { const a = A[i], p = at(i, 0), peg = pole(V(p.x * 1.13, -0.25, p.z * 1.13), V(p.x * 1.2, 0.2, p.z * 1.2), 0.03, 0.035, wood, 5); peg.userData.noOutline = true; g.add(peg); void a; }
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return g;
}

/* a windmill's four sails, turning about z: a beam, a frame of laths on one side of it, and canvas laced over most of that */
export function millSails(len = 6.4, w = 1.25) {
  const g = new THREE.Group(), wood = paint(toon(0x6a4a2e), 'wood'), canvas = toon(0xe8dcc0, { side: THREE.DoubleSide });
  const add = (geo, m, x, y, z, to) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
  const beam = new THREE.BoxGeometry(0.2, len, 0.16), rail = new THREE.BoxGeometry(0.07, len * 0.82, 0.06), lath = new THREE.BoxGeometry(w + 0.16, 0.05, 0.05);
  const cg = new THREE.PlaneGeometry(w * 0.92, len * 0.78, 4, 8), p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w * 0.92) + 0.5, v = p.getY(i) / (len * 0.78) + 0.5; p.setZ(i, 0.05 + Math.sin(u * Math.PI) * 0.12 * (0.4 + 0.6 * Math.sin(v * Math.PI))); }
  cg.computeVertexNormals();
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; g.add(arm);
    add(beam, wood, 0, len / 2, 0, arm); add(rail, wood, w, len * 0.56, 0, arm);
    for (let q = 0; q < 8; q++) add(lath, wood, w / 2, len * (0.17 + q * 0.112), 0.03, arm);
    const c = add(cg, canvas, w * 0.52, len * 0.56, 0.02, arm); c.userData.noOutline = true;
  }
  const hub = add(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14), wood, 0, 0, 0, g); hub.rotation.x = Math.PI / 2;
  const nose = add(new THREE.SphereGeometry(0.2, 12, 8), toon(0x3a3634), 0, 0, 0.26, g); nose.scale.z = 0.7;
  return g;
}

/* what closes the underside of a round roof: boards from the wall (r0) out to the rim (r1), facing down, on rafter ends */
export function eaves(r0, r1, y, mat, rafters = 16) {
  const g = new THREE.Group(), e = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 32, 1), mat); e.rotation.x = Math.PI / 2; e.position.y = y; e.userData.noOutline = true; g.add(e);
  for (let k = 0; k < rafters; k++) { const a = (k + 0.5) / rafters * Math.PI * 2, L = (r1 - r0) * 0.94, m = (r0 + r1) / 2, b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, L), mat); b.position.set(Math.sin(a) * m, y - 0.07, Math.cos(a) * m); b.rotation.y = a; b.userData.noOutline = true; g.add(b); }
  return g;
}

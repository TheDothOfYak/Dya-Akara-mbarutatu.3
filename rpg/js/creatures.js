// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The last of the old creature builders: the Duskareth Vel (an
   Eikar whose marks show the Duat's void-purple when he uses it)
   and the Carpenter's training dummy. Every Esik creature now lives
   in esik_land.js, esik_sky.js and esik_sea.js.
   ============================================================ */
import * as THREE from 'three';
import { toon, ramp, glowSprite, outlineAll } from './gfx.js';
import { buildEikar } from './actors.js';
import { noSolid } from './solid.js';
import { limb, join, weld } from './forms.js';

const TAU = Math.PI * 2;
const mat = (c, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: ramp(), emissive: 0x000000 }, o));

function finish(root, thick = 0.03) {
  outlineAll(root, thick);
  root.traverse(m => { if (m.isMesh && m.name !== 'outline' && !(m.material && m.material.transparent)) m.castShadow = true; });
}

function leg(len, r, m) {
  const g = new THREE.Group();
  const seg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, len, 6), m);
  seg.position.y = -len / 2; g.add(seg);
  return g;
}

/* ---------------- DUSKARETH VEL ---------------- */
export function buildVel() {
  const a = buildEikar({ duat: true,
    skin: '#2a2433', cap: '#120e18', marking: 0xb070ff, emblem: 0x9a4aff, build: 1.0, capTall: 0.85,
    weapon: 'spear', leg: 0x15101c, foot: 0x0c0810, beltColor: 0x3a1a5a, relic: 0x9a4aff, cape: 0x1c1028, scale: 1.05,
  });
  // knives hanging out of the Duat around the Vel
  const knives = [];
  const km = new THREE.MeshToonMaterial({ color: 0x5a4a70, emissive: 0x6a2cff, emissiveIntensity: 0.5, gradientMap: ramp() });
  for (let i = 0; i < 3; i++) {
    const k = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.55, 4), km);
    k.userData.ph = i / 3 * TAU; a.root.add(k); knives.push(k);
  }
  const aura = glowSprite(0x7a3aff, 3.5, 0.35); aura.position.y = 1.2; a.root.add(aura);
  const baseAnim = a.animate;
  a.animate = (dt, st) => {
    baseAnim(dt, st);
    knives.forEach((k, i) => {
      const ang = st.t * 1.6 + k.userData.ph;
      k.position.set(Math.cos(ang) * 0.9, 1.8 + Math.sin(st.t * 3 + i) * 0.15, Math.sin(ang) * 0.9);
      k.rotation.set(Math.PI, 0, 0);
      k.visible = !st.thrown || i > 0;
    });
    aura.material.opacity = (0.25 + (st.windup || 0) * 0.5) * (0.8 + 0.5 * night);
  };
  // bioluminescence (on top of the Eikar's own marks): at night the Duat-knives smoulder
  // and the void aura spreads
  let night = 0;
  const baseGlow = a.glow;
  a.glow = v => { night = Math.max(0, Math.min(1, v)); baseGlow(night); km.emissiveIntensity = 0.5 + night * 0.9; };
  a.glow(0);
  return a;
}

/* ---------------- a straw training dummy ---------------- */
export function buildDummy() {
  const root = noSolid(new THREE.Group());   // it moves, and sees to its own bumps
  const sack = mat(0xc8a868), wood = mat(0x6a4428), rope = mat(0x8a6a3a);
  const M = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o; };
  const straw = mat(0xe0be6a);
  // the stake it is tied to, and the two boards it stands on
  M(new THREE.CylinderGeometry(0.07, 0.09, 1.3, 12), wood, 0, 0.65);
  for (const a of [0.5, 0.5 + Math.PI / 2]) { const b = M(new THREE.BoxGeometry(1.15, 0.075, 0.13), wood, 0, 0.038 + (a > 1 ? 0.03 : 0)); b.rotation.y = a; }
  for (let k = 0; k < 4; k++) { const a = 0.5 + k * Math.PI / 2, b = M(new THREE.CylinderGeometry(0.032, 0.036, 0.56, 8), wood, Math.cos(a) * 0.2, 0.26, -Math.sin(a) * 0.2); b.rotation.set(0, a, 0.78); b.rotation.order = 'YXZ'; }
  // a stuffed sack of a body, drawn in where the ropes bite, a little heavy at the bottom
  const PR = [[0.72, 0.1], [0.74, 0.2], [0.82, 0.31], [0.95, 0.385], [1.08, 0.385], [1.15, 0.355], [1.22, 0.385], [1.38, 0.405], [1.52, 0.375], [1.6, 0.335], [1.68, 0.35], [1.78, 0.32], [1.86, 0.21], [1.9, 0.13], [1.93, 0.115], [1.97, 0.16]];
  const curve = new THREE.CatmullRomCurve3(PR.map(([y, r]) => new THREE.Vector3(r, y, 0)), false, 'catmullrom', 0.5).getPoints(60), rAt = y => { let i = 0; while (i < curve.length - 2 && curve[i + 1].y < y) i++; const A = curve[i], B = curve[i + 1], t = (y - A.y) / (B.y - A.y || 1); return A.x + (B.x - A.x) * t; };
  const lump = (a, y) => 1 + 0.022 * Math.sin(a * 3 + y * 7) + 0.014 * Math.sin(a * 7 - y * 11), skinAt = (a, y, up = 0) => { const r = rAt(y) * lump(a, y) + up; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.9]; };
  const bodyG = new THREE.LatheGeometry(curve.map(p => new THREE.Vector2(p.x, p.y)), 30); { const p = bodyG.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), q = skinAt(a, p.getY(i)); p.setXYZ(i, q[0], q[1], q[2]); } bodyG.computeVertexNormals(); weld(bodyG); }
  sack.side = THREE.DoubleSide; M(bodyG, sack);
  for (const y of [1.15, 1.6, 1.915]) for (const d of y > 1.8 ? [0] : [-0.018, 0.022]) { const c = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; c.push(new THREE.Vector3(...skinAt(a, y + d, 0.012))); } M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, true), 48, 0.021, 7, true), rope); }
  // the head: a smaller sack, tied at the neck, with a stitched face
  const headG = new THREE.SphereGeometry(0.29, 26, 18), hq = (x, y, z) => { const u = Math.max(0, -y / 0.29); const k = 1 - 0.42 * u * u; return [x * k * (1 + 0.02 * Math.sin(y * 20)), y * 1.06, z * k * 0.96]; };
  { const p = headG.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...hq(p.getX(i), p.getY(i), p.getZ(i))); headG.computeVertexNormals(); weld(headG); }
  M(headG, sack, 0, 2.2, 0);
  const stitch = new THREE.MeshBasicMaterial({ color: 0x3a2414 }), thread = (pts, r = 0.009) => { const c = pts.map(([x, y]) => { const z = Math.sqrt(Math.max(0.001, 0.29 * 0.29 - x * x - y * y)), q = hq(x, y, z); return new THREE.Vector3(q[0], q[1] + 2.2, q[2] + 0.006); }), o = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 8, r, 5), stitch); o.userData.noOutline = true; };
  for (const s of [-1, 1]) { thread([[s * 0.06, 0.095], [s * 0.095, 0.06], [s * 0.13, 0.025]], 0.011); thread([[s * 0.13, 0.095], [s * 0.095, 0.06], [s * 0.06, 0.025]], 0.011); }
  thread([[-0.1, -0.09], [-0.05, -0.115], [0, -0.12], [0.05, -0.115], [0.1, -0.09]]); for (const x of [-0.075, -0.025, 0.025, 0.075]) thread([[x, -0.088], [x, -0.112], [x, -0.138]], 0.006);
  // the crosspiece, its ends stuffed into sleeves of straw
  const arm = M(new THREE.CylinderGeometry(0.052, 0.058, 1.62, 12), wood, 0, 1.68); arm.rotation.z = Math.PI / 2;
  const tuft = (n, x, y, z, dir, len, r, seed) => { const parts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + seed, k = 0.35 + 0.65 * ((i * 7 + seed * 3) % 5) / 5, g = new THREE.ConeGeometry(0.014, len * (0.7 + 0.3 * k), 4); g.translate(0, len * 0.4, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0] + (dir[0] ? 0 : Math.cos(a) * 0.6 * k), dir[1] + (dir[1] ? 0 : Math.cos(a) * 0.45 * k), Math.sin(a) * 0.5 * k).normalize())); g.translate(x + (dir[0] ? 0 : Math.cos(a) * r), y + (dir[1] ? 0 : Math.cos(a) * r), z + Math.sin(a) * r); parts.push(g); } M(join(parts), straw); };
  for (const s of [-1, 1]) { const cuff = M(limb(0.3, 0.085, 0.1, { swell: 0.015, rows: 6 }), sack, s * 0.4, 1.68); cuff.rotation.z = s * Math.PI / 2; const tie = M(new THREE.TorusGeometry(0.098, 0.015, 6, 18), rope, s * 0.69, 1.68); tie.rotation.y = Math.PI / 2; tuft(16, s * 0.72, 1.68, 0, [s, 0], 0.2, 0.06, 1 + s); }
  tuft(20, 0, 0.76, 0, [0, -1], 0.24, 0.13, 2); tuft(12, 0, 2.47, 0, [0, 1], 0.16, 0.03, 1);
  // the mark to hit, painted on the sack
  for (const [r0, r1, c, up] of [[0, 0.062, 0xc0392b, 0.006], [0.062, 0.118, 0xeadcc0, 0.005], [0.118, 0.175, 0xc0392b, 0.006]]) {
    const g = new THREE.RingGeometry(r0, r1, 30, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = 1.38 + p.getY(i), x = p.getX(i), R = rAt(y); const a = Math.asin(Math.min(0.99, x / R)), q = skinAt(a, y, up); p.setXYZ(i, q[0], q[1], q[2]); }
    const o = M(g, new THREE.MeshLambertMaterial({ color: c })); o.userData.noOutline = true;
  }
  finish(root, 0.025);
  let wob = 0;
  return {
    root, mats: [sack],
    animate(dt, st) { wob = Math.max(0, wob - dt * 3); root.rotation.z = Math.sin(st.t * 18) * wob * 0.15; },
    flash(v) { sack.emissive.setRGB(v, v * 0.9, v * 0.8); if (v > 0.5) wob = 1; },
  };
}

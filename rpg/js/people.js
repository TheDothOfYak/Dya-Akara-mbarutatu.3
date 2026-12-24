// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The full game's people. Every Eikar gets a real body: skin
   with an acorn's grain, eyes that look and blink, hands that
   close round what they hold, clothes that were hung on them,
   an Aagac laid scale over scale.

   The body has no animation of its own. It is skinned straight
   onto the groups actors.js already moves (pelvis, spine, head,
   arms, legs), so every walk, swing, roll and ride in the game
   works on it, and every cape, weapon and outfit still fits.
   The figure it replaces stays inside it, unseen.

   Bodies: rpg/assets/people/<man|woman|old|child|kalo>.glb,
   made by tools/people. Nothing here runs in the light version.
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TIER } from './tier.js';
import { REAL } from './foliage.js';

const LIB = {}, TEX = {};
let CAP = null, on = false;
export const peopleOn = () => on;
const KINDS = ['man', 'woman', 'old', 'child', 'kalo'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* fetch the bodies. Never throws: if any is missing everyone simply looks as they did. */
export async function loadPeople() {
  if (!TIER.people || !REAL.on || typeof document === 'undefined') return;
  const base = new URL('../assets/people/', import.meta.url).href, L = new GLTFLoader(), T = new THREE.TextureLoader();
  const tex = async (n, srgb, rep) => { const t = await T.loadAsync(base + n + '.webp'); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = TIER.maps; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; TEX[n] = t; };
  try {
    await Promise.all([
      ...KINDS.map(async k => {
        const g = await L.loadAsync(base + k + '.glb'), B = { geo: {} };
        g.scene.traverse(o => { if (o.isMesh) { B.geo[o.name] = o.geometry; o.geometry.userData.names = o.morphTargetDictionary || null; } if (o.userData.rig) B.rig = JSON.parse(o.userData.rig); });
        B.inv = B.rig.bind.map(a => new THREE.Matrix4().fromArray(a).invert()); LIB[k] = B;
      }),
      L.loadAsync(base + 'aagac.glb').then(g => { CAP = {}; g.scene.traverse(o => { if (o.isMesh) CAP[o.name.replace(/\W.*$/, '')] = o.geometry; }); }),
      tex('skin', true), tex('skin_n', false), tex('marks', false), tex('eye', true), tex('lashes', true), tex('brows', true),
      tex('linen', true, true), tex('linen_n', false, true), tex('wool', true, true), tex('wool_n', false, true), tex('leather', true, true), tex('leather_n', false, true),
    ]);
    on = true; LIB.keilia = oneEyed(LIB.man);
  } catch (e) { console.warn('[people] not loaded, using the simple figures:', e && e.message); }
}


/* a Keilia has one eye, in the middle: the two sockets are drawn shut like a sheet and one is opened between them */
function oneEyed(M) {
  const src = M.geo.skin, g = src.clone(), p = g.attributes.position, V = p.count, eR = M.rig.eye.R, eL = M.rig.eye.L, y0 = 1.19, key = new Map(), id = new Int32Array(V), at = [];
  for (let i = 0; i < V; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join(); if (!key.has(k)) { key.set(k, at.length); at.push([p.getX(i), p.getY(i), p.getZ(i)]); } id[i] = key.get(k); }
  const near = at.map(a => a[2] > 0 && Math.min(...[eR, eL].map(e => Math.hypot((a[0] - e[0]) * 0.85, a[1] - y0 - e[1], (a[2] - e[2]) * 0.6))) < 0.031), nb = at.map(() => new Set()), I = src.index.array;
  for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = id[I[i + k]], b = id[I[i + (k + 1) % 3]]; if (near[a]) nb[a].add(b); if (near[b]) nb[b].add(a); }
  for (let n = 0; n < 160; n++) { const nx = at.map((a, i) => { if (!near[i] || !nb[i].size) return a; const q = [0, 0, 0]; for (const j of nb[i]) for (let c = 0; c < 3; c++) q[c] += at[j][c] / nb[i].size; return q; }); for (let i = 0; i < at.length; i++) at[i] = nx[i]; }
  // a shallow bowl for the eye
  const mid = [0, y0 + (eR[1] + eL[1]) / 2 + 0.004];
  for (const a of at) { if (a[2] < 0.03) continue; const d = Math.hypot(a[0], (a[1] - mid[1]) * 1.25); if (d < 0.045) { const u = 1 - d / 0.045; a[2] -= 0.02 * u * u * (3 - 2 * u); } }
  for (let i = 0; i < V; i++) p.setXYZ(i, ...at[id[i]]);
  for (const k in g.morphAttributes) g.morphAttributes[k] = g.morphAttributes[k].map(a => { const b = a.clone(); for (let i = 0; i < V; i++) if (near[id[i]]) b.setXYZ(i, 0, 0, 0); return b; });
  const n0 = src.attributes.normal.clone(); g.computeVertexNormals();
  const n1 = g.attributes.normal; for (let i = 0; i < V; i++) { const a = at[id[i]]; if (!near[id[i]] && !(a[2] > 0.03 && Math.hypot(a[0], a[1] - mid[1]) < 0.05)) n1.setXYZ(i, n0.getX(i), n0.getY(i), n0.getZ(i)); }
  const geo = Object.assign({}, M.geo, { skin: g }); delete geo.lashes; delete geo.brows; delete geo.eyes;
  return { geo, rig: M.rig, inv: M.inv, eye: M.geo.eyes, mid: [0, mid[1] - y0, eR[2]] };
}
/* the eye itself, with lids that close: {g, look(x, y), blink(k)}, to be hung on the head */
export function keiliaEye(color, skin) {
  const K = LIB.keilia, e = K.rig.eye.R, src = K.eye.index ? K.eye.toNonIndexed() : K.eye, p = src.attributes.position, uv = src.attributes.uv, P = [], U = [];
  for (let i = 0; i < p.count; i += 3) if (p.getX(i) < 0 && p.getX(i + 1) < 0 && p.getX(i + 2) < 0) for (let k = i; k < i + 3; k++) { P.push(p.getX(k) - e[0], p.getY(k) - 1.19 - e[1], p.getZ(k) - e[2]); U.push(uv.getX(k), uv.getY(k)); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.computeVertexNormals(); b.computeBoundingSphere();
  const r = b.boundingSphere.radius, g = new THREE.Group(), ball = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ map: TEX.eye, roughness: 0.1, color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.6) }));
  const lidM = new THREE.MeshStandardMaterial({ map: TEX.skin, normalMap: TEX.skin_n, roughness: 0.6, side: THREE.DoubleSide }); lidM.color.copy(skin); fill(lidM);
  const lid = (a0, a1) => { const l = new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 28, 12, 0, Math.PI * 2, a0, a1), lidM); l.scale.set(1.12, 1, 1.02); return l; }, up = lid(0, Math.PI / 2), low = lid(Math.PI / 2, Math.PI / 2);
  for (const m of [ball, up, low]) { m.userData.noOutline = m.userData.noSolid = m.userData.gear = true; m.receiveShadow = true; g.add(m); }
  g.position.set(...K.mid); g.position.z += 0.004; g.scale.setScalar(1.62); g.userData.gear = true;
  const o = { g, lidM, look(x, y) { ball.rotation.set(-y * 0.16, x * 0.35, 0); }, blink(k) { up.rotation.x = -0.5 + k * 0.72; low.rotation.x = 0.42 - k * 0.2; } }; o.blink(0); return o;
}

/* ---------------- materials ---------------- */
/* the world round them is lit a little fuller in the shade than a plain material is; so are they */
const FILL = '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= 1.75;';
const fill = m => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', FILL); }; m.customProgramCacheKey = () => 'person'; return m; };
const NIGHT = new Map();
const vNS = (v, w = v) => new THREE.Vector2(v, w);
function cloth(kind, color, o = {}) {
  const k = kind === 'leather' ? 0.5 : 0.62;
  const m = new THREE.MeshStandardMaterial(Object.assign({ map: TEX[kind], normalMap: TEX[kind + '_n'], roughness: kind === 'leather' ? 0.62 : 0.92, metalness: 0, side: THREE.DoubleSide }, o));
  m.normalScale = vNS(kind === 'leather' ? 0.9 : 1.1); m.color.set(color).multiplyScalar(1 / k); m.userData.k = k; return fill(m);
}
export const dye = (m, c) => m.color.set(c).multiplyScalar(1 / (m.userData.k || 1));
function skinMaterial(color, mark, sheet, glowCol) {
  const m = new THREE.MeshStandardMaterial({ map: TEX.skin, normalMap: TEX.skin_n, roughness: 0.58, metalness: 0 });
  m.normalScale = vNS(0.8); m.color.set(color).multiplyScalar(1 / 0.5);
  const U = m.userData.U = { uMarks: { value: TEX.marks }, uMarkC: { value: new THREE.Color(mark) }, uMarkG: { value: new THREE.Color(glowCol) }, uMarkK: { value: 0 }, uSheet: { value: new THREE.Vector3(sheet === 0 ? 1 : 0, sheet === 1 ? 1 : 0, sheet === 2 ? 1 : 0) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform sampler2D uMarks; uniform vec3 uMarkC; uniform vec3 uMarkG; uniform float uMarkK; uniform vec3 uSheet; float skMark;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n  skMark = dot(texture2D(uMarks, vMapUv).rgb, uSheet);\n  diffuseColor.rgb = mix(diffuseColor.rgb, uMarkC, skMark * 0.92);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uMarkG * skMark * uMarkK;')
      // light goes a little way into skin: the edge of the shade is warm
      .replace('#include <lights_fragment_end>', FILL + '\n  reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.12, 0.98, 0.94), 1.0 - smoothstep(0.0, 0.5, reflectedLight.directDiffuse.r));');
  };
  m.customProgramCacheKey = () => 'eikar-skin'; return m;
}
let CARDS = null;
const cards = () => CARDS || (CARDS = {
  lashes: new THREE.MeshStandardMaterial({ map: TEX.lashes, color: 0x2a1a10, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 }),
  brows: new THREE.MeshStandardMaterial({ map: TEX.brows, color: 0x6a4a34, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 }),
});

/* weapons, flasks, bags: the same shapes, in wood, steel, leather and stone instead of flat paint */
const _hsl = {};
const GEAR = new Map();
export function realize(group) {
  if (!on || !group) return group;
  group.traverse(m => {
    if (m.name === 'outline') { m.visible = false; m.layers.disableAll(); return; }
    if (!m.isMesh || !m.material || !m.material.isMeshToonMaterial) return;
    const t = m.material; if (t.defines && t.defines.FL_METAL) return;   // forged: it has its own shine
    if (GEAR.has(t)) { m.material = GEAR.get(t); return; }
    t.color.getHSL(_hsl); const lit = t.emissive && t.emissive.getHex() && t.emissiveIntensity > 0, brown = _hsl.h < 0.13 && _hsl.s > 0.18 && _hsl.l < 0.4, grey = _hsl.s < 0.22 && _hsl.l > 0.3, gold = _hsl.h > 0.07 && _hsl.h < 0.17 && _hsl.s > 0.35 && _hsl.l >= 0.3;
    const S = new THREE.MeshStandardMaterial({ side: t.side, transparent: t.transparent, opacity: t.opacity, vertexColors: t.vertexColors });
    if (lit) { S.roughness = 0.22; S.metalness = 0.15; S.emissive.copy(t.emissive); S.emissiveIntensity = t.emissiveIntensity * 0.5; }
    else if (gold) { S.roughness = 0.35; S.metalness = 0.55; S.emissive.copy(t.color); S.emissiveIntensity = 0.1; }
    else if (grey) { S.roughness = 0.34; S.metalness = 0.55; S.emissive.copy(t.color); S.emissiveIntensity = 0.06; }
    else if (brown) { S.map = TEX.leather; S.normalMap = TEX.leather_n; S.roughness = 0.7; }
    else S.roughness = 0.6;
    S.color.copy(t.color); if (S.map) S.color.multiplyScalar(2); fill(S); GEAR.set(t, S); m.material = S;
  });
  return group;
}

/* a cloak with real folds, hung on the same swinging chain as the plain one. n: the chain's points, in the cloak's
   own space; it gathers at the neck and opens toward the hem */
export function fineCape(color, bw) {
  if (!on) return null;
  const C = 33, R = 30, g = new THREE.PlaneGeometry(1, 1, C - 1, R - 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 2);
  const mat = cloth('wool', color), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.noOutline = mesh.userData.noSolid = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.021, 10, 40, Math.PI * 1.36), mat); collar.rotation.set(Math.PI / 2 - 0.3, 0, Math.PI * 0.82, 'XYZ'); collar.scale.set(bw * 1.12, 1.0, 1.1); collar.position.set(0, 0.374, -0.012); collar.castShadow = true; collar.userData.noOutline = true;
  const pos = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3();
  return { mesh, collar, mat, dye: c => dye(mat, c),
    move(n, t, k) {
      for (let r = 0; r < R; r++) {
        const v = r / (R - 1), q = v * 8, i = Math.min(7, Math.floor(q)), f = q - i, p0 = n[Math.max(0, i - 1)], p1 = n[i], p2 = n[i + 1], p3 = n[Math.min(8, i + 2)], cr = (x0, x1, x2, x3) => 0.5 * (2 * x1 + (x2 - x0) * f + (2 * x0 - 5 * x1 + 4 * x2 - x3) * f * f + (3 * x1 - x0 - 3 * x2 + x3) * f * f * f);
        a.set(cr(p0.x, p1.x, p2.x, p3.x), cr(p0.y, p1.y, p2.y, p3.y), cr(p0.z, p1.z, p2.z, p3.z)); b.subVectors(p2, p1).normalize();
        const open = Math.min(1, v * 4), half = bw * (0.115 + 0.075 * Math.sin(open * Math.PI / 2) + 0.12 * v), wrap = 0.115 * (1 - v * 0.75), fold = 0.004 + 0.021 * Math.min(1, v * 1.6);
        for (let c = 0; c < C; c++) {
          const u = c / (C - 1) * 2 - 1, w = Math.sin(u * 11.5 + Math.sin(v * 2.1) * 0.9 + 0.6) * 0.62 + Math.sin(u * 19 - v * 1.4 + 1.9) * 0.38, z = u * u * wrap * (1 - 0.25 * u * u) + w * fold + Math.sin(t * 5.1 + v * 6 + u * 3) * 0.007 * v * (0.25 + k), drop = u * u * 0.07 * (1 - v) * (1 - v);
          pos.setXYZ(r * C + c, a.x + u * half * (1 - 0.05 * Math.abs(w) * v), a.y - drop - z * b.z * 0.6, a.z + z * Math.max(0.35, -b.y));
        }
      }
      pos.needsUpdate = true; g.computeVertexNormals();
    } };
}

/* ---------------- the hand on what it holds ---------------- */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3(), _w = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _m = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0);
const _qF = new THREE.Quaternion(), _qG = new THREE.Quaternion();
/* the arm was solved to put a ball at the grip; here the wrist is found from how a real hand would hold the thing, and
   the arm solved again to that. The grip itself, and so the weapon, stays exactly where it was. */
function seat(arm, B) {
  const s = arm.s, L1 = arm.L1, L2 = arm.L2, LP = B.palmL, held = B.holding(arm);
  _qF.copy(arm.upper.quaternion).multiply(arm.fore.quaternion); _qG.copy(_qF).multiply(arm.grip.quaternion);
  _t.copy(DOWN).multiplyScalar(L1).applyQuaternion(arm.upper.quaternion).add(arm.S); _f.copy(DOWN).applyQuaternion(_qF); _t.addScaledVector(_f, L2);      // where the grip is
  B.held += ((held ? 1 : 0) - B.held) * 0.35;
  if (held) {
    _d.set(0, 1, 0).applyQuaternion(_qG);                                              // along the haft
    _h.copy(_f).addScaledVector(_d, -_f.dot(_d));                                      // the way the knuckles point: square to it, as near the forearm as can be
    if (_h.lengthSq() < 0.02) _h.copy(B.last).addScaledVector(_d, -B.last.dot(_d));
    _h.normalize(); B.last.copy(_h);
    const bend = Math.acos(clamp(_h.dot(_f), -1, 1)), lim = 0.95; if (bend > lim) _h.lerp(_f, 1 - lim / bend).normalize();
    _z.copy(_d).addScaledVector(_h, -_d.dot(_h)).normalize();                          // the thumb's side
    _x.crossVectors(_b.copy(_h).negate(), _z); _m.makeBasis(_x, _b, _z); _qh.setFromRotationMatrix(_m);
    _c.set(-s * 0.02, -(L2 - LP), 0).applyQuaternion(_qh); _w.copy(_t).sub(_c);
    // the arm again, to the wrist
    _d.subVectors(_w, arm.S); let d = _d.length(); _d.divideScalar(d || 1); d = clamp(d, Math.abs(L1 - LP) + 0.02, L1 + LP - 0.001);
    const ca = clamp((L1 * L1 + d * d - LP * LP) / (2 * L1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
    _b.copy(arm.pole).addScaledVector(_d, -arm.pole.dot(_d)); if (_b.lengthSq() < 1e-6) _b.set(0, 0, -1); _b.normalize();
    _a.copy(arm.S).addScaledVector(_d, ca * L1).addScaledVector(_b, sa * L1); _w.copy(arm.S).addScaledVector(_d, d);
    arm.upper.quaternion.setFromUnitVectors(DOWN, _x.subVectors(_a, arm.S).normalize());
    _qF.setFromUnitVectors(DOWN, _x.subVectors(_w, _a).normalize());
    arm.fore.quaternion.copy(arm.upper.quaternion).invert().multiply(_qF);
    _q.copy(_qF).invert(); arm.grip.quaternion.copy(_q).multiply(_qG);
    _x.set(-s * 0.02, -(L2 - LP), 0).applyQuaternion(_qh).add(_w); arm.grip.position.copy(_x).sub(_a).applyQuaternion(_q);
    B.palm.quaternion.slerp(_q2.copy(_q).multiply(_qh), 0.6);
  } else {
    arm.grip.position.set(-s * 0.02, -L2, 0);
    B.palm.quaternion.slerp(_q2.setFromAxisAngle(_x.set(0, 1, 0), s * 0.35), 0.25);    // hanging easy, the thumb turned in a little
  }
  const tw = 2 * Math.atan2(B.palm.quaternion.y, B.palm.quaternion.w); B.twist.quaternion.setFromAxisAngle(_x.set(0, 1, 0), Math.atan2(Math.sin(tw), Math.cos(tw)) * 0.5);
}

/* ---------------- a body on a figure ----------------
   A: the actor; o: its look; F: what actors.js knows of it { kalo, face state FS, held(arm) }. Everything marked
   userData.gear (weapons, cape, flasks, …) is left as it is. */
export function flesh(A, o, F) {
  if (!on) return null;
  let h = 2166136261; for (const ch of `${o.seed ?? ''}|${o.skin}|${o.cap}|${o.tunic}|${o.emblem}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h >>>= 0;
  const kind = o.body && LIB[o.body] ? o.body : (o.scale && o.scale < 0.8) ? 'child' : F.kalo ? 'kalo' : o.seed != null || !o.model ? (h % 9 < 4 ? 'woman' : h % 9 < 5 ? 'old' : 'man') : 'man';
  const B = LIB[kind], root = A.root, head = A.head;
  // the old figure, all but its gear, goes unseen
  const hide = n => { if (n.userData.gear) return; if ((n.isMesh || n.isSprite) && n.name !== 'shade') { n.visible = false; n.layers.disableAll(); } for (const c of n.children) hide(c); };
  hide(root);
  const grp = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const hands = A.arms.map((arm, i) => { const LP = B.rig.palm[i ? 'L' : 'R']; return { palmL: LP, twist: grp(arm.fore, 0, -LP * 0.55, 0), palm: grp(arm.fore, 0, -LP, 0), last: new THREE.Vector3(0, 0, 1), held: 0, holding: F.held }; });
  const one = kind === 'keilia' ? keiliaEye(o.eye || 0x7a8a2a, new THREE.Color(o.skin || '#a8743e').multiplyScalar(2)) : null; if (one) head.add(one.g);
  const eyes = ['R', 'L'].map(k => grp(head, ...B.rig.eye[k])), lg = A.legs;
  const at = { body: A.body, torso: A.torso, head, upR: A.arms[0].upper, foR: A.arms[0].fore, twR: hands[0].twist, paR: hands[0].palm, upL: A.arms[1].upper, foL: A.arms[1].fore, twL: hands[1].twist, paL: hands[1].palm,
    thR: lg[0].thigh, knR: lg[0].knee, anR: lg[0].ankle, thL: lg[1].thigh, knL: lg[1].knee, anL: lg[1].ankle, eyR: eyes[0], eyL: eyes[1] };
  const skel = new THREE.Skeleton(B.rig.bones.map(b => at[b]), B.inv);
  const duat = o.duat === true ? 1 : o.duat || 0, mark = new THREE.Color(kind === 'keilia' ? new THREE.Color(o.skin).multiplyScalar(0.7).getHex() : duat ? 0x14061e : F.kalo ? 0x142430 : 0x1c0c05), glow = duat ? 0x7a28ff : o.marking || 0xffc46a;
  const tunicC = F.tunic, M = {
    skin: skinMaterial(o.skin || '#a8743e', mark, h % 3, glow),
    eyes: new THREE.MeshStandardMaterial({ map: TEX.eye, roughness: 0.12, color: 0xe8e0d8, emissive: glow, emissiveIntensity: 0 }),
    lashes: cards().lashes, brows: cards().brows,
    tunic: cloth('linen', tunicC), trousers: cloth('wool', o.leg || 0x4a2c1a), boots: cloth('leather', o.foot || 0x3a2212), belt: cloth('leather', o.beltColor || 0x5a3420),
    metal: new THREE.MeshStandardMaterial({ color: o.trim || 0xc8a050, roughness: 0.38, metalness: 0.75, emissive: o.trim || 0xc8a050, emissiveIntensity: 0.12 }),
    bracers: cloth('leather', o.beltColor || 0x5a3420), jerkin: cloth('leather', 0x6a4426),
  };
  const mesh = {}, faces = [];
  for (const [n, geo] of Object.entries(B.geo)) {
    const m = new THREE.SkinnedMesh(geo, M[n]); m.name = 'flesh'; m.userData.part = n; m.bind(skel, new THREE.Matrix4()); m.castShadow = n !== 'lashes' && n !== 'brows' && n !== 'eyes'; m.receiveShadow = true;
    m.userData.noOutline = m.userData.noSolid = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 1.7);
    m.boundingBox = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1.5, 0.5));
    if (geo.morphAttributes.position) { m.updateMorphTargets(); m.morphTargetDictionary = geo.userData.names || m.morphTargetDictionary; faces.push(m); }
    root.add(m); mesh[n] = m;
  }
  mesh.jerkin.visible = false;
  // the Aagac: sized to the head, low on the brow; it rides on the game's own hat group and so trails and tips as it did
  const cap = new THREE.Group(), ct = clamp((o.capTall || 0.62), 0.45, 0.85), top = B.rig.top - 1.19, ey = B.rig.eye.R[1], W = 0.083 * (kind === 'child' ? 1.2 : 1) * (F.kalo ? 1.08 : 1);
  const capM = new THREE.MeshStandardMaterial({ map: F.bark || null, vertexColors: true, roughness: 0.88 }); fill(capM); capM.color.set(o.cap || '#4a2a14').multiplyScalar(F.bark ? 3.2 : 1.6);
  for (const [n, geo] of Object.entries(CAP)) { const m = new THREE.Mesh(geo, capM); m.castShadow = m.receiveShadow = true; m.userData.noOutline = m.userData.noSolid = true; cap.add(m); }
  const rimY = ey + (top - ey) * 0.30;
  cap.scale.set(W, Math.max(top - rimY + 0.014, 0.17 * ct), W * 1.2); cap.position.set(0, rimY - A.hat.position.y, 0.03 - A.hat.position.z); if (!one) A.hat.add(cap);   // (the Aagac is the Eikar's; a Keilia has his scales)
  const mats = [M.skin, M.tunic, M.trousers, M.boots, M.belt, M.jerkin, M.bracers, capM];
  const set = (n, v) => { for (const m of faces) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = v; } };
  const BASE = { tunic: tunicC, boots: o.foot || 0x3a2212, bracers: o.beltColor || 0x5a3420 };
  return {
    kind, mesh, mats: M,
    after(dt, st) {
      seat(A.arms[0], hands[0]); seat(A.arms[1], hands[1]);
      const S = F.FS; set('fistR', hands[0].held); set('fistL', hands[1].held);
      set('blink', S.blink); set('talk', S.talk); set('browUp', clamp(S.brow, 0, 1)); set('browDown', clamp(-S.brow, 0, 1)); set('smile', st.talking ? 0.35 : 0.08);
      if (one) { one.look(S.lookX, S.lookY); one.blink(S.blink); }
      for (const e of eyes) e.rotation.set(-S.lookY * 0.16, S.lookX * 0.3, 0);
    },
    glow(v) { M.skin.userData.U.uMarkK.value = duat ? 0.5 + v * 1.2 : F.kalo ? 0.25 + v * 1.3 : v * 1.1; },
    flash(v) { for (const m of mats) m.emissive.setRGB(v, v * 0.9, v * 0.8); },
    /* the wardrobe: see setOutfit in actors.js. True if it is worn as part of the body */
    wear(slot, spec, look) {
      if (slot === 'body') { const j = !!spec && (look === 'vest' || look === 'plate' || look === 'chain'); mesh.jerkin.visible = j; if (spec) dye(j ? M.jerkin : M.tunic, spec.c ?? 0x7a5a3a); if (!spec || j) dye(M.tunic, BASE.tunic);
        M.jerkin.metalness = look === 'plate' ? 0.7 : look === 'chain' ? 0.6 : 0; M.jerkin.roughness = look === 'vest' ? 0.62 : 0.42; return true; }
      if (slot === 'hands') { dye(M.bracers, spec ? spec.c ?? 0x7a5a3a : BASE.bracers); M.bracers.metalness = look === 'gauntlet' && spec ? 0.6 : 0; return true; }
      dye(M.boots, spec ? spec.c ?? 0x7a5a3a : BASE.boots); return true;
    },
  };
}

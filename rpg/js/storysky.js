// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The sky over the story's own lands (Velki, the road north, the
   Megla Aagac): the same clouds and the same living worlds as the
   great lands have. Each land keeps its own colours and hours, and
   tells the clouds what light they stand in.
   ============================================================ */
import * as THREE from 'three';
import { REAL, cloudPicture } from './foliage.js';
import { FULL } from './tier.js';
import { planet, planetTexture } from './sky.js';
import { Vapour, VAPOUR, nightLayer } from './heavens.js';
import { noSolid } from './solid.js';
import { mulberry32 } from './util.js';

const WORLDS = {
  velki: { seed: 8.7, veil: 0.05, sea: 0.47, water: [60, 105, 140], land: [128, 140, 70], high: [150, 96, 62], atmo: 0xa8d8ff },   // Tanoc's home, seen from Xikia
  xikia: { seed: 3.1, sea: 0.5, water: [50, 110, 165], land: [96, 150, 92], high: [170, 160, 120], atmo: 0x9fd6ff },
  moon: { seed: 21, sea: 0.62, water: [140, 140, 150], land: [190, 184, 170], high: [215, 210, 200], atmo: 0xd8d0c4 },
};
/* one of the worlds, lit from `sun` (a direction that may go on changing) */
export function storyPlanet(name, radius, sun, seed) {
  const W = { ...WORLDS[name] }; if (seed != null) W.seed = seed;
  const g = planet(radius, planetTexture(W.seed, W), W.atmo, new THREE.Vector3(), sun);
  g.traverse(o => { if (o.material) o.material.fog = false; });
  if (!REAL.on) { const m = g.userData.ball.material; m.uniforms = { ...m.uniforms, uSun: { value: sun } }; }
  return noSolid(g);
}
/* banks of cloud that ride along with you, so they are always over the land and never reached */
export function storyClouds(scene, { n = 22, low = 230, seed = 5, color = 0xffffff, opacity = 0.9, drift = 1, cover = 0.5 } = {}) {
  if (REAL.on && VAPOUR) {   // the full game: clouds with an inside, lit by the land's own sun and sky
    const v = new Vapour({ cover, seed, wind: [0.010 * drift, 0.004 * drift] }), L = v.light, c = new THREE.Color(); scene.add(noSolid(v.mesh));
    return { group: v.mesh, vapour: v, light() {}, again: () => v.again(), update: (dt, cam) => v.update(dt, cam),
      /* dir: toward the sun; sun: its light; top, low: the sky's colours overhead and along the horizon */
      lit(dir, sun, top, low, k = 1) { L.dir.copy(dir); L.sun.copy(sun.color).multiplyScalar(sun.intensity * k); L.top.copy(c.copy(top).lerp(low, 0.35)).multiplyScalar(0.9); L.low.copy(low).multiplyScalar(0.75); } };
  }
  const group = noSolid(new THREE.Group()), R = mulberry32(seed), mats = [];
  scene.add(group);
  if (REAL.on) for (let i = 0; i < n; i++) {
    const a = (i + R() * 0.8) / n * Math.PI * 2, r = 620 + R() * 1200, k = 1 + Math.floor(R() * 2);
    for (let j = 0; j < k; j++) {
      const s = 150 + R() * 190, m = new THREE.SpriteMaterial({ map: cloudPicture(i * 3 + j), color, transparent: true, depthWrite: false, fog: false, opacity: opacity * (0.85 + R() * 0.15) });
      m.userData.o = m.opacity; mats.push(m);
      const sp = new THREE.Sprite(m); sp.scale.set(s * 2, s, 1);
      sp.position.set(Math.cos(a) * r + j * s * 0.8, low + R() * 260 + r * 0.1, Math.sin(a) * r + (R() - 0.5) * s); group.add(sp);
    }
  }
  return {
    group, lit() {}, again() {},
    light(c, o = 1) { for (const m of mats) { m.color.copy(c); m.opacity = m.userData.o * o; } },
    update(dt, cam) { group.position.x = cam.x; group.position.z = cam.z; for (const s of group.children) { s.position.x += dt * drift; if (s.position.x > 1900) s.position.x = -1900; } },
  };
}
/* the night over a story's land: the river of suns and the stars, coming up as `opacity` does (it stands in for a
   material, so the lands can go on fading their stars as they always have) */
export function storyNight(sky) { const L = nightLayer(); noSolid(L.group); sky.parent ? sky.parent.add(L.group) : sky.add(L.group); let o = 0; L.set(0); return { get opacity() { return o; }, set opacity(v) { o = v; L.set(v); }, update: L.update }; }
/* the air over a story's land, as lens.js wants it (the full game): call it every frame before drawing */
export function storyAir(composer, { dir, sun, fog, y = 0, mist = 0.1, haze = 0.0009, clouds = null, shade = 0.5, dark = 0 }) {
  const L = composer && composer.lens; if (!L || !REAL.on) return; const g = L.grade.material.uniforms.uDark; if (g) g.value = dark; if (!FULL) return;
  const A = L.air || (L.air = { k: 1, glow: new THREE.Color(), mistC: new THREE.Color(), y0: y }); A.sunDir = dir; A.haze = haze; A.mist = mist; A.y0 = Math.abs(A.y0 - y) > 25 ? y : A.y0 + (y - A.y0) * 0.01;
  A.glow.copy(sun.color).multiplyScalar(0.3 * Math.min(1.6, sun.intensity)); A.mistC.copy(fog.color); A.vapour = clouds && clouds.vapour; A.shade = shade * Math.min(1, Math.max(0, dir.y * 4 - 0.4)) * Math.min(1, sun.intensity); L.shade.air = A;
}
/* far mountains as mountains are: ridges running down from a broken summit, gullies between them, scree below,
   snow lying wherever it is high and not too steep, dark forest up to the tree line. All of them in one draw.
   list: [{ x, z, h, r, sz, turn, snow }], y0 the level they rise from */
export function farPeaks(scene, list, y0 = -3, mat) {
  const A = 112, B = 36, P = [], C = [], I = [], N = [];
  const rock = new THREE.Color(0x7c7a80), rock2 = new THREE.Color(0x5e5a5c), scree = new THREE.Color(0x8c8678), wood = new THREE.Color(0x35502f), snowC = new THREE.Color(0xeef2f8), c = new THREE.Color();
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const ridged = (x, y) => { let a = 0.55, s = 0, w = 1; for (let o = 0; o < 6; o++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.6); s += n * a; a *= 0.5; const t = x * 1.7 - y * 1.1; y = x * 1.1 + y * 1.7 + 5.3; x = t + 9.1; } return s; };
  for (const M of list) {
    const base = P.length / 3, ct = Math.cos(M.turn || 0), st = Math.sin(M.turn || 0), sd = hash(M.x, M.z) * 400, sz = M.sz || 1;
    const H = (x, z) => {   // height at a spot given in summit-centred units (1 = the foot)
      const d = Math.hypot(x, z), fall = Math.max(0, 1 - d), n = ridged(x * 1.9 + sd, z * 1.9 - sd);
      return M.h * Math.pow(fall, 1.25) * (0.52 + 0.75 * n) - 6 * d;
    };
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const a = i / A * Math.PI * 2, d = Math.pow(j / B, 1.15) * 1.02, x = Math.cos(a) * d, z = Math.sin(a) * d, h = H(x, z), e = 0.02;
      const nx = (H(x - e, z) - H(x + e, z)) / (2 * e * M.r), nz = (H(x, z - e) - H(x, z + e)) / (2 * e * M.r * sz), nl = Math.hypot(nx, 1, nz);
      const wx = x * M.r, wz = z * M.r * sz;
      P.push(M.x + wx * ct + wz * st, y0 + h, M.z - wx * st + wz * ct); N.push((nx * ct + nz * st) / nl, 1 / nl, (-nx * st + nz * ct) / nl);
      const flat = 1 / nl, up = h / M.h, v = noise(x * 9 + sd, z * 9);
      c.copy(rock2).lerp(rock, 0.25 + v * 0.75); if (flat > 0.62) c.lerp(scree, 0.5);
      const line = 0.3 + (v - 0.5) * 0.22; if (up < line && flat > 0.4) c.lerp(wood, Math.min(1, (line - up) * 9));
      if (M.snow) { const k = Math.min(1, Math.max(0, (up - 0.4 - (v - 0.5) * 0.16) * 7)) * Math.min(1, Math.max(0, (flat - 0.36) * 6)); c.lerp(snowC, k); }
      C.push(c.r, c.g, c.b);
      if (i < A && j < B) { const p = base + j * (A + 1) + i; I.push(p, p + A + 2, p + A + 1, p, p + 1, p + A + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  mat = mat || new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {   // the fine grain of it: strata, cracks and streaks of snow, worked out as it is drawn
    sh.vertexShader = 'varying vec3 vPk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPk = position;');
    sh.fragmentShader = `varying vec3 vPk;
      float pkH(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float pkN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(pkH(i), pkH(i + vec3(1,0,0)), f.x), mix(pkH(i + vec3(0,1,0)), pkH(i + vec3(1,1,0)), f.x), f.y), mix(mix(pkH(i + vec3(0,0,1)), pkH(i + vec3(1,0,1)), f.x), mix(pkH(i + vec3(0,1,1)), pkH(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float pkF(vec3 p, float px){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * mix(1.0 - abs(pkN(p) * 2.0 - 1.0), 0.6, smoothstep(0.12, 0.45, px)); px *= 2.07; p = p * 2.07 + 7.3; a *= 0.5; } return s; }\n` + sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      float pk = pkF(vPk * vec3(0.02, 0.026, 0.02), length(fwidth(vPk)) * 0.024);
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float hx = dFdx(pk) * 17.0, hy = dFdy(pk) * 17.0; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (hx * r1 + hy * r2)); }
      float sno = smoothstep(0.62, 0.8, min(diffuseColor.r, diffuseColor.b));
      diffuseColor.rgb *= mix(0.55 + 0.75 * pk, 0.86 + 0.2 * pk, sno);`);
  };
  mat.customProgramCacheKey = () => 'peaks';
  const m = noSolid(new THREE.Mesh(g, mat)); m.userData.keepFacets = true; m.userData.noOutline = true; scene.add(m); return m;
}

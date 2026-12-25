// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Look & feel: hand-painted toon shading, ink outlines, glow
   sprites and a light CPU particle system.
   ============================================================ */
import * as THREE from 'three';
import { flames } from './fire.js';
import { REAL } from './foliage.js';
import { FULL } from './tier.js';
import { MIRROR } from './mirror.js';

/* a 4-band light ramp — the "painted cel" look */
let RAMP = null;
export function ramp() {
  if (RAMP) return RAMP;
  const data = new Uint8Array([70, 140, 205, 255]);
  RAMP = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter;
  RAMP.needsUpdate = true;
  return RAMP;
}

/* painted surface detail for a toon material (see smooth.js): 'stone' | 'plaster' | 'wood' | 'shingle' | 'cobble' | 'land' | 'cloth' | 'brick' | 'bark' */
const PAINT_KINDS = { stone: 1, plaster: 2, wood: 3, shingle: 4, cobble: 5, land: 6, cloth: 7, brick: 8, bark: 9, rock: 10, auto: 11, ruin: 11 };   // auto: each piece by its own colour (timber, plaster or stone)
export function paint(mat, kind, scale) {
  mat.defines = Object.assign({}, mat.defines, { FL_PAINT: PAINT_KINDS[kind] || 1 });
  if (scale != null) mat.defines.FL_PSCALE = Number(scale).toFixed(3);   // how big the pattern is drawn (bark: 1 = an everyday tree)
  if (kind === 'ruin') { if (REAL.on) mat.defines.FL_RUIN = 1; else mat.defines.FL_PAINT = 1; }   // (a ruin's kit: stone, but for its deep browns, which are planks, and its greens, which are moss)
  mat.needsUpdate = true;
  return mat;
}

/* draw a whole model like the film's hand-animated cast: crisp two-tone shading (see smooth.js) */
export function celAll(root) {
  root.traverse(o => {
    if (!o.isMesh || o.name === 'outline') return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m && m.isMeshToonMaterial && !(m.defines && m.defines.FL_CEL)) { m.defines = Object.assign({}, m.defines, { FL_CEL: 1 }); m.needsUpdate = true; }
    }
  });
  return root;
}

/* open water: a moving surface. Troughs and crests in two blues, the sky's colour laid over it where you look
   along it, the sun broken into glitter on the ripples, a little foam where the crests gather. Lit, fogged and
   shadowed like everything else (it is the toon material underneath). It keeps its own time. */
const WATER_T = { value: 0 };
export function waterMaterial({ color = 0x4aa6c4, deep = 0x12566e, emissive = 0x0e4a62, emissiveIntensity = 0.3, opacity = 0.86, scale = 1, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshToonMaterial({ color, emissive, emissiveIntensity, gradientMap: ramp(), transparent: true, opacity, side });
  const U = { uWaterT: WATER_T, uWaterDeep: { value: new THREE.Color(deep) }, uWaterSky: { value: new THREE.Color(0xcfe4f4) }, uWaterS: { value: scale } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    if (REAL.on) return realWater(sh);
    sh.vertexShader = 'varying vec3 vWaterP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWaterP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vWaterP; uniform float uWaterT; uniform vec3 uWaterDeep; uniform vec3 uWaterSky; uniform float uWaterS;
      float wH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(wH(i), wH(i + vec2(1, 0)), f.x), mix(wH(i + vec2(0, 1)), wH(i + vec2(1, 1)), f.x), f.y); }
      float wW(vec2 p, float t) { return wN(p * 0.33 + vec2(t * 0.22, t * 0.16)) * 0.5 + wN(p * 0.85 + vec2(-t * 0.37, t * 0.3)) * 0.3 + wN(p * 2.2 + vec2(t * 0.6, -t * 0.45)) * 0.2; }
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 wp = vWaterP.xz * uWaterS * 0.55;
        float wh = wW(wp, uWaterT), whx = wW(wp + vec2(0.3, 0.0), uWaterT), whz = wW(wp + vec2(0.0, 0.3), uWaterT);
        vec3 wn = normalize(vec3((wh - whx) * 2.2, 1.0, (wh - whz) * 2.2));
        vec3 wv = normalize(cameraPosition - vWaterP);
        float wfr = pow(1.0 - max(dot(wn, wv), 0.0), 3.0);
        float wfoam = smoothstep(0.78, 0.84, wN(wp * 0.4 + vec2(uWaterT * 0.1, -uWaterT * 0.08)) * 0.55 + wh * 0.5);
        diffuseColor.rgb = mix(uWaterDeep, diffuseColor.rgb, smoothstep(0.25, 0.8, wh));
        diffuseColor.rgb = mix(diffuseColor.rgb, uWaterSky, wfr * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.98, 1.0), wfoam * 0.3);
        diffuseColor.a = mix(diffuseColor.a, 1.0, clamp(wfr * 0.85 + wfoam * 0.3, 0.0, 1.0));`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 wl = normalize(inverseTransformDirection(directionalLights[0].direction, viewMatrix));
          float wsp = pow(max(dot(wn, normalize(wl + wv)), 0.0), 140.0);
          float wgl = pow(max(dot(normalize(wn + vec3(wN(wp * 6.0 + uWaterT) - 0.5, 0.0, wN(wp * 6.0 - uWaterT + 9.0) - 0.5) * 0.5), normalize(wl + wv)), 0.0), 60.0);
          outgoingLight += directionalLights[0].color * (wsp * 0.7 + step(0.72, wgl) * wgl * 0.28);
        }
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'water';
  if (FULL && REAL.on) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = m.blendDstAlpha = THREE.ZeroFactor; }   // no alpha left where there is water: mirror.js looks for it
  m.onBeforeRender = (renderer, scene) => {
    MIRROR.seen = performance.now();
    WATER_T.value = (performance.now() / 1000) % 3600;
    if (scene && scene.fog) U.uWaterSky.value.copy(scene.fog.color).lerp(_wWhite, 0.45);
  };
  return m;
}
/* real water: many small moving waves, the sky mirrored more and more toward the far side, clear and deep when you
   look straight down, and the sun broken up into glints */
function realWater(sh) {
  sh.vertexShader = 'varying vec3 vWaterP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWaterP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = `varying vec3 vWaterP; uniform float uWaterT; uniform vec3 uWaterDeep; uniform vec3 uWaterSky; uniform float uWaterS;
    vec2 wH2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2.0 - 1.0; }
    vec3 wG(vec2 p) {   // gradient noise: its height and its slope
      vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
      vec2 a = wH2(i), b = wH2(i + vec2(1, 0)), c = wH2(i + vec2(0, 1)), d = wH2(i + vec2(1, 1));
      float A = dot(a, f), B = dot(b, f - vec2(1, 0)), C = dot(c, f - vec2(0, 1)), D = dot(d, f - vec2(1, 1));
      return vec3(A + u.x * (B - A) + u.y * (C - A) + u.x * u.y * (A - B - C + D), a + u.x * (b - a) + u.y * (c - a) + u.x * u.y * (a - b - c + d) + du * (u.yx * (A - B - C + D) + vec2(B, C) - A));
    }
    ` + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 wp = vWaterP.xz * uWaterS; float wd = distance(cameraPosition, vWaterP), wt = uWaterT; vec2 wsl = vec2(0.0); float wh = 0.0;
      mat2 wr = mat2(0.8, 0.6, -0.6, 0.8); mat2 wm = mat2(1.0); float wf = 0.2, wa = 0.62;
      for (int i = 0; i < 6; i++) {
        float keep = 1.0 - smoothstep(0.25, 0.9, fwidth(wp.x) * wf + fwidth(wp.y) * wf);   // waves too small to see at this distance lie flat
        vec3 g = wG(wm * wp * wf + vec2(wt * (0.22 + 0.13 * float(i)), wt * 0.17 * (mod(float(i), 2.0) * 2.0 - 1.0)));
        wsl += (g.yz * wm) * wa * wf * keep; wh += g.x * wa * keep; wm = wr * wm; wf *= 1.95; wa *= 0.52;
      }
      vec3 wn = normalize(vec3(-wsl.x, 1.0, -wsl.y)), wv = normalize(cameraPosition - vWaterP);
      float wfr = 0.03 + 0.97 * pow(1.0 - max(dot(normalize(wn + vec3(0.0, 0.12, 0.0)), wv), 0.0), 5.0);
      vec3 wrf = reflect(-wv, wn);
      vec3 wsky = mix(uWaterSky, uWaterSky * vec3(0.38, 0.52, 0.78), smoothstep(0.0, 0.55, abs(wrf.y)));
      vec3 wbody = mix(uWaterDeep * 0.55, diffuseColor.rgb * 0.75, clamp(0.35 + wh * 0.7, 0.0, 1.0));
      diffuseColor.rgb = wbody;
      diffuseColor.a = mix(diffuseColor.a * 0.94, 1.0, clamp(wfr * 1.2 + smoothstep(15.0, 90.0, wd) * 0.6, 0.0, 1.0));`)
    .replace('#include <opaque_fragment>', `
      { float wday = clamp(max(max(ambientLightColor.r, hemisphereLights[0].skyColor.r * 0.95), 0.12), 0.0, 1.0);
        outgoingLight = mix(outgoingLight * 0.8, wsky * wday, clamp(wfr, 0.0, 0.92));
        #if NUM_DIR_LIGHTS > 0
          vec3 wl = normalize(inverseTransformDirection(directionalLights[0].direction, viewMatrix)), wq = normalize(wl + wv);
          outgoingLight += directionalLights[0].color * (pow(max(dot(wn, wq), 0.0), 520.0) * 1.6 + pow(max(dot(wn, wq), 0.0), 60.0) * 0.05);
        #endif
      }
      #include <opaque_fragment>`);
}
const _wWhite = new THREE.Color(0xa8d4f2);

export function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: ramp() }, opts));
}

/* the film look's coloured ink lines are always on (1); kept as a uniform so a line can still blend */
export const STYLE = { on: { value: 1 } };

/* inverted-hull ink outline that respects fog. With the film style on, the line takes a deep
   shade of the colour it rings (`tint`) instead of plain ink, the way coloured-line cel art does. */
const outlineCache = new Map();
export function outlineMaterial(thickness = 0.04, color = 0x1a1008, tint = null) {
  const key = thickness + ':' + color + ':' + tint;
  if (outlineCache.has(key)) return outlineCache.get(key);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uColor: { value: new THREE.Color(color) }, uThick: { value: thickness * 0.6 }, uTint: { value: new THREE.Color(tint ?? color) },   // a fine, painted line
    }]),
    vertexShader: `
      uniform float uThick;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position + normal * uThick;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform vec3 uTint; uniform float uStyle;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(mix(uColor, uTint, uStyle), 1.0);
        #include <fog_fragment>
      }`,
    side: THREE.BackSide, fog: true,
  });
  m.uniforms.uStyle = STYLE.on;
  outlineCache.set(key, m);
  return m;
}

/* the deep shade of a material's own colour, for its line (null when it has no plain colour) */
function inkFor(mat, color) {
  if (Array.isArray(mat) || !mat || !mat.color) return null;
  const ink = mat.userData && mat.userData.ink;     // a textured material can name the colour its line should follow
  if (ink == null && (mat.map || mat.vertexColors)) return null;   // its colour lives in a texture or the vertices
  const c = new THREE.Color(ink ?? mat.color), base = new THREE.Color(color ?? 0x1a1008);
  c.multiplyScalar(0.28).lerp(base, 0.35);
  return c.getHex();
}

/* the hand-inked line round everything: off for the real-surface look (set INK.on before the world is built to bring it back) */
export const INK = { on: false };
export function addOutline(mesh, thickness = 0.04, color) {
  const o = new THREE.Mesh(mesh.geometry, outlineMaterial(thickness, color, inkFor(mesh.material, color)));
  o.name = 'outline';
  o.visible = INK.on;   // the ink line belongs to the painted look; the real-surface look draws none
  o.castShadow = false; o.receiveShadow = false;
  mesh.add(o);
  return o;
}

/* outline every mesh in a group (skipping glows/transparent bits) */
export function outlineAll(root, thickness = 0.035) {
  const list = [];
  root.traverse(o => { if (o.isMesh && !o.userData.noOutline && !(o.material && o.material.transparent)) list.push(o); });
  list.forEach(m => addOutline(m, thickness));
}

export function shadowAll(root, cast = true, receive = true) {
  root.traverse(o => { if (o.isMesh && o.name !== 'outline') { o.castShadow = cast; o.receiveShadow = receive; } });
}

/* soft round glow, used by sprites and particles */
let GLOW = null;
export function glowTexture() {
  if (GLOW) return GLOW;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  GLOW = new THREE.CanvasTexture(c);
  GLOW.colorSpace = THREE.SRGBColorSpace;
  return GLOW;
}

/* a soft sheet of mist: no glow, no hard centre — it greys the view rather than lighting it */
let MIST = null;
export function mistSprite(color = 0xe8eef4, w = 30, h = 9, opacity = 0.35) {
  if (!MIST) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    for (let i = 0; i < 9; i++) {   // a few overlapping puffs, so it reads as a cloud and not a disc
      const x = 34 + Math.random() * 60, y = 50 + Math.random() * 28, r = 26 + Math.random() * 22;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.22)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    }
    MIST = new THREE.CanvasTexture(c); MIST.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: MIST, color, transparent: true, opacity, depthWrite: false }));
  s.scale.set(w, h, 1); s.userData.noOutline = true;
  // mist has no light of its own: it goes dark with the land round it (the haze's own brightness says how dark)
  const own = s.material.color.clone(), f = new THREE.Color();
  s.onBeforeRender = (r, sc) => { if (!sc.fog) return; f.copy(sc.fog.color); s.material.color.copy(own).multiplyScalar(Math.min(1, 0.1 + 2.2 * (0.3 * f.r + 0.59 * f.g + 0.11 * f.b))); };
  return s;
}

export function glowSprite(color, size = 1, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  s.scale.set(size, size, size);
  s.userData.noOutline = true;
  return s;
}

/* ============================================================
   Particles — one Points cloud, CPU-simulated, additive glow.
   ============================================================ */
/* rings spreading on still water: swimming strokes, wading feet, something dropping in */
export class Ripples {
  constructor(scene, n = 28) {
    const geo = new THREE.RingGeometry(0.86, 1, 40); geo.rotateX(-Math.PI / 2);
    this.list = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0, depthWrite: false, fog: true }));
      m.visible = false; m.renderOrder = 2; m.frustumCulled = false; scene.add(m);
      this.list.push({ m, t: 0, life: 1, s: 1 });
    }
    this.k = 0;
  }
  spawn(x, y, z, size = 1, life = 1.4) {
    const r = this.list[this.k++ % this.list.length];
    r.m.position.set(x, y + 0.03, z); r.t = 0; r.life = life; r.s = size; r.m.visible = true;
  }
  update(dt) {
    for (const r of this.list) {
      if (!r.m.visible) continue;
      r.t += dt; const u = r.t / r.life;
      if (u >= 1) { r.m.visible = false; continue; }
      const k = r.s * (0.25 + Math.sqrt(u) * 1.9); r.m.scale.set(k, 1, k);
      r.m.material.opacity = 0.34 * (1 - u) * (1 - u);
    }
  }
}

/* a front of light running out over the ground from a heavy blow */
class Waves {
  constructor(scene, n = 5) {
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.k = 0;
    this.list = Array.from({ length: n }, () => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uU: { value: 0 }, uCol: { value: new THREE.Color() }, uSeed: { value: 0 } },
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vP; uniform float uU, uSeed; uniform vec3 uCol;
          void main(){
            float r = length(vP), a = atan(vP.y, vP.x), wob = sin(a * 9.0 + uSeed) * 0.5 + sin(a * 23.0 - uSeed * 2.0) * 0.3 + sin(a * 41.0 + uSeed * 5.0) * 0.2;
            float R = 0.94 - 0.03 * wob, front = smoothstep(R - 0.34, R, r) * (1.0 - smoothstep(R, R + 0.045, r));
            float g = front * front * (0.75 + 0.25 * wob) * (1.0 - uU) * (1.0 - uU);
            gl_FragColor = vec4(uCol * g * 0.9 + vec3(pow(front, 9.0) * 0.35 * (1.0 - uU)), 1.0);
          }`,
      }));
      m.visible = false; m.frustumCulled = false; m.renderOrder = 8; m.userData.noOutline = m.userData.noSolid = true; scene.add(m);
      return { m, t: 0, life: 1, r: 1 };
    });
  }
  spawn(x, y, z, r, life, color) {
    const w = this.list[this.k++ % this.list.length]; w.t = 0; w.life = life; w.r = r;
    w.m.position.set(x, y, z); w.m.material.uniforms.uCol.value.set(color); w.m.material.uniforms.uSeed.value = Math.random() * 40; w.m.scale.setScalar(0.01); w.m.visible = true;
  }
  update(dt) {
    for (const w of this.list) {
      if (!w.m.visible) continue;
      w.t += dt; const u = w.t / w.life; if (u >= 1) { w.m.visible = false; continue; }
      w.m.scale.setScalar(w.r * (1 - Math.pow(1 - u, 3))); w.m.material.uniforms.uU.value = u;
    }
  }
}

export class Particles {
  constructor(scene, max = 2500, matte = false) {
    this.max = max; this.matte = matte;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.cursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    if (!matte) geo.setAttribute('vel', new THREE.BufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: glowTexture() }, uScale: { value: 400 } },
      /* a spark that's moving is a thin streak along its way, hot in the middle; one at rest is a soft mote.
         None of them grows past a small part of the screen, however close it flies to the eye. */
      vertexShader: `
        attribute float size; attribute float alpha; attribute vec3 color;
        varying vec3 vCol; varying float vA; varying vec4 vS;
        uniform float uScale;
        #if MATTE == 0
        attribute vec3 vel;
        #endif
        void main() {
          vCol = color; vA = alpha; vS = vec4(1.0, 0.0, 1.0, 0.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float z = max(0.1, -mv.z), s = size * uScale / z;
          #if MATTE == 0
          s = min(s * 0.82, uScale * 0.075);
          vec3 v = (modelViewMatrix * vec4(vel, 0.0)).xyz;
          vec2 d = (v.xy + mv.xy * v.z / z) * uScale / z * 0.034;
          float L = min(length(d), uScale * 0.16), k = smoothstep(0.25, 1.4, L / max(s, 0.5)), full = s * mix(1.0, 0.62, k) + L * k;
          vS = vec4(L > 0.01 ? d / length(d) : vec2(1.0, 0.0), full / max(s * mix(1.0, 0.3, k), 1.5), k);
          s = full;
          #endif
          gl_PointSize = s;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; varying vec3 vCol; varying float vA; varying vec4 vS;
        void main() {
          #if MATTE == 1
          vec4 t = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vCol, t.a * vA * 0.7);
          #else
          vec2 p = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
          vec2 q = vec2(dot(p, vS.xy), dot(p, vec2(-vS.y, vS.x)) * vS.z);
          if (abs(q.y) > 0.5) discard;
          float head = mix(1.0, smoothstep(-0.5, 0.42, q.x), vS.w);   // brightest at the front, fading off behind
          vec4 t = texture2D(uMap, q + 0.5);
          float core = t.a * t.a * t.a;
          gl_FragColor = vec4(vCol * t.rgb * (0.8 + vS.w * 0.7) + vec3(core * 0.5), t.a * vA * head);
          #endif
        }`,
      defines: { MATTE: matte ? 1 : 0 },
      transparent: true, depthWrite: false, blending: matte ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    this.tmpC = new THREE.Color();
    /* dust, smoke, splinters and earth don't shine: they go to a second system drawn as matte puffs */
    this.waves = matte ? null : new Waves(scene);
    this.dust = matte ? null : new Particles(scene, Math.min(1500, Math.ceil(max / 2)), true);
  }

  emit(x, y, z, o = {}) {
    if (this.dust && (o.matte ?? this.dull(o.color ?? 0xffa040))) return this.dust.emit(x, y, z, o);
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    const sp = o.speed ?? 2;
    const vx = o.vx ?? (Math.random() - 0.5) * sp, vy = o.vy ?? (Math.random() - 0.2) * sp, vz = o.vz ?? (Math.random() - 0.5) * sp;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.tmpC.set(o.color ?? 0xffa040);
    this.col[i3] = this.tmpC.r; this.col[i3 + 1] = this.tmpC.g; this.col[i3 + 2] = this.tmpC.b;
    this.life[i] = this.maxLife[i] = o.life ?? 1;
    this.baseSize[i] = o.size ?? 0.4;
    this.grav[i] = o.gravity ?? 0;
    this.drag[i] = o.drag ?? 1.5;
    this.alpha[i] = 1;
  }

  burst(x, y, z, n, o = {}) { for (let k = 0; k < n; k++) this.emit(x, y, z, o); }

  /* a flat ring of particles flying outward */
  ring(x, y, z, n, speed, o = {}) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const j = 0.55 + Math.random() * 0.6, b = a + (Math.random() - 0.5) * 0.3;   // not a neat circle of beads: sparks thrown out
      this.emit(x, y, z, Object.assign({}, o, { vx: Math.cos(b) * speed * j, vy: (o.vy ?? 0.4) + (Math.random() - 0.3) * Math.abs(speed) * 0.12, vz: Math.sin(b) * speed * j, size: (o.size ?? 0.4) * (0.5 + Math.random() * 0.5) }));
    }
    if (this.waves && speed >= 6 && !this.dull(o.color ?? 0xffa040)) this.waves.spawn(x, y, z, Math.min(9, speed * (o.life ?? 1) * 0.55), Math.min(0.7, o.life ?? 0.5), o.color ?? 0xffa040);
  }

  dull(c) { if (typeof c !== 'number') return false; const r = (c >> 16 & 255) / 255, g = (c >> 8 & 255) / 255, b = (c & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); return (mx - mn) / Math.max(mx, 1e-3) < 0.33 && 0.3 * r + 0.59 * g + 0.11 * b < 0.8; }
  update(dt) {
    if (this.dust) this.dust.update(dt);
    if (this.waves) this.waves.update(dt);
    const n = this.max;
    for (let i = 0; i < n; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      this.life[i] -= dt;
      const i3 = i * 3, k = Math.exp(-this.drag[i] * dt);
      this.vel[i3] *= k; this.vel[i3 + 2] *= k;
      this.vel[i3 + 1] = this.vel[i3 + 1] * k + this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const t = this.life[i] / this.maxLife[i];
      this.alpha[i] = Math.min(1, t * 2.2);
      this.size[i] = this.baseSize[i] * (0.35 + 0.65 * t);
    }
    const a = this.geo.attributes;
    a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = true; if (a.vel) a.vel.needsUpdate = true;
  }

  setScale(px) { this.points.material.uniforms.uScale.value = px; if (this.dust) this.dust.setScale(px); }
}

/* a teardrop flame tongue: round base at y=0, pointed tip at y=h, the tip leaning along +x */
function flameTongue(h, w, lean = 0, seg = 8) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, r = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.9) * Math.pow(1 - t, 0.35);
    pts.push(new THREE.Vector2(Math.max(r * w * 1.2, 0.0001), t * h));
  }
  const g = new THREE.LatheGeometry(pts, seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h; p.setX(i, p.getX(i) + lean * h * t * t); }
  g.computeVertexNormals();
  return g;
}
/* a seat by the fire: a length of log lying on the ground, along x */
export function seatLog(len = 2.1, r = 0.27) {
  const g = new THREE.Group(), q = new THREE.CylinderGeometry(r * 0.94, r, len, 18, 6), p = q.attributes.position;
  for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), f = Math.hypot(p.getX(k), p.getZ(k)) < r * 0.5 ? 1 : 1 + 0.05 * Math.sin(a * 3 + len) + 0.03 * Math.sin(p.getY(k) * 5 + a * 2); p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); }
  q.rotateZ(Math.PI / 2); q.computeVertexNormals(); const m = new THREE.Mesh(q, paint(toon(0x5e4430), 'bark')); m.userData.keepFacets = true; m.castShadow = m.receiveShadow = true; g.add(m);
  for (const s of [-1, 1]) for (const [k, c] of [[0.86, 0xc09a68], [0.56, 0xa8804e], [0.26, 0x8e683c]]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(r * k, r * k, 0.012, 18).rotateZ(Math.PI / 2), toon(c)); e.position.x = s * (len / 2 + 0.004 + (1 - k) * 0.012); e.userData.keepFacets = e.userData.noOutline = e.userData.noSolid = true; g.add(e); }
  return g;
}
/* a real campfire: a ring of stones, a teepee of logs (charred where they meet), and flames that lick and
   flicker — red outside, orange, a yellow-white heart — with a soft glow over it. update(t) makes it burn;
   set the group's visible to put it out. */
export function buildCampfire(scale = 1) {
  const g = new THREE.Group(); g.scale.setScalar(scale);
  if (REAL.on) {   // a ring of field stones shoulder to shoulder, a heap of ash with embers in it, split logs leaning in
    const lump = (r, seed) => { const q = new THREE.SphereGeometry(r, 16, 12), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + 0.13 * Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 2) + 0.1 * Math.sin(z * 4.3 + seed * 3 + x * 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } q.computeVertexNormals(); return q; };
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.keepFacets = true; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const rock = [0x8a8278, 0x766f66, 0x978d80].map(c => paint(toon(c), 'rock')), bark = paint(toon(0x4e3524), 'bark'), char = toon(0x17110d), ashM = paint(toon(0x4a4440), 'rock'), ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.42, 0.08) });
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, r = 0.8 + 0.05 * Math.sin(i * 2.4), m = add(lump(0.21 + 0.035 * Math.sin(i * 3.7), i * 1.7), rock[i % 3], Math.cos(a) * r, 0.07, Math.sin(a) * r); m.scale.set(1, 0.78, 1.08); m.rotation.y = -a; }
    const heap = add(lump(0.62, 2), ashM, 0, 0, 0); heap.scale.y = 0.16;
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.09 + 0.025 * i, m = add(lump(0.045 + (i % 3) * 0.014, i), i % 3 ? ember : char, Math.cos(a) * r, 0.1 - r * 0.05, Math.sin(a) * r); m.castShadow = false; m.userData.noOutline = true; }
    const top = new THREE.Vector3(0, 0.66, 0), foot = new THREE.Vector3();
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.3 + (i % 2) * 0.22, far = 0.46 + (i % 3) * 0.06; foot.set(Math.cos(a) * far, 0.07, Math.sin(a) * far);
      const len = 0.86 + (i % 3) * 0.13, q = new THREE.CylinderGeometry(0.052, 0.082, len, 12, 5), p = q.attributes.position;
      for (let k = 0; k < p.count; k++) { const an = Math.atan2(p.getZ(k), p.getX(k)), f = 1 + 0.12 * Math.sin(an * 3 + i) + 0.08 * Math.sin(p.getY(k) * 9 + an * 2); p.setX(k, p.getX(k) * f + 0.018 * Math.sin(p.getY(k) * 5 + i)); p.setZ(k, p.getZ(k) * f); }
      q.translate(0, len / 2, 0).rotateX(Math.PI / 2); q.computeVertexNormals();
      const m = add(q, bark, foot.x, foot.y, foot.z); m.lookAt(top.x + Math.sin(i * 2.1) * 0.07, top.y, top.z + Math.cos(i * 1.7) * 0.07);
      const tip = add(new THREE.CylinderGeometry(0.056, 0.064, len * 0.42, 12).translate(0, len * 0.81, 0).rotateX(Math.PI / 2), char, foot.x, foot.y, foot.z); tip.quaternion.copy(m.quaternion);   // (burnt black where they meet)
    }
    const f = flames(1.15, 1.6); f.position.y = 0.06; g.add(f); const glow = glowSprite(0xff8a3a, 3.2, 0.3); glow.position.y = 0.7; g.add(glow);
    g.userData.update = t => { glow.material.opacity = 0.26 + Math.sin(t * 9) * 0.04 + Math.sin(t * 23) * 0.03; };
    return g;
  }
  const stone = toon(0x8a8278), stone2 = toon(0x6e675e), log = toon(0x5a3a22), ash = toon(0x2a1c14);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), i % 3 ? stone : stone2);
    s.position.set(Math.cos(a) * 0.78, 0.09, Math.sin(a) * 0.78); s.scale.set(1.25, 0.75, 1); s.rotation.set(i, i * 2.3, 0); g.add(s);
  }
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.06, 14), ash); bed.position.y = 0.03; g.add(bed);
  const top = new THREE.Vector3(0, 0.78, 0);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.3, foot = new THREE.Vector3(Math.cos(a) * 0.5, 0.04, Math.sin(a) * 0.5), len = foot.distanceTo(top);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, len, 6).rotateX(Math.PI / 2), log);
    m.position.copy(foot).lerp(top, 0.5); m.lookAt(top); g.add(m);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), ash); tip.position.copy(foot).lerp(top, 0.82); g.add(tip);
  }
  const flameM = (c, op, add) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const outer = flameM(0xe8501a, 0.92), mid = flameM(0xff9a2a, 0.95), core = flameM(0xffe7a0, 0.9, true);
  const tongues = [];
  const tongue = (h, w, x, z, lean, ry, mat) => {
    const m = new THREE.Mesh(flameTongue(h, w, lean), mat); m.position.set(x, 0.06, z); m.rotation.y = ry; m.renderOrder = 2; m.userData.noOutline = true; g.add(m);
    tongues.push({ m, ph: Math.random() * 6.3, f: 7 + Math.random() * 7, h0: 1 }); return m;
  };
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; tongue(0.75 + (i % 2) * 0.3, 0.2, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.25, -a, outer); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.6; tongue(0.85 + (i % 2) * 0.25, 0.15, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.18, -a, mid); }
  tongue(1.25, 0.16, 0, 0, 0.05, 0, mid);
  tongue(0.7, 0.1, 0, 0, 0.04, 0, core);
  const glow = glowSprite(0xff8a3a, 3.2, 0.55); glow.position.y = 0.7; g.add(glow);
  g.userData.update = t => {
    for (const T of tongues) {
      const s = 0.82 + Math.sin(t * T.f + T.ph) * 0.14 + Math.sin(t * T.f * 2.3 + T.ph * 1.7) * 0.08;
      T.m.scale.set(1 + (1 - s) * 0.4, s, 1 + (1 - s) * 0.4);
      T.m.rotation.z = Math.sin(t * 3.1 + T.ph) * 0.08; T.m.rotation.x = Math.sin(t * 2.7 + T.ph * 2) * 0.08;
    }
    glow.material.opacity = 0.45 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04;
  };
  return g;
}

/* warm pools of light on the ground under lamps: one instanced decal per glow found hung low over the ground, each in
   its own lamp's colour. groundY(x, z, y) gives the floor under a lamp, heightAt(x, z) the land. The caller sets the
   returned mesh's material.opacity with the dark (0 by day). */
export function lightPools(scene, groundY, heightAt) {
  const list = [], v = new THREE.Vector3(), white = new THREE.Color(1, 1, 1);
  scene.traverse(o => {
    if (!o.isSprite || !o.material || o.material.blending !== THREE.AdditiveBlending || list.length >= 160) return;
    const c = o.material.color; if (o.scale.x < 0.9 || o.scale.x > 8 || c.r + c.g + c.b < 1.2) return;   // a lamp's glow: not a mote, not a whole sky
    o.getWorldPosition(v); const gy = heightAt(v.x, v.z), h = v.y - gy; if (h < 0.4 || h > 9) return;
    list.push([v.x, groundY(v.x, v.z, v.y) + 0.06, v.z, Math.min(7, 2.2 + h * 0.9), c.clone().lerp(white, 0.2)]);
  });
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }), Math.max(1, list.length));
  const o2 = new THREE.Object3D(); list.forEach(([x, y, z, r, c], i) => { o2.position.set(x, y, z); o2.scale.set(r, 1, r); o2.updateMatrix(); m.setMatrixAt(i, o2.matrix); m.setColorAt(i, c); });
  m.count = list.length; m.userData.noOutline = true; m.renderOrder = 3; scene.add(m);
  return m;
}

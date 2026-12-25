// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The heavens over the Mbaru Tatu.
     galaxyLayer   Pia'don's outer cloud: a river of far suns with
                   its bright heart, the dark lanes of dust across
                   it, and the etherium's own veils of violet, teal
                   and gold;
     starField     thousands of single stars, few of them bright,
                   most of them faint, each its own heat and colour;
     heavenlyBody  the sister worlds (seas, ranges, weather that
                   turns in spirals, air that glows at the edge),
                   the Kalo (craters, old lava) and the ringed
                   wanderer;
     Vapour        real clouds, with an inside: light is walked
                   through them (the full game only).
   Everything slow to work out is worked out once, on the graphics
   card, the first time it is about to be seen, and kept as a
   picture. After that a planet costs less to draw than a tree.
   ============================================================ */
import * as THREE from 'three';
import { FULL } from './tier.js';
import { mulberry32 } from './util.js';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const q = typeof location !== 'undefined' ? /[?&]bake=([\d.]+)/.exec(location.search) : null;   // (?bake=0.25: smaller pictures, for trying things out without a graphics card)
const BAKE = q ? +q[1] : 1;
const size = (full, light) => Math.max(64, Math.round((FULL ? full : COARSE ? light / 2 : light) * BAKE / 32) * 32);

/* the shared noises (no sines: those differ from one card to the next) */
export const NOISE = `
  float hh(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 hh3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  const mat3 TW = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);   // each finer layer turned, so no grid shows
  float fb(vec3 p, int o){ float a = 0.5, s = 0.0; for (int i = 0; i < 10; i++) { if (i >= o) break; s += a * vn(p); p = TW * p * 2.03 + 11.7; a *= 0.5; } return s; }
  float rg(vec3 p, int o){ float a = 0.5, s = 0.0, w = 1.0; for (int i = 0; i < 10; i++) { if (i >= o) break; float n = 1.0 - abs(vn(p) * 2.0 - 1.0); n *= n * w; w = clamp(n * 1.7, 0.0, 1.0); s += n * a; p = TW * p * 2.07 + 7.3; a *= 0.5; } return s; }`;

/* ---------------- pictures worked out on the card ---------------- */
const quad = typeof document === 'undefined' ? null : new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); if (quad) quad.frustumCulled = false;
const qscene = new THREE.Scene(); if (quad) qscene.add(quad);
const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/* draw something on the side while a scene is being drawn, and put everything back */
function aside(renderer, fn) {
  const rt = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled, info = renderer.info.autoReset;
  renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false; renderer.info.autoReset = false;
  fn(); renderer.setRenderTarget(rt, face, mip); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; renderer.xr.enabled = xr; renderer.info.autoReset = info;
}
/* The big pictures are painted a small square at a time, and only as many squares as the card has shown it can keep up with
   (it says when each lot is done): one long job would freeze the game, and a weak card gives up on those altogether. */
const RUSH = !!q && !/[?&]slow\b/.test(location.search), TILE = 128, jobs = [];   // (with ?bake= everything at once, for test pictures; &slow: a bit at a time all the same)
let fence = null, sent = 0, many = 3;
export const baking = () => jobs.length;   // how many pictures are still being painted
let wanted = -1e9;
/* has the card finished the last lot? */
function free(gl, now) {
  if (!fence) return true; const wait = now - sent; if (wait < 20000 && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
  gl.deleteSync(fence); fence = null; many = wait < 26 ? Math.min(48, many + 3) : wait > 45 ? Math.max(3, many >> 1) : many; return true;
}
function mark(gl, now) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); sent = now; }
/* something that has to be there before a thing can be seen at all: these take turns, one to a frame, ahead of the rest. False: not yet, ask again */
function turn(renderer, fn) {
  if (RUSH) { fn(); return true; } const gl = renderer.getContext(), now = performance.now(); wanted = now; if (!free(gl, now)) return false;
  fn(); mark(gl, now); return true;
}
function tend(renderer) {
  if (!jobs.length) return; const gl = renderer.getContext(), now = performance.now(); if (now - wanted < 400 || !free(gl, now)) return;
  aside(renderer, () => { for (let k = 0; k < many && jobs.length; k++) if (jobs[0].piece(renderer)) { const j = jobs.shift(); j.m.dispose(); j.done(j.rt.texture); } });
  mark(gl, now);
}
/* a picture on the inside of a box, one direction to a point: frag gives `vec4 look(vec3 d)`. A small one is there at once;
   give(texture) is called with that, and again when the sharp one is ready. Returns a way to call it off */
function bakeCube(renderer, n, frag, uniforms, give, { half = false } = {}) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uF: { value: 0 } }, vertexShader: VQ, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    fragmentShader: `varying vec2 vUv; uniform float uF; ${frag}
      void main(){ vec2 a = vUv * 2.0 - 1.0; vec3 d = uF < 0.5 ? vec3(1.0, -a.y, -a.x) : uF < 1.5 ? vec3(-1.0, -a.y, a.x) : uF < 2.5 ? vec3(a.x, 1.0, a.y) : uF < 3.5 ? vec3(a.x, -1.0, -a.y) : uF < 4.5 ? vec3(a.x, -a.y, 1.0) : vec3(-a.x, -a.y, -1.0);
        gl_FragColor = look(normalize(d)); }` });
  const box = n => { const rt = new THREE.WebGLCubeRenderTarget(n, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); rt.texture.anisotropy = 4; rt.texture.renderTarget = rt; return rt; };
  const paint = (rt, f, last) => { quad.material = m; rt.texture.generateMipmaps = last; m.uniforms.uF.value = f; m.uniformsNeedUpdate = true; renderer.setRenderTarget(rt, f); renderer.render(qscene, qcam); };
  const first = box(RUSH ? n : Math.min(n, 128)); aside(renderer, () => { for (let f = 0; f < 6; f++) paint(first, f, f === 5); }); give(first.texture);
  if (first.width === n) { m.dispose(); return () => {}; }
  const rt = box(n), side = Math.ceil(n / TILE), all = side * side * 6; let i = 0; rt.scissorTest = true;
  const job = { m, rt, done: t => { give(t); first.dispose(); }, piece() { const k = i % (side * side); rt.scissor.set((k % side) * TILE, Math.floor(k / side) * TILE, TILE, TILE); paint(rt, Math.floor(i / (side * side)), i === all - 1); return ++i === all; } };
  job.all = all; jobs.push(job); jobs.sort((a, b) => a.all - b.all); return () => { const k = jobs.indexOf(job); if (k >= 0) { jobs.splice(k, 1); m.dispose(); rt.dispose(); } };
}

/* ---------------- Pia'don's outer cloud ---------------- */
/* the river's own directions: it rises beside the great sister world and goes over your head */
const _p1 = new THREE.Vector3(0.22, 0.1, -0.97).normalize(), _p2 = new THREE.Vector3(0.62, 0.78, 0.05).normalize();
const POLE = new THREE.Vector3().crossVectors(_p1, _p2).normalize(), HEART = _p1.clone().multiplyScalar(0.86).addScaledVector(_p2, 0.42).normalize(), SIDE = new THREE.Vector3().crossVectors(POLE, HEART).normalize();
const v3 = v => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;
const GALAXY = `${NOISE}
  vec4 look(vec3 d) {
    float lat = asin(clamp(dot(d, ${v3(POLE)}), -1.0, 1.0)), lon = atan(dot(d, ${v3(SIDE)}), dot(d, ${v3(HEART)}));
    vec3 w = vec3(fb(d * 2.6, 6), fb(d * 2.6 + 7.0, 6), fb(d * 2.6 + 17.0, 6)) - 0.49;
    float near = exp(-lon * lon / 0.42), l = lat + w.x * 0.16, wide = 0.085 + 0.1 * near + 0.05 * w.y;
    float river = exp(-l * l / (wide * wide)) * (0.3 + 0.7 * exp(-lon * lon / 2.2)), veil = exp(-l * l / (wide * wide * 7.0)) * 0.16;
    float clump = fb(d * 11.0 + w * 3.0, 7); river *= 0.35 + 1.5 * smoothstep(0.28, 0.72, clump);
    float heart = exp(-(lon * lon * 9.0 + l * l * 42.0));
    vec3 c = mix(vec3(0.30, 0.40, 0.72), vec3(0.95, 0.72, 0.50), clamp(near * 0.75 + heart, 0.0, 1.0)) * (river * 0.15 + veil * 0.06) + vec3(1.0, 0.74, 0.46) * heart * 0.42;
    // lanes of dust: torn along the river, and light going through them comes out red
    float lane = exp(-pow(l + w.z * 0.05, 2.0) / (wide * wide * 0.32)), torn = rg(d * vec3(4.4) + w * 2.4, 8), dust = smoothstep(0.24, 0.72, torn + (fb(d * 19.0, 5) - 0.5) * 0.45) * lane;
    float spurs = smoothstep(0.42, 0.78, rg(d * 3.1 + w * 1.7 + 4.0, 7)) * exp(-l * l / (wide * wide * 3.4)) * 0.55;
    c *= exp(-(dust * 1.9 + spurs) * vec3(1.25, 1.9, 2.7));
    // nurseries of young suns, rose-coloured, strung along the lanes
    float nur = pow(vn(d * 13.0 + 3.0), 9.0) * 5.0 * exp(-l * l / (wide * wide * 1.4)); c += vec3(1.0, 0.24, 0.36) * nur * 0.045 * (0.4 + clump);
    // the countless suns too faint to tell apart: a grain
    float gr = vn(d * 420.0) * vn(d * 910.0 + 5.0); c *= 0.72 + 1.5 * gr; c += vec3(0.8, 0.87, 1.0) * pow(gr, 5.0) * 2.4 * (river + veil * 1.5 + 0.02);
    // the etherium's veils: folded cloth of light, lit along its hems
    for (int k = 0; k < 3; k++) {
      vec3 at = k == 0 ? normalize(vec3(-0.35, 0.62, -0.70)) : k == 1 ? normalize(vec3(0.85, 0.42, 0.32)) : normalize(vec3(-0.70, 0.40, 0.59));
      vec3 c1 = k == 0 ? vec3(0.10, 0.42, 0.52) : k == 1 ? vec3(0.42, 0.13, 0.50) : vec3(0.12, 0.20, 0.58), c2 = k == 0 ? vec3(0.50, 0.16, 0.52) : k == 1 ? vec3(0.95, 0.40, 0.26) : vec3(0.10, 0.52, 0.50);
      float far = 1.0 - dot(d, at), o = float(k) * 13.0, m = exp(-far * far / (k == 0 ? 0.05 : 0.075));
      if (m < 0.01) continue;
      vec3 qv = d * 3.6 + o, wv = vec3(fb(qv, 5), fb(qv + 5.2, 5), fb(qv + 9.7, 5)) - 0.49; vec3 q2 = d * 4.2 + wv * 3.0 + o;
      float body = smoothstep(0.34, 0.8, fb(q2, 8)), hem = pow(rg(q2 * 0.9 + wv, 8), 1.6), hole = smoothstep(0.35, 0.7, fb(q2 * 1.7 + 20.0, 7));
      c *= 1.0 - 0.35 * m * hole * body;
      c += (mix(c1, c2, smoothstep(0.36, 0.64, fb(q2 * 0.8 + 31.0, 5))) * body * 0.085 + mix(c2, vec3(1.0, 0.86, 0.7), 0.35) * hem * body * 0.17) * m * (1.0 - 0.75 * hole);
    }
    return vec4(max(c, 0.0), 1.0);
  }`;
let _gal = null;
const GAL = { value: null };
export function galaxy(renderer) { if (!_gal) turn(renderer, () => { _gal = true; bakeCube(renderer, size(1280, 640), GALAXY, {}, t => { GAL.value = t; }, { half: true }); }); tend(renderer); return GAL.value; }
export const GALAXY_SAMPLER = GAL;   // hand it to a sky's own uniforms; call galaxy(renderer) before it is drawn
/* for skies of their own (the story's lands): the river and the stars, as one layer to fade in */
export function nightLayer() {
  const u = { tG: GAL, uK: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: 'varying vec3 vD; uniform samplerCube tG; uniform float uK; void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(textureCube(tG, d).rgb * uK * smoothstep(-0.02, 0.22, d.y), 0.0); }' }));
  m.frustumCulled = false; m.renderOrder = -9.8; m.onBeforeRender = r => galaxy(r);
  const s = starField(), g = new THREE.Group(); g.add(m, s);
  return { group: g, set(k) { u.uK.value = k; s.material.uniforms.uK.value = k; m.visible = s.visible = k > 0.01; }, update(t) { s.material.uniforms.uT.value = t; } };
}

/* ---------------- the stars ---------------- */
export function starField(n = FULL ? 15000 : COARSE ? 3500 : 7000) {
  const R = mulberry32(9091), P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n * 2), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let y = R() * 1.08 - 0.08, a = R() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - y * y)); v.set(Math.cos(a) * r, y, Math.sin(a) * r);
    if (i % 5 < 2) { const h = v.dot(POLE); v.addScaledVector(POLE, -h * (0.72 + 0.2 * R())).normalize(); if (v.y < -0.08) v.negate(); }   // more of them along the river
    P.set([v.x, v.y, v.z], i * 3);
    // brightness as it falls in a real sky: for every bright one, dozens you can only just see
    const m = Math.min(9, 0.16 * Math.pow(1 - R() * 0.9994, -0.62)), t = R(), hot = t < 0.62 ? 0 : t < 0.8 ? 1 : t < 0.93 ? 2 : 3;
    const c = [[0.72, 0.82, 1], [1, 0.97, 0.92], [1, 0.84, 0.62], [1, 0.62, 0.4]][hot], w = 0.35 + 0.65 * R();
    C.set(c.map(k => (1 + (k - 1) * w)), i * 3); S.set([m, R()], i * 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 2));
  const mat = new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 }, uT: { value: 0 }, uH: { value: 900 }, uUp: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: `attribute vec3 aC; attribute vec2 aS; uniform float uK, uT, uH, uUp; varying vec3 vC; varying float vB;
      void main(){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 3000.0, 1.0); gl_Position = p.xyww; float h = position.y;
        float tw = 1.0 - (0.12 + 0.4 * (1.0 - smoothstep(0.0, 0.5, h))) * (0.5 + 0.5 * sin(uT * (2.0 + 5.0 * aS.y) + aS.y * 91.0) * sin(uT * 1.3 + aS.y * 47.0));   // they flicker most low down, through the most air
        float px = uH / 900.0, b = aS.x * tw * uK * mix(smoothstep(0.05, 0.5, h), smoothstep(-0.02, 0.2, h), uUp), big = clamp(sqrt(aS.x) * 1.25, 0.9, 3.6);
        vB = smoothstep(1.4, 4.0, aS.x); gl_PointSize = max(1.8, (big * (1.0 + vB * 3.2) + 0.7) * px); float want = big * px; vC = aC * b * (vB > 0.0 ? 1.0 : clamp(want * want / 2.2, 0.35, 1.6)); if (b < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec3 vC; varying float vB; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q); float k = 1.0 + vB * 3.2, core = exp(-r * r * 3.4 * k * k), halo = vB * 0.10 * exp(-r * 3.6) * (1.0 - smoothstep(0.7, 1.0, r));
      gl_FragColor = vec4((mix(vC, vec3(dot(vC, vec3(0.333))), core * 0.4) * core * 1.5 + vC * halo), 0.0); }` });
  const p = new THREE.Points(g, mat), _s = new THREE.Vector2(); p.frustumCulled = false; p.renderOrder = -9; p.userData.noSolid = p.userData.noOutline = true;
  p.onBeforeRender = r => { const t = r.getRenderTarget(); mat.uniforms.uH.value = t ? t.height : r.getDrawingBufferSize(_s).y; };
  return p;
}

/* ---------------- worlds ---------------- */
/* a living world: h(p) is its land's height; the rest is read off that */
const LIVING = `${NOISE} uniform float uSeed, uSea, uVeil; uniform vec3 uWater, uLand, uHigh;
  float high(vec3 d) { vec3 p = d * 1.55 + uSeed * 3.1; vec3 w = vec3(fb(p * 1.1, 5), fb(p * 1.1 + 9.0, 5), fb(p * 1.1 + 19.0, 5)) - 0.48;
    float c = fb(p + w * 1.5, 10); float land = smoothstep(uSea * 0.96, uSea * 0.96 + 0.1, c); return c + land * 0.2 * rg(p * 3.3 + w * 2.0, 8); }
  vec3 turn(vec3 p, vec3 a, float g) { float s = sin(g), c = cos(g); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
  float weather(vec3 d) { vec3 p = d;
    for (int k = 0; k < 9; k++) { vec3 a = hh3(vec3(float(k) * 7.1, uSeed * 13.0, 3.0)) * 2.0 - 1.0; a.y = (a.y > 0.0 ? 1.0 : -1.0) * (0.25 + 0.5 * abs(a.y)); a = normalize(a);   // storms, turning one way north of the middle and the other way south
      float r = 0.13 + 0.17 * hh(vec3(float(k), uSeed, 9.0)), x = acos(clamp(dot(p, a), -1.0, 1.0)) / r; if (x < 1.6) p = turn(p, a, sign(a.y) * 5.0 * exp(-x * 2.6) * (1.0 - smoothstep(0.9, 1.6, x))); }
    p = turn(p, vec3(0.0, 1.0, 0.0), 0.5 * sin(p.y * 7.0));
    vec3 w = vec3(fb(p * 2.3 + uSeed, 6), fb(p * 2.3 + 8.0 + uSeed, 6), fb(p * 2.3 + 16.0, 6)) - 0.49; float lat = abs(d.y);
    float wet = 0.10 * exp(-pow(d.y / 0.12, 2.0)) + 0.09 * exp(-pow((lat - 0.68) / 0.16, 2.0)) - 0.07 * exp(-pow((lat - 0.36) / 0.13, 2.0));
    float a = fb(p * vec3(2.6, 4.6, 2.6) + w * 3.6 + uSeed, 9) + wet - uVeil, thin = fb(p * vec3(5.0, 13.0, 5.0) + w * 7.0, 8);
    return clamp(smoothstep(0.52, 0.76, a) * (0.55 + 0.75 * fb(p * 22.0 + w * 6.0, 6)) * 1.15 + 0.22 * smoothstep(0.50, 0.78, thin) * smoothstep(0.36, 0.6, a), 0.0, 1.0); }`;
const LIVING_A = LIVING + `
  vec4 look(vec3 d) { float h = high(d), sea = uSea * 0.96, coast = smoothstep(sea - 0.004, sea + 0.004, h), lat = abs(d.y), up = clamp((h - sea) / 0.26, 0.0, 1.0);
    float wet = fb(d * 3.0 + uSeed * 5.0, 7) + 0.10 * exp(-pow(lat / 0.18, 2.0)) - 0.13 * exp(-pow((lat - 0.36) / 0.14, 2.0)), fine = fb(d * 34.0, 7);
    vec3 deep = uWater * uWater * 0.42, w = mix(deep, uWater * vec3(0.55, 0.95, 0.95), pow(smoothstep(sea - 0.13, sea, h), 3.0)); w *= 0.9 + 0.2 * fine;
    vec3 sand = mix(uHigh, vec3(0.62, 0.46, 0.28), 0.45), wood = uLand * uLand * 0.75, grass = mix(uLand, uHigh, 0.25) * 0.7;
    vec3 g = mix(sand * 0.85, grass, smoothstep(0.40, 0.50, wet)); g = mix(g, wood, smoothstep(0.50, 0.62, wet)); g = mix(g, vec3(0.30, 0.27, 0.23), smoothstep(0.35, 0.8, up + (fine - 0.5) * 0.4) * 0.8); g *= 0.62 + 0.76 * fine;
    float cold = lat + (fb(d * 7.0, 6) - 0.5) * 0.30 + up * 0.16; g = mix(g, vec3(0.34, 0.33, 0.27), smoothstep(0.66, 0.78, cold) * 0.7);
    vec3 c = mix(w, g, coast); float ice = smoothstep(0.80, 0.86, cold - 0.05 * (1.0 - coast)); c = mix(c, vec3(0.80, 0.86, 0.92) * (0.85 + 0.2 * fine), ice);
    return vec4(sqrt(clamp(c, 0.0, 1.0)), (1.0 - coast) * (1.0 - ice)); }`;
const LIVING_B = LIVING + `
  vec4 look(vec3 d) { float e = 0.0035; vec3 t = normalize(abs(d.y) < 0.9 ? cross(d, vec3(0.0, 1.0, 0.0)) : cross(d, vec3(1.0, 0.0, 0.0))), b = cross(d, t); float s = uSea * 0.96, h = max(high(d), s), a = max(high(normalize(d + t * e)), s) - h, c = max(high(normalize(d + b * e)), s) - h;
    return vec4(normalize(d - (t * a + b * c) / e * 0.085) * 0.5 + 0.5, weather(d)); }`;
/* a dead one: old seas of lava, and craters on craters, the young ones throwing bright rays */
const DEAD = `${NOISE} uniform float uSeed; uniform vec3 uWater, uLand, uHigh;
  vec2 pits(vec3 d) { float h = 0.0, ray = 0.0;
    for (int k = 0; k < 6; k++) { float s = 2.3 * pow(1.95, float(k)), amp = 1.0 / s; vec3 p = d * s + uSeed * 7.0 + float(k) * 19.0, i = floor(p);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 c = i + vec3(x, y, z), o = hh3(c), m = c + 0.2 + 0.6 * o; float r = 0.16 + 0.34 * o.x * o.y, l = length(p - m) / r;
        if (hh(c + 0.5) < 0.42 || l > 3.4) continue;
        float bowl = l < 1.0 ? (l * l - 1.0) * 0.9 + 0.22 : 0.22 * exp(-(l - 1.0) * 4.0); bowl = max(bowl, -0.5) + (r > 0.3 ? 0.18 * exp(-l * l * 40.0) : 0.0); h += bowl * r * amp * smoothstep(3.4, 2.2, l);
        if (k < 3 && o.z > 0.86) { vec3 a = normalize(p - m); ray += smoothstep(0.52, 0.8, vn(a * 7.0 + c)) * exp(-l * 0.9) * smoothstep(0.8, 1.1, l) + 0.5 * smoothstep(1.1, 0.8, l); } } }
    return vec2(h, ray); }
  float high(vec3 d) { float m = smoothstep(0.42, 0.56, fb(d * 1.5 + uSeed * 3.0 + fb(d * 3.0, 4), 6)); vec2 p = pits(d); return p.x * mix(0.35, 1.0, m) + m * 0.06 + (fb(d * 26.0, 6) - 0.5) * 0.030 * m; }`;
const DEAD_A = DEAD + `vec4 look(vec3 d) { float m = smoothstep(0.42, 0.56, fb(d * 1.5 + uSeed * 3.0 + fb(d * 3.0, 4), 6)); vec2 p = pits(d); vec3 c = mix(uWater * 0.40, uHigh * 0.72, m) * (0.72 + 0.5 * fb(d * 9.0, 8)); c *= 1.0 + clamp(p.x * 1.6, -0.35, 0.3); c = mix(c, vec3(0.86, 0.85, 0.82), clamp(p.y * 0.42, 0.0, 0.6)); return vec4(sqrt(clamp(c, 0.0, 1.0)), 0.0); }`;
const DEAD_B = DEAD + `vec4 look(vec3 d) { float e = 0.004; vec3 t = normalize(abs(d.y) < 0.9 ? cross(d, vec3(0.0, 1.0, 0.0)) : cross(d, vec3(1.0, 0.0, 0.0))), b = cross(d, t); float h = high(d), a = high(normalize(d + t * e)) - h, c = high(normalize(d + b * e)) - h; return vec4(normalize(d - (t * a + b * c) / e * 0.62) * 0.5 + 0.5, 0.0); }`;
/* a world all of weather: belts and zones dragged past each other, and the storms caught between them */
const GIANT_A = `${NOISE} uniform float uSeed; uniform vec3 uWater, uLand, uHigh;
  vec3 turn(vec3 p, vec3 a, float g) { float s = sin(g), c = cos(g); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
  vec4 look(vec3 d) { vec3 p = d; float eye = 0.0;
    for (int k = 0; k < 12; k++) { vec3 a = hh3(vec3(float(k) * 3.7, uSeed, 1.0)) * 2.0 - 1.0; a.y = k == 0 ? -0.36 : a.y * 0.8; a = normalize(a); vec3 e = p - a; e.y *= 1.8; float r = k == 0 ? 0.27 : 0.05 + 0.07 * hh(vec3(float(k), 2.0, uSeed)), x = length(e) / r; if (x < 1.7 && dot(p, a) > 0.0) { p = turn(p, a, 4.2 * exp(-x * x * 1.8)); eye += (k == 0 ? 1.0 : 0.6) * (1.0 - smoothstep(0.5, 1.0, x)); } }
    vec3 s = vec3(p.x, p.y * 1.0, p.z); float jet = sin(p.y * 21.0 + uSeed) * 0.9 + sin(p.y * 47.0) * 0.4; s = turn(s, vec3(0.0, 1.0, 0.0), jet * 0.55);
    vec3 w = vec3(fb(s * vec3(4.0, 9.0, 4.0), 6), fb(s * vec3(4.0, 9.0, 4.0) + 7.0, 6), fb(s * vec3(4.0, 9.0, 4.0) + 15.0, 6)) - 0.49; float y = p.y + w.x * 0.085 + (fb(s * vec3(11.0, 26.0, 11.0) + w * 5.0, 7) - 0.5) * 0.05;
    float belt = 0.5 + 0.5 * sin(y * 25.0 + 1.6 * sin(y * 9.0 + uSeed)), fine = fb(vec3(s.x * 5.0, y * 46.0, s.z * 5.0) + w * 3.0, 8);
    vec3 c = mix(uWater, uHigh, smoothstep(0.18, 0.75, belt)); c = mix(c, uLand, smoothstep(0.35, 0.7, fine) * 0.6); c *= 0.7 + 0.6 * fine; c = mix(c, uWater * vec3(0.95, 0.55, 0.40), eye * 0.7); c = mix(c, c * vec3(0.62, 0.70, 0.82), smoothstep(0.62, 0.95, abs(d.y)));
    return vec4(sqrt(clamp(c, 0.0, 1.0)), 0.0); }`;

/* the rings: hundreds of ringlets and the gaps swept between them; r in planet radii */
const RINGS = `float ringN(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.0) * 91.7) * 4375.5), f); }
  float ringD(float r) { if (r < 1.3 || r > 2.55) return 0.0; float n = 0.45 * ringN(r * 14.0) + 0.3 * ringN(r * 47.0) + 0.25 * ringN(r * 160.0);
    float a = smoothstep(1.3, 1.52, r) * (1.0 - smoothstep(2.46, 2.52, r)) * mix(0.35, 0.95, smoothstep(1.5, 1.62, r)); a *= 1.0 - 0.93 * smoothstep(2.06, 2.075, r) * (1.0 - smoothstep(2.14, 2.155, r)); a *= 1.0 - 0.7 * smoothstep(2.385, 2.392, r) * (1.0 - smoothstep(2.405, 2.412, r)); return clamp(a * (0.35 + 1.05 * n), 0.0, 1.0); }`;
/* everything up here is as far as the sky is: depth says "sky" (so light can stream past it, and nothing is shaded against it) */
const FARZ = 'gl_Position.z = gl_Position.w * 0.999998;';
const LIFT = { value: 0 }, HAZE = { value: new THREE.Color(0.02, 0.03, 0.06) };
export const BODY_LIFT = LIFT;   // 0 by day … 1 in the dead of night: how much of a world the bright air in front of it hides
const _mv = new THREE.Matrix3();

/* spec: { kind: 'living' | 'dead' | 'giant', seed, sea, water, land, high (colours 0-255), rings: a direction the rings face } */
export function heavenlyBody(radius, spec, atmo, pos, sun, px = null) {
  const C = a => new THREE.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace), kind = spec.kind || (spec.sea > 0.6 ? 'dead' : 'living');
  const grp = new THREE.Group(), air = kind !== 'dead', ringN = spec.rings ? spec.rings.clone().normalize() : null;
  const bake = { uSeed: { value: spec.seed }, uSea: { value: spec.sea }, uVeil: { value: spec.veil || 0 }, uWater: { value: C(spec.water) }, uLand: { value: C(spec.land) }, uHigh: { value: C(spec.high) } };
  const u = { tA: { value: null }, tB: { value: null }, uSun: { value: sun }, uAtmo: { value: new THREE.Color(atmo) }, uLift: LIFT, uInv: { value: new THREE.Matrix3() }, uRn: { value: ringN || new THREE.Vector3(0, 1, 0) }, uC: { value: new THREE.Vector3() }, uR: { value: radius } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 48), new THREE.ShaderMaterial({ uniforms: u, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: true, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vP, vW; void main(){ vP = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; ${FARZ} }`,
    fragmentShader: `varying vec3 vP, vW; uniform samplerCube tA, tB; uniform vec3 uSun, uAtmo, uRn, uC; uniform float uLift, uR; uniform mat3 uInv; ${ringN ? RINGS : ''}
      void main(){ vec3 P = normalize(vP), N = normalize(vW - uC), V = normalize(cameraPosition - vW); vec4 A = textureCube(tA, P); vec3 c = A.rgb * A.rgb; float l = dot(N, uSun), ndv = max(dot(N, V), 0.0);
        ${kind === 'giant' ? `float d = smoothstep(-0.10, 0.30, l) * (0.25 + 0.75 * max(l, 0.0)); c *= mix(vec3(1.0), vec3(1.2, 0.62, 0.36), (1.0 - smoothstep(0.0, 0.3, l))) * d * 1.75;`
        : `vec4 B = textureCube(tB, P); vec3 So = uInv * uSun, Nb = normalize(B.xyz * 2.0 - 1.0); float lb = dot(Nb, So);`}
        ${kind === 'dead' ? `float d = smoothstep(-0.03, 0.10, l) * max(lb, 0.0); d = d / (0.4 + 0.6 * d) * 0.9; c *= d * 1.9 + 0.012 + uLift * 0.012;` : ''}
        ${kind === 'living' ? `
          float term = smoothstep(-0.12, 0.16, l), cl = B.a, sh = textureCube(tB, normalize(P + (So - P * dot(So, P)) * 0.016)).a, k1 = textureCube(tB, normalize(P + (So - P * dot(So, P)) * 0.007)).a;
          vec3 warm = mix(vec3(1.25, 0.52, 0.26), vec3(1.0), smoothstep(-0.06, 0.34, l));
          vec3 H = normalize(uSun + V); float gl = pow(max(dot(N, H), 0.0), 90.0) * 1.3 + pow(max(dot(N, H), 0.0), 14.0) * 0.16;
          c = c * 1.7 * max(lb, 0.0) * (1.0 - 0.62 * sh) + vec3(1.0, 0.9, 0.74) * gl * A.a * (1.0 - cl);
          float lit = max(l, 0.0) * 0.85 + 0.15 * term; vec3 cc = vec3(0.98, 0.99, 1.0) * (lit * (0.80 + 1.3 * clamp(cl - k1, -0.28, 0.34)));   // cloud tops stand up: their sunward side catches the light
          c = mix(c, cc * 1.12, smoothstep(0.02, 0.85, cl) * 0.97) * warm * term;
          c += vec3(0.007, 0.011, 0.020) * uLift;` : ''}
        ${ringN ? `{ float t = dot(uC - vW, uRn) / dot(uSun, uRn); if (t > 0.0) c *= 1.0 - 0.8 * ringD(length(vW + uSun * t - uC) / uR); }` : ''}
        ${air ? `// the air: thin over the middle, deep and bright toward the edge, red where the sun is going down
          float path = 1.0 - exp(-0.085 / (ndv + 0.055)), dayA = smoothstep(-0.20, 0.30, l); vec3 sky = mix(vec3(1.0, 0.42, 0.18), uAtmo, smoothstep(-0.10, 0.22, l)) * dayA; c = c * (1.0 - path * 0.55) + sky * path * ${kind === 'giant' ? '0.35' : '0.95'};` : ''}
        c = min(c, vec3(1.6)); float day = 1.0 - uLift, seen = mix(0.62, 1.15, uLift), solid = mix(0.10, 1.0, uLift);   // by day our own bright air stands in front: only the light of it comes through
        float edge = smoothstep(0.0, 0.05, ndv); gl_FragColor = vec4(c * seen * edge, solid * edge); }` }));
  ball.renderOrder = -9.6; grp.add(ball);
  bakeWhenSeen(ball, u, bake, kind, px || (radius > 350 ? size(768, 384) : radius > 150 ? size(512, 256) : size(256, 192)));
  // the glow of its air, standing off the edge on the sunlit side
  const halo = new THREE.Mesh(new THREE.SphereGeometry(radius * (air ? 1.42 : 1.3), 48, 24), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; ${FARZ} }`,
    fragmentShader: `varying vec3 vW; uniform vec3 uSun, uAtmo, uC; uniform float uLift, uR;
      void main(){ vec3 d = normalize(vW - cameraPosition), q = cameraPosition - uC; q -= d * dot(q, d); float b = length(q) / uR; if (b < 0.985) discard; vec3 n = q / max(length(q), 1.0); float l = dot(n, uSun), x = max(b - 1.0, 0.0), fade = 1.0 - smoothstep(0.24, ${air ? '0.38' : '0.27'}, x);
        float day = smoothstep(-0.45, 0.45, l + 0.12); vec3 c = mix(mix(vec3(1.0, 0.42, 0.2), uAtmo, 0.35), uAtmo, smoothstep(-0.25, 0.25, l));
        float g = ${air ? '(exp(-x / 0.013) * 1.15 + exp(-x / 0.06) * 0.20)' : '0.0'} + exp(-x / 0.11) * 0.035 * (0.3 + uLift); gl_FragColor = vec4(c * g * day * fade * smoothstep(0.985, 1.0, b) * mix(0.5, 1.0, uLift), 0.0); }` }));
  halo.renderOrder = -9.5; grp.add(halo);
  if (ringN) {
    const rg = new THREE.Mesh(new THREE.RingGeometry(radius * 1.28, radius * 2.56, 180, 1), new THREE.ShaderMaterial({ uniforms: { ...u, uTint: { value: C(spec.high) } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false, toneMapped: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; ${FARZ} }`,
      fragmentShader: `varying vec3 vW; uniform vec3 uSun, uRn, uC, uTint; uniform float uLift, uR; ${RINGS}
        void main(){ vec3 e = vW - uC, d = normalize(vW - cameraPosition), q = cameraPosition - uC; float r = length(e) / uR, fw = fwidth(r), a = (ringD(r) + ringD(r - fw * 0.4) + ringD(r + fw * 0.4)) / 3.0;
          float b = dot(q, d), disc = b * b - dot(q, q) + uR * uR; if (disc > 0.0 && -b - sqrt(disc) < length(vW - cameraPosition) - uR * 0.02) discard;   // behind the world
          float s = dot(e, uSun); vec3 o = e - uSun * s; float sh = s < 0.0 ? smoothstep(0.96, 1.03, length(o) / uR) : 1.0;                       // in its shadow
          float face = abs(dot(uRn, uSun)), same = step(0.0, dot(uRn, uSun) * dot(uRn, -d)); vec3 c = mix(uTint * vec3(0.72, 0.6, 0.5), uTint * 1.1, ringN(r * 9.0)) * (0.35 + 0.65 * sqrt(face)) * mix(0.45 * (1.0 - a) + 0.12, 1.0, same) * sh * 1.25;
          float seen = mix(0.62, 1.15, uLift); gl_FragColor = vec4(c * a * seen, a * mix(0.3, 0.92, uLift)); }` }));
    rg.material.vertexShader = rg.material.vertexShader.replace('0.999998', '0.9999965');   // (a hair in front of the ball, where it crosses it)
    rg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ringN); rg.renderOrder = -9.4; grp.add(rg);
  }
  grp.position.copy(pos); grp.userData.ball = ball; grp.userData.sunUniform = u.uSun; grp.traverse(o => { o.userData.noOutline = o.userData.keepFacets = true; });
  return grp;
}
function bakeWhenSeen(ball, u, bake, kind, n) {
  const off = [];
  ball.material.addEventListener('dispose', () => { for (const f of off.splice(0)) f(); for (const k of ['tA', 'tB']) if (u[k].value) { u[k].value.renderTarget && u[k].value.renderTarget.dispose(); u[k].value = null; } });
  ball.onBeforeRender = r => {
    if (!u.tA.value) turn(r, () => { off.push(bakeCube(r, n, kind === 'living' ? LIVING_A : kind === 'dead' ? DEAD_A : GIANT_A, bake, t => { u.tA.value = t; })); if (kind !== 'giant') off.push(bakeCube(r, n, kind === 'living' ? LIVING_B : DEAD_B, bake, t => { u.tB.value = t; })); });
    ball.geometry.setDrawRange(0, u.tA.value ? Infinity : 0);   // (not there until it has a face)
    tend(r);
    u.uC.value.setFromMatrixPosition(ball.matrixWorld); u.uInv.value.setFromMatrix4(ball.matrixWorld).transpose(); ball.material.uniformsNeedUpdate = true;
  };
}

/* ---------------- clouds with an inside ----------------
   Noise on a block of 128³ makes a sky's worth of vapour over a small round world. A ray is walked out through it for every
   point of the sky, and from each step toward the sun, to see how much light gets that far in. That is far too much to do
   for every picture, so it is done a piece at a time into a map of the whole sky (folded like an eight-sided paper dome), and
   two of those are always being faded one into the next. The wind, and your own walking, slide the map along as they should. */
let _block = null, _next = null;
function vapourBlock(renderer) {
  if (_block) return _block; if (_next) { _next(); return _block; } const n = BAKE < 0.5 ? 64 : 128; let z = 0;
  const rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }), t = rt.texture; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const m = new THREE.ShaderMaterial({ uniforms: { uZ: { value: 0 } }, vertexShader: VQ, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    fragmentShader: `varying vec2 vUv; uniform float uZ;
      vec3 h3(vec3 p, float n){ p = mod(p, n); p = fract(p * vec3(0.1031, 0.1030, 0.0973) + 0.137); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float gn(vec3 x, float n){ x *= n; vec3 i = floor(x), f = fract(x), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float r = 0.0;
        #define G(o) dot(h3(i + o, n) * 2.0 - 1.0, f - o)
        return mix(mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y), mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y), u.z); }
      float wo(vec3 x, float n){ x *= n; vec3 i = floor(x), f = fract(x); float b = 9.0; for (int a = -1; a <= 1; a++) for (int c = -1; c <= 1; c++) for (int e = -1; e <= 1; e++) { vec3 o = vec3(a, c, e), r = o + h3(i + o, n) - f; b = min(b, dot(r, r)); } return 1.0 - clamp(sqrt(b), 0.0, 1.0); }
      void main(){ vec3 p = vec3(vUv, uZ); float pf = 0.0, a = 0.5, k = 4.0; for (int i = 0; i < 5; i++) { pf += gn(p, k) * a; a *= 0.55; k *= 2.0; } pf = clamp(pf * 1.1 + 0.5, 0.0, 1.0);
        float w1 = wo(p, 4.0) * 0.625 + wo(p, 8.0) * 0.25 + wo(p, 16.0) * 0.125, w2 = wo(p, 8.0) * 0.625 + wo(p, 16.0) * 0.25 + wo(p, 32.0) * 0.125, pw = clamp((w1 + pf * (1.0 - w1) - 0.42) / 0.58, 0.0, 1.0);
        gl_FragColor = vec4(pw, w1, w2, pf); }` });
  _next = () => turn(renderer, () => {   // a few leaves of it to a turn
    aside(renderer, () => { quad.material = m; for (const to = RUSH ? n : z + 8; z < to; z++) { m.uniforms.uZ.value = (z + 0.5) / n; m.uniformsNeedUpdate = true; renderer.setRenderTarget(rt, z); renderer.render(qscene, qcam); } });
    if (z === n) { m.dispose(); _block = t; _next = null; }
  });
  _next(); return _block;
}
export const LAYER = 'const float RG = 420.0, Y0 = 1.25, Y1 = 3.5;';   // km: how round the world is, and where the clouds' feet and heads are
export const FOLD = `vec2 fold(vec3 d) { vec2 p = d.xz / (abs(d.x) + abs(d.y) + abs(d.z)); return vec2(p.x + p.y, p.x - p.y) * 0.5 + 0.5; }
  vec3 unfold(vec2 u) { u = u * 2.0 - 1.0; vec2 p = vec2(u.x + u.y, u.x - u.y) * 0.5; return normalize(vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y)); }
  float shell(vec3 d, float h) { float b = RG * d.y; return -b + sqrt(max(b * b + 2.0 * RG * h + h * h, 0.0)); }`;
export const VAPOUR = FULL && BAKE > 0;
export class Vapour {
  constructor({ cover = 0.5, seed = 0, storm = 0, wind = [0.011, 0.004] } = {}) {
    const n = size(1536, 1024); this.n = n; this.wind = new THREE.Vector2(...wind); this.go = new THREE.Vector2(seed * 7.3, seed * 3.1); this.maps = [n, n, n, RUSH ? n : n / 4].map(n => { const t = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false }); t.at = new THREE.Vector2(); return t; });
    this.tile = 0; this.tiles = 256; this.a = 0; this.b = 0; this.w = 2; this.mix = 1; this.first = true; this.hold = 0;
    this.light = { dir: new THREE.Vector3(0, 1, 0), sun: new THREE.Color(1, 1, 1), top: new THREE.Color(0.3, 0.4, 0.6), low: new THREE.Color(0.5, 0.5, 0.5) };
    const L = this.light;
    this.u = { tV: { value: null }, uGo: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uLowC: { value: new THREE.Color() }, uCover: { value: cover }, uStorm: { value: storm }, uJ: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VQ, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
      fragmentShader: `precision highp sampler3D; varying vec2 vUv; uniform sampler3D tV; uniform vec2 uGo; uniform vec3 uDir, uSunC, uTop, uLowC; uniform float uCover, uStorm, uJ; ${LAYER} ${FOLD}
        float re(float v, float a, float b, float c, float d) { return c + (v - a) / (b - a) * (d - c); }
        float body(vec3 p, float h, bool fine) {   // how thick the vapour is at p (h: 0 at the feet, 1 at the heads)
          if (h < 0.0 || h > 1.0) return 0.0; vec2 g = p.xz + uGo; float wide = textureLod(tV, vec3(g * 0.0105, 0.31), 0.0).a, mid = textureLod(tV, vec3(g * 0.043, 0.77), 0.0).r;
          float cov = clamp(uCover + (wide - 0.5) * 1.5 + (mid - 0.5) * 0.42, 0.0, 1.0); if (cov < 0.03) return 0.0;
          float tall = mix(0.32, 1.0, smoothstep(0.35, 0.8, cov)), foot = smoothstep(0.0, 0.10, h), head = 1.0 - smoothstep(tall * 0.45, tall, h);
          vec4 n = textureLod(tV, vec3(g.x, p.y, g.y).xzy * 0.205 + vec3(h * 0.05, 0.0, 0.0), 0.0); float b = clamp(re(n.r * foot * head, 1.0 - cov, 1.0, 0.0, 1.0), 0.0, 1.0) * cov; if (b <= 0.0) return 0.0;
          if (fine) { vec4 m = textureLod(tV, vec3(g.x, p.y, g.y).xzy * 1.13, 0.0), m2 = textureLod(tV, vec3(g.x, p.y, g.y).xzy * 3.1, 0.0); float e = m.b * 0.72 + m2.b * 0.28; e = mix(1.0 - e, e, clamp(h * 6.0, 0.0, 1.0)); b = clamp(re(b, (1.0 - e) * 0.42, 1.0, 0.0, 1.0), 0.0, 1.0); }
          return b * mix(0.7, 1.5, h); }
        float hg(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.0796; }
        float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main() {
          vec3 d = unfold(vUv); d.y = max(d.y, 0.0005); d = normalize(d); float t0 = shell(d, Y0), t1 = min(shell(d, Y1), t0 + 14.0), cs = dot(d, uDir), st = (t1 - t0) / 88.0, t = t0 + st * (0.25 + 0.5 * ign(gl_FragCoord.xy + uJ * 5.588238)), T = 1.0; vec3 L = vec3(0.0); float far = 0.0, fw = 0.0;
          float ph = min(mix(hg(cs, 0.72) * 0.6, hg(cs, -0.15), 0.6) + 0.035, 0.30);
          for (int i = 0; i < 88; i++) {
            vec3 p = d * t; float h = (length(vec3(p.x, p.y + RG, p.z)) - RG - Y0) / (Y1 - Y0), r = body(p, h, true);
            if (r > 0.002) { float od = 0.0, s = 0.09; vec3 q = p; for (int k = 0; k < 6; k++) { q += uDir * s; float hq = (length(vec3(q.x, q.y + RG, q.z)) - RG - Y0) / (Y1 - Y0); od += body(q, hq, k < 2) * s; s *= 1.65; }
              // light that has bounced about inside gets further in than light that goes straight
              float sg = 11.0, b = exp(-od * sg) * ph + 0.42 * exp(-od * sg * 0.32) * mix(ph, 0.0796, 0.55) + 0.26 * exp(-od * sg * 0.10) * 0.0796, pow_ = 1.0 - exp(-r * 9.0);
              vec3 S = uSunC * b * mix(4.6, 2.4, uStorm) * mix(1.0, 0.5 + pow_, 0.6) + mix(uLowC * 0.34, uTop * 0.8, smoothstep(0.0, 0.7, h)) * (0.40 + 0.60 * h) * mix(1.0, 0.45, uStorm);
              float a = exp(-r * st * 13.0); L += S * T * (1.0 - a); far += t * T * (1.0 - a); fw += T * (1.0 - a); T *= a; if (T < 0.01) break; }
            t += st; }
          float A = 1.0 - T; if (fw > 0.0) far /= fw;
          // mares' tails, higher than anything
          { float t2 = shell(d, 7.5); vec2 g = (d * t2).xz + uGo * 1.6; vec2 w = textureLod(tV, vec3(g * 0.013, 0.1), 0.0).ra - 0.5; float c = textureLod(tV, vec3(g.x * 0.012 + w.x * 0.3, g.y * 0.05 + w.y * 0.5, 0.6), 0.0).a, f = textureLod(tV, vec3(g.x * 0.05 + w.y * 0.5, g.y * 0.24 + w.x, 0.9), 0.0).a; float a = smoothstep(0.52, 0.90, c * 0.62 + f * 0.42) * 0.30 * (1.0 - uStorm) * smoothstep(0.03, 0.25, d.y); L += T * a * (uSunC * (hg(cs, 0.6) * 5.5 + 0.40) + uTop * 0.55); A = 1.0 - (1.0 - A) * (1.0 - a); }
          float dim = exp(-max(far - 6.0, 0.0) / 21.0); L = mix(uLowC * A, L, dim);                          // far banks sink into the colour of the horizon
          float low = smoothstep(0.004, 0.05, d.y); gl_FragColor = vec4(L * low, A * low); }` });
    const D = this.du = { tA: { value: null }, tB: { value: null }, uM: { value: 1 }, oA: { value: new THREE.Vector2() }, oB: { value: new THREE.Vector2() }, uFlash: { value: 0 }, uK: { value: 1 }, uDir: { value: L.dir } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(3500, 48, 24), new THREE.ShaderMaterial({ uniforms: D, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false, toneMapped: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p; gl_Position.z = p.w * 0.999995; }',
      fragmentShader: `varying vec3 vD; uniform sampler2D tA, tB; uniform float uM, uFlash, uK; uniform vec2 oA, oB; ${LAYER} ${FOLD}
        vec4 at(sampler2D t, vec3 d, vec2 o) { vec3 p = d * shell(d, 2.0); p.xz += o; p.y = max(p.y, 0.004); vec2 u = fold(normalize(p)), x = 0.7 / vec2(textureSize(t, 0)); return (texture2D(t, u + x) + texture2D(t, u - x) + texture2D(t, u + vec2(x.x, -x.y)) + texture2D(t, u + vec2(-x.x, x.y))) * 0.25; }
        void main(){ vec3 d = normalize(vD); if (d.y < 0.002) discard; vec4 a = at(tA, d, oA), b = at(tB, d, oB), c = mix(a, b, uM); c.rgb += vec3(0.62, 0.68, 0.95) * uFlash * c.a * (0.15 + 1.2 * c.a * (1.0 - min(dot(c.rgb, vec3(1.0)), 1.0))); gl_FragColor = c * uK; }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -8; this.mesh.userData.noOutline = this.mesh.userData.keepFacets = true; this.mesh.onBeforeRender = r => this.step(r);
    this.cam = new THREE.Vector2();
    this.mesh.material.addEventListener('dispose', () => { for (const t of this.maps) t.dispose(); this.mat.dispose(); this.first = true; });   // (when a scene is taken down)
  }
  /* a piece of the next map; the first time, all of a small one (the last of the four), and the first big one is faded in over it */
  step(r) {
    if (this.busy) return; if (!this.u.tV.value && !(this.u.tV.value = vapourBlock(r))) return; this.busy = true;
    const U = this.u, L = this.light, side = Math.sqrt(this.tiles), s = this.n / side;
    const start = () => { const t = this.maps[this.w]; t.at.copy(this.go).add(this.cam); U.uGo.value.copy(t.at); U.uDir.value.copy(L.dir).normalize(); U.uSunC.value.copy(L.sun); U.uTop.value.copy(L.top); U.uLowC.value.copy(L.low); U.uJ.value = (U.uJ.value + 1) % 64; this.tile = 0; };
    const piece = () => aside(r, () => { const t = this.maps[this.w]; quad.material = this.mat; t.scissorTest = true; t.scissor.set((this.tile % side) * s, Math.floor(this.tile / side) * s, s, s); this.mat.uniformsNeedUpdate = true; r.setRenderTarget(t); r.render(qscene, qcam); this.tile++; });
    if (this.first) turn(r, () => { this.w = 3; start(); aside(r, () => { quad.material = this.mat; this.mat.uniformsNeedUpdate = true; r.setRenderTarget(this.maps[3]); r.render(qscene, qcam); }); this.a = this.b = 3; this.w = 0; this.first = false; this.seen = true; this.mix = 1; this.tile = -1; this.hold = 0; });
    else if (this.mix >= 1) { if (this.tile < 0) { if (this.hold <= 0) start(); } else if (this.tile < this.tiles) piece(); else { this.a = this.b; this.b = this.w; this.w = [0, 1, 2].find(i => i !== this.a && i !== this.b); this.mix = 0; this.tile = -1; } }
    if (!this.seen) { this.busy = false; return; } const D = this.du, A = this.maps[this.a], B = this.maps[this.b]; D.tA.value = A.texture; D.tB.value = B.texture; D.uM.value = this.mix; D.oA.value.copy(this.go).add(this.cam).sub(A.at); D.oB.value.copy(this.go).add(this.cam).sub(B.at); this.mesh.material.uniformsNeedUpdate = true; this.busy = false;
  }
  again() { this.first = true; }   // the light has jumped (a new scene): work the whole sky out afresh
  update(dt, cam) { this.go.addScaledVector(this.wind, -dt); if (cam) this.cam.set(cam.x / 1000, cam.z / 1000); if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / 5); else if (this.hold > 0) this.hold -= dt; }
}

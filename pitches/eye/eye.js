// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The Eye of the Sunear'Zikhron: a pitch you can fly.

   You ride a Kuni Byrd inside the eye of the Waves of Memory.
   The eye travels; its walls close in; you keep pace. Gather the
   memories it carries, ride the lift along its walls, follow the
   RubberMcFly (never touch one), and when its heart comes down,
   stay beside it. Then it tells you something true: every line
   of prophecy is read off the storm you'll fly next, so it is
   always right.

   ground()/hash are written twice, here and in GLSL, bit for bit
   the same, so what you see is what you hit.
   ============================================================ */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildKuniByrd, buildRubberMcFly } from '../../rpg/js/esik_sky.js';
import { buildEikar } from '../../rpg/js/actors.js';

const $ = id => document.getElementById(id), TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- the ground, the same in both languages ---------- */
const NOISE = `
  float hs(ivec2 p){ uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return float(h & 0xffffffu) / 16777215.0; }
  float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 q = ivec2(i); return mix(mix(hs(q), hs(q + ivec2(1, 0)), f.x), mix(hs(q + ivec2(0, 1)), hs(q + ivec2(1, 1)), f.x), f.y); }
  float fb(vec2 p, int n){ float s = 0.0, a = 0.5; for (int i = 0; i < 9; i++) { if (i >= n) break; s += a * vn(p); p = vec2(p.x * 1.6 - p.y * 1.2, p.x * 1.2 + p.y * 1.6) + 17.3; a *= 0.5; } return s; }
  float ground(vec2 p){
    float a = fb(p * 0.0021, 4), r = 1.0 - abs(fb(p * 0.0046 + 40.0, 6) * 2.0 - 0.97);
    float isl = smoothstep(0.47, 0.72, a), h = isl * (8.0 + 120.0 * r * r * r) + (fb(p * 0.02, 5) - 0.5) * 9.0 * smoothstep(0.36, 0.55, a) - 14.0 * (1.0 - smoothstep(0.38, 0.52, a));
    return h; }`;
const hs = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0; h = Math.imul((h ^ (h >>> 13)) >>> 0, 1274126177) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return (h & 0xffffff) / 16777215; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(hs(i, j), hs(i + 1, j), f), lerp(hs(i, j + 1), hs(i + 1, j + 1), f), g); };
const fb = (x, y, n) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * vn(x, y); const X = x * 1.6 - y * 1.2 + 17.3, Y = x * 1.2 + y * 1.6 + 17.3; x = X; y = Y; a *= 0.5; } return s; };
function ground(x, z) { const a = fb(x * 0.0021, z * 0.0021, 4), r = 1 - Math.abs(fb(x * 0.0046 + 40, z * 0.0046 + 40, 6) * 2 - 0.97), isl = sm(0.47, 0.72, a); return isl * (8 + 120 * r * r * r) + (fb(x * 0.02, z * 0.02, 5) - 0.5) * 9 * sm(0.36, 0.55, a) - 14 * (1 - sm(0.38, 0.52, a)); }

/* ---------- a storm: its whole path is known from its number ---------- */
const LEN = 200;   // seconds from the start until its heart comes down
function storm(seed) {
  const r = rnd(seed * 7919 + 13), turns = []; let t = 0;
  while (t < LEN + 80) { const d = 9 + r() * 13; turns.push({ t, d, w: (r() < 0.5 ? -1 : 1) * (0.02 + r() * r() * 0.13) }); t += d; }
  const pts = [], x0 = Math.floor(r() * 40) * 700 - 14000, z0 = Math.floor(r() * 40) * 700 - 14000; let x = x0, z = z0, h = r() * TAU, w = 0, k = 0; const DT = 0.25;
  for (let i = 0; i <= (LEN + 80) / DT; i++) {
    const tt = i * DT; while (turns[k + 1] && turns[k + 1].t <= tt) k++;
    w = damp(w, turns[k].w, 0.7, DT); h += w * DT; const v = 25 + 11 * sm(20, LEN, tt); x += Math.sin(h) * v * DT; z += Math.cos(h) * v * DT; pts.push([x, z, h, v]);
  }
  const at = q => { const f = clamp(q / DT, 0, pts.length - 1.001), i = Math.floor(f), u = f - i, a = pts[i], b = pts[i + 1]; return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), h: lerp(a[2], b[2], u), v: a[3] }; };
  const radius = q => 200 - 92 * sm(15, LEN, q);
  // what it carries: strings of memories, flocks of RubberMcFly, lone great ones
  const carry = [], q2 = rnd(seed * 31 + 5);
  for (let q = 7; q < LEN + 60; q += 3.4) {
    const c = at(q + 3), a = q2() * TAU, d = Math.sqrt(q2()) * radius(q) * 0.72, cx = c.x + Math.cos(a) * d, cz = c.z + Math.sin(a) * d, g = Math.max(0, ground(cx, cz)), kind = q2();
    if (kind < 0.72) { const dir = c.h + (q2() - 0.5) * 1.4, n = 5 + Math.floor(q2() * 5), y = g + 12 + q2() * 42, bend = (q2() - 0.5) * 0.12; let px = cx, pz = cz, hh = dir; for (let i = 0; i < n; i++) { carry.push({ k: 'mem', x: px, y: Math.max(Math.max(0, ground(px, pz)) + 7, y + Math.sin(i * 0.7) * 5), z: pz, q: q + i * 0.25 }); hh += bend; px += Math.sin(hh) * 13; pz += Math.cos(hh) * 13; } }
    else if (kind < 0.9) carry.push({ k: 'fly', x: cx, y: g + 24 + q2() * 26, z: cz, q, n: 5 + Math.floor(q2() * 4), a: c.h });
    else carry.push({ k: 'great', x: cx, y: g + 60 + q2() * 40, z: cz, q });
  }
  return { seed, at, radius, turns, carry, start: at(0) };
}
/* true things about a storm that hasn't been flown yet */
function truths(S) {
  const out = [], hard = S.turns.filter(u => Math.abs(u.w) > 0.085 && u.t > 12 && u.t < LEN - 20), side = w => w > 0 ? 'left' : 'right', when = t => t < 60 ? 'before the first minute is out' : t < 120 ? 'in the second minute' : t < 180 ? 'in the third minute' : 'near the end';
  if (hard[0]) out.push('The next storm will swing hard to your ' + side(hard[0].w) + ' ' + when(hard[0].t) + '. Be on that side already.');
  const f = S.turns.find(u => Math.abs(u.w) > 0.045); if (f) out.push('When you fly again, the eye will first lean ' + side(f.w) + '.');
  const greats = S.carry.filter(c => c.k === 'great'); if (greats.length) out.push(greats.length === 1 ? 'One great memory waits in the next storm. It rides high, ' + when(greats[0].q) + '.' : greats.length + ' great memories wait in the next storm. The first rides high, ' + when(greats[0].q) + '.');
  const fl = S.carry.filter(c => c.k === 'fly'); if (fl[0]) out.push('The RubberMcFly will come to you ' + when(fl[0].q) + ', ' + fl[0].n + ' of them. Let them lead.');
  let land = null; for (let q = 5; q < LEN; q += 2) { const c = S.at(q); if (ground(c.x, c.z) > 45) { land = q; break; } } out.push(land == null ? 'The next storm will never leave the sea.' : 'Mountains will stand in the eye’s own path ' + when(land) + '. Climb before you see them.');
  return out;
}

/* ---------- the picture ---------- */
const params = new URLSearchParams(location.search), low = params.has('low') || /Mobi|Android/i.test(navigator.userAgent);
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !low, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.3, 9000);
const U = { uT: { value: 0 }, uEye: { value: new THREE.Vector3(0, 0, 200) }, uFlash: { value: 0 }, uFlashA: { value: 0 }, uCam: { value: V() }, uHeart: { value: V() }, uHeartK: { value: 0 }, uMe: { value: V() } };
const AIR = `
  uniform float uT, uFlash, uFlashA, uHeartK; uniform vec3 uEye, uCam, uHeart;
  vec3 stormLight(vec3 p){ vec2 d = p.xz - uEye.xy; float r = length(d), a = atan(d.y, d.x); float near = exp(-abs(r - uEye.z) * 0.012); float fl = uFlash * exp(-abs(atan(sin(a - uFlashA), cos(a - uFlashA))) * 1.6);
    return vec3(0.05, 0.30, 0.36) * near * 0.5 + vec3(0.6, 0.85, 1.0) * fl * near * 1.6 + vec3(1.0, 0.7, 0.32) * uHeartK * 9.0 / (6.0 + 0.02 * dot(p - uHeart, p - uHeart)); }
  vec3 air(vec3 c, vec3 p){ float d = length(p - uCam); vec2 e = p.xz - uEye.xy; float out_ = smoothstep(uEye.z * 0.95, uEye.z * 1.5, length(e)); float f = 1.0 - exp(-d * (0.00085 + 0.004 * out_) * exp(-max(0.0, p.y) * 0.004)); vec3 fog = mix(vec3(0.028, 0.075, 0.10), vec3(0.012, 0.03, 0.045), out_) + vec3(0.1, 0.18, 0.22) * uFlash; return mix(c, fog, clamp(f, 0.0, 1.0)); }`;
const mat = (vs, fs, o = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, o.u || {}), vertexShader: vs, fragmentShader: NOISE + AIR + fs + '' }, o, { u: undefined }));

/* land and sea: three nested grids that travel with you, each four times coarser */
const tiles = [];
{
  const G = low ? 80 : 128, geo = new THREE.PlaneGeometry(1, 1, G, G).rotateX(-Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    const cell = (low ? 4.5 : 3) * Math.pow(4, k), u = { uOff: { value: new THREE.Vector2() }, uSize: { value: cell * G }, uHole: { value: k ? cell * G / 4 * 0.47 : 0 } };
    const m = new THREE.Mesh(geo, mat(NOISE + `uniform vec2 uOff; uniform float uSize; varying vec3 vP; void main(){ vec2 p = position.xz * uSize + uOff; vP = vec3(p.x, ground(p), p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, `
      uniform vec2 uOff; uniform float uHole; varying vec3 vP;
      void main(){
        if (max(abs(vP.x - uOff.x), abs(vP.z - uOff.y)) < uHole) discard;
        float d = length(vP - uCam), e = 0.35 + d * 0.004; int n = 0; vec2 p = vP.xz; float h = ground(p); if (h < -3.0) discard;
        vec3 N = normalize(vec3(h - ground(p + vec2(e, 0.0)), e, h - ground(p + vec2(0.0, e)))); float slope = 1.0 - N.y, g = fb(p * 0.35, 5), g2 = fb(p * 2.1, 4);
        vec3 rock = mix(vec3(0.035, 0.040, 0.048), vec3(0.11, 0.105, 0.10), g) * (0.6 + g2), moss = mix(vec3(0.012, 0.035, 0.022), vec3(0.03, 0.075, 0.035), g2) * (0.6 + g), sand = vec3(0.12, 0.105, 0.08) * (0.7 + 0.5 * g2);
        float wood = smoothstep(0.42, 0.24, slope) * smoothstep(3.0, 9.0, h) * smoothstep(95.0, 60.0, h); vec3 c = mix(rock, moss, wood); c = mix(c, sand, smoothstep(4.0, 1.2, h) * smoothstep(0.5, 0.2, slope)); c = mix(c, vec3(0.30, 0.34, 0.38), smoothstep(74.0, 100.0, h + g * 22.0) * smoothstep(0.55, 0.3, slope));
        // tree crowns, as bumps in the light
        vec2 q = p * 0.52, qi = floor(q), qf = q - qi; float cr = 9.0; vec2 cv = vec2(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { ivec2 o = ivec2(qi) + ivec2(x, y); vec2 w = vec2(float(x), float(y)) + vec2(hs(o), hs(o + 71)) - qf; float dd = dot(w, w); if (dd < cr) { cr = dd; cv = w; } }
        float tree = wood * smoothstep(0.42, 0.05, cr) * smoothstep(900.0, 250.0, d); N = normalize(N + vec3(-cv.x, 0.0, -cv.y) * tree * 1.6); c *= mix(1.0, mix(0.22, 1.25, smoothstep(0.42, 0.0, cr)) * (0.45 + 1.1 * fb(p * 1.7, 3)), wood * smoothstep(900.0, 250.0, d)); c *= mix(1.0, 0.55 + 0.9 * fb(p * 0.028 + 7.0, 4), wood);
        vec3 L = normalize(vec3(0.25, 0.95, 0.15)); vec3 col = c * (vec3(0.52, 0.66, 0.86) * max(0.0, dot(N, L)) * 1.5 + vec3(0.05, 0.09, 0.12));
        vec3 toE = normalize(vec3(vP.x - uEye.x, 50.0, vP.z - uEye.y)); col += c * stormLight(vP) * (2.5 + 5.0 * max(0.0, dot(N, toE)));
        // the storm wakes small lights in the woods
        vec2 s = p * 0.55, si = floor(s); float tw = hs(ivec2(si) + 9); vec2 sp = vec2(hs(ivec2(si) + 21), hs(ivec2(si) + 33)) * 0.6 + 0.2; float li = step(0.86, tw) * smoothstep(0.16, 0.0, length(s - si - sp)) * wood * (0.5 + 0.5 * sin(uT * 1.3 + tw * 90.0)) * smoothstep(420.0, 60.0, d); col += mix(vec3(0.2, 1.3, 1.2), vec3(0.8, 0.5, 1.6), hs(ivec2(si) + 5)) * li * 1.6;
        col += vec3(0.10, 0.42, 0.44) * smoothstep(2.2, 0.0, abs(h)) * (0.35 + 0.65 * fb(p * 0.5 + vec2(uT * 0.4, 0.0), 3)) * 0.8;      // glowing surf
        gl_FragColor = vec4(air(col, vP), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, { u })); m.frustumCulled = false; m.userData = { u, cell }; scene.add(m); tiles.push(m);
  }
}
const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), mat(`varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, `
  uniform vec3 uMe; varying vec3 vP;
  float wv(vec2 p){ float t = uT; return fb(p * 0.045 + vec2(t * 0.35, t * 0.12), 4) * 1.5 + fb(p * 0.16 - vec2(t * 0.5, -t * 0.3), 4) * 0.45; }
  void main(){
    vec2 p = vP.xz; float d = length(vP - uCam), e = 0.4 + d * 0.006, h = wv(p); float k = 5.5 / (1.0 + d * 0.004); vec3 N = normalize(vec3((h - wv(p + vec2(e, 0.0))) * k, e, (h - wv(p + vec2(0.0, e))) * k)), I = normalize(vP - uCam), Q = reflect(I, N); Q.y = abs(Q.y);
    float F = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(-I, N)), 5.0);
    // what it mirrors: the open sky in the middle, the lit walls round about
    vec2 o = p - uEye.xy; float b = dot(o, Q.xz), cc = dot(o, o) - uEye.z * uEye.z, disc = b * b - dot(Q.xz, Q.xz) * cc, tt = disc > 0.0 ? (-b + sqrt(disc)) / max(1e-4, dot(Q.xz, Q.xz)) : 1e4, wy = tt * Q.y; float an = atan(o.y + Q.z * tt, o.x + Q.x * tt);
    vec3 wall = mix(vec3(0.02, 0.07, 0.09), vec3(0.06, 0.32, 0.36), pow(fb(vec2(an * 5.0 - uT * 0.25 + wy * 0.008, wy * 0.02), 4), 2.0) * 1.8) + vec3(0.7, 0.9, 1.0) * uFlash * exp(-abs(atan(sin(an - uFlashA), cos(an - uFlashA))) * 2.0); vec3 sky = vec3(0.07, 0.10, 0.17) + vec3(0.3, 0.36, 0.5) * pow(max(0.0, dot(Q, normalize(vec3(0.25, 0.95, 0.15)))), 24.0);
    vec3 col = mix(vec3(0.004, 0.022, 0.030), mix(wall, sky, smoothstep(180.0, 420.0, wy)), F) + stormLight(vP) * 0.05;
    float fs = fb(vec2(p.x * 0.5 + p.y * 0.2, p.y * 0.12) + uT * 0.25, 5), foam = smoothstep(1.02, 1.42, h) * smoothstep(0.42, 0.72, fs) + smoothstep(0.035, 0.0, abs(fb(p * 0.05 + vec2(uT * 0.1, 0.0), 5) - 0.5)) * 0.16 * smoothstep(0.45, 0.7, fs); col += vec3(0.10, 0.30, 0.32) * foam;
    // the wake of light under your wings when you skim it
    float w = length(p - uMe.xz); col += vec3(0.15, 0.9, 0.95) * exp(-w * 0.22) * smoothstep(9.0, 1.0, uMe.y) * fb(p * 0.9 + uT, 4) * 1.6;
    gl_FragColor = vec4(air(col, vP), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`)); sea.frustumCulled = false; scene.add(sea);

/* the trees near you, standing up out of the ground: a patch of them that travels with you, each kept in its own square of the land */
const TREES = (() => {
  const n = low ? 44 : 72, step = 7.5, N = n * n, g = new THREE.InstancedBufferGeometry(), P0 = [], C0 = []; const q = rnd(9);
  // a trunk and four shaggy skirts of branches
  const ringOf = (y0, r0, y1, r1, m, c0, c1) => { for (let i = 0; i < m; i++) { const a = i / m * TAU, b = (i + 1) / m * TAU, ja = 1 + 0.32 * Math.sin(a * 3 + y0 * 9), jb = 1 + 0.32 * Math.sin(b * 3 + y0 * 9), v = (r, an, y) => [Math.cos(an) * r, y, Math.sin(an) * r]; const A = v(r0 * ja, a, y0), B = v(r0 * jb, b, y0), D = v(r1, a, y1), F = v(r1, b, y1); P0.push(...A, ...D, ...B, ...B, ...D, ...F); C0.push(c0, c1, c0, c0, c1, c1); } };
  ringOf(-0.6, 0.05, 0.4, 0.035, 4, 0.05, 0.1); [[0.16, 0.36, 0.5], [0.36, 0.29, 0.68], [0.54, 0.21, 0.84], [0.72, 0.12, 1.02]].forEach(([y0, r0, y1]) => ringOf(y0, r0, y1, 0.012, 9, 0.12, 1));
  g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(C0, 1)); const at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', at); g.instanceCount = N; const id = new Int32Array(N * 2).fill(1e9);
  const m = new THREE.Mesh(g, mat(`attribute float aK; attribute vec4 aT; uniform float uT; uniform vec3 uMe; varying vec3 vP; varying float vK, vS; void main(){ vS = fract(aT.x * 0.37 + aT.z * 0.71); float far = smoothstep(${(n * step * 0.5).toFixed(1)}, ${(n * step * 0.36).toFixed(1)}, length(aT.xz - uMe.xz)); vec3 p = position; p.xz *= 1.0 + vS * 0.5; p.xz += vec2(sin(uT * 1.7 + aT.x), cos(uT * 1.3 + aT.z)) * 0.05 * p.y * p.y; vP = aT.xyz + p * aT.w * far; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, `
    varying vec3 vP; varying float vK, vS;
    void main(){ vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(N, uCam - vP) < 0.0) N = -N; float g = fb(vP.xz * 3.0 + vP.y * 2.0, 3); vec3 c = mix(vec3(0.010, 0.028, 0.020), mix(vec3(0.03, 0.09, 0.05), vec3(0.05, 0.085, 0.03), vS), vK) * (0.4 + 1.2 * g); vec3 col = c * (vec3(0.52, 0.66, 0.86) * max(0.0, dot(N, normalize(vec3(0.25, 0.95, 0.15)))) * 1.6 + vec3(0.05, 0.09, 0.12) + stormLight(vP) * 5.0);
      gl_FragColor = vec4(air(col, vP), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); void q;
  return { up(x, z) { const bx = Math.floor(x / step) - (n >> 1), bz = Math.floor(z / step) - (n >> 1); let ch = false; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const gx = bx + ((i - bx) % n + n) % n, gz = bz + ((j - bz) % n + n) % n, k = i * n + j; if (id[k * 2] === gx && id[k * 2 + 1] === gz) continue; id[k * 2] = gx; id[k * 2 + 1] = gz; ch = true; const X = (gx + hs(gx, gz) * 0.9) * step, Z = (gz + hs(gz + 77, gx) * 0.9) * step, h = ground(X, Z); let w = 0; if (h > 4.5 && h < 88) { const sl = Math.hypot(h - ground(X + 1.2, Z), h - ground(X, Z + 1.2)) / 1.2; if (sl < 0.85 && fb(X * 0.02, Z * 0.02, 3) > 0.36) w = 5 + hs(gx + 5, gz + 9) * 7; } at.setXYZW(k, X, h - 0.3, Z, w); } if (ch) at.needsUpdate = true; } };
})();

/* the sky over the open top: stars, and Xikia hanging close */
const sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 40, 24), mat(`varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`, `
  varying vec3 vD;
  void main(){ vec3 d = normalize(vD); vec2 q = d.xz / (0.35 + abs(d.y)); vec3 c = mix(vec3(0.03, 0.055, 0.09), vec3(0.012, 0.018, 0.045), smoothstep(0.0, 0.9, d.y)); float n = fb(q * 2.2, 7), b = exp(-pow((q.x * 0.8 + q.y * 0.6 - 0.2) * 1.6, 2.0));
    c += b * pow(n, 2.6) * vec3(0.30, 0.26, 0.42) * 1.6;
    for (int k = 0; k < 2; k++) { vec2 s = q * (k == 0 ? 90.0 : 34.0), i = floor(s); float h = hs(ivec2(i) + k * 77); vec2 o = vec2(hs(ivec2(i) + 5), hs(ivec2(i) + 9)) * 0.7 + 0.15; float st = step(0.8, h) * smoothstep(k == 0 ? 0.16 : 0.1, 0.0, length(s - i - o)); c += st * (0.5 + 0.5 * sin(uT * 2.0 + h * 99.0)) * mix(vec3(1.0, 0.8, 0.6), vec3(0.7, 0.85, 1.0), fract(h * 37.0)) * (k == 0 ? 0.8 : 1.7); }
    vec3 pd = normalize(vec3(0.34, 0.80, 0.52)); float a = acos(clamp(dot(d, pd), -1.0, 1.0)), R0 = 0.20;
    if (a < R0 * 1.5) { vec3 tx = normalize(cross(pd, vec3(0.0, 0.0, 1.0))), ty = cross(tx, pd); vec2 u = vec2(dot(d, tx), dot(d, ty)) / sin(R0); float r = length(u); vec3 L = normalize(vec3(-0.75, 0.35, 0.5));
      if (r < 1.0) { vec3 N = vec3(u, sqrt(1.0 - r * r)); vec2 m = vec2(atan(N.x, N.z) * 2.0 + uT * 0.004, asin(N.y) * 2.4); vec2 w = vec2(fb(m * 1.4, 5), fb(m * 1.4 + 9.0, 5)); float ld = smoothstep(0.49, 0.52, fb(m * 1.2 + w * 1.3, 7)), cl = smoothstep(0.5, 0.78, fb(m * vec2(1.6, 3.2) + w * 2.6 + 4.0, 7)); vec3 g = mix(vec3(0.02, 0.10, 0.18), mix(vec3(0.08, 0.20, 0.07), vec3(0.28, 0.24, 0.14), fb(m * 4.0, 4)), ld); g = mix(g, vec3(0.75), cl); float li = max(0.0, dot(N, L)); c = g * li * 1.5 + vec3(0.25, 0.5, 0.8) * pow(1.0 - N.z, 3.0) * (li + 0.06); }
      else c += vec3(0.18, 0.38, 0.6) * exp(-(r - 1.0) * 14.0) * max(0.0, dot(normalize(vec3(u, 0.0)), L) + 0.3); }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`, { side: THREE.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);

/* the walls: sheets of cloud, one behind the other, leaning outward as they rise, with the storm's own light moving in them */
const walls = [0, 1, 2].map(k => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 24, true).translate(0, 0.5, 0), mat(`uniform float uK; varying vec3 vP; varying vec2 vA; void main(){ float h = position.y; float r = uEye.z * (1.0 + uK * 0.13 + pow(h, 1.5) * (1.5 + uK * 0.25)); vP = vec3(uEye.x + position.x * r, -12.0 + h * 1150.0, uEye.y + position.z * r); vA = vec2(atan(position.z, position.x), h); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`.replace('uniform float uK;', 'uniform vec3 uEye; uniform float uK;'), `
    uniform float uK; varying vec3 vP; varying vec2 vA;
    float ring(vec2 p, int n){ // noise that closes on itself round the wall
      float u = p.x / 6.2831853; u = u - floor(u); float w = smoothstep(0.0, 0.12, u); return mix(fb(vec2((u + 1.0) * 14.0, p.y), n), fb(vec2(u * 14.0, p.y), n), w); }
    void main(){
      float a = atan(vP.z - uEye.y, vP.x - uEye.x), h = vA.y, y = h * 9.0; float spin = uT * (0.16 - uK * 0.035);
      float w1 = ring(vec2(a - spin * 0.6 + y * 0.09, y * 0.5 + uK * 7.0), 5); float n = ring(vec2(a - spin + y * 0.13 + w1 * 0.35, y * 0.42 + w1 * 2.2 + uK * 3.0 - uT * 0.03), 7);
      float streak = ring(vec2(a - spin * 1.5 + y * 0.16, y * 3.0), 5); float dens = smoothstep(0.30, 0.62, n * 0.8 + streak * 0.28 + (0.13 - uK * 0.02));
      float top = smoothstep(1.0, 0.55, h + (n - 0.5) * 0.5); vec3 c = mix(vec3(0.010, 0.026, 0.036), vec3(0.075, 0.125, 0.150), smoothstep(0.35, 0.72, n) * (0.35 + h * 1.4));
      float vein = pow(1.0 - abs(ring(vec2(a - spin * 1.15 + w1 * 0.5, y * 0.9 + w1 * 2.4), 6) * 2.0 - 1.0), 9.0); float beat = 0.55 + 0.45 * sin(uT * 0.9 + a * 3.0 + y);
      c += mix(vec3(0.05, 0.62, 0.70), vec3(0.42, 0.28, 0.85), smoothstep(0.35, 0.65, w1)) * vein * beat * (0.42 + 0.35 * uK) * smoothstep(0.0, 0.05, h) * smoothstep(0.8, 0.2, h);
      float fa = exp(-abs(atan(sin(a - uFlashA), cos(a - uFlashA))) * 2.6); c += vec3(0.62, 0.86, 1.0) * uFlash * fa * (0.12 + pow(n, 2.0) * 2.0) * (0.5 + 0.5 * uK);
      float base = smoothstep(0.05, 0.0, h) * 0.8; c += vec3(0.05, 0.15, 0.17) * base * streak * 2.0;
      float al = clamp(dens * (0.78 - uK * 0.06) + base, 0.0, 1.0) * top; float cd = length(vP - uCam); al *= smoothstep(4.0, 40.0, cd);
      gl_FragColor = vec4(c, al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { u: { uK: { value: k } }, side: THREE.DoubleSide, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 6 - k; scene.add(m); return m;
});

/* rain and sea-spray, drawn as streaks that hang in a box round the camera */
const rain = (() => {
  const n = low ? 900 : 2600, g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), q = rnd(5); for (let i = 0; i < n; i++) { const a = [q(), q(), q()]; p.set([...a, a[0], a[1], a[2] + 2], i * 6); } g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: Object.assign({ uV: { value: V() }, uK: { value: 0 } }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform vec3 uCam, uV; uniform float uT; varying float vA; void main(){ float e = step(1.5, position.z); vec3 s = vec3(position.xy, position.z - e * 2.0), B = vec3(70.0, 46.0, 70.0), w = vec3(uT * 6.0, -uT * 46.0, uT * 3.0); vec3 p = mod(s * B + w - uCam, B) - B * 0.5; vA = (1.0 - e) * smoothstep(35.0, 12.0, length(p)); p += uCam - e * (vec3(6.0, -46.0, 3.0) - uV) * 0.022; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform float uK; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.45, 0.7, 0.8) * vA * uK, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); return m;
})();

/* what the storm carries */
const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), e = g.createRadialGradient(64, 64, 0, 64, 64, 62); e.addColorStop(0, '#fff'); e.addColorStop(0.1, 'rgba(255,255,255,.95)'); e.addColorStop(0.28, 'rgba(255,255,255,.22)'); e.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = e; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const glow = (col, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); m.scale.setScalar(s); m.renderOrder = 8; return m; };
const MEMS = Array.from({ length: 70 }, () => { const s = glow(0xffd48a, 3.2); s.visible = false; scene.add(s); return { s, c: null, t: 0 }; });
const GREAT = Array.from({ length: 3 }, () => { const g = new THREE.Group(); g.add(glow(new THREE.Color(1.6, 1.1, 0.5), 16)); for (let i = 0; i < 9; i++) g.add(glow(0xfff0c8, 2.4)); g.visible = false; scene.add(g); return { g, c: null }; });
const FLOCK = Array.from({ length: 9 }, (_, i) => { const a = buildRubberMcFly({ seed: 40 + i }); a.root.scale.setScalar(3.4); a.root.add(glow(new THREE.Color(0.55, 0.42, 1.1), 1.7)); a.root.visible = false; scene.add(a.root); return a; });
const heart = new THREE.Group(); heart.add(glow(new THREE.Color(2.6, 1.7, 0.7), 34), glow(new THREE.Color(1.2, 1.1, 0.9), 12)); for (let i = 0; i < 26; i++) heart.add(glow(i % 3 ? 0xffe0a0 : 0x9af4ff, 2 + (i % 4) * 0.7)); heart.visible = false; scene.add(heart);
const beam = new THREE.Mesh(new THREE.CylinderGeometry(16, 7, 1000, 32, 1, true).translate(0, 500, 0), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float uHeartK, uT; varying vec2 vUv; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 5.0); gl_FragColor = vec4(vec3(1.0, 0.72, 0.34) * f * uHeartK * 0.42 * (1.0 - vUv.y) * (0.8 + 0.2 * sin(vUv.y * 60.0 - uT * 3.0)), 1.0); }' })); beam.frustumCulled = false; beam.renderOrder = 7; scene.add(beam);

/* you */
const hemi = new THREE.HemisphereLight(0xb8d2ff, 0x1a4a52, 1.7), moon = new THREE.DirectionalLight(0xdfeaff, 2.7), side = new THREE.PointLight(0x5fe8ff, 0, 90, 1.4); scene.add(hemi, moon, moon.target, side);
const bird = buildKuniByrd({ saddle: true, seed: 7 }), me = new THREE.Group(); bird.root.position.y = -3; me.add(bird.root); scene.add(me); bird.root.traverse(o => { o.frustumCulled = false; });
let rider = null; try { rider = buildEikar({ cape: 0x2a7f8a, tunic: 0x31424a }); rider.root.scale.setScalar(0.92); rider.root.position.set(0, -0.42, 0.25); me.add(rider.root); } catch (e) { rider = null; }
const trails = [-1, 1].map(s => { const N = 60, g = new THREE.BufferGeometry(), p = new Float32Array(N * 6), c = new Float32Array(N * 6), ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return { m, p, c, N, s, h: [] }; });
const puffs = (() => { const n = 260, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), a = new Float32Array(n * 4), v = new Float32Array(n * 3), l = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(a, 4)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uMap: { value: dot }, uPx: { value: 700 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aC; varying vec3 vC; uniform float uPx; void main(){ vC = aC.rgb; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(60.0, aC.a * uPx / max(1.0, -m.z)); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform sampler2D uMap; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * texture2D(uMap, gl_PointCoord).a, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); let k = 0;
  return { m, add(x, y, z, vx, vy, vz, r, gg, b, s, life) { k = (k + 1) % n; p.set([x, y, z], k * 3); v.set([vx, vy, vz], k * 3); a.set([r, gg, b, s], k * 4); l[k] = life; }, up(dt) { for (let i = 0; i < n; i++) { if (l[i] <= 0) { a[i * 4 + 3] = 0; continue; } l[i] -= dt; const f = Math.exp(-dt * 2.4); for (let j = 0; j < 3; j++) { p[i * 3 + j] += v[i * 3 + j] * dt; v[i * 3 + j] *= j === 1 ? 1 : 1; a[i * 4 + j] *= f; } v[i * 3 + 1] -= 6 * dt; } g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = true; } }; })();

const comp = new EffectComposer(R); comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.65, 0.82); comp.addPass(bloom); comp.addPass(new OutputPass());
let scale = Math.min(devicePixelRatio || 1, low ? 1.1 : 1.6);
function fit() { const w = innerWidth, h = innerHeight; R.setPixelRatio(scale); R.setSize(w, h, false); comp.setPixelRatio(scale); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); rain.material; puffs.m.material.uniforms.uPx.value = h * scale * 0.9; }
addEventListener('resize', fit); fit();

/* ---------- sound: wind, thunder, and a note for every memory ---------- */
const snd = (() => {
  let A = null, wind = null, wf = null, out = null, note = 0; const SC = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
  return {
    on() { if (A) { A.resume(); return; } try { A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createDynamicsCompressor(); out.connect(A.destination); const b = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = l * 9; } const s = A.createBufferSource(); s.buffer = b; s.loop = true; wf = A.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 300; wf.Q.value = 0.6; wind = A.createGain(); wind.gain.value = 0; s.connect(wf); wf.connect(wind); wind.connect(out); s.start();
      const dr = A.createGain(); dr.gain.value = 0.035; dr.connect(out); [55, 82.4, 110.3].forEach(f => { const o = A.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(dr); o.start(); }); } catch (e) { A = null; } },
    wind(v, k) { if (!A) return; const t = A.currentTime; wind.gain.setTargetAtTime(k, t, 0.2); wf.frequency.setTargetAtTime(160 + v * 9, t, 0.2); },
    chime(big) { if (!A) return; const t = A.currentTime, f = 392 * Math.pow(2, SC[note = (note + 1) % SC.length] / 12); [[1, 0.13], [2.01, 0.05], [3.02, 0.02]].forEach(([m, g]) => { const o = A.createOscillator(), e = A.createGain(); o.frequency.value = f * m * (big ? 0.5 : 1); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g * (big ? 2 : 1), t + 0.01); e.gain.exponentialRampToValueAtTime(0.0004, t + (big ? 3 : 1.3)); o.connect(e); e.connect(out); o.start(t); o.stop(t + 3.1); }); },
    whoosh(g = 0.35) { if (!A) return; const t = A.currentTime, s = A.createBufferSource(), b = A.createBuffer(1, A.sampleRate * 0.5, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(i / d.length * Math.PI) ** 2; s.buffer = b; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const e = A.createGain(); e.gain.value = g; s.connect(f); f.connect(e); e.connect(out); s.start(t); },
    thunder(g) { if (!A) return; const t = A.currentTime + 0.3 + Math.random() * 0.8, s = A.createBufferSource(), b = A.createBuffer(1, A.sampleRate * 2.6, A.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.02; d[i] = l * 11 * Math.exp(-i / d.length * 4) * (0.6 + 0.4 * Math.sin(i * 0.0011)); } s.buffer = b; const e = A.createGain(); e.gain.value = g; s.connect(e); e.connect(out); s.start(t); },
  };
})();

/* ---------- flying ---------- */
const best = (() => { try { return JSON.parse(localStorage.getItem('pitch-eye') || '{}'); } catch (e) { return {}; } })();
const keep = () => { try { localStorage.setItem('pitch-eye', JSON.stringify(best)); } catch (e) { /* not kept, then */ } };
let S = storm(best.next || 11), mode = 'menu', t = 0, T = 0, mems = 0, life = 1, air = 1, near = 0, flashCd = 2, flapT = 0, hitT = 0, said = {}, ci = 0, shake = 0, fly = null, told = false;
const P = { p: V(), v: 34, yaw: 0, pitch: 0, roll: 0 }, C = { p: V(), look: V() };
function reset(first) {
  t = 0; mems = 0; life = 1; air = 1; near = 0; ci = 0; said = {}; told = false; fly = null; hitT = 0; const c = S.at(0); P.p.set(c.x - Math.sin(c.h) * 60, Math.max(46, ground(c.x, c.z) + 40), c.z - Math.cos(c.h) * 60); P.v = 36; P.yaw = c.h; P.pitch = 0; P.roll = 0;
  MEMS.forEach(m => { m.c = null; m.s.visible = false; }); GREAT.forEach(g => { g.c = null; g.g.visible = false; }); FLOCK.forEach(f => { f.root.visible = false; }); heart.visible = false; trails.forEach(q => { q.h.length = 0; });
  if (first) { C.p.copy(P.p); } $('b-life').style.transform = $('b-air').style.transform = '';
}
let sayT = 0; const say = (s, d = 4.5) => { const e = $('say'); e.textContent = s; e.style.opacity = 1; sayT = d; }, once = (k, s, d) => { if (!said[k]) { said[k] = 1; say(s, d); } };
const held = {}; const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'f', ShiftLeft: 's', ShiftRight: 's' };
addEventListener('keydown', e => { const k = KEY[e.code]; if (e.code === 'Escape' && mode === 'fly') { end('left'); return; } if (!k || mode !== 'fly') return; e.preventDefault(); if (k === 'f' && !held.f) flap(); held[k] = 1; }); addEventListener('keyup', e => { const k = KEY[e.code]; if (k) held[k] = 0; });
const drag = { on: null, x0: 0, y0: 0, x: 0, y: 0 };
$('c').addEventListener('pointerdown', e => { if (mode !== 'fly' || drag.on != null) return; drag.on = e.pointerId; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.x = drag.y = 0; }); addEventListener('pointermove', e => { if (e.pointerId !== drag.on) return; const r = Math.min(innerWidth, innerHeight) * 0.22; drag.x = clamp((e.clientX - drag.x0) / r, -1, 1); drag.y = clamp((e.clientY - drag.y0) / r, -1, 1); });
const up = e => { if (e.pointerId === drag.on) { drag.on = null; drag.x = drag.y = 0; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); $('flap').addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'fly') flap(); });
function stick() { let x = 0, y = 0; try { for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g && g.connected) { const f = v => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86; if (Math.abs(g.axes[0]) + Math.abs(g.axes[1]) > Math.abs(x) + Math.abs(y)) { x = f(g.axes[0]); y = f(g.axes[1]); } } } catch (e) { /* none */ } return [x, y]; }
if (window.FlakePad) FlakePad.init({ menus: ['#menu:not(.off)'], keys: { cross: 'Space', r2: 'ShiftLeft', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', options: 'Escape' }, back: () => { location.href = '../index.html'; } });
function flap() { if (flapT > 0.24 || air < 0.12) return; air -= 0.14; flapT = 0.5; snd.whoosh(); }
function hurt(n, why) { if (hitT > 0) return; life -= n; hitT = 0.7; shake = 1; snd.thunder(0.5); if (window.FlakePad) FlakePad.rumble(200, 0.8); for (let i = 0; i < 24; i++) puffs.add(P.p.x, P.p.y, P.p.z, (Math.random() - 0.5) * 26, (Math.random() - 0.2) * 18, (Math.random() - 0.5) * 26, 0.7, 0.5, 0.3, 0.5, 1); if (life <= 0) end(why); }

function end(why) {
  mode = 'menu'; $('hud').classList.add('off'); $('menu').classList.remove('off'); document.body.classList.remove('play'); Object.keys(held).forEach(k => { held[k] = 0; }); best.mem = Math.max(best.mem || 0, mems); const el = $('told');
  if (why === 'told') { const n = S.seed * 3 + 7 + Math.floor(Math.random() * 1000), next = storm(n), tr = truths(next); best.next = n; best.line = tr[Math.floor(Math.random() * tr.length)]; best.heard = (best.heard || 0) + 1; el.hidden = false; el.textContent = '“' + best.line + '”'; const s = document.createElement('small'); s.textContent = 'It is true. Your next flight is that storm.'; el.appendChild(s); $('lead').textContent = 'You kept pace with the eye, and it spoke. You carried ' + mems + ' memories.'; S = next; }
  else { $('lead').textContent = ({ left: 'You turned for home.', wall: 'The walls took your wings.', sea: 'The sea took you.', land: 'The land came up too fast.', mcfly: 'You struck a RubberMcFly. Nothing in the storm forgives that.' })[why] + ' You carried ' + mems + ' memories. This storm will fly the same way again until its eye has spoken.'; if (best.line) { el.hidden = false; el.textContent = '“' + best.line + '”'; } }
  $('go').textContent = 'Fly again'; keep(); $('go').focus({ preventScroll: true });
}
$('go').addEventListener('click', () => { snd.on(); reset(); mode = 'fly'; $('menu').classList.add('off'); $('hud').classList.remove('off'); document.body.classList.add('play'); say(best.line && best.heard ? best.line : 'Stay inside the eye. Follow the lights.', 6); });

const f3 = V(), tmp = V(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
function sim(dt) {
  T += dt; const flying = mode === 'fly'; t += flying ? dt : dt * 0.35; const c = S.at(t), rad = S.radius(t); U.uT.value = T; U.uEye.value.set(c.x, c.z, rad);
  // steering
  const [gx, gy] = stick(); let ix = clamp((held.r ? 1 : 0) - (held.l ? 1 : 0) + drag.x + gx, -1, 1), iy = clamp((held.d ? 1 : 0) - (held.u ? 1 : 0) + drag.y + gy, -1, 1);
  if (!flying) { // on the title it flies itself, round the middle
    const wx = c.x + Math.sin(T * 0.11) * rad * 0.35, wz = c.z + Math.cos(T * 0.11) * rad * 0.35, a = Math.atan2(wx - P.p.x, wz - P.p.z), d = Math.atan2(Math.sin(a - P.yaw), Math.cos(a - P.yaw)); ix = clamp(-d * 1.4, -1, 1); iy = clamp((55 + Math.max(0, ground(P.p.x, P.p.z)) - P.p.y) * 0.03, -0.8, 0.8); if (P.v < 30) flapT = Math.max(flapT, 0.3); }
  P.roll = damp(P.roll, ix * 1.12, 3.6, dt); P.pitch = damp(P.pitch, iy * 0.72 - Math.abs(P.roll) * 0.02 - (held.s ? 0.5 : 0), 2.9, dt); P.yaw -= Math.tan(P.roll) * 11.5 / Math.max(18, P.v) * dt * 1.55;
  flapT = Math.max(0, flapT - dt); const beat = flapT > 0 ? Math.sin((0.5 - flapT) / 0.5 * Math.PI) : 0;
  P.v += (-Math.sin(P.pitch) * 21 + beat * 46 - (P.v * P.v - (31 + 5 * sm(20, LEN, t)) ** 2) * (held.s ? 0.0035 : 0.0062) - Math.abs(P.roll) * 1.5) * dt; P.v = clamp(P.v, 13, 86);
  f3.set(Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)); P.p.addScaledVector(f3, P.v * dt); P.p.y += (beat * 7 - Math.max(0, 25 - P.v) * 0.7) * dt;
  // the walls: warm lift just inside them, ruin within them
  const ex = P.p.x - c.x, ez = P.p.z - c.z, er = Math.hypot(ex, ez), edge = rad - er; const lift = sm(48, 14, edge) * sm(-6, 10, edge); P.p.y += lift * 15 * dt; if (flying) { P.v += lift * 7 * dt; air = clamp(air + dt * (0.085 + lift * 0.3 + (held.s ? 0.06 : 0)), 0, 1); if (lift > 0.5) once('lift', 'The wall lifts you. Not too close.');
    if (edge < 0) { life -= dt * (0.07 + clamp(-edge / 60, 0, 1) * 0.24); shake = Math.max(shake, 0.4); once('out', 'You are in the wall. Turn for the open sky.'); if (life <= 0) { end('wall'); return; } } else life = Math.min(1, life + dt * 0.03); }
  P.p.y = Math.min(P.p.y, 420); const g = ground(P.p.x, P.p.z), floor = Math.max(g, 0);
  if (P.p.y < floor + 1.8) { if (g > 0) { P.p.y = floor + 2.2; P.pitch = 0.6; if (flying) hurt(0.3, 'land'); } else { P.p.y = 1.8; P.pitch = Math.max(P.pitch, 0.12); if (flying && f3.y < -0.45 && P.v > 45) hurt(0.22, 'sea'); } }
  if (P.p.y < 7 && g < 0) { const w = 1 - P.p.y / 7; for (let i = 0; i < 2; i++) puffs.add(P.p.x + (Math.random() - 0.5) * 6, 0.4, P.p.z + (Math.random() - 0.5) * 6, f3.x * P.v * 0.35 + (Math.random() - 0.5) * 9, 4 + Math.random() * 7 * w, f3.z * P.v * 0.35 + (Math.random() - 0.5) * 9, 0.12, 0.5, 0.55, 0.35, 0.8); if (flying) { P.v += 5 * dt; once('skim', 'Skim the water and it carries you.'); } }
  hitT = Math.max(0, hitT - dt); shake = Math.max(0, shake - dt * 1.8);
  // what it carries
  while (ci < S.carry.length && S.carry[ci].q < t + 9) { const k = S.carry[ci++]; if (k.k === 'mem') { const m = MEMS.find(m => !m.c); if (m) { m.c = k; m.t = 0; m.s.visible = true; } } else if (k.k === 'great') { const m = GREAT.find(m => !m.c); if (m) { m.c = k; m.g.visible = true; } } else if (!fly) { fly = { x: k.x, y: k.y, z: k.z, n: k.n, a: k.a, t: 0, w: Math.random() * 9 }; FLOCK.forEach((f, i) => { f.root.visible = i < k.n; }); } }
  for (const m of MEMS) { if (!m.c) continue; m.t += dt; const k = m.c, d = Math.hypot(k.x - P.p.x, k.y - P.p.y, k.z - P.p.z); if (flying && d < 13) { const w = Math.min(1, dt * (16 - d) * 0.9); k.x += (P.p.x - k.x) * w; k.y += (P.p.y - k.y) * w; k.z += (P.p.z - k.z) * w; }
    m.s.position.set(k.x, k.y + Math.sin(T * 2 + k.q * 3) * 0.7, k.z); m.s.scale.setScalar((2.6 + 0.6 * Math.sin(T * 5 + k.q)) * Math.min(1, m.t * 2));
    if (flying && d < 3.4) { mems++; air = Math.min(1, air + 0.06); P.v += 1.1; snd.chime(); for (let i = 0; i < 7; i++) puffs.add(k.x, k.y, k.z, f3.x * P.v * 0.8 + (Math.random() - 0.5) * 12, (Math.random() - 0.3) * 10, f3.z * P.v * 0.8 + (Math.random() - 0.5) * 12, 1, 0.75, 0.35, 0.34, 0.8); m.c = null; m.s.visible = false; } else if (Math.hypot(k.x - c.x, k.z - c.z) > rad * 1.7 && k.q < t - 4) { m.c = null; m.s.visible = false; } }
  for (const m of GREAT) { if (!m.c) continue; const k = m.c; m.g.position.set(k.x, k.y, k.z); m.g.children.forEach((s, i) => { if (!i) return; const a = T * (0.7 + i * 0.06) + i * 0.7; s.position.set(Math.cos(a) * 5, Math.sin(a * 1.3) * 3, Math.sin(a) * 5); }); const d = m.g.position.distanceTo(P.p); if (flying && d < 9) { mems += 10; life = Math.min(1, life + 0.35); air = 1; snd.chime(true); say('A great memory: +10'); for (let i = 0; i < 40; i++) puffs.add(k.x, k.y, k.z, f3.x * P.v * 0.7 + (Math.random() - 0.5) * 34, (Math.random() - 0.4) * 24, f3.z * P.v * 0.7 + (Math.random() - 0.5) * 34, 1, 0.8, 0.4, 0.6, 1.4); m.c = null; m.g.visible = false; } else if (Math.hypot(k.x - c.x, k.z - c.z) > rad * 1.7 && k.q < t - 4) { m.c = null; m.g.visible = false; } }
  if (fly) { // the flock keeps pace with the storm, playing; fly close behind and it draws you on
    fly.t += dt; const sp = Math.max(c.v + 6, Math.min(48, P.v + 1)), wa = c.h + Math.sin(fly.t * 0.5 + fly.w) * 0.55 + clamp(Math.atan2(Math.sin(Math.atan2(c.x - fly.x, c.z - fly.z) - c.h), Math.cos(Math.atan2(c.x - fly.x, c.z - fly.z) - c.h)), -1, 1) * sm(rad * 0.35, rad * 0.8, Math.hypot(fly.x - c.x, fly.z - c.z)); fly.a += Math.atan2(Math.sin(wa - fly.a), Math.cos(wa - fly.a)) * dt * 1.4; fly.x += Math.sin(fly.a) * sp * dt; fly.z += Math.cos(fly.a) * sp * dt; fly.y = damp(fly.y, Math.max(0, ground(fly.x + Math.sin(fly.a) * 40, fly.z + Math.cos(fly.a) * 40)) + 26 + Math.sin(fly.t * 0.7) * 9, 0.9, dt);
    let close = 1e9; FLOCK.forEach((f, i) => { if (i >= fly.n) return; const a = T * (0.9 + i * 0.07) + i * 2.1, r = 4 + (i % 3) * 3; f.root.position.set(fly.x + Math.cos(a) * r, fly.y + Math.sin(a * 1.7) * 3, fly.z + Math.sin(a) * r); f.root.rotation.y = fly.a; f.animate(dt, { speed: 6, t: T + i, airborne: true }); f.glow && f.glow(1); const d = f.root.position.distanceTo(P.p); close = Math.min(close, d); if (flying && d < 1.9 && hitT <= 0) { hurt(1, 'mcfly'); } }); if (mode !== 'fly' && flying) return;
    if (flying && close < 26 && close > 3) { P.v += 9 * dt; air = Math.min(1, air + 0.35 * dt); once('fly', 'RubberMcFly. Fly behind them and they draw you on. Never touch one.', 6); }
    if (fly.t > 26) { fly = null; FLOCK.forEach(f => { f.root.visible = false; }); } }
  // its heart
  const hk = sm(LEN - 4, LEN + 5, t); U.uHeartK.value = hk; heart.visible = hk > 0; if (hk > 0) { const hx = c.x + Math.sin(c.h) * 34 + Math.cos(T * 0.6) * 20, hz = c.z + Math.cos(c.h) * 34 + Math.sin(T * 0.6) * 20, hy = lerp(420, Math.max(0, ground(hx, hz)) + 34, sm(0, 1, hk)); heart.position.set(hx, hy, hz); U.uHeart.value.copy(heart.position); beam.position.copy(heart.position); heart.children.forEach((s, i) => { if (i < 2) return; const a = T * (0.5 + (i % 5) * 0.13) + i * 1.9, r = 7 + (i % 6) * 2.4; s.position.set(Math.cos(a) * r, Math.sin(a * 0.8 + i) * r * 0.6, Math.sin(a) * r); });
    if (flying) { once('heart', 'Its heart is coming down. Stay beside it.', 6); const d = heart.position.distanceTo(P.p); near = clamp(near + dt * (d < 46 ? 1 : -0.4), 0, 14); if (d < 46 && !said.b) { said.b = 1; } if (near > 1 && near < 13.5) { $('say').textContent = 'Stay with it' + '.'.repeat(1 + Math.floor(near / 14 * 8)); $('say').style.opacity = 1; sayT = 0.4; } if (near >= 14 && !told) { told = true; snd.chime(true); U.uFlash.value = 1.4; end('told'); return; } if (t > LEN + 72) { say('It has moved on through the Duat.'); end('left'); return; } } }
  // lightning
  flashCd -= dt; if (flashCd < 0) { flashCd = 2.5 + Math.random() * 6; U.uFlash.value = 0.8 + Math.random() * 0.6; U.uFlashA.value = Math.random() * TAU - Math.PI; snd.thunder(0.35); } U.uFlash.value *= Math.exp(-dt * (U.uFlash.value > 0.5 ? 9 : 3.2));
  // the bird
  me.position.copy(P.p); E.set(-P.pitch, P.yaw, P.roll); me.rotation.copy(E); bird.animate(dt, { speed: flapT > 0 ? 14 : 8, t: T * (flapT > 0 ? 1.7 : 0.62), airborne: true, diving: !!held.s || P.pitch < -0.52, turn: P.roll }); bird.glow && bird.glow(1); if (rider) rider.animate(dt, { speed: 0, riding: true, ride: true, onGround: true, t: T });
  puffs.up(dt); f3.set(Math.sin(P.yaw), 0, Math.cos(P.yaw));
  // tips of the wings draw lines in fast air
  const show = sm(38, 58, P.v); trails.forEach(q => { tmp.set(q.s * 3.5, 0.2, -0.3).applyQuaternion(Q.setFromEuler(E)).add(P.p); q.h.unshift([tmp.x, tmp.y, tmp.z, show]); if (q.h.length > q.N) q.h.pop(); for (let i = 0; i < q.N; i++) { const a = q.h[Math.min(i, q.h.length - 1)], w = 0.05 + i * 0.004, k = a[3] * (1 - i / q.N) * 0.34; q.p.set([a[0], a[1] - w, a[2], a[0], a[1] + w, a[2]], i * 6); q.c.set([k * 0.6, k * 0.95, k, k * 0.6, k * 0.95, k], i * 6); } q.m.geometry.attributes.position.needsUpdate = q.m.geometry.attributes.color.needsUpdate = true; });
  // the camera hangs back, looks a little ahead, and leans with you
  const back = mode === 'fly' ? 13.5 + P.v * 0.05 : 17, sideO = mode === 'fly' ? 0 : -7; tmp.set(P.p.x - f3.x * back * Math.cos(P.pitch * 0.7) + f3.z * sideO, P.p.y + 3.7 - Math.sin(P.pitch) * back * 0.75, P.p.z - f3.z * back * Math.cos(P.pitch * 0.7) - f3.x * sideO); if (C.p.distanceTo(tmp) > 120) C.p.copy(tmp); C.p.x = damp(C.p.x, tmp.x, 9, dt); C.p.y = damp(C.p.y, tmp.y, 6, dt); C.p.z = damp(C.p.z, tmp.z, 9, dt); C.p.y = Math.max(C.p.y, Math.max(0, ground(C.p.x, C.p.z)) + 1.6);
  cam.position.copy(C.p); if (shake > 0) { cam.position.x += Math.sin(T * 71) * shake * 0.35; cam.position.y += Math.sin(T * 83) * shake * 0.35; } C.look.set(P.p.x + f3.x * 16 + f3.z * sideO * 0.9, P.p.y + 1.6 + Math.sin(P.pitch) * 12, P.p.z + f3.z * 16 - f3.x * sideO * 0.9); cam.up.set(0, 1, 0); cam.lookAt(C.look); cam.rotateZ(-P.roll * 0.3); const fov = 58 + clamp((P.v - 30) * 0.42, -4, 20); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = damp(cam.fov, fov, 4, dt); cam.updateProjectionMatrix(); }
  U.uCam.value.copy(cam.position); U.uMe.value.copy(P.p); sea.position.set(P.p.x, 0, P.p.z); moon.position.set(P.p.x + 25, P.p.y + 95, P.p.z + 15); moon.target.position.copy(P.p); side.position.set(P.p.x + ex / (er || 1) * 25, P.p.y + 4, P.p.z + ez / (er || 1) * 25); side.intensity = 60 * sm(100, 10, edge) + 900 * U.uFlash.value;
  tiles.forEach(m => { const s = m.userData.cell * 4; m.userData.u.uOff.value.set(Math.round(P.p.x / s) * s, Math.round(P.p.z / s) * s); }); TREES.up(P.p.x, P.p.z); rain.material.uniforms.uV.value.set(f3.x * P.v, 0, f3.z * P.v); rain.material.uniforms.uK.value = 0.1 + 0.55 * sm(90, 0, edge);
  // what you're told
  snd.wind(P.v, flying ? 0.10 + sm(30, 80, P.v) * 0.22 + sm(60, 0, edge) * 0.25 : 0.08); sayT -= dt; if (sayT < 0) $('say').style.opacity = 0; $('b-life').style.transform = 'scaleX(' + clamp(life, 0, 1) + ')'; $('b-air').style.transform = 'scaleX(' + clamp(air, 0, 1) + ')'; if ($('n-mem').textContent !== String(mems)) $('n-mem').textContent = mems; $('rim').style.opacity = flying ? clamp(sm(20, -30, edge) + hitT * 0.8, 0, 1) : 0;
  const ra = -c.h, rx = ex / rad * 44, rz = ez / rad * 44; const mx = -(rx * Math.cos(ra) + rz * Math.sin(ra)), mz = -(-rx * Math.sin(ra) + rz * Math.cos(ra)); $('me').setAttribute('transform', `translate(${mx.toFixed(1)} ${mz.toFixed(1)}) rotate(${((c.h - P.yaw) * 57.3).toFixed(0)})`); $('heart').style.opacity = hk;
  if (hk > 0) { const hx = (heart.position.x - c.x) / rad * 44, hz = (heart.position.z - c.z) / rad * 44; $('heart').setAttribute('transform', `translate(${(-(hx * Math.cos(ra) + hz * Math.sin(ra))).toFixed(1)} ${(-(-hx * Math.sin(ra) + hz * Math.cos(ra))).toFixed(1)})`); }
}

reset(true); let last = performance.now(), slow = 0, seen = 0, stop = false;
const draw = () => comp.render();
function loop(now) { if (!stop) requestAnimationFrame(loop); const gap = now - last; last = now; const dt = Math.min(0.05, gap / 1000); if (document.hidden) return; sim(dt); draw(); if (gap < 300 && !window.__own) { seen++; slow += ((gap > 24 ? 1 : 0) - slow) * 0.03; if (seen > 80 && slow > 0.6 && scale > 0.55) { scale = Math.max(0.55, scale * 0.8); seen = 0; slow = 0; fit(); } } }
window.__eye = { sim, draw, zoom(k) { cam.position.lerp(P.p, 1 - 1 / k); cam.position.x += 2.5; cam.position.y += 0.8; cam.lookAt(P.p); }, P, storm, truths, ground, U, held, S: () => S, get t() { return t; }, set t(v) { t = v; ci = S.carry.findIndex(c => c.q > v); }, get mode() { return mode; }, state: () => ({ mode, t, mems, life, air, near }), stop() { stop = true; }, flap };
$('go').disabled = false; $('go').textContent = 'Fly';
if (best.line) { $('told').hidden = false; $('told').textContent = '“' + best.line + '”'; }
requestAnimationFrame(loop);

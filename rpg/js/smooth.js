// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The film look — Torcain's Run drawn the way a hand-painted
   animated feature is: painted light, not cartoon bands.
   · light falls off in a soft painted gradient (a wrapped, eased
     ramp) instead of hard cel steps; a gentle sheen where the key
     light glances off, and a rim of light round every silhouette;
   · every surface carries faint oil-paint brushwork (light and dark
     only — no colour is changed), projected in object space so it
     needs no UVs;
   · shapes are softened: boxes are hand-sculpted (rounded, gently
     swelling), round primitives get enough segments to be truly
     round, roofs sweep and flare, leafy puffs become cumulus clusters.
     Rocks, crystals and anything with six sides or fewer keep facets.
   Geometry is softened lazily, the first time a newly added object
   is drawn, and only when its vertices are still exactly what the
   constructor made (moved, at most): anything the game has reshaped
   by hand is left alone.
   ============================================================ */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ramp } from './gfx.js';
import { TIER, FULL } from './tier.js';
import { fuseSome } from './fuse.js';
import { thin, thinSome } from './thin.js';
import { REAL, foliageReady, leafMaterial, leafPuff, firCone, frondCard, groundTex } from './foliage.js';
import { mulberry32 } from './util.js';
import { shingled, shingledSlab, bole, crystals, masonry } from './shapes.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let installed = false;

/* ---------------- real surfaces ----------------
   Photographed materials (Poly Haven, CC0 — see rpg/assets/README.md), one per kind of painted surface: colour and
   relief. They load in the background; until one arrives its surface is plain. To change one, replace its two
   files in rpg/assets/tex (<name>_a.jpg colour, <name>_n.jpg normal map, OpenGL style) and its entry in means.json. */
const flat = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const surf = (name, s) => ({ name, s, a: { value: flat(128, 128, 128) }, n: { value: flat(128, 128, 255) }, m: { value: new THREE.Vector3(0.216, 0.216, 0.216) } });
/* by paint kind (gfx.js PAINT_KINDS); s = metres one tile covers */
const SURF = { 11: surf('wood', 1.7), 10: surf('rock', 2.2), 1: surf('stone', 2.6), 2: surf('plaster', 3.2), 3: surf('wood', 1.7), 4: surf('shingle', 1.6), 5: surf('cobble', 2.4), 6: surf('land', 3.4), 8: surf('brick', 2.2), 9: surf('bark', 1), rock: surf('rock', 3), dirt: surf('dirt', 3.1) };
if (FULL) { SURF[6].s = 2.6; SURF[9].s = 1.15; SURF[3].s = SURF[11].s = 2.2; SURF[2].s = 3.6; SURF[10].s = 2.6; }
/* real shapes: boulders scanned from the ground (Poly Haven, CC0), cut down to a few hundred faces each. Every
   plain rock in the game (a dodecahedron) takes one of them, and the rock surface with it. */
const ROCKS = [];
let readyDone; export const ready = Promise.all([new Promise(r => { readyDone = r; }), foliageReady]);   // resolves once the shapes are in (or can't be had)
function loadShapes() {
  if (typeof document === 'undefined') { readyDone(); return; }
  const done = setTimeout(readyDone, 6000);
  new GLTFLoader().load(new URL('../assets/shapes/rocks.glb', import.meta.url).href, g => {
    g.scene.traverse(o => { if (o.isMesh) { const q = o.geometry.clone(); q.computeVertexNormals(); q.computeBoundingSphere(); ROCKS.push(q); } });
    clearTimeout(done); readyDone();
  }, undefined, () => { clearTimeout(done); readyDone(); });
}
let rockN = 0;
function realRock(geo) {
  if (done.has(geo)) return done.get(geo);
  let out = geo;
  if (ROCKS.length && geo.parameters && (geo.parameters.detail || 0) === 0 && untouchedOffset(geo)) {
    const off = untouchedOffset(geo), r = geo.parameters.radius || 1;
    out = ROCKS[rockN++ % ROCKS.length].clone().scale(r * 1.12, r * 1.12, r * 1.12).translate(off[0], off[1], off[2]);
  }
  done.set(geo, out);
  return out;
}
function loadSurfaces() {
  loadShapes();
  if (typeof document === 'undefined') return;
  const base = new URL(FULL ? '../assets/texf/' : '../assets/tex/', import.meta.url).href, ext = FULL ? 'webp' : 'jpg', L = new THREE.TextureLoader();
  const set = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = TIER.maps; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
  fetch(base + 'means.json').then(r => r.json()).then(means => {
    for (const S of Object.values(SURF)) {
      const mean = means[S.name]; if (!mean) continue;
      L.load(base + S.name + '_a.' + ext, t => { S.a.value = set(t, true); const c = new THREE.Color().setRGB(mean[0], mean[1], mean[2], THREE.SRGBColorSpace); S.m.value.set(c.r, c.g, c.b); });
      L.load(base + S.name + '_n.' + ext, t => { S.n.value = set(t, false); });
    }
  }).catch(() => { /* no pictures: the surfaces stay plain */ });
}

/* ---------------- painted light ramp ---------------- */
/* the old 4 bands ran 70 → 255; this keeps those ends but eases between them like paint */
function paintRamp() {
  const W = 256, out = new Uint8Array(W);
  for (let i = 0; i < W; i++) {
    const x = (i + 0.5) / W, t = Math.min(1, Math.max(0, (x - 0.22) / 0.62)), e = t * t * (3 - 2 * t);
    out[i] = REAL.on ? Math.round(255 * Math.max(0, x * 2 - 1)) : Math.round(70 + 185 * Math.pow(e, 0.85));   // realistic: plain daylight, dark where it's turned away
  }
  const R = ramp();
  R.image = { data: out, width: W, height: 1 };
  R.minFilter = R.magFilter = THREE.LinearFilter;
  R.needsUpdate = true;
}

/* ---------------- brushwork ---------------- */
/* one tileable greyscale texture: R loose oil strokes laid in two directions, G broad mottling */
function brushTexture() {
  const N = 256, rng = mulberry32(1997);
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 700; i++) {
    const x = rng() * N, y = rng() * N, len = 10 + rng() * 44, w = 3 + rng() * 10;
    const a = (rng() < 0.6 ? -0.5 : 0.9) + (rng() - 0.5) * 0.7, l = Math.round(80 + rng() * 100), al = 0.12 + rng() * 0.25;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      g.save(); g.translate(x + ox, y + oy); g.rotate(a);
      g.globalAlpha = al; g.fillStyle = `rgb(${l},${l},${l})`;
      g.beginPath(); g.ellipse(0, 0, len / 2, w / 2, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
  const R = g.getImageData(0, 0, N, N).data, data = new Uint8Array(N * N * 4);
  // G: soft, large blotches (sum of a few periodic waves, so it tiles)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * Math.PI * 2, v = y / N * Math.PI * 2, k = (y * N + x) * 4;
    const m = Math.sin(u * 2 + Math.sin(v * 3) * 1.3) * 0.35 + Math.sin(v * 2 + Math.sin(u * 3) * 1.1) * 0.35 + Math.sin((u + v) * 3) * 0.15;
    data[k] = R[k]; data[k + 1] = 128 + m * 120; data[k + 2] = 128; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const BRUSH = { value: null };

/* ---------------- shading ---------------- */
/* things that hang (vines, strands, threads, the pods on their tips) swing in the wind like pendulums from where they
   hang: aHang = (the height they hang from, their own phase, their own pace). Each point moves by how far below that
   height it is, so a strand stays a strand and whatever hangs off its tip goes with it. A long rope swings through a
   smaller angle than a short one. aHang.x far below everything (the default) and it doesn't move at all. */
const HANG = `
  #ifdef FL_HANG
  {
    vec4 flHw = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      flHw = instanceMatrix * flHw;
    #endif
    flHw = modelMatrix * flHw;
    float flD = max(0.0, aHang.x - flHw.y), flPh = uFlT * aHang.z + aHang.y;
    float flA = 0.06 / (1.0 + flD / 25.0);
    vec3 flOff = vec3(sin(flPh) + 0.3 * sin(flPh * 2.3 + 1.1), 0.0, 0.7 * sin(flPh * 0.83 + 0.7)) * flA * flD;
    #ifdef USE_INSTANCING
      flOff = inverse(mat3(instanceMatrix)) * flOff;
    #endif
    transformed += flOff;
  }
  #endif`;
const VERT = `#include <begin_vertex>
  vFlP = position; vFlN = normal; vFlTone = aTone;`;
const VERT_REST = `
  #ifdef USE_INSTANCING
    vFlP += instanceMatrix[3].xyz * 0.37;
  #endif
  #if defined(FL_LEAF) || defined(FL_CARD)
  {
    // the wind in the leaves: each crown sways on its own beat, the top more than the underside
    vec3 flIp = vec3(0.0);
    #ifdef USE_INSTANCING
      flIp = instanceMatrix[3].xyz;
    #endif
    float flPh = uFlT * 1.1 + flIp.x * 0.07 + flIp.z * 0.05, flK = clamp(position.y * 0.5 + 0.6, 0.0, 1.2);
    transformed.x += (sin(flPh) * 0.035 + sin(flPh * 2.7 + 1.3) * 0.012) * flK;
    transformed.z += (sin(flPh * 0.8 + 2.0) * 0.025) * flK;
  }
  #endif
  #ifdef FL_PAINT
    vec4 flw = vec4(transformed, 1.0); vec3 flwn = objectNormal;
    #ifdef USE_INSTANCING
      flw = instanceMatrix * flw; flwn = mat3(instanceMatrix) * flwn;
    #endif
    vFlW = (modelMatrix * flw).xyz; vFlWN = normalize(mat3(modelMatrix) * flwn);
  #endif`;
/* a trunk with a real tree standing in its place (Kit.ghost, terrain.js) is still solid, but not drawn */
const GHOST = `
  #ifdef USE_INSTANCING_COLOR
    if (instanceColor.r < 0.0) transformed = vec3(0.0);
  #endif`;
const VERT_ALL = VERT + HANG + VERT_REST + GHOST;
const VERT_PARS = `attribute float aTone; varying float vFlTone; varying vec3 vFlP; varying vec3 vFlN; uniform float uFlT;
#ifdef FL_HANG
  attribute vec3 aHang;
#endif
#ifdef FL_PAINT
  varying vec3 vFlW; varying vec3 vFlWN;
#endif
`;
const FRAG_PARS = `varying float vFlTone; float flAo = 1.0;
${FULL ? '#define FL_FULL' : ''}
varying vec3 vFlP; varying vec3 vFlN; uniform sampler2D uBrush;
vec3 flBump = vec3(0.0);   // how the surface's own relief tips the light (world space), from its normal map
#ifdef FL_PAINT
uniform sampler2D uPaintA; uniform sampler2D uPaintN; uniform vec3 uPaintM; uniform float uPaintS;
uniform sampler2D uPaintA2; uniform sampler2D uPaintN2; uniform vec3 uPaintM2;
uniform sampler2D uPaintA3; uniform sampler2D uPaintN3; uniform vec3 uPaintM3;
/* a photographed surface laid on from three sides (no UVs needed), as colour and as relief */
vec3 flTriA(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }
vec3 flTriN(sampler2D t, vec3 p, vec3 w) {
  vec3 a = texture2D(t, p.zy).xyz * 2.0 - 1.0, b = texture2D(t, p.xz).xyz * 2.0 - 1.0, c = texture2D(t, p.xy).xyz * 2.0 - 1.0;
  #ifdef FL_FULL
    flAo = (a.z * w.x + b.z * w.y + c.z * w.z) * 0.5 + 0.5;
  #endif
  return vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z;
}
#endif
#ifdef FL_LEAF
float flH3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float flN3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(flH3(i), flH3(i + vec3(1, 0, 0)), f.x), mix(flH3(i + vec3(0, 1, 0)), flH3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(flH3(i + vec3(0, 0, 1)), flH3(i + vec3(1, 0, 1)), f.x), mix(flH3(i + vec3(0, 1, 1)), flH3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
/* sprays of leaves: 0 in the gaps between them .. 1 on a leaf's lit middle */
float flLeaves(vec3 p) { float a = flN3(p * 8.5), b = flN3(p * 19.0 + 3.7); return a * 0.55 + b * 0.45; }
#endif
vec4 flTri(vec3 p, vec3 w) { return texture2D(uBrush, p.zy) * w.x + texture2D(uBrush, p.xz) * w.y + texture2D(uBrush, p.xy) * w.z; }
#ifdef FL_PAINT
varying vec3 vFlW; varying vec3 vFlWN;
float flH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float flN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(flH(i), flH(i + vec2(1, 0)), f.x), mix(flH(i + vec2(0, 1)), flH(i + vec2(1, 1)), f.x), f.y); }
#if defined(FL_FULL) && FL_PAINT == 6
/* the same photograph, but slid about from patch to patch (each patch eased into the next), so no eye finds the repeat */
vec3 flGx, flGy;   // how fast the ground runs by under each pixel (taken once, outside any branch)
vec3 flVar(sampler2D t, vec2 u, vec2 dx, vec2 dy) {
  float k = flN(u * 0.31 + 4.3) * 9.0, i = floor(k), f = smoothstep(0.35, 0.65, k - i);
  vec3 c = f < 0.99 ? textureGrad(t, u + sin(vec2(3.1, 7.3) * i) * 3.7, dx, dy).rgb : vec3(0.0);
  return f > 0.01 ? mix(c, textureGrad(t, u + sin(vec2(3.1, 7.3) * (i + 1.0)) * 3.7, dx, dy).rgb, f) : c;
}
/* rock at one size (k: turns of the picture to a metre): its colour, and its relief added on. Only the sides the face looks toward are read */
vec3 flRockAt(float k, float off, vec3 w, float rel, inout vec3 bump, inout float ao) {
  vec3 p = vFlW * k + off, gx = flGx * k, gy = flGy * k, c = vec3(0.0), n; float z = 0.0;
  if (w.x > 0.03) { c += flVar(uPaintA2, p.zy, gx.zy, gy.zy) * w.x; n = flVar(uPaintN2, p.zy, gx.zy, gy.zy) * 2.0 - 1.0; bump += vec3(0.0, n.y, n.x) * w.x * rel; z += n.z * w.x; }
  if (w.y > 0.03) { c += flVar(uPaintA2, p.xz, gx.xz, gy.xz) * w.y; n = flVar(uPaintN2, p.xz, gx.xz, gy.xz) * 2.0 - 1.0; bump += vec3(n.x, 0.0, n.y) * w.y * rel; z += n.z * w.y; }
  if (w.z > 0.03) { c += flVar(uPaintA2, p.xy, gx.xy, gy.xy) * w.z; n = flVar(uPaintN2, p.xy, gx.xy, gy.xy) * 2.0 - 1.0; bump += vec3(n.x, n.y, 0.0) * w.z * rel; z += n.z * w.z; }
  ao *= mix(1.0, z * 0.5 + 0.5, min(1.0, rel) * 0.7); return c / uPaintM2;
}
#endif
float flF(vec2 p) { return flN(p) * 0.6 + flN(p * 2.3 + 7.1) * 0.3 + flN(p * 5.1 + 3.3) * 0.1; }
/* courses of dressed stone: per-stone tone, dark mortar, a lit top edge and a shadowed foot */
float flStone(vec2 uv, vec2 sz) {
  vec2 q = uv / sz; float row = floor(q.y); q.x += mod(row, 2.0) * 0.5 + flH(vec2(row, 3.0)) * 0.3;
  vec2 id = floor(q), f = fract(q);
  f += (vec2(flN(uv * 3.0), flN(uv * 3.0 + 5.0)) - 0.5) * 0.08;                  // hand-drawn, wobbly joints
  float tone = 0.86 + 0.24 * flH(id);
  float ex = min(f.x, 1.0 - f.x) * sz.x, ey = min(f.y, 1.0 - f.y) * sz.y, e = min(ex, ey);
  float mortar = smoothstep(0.018, 0.045, e);
  float bevel = 1.0 + 0.12 * smoothstep(0.85, 1.0, f.y) - 0.14 * smoothstep(0.2, 0.0, f.y);
  return mix(0.62, tone * bevel * (0.94 + 0.12 * flF(uv * 4.0)), mortar);
}
/* small fired bricks in running bond: crisp courses, deep mortar, each brick its own shade */
float flBrick(vec2 uv) {
  vec2 sz = vec2(0.46, 0.2); vec2 q = uv / sz; float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
  vec2 id = floor(q), f = fract(q);
  float ex = min(f.x, 1.0 - f.x) * sz.x, ey = min(f.y, 1.0 - f.y) * sz.y, e = min(ex, ey);
  float mortar = smoothstep(0.012, 0.026, e);
  float tone = 0.8 + 0.3 * flH(id) + 0.08 * flN(uv * 6.0);
  float lit = 1.0 + 0.1 * smoothstep(0.75, 1.0, f.y) - 0.12 * smoothstep(0.25, 0.0, f.y);
  float chip = 1.0 - 0.18 * smoothstep(0.7, 0.9, flN(uv * 3.1 + id));
  return mix(0.58, tone * lit * chip, mortar);
}
float flPlaster(vec2 uv, float y) {
  float b = 0.93 + 0.14 * flF(uv * 0.7);
  float bare = smoothstep(0.66, 0.72, flF(uv * 0.35 + 11.0));                   // plaster fallen away, stone showing
  float st = flStone(uv, vec2(0.55, 0.26));
  float crack = 1.0 - 0.3 * smoothstep(0.012, 0.0, abs(flN(uv * vec2(1.4, 0.6) + 2.0) - 0.5)) * step(0.55, flN(uv * 0.5));
  return mix(b, st * 0.92, bare) * crack;
}
float flWood(vec2 uv) {
  float w = 0.28, k = floor(uv.x / w), f = fract(uv.x / w);
  float gap = smoothstep(0.0, 0.05, f) * smoothstep(1.0, 0.95, f);
  float grain = 0.93 + 0.1 * sin(uv.y * 9.0 + flN(vec2(k * 7.0, uv.y * 0.6)) * 9.0 + f * 3.0);
  float knot = 1.0 - 0.25 * smoothstep(0.06, 0.0, length((fract(uv / vec2(w, 1.3)) - vec2(0.5, flH(vec2(k, 1.0)))) * vec2(w, 1.3)));
  return mix(0.55, (0.86 + 0.24 * flH(vec2(k, 9.0))) * grain * knot, gap);
}
float flShingle(vec2 uv) {
  vec2 sz = vec2(0.42, 0.3); vec2 q = uv / sz; float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
  vec2 id = floor(q), f = fract(q);
  float edge = length(vec2(f.x - 0.5, (f.y) * 0.8));                              // the rounded lower lip of each tile
  float shade = 0.8 + 0.28 * smoothstep(0.0, 0.7, f.y);
  float lip = smoothstep(0.5, 0.46, edge) * 0.0 + smoothstep(0.08, 0.0, f.y) * 0.3;
  return (0.85 + 0.25 * flH(id)) * shade * (1.0 - lip);
}
float flCobble(vec2 uv) {
  vec2 q = uv / 0.38, i = floor(q), f = fract(q); float d1 = 9.0, d2 = 9.0, idv = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), c = o + vec2(flH(i + o), flH(i + o + 4.7)) * 0.8 + 0.1;
    float d = length(c - f); if (d < d1) { d2 = d1; d1 = d; idv = flH(i + o + 2.1); } else if (d < d2) d2 = d;
  }
  float gap = smoothstep(0.03, 0.12, d2 - d1);
  return mix(0.55, (0.82 + 0.3 * idv) * (1.08 - 0.25 * d1), gap);
}
/* painted land: broad sunlit and shaded patches and grass laid in with directional strokes; the steep
   faces keep their plain rock (no banding: the cliffs stay the way they always were) */
float flLand(vec3 W, vec3 N) {
  float patches = 0.84 + 0.3 * flF(W.xz * 0.035);
  float strokes = 0.92 + 0.16 * flN(vec2(W.x * 0.7 + W.z * 0.35, W.z * 2.6 - W.x * 0.9));
  float dapple = 0.95 + 0.1 * flN(W.xz * 1.9 + 3.0);
  float cliff = smoothstep(0.32, 0.62, 1.0 - clamp(N.y, 0.0, 1.0));
  return patches * dapple * mix(strokes, 1.0, cliff);
}
/* bark: deep furrows running up the trunk, plated ridges between them, each plate its own shade, cracked across */
float flBark(vec2 uv, float s) {
  vec2 q = uv / s;
  float wob = flN(vec2(q.x * 0.6, q.y * 0.22)) * 2.4 + flN(q * vec2(1.7, 0.5) + 9.0) * 0.8;
  float col = q.x * 0.55 + wob * 0.35, id = floor(col);
  float r = abs(fract(col) - 0.5) * 2.0;                                    // 0 on the ridge .. 1 down in the furrow
  float row = q.y * 0.3 + flH(vec2(id, 1.0)) * 7.0, rid = floor(row);
  float crack = smoothstep(0.0, 0.1, abs(fract(row) - 0.5) * 2.0 - 0.86 + 0.5 * r);
  float plate = 0.84 + 0.3 * flH(vec2(id, rid));
  float fine = 0.93 + 0.14 * flN(q * vec2(9.0, 1.6));
  float body = plate * fine * (1.06 - 0.2 * r * r);
  return mix(body * 1.08, 0.4, max(smoothstep(0.38, 0.86, r), crack * 0.55));
}
#endif
`;
const FRAG_ALBEDO = `#include <color_fragment>
  #ifdef FL_LEAF
  float flLf = flLeaves(vFlP);
  {
    // foliage: not a smooth lump but sprays of leaf — the edge of the crown breaks up into them, the hollows
    // between sprays go deep green, the tops of the sprays catch the light, and the underside of the crown is dark
    float flNdv = abs(normalize(vNormal).z);
    float flEdge = smoothstep(0.52, 0.08, flNdv);
    if (flLf < flEdge * 0.74) discard;
    float flUp = clamp(normalize(vFlN).y * 0.5 + 0.5, 0.0, 1.0);
    diffuseColor.rgb *= mix(0.8, 1.14, smoothstep(0.3, 0.7, flLf)) * mix(0.8, 1.06, flUp);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.08, 0.72), smoothstep(0.62, 0.85, flLf) * flUp);   // young leaf, yellower, where the sun gets in
  }
  #endif
  #ifdef FL_PAINT
  #if FL_PAINT != 7
  {
    #ifdef FL_IN
      #define FL_PLAO 0.12
    #else
      #define FL_PLAO 0.6
    #endif
    // a real surface: its photographed colour (as light and shade and tint on the thing's own colour, so every
    // region keeps its palette) and its relief, laid on in world space from whichever sides the face looks along
    vec3 flAn = abs(normalize(vFlWN)), flW = pow(flAn, vec3(6.0)); flW /= (flW.x + flW.y + flW.z);
    float flS = uPaintS;
    #if FL_PAINT == 9
      #ifdef FL_PSCALE
        flS = ${FULL ? 'clamp(FL_PSCALE * 3.0, 0.9, 2.6)' : 'max(0.9, FL_PSCALE * 5.0)'};
      #endif
    #endif
    vec3 flP = vFlW / flS;
    #if FL_PAINT == 11
      // a kit of many things in one: each piece takes the surface its own colour says it is — warm browns are timber,
      // pale ones plaster, the greys stone
      vec3 flC = diffuseColor.rgb; float flMx = max(flC.r, max(flC.g, flC.b)), flMn = min(flC.r, min(flC.g, flC.b)), flSat = (flMx - flMn) / max(flMx, 1e-3);
      float flLum = dot(flC, vec3(0.3, 0.59, 0.11));
      #ifdef FL_RUIN
        // the ruins' kit: tan and grey are its stone; only deep browns are timber, and the greens are moss, grown on in patches
        float wPlas = step(flC.r * 1.02, flC.g), wWood = (1.0 - wPlas) * step(0.7, flSat) * (1.0 - step(0.25, flLum)), wStone = 1.0 - wWood - wPlas;
        { float flUp = smoothstep(0.55, 0.9, normalize(vFlWN).y), flM = smoothstep(0.42, 0.6, flF(vFlW.xz * 1.1 + vFlW.y * 0.3));
          vec3 flMoss = vec3(0.13, 0.17, 0.045) * (0.7 + 0.6 * flN(vFlW.xz * 14.0)), flBareS = vec3(0.34, 0.27, 0.17);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(flBareS, flMoss, flM), wPlas); diffuseColor.rgb = mix(diffuseColor.rgb, flMoss, wStone * flUp * smoothstep(0.5, 0.68, flF(vFlW.xz * 0.8 + 9.0)) * 0.7); }
      #else
      float wWood = step(0.18, flSat) * step(flC.b, flC.r) * (1.0 - step(0.62, flLum)), wPlas = (1.0 - wWood) * step(0.42, flLum), wStone = 1.0 - wWood - wPlas;
      #endif
      vec3 flDet = (flTriA(uPaintA, flP, flW) / uPaintM) * wWood + (flTriA(uPaintA2, vFlW / 3.2, flW) / uPaintM2) * wPlas + (flTriA(uPaintA3, vFlW / 2.6, flW) / uPaintM3) * wStone;
      // (each with its own crevices: the shade in the hollows comes back in flAo from whichever was read last)
      vec3 flRel = flTriN(uPaintN, flP, flW) * wWood; float flA11 = flAo * wWood;
      flRel += flTriN(uPaintN2, vFlW / 3.2, flW) * wPlas; flA11 += mix(1.0, flAo, FL_PLAO) * wPlas;
      flRel += flTriN(uPaintN3, vFlW / 2.6, flW) * wStone; flAo = flA11 + flAo * wStone;
    #else
    vec3 flDet = flTriA(uPaintA, flP, flW) / uPaintM;
    vec3 flRel = flTriN(uPaintN, flP, flW);
    #endif
    #if FL_PAINT == 6
    {
      // the land: the same ground again much larger, so it never repeats to the eye; bare rock on the steep faces
      vec3 flFar = flTriA(uPaintA, flP * 0.17 + 0.37, flW) / uPaintM;
      float flNearK = 1.0 - smoothstep(10.0, 70.0, length(vViewPosition));
      #ifdef FL_FULL
        // where the land's own colour is brown and not green it is bare earth, and at the edges the one gives way to the other in patches
        float flBare = smoothstep(-0.03, 0.05, diffuseColor.r * 0.93 - diffuseColor.g + (flF(vFlW.xz * 0.6) - 0.5) * 0.12) ;
        float flGA = flAo; vec3 flDP = vFlW / 3.1;
        flDet = mix(flDet, flTriA(uPaintA3, flDP, flW) / uPaintM3, flBare); flRel = mix(flRel, flTriN(uPaintN3, flDP, flW), flBare); flAo = mix(flGA, flAo, flBare);
        flFar = mix(flFar, flTriA(uPaintA3, flDP * 0.17 + 0.37, flW) / uPaintM3, flBare); flGA = flAo;
      #endif
      flDet = mix(flFar, flDet * (0.6 + 0.4 * flFar), flNearK); flRel *= flNearK;
      float flCliff = smoothstep(0.3, 0.6, 1.0 - clamp(normalize(vFlWN).y, 0.0, 1.0));
      vec3 flRP = vFlW / (flS * 2.4);
      // rock on the steep faces: close to, the rock picture; far off, the same rock drawn eight times larger, with
      // strata running along the face, so a cliff a kilometre away still reads as rock and not a smooth wall
      #ifdef FL_FULL
        // three sizes of it: boulders close to, slabs across the middle distance, whole buttresses beyond
        vec3 flRock = vec3(1.0), flRk = vec3(0.0); float flRa = 1.0; flGx = dFdx(vFlW); flGy = dFdy(vFlW);
        if (flCliff > 0.01) {
          float flMidK = 1.0 - smoothstep(60.0, 320.0, length(vViewPosition)), flK = 1.0 / (flS * 2.4);
          vec3 flBig = flRockAt(flK * 0.045, 0.4, flW, 0.9, flRk, flRa), flSlab = flRockAt(flK * 0.19, 0.21, flW, 0.35 + 0.55 * flMidK, flRk, flRa);
          flRock = mix(flBig, flSlab, 0.35 + 0.4 * flMidK);
          if (flNearK > 0.01) flRock = mix(flRock, flRockAt(flK, 0.0, flW, flNearK, flRk, flRa) * mix(vec3(1.0), flSlab, 0.5), flNearK);
          flRock *= mix(vec3(1.0), flBig, 0.45);
        }
      #else
        vec3 flRock = mix(flTriA(uPaintA2, flRP * 0.125 + 0.21, flW) / uPaintM2, flTriA(uPaintA2, flRP, flW) / uPaintM2, flNearK);
      #endif
      flRock *= 0.82 + 0.3 * flN(vec2(vFlW.y * 0.09 + flN(vFlW.xz * 0.004) * 6.0, (vFlW.x + vFlW.z) * 0.006));
      flDet = mix(flDet, flRock, flCliff);
      #ifdef FL_FULL
        flRel = mix(flRel, flRk * 1.4, flCliff); flAo = flRa;
      #else
        flRel = mix(flRel, flTriN(uPaintN2, flRP, flW) * 1.4, flCliff);
      #endif
      #ifdef FL_FULL
        flAo = mix(mix(1.0, flGA, flNearK), flAo, flCliff);
      #endif
      flDet *= 0.88 + 0.24 * flF(vFlW.xz * 0.035);                          // broad sunlit and dull patches
    }
    #endif
    #if FL_PAINT == 2
      flDet = mix(vec3(1.0), flDet, 0.45);   // limewash: the plaster's stains and patches only faintly through it
    #elif FL_PAINT == 11
      #ifdef FL_IN
        flDet = mix(flDet, mix(vec3(1.0), flDet, 0.13), wPlas); flRel *= 1.0 - 0.88 * wPlas;
      #else
        flDet = mix(flDet, mix(vec3(1.0), flDet, 0.45), wPlas); flRel *= 1.0 - 0.6 * wPlas;
      #endif
    #endif
    #if FL_PAINT == 6 && ${REAL.on ? '1' : '0'}
      { float flG = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 6.0, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * vec3(1.06, 1.08, 0.52), flG * 0.55);
        ${FULL ? 'float flFarG = smoothstep(8.0, 80.0, length(vViewPosition)) * flG; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.65, 0.58) * (0.62 + 0.76 * flF(vFlW.xz * 0.11 + flN(vFlW.xz * 0.03) * 2.0)), flFarG);' : ''} }   // turf is olive, not billiard cloth
    #endif
    #if FL_PAINT == 9 || FL_PAINT == 3
      diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * vec3(1.14, 1.0, 0.82), ${REAL.on ? '0.5' : '0.0'});   // bark and timber are browner and greyer than paint
    #endif
    // mostly light and shade, a little of the picture's own tint: a ratio taken channel by channel runs wild where the
    // photograph has almost none of a colour (a grey leaf on a green lawn turns the ground white)
    #ifdef FL_FULL
      #if FL_PAINT != 6 && FL_PAINT != 11
        { vec3 flWide = flTriA(uPaintA, flP * 0.21 + 0.63, flW) / uPaintM; flDet *= mix(1.0, dot(flWide, vec3(0.3, 0.59, 0.11)), 0.45); }   // the same picture much larger over it, so it never repeats to the eye
      #endif
      flDet = mix(vec3(dot(flDet, vec3(0.3, 0.59, 0.11))), flDet, 0.6) * mix(1.0, flAo, 0.85);
    #else
      flDet = mix(vec3(dot(flDet, vec3(0.3, 0.59, 0.11))), flDet, 0.3);
    #endif
    #if FL_PAINT == 4
      if (vFlTone > 0.0) { flDet = mix(vec3(1.0), flDet, 0.4) * vFlTone; flRel *= 0.5; }   // real shingles, each its own shade
    #endif
    diffuseColor.rgb *= mix(vec3(1.0), clamp(flDet, 0.0, 1.8), 0.92);
    flBump = flRel * ${FULL ? '1.25' : '0.9'};
  }
  #else
  {
    vec3 an = abs(vFlWN);
    vec2 uv = an.y > 0.7 ? vFlW.xz : (an.x > an.z ? vFlW.zy : vFlW.xy);
    float pm = 1.0;
    #if FL_PAINT == 1
      pm = an.y > 0.7 ? flStone(uv, vec2(0.7, 0.55)) : flStone(uv, vec2(0.85, 0.4));
    #elif FL_PAINT == 2
      pm = flPlaster(uv, vFlW.y);
    #elif FL_PAINT == 3
      pm = flWood(an.y > 0.7 ? uv.yx : uv);
    #elif FL_PAINT == 4
      pm = flShingle(uv);
    #elif FL_PAINT == 5
      pm = flCobble(uv);
    #elif FL_PAINT == 6
      pm = flLand(vFlW, normalize(vFlWN));
      {
        // close to, the ground has grain: tufts and bare flecks, fading out with distance so far country stays broad
        float flNear = 1.0 - smoothstep(6.0, 42.0, length(vViewPosition));
        float flTuft = flN(vFlW.xz * 5.3) * 0.6 + flN(vFlW.xz * 13.0 + 4.0) * 0.4;
        pm *= mix(1.0, 0.86 + 0.26 * flTuft, flNear * (1.0 - smoothstep(0.32, 0.62, 1.0 - clamp(vFlWN.y, 0.0, 1.0))));
      }
    #elif FL_PAINT == 8
      pm = an.y > 0.7 ? flStone(uv, vec2(0.6, 0.6)) : flBrick(uv);
    #elif FL_PAINT == 9
      {
        #ifndef FL_PSCALE
          #define FL_PSCALE 1.0
        #endif
        float bw = an.x / max(an.x + an.z, 1e-3);
        pm = mix(flBark(vFlW.xy, FL_PSCALE), flBark(vFlW.zy, FL_PSCALE), smoothstep(0.3, 0.7, bw));
        pm = mix(pm, 0.9 + 0.16 * flF(vFlW.xz * (0.8 / FL_PSCALE)), smoothstep(0.75, 0.95, an.y));
      }
    #elif FL_PAINT == 7
      // cloth: soft folds hanging from the shoulders and belt, painted in light and shade
      float ang = atan(vFlP.z, vFlP.x);
      float fold = sin(ang * 7.0 + flN(vFlP.xy * 9.0) * 3.0 + vFlP.y * 3.0) + 0.5 * sin(ang * 13.0 - vFlP.y * 5.0);
      pm = (0.86 + 0.16 * smoothstep(-0.9, 1.1, fold)) * (0.95 + 0.08 * flN(vFlP.xy * 20.0));
    #endif
    diffuseColor.rgb *= pm;
  }
  #endif
  #endif`;
const FRAG_LIGHT = `
  #ifdef FL_LEAF
  #if NUM_DIR_LIGHTS > 0
  {
    // the sun coming through the leaves when you look toward it
    float flBack = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 3.0);
    outgoingLight += diffuseColor.rgb * directionalLights[0].color * flBack * 0.35 * smoothstep(0.35, 0.8, flLf);
  }
  #endif
  #endif
  {
    // a soft highlight where the sun glances off, stronger at a grazing angle, and a little of the sky on every edge
    vec3 flVd = normalize(vViewPosition);
    float flNdv = max(dot(normal, flVd), 0.0);
    #if NUM_DIR_LIGHTS > 0
      vec3 flHv = normalize(directionalLights[0].direction + flVd);
      float flNdl = max(dot(normal, directionalLights[0].direction), 0.0);
      float flFr = 0.05 + 0.95 * pow(1.0 - max(dot(flHv, flVd), 0.0), 5.0);
      #ifdef FL_CEL
        outgoingLight += directionalLights[0].color * pow(max(dot(normal, flHv), 0.0), 26.0) * flNdl * (0.1 + flFr) * 0.22;
      #else
        outgoingLight += directionalLights[0].color * pow(max(dot(normal, flHv), 0.0), 18.0) * flNdl * (0.06 + flFr) * 0.16;
      #endif
    #endif
    outgoingLight += diffuseColor.rgb * pow(1.0 - flNdv, 3.0) * ${REAL.on ? '0.04' : '0.14'};
  }
  #ifdef FL_METAL
  {
    // metal: what it shows is mostly the world round it: sky overhead, the bright line of the horizon, dark ground beneath
    vec3 mD = (vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz, mN = inverseTransformDirection(normal, viewMatrix), mR = reflect(-mD, mN);
    vec3 mL = ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      mL += hemisphereLights[0].skyColor * 0.6;
    #endif
    #if NUM_DIR_LIGHTS > 0
      vec3 mS = inverseTransformDirection(directionalLights[0].direction, viewMatrix); mL += directionalLights[0].color * 0.22;
    #endif
    vec3 mE = mix(vec3(0.16, 0.14, 0.12), vec3(0.42, 0.52, 0.7), smoothstep(-0.05, 0.1, mR.y)) + vec3(1.0, 0.95, 0.85) * exp(-pow(abs(mR.y - 0.04) * 6.0, 1.3)) * 0.75;
    float mF = pow(1.0 - max(dot(mD, mN), 0.0), 4.0);
    vec3 mO = outgoingLight - totalEmissiveRadiance;
    #if FL_METAL == 2
      // stygian: the light in it runs in veins
      vec3 mP = vFlP * 26.0; float mV = abs(sin(mP.x * 1.1 + 2.2 * sin(mP.y * 0.7 + sin(mP.x * 0.5)))) * 0.6 + abs(sin(mP.y * 1.3 + 1.7 * sin(mP.x * 0.9 + 1.0))) * 0.6;
      vec3 mG = totalEmissiveRadiance * (0.12 + 7.0 * smoothstep(0.3, 0.02, mV) + 0.9 * smoothstep(0.75, 0.2, mV));
    #else
      vec3 mG = totalEmissiveRadiance;
    #endif
    outgoingLight = mO * 0.42 + (diffuseColor.rgb * 1.15 + mF * 0.4) * mE * mL * 0.42 + mG;
    #if NUM_DIR_LIGHTS > 0
      outgoingLight += directionalLights[0].color * (diffuseColor.rgb + 0.12) * (pow(max(dot(mR, mS), 0.0), 60.0) * 1.1 + pow(max(dot(mR, mS), 0.0), 9.0) * 0.12);
    #endif
  }
  #endif
  #ifdef FL_GEM
  {
    // glassy: light gathers along the edges and deep inside, and the faces flash as you pass
    vec3 gV = normalize(vViewPosition), gN = normal; float gF = pow(1.0 - max(dot(gN, gV), 0.0), 2.5), gI = pow(max(dot(refract(-gV, gN, 0.66), vec3(0.0, 0.7, -0.7)), 0.0), 4.0);
    outgoingLight = outgoingLight * (0.35 + 0.35 * gF) + totalEmissiveRadiance * (gF * 1.5 + gI * 1.2) + vec3(0.8, 0.78, 1.0) * (pow(max(dot(reflect(-gV, gN), normalize(vec3(0.35, 0.8, 0.45))), 0.0), 40.0) * 0.9 + gF * 0.12);
    #ifdef FL_GEMDEEP
      // looking into it: clouds, and old cracks that catch the light, lying at three depths behind the face
      vec3 gD = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, gP = cameraPosition + gD, gR = normalize(refract(normalize(gD), normalize(inverseTransformDirection(gN, viewMatrix)), 0.62)), gC = vec3(0.0); float gK = 1.0 - smoothstep(18.0, 45.0, vViewPosition.z);
      if (gK > 0.0) { for (int i = 0; i < 3; i++) {
        vec3 q = gP + gR * (0.05 + 0.16 * float(i)), w = q * (5.5 - float(i));
        float cl = sin(w.x * 1.3 + 2.0 * sin(w.y * 0.9)) * sin(w.y * 1.1 + 2.0 * sin(w.z * 1.2)) * sin(w.z * 1.4 + 1.7 * sin(w.x));
        float cr = abs(dot(q, normalize(vec3(0.8, 0.5 - float(i) * 0.6, 0.6))) * 2.3 + 0.035 * sin(w.y * 3.4) + 0.02 * sin(w.x * 7.0)); cr = smoothstep(0.975, 1.0, abs(fract(cr) - 0.5) * 2.0) * smoothstep(-0.1, 0.5, sin(w.x * 1.7 + w.z * 2.3 + float(i) * 2.0));
        gC += (smoothstep(0.05, 0.9, cl) * 0.55 + cr * 0.55) * (0.75 - 0.2 * float(i));
      }
      outgoingLight = outgoingLight * mix(1.0, 0.36, gK) + (totalEmissiveRadiance * 1.15 + vec3(0.05, 0.045, 0.07)) * gC * gK; }
    #endif
  }
  #endif
  #include <opaque_fragment>`;
/* toon materials without a ramp use three's built-in two-tone step: give them the painted falloff too */
/* characters and creatures (FL_CEL) are drawn like the film's hand-animated cast instead: one crisp
   shadow shape, no gradient — the bold, graphic shading of Atlantis and Treasure Planet */
const CEL_GRADIENT = REAL.on ? `#if 1
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) { return vec3( clamp( dot( normal, lightDirection ) * 0.9 + 0.1, 0.0, 1.0 ) ); }
#else
` : `#if 1
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
  float d = clamp( dot( normal, lightDirection ) * 0.88 + 0.12, 0.0, 1.0 );
  return vec3( d * d * ( 3.0 - 2.0 * d ) * 0.94 + 0.06 );
}
#else
`;
const HARD_STEP = 'return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );';
const SOFT_STEP = REAL.on ? 'return vec3( clamp( coord.x * 2.0 - 1.0, 0.0, 1.0 ) );' : 'float flT = smoothstep( 0.22, 0.84, coord.x ); return vec3( 0.55 + 0.45 * flT );';

/* ---------------- geometry ---------------- */
const TAU = Math.PI * 2;
const done = new WeakMap();          // original geometry → its smooth twin (or itself)
const cache = new Map();             // param key → shared smooth geometry

/* a box with a slim chamfered edge — the light catches it the way it does on cut stone and timber in
   a painted background, but the shape stays crisp (no rounding: walls and brickwork stay square).
   (The swell/lean terms are kept at zero; normals are analytic.) */
function organicBox(w, h, d, lean) {
  const size = [w, h, d], half = [w / 2, h / 2, d / 2], mn = Math.min(w, h, d);
  const r = Math.min(mn * 0.06, 0.07), k = mn < 0.5 || lean ? 1 : 2, m = 1, n = 2 * k + m;   // a slim chamfer that catches the light: masonry stays crisp
  const g = new THREE.BoxGeometry(w, h, d, n, n, n);
  if (r <= 1e-5) return g;
  const bulge = 0, taper = 0;
  const pos = g.attributes.position, nor = g.attributes.normal, p = [0, 0, 0], inner = [0, 0, 0], N = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
    for (let a = 0; a < 3; a++) {
      // the uniform grid → k slices round each edge, m across the flat of the face
      const idx = Math.round((p[a] + half[a]) / size[a] * n);
      p[a] = idx <= k ? -half[a] + r * (idx / k)
        : idx >= k + m ? half[a] - r + r * ((idx - k - m) / k)
        : -half[a] + r + (idx - k) / m * (size[a] - 2 * r);
      inner[a] = Math.min(Math.max(p[a], -half[a] + r), half[a] - r);
    }
    const dx = p[0] - inner[0], dy = p[1] - inner[1], dz = p[2] - inner[2], L = Math.hypot(dx, dy, dz) || 1;
    N[0] = dx / L; N[1] = dy / L; N[2] = dz / L;
    for (let a = 0; a < 3; a++) p[a] = inner[a] + N[a] * r;
    // the swell: strongest mid-face, fading to nothing (flat and level) by the rounded edge
    if (bulge) for (let a = 0; a < 3; a++) {
      const w2 = Math.abs(N[a]); if (w2 < 1e-3) continue;
      const b = (a + 1) % 3, c = (a + 2) % 3;
      const U = half[b] - r, V = half[c] - r;
      const u = U > 1e-4 ? inner[b] / U : 0, v = V > 1e-4 ? inner[c] / V : 0;
      const fu = (1 - u * u) ** 2, fv = (1 - v * v) ** 2, s = Math.sign(N[a]) * w2;
      p[a] += s * bulge * fu * fv;
      if (U > 1e-4) N[b] -= s * bulge * (-4 * u * (1 - u * u) / U) * fv;
      if (V > 1e-4) N[c] -= s * bulge * (-4 * v * (1 - v * v) / V) * fu;
    }
    if (taper) { const f = 1 - taper * (p[1] + half[1]) / h; p[0] *= f; p[2] *= f; N[1] += taper * 0.5 * (Math.abs(N[0]) + Math.abs(N[2])); }
    const nl = Math.hypot(N[0], N[1], N[2]) || 1;
    pos.setXYZ(i, p[0], p[1], p[2]); nor.setXYZ(i, N[0] / nl, N[1] / nl, N[2] / nl);
  }
  return g;
}

/* a roof or spire: the straight cone swept into a concave curve that flares out at the eaves.
   A 4-sided roof stays 4-sided (it still fits its square house), just curved. */
function sweptCone(q, sides = 28) {
  const radial = q.radialSegments <= 6 ? q.radialSegments : sides;
  const g = new THREE.ConeGeometry(q.radius, q.height, radial, 10, q.openEnded, q.thetaStart, q.thetaLength);
  const pos = g.attributes.position, H = q.height;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) + H / 2) / H));
    const e = Math.min(1, t / 0.14), flare = 1 + 0.12 * (1 - e * e * (3 - 2 * e));
    const f = t < 1 ? Math.pow(1 - t, 0.75) * flare : 1;   // radius (1-t)^1.75: a concave sweep up to the point
    pos.setX(i, pos.getX(i) * f); pos.setZ(i, pos.getZ(i) * f);
  }
  g.computeVertexNormals();
  return g;
}

/* what each kind becomes; null = leave it */
const RULES = {
  BoxGeometry: q => ['box', [q.width, q.height, q.depth], () => organicBox(q.width, q.height, q.depth)],
  SphereGeometry: q => q.widthSegments < 5 || (q.widthSegments >= 28 && q.heightSegments >= 18) ? null
    : [null, null, () => new THREE.SphereGeometry(q.radius, Math.max(q.widthSegments, 28), Math.max(q.heightSegments, 18), q.phiStart, q.phiLength, q.thetaStart, q.thetaLength)],
  CylinderGeometry: q => q.radialSegments < 7 || q.radialSegments >= 28 ? null
    : [null, null, () => new THREE.CylinderGeometry(q.radiusTop, q.radiusBottom, q.height, 28, q.heightSegments, q.openEnded, q.thetaStart, q.thetaLength)],
  ConeGeometry: q => q.radius >= 0.9 && q.height >= 0.9 && q.radialSegments >= 4 ? [null, null, () => sweptCone(q)]   // roofs, spires, pines
    : q.radialSegments < 7 || q.radialSegments >= 28 ? null
    : [null, null, () => new THREE.ConeGeometry(q.radius, q.height, 28, q.heightSegments, q.openEnded, q.thetaStart, q.thetaLength)],
  CapsuleGeometry: q => q.radialSegments < 6 || (q.radialSegments >= 20 && q.capSegments >= 6) ? null
    : [null, null, () => new THREE.CapsuleGeometry(q.radius, q.length, Math.max(q.capSegments, 6), Math.max(q.radialSegments, 20))],
  TorusGeometry: q => {
    const tub = q.tubularSegments < 8 ? q.tubularSegments : Math.max(q.tubularSegments, Math.round(44 * q.arc / TAU) + 6), rad = Math.max(q.radialSegments, 10);
    return tub === q.tubularSegments && rad === q.radialSegments ? null : [null, null, () => new THREE.TorusGeometry(q.radius, q.tube, rad, tub, q.arc)];
  },
  CircleGeometry: q => q.segments < 8 || q.segments >= 40 ? null
    : [null, null, () => new THREE.CircleGeometry(q.radius, 40, q.thetaStart, q.thetaLength)],
};
/* a lighter cut of each round shape, for the moments it is only a few pixels across on screen
   (detail.js swaps it in then, and back as it comes near: at that size the two are identical) */
const LOW = {
  SphereGeometry: q => new THREE.SphereGeometry(q.radius, 16, 10, q.phiStart, q.phiLength, q.thetaStart, q.thetaLength),
  CylinderGeometry: q => new THREE.CylinderGeometry(q.radiusTop, q.radiusBottom, q.height, 12, q.heightSegments, q.openEnded, q.thetaStart, q.thetaLength),
  ConeGeometry: q => new THREE.ConeGeometry(q.radius, q.height, 12, q.heightSegments, q.openEnded, q.thetaStart, q.thetaLength),
  CapsuleGeometry: q => new THREE.CapsuleGeometry(q.radius, q.length, 3, 12),
  TorusGeometry: q => new THREE.TorusGeometry(q.radius, q.tube, 6, Math.max(8, Math.round(24 * q.arc / TAU)), q.arc),
  Box: q => new THREE.BoxGeometry(q.width, q.height, q.depth),   // the chamfer is far under a pixel by then
  Swept: q => sweptCone(q, 12),
};
const lowCache = new Map();
export function lowTwin(geo) {
  if (geo.userData.lowMade) return geo.userData.lowMade();
  const L = geo.userData.low;
  if (!L) return null;
  let g = lowCache.get(L.key);
  if (!g) {
    g = LOW[L.type](L.q);
    if (L.off[0] || L.off[1] || L.off[2]) g.translate(L.off[0], L.off[1], L.off[2]);
    g.computeBoundingSphere();
    lowCache.set(L.key, g);
  }
  return g;
}

/* leafy puffs (crowns, bushes, clumps) become soft cumulus clusters of rounded lobes — the
   painted cauliflower foliage of a hand-drawn film. The light wraps round the whole cluster, not
   each lobe, so it reads as one soft mass. Very large instanced fields (thousands) keep their
   single shape and only get the soft light, to stay quick. */
const LOBES = [[0, 0.12, 0, 0.78], [0.5, -0.05, 0.22, 0.58], [-0.42, -0.02, 0.32, 0.56], [0.1, -0.08, -0.52, 0.6], [-0.3, 0.38, -0.2, 0.5], [0.34, 0.42, -0.06, 0.46], [-0.08, -0.32, 0.05, 0.6]];
function softPuff(radius, detail, cluster) {
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  if (!cluster) {
    const g = new THREE.IcosahedronGeometry(radius, detail), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  const lobes = cluster === 'lo' ? LOBES.slice(0, 4) : LOBES, unit = new THREE.IcosahedronGeometry(1, cluster === 'lo' ? 1 : 2);
  const up = unit.attributes.position, per = up.count;
  const P = new Float32Array(per * 3 * lobes.length), Nn = new Float32Array(per * 3 * lobes.length);
  lobes.forEach(([x, y, z, r], L) => {
    c.set(x, y, z);
    for (let i = 0; i < per; i++) {
      v.fromBufferAttribute(up, i);
      const px = (x + v.x * r) * radius, py = (y + v.y * r) * radius, pz = (z + v.z * r) * radius, o = (L * per + i) * 3;
      P[o] = px; P[o + 1] = py; P[o + 2] = pz;
      const w = new THREE.Vector3(px, py - 0.1 * radius, pz).normalize().multiplyScalar(0.6).addScaledVector(v, 0.4).normalize();
      Nn[o] = w.x; Nn[o + 1] = w.y; Nn[o + 2] = w.z;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  g.computeBoundingSphere();
  return g;
}
const gemLike = m => !m || Array.isArray(m) || (m.emissive && m.emissiveIntensity > 0.3 && m.emissive.getHex() !== 0) || m.transparent;

const CTORS = { DodecahedronGeometry: THREE.DodecahedronGeometry, IcosahedronGeometry: THREE.IcosahedronGeometry, BoxGeometry: THREE.BoxGeometry, SphereGeometry: THREE.SphereGeometry, CylinderGeometry: THREE.CylinderGeometry, ConeGeometry: THREE.ConeGeometry, CapsuleGeometry: THREE.CapsuleGeometry, TorusGeometry: THREE.TorusGeometry, CircleGeometry: THREE.CircleGeometry };

/* has anything moved the vertices since the constructor? returns the offset if only translated, else null */
function untouchedOffset(geo) {
  const q = geo.parameters, ref = new CTORS[geo.type](...Object.values(q));
  const a = geo.attributes.position, b = ref.attributes.position;
  if (!a || a.count !== b.count || a.itemSize !== 3 || geo.morphAttributes.position) return null;
  const ox = a.getX(0) - b.getX(0), oy = a.getY(0) - b.getY(0), oz = a.getZ(0) - b.getZ(0);
  for (let i = 1; i < a.count; i++) {
    if (Math.abs(a.getX(i) - b.getX(i) - ox) > 1e-4 || Math.abs(a.getY(i) - b.getY(i) - oy) > 1e-4 || Math.abs(a.getZ(i) - b.getZ(i) - oz) > 1e-4) return null;
  }
  return [ox, oy, oz];
}

function smoothPuff(geo, cluster) {
  const key = 'puff:' + cluster + ':' + geo.parameters.radius + ':' + geo.parameters.detail;
  if (done.has(geo) && done.get(geo).key === key) return done.get(geo).g;
  let out = geo;
  const off = geo.parameters && untouchedOffset(geo);
  if (off) {
    let base = cache.get(key);
    if (!base) { base = softPuff(geo.parameters.radius, geo.parameters.detail, cluster); cache.set(key, base); }
    out = off[0] || off[1] || off[2] ? base.clone().translate(off[0], off[1], off[2]) : base;
  }
  done.set(geo, { key, g: out });
  return out;
}

function smoothGeometry(geo, mat) {
  if (done.has(geo)) return done.get(geo);
  let out = geo;
  const kind = mat && !Array.isArray(mat) && mat.defines && mat.defines.FL_PAINT, q0 = geo.parameters;
  if (REAL.on && q0 && !geo.userData.keepFacets && !geo.attributes.aHang) {
    const roof = kind === 4 && ((geo.type === 'SphereGeometry' && q0.thetaLength > 1.4 && q0.thetaLength < 1.7 && q0.phiLength > 6) || (geo.type === 'ConeGeometry' && q0.radialSegments > 6 && q0.radius >= 0.9 && q0.height >= 0.9));
    const tree = kind === 9 && geo.type === 'CylinderGeometry' && q0.radialSegments >= 7;
    const slab = kind === 4 && geo.type === 'BoxGeometry' && geo.userData.eave;
    const off = (roof || tree || slab) && untouchedOffset(geo);
    if (off) {
      const mk = fine => { const key = (roof ? 'roof:' : slab ? 'slab' + slab + ':' : 'bole:') + fine + geo.type + JSON.stringify(q0) + off; let g = cache.get(key); if (!g) { g = (roof ? shingled(geo.type, q0, fine) : slab ? shingledSlab(q0.width, q0.height, q0.depth, slab, fine) : bole(q0, fine)).translate(...off); cache.set(key, g); } return g; };
      out = mk(FULL); out.userData.lowMade = () => mk(false);
      done.set(geo, out); return out;
    }
  }
  const rule = RULES[geo.type];
  const plan = rule && geo.parameters && rule(geo.parameters);
  if (plan && !geo.userData.keepFacets && !geo.attributes.color && !geo.attributes.uv1) {
    const off = untouchedOffset(geo);
    if (off) {
      const key = geo.type + ':' + JSON.stringify(geo.parameters);
      let base = cache.get(key);
      if (!base) { base = plan[2](); cache.set(key, base); }
      if (off[0] || off[1] || off[2]) { out = base.clone(); out.translate(off[0], off[1], off[2]); }
      else out = base;
      const q = geo.parameters, swept = geo.type === 'ConeGeometry' && q.radius >= 0.9 && q.height >= 0.9 && q.radialSegments >= 4;
      const lowType = geo.type === 'BoxGeometry' ? 'Box' : swept ? (q.radialSegments > 6 ? 'Swept' : null) : LOW[geo.type] ? geo.type : null;
      if (lowType) out.userData.low = { type: lowType, q, off, key: key + ':' + off.join(',') };
    }
  }
  done.set(geo, out);
  return out;
}

/* is this puff foliage? (a crown, a bush, a clump: something with the colour of leaves — not a cloud, a snowdrift or a stone) */
const _lc = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
function leafy(o, dark = 0.12) {
  const m = o.material;
  if (!m || Array.isArray(m) || !m.isMeshToonMaterial || m.map) return false;
  let n = 0, ok = 0;
  const test = c => { c.getHSL(_hsl); n++; if (_hsl.s > 0.28 && _hsl.l > dark && _hsl.l < 0.8 && ((_hsl.h > 0.02 && _hsl.h < 0.47) || (REAL.on && dark < 0.05 && _hsl.h > 0.93) || (REAL.on && dark < 0.05 && _hsl.h <= 0.02))) ok++; };   // reds and golds of autumn through to deep green
  if (o.isInstancedMesh && o.instanceColor) { const N = Math.min(o.count, 24); for (let i = 0; i < N; i++) { o.getColorAt(Math.floor(i * o.count / N), _lc); _lc.multiply(m.color); test(_lc); } }
  else test(_lc.copy(m.color));
  return n > 0 && ok / n > 0.7;
}
/* is this part of something that moves about (a figure, a creature)? Those are built in a group marked not-solid */
function moving(o) { for (let q = o.parent; q; q = q.parent) if (q.isGroup && q.userData && q.userData.noSolid && q.userData.moves !== false) return true; return false; }
/* leaf cards: every crown in a forest of instanced crowns gets a scatter of little cut-out sprays of leaves round its
   surface, so its edge is leaves against the sky and not the rim of a ball. One extra draw per forest. */
let LEAF_TEX = null;
function leafTexture() {
  if (LEAF_TEX) return LEAF_TEX;
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = mulberry32(77);
  for (let k = 0; k < 16; k++) {
    const x = 18 + r() * 92, y = 18 + r() * 92, a = r() * Math.PI * 2, L = 15 + r() * 13, W = L * 0.42, l = Math.round(150 + r() * 105);
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = `rgb(${l},${l},${Math.round(l * 0.92)})`; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -W, L, 0); g.quadraticCurveTo(0, W, -L, 0); g.fill();
    g.strokeStyle = `rgba(0,0,0,0.25)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-L * 0.9, 0); g.lineTo(L * 0.9, 0); g.stroke();
    g.restore();
  }
  LEAF_TEX = new THREE.CanvasTexture(c); LEAF_TEX.colorSpace = THREE.SRGBColorSpace;
  return LEAF_TEX;
}
const _km = new THREE.Matrix4(), _kc = new THREE.Matrix4(), _kq = new THREE.Quaternion(), _kp = new THREE.Vector3(), _ks = new THREE.Vector3(), _ke = new THREE.Euler(), _kcol = new THREE.Color();
export const LEAF_CARDS = [];   // every forest's cards (main.js's quality steps can put them away)
export function addLeafCards(o, cone = false) {
  if (o.userData.leafCards || !o.parent || !o.count) return;
  const n = o.count, K = Math.round(Math.max(6, Math.min(30, 60000 / n))), rng = mulberry32(n * 31 + 7);
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.MeshToonMaterial({ color: o.material.color, map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: o.material.gradientMap }); mat.defines = { FL_CARD: 1 };
  const cards = new THREE.InstancedMesh(geo, mat, n * K);
  for (let i = 0; i < n; i++) {
    o.getMatrixAt(i, _km); if (o.instanceColor) o.getColorAt(i, _kcol); else _kcol.setRGB(1, 1, 1);
    for (let k = 0; k < K; k++) {
      const u = rng() * 2 - 1, th = rng() * Math.PI * 2, y = cone ? -0.48 + Math.pow(rng(), 1.4) * 0.9 : u * 0.85 + 0.12, rr = cone ? (0.5 - y) * (0.92 + rng() * 0.12) : Math.sqrt(Math.max(0, 1 - y * y));
      _kp.set(Math.cos(th) * rr, y, Math.sin(th) * rr).multiplyScalar(cone ? 1 : 0.78 + rng() * 0.3);   // round a crown, or down the sides of a pine's cone
      _ke.set((rng() - 0.5) * 2.6, th + (rng() - 0.5) * 1.4, (rng() - 0.5) * 2.6); _kq.setFromEuler(_ke);
      const sc = cone ? 0.28 + rng() * 0.2 : 0.55 + rng() * 0.35; _ks.set(sc, sc * (cone ? 0.6 : 1), sc);
      _kc.compose(_kp, _kq, _ks).premultiply(_km);
      cards.setMatrixAt(i * K + k, _kc);
      cards.setColorAt(i * K + k, _kcol.clone().multiplyScalar(0.82 + rng() * 0.35 + (y > 0.4 ? 0.12 : 0)));
    }
  }
  cards.count = n * K; cards.castShadow = false; cards.receiveShadow = true;
  cards.userData.keepFacets = true; cards.userData.noOutline = true; cards.userData.noSolid = true; cards.userData.leafCards = true;
  cards.computeBoundingSphere();
  o.userData.leafCards = cards; o.parent.add(cards); LEAF_CARDS.push(cards);
}
/* a leafy ball or a pine's cone, re-dressed in real leaves: same place, same size, same colour (foliage.js) */
function realLeaves(o) {
  const g = o.geometry, q = g.parameters, cone = g.type === 'ConeGeometry';
  if (!q || !(cone || (g.type === 'IcosahedronGeometry' && q.detail <= 1)) || g.attributes.aHang || gemLike(o.material) || (o.material.defines && o.material.defines.FL_PAINT) || moving(o) || !leafy(o, 0.015)) return false;
  if (cone && (q.height < 0.9 || q.radius < 0.6 || (!o.isInstancedMesh && q.radius < 2))) return false;   // (crops and little things keep their shape)
  if (cone && q.radialSegments === 4) {   // a palm's or a fern's frond
    o.geometry = frondCard(); o.material = leafMaterial({ color: o.material.color, map: groundTex(), mean: '0.075', key: 'frond' });
    o.userData.noOutline = o.userData.noSolid = o.userData.keepFacets = true; return true;
  }
  const off = untouchedOffset(g); if (!off) return false;
  const key = 'real:' + g.type + JSON.stringify(q) + off + (o.isInstancedMesh && o.count > 400); let r = cache.get(key);
  if (!r) { r = (cone ? firCone() : leafPuff(!(o.isInstancedMesh && o.count > 400))).clone(); cone ? r.scale(q.radius, q.height, q.radius) : r.scale(q.radius, q.radius, q.radius); r.translate(...off); cache.set(key, r); }
  o.userData.smFrom = g; o.geometry = r; o.material = leafMaterial({ color: o.material.color, key: 'puff' });
  if (o.isInstancedMesh) { const lk = key + 'lean'; let l = cache.get(lk); if (!l) { l = (cone ? firCone(true) : leafPuff('lean')).clone(); cone ? l.scale(q.radius, q.height, q.radius) : l.scale(q.radius, q.radius, q.radius); l.translate(...off); cache.set(lk, l); } thin(o, l, cone ? 1 : 2); }
  o.userData.noOutline = o.userData.noSolid = o.userData.keepFacets = true;
  for (const k of o.children) if (k.name === 'outline') k.visible = false;
  return true;
}
const pending = [];
const FLT = { value: 0 };   // the wind's clock
/* make a Kit's things hang and sway (see HANG above), and never be solid: you brush through them. Its put(h, ...the
   Kit's own put args) takes h = swing(top, len): the height the thing hangs from, and how long what hangs there is
   (that sets the pace: a long rope swings slower). Give a pod on a strand's tip the strand's own h, and the two swing
   together; give the kinked lengths of one vine the same h, and it swings as one. h null: it stays put (a liana
   slung between two boughs). */
const SPARE = -1e5;
export const swing = (top, len, phase = Math.random() * 6.283) => ({ top, phase, pace: 0.6 + 1.2 / Math.sqrt(1 + Math.max(0, len) * 0.3) });
/* a pod or a drop, hanging by its narrow end (for hanging(kit) with kit.pod set) */
export function podShape() { const g = new THREE.SphereGeometry(1, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - 0.5 * y * y; p.setXYZ(i, p.getX(i) * k, y * 1.35, p.getZ(i) * k); } } g.computeVertexNormals(); return g; }
export function podKit(kit) { kit.pod = true; kit.mesh.userData.keepFacets = true; return hanging(kit); }
export function hanging(kit) {
  const m = kit.mesh, src = m.material, a = new Float32Array(kit.max * 3);
  for (let i = 0; i < kit.max; i++) a[i * 3] = SPARE;
  const attr = new THREE.InstancedBufferAttribute(a, 3);
  m.geometry.setAttribute('aHang', attr);
  m.userData.noSolid = true;
  const mat = src.clone(); mat.color = src.color;   // (the same colour object: a glow scaled with the dark stays in step)
  if (mat.isMeshToonMaterial) mat.defines = Object.assign({}, mat.defines, { FL_HANG: 1 });
  else {
    mat.defines = Object.assign({}, mat.defines, { FL_HANG: 1 });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uFlT = FLT;
      sh.vertexShader = 'uniform float uFlT;\nattribute vec3 aHang;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + HANG);
      if (kit.pod) {   // a drop of light in a clear skin: brightest through its heart, dim at the edge, a glint high on one side
        sh.vertexShader = 'varying vec3 vPodN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPodN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);');
        sh.fragmentShader = 'varying vec3 vPodN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 pn = normalize(vPodN); float pz = clamp(pn.z, 0.0, 1.0); diffuseColor.rgb = diffuseColor.rgb * (0.28 + 1.75 * pow(pz, 2.6) + 0.35 * pow(1.0 - pz, 3.0)) + vec3(0.05) * smoothstep(0.93, 0.98, dot(pn, vec3(-0.40, 0.62, 0.67))); }`);
      }
    };
    mat.customProgramCacheKey = () => kit.pod ? 'fl-hang-pod' : 'fl-hang';
  }
  m.material = mat;
  return {
    put(h, ...args) {
      const i = kit.put(...args);
      if (i >= 0 && h) { a[i * 3] = h.top; a[i * 3 + 1] = h.phase; a[i * 3 + 2] = h.pace; attr.needsUpdate = true; }
      return i;
    },
  };
}
function flush() {
  FLT.value = (performance.now() / 1000) % 3600;
  if (!pending.length) return;
  const list = pending.splice(0);
  for (const root of list) root.traverse(o => {
    if (o.isMesh && o.castShadow && !(FULL && o.isSkinnedMesh) && moving(o)) o.castShadow = false;   // folk, beasts and carried things cast no shadow of their own: the land and what's built on it do
    if ((o.isMesh || o.isInstancedMesh) && !o.isSkinnedMesh && o.geometry && !o.userData.keepFacets) {
      // an ink outline always takes the very shape its mesh ended up with
      if (o.name === 'outline' && o.parent && o.parent.isMesh) { if (o.parent.userData.smFrom === o.geometry) o.geometry = o.parent.geometry; return; }
      const from = o.geometry;
      if (o.isMesh && o.castShadow && o.material.isMeshBasicMaterial) o.castShadow = false;   // what shines by itself throws no shadow
      if (REAL.on && o.isInstancedMesh && from.type === 'BoxGeometry' && !from.attributes.aHang && o.instanceMatrix.count > 100 && !gemLike(o.material)) {   // boxes by the hundred: one bevel, not two
        const q = from.parameters, off = untouchedOffset(from), k = 'leanbox' + JSON.stringify(q) + off;
        if (off && q.widthSegments === 1) { let g = cache.get(k); if (!g) { g = organicBox(q.width, q.height, q.depth, true); g.translate(...off); cache.set(k, g); } o.geometry = g; o.userData.smFrom = from; return; }
      }
      if (REAL.on && o.userData.crystal) { const m = o.material; if (o.userData.crystal > 1) { o.geometry = cache.get('cry' + o.userData.crystal) || (cache.set('cry' + o.userData.crystal, crystals(o.userData.crystal)), cache.get('cry' + o.userData.crystal)); o.userData.smFrom = from; } if (!(m.defines && m.defines.FL_GEM)) { m.defines = Object.assign({}, m.defines, { FL_GEM: 1 }, FULL ? { FL_GEMDEEP: 1 } : {}); m.needsUpdate = true; } return; }
      if (REAL.on && o.userData.masonry && from.type === 'TorusGeometry') { o.geometry = masonry(from.parameters); o.userData.smFrom = from; const m = o.material; if (!m.vertexColors) { m.vertexColors = true; m.defines = Object.assign({}, m.defines, { FL_PAINT: 10 }); m.needsUpdate = true; } return; }
      if (o.isInstancedMesh && o.material.isMeshBasicMaterial && o.instanceMatrix.count > 60) return;   // small lights by the hundred: nothing to round off
      if (from.type === 'DodecahedronGeometry' && !gemLike(o.material) && o.material.isMeshToonMaterial && !o.material.map) {
        const g = realRock(from);
        if (g !== from) { o.geometry = g; o.userData.smFrom = from; const m = o.material; if (!(m.defines && m.defines.FL_PAINT)) { m.defines = Object.assign({}, m.defines, { FL_PAINT: 10 }); m.needsUpdate = true; } }
        return;
      }
      if (REAL.on && from.type === 'IcosahedronGeometry' && from.parameters.detail === 0 && o.isInstancedMesh && !from.attributes.aHang && !gemLike(o.material) && o.material.isMeshToonMaterial && !leafy(o, 0.015)) {   // pebbles: stones, like any rock
        const g = realRock(from); if (g !== from) { o.geometry = g; o.userData.smFrom = from; if (!(o.material.defines && o.material.defines.FL_PAINT)) { o.material.defines = Object.assign({}, o.material.defines, { FL_PAINT: 10 }); o.material.needsUpdate = true; } return; }
      }
      if (o.geometry.type === 'ConeGeometry' && leafy(o)) o.userData.noSolid = true;   // a pine's needles, like any leaves: you brush through them (the trunk is solid)
      if (REAL.on && realLeaves(o)) return;
      if (o.isInstancedMesh && o.geometry.type === 'ConeGeometry' && o.count <= 12000 && leafy(o) && o.geometry.parameters && o.geometry.parameters.height === 1) addLeafCards(o, true);   // pines: sprays of needles down the cone
      const g = o.geometry.type === 'IcosahedronGeometry'
        ? (o.geometry.parameters.detail <= 1 && !gemLike(o.material) ? smoothPuff(o.geometry, !o.isInstancedMesh ? 'hi' : o.instanceMatrix.count <= 3000 ? 'lo' : false) : o.geometry)
        : smoothGeometry(o.geometry, o.material);
      if (g !== o.geometry) {
        if (from.attributes.aHang) g.setAttribute('aHang', from.attributes.aHang);   // (a hanging thing keeps how it hangs: hanging())
        o.geometry = g; o.userData.smFrom = from;
        if (from.type === 'IcosahedronGeometry' && leafy(o)) { const m = o.material; if (!(m.defines && m.defines.FL_LEAF)) { m.defines = Object.assign({}, m.defines, { FL_LEAF: 1 }); m.needsUpdate = true; } if (o.isInstancedMesh && o.count <= 20000) addLeafCards(o); }
      }
    }
  });
}

/* install once, before anything is drawn */
export function installSmoothStyle() {
  if (installed) return;
  installed = true;
  paintRamp();
  BRUSH.value = brushTexture();
  loadSurfaces();
  THREE.MeshToonMaterial.prototype.onBeforeCompile = function (sh) {
    sh.uniforms.uBrush = BRUSH; sh.uniforms.uFlT = FLT;
    sh.vertexShader = VERT_PARS + sh.vertexShader.replace('#include <begin_vertex>', VERT_ALL);
    sh.fragmentShader = FRAG_PARS + sh.fragmentShader
      .replace('#include <gradientmap_pars_fragment>', THREE.ShaderChunk.gradientmap_pars_fragment.replace(HARD_STEP, SOFT_STEP)
        .replace('vec3 getGradientIrradiance', CEL_GRADIENT + 'vec3 getGradientIrradiance') + '\n#endif\n')
      .replace('#include <color_fragment>', FRAG_ALBEDO)
      .replace('#include <opaque_fragment>', FRAG_LIGHT)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal + (viewMatrix * vec4(flBump, 0.0)).xyz);\n#ifdef FL_CARD\n  normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.7));   // a spray of leaves is lit like the crown it hangs from\n#endif');
    const kind = this.defines && this.defines.FL_PAINT, S = kind && SURF[kind];
    if (S) { sh.uniforms.uPaintA = S.a; sh.uniforms.uPaintN = S.n; sh.uniforms.uPaintM = S.m; sh.uniforms.uPaintS = { value: S.s }; const R = kind === 6 ? SURF.rock : kind === 11 ? SURF[2] : S, R3 = kind === 11 ? SURF[1] : kind === 6 && FULL ? SURF.dirt : S; sh.uniforms.uPaintA2 = R.a; sh.uniforms.uPaintN2 = R.n; sh.uniforms.uPaintM2 = R.m; sh.uniforms.uPaintA3 = R3.a; sh.uniforms.uPaintN3 = R3.n; sh.uniforms.uPaintM3 = R3.m; }
  };
  const add = THREE.Object3D.prototype.add;
  THREE.Object3D.prototype.add = function (...objs) {
    for (const o of objs) if (o && !o._smQueued) { o._smQueued = true; pending.push(o); }
    return add.apply(this, objs);
  };
  const render = EffectComposer.prototype.render;
  EffectComposer.prototype.render = function (dt) { flush(); const eye = this.passes[0] && this.passes[0].camera; fuseSome(eye); thinSome(eye); return render.call(this, dt); };
}

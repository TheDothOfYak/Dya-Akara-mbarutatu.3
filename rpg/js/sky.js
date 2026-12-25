// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   The open sky of the Mbaru Tatu: a golden-hour etherium with
   daylight stars and nebula, the sister Tatu hanging close
   overhead, their Kalo, high cloud banks — and, driven by
   daynight.js, dawn, golden day, dusk and a blue-violet night with
   Pia'don's outer cloud as a pale band across the stars.
   ============================================================ */
import { FULL } from './tier.js';
import * as THREE from 'three';
import { REAL, cloudPicture } from './foliage.js';
import { fbm, mulberry32 } from './util.js';
import { glowSprite } from './gfx.js';
import { noSolid } from './solid.js';
import { heavenlyBody, starField, galaxy, GALAXY_SAMPLER, BODY_LIFT, Vapour, VAPOUR } from './heavens.js';

/* SUN_DIR is the LIVE direction toward the shadow-casting light (sun by day, Velki-shine by
   night). daynight.js rewrites it every frame; main places the DirectionalLight along it.
   SKY_SUN is the true sun (sky glow, sun disc, planet lighting) — it can sit below the horizon. */
export const SUN_DIR = new THREE.Vector3(-0.55, 0.32, 0.77).normalize();
export const SKY_SUN = SUN_DIR.clone();

const NOISE_GLSL = `
  float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += n3(p) * a; p *= 2.02; a *= 0.5; } return s; }
`;

/* haze takes the colour of the sky behind it, and the sky is deeper and bluer higher up: so a far mountain's foot is lost in
   the pale of the horizon and its head stands blue, instead of the whole of it being washed one colour (every material's fog) */
if (REAL.on) {
  const K = THREE.ShaderChunk;
  K.fog_pars_vertex = K.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying float vFogUp;');
  K.fog_vertex = K.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogUp = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) / max( length( mvPosition.xyz ), 0.001 );');
  K.fog_pars_fragment = K.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying float vFogUp;');
  K.fog_fragment = K.fog_fragment.replace(/mix\( gl_FragColor\.rgb, fogColor, fogFactor \)/, 'mix( gl_FragColor.rgb, fogColor * mix( vec3( 1.0 ), ' + (FULL ? 'vec3( 0.30, 0.44, 0.86 )' : 'vec3( 0.62, 0.72, 0.94 )') + ', smoothstep( 0.015, 0.34, vFogUp ) ), fogFactor * ( 1.0 - 0.25 * smoothstep( 0.05, 0.4, vFogUp ) ) )');
}
/* the sky as it really is (heavens.js holds what is beyond it): the colours of the hour, the sun's own glare in the haze,
   and behind them, by day only just and by night in full, Pia'don's outer cloud */
function realDome(pal) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SKY_SUN }, uTime: { value: 0 }, uFlash: { value: 0 }, uSunVis: { value: 1 }, uStars: { value: 1 }, uNeb: { value: 1 }, uBand: { value: 0 }, uNight: { value: 0 }, tG: GALAXY_SAMPLER,
      uZen: { value: new THREE.Vector3(...pal.zen) }, uMid: { value: new THREE.Vector3(...pal.mid) }, uHor: { value: new THREE.Vector3(...pal.hor) }, uLow: { value: new THREE.Vector3(...pal.low) }, uGlow: { value: new THREE.Vector3(...pal.glow) }, uStorm: { value: pal.storm } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uSun, uZen, uMid, uHor, uLow, uGlow; uniform float uTime, uFlash, uStorm, uSunVis, uStars, uNeb, uBand, uNight; uniform samplerCube tG;
      float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        vec3 d = normalize(vDir); float h = d.y, s = max(dot(d, uSun), 0.0);
        vec3 col = h > 0.0 ? mix(mix(uHor, uMid, 1.0 - exp(-h * 7.5)), uZen, smoothstep(0.10, 0.85, h)) : mix(uHor, uLow, smoothstep(0.0, -0.35, h));
        // the side of the sky the sun is on is warmer, low down, and the far side cooler
        float side = dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4)) * 0.5 + 0.5, lowd = exp(-abs(h) * 6.0);
        col = mix(col, col * mix(vec3(0.80, 0.86, 1.06), vec3(1.05, 1.0, 0.94), side), lowd * uSunVis);
        col = pow(max(col, 0.0), vec3(2.2));
        vec3 g = pow(uGlow, vec3(2.2));
        col += g * (pow(s, 5.0) * 0.20 + pow(s, 28.0) * 0.45 + pow(s, 220.0) * 1.1) * uSunVis;
        col += vec3(1.0, 0.88, 0.68) * smoothstep(0.99972, 0.99990, s) * 14.0 * uSunVis * step(-0.03, uSun.y);
        float up = mix(smoothstep(0.02, 0.55, h), smoothstep(-0.03, 0.20, h), uNight) * (1.0 - pow(s, 3.0) * uSunVis);
        col += textureCube(tG, d).rgb * up * mix(0.10 * uNeb, 0.95 + 0.25 * uBand, uNight) * (1.0 - uStorm * 0.55);
        // airglow: even a dark night has a breath of light along the bottom of it
        col += vec3(0.020, 0.040, 0.044) * uNight * exp(-abs(h - 0.05) * 9.0);
        col += vec3(0.42, 0.46, 0.7) * uFlash * 0.16 * smoothstep(-0.1, 0.4, h);
        col += (ign(gl_FragCoord.xy) - 0.5) / 700.0 * sqrt(max(col, 0.0) + 0.002);   // (a grain too fine to see, so slow changes of colour don't show as steps)
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), mat); m.frustumCulled = false; m.renderOrder = -10; m.onBeforeRender = r => galaxy(r);
  return m;
}
function skyDome(pal) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: SKY_SUN }, uTime: { value: 0 }, uFlash: { value: 0 },
      uSunVis: { value: 1 }, uStars: { value: 1 }, uNeb: { value: 1 }, uBand: { value: 0 }, uNight: { value: 0 },
      uZen: { value: new THREE.Vector3(...pal.zen) }, uMid: { value: new THREE.Vector3(...pal.mid) },
      uHor: { value: new THREE.Vector3(...pal.hor) }, uLow: { value: new THREE.Vector3(...pal.low) },
      uGlow: { value: new THREE.Vector3(...pal.glow) }, uStorm: { value: pal.storm },
    },
    vertexShader: `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uSun; uniform float uTime; uniform float uFlash; uniform float uStorm;
      uniform float uSunVis, uStars, uNeb, uBand, uNight;
      uniform vec3 uZen, uMid, uHor, uLow, uGlow;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 zen = uZen, mid = uMid, hor = uHor, low = uLow;
        vec3 col;
        if (h > 0.0) col = mix(mix(hor, mid, smoothstep(0.0, 0.28, h)), zen, smoothstep(0.28, 0.95, h));
        else col = mix(hor, low, smoothstep(0.0, -0.35, h));
        float s = max(dot(d, uSun), 0.0);
        col += uGlow * pow(s, 6.0) * 0.55 * uSunVis;
        col += vec3(1.0, 0.92, 0.75) * pow(s, 900.0) * 6.0 * uSunVis * step(-0.02, uSun.y);
        // the etherium: nebula wisps and stars, visible even by day
        float up = mix(smoothstep(0.04, 0.55, h), smoothstep(-0.02, 0.25, h), uNight) * (1.0 - pow(s, 3.0) * uSunVis);
        float neb = fbm3(d * 2.6 + vec3(0.0, uTime * 0.004, 0.0));
        float neb2 = fbm3(d * 5.0 + vec3(9.1, 2.3, uTime * 0.006));
        vec3 nebCol = mix(vec3(0.55, 0.20, 0.55), vec3(0.12, 0.55, 0.62), neb2);
        col += nebCol * smoothstep(0.48 - uNight * 0.06, 0.78, neb) * 0.55 * up * uNeb;
        // Pia'don's outer cloud: a pale, lumpy band arching across the night
        vec3 bn = normalize(vec3(0.42, 0.38, -0.82));
        float bd = dot(d, bn);
        float bandN = fbm3(d * 7.0 + vec3(3.0, 1.0, uTime * 0.002));
        float band = exp(-bd * bd / 0.018) * (0.45 + 0.9 * bandN) + exp(-bd * bd / 0.0025) * 0.35;
        col += vec3(0.78, 0.76, 0.92) * band * 0.22 * uBand * up;
        vec3 sp = floor(d * 380.0);
        float st = h3(sp);
        // each star twinkles on its own beat (the old phase came from the same hash that picks which cells are stars,
        // so every star shared it — they all dimmed at once and the sky went out)
        float tw = 0.72 + 0.28 * sin(uTime * (1.1 + 1.9 * h3(sp + 5.0)) + h3(sp + 11.0) * 6.2832);
        float thr = mix(0.9965, 0.9945, uNight) - band * 0.0015 * uBand;
        vec3 stCol = mix(vec3(1.0, 0.95, 0.85), mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.8, 0.7), h3(sp + 7.0)), uNight);
        float pd = length(fract(d * 380.0) - 0.5);
        col += stCol * step(thr, st) * smoothstep(0.5, 0.12, pd) * tw * up * 1.9 * uStars * (0.4 + 0.6 * h3(sp + 3.0)) * (1.0 - uStorm * 0.8);
        // storm banks rolling across the sky, lit by lightning
        if (uStorm > 0.0) {
          float cl = fbm3(vec3(d.x * 3.0 + uTime * 0.01, d.y * 6.0, d.z * 3.0));
          float bank = smoothstep(0.42, 0.7, cl) * smoothstep(-0.05, 0.25, h) * uStorm;
          col = mix(col, vec3(0.16, 0.2, 0.22) + vec3(0.7, 0.75, 0.9) * uFlash * cl, bank * 0.85);
          col += vec3(0.6, 0.65, 0.9) * uFlash * 0.25 * smoothstep(-0.1, 0.4, h);
        }
        gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

/* a painted planet texture: oceans, land, cloud bands */
export function planetTexture(seed, pal) {
  if (REAL.on) return { seed, pal };   // (worked out as it is drawn: realPlanet)
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W * Math.PI * 2, v = y / H * Math.PI;
    const px = Math.sin(v) * Math.cos(u) * 2.2 + seed, pz = Math.sin(v) * Math.sin(u) * 2.2 + seed * 0.7, py = Math.cos(v) * 2.2;
    const land = fbm(px * 1.6 + py * 0.7, pz * 1.6 - py * 0.4, 5);
    const cloud = fbm(px * 3.0 + 40, pz * 1.2 + py * 3.5, 4);
    let col = land > pal.sea ? (land > pal.sea + 0.12 ? pal.high : pal.land) : pal.water;
    const lat = Math.abs(Math.cos(v));
    if (lat > 0.86) col = [235, 240, 245];
    let r = col[0], gg = col[1], b = col[2];
    const cl = Math.max(0, (cloud - 0.55) * 3.2);
    r += (250 - r) * Math.min(1, cl); gg += (245 - gg) * Math.min(1, cl); b += (235 - b) * Math.min(1, cl);
    const i = (y * W + x) * 4; img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const PLANET_LIFT = BODY_LIFT;   // shared: planets glow a touch brighter against the night
export function planet(radius, tex, atmo, pos, sun = SKY_SUN) {
  if (REAL.on) return heavenlyBody(radius, { seed: tex.seed, ...tex.pal }, atmo, pos, sun);
  const grp = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uSun: { value: SKY_SUN }, uAtmo: { value: new THREE.Color(atmo) }, uLift: PLANET_LIFT },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform vec3 uSun; uniform vec3 uAtmo; uniform float uLift;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vec3 base = texture2D(uMap, vUv).rgb;
        float l = dot(normalize(vN), uSun);
        float band = l > 0.35 ? 1.0 : l > 0.05 ? 0.72 : l > -0.2 ? 0.42 : 0.24;
        float rim = pow(clamp(1.0 - dot(normalize(vN), normalize(vV)), 0.0, 1.0), 2.5);   // (clamped: a dot a hair over 1 made pow() NaN, and the bloom smeared it into black squares)
        vec3 col = base * (band + uLift) + uAtmo * rim * (0.9 + uLift);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), mat);
  grp.add(ball);
  const halo = glowSprite(atmo, radius * 2.9, 0.45); grp.add(halo);
  grp.position.copy(pos);
  grp.userData.ball = ball;
  return grp;
}

/* little flocks of far-off Albali Byrds wheeling around: a round body and two wings that beat */
function flock(rng) {
  const grp = new THREE.Group();
  const wingGeo = side => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.22, 0, 0, -0.16, side * 1.05, 0, -0.02], 3));
    return g;
  };
  const wR = wingGeo(1), wL = wingGeo(-1), bodyGeo = new THREE.SphereGeometry(0.2, 6, 4);
  const mat = new THREE.MeshBasicMaterial({ color: 0x3b2a2a, side: THREE.DoubleSide, fog: true });
  const birds = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Group();
    const L = new THREE.Mesh(wL, mat), R = new THREE.Mesh(wR, mat);
    b.add(new THREE.Mesh(bodyGeo, mat), L, R);
    b.position.set((rng() - 0.5) * 18, (rng() - 0.5) * 5, (rng() - 0.5) * 18);
    b.scale.setScalar(1.6);
    b.userData = { ph: rng() * 6, rate: 7 + rng() * 3, by: b.position.y, L, R };
    grp.add(b); birds.push(b);
  }
  grp.userData = { birds, r: 260 + rng() * 260, h: 40 + rng() * 80, sp: (0.04 + rng() * 0.05) * (rng() < 0.5 ? -1 : 1), a: rng() * 6.28 };
  return grp;
}

export const SKY_PALETTES = {
  golden: { zen: [0.045, 0.075, 0.2], mid: [0.22, 0.3, 0.52], hor: [1.0, 0.68, 0.42], low: [0.98, 0.55, 0.45], glow: [1.0, 0.62, 0.3], storm: 0,
    puff: 0xffe9d4 },
  storm: { zen: [0.03, 0.06, 0.09], mid: [0.12, 0.22, 0.26], hor: [0.55, 0.62, 0.5], low: [0.3, 0.4, 0.36], glow: [0.75, 0.8, 0.55], storm: 1,
    puff: 0x9aa8a4 },
};

export function buildSky(scene, buildShip, palName = 'golden') {
  const pal = SKY_PALETTES[palName];
  const rng = mulberry32(77);
  const before = new Set(scene.children);
  const dome = REAL.on ? realDome(pal) : skyDome(pal); scene.add(dome);

  // the sister Tatu, hanging huge and close
  const big = planet(520, planetTexture(3.1, { sea: 0.5, water: [50, 110, 165], land: [96, 150, 92], high: [170, 160, 120] }), 0x9fd6ff,
    new THREE.Vector3(-1500, 980, -2300));
  const wild = planet(260, planetTexture(8.7, { veil: 0.05, sea: 0.44, water: [60, 95, 120], land: [128, 140, 60], high: [150, 82, 52] }), 0xffb38a,
    new THREE.Vector3(1900, 620, -1500));
  scene.add(big, wild);
  // Kalo — the moons
  const kalo = [];
  (REAL.on ? [[96, -330, 1330, -2500, 0xd8d0c4], [54, 900, 1500, -2100, 0xb7c2d6], [40, 2300, 420, 900, 0xe6c9a8]] : [[60, -600, 1150, -2600, 0xd8d0c4], [34, 900, 1400, -2100, 0xb7c2d6], [22, 2300, 300, 900, 0xe6c9a8]]).forEach(([r, x, y, z, c], i) => {
    const tex = planetTexture((REAL.on ? [60, 34, 22][i] : r) * 0.37, { sea: 0.62, water: [140, 140, 150], land: [190, 184, 170], high: i === 2 && REAL.on ? [226, 190, 150] : [215, 210, 200] });
    const k = planet(r, tex, c, new THREE.Vector3(x, y, z)); scene.add(k); kalo.push(k);
  });
  // the ringed wanderer of Pia'don
  const ringed = planet(REAL.on ? 170 : 90, planetTexture(12.2, { kind: 'giant', rings: new THREE.Vector3(0.30, 0.86, -0.42), sea: 0.3, water: [200, 140, 90], land: [220, 170, 110], high: [240, 210, 160] }), 0xffd9a0,
    REAL.on ? new THREE.Vector3(1500, 1180, 2500) : new THREE.Vector3(2600, 1500, 1400));
  if (!REAL.on) { const ring = new THREE.Mesh(new THREE.RingGeometry(130, 210, 96, 1), new THREE.MeshBasicMaterial({ color: 0xf0d2a0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, fog: false, depthWrite: false }));
    ring.rotation.x = 1.2; ring.rotation.y = 0.3; ringed.add(ring); }
  scene.add(ringed);

  // the sun's disc glow
  const sun = glowSprite(0xffd7a0, 900, 0.9);
  sun.position.copy(SKY_SUN).multiplyScalar(3800); sun.material.fog = false; scene.add(sun);
  const stars = REAL.on ? starField() : null; if (stars) scene.add(stars);
  const vapour = REAL.on && VAPOUR ? new Vapour({ cover: pal.storm ? 0.66 : 0.50, storm: pal.storm, seed: pal.storm ? 5 : 1, wind: pal.storm ? [0.03, 0.012] : [0.010, 0.004] }) : null; if (vapour) scene.add(vapour.mesh);

  [big, wild, ringed, ...kalo].forEach(p => p.traverse(o => { if (o.material) o.material.fog = false; }));

  // high cloud banks drifting far overhead (no cloud sea below — the Tatu are whole worlds)
  const puffs = new THREE.Group(), _cc = new THREE.Color(), _ce = new THREE.Color();
  const puffBase = new THREE.Color(pal.puff), puffEmis = new THREE.Color(0x6a3a40);
  const puffMat = new THREE.MeshToonMaterial({ color: pal.puff, emissive: 0x6a3a40, emissiveIntensity: 0.25 });
  /* soft clouds: each bank a few billboards of painted cumulus (bright, sunlit tops, grey undersides, wispy edges),
     coloured each frame like the old solid puffs were */
  const cloudTex = (() => {
    const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), R = mulberry32(5);
    for (let k = 0; k < 70; k++) {
      const x = 30 + R() * (W - 60), y = 40 + R() * 60 * (1 - Math.abs(x - W / 2) / W), rr = 14 + R() * 30 * (1 - Math.abs(x - W / 2) / W * 1.2);
      const top = 1 - (y - 30) / 80, l = Math.round(170 + 85 * Math.max(0, Math.min(1, top)));
      const gr = g.createRadialGradient(x, y - rr * 0.3, rr * 0.1, x, y, rr);
      gr.addColorStop(0, `rgba(${l},${l},${l},0.55)`); gr.addColorStop(0.6, `rgba(${l - 15},${l - 15},${l - 8},0.3)`); gr.addColorStop(1, 'rgba(160,160,170,0)');
      g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const cloudMats = [];
  for (let i = 0; i < 40; i++) {   // (its dice are thrown even where the real clouds take its place)
    const a = rng() * Math.PI * 2, r = 520 + rng() * 1100;
    const bank = new THREE.Group();
    const n = 2 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const s2 = 70 + rng() * 90, m = new THREE.SpriteMaterial({ map: REAL.on ? cloudPicture(i * 3 + j) : cloudTex, color: pal.puff, transparent: true, depthWrite: false, fog: false, opacity: 0.85 + rng() * 0.15 });
      cloudMats.push(m);
      const sp = new THREE.Sprite(m); sp.scale.set(s2 * 2, s2, 1); if (REAL.on) { sp.scale.multiplyScalar(1.6); sp.visible = j < 2 && i % 3 !== 2; } sp.position.set((j - n / 2) * s2 * 0.9 + rng() * 20, rng() * s2 * 0.15, (rng() - 0.5) * s2 * 0.6);
      bank.add(sp);
    }
    bank.position.set(Math.cos(a) * r, 230 + rng() * 260 + r * 0.08, Math.sin(a) * r);
    bank.userData.drift = 0.6 + rng() * 1.4;
    puffs.add(bank);
  }
  if (!vapour) scene.add(puffs);

  const flocks = [];
  for (let i = 0; i < 4; i++) { const f = flock(rng); flocks.push(f); scene.add(f); }

  // a far-off fire-tree ship crossing the etherium, solar sails catching the light
  let farShip = null;
  if (buildShip) {
    farShip = buildShip({ scale: 2.2 });
    scene.add(farShip.group);
  }

  for (const o of scene.children) if (!before.has(o)) noSolid(o);   // the sky: nothing up there to bump into

  let flash = 0, flashT = 3;
  const U = dome.material.uniforms;
  const api = {
    dome, vapour, stars, flash: 0, thunder: false, palette: palName,
    /* daynight.js drives the look: sky colours (linear-ish [r,g,b] in the dome's pre-gamma space),
       star / nebula / Pia'don band strength, how visible the sun is, and a 0..1 night factor. */
    setTime(st) {
      U.uZen.value.fromArray(st.zen); U.uMid.value.fromArray(st.mid); U.uHor.value.fromArray(st.hor);
      U.uLow.value.fromArray(st.low); U.uGlow.value.fromArray(st.glow);
      U.uStars.value = st.stars; U.uNeb.value = st.neb; U.uBand.value = st.band; U.uNight.value = st.night;
      U.uSunVis.value = st.sunVis;
      sun.position.copy(SKY_SUN).multiplyScalar(3800);
      sun.material.opacity = (REAL.on ? 0.35 : 0.9) * st.sunVis;
      sun.visible = st.sunVis > 0.01;
      PLANET_LIFT.value = st.night * 0.35;
      // clouds: lit by the scene lights, plus a little self-tint so they read against the night
      puffMat.color.copy(puffBase).lerp(st.cloudNight, st.night * 0.7);
      puffMat.emissive.copy(puffEmis).lerp(st.cloudGlow, Math.max(st.night, st.twilight));
      puffMat.emissiveIntensity = 0.25 + st.twilight * 0.25 - st.night * 0.05;
      _cc.copy(puffMat.color).multiplyScalar(0.92).add(_ce.copy(puffMat.emissive).multiplyScalar(puffMat.emissiveIntensity * 1.6));
      if (REAL.on) _cc.multiplyScalar(1 - 0.72 * st.night);
      for (const m of cloudMats) m.color.copy(_cc);
      if (stars) { const w = stars.material.uniforms; w.uK.value = st.stars * (0.35 + 0.65 * st.night) * (pal.storm ? 0.5 : 1); w.uUp.value = st.night; }
      if (vapour) { const L = vapour.light, p = v => Math.pow(v, 2.2), a = st.zen, m = st.mid, h = st.hor;
        L.dir.copy(SUN_DIR); if (st.light) L.sun.copy(st.light).multiplyScalar(st.lightI * (1 - 0.45 * st.night));
        L.top.setRGB(p(a[0] * 0.45 + m[0] * 0.55), p(a[1] * 0.45 + m[1] * 0.55), p(a[2] * 0.45 + m[2] * 0.55)).multiplyScalar(1.5); L.low.setRGB(p(h[0]), p(h[1]), p(h[2])).multiplyScalar(0.8);
        const q = Math.min(0.8, Math.max(0, 1 - (st.lightI || 1) / 2.4) * 1.3), y = L.low.r * 0.3 + L.low.g * 0.59 + L.low.b * 0.11; L.low.setRGB(L.low.r + (y * 1.0 - L.low.r) * q, L.low.g + (y * 0.92 - L.low.g) * q, L.low.b + (y * 1.3 - L.low.b) * q); }   // once the sun is off them their undersides go slate and violet, not brown
    },
    update(t, dt, camPos) {
      dome.material.uniforms.uTime.value = t;
      api.thunder = false;
      if (pal.storm) {
        flashT -= dt;
        if (flashT <= 0) { flashT = 5 + Math.random() * 10; flash = 1; api.thunder = true; }
        flash = Math.max(0, flash - dt * 2.5);
        api.flash = flash * (0.55 + 0.45 * Math.random());
        dome.material.uniforms.uFlash.value = api.flash;
      }
      dome.position.copy(camPos);
      if (stars) stars.material.uniforms.uT.value = t % 3600;
      if (vapour) { vapour.update(dt, camPos); vapour.du.uFlash.value = api.flash || 0; }
      big.userData.ball.rotation.y = t * 0.004;
      wild.userData.ball.rotation.y = -t * 0.006;
      puffs.children.forEach(b => {
        b.position.x += b.userData.drift * dt;
        if (b.position.x > 1700) b.position.x = -1700;
      });
      flocks.forEach(f => {
        const u = f.userData; u.a += u.sp * dt;
        f.position.set(Math.cos(u.a) * u.r, u.h, Math.sin(u.a) * u.r);
        f.rotation.y = -u.a + (u.sp > 0 ? Math.PI : 0);
        u.birds.forEach(b => {
          // a few strong beats, then a short glide with the wings held out
          const d = b.userData, c = (t * 0.35 + d.ph) % 3, beat = c < 2 ? Math.sin(t * d.rate + d.ph) : 0.15;
          d.R.rotation.z = beat * 0.75; d.L.rotation.z = -beat * 0.75;
          b.position.y = d.by - beat * 0.25;
        });
      });
      if (farShip) {
        const a = t * 0.012;
        farShip.group.position.set(Math.cos(a) * 900, 140 + Math.sin(t * 0.2) * 6, Math.sin(a) * 900 - 200);
        farShip.group.rotation.y = -a;
        farShip.update(t, dt);
      }
    },
  };
  return api;
}

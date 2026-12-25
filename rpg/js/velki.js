// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   VELKI — the true beginning. Fyrsti'Vilag at sunset, in the year
   307A: the last Skyfall. Young Tanoc climbs the spire to watch the
   Angels and the Snillers fight, walks out of the north gate toward
   it, and is caught in it.

   A small scene of its own, played before the Beuhk page's world:
   its own sky, ground, colliders and a light third-person walker.
   main.js hands it the renderer, the camera and the input, and
   takes the run back when the air tears open.
   ============================================================ */
import * as THREE from 'three';
import { toon, ramp, addOutline, outlineAll, glowSprite, mistSprite, Particles, paint, waterMaterial, lightPools } from './gfx.js';
import { forgetThinned } from './thin.js';
import { forgetFused, still, stillLoose } from './fuse.js';
import { buildEikar, placeWalker } from './actors.js';
import { clamp, damp, dampAngle, smooth, lerp, mulberry32, orbitPitch, tiltUp, railing } from './util.js';
import * as STORY from './story.js';
import { createCityKit, createCrowd, buildMudFountain, FOLK_LOOKS } from './city.js';
import { createCine } from './cine.js';
import { buildHomeTree, buildForest } from './hometree.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

/* the folk of the sky live in skyfolk.js now; these stay importable from here */
export { buildAngel, buildSniller } from './skyfolk.js';
import { createSkyWar } from './skyfolk.js';
import { Colliders, buildMeadow, MEADOW, drawnGround } from './terrain.js';
import { storyPlanet, storyNight, storyClouds, storyAir } from './storysky.js';
import { REAL } from './foliage.js';
import { crop, cropMat, haystack } from './built.js';
import { createSolids, inColliders, noSolid } from './solid.js';

/* young Tanoc, thirteen, in his own first hat, with nothing in his hands */
export function buildYoungTanoc() {
  return buildEikar({ model: 'tanoc',
    skin: '#8a5a3a', cap: '#4a3020', marking: 0xffb04a, markColor: 0x2a1208, emblem: 0xc89aff, build: 0.92, capTall: 0.66,
    weapon: 'none', flasks: false, leg: 0x4a3420, foot: 0x2a1a0c, beltColor: 0x5a3a1c, tunic: 0x7a5a3a, trim: 0xc89a5a, scale: 0.86,
  });
}

/* ================================================================ */
const VK_TOP = new THREE.Color(0.34, 0.20, 0.36), VK_LOW = new THREE.Color(0.80, 0.42, 0.26);
export function createVelki(ctx) {
  const { camera, keys, touch, CAM, sfx } = ctx;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd08a78, 280, 2600);
  const SUN = V3(-0.9, 0.12, -0.42).normalize();
  let sunK = 0, pools = null; const SUN_DAY = new THREE.Color(0xff9a5a), SUN_LOW = new THREE.Color(0xff5a32);

  /* ---------------- sky: the sun going down, the sky on fire ---------------- */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uT;
      void main(){
        float h = vD.y;
        vec3 top = vec3(0.16,0.09,0.28), mid = vec3(0.78,0.36,0.46), low = vec3(1.0,0.66,0.36);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.18, 0.75, h));
        float s = max(dot(vD, uSun), 0.0);
        c += vec3(1.0,0.62,0.3) * pow(s, 6.0) * 0.6 + vec3(1.0,0.85,0.6) * pow(s, 180.0) * 2.0;
        float north = smoothstep(0.2, 0.9, -vD.z) * smoothstep(-0.05, 0.35, h);
        c += vec3(0.15,0.55,0.55) * north * (0.12 + 0.06 * sin(uT * 2.0 + vD.x * 9.0));
        if (h < 0.0) c = mix(low, vec3(0.3,0.16,0.2), smoothstep(0.0, -0.2, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), skyMat));
  // Xikia and two Kalo low in the east, pale in the dusk
  for (const [x, y, z, r, c] of [[1500, 520, 900, 230, 0x9fc8e8], [1300, 900, -500, 60, 0xe8e0d0], [900, 700, 1400, 40, 0xd8c8b8]]) {
    const m = REAL.on ? storyPlanet(r > 100 ? 'xikia' : 'moon', r, SUN, r > 100 ? null : r) : new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshBasicMaterial({ color: c, fog: false, transparent: true, opacity: 0.7 }));
    m.position.set(x, y, z); scene.add(m);
  }

  const night = REAL.on ? storyNight(scene) : null; if (night) night.opacity = 0.28;   // the first stars, overhead
  const clouds = storyClouds(scene, { n: 24, low: 240, seed: 29, color: 0xffb49a, opacity: 0.85, cover: 0.46 });   // banks of it, lit from below by the going sun
  const hemi = new THREE.HemisphereLight(0xffc0a0, 0x40243a, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xff9a5a, 2.4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const north = new THREE.DirectionalLight(0x7af0e0, 0.5); north.position.set(0, 60, -200); scene.add(north);

  /* ---------------- ground ---------------- */
  const WALL_R = 62, GATE_A = -Math.PI / 2, GATE_W = 0.07;
  /* the land round the city: the sea to the west where the sun goes down, the forest east and south,
     the open plain north where the battle is — and the home trees. The city's own stands in the
     north-east of the wall, half in and half out: the city was built round it, and it is the city's castle. */
  const SEA_Y = -0.8, seaBits = {};
  const SHORE = z => -140 + 18 * Math.sin(z * 0.011) + 10 * Math.sin(z * 0.031 + 1);
  const HOME = { x: 66, z: -40, R: 24, H: 300 };
  // the other home trees, east and south of the old city: every one of them inside the walls, which bow out to take
  // them in (the city grew round its trees), each a town of its own inside its trunk
  const HOMES_OUT = [{ x: 158, z: 44, R: 19, H: 260, seed: 3 }, { x: 104, z: 142, R: 20, H: 280, seed: 5 }, { x: -12, z: 156, R: 18, H: 245, seed: 9 }];
  /* the wall: the old ring, bowed out round each home tree and its roots (the gate, in the north, stays where it was) */
  const WALL_TREES = [{ x: HOME.x, z: HOME.z, rho: 66 }, ...HOMES_OUT.map(T => ({ x: T.x, z: T.z, rho: T.R * 1.75 * 1.6 + 7 }))];
  const WALL_N = 720, wallTab = new Float32Array(WALL_N);
  {
    const raw = new Float32Array(WALL_N);
    for (let i = 0; i < WALL_N; i++) {
      const a = i / WALL_N * TAU, ux = Math.cos(a), uz = Math.sin(a);
      let r = WALL_R;
      for (const T of WALL_TREES) { const along = T.x * ux + T.z * uz, across = T.x * uz - T.z * ux, q = T.rho * T.rho - across * across; if (q > 0) r = Math.max(r, along + Math.sqrt(q)); }
      raw[i] = r;
    }
    for (let i = 0; i < WALL_N; i++) { let m = 0; for (let k = -3; k <= 3; k++) m = Math.max(m, raw[(i + k + WALL_N) % WALL_N]); wallTab[i] = m; }   // a touch of give at the joins
  }
  const wallR = a => { const f = ((a / TAU) % 1 + 1) % 1 * WALL_N, i = Math.floor(f), k = f - i; return wallTab[i % WALL_N] * (1 - k) + wallTab[(i + 1) % WALL_N] * k; };
  const inWalls = (x, z, pad = 0) => Math.hypot(x, z) < wallR(Math.atan2(z, x)) + pad;
  function rawHeight(x, z) {
    const r = Math.hypot(x, z);
    let h = smooth(WALL_R + 6, 130, r) * (2.2 * Math.sin(x * 0.021) + 1.8 * Math.cos(z * 0.017 + 1) + 1.2 * Math.sin((x + z) * 0.033) + 1.5);
    h = Math.max(h, -0.3);
    const sd = x - SHORE(z);                          // the beach, then down under the sea
    if (sd < 40) { const b = smooth(40, 6, sd); h = h * (1 - b) + 0.35 * b; }
    if (sd < 8) h = 0.35 + (-7 - 0.35) * smooth(8, -45, sd);
    return h;
  }
  for (const T of HOMES_OUT) T.g = rawHeight(T.x, T.z);
  let DRAWN = null;   // what's drawn is flat triangles, so once they're laid you stand (and everything is set) on those, not on the smooth curve they were cut from
  function heightAt(x, z) { return DRAWN ? DRAWN(x, z) : landAt(x, z); }
  function landAt(x, z) {
    let h = rawHeight(x, z);
    for (const T of HOMES_OUT) { const d = Math.hypot(x - T.x, z - T.z), RB = T.R * 1.75; if (d < RB * 3) h += (T.g - h) * (1 - smooth(RB * 1.4, RB * 3, d)); }
    return h;
  }
  function forestAt(x, z) {
    const r = Math.hypot(x, z);
    if (r < 92 || inWalls(x, z, 14) || x - SHORE(z) < 75 || fieldAt(x, z)) return 0;
    if (z < -55 && x < 150) return 0;                                  // the open plain north, where the battle is
    const k = Math.max(smooth(80, 135, x), smooth(90, 145, z));
    return k * (0.75 + 0.35 * Math.sin(x * 0.019 + 1) * Math.cos(z * 0.023));
  }
  const FIELDS = [];
  {
    const frng = mulberry32(41), C = [0xc8a84a, 0x8aa040, 0xb89a5a, 0x9a8ab8, 0x7a9a3a, 0xd8b860];
    for (let i = 0; FIELDS.length < 16 && i < 400; i++) {
      const a = frng() * TAU, r = 80 + frng() * 120, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 14 + frng() * 16, d = 10 + frng() * 14, ry = frng() * Math.PI;
      if (z < -50 && Math.abs(x) < 170) continue;                                       // not on the battle plain
      if (x - SHORE(z) < 45 || Math.abs(z - 8) < 8 && x < 0) continue;                  // not on the beach or the harbour road
      if (Math.hypot(x - HOME.x, z - HOME.z) < 70 || inWalls(x, z, w + 10)) continue;
      if (FIELDS.some(f => Math.hypot(f.x - x, f.z - z) < (f.w + w) * 0.7)) continue;
      FIELDS.push({ x, z, w, d, ry, c: C[i % C.length] });
    }
  }
  function fieldAt(x, z) {
    for (const f of FIELDS) { const dx = x - f.x, dz = z - f.z, c = Math.cos(f.ry), s2 = Math.sin(f.ry), lx = dx * c - dz * s2, lz = dx * s2 + dz * c; if (Math.abs(lx) < f.w && Math.abs(lz) < f.d) return f; }
    return null;
  }
  const inHomeZone = (x, z, pad = 0) => Math.hypot(x - HOME.x, z - HOME.z) < HOME.R * 1.75 + 8 + pad;
  {
    const geo = new THREE.PlaneGeometry(1400, 1400, 180, 180); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color();
    const pave = new THREE.Color(0xc8a888), road = new THREE.Color(0xb89878), grass = new THREE.Color(0x7a7a48), dry = new THREE.Color(0x9a7a50);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
      pos.setY(i, heightAt(x, z));
      c.copy(grass).lerp(dry, (Math.sin(x * 0.05) * Math.cos(z * 0.04) + 1) * 0.3);
      const sd = x - SHORE(z);
      if (sd < 34) c.lerp(new THREE.Color(0xd8c09a), smooth(34, 12, sd));
      if (x < -WALL_R && x > SHORE(z) && Math.abs(z - 8) < 3.6) c.lerp(road, 0.85);          // the road down to the harbour
      if (fieldAt(x, z)) c.lerp(new THREE.Color(fieldAt(x, z).c), 0.75);
      if (sd < 4) c.lerp(new THREE.Color(0x8a7a62), smooth(4, -20, sd));
      if (forestAt(x, z) > 0.2) c.lerp(new THREE.Color(0x4a5a30), Math.min(1, forestAt(x, z)) * 0.7);
      if (r < WALL_R + 2) c.copy(pave);
      if (Math.abs(x) < 4.5 && z < 0 && z > -260) c.lerp(road, 0.8);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals(); DRAWN = drawnGround(landAt, [geo]);
    const ground = new THREE.Mesh(geo, paint(new THREE.MeshToonMaterial({ vertexColors: true }), 'land')); ground.receiveShadow = true; scene.add(ground);
    // dry autumn grass over the plain and round the walls: not on the beach, the fields or the roads
    const grows = (x, z) => {
      if (Math.hypot(x, z) > 640 || inWalls(x, z, 5) || x - SHORE(z) < 30 || fieldAt(x, z)) return false;
      if (Math.abs(x) < 5 && z < 0 && z > -260 || x < 0 && Math.abs(z - 8) < 4.2) return false;
      return !HOMES_OUT.some(T => Math.hypot(x - T.x, z - T.z) < T.R * 1.9) && !inHomeZone(x, z);
    };
    buildMeadow(scene, grows, heightAt, ['#a89a4a', '#94944a', '#b8a050', '#8a8c44'], (x, z) => (forestAt(x, z) > 0.2 ? 0.6 : 0.95));
  }

  /* ---------------- colliders: boxes and posts with a top and a bottom ---------------- */
  const solids = [];   // { kind:'box', x, z, hw, hd, y0, y1 } | { kind:'cyl', x, z, r, y0, y1 }
  const box = (x, z, hw, hd, y0, y1) => { const s = { kind: 'box', x, z, hw, hd, y0, y1, on: true }; solids.push(s); return s; };
  const cyl = (x, z, r, y0, y1) => { const s = { kind: 'cyl', x, z, r, y0, y1, on: true }; solids.push(s); return s; };
  const STEP = 0.65, PR = 0.4, PH = 1.5;
  const auto = new Colliders(heightAt);   // and everything else you can see (solid.js), filled once the town is built
  const homeTrees = [];                   // (hollow, and lived in: each one walkable inside by its own rules, hometree.js)
  /* you stand on what's drawn, exactly (the boxes solid.js fitted, `auto`): the solids placed by hand below are for folk, who
     keep to them. They never quite matched what they stood for, and stood out past it into thin air. */
  function groundYou(x, z, y) {
    let g = heightAt(x, z);
    for (const T of homeTrees) g = Math.max(g, T.ground(x, z, y));
    return Math.max(g, auto.ground(x, z, y));
  }
  function groundAt(x, z, y) {
    let g = heightAt(x, z);
    for (const T of homeTrees) g = Math.max(g, T.ground(x, z, y));
    for (const s of solids) {
      if (Math.abs(x - s.x) > 30 || Math.abs(z - s.z) > 30) continue;
      if (!s.on || s.y1 > y + STEP || s.y1 <= g) continue;
      if (s.kind === 'box' ? Math.abs(x - s.x) < s.hw && Math.abs(z - s.z) < s.hd : Math.hypot(x - s.x, z - s.z) < s.r) g = s.y1;
    }
    return g;
  }
  function resolve(p) {
    const you = p === P.pos;
    if (you) auto.resolve(p, PR, PH);   // you: what's drawn, exactly; the folk keep to the solids placed by hand
    if (!you) for (const s of solids) {
      if (Math.abs(p.x - s.x) > 30 || Math.abs(p.z - s.z) > 30) continue;
      if (!s.on || p.y + PH < s.y0 || p.y >= s.y1 - STEP) continue;
      if (s.kind === 'box') {
        const dx = p.x - s.x, dz = p.z - s.z, ox = s.hw + PR - Math.abs(dx), oz = s.hd + PR - Math.abs(dz);
        if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; }
      } else {
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + PR;
        if (d < m) { const k = d > 1e-4 ? m / d : 0; p.x = s.x + (d > 1e-4 ? dx * k : m); p.z = s.z + dz * k; }
      }
    }
    for (const T of homeTrees) T.resolve(p, PR);
    // the city wall, a ring with one gap
    const r = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x);
    const inGap = Math.abs(Math.atan2(Math.sin(a - GATE_A), Math.cos(a - GATE_A))) < GATE_W;
    const WR = wallR(a), half = inGap ? 0.12 : 1.5;   // the wall, as thick as it's drawn; in the gateway, the portcullis while it's down
    if ((!inGap || gateBar.on) && p.y < 9 && r > WR - half - PR && r < WR + half + PR) {
      const to = r < WR ? WR - half - PR : WR + half + PR;
      p.x *= to / r; p.z *= to / r;
    }
    // the edge of the world we built, and the sea's
    if (r > 320) { p.x *= 320 / r; p.z *= 320 / r; }
    if (p.x < SHORE(p.z) + 1) p.x = SHORE(p.z) + 1;
  }
  function solidAt(x, y, z) {
    for (const s of solids) {
      if (Math.abs(x - s.x) > 30 || Math.abs(z - s.z) > 30) continue;
      if (!s.on || y < s.y0 || y > s.y1) continue;
      if (s.kind === 'box' ? Math.abs(x - s.x) < s.hw && Math.abs(z - s.z) < s.hd : Math.hypot(x - s.x, z - s.z) < s.r) return true;
    }
    return y < heightAt(x, z) + 0.2 || homeTrees.some(T => T.solid(x, y, z)) || inColliders(auto, x, y, z);
  }
  // (what solid.js leaves alone as already solid: the land, the home trees' own walls, and itself — not the solids placed by hand
  // for the folk, or what's under them would never be made solid for you)
  const solidYou = (x, y, z) => y < heightAt(x, z) + 0.2 || homeTrees.some(T => T.solid(x, y, z)) || inColliders(auto, x, y, z);

  /* ---------------- the sea, the far country, the forest, and the home trees ---------------- */
  {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(4200, 6400), waterMaterial({ color: 0x3f6494, deep: 0x1c3558, emissive: 0x000000, emissiveIntensity: 0, opacity: 1, scale: 0.6 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(-2190, SEA_Y, 0); sea.receiveShadow = true; scene.add(sea);
    // the sun's road across the water, and a lip of surf along the beach
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(2600, 70), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.32, depthWrite: false }));
    glint.rotation.x = -Math.PI / 2; glint.rotation.z = Math.atan2(SUN.z, SUN.x); glint.position.set(-1450, SEA_Y + 0.05, -650); scene.add(glint);
    const surfPts = []; for (let z = -700; z <= 700; z += 10) surfPts.push(new THREE.Vector3(SHORE(z) + 2, SEA_Y + 0.08, z));
    const surf = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(surfPts), 160, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0xf4e8d8, transparent: true, opacity: 0.7 }));
    surf.scale.y = 0.2; surf.position.y = SEA_Y * 0.8; scene.add(surf); seaBits.surf = surf;
    const far = new THREE.Mesh(new THREE.PlaneGeometry(4100, 6400), toon(0x3e5a32)); far.rotation.x = -Math.PI / 2; far.position.set(1950, -1.6, 0); scene.add(far);
  }
  {
    const frng = mulberry32(911), list = [];
    for (let gx = -700; gx <= 900; gx += 10) for (let gz = -900; gz <= 900; gz += 10) {
      const x = gx + (frng() - 0.5) * 9, z = gz + (frng() - 0.5) * 9, d = forestAt(x, z);
      if (d <= 0 || frng() > d * 0.85) continue;
      if (Math.hypot(x - HOME.x, z - HOME.z) < HOME.R * 4) continue;
      if (HOMES_OUT.some(T => Math.hypot(x - T.x, z - T.z) < T.R * 4.2)) continue;
      const sc = 0.8 + frng() * 0.9, pine = frng() < 0.55;
      list.push([x, z, sc, pine]);
      if (Math.hypot(x, z) < 340) cyl(x, z, 0.5 * sc, heightAt(x, z) - 1, heightAt(x, z) + 10 * sc);
    }
    buildForest(scene, list, { rng: frng, heightAt });
  }
  /* the harbour: two piers, boats at them and out on the water, fishing huts on the sand */
  {
    const wood = toon(0x7a5a3a), hullM = toon(0x8a4a2a), sailM = toon(0xf0e4cc, { side: THREE.DoubleSide });
    for (const [pz, len] of [[-6, 46], [24, 34]]) {
      const sx = SHORE(pz) + 6, deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 4), wood); deck.position.set(sx - len / 2, 1.0, pz); deck.castShadow = deck.receiveShadow = true; addOutline(deck, 0.04); scene.add(deck);
      box(sx - len / 2, pz, len / 2, 2, -3, 1.25);
      for (let k = 0; k <= len; k += 6) for (const s2 of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 6), wood); p.position.set(sx - k, -1.6, pz + s2 * 2); scene.add(p); }
    }
    const boat = (x, z, ry, s2 = 1, sail = false) => {
      const g = new THREE.Group(); g.position.set(x, SEA_Y + 0.1, z); g.rotation.y = ry; g.scale.setScalar(s2); scene.add(g);
      const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), hullM); hull.scale.set(1.5, 1.1, 4.2); hull.rotation.x = Math.PI; hull.position.y = 0.6; g.add(hull); addOutline(hull, 0.05);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 4, 16), wood); rim.scale.set(1.5, 4.2, 1); rim.rotation.x = Math.PI / 2; rim.position.y = 0.6; g.add(rim);
      if (sail) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 5), wood); m.position.y = 4; g.add(m); const sl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5), sailM); sl.position.set(0, 4.4, 0.2); sl.rotation.y = Math.PI / 2; g.add(sl); }
      seaBits.boats = seaBits.boats || []; seaBits.boats.push(g);
    };
    boat(SHORE(-10) - 14, -10.5, 0.1, 1, true); boat(SHORE(-2) - 26, -1.5, -0.2); boat(SHORE(28) - 18, 28.5, 0.3, 1, true); boat(SHORE(19) - 10, 19.5, 0);
    boat(SHORE(-120) - 150, -120, 1.2, 1.4, true); boat(SHORE(90) - 240, 90, -0.8, 1.6, true); boat(SHORE(-260) - 90, -260, 0.4, 1.2, true);
    const hutM = toon(0xc8a878), roofM = toon(0x5a6a7a);
    for (const [z, k] of [[-30, 0], [-18, 1], [44, 2], [56, 3], [70, 4]]) {
      const x = SHORE(z) + 22 + (k % 2) * 5, hb = new THREE.Mesh(new THREE.BoxGeometry(5, 3.4, 4.4), hutM); hb.position.set(x, heightAt(x, z) + 1.7, z); hb.castShadow = true; addOutline(hb, 0.04); scene.add(hb);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.4, 4), roofM); rf.rotation.y = Math.PI / 4; rf.position.set(x, heightAt(x, z) + 4.6, z); addOutline(rf, 0.04); scene.add(rf);
      box(x, z, 2.5, 2.2, heightAt(x, z) - 1, heightAt(x, z) + 3.4);
      // nets drying on poles
      const net = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), toon(0x9a8a6a, { side: THREE.DoubleSide, transparent: true, opacity: 0.8 })); net.position.set(x - 5, heightAt(x, z) + 1.4, z + 2); net.rotation.y = 0.4; scene.add(net);
    }
  }
  /* the countryside: crops in rows, hedges and odd trees, rocks, haystacks, a farmstead or two */
  {
    const crng = mulberry32(77), rows = [], stacks = [], scatter = [], rocks = [];
    for (const f of FIELDS) {
      const c = Math.cos(f.ry), s2 = Math.sin(f.ry);
      for (let lz = -f.d + 1; lz < f.d; lz += 1.6) { const x = f.x + lz * s2, z = f.z + lz * c; const n = Math.ceil((f.w * 2 - 1) / 2.5), w = (f.w * 2 - 1) / n; for (let k = 0; k < n; k++) { const q = (k + 0.5) * w - (f.w - 0.5), h = d => heightAt(x + (q + d) * c, z - (q + d) * s2); rows.push([x + q * c, (h(-w / 2) + h(w / 2)) / 2 + 0.3, z - q * s2, w * 1.03, f.ry, f.c, Math.atan2(h(w / 2) - h(-w / 2), w)]); } }   // (in short lengths that follow the ground: one long bar dived into it and hung over it)
      if (crng() < 0.6) for (let k = 0; k < 3; k++) { const x = f.x + (crng() - 0.5) * f.w, z = f.z + (crng() - 0.5) * f.d; stacks.push([x, heightAt(x, z), z]); }
    }
    for (let gx = -400; gx <= 420; gx += 14) for (let gz = -320; gz <= 420; gz += 14) {
      const x = gx + (crng() - 0.5) * 12, z = gz + (crng() - 0.5) * 12, r = Math.hypot(x, z);
      if (r < WALL_R + 10 || inWalls(x, z, 6) || x - SHORE(z) < 10 || forestAt(x, z) > 0 || fieldAt(x, z) || Math.hypot(x - HOME.x, z - HOME.z) < HOME.R * 3) continue;
      if (Math.abs(x) < 7 && z < 0) continue;
      const north = z < -55 && Math.abs(x) < 150;
      const q = crng();
      if (!north && q < 0.07) scatter.push([x, z, 0.8 + crng() * 0.8, crng() < 0.3]);
      else if (q < (north ? 0.05 : 0.1)) rocks.push([x, heightAt(x, z), z, 0.6 + Math.pow(crng(), 2) * 2.4]);
    }
    const inst = (geo, mat, arr, put) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, arr.length)); m.count = arr.length; const o = new THREE.Object3D(); arr.forEach((v, i) => { put(o, v, m, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
    const cc = new THREE.Color();
    noSolid(inst(REAL.on ? crop({ blades: 14, ears: 5, y0: -0.36, tall: 0.95, row: 0.4, wide: 0.3 }) : new THREE.BoxGeometry(1, 0.7, 0.8), REAL.on ? cropMat() : toon(0xffffff), rows, (o, [x, y, z, w, ry, c, tilt], m, i) => { o.position.set(x, y, z); o.rotation.set(0, ry, tilt); o.scale.set(w, 1, 1); m.setColorAt(i, cc.set(c)); }));   // you wade through it, like grass
    inst(REAL.on ? haystack() : new THREE.CylinderGeometry(1.1, 1.4, 1.8, 8), toon(REAL.on ? 0xffffff : 0xd8b860, { vertexColors: REAL.on }), stacks, (o, [x, y, z]) => { o.position.set(x, y + 0.9, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); });
    inst(new THREE.DodecahedronGeometry(1, 0), toon(0x9a8a7a), rocks, (o, [x, y, z, sc]) => { o.position.set(x, y + sc * 0.25, z); o.rotation.set(crng() * 3, crng() * 3, 0); o.scale.set(sc * 1.3, sc * 0.7, sc); });
    buildForest(scene, scatter, { rng: crng, heightAt });
    for (const [x, z, sc] of scatter) if (Math.hypot(x, z) < 330) cyl(x, z, 0.5 * sc, heightAt(x, z) - 1, heightAt(x, z) + 8 * sc);
    for (const [x, y, z, sc] of rocks) if (sc > 1) cyl(x, z, sc, y - 1, y + sc * 0.6);
  }
  for (const T of HOMES_OUT) homeTrees.push(buildHomeTree(scene, T.x, T.z, T.g, { R: T.R, H: T.H, seed: T.seed, town: 0.8, rootReach: 1.5, doorAt: Math.atan2(-T.z, -T.x) }));
  // the city's own: its roots never reach in over the streets, and its door faces the spire
  const toCity = Math.atan2(-HOME.z, -HOME.x);
  homeTrees.push(buildHomeTree(scene, HOME.x, HOME.z, 0, {
    R: HOME.R, H: HOME.H, seed: 307, town: 1, decks: [0.07, 0.15, 0.24, 0.34, 0.45], doorAt: toCity, rootReach: 1.35,
    banners: [0x8a2a3a, 0xd8a040], rootSkip: a => Math.abs(Math.atan2(Math.sin(a - toCity), Math.cos(a - toCity))) < 1.1,
  }));
  for (const T of homeTrees) for (const c of T.colliders) cyl(c.x, c.z, c.r, c.y0, c.y1);   // the roots and the hearth (the walls are the tree's own)

  /* ---------------- Fyrsti'Vilag ---------------- */
  const rng = mulberry32(307);
  const lamps = [];
  const PLAZA = { x: 0, z: 34 };                      // the little fountain square in the south of the city, where Tanoc starts
  const fixed = [];   // the makes of what never moves
  const kit = createCityKit(scene, { rng, heightAt, box, cyl, palette: 'velki' });
  const HOUSES = [];   // every house built, for the folk who climb onto the roofs to watch
  const RINGS = [18, 28.5, 39, 49.5];
  for (let ring = 0; ring < RINGS.length; ring++) {
    const R = RINGS[ring], n = 9 + ring * 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.37 + rng() * 0.12, x = Math.cos(a) * R, z = Math.sin(a) * R;
      if (Math.abs(x) < 8.5 && z < 0) continue;              // the north road to the gate
      if (Math.abs(x) < 6.5 && z > 0) continue;              // and the south lane
      if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 13) continue;
      if (inHomeZone(x, z, 6)) continue;                     // the home tree's roots
      HOUSES.push(kit.house(x, z, Math.atan2(-x, -z), ring === 0 && i % 3 === 0 ? 'tall' : null));
    }
  }
  // farmsteads by the fields
  for (const f of FIELDS.slice(0, 5)) {
    const x = f.x + Math.cos(f.ry) * (f.w + 6), z = f.z - Math.sin(f.ry) * (f.w + 6);
    if (forestAt(x, z) > 0 || x - SHORE(z) < 30) continue;
    kit.house(x, z, Math.atan2(-x, -z));
  }
  // street furniture: lamps round the ring streets, bunting across them, paving rings
  const STREETS = [12, 23.2, 33.8, 44.3, 56];
  for (const r of STREETS.slice(1)) for (let k = 0; k < Math.round(r / 5); k++) { const a = k / Math.round(r / 5) * TAU + 0.2, x = Math.cos(a) * (r + 2.4), z = Math.sin(a) * (r + 2.4); if (Math.abs(x) < 9 && z < 0) continue; if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 7) continue; if (inHomeZone(x, z, 3)) continue; kit.lampPost(x, z); }
  for (const r of [23.2, 33.8, 44.3]) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.5; if (inHomeZone(Math.cos(a) * r, Math.sin(a) * r, 8)) continue; kit.bunting(V3(Math.cos(a) * (r - 4.5), 6.2, Math.sin(a) * (r - 4.5)), V3(Math.cos(a + 0.12) * (r + 4.5), 6.2, Math.sin(a + 0.12) * (r + 4.5)), 1.2); }
  for (let k = 0; k < 6; k++) kit.bunting(V3(-7, 7.5, -10 - k * 8), V3(7, 7.5, -14 - k * 8), 1.4);     // across the north road, to the gate
  kit.paving(0, 0, STREETS, 0xb8987a); kit.paving(PLAZA.x, PLAZA.z, [4.6, 8.8, 12.2], 0xa88868);
  // the fountain square: a Stryx mud fountain, three stalls, benches
  const fountain = buildMudFountain(scene, PLAZA.x, PLAZA.z, heightAt(PLAZA.x, PLAZA.z), { scale: 0.8, seed: 12 });
  cyl(PLAZA.x, PLAZA.z, 3.9, -1, 0.9);
  [[-9.5, 30, 1.2], [9.5, 31, -1.3], [-7, 42.5, 2.5]].forEach(([x, z, ry], i) => kit.stall(x, z, ry, i));
  for (const [x, z, ry] of [[6, 41, 0.6], [-10, 37, -0.4]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.7), toon(0x8a6a4a)); b.position.set(x, 0.45, z); b.rotation.y = ry; addOutline(b, 0.03); scene.add(b); box(x, z, 1.2, 0.5, -1, 0.5); }
  // potted trees here and there
  for (const [x, z] of [[11, 21], [-11, 21], [13, 46], [-13, 46], [4, -18], [-4, -18], [20, 2], [-20, -4]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.55, 0.9, 10), toon(0xa86a3a)); pot.position.set(x, 0.45, z); addOutline(pot, 0.03); scene.add(pot);
    const tr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 1), toon(0x6a9a3a)); tr.position.set(x, 2.6, z); tr.scale.y = 1.15; addOutline(tr, 0.04); tr.castShadow = true; scene.add(tr);
    const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 6), toon(0x5a3a22)); tk.position.set(x, 1.5, z); scene.add(tk);
    cyl(x, z, 0.75, -1, 0.9);
  }

  /* the spire: a stone needle with a stair winding up its outside */
  const SPIRE_TOP = 27, STEP_R = 4.5, NSTEPS = 48;
  {
    const sm = paint(toon(0xd0b090), 'stone'), dark = paint(toon(0x8a6a50), 'stone'); fixed.push(sm, dark);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.8, 0.6, 32), dark); plinth.position.y = 0.3; plinth.receiveShadow = true; addOutline(plinth, 0.04); scene.add(plinth);
    cyl(0, 0, 6.4, -1, 0.6);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, SPIRE_TOP, 24), sm); core.position.y = SPIRE_TOP / 2; core.castShadow = core.receiveShadow = true; addOutline(core, 0.05); scene.add(core);
    cyl(0, 0, 3.6, -1, SPIRE_TOP);
    for (let k = 1; k < 6; k++) { const band = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.12, 5, 28), dark); band.rotation.x = Math.PI / 2; band.position.y = k * 4.8; scene.add(band); }
    /* it is the city's watchtower, and looks it: a fighting top with a parapet (open where the stair comes up), a
       timber roof on four posts with the watch-fire hung under it, a wooden gallery below the top, arrow slits up the
       shaft, a door at the foot and the city's pennant at the peak */
    const A_TOP = Math.PI / 2 + (NSTEPS - 1) * 0.33, timber = paint(toon(0x6a4428), 'wood'), slate = paint(toon(0x5a2a14), 'shingle');
    const gapAt = a => Math.abs(Math.atan2(Math.sin(a - A_TOP), Math.cos(a - A_TOP))) < 0.5;
    for (let k = 0; k < 20; k++) {
      const a = k / 20 * TAU; if (gapAt(a)) continue;
      const lo = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.7, 0.4), sm); lo.position.set(Math.cos(a) * 3.3, SPIRE_TOP + 0.35, Math.sin(a) * 3.3); lo.rotation.y = -a + Math.PI / 2; lo.castShadow = true; scene.add(lo);
      if (k % 2 === 0) { const me = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.4), sm); me.position.set(Math.cos(a) * 3.3, SPIRE_TOP + 0.97, Math.sin(a) * 3.3); me.rotation.y = lo.rotation.y; scene.add(me); }
      cyl(Math.cos(a) * 3.35, Math.sin(a) * 3.35, 0.36, SPIRE_TOP - 0.2, SPIRE_TOP + 0.75);
    }
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, px = Math.cos(a) * 2.9, pz = Math.sin(a) * 2.9;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), timber); post.position.set(px, SPIRE_TOP + 1.7, pz); post.rotation.y = -a; scene.add(post);
      cyl(px, pz, 0.16, SPIRE_TOP, SPIRE_TOP + 3.4);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3, 16), slate); roof.position.y = SPIRE_TOP + 4.9; roof.castShadow = true; scene.add(roof);
    const eave = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.12, 5, 24), timber); eave.rotation.x = Math.PI / 2; eave.position.y = SPIRE_TOP + 3.45; scene.add(eave);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6), timber); mast.position.y = SPIRE_TOP + 7.6; scene.add(mast);
    const penn = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), toon(0xd8a040, { side: THREE.DoubleSide })); penn.geometry.translate(0.75, 0, 0); penn.position.set(0, SPIRE_TOP + 8.5, 0); penn.userData.pennant = true; scene.add(penn);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.3, 10), toon(0x3a3438)); bowl.position.y = SPIRE_TOP + 2.75; scene.add(bowl);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, ch = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 4), toon(0x3a3438)); ch.position.set(Math.cos(a) * 0.3, SPIRE_TOP + 3.2, Math.sin(a) * 0.3); scene.add(ch); }
    const tip = glowSprite(0xffb060, 2.6, 0.95); tip.position.y = SPIRE_TOP + 3.05; scene.add(tip); lamps.push(tip);
    // the gallery: a timber walk hung out round the shaft under the fighting top, on brackets
    const gal = new THREE.Mesh(new THREE.TorusGeometry(3.75, 0.3, 6, 28), timber); gal.rotation.x = Math.PI / 2; gal.scale.z = 0.7; gal.position.y = SPIRE_TOP - 0.45; scene.add(gal);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.1, br = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.3, 0.5), timber); br.position.set(Math.cos(a) * 3.62, SPIRE_TOP - 1.2, Math.sin(a) * 3.62); br.rotation.y = -a + Math.PI / 2; scene.add(br); }
    // arrow slits, and the door at the foot (away from where the stair starts)
    const slitM = new THREE.MeshBasicMaterial({ color: 0x1a120c });
    for (let y = 5; y < SPIRE_TOP - 3; y += 4.8) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + y * 0.21, sl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.12), slitM); sl.position.set(Math.cos(a) * 3.6, y + 2.4, Math.sin(a) * 3.6); sl.rotation.y = -a + Math.PI / 2; scene.add(sl); }
    { const a = -Math.PI * 0.2, door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.25), timber); door.position.set(Math.cos(a) * 3.72, 1.85, Math.sin(a) * 3.72); door.rotation.y = -a + Math.PI / 2; scene.add(door);
      const lint = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 0.4), dark); lint.position.set(Math.cos(a) * 3.74, 3.25, Math.sin(a) * 3.74); lint.rotation.y = door.rotation.y; scene.add(lint); }
    const stepGeo = new THREE.BoxGeometry(1.9, 0.5, 1.9);
    for (let i = 0; i < NSTEPS; i++) {
      const a = Math.PI / 2 + i * 0.33, x = Math.cos(a) * STEP_R, z = Math.sin(a) * STEP_R, top = 0.6 + 0.55 * (i + 1);
      const st = new THREE.Mesh(stepGeo, dark); st.position.set(x, top - 0.25, z); st.rotation.y = -a; st.castShadow = st.receiveShadow = true; addOutline(st, 0.03); scene.add(st);
      box(x, z, 0.95, 0.95, top - 0.5, top);
    }
    // a hand-rail round the outside of the stair, all the way up: iron posts and a rail (posts closer than you are wide, to the colliders)
    {
      const RR = STEP_R + 0.85, pts = [];
      for (let i = 0; i < NSTEPS; i++) { const a = Math.PI / 2 + i * 0.33; pts.push([Math.cos(a) * RR, 0.6 + 0.55 * (i + 1), Math.sin(a) * RR]); }
      const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dark, NSTEPS * 3), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dark, NSTEPS);
      const o = new THREE.Object3D(); let np = 0, nb = 0;
      const set = (m, i, x, y, z, sx, sy, sz, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
      railing(pts, {
        post: (x, y, z, h) => set(posts, np++, x, y + h / 2, z, 0.1, h, 0.1),
        bar: (x, y, z, len, ry, rz) => set(bars, nb++, x, y, z, len, 0.1, 0.12, ry, rz),
        col: (x, z, hw, hd, ang, y0, y1) => { for (const k of [-0.5, 0, 0.5]) cyl(x + Math.cos(ang) * hw * k * 2, z - Math.sin(ang) * hw * k * 2, 0.12, y0, y1); },
      });
      posts.count = np; bars.count = nb;
      for (const m of [posts, bars]) { m.castShadow = true; scene.add(m); }
    }
  }
  /* the wall, its gate, and the gate's towers */
  const gateBar = { on: true };   // the warden keeps you inside until you've seen it from the top
  const portcullis = new THREE.Group();
  {
    const wm = paint(toon(0xb8987a), 'brick'); fixed.push(wm);   // the city wall is brick, crisp-cornered
    // segment by segment round its whole bowed line, each sat on the ground where it stands
    const pts = []; for (let a = 0; a < TAU - 1e-6;) { const r = wallR(a); pts.push(a); a += Math.min(0.08, 6.2 / r); }
    pts.forEach((a, i) => {
      const b = i + 1 < pts.length ? pts[i + 1] : TAU, m = (a + b) / 2, da = Math.atan2(Math.sin(m - GATE_A), Math.cos(m - GATE_A));
      if (Math.abs(da) < GATE_W + 0.02) return;
      const ra = wallR(a), rb = wallR(b), ax = Math.cos(a) * ra, az = Math.sin(a) * ra, bx = Math.cos(b) * rb, bz = Math.sin(b) * rb;
      const cx = (ax + bx) / 2, cz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az), gy = Math.min(heightAt(ax, az), heightAt(bx, bz), heightAt(cx, cz));
      const seg = new THREE.Mesh(new THREE.BoxGeometry(3, 9 + 3, len + 0.4), wm);
      seg.position.set(cx, gy + 4.5 - 1.5, cz); seg.rotation.y = Math.atan2(bx - ax, bz - az); seg.castShadow = seg.receiveShadow = true; scene.add(seg);
      if (i % 2 === 0) { const cr = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, 1.4), wm); const ox = Math.cos(m), oz = Math.sin(m); cr.position.set(cx + ox * 1.2, gy + 9.6, cz + oz * 1.2); cr.rotation.y = seg.rotation.y; scene.add(cr); }   // merlons on the outer edge: the walk behind them is clear
      if (i % 26 === 13) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 13, 12), wm); tw.position.set(cx, gy + 6.5, cz); addOutline(tw, 0.05); scene.add(tw); const tc = new THREE.Mesh(new THREE.ConeGeometry(3, 3.6, 12), toon(0x5a2a14)); tc.position.set(cx, gy + 14.8, cz); addOutline(tc, 0.04); scene.add(tc); }
    });
    for (const s of [-1, 1]) {
      const a = GATE_A + s * (GATE_W + 0.045), x = Math.cos(a) * WALL_R, z = Math.sin(a) * WALL_R;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 14, 14), wm); tw.position.set(x, 7, z); tw.castShadow = true; addOutline(tw, 0.05); scene.add(tw);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4, 14), toon(0x5a2a14)); cap.position.set(x, 16, z); addOutline(cap, 0.04); scene.add(cap);
      cyl(x, z, 2.7, -1, 16);
      const lamp = glowSprite(0xffa050, 3, 0.9); lamp.position.set(x - s * 2.8, 6, z + 3); scene.add(lamp); lamps.push(lamp);
    }
    const arch = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 3.2), wm); arch.position.set(0, 10.2, -WALL_R); addOutline(arch, 0.04); scene.add(arch);
    // the portcullis, down across the gateway until the warden draws it up: what holds you in is a thing you can see
    const iron = toon(0x2e2a28), gy = heightAt(0, -WALL_R), span = Math.sin(GATE_W) * WALL_R * 2 + 0.6;
    for (let x = -span / 2; x <= span / 2 + 1e-6; x += 0.55) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 9.2, 0.14), iron); b.position.set(x, gy + 4.4, -WALL_R); portcullis.add(b); }
    for (const y of [1.2, 4.4, 7.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(span, 0.16, 0.18), iron); b.position.set(0, gy + y, -WALL_R); portcullis.add(b); }
    for (const m of [...portcullis.children]) addOutline(m, 0.02);
    scene.add(portcullis); still(portcullis);
  }
  /* banners on the wall, streaming toward the battle */
  const banners = [];
  let pennant = null; scene.traverse(o => { if (o.userData.pennant) pennant = o; });
  for (let i = 0; i < 10; i++) {
    const a = GATE_A + (i - 4.5) * 0.18; if (Math.abs(a - GATE_A) < 0.1) continue;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2), toon(i % 2 ? 0x8a2a3a : 0xd8a040, { side: THREE.DoubleSide }));
    b.position.set(Math.cos(a) * (WALL_R - 1.7), 7, Math.sin(a) * (WALL_R - 1.7)); b.rotation.y = -a + Math.PI / 2; b.userData.ph = i; scene.add(b); banners.push(b);
    b.geometry.translate(0, -1.6, 0); b.position.y = 8.6;   // hung by its top edge from a pole on the wall, not adrift in the air
    { const pole = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.1), toon(0x4a2a14)); pole.position.set(b.position.x, 8.62, b.position.z); pole.rotation.y = b.rotation.y; scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.6), toon(0x4a2a14)); arm.position.set(b.position.x + Math.cos(a) * 0.25, 8.62, b.position.z + Math.sin(a) * 0.25); arm.rotation.y = -a + Math.PI / 2; scene.add(arm); }
  }

  /* ---------------- people: the watching city, the warden, the Ahoac ---------------- */
  const LOOKS = [
    { skin: '#a8743e', cap: '#5a3018', tunic: 0x5a6a8a }, { skin: '#c08a52', cap: '#3a2414', tunic: 0x8a4a3a },
    { skin: '#9a6a40', cap: '#6a4020', tunic: 0x4a7a5a }, { skin: '#b07a48', cap: '#4a2a18', tunic: 0x7a6a4a },
  ];
  const folk = [];
  function person(x, z, look, o = {}) {
    const a = buildEikar(Object.assign({ weapon: 'none', flasks: false, scale: 0.95 + rng() * 0.12 }, look, o));
    a.root.position.set(x, groundAt(x, z, 50), z); a.root.rotation.y = Math.atan2(-x * 0.2, -1 - z * 0.002); scene.add(a.root);
    const p = { a, pos: a.root.position, ph: rng() * 10, look: rng() < 0.7 };
    folk.push(p); return p;
  }
  /* the city's own folk, out to watch the sky: they keep to the streets, gather where they can see north, sit on the fountain, mind stalls */
  const BATTLE_LOOK = [0, -160];
  const spots = [];
  for (const r of [44.3, 56]) for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k / 8 - 0.5) * 1.6; if (Math.abs(Math.cos(a) * r) < 9 || inHomeZone(Math.cos(a) * r, Math.sin(a) * r, 4)) continue; spots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, look: BATTLE_LOOK, kind: 'watch' }); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; spots.push({ x: PLAZA.x + Math.cos(a) * 4.8, z: PLAZA.z + Math.sin(a) * 4.8, look: [PLAZA.x, PLAZA.z], kind: 'sit' }); }
  for (const [x, z] of [[-6, 27], [7, 38], [-4, 44]]) for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; spots.push({ x: x + Math.cos(a) * 0.9, z: z + Math.sin(a) * 0.9, look: [x, z], kind: 'chat' }); }
  const crowd = createCrowd({
    scene, rng, groundAt, C: { x: 0, z: 0 },
    resolve: q => { const y = q.y; q.y = 0.2; resolve(q); q.y = y; },
    streets: STREETS.slice(1, 3).map(r => ({ r })), roads: [{ a: -Math.PI / 2 }, { a: Math.PI / 2 }], spots,
  });
  for (let i = 0; i < 34; i++) {
    const r = STREETS[1 + (i % 2)], a = rng() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const p = crowd.spawn(FOLK_LOOKS[i % FOLK_LOOKS.length], V3(x, 0, z));
    if (i < 12) { const sp = spots[i]; p.pos.set(sp.x, 0, sp.z); p.spot = sp; p.wait = 4 + rng() * 10; p.look = V3(sp.look[0], 0, sp.look[1]); }
  }
  // stallkeepers
  for (const [x, z, ry] of [[-9.5, 30, 1.2], [9.5, 31, -1.3], [-7, 42.5, 2.5]]) { const p = crowd.spawn(FOLK_LOOKS[(x * 7 | 0) & 7], V3(x - Math.sin(ry) * 1.3, 0, z - Math.cos(ry) * 1.3)); p.fixed = true; p.look = V3(PLAZA.x, 0, PLAZA.z); }
  /* up on the roofs: half the city has climbed up to watch (simple sitting figures, a handful of draws for all of them) */
  {
    const list = [];
    for (const h of HOUSES) { if (!h || h.top == null || rng() < 0.35) continue; const n = 1 + Math.floor(rng() * 3); for (let k = 0; k < n; k++) list.push({ x: h.x + Math.cos(h.ry) * (k - (n - 1) / 2) * 0.9, y: h.top - 0.15, z: h.z - Math.sin(h.ry) * (k - (n - 1) / 2) * 0.9 }); }
    const N = Math.max(1, Math.min(list.length, 90)), o = new THREE.Object3D(), c = new THREE.Color();
    const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.17, 0.3, 3, 8), toon(0xffffff), N), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), toon(0xffffff), N), caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.145, 10, 6, 0, TAU, 0, Math.PI / 2), toon(0xffffff), N);
    const TUN = [0x5a6a8a, 0x8a4a3a, 0x4a7a5a, 0x7a6a4a, 0x9a5a7a, 0xb87a2a], SK = ['#a8743e', '#c08a52', '#9a6a40', '#b07a48'];
    for (let i = 0; i < Math.min(N, list.length); i++) {
      const q = list[i];
      o.rotation.set((rng() - 0.5) * 0.3, 0, 0); o.scale.setScalar(0.9 + rng() * 0.25);
      o.position.set(q.x, q.y + 0.32, q.z); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix); bodies.setColorAt(i, c.set(TUN[i % TUN.length]));
      o.position.set(q.x, q.y + 0.74, q.z); o.updateMatrix(); heads.setMatrixAt(i, o.matrix); heads.setColorAt(i, c.set(SK[i % SK.length]));
      o.position.set(q.x, q.y + 0.79, q.z); o.updateMatrix(); caps.setMatrixAt(i, o.matrix); caps.setColorAt(i, c.set(i % 3 ? 0x4a2a18 : 0x5a3018));
    }
    for (const m of [bodies, heads, caps]) { m.count = Math.min(N, list.length); m.userData.keepFacets = true; scene.add(m); }
  }
  /* the wall is manned: spearmen walking their lengths of it, archers standing to at the gate, a ballista either side */
  const SOLDIER = { skin: '#9a6a40', cap: '#2a2a30', tunic: 0x4a4a5a, trim: 0xb8a070, leg: 0x3a3a44 };
  for (let k = 0; k < 8; k++) {
    const a0 = GATE_A + (k < 4 ? -1 : 1) * (0.2 + (k % 4) * 0.42), sp = person(0, 0, SOLDIER, { weapon: 'spear', build: 1.1, seed: 'w' + k });
    sp.look = false; sp.armed = true; sp.patrol = { a: a0, a0: a0 - 0.16, a1: a0 + 0.16, dir: k % 2 ? 1 : -1, r: wallR(a0) };
  }
  for (const d of [-0.13, 0.13, -0.3, 0.3, -0.48, 0.48]) {
    const a = GATE_A + d, r = wallR(a), ar = person(Math.cos(a) * r, Math.sin(a) * r, SOLDIER, { weapon: 'bow', build: 1.05, seed: 'a' + d });
    ar.look = false; ar.armed = true; ar.pos.y = heightAt(ar.pos.x, ar.pos.z) + 9; ar.a.root.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
  }
  for (const d of [-0.21, 0.21]) {
    const a = GATE_A + d, r = wallR(a) - 0.4, bx = Math.cos(a) * r, bz = Math.sin(a) * r, g = new THREE.Group(), wd = paint(toon(0x6a4428), 'wood'), iron = toon(0x4a4a52);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 2.6), wd); bed.position.y = 1.0; bed.rotation.x = -0.28; g.add(bed);
    for (const q of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.2), wd); arm.position.set(q * 0.7, 1.3, 0.95); arm.rotation.y = q * 0.45; g.add(arm); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), wd); leg.position.set(q * 0.45, 0.5, -0.3); leg.rotation.z = q * 0.25; g.add(leg); }
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), iron); bolt.rotation.x = Math.PI / 2 - 0.28; bolt.position.set(0, 1.28, 0.3); g.add(bolt);
    const cord = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.03, 0.03), toon(0xd8c8a0)); cord.position.set(0, 1.2, 0.35); g.add(cord);
    g.position.set(bx, heightAt(bx, bz) + 9, bz); g.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); g.scale.setScalar(1.25); scene.add(g);
  }
  /* storm round the war in the air: banks of dark cloud heaped about it, lit from inside when something strikes */
  const stormLights = [];
  {
    for (let k = 0; k < 46; k++) {
      const m = mistSprite([0x2e3642, 0x3a4350, 0x454a5c, 0x28303a][k % 4], 150 + rng() * 170, 60 + rng() * 60, 0.55 + rng() * 0.3);
      m.position.set((rng() - 0.5) * 520, 30 + rng() * 120, -260 + (rng() - 0.5) * 220); m.material.fog = false; scene.add(m);
    }
    for (let k = 0; k < 4; k++) { const L = glowSprite(k % 2 ? 0xbfe8ff : 0xfff0c0, 150, 0); L.position.set(0, 80, -220); L.material.fog = false; scene.add(L); stormLights.push({ m: L, t: 0 }); }
  }
  /* ships standing in to the harbour: hulls, two masts, sails catching the last of the sun */
  {
    const hullM = paint(toon(0x5a3a22), 'wood'), sailM = toon(0xf0e0c0, { side: THREE.DoubleSide }), list = seaBits.boats || (seaBits.boats = []);
    for (const [x, z, ry, sc] of [[-300, -60, 0.4, 1.5], [-380, 70, -0.3, 1.9], [-250, 170, 1.1, 1.2], [-470, -180, 0.8, 2.2], [-210, -190, -0.9, 1.1]]) {
      if (x > SHORE(z) - 40) continue;
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, TAU, Math.PI / 2, Math.PI / 2), hullM); hull.scale.set(2.2, 2.4, 7.5); hull.position.y = 1.0; g.add(hull);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 12.5), hullM); deck.position.y = 1.0; g.add(deck);
      const castle = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 3), hullM); castle.position.set(0, 1.9, -5); g.add(castle);
      for (const [mz, mh] of [[1.5, 13], [-2.6, 10]]) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, mh, 6), hullM); mast.position.set(0, 1 + mh / 2, mz); g.add(mast);
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(6.4, mh * 0.62, 4, 3), sailM); const sp = sail.geometry.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.9 * Math.cos(sp.getX(i) / 3.2 * Math.PI / 2)); sail.geometry.computeVertexNormals();
        sail.position.set(0, 1 + mh * 0.62, mz + 0.2); g.add(sail);
        const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.8, 5), hullM); yard.rotation.z = Math.PI / 2; yard.position.set(0, 1 + mh * 0.93, mz); g.add(yard);
      }
      g.position.set(x, SEA_Y + 0.1, z); g.rotation.y = ry; g.scale.setScalar(sc); scene.add(g); list.push(g);
    }
  }
  const warden = person(6.5, -54, { skin: '#9a6a40', cap: '#3a2a1a', tunic: 0x4a4a5a, trim: 0xb8a070 }, { weapon: 'spear', build: 1.15, scale: 1.05 });
  warden.look = false; warden.armed = true;
  const crew = [-2.5, 0, 2.5].map((x, i) => {
    const p = person(x, -30 - i * 2, { skin: '#b07a48', cap: '#3a2414', tunic: 0xb87a2a, trim: 0xffd060, leg: 0x6a4a20 }, { build: 1.1, cape: 0x9a3a1a });
    p.look = false; p.run = false; p.delay = i * 0.5; return p;
  });

  /* ---------------- the battle in the north ---------------- */
  const BATTLE = V3(0, 0, -160);
  let war = null;   // made once the particles exist, below
  const flash = (x, y, z, size, color, life) => war && war.flash(V3(x, y, z), size, color, life);

  /* ---------------- particles and post ---------------- */
  const particles = new Particles(scene, 4500);
  war = createSkyWar({ scene, particles, center: V3(BATTLE.x, 46, BATTLE.z), spread: [230, 44, 150], count: 12, size: [2.6, 4.2], vis: 0.1,
    onBlink: p => { if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 160) sfx.blink(); } });
  const cine = createCine(camera, { blocked: (x, y, z) => solidAt(x, y, z) });
  const composer = ctx.makeComposer(scene);
  function resize() { particles.setScale(innerHeight * Math.min(devicePixelRatio, 1.75) * 0.9); }
  resize();

  /* ---------------- Tanoc ---------------- */
  const tanoc = buildYoungTanoc(); scene.add(tanoc.root);
  const P = { pos: V3(2.5, 0, 46), vel: V3(), yaw: Math.PI, onGround: true, coyote: 0, jumpBuf: 0, stepPh: 0 };
  /* the Ahoac glide cloak, once the captain has given it: he wears it from the shoulders, and gliding it's his wing —
     arms flung out, the cloth stretched between them (actors.js does the cape and the pose) */
  let hasCloak = ctx.at === 'spire';
  const CLOAK = 0x9a3a1a;
  if (hasCloak) tanoc.setCape(CLOAK);
  P.pos.y = groundYou(P.pos.x, P.pos.z, 5);
  CAM.yaw = 0; CAM.pitch = 0.18;
  const camPos = V3(2.5, 4, 54), camTgt = V3();

  /* ---------------- the beat of it ---------------- */
  /* the afternoon first (unless a reload already saw it): supper for the gate crew, and their drill */
  let stage = ctx.at === 'spire' ? 'spire' : 'home', t = 0, outT = 0, said = 0, barkI = 0, shake = 0, done = false, caughtT = -1, tear = null;
  const B4 = STORY.PROLOGUE.before;
  const beacon = glowSprite(0xffd27a, 3, 0.9); scene.add(beacon);
  const captain = crew[1];
  function setBeacon() {
    if (stage === 'spire') beacon.position.set(0, SPIRE_TOP + 1.6, 0);
    else if (stage === 'gate') beacon.position.set(0, 3, -WALL_R - 6);
    else if (stage === 'home') beacon.position.set(captain.pos.x, captain.pos.y + 2.4, captain.pos.z);
    beacon.visible = stage === 'spire' || stage === 'gate' || stage === 'home';
  }
  setBeacon();
  if (stage === 'spire') ctx.objective(STORY.PRO_OBJ.spire, 'WASD to move · Shift to run · Space to jump');
  else ctx.objective(B4.basketObj, 'WASD to move · Shift to run · Space to jump');
  // Odda, who keeps the foundling house where he lives, by its door; and the basket he carries up to the gate
  const mother = person(5.2, 49.5, { skin: '#9a6a40', cap: '#3a2414', tunic: 0x8a5a6a, trim: 0xd8b080 }, { scale: 1.0 });
  mother.look = false; mother.a.root.rotation.y = Math.atan2(P.pos.x - 5.2, P.pos.z - 49.5);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.3, 10), toon(0xb8884a)); basket.position.set(0.32, 0.95, 0.22); addOutline(basket, 0.02);
  if (stage === 'home') tanoc.root.add(basket);
  /* the drill: practice sparks dropped from the gate tower, each landing where its shadow is */
  const DR = { n: 0, thrown: 0, next: 1.2, sparks: [], told: 0 };
  function startDrill() {
    stage = 'drill'; setBeacon(); tanoc.root.remove(basket);
    DR.n = 0; DR.thrown = 0; DR.next = 1.5;
    ctx.objective(B4.drillObj(0), B4.drillHint);
  }
  function drillTick(dt) {
    DR.next -= dt;
    if (DR.next <= 0 && DR.thrown < 8) {
      DR.next = 1.9; DR.thrown++;
      const a = rng() * TAU, r = 2.5 + rng() * 4.5, x = clamp(P.pos.x + P.vel.x * 0.6 + Math.cos(a) * r, -7, 7), z = clamp(P.pos.z + P.vel.z * 0.6 + Math.sin(a) * r, -27, -12), g = groundAt(x, z, 5);
      const ball = glowSprite(0xffc070, 1.6, 0.95); ball.position.set(x, g + 22, z); scene.add(ball);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 20), new THREE.MeshBasicMaterial({ color: 0x1a0c08, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, g + 0.06, z); scene.add(ring);
      DR.sparks.push({ ball, ring, x, z, g, t: 0, fall: 2.1 });
    }
    for (let i = DR.sparks.length - 1; i >= 0; i--) {
      const sp = DR.sparks[i]; sp.t += dt; const k = Math.min(1, sp.t / sp.fall);
      sp.ball.position.y = lerp(sp.g + 22, sp.g + 1.5, k * k); sp.ring.scale.setScalar(1.4 - k * 0.5); sp.ring.material.opacity = 0.25 + k * 0.5;
      if (k >= 1) {
        const got = Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < 1.7;
        if (got) { DR.n++; sfx.core(); particles.burst(sp.x, sp.g + 1.5, sp.z, 24, { color: 0xffd080, speed: 4, size: 0.4, life: 0.6 }); ctx.bark('tanoc', B4.caught[Math.min(4, DR.n - 1)], 1.8); }
        else { sfx.slam(); particles.burst(sp.x, sp.g + 0.2, sp.z, 18, { color: 0xffa040, speed: 5, size: 0.35, life: 0.5, gravity: -8 }); ctx.bark('captain', B4.missed[DR.told++ % B4.missed.length], 2); }
        scene.remove(sp.ball); scene.remove(sp.ring); DR.sparks.splice(i, 1);
        ctx.objective(B4.drillObj(DR.n), B4.drillHint);
        if (DR.n >= 5) {
          for (const q of DR.sparks) { scene.remove(q.ball); scene.remove(q.ring); } DR.sparks.length = 0;
          stage = 'drilled';
          ctx.say(B4.done, () => { stage = 'leaving'; ctx.objective(B4.leaveObj, B4.leaveHint); });   // sent home: he has to turn and go
          return;
        }
      }
    }
    if (DR.thrown >= 8 && !DR.sparks.length && DR.n < 5) { DR.n = 0; DR.thrown = 0; DR.next = 2.5; ctx.say(B4.again, () => ctx.objective(B4.drillObj(0), B4.drillHint)); }
  }

  function startGateStage() {
    stage = 'gate'; gateBar.on = false; portcullis.visible = false; setBeacon();   // (the warden draws the gate up)
    crew.forEach(c => { c.run = true; });
    ctx.objective(STORY.PRO_OBJ.gate, 'Walk out of the north gate. Nobody can make you.');
  }
  function topReached() {
    stage = 'top';
    // turn him to face the north gate and the battle beyond it
    P.pos.x = 0; P.pos.z = -2.6; P.yaw = Math.PI; CAM.yaw = 0; CAM.pitch = 0.08;   // round to the north rail, so nothing stands in the way
    // while he looks, the camera does too: round the spire's crown, out over the city, at the war in the air
    const top = V3(0, SPIRE_TOP + 1.6, -2.6);
    cine.play([{ dur: 999, cam: (k, tt) => {
      const a = -Math.PI / 2 + Math.sin(tt * 0.12) * 0.9, r = 7 + Math.sin(tt * 0.2) * 2;
      return { p: V3(Math.cos(a) * r, SPIRE_TOP + 3 + Math.sin(tt * 0.3), Math.sin(a) * r * -1 + 4), l: V3(BATTLE.x + Math.sin(tt * 0.15) * 40, 40, BATTLE.z) };
    } }], null, { bars: false });
    war.fighters.forEach((f, i) => setTimeout(() => war.reveal(f, 0.9), 1500 + i * 1700));
    ctx.say(STORY.PROLOGUE.top, () => { cine.stop(); startGateStage(); });
  }

  function interact() {
    if (stage === 'home' && captain.pos.distanceTo(P.pos) < 4) { ctx.say(B4.crew, () => startDrill()); return; }
    if (mother.pos.distanceTo(P.pos) < 3) { ctx.say([['mother', stage === 'home' ? 'Straight there, straight back. Go on.' : 'Home before the first spark, Tanoc.']]); return; }
    if (warden.pos.distanceTo(P.pos) < 3.5) { ctx.say(STORY.PROLOGUE.guard); return; }
    for (const c of crew) if (!c.run && c.pos.distanceTo(P.pos) < 3.2) { ctx.say(STORY.PROLOGUE.ahoac); return; }
  }
  function prompt() {
    if (stage === 'home' && captain.pos.distanceTo(P.pos) < 4) return B4.talkCrew;
    if (mother.pos.distanceTo(P.pos) < 3) return 'Talk to Odda';
    if (warden.pos.distanceTo(P.pos) < 3.5) return 'Talk to the gate warden';
    for (const c of crew) if (!c.run && c.pos.distanceTo(P.pos) < 3.2) return 'Talk to the Ahoac';
    return null;
  }
  function jump() { P.jumpBuf = 0.15; }

  function caught() {
    if (stage === 'caught') return;
    stage = 'caught'; caughtT = 0; beacon.visible = false;
    tear = glowSprite(0xffffff, 1, 1); tear.position.set(P.pos.x - Math.sin(P.yaw) * -2, P.pos.y + 1.4, P.pos.z - Math.cos(P.yaw) * -2); scene.add(tear);
    sfx.duat(); sfx.roar();
  }

  /* ---------------- per-frame ---------------- */
  function updatePlayer(dt, playing) {
    // input, relative to the camera
    let ix = 0, iz = 0;
    if (playing && stage !== 'caught') {
      if (keys.KeyW || keys.ArrowUp) iz += 1; if (keys.KeyS || keys.ArrowDown) iz -= 1;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
      if (touch && touch.on) { ix += touch.move.x; iz += touch.move.y; }
    }
    const len = Math.hypot(ix, iz);
    const fx = -Math.sin(CAM.yaw), fz = -Math.cos(CAM.yaw), rx = -fz, rz = fx;
    let wx = 0, wz = 0;
    if (len > 0.08) { const k = Math.min(1, len) / len; wx = (fx * iz + rx * ix) * k; wz = (fz * iz + rz * ix) * k; }
    const run = keys.ShiftLeft || keys.ShiftRight;
    const sp = (run ? 8.6 : 4.8) * Math.min(1, Math.hypot(wx, wz) || 0);
    const acc = P.onGround ? 14 : 4;
    P.vel.x = damp(P.vel.x, wx * (run ? 8.6 : 4.8), acc, dt); P.vel.z = damp(P.vel.z, wz * (run ? 8.6 : 4.8), acc, dt);
    if (len > 0.08) P.yaw = dampAngle(P.yaw, Math.atan2(wx, wz), 12, dt);
    // jump and fall
    P.jumpBuf -= dt; P.coyote -= dt;
    if (P.jumpBuf > 0 && (P.onGround || P.coyote > 0) && playing && stage !== 'caught') { P.vel.y = 9.2; P.onGround = false; P.coyote = 0; P.jumpBuf = 0; sfx.jump(); }
    P.vel.y -= 26 * dt;
    // the Ahoac cloak: hold Space on the way down and it takes the wind
    const gliding = hasCloak && playing && stage !== 'caught' && keys.Space && !P.onGround && P.vel.y < 0;
    if (gliding) {
      P.vel.y = Math.max(P.vel.y, -2.3);
      const gx = len > 0.08 ? wx : Math.sin(P.yaw), gz = len > 0.08 ? wz : Math.cos(P.yaw), gl = Math.hypot(gx, gz) || 1;
      P.vel.x = damp(P.vel.x, gx / gl * 9.5, 3, dt); P.vel.z = damp(P.vel.z, gz / gl * 9.5, 3, dt);
    }
    P.gliding = gliding;
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    resolve(P.pos);
    P.pos.y += P.vel.y * dt;
    const g = groundYou(P.pos.x, P.pos.z, P.pos.y);
    if (P.pos.y <= g + 0.02 && P.vel.y <= 0) {
      if (!P.onGround && P.vel.y < -8) sfx.land();
      P.pos.y = g; P.vel.y = 0; P.onGround = true; P.coyote = 0.12;
    } else if (P.onGround && P.pos.y - g < STEP && P.vel.y <= 0) { P.pos.y = g; P.vel.y = 0; }   // walking down a stair
    else P.onGround = false;
    const speed = Math.hypot(P.vel.x, P.vel.z);
    if (P.onGround && speed > 1) { P.stepPh += dt * speed * 0.55; if (P.stepPh > 1) { P.stepPh = 0; sfx.step(); } }
    placeWalker(tanoc.root, P, dt); tanoc.root.rotation.y = P.yaw;
    tanoc.animate(dt, { speed, onGround: P.onGround, t, glide: !!P.gliding });
    return sp;
  }

  const camWant = V3(); let camInit = false, camReach = null;
  function updateCamera(dt) {
    const onSpire = Math.hypot(P.pos.x, P.pos.z) < 8 && P.pos.y > 2;
    const want = onSpire ? 5.2 : 6.5;
    camWant.set(P.pos.x, P.pos.y + 1.5, P.pos.z);
    // follow quickly across the ground, more gently up and down (steps, stairs, landings), and snap back if far behind
    if (!camInit || camTgt.distanceTo(camWant) > 8) { camTgt.copy(camWant); camInit = true; }
    else { const kxz = 1 - Math.exp(-16 * dt), ky = 1 - Math.exp(-9 * dt); camTgt.x += (camWant.x - camTgt.x) * kxz; camTgt.z += (camWant.z - camTgt.z) * kxz; camTgt.y += (camWant.y - camTgt.y) * ky; }
    let d = want;
    const op = orbitPitch(CAM.pitch), cp = Math.cos(op), dir = V3(Math.sin(CAM.yaw) * cp, Math.sin(op), Math.cos(CAM.yaw) * cp);
    for (let s = 0.6; s <= want; s += 0.3) { const q = camTgt.clone().addScaledVector(dir, s); if (solidAt(q.x, q.y, q.z)) { d = Math.max(0.8, s - 0.4); break; } }
    camReach = Math.min(d, damp(camReach ?? d, d, 3.2, dt)); d = camReach;   // pull in at once, ease back out
    const goal = camTgt.clone().addScaledVector(dir, d);
    camPos.lerp(goal, 1 - Math.exp(-14 * dt));
    { const gy = heightAt(camPos.x, camPos.z) + 0.45; if (camPos.y < gy) camPos.y = gy; }   // never down in the ground
    camera.position.copy(camPos);
    if (shake > 0) { const T = t * 31; camera.position.x += Math.sin(T * 1.13) * shake * 0.5; camera.position.y += Math.sin(T * 1.71 + 1) * shake * 0.5; shake = Math.max(0, shake - dt * 1.5); }
    camera.lookAt(camTgt); tiltUp(camera, CAM.pitch);
  }

  function updateBattle(dt) {
    const near = Math.max(0, 1 - Math.max(0, -P.pos.z - WALL_R) / 50);   // 1 at the gate, 0 well outside
    war.update(dt, t, P.pos);
    // sparks where nothing was — anomalies in the air; closer to Tanoc the further out he goes
    G_spark -= dt;
    if (G_spark <= 0) {
      G_spark = 0.15 + rng() * 0.5;
      let x, y, z;
      if (P.pos.z < -WALL_R - 2 && rng() < 0.6) { const a = rng() * TAU, r = 6 + rng() * 22 * (1 - Math.min(1, outT / 14)) + 4; x = P.pos.x + Math.cos(a) * r; z = P.pos.z - Math.abs(Math.sin(a)) * r; y = heightAt(x, z) + rng() * 6; }
      else { x = BATTLE.x + (rng() - 0.5) * 220; z = BATTLE.z + (rng() - 0.5) * 160; y = heightAt(x, z) + rng() * 40; }
      flash(x, y, z, 5 + rng() * 9, rng() < 0.5 ? 0xbfe8ff : 0xffe0a0, 0.35);
      particles.burst(x, y, z, 14, { color: rng() < 0.5 ? 0x9af0ff : 0xffd080, speed: 9, size: 0.5, life: 0.6, gravity: -6 });
      if (Math.hypot(x - P.pos.x, z - P.pos.z) < 40) { sfx.blink(); shake = Math.max(shake, 0.15); }
    }
    // the Firefall: embers raining out of the battle
    for (let k = 0; k < 3; k++) particles.emit(BATTLE.x + (rng() - 0.5) * 260, 60 + rng() * 40, BATTLE.z + (rng() - 0.5) * 200, { vx: (rng() - 0.5) * 2, vy: -14 - rng() * 8, vz: 4, color: rng() < 0.5 ? 0xff9a3a : 0xffe08a, size: 1.1, life: 4, drag: 0 });
    // the distant thunder of it
    G_boom -= dt;
    if (G_boom <= 0) { G_boom = 2.5 + rng() * 4; if (near > 0.2 || P.pos.y > 15) sfx.slam(); }
  }
  let G_spark = 0, G_boom = 1;

  function updateFolk(dt) {
    for (const p of folk) {
      let speed = 0;
      if (p.run && p.delay > 0) p.delay -= dt;
      else if (p.run) {
        const tx = p.pos.z > -WALL_R - 4 ? 0 : p.pos.x, tz = p.pos.z - 10;
        const dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz) || 1;
        p.pos.x += dx / d * 7.5 * dt; p.pos.z += dz / d * 7.5 * dt; p.pos.y = groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
        p.a.root.rotation.y = Math.atan2(dx, dz); speed = 7.5;
        if (p.pos.z < -150) { p.run = false; p.a.root.visible = false; }
      } else if (p.chase) {   // the captain, after the boy
        const dx = P.pos.x - p.pos.x, dz = P.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
        const run = Math.min(13, 6 + d * 0.5);   // gaining on him even if he sprints
        if (d > 2.2) { p.pos.x += dx / d * run * dt; p.pos.z += dz / d * run * dt; p.pos.y = groundAt(p.pos.x, p.pos.z, p.pos.y + 1); speed = run; }
        p.a.root.rotation.y = dampAngle(p.a.root.rotation.y, Math.atan2(dx, dz), 10, dt);
      } else if (p.patrol) {   // the watch, walking their length of the wall and back
        const W = p.patrol; W.a += W.dir * 1.5 / W.r * dt; if (W.a > W.a1) W.dir = -1; else if (W.a < W.a0) W.dir = 1;
        const r = wallR(W.a); p.pos.set(Math.cos(W.a) * r, heightAt(Math.cos(W.a) * r, Math.sin(W.a) * r) + 9, Math.sin(W.a) * r);
        p.a.root.rotation.y = dampAngle(p.a.root.rotation.y, Math.atan2(-Math.sin(W.a) * W.dir, Math.cos(W.a) * W.dir), 5, dt); speed = 1.5;
      } else if (p.look) {
        const want = Math.atan2(-p.pos.x * 0.15, -WALL_R - 100 - p.pos.z);
        p.a.root.rotation.y = dampAngle(p.a.root.rotation.y, want, 2, dt);
      } else if (p === warden) {
        const want = stage === 'spire' ? Math.atan2(P.pos.x - p.pos.x, P.pos.z - p.pos.z) : Math.PI;
        p.a.root.rotation.y = dampAngle(p.a.root.rotation.y, want, 3, dt);
      }
      p.a.animate(dt, { speed, onGround: true, t: t + p.ph, armed: !!p.armed });
    }
  }

  function update(dt, playing) {
    t += dt;
    allSolid.update(dt);
    skyMat.uniforms.uT.value = t;
    updatePlayer(dt, playing);
    updateFolk(dt);
    crowd.update(dt, t, { sky: V3(BATTLE.x, 40, BATTLE.z) });
    kit.update(t, dt, particles);
    fountain.update(dt, t, particles, [P.pos]);
    updateBattle(dt);
    banners.forEach(b => { b.rotation.x = Math.sin(t * 2 + b.userData.ph) * 0.12; });
    if (pennant) pennant.rotation.y = Math.sin(t * 1.7) * 0.35 + 1.2;
    for (const L of stormLights) { L.t -= dt; if (L.t <= 0) { L.t = 0.5 + Math.random() * 2.6; L.m.position.set((Math.random() - 0.5) * 420, 40 + Math.random() * 90, -200 + (Math.random() - 0.5) * 160); L.m.material.opacity = 0.75; } L.m.material.opacity = Math.max(0, L.m.material.opacity - dt * 2.2); }
    if (seaBits.boats) seaBits.boats.forEach((b, i) => { b.position.y = SEA_Y + 0.1 + Math.sin(t * 1.2 + i * 1.7) * 0.12; b.rotation.z = Math.sin(t * 0.9 + i) * 0.04; });
    lamps.forEach((l, i) => { l.material.opacity = 0.75 + Math.sin(t * 5 + i) * 0.12; });
    beacon.material.opacity = 0.6 + Math.sin(t * 4) * 0.3;
    particles.update(dt);
    // wind-blown dust near the camera
    if (Math.random() < 0.4) particles.emit(camPos.x + (Math.random() - 0.5) * 40, camPos.y + (Math.random() - 0.5) * 12, camPos.z + (Math.random() - 0.5) * 40, { vx: 0.2, vy: 0.1, vz: -0.6, color: 0xffc890, size: 0.14, life: 5, drag: 0 });

    if (playing) {
      if (stage === 'home' && said === 0) { said = -1; ctx.say(B4.mom, () => ctx.objective(B4.basketObj, B4.basketHint)); }
      if (stage === 'home' && P.pos.z < -WALL_R + 5 && Math.abs(P.pos.x) < 6 && !G_warned) { G_warned = true; ctx.say([STORY.PROLOGUE.guard[0]]); }
      if (stage === 'drill') drillTick(dt);
      // sent home: he walks off; once he is well away the captain comes running after him with the cloak
      if (stage === 'leaving' && Math.hypot(P.pos.x - captain.pos.x, P.pos.z - captain.pos.z) > 15) { stage = 'chase'; captain.chase = true; ctx.bark('captain', B4.wait, 2.5); }
      if (stage === 'chase' && Math.hypot(P.pos.x - captain.pos.x, P.pos.z - captain.pos.z) < 2.6) {
        stage = 'given'; captain.chase = false; ctx.save && ctx.save('spire');
        P.yaw = Math.atan2(captain.pos.x - P.pos.x, captain.pos.z - P.pos.z);
        ctx.say(B4.sorry, () => { hasCloak = true; tanoc.setCape(CLOAK); ctx.give && ctx.give('ahoac_cloak', 1); ctx.hint && ctx.hint('The Ahoac cloak: jump, then hold Space while you fall.'); stage = 'spire'; said = 0; setBeacon(); ctx.objective(STORY.PRO_OBJ.spire, 'Shift to run · Space to jump'); });
      }
      if (stage === 'spire') {
        if (said === 0) {
          said = 1; ctx.say(STORY.PROLOGUE.start);
          // and while he says it, the picture shows it: the folk up on the roofs, and the sun going down into the sea
          const sd = V3(SUN.x, 0, SUN.z).normalize(), side = V3(-sd.z, 0, sd.x);
          cine.play([{ dur: 9, cam: k => ({ p: V3(-sd.x * (34 - 14 * k) + side.x * (16 * k - 8), 21 - 5 * k, 6 - sd.z * (34 - 14 * k) + side.z * (16 * k - 8)), l: V3(sd.x * 300, 6 + 10 * k, sd.z * 300) }) }], null, { bars: true });
        }
        if (P.pos.y > 6 && barkI === 0) { barkI = 1; ctx.bark('tanoc', STORY.PROLOGUE.barks[0], 3.5); }
        if (P.pos.y > 14 && barkI === 1) { barkI = 2; ctx.bark('tanoc', STORY.PROLOGUE.barks[1], 3.5); }
        if (P.pos.y > 22 && barkI === 2) { barkI = 3; ctx.bark('tanoc', STORY.PROLOGUE.barks[2], 3.5); }
        if (P.pos.y > SPIRE_TOP - 0.3 && P.onGround && Math.hypot(P.pos.x, P.pos.z) < 3.0) topReached();   // out on the fighting top itself, not the last step
        // the warden turns you back at the gate until you've seen it from the top
        if (P.pos.z < -WALL_R + 5 && Math.abs(P.pos.x) < 6 && !G_warned) { G_warned = true; ctx.say([STORY.PROLOGUE.guard[0]], () => ctx.hint('The spire, then — nobody’s guarding that.')); }
      } else if (stage === 'gate' || stage === 'out') {
        if (P.pos.z < -WALL_R - 3) {
          if (stage === 'gate') { stage = 'out'; ctx.objective(STORY.PRO_OBJ.gate, ''); }
          outT += dt;
          const steps = [-WALL_R - 4, -WALL_R - 16, -WALL_R - 28];
          steps.forEach((z, i) => { if (P.pos.z < z && said < i + 2) { said = i + 2; ctx.bark('tale', STORY.PROLOGUE.outside[i], 4); } });
          if (P.pos.z < -WALL_R - 38 || outT > 40) caught();
        }
      }
    }
    if (stage === 'caught') {
      caughtT += dt;
      shake = Math.max(shake, 0.5);
      tear.scale.setScalar(2 + caughtT * caughtT * 30);
      tear.material.opacity = 1;
      particles.burst(tear.position.x, tear.position.y, tear.position.z, 6, { color: 0xffffff, speed: 14, size: 0.8, life: 0.6 });
      ctx.whiteness(clamp((caughtT - 0.6) / 1.4, 0, 1));
      if (caughtT > 2.4 && !done) { done = true; ctx.onCaught(); }
    }
    if (!cine.update(dt)) updateCamera(dt);
    // the sun follows the boy around for its shadows
    // the sun going down: from the moment he says everyone's on the roofs, it sinks to the sea and reddens
    sunK = damp(sunK, stage === 'home' || stage === 'drill' || stage === 'drilled' || stage === 'leaving' || stage === 'chase' || stage === 'given' ? 0 : 1, 0.12, dt);
    SUN.set(-0.9, lerp(0.12, 0.022, sunK), -0.42).normalize();
    sun.color.copy(SUN_DAY).lerp(SUN_LOW, sunK); sun.intensity = lerp(2.4, 1.55, sunK);
    if (!pools) pools = lightPools(scene, (x, z) => groundAt(x, z, 60), heightAt);   // and the lamps' light pools on the streets as it goes down
    pools.material.opacity = 0.18 + 0.4 * sunK;
    MEADOW.who.copy(P.pos); clouds.lit(SUN, sun, VK_TOP, VK_LOW, 1.15); clouds.update(dt, camera.position);
    storyAir(composer, { dir: SUN, sun, fog: scene.fog, y: P.pos.y, mist: 0.3, haze: 0.0012, clouds, shade: 0.5 });
    sun.position.copy(P.pos).addScaledVector(SUN, 140); sun.target.position.copy(P.pos);
  }
  let G_warned = false;

  function render() { composer.render(); }
  /* the opening, before you have him: over the city at sunset, out to the war, the Ahoac at the gate, down to the boy */
  function intro(done) {
    const C = STORY.PROLOGUE.cards;
    cine.play([
      { dur: 7, from: { p: [80, 84, 150], l: [0, 22, -30] }, to: { p: [46, 64, 104], l: [0, 34, -90] }, caption: [C[0], C[1]] },
      { dur: 6, from: { p: [-70, 38, -80], l: [0, 46, -160] }, to: { p: [-24, 54, -96], l: [24, 50, -170] }, caption: C[2], onStart: () => { war.reveal(war.fighters[0], 1.5); setTimeout(() => war.reveal(war.fighters[1], 1.2), 2600); } },
      { dur: 5, from: { p: [15, 5, -40], l: [0, 2.2, -31] }, to: { p: [9, 3.6, -43], l: [0, 2.4, -32] }, caption: C[3] },
      { dur: 6, from: { p: [16, 11, 70], l: [PLAZA.x, 1.5, PLAZA.z] }, to: { p: [5, 3.3, 54], l: [P.pos.x, 1.6, P.pos.z] }, caption: C[4] },
    ], () => { camPos.copy(camera.position); done && done(); });
  }

  stillLoose(scene, [...fixed, kit.poleMat]);
  const allSolid = createSolids(scene, { col: auto, heightAt, solidAt: solidYou, focus: () => P.pos, reach: (x, z) => Math.hypot(x, z) < 325 });   // (resolve keeps you inside 320)

  function dispose() {
    forgetFused(scene); forgetThinned(scene);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
    composer.dispose && composer.dispose();
  }

  return { solids: allSolid, intro, skip: () => cine.skip(), get cinematic() { return cine.active; }, scene, update, render, interact, prompt, jump, resize, dispose, get stage() { return stage; }, P, debug: { topReached, startGateStage, caught, cine, solidAt, heightAt, DR, captain, tanoc, wearCloak: () => { hasCloak = true; tanoc.setCape(CLOAK); } } };
}

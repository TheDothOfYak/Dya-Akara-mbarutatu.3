// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   What makes a boss a fight and not a target:
   · MOVES and pickMove: what it does next, by how far off you are,
     never the same thing three times running;
   · a stance that turned blows and heavy hits wear down. When it
     breaks, he's on one knee and wide open for a few seconds;
   · blowPose: the arc of a swing, slow to rise and fast to fall;
   · the warnings on the ground (they lie on the land, however it
     rolls), the cracks a slam leaves, and jagged stygian.
   The numbers and choices are plain functions, tested in
   tests/test_rpg_boss.js; main.js runs the fight.
   ============================================================ */
import * as THREE from 'three';

/* ---------- blows ----------
   wind: seconds of warning; fall: seconds from the top of the swing to the hit; back: seconds before the next;
   reach: metres past his own reach; side: 1 left arm, -1 right, 0 both; dmg: share of the move's damage */
export const MOVES = {
  jabs: { near: 0, far: 6.5, dmg: 16, rest: 1.5, blows: [{ wind: 0.62, fall: 0.13, back: 0.2, side: 1, reach: 1.7, dmg: 0.8 }, { wind: 0.44, fall: 0.12, back: 0.45, side: -1, reach: 1.7, dmg: 1 }] },
  storm: { near: 0, far: 6.5, dmg: 16, rest: 2.0, phase: 2, blows: [{ wind: 0.55, fall: 0.12, back: 0.14, side: -1, reach: 1.7, dmg: 0.7 }, { wind: 0.38, fall: 0.11, back: 0.14, side: 1, reach: 1.7, dmg: 0.7 }, { wind: 0.72, fall: 0.15, back: 0.6, side: 0, reach: 2.4, dmg: 1.5, slam: true }] },
  overhead: { near: 0, far: 7, dmg: 26, rest: 1.9, blows: [{ wind: 0.95, fall: 0.15, back: 0.7, side: 0, reach: 2.6, dmg: 1, red: true, slam: true }] },
  leap: { near: 6.5, far: 18, dmg: 20, rest: 1.8, blows: [{ wind: 0.85, fall: 0.26, back: 0.6, side: 0, reach: 2.4, dmg: 1, dash: true, slam: true }] },
};
/* what's open to him now: his swings, by distance, and the powers he always had */
export function pickMove(d, phase, last = [], r = Math.random) {
  const can = Object.keys(MOVES).filter(k => d >= MOVES[k].near && d <= MOVES[k].far && (MOVES[k].phase || 1) <= phase), pool = [];
  for (const k of can) pool.push([k, k === 'overhead' ? 0.8 : 1.25]);
  pool.push(['power', d > 6.5 ? 1.8 : 1.1]);
  const some = pool.filter(([k]) => !(last.length > 1 && last[last.length - 1] === k && last[last.length - 2] === k)), ok = some.length ? some : pool, sum = ok.reduce((a, p) => a + p[1], 0); let x = r() * sum;
  for (const [k, w] of ok) { x -= w; if (x <= 0) return k; }
  return ok[ok.length - 1][0];
}

/* ---------- the stance ---------- */
export const STANCE = { full: 100, turned: 36, heavy: 9, light: 3.5, wait: 6, back: 7, open: 3.4, openMul: 1.5 };
export function createStance() {
  const s = { v: STANCE.full, idle: 9, open: 0, broke: 0,
    /* returns true the moment it breaks */
    wear(n) { if (s.open > 0) return false; s.v -= n; s.idle = 0; if (s.v > 0) return false; s.v = 0; s.open = STANCE.open; s.broke++; return true; },
    tick(dt) { if (s.open > 0) { s.open = Math.max(0, s.open - dt); if (s.open === 0) { s.v = STANCE.full; s.idle = 9; } return; } s.idle += dt; if (s.idle > STANCE.wait) s.v = Math.min(STANCE.full, s.v + STANCE.back * dt); },
    get frac() { return s.open > 0 ? 0 : s.v / STANCE.full; } };
  return s;
}

/* ---------- a swing ----------
   t: seconds into the blow. Gives { up: 0..1 how far drawn back, out: 0..1 how far struck, done } */
const ease = t => t * t * (3 - 2 * t);
export function blowPose(b, t, slow = 1) {
  const w = b.wind * slow, f = b.fall, k = b.back;
  if (t < w) { const u = Math.min(1, t / (w * 0.72)); return { up: ease(u), out: 0, done: false }; }              // up, and held a moment at the top
  if (t < w + f) { const u = (t - w) / f; return { up: 1 - u * u, out: u * u, done: false }; }
  const u = Math.min(1, (t - w - f) / Math.max(0.01, k)); return { up: 0, out: 1 - ease(Math.max(0, (u - 0.25) / 0.75)), done: u >= 1 };
}

/* ================================================================
   on the ground
   ================================================================ */
const NOISE = `float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n1(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); } float f1(vec2 p){ return n1(p) * 0.55 + n1(p * 2.1 + 7.0) * 0.3 + n1(p * 4.3 + 3.0) * 0.15; }`;
/* a disc that lies on the land. ground(x, z) gives its height */
function disc(x, z, r, ground, rings = 7, seg = 56) {
  const P = [0, 0, 0], U = [0, 0], I = [], y0 = ground(x, z); P[1] = 0;
  for (let i = 1; i <= rings; i++) for (let s = 0; s < seg; s++) { const a = s / seg * Math.PI * 2, q = i / rings, cx = Math.cos(a) * r * q, cz = Math.sin(a) * r * q; let y = ground(x + cx, z + cz) - y0; if (!(Math.abs(y) < r * 0.9)) y = 0; P.push(cx, y, cz); U.push(Math.cos(a) * q, Math.sin(a) * q); }
  for (let s = 0; s < seg; s++) I.push(0, 1 + (s + 1) % seg, 1 + s);
  for (let i = 0; i < rings - 1; i++) for (let s = 0; s < seg; s++) { const a = 1 + i * seg + s, b = 1 + i * seg + (s + 1) % seg; I.push(a, b, a + seg, b, b + seg, a + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return { g, y0 };
}
const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const decal = (fs, u, o = {}) => new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: u, vertexShader: VS, fragmentShader: NOISE + 'varying vec2 vU;' + fs }, o));

/* where a blow is about to land: a burning rim, and light that runs out to meet it. set(p, t): p 0..1 */
export function danger(scene, x, z, r, color, ground) {
  const { g, y0 } = disc(x, z, r, ground), u = { uP: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(color) } };
  const m = new THREE.Mesh(g, decal(`uniform float uP, uT; uniform vec3 uC;
    void main(){ float r = length(vU), a = atan(vU.y, vU.x); if (r > 1.0) discard; float wob = (f1(vec2(a * 3.0, uT * 1.6)) - 0.5) * 0.05 * (1.0 - step(0.999, r));
      float rim = smoothstep(0.90, 0.955, r + wob) * smoothstep(1.0, 0.975, r) , inn = smoothstep(0.86, 0.95, r) * 0.35;
      float front = smoothstep(uP + 0.02, uP - 0.01, r) , lead = exp(-abs(r - uP) * 26.0) * step(r, uP + 0.05); float fire = f1(vU * 5.0 + vec2(uT * 0.7, -uT)) ;
      float ray = smoothstep(0.60, 0.95, n1(vec2(a * 9.0, r * 2.0 - uT * 2.4))); float k = rim * 1.25 + inn + front * (0.16 + 0.32 * fire * fire + ray * 0.10) + lead * 0.8; k *= 0.75 + 0.25 * step(0.86, uP) * sin(uT * 42.0) + 0.25 * uP;
      gl_FragColor = vec4(uC * (0.75 + 0.8 * rim + 0.7 * lead), clamp(k, 0.0, 0.95));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, u)); m.position.set(x, y0 + 0.07, z); m.renderOrder = 3; m.userData.noOutline = true; scene.add(m);
  m.userData.set = (p, t) => { u.uP.value = p; u.uT.value = t; }; m.userData.drop = () => { scene.remove(m); g.dispose(); m.material.dispose(); };
  return m;
}

/* the ground splits: light in the cracks, going out; then a scar that fades */
export function createCracks(scene) {
  const live = [];
  return {
    add(x, z, r, color, ground) {
      const { g, y0 } = disc(x, z, r, ground, 6, 44), u = { uT: { value: 0 }, uS: { value: Math.random() * 40 }, uC: { value: new THREE.Color(color) } };
      const m = new THREE.Mesh(g, decal(`uniform float uT, uS; uniform vec3 uC;
        void main(){ float r = length(vU), a = atan(vU.y, vU.x); float grow = smoothstep(0.0, 0.12, uT); vec2 q = vU * 3.2 + uS; vec2 w = vec2(f1(q * 1.3), f1(q * 1.3 + 9.0)) - 0.5; q += w * 0.9;
          vec2 i = floor(q), f = q - i, mg = vec2(0.0), mr = vec2(0.0); float md = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec2 c = o + vec2(h1(i + o), h1(i + o + 5.0)) - f; float d = dot(c, c); if (d < md) { md = d; mg = o; mr = c; } }
          float be = 9.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 o = mg + vec2(float(x), float(y)); vec2 c = o + vec2(h1(i + o), h1(i + o + 5.0)) - f; if (dot(mr - c, mr - c) > 0.0001) be = min(be, dot(0.5 * (mr + c), normalize(c - mr))); }
          float ragged = 1.0 - smoothstep(0.30, 0.98, r / grow + (f1(vec2(a * 2.5, uS)) - 0.5) * 0.7); float wid = 0.055 * ragged * (0.5 + n1(q * 3.0)); float cr = smoothstep(wid, wid * 0.3, be) * step(0.01, ragged);
          float hot = exp(-uT * 2.1) , scar = 1.0 - smoothstep(2.6, 4.6, uT); float dust = ragged * 0.20 * f1(vU * 7.0 + uS);
          vec3 c = mix(vec3(0.018, 0.014, 0.016), uC * 2.2, hot * smoothstep(0.35, 1.0, cr)); gl_FragColor = vec4(c, clamp(cr * 0.85 + dust, 0.0, 1.0) * scar);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`, u)); m.position.set(x, y0 + 0.045, z); m.renderOrder = 2; m.userData.noOutline = true; scene.add(m); live.push({ m, u }); if (live.length > 14) this.drop(0);
    },
    drop(i) { const c = live[i]; scene.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose(); live.splice(i, 1); },
    update(dt) { for (let i = live.length - 1; i >= 0; i--) { live[i].u.uT.value += dt; if (live[i].u.uT.value > 4.6) this.drop(i); } },
    clear() { while (live.length) this.drop(0); }, get n() { return live.length; },
  };
}

/* a shard of stygian: a bent, faceted blade of it, split near the root. Four of them, base at y = 0, about 3.4 tall */
export function shardShapes() {
  const out = []; let s = 11; const q = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let v = 0; v < 4; v++) {
    const P = [], blade = (h, r, lx, lz, x0, z0) => { const n = 5 + Math.floor(q() * 2), L = [0, 0.16, 0.42, 0.7, 0.9], R = [1, 1.08, 0.78, 0.42, 0.16], tw = q() * 6, V = L.map((t, i) => Array.from({ length: n }, (_, k) => { const a = tw + k / n * Math.PI * 2 + t * 0.5, rr = r * R[i] * (0.72 + q() * 0.56); return [x0 + Math.cos(a) * rr + lx * t * t * h, h * t, z0 + Math.sin(a) * rr * 0.72 + lz * t * t * h]; })), tip = [x0 + lx * h, h, z0 + lz * h];
      for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < n; k++) { const a = V[i][k], b = V[i][(k + 1) % n], c = V[i + 1][k], d = V[i + 1][(k + 1) % n]; P.push(...a, ...c, ...b, ...b, ...c, ...d); }
      for (let k = 0; k < n; k++) P.push(...V[L.length - 1][k], ...tip, ...V[L.length - 1][(k + 1) % n]); };
    blade(3.4, 0.46, (q() - 0.5) * 0.24, (q() - 0.5) * 0.24, 0, 0); const m = 1 + Math.floor(q() * 3); for (let i = 0; i < m; i++) { const a = q() * 6.3; blade(1.1 + q() * 1.1, 0.24, Math.cos(a) * 0.32, Math.sin(a) * 0.32, Math.cos(a) * 0.36, Math.sin(a) * 0.36); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); out.push(g);   // unshared corners, so every facet is flat
  }
  return out;
}
export function shardMaterial(color = 0x8a4aff) {
  const m = new THREE.MeshStandardMaterial({ color: 0x17121f, roughness: 0.22, metalness: 0.55, emissive: color, emissiveIntensity: 1 });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSh = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSh;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat eg = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0); totalEmissiveRadiance *= 0.9 * smoothstep(2.0, 0.0, vSh.y) + eg * 0.8 + 0.05;'); };
  return m;
}

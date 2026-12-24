// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Fire. A sheet that always faces you, with flame drawn on it by
   sums: noise climbing, torn into tongues, white-hot at the foot and
   red at the tips, a few sparks thrown off the top. It gives light
   rather than hiding what is behind it, and the camera's glow does
   the rest. One material for every fire there is.
   ============================================================ */
import * as THREE from 'three';

let geo = null, mat = null;
function make() {
  geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
  mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `varying vec2 vP; varying float vS; varying float vA;
      void main() {
        vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float w = length(modelMatrix[0].xyz), h = length(modelMatrix[1].xyz);
        vec3 to = cameraPosition - o; to.y = 0.0; to = normalize(to + vec3(1e-4, 0.0, 0.0)); vec3 side = vec3(to.z, 0.0, -to.x);
        vP = vec2(position.x * 2.0, position.y); vS = fract(sin(dot(o.xz, vec2(12.7, 78.2))) * 437.5) * 50.0; vA = h / w;
        gl_Position = projectionMatrix * viewMatrix * vec4(o + side * position.x * w + vec3(0.0, position.y * h, 0.0), 1.0);
      }`,
    fragmentShader: `uniform float uT; varying vec2 vP; varying float vS; varying float vA;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 7.0) * 0.28 + n2(p * 4.3 + 3.0) * 0.17; }
      void main() {
        float y = vP.y, t = uT + vS; vec2 q = vec2(vP.x * 1.5, y * 1.9 * vA);
        float sway = (fb(vec2(q.x * 0.8 + vS, q.y * 0.9 - t * 1.5)) - 0.5) * 1.1 * y;
        float x = vP.x + sway, lick = fb(vec2(x * 2.6 + vS, q.y - t * 2.3)), fine = fb(vec2(x * 5.5 - vS, q.y * 2.0 - t * 3.6));
        // tall in the middle, low at the sides, and torn by what climbs through it
        float body = 1.0 - y * 1.12 - x * x * (0.75 + y * 2.2) + (lick - 0.5) * (0.55 + y * 1.1) + (fine - 0.5) * 0.35 * y;
        float d = smoothstep(0.02, 0.34, body) * smoothstep(1.0, 0.86, abs(vP.x)) * smoothstep(1.0, 0.9, y) * smoothstep(0.0, 0.05, y + 0.02);
        float heat = clamp(body * 1.25, 0.0, 1.0);
        vec3 c = mix(vec3(0.75, 0.07, 0.005), vec3(1.5, 0.42, 0.04), smoothstep(0.05, 0.4, heat)); c = mix(c, vec3(2.0, 1.15, 0.36), smoothstep(0.35, 0.85, heat));
        c = mix(c, vec3(0.25, 0.3, 0.9), smoothstep(0.1, 0.0, y) * 0.35);
        // sparks
        vec2 sp = vec2(vP.x * 5.0 + sin(t * 1.3 + y * 6.0) * 0.5, y * 7.0 * vA - t * 3.2), ce = floor(sp); float r = h2(ce + floor(vS));
        float s = step(0.93, r) * smoothstep(0.13, 0.02, length(fract(sp) - 0.5)) * smoothstep(0.15, 0.4, y) * smoothstep(1.0, 0.7, y) * smoothstep(1.0, 0.6, abs(vP.x));
        gl_FragColor = vec4(c * d + vec3(2.2, 0.9, 0.2) * s, d * 0.62);
      }`,
  });
}
/* w across, h tall, standing on (x, y, z) of whatever it is added to */
export function flames(w, h) {
  if (!geo) make();
  const m = new THREE.Mesh(geo, mat); m.scale.set(w, h, w); m.renderOrder = 4; m.frustumCulled = false; m.castShadow = false;
  Object.assign(m.userData, { noOutline: true, noShadow: true, noSolid: true, keepFacets: true, live: true });
  m.onBeforeRender = () => { mat.uniforms.uT.value = (performance.now() / 1000) % 1000; };
  return m;
}

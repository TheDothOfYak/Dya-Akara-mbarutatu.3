// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   What the water shows (the full game only): the far shore, the
   trees, a figure at the edge, the cloud and the great planet, all
   upside down and broken up by the waves. Nothing is drawn twice:
   the picture just made is looked at again, each ray off the water
   walked through its depth until it meets something. Water marks
   itself by leaving no alpha behind it (gfx.js waterMaterial).
   ============================================================ */
import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';

export const MIRROR = { on: true, seen: -1e9 };   // seen: when water was last drawn
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class MirrorPass extends Pass {
  constructor(camera) {
    super(); this.camera = camera; this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.material = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uWorld: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uT: { value: 0 } },
      vertexShader: VERT, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tDiffuse, tDepth; uniform mat4 uProj, uProjInv, uWorld, uView; uniform float uT;
        vec3 vpos(vec2 uv, float d) { vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main() {
          gl_FragColor = vec4(0.0);
          float mask = 1.0 - texture2D(tDiffuse, vUv).a;
          if (mask < 0.05) return;
          float d0 = texture2D(tDepth, vUv).x; if (d0 >= 0.99999) return;
          vec3 p = vpos(vUv, d0); vec3 w = (uWorld * vec4(p, 1.0)).xyz; float dist = -p.z;
          // the waves' lean here, less and less of it with distance
          vec2 q = w.xz; float e = 0.08, a = 0.05 / (1.0 + dist * 0.03) * (1.0 - smoothstep(25.0, 90.0, dist));   // (far waves are smaller than a pixel: still water)
         
          #define WV(o) (n((q + o) * 0.9 + uT * vec2(0.5, 0.3)) + 0.5 * n((q + o) * 2.3 - uT * vec2(0.4, 0.7)))
          float w0 = WV(vec2(0.0)); vec2 sl = vec2(WV(vec2(e, 0.0)) - w0, WV(vec2(0.0, e)) - w0) / e * a;
          vec3 nw = normalize(vec3(-sl.x, 1.0, -sl.y)), nv = normalize(mat3(uView) * nw), v = normalize(p), r = reflect(v, nv);
          vec3 wr = mat3(uWorld) * r; if (wr.y < 0.01) { wr.y = 0.01; r = normalize(mat3(uView) * wr); }
          float F = 0.03 + 0.97 * pow(1.0 - max(dot(-v, nv), 0.0), 4.0);
          float t = (0.2 + dist * 0.01) * (0.7 + 0.6 * ign(gl_FragCoord.xy)), pt = 0.0; vec2 uv = vUv; float hit = 0.0; vec3 col = vec3(0.0);
          for (int i = 0; i < 34; i++) {
            vec3 s = p + r * t; if (s.z > -0.1) break;
            vec4 c = uProj * vec4(s, 1.0); uv = c.xy / c.w * 0.5 + 0.5;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
            float d = texture2D(tDepth, uv).x, z = vpos(uv, d).z;
            if (d < 0.99999 && s.z < z && s.z > z - (t - pt) * 2.0 - 0.6 && texture2D(tDiffuse, uv).a > 0.5) {   // (the water itself is no obstacle)
              float lo = pt, hi = t;                                             // walked past it: close in on where
              for (int k = 0; k < 5; k++) { float m = (lo + hi) * 0.5; vec3 b = p + r * m; vec4 bc = uProj * vec4(b, 1.0); vec2 bu = bc.xy / bc.w * 0.5 + 0.5; if (b.z < vpos(bu, texture2D(tDepth, bu).x).z) { hi = m; uv = bu; } else lo = m; }
              hit = 1.0; break;
            }
            pt = t; t *= 1.26;
          }
          if (hit < 0.5) {   // nothing in the way: the sky it is looking at, if that is in the picture
            vec4 c = uProj * vec4(r, 0.0); if (c.w <= 0.0) return; uv = c.xy / c.w * 0.5 + 0.5;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return;
            float sd = texture2D(tDepth, uv).x; if (sd < 0.99999 && -vpos(uv, sd).z < dist * 2.5 + 20.0) return;   // (or something far off, an island or a range)
          }
          vec4 got = texture2D(tDiffuse, uv); if (got.a < 0.5) return;          // (water in the water: leave it)
          vec2 ed = smoothstep(vec2(0.0), vec2(0.1), uv) * smoothstep(vec2(0.0), vec2(0.1), 1.0 - uv);
          gl_FragColor = vec4(min(got.rgb, vec3(2.0)) * vec3(0.9, 0.95, 0.97), mask * clamp(F * 1.35, 0.0, 0.9) * ed.x * ed.y);
        }` });
    this.lay = new THREE.ShaderMaterial({
      uniforms: { t: { value: this.target.texture } }, vertexShader: VERT, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, vUv); }',
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material); this.quad.frustumCulled = false;
    this.qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h) { this.target.setSize(Math.max(1, Math.round(w * 0.7)), Math.max(1, Math.round(h * 0.7))); }
  render(renderer, writeBuffer, readBuffer) {
    if (!MIRROR.on || performance.now() - MIRROR.seen > 400 || !readBuffer.depthTexture) return;
    const u = this.material.uniforms, c = this.camera, auto = renderer.autoClear;
    u.tDiffuse.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture; u.uT.value = (performance.now() / 1000) % 3600;
    u.uProj.value.copy(c.projectionMatrix); u.uProjInv.value.copy(c.projectionMatrixInverse); u.uWorld.value.copy(c.matrixWorld); u.uView.value.copy(c.matrixWorldInverse);
    renderer.autoClear = false;
    this.quad.material = this.material; renderer.setRenderTarget(this.target); renderer.render(this.quad, this.qcam);
    this.quad.material = this.lay; renderer.setRenderTarget(readBuffer); renderer.render(this.quad, this.qcam);
    renderer.autoClear = auto;
  }
  dispose() { this.target.dispose(); this.material.dispose(); this.lay.dispose(); this.quad.geometry.dispose(); }
}

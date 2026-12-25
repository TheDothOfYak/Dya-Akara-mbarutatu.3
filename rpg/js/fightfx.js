// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   What a fight shows you: the shell of light a guard throws up,
   the marks round Torcain's head when a blow is on its way (they
   point to whoever is striking, and close in as it comes: gold
   can be guarded, red can't), and the burst where a blow lands.
   ============================================================ */
import * as THREE from 'three';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function canvasTex(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* three tapering strokes fanned over the top of a circle */
const markTex = () => canvasTex(256, (g, S) => {
  g.translate(S / 2, S / 2); g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 10;
  for (const [a, r0, r1, w] of [[0, 78, 112, 11], [-0.42, 80, 104, 8], [0.42, 80, 104, 8], [-0.78, 84, 98, 5], [0.78, 84, 98, 5]]) {
    const s = Math.sin(a), c = -Math.cos(a), nx = -c, ny = s;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(s * r0, c * r0); g.lineTo(s * r1 + nx * w, c * r1 + ny * w); g.lineTo(s * (r1 + w), c * (r1 + w)); g.lineTo(s * r1 - nx * w, c * r1 - ny * w); g.closePath(); g.fill();
  }
});
/* a many-pointed flash */
const starTex = () => canvasTex(256, (g, S) => {
  g.translate(S / 2, S / 2);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, 110); glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.16, 'rgba(255,255,255,.55)'); glow.addColorStop(0.5, 'rgba(255,255,255,.08)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(-128, -128, 256, 256); g.fillStyle = 'rgba(255,255,255,.95)';
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + (i % 3) * 0.13, r = [122, 70, 96][i % 3], w = 5;
    g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(-Math.sin(a) * w, Math.cos(a) * w); g.lineTo(Math.sin(a) * w, -Math.cos(a) * w); g.closePath(); g.fill();
  }
});

const add = (map, order) => new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, rotation: 0 });

export function createFightFx({ scene, camera, P, torcain, enemies, sfx, chain, playing, also = () => null }) {
  const own = o => { o.userData.noOutline = true; o.visible = false; o.renderOrder = 12; scene.add(o); return o; };

  /* ---- the shell of the guard ---- */
  const shellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uK: { value: 0 }, uHit: { value: 0 }, uT: { value: 0 }, uCol: { value: new THREE.Color(1, 0.72, 0.34) } },
    vertexShader: `varying vec3 vN, vV, vP; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vN, vV, vP; uniform float uK, uHit, uT; uniform vec3 uCol;
      void main(){
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
        float a = atan(vP.x, vP.z), y = vP.y;
        float lines = smoothstep(0.93, 1.0, sin(y * 22.0 + sin(a * 5.0 + uT * 1.4) * 1.5 - uT * 5.0));
        float grow = smoothstep(uK * 2.4 - 1.15, uK * 2.4 - 1.35, y);          // it runs up from the ground
        float g = (rim * 0.85 + lines * 0.16 + uHit * (0.05 + rim * 1.1)) * grow * smoothstep(-1.0, -0.6, y);
        gl_FragColor = vec4(mix(uCol, vec3(1.0, 0.95, 0.85), uHit * 0.6) * g * uK, 1.0);
      }`,
  });
  const shell = own(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), shellMat)); shell.frustumCulled = false;

  /* ---- a blow on its way ---- */
  const mt = markTex(), marks = Array.from({ length: 4 }, () => { const s = own(new THREE.Sprite(add(mt))); return s; });
  const GOLD = new THREE.Color(1.0, 0.74, 0.25), RED = new THREE.Color(1.0, 0.16, 0.1), head = new THREE.Vector3(), foe = new THREE.Vector3(), a2 = new THREE.Vector3(), b2 = new THREE.Vector3();

  /* ---- where a blow lands ---- */
  const st = starTex(), stars = Array.from({ length: 6 }, () => { const s = own(new THREE.Sprite(add(st))); s.userData.t = 9; return s; });
  let si = 0, chainN = 0, told = new WeakMap(), T = 0;

  return {
    hit(x, y, z, big, color) {
      const s = stars[si = (si + 1) % stars.length]; s.position.set(x, y, z); s.material.color.set(color); s.material.rotation = Math.random() * 6.3;
      s.userData.t = 0; s.userData.big = big ? 1.7 : 1; s.visible = true;
    },
    update(dt) {
      T += dt; const on = playing(), g = P.guard;
      // the shell
      const u = shellMat.uniforms, want = on && g ? 1 : 0;
      u.uK.value = damp(u.uK.value, want, want ? 26 : 12, dt); u.uT.value = T;
      if (g && g.flash) { u.uHit.value = Math.max(u.uHit.value, g.flash); g.flash = 0; }
      u.uHit.value = Math.max(0, u.uHit.value - Math.max(dt, 1 / 90) * 4.5);
      shell.visible = u.uK.value > 0.02 || u.uHit.value > 0.02;
      if (shell.visible) { shell.position.set(P.pos.x, P.pos.y + 1.0, P.pos.z); const k = 0.92 + 0.13 * u.uK.value + u.uHit.value * 0.12; shell.scale.set(k * 1.02, k * 1.18, k * 1.02); }
      // the marks: up to four, the soonest first
      head.set(P.pos.x, P.pos.y + 1.55, P.pos.z);
      let n = 0;
      const more = on && also(), foes = more ? [more, ...enemies.list] : enemies.list;
      if (on) for (const e of foes) {
        if (n >= marks.length || e.dead || !e.warn || Math.abs(e.pos.x - P.pos.x) > 22 || Math.abs(e.pos.z - P.pos.z) > 22) continue;
        const w = e.warn, left = Math.max(0, w.t), s = marks[n++], k = Math.min(1, left / Math.max(0.3, w.dur));
        if (told.get(w) !== 1) { told.set(w, 1); sfx.warn(w.red); }
        // which way it is from him, on the screen
        a2.copy(head).applyMatrix4(camera.matrixWorldInverse); b2.copy(foe.set(e.pos.x, P.pos.y + 1.55, e.pos.z)).applyMatrix4(camera.matrixWorldInverse);
        const dx = b2.x - a2.x, dy = -(b2.z - a2.z) + 0.001;   // ahead of him is up, behind him is down
        s.material.rotation = -Math.atan2(dx, dy); s.material.color.copy(w.red ? RED : GOLD);
        const now = left < 0.25 ? 1 : 0;                        // the moment: it flares
        s.material.opacity = (0.55 + 0.45 * (1 - k)) * (now ? 1 : 0.85); s.scale.setScalar((0.95 + 0.75 * k) * (1 + now * 0.12)); s.position.copy(head); s.visible = true;
      }
      for (let i = n; i < marks.length; i++) marks[i].visible = false;
      // the bursts
      for (const s of stars) {
        if (!s.visible) continue; s.userData.t += dt; const k = s.userData.t / 0.16;
        if (k >= 1) { s.visible = false; continue; }
        s.scale.setScalar(s.userData.big * (0.7 + 1.1 * Math.sqrt(k))); s.material.opacity = (1 - k) * 0.95;
      }
      // the run of blows
      if (chain) {
        if (P.chain !== chainN) { if (P.chain > chainN && P.chain > 1) { chain.textContent = '×' + P.chain; chain.animate && chain.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' }); } chainN = P.chain; }
        const o = on && P.chain > 1 ? '1' : '0'; if (chain.style.opacity !== o) chain.style.opacity = o;
      }
    },
  };
}

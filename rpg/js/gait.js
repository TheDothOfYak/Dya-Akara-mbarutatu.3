// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   FEET THAT STAY WHERE THEY ARE PUT.

   A Walker moves the legs of any four, six or two legged beast.
   A foot that has come down is held to its own spot in the world
   until it is lifted again, whatever the body does over it: walk,
   run, turn round, be shoved or stand on a slope. The legs are
   bent to reach (hip, knee and, for beasts that stand on their
   toes, the hock), the feet lie along the ground, and the body
   takes the lie of the land. Nothing here is random and nothing
   is made anew each frame.
   ============================================================ */
import * as THREE from 'three';

/* the height of the ground: main.js points this at the land being walked on. (x, z, y): y is about where the feet are now */
export const LAND = { height: null };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const V = () => new THREE.Vector3();
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _p = V(), _t = V(), _d = V(), _x = V(), _y = V(), _z = V(), _a = V(), _b = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const X1 = new THREE.Vector3(1, 0, 0);

/* the ground under a point near feet at height y: never a floor above or a cellar below */
export function groundNear(x, z, y, reach = 0.7) {
  if (!LAND.height) return y;
  const h = LAND.height(x, z, y); return Number.isFinite(h) && Math.abs(h - y) <= reach ? h : y;
}
/* turn a two part limb (hip then knee, each hanging down its own -y) so its end is at T, told in the hip's parent's space.
   pole: the way the knee points; bend 1 to it, -1 away */
export function reach(hip, knee, a, b, T, pole, bend) {
  _d.subVectors(T, hip.position); let L = _d.length() || 1e-5; const far = (a + b) * 0.999, near = Math.abs(a - b) * 1.02 + 1e-4;
  _d.multiplyScalar(1 / L); L = clamp(L, near, far);
  _x.crossVectors(pole, _d); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); _x.normalize();
  const al = Math.acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1)), k = Math.PI - Math.acos(clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1));
  _y.copy(_d).applyAxisAngle(_x, -al * bend).negate(); _z.crossVectors(_x, _y);
  hip.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); knee.quaternion.setFromAxisAngle(X1, k * bend);
}
/* where a node sits against the root it belongs to */
function against(node, root, out) { out.identity(); for (let q = node; q && q !== root; q = q.parent) { q.updateMatrix(); out.premultiply(q.matrix); } return out; }

export class Walker {
  /* legs: { hip, knee, foot, a, b, x, z (where the foot stands), sole (how high the foot's joint is over the ground), toe and heel (how far the foot runs before and behind it), off (its beat, 0..1; offRun: at a run),
       bend, pole, hock: { node, c, tilt } for beasts up on their toes }
     o: { stride (longest), run (speed it is reached at), duty (share of the beat a foot is down: walking), runDuty, lift, most (beats a second), least (the shortest a foot may be down), body (the group to lay along the land) } */
  constructor(root, legs, o) {
    this.root = root; this.o = Object.assign({ duty: 0.66, runDuty: 0.42, lift: 0.2, most: 3, least: 0.14, tilt: 1 }, o); this.ph = o.ph || 0; this.w = 0; this.v = V(); this.at = null; this.pitch = 0; this.roll = 0; this.mid = 0; this.beat = 0; this.swinging = 0; this.airy = 0;
    this.legs = legs; for (const l of legs) Object.assign(l, { sole: 0, off: 0, bend: 1, pole: new THREE.Vector3(0, 0, 1), down: true, lock: V(), from: V(), now: V(), y: 0, s: 1, pitch: 0 }, Object.assign({}, l));
  }
  /* put every foot straight under its hip again (born, moved, or long unseen) */
  home() { for (const l of this.legs) { l.down = true; l.s = 1; l.now.set(l.x, 0, l.z); l.lock.copy(l.now).applyMatrix4(this.root.matrixWorld); l.lock.y = groundNear(l.lock.x, l.lock.z, this.at.y, this.size * 0.6 * this.long()); } }
  /* no step longer than its legs can really take */
  able() { for (const l of this.legs) { against(l.hip.parent, this.root, _n); _t.copy(l.hip.position).applyMatrix4(_n); const R = l.a + l.b, c = l.hock ? l.hock.c : 0, h = _t.y - l.sole - Math.cos(l.hock ? l.hock.tilt : 0) * c, dx = _t.x - l.x, dz = Math.abs(_t.z - (l.z - Math.sin(l.hock ? l.hock.tilt : 0) * c)), k = R * R * 0.975 - h * h - dx * dx; if (k > 0) this.o.stride = Math.min(this.o.stride, Math.max(R * 0.35, 2 * (Math.sqrt(k) - dz) / 1.08)); } }
  long() { const l = this.legs[0]; return l.a + l.b + (l.hock ? l.hock.c : 0); }
  /* dt; speed: how fast it says it is going (used when it is shown walking on the spot); up 0..1: off the ground, legs tucked; still: hold the feet */
  step(dt, speed = 0, up = 0) {
    const o = this.o, root = this.root; root.updateWorldMatrix(true, false); const e = root.matrixWorld.elements; _inv.copy(root.matrixWorld).invert();
    const size = this.size = Math.cbrt(Math.abs(root.matrixWorld.determinant())) || 1; _p.set(e[12], e[13], e[14]);
    const old = this.at; let slide = 0;
    if (!old) { this.at = _p.clone(); this.home(); this.able(); }
    else {
      const mx = _p.x - old.x, mz = _p.z - old.z, mv = Math.hypot(mx, mz), reachMost = this.long() * size;
      if (mv > Math.max(1.5, reachMost * 2) || Math.abs(_p.y - old.y) > reachMost * 1.5 || !(dt < 0.3)) { this.at.copy(_p); this.home(); this.v.set(0, 0, 0); }
      else {
        // shown walking on the spot: the ground goes by under it instead
        if (dt > 0) { if (speed > 0.15 && mv < speed * dt * 0.1) this.treadT = (this.treadT || 0) + dt; else this.treadT = 0; if (this.treadT > 0.12) slide = speed * dt; }
        if (slide) { _t.set(e[8], 0, e[10]).normalize().multiplyScalar(slide); for (const l of this.legs) l.lock.sub(_t); }
        if (dt > 0) { const k = 1 - Math.exp(-14 * dt); _t.set(mx / dt, 0, mz / dt); if (slide) _t.set(e[8], 0, e[10]).normalize().multiplyScalar(speed); if (_t.length() < Math.max(40, speed * 3)) this.v.lerp(_t, k); }
        this.at.copy(_p);
      }
    }
    // its own pace, in its own size
    const v = Math.hypot(this.v.x, this.v.z) / size, run = clamp(v / o.run, 0, 1.6), k = Math.min(1, run);
    this.runK = (this.runK || 0) + (clamp((run - 0.4) / 0.45, 0, 1) - (this.runK || 0)) * Math.min(1, dt * 4);
    this.w += (clamp(v / (o.run * 0.12), 0, 1) - this.w) * Math.min(1, dt * 8);
    let S = o.stride * (0.42 + 0.58 * k), duty = o.duty + (o.runDuty - o.duty) * clamp((run - 0.35) / 0.65, 0, 1), f = v * duty / S;
    if (f > o.most) { duty = Math.max(o.least, S * o.most / v); f = v * duty / S; }
    // standing: any foot left out of place is stepped back
    let out = 0; for (const l of this.legs) { _t.copy(l.lock).applyMatrix4(_inv); l.drift = l.down ? Math.hypot(_t.x - l.x, _t.z - l.z) : 0; out = Math.max(out, l.drift); }
    const idle = v < o.run * 0.03, tol = o.stride * 0.1, busy = !idle || out > tol || this.swinging > 0; if (idle) { f = o.most * 0.45; duty = 0.72; }
    if (busy) { f = Math.min(f, 12); this.ph += dt * f; } this.duty = duty; this.f = f;
    _t.copy(this.v).setY(0); const c = _t.length(); if (c > 1e-4) { _b.copy(this.at).add(_t).applyMatrix4(_inv); _t.copy(_b).sub(_a.copy(this.at).applyMatrix4(_inv)); } _t.multiplyScalar(f > 0.01 ? duty / f * 0.5 : 0); if (idle) _t.set(0, 0, 0);
    { const l = Math.hypot(_t.x, _t.z), most = S * 0.56; if (l > most) _t.multiplyScalar(most / l); } const aheadX = _t.x, aheadZ = _t.z;
    this.swinging = 0; let fy = 0, fn = 0, hy = 0, hn = 0, ly = 0, ln = 0, ry = 0, rn = 0;
    const rootY = this.at.y, near = this.long() * size * 0.6;
    for (const l of this.legs) {
      let u = (this.ph + l.off + (l.offRun === undefined ? 0 : (l.offRun - l.off) * this.runK)) % 1; if (u < 0) u += 1;
      const inSwing = u >= duty;
      if (l.down) {
        const mustGo = l.drift > S * 0.95 + (idle ? 0 : 0.02 * o.stride);
        if (busy && dt > 0 && ((inSwing && (u - duty) / (1 - duty) < 0.7 && !(idle && l.drift <= tol)) || mustGo)) { l.down = false; l.from.copy(l.lock).applyMatrix4(_inv); l.t0 = inSwing ? 0 : -1; l.s = 0; }
      }
      if (!l.down) {
        let s = l.t0 < 0 ? l.s + dt * Math.max(f * 2.2, 3) : inSwing ? (u - duty) / (1 - duty) : 1; if (s < l.s) s = 1; l.s = s;
        const q = s * s * (3 - 2 * s) * 0.55 + s * 0.45, tx = l.x + aheadX, tz = l.z + aheadZ; l.now.x = l.from.x + (tx - l.from.x) * q; l.now.z = l.from.z + (tz - l.from.z) * q;
        _b.set(l.now.x, 0, l.now.z).applyMatrix4(root.matrixWorld); const g = groundNear(_b.x, _b.z, rootY, near); _b.y = g; _a.copy(_b).applyMatrix4(_inv); const up1 = Math.sin(Math.PI * Math.pow(s, 0.85)) * o.lift * (0.45 + 0.55 * k) * (idle ? 0.5 : 1);
        l.now.y = l.from.y + (_a.y - l.from.y) * Math.min(1, s * 1.6) + up1; l.y = _a.y; l.pitch = (s < 0.55 ? Math.sin(s / 0.55 * Math.PI) * 0.75 : -Math.sin((s - 0.55) / 0.45 * Math.PI) * 0.2) * (0.35 + 0.65 * k);
        if (s >= 1) { l.down = true; l.lock.copy(_b); l.pitch = 0; l.drift = 0; } else this.swinging++;
      }
      if (l.down) { l.now.copy(l.lock).applyMatrix4(_inv); l.y = l.now.y; l.pitch += (0 - l.pitch) * Math.min(1, dt * 20); }
      // off the ground: tucked up
      if (up > 0) { l.now.x += (l.x * 0.85 - l.now.x) * up; l.now.z += (l.z * 0.8 - 0.1 * this.long() - l.now.z) * up; l.now.y += (this.long() * 0.35 - l.now.y) * up; l.down = false; l.from.copy(l.now); l.t0 = -1; l.s = 0.4; }
      if (l.z >= 0) { fy += l.y; fn++; } else { hy += l.y; hn++; } if (l.x >= 0) { ly += l.y; ln++; } else { ry += l.y; rn++; }
    }
    // the lie of the land
    const B = o.body; if (B) {
      const L = this.legs; let dz = 1, dx = 1; if (this.dz === undefined) { let z0 = 0, z1 = 0, x0 = 0, x1 = 0; for (const l of L) { if (l.z >= 0) z1 += l.z / (fn || 1); else z0 += l.z / (hn || 1); if (l.x >= 0) x1 += l.x / (ln || 1); else x0 += l.x / (rn || 1); } this.dz = z1 - z0 || 1; this.dx = x1 - x0 || 1; } dz = this.dz; dx = this.dx;
      const kk = Math.min(1, dt * 9) || 1, P = fn && hn ? clamp(Math.atan2(fy / fn - hy / hn, dz), -0.6, 0.6) : 0, R = ln && rn ? clamp(Math.atan2(ly / ln - ry / rn, dx), -0.4, 0.4) : 0, mid = ((fn ? fy / fn : hy / hn) + (hn ? hy / hn : fy / fn)) / 2;
      this.pitch += (P - this.pitch) * kk; this.roll += (R - this.roll) * kk; this.mid += (mid - this.mid) * kk;
      B.rotation.x -= this.pitch * o.tilt * (1 - up); B.rotation.z += this.roll * o.tilt * 0.7 * (1 - up); B.position.y += clamp(this.mid, -this.long() * 0.4, this.long() * 0.4) * (1 - up);
    }
    for (const l of this.legs) this.bend(l);
  }
  bend(l) {
    const root = this.root; against(l.hip.parent, root, _n); _m.copy(_n).invert();
    _t.copy(l.now); _t.y += l.sole; if (l.pitch) { const c = Math.cos(l.pitch), n = Math.sin(l.pitch); _t.y += Math.max(0, n > 0 ? n * (l.toe ?? l.sole * 1.6) - l.sole * (1 - c) : -n * (l.heel ?? l.sole)); }   // up on its toes, not through the ground
    // the foot: along the ground, heel up as it leaves
    _q2.setFromEuler(_e.set(l.pitch - this.pitch * (l.down ? 1 : 0.5), l.yaw || 0, (this.roll) * 0.7));
    _a.set(0, 0, 0);
    if (l.hock) { const h = l.hock, tl = h.tilt - l.pitch * 0.6; _d.set(0, Math.cos(tl) * h.c, -Math.sin(tl) * h.c); _t.add(_d); }
    const T = _p.copy(_t).applyMatrix4(_m), pole = _b.copy(l.pole).transformDirection(_m); reach(l.hip, l.knee, l.a, l.b, T, pole, l.bend);
    _q.setFromRotationMatrix(_n).multiply(l.hip.quaternion).multiply(l.knee.quaternion).invert();   // from the shin back to the root
    if (l.hock) { const tl = l.hock.tilt - l.pitch * 0.6; const qh = l.hq || (l.hq = new THREE.Quaternion()); qh.setFromAxisAngle(X1, -tl); l.hock.node.quaternion.copy(_q).multiply(qh); if (l.foot) l.foot.quaternion.copy(qh.invert()).multiply(_q2); }
    else if (l.foot) l.foot.quaternion.copy(_q).multiply(_q2);
  }
}

/* how far a body laid over on its back (way 'x') or its side ('z': 1 or -1) must be raised to lie ON the ground and not half
   in it: worked out once for each actor from its own shape, letting a few thin ends (a claw, a cape's hem) press in */
const LAID = new WeakMap(), _w = V();
export function laidLift(root, way, sign = 1) {
  let C = LAID.get(root); if (!C) LAID.set(root, C = {}); const key = way + sign; if (key in C) return C[key];
  root.updateWorldMatrix(true, true); _inv.copy(root.matrixWorld).invert(); const s = Math.cbrt(Math.abs(root.matrixWorld.determinant())) || 1, low = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.name === 'outline' || o.name === 'shade' || !(o.layers.mask & 1) || !o.material || o.material.transparent || !o.geometry.attributes.position) return;
    for (let q = o; q && q !== root; q = q.parent) if (!q.visible) return;
    const p = o.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 240)), wt = Math.max(1, Math.round(st / 4));
    for (let i = 0; i < p.count; i += st) { if (o.isSkinnedMesh) o.getVertexPosition(i, _w); else _w.fromBufferAttribute(p, i); _w.applyMatrix4(o.matrixWorld).applyMatrix4(_inv); const h = way === 'x' ? _w.z : sign * _w.x; for (let k = 0; k < wt; k++) low.push(h); }
  });
  if (!low.length) return C[key] = 0; low.sort((a, b) => a - b);
  return C[key] = Math.max(0, -low[Math.floor(low.length * 0.05)] * s);
}

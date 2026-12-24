// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Shapes worked by hand rather than turned on a lathe:
   · scales(profile): a roof of overlapping shingles, laid row on
     row from the eaves up, each with a rounded lip that lifts
     off the one below. aTone is each one's own shade;
   · bole(): a trunk or bough — it leans and wanders, swells at
     the foot into roots, and has knots and hollows.
   Both stand exactly where the plain shape stood, and what you
   can stand on and bump into is still worked out from that.
   ============================================================ */
import * as THREE from 'three';
import { mulberry32 } from './util.js';

/* profile: points [radius, y] from the eaves up. wide, tall: one shingle; fine: how many pieces make it */
export function scales(profile, wide, tall, fine = true, arc = Math.PI * 2, a0 = 0) {
  const P = [], N = [], T = [], I = [], rng = mulberry32(8123), len = [0];
  for (let i = 1; i < profile.length; i++) len.push(len[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const total = len[len.length - 1], at = s => {
    s = Math.min(total, Math.max(0, s)); let i = 1; while (i < len.length - 1 && len[i] < s) i++;
    const f = (s - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]), a = profile[i - 1], b = profile[i], dr = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dr, dy) || 1;
    return [a[0] + dr * f, a[1] + dy * f, dy / L, -dr / L];   // radius, height, and which way is out
  };
  const step = tall * 0.6, rows = Math.ceil(total / step), cu = fine ? 4 : 2, cv = fine ? 3 : 1;
  for (let r = 0; r < rows; r++) {
    const s0 = r * step - tall * 0.12, mid = at(s0 + tall * 0.4)[0];
    if (mid < wide * 0.35) break;
    const n = Math.max(5, Math.round(mid * arc / wide));
    for (let k = 0; k < n; k++) {
      const a = a0 + (k + (r % 2) * 0.5 + (rng() - 0.5) * 0.12) / n * arc, w = arc / n * (1.08 + rng() * 0.1), up = tall * (1.12 + rng() * 0.12), lift = tall * (0.13 + rng() * 0.08), low = (rng() - 0.5) * tall * 0.14, tone = 0.72 + rng() * 0.5, b = P.length / 3;
      for (let j = 0; j <= cv; j++) for (let i = 0; i <= cu; i++) {
        const u = i / cu * 2 - 1, v = j / cv, lip = (1 - Math.sqrt(Math.max(0, 1 - u * u * 0.86))) * 0.55 * (1 - v);   // the rounded lower edge
        const q = at(s0 + low + (v + lip) * up), out = lift * (1 - v) * (1 - 0.35 * u * u) + tall * 0.02 + tall * 0.05 * (1 - u * u);
        const R = q[0] + q[2] * out, ang = a + u * w * 0.5;
        P.push(Math.sin(ang) * R, q[1] + q[3] * out, Math.cos(ang) * R); N.push(0, 0, 0); T.push(tone * (0.8 + 0.2 * Math.min(1, v * 0 + 1 - v * 0.55)));
      }
      for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) { const q = b + j * (cu + 1) + i, w2 = q + cu + 1; I.push(q, q + 1, w2, q + 1, w2 + 1, w2); }
      if (fine) {   // the thickness of its lip, in shade
        const b2 = P.length / 3;
        for (let i = 0; i <= cu; i++) { const o = (b + i) * 3, q = at(s0 + low + 0.02); const x = P[o], y = P[o + 1], z = P[o + 2], h = Math.hypot(x, z) || 1, d = tall * 0.12;
          P.push(x, y, z, x - x / h * q[2] * d, y - q[3] * d, z - z / h * q[2] * d); N.push(0, 0, 0, 0, 0, 0); T.push(tone * 0.6, tone * 0.45); }
        for (let i = 0; i < cu; i++) { const q = b2 + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aTone', new THREE.Float32BufferAttribute(T, 1));
  g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
/* the old dome and cone, shingled; the smooth shape stays under them so no gap shows */
export function shingled(type, q, fine) {
  const prof = [], cone = type === 'ConeGeometry', R = q.radius, seg = 22;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    if (cone) { const e = Math.min(1, t / 0.14); prof.push([R * Math.pow(1 - t, 1.75) * (1 + 0.12 * (1 - e * e * (3 - 2 * e))), -q.height / 2 + q.height * t]); }
    else prof.push([R * Math.cos(t * Math.PI / 2), R * Math.sin(t * Math.PI / 2)]);
  }
  const big = R < 1.5 ? 4 : 1;   // (a unit shape is one that gets scaled up where it stands)
  const w = (fine ? 0.4 : 0.8) / big, a = scales(prof, w, w * 1.05, fine);
  // under them: the plain shape, a hair smaller, dark
  const u = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0] * 0.985, p[1] - 0.012 * R)), 28), n = a.attributes.position.count, m = u.attributes.position.count;
  const g = new THREE.BufferGeometry(), join = (k, s) => { const out = new Float32Array((n + m) * s); out.set(a.attributes[k].array); if (u.attributes[k]) out.set(u.attributes[k].array, n * s); else out.fill(0.4, n * s); g.setAttribute(k, new THREE.BufferAttribute(out, s)); };
  join('position', 3); join('normal', 3); join('aTone', 1);
  const ix = u.index.array, idx = Array.from(a.index.array); for (let i = 0; i < ix.length; i++) idx.push(ix[i] + n);
  g.setIndex(idx); g.computeBoundingSphere(); return g;
}

export function bole(q, fine) {
  const S = fine ? 15 : 8, H = fine ? 8 : 4, g = new THREE.CylinderGeometry(q.radiusTop, q.radiusBottom, q.height, S, H, true), p = g.attributes.position, h = q.height;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5, x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
    const foot = Math.exp(-t * 11), ends = Math.sin(Math.PI * t);
    const k = 1 + foot * (0.28 + 0.3 * Math.pow(Math.max(0, Math.sin(a * 5 + 0.6)), 2)) + 0.07 * Math.sin(a * 3 + t * 5.3) + 0.045 * Math.sin(a * 7 - t * 8 + 1.2) + 0.07 * Math.sin(t * 17 + a) * ends;
    const kn = Math.max(0, 1 - Math.hypot((t - 0.46) * 9, ((a + 0.8 + Math.PI) % (Math.PI * 2) - Math.PI) * 2.4)), bx = ends * (0.55 * Math.sin(t * 4.4) + 0.28 * Math.sin(t * 9.1 + 1)), bz = ends * (0.5 * Math.sin(t * 5.2 + 2) - 0.2 * Math.sin(t * 10.3));
    const rr = r * (k + kn * 0.35);
    p.setXYZ(i, Math.cos(a) * rr + bx * q.radiusTop, p.getY(i), Math.sin(a) * rr + bz * q.radiusTop);
  }
  g.computeVertexNormals();
  // the seam: both edges lit alike
  const n = g.attributes.normal, W = S + 1; for (let j = 0; j <= H; j++) { const A = j * W, B = A + S, x = n.getX(A) + n.getX(B), y = n.getY(A) + n.getY(B), z = n.getZ(A) + n.getZ(B), L = Math.hypot(x, y, z) || 1; n.setXYZ(A, x / L, y / L, z / L); n.setXYZ(B, x / L, y / L, z / L); }
  g.computeBoundingSphere(); return g;
}

/* a flower head, radius 1, open to the sky: two whorls of cupped petals round a small boss */
export function flowerHead() {
  const P = [], I = [];
  for (const [n, r0, len, w, up, off] of [[6, 0.12, 1, 0.42, 0.34, 0], [5, 0.1, 0.62, 0.34, 0.5, 0.5]]) for (let k = 0; k < n; k++) {
    const a = (k + off) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), b = P.length / 3;
    for (const [d, q, h] of [[r0, 0, 0], [len * 0.55, -w, up * 0.45], [len * 0.55, w, up * 0.45], [len * 0.6, 0, up * 0.3], [len, 0, up]]) P.push(c * d - s * q, h, s * d + c * q);
    I.push(b, b + 3, b + 1, b, b + 2, b + 3, b + 1, b + 3, b + 4, b + 3, b + 2, b + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.computeBoundingSphere(); return g;
}

/* a piece of country hanging in the sky, about s across its half: turf on top, torn rock beneath, roots of stone hanging down.
   Coloured by vertex, for the 'land' surface to paint (turf on the flats, rock on the steeps) */
export function isletGeometry(s, seed, grass, rock) {
  const r = mulberry32(seed), A = Array.from({ length: 9 }, () => r() * 6.283), S = 56, prof = [[0, 0.2], [0.35, 0.19], [0.65, 0.13], [0.86, 0.05], [0.97, -0.03], [1.0, -0.13], [0.94, -0.26], [0.82, -0.45], [0.68, -0.72], [0.52, -1.05], [0.36, -1.45], [0.2, -1.9], [0.07, -2.3], [0, -2.45]];
  const P = [], C = [], I = [], g1 = new THREE.Color(grass), r1 = new THREE.Color(rock), c = new THREE.Color();
  prof.forEach(([q, y], j) => {
    for (let i = 0; i <= S; i++) {
      const a = i / S * Math.PI * 2, under = Math.max(0, -y - 0.1);
      const edge = 1 + 0.16 * Math.sin(a * 2 + A[0]) + 0.1 * Math.sin(a * 3 + A[1]) + 0.06 * Math.sin(a * 7 + A[2]) + 0.03 * Math.sin(a * 13 + A[3]);
      const crag = under ? 0.22 * Math.abs(Math.sin(a * 4 + A[4] + y * 1.3)) + 0.13 * Math.abs(Math.sin(a * 9 + A[5] - y * 2.4)) + 0.08 * Math.sin(y * 9 + a * 2) : 0;
      const R = q * edge * (1 + crag * Math.min(1, under * 3) - under * 0.05), drop = under * (0.35 * Math.sin(a * 5 + A[6]) + 0.2 * Math.sin(a * 11 + A[7])) * (1 - q * 0.4);
      const yy = y * (1 + drop * 0.35) + (y > 0 ? 0.05 * Math.sin(a * 3 + q * 4 + A[8]) * q : 0), sway = under * 0.1;
      P.push((Math.cos(a) * R + Math.sin(A[3]) * sway) * s, yy * s, (Math.sin(a) * R + Math.cos(A[3]) * sway) * s);
      c.copy(y > -0.1 ? g1 : r1); if (y < -0.1 && y > -0.3) c.lerp(g1, 0.35); c.multiplyScalar(0.88 + 0.2 * Math.abs(Math.sin(a * 6 + y * 5 + A[2]))); C.push(c.r, c.g, c.b);
      if (j < prof.length - 1 && i < S) { const b = j * (S + 1) + i, d = b + S + 1; I.push(b, b + 1, d, b + 1, d + 1, d); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

/* one slope of a pitched roof, shingled: a slab w wide, d down the slope and t thick, the eaves toward +z (or -z) */
export function shingledSlab(w, t, d, eave, fine) {
  const P = [], N = [], T = [], I = [], rng = mulberry32(Math.round(w * 31 + d * 17)), wide = fine ? 0.5 : 1.0, tall = wide * 1.15, step = tall * 0.6, rows = Math.ceil(d / step), n = Math.round(w / wide), cu = fine ? 4 : 2, cv = fine ? 2 : 1;
  const flip = eave < 0;
  const tri = (a, b, c) => flip ? I.push(a, c, b) : I.push(a, b, c);
  for (let r = 0; r < rows; r++) for (let k = 0; k < n + (r % 2); k++) {
    const x0 = -w / 2 + (k + 0.5 - (r % 2) * 0.5) * w / n + (rng() - 0.5) * wide * 0.08, z0 = r * step - tall * 0.12 + (rng() - 0.5) * tall * 0.12, ww = w / n * (1.05 + rng() * 0.08), lift = tall * (0.12 + rng() * 0.07), tone = 0.72 + rng() * 0.5, b = P.length / 3;
    for (let j = 0; j <= cv; j++) for (let i = 0; i <= cu; i++) {
      const u = i / cu * 2 - 1, v = j / cv, lip = (1 - Math.sqrt(Math.max(0, 1 - u * u * 0.8))) * 0.4 * (1 - v), up = Math.min(d, z0 + (v + lip) * tall * 1.15);
      P.push(Math.max(-w / 2 - 0.04, Math.min(w / 2 + 0.04, x0 + u * ww / 2)), t / 2 + lift * (1 - v) * (1 - 0.3 * u * u) + 0.015, (d / 2 - up) * eave); T.push(tone * (1 - v * 0.12)); N.push(0, 0, 0);
    }
    for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) { const q = b + j * (cu + 1) + i, q2 = q + cu + 1; tri(q, q + 1, q2); tri(q + 1, q2 + 1, q2); }
    const b2 = P.length / 3;
    for (let i = 0; i <= cu; i++) { const o = (b + i) * 3; P.push(P[o], P[o + 1], P[o + 2], P[o], P[o + 1] - tall * 0.12, P[o + 2] - 0.01 * eave); N.push(0, 0, 0, 0, 0, 0); T.push(tone * 0.6, tone * 0.45); }
    for (let i = 0; i < cu; i++) { const q = b2 + i * 2; tri(q, q + 1, q + 2); tri(q + 1, q + 3, q + 2); }
  }
  const a = new THREE.BufferGeometry(); a.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); a.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); a.setIndex(I); a.computeVertexNormals();
  const u = new THREE.BoxGeometry(w, t, d), g = new THREE.BufferGeometry(), cat = (x, y) => { const o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); return o; };
  g.setAttribute('position', new THREE.BufferAttribute(cat(a.attributes.position.array, u.attributes.position.array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(a.attributes.normal.array, u.attributes.normal.array), 3));
  g.setAttribute('aTone', new THREE.BufferAttribute(cat(new Float32Array(T), new Float32Array(u.attributes.position.count).fill(0.5)), 1));
  const n0 = P.length / 3; g.setIndex(I.concat(Array.from(u.index.array, i => i + n0))); g.computeBoundingSphere(); return g;
}

/* a growth of crystal, fitting the same space as a unit octahedron: six-sided spears leaning out of one root,
   each cut to a slanting point and every face its own */
export function crystals(seed = 3) {
  const P = [], rng = mulberry32(seed), up = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), Q = new THREE.Quaternion();
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + rng(), lean = k ? 0.18 + rng() * 0.5 : 0.05, L = k ? 0.6 + rng() * 0.75 : 1.85, r = k ? 0.14 + rng() * 0.13 : 0.32, x0 = k ? Math.cos(a) * 0.34 : 0, z0 = k ? Math.sin(a) * 0.34 : 0;
    Q.setFromUnitVectors(up, D.set(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize());
    const ring = [[0, r * 0.8], [L * (0.68 + rng() * 0.1), r]].map(([y, q]) => Array.from({ length: 6 }, (_, i) => { const b = i / 6 * 6.283 + a; return new THREE.Vector3(Math.cos(b) * q * (0.85 + ((i * 7 + k) % 3) * 0.12), y + (y ? Math.cos(b * 1 + k) * r * 0.45 : 0), Math.sin(b) * q).applyQuaternion(Q).add(new THREE.Vector3(x0, -0.85, z0)); }));
    const tip = new THREE.Vector3((rng() - 0.5) * r * 0.7, L, (rng() - 0.5) * r * 0.7).applyQuaternion(Q).add(new THREE.Vector3(x0, -0.85, z0));
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, [A, B] = ring; for (const v of [A[i], B[i], A[j], A[j], B[i], B[j], B[i], tip, B[j]]) P.push(v.x, v.y, v.z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}

/* a toadstool's cap, radius 1 and height 1 like the half ball it stands for: a rolled rim, a dimpled crown, gills beneath */
export function toadstool() {
  const pts = [[0.001, 0.9], [0.2, 0.96], [0.45, 0.92], [0.72, 0.72], [0.93, 0.36], [1.02, 0.06], [1.0, -0.08], [0.92, -0.1], [0.6, 0.12], [0.25, 0.16], [0.12, -0.05]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getSpacedPoints(16), 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 3 + 1) * 0.04 + Math.sin(a * 5) * 0.025; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const flip = g.index.array; for (let i = 0; i < flip.length; i += 3) { const t = flip[i]; flip[i] = flip[i + 1]; flip[i + 1] = t; }
  g.computeVertexNormals(); return g;
}
/* a ring or an arch laid as a mason would: cut stones set side by side along the curve, each its own length and height,
   edges knocked off, a joint between them. It stands exactly where the plain ring (a TorusGeometry) stood */
export function masonry(q) {
  const R = q.radius, t = q.tube, arc = q.arc, rng = mulberry32(Math.round(R * 91 + t * 37)), P = [], N = [], T = [], I = [];
  const mean = Math.max(t * 1.7, 0.42), n = Math.max(7, Math.round(R * arc / mean)), cuts = [0];
  for (let i = 0; i < n; i++) cuts.push(cuts[i] + 0.75 + rng() * 0.5);
  const all = cuts[n], gap = Math.min(0.03, t * 0.07) / R;
  for (let i = 0; i < n; i++) {
    const a0 = cuts[i] / all * arc + gap, a1 = cuts[i + 1] / all * arc - gap, dr = (rng() - 0.5) * t * 0.16, dz = (rng() - 0.5) * t * 0.2;
    const r0 = R - t * 0.98 + dr, r1 = R + t * 0.98 + dr, z1 = t * 0.95 + dz, z0 = -t, b = t * 0.16, tone = 0.86 + rng() * 0.28, seg = Math.max(1, Math.round((a1 - a0) / 0.16)), ba = b / R;
    // the stone's cross-section, corners cut; carried along the curve, and drawn in a little at each end
    const prof = [[r0, z0 + b], [r0, z1 - b], [r0 + b, z1], [r1 - b, z1], [r1, z1 - b], [r1, z0 + b], [r1 - b, z0], [r0 + b, z0]], cr = (r0 + r1) / 2, cz = (z0 + z1) / 2;
    const st = [[a0, 1 - b / t], [a0 + ba, 1]]; for (let k = 1; k < seg; k++) st.push([a0 + (a1 - a0) * k / seg, 1]); st.push([a1 - ba, 1], [a1, 1 - b / t]);
    const pt = (s, k) => { const r = cr + (prof[k][0] - cr) * s[1], z = cz + (prof[k][1] - cz) * s[1]; return [Math.cos(s[0]) * r, Math.sin(s[0]) * r, z]; };
    const face = (...v) => {   // flat-faced: every facet its own normal
      const [A, B, C] = v, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
      let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = Math.hypot(x, y, z) || 1, o = P.length / 3;
      for (const p of v) { P.push(...p); N.push(x / l, y / l, z / l); T.push(tone, tone, tone); }
      for (let k = 2; k < v.length; k++) I.push(o, o + k - 1, o + k);
    };
    for (let s = 0; s + 1 < st.length; s++) for (let k = 0; k < 8; k++) { const m = (k + 1) % 8; face(pt(st[s], k), pt(st[s], m), pt(st[s + 1], m), pt(st[s + 1], k)); }
    face(...[7, 6, 5, 4, 3, 2, 1, 0].map(k => pt(st[0], k))); face(...[0, 1, 2, 3, 4, 5, 6, 7].map(k => pt(st[st.length - 1], k)));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I);
  // which way the faces were wound is settled by the shape itself: outward from each stone
  { const p = g.attributes.position, nn = g.attributes.normal; let v = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]]; v += p.getX(a) * (p.getY(b) * p.getZ(c) - p.getZ(b) * p.getY(c)) - p.getY(a) * (p.getX(b) * p.getZ(c) - p.getZ(b) * p.getX(c)) + p.getZ(a) * (p.getX(b) * p.getY(c) - p.getY(b) * p.getX(c)); }
    if (v < 0) { for (let i = 0; i < I.length; i += 3) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; } g.setIndex(I); for (let i = 0; i < nn.array.length; i++) nn.array[i] *= -1; } }
  return g;
}

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   DYA'AKARA — ui/mbaru_sky.js
   The sky over the Mbaru Tatu, drawn true to the Rokarvac:

   - Velki, the largest Tatu, sits at the heart of the cluster.
     Xikia is held so tightly by Velki's pull that it swings
     around it almost like a moon; Leotik, the smallest (still
     far larger than any Kalo), rides a wider, slower loop.
     All three circle Pia'don's star together.
   - Each Tatu keeps its own Kalo. Bolo Kalo is one of Velki's
     smaller moons; Xikia has a little moon that dances close.
   - Velki: twelve continents, the largest ocean, and the misted
     northern supercontinent Nekh FtiSular. Xikia: nine
     continents, green and mountainous. Leotik: six and a half
     wild continents, mostly unexplored, volcanic and venomous.
   - The Sunear'Zikhron never stops: it wraps one world, then
     passes through the Duat to the next. RubberMcFly play in
     it — the only time they glow.
   - Beyond the cluster: Pia'don's outer cloud, and the other
     worlds of the system — Katkan, Oskerarean, Su'Kryulndael.

   DYA.mbaruSky.mount(canvas, opts) runs the animation until the
   canvas leaves the document. opts:
     cx, cy     cluster centre as fractions of the canvas (0..1)
     maxR, free Velki's size in pixels; `free` lets it grow past what fits (a world filling the horizon)
     focus      [velki, xikia, leotik] weights: which Tatu sits at cx, cy instead of the cluster's centre
     labels     false | true | 'full'  (Tatu names / plus named Kalo)
     far        draw the distant Pia'don worlds (default true)
     feature    'katkan' | 'oskerarean' | 'sukryulndael': that world large, at featureX, featureY (fractions), featureR (pixels)
     sunR       how many times its usual size Pia'don's star is drawn
     storm      draw the Sunear'Zikhron (default true)
     bg         paint the space backdrop (default true)
     onLayout   called every frame with where everything was drawn, in
                CSS pixels of the canvas, so a page can make the bodies
                clickable: { cluster: {x, y, rx, ry}, tatu: [{id, name, x, y, r}],
                far: [{id, name, x, y, r}] (when drawn), star: {x, y, r} }
   ============================================================ */
(function () {
  'use strict';
  const TAU = Math.PI * 2;

  /* small seeded rng so every visit shows the same continents */
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* continents: blobs laid on a scrolling band, wrapped around the disc */
  function makeLands(seed, count, colors, opts) {
    const r = rng(seed), out = [];
    for (let i = 0; i < count; i++) {
      const lobes = [];
      const n = 3 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) lobes.push([(r() - 0.5) * 0.34, (r() - 0.5) * 0.22, 0.07 + r() * 0.1]);
      out.push({
        u: (i + r() * 0.6) / count,                        // longitude 0..1
        v: (opts && opts.lat ? opts.lat(i, r) : (r() - 0.5) * 1.3), // latitude -1..1
        col: colors[Math.floor(r() * colors.length)],
        lobes,
      });
    }
    return out;
  }

  const TATU = [
    {
      id: 'velki', name: 'Velki',
      rel: 1, orbit: 0, speed: 0, spin: 0.012,
      sea: '#23557a', seaDeep: '#123049',
      lands: makeLands(11, 12, ['#4f7a45', '#6b7d48', '#7c6a45', '#3f6a4a']),
      mistCap: true,                                        // Nekh FtiSular & the Megla Aagac
      kalo: [
        { name: 'Bolo Kalo', r: 0.13, d: 1.9, s: 0.55, col: '#b8b2c8' },
        { r: 0.09, d: 2.35, s: -0.38, col: '#9c96a8' },
        { r: 0.07, d: 1.55, s: 0.9, col: '#c9c1ae' },
      ],
    },
    {
      id: 'xikia', name: 'Xikia',
      rel: 0.64, orbit: 3.1, speed: 0.11, phase: 0.6, spin: 0.018,
      sea: '#2d6a86', seaDeep: '#163c50',
      lands: makeLands(29, 9, ['#4e8a45', '#5d9150', '#6e7a44', '#45703d']),
      kalo: [{ r: 0.14, d: 1.75, s: 1.4, col: '#d7cfb8', dance: true }],
    },
    {
      id: 'leotik', name: 'Leotik',
      rel: 0.44, orbit: 5.2, speed: 0.052, phase: 3.9, spin: 0.024,
      sea: '#1f4a45', seaDeep: '#0f2826',
      lands: makeLands(47, 7, ['#2f5a2a', '#3c6b2c', '#4a5a26', '#2a4a24']),
      volcanic: true,
      kalo: [{ r: 0.16, d: 1.8, s: -0.7, col: '#a89c8a' }],
    },
  ];

  const FAR = [
    { id: 'katkan', name: 'Katkan', col: '#9a9aa4', x: 0.08, y: 0.16, r: 3.2, fuzz: true },
    { id: 'oskerarean', name: 'Oskerarean', col: '#cfd8e8', x: 0.6, y: 0.1, r: 2.6, ghost: true },
    { id: 'sukryulndael', name: 'Su’Kryulndael', col: '#4a8fd0', x: 0.93, y: 0.72, r: 3.4 },
  ];

  function shade(hex, amt) {
    if (DYA.sprites && DYA.sprites.shade) return DYA.sprites.shade(hex, amt);
    return hex;
  }

  /* ============================================================
     The painted sky (WebGL2). Every world's surface is worked out
     once, from its own continents, and kept as a picture; each
     frame only lights and turns it. One shared drawing surface
     serves every sky on the page, and its result is copied into
     the page's own canvas, so labels, orbits and clicks work as
     before. No WebGL2: the simple drawing below is used instead.
     ============================================================ */
  const GL = (function () {
    let gl = null, cv = null, prog = {}, tex = {}, quad = null, dead = false;
    const NOISE = `
      float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
        return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
      const mat3 M3 = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
      float fbm(vec3 p, int n){ float a = .5, s = 0.; for (int i = 0; i < 9; i++) { if (i >= n) break; s += a * vn(p); p = M3 * p * 2.03 + 7.1; a *= .5; } return s; }
      float ridge(vec3 p, int n){ float a = .5, s = 0.; for (int i = 0; i < 8; i++) { if (i >= n) break; s += a * (1. - abs(vn(p) * 2. - 1.)); p = M3 * p * 2.07 + 3.7; a *= .5; } return s; }`;
    const VS = `#version 300 es
      in vec2 a; uniform vec4 uBox; out vec2 vP; void main(){ vP = a; gl_Position = vec4(uBox.xy + a * uBox.zw, 0., 1.); }`;
    /* a world's surface: [colour, water] and [height, cloud, fire, mist] */
    const SURF = `#version 300 es
      precision highp float; in vec2 vP; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
      uniform vec4 uC[14]; uniform int uN, uKind; uniform float uSeed;
      ${NOISE}
      void main(){
        float lon = vP.x * 3.14159265, lat = vP.y * 1.57079633; vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)), q = d * 1.7 + uSeed;
        if (uKind == 3) {   // a Kalo: craters over craters, dark plains between
          float h = fbm(d * 3. + uSeed, 7) * .8, sea = smoothstep(.42, .6, fbm(d * 1.4 + uSeed * 2., 5));
          for (int k = 0; k < 4; k++) { float s = 3. * pow(1.9, float(k)); vec3 g = d * s + uSeed, c = floor(g), f = g - c; float best = 9.;
            for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 o = vec3(x, y, z), w = vec3(h31(c + o), h31(c + o + 11.), h31(c + o + 23.)); float r = .22 + .3 * h31(c + o + 5.); best = min(best, length(o + w - f) / r); }
            float cr = smoothstep(1.25, 1., best) * smoothstep(.62, 1., best) * .5 - smoothstep(.95, .3, best) * .55; h += cr / (1. + float(k) * .9) * .55; }
          vec3 c = mix(vec3(.62, .6, .57), vec3(.34, .33, .35), sea) * (.72 + .5 * h); oA = vec4(c, 0.); oB = vec4(clamp(h * .5 + .35, 0., 1.), 0., 0., 0.); return;
        }
        vec3 w = vec3(fbm(q * 1.6, 5), fbm(q * 1.6 + 9., 5), fbm(q * 1.6 + 17., 5)) - .47, dw = normalize(d + w * .85);
        float h = -.6; for (int i = 0; i < 14; i++) { if (i >= uN) break; float a = acos(clamp(dot(dw, uC[i].xyz), -1., 1.)); h = max(h, (uC[i].w - a) * 1.25); }
        h += (fbm(d * 7. + uSeed, 7) - .48) * .5; float land = smoothstep(-.004, .012, h);
        float mt = ridge(d * 5. + uSeed * 1.7, 7); mt = smoothstep(.52, .86, mt) * smoothstep(.02, .22, h);
        float wet = fbm(d * 3.1 - uSeed, 6), al = abs(d.y);
        vec3 deep, shal, low, dry, rock; 
        if (uKind == 0)      { deep = vec3(.012, .055, .13); shal = vec3(.05, .34, .4);  low = vec3(.075, .19, .075); dry = vec3(.42, .33, .17); rock = vec3(.3, .25, .2); }
        else if (uKind == 1) { deep = vec3(.014, .075, .15); shal = vec3(.07, .4, .42);  low = vec3(.07, .24, .06);  dry = vec3(.24, .33, .1);  rock = vec3(.34, .3, .24); }
        else                 { deep = vec3(.01, .06, .065);  shal = vec3(.09, .36, .27); low = vec3(.035, .13, .035); dry = vec3(.16, .2, .05); rock = vec3(.1, .085, .08); }
        vec3 sea = mix(deep, shal, pow(smoothstep(-.3, .0, h), 3.)) * (.85 + .3 * fbm(d * 11., 4));
        vec3 g = mix(low, dry, smoothstep(.42, .62, wet + (uKind == 0 ? .12 * (1. - al) : -.02))); g *= .7 + .6 * fbm(d * 26. + uSeed, 5);
        g = mix(g, vec3(.5, .43, .28), smoothstep(.035, .0, h) * .7);                         // the shore
        g = mix(g, rock * (.7 + .6 * fbm(d * 30., 4)), mt * .9);
        float snow = smoothstep(.5, .8, mt * .75 + al * .55 - .12) * (uKind == 2 ? .15 : 1.);
        float north = 0., fire = 0.;
        if (uKind == 0) {      // Nekh FtiSular's misted purple woods in the north, frozen Su'Kryundel in the south
          north = smoothstep(.55, .85, d.y + (wet - .5) * .35); g = mix(g, vec3(.17, .12, .24) * (.6 + .9 * fbm(d * 22., 5)), north * .85); snow *= 1. - north;
          snow = max(snow, smoothstep(-.7, -.84, d.y + (wet - .5) * .16));
        }
        if (uKind == 2) {      // Leotik: black cones and running fire
          float v = ridge(d * 3.3 + 5.1, 6), z = smoothstep(.66, .8, v) * smoothstep(.04, .16, h); g = mix(g, vec3(.05, .042, .045), z);
          fire = z * smoothstep(.7, .86, ridge(d * 13. + 2., 5)); 
        }
        g = mix(g, vec3(.86, .9, .96), snow);
        float ice = uKind == 0 ? smoothstep(-.8, -.9, d.y + (wet - .5) * .1) : 0.;
        vec3 col = mix(mix(sea, vec3(.8, .86, .93), ice), g, land);
        // weather: fronts drawn out along the latitudes and curled up on themselves
        vec3 cw = vec3(fbm(d * vec3(2., 4., 2.) + 31., 5), fbm(d * vec3(2., 4., 2.) + 47., 5), fbm(d * 2. + 63., 5)) - .48; vec3 cp = d * vec3(2.4, 4.6, 2.4) + cw * 2.6 + uSeed;
        float cl = smoothstep(.47, .74, fbm(cp, 8) + .07 * cos(d.y * 13.)); cl *= .75 + .35 * fbm(cp * 5., 4);
        oA = vec4(sqrt(clamp(col, 0., 1.)), (1. - land) * (1. - ice));
        oB = vec4(clamp(land * (.18 + h * .5 + mt * .55 + fbm(d * 34., 5) * .16), 0., 1.), clamp(cl, 0., 1.), fire, north);
      }`;
    /* a world as it's seen: lit by Pia'don's star, with its air, clouds, glint on the water, night side and the storm */
    const BODY = `#version 300 es
      precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uA, uB; uniform vec3 uL, uAir, uTint; uniform vec2 uSpin; uniform float uExt, uPx, uLod, uKalo, uTilt, uT, uStorm, uGhost, uFine;
      ${NOISE}
      vec2 eq(vec3 n){ return vec2(atan(n.x, n.z) / 6.2831853 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5); }
      vec4 T(sampler2D s, vec3 n, float spin){ vec2 u = eq(n); u.x = fract(u.x + spin); return textureLod(s, u, uLod); }
      void main(){
        vec2 p = vP * uExt; float r = length(p), ct = cos(uTilt), st = sin(uTilt); vec3 col = vec3(0.), halo = vec3(0.); float a = 0.;
        mat3 R = mat3(ct, st, 0., -st, ct, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cos(.32), sin(.32), 0., -sin(.32), cos(.32));
        if (r < 1. + uPx) {
          vec3 n = vec3(p, sqrt(max(0., 1. - r * r))); n = normalize(n); vec3 m = transpose(R) * n;
          vec4 A = T(uA, m, uSpin.x), B = T(uB, m, uSpin.x); vec3 al = A.rgb * A.rgb * uTint; float fn = 0.;
          if (uFine > .01) { vec3 dm = vec3(m.x * cos(uSpin.x * 6.2831853) + m.z * sin(uSpin.x * 6.2831853), m.y, m.z * cos(uSpin.x * 6.2831853) - m.x * sin(uSpin.x * 6.2831853)); fn = (fbm(dm * 70., 4) - .47) * uFine; al *= 1. + fn * 1.5 * (1. - A.a * .8); }
          vec3 east = normalize(cross(vec3(0., 1., 0.), m) + 1e-4), nor = cross(m, east); float e = .006 * exp2(uLod * .7);
          float hx = T(uB, normalize(m + east * e), uSpin.x).r - T(uB, normalize(m - east * e), uSpin.x).r, hy = T(uB, normalize(m + nor * e), uSpin.x).r - T(uB, normalize(m - nor * e), uSpin.x).r;
          vec3 nn = normalize(n - (R * (east * hx + nor * hy)) * (uKalo > .5 ? 2.4 : 1.5));
          float day = dot(n, uL), d = max(0., dot(nn, uL)) * smoothstep(-.06, .16, day);
          if (uKalo > .5) { col = al * d * 1.9 + al * .012; }
          else {
            float c = T(uB, m, uSpin.y).g; c = mix(c, smoothstep(.12, .82, c + fn * 1.2 * smoothstep(.02, .3, c)), min(1., uFine * 1.2)); float cs = T(uB, normalize(m + transpose(R) * uL * .035), uSpin.y).g;
            vec3 sunc = mix(vec3(1.5, .62, .28), vec3(1.42, 1.34, 1.2), smoothstep(0., .34, day));
            col = al * d * sunc * (1. - .55 * cs) * 1.5 + al * uAir * .05 * smoothstep(-.3, .3, day);
            vec3 hv = normalize(uL + vec3(0., 0., 1.)); col += A.a * sunc * (pow(max(0., dot(n, hv)), 90.) * .9 + pow(max(0., dot(n, hv)), 14.) * .1) * (1. - c) * smoothstep(0., .2, day);
            float mist = B.a * (.55 + .5 * fbm(m * 6. + vec3(uT * .02, 0., 0.), 4)); vec3 mc = vec3(.56, .52, .74);
            col = mix(col, mc * (max(0., day) * 1.15 + .03) * sunc, clamp(mist, 0., .78));
            col = mix(col, vec3(.8, .81, .84) * sunc * (max(0., day * .92 + .08) + .012) * (1. + fn * .9) * smoothstep(-.12, .12, day), c * .93);
            col += B.b * vec3(2.2, .5, .08) * (.65 + .35 * sin(uT * 1.7 + m.x * 30.)) * mix(1., .25, smoothstep(-.1, .3, day)) * (1. - c * .7);
            // the Sunear'Zikhron, lying over the world: bands of its own light winding into an eye
            if (uStorm > .003) { vec3 ax = normalize(vec3(sin(uT * .13) * .5, .35, .8)); float q = acos(clamp(dot(n, ax), -1., 1.)); vec3 tx = normalize(cross(ax, vec3(0., 1., 0.))); float an = atan(dot(n, cross(ax, tx)), dot(n, tx));
              float arm = .5 + .5 * sin(an * 2. + 9. * log(q + .09) + uT * 1.1); float tn = fbm(vec3(cos(an + 5. * log(q + .09) + uT * .5) * 2., sin(an + 5. * log(q + .09) + uT * .5) * 2., q * 5.), 5);
              float s = smoothstep(.3, .95, arm * .55 + tn * .8) * smoothstep(1.5, .5, q) * smoothstep(.03, .13, q) * uStorm; col = mix(col, vec3(.1, .2, .26) * (.4 + max(0., day)), s * .7); col += s * s * vec3(.22, .95, 1.05) * .85; }
            float f = pow(1. - n.z, 3.2); col += uAir * f * (smoothstep(-.28, .55, day) * 1.05) + vec3(.9, .35, .12) * f * exp(-pow(day * 6. - .1, 2.)) * .35;
          }
          a = smoothstep(1. + uPx, 1. - uPx, r);
        }
        if (uKalo < .5) {
          float day = dot(vec3(p / max(r, 1e-3), 0.), uL), g = exp(-max(0., r - 1.) * 17.) * .62 + exp(-max(0., r - 1.) * 5.) * .13; g *= smoothstep(-.4, .7, day) * smoothstep(uExt, uExt * .72, r);
          vec3 h = uAir * g * 1.15;
          if (uStorm > .003 && r > .96) { float an = atan(p.y, p.x), rr = (r - 1.) / .42; float tn = fbm(vec3(cos(an + uT * .55 - rr) * 2.6, sin(an + uT * .55 - rr) * 2.6, rr * 2.5 - uT * .2), 5); float s = smoothstep(.42, .8, tn) * smoothstep(1., .1, rr) * uStorm; h += s * vec3(.16, .72, .82) * .9 + s * s * vec3(.35, .2, .6) * .5; }
          halo = h;
        }
        // the ball and its glow are developed apart, then laid one over the other, so no seam shows where they meet
        col = pow(1. - exp(-col * 1.16), vec3(.4545)); halo = pow(1. - exp(-halo * 1.28), vec3(.4545)); float ha = clamp(max(halo.r, max(halo.g, halo.b)), 0., 1.); ha *= smoothstep(0., .3, ha); halo *= smoothstep(0., .3, ha + .02);
        col = col * a + halo * (1. - a); a = a + ha * ha * (1. - a);
        o = vec4(col, a) * uGhost;
      }`;
    /* space itself: a river of old stars with dust lanes through it, coloured gas, and thousands of suns */
    const SPACE = `#version 300 es
      precision highp float; in vec2 vP; out vec4 o; uniform vec2 uRes; uniform float uDpr;
      ${NOISE}
      vec3 stars(vec2 px, float cell, float amt, float big){ vec2 g = px / cell, i = floor(g), f = fract(g); vec3 q = vec3(i, cell); float k = h31(q); if (k > amt) return vec3(0.); vec2 c = vec2(h31(q + 3.), h31(q + 7.)) * .7 + .15; float m = pow(h31(q + 11.), 9.), d = length(f - c) * cell;
        float w = big * (.42 + m * .75), s = exp(-d * d / (w * w)) + m * .12 * exp(-d / (w * 2.6)); vec3 tint = mix(vec3(1., .74, .5), vec3(.62, .77, 1.), h31(q + 19.)); return mix(vec3(1.), tint, .75) * s * (.16 + m * 1.7); }
      void main(){
        vec2 px = (vP * .5 + .5) * uRes / uDpr, u = vP * vec2(uRes.x / uRes.y, 1.); vec3 q = vec3(u, 3.7);
        vec2 rd = mat2(cos(.33), -sin(.33), sin(.33), cos(.33)) * u; vec3 w = vec3(fbm(q * 1.3, 5), fbm(q * 1.3 + 8., 5), 0.) - .47;
        float y = rd.y - .16 + w.x * .5, band = exp(-y * y * 5.5), core = exp(-y * y * 26.) * exp(-pow(rd.x - .55, 2.) * .8);
        float cloud = fbm(vec3(rd * 2.1, 1.) + w * 1.9, 9), lane = smoothstep(.44, .7, ridge(vec3(rd * vec2(1.5, 2.6), 4.) + w * 2., 7) * .78 + .05) * exp(-y * y * 20.);
        vec3 c = vec3(.0008, .0011, .0032) + vec3(.0012, .0008, .0005) * (1. - vP.y);
        c += band * pow(cloud, 3.6) * 1.5 * mix(vec3(.12, .13, .24), vec3(.34, .24, .16), core) * .5 + core * vec3(.11, .068, .036) * cloud;
        float t1 = smoothstep(.5, .85, fbm(vec3(u * 1.15 + 4., 2.) + w * 2.4, 8)), t2 = smoothstep(.52, .86, fbm(vec3(u * 1.4 - 7., 5.) + w * 2.8, 8)), t3 = smoothstep(.55, .85, fbm(vec3(u * 1.7 + 13., 9.) + w * 3.2, 8));
        float fil = pow(ridge(vec3(u * 2.6, 6.) + w * 3., 8), 3.);
        c += t1 * vec3(.021, .011, .046) * (1. + 2.9 * fil) + t2 * vec3(.004, .028, .038) * (1. + 3.2 * fil) + t3 * vec3(.046, .015, .01) * (.7 + 2.6 * fil);
        c *= 1. - lane * .82;
        float dens = .35 + band * 1.3; vec3 s = stars(px, 5., .1 * dens, .5) * .4 + stars(px + 40., 9., .15 * dens, .62) * .75 + stars(px + 90., 27., .2, .85) + stars(px + 10., 88., .28, 1.25) * 1.25;
        c += s * (1. - lane * .7); c = 1. - exp(-c * 1.9); c = pow(c, vec3(.4545)); c = mix(c * c * 1.5, c, smoothstep(0., .42, c)); c += (h31(vec3(px * uDpr, 1.)) - .5) / 160.;
        o = vec4(c, 1.);
      }`;
    function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function make(fs) { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; }
    function box(u, x, y, w, h) { gl.uniform4f(u, x, y, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    /* continents as places on the ball: as many as the Rokarvac counts, spread evenly and then nudged */
    function lands(p) {
      const n = p.lands.length, r = rng(n * 977 + 5), out = [];
      const put = (lat, lon, size) => out.push(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon), size);
      let k = n; if (p.mistCap) { put(1.45, 0.4, 0.78); put(-1.5, 2, 0.42); k -= 2; }
      for (let i = 0; i < k; i++) { const y = (1 - 2 * (i + 0.5) / k) * (p.mistCap ? 0.68 : 0.86); put(Math.asin(y) + (r() - 0.5) * 0.25, i * 2.39996 + (r() - 0.5) * 0.5, (p.volcanic && i === k - 1 ? 0.2 : 0.3 + r() * 0.2) * Math.sqrt(9 / Math.max(6, k)) * (p.volcanic ? 1.02 : 1)); }
      return new Float32Array(out);
    }
    function bake(id, kind, seed, land, W) {
      const H = W / 2, t = [0, 1].map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(W)) + 1, gl.RGBA8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; });
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      const P = prog.surf || (prog.surf = make(SURF)); gl.useProgram(P.p); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      gl.uniform1i(P.u.uKind, kind); gl.uniform1f(P.u.uSeed, seed); gl.uniform1i(P.u.uN, land ? land.length / 4 : 0); if (land && P.u.uC) gl.uniform4fv(P.u.uC, land);
      box(P.u.uBox, 0, 0, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
      t.forEach(x => { gl.bindTexture(gl.TEXTURE_2D, x); gl.generateMipmap(gl.TEXTURE_2D); }); tex[id] = { t, W };
    }
    const AIR = { velki: [0.3, 0.58, 1.0], xikia: [0.34, 0.7, 0.95], leotik: [0.34, 0.8, 0.62] }, SEED = { velki: 3.1, xikia: 11.7, leotik: 23.3 };
    function start() {
      if (dead) return false; if (gl) return !gl.isContextLost();
      try {
        cv = document.createElement('canvas'); cv.width = cv.height = 16;
        gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !window.DYA_SKY_FORCE });
        if (!gl) { dead = true; return false; }
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); quad = b;
        cv.addEventListener('webglcontextlost', () => { gl = null; prog = {}; tex = {}; quad = null; });   // made afresh the next time it's wanted
        prog.body = make(BODY); bake('kalo', 3, 4.4, null, 512);
        TATU.forEach((p, i) => bake(p.id, i, SEED[p.id], lands(p), Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1) > 1500 && !/Mobi|Android/i.test(navigator.userAgent) ? 2048 : 1024));
        return true;
      } catch (e) { dead = true; gl = null; if (window.DYA_SKY_FORCE) console.error(e); return false; }
    }
    function size(w, h) { if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); } gl.viewport(0, cv.height - h, w, h); }
    return {
      ok: start,
      /* the backdrop, once for each size of window */
      space(w, h, dpr) {
        if (!start()) return null; const W = Math.round(w * dpr), H = Math.round(h * dpr); size(W, H); const P = prog.space || (prog.space = make(SPACE)); gl.useProgram(P.p); gl.disable(gl.BLEND); gl.uniform2f(P.u.uRes, W, H); gl.uniform1f(P.u.uDpr, dpr); box(P.u.uBox, 0, 0, 1, 1);
        const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(cv, 0, 0, W, H, 0, 0, W, H); return c;
      },
      /* worlds and Kalo, back to front, in the box (x0, y0, w, h) of the page, straight onto its canvas */
      bodies(ctx, list, x0, y0, w, h, dpr, t, sun, storm) {
        const W = Math.ceil(w * dpr), H = Math.ceil(h * dpr); if (W < 2 || H < 2) return; size(W, H);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - H, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const P = prog.body, u = P.u; gl.useProgram(P.p); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1f(u.uT, t % 5000);
        list.forEach(b => {
          const kalo = b.kind === 'kalo', T = tex[kalo ? 'kalo' : b.p.id], r = kalo ? Math.max(1.8, b.r * b.k.r) : b.r, ext = kalo ? 1.1 : 1.5;
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.t[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t[0]);
          let lx = sun[0] - b.x, ly = -(sun[1] - b.y); const l = Math.hypot(lx, ly) || 1, z = 0.62, k = 1 / Math.hypot(1, z); lx *= k / l; ly *= k / l;
          gl.uniform3f(u.uL, lx, ly, z * k); gl.uniform1f(u.uExt, ext); gl.uniform1f(u.uPx, 0.8 / (r * dpr)); gl.uniform1f(u.uLod, Math.max(0, Math.log2(T.W / (Math.PI * 2 * r * dpr)) - 0.15)); gl.uniform1f(u.uKalo, kalo ? 1 : 0); gl.uniform1f(u.uGhost, 1); gl.uniform1f(u.uFine, kalo ? 0 : Math.max(0, Math.min(1, (r * dpr - 90) / 160)));
          gl.uniform1f(u.uTilt, kalo ? b.k.d * 3 : { velki: 0.3, xikia: -0.22, leotik: 0.5 }[b.p.id]); const s = kalo ? b.k.d + t * 0.01 : -t * b.p.spin * 0.55; gl.uniform2f(u.uSpin, s, s * 1.35 + 0.2);
          const c = kalo ? [1, 3, 5].map(i => Math.pow(parseInt(b.k.col.slice(i, i + 2), 16) / 200, 2)) : [1, 1, 1]; gl.uniform3f(u.uTint, c[0], c[1], c[2]); const a = kalo ? [0, 0, 0] : AIR[b.p.id]; gl.uniform3f(u.uAir, a[0], a[1], a[2]); gl.uniform1f(u.uStorm, storm && storm.p === b.p ? storm.k : 0);
          box(u.uBox, (b.x - x0) / w * 2 - 1, 1 - (b.y - y0) / h * 2, r * ext / w * 2, r * ext / h * 2);
        });
        ctx.drawImage(cv, 0, 0, W, H, x0, y0, W / dpr, H / dpr);
      },
    };
  })();


  /* a picture painted once and kept */
  const kept = {};
  function keep(id, w, h, fn) { if (!kept[id]) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); kept[id] = c; } return kept[id]; }

  /* Pia'don's star: a white heart, a corona of fine uneven rays, and a wide warm glow */
  function starArt(kind) {
    return keep('star' + kind, 512, 512, (g, S) => {
      const q = rng(41 + kind); g.translate(S / 2, S / 2); g.globalCompositeOperation = 'lighter';
      if (kind === 0) {
        [[250, 'rgba(255,176,84,.20)', 'rgba(255,150,70,.045)'], [120, 'rgba(255,214,140,.42)', 'rgba(255,190,110,.09)'], [46, 'rgba(255,244,214,1)', 'rgba(255,224,160,.5)']].forEach(([R, a, b]) => {
          const e = g.createRadialGradient(0, 0, 0, 0, 0, R); e.addColorStop(0, a); e.addColorStop(0.42, b); e.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = e; g.fillRect(-S / 2, -S / 2, S, S);
        });
        const d = g.createRadialGradient(0, 0, 0, 0, 0, 26); d.addColorStop(0, '#fff'); d.addColorStop(0.72, '#fffaf0'); d.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = d; g.fillRect(-40, -40, 80, 80);
      } else for (let i = 0; i < 110; i++) {
        const a = q() * TAU, L = 50 + Math.pow(q(), 2.6) * 200, w = 0.006 + q() * 0.02;
        const e = g.createRadialGradient(0, 0, 12, 0, 0, L); e.addColorStop(0, 'rgba(255,226,170,' + (0.05 + q() * 0.09).toFixed(3) + ')'); e.addColorStop(1, 'rgba(255,190,120,0)');
        g.fillStyle = e; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, L, a - w, a + w); g.closePath(); g.fill();
      }
    });
  }
  /* the far worlds: Katkan's fur of grey haze, Oskerarean pale and half there, blue Su'Kryulndael */
  function farArt(f, big) {
    const N = big ? 1024 : 128;
    return keep('far-' + f.id + N, N, N, (g, S) => {
      const q = rng(f.id.length * 31 + 3), c = S / 2, R = 30 * N / 128;
      if (big) { farBig(g, S, f, q, c, R); return; }
      if (f.fuzz) { g.lineCap = 'round'; for (let i = 0; i < 420; i++) { const a = q() * TAU, d = R * (0.72 + q() * 0.3), L = 4 + q() * 13; g.strokeStyle = 'rgba(' + (150 + q() * 70 | 0) + ',' + (150 + q() * 66 | 0) + ',' + (168 + q() * 60 | 0) + ',' + (0.1 + q() * 0.3).toFixed(2) + ')'; g.lineWidth = 0.7 + q(); g.beginPath(); g.moveTo(c + Math.cos(a) * d, c + Math.sin(a) * d); g.quadraticCurveTo(c + Math.cos(a) * (d + L * 0.6), c + Math.sin(a) * (d + L * 0.6), c + Math.cos(a + 0.12) * (d + L), c + Math.sin(a + 0.12) * (d + L)); g.stroke(); } }
      else { const h = g.createRadialGradient(c, c, R * 0.9, c, c, R * (f.ghost ? 2 : 1.45)); h.addColorStop(0, f.col + (f.ghost ? '66' : '80')); h.addColorStop(1, f.col + '00'); g.fillStyle = h; g.fillRect(0, 0, S, S); }
      g.save(); g.beginPath(); g.arc(c, c, R, 0, TAU); g.clip(); g.fillStyle = f.col; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 90; i++) { const y = c - R + q() * R * 2, l = q() < 0.5; g.fillStyle = l ? 'rgba(255,255,255,' + (q() * 0.12).toFixed(3) + ')' : 'rgba(10,20,50,' + (q() * 0.16).toFixed(3) + ')'; g.beginPath(); g.ellipse(c - R + q() * R * 2, y, 5 + q() * 22, 0.8 + q() * 3, 0.12, 0, TAU); g.fill(); }
      const n = g.createRadialGradient(c + (f.x < 0.5 ? 13 : -4), c - 15, R * 0.25, c, c, R * 1.12); n.addColorStop(0, 'rgba(0,0,0,0)'); n.addColorStop(0.55, 'rgba(2,3,12,.28)'); n.addColorStop(1, 'rgba(2,3,12,.88)'); g.fillStyle = n; g.fillRect(0, 0, S, S); g.restore();
    });
  }
  /* the same worlds filling half the sky, for their own pages of the Rokarvac */
  function farBig(g, S, f, q, c, R) {
    const mix = (a, b, k) => 'rgb(' + [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)).join(',') + ')';
    const P = { katkan: [[70, 70, 82], [150, 148, 160], [206, 202, 208]], oskerarean: [[118, 132, 166], [190, 204, 228], [240, 246, 255]], sukryulndael: [[14, 48, 104], [46, 112, 176], [150, 206, 236]] }[f.id] || [[60, 60, 80], [120, 120, 150], [210, 210, 230]];
    if (!f.fuzz) { const h = g.createRadialGradient(c, c, R * 0.94, c, c, R * (f.ghost ? 1.9 : 1.28)); h.addColorStop(0, f.col + (f.ghost ? '70' : '90')); h.addColorStop(0.35, f.col + '26'); h.addColorStop(1, f.col + '00'); g.fillStyle = h; g.fillRect(0, 0, S, S); }
    // the ground: value noise wound round the ball, in bands
    const n = 96, V = Array.from({ length: n * n }, () => q()), at = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, k = (i, j) => V[(((Y + j) % n + n) % n) * n + ((X + i) % n + n) % n], a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (k(0, 0) * (1 - a) + k(1, 0) * a) * (1 - b) + (k(0, 1) * (1 - a) + k(1, 1) * a) * b; };
    const fb = (x, y) => { let s = 0, a = 0.5; for (let i = 0; i < 6; i++) { s += a * at(x, y); x = x * 2.03 + 11; y = y * 2.03 + 5; a *= 0.5; } return s; };
    const D = Math.ceil(R * 2), im = g.createImageData(D, D), L = [f.x < 0.5 ? 0.6 : 0.5, -0.45, 0.66];
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      const nx = (x - R) / R, ny = (y - R) / R, d2 = nx * nx + ny * ny; if (d2 >= 1) continue;
      const nz = Math.sqrt(1 - d2), lon = Math.atan2(nx, nz) * 3, lat = Math.asin(ny) * 3, w = fb(lon * 1.4 + 3, lat * 1.4), band = f.fuzz ? 1 : 2.4;
      const h = fb(lon * 1.7 + w * 2.2, lat * 1.7 * band + w * 2.6), e = fb(lon * 1.7 + w * 2.2 + 0.03, lat * 1.7 * band + w * 2.6 + 0.03) - h;
      const li = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2] + e * 7), k = Math.max(0, Math.min(1, (h - 0.26) * 2.3)), rim = Math.pow(1 - nz, 3), i = (y * D + x) * 4;
      for (let j = 0; j < 3; j++) { const b = k < 0.5 ? P[0][j] + (P[1][j] - P[0][j]) * k * 2 : P[1][j] + (P[2][j] - P[1][j]) * (k * 2 - 1); im.data[i + j] = Math.min(255, b * (0.03 + li * 1.1) + rim * li * (90 + 40 * j)); }
      im.data[i + 3] = 255 * Math.min(1, (1 - Math.sqrt(d2)) * R) * (f.ghost ? 0.72 + 0.28 * k : 1);
    }
    const t = document.createElement('canvas'); t.width = t.height = D; t.getContext('2d').putImageData(im, 0, 0); g.drawImage(t, c - R, c - R);
    if (f.fuzz) {   // Katkan's fur, thick all over and standing out past its edge
      g.lineCap = 'round';
      for (let i = 0; i < 26000; i++) { const a = q() * TAU, d = Math.sqrt(q()) * R * 1.01, x = Math.cos(a) * d, y = Math.sin(a) * d, z = Math.sqrt(Math.max(0, 1 - d * d / R / R)), li = Math.max(0, (x * L[0] + y * L[1]) / R + z * L[2]), ln = (5 + q() * 13) * (0.5 + d / R), v = 0.12 + li * (0.75 + q() * 0.4), sw = Math.sin(a * 5 + d * 0.03) * 0.5;
        g.strokeStyle = mix([12, 11, 18], P[q() < 0.35 ? 2 : 1], Math.min(1, v)); g.globalAlpha = 0.25 + q() * 0.4; g.lineWidth = 0.7 + q() * 1.1; const b = Math.atan2(y, x) + sw; g.beginPath(); g.moveTo(c + x, c + y); g.quadraticCurveTo(c + x + Math.cos(b) * ln * 0.6, c + y + Math.sin(b) * ln * 0.6, c + x + Math.cos(b + 0.4) * ln, c + y + Math.sin(b + 0.4) * ln + 2); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
  /* the painted backdrop: space drifts a little as the page moves between worlds, a few near suns twinkle, the star burns */
  function paintedBackdrop(ctx, w, h, t, st, opts, dpr) {
    const M = 1.08, key = Math.round(w) + 'x' + Math.round(h) + '@' + dpr;
    if (st.spaceKey !== key) {
      // while a window is being dragged wider the old picture is stretched; it's painted afresh once the size settles
      if (st.space && st.wantKey !== key) { st.wantKey = key; st.wantAt = t + 0.25; }
      if (!st.space || t >= st.wantAt) { const im = GL.space(w * M, h * M, Math.min(dpr, 1.5)); if (!im) return false; st.space = im; st.spaceKey = key; }
    }
    const px = ((opts.cx == null ? 0.5 : opts.cx) - 0.5) * -0.05 * w + Math.sin(t * 0.021) * w * 0.012, py = ((opts.cy == null ? 0.5 : opts.cy) - 0.5) * -0.05 * h + Math.cos(t * 0.017) * h * 0.012;
    ctx.drawImage(st.space, -(M - 1) / 2 * w + px, -(M - 1) / 2 * h + py, w * M, h * M);
    ctx.globalCompositeOperation = 'lighter';
    const tw = keep('twinkle', 64, 64, (g) => { const e = g.createRadialGradient(32, 32, 0, 32, 32, 30); e.addColorStop(0, '#fff'); e.addColorStop(0.09, 'rgba(255,255,255,.8)'); e.addColorStop(0.25, 'rgba(190,210,255,.12)'); e.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = e; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(220,232,255,.5)'; g.beginPath(); g.moveTo(32, 4); g.lineTo(32.7, 32); g.lineTo(32, 60); g.lineTo(31.3, 32); g.fill(); g.beginPath(); g.moveTo(4, 32); g.lineTo(32, 31.3); g.lineTo(60, 32); g.lineTo(32, 32.7); g.fill(); });
    for (let i = 0; i < 26; i++) { const s = st.stars[i], z = (9 + s[2] * 9) * (0.72 + 0.28 * Math.sin(t * (0.5 + s[2] * 0.6) + s[3])); ctx.globalAlpha = 0.35 + 0.4 * Math.sin(t * (0.7 + s[2] * 0.5) + s[3] * 2) ** 2; ctx.drawImage(tw, s[0] * w + px * 1.6 - z / 2, s[1] * h + py * 1.6 - z / 2, z, z); }
    const sx = w * st.sun[0], sy = h * st.sun[1], R = Math.max(150, Math.min(w, h) * 0.36) * (opts.sunR || 1), br = 1 + 0.02 * Math.sin(t * 0.9);
    ctx.globalAlpha = 1; ctx.drawImage(starArt(0), sx - R * br, sy - R * br, R * 2 * br, R * 2 * br);
    [[1, 0.012, 1], [2, -0.017, 0.8]].forEach(([k, sp, z]) => { ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * sp); ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 0.6 + k * 2); ctx.drawImage(starArt(k), -R * z, -R * z, R * 2 * z, R * 2 * z); ctx.restore(); });
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const show = opts.far !== false && opts.feature && FAR.find(f => f.id === opts.feature);
    if (show) { const z = (opts.featureR || 300) * 512 / 240, bob = Math.sin(t * 0.25) * 4; ctx.globalAlpha = show.ghost ? 0.82 + 0.14 * Math.sin(t * 0.5) : 1; ctx.drawImage(farArt(show, true), w * opts.featureX - z, h * opts.featureY - z + bob, z * 2, z * 2); ctx.globalAlpha = 1; }
    if (opts.far !== false) FAR.forEach(f => {
      if (f === show) return;
      const fx = f.x * w + px * 0.4, fy = f.y * h + py * 0.4, z = f.r * 2.3 * (Math.min(w, h) > 600 ? 1.25 : 1) * 128 / 60;
      ctx.globalAlpha = f.ghost ? 0.5 + 0.25 * Math.sin(t * 0.8) : 0.95; ctx.drawImage(farArt(f), fx - z, fy - z, z * 2, z * 2); ctx.globalAlpha = 1;
      if (opts.labels) { ctx.fillStyle = 'rgba(232,223,200,0.42)'; ctx.font = '10px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(f.name, fx, fy + z * 0.5 + 13); }
    });
    return true;
  }

  /* ---------- the simple drawing, where the painted sky can't run: space, Pia'don's cloud, star, far worlds ---------- */
  function drawBackdrop(ctx, w, h, t, st, opts) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#04050d'); g.addColorStop(0.65, '#0b0913'); g.addColorStop(1, '#161009');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    /* nebulae — a few soft colour clouds */
    [[0.18, 0.28, '#5b3a7a'], [0.78, 0.62, '#23586a'], [0.5, 0.9, '#6a3a28']].forEach(([x, y, c], i) => {
      const rr = Math.max(w, h) * (0.32 + i * 0.05);
      const ng = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, rr);
      ng.addColorStop(0, c + '26'); ng.addColorStop(1, c + '00');
      ctx.fillStyle = ng; ctx.fillRect(0, 0, w, h);
    });

    /* Pia'don's outer cloud — a pale ring of dust across the sky */
    ctx.save();
    ctx.translate(w * 0.5, h * 0.36); ctx.rotate(-0.16);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = 'rgba(233,214,170,' + (0.035 - k * 0.009) + ')';
      ctx.lineWidth = 26 + k * 22;
      ctx.beginPath(); ctx.ellipse(0, 0, w * 0.78, h * 0.14, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    }
    ctx.restore();

    /* stars */
    st.stars.forEach(s => {
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.4 + s[3]));
      ctx.fillStyle = s[4];
      ctx.fillRect(s[0] * w, s[1] * h, s[2], s[2]);
    });
    ctx.globalAlpha = 1;

    /* a dim quasar — long in the sky, small, and cold */
    const qx = w * 0.14, qy = h * 0.62;
    ctx.strokeStyle = 'rgba(190,210,255,0.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(qx - 7, qy); ctx.lineTo(qx + 7, qy); ctx.moveTo(qx, qy - 7); ctx.lineTo(qx, qy + 7); ctx.stroke();
    ctx.fillStyle = 'rgba(220,230,255,0.7)'; ctx.fillRect(qx - 1, qy - 1, 2, 2);

    /* Pia'don's star */
    const sx = w * st.sun[0], sy = h * st.sun[1];
    const R = Math.max(90, Math.min(w, h) * 0.2);
    const sg = ctx.createRadialGradient(sx, sy, 3, sx, sy, R);
    sg.addColorStop(0, '#fff8e0'); sg.addColorStop(0.12, '#ffe39acc'); sg.addColorStop(0.4, '#ffd76a33'); sg.addColorStop(1, '#ffd76a00');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, R, 0, TAU); ctx.fill();

    /* the other worlds of Pia'don */
    if (opts.far !== false) {
      FAR.forEach(f => {
        const fx = f.x * w, fy = f.y * h;
        ctx.globalAlpha = f.ghost ? 0.35 + 0.2 * Math.sin(t * 0.8) : 0.8;
        if (f.fuzz) {
          const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, f.r * 2.4);
          fg.addColorStop(0, f.col); fg.addColorStop(0.5, f.col + '88'); fg.addColorStop(1, f.col + '00');
          ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, f.r * 2.4, 0, TAU); ctx.fill();
        } else {
          ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(fx, fy, f.r, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (opts.labels) {
          ctx.fillStyle = 'rgba(232,223,200,0.32)'; ctx.font = '9px Georgia, serif'; ctx.textAlign = 'center';
          ctx.fillText(f.name, fx, fy + f.r + 12);
        }
      });
    }
  }

  /* ---------- one Tatu: sea, continents, mist, night side ---------- */
  function drawTatu(ctx, p, x, y, r, t, sun) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();

    const sg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    sg.addColorStop(0, shade(p.sea, 25)); sg.addColorStop(1, p.seaDeep);
    ctx.fillStyle = sg; ctx.fillRect(x - r, y - r, r * 2, r * 2);

    /* continents scroll with the Tatu's spin and squash toward the limb */
    const spin = t * p.spin;
    p.lands.forEach(l => {
      let u = (l.u + spin) % 1; if (u < 0) u += 1;
      const lon = (u - 0.5) * Math.PI;                    // -90°..90° visible hemisphere band
      if (Math.abs(lon) > 1.5) return;
      const lx = x + Math.sin(lon) * r;
      const ly = y + l.v * r * 0.78;
      const squash = Math.max(0.15, Math.cos(lon));
      ctx.fillStyle = l.col;
      l.lobes.forEach(([dx, dy, rr]) => {
        ctx.beginPath();
        ctx.ellipse(lx + dx * r * squash, ly + dy * r, rr * r * squash + 0.6, rr * r * 0.8 + 0.6, 0, 0, TAU);
        ctx.fill();
      });
    });

    if (p.volcanic) {                                       // Leotik's fire-glints
      for (let i = 0; i < 4; i++) {
        const a = spin * TAU * 1.2 + i * 1.7;
        const gx = x + Math.cos(a) * r * 0.55, gy = y + Math.sin(a * 1.3) * r * 0.45;
        ctx.fillStyle = 'rgba(255,120,50,' + (0.35 + 0.35 * Math.sin(t * 2 + i)) + ')';
        ctx.beginPath(); ctx.arc(gx, gy, Math.max(0.8, r * 0.05), 0, TAU); ctx.fill();
      }
    }

    if (p.mistCap) {                                        // Nekh FtiSular — the misted north
      const mg = ctx.createLinearGradient(x, y - r, x, y - r * 0.35);
      mg.addColorStop(0, 'rgba(176,168,200,0.85)'); mg.addColorStop(1, 'rgba(150,140,180,0)');
      ctx.fillStyle = mg; ctx.fillRect(x - r, y - r, r * 2, r * 0.7);
      const ice = ctx.createLinearGradient(x, y + r, x, y + r * 0.7);  // Su'Kryundel, the frozen south
      ice.addColorStop(0, 'rgba(230,236,245,0.75)'); ice.addColorStop(1, 'rgba(230,236,245,0)');
      ctx.fillStyle = ice; ctx.fillRect(x - r, y + r * 0.7, r * 2, r * 0.3);
    }

    /* night side, away from Pia'don's star */
    const dx = x - sun[0], dy = y - sun[1], dl = Math.hypot(dx, dy) || 1;
    const nx = dx / dl, ny = dy / dl;
    const ng = ctx.createLinearGradient(x - nx * r, y - ny * r, x + nx * r, y + ny * r);
    ng.addColorStop(0, 'rgba(0,0,0,0)'); ng.addColorStop(0.5, 'rgba(0,0,0,0.12)'); ng.addColorStop(1, 'rgba(2,2,8,0.78)');
    ctx.fillStyle = ng; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();

    /* atmosphere rim */
    ctx.strokeStyle = 'rgba(150,200,240,0.28)'; ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath(); ctx.arc(x, y, r + ctx.lineWidth * 0.4, 0, TAU); ctx.stroke();
  }

  function drawKalo(ctx, k, x, y, R, t, sun) {
    const kr = Math.max(1.6, R * k.r);
    ctx.fillStyle = k.col; ctx.beginPath(); ctx.arc(x, y, kr, 0, TAU); ctx.fill();
    const dx = x - sun[0], dy = y - sun[1], dl = Math.hypot(dx, dy) || 1;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.arc(x + dx / dl * kr * 0.45, y + dy / dl * kr * 0.45, kr * 0.85, 0, TAU); ctx.fill();
  }

  /* ---------- the whole scene ---------- */
  function frame(ctx, w, h, t, st, opts, dpr) {
    let painted = GL.ok();
    if (opts.bg !== false) { if (!painted || !paintedBackdrop(ctx, w, h, t, st, opts, dpr)) { painted = false; drawBackdrop(ctx, w, h, t, st, opts); } }
    else ctx.clearRect(0, 0, w, h);

    const cx = w * (opts.cx == null ? 0.5 : opts.cx), cy = h * (opts.cy == null ? 0.5 : opts.cy);
    const TILT = 0.36;
    const spaceX = Math.min(cx, w - cx) - 14, spaceY = Math.min(cy, h - cy) - 14;
    const R = opts.free ? opts.maxR : Math.max(8, Math.min(opts.maxR || 64, spaceX / 5.9, spaceY / (5.9 * TILT + 1.2)));
    const sun = [w * st.sun[0], h * st.sun[1]];

    /* the camera can ride along with one Tatu (or part of the way between two): that one then stays at cx, cy */
    let fx = 0, fy = 0;
    if (opts.focus) TATU.forEach((p, i) => { if (!p.orbit) return; const a = t * p.speed + p.phase, k = opts.focus[i] || 0; fx += k * Math.cos(a) * p.orbit * R; fy += k * Math.sin(a) * p.orbit * R * TILT; });
    /* place every body, then paint back-to-front */
    const bodies = [];
    TATU.forEach(p => {
      const a = p.orbit ? t * p.speed + p.phase : 0;
      const px = cx - fx + Math.cos(a) * p.orbit * R, py = cy - fy + Math.sin(a) * p.orbit * R * TILT;
      const depth = p.orbit ? Math.sin(a) : 0;
      const pr = R * p.rel * (1 + depth * 0.08);
      bodies.push({ kind: 'tatu', p, x: px, y: py, r: pr, z: py });
      (p.kalo || []).forEach(k => {
        let ka = t * k.s + (k.d * 3.1);
        let kd = k.d;
        if (k.dance) kd = k.d + Math.sin(t * 0.7) * 0.45;    // the little moon that dances on near passes
        const kx = px + Math.cos(ka) * pr * kd, ky = py + Math.sin(ka) * pr * kd * 0.42;
        bodies.push({ kind: 'kalo', k, x: kx, y: ky, r: pr, z: ky + (Math.sin(ka) > 0 ? 0.01 : -0.01) });
      });
    });

    /* orbits */
    ctx.lineWidth = 1;
    TATU.forEach(p => {
      if (!p.orbit) return;
      ctx.strokeStyle = 'rgba(217,184,122,0.12)';
      ctx.beginPath(); ctx.ellipse(cx - fx, cy - fy, p.orbit * R, p.orbit * R * TILT, 0, 0, TAU); ctx.stroke();
    });

    bodies.sort((a, b) => a.z - b.z);
    const S = opts.storm !== false ? stormAt(bodies.filter(b => b.kind === 'tatu'), t) : null;
    if (painted) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; bodies.forEach(b => { const q = b.kind === 'tatu' ? b.r * 1.55 : Math.max(8, b.r * b.k.r * 1.2 + 2); x0 = Math.min(x0, b.x - q); x1 = Math.max(x1, b.x + q); y0 = Math.min(y0, b.y - q); y1 = Math.max(y1, b.y + q); });
      x0 = Math.floor(Math.max(0, x0)); y0 = Math.floor(Math.max(0, y0)); x1 = Math.ceil(Math.min(w, x1)); y1 = Math.ceil(Math.min(h, y1));
      if (x1 > x0 && y1 > y0) GL.bodies(ctx, bodies, x0, y0, x1 - x0, y1 - y0, dpr, t, sun, S && S.k > 0 ? { p: S.host.p, k: S.k } : null);
    } else bodies.forEach(b => {
      if (b.kind === 'tatu') drawTatu(ctx, b.p, b.x, b.y, b.r, t, sun);
      else drawKalo(ctx, b.k, b.x, b.y, b.r, t, sun);
    });

    /* the Sunear'Zikhron: wraps one world, then crosses through the Duat to the next */
    if (S) drawStorm(ctx, S, t, painted);

    if (opts.onLayout) {
      const sr = Math.max(90, Math.min(w, h) * 0.2);
      opts.onLayout({
        cluster: { x: cx - fx, y: cy - fy, rx: R * 5.9, ry: R * (5.9 * TILT + 1.2) },
        tatu: bodies.filter(b => b.kind === 'tatu').map(b => ({ id: b.p.id, name: b.p.name, x: b.x, y: b.y, r: b.r })),
        far: opts.far === false ? [] : FAR.map(f => ({ id: f.id, name: f.name, x: f.x * w, y: f.y * h, r: f.r })),
        star: { x: sun[0], y: sun[1], r: sr * 0.22 },
      });
    }

    /* labels */
    if (opts.labels) {
      bodies.forEach(b => {
        if (b.kind === 'tatu') {
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(232,210,160,0.78)'; ctx.font = Math.round(Math.max(10, Math.min(15, b.r * 0.34))) + 'px Georgia, serif';
          ctx.fillText(b.p.name, b.x, b.y + b.r + 15);
        } else if (b.k.name && opts.labels === 'full') {
          ctx.fillStyle = 'rgba(232,223,200,0.35)'; ctx.font = '9px Georgia, serif'; ctx.textAlign = 'center';
          ctx.fillText(b.k.name, b.x, b.y - 6);
        }
      });
    }
  }

  const STORM_HOLD = 9, STORM_PASS = 2.5;           // seconds on a world, seconds crossing
  function stormAt(tatu, t) {
    const cycle = STORM_HOLD + STORM_PASS;
    const order = [0, 1, 2];                          // Velki → Xikia → Leotik → Velki …
    const n = Math.floor(t / cycle), f = t - n * cycle;
    const host = tatu.find(b => b.p === TATU[order[n % 3]]);
    const next = tatu.find(b => b.p === TATU[order[(n + 1) % 3]]);
    if (!host || !next) return null;
    return { host, next, f, k: f < STORM_HOLD ? Math.min(1, f / 1.2, (STORM_HOLD - f) / 1.2) : 0 };        // swell in, ebb out
  }
  function drawStorm(ctx, S, t, painted) {
    const { host, next, f, k } = S;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (f < STORM_HOLD) {
      for (let i = 0; i < (painted ? 0 : 3); i++) {
        const rr = host.r * (1.18 + i * 0.1);
        const a0 = t * (0.9 + i * 0.25) + i * 2.1;
        ctx.strokeStyle = 'rgba(104,224,232,' + (0.16 * k) + ')';
        ctx.lineWidth = Math.max(1.5, host.r * (0.16 - i * 0.03));
        ctx.beginPath(); ctx.ellipse(host.x, host.y, rr, rr * 0.9, 0.3, a0, a0 + Math.PI * 1.25); ctx.stroke();
      }
      /* RubberMcFly at play — the only time they glow */
      for (let i = 0; i < 5; i++) {
        const a = t * (1.6 + i * 0.21) + i * 1.3;
        const rr = host.r * (1.25 + 0.12 * Math.sin(t * 1.3 + i));
        ctx.fillStyle = 'rgba(200,184,232,' + (0.7 * k) + ')';
        ctx.beginPath(); ctx.arc(host.x + Math.cos(a) * rr, host.y + Math.sin(a) * rr * 0.9, Math.max(1, Math.min(2.6, host.r * 0.045)), 0, TAU); ctx.fill();
      }
    } else {
      /* the crossing — a thin thread through the Duat */
      const p = (f - STORM_HOLD) / STORM_PASS;
      const ex = host.x + (next.x - host.x) * p, ey = host.y + (next.y - host.y) * p;
      const tail = Math.max(0, p - 0.35);
      const sx = host.x + (next.x - host.x) * tail, sy = host.y + (next.y - host.y) * tail;
      const lg = ctx.createLinearGradient(sx, sy, ex, ey);
      lg.addColorStop(0, 'rgba(157,127,224,0)'); lg.addColorStop(1, 'rgba(104,224,232,0.55)');
      ctx.strokeStyle = lg; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = 'rgba(180,240,245,0.8)';
      ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function mount(cv, opts) {
    opts = opts || {};
    const ctx = cv.getContext('2d');
    const r = rng(opts.seed || 7);
    const st = {
      sun: opts.sun || [0.84, 0.18],
      stars: Array.from({ length: opts.stars || 190 }, () => [r(), r(), r() * 1.5 + 0.4, r() * 20, r() < 0.12 ? '#ffe7b0' : (r() < 0.1 ? '#b8d4ff' : '#ffffff')]),
    };
    let reduce = false;
    try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
    const t0 = performance.now() - (opts.startAt || 14) * 1000;
    let raf = 0;
    let gate = DYA.util.fpsGate(60), cap = 2, last = 0, slow = 0, seen = 0;
    function tick(now) {
      if (!cv.isConnected) { cancelAnimationFrame(raf); return; }
      if (!gate(now)) { raf = requestAnimationFrame(tick); return; }
      /* on a computer that can't keep up it draws softer, then half as often */
      const gap = now - last; last = now;
      if (gap < 250) { seen++; slow += ((gap > 27 ? 1 : 0) - slow) * 0.03; if (seen > 90 && slow > 0.6 && !window.DYA_SKY_FORCE) { seen = 0; slow = 0; if (cap > 1) cap = 1; else if (cap > 0.7) cap = 0.7; else if (gate.half !== true) { gate = DYA.util.fpsGate(30); gate.half = true; } } }
      const dpr = Math.min(cap, window.devicePixelRatio || 1);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (w && h) {
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const t = (now - t0) / 1000 * (reduce ? 0.15 : 1) * (opts.speed || 1);
        frame(ctx, w, h, t, st, opts, dpr);
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return { stop() { cancelAnimationFrame(raf); } };
  }

  DYA.mbaruSky = { mount, TATU, FAR };
})();

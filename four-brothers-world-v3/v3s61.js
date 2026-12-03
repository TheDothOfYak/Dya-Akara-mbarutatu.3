// © 2026 Isaac Flake. All Rights Reserved.
// v3s61 (3.44 test branch): cave types (McKay 2026-12-02), new small-block worlds only. About 5 special caves per layer,
// each layer with its favourites (carved before v3s57 shapes the small blocks, so they get ragged small-block edges too):
//   top band: root tangles, long tunnels, huge halls; Coral: flooded grottos, crystal geodes, halls; Kelp: underground
//   lakes, mushroom groves, tunnels; Scald: lava pockets, chasms, halls; Bone: halls, chasms, geodes; Void: geodes, tunnels,
//   chasms.
//   * Huge halls about 100 x 50 blocks with a flat floor, rock pillars and hanging spikes.  * Long winding tunnels.
//   * Crystal geodes: round hollows lined with glowing crystal blocks and crystals.  * Flooded grottos and lakes.
//   * Mushroom groves with giant glowing mushrooms (stem and cap blocks you can mine).  * Chasms: deep jagged drops.
//   * Root tangles: root blocks winding through a hollow, hanging roots.  * Lava pockets: magma pools in the Scald.
//   Some have something to find: a chest of the layer's loot, or a cluster of the layer's ore.
// meta.v3caves lists them ({ kind, x, y, j }).
(function (RW) {
  'use strict';
  const F = RW.v3fine, A = RW.art; if (!F || !RW.TILES) return;
  const T = RW.T;
  const addTile = (d) => { if (T[d.key] != null) return T[d.key]; const id = RW.TILES.length; RW.TILES.push(Object.assign({}, d, { id })); T[d.key] = id; return id; };
  const STEM = addTile({ key: 'v3mush_stem', name: 'Giant Mushroom Stem', solid: true, hard: 1, time: 0.4, drop: 'v3mush_stem', colors: ['#d8ccb8', '#eee4d2', '#a89c88'], tex: 'layer' });
  const CAP = addTile({ key: 'v3mush_cap', name: 'Glowing Mushroom Cap', solid: true, hard: 1, time: 0.4, drop: 'v3mush_cap', colors: ['#6a4ab0', '#9a7ae0', '#3a2a70'], tex: 'nodule', light: [0.16, 0.1, 0.3] });
  const ROOT = addTile({ key: 'v3root', name: 'Root', solid: true, hard: 1, time: 0.3, drop: 'v3root', colors: ['#5a3e28', '#7a5638', '#3a2818'], tex: 'layer' });
  const R = RW.register; if (R) [['v3mush_stem', 'Giant Mushroom Stem', '#d8ccb8', '#a89c88'], ['v3mush_cap', 'Glowing Mushroom Cap', '#9a7ae0', '#3a2a70'], ['v3root', 'Root', '#7a5638', '#3a2818']].forEach(([id, name, a, b]) => { if (!RW.ITEMS[id]) R.item({ id, name, kind: 'place', place: id, stack: 999, icon: { s: 'block', a, b } }); });
  if (A && A.buildTiles) { try { A.buildTiles(); } catch (e) { /* plain */ } }

  const FAV = { 6: ['roots', 'tunnel', 'hall'], 5: ['grotto', 'geode', 'hall'], 4: ['lake', 'grove', 'tunnel'], 3: ['lava', 'chasm', 'hall'], 2: ['hall', 'chasm', 'geode'], 1: ['geode', 'tunnel', 'chasm'] };
  const ORE = { 6: 'iron', 5: 'v3coralite', 4: 'v3verdigrite', 3: 'v3cindrite', 2: 'v3fossilite', 1: 'v3nullstone' };
  const CHEST = ['v3c_camp', 'v3c_ruin'];
  F.preRoughen = function (out) {
    const L = RW.v3ringsLib; if (!L || !L.on) return;
    const W = out.W, Hh = out.H, fg = out.fg, m = out.meta || {}, TL = RW.TILES, AIR = T.air, WATER = T.water;
    const seed = (m.seed | 0) || 1; let st = (seed ^ 0x5f3759df) >>> 0;
    const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= Hh ? T.bedrock : fg[y * W + x]);
    const lairs = m.v3lairs || [], structs = m.v3structs || [], towns = (m.caverns || []).filter((c) => c.kind === 'village' || c.kind === 'town');
    const busy = (x, y, pad) => lairs.some((l) => ((x - l.x) / (l.rx + pad)) ** 2 + ((y - l.y) / (l.ry + pad)) ** 2 < 1)
      || towns.some((c) => Math.abs(x - c.cx) < (c.rx || 60) + pad && Math.abs(y - c.cy) < (c.ry || 40) + pad)
      || structs.some((s) => x >= (s.x0 != null ? s.x0 : s.x - 12) - pad && x <= (s.x1 != null ? s.x1 : s.x + 12) + pad && y >= (s.y0 != null ? s.y0 : s.y - 8) - pad && y <= (s.y1 != null ? s.y1 : s.y + 8) + pad)
      || (m.v3shaft && Math.abs(x - (m.v3shaft.x || 0)) < 12 + pad);
    const nat = (id) => { const t = TL[id]; return !!(t && t.solid && !t.decor && /^(rough|layer|sand|soil|soil2|pebble|nodule|spire|ore|facet|bone)$/.test(t.tex || '') && !/seal|anchor|vault|ruin|waystone/.test(t.key || '')); };
    const bandOf = (y) => { if (y < L.TOP[0]) return 6; for (let k = 0; k < 5; k++) if (y >= L.TOP[k] && y < L.TOP[k + 1]) return L.BJ[k]; return 0; };
    const range = (j) => { if (j === 6) return [170, L.TOP[0] - 12]; const k = L.BJ.indexOf(j); return [L.TOP[k] + 10, L.TOP[k + 1] - 10]; };
    const rockOf = (j) => (j === 6 ? T.stone : L.ROCK[j] != null ? (typeof L.ROCK[j] === 'number' ? L.ROCK[j] : T[L.ROCK[j]]) : T.stone);
    // what fills open space here: water if the layer's caves are mostly flooded
    const fillOf = (cx, cy) => { let w = 0, a = 0; for (let y = cy - 30; y <= cy + 30; y += 3) for (let x = cx - 60; x <= cx + 60; x += 3) { const id = get(x, y); if (id === WATER) w++; else if (id === AIR) a++; } return w > a ? WATER : AIR; };
    const carve = (x, y, fill) => { if (x < 2 || y < 2 || x >= W - 2 || y >= Hh - 2) return; const id = fg[y * W + x]; if (nat(id) || id === AIR || id === WATER) fg[y * W + x] = fill; };
    const put = (x, y, id) => { if (x < 2 || y < 2 || x >= W - 2 || y >= Hh - 2) return; const cur = fg[y * W + x]; if (nat(cur) || cur === AIR || cur === WATER) fg[y * W + x] = id; };
    const caves = (m.v3caves = []);
    const floorAt = (x, y0, y1) => { for (let y = y0; y <= y1; y++) if (TL[get(x, y)].solid) return y; return null; };
    const reward = (cx, cy, j, r) => {
      if (rnd() < 0.5) {   // a chest on the floor
        for (let dx = 0; dx < 20; dx++) { const x = cx + (dx % 2 ? dx : -dx) / 2 | 0, f = floorAt(x, cy - r, cy + r + 10); if (f == null || get(x, f - 1) !== AIR && get(x, f - 1) !== WATER) continue; const key = CHEST[(rnd() * CHEST.length) | 0]; if (T[key] != null) { fg[(f - 1) * W + x] = T[key]; return 'chest'; } }
      } else {   // an ore cluster in the wall
        const ore = T[ORE[j]]; if (ore == null) return null; const a = rnd() * 6.283, ox = Math.round(cx + Math.cos(a) * (r + 2)), oy = Math.round(cy + Math.sin(a) * (r * 0.5 + 2));
        for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 6 + rnd() * 4 && nat(get(ox + x, oy + y))) fg[(oy + y) * W + ox + x] = ore;
        return 'ore';
      }
      return null;
    };
    const SHAPES = {
      hall(cx, cy, j, fill) {   // about 100 x 50, flat floor, pillars, hanging spikes
        const rx = 44 + rnd() * 12, ry = 21 + rnd() * 6, fy = cy + ry * 0.62;
        for (let y = Math.floor(cy - ry); y <= Math.ceil(fy); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2, wob = 0.08 * Math.sin(x * 0.3 + y * 0.2); if (e < 1 + wob && y <= fy) carve(x, y, fill); }
        const rock = rockOf(j);
        for (let p = 0; p < 2 + ((rnd() * 2) | 0); p++) { const px = Math.round(cx - rx * 0.6 + rnd() * rx * 1.2), w = 2 + ((rnd() * 3) | 0); for (let y = Math.floor(cy - ry); y <= Math.ceil(fy); y++) { const ww = w + (Math.abs(y - cy) > ry * 0.5 ? 1 : 0); for (let x = px - ww; x <= px + ww; x++) put(x, y, rock); } }
        for (let s = 0; s < 14; s++) { const sx = Math.round(cx - rx * 0.8 + rnd() * rx * 1.6), top = floorAt(sx, Math.floor(cy - ry - 2), Math.floor(cy)); if (top != null) continue; let y = Math.floor(cy - Math.sqrt(Math.max(0, 1 - ((sx - cx) / rx) ** 2)) * ry); const len = 3 + ((rnd() * 7) | 0); for (let k = 0; k < len; k++) { const half = Math.max(0, Math.floor((len - k) / 3)); for (let x = sx - half; x <= sx + half; x++) put(x, y + k, rock); } }
      },
      tunnel(cx, cy, j, fill) {   // long and winding
        let x = cx, y = cy, a = rnd() * 6.283; const n = 140 + ((rnd() * 90) | 0);
        for (let k = 0; k < n; k++) { a += (rnd() - 0.5) * 0.5; a = Math.atan2(Math.sin(a) * 0.55, Math.cos(a)); x += Math.cos(a) * 1.4; y += Math.sin(a) * 1.4; const r = 1.6 + Math.sin(k * 0.13) * 0.6; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= r * r) carve(Math.round(x + dx), Math.round(y + dy), fill); }
      },
      geode(cx, cy, j, fill) {   // a round hollow lined with glowing crystal
        const r = 8 + rnd() * 5, cb = T.crystalblock != null ? T.crystalblock : rockOf(j), cr = ['c_purple', 'c_blue', 'c_green', 'c_red'].map((k) => T[k]).filter((v) => v != null);
        for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) { const d = Math.hypot(x - cx, (y - cy) * 1.1); if (d < r) carve(x, y, fill); else if (d < r + 1.6) put(x, y, cb); }
        for (let k = 0; k < 18; k++) { const a = rnd() * 6.283, x = Math.round(cx + Math.cos(a) * (r - 1)), y = Math.round(cy + Math.sin(a) * (r - 1) / 1.1); if ((get(x, y) === fill) && cr.length && (TL[get(x, y + 1)].solid || TL[get(x, y - 1)].solid)) fg[y * W + x] = cr[(rnd() * cr.length) | 0]; }
      },
      grotto(cx, cy, j) {   // a flooded basin, water to the brim
        const rx = 20 + rnd() * 8, ry = 8 + rnd() * 4;
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) carve(x, y, y > cy - ry * 0.3 ? WATER : get(x, y) === WATER ? WATER : AIR);
      },
      lake(cx, cy, j) {   // an underground lake under a cave roof
        const rx = 22 + rnd() * 10, ry = 12 + rnd() * 4;
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) carve(x, y, y > cy ? WATER : AIR);
      },
      grove(cx, cy, j, fill) {   // giant glowing mushrooms in a hollow
        const rx = 26 + rnd() * 8, ry = 13 + rnd() * 3, fy = Math.round(cy + ry * 0.6);
        for (let y = Math.floor(cy - ry); y <= fy; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) carve(x, y, fill);
        for (let n = 0; n < 3 + ((rnd() * 3) | 0); n++) { const mx = Math.round(cx - rx * 0.7 + rnd() * rx * 1.4), base = floorAt(mx, Math.round(cy), fy + 6); if (base == null) continue; const h = 6 + ((rnd() * 7) | 0), cw = 3 + ((rnd() * 3) | 0);
          for (let y = base - 1; y >= base - h; y--) put(mx, y, STEM);
          for (let y = 0; y < 3; y++) for (let x = -cw + y; x <= cw - y; x++) put(mx + x, base - h - y, CAP); }
        const sm = [T.soulshroom, T.wildmush].filter((v) => v != null); for (let k = 0; k < 20 && sm.length; k++) { const x = Math.round(cx - rx * 0.9 + rnd() * rx * 1.8), f = floorAt(x, Math.round(cy - ry), fy + 6); if (f != null && get(x, f - 1) === fill) fg[(f - 1) * W + x] = sm[(rnd() * sm.length) | 0]; }
      },
      chasm(cx, cy, j, fill) {   // a deep jagged drop
        const h = 40 + rnd() * 40, w0 = 4 + rnd() * 4; let x = cx;
        for (let y = Math.floor(cy - h / 2); y <= cy + h / 2; y++) { x += (rnd() - 0.5) * 1.2; const w = w0 + Math.sin(y * 0.2) * 1.5 + rnd(); for (let dx = -Math.ceil(w); dx <= Math.ceil(w); dx++) if (Math.abs(dx) <= w) carve(Math.round(x + dx), y, fill); }
      },
      roots(cx, cy, j, fill) {   // a hollow with roots winding through it, hanging roots
        const rx = 18 + rnd() * 8, ry = 10 + rnd() * 3;
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) carve(x, y, fill);
        for (let n = 0; n < 5; n++) { let x = cx - rx + rnd() * rx * 2, y = cy - ry; let a = 1.2 + (rnd() - 0.5); for (let k = 0; k < 40; k++) { a += (rnd() - 0.5) * 0.6; x += Math.cos(a); y += Math.abs(Math.sin(a)) * 0.9; if (y > cy + ry) break; put(Math.round(x), Math.round(y), ROOT); } }
        const hr = T.v3p_roots; if (hr != null) for (let k = 0; k < 14; k++) { const x = Math.round(cx - rx * 0.9 + rnd() * rx * 1.8); for (let y = Math.round(cy - ry); y < cy; y++) if (get(x, y) === fill && TL[get(x, y - 1)].solid) { fg[y * W + x] = hr; break; } }
      },
      lava(cx, cy, j, fill) {   // a pocket with a magma pool
        const rx = 12 + rnd() * 6, ry = 6 + rnd() * 3, mg = T.v3magma != null ? T.v3magma : rockOf(j);
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e < 1) carve(x, y, y > cy + ry * 0.45 ? mg : fill); }
      },
    };
    const RAD = { hall: 60, tunnel: 30, geode: 16, grotto: 30, lake: 34, grove: 36, chasm: 12, roots: 28, lava: 20 };
    for (const j of [6, 5, 4, 3, 2, 1]) {
      const [y0, y1] = range(j); if (!(y1 > y0 + 20)) continue;
      const want = 4 + ((rnd() * 3) | 0); let made = 0, tries = 0;
      while (made < want && tries++ < 200) {
        const kind = FAV[j][(rnd() * 3) | 0], r = RAD[kind], cx = Math.round(80 + rnd() * (W - 160)), cy = Math.round(y0 + 25 + rnd() * Math.max(1, y1 - y0 - 50));
        if (bandOf(cy - 30) !== j || bandOf(cy + 30) !== j || busy(cx, cy, r) || caves.some((c) => Math.hypot(c.x - cx, c.y - cy) < r + 50)) continue;
        const fill = fillOf(cx, cy); SHAPES[kind](cx, cy, j, fill);
        const got = kind === 'tunnel' || kind === 'chasm' ? null : reward(cx, cy, j, Math.min(20, r / 2));
        caves.push({ kind, x: cx, y: cy, j, has: got }); made++;
      }
    }
  };
})(window.RW);

// © 2026 Isaac Flake. All Rights Reserved.
// v3s56 (3.43): deeper feels deeper (McKay 2026-12-02). Each layer down is 30% darker than the one above (Coral as now,
// Kelp x0.7, Scald x0.49, Bone x0.34, Void x0.24). New worlds also get natural light: glowing mushrooms, crystal
// clusters, glowing moss on ceilings, and each layer's own glow (glow coral and bulbs in Coral, kelp bulbs in Kelp, ember
// weed in Scald, marrow lilies and soul mushrooms in Bone, star polyps in Void), fewer the deeper you go: about one every
// 15 blocks of cave floor or ceiling in the top cave band down to one every 60 in the Void. None in towns, lairs or ruins.
(function (RW) {
  'use strict';
  const def = RW.WORLDS && RW.WORLDS.rock, T = RW.T;
  if (!def || !RW.TILES) return;

  // ---- 30% darker each layer down ----
  if (def.ambientAt) { const bA = def.ambientAt; def.ambientAt = function (x, y) {
    const v = bA.apply(this, arguments), L = RW.v3ringsLib; if (typeof v !== 'number' || !L || !L.on || y < L.TOP[0]) return v;
    try { const j = L.regionAt(x, y).j; return j >= 1 && j <= 5 ? v * Math.pow(0.7, 5 - j) : v; } catch (e) { return v; } }; }

  // ---- natural light blocks ----
  const add = (d) => { if (T[d.key] != null) return T[d.key]; const id = RW.TILES.length; RW.TILES.push(Object.assign({}, d, { id })); T[d.key] = id; return id; };
  const plant = (key, name, style, mount, col, light) => add({ key, name, solid: false, hard: 0, time: 0.1, drop: 'glow_mushroom', decor: 'v3plant', v3plant: style, v3pc: col, v3mount: mount, soft: true, light });
  const GLOWMOSS = plant('v3g_glowmoss', 'Glowing Moss', 'moss', 'ceil', ['#3ac0a0', '#9affe0', '#1a5a4a'], [0.06, 0.2, 0.17]);
  const GLOWCORAL = plant('v3g_glowcoral', 'Glow Coral', 'fan', 'floor', ['#ff7aa0', '#ffd0e0', '#8a2a50'], [0.2, 0.08, 0.13]);
  const KELPBULB = plant('v3g_kelpbulb', 'Kelp Bulb', 'bulb', 'floor', ['#c0e060', '#f4ffc0', '#5a7a20'], [0.15, 0.2, 0.06]);
  const k = (key) => (T[key] != null ? T[key] : null);
  // per band (j: 6 = the top cave band, 5 Coral ... 1 Void): what can grow, floor / ceiling, and one per how many cells
  const KINDS = () => ({
    6: { every: 15, floor: [k('soulshroom'), k('c_blue'), k('c_green')], ceil: [GLOWMOSS] },
    5: { every: 20, floor: [GLOWCORAL, k('v3p_glowbulb'), k('c_red')], ceil: [GLOWMOSS] },
    4: { every: 27, floor: [KELPBULB, k('v3k_glowplant')], ceil: [GLOWMOSS] },
    3: { every: 36, floor: [k('v3p_emberweed'), k('c_red')], ceil: [] },
    2: { every: 47, floor: [k('v3p_marrowlily'), k('soulshroom')], ceil: [GLOWMOSS] },
    1: { every: 60, floor: [k('v3p_starpolyp'), k('c_purple')], ceil: [] },
  });
  const H = (a, b, s) => RW.hash2(a, b, s);
  const prevGen = def.generate;
  def.generate = function () {
    const out = prevGen.apply(this, arguments);
    try { if (RW.v3ringsOn && RW.v3ringsOn() && RW.v3layers2On && RW.v3layers2On()) grow(out); } catch (e) { console.warn('v3s56 glow', e); }
    return out;
  };
  function grow(out) {
    const L = RW.v3ringsLib, W = out.W, Hh = out.H, fg = out.fg, m = out.meta || {}, KD = KINDS(), TL = RW.TILES;
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= Hh ? T.bedrock : fg[y * W + x]);
    const open = (t) => t === T.air || t === T.water;
    const natSolid = (t) => { const d = TL[t]; return !!(d && d.solid && !d.decor && !d.loot && !d.storage && !/brick|plank|plate|vault|ruin|seal|chest/.test(d.key || '')); };
    // keep clear of lairs, towns and structures
    const lairs = m.v3lairs || [], structs = m.v3structs || [], towns = (m.caverns || []).filter((c) => c.kind === 'village' || c.kind === 'town');
    const busy = (x, y) => lairs.some((l) => ((x - l.x) / (l.rx + 6)) ** 2 + ((y - l.y) / (l.ry + 6)) ** 2 < 1)
      || towns.some((c) => Math.abs(x - c.cx) < (c.rx || 60) + 6 && Math.abs(y - c.cy) < (c.ry || 40) + 6)
      || structs.some((s) => x >= (s.x0 != null ? s.x0 : s.x - 12) - 3 && x <= (s.x1 != null ? s.x1 : s.x + 12) + 3 && y >= (s.y0 != null ? s.y0 : s.y - 8) - 3 && y <= (s.y1 != null ? s.y1 : s.y + 8) + 3);
    const yTop = 150, yBot = L.TOP[5] - 2;
    let n = 0;
    for (let y = yTop; y < yBot; y++) for (let x = 3; x < W - 3; x++) {
      const i = y * W + x; if (!open(fg[i])) continue;
      const floor = natSolid(get(x, y + 1)), ceil = natSolid(get(x, y - 1)); if (!floor && !ceil) continue;
      const j = y < L.TOP[0] ? 6 : L.regionAt(x, y).j, kd = KD[j]; if (!kd) continue;
      if (H(x, y, 4211) * kd.every >= 1) continue;
      const list = (floor ? kd.floor : kd.ceil).filter((t) => t != null); if (!list.length) continue;
      if (busy(x, y)) continue;
      fg[i] = list[Math.floor(H(x, y, 4212) * list.length)]; n++;
    }
    m.v3glowN = n;
  }
})(window.RW);

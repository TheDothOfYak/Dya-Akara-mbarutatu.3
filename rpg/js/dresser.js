// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Dressing a room: what fills a house that people live in.
   interiors.js builds the room and says where its walls, doors,
   windows, floors and ceilings are (plan). This walks along every
   bare stretch of wall and sets a small scene against it (a dresser
   with the tea things out, a chair and a lamp and a book), hangs
   something over it, then puts something in the middle of any wide
   empty floor. Which scenes: by what the room is for.
   Doorways, stairs, whatever already stands there, and the places
   the story needs stay clear. The same house always comes out the
   same (its own dice). The full game only.
   ============================================================ */
const PI = Math.PI;
const BOOKS = [0xffffff, 0xd8c0ff, 0xb8d8ff, 0xc8ffc0, 0xffb8a0, 0xfff0a0, 0xa8a8b8];

/* A scene against a wall: [w, d, h, draw(k), solid height]. k puts things: k.p(name, along, up, out, turn, size, tint, rx, rz),
   along from the middle of the scene, out from the wall. */
const S = {
  dresser: [1.35, 0.7, 1.5, k => { k.p('commode', 0, 0, 0.35, 0, [1.25, 1.1, 0.62]); k.tea(0.1, 1.1, 0.34); k.p(k.any(['vase5', 'vase4', 'vase7']), -0.45, 1.1, 0.3, 1, 0.85); }, 1.1],
  press: [1.3, 0.7, 1.7, k => { k.p('press', 0, 0, 0.34, 0, 1.0); k.p('pot3', -0.35, 1.18, 0.33, 0.3, 0.62); k.p('teaset_8', 0.12, 1.18, 0.36, 1, 1.3); k.p('jug', 0.42, 1.18, 0.3, 2, 1.0); }, 1.18],
  hutch: [1.05, 0.8, 2.6, k => { k.p('press2', 0, 0, 0.38, 0, [1.0, 2.4, 0.72]); for (let i = 0; i < 3; i++) { k.p('teaset_2', -0.25 + i * 0.25, 0.97, 0.5, 0, 1.0); } k.p('pot1', 0.22, 0.97, 0.42, 1, 0.8); k.p('goblets_0', -0.3, 1.45, 0.24, 0, 0.7); k.p('vase2', 0.05, 1.45, 0.24, 0, 0.7); k.p('teaset_6', 0.3, 1.45, 0.24, 1, 1.2); }],
  cabinet: [1.8, 1.1, 2.5, k => { k.p('cabinet', 0, 0, 0.5, 0, [1.7, 2.2, 1.0]); k.p('basket2', 0.4, 2.2, 0.4, 1, 1.2); k.p('vase7', -0.4, 2.2, 0.4, 0, 0.7); }],
  sideboard: [2.0, 0.75, 2.4, k => k.p('cabinet2', 0, 0, 0.36, 0, [1.95, 2.15, 0.66])],
  shelf: [1.5, 0.6, 2.15, k => k.shelf(0, 0.27, 1.45, 2.1), 0],
  drawers: [1.8, 0.95, 1.5, k => { k.p('drawers', 0, 0, 0.47, 0, [1.7, 1.0, 0.95]); k.books(-0.7, -0.1, 1.0, 0.4); k.p('oillamp', 0.25, 1.0, 0.42, 0, 0.62); k.glow(0.25, 1.33, 0.42, 0.5); k.p('compass', 0.6, 1.0, 0.5, 1, 1.4); }, 1],
  console: [1.6, 0.62, 1.5, k => { k.p('console', 0, 0, 0.31, 0, [1.5, 0.88, 0.56]); k.candle(-0.5, 0.88, 0.3); k.flowers(0, 0.88, 0.3); k.candle(0.5, 0.88, 0.3); }, 0.88],
  table7: [1.4, 0.65, 1.35, k => { k.p('table7', 0, 0, 0.31, 0, 1.0); k.flowers(-0.4, 0.83, 0.3); k.p('bowl2', 0.15, 0.83, 0.32, 0, 2.6); k.fruit(0.15, 0.9, 0.32, 0.08, 6); k.candle(0.5, 0.83, 0.26); }, 0.83],
  bench: [1.3, 0.6, 0.95, k => { k.p('bench', 0, 0, 0.28, 0, [1.25, 0.88, 0.52]); k.p('pillows_1', -0.35, 0.5, 0.26, 0.2, 0.75, k.any([0xffffff, 0xc8d8ff, 0xffd8c8]), -0.2); k.p('basket2', 0.05, 0.12, 0.3, 0.2, 1.0); }],
  settle: [2.5, 0.9, 1.3, k => { k.p('settle', 0, 0, 0.42, 0, [2.4, 1.2, 0.8]); k.p('pillows_0', -0.85, 0.52, 0.45, 0.4, 0.8); k.p('pillows_1', 0.85, 0.52, 0.45, -0.4, 0.8, 0xc8d8ff); }, 0.6],
  sofa: [1.95, 0.95, 0.9, k => { k.p('sofa', 0, 0, 0.44, 0, [1.9, 0.85, 0.85]); k.p('pillows_1', -0.55, 0.4, 0.42, 0.3, 0.8); }, 0.5],
  reading: [2.1, 1.15, 1.45, k => { k.p('armchair', -0.45, 0, 0.6, 0.35, [0.95, 1.2, 0.9], k.any([0xc88a80, 0x90a8c8, 0x98b890, 0xd8b878])); k.p('side2', 0.35, 0, 0.45, 0, 0.88); k.p('oillamp', 0.35, 0.67, 0.42, 0, 0.6); k.glow(0.35, 0.99, 0.42, 0.55); k.p('books_3', 0.52, 0.685, 0.52, 0.4, 1, 0xffb8a0, 0, PI / 2); k.stack(0.82, 0, 0.45, 5); }, 0.6],
  rocker: [1.7, 1.1, 1.2, k => { k.p('rocker', -0.3, 0, 0.6, 0.3, 1.02); k.p('stool2', 0.5, 0, 0.45, 0.5, [0.55, 0.36, 0.38]); k.p('basket2', 0.5, 0.36, 0.45, 0.2, 0.8); }, 0.5],
  spinning: [1.8, 1.15, 1.2, k => { k.p('spinning', -0.35, 0, 0.6, 1.2, 1.1); k.p('stool3', 0.4, 0, 0.7, 0.2, [0.4, 0.46, 0.4]); k.p('basket', 0.7, 0, 0.3, 1, 1.3); for (let i = 0; i < 5; i++) k.p('onion', 0.7 + Math.cos(i * 1.3) * 0.1, 0.2, 0.3 + Math.sin(i * 1.3) * 0.1, i, 1.4, 0xe8e0d0); }, 0.7],
  chest: [1.15, 0.65, 1.0, k => { k.p('chest', 0, 0, 0.32, 0, 1.0); k.p('basket2', 0.2, 0.6, 0.3, 0.4, 0.75); }, 0.6],
  coffer: [1.15, 0.7, 1.2, k => { k.p('table3', 0, 0, 0.33, 0, [1.1, 0.56, 0.6]); k.candle(-0.35, 0.56, 0.3); k.stack(0.25, 0.56, 0.32, 3); }, 0.56],
  desk: [1.7, 1.55, 1.3, k => { k.p('table5', 0, 0, 0.42, 0, [1.55, 0.78, 0.72]); k.p('chair3', 0.1, 0, 1.12, PI - 0.25, [0.52, 0.95, 0.54]); k.p('oillamp', -0.55, 0.78, 0.34, 0, 0.6); k.glow(-0.55, 1.1, 0.34, 0.55); k.stack(0.5, 0.78, 0.3, 4); k.p('lens', 0.05, 0.79, 0.5, 0.7, 0.9, null, PI / 2); k.p('compass', 0.32, 0.78, 0.58, 0.4, 1.1); }, 0.78],
  tableset: [2.0, 1.75, 1.2, k => { k.p('roundtable', 0, 0, 0.9, 0, [1.05, 0.8, 1.05]); for (const [a, n] of [[-0.95, PI / 2], [0.95, -PI / 2]]) k.p('chair4', a * 0.8, 0, 0.9, n, [0.42, 0.92, 0.5]); k.tea(0, 0.8, 0.9); }, 0.8],
  plants: [1.45, 0.95, 1.5, k => { k.p('plant1', -0.35, 0, 0.42, k.r(6), 1.05); k.p('plant2', 0.35, 0, 0.45, k.r(6), 0.95); k.p('claypot', 0.02, 0, 0.75, 0, 1.0); k.p('calathea_1', 0.02, 0.17, 0.75, k.r(6), 0.8); }, 0.5],
  planter: [1.35, 0.6, 1.0, k => { k.p('planter2', 0, 0, 0.3, 0, 1.0); for (let i = 0; i < 9; i++) k.p(k.any(['gazania_7', 'gazania_6', 'periwinkle_0', 'periwinkle_1', 'ursinia_0', 'calathea_2']), -0.48 + i * 0.12, 0.33, 0.3 + (i % 2 ? 0.07 : -0.07), k.r(6), 1 + k.r(0.4)); }, 0.45],
  barrels: [1.9, 1.0, 1.95, k => { k.p('cask', -0.45, 0, 0.5, k.r(6), [0.82, 0.98, 0.82]); k.p('cask', 0.43, 0, 0.48, k.r(6), [0.82, 0.98, 0.82]); k.p('cask', 0, 0.98, 0.48, k.r(6), [0.78, 0.9, 0.78]); }, 0.98],
  cask: [1.5, 0.95, 1.3, k => { k.p('cask', -0.25, 0, 0.45, k.r(6), [0.8, 0.95, 0.8]); k.p('jug', -0.3, 0.95, 0.42, 0, 1.3); k.p('goblets_2', -0.08, 0.95, 0.5, 0, 0.7); k.p('bucket', 0.45, 0, 0.42, 1, 1.0); }, 0.95],
  crates: [1.75, 0.95, 1.5, k => { k.p('crate', -0.4, 0, 0.45, 0.1, [0.75, 0.72, 0.75]); k.p('crate', 0.42, 0, 0.42, -0.08, [0.7, 0.68, 0.7], 0xe0d0b8); k.p('crate2', 0.02, 0.72, 0.42, PI / 2 + 0.1, [0.46, 0.42, 1.05]); k.p('basket', -0.45, 0.72, 0.6, 0, 0.9); }, 0.72],
  roots: [1.7, 0.75, 0.7, k => { for (let i = 0; i < 3; i++) { const u = -0.56 + i * 0.56, n = ['potato', 'onion', 'apple'][i]; k.p('basket', u, 0, 0.35, i, [0.55, 0.4, 0.55]); for (let q = 0; q < 13; q++) { const a = q * 2.4, r = q < 8 ? 0.17 : 0.08; k.p(n, u + Math.cos(a) * r, q < 8 ? 0.31 : 0.39, 0.35 + Math.sin(a) * r, a, 1.25, null, k.r(2), k.r(2)); } } }, 0.4],
  tools: [1.5, 0.55, 1.8, k => { k.p('spade', -0.55, 0, 0.12, 0, 1.15, null, -0.08, 0.05); k.p('pick', -0.15, 0, 0.12, 0, 1.15, null, -0.08, -0.05); k.p('broom', 0.25, 0, 0.12, 0, 1.0, null, -0.07); k.p('axe3', 0.5, 0, 0.12, 0.3, 1.25, null, -0.12); k.p('bucket', 0.45, 0, 0.35, 0, 0.7); k.p('can', -0.35, 0, 0.36, 1, 0.9); }, 0.6],
  ladder: [1.3, 0.8, 2.0, k => { k.p('ladder', -0.05, 0, 0.42, 0.15, 1.08); k.p('bucket', 0.5, 0, 0.3, 0, 0.75); }, 1.4],
  arms: [1.4, 0.5, 1.9, k => { k.p('estoc', -0.45, 0, 0.14, 0, 1.1, null, -0.09 + PI * 0, 0.03); k.p('warhammer', -0.12, 0, 0.14, 0, 1.5, null, -0.12, -0.04); k.p('mace', 0.18, 0, 0.14, 0.4, 1.5, null, -0.12, 0.05); k.p('crate2', 0.1, 0, 0.3, PI / 2, [0.36, 0.3, 0.95]); }, 0.5],
  lute: [1.5, 0.95, 1.15, k => { k.p('stool4', -0.3, 0, 0.5, 0.3, [0.42, 0.62, 0.42]); k.p('lute', 0.25, 0.02, 0.2, 0.15, 1.8, null, -0.22); k.stack(0.55, 0, 0.4, 4); }, 0.6],
  logs: [1.5, 0.6, 1.0, k => { for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r % 2); i++) k.log(-0.6 + i * 0.24 + (r % 2) * 0.12, 0.11 + r * 0.2, 0.3); k.p('hatchet', 0.62, 0.85, 0.35, 1, 1.4, null, PI / 2); }, 0.8],
  stove: [1.35, 1.2, 2.6, k => { k.p('stove', 0, 0, 0.55, 0, [0.95, 2.0, 1.05]); k.pipe(0, 2.0, 0.4); k.glow(0, 0.42, 1.02, 0.7, 0xff8a3a); k.p('basket', 0.55, 0, 0.9, 0, 1.0); for (let i = 0; i < 4; i++) k.p('twigs_' + i % 3, 0.55 + (i - 1.5) * 0.05, 0.12, 0.9, i, 0.45, null, 1.35); }, 2],
  nets: [1.6, 0.8, 1.2, k => { k.p('cask', -0.35, 0, 0.42, 0, [0.72, 0.85, 0.72]); k.p('crate2', 0.4, 0, 0.35, PI / 2, [0.46, 0.42, 0.85]); k.p('lantern', 0.4, 0.42, 0.35, 0.3, [null, 0.42, null]); k.p('conch', -0.3, 0.85, 0.4, 1, 1.5); }, 0.7],
};
/* what is hung on a wall: [w, h, draw(k), how high its foot likes to be] */
const H = {
  picture: [0.72, 0.84, k => k.picture(0, 0, 1.02, false), 1.55], wide: [1.2, 0.95, k => k.picture(0, 0, 1.3, true), 1.6],
  pair: [1.35, 0.62, k => { k.picture(-0.36, 0, 0.74, false); k.picture(0.36, 0.0, 0.74, false); }, 1.65],
  tapestry: [1.7, 2.3, k => k.tapestry(1.5, 2.2), 0.95],
  rack: [0.6, 1.2, k => { k.p('rack', 0, 0, 0.19, 0, 1.0); k.p('vase2', 0.02, 0.4, 0.2, 0, 0.6); k.p('teaset_0', -0.1, 0.76, 0.18, 0, 1.2); k.p('teaset_6', 0.1, 0.76, 0.18, 1, 1.2); }, 1.35],
  shelf: [1.4, 0.6, k => { k.board(0, 0, 1.3, 0.26); k.p('pot1', -0.45, 0.05, 0.14, 0, 0.7); k.p('vase1', -0.12, 0.05, 0.14, 0, 0.8); k.p('teaset_8', 0.18, 0.05, 0.14, 1.2, 1.1); k.p('plant4', 0.48, 0.05, 0.14, 0, 1.0); }, 1.75],
  booksup: [1.4, 0.5, k => { k.board(0, 0, 1.3, 0.26); k.books(-0.6, 0.2, 0.05, 0.13); k.p('candlestick', 0.45, 0.05, 0.13, 0, 0.9); }, 1.8],
  herbs: [1.3, 0.75, k => { k.board(0, 0.7, 1.2, 0.07, 0.05); for (let i = 0; i < 5; i++) for (let q = 0; q < 4; q++) k.p(i % 2 ? 'nettle_4' : 'shrub3_' + q, -0.48 + i * 0.24 + k.r(0.05), 0.68, 0.1 + k.r(0.04), k.r(6), i % 2 ? 2.2 : 1.25, i % 2 ? 0xd0c088 : i ? null : 0xe0b890, PI + k.r(0.3), k.r(0.3)); }, 1.55],
  pans: [1.3, 0.65, k => { k.board(0, 0.6, 1.2, 0.06, 0.05); for (let i = 0; i < 4; i++) k.p('pan', -0.42 + i * 0.28, 0.36, 0.09, 0, 1.0 - i * 0.1, i % 2 ? null : 0xb0a8a8, PI / 2); }, 1.6],
  blades: [1.1, 0.7, k => { k.p('estoc', 0, 0.02, 0.05, 0, 0.75, null, 0, 0.95); k.p('warhammer', 0.32, 0.02, 0.08, 0, 1.0, null, 0, 0.75); }, 1.7],
  tools: [1.4, 0.7, k => { k.board(0, 0.62, 1.3, 0.06, 0.05); k.p('saw', -0.35, 0.36, 0.06, 0, 1.0); k.p('hammer', 0.1, 0.1, 0.07, PI / 2, 1.4); k.p('hatchet', 0.3, 0.12, 0.07, PI / 2, 1.5); k.p('trowel', 0.5, 0.4, 0.07, 0, 1.1, null, PI / 2); }, 1.6],
  lanterns: [0.5, 0.6, k => { k.p('lantern2', 0, 0, 0.13, 0, 1.6); k.glow(0, 0.2, 0.14, 0.7); }, 1.75],
};
/* what stands in the middle of a wide floor: [radius, draw(k)] (k.p's along/out are from its middle) */
const M = {
  parlour: [1.75, k => { k.rug(3.4, 2.6); k.p('lowtable', 0, 0, 0, 0, [0.95, 0.42, 0.95]); k.tea(0, 0.42, 0); k.p('armchair', -1.1, 0, -0.25, PI / 2 + 0.2, [0.95, 1.2, 0.9], 0xc89080); k.p('armchair', 1.1, 0, 0.2, -PI / 2 + 0.2, [0.95, 1.2, 0.9], 0x90a8c8); k.solid(0, 0, 0.95, 0.42, 0.95); for (const s of [-1, 1]) k.solid(s * 1.1, 0, 0.9, 0.55, 0.9); }],
  game: [1.55, k => { k.rug(2.8, 2.8); k.p('roundtable', 0, 0, 0, 0, [1.15, 0.78, 1.15]); k.p('chess', 0, 0.78, 0, 0.3, 1.05); for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; k.p('chair3', Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98, a + PI, [0.52, 0.95, 0.54]); k.solid(Math.sin(a) * 0.98, Math.cos(a) * 0.98, 0.45, 0.5, 0.45); } k.solid(0, 0, 0.8, 0.78, 0.8); }],
  worktable: [1.5, k => { k.p('table4', 0, 0, 0, 0, [2.2, 0.85, 1.0]); k.solid(0, 0, 2.1, 0.85, 0.95); k.p('board', -0.5, 0.85, 0.1, 0.2, 1.3); k.p('cake', -0.5, 0.9, 0.1, 0, 0.9); k.p('pot2', 0.2, 0.85, 0, 1, 1.0); k.p('basket', 0.75, 0.85, 0, 0, 0.95); k.fruit(0.75, 1.02, 0, 0.12, 9); k.p('stool3', -0.6, 0, 0.8, 0.2, [0.38, 0.5, 0.4]); k.p('stool3', 0.5, 0, 0.82, 0.5, [0.38, 0.5, 0.4]); }],
  stack: [1.35, k => { k.p('crate', -0.42, 0, -0.35, 0.1, 1.5); k.p('crate', 0.45, 0, -0.3, -0.1, 1.4, 0xe0d0b8); k.p('crate2', 0, 0, 0.5, PI / 2 + 0.15, [0.56, 0.5, 1.25]); const s = k.size('crate'); k.p('crate2', 0, s.y * 1.4, -0.32, PI / 2 - 0.1, [0.5, 0.45, 1.1]); k.p('lantern', 0.2, 0.5, 0.5, 0.4, [null, 0.4, null]); k.solid(0, 0.05, 1.5, 0.6, 1.3); }],
  casks: [1.3, k => { for (const [x, z] of [[-0.45, -0.4], [0.45, -0.42], [0, 0.4]]) { k.p('cask', x, 0, z, k.r(6), [0.82, 0.98, 0.82]); k.solid(x, z, 0.65, 0.98, 0.65); } k.p('cask', 0, 0.98, -0.12, 1, [0.76, 0.88, 0.76]); }],
  planters: [1.4, k => { for (const s of [-1, 1]) { k.p('planter3', s * 0.55, 0, 0, 0, 1.0); for (let i = 0; i < 6; i++) k.p(k.any(['calathea_1', 'calathea_2', 'periwinkle_0', 'gazania_7', 'ursinia_1']), s * 0.55 + (i % 3 - 1) * 0.24, 0.72, (i > 2 ? 0.13 : -0.13), k.r(6), 1.1 + k.r(0.3)); } k.solid(0, 0, 1.9, 0.8, 0.62); }],
  carpet: [1.6, k => { k.rug(3.2, 2.4); }],
};
/* what goes where: against the walls | on the walls | on the floor */
const STYLE = {
  cottage: ['dresser press hutch chest rocker spinning plants bench roots table7 lute planter coffer cask tools', 'picture rack shelf herbs pans wide tapestry booksup pair', ''],
  hall: ['console settle plants bench coffer planter arms cabinet reading', 'wide tapestry pair picture tapestry', 'planters'],
  dining: ['sideboard console plants settle hutch cask cabinet table7 stove', 'wide tapestry pair picture', ''],
  library: ['desk reading coffer console plants reading drawers', 'wide pair picture tapestry', 'game parlour'],
  kitchen: ['hutch press roots barrels table7 cask press crates tableset plants bench', 'pans shelf herbs rack shelf pans', 'worktable casks'],
  token: ['settle console plants bench', 'wide tapestry', ''],
  store: ['crates barrels spinning drawers chest tools cabinet ladder roots cask sideboard logs arms', 'tools lanterns shelf herbs', 'stack casks stack'],
  way: ['bench planter plants', 'picture lanterns herbs', ''],
  workshop: ['tools crates logs ladder barrels desk chest drawers bench crates logs', 'tools tools lanterns shelf', 'stack'],
  bedroom: ['stove desk reading coffer dresser shelf plants settle cabinet console sofa lute drawers tableset', 'tapestry wide pair booksup picture shelf', 'parlour game'],
  loft: ['lute shelf desk chest rocker planter stove coffer arms reading drawers tableset', 'picture shelf tapestry blades pair booksup wide', 'game parlour'],
  gallery: ['console plants reading bench coffer', 'wide pair picture tapestry', ''],
  barn: ['tools crates barrels roots ladder logs cask', 'tools lanterns herbs', ''],
  tower: ['shelf desk drawers coffer reading plants chest', 'booksup pair picture shelf', ''],
  boathouse: ['nets barrels crates tools ladder nets chest', 'tools lanterns shelf', ''],
  woodshed: ['logs tools cask crates', 'tools lanterns', ''],
};

/* plan: { walls, wins, outs, floors, ceils, clear: [[x, z, r, y]] }; kit: what interiors.js lends (see there) */
export function dressRoom(plan, kit) {
  const { T, D } = kit, any = L => L[Math.floor(D() * L.length)], r = m => D() * m, taken = [];   // (what hangs on the walls already)
  const near = (x, z, y, pad) => {
    for (const w of plan.walls) for (const [c, gw] of w.gaps) if (y >= w.y0 - 0.5 && y < w.y1 - 1) { const u = w.axis === 'x' ? x : z, v = (w.axis === 'x' ? z : x) - w.at; if (Math.abs(u - c) < gw / 2 + 0.3 + pad && Math.abs(v) < 1.9 + pad) return true; }
    for (const o of plan.outs) if (Math.abs(y - o.y) < 1 && Math.abs(x - o.x) < o.w / 2 + 0.5 + pad && Math.abs(z - o.z) < 2.4 + pad) return true;
    for (const [cx, cz, cr, cy] of plan.clear) if (Math.abs(y - cy) < 1.5 && Math.hypot(x - cx, z - cz) < cr + pad) return true;
    return false;
  };
  const roomFor = (x, z, ry, w, d, y, h) => {   // nothing in the way, and off every path
    const c = Math.cos(ry), s = Math.sin(ry), nu = Math.max(2, Math.ceil(w / 0.3)), nv = Math.max(2, Math.ceil(d / 0.3));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = (i / nu - 0.5) * w, v = (j / nv - 0.5) * d, px = x + u * c + v * s, pz = z - u * s + v * c; if (kit.hit(px, pz, y + 0.06, y + h) || near(px, pz, y, 0)) return false; }
    return true;
  };
  const maker = (x, y, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const k = {
      r, any, size: kit.sizeOf,
      p(name, u, up, v, turn = 0, size = 1, tint = null, rx = 0, rz = 0) { const [a, b] = at(u, v); T.put(name, a, y + up, b, ry + turn, size, tint, rx, rz); },
      solid(u, v, w, h, d) { const [a, b] = at(u, v); kit.block(a, y + h / 2, b, w, h, d, ry); },
      glow(u, up, v, sz, color) { const [a, b] = at(u, v); kit.glow(a, y + up, b, sz, color); },
      candle(u, up, v) { const n = any(['candlebrass_0', 'candlestick', 'candlebrass_1']), h = n === 'candlestick' ? 0.24 : 0.34; k.p(n, u, up, v, r(6), [null, h, null]); k.glow(u, up + h + 0.03, v, 0.35); },
      tea(u, up, v) { k.p('teaset_8', u, up, v, 1 + r(4), 1.25); k.p('teaset_4', u - 0.24, up, v + 0.08, 0, 1.0); k.p('teaset_0', u - 0.24, up + 0.012, v + 0.08, r(6), 1.1); k.p('teaset_4', u + 0.24, up, v + 0.06, 0, 1.0); k.p('teaset_6', u + 0.24, up + 0.012, v + 0.06, r(6), 1.1); },
      fruit(u, up, v, rad, n) { for (let i = 0; i < n; i++) { const a = i * 2.4, q = i < n * 0.65 ? rad : rad * 0.4; k.p(any(['apple', 'pear', 'pomegranate', 'lime', 'lemon']), u + Math.cos(a) * q, up + (i < n * 0.65 ? 0 : 0.07), v + Math.sin(a) * q, a, 1, null, r(1), r(1)); } },
      flowers(u, up, v) { const n = any(['vase5', 'vase2', 'vase1']), h = 0.34; k.p(n, u, up, v, r(6), [null, h, null]); for (let i = 0; i < 6; i++) k.p('periwinkle_' + i % 3, u + r(0.05) - 0.025, up + h - 0.14, v + r(0.05) - 0.025, r(6), 0.9 + r(0.3), null, r(0.6) - 0.3, r(0.6) - 0.3); },
      books(u0, u1, up, v) { let u = u0; while (u < u1) { const b = Math.floor(D() * 20), t = 0.03 + r(0.025), h = 0.2 + r(0.07); k.p('books_' + b, u + t / 2, up, v, 0, [t, h, 0.18], any(BOOKS)); u += t + 0.003; } },
      stack(u, up, v, n) { let h = up; for (let i = 0; i < n; i++) { const t = 0.035 + r(0.02); k.p('books_' + Math.floor(D() * 20), u + 0.12, h, v, r(0.9), [t, 0.25, 0.18], any(BOOKS), 0, PI / 2); h += t; } },
      log(u, up, v) { const [a, b] = at(u, v); kit.log(a, y + up, b, ry); },
      board(u, up, w, d, t = 0.045) { const [a, b] = at(u, d / 2); kit.board(a, y + up + t / 2, b, w, t, d, ry); },
      pipe(u, up, v) { const [a, b] = at(u, v), top = kit.ceiling(a, b, y + up); if (top) kit.pole(a, y + up, b, top); },
      shelf(u, v, w, h) { const [a, b] = at(u, v); kit.shelf(a, b, ry, w, h, y); },
      picture(u, up, size, wide) { const [a, b] = at(u, 0.035); kit.picture(a, y + up, b, ry, size, wide, Math.floor(D() * 6)); },
      tapestry(w, h) { const [a, b] = at(0, 0.04); kit.tapestry(a, y, b, ry, w, h, any([0x7a2a3a, 0x2a4a7a, 0x2f5a3a, 0x6a4a1a, 0x4a2a6a])); },
      rug(w, d) { const [a, b] = at(0, 0); kit.rug(a, b, w, d, any([0x7a2a3a, 0x2a4a7a, 0x2f5a3a, 0x6a4a1a, 0x4a2a6a]), y); },
    };
    return k;
  };
  /* some things a room has one of (and no stove where there is a hearth) */
  const ONCE = { stove: 1, spinning: 1, sofa: 1, desk: 1, arms: 1, lute: 1, sideboard: 1, cabinet: 2, settle: 2, tableset: 1, rocker: 1, hutch: 1, press: 1, ladder: 1, reading: 2, dresser: 1, drawers: 2 }, had = new Map();
  for (const [x, z] of plan.fires) had.set((plan.style ? plan.style(x, z, 0) : plan.kind) + ' stove', 1);
  const styleAt = (x, z, y) => plan.style ? plan.style(x, z, y) : plan.kind;

  /* every face of every wall, along every floor it stands on */
  const faces = [];
  for (const w of plan.walls) for (const f of plan.floors) {
    if (f.y < w.y0 - 0.3 || f.y > w.y1 - 2) continue;
    const [f0, f1, g0, g1] = w.axis === 'x' ? [f.x0, f.x1, f.z0, f.z1] : [f.z0, f.z1, f.x0, f.x1];
    const lo = Math.max(w.a0, f0), hi = Math.min(w.a1, f1); if (hi - lo < 0.8) continue;
    const s0 = Math.abs(w.at - g0) < 0.7, s1 = Math.abs(w.at - g1) < 0.7;
    if (s0) faces.push([w, f, 1, lo, hi]); else if (s1) faces.push([w, f, -1, lo, hi]); else if (w.at > g0 && w.at < g1) { faces.push([w, f, 1, lo, hi]); faces.push([w, f, -1, lo, hi]); }
  }
  for (const [w, f, s, lo, hi] of faces) {
    const x = w.axis === 'x', ry = x ? (s > 0 ? 0 : PI) : (s > 0 ? PI / 2 : -PI / 2), face = w.at + s * (w.T / 2 + 0.03), dir = x ? s : -s;   // dir: which way 'along' runs
    const spot = (u, v) => x ? [u, face + s * v] : [face + s * v, u], mid = spot((lo + hi) / 2, 1), st = STYLE[styleAt(mid[0], mid[1], f.y)]; if (!st) continue;
    const top = Math.min(w.y1, kit.ceiling(mid[0], mid[1], f.y + 1) || 99) - f.y;
    const winsHere = plan.wins.filter(q => q.axis === w.axis && Math.abs(q.at - w.at) < 0.7 && q.y > f.y && q.y < f.y + top);
    const clash = (u, wd, y0, y1) => winsHere.some(q => Math.abs(u - q.c) < (wd + q.w) / 2 + 0.22 && y1 > q.y - q.h / 2 - 0.12 && y0 < q.y + q.h / 2 + 0.2) || w.gaps.some(q => Math.abs(u - q[0]) < (wd + q[1]) / 2 + 0.3) || plan.outs.some(o => Math.abs(o.y - f.y) < 1 && Math.abs((x ? o.z : o.x) - w.at) < 0.8 && Math.abs(u - (x ? o.x : o.z)) < (wd + o.w) / 2 + 0.3);
    const tops = [], names = st[0].split(' '); let u = lo + 0.12 + r(0.5), i = Math.floor(D() * names.length), miss = 0;
    while (u < hi - 0.9) {
      let put = false;
      for (let n = 0; n < names.length && !put; n++) {
        const name = names[(i + n) % names.length], mark = styleAt(mid[0], mid[1], f.y) + ' ' + name; if (ONCE[name] && had.get(mark) >= ONCE[name]) continue; const [wd, dp, ht, draw, solid] = S[name], c = u + wd / 2; if (c + wd / 2 > hi - 0.08 || ht > top - 0.1) continue;
        if (n && ht > 1.6 && clash(c, wd, f.y, f.y + ht)) continue; if (clash(c, wd, f.y, f.y + ht)) continue;
        const [px, pz] = spot(c, dp / 2 + 0.02); if (!roomFor(px, pz, ry, wd - 0.04, dp, f.y, Math.min(ht, 1.8))) continue;
        const [bx, bz] = spot(c, 0.02), k = maker(bx, f.y, bz, ry); draw(k); if (solid !== 0) k.solid(0, dp / 2, wd * 0.92, solid || ht, dp * 0.9);
        tops.push([c, wd, f.y + ht]); had.set(mark, (had.get(mark) || 0) + 1); i = (i + n + 1) % names.length; u = c + wd / 2 + 0.12 + r(0.7); put = true;
      }
      if (!put) u += 0.3;
    }
    /* and over them, whatever hangs */
    const hung = st[1].split(' '); let v = lo + 0.3 + r(0.6), j = Math.floor(D() * hung.length);
    while (v < hi - 0.6) {
      let put = false;
      for (let n = 0; n < hung.length && !put; n++) {
        const [wd, ht, draw, foot] = H[hung[(j + n) % hung.length]], c = v + wd / 2; if (c + wd / 2 > hi - 0.15) continue;
        const under = Math.max(0, ...tops.filter(t => Math.abs(t[0] - c) < (t[1] + wd) / 2).map(t => t[2] - f.y)), y0 = f.y + Math.max(foot, under + 0.18); if (y0 + ht > f.y + Math.min(top - 0.25, 3.9) || y0 > f.y + foot + 0.9) continue;
        if (clash(c, wd, y0, y0 + ht)) continue; const [px, pz] = spot(c, 0.2); let free = true;
        for (let q = -2; q <= 2 && free; q++) { const [hx, hz] = spot(c + q * wd / 4, 0.12); if (kit.hit(hx, hz, y0, y0 + ht)) free = false; }
        if (!free || plan.bare && plan.bare(px, y0 + ht / 2, pz)) continue;
        const [bx, bz] = spot(c, 0.0); draw(maker(bx, y0, bz, ry)); j = (j + n + 1) % hung.length; v = c + wd / 2 + 0.45 + r(1.1); put = true;
      }
      if (!put) v += 0.35;
    }
  }
  /* the middles of wide floors */
  for (const f of plan.floors) {
    const st = STYLE[styleAt((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, f.y)]; if (!st || !st[2]) continue; const L = st[2].split(' ');
    let i = Math.floor(D() * L.length); const most = Math.max(1, Math.round((f.x1 - f.x0) * (f.z1 - f.z0) / 90));
    const put = [];
    for (let made = 0; made < most; made++) {   // each as far from the last as there is room for
      let best = null, far = -1;
      for (let q = 0; q < L.length && !best; q++) {
        const [rad, draw] = M[L[(i + q) % L.length]];
        for (let n = 0; n < 26; n++) {
          const x = f.x0 + rad + 0.9 + r(f.x1 - f.x0 - 2 * rad - 1.8), z = f.z0 + rad + 0.9 + r(f.z1 - f.z0 - 2 * rad - 1.8), dist = Math.min(20, ...put.map(p => Math.hypot(p[0] - x, p[1] - z)));
          if (dist > far && roomFor(x, z, 0, rad * 2 + 0.7, rad * 2 + 0.5, f.y, 1.7)) { far = dist; best = [x, z, draw]; }
        }
        if (best) i += q + 1;
      }
      if (!best) break; best[2](maker(best[0], f.y, best[1], any([0, PI / 2, PI, 0.15]))); put.push(best);
    }
  }
}

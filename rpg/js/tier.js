// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   Light or full. The same game either way, and the same save:
     light   what a browser gets: quick to load, easy on a phone
             or a school laptop;
     full    what the downloaded app gets (rpg/desktop/): finer
             surfaces, real people, thicker woods, longer shadows.
   ?full and ?light in the address choose by hand, for trying out.
   Everything that differs is read from here, so there is one place
   to look.
   ============================================================ */
const has = typeof window !== 'undefined', q = has ? location.search : '';
export const APP = has && !!window.torcainApp;                       // running as the downloaded app
export const FULL = /[?&]full\b/.test(q) || (APP && !/[?&]light\b/.test(q));
const COARSE = has && typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export const TIER = FULL ? {
  name: 'full',
  props: true,                             // scanned things: crates, baskets, barrels, fruit (props.js)
  beasts: true,                            // creatures with one skin (beasts.js)
  people: true,                            // real bodies for the Eikar (people.js)
  pixels: 2, samples: 4, ao: true,
  shadow: 4096, shadowSpan: 90,            // the shadow picture's size, and how far each way from you it reaches (metres)
  near: 45, mid: 170,                      // trees: near, then mid, then far pictures
  grass: { rad: 5, per: 1800 },            // the meadow: rings of 9 m squares round you, and clumps in each
  maps: 16,                                // texture sharpness at a slant (anisotropy)
} : {
  name: 'light',
  props: false,
  people: false, beasts: false,
  pixels: COARSE ? 1.25 : 1.5, samples: 2, ao: false,
  shadow: COARSE ? 1024 : 2048, shadowSpan: 55,
  near: COARSE ? 14 : 22, mid: COARSE ? 55 : 85,
  grass: COARSE ? { rad: 2, per: 420 } : { rad: 2, per: 900 },
  maps: 4,
};

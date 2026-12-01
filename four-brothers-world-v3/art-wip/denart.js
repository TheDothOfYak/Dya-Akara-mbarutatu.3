// © 2026 Isaac Flake. All Rights Reserved.
// Grindmaw's den (McKay's cave picture, turned so the opening faces left into the lair): a mound of Coral rock bulging out of
// the lair's right wall, chunky stones round the top, back and bottom of a dark opening, the inside going back at an angle,
// coral instead of moss, rubble spilling from the bottom lip. Pixel art, 1 art pixel = 4 world units. denArt() -> canvas.
(function (root) {
  'use strict';
  const RK = ['#0c1014', '#1a2026', '#2e3840', '#3e4a52', '#56646a', '#748085', '#90999d'];
  const CO = ['#8a2e2a', '#c84a40', '#e86a5a', '#ff9a7a', '#ffd0b0'];
  function denArt(seed) {
    const W = 112, H = 132, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    let h = seed || 7; const r = () => { h = (h * 9301 + 49297) % 233280; return h / 233280; };
    const px = (x, y, col) => { if (x >= 0 && y >= 0 && x < W && y < H) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); } };
    const rect = (x, y, w, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)); };
    // --- the mound: attached to the wall on the right, bulging out to the left, lumpy outline ---
    const CY = 66, left = (y) => { const v = (y - CY) / 64; return 3 + 44 * Math.pow(Math.abs(v), 2.8) + 2 * Math.sin(y * 0.31) + 1.5 * Math.sin(y * 0.77); };
    for (let y = 0; y < H; y++) { const x0 = Math.max(0, Math.round(left(y))); for (let x = x0; x < W; x++) { const n = r(); px(x, y, n < 0.08 ? RK[3] : n > 0.96 ? RK[1] : RK[2]);   /* McKay: no wavy lines */ } px(x0, y, RK[0]); px(x0 + 1, y, RK[1]); }
    // lumps and ledges on the mound face (like the picture's rock body), lit from the upper left
    for (let i = 0; i < 14; i++) { const y = 6 + r() * (H - 12), x = Math.max(left(y) + 3, 62 + r() * 44), w = 5 + r() * 8, hh = 3 + r() * 5;   // irregular lumps, not bricks
      for (let yy = 0; yy < hh; yy++) { const cut = Math.round(Math.abs(yy - hh / 2) * 0.8 + r()), ww = w - cut * 2; if (ww < 2) continue; rect(x + cut, y + yy, ww, 1, yy === 0 ? RK[4] : RK[3]); px(x + cut, y + yy, RK[4]); px(x + cut + ww, y + yy, RK[1]); } rect(x + 2, y + hh, w - 3, 1, RK[0]); }
    // --- the opening: an oval hole, 80 px (20 blocks) tall, open on the left to the lair ---
    const HX = 26, HY = CY, HRX = 30, HRY = 40, inHole = (x, y) => x >= left(y) + 1 && ((x - HX) / HRX) ** 2 + ((y - HY) / HRY) ** 2 <= 1 + 0.06 * Math.sin(Math.atan2(y - HY, x - HX) * 5);   /* opens at the mound's own edge, between its top and bottom lips */
    for (let y = HY - HRY - 2; y <= HY + HRY + 2; y++) for (let x = 0; x < HX + HRX + 2; x++) if (inHole(x, y)) {
      // inside: the far wall goes back at an angle: the upper inner wall is lit, the core is black, lower and further back
      // McKay: you can see inside: the cave's rock going back, seen slightly from the side; it gets darker toward the back (right, a
      // little low), the ceiling and back wall catch some light from the lair
      const ux = (x - HX) / HRX, uy = (y - HY) / HRY, back = Math.hypot((ux - 0.45) * 1.1, uy - 0.1), k = Math.max(0, Math.min(1, back / 0.95));
      const shades = ['#040507', '#0a0d11', '#12171c', RK[1], RK[2], RK[3]]; let si = Math.floor(k * 4.2);   /* (no lighter band at the top: McKay) */ if (r() < 0.1) si += r() < 0.5 ? -1 : 1;
      px(x, y, shades[Math.max(0, Math.min(5, si))]);
    }
    // --- chunky stones round the top, back and bottom of the opening (open on the left) ---
    const stones = []; for (let a = -1.75; a <= 1.75; a += 0.2 + r() * 0.06) { const rr = 1.04 + r() * 0.06, sx = HX + Math.cos(a) * HRX * rr, sy = HY + Math.sin(a) * HRY * rr; if (sx < left(sy) - 2) continue; stones.push([sx, sy, 7 + r() * 6, 6 + r() * 5, a]); }
    stones.forEach(([sx, sy, w, hh]) => {   // McKay: natural rock, not blocks: lumpy rounded shapes in the mound's own colours
      const rx = w / 2, ry = hh / 2, ph = r() * 6.28, sh = r() < 0.5 ? 0 : 1;
      for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) { const a = Math.atan2(y, x), rr = 1 + 0.18 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 5 + ph * 2), d = Math.hypot(x / rx, y / ry) / rr; if (d > 1.08) continue;
        let col = d > 0.92 ? RK[1] : (x + y) < -rx * 0.5 ? RK[3 + sh] : (x + y) > rx * 0.6 ? RK[2] : RK[3]; if (r() < 0.07) col = RK[2]; px(sx + x, sy + y, col); }
    });
    // --- coral instead of moss: clumps on the stones and along the top of the mound ---
    const coral = (x, y, n) => { for (let i = 0; i < n; i++) { const cx = x + (r() - 0.5) * 8, cy = y + (r() - 0.5) * 3; rect(cx, cy, 2 + r() * 3, 2, CO[1 + Math.floor(r() * 3)]); if (r() < 0.4) px(cx, cy - 1, CO[3]); if (r() < 0.15) px(cx + 1, cy - 2, CO[4]); } };
    stones.forEach(([sx, sy, w, hh, a]) => { if (r() < 0.22 && Math.sin(a) < 0.6) coral(sx, sy - hh / 2, 2); });   /* McKay: less coral */
    for (let x = 0; x < W; x += 7 + r() * 8) { let y = 0; while (y < H && left(y) > x) y++; if (y < H && r() < 0.3) coral(x, y + 1, 2); }
    // --- rubble spilling from the bottom lip ---
    for (let i = 0; i < 22; i++) { const a = 0.9 + r() * 0.9, d = 1.05 + r() * 0.35, x = HX + Math.cos(a) * HRX * d - r() * 14, y = HY + Math.sin(a) * HRY * d + r() * 6, s = 2 + r() * 3;
      for (let yy = -1; yy <= s; yy++) for (let xx = -1; xx <= s + 1; xx++) { const d = Math.hypot((xx - s / 2) / (s / 2 + 0.6), (yy - s / 2) / (s / 2 + 0.3)); if (d > 1.05) continue; px(x + xx, y + yy, d > 0.85 ? RK[1] : xx + yy < s * 0.6 ? RK[3] : RK[2]); } }   /* natural pebbles, not squares */
    return c;
  }
  root.denArt = denArt;
})(typeof window !== 'undefined' ? window : globalThis);

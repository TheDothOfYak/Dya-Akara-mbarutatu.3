// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   SKAAR UVERKHRON — js/skin.js
   The look of the panels and buttons, together with css/skin.css:
   the leather and gold they are made of (painted once, when the
   page opens), the little pictures on the buttons, the ribbon
   that says whose turn it is, and the glow on End Turn when
   every army has moved. Nothing here changes the game itself.
   ============================================================ */
(function (root) {
  'use strict';
  const SU = root.SU, P = SU.paint, A = SU.art, U = SU.ui, D = SU.data, el = U.el, K = SU.skin = {};
  const $ = id => document.getElementById(id);

  /* ---------- leather and dark wood: two small pictures that repeat without a seam ---------- */
  function hide(o) {
    const n = 256, c = A.canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, F = P.noise('fine'), N = P.noise('fbm'), R = P.noise('ridge'), b = P.rgb(o.col);
    const h = (x, y) => { x &= 511; y &= 511; return P.samp(N, x, y) * 0.55 + (1 - P.samp(R, x * o.rx, y * o.ry)) * o.vein + F[y * 512 + x] * o.fine; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x * 2, Y = y * 2, v = h(X, Y), l = 1 + (v - h(X + 2, Y + 2)) * o.bump + P.samp(N, X, Y) * o.blotch, q = (y * n + x) * 4; d[q] = b[0] * l; d[q + 1] = b[1] * l; d[q + 2] = b[2] * l; d[q + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }
  const give = (name, c) => c.toBlob(b => document.documentElement.style.setProperty(name, 'url(' + URL.createObjectURL(b) + ')'), 'image/png');
  K.paint = function () {
    give('--leather', hide({ col: '#2c2119', rx: 2, ry: 2, vein: 0.5, fine: 0.35, bump: 0.55, blotch: 0.5 }));
    give('--wood', hide({ col: '#1d1510', rx: 1, ry: 4, vein: 0.7, fine: 0.2, bump: 0.6, blotch: 0.4 }));
  };

  /* ---------- small pictures for the buttons, drawn as lines ---------- */
  const PIC = {
    next: 'M4 5l7 7-7 7M12 5l7 7-7 7', sleep: 'M19 14.5A8 8 0 0 1 9.5 5 8 8 0 1 0 19 14.5zM15 4h5l-5 5h5', songs: 'M9 18V5l10-2v13M9 9l10-2M9 18a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0zM19 16a3 2.4 0 1 1-6 0 3 2.4 0 0 1 6 0z',
    hero: 'M5 20v-8a7 8 0 0 1 14 0v8l-4 1v-6h2v-3H7v3h2v6zM12 4V1.5M12 12v5', kingdom: 'M3 21V9h3v2h3V9h6v2h3V9h3v12zM10 21v-5a2 2 0 0 1 4 0v5M12 9V3l5 1.8L12 6.5', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    post: 'M8 21l1.5-11h5L16 21zM7 10h10V7H7zM12 7V2l5 1.6-5 1.6M9 15h6', way: 'M5 20c0-5 5-4 7-7s-2-5 1-8M13 5l3-2M17.500 3.500a2 2 0 1 0 .1 0M5 20h.1', key: 'M8.500 9a3.500 3.500 0 1 1 5 3.200c-1.200.6-1.500 1.300-1.500 2.800M12 18.500v.3', menu: 'M4 6h16M4 12h16M4 18h16',
    end: 'M6 3h12M6 21h12M7 3c0 5 4 6 4 9s-4 4-4 9M17 3c0 5-4 6-4 9s4 4 4 9M9.500 18h5',
    build: 'M4 20l8-8M10 6l4-3 6 6-3 4-2-1-2 2-3-3 2-2z', recruit: 'M12 3v18M12 3l-3 4M12 3l3 4M4 9c0 6 3 9 8 11 5-2 8-5 8-11', army: 'M12 3l8 3c0 7-2 12-8 15-6-3-8-8-8-15zM12 3v18M5 11h14', heroes: 'M12 3l2.600 5.700 6.200.7-4.600 4.200 1.300 6.100L12 16.600 6.500 19.700l1.300-6.100L3.200 9.400l6.200-.7z', vault: 'M12 3l7 6-7 12L5 9zM5 9h14M9.500 9L12 21l2.500-12L12 3z',
    tavern: 'M5 8h11v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM16 10h3v7h-3M5 8c-1-4 3-4 4-3 1-3 5-2 5 0 3-1 3 3 2 3M9 12v5M12 12v5', market: 'M12 3v17M7 21h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z', gate: 'M12 3a9 9 0 1 0 .1 0M12 7.500a4.500 4.500 0 1 0 .1 0M12 11.500v.6', memtree: 'M12 21v-9M12 15l-4-3M12 13l4-3M12 3a6 5 0 0 0-6 5 4 4 0 0 0 2 7M12 3a6 5 0 0 1 6 5 4 4 0 0 1-2 7',
    altar: 'M5 21h14M7 21v-5h10v5M12 16V9M12 11c-4 0-5-3-5-5 3 0 5 2 5 5zM12 9c0-3 2-5 5-5 0 3-2 5-5 5z', oath: 'M8 8a4 4 0 1 1 4 4 4 4 0 1 0 4 4M16 8a4 4 0 1 0-4 4 4 4 0 1 1-4 4', ship: 'M3 15h18l-3 5H6zM12 15V3l7 9h-7M12 6l-5 6h5',
  };
  K.icon = function (name) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', PIC[name] || PIC.key); s.appendChild(p); return s; };
  function dress() {
    ['next', 'sleep', 'songs', 'hero', 'kingdom', 'map', 'post', 'way', 'key', 'menu'].forEach(n => { const b = $('b-' + n); if (!b || b.querySelector('svg')) return; const t = b.textContent; b.textContent = ''; b.appendChild(K.icon(n)); b.appendChild(el('span', { text: t })); });
    const e = $('endturn'); if (e && !e.querySelector('svg')) { e.textContent = ''; e.appendChild(K.icon('end')); e.appendChild(el('span', { text: 'End Turn' })); }
  }

  /* ---------- whose turn it is ---------- */
  let band = null, chip = null;
  K.turn = function (st) {
    K.waiting(null); const w = $('mapwrap'), pl = st.players[st.current]; if (!w || !pl) return; if (band) band.remove(); const cal = SU.state.cal(st.day);
    if ($('status')) $('status').textContent = 'Your turn. Pick a hero, a squadron or a town.';
    band = el('div', { cls: 'turnband', style: '--c:' + pl.color }, [el('b', { text: st.players.length > 1 && pl.name !== 'You' ? pl.name + ', it is your turn' : 'Your turn' }), el('span', { text: 'Month ' + cal.month + ', Week ' + cal.week + ', Day ' + cal.dow })]); w.appendChild(band); const mine = band; setTimeout(() => mine.remove(), 2300);
  };
  K.waiting = function (pl) {
    if (chip) { chip.remove(); chip = null; } U.skipWatch = false; if (!pl) return; const w = $('mapwrap'); if (!w) return;
    chip = el('div', { cls: 'waitchip panel', style: '--c:' + pl.color }, [el('i', { cls: 'dot' }), el('span', { text: pl.name + ' is moving' }), U.btn('Skip ahead', function () { U.skipWatch = true; this.disabled = true; this.textContent = 'Skipping'; if (SU.mapView.anim) SU.mapView.anim.speed = 1; })]); w.appendChild(chip);
  };
  /* End Turn glows once nobody has anything left to do */
  SU.on('refresh', () => { dress(); const st = U.st, b = $('endturn'); if (!st || !b) return; const left = Object.values(st.armies).some(a => !a.dead && a.owner === U.viewer && !a.caravan && !a.sleep && a.mp > 60); b.classList.toggle('ready', U.myTurn() && !left); const a = U.selectedArmy(); $('b-sleep').classList.toggle('primary', !!(a && a.sleep)); });
  K.paint(); document.addEventListener('DOMContentLoaded', dress);
})(typeof window !== 'undefined' ? window : globalThis);

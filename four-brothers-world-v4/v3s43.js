// © 2026 Isaac Flake. All Rights Reserved.
// v3s43 (3.30.0): the Field Guide (G) is one fixed box, about 60% of the screen: the title and tabs stay put and only
// the cards scroll. A new Bosses tab: each boss's picture (every stage of the Leviathan), where it lives, what it
// drops, a short description, times defeated and best time (from when it wakes to when it dies). A boss you
// haven't beaten shows as a dark shape with "???" until you do; after using the F9 test menu everything shows.
(function (RW) {
  'use strict';
  const U = RW.ui, E = RW.ent, P = RW.player;
  if (!U || !E || typeof document === 'undefined') return;
  const LEV = 'gemscale_leviathan';
  const css = document.createElement('style');
  css.textContent = `
  html body #guide.modal .panel.stone { width: 60vw !important; height: 60vh !important; max-width: none !important; max-height: none !important; display: flex !important; flex-direction: column; overflow: hidden; }
  html body #guide .phead, html body #guide #gtabs, html body #guide #gblurb { flex: none; }
  html body #guide #gcards { flex: 1 1 auto !important; overflow-y: auto !important; min-height: 0 !important; max-height: none !important; align-content: start; }
  html body #guide .v3boss { display: grid !important; grid-template-columns: auto 1fr !important; gap: 10px; grid-column: 1 / -1; }
  #guide .v3boss .pics { display: flex; gap: 4px; flex-wrap: wrap; max-width: 300px; }
  #guide .v3boss .pics canvas { background: #0c0a10; border: 1px solid #ffffff18; }
  #guide .v3boss dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; margin: 6px 0 0; font-size: 12px; }
  #guide .v3boss dt { opacity: .7; }
  #guide .v3boss dd { margin: 0; }
  @media (max-width: 700px) { html body #guide.modal .panel.stone { width: 94vw !important; height: 80vh !important; } #guide .v3boss { grid-template-columns: 1fr; } }`;
  document.head.appendChild(css);
  setTimeout(() => document.head.appendChild(css), 0);

  // ---- the five bosses ----
  const BOSSES = [
    { id: 'v3b_grindmaw', name: 'Grindmaw', where: 'The Coral layer, in its lair', drops: 'Fangstone (its ore), rupees, sometimes a Coralite weapon',
      blurb: 'A burrowing grinder of reef and bone. It mills the rock it swims through and spits out the gravel.' },
    { id: 'v3b_frondwraith', name: 'The Frondwraith', where: 'The Kelp layer, in its lair', drops: 'Leafscale (its ore), rupees, sometimes a Verdigrite weapon',
      blurb: 'A long thing of kelp and hooks that hides among the fronds and unwinds when it hunts.' },
    { id: 'v3b_scaldjaw', name: 'Scaldjaw', where: 'The Scald layer, in its lair', drops: 'Magmashell (its ore), rupees, sometimes a Cindrite weapon',
      blurb: 'A shelled furnace that lives in the vents. Its jaw slides back as it opens, and its breath boils the water.' },
    { id: 'v3b_gravekeeper', name: 'The Gravekeeper', where: 'The Bone layer, in its lair', drops: 'Gravesteel (its ore), rupees, sometimes a Fossilite weapon',
      blurb: 'First a stone guardian with fists on chains and a cold lantern; then the chained god under it pulls itself out of the bones. Its two hands fight on their own.' },
    { id: LEV, name: 'The Gemscale Leviathan', where: 'The Heart Chamber, at the very bottom', drops: 'Abyssal Shield Plates, Abyssite, guardian cores, its own weapons and trinkets',
      blurb: 'The serpent at the heart of Rock World. It changes four times as it is hurt: gems, cold light, bare bone, and at last a burning heart.' },
  ];
  // ---- defeats and best times, kept with your hero ----
  const log = () => { P.flags = P.flags || {}; return (P.flags.v3bossLog = P.flags.v3bossLog || {}); };
  const now = () => performance.now() / 1000;
  function won(id, t0) { const L = log(), r = (L[id] = L[id] || { n: 0, best: 0 }); r.n++; const t = t0 ? now() - t0 : 0; if (t > 0 && (!r.best || t < r.best)) r.best = Math.round(t); }
  const RING = ['v3b_grindmaw', 'v3b_frondwraith', 'v3b_scaldjaw', 'v3b_gravekeeper'];
  if (E.spawnEnemy) { const bS = E.spawnEnemy; E.spawnEnemy = function (id) { const e = bS.apply(this, arguments); if (e && RING.indexOf(id) >= 0) e.v3t0 = now(); return e; }; }
  if (E.kill) { const bK = E.kill; E.kill = function (e) { const was = e && !e.v3logged && RING.indexOf(e.sp) >= 0; const r = bK.apply(this, arguments); if (was) { e.v3logged = 1; won(e.sp, e.v3t0); } return r; }; }
  if (E.updateBoss) { const bU = E.updateBoss; E.updateBoss = function () { const b = E.boss; if (b && b.sp === LEV && !b.v3t0) b.v3t0 = now(); const r = bU.apply(this, arguments); const c = E.boss || b; if (c && c.sp === LEV && !c.v3logged && (c.dead || c.hp <= 0 || c.state === 'dying')) { c.v3logged = 1; won(LEV, c.v3t0); } return r; }; }
  // ---- the F9 test menu shows everything ----
  let tested = false;
  window.addEventListener('keydown', (e) => { if (e.code === 'F9') tested = true; }, true);
  const seenAll = () => tested || P.god || (RW.v3test && RW.v3test.isTest && RW.v3test.isTest());

  // ---- pictures ----
  function pic(src, w, h, dark) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (!src) return c; const k = Math.min((w - 4) / src.width, (h - 4) / src.height); g.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k);
    if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#05040a'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ffffff40'; g.font = 'bold 18px monospace'; g.textAlign = 'center'; g.fillText('???', w / 2, h / 2 + 6); }
    return c;
  }
  function pictures(B, dark) {
    if (B.id === LEV && RW.v3levArt) { const LA = RW.v3levArt; return (dark ? [1] : [1, 2, 3, 4]).map((st) => { let s = null; try { s = LA.sprite('head', st, 20); } catch (e) { s = null; } return pic(s, dark ? 140 : 70, dark ? 100 : 56, dark); }); }
    let s = null; try { s = RW.art.species(B.id)[0][0]; } catch (e) { s = null; }
    return [pic(s, 140, 100, dark)];
  }
  function bossCards(box) {
    const all = seenAll();
    BOSSES.forEach((B) => {
      const r = log()[B.id], beat = !!(r && r.n), show = beat || all;
      const card = document.createElement('div'); card.className = 'card2 v3boss'; card.style.setProperty('--c', '#c8a050');
      const pics = document.createElement('div'); pics.className = 'pics'; pictures(B, !show).forEach((c) => pics.append(c));
      const info = document.createElement('div');
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = show ? B.name : '???';
      const st = document.createElement('div'); st.className = 'st' + (beat ? ' on' : ''); st.textContent = beat ? 'Defeated ' + r.n + (r.n === 1 ? ' time' : ' times') : 'Not defeated yet';
      info.append(nm, st);
      if (show) {
        const p = document.createElement('p'); p.textContent = B.blurb; info.append(p);
        const dl = document.createElement('dl'); const row = (k, v) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; dl.append(a, b); };
        row('Lives', B.where); row('Drops', B.drops); row('Best time', r && r.best ? Math.floor(r.best / 60) + ':' + String(r.best % 60).padStart(2, '0') : '—'); info.append(dl);
      } else { const p = document.createElement('p'); p.textContent = 'Beat it to learn more.'; info.append(p); }
      card.append(pics, info); box.append(card);
    });
  }
  // ---- the Bosses tab ----
  const bR = U.renderGuide;
  U.renderGuide = function () {
    if (U.guideType === 'v3bosses') {
      const keep = U.guideType; U.guideType = 'monsters'; bR.apply(this, arguments); U.guideType = keep;
      document.querySelectorAll('#gtabs .chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
      const blurb = document.getElementById('gblurb'); if (blurb) blurb.textContent = 'The great beasts of Rock World, one in each layer and the Leviathan at the bottom.';
      const box = document.getElementById('gcards'); box.innerHTML = ''; bossCards(box);
    } else bR.apply(this, arguments);
    // bosses leave the Monsters tab; the Bosses tab goes on the end
    if (U.guideType === 'monsters') document.querySelectorAll('#gcards .card2 .nm').forEach((n) => { const nmT = n.textContent; if (BOSSES.some((B) => B.name === nmT) || /Lantern Hand|Anchor Hand/.test(nmT)) n.closest('.card2').remove(); });
    const tabs = document.getElementById('gtabs');
    if (tabs && !tabs.querySelector('.v3btab')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip v3btab'; b.textContent = 'Bosses'; b.setAttribute('aria-pressed', U.guideType === 'v3bosses'); b.onclick = () => { U.guideType = 'v3bosses'; U.renderGuide(); }; tabs.append(b); }
  };
})(window.RW);

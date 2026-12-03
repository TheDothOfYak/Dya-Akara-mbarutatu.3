// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   FLAKE GAMES — js/flake/hub.js
   The home page (index.html): the whole Pia'don system turning
   behind a carousel of the games, the announcements from the
   Admin Panel, the Mini Games corner, and the one sign-in that
   every game shares (js/flake/account.js).

   The sky drifts to each game's corner of the system as the
   carousel turns: the Mbaru Tatu for Dya'Akara, close on Velki
   and Xikia for Torcain's Run, and out to the far worlds (Katkan
   of the Fuzzies, Oskerarean of the Ghosties) for the 4 Brothers.

   Previews are screenshots in img/previews/<game id>.jpg.
   ============================================================ */
(function () {
  'use strict';
  const F = window.FLAKE;
  const $ = id => document.getElementById(id);
  const CYCLE_MS = 10000;
  const narrow = () => window.innerWidth <= 900;

  /* what each slide shows, beyond the name and tagline the Admin Panel can edit */
  const LOOK = {
    game: {
      kicker: 'Collect · battle · trade',
      vibe: 'Every token is a living creature of the Mbaru Tatu, sung true by the Dya Guild. Build your pouch, send it into the arena, craft and trade on the Guild Market, and climb the season from your home circuit to the Interplanetary.',
      feats: ['Living tokens', 'Arena battles', 'Guild Market', 'Ranked seasons', 'The Hunt'],
      a: '#d9b87a', sky: { cx: 0.8, cy: 0.74, maxR: 56, labels: 'full', sun: [0.94, 0.08] },
      skyNarrow: { cx: 0.5, cy: 0.12, maxR: 30, labels: true, sun: [0.92, 0.04] },
    },
    rpg: {
      kicker: 'A story in three dimensions',
      vibe: 'Tanoc Filugani is thirteen, an orphan who wants to be an Ahoac. On the afternoon of the Last Skyfall he walks out of the north gate of Velki and wakes on another world. Follow him from Xikia up the road north to the Carpenter’s land, and on into the story of Torcain.',
      feats: ['3D action RPG', 'Story chapters', 'Glide and ride', 'Relics', 'Saved to your account'],
      a: '#f0b86a', sky: { cx: 0.8, cy: 0.76, maxR: 84, labels: true, sun: [0.99, 0.02] },
      skyNarrow: { cx: 0.55, cy: 0.13, maxR: 44, labels: true, sun: [0.98, 0.02] },
    },
    '4bw': {
      kicker: 'Made by four brothers',
      vibe: 'A pixel open world to dig, build and battle through: Fuzzy World, Acorn World, Rock World and the Ghost World, then the Duat, where all four heroes fight together. Pets, fishing, farming, a house of your own, and room codes to play with your brothers.',
      feats: ['2D pixel platformer', 'Four worlds', 'Build anything', 'Play together'],
      a: '#9be06a', sky: { cx: 0.92, cy: 0.9, maxR: 20, labels: false, sun: [0.62, 0.0] },
      skyNarrow: { cx: 0.88, cy: 0.2, maxR: 12, labels: false, sun: [0.55, 0.0] },
    },
    su: {
      kicker: 'Heroes, towns and the Duat',
      vibe: 'Lead the Duskareth across Velki, Xikia, Leotik and their moons. Build your castles, train your heroes, send squadrons out under their captains, cross the worlds through the Urverk, and chase the eye of the Sunear’Zikhron until the Nekh’Vorran answers you.',
      feats: ['Turn-based strategy', 'Three worlds and their moons', 'Heroes and captains', 'Memory cores', 'Map editor', 'Online play'],
      a: '#b9a8ff', sky: { cx: 0.82, cy: 0.72, maxR: 64, labels: true, sun: [0.96, 0.06] },
      skyNarrow: { cx: 0.5, cy: 0.12, maxR: 34, labels: true, sun: [0.92, 0.04] },
    },
  };
  const MINI_ICON = { ld: '🗝', pr: '🐾', sp: '🪶', tw: '🌰' };

  let hub = F.hubConfig();
  let session = F.session();
  let bans = {};
  let idx = 0, timer = null, paused = false, pendingHref = null;

  /* ---------- the sky ---------- */
  const skyOpts = Object.assign({ far: true, storm: true, onLayout: placeSpots }, LOOK.game[narrow() ? 'skyNarrow' : 'sky']);
  DYA.mbaruSky.mount($('sky'), skyOpts);

  /* ---------- click a world in the sky to open its page of the Rokarvac
     (rokarvac.html): the Mbaru Tatu (any of the three Tatu), the far worlds,
     and Pia'don's star for whatever belongs to no one world ---------- */
  const spots = {};
  function spot(id, label, href, cls) {
    const a = document.createElement('a');
    a.className = 'sky-spot ' + (cls || ''); a.href = href; a.setAttribute('aria-label', label + ' · open the Rokarvac');
    const t = document.createElement('span'); t.className = 'sky-label'; t.textContent = label; a.appendChild(t);
    $('sky-spots').appendChild(a); spots[id] = a; return a;
  }
  function placeSpots(L) {
    if (!$('sky-spots')) return;
    if (!spots.mbaru) {
      spot('mbaru', 'The Mbaru Tatu', 'rokarvac.html#mbaru', 'cluster');
      L.tatu.forEach(t => spot('tatu-' + t.id, t.name, 'rokarvac.html#mbaru', 'tatu'));
      L.far.forEach(f => spot(f.id, f.name, 'rokarvac.html#' + f.id, 'far'));
      spot('piadon', 'Pia’don', 'rokarvac.html#piadon', 'star');
    }
    const at = (a, x, y, d) => { a.style.transform = 'translate(' + Math.round(x - d / 2) + 'px,' + Math.round(y - d / 2) + 'px)'; a.style.width = a.style.height = Math.round(d) + 'px'; };
    /* the cluster's own label sits under it */
    const c = spots.mbaru; c.style.transform = 'translate(' + Math.round(L.cluster.x) + 'px,' + Math.round(L.cluster.y + L.cluster.ry * 0.9) + 'px) translateX(-50%)';
    L.tatu.forEach(t => at(spots['tatu-' + t.id], t.x, t.y, Math.max(26, t.r * 2.3)));
    L.far.forEach(f => spots[f.id] && at(spots[f.id], f.x, f.y, 30));
    at(spots.piadon, L.star.x, L.star.y, Math.max(44, L.star.r * 2));
  }
  let skyTarget = null;
  function easeSky() {
    if (skyTarget) {
      let moving = false;
      ['cx', 'cy', 'maxR'].forEach(k => {
        const d = skyTarget[k] - skyOpts[k];
        if (Math.abs(d) > (k === 'maxR' ? 0.05 : 0.0005)) { skyOpts[k] += d * 0.04; moving = true; } else skyOpts[k] = skyTarget[k];
      });
      [0, 1].forEach(i => { skyOpts.sun[i] += (skyTarget.sun[i] - skyOpts.sun[i]) * 0.04; });
      skyOpts.labels = skyTarget.labels;
      if (!moving) skyTarget = null;
    }
    requestAnimationFrame(easeSky);
  }
  skyOpts.sun = skyOpts.sun.slice();
  requestAnimationFrame(easeSky);

  /* ---------- small helpers ---------- */
  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(k => {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'cls') e.className = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(c => c && e.appendChild(c));
    return e;
  }
  let toastT = 0;
  function toast(text) {
    const t = $('toast'); t.textContent = text; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 4200);
  }
  function ago(ms) {
    const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return 'just now';
    const m = Math.round(s / 60); if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    const d = Math.round(h / 24); return d === 1 ? 'yesterday' : d < 30 ? d + ' days ago' : new Date(ms).toLocaleDateString();
  }
  const allGames = () => F.GAMES.concat(F.MINI);
  const slides = () => { const l = F.shown(hub, 'main'); return l.length ? l : F.GAMES.slice(0, 1); };
  /* a game's preview: the image uploaded in the Admin Panel, else the built-in one */
  const previewCache = {};
  function previewSrc(g, cb) {
    const custom = g.soon ? g.preview : (hub.games[g.id] || {}).preview;
    if (!custom) { cb(g.soon ? null : 'img/previews/' + g.id + '.jpg'); return; }
    const k = g.id + ':' + custom;
    if (previewCache[k]) { cb(previewCache[k]); return; }
    F.fetchPreview(g.id).then(d => { if (d) previewCache[k] = d; cb(d || (g.soon ? null : 'img/previews/' + g.id + '.jpg')); })
      .catch(() => cb(g.soon ? null : 'img/previews/' + g.id + '.jpg'));
  }

  /* ---------- the studio name ---------- */
  function paintStudio() {
    $('studio').textContent = hub.studio;
    // keep the page's full, searchable title (it lists the games); only swap in a renamed studio
    paintStudio.base = paintStudio.base || document.title;
    document.title = paintStudio.base.split('Flake Games').join(hub.studio || 'Flake Games');
  }

  /* ---------- account ---------- */
  function paintAccount() {
    const box = $('acct'); box.innerHTML = '';
    if (session) {
      box.appendChild(el('button', { cls: 'who-btn', type: 'button', title: 'Your account', onclick: openMe }, [el('span', { cls: 'dot' }), document.createTextNode('Signed in as '), el('b', { text: session.name })]));
      box.appendChild(el('button', { cls: 'btn ghost', type: 'button', text: 'Sign out', onclick: () => { F.signOut(); session = null; bans = {}; paintAccount(); paintSlide(0); toast('Signed out.'); } }));
    } else {
      box.appendChild(el('button', { cls: 'btn ghost', type: 'button', text: 'Create account', onclick: () => openAuth('up') }));
      box.appendChild(el('button', { cls: 'btn primary', type: 'button', text: 'Sign in', onclick: () => openAuth('in') }));
    }
  }
  function banOn(gameId) { return session ? F.banFor(bans, gameId) : null; }

  let authMode = 'in';
  function setAuthMode(mode) {
    authMode = mode;
    document.querySelectorAll('#auth .tab').forEach(t => t.classList.toggle('on', t.dataset.mode === mode));
    $('auth-h').textContent = mode === 'up' ? 'Create your account' : mode === 'forgot' ? 'Forgot your password?' : 'Sign in';
    $('auth-lead').textContent = mode === 'up'
      ? 'One account for every ' + hub.studio + ' game, and your progress follows you to any device.'
      : mode === 'forgot'
        ? 'Send a request to the admin, who will set a new password and let you know.'
        : 'One account for every game. Already played Dya’Akara or Torcain’s Run? Use that same email and password.';
    $('a-name-row').classList.toggle('hidden', mode !== 'up');
    $('a-pass-row').classList.toggle('hidden', mode === 'forgot');
    $('a-note-row').classList.toggle('hidden', mode !== 'forgot');
    $('a-forgot-row').classList.toggle('hidden', mode !== 'in');
    $('a-pass').required = mode !== 'forgot';
    $('a-pass').setAttribute('autocomplete', mode === 'up' ? 'new-password' : 'current-password');
    $('a-go').textContent = mode === 'up' ? 'Create account' : mode === 'forgot' ? 'Send request' : 'Sign in';
    $('a-err').textContent = '';
  }
  $('a-forgot').addEventListener('click', () => { setAuthMode('forgot'); $('a-email').focus(); });
  function openAuth(mode, href) {
    pendingHref = href || null;
    setAuthMode(mode || 'in');
    $('auth').classList.remove('hidden');
    stopCycle();
    setTimeout(() => $('a-email').focus(), 30);
  }
  function closeAuth() { $('auth').classList.add('hidden'); pendingHref = null; startCycle(); }
  document.querySelectorAll('#auth .tab').forEach(t => t.addEventListener('click', () => setAuthMode(t.dataset.mode)));
  $('a-cancel').addEventListener('click', closeAuth);
  $('auth').addEventListener('click', e => { if (e.target === $('auth')) closeAuth(); });
  $('auth-form').addEventListener('submit', async e => {
    e.preventDefault();
    $('a-err').textContent = ''; $('a-go').disabled = true;
    if (authMode === 'forgot') {
      const q = await F.requestReset($('a-email').value, $('a-note').value);
      $('a-go').disabled = false;
      if (q.err) { $('a-err').textContent = q.err; return; }
      $('a-note').value = '';
      closeAuth(); toast('Request sent. The admin will set a new password and let you know.');
      return;
    }
    const r = authMode === 'up'
      ? await F.createAccount($('a-email').value, $('a-pass').value, $('a-name').value)
      : await F.signIn($('a-email').value, $('a-pass').value);
    $('a-go').disabled = false;
    if (r.err) { $('a-err').textContent = r.err; return; }
    session = r.who;
    $('a-pass').value = '';
    const go = pendingHref;
    $('auth').classList.add('hidden'); pendingHref = null;
    bans = await F.fetchBans(session.id).catch(() => ({}));
    const allBan = F.banFor(bans, null);
    if (allBan) { paintAccount(); paintSlide(0); toast(F.banText(allBan)); return; }
    if (go) { location.href = go; return; }
    paintAccount(); paintSlide(0); startCycle();
    toast('Welcome, ' + session.name + '.');
  });

  /* ---------- your account: name, password, delete ---------- */
  function openMe() {
    if (!session) return;
    $('me-email').textContent = session.email;
    $('me-name').value = session.name;
    ['me-cur', 'me-new', 'me-del'].forEach(id => { $(id).value = ''; });
    $('me-err').textContent = '';
    $('me').classList.remove('hidden');
    stopCycle();
  }
  function closeMe() { $('me').classList.add('hidden'); startCycle(); }
  const meErr = (t) => { $('me-err').textContent = t || ''; };
  $('me-close').addEventListener('click', closeMe);
  $('me').addEventListener('click', e => { if (e.target === $('me')) closeMe(); });
  $('me-name-go').addEventListener('click', async () => {
    meErr(); const r = await F.rename($('me-name').value);
    if (r.err) { meErr(r.err); return; }
    session = r.who; paintAccount(); toast('Display name saved.');
  });
  $('me-pw-go').addEventListener('click', async () => {
    meErr(); const r = await F.changePassword($('me-cur').value, $('me-new').value);
    if (r.err) { meErr(r.err); return; }
    session = r.who; $('me-cur').value = $('me-new').value = ''; toast('Password changed.');
  });
  $('me-del-go').addEventListener('click', async () => {
    meErr();
    if (!confirm('Delete your account and everything every game saved on it? This can’t be undone.')) return;
    const r = await F.deleteAccount($('me-del').value);
    if (r.err) { meErr(r.err); return; }
    session = null; bans = {}; closeMe(); paintAccount(); paintSlide(0); toast('Your account was deleted.');
  });

  /* play a game: signed in → straight there; otherwise sign in first.
     Mini games need no account: a guest goes straight in. */
  const isMini = game => F.MINI.indexOf(game) >= 0;
  function play(game) {
    if (game.soon) return;
    const b = banOn(game.id === 'game' ? null : game.id);
    if (b) { toast(F.banText(b)); return; }
    if (!session && !isMini(game)) { openAuth('in', game.href); return; }
    location.href = game.href;
  }

  /* ---------- the carousel ---------- */
  function paintSlide(dir) {
    const list = slides();
    if (idx >= list.length) idx = 0;
    const g = list[idx], txt = F.gameText(g, hub);
    const look = LOOK[g.id] || { kicker: 'Coming soon', vibe: g.blurb || '', feats: [], a: '#b9a8e8', sky: LOOK.game.sky, skyNarrow: LOOK.game.skyNarrow };
    const show = $('show');
    show.dataset.game = g.soon ? 'soon' : g.id;
    document.documentElement.style.setProperty('--a', look.a || '#d9b87a');
    $('count').innerHTML = '<b>' + String(idx + 1).padStart(2, '0') + '</b> / ' + String(list.length).padStart(2, '0');
    const slide = $('slide');
    slide.innerHTML = '';
    slide.style.setProperty('--from', (dir < 0 ? -28 : 28) + 'px');
    slide.classList.remove('slide-in'); void slide.offsetWidth; if (dir) slide.classList.add('slide-in');

    const pv = el('div', { cls: 'preview' });
    const img = el('img', { alt: txt.name + ' preview' });
    img.addEventListener('error', () => img.remove());
    previewSrc(g, src => { if (src) img.src = src; else img.remove(); });
    pv.appendChild(img);
    pv.appendChild(el('span', { cls: 'pv-chip', text: look.kicker || '' }));

    const b = banOn(g.id === 'game' ? null : g.id);
    const playBtn = el('button', { cls: 'play' + (g.soon ? ' soon' : ''), type: 'button', text: g.soon ? 'Coming soon' : 'Play', onclick: () => play(g) });
    if (b || g.soon) playBtn.disabled = true;
    const note = el('span', { cls: 'g-note' + (b ? ' bad' : ''), text: g.soon ? '' : b ? F.banText(b) : session ? '' : 'Sign in to play — one account for every game.' });

    slide.appendChild(el('div', { cls: 'g-kicker', text: txt.tagline }));
    slide.appendChild(el('h1', { cls: 'g-name', text: txt.name }));
    slide.appendChild(pv);
    slide.appendChild(el('p', { cls: 'g-vibe', text: look.vibe || '' }));
    slide.appendChild(el('ul', { cls: 'g-feats' }, (look.feats || []).map(f => el('li', { text: f }))));
    /* the 4 Brothers' big redesign, V2, plays from its own button next to the main game */
    const extraBtns = g.id === '4bw' && !g.soon ? [el('button', { cls: 'play', type: 'button', text: 'Play V2', title: 'The V2 preview: new hero magic, legendary chests and more', style: 'margin-left:10px', onclick: () => play(Object.assign({}, g, { href: 'four-brothers-world-v2/index.html' })) }),
      el('button', { cls: 'play', type: 'button', text: 'Play V3', title: 'V3: a vast random Rock World, a massive Leviathan, sharper pixels and more', style: 'margin-left:10px', onclick: () => play(Object.assign({}, g, { href: 'four-brothers-world-v3/index.html' })) }),
      el('button', { cls: 'play', type: 'button', text: 'Play V4', title: 'V4: small blocks, flowing water, hammers and shapes, mossy caves and new cave types', style: 'margin-left:10px', onclick: () => play(Object.assign({}, g, { href: 'four-brothers-world-v4/index.html' })) })] : [];
    if (b) extraBtns.forEach(x => { x.disabled = true; });
    slide.appendChild(el('div', { cls: 'g-actions' }, [playBtn].concat(extraBtns, [note])));
    slide.setAttribute('aria-label', (idx + 1) + ' of ' + list.length + ': ' + txt.name);

    const dots = $('dots'); dots.innerHTML = '';
    list.forEach((x, i) => dots.appendChild(el('button', {
      type: 'button', role: 'tab', 'aria-selected': String(i === idx), 'aria-label': F.gameText(x, hub).name,
      cls: i === idx ? 'on' : '', onclick: () => go(i), 'data-name': F.gameText(x, hub).name, title: F.gameText(x, hub).name,
    })));
    /* a strip of small game pictures under the dots: click one to jump straight to it */
    const strip = $('strip');
    if (strip) {
      strip.innerHTML = '';
      list.forEach((x, i) => {
        const nm = F.gameText(x, hub).name, b = el('button', { type: 'button', cls: 'thumb' + (i === idx ? ' on' : ''), title: nm, 'aria-label': 'Show ' + nm, onclick: () => go(i) });
        const im = el('img', { alt: '' }); previewSrc(x, src => { if (src) im.src = src; else im.remove(); });
        b.appendChild(im); b.appendChild(el('span', { text: nm })); strip.appendChild(b);
      });
      const on = strip.querySelector('.thumb.on'); // keep the current game's picture in view by scrolling the strip only, never the page
      if (on) { const l = on.offsetLeft - strip.offsetLeft, r = l + on.offsetWidth; if (l < strip.scrollLeft) strip.scrollLeft = l; else if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth; }
    }
    show.style.setProperty('--cycle', CYCLE_MS + 'ms');
    skyTarget = Object.assign({}, look[narrow() ? 'skyNarrow' : 'sky']);
  }
  function go(i, dir) {
    const n = slides().length;
    const next = ((i % n) + n) % n;
    if (dir == null) dir = next > idx ? 1 : -1;
    idx = next;
    paintSlide(dir);
    restartCycle();
  }
  function startCycle() {
    if (timer || paused || !$('auth').classList.contains('hidden') || !$('me').classList.contains('hidden')) return;
    timer = setInterval(() => { idx = (idx + 1) % slides().length; paintSlide(1); }, CYCLE_MS);
    $('show').classList.remove('paused');
  }
  function stopCycle() { clearInterval(timer); timer = null; $('show').classList.add('paused'); }
  function restartCycle() { stopCycle(); startCycle(); }
  $('prev').addEventListener('click', () => go(idx - 1, -1));
  $('next').addEventListener('click', () => go(idx + 1, 1));
  /* hold still while someone is reading or pointing at it */
  const show = $('show');
  show.addEventListener('mouseenter', () => { paused = true; stopCycle(); });
  show.addEventListener('mouseleave', () => { paused = false; startCycle(); });
  show.addEventListener('focusin', () => { paused = true; stopCycle(); });
  show.addEventListener('focusout', () => { paused = false; startCycle(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCycle(); else startCycle(); });
  document.addEventListener('keydown', e => {
    if (!$('auth').classList.contains('hidden')) { if (e.key === 'Escape') closeAuth(); return; }
    if (!$('me').classList.contains('hidden')) { if (e.key === 'Escape') closeMe(); return; }
    if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
    if (e.key === 'ArrowLeft') go(idx - 1, -1);
    else if (e.key === 'ArrowRight') go(idx + 1, 1);
  });
  /* the mouse wheel over the game card changes games (one step per flick) */
  let wheelT = 0;
  show.addEventListener('wheel', e => {
    if (e.target.closest && e.target.closest('.strip')) { e.preventDefault(); const st = e.target.closest('.strip'); st.scrollLeft += (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX); return; } // the strip scrolls sideways, never the page
    e.preventDefault(); // the page never scrolls while the wheel is over the game card
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(d) < 4) return;
    const now = performance.now(); if (now - wheelT < 350) return; wheelT = now;
    go(idx + (d > 0 ? 1 : -1), d > 0 ? 1 : -1);
  }, { passive: false });
  /* swipe on a phone */
  let sx = null, sy = null;
  show.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  show.addEventListener('touchend', e => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(idx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });

  /* ---------- the Mini Games corner ---------- */
  function paintMini() {
    const box = $('mini'); box.innerHTML = '';
    const list = F.shown(hub, 'mini');
    $('mini').closest('.mini').classList.toggle('hidden', !list.length);
    list.forEach(g => {
      const txt = F.gameText(g, hub);
      const art = el('div', { cls: 'mini-art', text: MINI_ICON[g.id] || '★' });
      const img = el('img', { alt: '' });
      img.addEventListener('load', () => { art.textContent = ''; art.appendChild(img); });
      previewSrc(g, src => { if (src) img.src = src; });
      const card = el('button', { cls: 'mini-game', type: 'button', onclick: () => play(g) }, [
        art, el('div', {}, [el('div', { cls: 'mini-name', text: txt.name }), el('div', { cls: 'mini-tag', text: g.soon ? 'Coming soon' : txt.tagline })]),
      ]);
      if (g.soon) card.disabled = true;
      box.appendChild(card);
    });
  }

  /* ---------- announcements (Admin Panel → Announcements) ---------- */
  function targetName(t) {
    if (!t || t === 'all' || t === 'hub') return '';
    const g = allGames().find(x => x.id === t);
    if (g) return F.gameText(g, hub).name;
    return t === 'film' ? 'The film' : '';
  }
  function paintNews(doc) {
    const box = $('news'); box.innerHTML = '';
    const items = ((doc && doc.items) || []).filter(it => it.kind === 'announcement' && !it.deleted && (!it.expires || it.expires > Date.now()))
      .sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 8);
    if (!items.length) { box.appendChild(el('p', { cls: 'muted small', text: 'No announcements right now.' })); return; }
    items.forEach(it => {
      const tn = targetName(it.target);
      box.appendChild(el('div', { cls: 'news-item' }, [
        el('div', { cls: 'nt' }, [tn ? el('span', { cls: 'pill', text: tn }) : null, document.createTextNode((it.icon ? it.icon + ' ' : '') + (it.title || ''))]),
        it.body ? el('div', { cls: 'nb', text: it.body }) : null,
        el('div', { cls: 'nm', text: ago(it.at || Date.now()) }),
      ]));
    });
  }
  const LIVE = window.DYA_LIVE;
  if (LIVE && LIVE.configured()) {
    LIVE.onUpdate(paintNews);
    LIVE.fetch().then(() => paintNews(LIVE.doc));   // also settles "Loading…" when there is nothing yet
  } else paintNews(null);

  /* ---------- boot ---------- */
  function paintAll() { paintStudio(); paintAccount(); paintSlide(0); paintMini(); }
  paintAll();
  startCycle();
  F.fetchHubConfig().then(h => { hub = h; paintAll(); });
  if (session) {
    F.verify(session).then(v => {
      if (!v.ok) { F.signOut(); session = null; paintAccount(); paintSlide(0); return; }
      session = F.session();
      paintAccount();
      return F.fetchBans(session.id).then(b => { bans = b; paintSlide(0); const all = F.banFor(bans, null); if (all) toast(F.banText(all)); });
    });
  }
  /* sent here from a game to sign in (?signin=1&next=…) */
  const q = new URLSearchParams(location.search);
  if (q.get('signin') && !session) {
    const next = q.get('next');
    openAuth('in', next && /^\/[^/]/.test(next) ? next : null);
  }
  window.addEventListener('resize', () => { const g = slides()[idx] || {}; const l = LOOK[g.id] || LOOK.game; skyTarget = Object.assign({}, l[narrow() ? 'skyNarrow' : 'sky']); });
})();

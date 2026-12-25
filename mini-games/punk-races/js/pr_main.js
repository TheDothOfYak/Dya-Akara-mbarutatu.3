// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   PUNK RACES — js/pr_main.js
   The game around the race: the menus, your stable, the foal
   market, the cups, the betting board, time trials, saving, and
   the race screen (the loop, the controls and the HUD).
   ============================================================ */
(function () {
  'use strict';
  const PR = window.PR, A = PR.art, F = window.FLAKE, LK = PR.look, SFX = LK.sfx, icon = LK.icon;
  const $ = id => document.getElementById(id);
  const ui = $('ui'), cv = $('race'), ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;

  /* ================= the save ================= */
  function blank() {
    const r = PR.rng(Date.now() & 0xffffff);
    const starter = PR.newPunk(r, { coat: 'orange', name: 'Pumpkin', grade: 1 });
    starter.stats = { speed: 3, grip: 3, spring: 3, nerve: 2 };
    return {
      v: 1, coins: PR.START_COINS, punks: [starter], active: starter.id, hat: '#7a4a24',
      cups: {}, cupRun: null, records: {}, wins: 0, races: 0, bets: { won: 0, lost: 0 }, foals: null, foalSeed: 1, seenHelp: false,
    };
  }
  const SAVE = window.FLAKE_MINI.open('pr', blank);
  let D = null;
  const save = () => SAVE.save();
  const me = () => D.punks.find(p => p.id === D.active) || D.punks[0];
  const riderName = () => (SAVE.who && SAVE.who.name) || 'You';

  /* ================= building screens ================= */
  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(k => {
      if (k === 'cls') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(c => { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  const btn = (text, onclick, cls, dis, pic) => el('button', { cls: 'btn ' + (cls || ''), onclick: e => { SFX.click(); onclick(e); }, disabled: dis ? 'disabled' : null, type: 'button' }, [pic ? icon(pic, /big/.test(cls || '') ? 26 : 20) : null, text]);
  const coins = n => el('span', { cls: 'coin' }, [icon('coin', 18), String(n)]);
  const FOCUS = 'button, a[href], input, select';
  let BACK = null, lastTitle = '';
  function screen(title, kids, back, o) {
    o = o || {};
    /* drawing the same page again keeps your place on it */
    const same = title === lastTitle, at = same ? Array.from(ui.querySelectorAll(FOCUS)).indexOf(document.activeElement) : -1, sc = same ? ui.scrollTop : 0;
    lastTitle = title; BACK = back || null;
    ui.innerHTML = ''; ui.classList.remove('hidden'); ui.classList.toggle('front', !!o.front);
    const top = el('div', { cls: 'top' }, [
      back ? el('button', { cls: 'btn ghost round', type: 'button', 'aria-label': 'Back', onclick: () => { SFX.click(); back(); } }, [icon('back', 22), el('span', { cls: 'wide', text: 'Back' })])
        : el('button', { cls: 'btn ghost round', type: 'button', 'aria-label': 'Flake Games', onclick: () => { save(); F.toHub(); } }, [icon('home', 22), el('span', { cls: 'wide', text: 'Flake Games' })]),
      el('h1', { text: o.front ? '' : title }),
      el('div', { cls: 'coins', title: 'Your coins' }, [icon('coin', 26), el('b', { text: D.coins })]),
      soundBtn(),
    ]);
    ui.appendChild(el('div', { cls: 'wrap' + (same ? '' : ' enter') }, [top].concat(kids)));
    ui.scrollTop = sc;
    if (at >= 0) { const f = ui.querySelectorAll(FOCUS)[at]; if (f && !f.disabled) { f.setAttribute('data-pad', 'first'); f.focus({ preventScroll: true }); } }
  }
  function soundBtn() {
    const b = el('button', { cls: 'btn ghost round', type: 'button' });
    const draw = () => { b.innerHTML = ''; b.appendChild(icon(LK.isMuted() ? 'mute' : 'sound', 22)); b.setAttribute('aria-label', LK.isMuted() ? 'Turn the sound on' : 'Turn the sound off'); };
    b.addEventListener('click', () => { LK.setMuted(!LK.isMuted()); draw(); }); draw(); return b;
  }
  const art = tr => 'background-image:url(img/tracks/' + tr.id + '.jpg)';
  function toast(text) {
    const t = el('div', { cls: 'toast', text });
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2800);
  }
  function portrait(p, size, hat, look) {
    const c = el('canvas', { width: size * 2, height: size * 2, cls: 'portrait' });
    c.style.width = size + 'px'; c.style.height = size + 'px';
    A.portrait(c, look ? Object.assign({ look }, p) : p, hat || D.hat);
    return c;
  }
  function statBars(p, train) {
    return el('div', { cls: 'stats' }, PR.STATS.map(s => {
      const v = p.stats[s.id];
      const bar = el('div', { cls: 'bar' }, Array.from({ length: 10 }, (_, i) => el('i', { cls: i < v ? 'on' : '' })));
      const row = el('div', { cls: 'stat', title: s.about }, [el('span', { cls: 'sn', text: s.name }), bar, el('b', { text: v })]);
      if (train) {
        const cost = PR.trainCost(v), ok = PR.canTrain(p, s.id);
        row.appendChild(btn(ok ? '+1 · ' + cost : (v >= PR.STAT_MAX ? 'max' : 'full'), () => {
          if (D.coins < cost) { toast('Not enough coins.'); return; }
          D.coins -= cost; p.stats[s.id]++; save(); SFX.coin(); train();
        }, 'small', !ok || D.coins < cost));
      }
      return row;
    }));
  }
  const place = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  const fmt = t => t == null ? '·' : t.toFixed(2) + ' s';
  const medalOf = (t, tr) => t == null ? null : t <= tr.par ? 'gold' : t <= tr.par * 1.15 ? 'silver' : t <= tr.par * 1.35 ? 'bronze' : null;
  const medal = (t, tr, size) => { const m = medalOf(t, tr); return m ? icon(m, size || 24) : null; };

  /* ================= the main menu ================= */
  let hero = null;                      // the big living picture of your Punk
  function menu() {
    const p = me(), c = el('canvas', { width: 560, height: 520, cls: 'heroPic', 'aria-hidden': 'true' });
    hero = { c, p, hat: D.hat }; A.portrait(c, p, D.hat);
    const run = D.cupRun, best = reached().slice(-1)[0];
    const left = el('div', { cls: 'heroCard card' }, [c, el('div', { cls: 'heroText' }, [
      el('div', { cls: 'pname big2', text: p.name }),
      el('div', { cls: 'muted small', text: PR.COATS[p.coat].name + ' Punk, ridden by ' + riderName() }),
      statBars(p),
      el('div', { cls: 'muted small', text: p.races + (p.races === 1 ? ' race, ' : ' races, ') + p.wins + (p.wins === 1 ? ' win' : ' wins') }),
    ])]);
    const mode = (pic, name, about, fn, tr, cls) => el('button', { cls: 'mode ' + (cls || ''), type: 'button', onclick: () => { SFX.click(); fn(); }, 'data-pad': cls === 'main' ? 'first' : null }, [el('span', { cls: 'art', style: art(tr) }), el('span', { cls: 'mt' }, [icon(pic, 40), el('span', { cls: 'mn' }, [el('b', { text: name }), el('span', { text: about })])])]);
    const modes = el('div', { cls: 'modes' }, [
      mode('cup', run ? 'Carry on the cup' : 'Cup Races', run ? PR.cup(run.id).name + ', race ' + Math.min(3, run.i + 1) + ' of 3' : 'Three races, and a purse for the winner', cups, PR.track(run ? PR.cup(run.id).tracks[Math.min(2, run.i)] : 'hedgeoak'), 'main'),
      mode('flag', 'Quick Race', 'One race against three rivals', () => pickTrack('quick'), best),
      mode('friends', 'Race Friends Online', 'Host a room, or join with a code', onlineMenu, PR.track('derby')),
      mode('clock', 'Time Trial', 'You and the ghost of your best run', () => pickTrack('trial'), PR.track('spires')),
    ]);
    const small = el('div', { cls: 'grid' }, [
      tile('punk', 'Your Stable', stable), tile('sprout', 'Foal Market', market), tile('ticket', 'Watch and Bet', watchBet), tile('scroll', 'Records', records), tile('help', 'How to Ride', help),
    ]);
    const acct = SAVE.who ? el('p', { cls: 'muted small center acct', text: 'Saved to your Flake Games account' + (SAVE.online ? '' : ' (offline: kept in this browser for now)') + '.' })
      : el('p', { cls: 'muted small center acct', html: 'Playing as a guest: your stable is kept in this browser. <a href="#" id="signin">Sign in</a> to keep it on your account.' });
    screen('Punk Races', [el('div', { cls: 'title' }, [el('span', { text: 'Punk' }), el('span', { text: 'Races' })]), el('div', { cls: 'front2' }, [left, el('div', {}, [modes, small])]), acct], null, { front: true });
    const si = $('signin'); if (si) si.addEventListener('click', e => { e.preventDefault(); save(); F.toSignIn(); });
    if (!D.seenHelp) { D.seenHelp = true; save(); help(); }
  }
  function tile(pic, name, fn) { return el('button', { cls: 'tile', type: 'button', onclick: () => { SFX.click(); fn(); } }, [icon(pic, 38), el('span', { cls: 'tn', text: name })]); }

  function help() {
    const kb = (k, ps) => '<kbd class="kb-hint">' + k + '</kbd><kbd class="ps-hint">' + ps + '</kbd>';
    const part = (pic, head, text) => el('div', { cls: 'card how' }, [icon(pic, 46), el('div', { cls: 'grow', html: '<h3>' + head + '</h3>' + text })]);
    screen('How to Ride', [
      el('div', { cls: 'hows' }, [
        part('vine', 'Hold to swing', '<p><b>Hold</b> ' + kb('Space', '✕') + ', the mouse button, or anywhere on a touch screen. A vine shoots to the glowing branch tip ahead and you swing under it. Every branch you can catch ends in a pale ring.</p><p><b>Let go</b> to fly off with all that speed. Keep holding in the air and the vine grabs the next branch the moment one is in reach.</p>'),
        part('gold', 'A clean release', '<p>Let go just past the bottom, while you rise forward. The arc beside your Punk shows the right moment: when it lights up gold, let go. A clean release throws you harder and fills your boost.</p>'),
        part('bolt', 'Boost', '<p>When the boost bar is full, press ' + kb('Shift', 'R2') + ' or the lightning button. Ju fruit hanging in the air fill it too.</p>'),
        part('flip', 'Flips', '<p>In the air, press ' + kb('↓', '□') + ' or the curled arrow button. Finish the flip before you land and the boost fills, more for each flip in a row. Land halfway round and your Punk tumbles. Catching a branch in the middle of a flip loses it.</p>'),
        part('sprout', 'The ground', '<p>On the ground your Punk runs, and holding with no branch in reach jumps. Thorns and venom bogs slow you, water makes you swim, and a fall into a chasm costs you a slow climb out. Geysers throw you high, if you time them.</p><p>Grey, cracked branches are dead wood. They hold for a moment, then snap.</p>'),
        part('friends', 'Riding with the others', '<p>Tuck in just behind a rival and you ride their <b>slipstream</b>: the air holds you back less. Punks bump into each other, so mind who is beside you.</p><p>Online, host a room and give your friends its five letter code. Up to four riders, and no account needed.</p>'),
        part('clock', 'Weather and the hour', '<p>Every race runs at its own time of day, from dawn to night, when the trees are hung with lanterns. Rain makes the bark harder to catch and the ground slower. Wind blows for you or against you.</p>'),
        part('punk', 'Your stable', '<p>Each Punk has four stats: <b>Speed</b> (running, and less air drag), <b>Grip</b> (how far its vines reach), <b>Spring</b> (pumping and a clean release) and <b>Nerve</b> (boost). Train them with coins, up to what that Punk can become.</p>'),
      ]),
      el('div', { cls: 'row center' }, [btn('Got it', menu, 'primary big')]),
    ], menu);
  }

  /* ================= stable, market, records ================= */
  function stable() {
    const list = el('div', { cls: 'list' });
    D.punks.forEach(p => {
      const active = p.id === D.active;
      list.appendChild(el('div', { cls: 'card punk' + (active ? ' active' : '') }, [
        portrait(p, 132),
        el('div', { cls: 'grow' }, [
          el('div', { cls: 'pname', text: p.name + (active ? ' · racing' : '') }),
          el('div', { cls: 'muted small', text: PR.COATS[p.coat].name + ' · can grow to ' + p.pot + ' (now ' + PR.statTotal(p) + ') · ' + p.races + ' races, ' + p.wins + ' wins' + (p.parents ? ' · foal of ' + p.parents.join(' and ') : '') }),
          statBars(p, stable),
          el('div', { cls: 'row' }, [
            active ? null : btn('Race this one', () => { D.active = p.id; save(); stable(); }, 'small primary'),
            btn('Rename', async () => { const n = await LK.ask({ title: 'A name for this Punk', input: p.name, another: () => PR.punkName(Math.random), yes: 'Keep this name', no: 'Never mind' }); if (n && n.trim()) { p.name = n.trim().slice(0, 18); save(); stable(); } }, 'small'),
            D.punks.length > 1 ? btn('Sell · ' + sellPrice(p), async () => { if (!await LK.ask({ title: 'Sell ' + p.name + '?', text: 'You get ' + sellPrice(p) + ' coins, and ' + p.name + ' goes to a new home.', yes: 'Sell', no: 'Keep', danger: true })) return; if (D.punks.indexOf(p) < 0 || D.punks.length < 2) return; D.coins += sellPrice(p); D.punks = D.punks.filter(x => x !== p); if (D.active === p.id) D.active = D.punks[0].id; SFX.coin(); save(); stable(); }, 'small danger') : null,
          ]),
        ]),
      ]));
    });
    const hats = ['#7a4a24', '#4a3a2a', '#3a6a7a', '#6a5a2a', '#2a4a2a', '#8a3a3a', '#5a3a6a', '#c8a040'];
    const hatRow = el('div', { cls: 'row card hats' }, [el('span', { cls: 'muted', text: 'Your Aagac (acorn hat) and saddle blanket' })].concat(hats.map(h => el('button', { cls: 'swatch' + (D.hat === h ? ' on' : ''), style: 'background:' + h, type: 'button', 'aria-label': 'Hat colour ' + (hats.indexOf(h) + 1), onclick: () => { SFX.click(); D.hat = h; save(); stable(); } }))));
    const grove = el('div', { cls: 'card' }, [
      el('h3', { text: 'The Grove: pair two Punks' }),
      el('p', { cls: 'muted small', text: 'Two of your Punks spend a season together at the Grove, and a foal grows from what they leave behind. It takes after both, with a little luck, and starts young. Costs ' + PR.PAIR_COST + ' coins and a free place in the stable.' }),
      pairPicker(),
    ]);
    screen('Your Stable', [hatRow, list, grove], menu);
  }
  const sellPrice = p => PR.SELL_BASE + PR.statTotal(p) * 10 + p.wins * 15;
  function pairPicker() {
    if (D.punks.length < 2) return el('p', { cls: 'muted small', text: 'You need two Punks.' });
    if (D.punks.length >= PR.MAX_PUNKS) return el('p', { cls: 'muted small', text: 'Your stable is full (' + PR.MAX_PUNKS + ').' });
    const opt = () => D.punks.map(p => el('option', { value: p.id, text: p.name }));
    const a = el('select', {}, opt()), b = el('select', {}, opt());
    b.selectedIndex = 1;
    return el('div', { cls: 'row' }, [a, el('span', { text: ' and ' }), b, btn('Pair · ' + PR.PAIR_COST, () => {
      if (a.value === b.value) { toast('Pick two different Punks.'); return; }
      if (D.coins < PR.PAIR_COST) { toast('Not enough coins.'); return; }
      const pa = D.punks.find(p => p.id === a.value), pb = D.punks.find(p => p.id === b.value);
      D.coins -= PR.PAIR_COST;
      const foal = PR.pair(PR.rng(Date.now() & 0xffffff), pa, pb);
      D.punks.push(foal); save();
      SFX.finish(); toast(foal.name + ' has sprouted!'); stable();
    }, 'small primary', D.coins < PR.PAIR_COST)]);
  }
  function freshFoals() {
    const r = PR.rng((D.foalSeed || 1) * 7919 + 13);
    D.foals = [0, 1, 2].map(g => PR.newPunk(r, { grade: g }));
  }
  function market() {
    if (!D.foals) { freshFoals(); save(); }
    const full = D.punks.length >= PR.MAX_PUNKS;
    const pens = ['A plain pen', 'A good pen', 'The fine pen'];
    const list = el('div', { cls: 'list' }, D.foals.map((p, i) => p ? el('div', { cls: 'card punk' }, [
      portrait(p, 132),
      el('div', { cls: 'grow' }, [
        el('div', { cls: 'pname', text: p.name }),
        el('div', { cls: 'muted small', text: pens[i] + ' · ' + PR.COATS[p.coat].name + ' · can grow to ' + p.pot }),
        statBars(p),
        btn('Buy · ' + PR.FOAL_PRICE[i], () => {
          if (D.coins < PR.FOAL_PRICE[i]) { toast('Not enough coins.'); return; }
          D.coins -= PR.FOAL_PRICE[i]; D.punks.push(p); D.foals[i] = null; save();
          SFX.coin(); toast(p.name + ' is yours.'); market();
        }, 'primary small', full || D.coins < PR.FOAL_PRICE[i]),
      ]),
    ]) : el('div', { cls: 'card muted', text: 'Sold. New foals come in after your next race.' })));
    screen('Foal Market', [el('p', { cls: 'muted', text: full ? 'Your stable is full: sell a Punk first.' : 'Foals start small. What matters is what they can grow to.' }), list], menu);
  }
  function records() {
    const t = el('div', { cls: 'recs' }, PR.TRACKS.map(tr => {
      const r = D.records[tr.id];
      return el('div', { cls: 'card rec' }, [el('span', { cls: 'art', style: art(tr) }), el('div', { cls: 'grow' }, [el('div', { cls: 'pname', text: tr.name }), el('div', { cls: 'muted small', text: tr.where }), el('div', { cls: 'small', text: 'Par ' + fmt(tr.par) + (r ? ', ridden on ' + r.punk : '') })]), el('div', { cls: 'recT' }, [r ? medal(r.time, tr, 34) : null, el('b', { text: r ? fmt(r.time) : 'No time yet' })])]);
    }));
    screen('Records', [t, el('p', { cls: 'muted small center', text: D.races + ' races run, ' + D.wins + ' won. Bets: ' + D.bets.won + ' won, ' + D.bets.lost + ' lost.' })], menu);
  }

  /* ================= which tracks you have reached ================= */
  function reached() {
    const ok = new Set(PR.CUPS[0].tracks);
    PR.CUPS.forEach(c => { if (!c.needs || (D.cups[c.needs] && D.cups[c.needs].won)) c.tracks.forEach(t => ok.add(t)); });
    return PR.TRACKS.filter(t => ok.has(t.id));
  }
  function pickTrack(kind) {
    const have = reached();
    const list = el('div', { cls: 'tracks' }, PR.TRACKS.map((tr, i) => {
      const open = have.indexOf(tr) >= 0, r = D.records[tr.id], cup = PR.CUPS.find(c => c.tracks.indexOf(tr.id) >= 0);
      return el('button', { cls: 'track' + (open ? '' : ' shut'), type: 'button', disabled: open ? null : 'disabled', onclick: () => { SFX.click(); kind === 'quick' ? quickRace(tr) : timeTrial(tr); } }, [
        el('span', { cls: 'art', style: art(tr) }),
        el('span', { cls: 'tk' }, [
          el('span', { cls: 'pname' }, [open ? null : icon('lock', 20), tr.name]), el('span', { cls: 'muted small', text: tr.where }),
          el('span', { cls: 'small blurb', text: open ? tr.blurb : 'Win the ' + PR.cup(cup.needs).name + ' to race here.' }),
          el('span', { cls: 'tkf small' }, kind === 'trial' ? [el('span', { text: 'Par ' + fmt(tr.par) }), r ? el('b', {}, [medal(r.time, tr, 20), fmt(r.time)]) : el('span', { text: 'No time yet' })] : [el('span', { text: 'The winner gets' }), coins(Math.round(tr.purse / 2))]),
        ]),
      ]);
    }));
    screen(kind === 'quick' ? 'Quick Race' : 'Time Trial', [list], menu);
  }

  /* ================= rivals ================= */
  function rivalsFor(track, level, n, seed) {
    const r = PR.rng(seed);
    const pool = PR.RIVALS.slice();
    const out = [];
    for (let i = 0; i < n; i++) {
      const riv = pool.splice(Math.floor(r() * pool.length), 1)[0];
      out.push({ id: riv.id, name: riv.punk, rider: riv.rider, coat: riv.coat, hat: riv.hat, style: riv.style, ai: true,
        skill: Math.min(1, 0.15 + level * 0.75 + (r() - 0.5) * 0.15), stats: PR.rivalStats(riv, level, r) });
    }
    return out;
  }
  const mine = () => { const p = me(); return { id: 'me', name: p.name, rider: riderName(), coat: p.coat, hat: D.hat, stats: Object.assign({}, p.stats), ai: false }; };

  /* ================= cups ================= */
  function cups() {
    const list = el('div', { cls: 'list' }, PR.CUPS.map(c => {
      const open = !c.needs || (D.cups[c.needs] && D.cups[c.needs].won), rec = D.cups[c.id];
      const running = D.cupRun && D.cupRun.id === c.id;
      return el('div', { cls: 'card cupc' + (open ? '' : ' shut') }, [
        el('div', { cls: 'cupArt' }, c.tracks.map(t => el('span', { cls: 'art', style: art(PR.track(t)) })).concat([rec && rec.won ? icon('cup', 56) : null])),
        el('div', { cls: 'cupB' }, [
          el('div', { cls: 'pname' }, [open ? null : icon('lock', 20), c.name]),
          el('div', { cls: 'muted small', text: c.tracks.map(t => PR.track(t).name).join(', ') }),
          el('div', { cls: 'row small' }, [el('span', { text: 'Entry' }), coins(c.fee), el('span', { text: 'The winner takes' }), coins(c.prize), rec ? el('span', { cls: 'muted', text: 'Your best: ' + place(rec.best) }) : null]),
          open ? el('div', { cls: 'row' }, [
            running ? btn('Carry on (race ' + Math.min(3, D.cupRun.i + 1) + ' of 3)', () => cupNext(), 'primary') : btn('Enter the cup', () => cupStart(c), 'primary', D.coins < c.fee || (D.cupRun && !running)),
            running ? btn('Give it up', async () => { if (await LK.ask({ title: 'Give up this cup?', text: 'The entry is not given back.', yes: 'Give it up', no: 'Keep racing', danger: true })) { D.cupRun = null; save(); cups(); } }, 'small danger') : null,
          ]) : el('div', { cls: 'muted small', text: 'Win the ' + PR.cup(c.needs).name + ' first.' }),
        ]),
      ]);
    }));
    screen('Cup Races', [D.cupRun ? el('p', { cls: 'muted', text: 'You are in the middle of the ' + PR.cup(D.cupRun.id).name + '.' }) : null, list], menu);
  }
  function cupStart(c) {
    if (D.coins < c.fee) return;
    D.coins -= c.fee;
    const seed = Date.now() & 0xfffff;
    const riv = rivalsFor(null, c.rival, 3, seed);
    D.cupRun = { id: c.id, i: 0, seed, rivals: riv, points: { me: 0 }, results: [] };
    riv.forEach(r => { D.cupRun.points[r.id] = 0; });
    save(); cupNext();
  }
  function cupTable(run) {
    const names = { me: me().name + ' (' + riderName() + ')' };
    run.rivals.forEach(r => { names[r.id] = r.name + ' (' + r.rider + ')'; });
    const rows = Object.keys(run.points).sort((a, b) => run.points[b] - run.points[a]);
    return el('table', { cls: 'tbl' }, [el('tr', {}, ['', 'Punk (rider)', 'Points'].concat(run.results.map((_, i) => 'R' + (i + 1))).map(h => el('th', { text: h })))].concat(rows.map((id, i) =>
      el('tr', { cls: id === 'me' ? 'mine' : '' }, [el('td', { text: i + 1 }), el('td', { text: names[id] }), el('td', { text: run.points[id] })].concat(run.results.map(res => el('td', { text: res[id] ? place(res[id]) : '' })))))));
  }
  function cupNext() {
    const run = D.cupRun, c = PR.cup(run.id);
    if (run.i >= 3) return cupEnd();
    const tr = PR.track(c.tracks[run.i]);
    const back = { amt: 0 };
    const entrants = [mine()].concat(run.rivals);
    const odds = PR.odds(entrants.map(e => PR.rating(e.stats, e.ai ? e.skill : 0.6)));
    const betRow = el('div', { cls: 'row' }, [el('span', { text: 'Back yourself to win at ' + odds[0] + ' to 1: ' })].concat([0, 10, 25, 50, 100].map(a => {
      const b = el('button', { cls: 'btn small' + (a === 0 ? ' on' : ''), type: 'button', disabled: a > D.coins ? 'disabled' : null, onclick: () => { back.amt = a; Array.from(betRow.querySelectorAll('.btn')).forEach(x => x.classList.remove('on')); b.classList.add('on'); } }, [a ? String(a) : 'No bet']);
      return b;
    })));
    screen(c.name + ' · race ' + (run.i + 1) + ' of 3', [
      banner(tr, tr.blurb),
      el('div', { cls: 'card' }, [cupTable(run)]),
      el('div', { cls: 'card' }, [betRow]),
      el('div', { cls: 'row center' }, [btn('Ride!', () => {
        if (back.amt) D.coins -= back.amt;
        save();
        startRace({ track: tr, entrants, kind: 'cup', bet: back.amt ? { on: 'me', amt: back.amt, odds: odds[0] } : null, done: res => {
          const pts = {};
          res.order.forEach((u, i) => { run.points[u.id] = (run.points[u.id] || 0) + (PR.POINTS[i] || 0); pts[u.id] = i + 1; });
          run.results.push(pts); run.i++;
        } });
      }, 'primary big', false, 'flag')]),
    ], cups);
  }
  const banner = (tr, text) => el('div', { cls: 'banner' }, [el('span', { cls: 'art', style: art(tr) }), el('div', { cls: 'bt' }, [el('div', { cls: 'pname big2', text: tr.name }), el('div', { cls: 'small', text: tr.where }), text ? el('p', { cls: 'small', text }) : null])]);
  function cupEnd() {
    const run = D.cupRun, c = PR.cup(run.id);
    const rows = Object.keys(run.points).sort((a, b) => run.points[b] - run.points[a]);
    const pos = rows.indexOf('me') + 1;
    const rec = D.cups[c.id] = D.cups[c.id] || { best: 9, won: false };
    rec.best = Math.min(rec.best, pos);
    let line;
    if (pos === 1) {
      const first = !rec.won;
      rec.won = true; D.coins += c.prize;
      line = 'You win the ' + c.name + '! ' + c.prize + ' coins.' + (first ? ' New tracks are open.' : '');
      SFX.finish();
    } else line = 'You finish the cup ' + place(pos) + '.';
    const table = cupTable(run);
    D.cupRun = null; save();
    screen(c.name + ' · final standings', [el('div', { cls: 'card center' }, [icon(pos === 1 ? 'cup' : pos === 2 ? 'silver' : pos === 3 ? 'bronze' : 'sprout', 110, pos === 1 ? 'shine' : ''), el('p', { text: line })]), el('div', { cls: 'card' }, [table]), el('div', { cls: 'row center' }, [btn('Back to the cups', cups, 'primary')])], menu);
  }

  /* ================= quick race and time trial ================= */
  function quickRace(tr) {
    const lvl = 0.12 + PR.TRACKS.indexOf(tr) * 0.11;
    const entrants = [mine()].concat(rivalsFor(tr, lvl, 3, Date.now() & 0xfffff));
    startRace({ track: tr, entrants, kind: 'quick' });
  }
  function timeTrial(tr) {
    const rec = D.records[tr.id];
    startRace({ track: tr, entrants: [mine()], kind: 'trial', ghost: rec && rec.ghost });
  }

  /* ================= watch and bet ================= */
  function watchBet() {
    const have = reached();
    const tr = have[Math.floor(Math.random() * have.length)];
    const lvl = 0.3 + Math.random() * 0.6;
    const entrants = rivalsFor(tr, lvl, 4, Date.now() & 0xfffff);
    const odds = PR.odds(entrants.map(e => PR.rating(e.stats, e.skill)));
    const pick = { i: -1, amt: 25 };
    const runners = el('div', { cls: 'list' });
    const draw = () => {
      runners.innerHTML = '';
      entrants.forEach((e, i) => runners.appendChild(el('button', { cls: 'card punk betrow' + (pick.i === i ? ' active' : ''), type: 'button', onclick: () => { SFX.click(); pick.i = i; draw(); const b = runners.children[i]; b.focus({ preventScroll: true }); b.setAttribute('data-pad', 'first'); } }, [
        portrait({ coat: e.coat }, 84, e.hat, e.id),
        el('div', { cls: 'grow' }, [el('div', { cls: 'pname', text: e.name }), el('div', { cls: 'muted small', text: 'ridden by ' + e.rider + ' · rides ' + e.style }), statBars(e)]),
        el('div', { cls: 'odds', text: odds[i] + ' : 1' }),
      ])));
    };
    draw();
    const amts = el('div', { cls: 'row' }, [el('span', { text: 'Stake: ' })].concat([10, 25, 50, 100, 250].map(a => {
      const b = el('button', { cls: 'btn small' + (a === pick.amt ? ' on' : ''), type: 'button', disabled: a > D.coins ? 'disabled' : null, onclick: () => { pick.amt = a; Array.from(amts.querySelectorAll('.btn')).forEach(x => x.classList.remove('on')); b.classList.add('on'); } }, [String(a)]);
      return b;
    })));
    screen('Watch & Bet', [
      banner(tr, 'The odds are the bookmaker’s, and the bookmaker keeps a little.'),
      runners, amts,
      el('div', { cls: 'row center' }, [
        btn('Place the bet and watch', () => {
          if (pick.i < 0) { toast('Pick a runner first.'); return; }
          if (D.coins < pick.amt) { toast('Not enough coins.'); return; }
          D.coins -= pick.amt; save();
          startRace({ track: tr, entrants, kind: 'watch', bet: { on: entrants[pick.i].id, amt: pick.amt, odds: odds[pick.i] } });
        }, 'primary big'),
        btn('Another race', watchBet),
      ]),
    ], menu);
  }

  /* ================= racing friends online ================= */
  const NET = PR.net;
  let ROOM = null;
  const TAB = Math.random().toString(36).slice(2, 6);     // two tabs are two riders
  function myKey() { if (!D.netKey) { D.netKey = 'k' + Math.random().toString(36).slice(2, 10); save(); } return D.netKey + TAB; }
  function netName() { return (SAVE.who && SAVE.who.name) || D.netName || 'Guest ' + myKey().slice(1, 5).toUpperCase(); }
  function meForNet() { const p = me(); return { key: myKey(), name: netName(), coat: p.coat, hat: D.hat, stats: Object.assign({}, p.stats) }; }
  function onlineMenu(note) {
    if (ROOM) { ROOM.leave(); ROOM = null; }
    const nameBox = el('input', { cls: 'txt', value: netName(), maxlength: '18', 'aria-label': 'Your name' });
    const codeBox = el('input', { cls: 'txt code', placeholder: 'CODE', maxlength: '5', 'aria-label': 'Room code', autocapitalize: 'characters' });
    const status = el('p', { cls: 'muted small', text: note || '' });
    const go = async (host) => {
      if (!SAVE.who) { const n = nameBox.value.trim().slice(0, 18); if (n.length < 2) { toast('Pick a name (2 letters or more).'); return; } D.netName = n; save(); }
      const code = host ? NET.code() : NET.cleanCode(codeBox.value);
      if (!host && code.length !== 5) { toast('A room code is 5 letters.'); return; }
      status.textContent = host ? 'Opening a room…' : 'Looking for room ' + code + '…';
      const room = new NET.Room(meForNet(), {
        onLobby: r => { if (ROOM === r && !R) lobby(); },
        onStart: spec => onlineStart(spec),
        onState: list => { if (R && R.kind === 'online') NET.unpack(R.race, list, myKey()); },
        onClosed: why => { if (ROOM === room) { const inRace = !!R; ROOM.leave(); ROOM = null; if (!inRace) onlineMenu(why); else toast(why); } },
      });
      try {
        ROOM = room;
        await room.open(code, host);
        if (host) room.setTrack(reached()[0].id);
        lobby();
      } catch (e) { ROOM = null; status.textContent = e.message; }
    };
    const who = SAVE.who
      ? el('p', { cls: 'muted small', text: 'Racing as ' + netName() + '. Your online races and wins are kept on your account.' })
      : el('div', {}, [el('label', { cls: 'small muted', text: 'Your name in the race' }), nameBox,
        el('p', { cls: 'muted small', html: 'You can race online as a guest. <a href="#" id="netSignin">Sign in</a> if you want your stats kept on your account.' })]);
    screen('Race Friends Online', [
      el('div', { cls: 'card' }, [who]),
      el('div', { cls: 'card' }, [el('h3', { text: 'Host a race' }), el('p', { cls: 'muted small', text: 'You pick the track. You get a code to give your friends; up to 4 riders, and rivals fill any empty seats.' }), btn('Host a room', () => go(true), 'primary')]),
      el('div', { cls: 'card' }, [el('h3', { text: 'Join a friend' }), el('div', { cls: 'row' }, [codeBox, btn('Join', () => go(false), 'primary')])]),
      status,
    ], menu);
    const si = $('netSignin'); if (si) si.addEventListener('click', e => { e.preventDefault(); save(); F.toSignIn(); });
    codeBox.addEventListener('keydown', e => { if (e.key === 'Enter') go(false); });
  }
  function lobby() {
    const r = ROOM; if (!r) return;
    const players = r.players();
    const list = el('div', { cls: 'list' }, players.map(p => el('div', { cls: 'card punk' + (p.key === myKey() ? ' active' : '') }, [
      portrait({ coat: p.coat || 'orange' }, 76, p.hat),
      el('div', { cls: 'grow' }, [el('div', { cls: 'pname', text: p.name + (p.key === r.hostKey ? ' · host' : '') + (p.key === myKey() ? ' (you)' : '') }), p.stats ? statBars(p) : null]),
    ])));
    const empty = NET.MAX - players.length;
    const tr = r.track ? PR.track(r.track) : null;
    const hostBits = r.host ? el('div', { cls: 'card' }, [
      el('h3', { text: 'The race' }),
      el('div', { cls: 'row' }, [el('select', { onchange: e => r.setTrack(e.target.value) }, reached().map(t => el('option', { value: t.id, text: t.name, selected: t.id === r.track ? 'selected' : null })))]),
      el('label', { cls: 'row small' }, [el('input', { type: 'checkbox', checked: r.fill ? 'checked' : null, onchange: e => r.setFill(e.target.checked) }), ' Fill the empty seats with rivals']),
      el('div', { cls: 'row' }, [btn(players.length > 1 ? 'Start the race' : 'Start (you can race the rivals while you wait)', () => {
        const spec = r.start(rivalsFor(null, 0.2 + PR.TRACKS.indexOf(PR.track(r.track)) * 0.1, 3, Date.now() & 0xfffff).map((x, i) => Object.assign(x, { id: 'ai' + i })));
        if (spec) onlineStart(spec);
      }, 'primary big')]),
    ]) : el('div', { cls: 'card' }, [el('p', { text: tr ? 'The host has picked ' + tr.name + '. Waiting for them to start…' : 'Waiting for the host…' })]);
    screen('Room ' + r.code, [
      el('div', { cls: 'card center' }, [el('div', { cls: 'muted small', text: 'Give your friends this code' }), el('div', { cls: 'roomcode', text: r.code }),
        el('div', { cls: 'muted small', text: NET.local ? 'Test mode: this room only reaches other tabs in this browser.' : (players.length + ' of ' + NET.MAX + ' riders' + (empty && r.fill ? ' · rivals will fill ' + empty + (empty > 1 ? ' seats' : ' seat') : '')) })]),
      list, hostBits,
    ], () => { if (ROOM) ROOM.leave(); ROOM = null; onlineMenu(); });
  }
  function onlineStart(spec) {
    const r = ROOM; if (!r) return;
    const k = myKey();
    const entrants = spec.entrants.map(e => {
      if (e.id === k) { const m = mine(); return Object.assign(m, { name: e.name, rider: e.rider }); }
      return Object.assign({}, e, { ai: !!(r.host && !e.human), _remote: !(r.host && !e.human) });
    });
    const tr = PR.track(spec.track);
    /* everyone's countdown lines up: the host sent the start a little ahead, and the course is painted meanwhile */
    startRace({ track: tr, entrants, kind: 'online', moodSeed: spec.mood, room: r, startAt: performance.now() + Math.max(0, spec.delay - 3000 - (r.host ? 0 : 60)) });
  }

  /* ================= the race screen ================= */
  let R = null;              // the race being run, with its extras
  const input = { hold: false, jump: false, boost: false, trick: false };
  const keys = {};
  const want = { boost: 0, trick: 0 };       // a press just before it can count is kept for a moment

  function startRace(o) {
    ui.classList.add('hidden'); hero = null; LK.show.stop();
    document.body.classList.add('racing');
    $('hud').classList.remove('hidden');
    $('touch').classList.toggle('hidden', !touchy || o.kind === 'watch');
    const race = PR.makeRace(o.track, o.entrants, { seed: o.moodSeed != null ? o.moodSeed : (Date.now() ^ (o.track.seed * 7919)) & 0xffffff });
    race.runners.forEach((u, i) => { if (o.entrants[i]._remote) { u.remote = true; u.ai = false; } });
    A.indexCourse(race.course);
    A.parts.length = 0;
    const focus = race.runners.find(u => u.id === 'me') || race.runners[0];
    A.resetCamera(focus);
    R = Object.assign({ race, focus, lastCount: 4, endAt: 0, speed: o.kind === 'watch' ? 1.4 : 1, paused: false, sentAt: 0, loading: 2, chain: 0, leadT: 0 }, o);
    input.hold = input.jump = input.boost = input.trick = false; want.boost = want.trick = 0; keys.vine = false; pointerVine = false;
    $('skip').classList.toggle('hidden', o.kind !== 'watch');
    const md = race.course.mood;
    const when = ({ dawn: 'Dawn', day: 'Midday', dusk: 'Dusk', night: 'Night' })[md.time] + (md.weather === 'rain' ? ', rain' : md.weather === 'wind' ? (md.wind > 0 ? ', a tailwind' : ', a headwind') : '');
    $('hudTrack').textContent = o.track.name + ' · ' + when.toLowerCase();
    const ld = $('load'); ld.innerHTML = ''; ld.classList.remove('hidden', 'out'); ld.appendChild(el('span', { cls: 'art', style: art(o.track) })); ld.appendChild(el('div', { cls: 'lt' }, [el('div', { cls: 'pname big3', text: o.track.name }), el('div', { text: o.track.where }), el('div', { cls: 'muted', text: when })]));
    const prog = $('prog'); Array.from(prog.querySelectorAll('.dot')).forEach(x => x.remove());
    race.runners.forEach(u => { const d = el('span', { cls: 'dot' + (u.id === 'me' ? ' mine' : ''), style: '--c:' + PR.COATS[u.coat].rind + ';--r:' + PR.COATS[u.coat].rib }); prog.appendChild(d); });
    $('hudMsg').textContent = ''; hudWas = {};
    resize();
  }
  /* the winners, up on their steps */
  function podium(order) {
    const box = el('div', { cls: 'podium' }), steps = [1, 0, 2];
    steps.forEach(i => { const u = order[i]; if (!u) return; box.appendChild(el('div', { cls: 'step s' + (i + 1) + (u.id === 'me' ? ' mine' : '') }, [portrait({ coat: u.coat }, i ? 104 : 132, u.hat, u.id), el('div', { cls: 'block' }, [icon(['gold', 'silver', 'bronze'][i], i ? 32 : 42), el('b', { text: u.name }), el('span', { cls: 'small', text: u.rider }), el('span', { cls: 'small', text: fmt(u.time) })])])); });
    return box;
  }
  function endRace() {
    const race = R.race, o = R;
    const meU = race.runners.find(u => u.id === 'me');
    leaveRace();
    const lines = [];
    let purse = 0, big = '', mark = null;
    if (o.kind !== 'watch' && meU) {
      const p = me();
      p.races++; D.races++;
      if (o.kind === 'online') {
        D.online = D.online || { races: 0, wins: 0, podiums: 0 };
        D.online.races++; if (meU.place === 1) D.online.wins++; if (meU.place <= 3) D.online.podiums++;
      }
      if (o.kind !== 'trial') {
        const share = [1, 0.5, 0.25, 0.1][meU.place - 1] || 0;
        purse = Math.round(o.track.purse * (o.kind === 'quick' || o.kind === 'online' ? 0.5 : 1) * share);
        if (meU.place === 1) { p.wins++; D.wins++; }
        D.coins += purse;
        big = meU.place === 1 ? 'You won!' : 'You came ' + place(meU.place);
        lines.push('Your time was ' + fmt(meU.time) + (purse ? ', and you take ' + purse + ' coins.' : '.'));
      } else { big = fmt(meU.time); mark = medal(meU.time, o.track, 72); lines.push('Par is ' + fmt(o.track.par) + '.'); }
      /* a record keeps its ghost */
      const rec = D.records[o.track.id];
      if (!rec || meU.time < rec.time) {
        D.records[o.track.id] = { time: Math.round(meU.time * 100) / 100, punk: p.name, at: Date.now(), ghost: race.record.slice(0, 12000) };
        lines.push(rec ? 'A new record for ' + o.track.name + '! It was ' + fmt(rec.time) + '.' : 'Your first time on ' + o.track.name + ' is on the board.');
      }
    } else big = race.order[0] ? race.order[0].name + ' wins!' : 'The race is run';
    if (o.bet) {
      const win = race.order[0] && race.order[0].id === o.bet.on;
      if (win) { const pay = Math.round(o.bet.amt * o.bet.odds); D.coins += pay; D.bets.won++; lines.push('Your bet came in! ' + pay + ' coins.'); SFX.coin(); }
      else { D.bets.lost++; lines.push('Your bet is lost (' + o.bet.amt + ' coins).'); }
    }
    if (o.done) o.done(race);
    /* new foals after every race */
    D.foalSeed = (D.foalSeed || 1) + 1; D.foals = null;
    save();
    const facts = o.kind !== 'watch' && meU ? el('div', { cls: 'facts' }, [['Clean releases', meU.clean], ['Swings', meU.swings], ['Flips', meU.flips + (meU.bestCombo > 1 ? ' (best run ' + meU.bestCombo + ')' : '')], ['Falls', meU.falls], ['Snapped branches', meU.snaps], ['Top speed', Math.round(meU.best / 40 * 3.6) + ' km/h']].map(f => el('div', {}, [el('b', { text: f[1] }), el('span', { text: f[0] })]))) : null;
    const rest = race.order.slice(3), table = rest.length ? el('table', { cls: 'tbl' }, rest.map(u => el('tr', { cls: u.id === 'me' ? 'mine' : '' }, [el('td', { text: place(u.place) }), el('td', { text: u.name }), el('td', { text: u.rider }), el('td', { text: fmt(u.time) })]))) : null;
    const body = extra => [banner(o.track, null), el('div', { cls: 'card center res' }, [mark, el('div', { cls: 'bigWord', text: big }), ...lines.map(l => el('p', { text: l }))]), race.order.length > 1 ? podium(race.order) : null, table ? el('div', { cls: 'card' }, [table]) : null, facts, extra];
    if (o.kind === 'online' && o.room === ROOM && ROOM) {
      const r = ROOM;
      lines.push('Online: ' + D.online.races + ' races, ' + D.online.wins + ' wins' + (SAVE.who ? ' (kept on your account).' : ' (kept in this browser; sign in to keep them on your account).'));
      const back = r.host ? btn('Back to the room', () => { r.backToLobby(); lobby(); }, 'primary') : btn('Back to the room', () => { r.state = 'lobby'; lobby(); }, 'primary');
      screen('Results', body(el('div', { cls: 'row center' }, [back, btn('Leave the room', () => { r.leave(); ROOM = null; menu(); })])), () => { r.leave(); ROOM = null; menu(); });
      return;
    }
    const again = o.kind === 'cup' ? btn(D.cupRun && D.cupRun.i >= 3 ? 'The final standings' : 'Next race', cupNext, 'primary big') :
      o.kind === 'quick' ? btn('Race again', () => quickRace(o.track), 'primary big') :
      o.kind === 'trial' ? btn('Try again', () => timeTrial(o.track), 'primary big') : btn('Another race', watchBet, 'primary big');
    screen('Results', body(el('div', { cls: 'row center' }, [again, o.kind === 'quick' || o.kind === 'trial' ? btn('Another track', () => pickTrack(o.kind)) : null, btn('Menu', menu)])), menu);
  }
  function leaveRace() {
    R = null; LK.wind(0, false); document.body.classList.remove('racing');
    ['hud', 'touch', 'pausebox', 'load'].forEach(i => $(i).classList.add('hidden'));
    Array.from(document.querySelectorAll('.pop')).forEach(x => x.remove());
  }

  /* the controls */
  const touchy = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isVineKey = k => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';
  const isBoostKey = k => k === 'Shift' || k === 'x' || k === 'X' || k === 'ArrowRight';
  const isTrickKey = k => k === 'ArrowDown' || k === 's' || k === 'S' || k === 'c' || k === 'C';
  const visible = id => !$(id).classList.contains('hidden');
  const menuRoot = () => $('ask') || (visible('pausebox') ? $('pausebox') : !R && visible('ui') ? ui : null);
  const goBack = () => { const a = $('ask'); if (a) { $('askNo').click(); return; } if (visible('pausebox')) { setPause(false); return; } if (!R && BACK) { SFX.click(); BACK(); } };
  /* the arrow keys walk about the menus */
  function step(dx, dy) {
    const root = menuRoot(); if (!root) return; const list = Array.from(root.querySelectorAll(FOCUS)).filter(e => !e.disabled && e.getClientRects().length), at = document.activeElement;
    if (list.indexOf(at) < 0) { const f = list.find(e => e.getAttribute('data-pad') === 'first') || list.find(e => e.classList.contains('primary')) || list[0]; if (f) f.focus(); return; }
    const a = at.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
    list.forEach(e => { if (e === at) return; const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, along = dx ? (bx - ax) * dx : (by - ay) * dy; if (along <= 2) return; const over = dx ? b.bottom > a.top && b.top < a.bottom : b.right > a.left && b.left < a.right, s = along + (over ? 0 : (dx ? Math.abs(by - ay) : Math.abs(bx - ax)) * 2.5); if (s < bs) { bs = s; best = e; } });
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); }
  }
  window.addEventListener('keydown', e => {
    if (menuRoot()) {
      const inp = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName) && document.activeElement.type !== 'checkbox';
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (d && !(inp && (d[0] || document.activeElement.tagName === 'SELECT'))) { e.preventDefault(); step(d[0], d[1]); return; }
      if (e.key === 'Escape' || (e.key === 'p' || e.key === 'P') && R) { e.preventDefault(); goBack(); }
      return;
    }
    if (!R) return;
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { togglePause(); return; }
    if (isVineKey(e.key)) { keys.vine = true; e.preventDefault(); }
    if (isBoostKey(e.key)) { if (!e.repeat) want.boost = performance.now() + 160; e.preventDefault(); }
    if (isTrickKey(e.key)) { if (!e.repeat) want.trick = performance.now() + 190; e.preventDefault(); }
  });
  window.addEventListener('keyup', e => { if (isVineKey(e.key)) keys.vine = false; });
  let pointerVine = false;
  cv.addEventListener('pointerdown', e => { if (!R) return; pointerVine = true; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  const up = () => { pointerVine = false; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  $('boostBtn').addEventListener('pointerdown', e => { want.boost = performance.now() + 160; e.preventDefault(); e.stopPropagation(); });
  $('trickBtn').addEventListener('pointerdown', e => { want.trick = performance.now() + 190; e.preventDefault(); e.stopPropagation(); });
  $('pause').addEventListener('click', () => { $('pause').blur(); togglePause(); });
  $('skip').addEventListener('click', () => { $('skip').blur(); if (R && !R.loading) { PR.settle(R.race); } });
  window.addEventListener('blur', () => { keys.vine = false; pointerVine = false; if (R && R.kind !== 'watch' && R.kind !== 'online' && R.race.t > 0 && !R.race.done) setPause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) LK.wind(0, false); });
  function setPause(v) { if (!R || R.loading) return; R.paused = v && R.kind !== 'online'; $('pausebox').classList.toggle('hidden', !v); keys.vine = false; if (v) { LK.wind(0, false); $('resume').focus({ preventScroll: true }); } else if (document.activeElement) document.activeElement.blur(); }
  function togglePause() { setPause(!visible('pausebox')); }
  $('resume').addEventListener('click', () => { SFX.click(); setPause(false); });
  $('quit').addEventListener('click', () => { if (!R) return; const o = R; leaveRace(); if (o.bet) { D.bets.lost++; save(); } if (o.kind === 'online') { if (ROOM) ROOM.leave(); ROOM = null; menu(); } else if (o.kind === 'cup') cupNext(); else menu(); });
  if (window.FlakePad) FlakePad.init({
    keys: { cross: 'Space', r1: 'Space', square: 'ArrowDown', circle: 'ArrowDown', triangle: 'ShiftLeft', r2: 'ShiftLeft', l2: 'ShiftLeft', options: 'Escape' },
    menuKeys: { options: 'Escape' }, menu: menuRoot, back: goBack, hint: 'hold ✕ to swing, □ flips, R2 boosts',
  });
  const buzz = (ms, k) => { if (window.FlakePad && document.body.classList.contains('fpad-on')) FlakePad.rumble(ms, k); };

  /* the race behind the menus */
  function newShow() {
    if (R || !D) return; const have = reached(), tr = have[Math.floor(Math.random() * have.length)], t = ['dawn', 'day', 'dusk', 'day'][Math.floor(Math.random() * 4)], p = me();
    const riders = [{ id: 'me', look: 'me', name: p.name, rider: '', coat: p.coat, hat: D.hat, stats: { speed: 5, grip: 6, spring: 5, nerve: 5 }, ai: true, skill: 0.95, style: 'clean' }].concat(rivalsFor(tr, 0.6, 3, Date.now() & 0xfffff));
    LK.show.start(tr, riders, { time: t, weather: 'clear', wind: 0 });
  }

  /* what is heard, seen and felt when something happens to the one you follow */
  function felt(ev, race) {
    const mineR = R.kind !== 'watch';
    switch (ev.t) {
      case 'vine': SFX.vine(); buzz(30, 0.15); break;
      case 'clean': R.chain++; SFX.clean(R.chain); buzz(60, 0.35); if (mineR) pop(R.chain > 1 ? 'Clean ×' + R.chain : 'Clean!', '#fff0a8', true); break;
      case 'boost': SFX.boost(); buzz(260, 0.8); if (mineR) pop('Boost!', '#ffd070', true); break;
      case 'fruit': SFX.fruit(); buzz(50, 0.3); break;
      case 'splash': SFX.splash(); R.chain = 0; buzz(160, 0.5); break;
      case 'fall': SFX.fall(); R.chain = 0; buzz(300, 0.7); break;
      case 'land': SFX.land(1); buzz(40, 0.25); break;
      case 'thud': SFX.thud(); R.chain = 0; buzz(180, 0.8); break;
      case 'jump': SFX.jump(); break;
      case 'flipstart': SFX.flip(); break;
      case 'finish': SFX.finish(); buzz(400, 0.6); break;
      case 'trick': SFX.trick(ev.combo); buzz(70, 0.4); if (mineR) pop(ev.combo > 1 ? 'Flip ×' + ev.combo : 'Flip!', '#a8f0ff'); break;
      case 'botch': SFX.thud(); R.chain = 0; buzz(240, 0.9); if (mineR) pop('Tumbled!', '#ff9a8a'); break;
      case 'snap': SFX.snap(); buzz(90, 0.7); if (mineR) pop('Snap!', '#ffc890'); break;
      case 'bump': SFX.bump(); buzz(60, 0.5); break;
    }
  }

  /* the loop */
  let last = performance.now();
  const perf = [];
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!R) {
      if (!D || document.hidden) return;
      if (hero && ui.contains(hero.c) && !still && (hero.n = (hero.n || 0) + 1) % 2) A.portrait(hero.c, hero.p, hero.hat, now / 1000);
      if (!A.lowFx || !LK.show.on || LK.show.race.t < 0) { if (!LK.show.on) newShow(); else if (LK.show.frame(ctx, W, H, DPR, dt, now / 1000, still)) newShow(); }
      return;
    }
    const race = R.race;
    if (R.loading) {                        // the card is up: paint the course, then begin
      if (R.loading === 2) { R.loading = 1; return; }
      if (!R.ready) { A.prepare(race, W, H); R.ready = true; last = performance.now(); return; }
      if (R.startAt && now < R.startAt) return;
      if (R.startAt) race.t = Math.min(-0.01, -3 + (now - R.startAt) / 1000);     // online: a slow start still counts down with the others
      R.loading = 0; perf.length = 0; $('load').classList.add('out'); setTimeout(() => { if (!R || !R.loading) $('load').classList.add('hidden'); }, 450);
    }
    /* a slow device gets the lighter picture (no sunbeams, haze or leaves close to the eye) */
    perf.push(dt); if (perf.length > 90) perf.shift();
    if (perf.length === 90 && !A.lowFx) { const avg = perf.reduce((a, b) => a + b, 0) / 90; if (avg > 0.026) { A.lowFx = true; } }
    if (!R.paused) {
      input.hold = !!(keys.vine || pointerVine);
      const mineU = race.runners.find(u => u.id === 'me');
      if (want.trick > now && mineU && mineU.mode === 'air' && mineU.flipT <= 0) { input.trick = true; want.trick = 0; }
      if (want.boost > now && mineU && mineU.boost >= 0.999) { input.boost = true; want.boost = 0; }
      PR.tick(race, dt * R.speed, input);
      if (R.kind === 'online') {
        NET.smooth(race, dt);
        if (now - R.sentAt > NET.SEND_MS && R.room) { R.sentAt = now; R.room.send({ t: 'st', s: NET.pack(race, myKey(), R.room.host) }); }
        /* home: wait for friends a while, then everyone is timed */
        const meO = race.runners.find(u => u.id === 'me');
        const humansLeft = race.runners.filter(u => u.remote && !u.finished && (!u.lastNet || now - u.lastNet < 6000)).length;
        if (meO && meO.finished && !race.done && (humansLeft === 0 || race.t > meO.time + 20)) PR.settle(race);
      }
      /* in a watched race, follow whoever leads (once they have led for a moment) */
      if (R.kind === 'watch') { const l = PR.standings(race)[0]; if (l !== R.focus) { R.leadT += dt; if (R.leadT > 0.7 || R.focus.finished) { R.focus = l; R.leadT = 0; } } else R.leadT = 0; }
      race.runners.forEach(u => {
        if (!u.events.length) return;
        u.events.forEach(ev => { A.event(ev, A.THEMES[race.track.theme], u, u === R.focus); if (u === R.focus) felt(ev, race); });
        u.events.length = 0;
      });
      A.stepParts(dt);
      LK.wind(R.focus.finished ? 0 : Math.hypot(R.focus.vx, R.focus.vy), race.course.mood.weather === 'rain');
      const c = Math.ceil(-race.t);
      if (race.t < 0 && c !== R.lastCount && c > 0) { R.lastCount = c; SFX.count(); }
      if (race.t >= 0 && R.lastCount > 0) { R.lastCount = 0; SFX.go(); buzz(120, 0.4); }
      /* once you are home, the others get a few seconds, then everyone is timed */
      const meU = race.runners.find(u => u.id === 'me');
      if (meU && meU.finished && !race.done && race.t > meU.time + 4 && R.kind !== 'online') PR.settle(race);
      if (race.done && !R.endAt) R.endAt = now + 1600;
      if (R.endAt && now > R.endAt) { endRace(); return; }
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    A.draw(ctx, W, H, race, R.focus, now / 1000, { aim: R.kind !== 'watch', ghost: R.kind === 'trial' ? R.ghost : null, paused: R.paused });
    hud(race, now / 1000);
  }
  /* little words that pop up over the race */
  function pop(text, col, small) {
    if (!R || R.kind === 'watch') return;
    Array.from(document.querySelectorAll('.pop' + (small ? '.small' : ':not(.small)'))).forEach(x => x.remove());
    const p = el('div', { cls: 'pop' + (small ? ' small' : ''), text });
    p.style.color = col; $('hud').appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
  let hudWas = {};
  const put = (id, v) => { if (hudWas[id] !== v) { hudWas[id] = v; $(id).textContent = v; return true; } return false; };
  function hud(race, now) {
    const st = PR.standings(race), f = R.focus;
    const pos = f.finished && f.place ? f.place : st.indexOf(f) + 1, many = race.runners.length > 1;
    if (put('hudPlace', many ? String(pos) : '') && many && race.t > 0.5) { const h = $('placeBox'); h.classList.remove('bump'); void h.offsetWidth; h.classList.add('bump'); }
    put('hudOrd', many ? place(pos).replace(/^\d+/, '') : ''); put('hudOf', many ? 'of ' + race.runners.length : 'Time trial'); $('placeBox').dataset.p = many ? pos : 0;
    put('hudTime', Math.max(0, f.finished ? f.time : race.t).toFixed(1)); put('hudSpeed', String(Math.round(Math.hypot(f.vx, f.vy) / 40 * 3.6)));
    const full = f.boost >= 0.999, b = Math.round(f.boost * 100);
    if (hudWas.b !== b) { hudWas.b = b; $('boostFill').style.width = b + '%'; }
    if (hudWas.full !== full) { if (full && hudWas.full != null && R.kind !== 'watch') SFX.ready(); hudWas.full = full; $('boostBox').classList.toggle('full', full); $('boostBtn').classList.toggle('ready', full); }
    /* the progress line */
    const dots = $('prog').querySelectorAll('.dot'); race.runners.forEach((u, i) => { dots[i].style.left = (Math.min(1, u.x / race.course.finish) * 100).toFixed(2) + '%'; });
    let msg = '';
    if (race.t < 0) msg = String(Math.ceil(-race.t));
    else if (race.t < 0.8) msg = 'GO!';
    else if (f.climb > 0) msg = 'Climbing out…';
    else if (f.finished) msg = many ? place(f.place || pos) + '!' : 'Home!';
    const m = $('hudMsg'); if (hudWas.msg !== msg) { hudWas.msg = msg; m.textContent = msg; m.classList.toggle('hidden', !msg); m.classList.toggle('long', msg.length > 5); m.classList.remove('beat'); void m.offsetWidth; m.classList.add('beat'); }
    const tip = $('hudTip');
    $('draft').classList.toggle('hidden', !f.draft || R.kind === 'watch');
    const show = R.kind !== 'watch' && race.t >= -3 && race.t < 7 && D.races < 4; tip.classList.toggle('hidden', !show);
    if (show && !hudWas.tip) { hudWas.tip = 1; tip.innerHTML = touchy ? 'Hold anywhere to catch a branch, let go to fly.' : 'Hold <kbd class="kb-hint">Space</kbd><kbd class="ps-hint">✕</kbd> to catch a branch, let go to fly. <kbd class="kb-hint">↓</kbd><kbd class="ps-hint">□</kbd> flips in the air.'; }
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    const w = Math.round(W * DPR), h = Math.round(H * DPR); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  window.addEventListener('resize', () => { resize(); if (LK.show.on) A.resetCamera(LK.show.race.runners[0]); });

  /* ================= boot ================= */
  [['pause', 'pause', 24], ['trickBtn', 'flip', 40], ['boostBtn', 'bolt', 50], ['boostIc', 'bolt', 26]].forEach(([i, n, s]) => { $(i).innerHTML = ''; $(i).appendChild(icon(n, s)); });
  resize();
  ui.appendChild(el('div', { cls: 'saddling' }, [icon('punk', 84, 'bob'), el('p', { text: 'Saddling up…' })]));
  SAVE.ready.then(d => {
    D = d;
    requestAnimationFrame(frame);
    if (SAVE.banned) { screen('Punk Races', [el('div', { cls: 'card', text: SAVE.banned })]); return; }
    if (!D.punks || !D.punks.length) { const b = blank(); D.punks = b.punks; D.active = b.active; }
    menu();
  });
  window.PR_GAME = { get D() { return D; }, get R() { return R; }, get ROOM() { return ROOM; }, menu, startRace, quickRace, timeTrial, onlineMenu, screens: { stable, market, records, cups, watchBet, help, pickTrack } };
})();

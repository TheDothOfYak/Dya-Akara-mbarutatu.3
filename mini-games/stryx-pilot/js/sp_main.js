// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   STRYX PILOT — js/sp_main.js
   The game around a flight: the port you are at (its job board,
   your hold, the shipwright, the bark-mender, ships for hire, the
   shared sky, the chart), the sky map and its route planner, the
   flight screen (the loop, the controls, the clock, the HUD and the
   pilot's log), raids, delivering, wrecks and tows, Mba'Karn,
   records and saving.

   Time is the sky clock (SP.skyNow): it runs for every pilot at
   once, in port as well as in flight, so a job's deadline is a real
   moment on the clock in the corner.
   ============================================================ */
(function () {
  'use strict';
  const SP = window.SP, A = SP.art, F = window.FLAKE, NET = SP.net;
  const $ = id => document.getElementById(id);
  const ui = $('ui'), cv = $('sky'), ctx = cv.getContext('2d');
  const mini = $('mini'), mctx = mini.getContext('2d');
  const mapcv = $('mapcv'), mapctx = mapcv.getContext('2d');
  let W = 0, H = 0, DPR = 1;

  /* ================= the save ================= */
  function blank() {
    return { v: 3, coins: 100, at: 'rakar', parts: { seed: 1, sails: 1, hull: 1, vines: 1, hold: 1, cannon: 1 }, hull: null,
      hold: [], deliveries: 0, earned: 0, flights: 0, wrecks: 0, records: {}, board: null, seenHelp: false, mcfly: 0,
      route: [], fleet: [], sky: { mode: 'open', code: '' }, secrets: {}, raids: { done: 0, suffered: 0, cut: 0 }, netName: '',
      crew: [{ type: 'deckhand', n: 10 }, { type: 'slinger', n: 4 }], ships: [], rep: 0, wanted: [], bounties: null, hall: null,
      battles: { won: 0, lost: 0, fled: 0, captured: 0, bounties: 0 } };
  }
  const SAVE = window.FLAKE_MINI.open('sp', blank);
  let D = null;
  const save = () => SAVE.save();
  const rank = () => SP.rankOf(D.deliveries);
  const S = () => SP.ship(D.parts);
  const hullNow = () => D.hull == null ? S().hullMax : Math.min(D.hull, S().hullMax);
  const now = () => SP.skyNow();
  const today = () => SP.skyDay(now());
  const TAB = Math.random().toString(36).slice(2, 6);
  const myKey = () => { if (!D.netKey) { D.netKey = 'k' + Math.random().toString(36).slice(2, 10); save(); } return D.netKey + TAB; };
  /* reputation: what the ports think of you, and what it does to prices and pay */
  const repT = () => SP.repOf(D.rep);
  const price = n => Math.max(1, Math.round(n * repT().price));
  const addRep = (n, why) => { const before = repT().name; D.rep += n; if (repT().name !== before) toast('The ports now think of you as: ' + repT().name + (why ? ' (' + why + ')' : '') + '.'); };
  /* captains of your ships level up with what they do */
  const lvlOf = xp => Math.min(10, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 3)));
  const giveXp = (sh, n) => { const was = sh.lvl || 1; sh.xp = (sh.xp || 0) + n; sh.lvl = lvlOf(sh.xp); if (sh.lvl > was) toast(sh.captain + ' of ' + theShip(sh.name) + ' is now level ' + sh.lvl + '.'); };
  /* your crew: up to SP.CREW_MAX stacks */
  function addCrew(type, n) {
    const st = D.crew.find(c => c.type === type);
    if (st) { st.n += n; return true; }
    if (D.crew.length >= SP.CREW_MAX) return false;
    D.crew.push({ type, n }); return true;
  }
  const crewText = list => (list || []).filter(c => c.n > 0).map(c => c.n + ' ' + SP.UNITS[c.type].short).join(', ') || 'nobody';
  /* everything that runs a route for you: hired crews, and captured ships you set on a route */
  const routeShips = () => D.fleet.concat(D.ships.filter(sh => sh.role === 'route' && sh.trip));
  const myName = () => (SAVE.who && SAVE.who.name) || D.netName || 'Pilot ' + myKey().slice(1, 5).toUpperCase();

  /* ================= sounds (js/sp_sound.js) and a buzz in the hands ================= */
  const Z = SP.sound, SFX = {};
  ['hit', 'boost', 'lash', 'pop', 'cannon', 'thud', 'mcfly', 'dock', 'touch', 'screech', 'bolt', 'wreck', 'alarm', 'karn', 'coin', 'tick', 'grow'].forEach(k => { SFX[k] = n => Z.play(k, n); });
  const buzz = (ms, k) => { if (window.FlakePad) window.FlakePad.rumble(ms, k); };
  const theShip = A.theShip, cap = t => t.charAt(0).toUpperCase() + t.slice(1);

  /* ================= screens ================= */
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
  const btn = (text, onclick, cls, dis) => el('button', { cls: 'btn ' + (cls || ''), onclick, disabled: dis ? 'disabled' : null, type: 'button' }, [text]);
  function screen(title, kids, back) {
    ui.innerHTML = ''; ui.classList.remove('hidden', 'port'); ui.scrollTop = 0; PORTVIEW.on = !!D && !(SAVE.banned);
    const top = el('div', { cls: 'top' }, [
      back ? btn('← Back', back, 'ghost') : btn('⌂ Flake Games', () => { save(); F.toHub(); }, 'ghost'),
      el('h1', { text: title }),
      el('div', { cls: 'portclock', id: 'portClock' }),
      el('div', { cls: 'coins', text: '🪙 ' + D.coins }),
    ]);
    ui.appendChild(el('div', { cls: 'wrap' }, [top].concat(kids)));
    tickPortClock();
  }
  /* a question in the game's own voice, that a controller can answer too */
  function ask(text, yes, fn, no) {
    const box = $('askbox'), row = $('askBtns'); $('askText').textContent = text; row.innerHTML = ''; const shut = () => box.classList.add('hidden');
    row.appendChild(btn(yes, () => { shut(); fn(); }, 'primary')); row.appendChild(btn(no || 'No, go back', shut)); box.classList.remove('hidden'); row.firstChild.focus({ preventScroll: true });
  }
  SP.ask = ask;
  function toast(text) {
    const t = el('div', { cls: 'toast', text });
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
  }
  const bodyName = id => (SP.body(id) || { name: '?' }).name;
  const fmt = t => t == null ? '—' : t.toFixed(1) + ' s';
  const jobLine = j => SP.JOBS[j.kind].icon + ' ' + j.what + ' → ' + SP.port(j.to).name;
  const dueOf = j => j.taken + j.par;
  /* the clock shown on port screens */
  function tickPortClock() {
    const e = $('portClock'); if (!e || !D) return;
    const T = now(), next = D.hold.slice().sort((a, b) => dueOf(a) - dueOf(b))[0];
    e.innerHTML = '<b>' + SP.clockOf(T) + '</b>' + (next ? ' · <span class="' + (dueOf(next) < T ? 'late' : '') + '">' + SP.port(next.to).name + ' by ' + SP.clockOf(dueOf(next)) + ' (' + (dueOf(next) < T ? 'late' : SP.mmss(dueOf(next) - T)) + ')</span>' : '');
  }
  setInterval(tickPortClock, 500);

  /* ================= the shared sky ================= */
  let SKY = null;
  function skyConnect() {
    if (SKY) { SKY.close(); SKY = null; }
    if (!D || D.sky.mode === 'off') { skyChanged(); return; }
    SKY = new NET.Sky({ key: myKey(), name: myName() }, {
      onChange: skyChanged,
      onRaided: (from) => { if (FL && !FL.f.ship.grounded && !FL.f.docked) { FL.raidedBy = from; FL.raidedAt = performance.now(); if (!FL.alarmed) { FL.alarmed = true; SFX.alarm(); say('raided'); } } },
      onClaim: (from, info) => {
        const p = SKY && SKY.pilots[from];
        const ok = FL && !FL.f.ship.grounded && !FL.f.docked && info && info.progress >= SP.RAID.time - 0.6 && p && p.x != null && Math.hypot(p.x - FL.f.ship.x, p.y - FL.f.ship.y) < SP.RAID.range * 1.5 && D.hold.length > 0;
        if (!ok) { SKY.send({ t: 'deny', to: from, why: D.hold.length ? 'They pulled clear.' : 'Their hold is empty.' }); return; }
        const j = D.hold.splice(Math.floor(Math.random() * D.hold.length), 1)[0];
        D.raids.suffered++; save();
        SKY.send({ t: 'loot', to: from, job: j });
        pop('Raided! ' + p.name + ' took ' + j.what, '#ff8a7a'); SFX.wreck();
      },
      onLoot: (job, from) => {
        if (!FL || !FL.raid || FL.raid.target !== from) return;
        const p = SKY.pilots[from];
        if (D.hold.length < S().slots) { D.hold.push(Object.assign({}, job, { stolen: true })); pop('Raided: ' + job.what + '!', '#ffd36a'); }
        else pop('Your hold was full: the cargo tumbled into the sky.', '#ffb0a0');
        D.raids.done++; addRep(-6, 'raiding'); save(); SFX.dock();
        FL.raid = null; FL.raidCd = SP.RAID.cooldown;
        void p;
      },
      onDeny: (why) => { if (FL && FL.raid) { pop(why, '#ffb0a0'); FL.raid = null; FL.raidCd = 3; } },
      onCut: (from) => {
        if (!FL || !FL.raid || FL.raid.target !== from) return;
        const p = SKY.pilots[from], s = FL.f.ship;
        if (p && p.x != null) { const dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy) || 1; s.vx += dx / d * 320; s.vy += dy / d * 320; }
        FL.raid = null; FL.raidCd = SP.RAID.cooldown; say('cut'); pop('They cut your vines!', '#ffb0a0'); SFX.lash();
      },
    });
    SKY.open(D.sky.mode === 'code' ? D.sky.code : null).then(skyChanged);
  }
  function skyChanged() {
    const e = $('skyStatus'); if (!e) return;
    e.textContent = skyText();
  }
  function skyText() {
    if (!SKY || D.sky.mode === 'off') return 'Flying alone: no other pilots, no raids.';
    if (SKY.state === 'connecting') return 'Reaching the shared sky…';
    if (SKY.state === 'error') return 'Could not reach the shared sky (' + SKY.error + '). You can still fly alone.';
    const fl = SKY.flying().length, all = SKY.count();
    return (D.sky.mode === 'code' ? 'Private sky ' + SKY.code : 'The open sky') + ': ' + (all ? all + ' other pilot' + (all > 1 ? 's' : '') + ' (' + fl + ' flying)' : 'nobody else just now') + (NET.local ? ' · test mode (this browser only)' : '') + '.';
  }
  setInterval(() => { if (SKY && SKY.state === 'on' && D && !FL) SKY.sendPort(D.at, myName()); }, 3000);

  /* ================= the port ================= */
  function boardFor() {
    const day = today();
    if (!D.board || D.board.port !== D.at || D.board.day !== day) {
      D.board = { port: D.at, day, jobs: SP.port(D.at).secret ? [] : SP.makeJobs(D.at, day, rank(), (day + 1) * 1009 + D.at.length * 31 + D.flights, 3 + Math.min(3, rank() + 1)) };
    }
    return D.board.jobs;
  }
  let PTAB = 'jobs', PORTTABS = [];
  const turnTab = d => { if (FL || MAP.open || !ui.classList.contains('port') || ui.classList.contains('hidden') || !D) return; PTAB = PORTTABS[(PORTTABS.indexOf(PTAB) + d + PORTTABS.length) % PORTTABS.length]; SFX.tick(); portScreen(); };
  /* the living view of the port behind its screens: her town by daylight, your ship on the pad */
  const PORTVIEW = { on: false, f: null, at: '', t: 0 };
  function portView(t) {
    if (!PORTVIEW.on || !D) return;
    const sig = D.at + JSON.stringify(D.parts);
    if (PORTVIEW.at !== sig) {
      PORTVIEW.at = sig; const p = SP.port(D.at), f = SP.makeFlight({ T0: now(), from: p.secret ? 'rakar' : D.at, parts: D.parts, seed: 7, rank: 0 });
      ['storms', 'mists', 'rocks', 'tyndael', 'lutut', 'skiffs', 'pirates', 'strikes', 'flies', 'escorts'].forEach(k => { f[k] = []; }); f.wave = null;
      if (p.secret) { const K = SP.KARN; f.bodies.karn = { id: 'karn', name: K.name, r: K.r, g: K.g, look: 'karn', x: K.x, y: K.y, vx: 0, vy: 0, rot: 0, w: 0 }; }
      const b = Object.assign({}, f.bodies[p.body]), lean = -1.72 + (p.id.charCodeAt(1) % 7) * 0.05; b.rot = lean - p.ang; f.bodies = Object.assign({}, f.bodies, { [p.body]: b }); f.list = Object.values(f.bodies);
      const pp = SP.portPos(p, f.bodies), s = f.ship; s.x = pp.x + pp.nx * (SP.SHIP_R + 1); s.y = pp.y + pp.ny * (SP.SHIP_R + 1); s.ang = Math.atan2(pp.ny, pp.nx); s.vx = s.vy = 0; s.grounded = p.body; PORTVIEW.pp = pp; PORTVIEW.f = f; A.parts.length = 0; A.trail.length = 0; A.shake = 0; A.kick = [0, 0]; A.hurt = 0; A.flash = 0;
    }
    if (t - PORTVIEW.t < (A.lowFx ? 120 : 30)) return; PORTVIEW.t = t;
    const wide = W > 860, side = wide ? (W >= 1500 && H >= 860 ? 640 : Math.min(560, W * 0.47)) : 0, fw = W - side, f = PORTVIEW.f, pp = PORTVIEW.pp, z = Math.max(0.62, Math.min(1.5, wide ? Math.min(fw / 560, H / 590) : Math.min(W / 430, H / 900)));
    f.cargo = D.hold.length; f.ship.heat = f.S.heatMax;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    A.draw(ctx, W, H, f, t / 1000, { pose: { x: pp.x + pp.nx * 60, y: pp.y + pp.ny * 60, z, sx: fw * 0.5, sy: wide ? H * 0.40 : H * 0.23 } });
  }
  /* the small chart: where everything is just now */
  function chartCard(marks) {
    const chart = el('canvas', { cls: 'chart', title: 'Open the sky map', onclick: () => openMap() }); let n = 0;
    const drawChart = () => {
      if (!chart.isConnected || MAP.open || FL) return;
      if (n++ % 6 === 0) {
        const r = chart.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1);
        if (chart.width !== Math.round(r.width * dp)) { chart.width = Math.round(r.width * dp); chart.height = Math.round(r.height * dp); }
        const c2 = chart.getContext('2d'); c2.setTransform(dp, 0, 0, dp, 0, 0); A.chart(c2, r.width, r.height, now(), D.at, marks, performance.now() / 1000, routeShips());
      }
      requestAnimationFrame(drawChart);
    };
    setTimeout(drawChart, 0);
    return el('div', { cls: 'card' }, [el('h3', { text: 'The sky just now' }), chart, el('div', { cls: 'row' }, [btn('Open the sky map and plan a route', () => openMap(), 'small primary')])]);
  }
  function portScreen(note) {
    if (!Array.isArray(note)) note = null;    // called straight from a button, with its click
    const p = SP.port(D.at), Sh = S(), rk = rank();
    if (p.secret) return karnPort(note);
    const nextRank = SP.RANKS[rk + 1];
    const marks = new Set(D.hold.map(j => j.to).concat(D.route));
    const T = now();
    const hold = el('div', { cls: 'card' }, [
      el('h3', { text: 'Your hold (' + D.hold.length + ' of ' + Sh.slots + ')' }),
      D.hold.length ? el('div', {}, D.hold.map(j => {
        const left = dueOf(j) - T;
        return el('div', { cls: 'job' }, [
          el('div', { cls: 'jic', text: SP.JOBS[j.kind].icon }),
          el('div', { cls: 'grow' }, [el('div', { text: j.what + ' → ' + SP.port(j.to).name + (j.stolen ? ' (raided)' : '') }), el('div', { cls: 'muted small', html: SP.JOBS[j.kind].name + ' · pays ' + j.pay + ' · due <b class="' + (left < 0 ? 'late' : '') + '">' + SP.clockOf(dueOf(j)) + '</b> (' + (left < 0 ? 'late' : 'in ' + SP.mmss(left)) + ')' })]),
          btn('Leave it here', () => ask('Leave this job on the dock? Nobody pays for it.', 'Leave it', () => { D.hold = D.hold.filter(x => x !== j); save(); portScreen(); }), 'small danger'),
        ]);
      })) : el('p', { cls: 'muted small', text: 'Empty. Take a job from the board.' }),
    ]);
    const jobs = boardFor();
    const board = el('div', { cls: 'card' }, [
      el('h3', { text: 'The job board' }),
      el('p', { cls: 'muted small', text: 'The sky clock runs while you stand here: a job’s time starts when you take it.' }),
      jobs.length ? el('div', {}, jobs.map(j => {
        const to = SP.port(j.to);
        return el('div', { cls: 'job' }, [
          el('div', { cls: 'jic', text: SP.JOBS[j.kind].icon }),
          el('div', { cls: 'grow' }, [
            el('div', { html: '<b>' + j.what + '</b> → ' + to.name }),
            el('div', { cls: 'muted small', text: SP.JOBS[j.kind].name + ' (' + SP.JOBS[j.kind].about + ') · on ' + bodyName(to.body) + ' · ' + SP.mmss(j.par) + ' to get it there' + (SP.JOBS[j.kind].weight >= 0.7 ? ' · heavy' : '') }),
            j.event ? el('div', { cls: 'small event', text: '★ ' + j.event + ' at ' + to.name + ': pays half again' }) : null,
          ]),
          el('div', { cls: 'pay', text: j.pay }),
          btn('Take', () => {
            if (D.hold.length >= Sh.slots) { toast('The hold is full.'); return; }
            D.hold.push(Object.assign({}, j, { taken: now() }));
            D.board.jobs = D.board.jobs.filter(x => x !== j); save(); SFX.tick(); portScreen();
          }, 'small primary', D.hold.length >= Sh.slots),
        ]);
      })) : el('p', { cls: 'muted small', text: 'Nothing left today. New jobs come with the next sky day.' }),
    ]);
    const hullMax = Sh.hullMax, hn = hullNow(), missing = Math.ceil(hullMax - hn);
    const yard = el('div', { cls: 'card' }, [
      el('h3', { text: 'The shipwright' }),
      el('div', {}, SP.PARTS.map(part => {
        const lvl = D.parts[part.id] || 0, max = lvl >= part.max, cost = price(SP.partCost(part.id, lvl));
        return el('div', { cls: 'job' }, [
          el('div', { cls: 'grow' }, [el('div', { html: '<b>' + part.name + '</b> <span class="pips">' + '●'.repeat(lvl) + '○'.repeat(part.max - lvl) + '</span>' }), el('div', { cls: 'muted small', text: part.about })]),
          btn(max ? 'Best there is' : 'Grow it · ' + cost, () => {
            if (D.coins < cost) { toast('Not enough coins.'); return; }
            const wasMax = S().hullMax;
            D.coins -= cost; D.parts[part.id]++;
            if (part.id === 'hull' && D.hull != null) D.hull += S().hullMax - wasMax;
            save(); SFX.grow(); portScreen();
          }, 'small', max || D.coins < cost),
        ]);
      })),
      el('div', { cls: 'job' }, [
        el('div', { cls: 'grow' }, [el('div', { html: '<b>The bark-mender</b>' }), el('div', { cls: 'muted small', text: 'Hull ' + Math.round(hn) + ' of ' + hullMax + '. One coin a knot' + (repT().price < 1 ? ' (less, for someone of your name)' : '') + '.' })]),
        btn(missing > 0 ? 'Mend it · ' + Math.min(missing, D.coins) : 'Sound', () => { const n = Math.min(missing, D.coins); D.coins -= n; D.hull = hn + n; save(); portScreen(); }, 'small', missing <= 0 || D.coins <= 0),
      ]),
    ]);
    const rumour = Math.random() < 0.35 ? el('p', { cls: 'muted small rumour', text: '“' + SP.RUMOURS[Math.floor(Math.random() * SP.RUMOURS.length)] + '”' }) : null;
    /* the port's business, sorted onto tabs */
    const TABS = [
      ['jobs', '📦', 'Jobs', D.hold.length ? D.hold.length + '/' + Sh.slots : '', () => [hold, board]],
      ['ship', '⛵', 'Ship', missing > hullMax * 0.4 ? '!' : '', () => [yard]],
      ['crew', '⚔', 'Crew', D.crew.some(c => c.n > 0) ? '' : '!', () => [crewCard()]],
      ['hunt', '🎯', 'Bounties', D.wanted.some(w => w.done) ? '!' : '', () => [bountyCard()]],
      ['fleet', '🌿', 'Fleet', '', () => [fleetCard()]],
      ['sky', '🗺', 'The sky', '', () => [chartCard(marks), skyCard()]],
    ];
    if (!TABS.some(t => t[0] === PTAB)) PTAB = 'jobs';
    const old = ui.classList.contains('port') && ui.querySelector('.pcards'), keep = old && old.dataset.tab === PTAB ? [old.scrollTop, ui.scrollTop] : null, had = document.activeElement && old && old.contains(document.activeElement) ? Array.from(old.querySelectorAll('button')).indexOf(document.activeElement) : -1;
    const onTab = !!(document.activeElement && document.activeElement.classList.contains('tab')), cards = el('div', { cls: 'pcards', 'data-tab': PTAB }, [note ? el('div', { cls: 'card note' }, note.map(n => el('p', { text: n }))) : null].concat(TABS.find(t => t[0] === PTAB)[4]()));
    ui.innerHTML = ''; ui.classList.remove('hidden'); ui.classList.add('port'); PORTVIEW.on = true;
    [el('div', { cls: 'pbar' }, [btn('⌂ Flake Games', () => { save(); F.toHub(); }, 'ghost small'), el('h1', { text: 'Stryx Pilot' }), el('div', { cls: 'portclock', id: 'portClock' }), el('div', { cls: 'coins', text: '🪙 ' + D.coins })]),
      el('div', { cls: 'pinfo' }, [
        el('div', { cls: 'pname', text: p.name.replace(/^the /, 'The ') }),
        el('div', { cls: 'small', text: 'on ' + bodyName(p.body) + ', sky day ' + today() + ' · ' + SP.RANKS[rk].name + ' (' + D.deliveries + ' delivered' + (nextRank ? ', ' + (nextRank.at - D.deliveries) + ' more to ' + nextRank.name : '') + ')' }),
        el('div', { cls: 'small rep', text: 'Reputation: ' + repT().name + ' (' + D.rep + ')' + (repT().price !== 1 ? ' · prices ×' + repT().price + ', pay ×' + repT().pay : '') }),
        el('p', { text: p.blurb }),
        SP.portEvent(p.id, today()) ? el('p', { cls: 'small event keep', text: '★ ' + SP.portEvent(p.id, today()).name + ' here today: ' + SP.portEvent(p.id, today()).about + '.' }) : null,
        rumour,
        D.route.length ? el('p', { cls: 'small route keep', text: 'Your route: ' + D.route.map((id, i) => (i + 1) + '. ' + SP.port(id).name).join(' → ') }) : null,
        el('div', { cls: 'bars' }, [bar('Hull', hn / hullMax, 'linear-gradient(90deg,#8a3a22,#e88a4a)'), bar('Seed', 1, 'linear-gradient(90deg,#e8601c,#ffd070)')]),
        el('div', { cls: 'acts' }, [btn('Take off', fly, 'primary big'), btn('🗺 Sky map', () => openMap()), btn('How to fly', help), btn('Records', records), btn(Z.off ? '🔇' : '🔊', e => { Z.toggle(); e.target.textContent = Z.off ? '🔇' : '🔊'; }, '')]),
        el('p', { cls: 'muted small keep', html: SAVE.who ? 'Saved to your Flake Games account' + (SAVE.online ? '' : ' (offline: kept in this browser for now)') + '.' : 'Flying as a guest: your ship is kept in this browser. <a href="#" id="signin">Sign in</a> to keep it on your account.' }),
      ]),
      el('div', { cls: 'pside' }, [
        el('div', { cls: 'tabs' }, TABS.map(t => el('button', { cls: 'tab' + (t[0] === PTAB ? ' on' : ''), type: 'button', onclick: () => { PTAB = t[0]; SFX.tick(); portScreen(); } }, [el('b', { text: t[1] }), t[2], t[3] ? el('i', { text: ' ' + t[3] }) : null]))),
        cards,
      ]),
    ].forEach(k => ui.appendChild(k));
    if (keep) { cards.scrollTop = keep[0]; ui.scrollTop = keep[1]; }
    { const b = onTab ? ui.querySelector('.tab.on') : had >= 0 ? cards.querySelectorAll('button')[had] : null; if (b) { if (b.disabled) { const c = Array.from(cards.querySelectorAll('button')).find(q => !q.disabled); if (c) c.setAttribute('data-pad', 'first'); } else { b.setAttribute('data-pad', 'first'); b.focus({ preventScroll: true }); } } }
    PORTTABS = TABS.map(t => t[0]);
    tickPortClock();
    const si = $('signin'); if (si) si.addEventListener('click', e => { e.preventDefault(); save(); F.toSignIn(); });
    if (!D.seenHelp) { D.seenHelp = true; save(); help(); }
  }
  /* the shared sky: who else is up there, and whether you fly with them */
  function skyCard() {
    const mode = el('select', { onchange: e => { D.sky.mode = e.target.value; if (D.sky.mode === 'code' && !D.sky.code) D.sky.code = NET.code(); save(); skyConnect(); portScreen(); } }, [
      el('option', { value: 'open', text: 'The open sky (everyone online)', selected: D.sky.mode === 'open' ? 'selected' : null }),
      el('option', { value: 'code', text: 'A private sky (friends with the code)', selected: D.sky.mode === 'code' ? 'selected' : null }),
      el('option', { value: 'off', text: 'Fly alone', selected: D.sky.mode === 'off' ? 'selected' : null }),
    ]);
    const codeRow = D.sky.mode === 'code' ? el('div', { cls: 'row' }, [
      el('span', { cls: 'small muted', text: 'Code:' }),
      el('input', { cls: 'txt code', value: D.sky.code, maxlength: '5', onchange: e => { D.sky.code = NET.cleanCode(e.target.value); save(); skyConnect(); portScreen(); } }),
      btn('New code', () => { D.sky.code = NET.code(); save(); skyConnect(); portScreen(); }, 'small'),
    ]) : null;
    const nameRow = SAVE.who ? null : el('div', { cls: 'row' }, [el('span', { cls: 'small muted', text: 'Your name in the sky:' }),
      el('input', { cls: 'txt', value: myName(), maxlength: '18', onchange: e => { const n = e.target.value.trim().slice(0, 18); if (n.length >= 2) { D.netName = n; save(); if (SKY) SKY.me.name = n; } } })]);
    return el('div', { cls: 'card' }, [
      el('h3', { text: 'The shared sky' }),
      el('p', { cls: 'muted small', text: 'Fly with other pilots online and you will see their ships. Get alongside one carrying cargo and press R (or Raid) to hook your vines across: hold there and a job out of their hold is yours. They can lash your vines off. Ports are safe. No account needed' + (SAVE.who ? '; your raids are kept on your account.' : '; sign in if you want your stats kept.') }),
      el('div', { cls: 'row' }, [mode]), codeRow, nameRow,
      el('p', { cls: 'small', id: 'skyStatus', text: skyText() }),
      el('p', { cls: 'muted small', text: 'Raids: ' + D.raids.done + ' made · ' + D.raids.suffered + ' suffered · ' + D.raids.cut + ' fought off' }),
    ]);
  }
  /* your crew, and the port's crew hall */
  function hallFor() {
    const day = today();
    if (!D.hall || D.hall.port !== D.at || D.hall.day !== day) {
      const r = SP.rng((day + 3) * 4241 + D.at.length * 97 + D.at.charCodeAt(0));
      D.hall = { port: D.at, day, offers: (SP.HALLS[D.at] || ['deckhand']).map(type => { const T = SP.UNITS[type]; return { type, n: Math.max(1, Math.round((40 / Math.sqrt(T.cost)) * (0.6 + r() * 0.8))) }; }) };
    }
    return D.hall.offers;
  }
  function crewCard() {
    const will = SP.WILL(D.parts);
    const rows = D.crew.map(c => {
      const T = SP.UNITS[c.type];
      return el('div', { cls: 'job' }, [
        el('div', { cls: 'grow' }, [el('div', { html: '<b>' + c.n + ' ' + T.name + '</b>' }), el('div', { cls: 'muted small', text: 'attack ' + T.atk + ' · defence ' + T.def + ' · harm ' + T.dmg[0] + '–' + T.dmg[1] + ' · health ' + T.hp + ' · speed ' + T.spd + (T.shots ? ' · ' + T.shots + ' shots' : '') + '. ' + T.about })]),
        btn('Pay off', () => ask('Pay off all ' + c.n + ' ' + T.name + ' and let them go ashore?', 'Let them go', () => { D.crew = D.crew.filter(x => x !== c); save(); portScreen(); }), 'small danger'),
      ]);
    });
    const hall = hallFor().map(o => {
      const T = SP.UNITS[o.type], each = price(T.cost), room = D.crew.some(c => c.type === o.type) || D.crew.length < SP.CREW_MAX;
      const take = n => { n = Math.min(n, o.n, Math.floor(D.coins / each)); if (n <= 0) { toast('Not enough coins.'); return; } if (!addCrew(o.type, n)) { toast('Your deck holds ' + SP.CREW_MAX + ' kinds of crew at most. Pay some off first.'); return; } D.coins -= n * each; o.n -= n; save(); SFX.coin(); portScreen(); };
      return el('div', { cls: 'job' }, [
        el('div', { cls: 'grow' }, [el('div', { html: '<b>' + T.name + '</b> · ' + o.n + ' looking for a berth' }), el('div', { cls: 'muted small', text: T.about })]),
        el('div', { cls: 'pay', text: each }),
        btn('Sign 1', () => take(1), 'small', !o.n || D.coins < each || !room),
        btn('Sign all you can', () => take(o.n), 'small primary', !o.n || D.coins < each || !room),
      ]);
    });
    return el('div', { cls: 'card' }, [
      el('h3', { text: 'Your crew' }),
      el('p', { cls: 'muted small', text: 'Who fights when you board a pirate. Your Stryx commands from the pilot stump with ' + will + ' will (vines and seed grow it) and can give one order a round.' }),
      rows.length ? el('div', {}, rows) : el('p', { cls: 'late small', text: 'Nobody! You cannot board anything until you sign on a crew.' }),
      el('h3', { text: 'The crew hall at ' + SP.port(D.at).name, style: 'margin-top:12px' }),
      el('div', {}, hall),
      el('p', { cls: 'muted small', text: 'Every port recruits different folk. New faces come with each sky day. Folk you tow out of the sky sometimes join you, and a beaten pirate crew may sign on.' }),
    ]);
  }
  /* the bounty board: wanted pirate captains */
  function bountiesFor() {
    const day = today();
    if (!D.bounties || D.bounties.port !== D.at || D.bounties.day !== day) {
      const r = SP.rng((day + 11) * 7907 + D.at.length * 131 + D.at.charCodeAt(1)), rk = rank(), list = [];
      const n = 1 + Math.floor(r() * 2) + (rk >= 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const faction = Object.keys(SP.FACTIONS)[Math.floor(r() * 3)], F = SP.FACTIONS[faction];
        const body = F.where[Math.floor(r() * F.where.length)];
        const kinds = ['sloop', 'brig', 'cutter'].concat(rk >= 1 ? ['galleon'] : []), kind = kinds[Math.floor(r() * kinds.length)];
        const id = 'b' + day.toString(36) + D.at.slice(0, 3) + i;
        if (D.wanted.some(w => w.id === id)) continue;
        const K = SP.SHIPKINDS[kind];
        list.push({ id, faction, kind, body, captain: SP.PIRATE_NAMES[Math.floor(r() * SP.PIRATE_NAMES.length)], ship: SP.SHIP_NAMES[Math.floor(r() * SP.SHIP_NAMES.length)],
          reward: Math.round((120 + K.hull * 1.6 + rk * 90) * (faction === 'ghost' ? 1.4 : 1) / 10) * 10, rep: 10 + rk * 5 + (faction === 'ghost' ? 8 : 0), from: D.at });
      }
      D.bounties = { port: D.at, day, list };
    }
    return D.bounties.list;
  }
  const bountyLine = b => b.captain + ', captain of ' + theShip(b.ship) + ' (' + SP.FACTIONS[b.faction].name + ', a ' + SP.SHIPKINDS[b.kind].name + ')';
  function bountyCard() {
    const offers = bountiesFor().filter(b => !D.wanted.some(w => w.id === b.id));
    const active = D.wanted.map(w => el('div', { cls: 'job' }, [
      el('div', { cls: 'grow' }, [el('div', { html: (w.done ? '✅ ' : '🎯 ') + '<b>' + bountyLine(w) + '</b>' }),
        el('div', { cls: 'muted small', text: w.done ? 'Taken! Claim the reward at any port.' : 'Last seen near ' + bodyName(w.body) + '. Her sails fly a red pennant: look for it in the sky.' })]),
      el('div', { cls: 'pay', text: w.reward }),
      w.done ? btn('Claim', () => {
        D.coins += w.reward; D.battles.bounties++; addRep(w.rep, 'bounty');
        D.wanted = D.wanted.filter(x => x !== w); save(); SFX.dock(); portScreen(['The port-reeve counts out ' + w.reward + ' coins for ' + w.captain + '. Word gets round (+' + w.rep + ' reputation).']);
      }, 'small primary') : btn('Give up', () => ask('Give up the hunt for ' + w.captain + '?', 'Give it up', () => { D.wanted = D.wanted.filter(x => x !== w); save(); portScreen(); }), 'small danger'),
    ]));
    const list = offers.map(b => el('div', { cls: 'job' }, [
      el('div', { cls: 'grow' }, [el('div', { html: '<b>WANTED:</b> ' + bountyLine(b) }), el('div', { cls: 'muted small', text: 'Seen near ' + bodyName(b.body) + '. ' + SP.FACTIONS[b.faction].about + ' Taken alive: +' + b.rep + ' reputation.' })]),
      el('div', { cls: 'pay', text: b.reward }),
      btn('Hunt', () => { if (D.wanted.filter(w => !w.done).length >= 2) { toast('Two hunts at once is enough for anyone.'); return; } D.wanted.push(Object.assign({}, b)); save(); portScreen(); }, 'small primary', D.wanted.filter(w => !w.done).length >= 2),
    ]));
    return el('div', { cls: 'card' }, [
      el('h3', { text: 'The bounty board' }),
      el('p', { cls: 'muted small', text: 'Wear a pirate down with your seed cannon (F) and your lash until she strikes her colours, then hold alongside and your crew boards her. Take a wanted captain and the bounty is yours.' }),
      active.length ? el('div', {}, active) : null,
      list.length ? el('div', {}, list) : el('p', { cls: 'muted small', text: 'No new notices today.' }),
      el('p', { cls: 'muted small', text: 'Pirates taken: ' + D.battles.captured + ' · boardings won ' + D.battles.won + ', lost ' + D.battles.lost + ' · bounties claimed ' + D.battles.bounties }),
    ]);
  }
  /* your fleet: one crew for hire to start you off, and every ship you take from the pirates */
  const CAPTAINS = ['Hesk', 'Marra Quickvine', 'Old Tobbe', 'Ysolde', 'Ferro of Bolo Kalo', 'Brindle', 'Aun Tallbark', 'Pell the Younger', 'Sefa', 'Grandmother Oakum'];
  const SHIP_MAX = 6, ESCORT_MAX = 2;
  function fleetCard() {
    const rk = rank(), routeMax = SP.FLEET.max[rk] || 0, T = now();
    const running = routeShips().length;
    const dests = SP.PORTS.filter(q => q.id !== D.at && !q.secret && q.rank <= rk);
    const settleRow = sh => {
      const e = SP.fleetEarn(sh, T);
      return el('div', { cls: 'muted small', text: e.trips + ' trips since you last settled' + (e.lost ? ' (' + e.lost + ' lost to Tyndael)' : '') + ' · your cut ' + e.coins + ' · wages ' + e.wages + ' · ' + (e.net >= 0 ? '+' : '') + e.net });
    };
    const settle = sh => { const r = SP.fleetSettle(sh, now()); D.coins = Math.max(0, D.coins + r.net); if (sh.captain) giveXp(sh, r.trips); return r; };
    const hired = D.fleet.map(sh => el('div', { cls: 'job' }, [
      el('div', { cls: 'grow' }, [el('div', { html: '<b>' + sh.crew + '</b> (hired): ' + SP.port(sh.from).name + ' ⇄ ' + SP.port(sh.to).name }), settleRow(sh)]),
      btn('Settle up', () => { const r = settle(sh); save(); toast((r.net >= 0 ? 'You collect ' : 'You pay out ') + Math.abs(r.net) + ' coins.'); portScreen(); }, 'small primary'),
      btn('Let go', () => ask('Pay off ' + sh.crew + ' and let them go?', 'Let them go', () => { settle(sh); D.fleet = D.fleet.filter(x => x !== sh); save(); portScreen(); }), 'small danger'),
    ]));
    const pick = () => el('select', {}, dests.map(q => el('option', { value: q.id, text: q.name })));
    const captured = D.ships.map(sh => {
      const K = SP.SHIPKINDS[sh.kind] || SP.SHIPKINDS.sloop, down = sh.downUntil && sh.downUntil > T;
      const head = el('div', { html: '<b>' + sh.name + '</b>, a ' + K.name + ' · Captain ' + sh.captain + ' (level ' + (sh.lvl || 1) + ')' + (down ? ' · <span class="late">being patched up until ' + SP.clockOf(sh.downUntil) + '</span>' : '') });
      const kids = [head];
      let acts = [];
      if (sh.role === 'route') {
        kids.push(el('div', { cls: 'small', text: 'Running ' + SP.port(sh.from).name + ' ⇄ ' + SP.port(sh.to).name }), settleRow(sh));
        acts = [btn('Settle up', () => { const r = settle(sh); save(); toast((r.net >= 0 ? 'You collect ' : 'You pay out ') + Math.abs(r.net) + ' coins.'); portScreen(); }, 'small primary'),
          btn('Call her in', () => { settle(sh); sh.role = 'docked'; sh.trip = 0; save(); portScreen(); }, 'small')];
      } else if (sh.role === 'escort') {
        kids.push(el('div', { cls: 'muted small', text: 'Flies beside you and fights for you. Her crew of ' + (K.crew * 2 + (sh.lvl || 1)) + ' come across when you board. ' + K.about }));
        acts = [btn('Stand her down', () => { sh.role = 'docked'; save(); portScreen(); }, 'small')];
      } else {
        kids.push(el('div', { cls: 'muted small', text: K.about + ' Pays ×' + K.pay + ' on a route; hits for ' + K.escortDmg + ' as an escort.' }));
        const sel = pick();
        acts = [
          el('span', { cls: 'small', text: SP.port(D.at).name + ' ⇄' }), sel,
          btn('Set on the route', () => {
            if (running >= Math.max(1, routeMax)) { toast('A ' + SP.RANKS[rk].name + ' can keep ' + Math.max(1, routeMax) + ' ship' + (Math.max(1, routeMax) > 1 ? 's' : '') + ' on routes.'); return; }
            const base = SP.hireShip(sh.id, D.at, sel.value, now(), sh.name);
            Object.assign(sh, base, { crew: sh.name, role: 'route', pay: Math.round(base.pay * K.pay * (1 + 0.08 * ((sh.lvl || 1) - 1))) });
            save(); portScreen();
          }, 'small primary', down || !dests.length),
          btn('Escort me', () => { if (D.ships.filter(x => x.role === 'escort').length >= ESCORT_MAX) { toast('Two escorts is all you can lead.'); return; } sh.role = 'escort'; save(); portScreen(); }, 'small', down),
          btn('Sell her · ' + Math.round(K.hull * 2.5), () => ask('Sell ' + theShip(sh.name) + ' to the breakers?', 'Sell her', () => { D.coins += Math.round(K.hull * 2.5); D.ships = D.ships.filter(x => x !== sh); save(); portScreen(); }), 'small danger'),
        ];
      }
      return el('div', { cls: 'job' }, [el('div', { cls: 'grow' }, kids.concat([el('div', { cls: 'row' }, acts)]))]);
    });
    const cost = price(SP.FLEET.cost(0));
    const sel = pick();
    const hire = !routeMax ? el('p', { cls: 'muted small', text: 'A crew will hire on under a Ship’s Pilot. Make ' + (SP.RANKS[1].at - D.deliveries) + ' more deliveries and one will come looking for you.' })
      : D.fleet.length ? null
        : el('div', { cls: 'row' }, [el('span', { cls: 'small', text: 'Hire a crew to run ' + SP.port(D.at).name + ' ⇄ ' }), sel,
          btn('Hire · ' + cost, () => {
            if (D.coins < cost) { toast('Not enough coins.'); return; }
            if (running >= routeMax) { toast('That is all the routes a ' + SP.RANKS[rk].name + ' can keep.'); return; }
            const crew = SP.CREWS.filter(c => !D.fleet.some(sh => sh.crew === c))[0] || 'a crew';
            D.coins -= cost; D.fleet.push(SP.hireShip('h' + Date.now().toString(36), D.at, sel.value, now(), crew)); save();
            toast(crew + ' sign on. Look for their skiff in the sky.'); portScreen();
          }, 'small primary', D.coins < cost || !dests.length)]);
    return el('div', { cls: 'card' }, [el('h3', { text: 'Your fleet' }),
      el('p', { cls: 'muted small', text: 'Only one crew will hire on for coin. Every other ship in your fleet you take from the pirates: board one, win, and she is yours. Put her on a route (you take a cut of every trip and pay a wage each sky day; settle at any port), or have her fly beside you as an escort. Captains level up as they work.' }),
      hired.length ? el('div', {}, hired) : null, hire,
      captured.length ? el('div', {}, captured) : el('p', { cls: 'muted small', text: 'No captured ships yet (' + SHIP_MAX + ' at most).' }),
      (running || D.ships.length) ? el('p', { cls: 'muted small', text: 'Ships on routes: ' + running + ' of ' + Math.max(1, routeMax) + ' (a higher rank lets you run more).' }) : null]);
  }
  /* Mba'Karn: the world at the end of the Waves of Memory */
  function karnPort(note) {
    const p = SP.port('mbakarn');
    screen('Mba’Karn', [
      note ? el('div', { cls: 'card note' }, note.map(n => el('p', { text: n }))) : null,
      el('div', { cls: 'card karn' }, [el('div', { cls: 'pname', text: p.name }), el('p', { text: p.blurb }),
        el('p', { cls: 'muted', text: 'The harbour-master is a Karnen woman with a lantern older than the Rakarvorac. “Few find the way,” she says. “Fewer still find it twice. The waves will carry you home, if you let them.”' }),
        el('p', { cls: 'muted small', text: 'You have found Mba’Karn ' + (D.secrets.karn || 1) + ' time' + ((D.secrets.karn || 1) > 1 ? 's' : '') + '.' }),
        el('div', { cls: 'row' }, [btn('Ride the Waves of Memory home', () => { D.at = 'rakar'; save(); portScreen(['The Sunear’Zikhron carried you home in a long, bright dream. You wake at the Stryx Rakarvorac, with Karnen lantern-light still in your eyes.']); }, 'primary big')]),
      ]),
    ]);
  }
  function bar(label, v, col) {
    return el('div', { cls: 'bar' }, [el('span', { text: label }), el('div', {}, [el('i', { style: 'width:' + Math.round(Math.max(0, Math.min(1, v)) * 100) + '%;background:' + col })])]);
  }
  function help() {
    screen('How to fly', [el('div', { cls: 'card prose', html: `
      <p>You are a pilot Stryx: a flat stone grown into the pilot stump of an Eldi ship, a fire tree hollowed into a hull.
      A fire seed in the stern pushes it through the sky; gold solar sails win heat back from Pia’don’s light.</p>
      <h3>Flying</h3>
      <p><kbd>←</kbd> <kbd>→</kbd> (or <kbd>A</kbd> <kbd>D</kbd>) turn the ship. <kbd>↑</kbd> or <kbd>W</kbd> burns the seed and pushes.
      <kbd>↓</kbd> or <kbd>S</kbd> turns the sails into the wind to slow down. <kbd>Space</kbd> is a hard push from the seed.
      <kbd>E</kbd> or <kbd>Shift</kbd> lashes out with your vines and knocks away anything close. <kbd>M</kbd> opens the sky map. <kbd>R</kbd> raids. <kbd>F</kbd> fires the seed cannon.</p>
      <p>With a mouse or a finger: <b>hold</b> anywhere and the ship turns toward it and pushes. The buttons do the rest.</p>
      <p>With a <b>PS4 controller</b>: point the <b>left stick</b> where you want to go and hold <b>R2</b> to push. <b>L2</b> slows, <b>✕</b> is the hard push, <b>□</b> lashes,
      <b>○</b> or <b>R1</b> fires, <b>△</b> raids, the <b>touchpad</b> opens the map and <b>Options</b> pauses. The right stick looks around. In port, <b>L1</b> and <b>R1</b> turn the tabs.</p>
      <h3>The sky turns</h3>
      <p>The Tatu and Kalo are big and far apart, and they never stop: they orbit, and they spin, and their ports turn with them.
      The air near a world moves with it. To land, match the ground’s own speed and touch down <b>gently</b>, nose up, on a pad. As you come down, the arrow by your ship shows
      how you are moving over the ground: <b>green</b> is gentle enough to land, <b>yellow</b> is nearly, <b>red</b> is far too fast.</p>
      <h3>The clock</h3>
      <p>The clock in the corner is the sky clock, the same for every pilot. It runs in port as well as in flight. Every job you take is due by a time on it:
      the clock shows your next one and how long you have left.</p>
      <h3>The sky map</h3>
      <p>Open the map (<kbd>M</kbd>, or the 🗺 button) to see where everything is, and where it will be in a few minutes. Tap ports to plan a route:
      the map tells you roughly when you would reach each one, against when your jobs are due. Your route shows in flight as numbered arrows.</p>
      <h3>Heat, jobs and weight</h3>
      <p>Pushing burns the seed’s heat; with none you drift until the sails win some back. Jobs pay more if you are on time. Fragile goods hate knocks,
      mail hates lateness, passengers tip for a smooth flight, fire seeds can smoulder. A heavy hold answers slowly.</p>
      <h3>Other pilots</h3>
      <p>In the shared sky you see everyone else who is flying. Get alongside a ship carrying cargo, press <kbd>R</kbd>, and <b>hold</b> beside it:
      your vines go across, and when they hold long enough a job out of their hold is yours (raided goods pay less). If someone hooks <i>you</i>,
      lash (<kbd>E</kbd>) to cut their vines. A ship on the ground or in port cannot be raided.</p>
      <h3>Pirates and boarding</h3>
      <p>Duskareth raiders, smugglers and a ghost ship or two sail the sky, and anything with cargo is fair game to them. Fight back with the
      <b>seed cannon</b> (<kbd>F</kbd>) and your lash, which also cuts their knives out of the air. Wear one down and she <b>strikes her colours</b>:
      hold alongside her and your crew goes across.</p>
      <p>A boarding is fought turn by turn on the two decks. Every stack acts in order of speed: move, attack (point from the side you want to
      strike from), shoot, <b>wait</b> or <b>defend</b>. A stack hit hand to hand strikes back once a round. Shooters cannot shoot with an enemy beside them.
      Your Stryx gives one <b>order</b> a round with its will: lash, rally, seed flare, sail gust or binding roots. Their captain has tricks too.
      Win and the ship is yours. A beaten crew may strike before the end, and some of them may want to sign on.</p>
      <h3>Your crew and your fleet</h3>
      <p>Sign crew on at a port’s crew hall: every port recruits different folk. Only one crew will hire on for coin; every other ship in your fleet you
      take from the pirates. Put a captured ship on a route, or have her fly with you as an <b>escort</b>: escorts fight beside you and send their
      crews across when you board. Captains level up as they work.</p>
      <h3>Bounties and your name</h3>
      <p>The bounty board names wanted captains. Hunt one down (her sails fly a red pennant), take her, and claim the bounty at any port.
      Good work raises your reputation: better prices, better pay. Raiding other pilots lowers it. Other pilots’ ships are never at risk, only their cargo.</p>
      <h3>The sky’s dangers and gifts</h3>
      <p><b>Tyndael</b> swarm round Leotik and the Ashen Reach. A <b>Lutut</b> screeches, then dives. Sky rock drifts along Bolo Kalo’s path,
      storms come off Nekh FtiSular, the <b>oath-mist</b> by Aakalay chills a seed. Skim past a world fast for a <b>slingshot</b>; tow <b>skiffs adrift</b> to safety.
      And now and then the <b>Waves of Memory</b> roll across the sky. Ride them. Some say, if you ride them long enough, they take you somewhere.</p>` })], portScreen);
  }
  function records() {
    const keys = Object.keys(D.records).sort();
    const t = el('table', { cls: 'tbl' }, [el('tr', {}, ['From', 'To', 'Best'].map(h => el('th', { text: h })))].concat(keys.map(k => {
      const [a, b] = k.split('>');
      return el('tr', {}, [el('td', { text: SP.port(a).name }), el('td', { text: SP.port(b).name }), el('td', { text: fmt(D.records[k]) })]);
    })));
    screen('Records', [el('div', { cls: 'card' }, [keys.length ? t : el('p', { cls: 'muted', text: 'No flights yet.' })]),
      el('p', { cls: 'muted small', text: D.flights + ' flights · ' + D.deliveries + ' delivered · ' + D.earned + ' coins earned · ' + D.mcfly + ' RubberMcFly caught · ' + D.wrecks + ' wrecks · raids ' + D.raids.done + ' made, ' + D.raids.suffered + ' suffered' + (D.secrets.karn ? ' · ★ found Mba’Karn' : '') })], portScreen);
  }

  /* ================= the sky map ================= */
  const MAP = { open: false, cx: 0, cy: 0, scale: 0, ahead: 0, drag: null, moved: false };
  function openMap() {
    if (!D || $('battle') && SP.battleView && SP.battleView.isOpen()) return;
    MAP.open = true; Z.fly({ on: false, air: 0, storm: 0 }); $('mapbox').classList.remove('hidden');
    const T = now() + MAP.ahead, L = SP.layout(T);
    const at = FL ? FL.f.ship : SP.portPos(SP.port(D.at), L) || { x: 0, y: 0 };
    MAP.cx = at.x; MAP.cy = at.y; MAP.scale = 0;
    resizeMap(); mapSide();
  }
  function closeMap() { MAP.open = false; $('mapbox').classList.add('hidden'); if (!FL) portScreen(); }
  function pickPort(p) {
    if (p.rank > rank()) { toast(p.name + ' will not take a ' + SP.RANKS[rank()].name + ' yet.'); return; }
    const i = D.route.indexOf(p.id); if (i >= 0) D.route.splice(i, 1); else D.route.push(p.id);
    save(); mapSide(); SFX.tick();
  }
  function mapSide() {
    const side = $('mapside'), was = side.scrollTop, had = side.contains(document.activeElement) ? document.activeElement.textContent.replace(/^(\d+\.|\+) /, '') : ''; side.innerHTML = '';
    Promise.resolve().then(() => { side.scrollTop = was; if (had) { const b = Array.from(side.querySelectorAll('button')).find(q => q.textContent.replace(/^(\d+\.|\+) /, '') === had); if (b) { b.setAttribute('data-pad', 'first'); b.focus({ preventScroll: true }); } } });
    const T = now();
    const start = FL ? FL.f.ship : SP.portPos(SP.port(D.at), SP.layout(T)) || { x: 0, y: 0 };
    const plan = SP.planRoute(start, D.route, T);
    side.appendChild(btn('Close the map', closeMap, 'primary'));
    side.appendChild(el('div', { cls: 'mapclock', html: '<b>' + SP.clockOf(T) + '</b> on the sky clock' }));
    side.appendChild(el('div', { cls: 'row' }, [0, 60, 180, 300].map(s => el('button', { cls: 'btn small' + (MAP.ahead === s ? ' on' : ''), type: 'button', onclick: () => { MAP.ahead = s; mapSide(); } }, [s ? '+' + s / 60 + ' min' : 'Now']))));
    side.appendChild(el('p', { cls: 'muted small', text: MAP.ahead ? 'Showing where everything will be in ' + MAP.ahead / 60 + ' minute' + (MAP.ahead > 60 ? 's' : '') + '.' : 'Showing the sky as it is now.' }));
    side.appendChild(el('h3', { text: 'Your route' }));
    if (!D.route.length) side.appendChild(el('p', { cls: 'muted small', text: 'Tap ports on the map, or pick them from the list below, to plan a route through them.' }));
    plan.forEach((leg, i) => {
      const p = SP.port(leg.id), due = D.hold.filter(j => j.to === leg.id).map(dueOf).sort((a, b) => a - b)[0];
      const arrive = T + (leg.eta || 0);
      const ok = due == null || arrive <= due;
      side.appendChild(el('div', { cls: 'leg' }, [
        el('div', {}, [el('b', { text: (i + 1) + '. ' + p.name }), btn('✕', () => { D.route.splice(i, 1); save(); mapSide(); }, 'tiny')]),
        el('div', { cls: 'muted small', html: 'about ' + SP.mmss(leg.leg || 0) + ' flying · there by <b>' + SP.clockOf(arrive) + '</b>' + (due != null ? ' · due ' + SP.clockOf(due) + ' <span class="' + (ok ? 'ok' : 'late') + '">' + (ok ? '✓ in time' : '✗ late') + '</span>' : '') }),
      ]));
    });
    if (D.route.length) side.appendChild(btn('Clear the route', () => { D.route = []; save(); mapSide(); }, 'small danger'));
    side.appendChild(el('h3', { text: 'In your hold' }));
    if (!D.hold.length) side.appendChild(el('p', { cls: 'muted small', text: 'Nothing.' }));
    D.hold.slice().sort((a, b) => dueOf(a) - dueOf(b)).forEach(j => side.appendChild(el('div', { cls: 'small' + (dueOf(j) < T ? ' late' : '') }, [SP.JOBS[j.kind].icon + ' ' + SP.port(j.to).name + ' by ' + SP.clockOf(dueOf(j)) + (D.route.indexOf(j.to) < 0 ? '  ' : ''), D.route.indexOf(j.to) < 0 ? btn('+ route', () => { D.route.push(j.to); save(); mapSide(); }, 'tiny') : null])));
    side.appendChild(el('div', { cls: 'row' }, [btn('−', () => { MAP.scale *= 0.7; }, 'small'), btn('+', () => { MAP.scale *= 1.4; }, 'small'), btn('Centre on me', () => { const at = FL ? FL.f.ship : SP.portPos(SP.port(D.at), SP.layout(now())); MAP.cx = at.x; MAP.cy = at.y; }, 'small'), btn('Whole sky', () => { MAP.cx = 0; MAP.cy = 0; MAP.scale = Math.min(mapcv.clientWidth, mapcv.clientHeight) / 46000; }, 'small')]));
    side.appendChild(el('h3', { text: 'Ports' }));
    side.appendChild(el('div', { cls: 'plist' }, SP.PORTS.filter(p => !p.secret && p.rank <= rank()).map(p => { const i = D.route.indexOf(p.id); return el('button', { cls: 'btn small' + (i >= 0 ? ' on' : ''), type: 'button', onclick: () => pickPort(p) }, [(i >= 0 ? (i + 1) + '. ' : '+ ') + p.name.replace(/^the /, '')]); })));
  }
  function resizeMap() {
    const r = mapcv.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1);
    mapcv.width = Math.round(r.width * dp); mapcv.height = Math.round(r.height * dp);
    if (!MAP.scale) MAP.scale = Math.min(r.width, r.height) / 26000;
  }
  function drawMap(t) {
    if (!MAP.open) return;
    const r = mapcv.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1);
    if (mapcv.width !== Math.round(r.width * dp)) resizeMap();
    mapctx.setTransform(dp, 0, 0, dp, 0, 0);
    const T = (FL ? FL.f.T : now()) + MAP.ahead;
    if (window.FlakePad && window.FlakePad.active) { const g = stick(1); if (g) { MAP.cx += g[0] * 9 / MAP.scale; MAP.cy += g[1] * 9 / MAP.scale; } }
    const others = SKY ? SKY.flying().filter(p => p.x != null).map(p => ({ x: p.x, y: p.y, ang: p.ang, name: p.name, color: p.color })) : [];
    A.map(mapctx, r.width, r.height, { T, cx: MAP.cx, cy: MAP.cy, scale: MAP.scale, ship: FL ? FL.f.ship : null, here: FL ? null : D.at, route: D.route, hold: D.hold, fleet: routeShips(), others, pirates: FL ? FL.f.pirates : null, extra: FL ? FL.f.bodies : null, now: t, ahead: MAP.ahead });
  }
  mapcv.addEventListener('pointerdown', e => { MAP.drag = { x: e.clientX, y: e.clientY, cx: MAP.cx, cy: MAP.cy }; MAP.moved = false; mapcv.setPointerCapture && mapcv.setPointerCapture(e.pointerId); });
  mapcv.addEventListener('pointermove', e => {
    if (!MAP.drag) return;
    const dx = e.clientX - MAP.drag.x, dy = e.clientY - MAP.drag.y;
    if (Math.hypot(dx, dy) > 6) MAP.moved = true;
    MAP.cx = MAP.drag.cx - dx / MAP.scale; MAP.cy = MAP.drag.cy - dy / MAP.scale;
  });
  mapcv.addEventListener('pointerup', e => {
    const d = MAP.drag; MAP.drag = null;
    if (!d || MAP.moved) return;
    /* a tap: the port nearest the tap goes on (or off) the route */
    const r = mapcv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const T = (FL ? FL.f.T : now()) + MAP.ahead, L = FL ? Object.assign(SP.layout(T), FL.f.bodies.karn ? { karn: FL.f.bodies.karn } : {}) : SP.layout(T);
    let best = null, bd = 26;
    SP.portsIn(L).forEach(p => {
      if (p.secret) return;
      const pp = SP.portPos(p, L), b = L[p.body], big = A.mapBig(b, MAP.scale);
      const sx = (b.x + (pp.x - b.x) * big - MAP.cx) * MAP.scale + r.width / 2, sy = (b.y + (pp.y - b.y) * big - MAP.cy) * MAP.scale + r.height / 2;
      const dd = Math.hypot(sx - mx, sy - my); if (dd < bd) { bd = dd; best = p; }
    });
    if (best) pickPort(best);
  });
  mapcv.addEventListener('wheel', e => { e.preventDefault(); MAP.scale = Math.max(0.0022, Math.min(0.6, MAP.scale * (e.deltaY < 0 ? 1.15 : 0.87))); }, { passive: false });

  /* ================= the flight ================= */
  let FL = null;
  const input = { turn: 0, thrust: false, brake: false, boost: false, lash: false, fire: false, aim: null };
  const keys = {};
  const padOn = () => document.body.classList.contains('fpad-on');
  const touchy = matchMedia('(pointer: coarse)').matches;
  const online = () => SKY && SKY.state === 'on';

  function fly() {
    PORTVIEW.on = false;
    ui.classList.add('hidden'); document.body.classList.add('flying');
    $('hud').classList.remove('hidden');
    $('touch').classList.toggle('hidden', !touchy);
    const T0 = now();
    const f = SP.makeFlight({ T0, from: D.at, parts: D.parts, hull: hullNow(), rank: rank(), seed: (Math.floor(T0) * 7919 + D.flights * 13) >>> 0, hot: D.hold.some(j => j.kind === 'seeds'), weight: D.hold.reduce((w, j) => w + (SP.JOBS[j.kind].weight || 0), 0),
      cargo: D.hold.length, escorts: D.ships.filter(sh => sh.role === 'escort' && !(sh.downUntil > T0)).slice(0, ESCORT_MAX),
      wanted: D.wanted.filter(w => !w.done).map(w => ({ id: 'w_' + w.id, bountyId: w.id, faction: w.faction, kind: w.kind, body: w.body, captain: w.captain, ship: w.ship })) });
    A.parts.length = 0; A.resetCamera(f);
    FL = { f, from: D.at, ended: 0, log: [], logT: 0, raid: null, raidCd: 0, sentAt: 0, raidSent: 0 };
    Object.assign(input, { turn: 0, thrust: false, brake: false, boost: false, lash: false, fire: false, aim: null });
    say('takeoff');
    resize();
  }
  function say(key) { const L = SP.LOG[key]; if (L) logLine(L[Math.floor(Math.random() * L.length)]); }
  function logLine(text) { if (!FL) return; FL.logT = 4.5; $('log').textContent = '— ' + text; $('log').classList.remove('hidden'); }
  function leaveFlightScreen() {
    FL = null; Z.fly({ on: false, air: 0, storm: 0 });
    document.body.classList.remove('flying');
    $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('pausebox').classList.add('hidden');
    if (MAP.open) { MAP.open = false; $('mapbox').classList.add('hidden'); }
  }

  function endFlight() {
    const f = FL.f, from = FL.from;
    leaveFlightScreen();
    D.flights++; D.mcfly += f.mcfly;
    const note = [];
    const coinsFly = f.mcfly * 6;
    if (f.mcfly) { D.coins += coinsFly; note.push('You caught ' + f.mcfly + ' RubberMcFly in the Waves of Memory: ' + coinsFly + ' coins.'); }
    f.skiffs.filter(k => k.saved).forEach(k => { D.coins += k.reward; D.rescues = (D.rescues || 0) + 1; note.push('You towed ' + k.who + ' clear of the sky: they pressed ' + k.reward + ' coins on you.'); D.rep += 2;
      if (Math.random() < 0.6) { const t = ['deckhand', 'deckhand', 'rigger', 'slinger'][Math.floor(Math.random() * 4)], n = t === 'deckhand' ? 3 : 1; if (addCrew(t, n)) note.push('… and ' + n + ' of them (' + SP.UNITS[t].short + ') asked to sign on with you.'); } });
    if (f.slings) { const c = f.slings * 6; D.coins += c; D.slings = (D.slings || 0) + f.slings; note.push(f.slings + ' slingshot' + (f.slings > 1 ? 's' : '') + ' round the pull of the Tatu: the academy pays ' + c + ' coins for good flying.'); }
    if (f.wrecked) {
      D.wrecks++;
      const fee = Math.min(D.coins, 40);
      D.coins -= fee;
      const lost = D.hold.filter(j => j.kind === 'fragile' || j.kind === 'seeds');
      D.hold = D.hold.filter(j => lost.indexOf(j) < 0);
      D.hull = Math.round(S().hullMax * 0.4);
      D.at = from;
      note.unshift('The hull gave out. The academy sent a tow back to ' + SP.port(from).name + ' (' + fee + ' coins), and the bark-mender patched you up enough to fly.' + (lost.length ? ' The fragile cargo and fire seeds were lost.' : ''));
      save(); SFX.wreck();
      portScreen(note); return;
    }
    D.hull = Math.max(1, f.ship.hull);
    const to = f.docked;
    if (to === 'mbakarn') {
      const first = !D.secrets.karn;
      D.secrets.karn = (D.secrets.karn || 0) + 1;
      const gift = first ? 600 : 150;
      D.coins += gift; D.at = 'mbakarn'; save(); SFX.karn();
      return portScreen((first ? ['You have found Mba’Karn, the world of the Karnen, at the far end of the Waves of Memory. It is on no chart. The Karnen in the harbour greet you as if they had been expecting a ship for a very long time, and press ' + gift + ' coins’ worth of lantern-glass into your vines.'] : ['Mba’Karn again. The harbour-master raises her lantern: “Twice. Hm.” She gives you ' + gift + ' coins’ worth of glass.']).concat(note));
    }
    const key = from + '>' + to;
    if (to !== from) {
      const best = D.records[key];
      if (best == null || f.t < best) { D.records[key] = Math.round(f.t * 10) / 10; if (best != null) note.push('A new best from ' + SP.port(from).name + ': ' + fmt(f.t) + ' (was ' + fmt(best) + ').'); }
    }
    /* deliver what is for here */
    const T = now();
    const here = D.hold.filter(j => j.to === to);
    here.forEach(j => {
      const time = T - j.taken;
      const r = SP.settle(j, f, time);
      if (repT().pay !== 1) { const d = Math.round(r.pay * (repT().pay - 1)); r.pay += d; r.notes.push((d >= 0 ? 'your name +' : 'your name −') + Math.abs(d)); }
      if (T <= dueOf(j)) D.rep += 1;
      D.coins += r.pay; D.earned += r.pay; D.deliveries++;
      note.push(SP.JOBS[j.kind].icon + ' ' + j.what + (T > dueOf(j) ? ' arrived late' : ' arrived in time') + ' (' + SP.mmss(time) + '): ' + r.pay + ' coins' + (r.notes.length ? ' (' + r.notes.join(', ') + ')' : '') + '.');
    });
    D.hold = D.hold.filter(j => j.to !== to);
    D.route = D.route.filter(id => id !== to);
    const rkBefore = SP.rankOf(D.deliveries - here.length), rkNow = rank();
    if (rkNow > rkBefore) note.push('You are now ' + SP.RANKS[rkNow].name + '.' + (rkNow === 1 ? ' Crews will hire on under you now: see Ships for hire.' : ' Further ports will take your jobs.'));
    if (!here.length) note.unshift('Docked at ' + SP.port(to).name + '.');
    note.push(f.hits ? 'Knocks: ' + f.hits + ' (' + Math.round(f.damage) + ' bark).' : 'Not a scratch.');
    D.at = to;
    save(); SFX.dock();
    portScreen(note);
  }

  /* the controls */
  const isK = (e, list) => list.indexOf(e.key) >= 0;
  window.addEventListener('keydown', e => {
    if (!$('askbox').classList.contains('hidden')) { if (e.key === 'Escape') { $('askbox').classList.add('hidden'); } return; }
    if (!FL && !MAP.open && !(e.target && /INPUT|SELECT/.test(e.target.tagName))) { if (e.key === '[' || e.code === 'BracketLeft') return turnTab(-1); if (e.key === ']' || e.code === 'BracketRight') return turnTab(1); }
    if (MAP.open && e.key === 'Escape') { closeMap(); return; }
    if (e.key === 'm' || e.key === 'M') { if (e.target && e.target.tagName === 'INPUT') return; if (MAP.open) closeMap(); else if (D) openMap(); return; }
    if (!FL) return;
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { setPause($('pausebox').classList.contains('hidden')); return; }
    keys[e.key.toLowerCase()] = true;
    if (isK(e, [' ']) && !e.repeat) input.boost = true;
    if (isK(e, ['e', 'E', 'q', 'Q', 'Shift']) && !e.repeat) input.lash = true;
    if (isK(e, ['r', 'R']) && !e.repeat) startRaid();
    if (isK(e, ['f', 'F'])) input.fire = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  let pointer = null;
  cv.addEventListener('pointerdown', e => { if (!FL) return; pointer = { x: e.clientX, y: e.clientY, id: e.pointerId }; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (pointer && pointer.id === e.pointerId) { pointer.x = e.clientX; pointer.y = e.clientY; } });
  const up = e => { if (pointer && (!e || pointer.id === e.pointerId)) pointer = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); on(); }); if (off) { b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); } };
  let touchBrake = false;
  hold('tBoost', () => { input.boost = true; });
  hold('tLash', () => { input.lash = true; });
  hold('tBrake', () => { touchBrake = true; }, () => { touchBrake = false; });
  hold('tRaid', () => startRaid());
  let touchFire = false;
  hold('tFire', () => { touchFire = true; }, () => { touchFire = false; });
  $('mapBtn').addEventListener('click', () => { if (MAP.open) closeMap(); else openMap(); });
  $('pause').addEventListener('click', () => setPause($('pausebox').classList.contains('hidden')));
  $('pMap').addEventListener('click', () => { setPause(false); openMap(); });
  const soundLabel = () => { $('pSound').textContent = Z.off ? '🔇 Sound is off' : '🔊 Sound is on'; }; soundLabel();
  $('pSound').addEventListener('click', () => { Z.toggle(); soundLabel(); SFX.tick(); });
  $('resume').addEventListener('click', () => setPause(false));
  $('abort').addEventListener('click', () => {
    if (!FL) return;
    ask('Turn back? The academy will tow you back to where you set off, for 20 coins.', 'Turn back', () => {
      if (!FL) return;
      const from = FL.from; leaveFlightScreen();
      D.coins = Math.max(0, D.coins - 20); D.at = from; save(); portScreen(['Towed back to ' + SP.port(from).name + '.']);
    });
  });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; pointer = null; if (FL && !online()) setPause(true); });
  /* in the shared sky the world does not stop for anyone: pausing just shows the menu */
  function setPause(v) { if (!FL) return; FL.paused = v && !online(); $('pausebox').classList.toggle('hidden', !v); $('pauseNote').classList.toggle('hidden', !online()); if (v) { Z.fly({ on: false, air: 0, storm: 0 }); soundLabel(); } }

  /* ---- a PS4 controller (js/flake/pad.js turns its buttons into keys; the sticks are read here, so the ship turns to exactly where you point) ---- */
  function stick(n) {
    let list = []; try { list = navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch (e) { return null; }
    for (const g of list) { if (!g || !g.connected) continue; const x = g.axes[n * 2] || 0, y = g.axes[n * 2 + 1] || 0, m = Math.hypot(x, y); if (m > 0.28) { const k = Math.min(1, (m - 0.28) / 0.67) / m; return [x * k, y * k]; } }
    return null;
  }
  if (window.FlakePad) window.FlakePad.init({
    keys: { cross: 'Space', square: 'KeyE', circle: 'KeyF', r1: 'KeyF', l1: 'KeyQ', triangle: 'KeyR', r2: 'ArrowUp', l2: 'ArrowDown', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', lsUp: 'PadUp', lsDown: 'PadDown', lsLeft: 'PadLeft', lsRight: 'PadRight', options: 'Escape', pad: 'KeyM', share: 'KeyM' },
    menus: ['#askbox', '#bResult', '#bOrders', '#mapside', '#pausebox', '#ui'],
    menuKeys: { options: 'Escape', pad: 'KeyM', share: 'KeyM', l1: 'BracketLeft', r1: 'BracketRight' },
    back() {
      if (!$('askbox').classList.contains('hidden')) { $('askbox').classList.add('hidden'); return; }
      if (SP.battleView && SP.battleView.isOpen()) { SP.battleView.back(); return; }
      if (MAP.open) { closeMap(); return; }
      if (!$('pausebox').classList.contains('hidden')) { setPause(false); return; }
      const b = ui.querySelector('.top .btn'); if (!FL && b && D && !ui.classList.contains('port') && /Back/.test(b.textContent)) b.click();
    },
    hint: 'left stick to steer, R2 to push',
  });

  /* ---- raids ---- */
  function raidTarget() {
    if (!online() || !FL) return null;
    const s = FL.f.ship;
    let best = null, bd = SP.RAID.range;
    SKY.flying().forEach(p => {
      if (p.x == null || !p.net || p.net.g || !p.net.h) return;
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  function startRaid() {
    if (!FL || FL.raid) return;
    if (!online()) { pop('Nobody else is in your sky.', '#c8c8e8'); return; }
    if (FL.raidCd > 0) { pop('Your vines are still sore (' + Math.ceil(FL.raidCd) + ' s).', '#c8c8e8'); return; }
    if (FL.f.ship.grounded) { pop('Not from the ground.', '#c8c8e8'); return; }
    const p = raidTarget();
    if (!p) { pop('Nobody close enough carrying cargo.', '#c8c8e8'); return; }
    FL.raid = { target: p.key, t: 0, claimed: false, claimAt: 0 };
    say('raidOn'); SFX.lash();
  }
  function stepRaid(dt) {
    if (FL.raidCd > 0) FL.raidCd -= dt;
    const R = FL.raid; if (!R) return;
    const p = SKY && SKY.pilots[R.target], s = FL.f.ship;
    const close = p && p.x != null && p.net && !p.net.g && Math.hypot(p.x - s.x, p.y - s.y) < SP.RAID.range * 1.15 && Math.hypot((p.vx || 0) - s.vx, (p.vy || 0) - s.vy) < 320 && !s.grounded;
    if (!close) { if (!R.claimed) { pop('The vines slip.', '#c8c8e8'); FL.raid = null; FL.raidCd = 2; } return; }
    R.t += dt;
    if (performance.now() - FL.raidSent > 250) { FL.raidSent = performance.now(); SKY.send({ t: 'raid', to: R.target, p: R.t }); }
    if (R.t >= SP.RAID.time && !R.claimed) { R.claimed = true; R.claimAt = performance.now(); SKY.send({ t: 'claim', to: R.target }); }
    if (R.claimed && performance.now() - R.claimAt > 4000) { FL.raid = null; FL.raidCd = 3; }
  }

  /* ---- boarding a pirate ---- */
  function startBoarding(id) {
    const f = FL && FL.f, p = f && f.pirates.find(q => q.id === id);
    if (!p || FL.boarding || !SP.battleView) return;
    if (!D.crew.some(c => c.n > 0)) {
      pop('You have no crew to board with!', '#ffb0a0'); logLine('No crew. Sign some on in port before we try that.');
      p.boardAsked = false; p.boardT = -4; return;
    }
    FL.boarding = id; f.boarding = true; Z.fly({ on: false, air: 0, storm: 0 }); for (const k in keys) keys[k] = false;
    const K = SP.SHIPKINDS[p.kind] || SP.SHIPKINDS.sloop;
    /* your escorts' crews come across too */
    const marines = f.escorts.filter(e => e.alive).map(e => { const k2 = SP.SHIPKINDS[e.kind] || SP.SHIPKINDS.sloop; return { type: e.lvl >= 4 ? 'rigger' : 'deckhand', n: k2.crew * 2 + (e.lvl || 1), escort: true }; });
    const BS = SP.Battle.create({ mine: D.crew.map(c => ({ type: c.type, n: c.n })).concat(marines), theirs: p.crew, parts: D.parts, seed: p.seed + D.flights, captainName: p.captain });
    const F2 = SP.FACTIONS[p.faction] || SP.FACTIONS.dusk;
    SP.battleView.open({ S: BS, title: 'Boarding ' + theShip(p.ship) + ': ' + p.captain + (p.wanted ? ' (wanted!)' : ''), foeName: p.captain, foeShip: p.ship, foeSail: F2.sail, foeHull: p.faction === 'ghost' ? '#3a4a5a' : p.faction === 'smug' ? '#4a3420' : '#3a2a34',
      onEnd: r => endBoarding(p, K, BS, r) });
  }
  function endBoarding(p, K, BS, r) {
    if (!FL) return;
    const f = FL.f, notes = [];
    D.crew = SP.Battle.survivors(BS, 'A');
    if (r.joiners) { if (addCrew(r.joiners.type, r.joiners.n)) notes.push(r.joiners.n + ' ' + SP.UNITS[r.joiners.type].short + ' sign on'); else notes.push('no room on deck for the ones who wanted to sign on'); }
    if (r.won) {
      SP.resolveBoard(f, p.id, true);
      D.battles.won++; D.battles.captured++;
      let loot = Math.round((K.hull * 0.8 + rank() * 20) * (p.wanted ? 1.5 : 1));
      if (!r.take) loot += Math.round(K.hull * 1.2);
      D.coins += loot; notes.unshift('+' + loot + ' coins of loot');
      addRep(p.wanted ? 4 : 3, 'a pirate taken');
      if (p.bountyId) { const w = D.wanted.find(x => x.id === p.bountyId); if (w) { w.done = true; notes.push('the bounty on ' + w.captain + ' is yours to claim at any port'); } }
      if (r.take) {
        if (D.ships.length >= SHIP_MAX) notes.push('but your fleet is full: she is sold to the breakers for ' + Math.round(K.hull * 2.5) + ' coins'), D.coins += Math.round(K.hull * 2.5);
        else {
          const capt = CAPTAINS.filter(c => !D.ships.some(sh => sh.captain === c))[0] || 'Mate ' + (D.ships.length + 1);
          D.ships.push({ id: 's' + Date.now().toString(36), name: p.ship, kind: p.kind, captain: capt, lvl: 1, xp: 0, role: 'docked', taken: now() });
          notes.push(theShip(p.ship) + ' joins your fleet under Captain ' + capt + ' (set her to work in port)');
        }
      }
      f.ship.vx += 60; logLine('She is ours. ' + notes.join('; ') + '.');
      pop('Victory!', '#ffe2a0');
    } else {
      SP.resolveBoard(f, p.id, false);
      if (r.fled) { D.battles.fled++; f.ship.hull = Math.max(1, f.ship.hull - f.S.hullMax * 0.08); logLine('We cut the vines and pulled clear.'); }
      else {
        D.battles.lost++;
        f.ship.hull = Math.max(1, f.ship.hull - f.S.hullMax * 0.15);
        if (D.hold.length) { const j = D.hold.splice(Math.floor(Math.random() * D.hold.length), 1)[0]; notes.push('they took ' + j.what + ' out of the hold'); f.cargo = D.hold.length; }
        logLine('Beaten back. ' + (notes.join('; ') || 'They let us go with our lives') + '.');
      }
      pop(r.fled ? 'Cut loose' : 'Beaten back…', '#ffb0a0');
    }
    if (notes.length) toast(notes.join(' · '));
    FL.boarding = null; f.boarding = false;
    save();
  }

  /* the loop */
  let last = performance.now();
  const perf = []; let lastReal = 0, miniN = 0, slow = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t;
    if (MAP.open) drawMap(t / 1000); else if (!FL) portView(t);
    if (SKY) SKY.smooth(dt);
    if (!FL) return;
    const real = (t - lastReal) / 1000; lastReal = t; if (real < 0.5 && !document.hidden) perf.push(real);
    /* too slow for this machine? step down gently: first the small touches, then the size of the sky picture, and last of all the plain painted sky */
    if (perf.length >= 24 && perf.reduce((a, b) => a + b, 0) > 1.3) { const a = perf.sort((x, y) => x - y)[Math.floor(perf.length * 0.6)]; perf.length = 0; slow = a > 0.0215 ? slow + (a > 0.045 ? 2 : 1) : 0; if (slow > 1) { slow = 0; if (!A.lowFx) { A.lowFx = true; if (DPR > 1.25) resize(); } else if (SP.space && SP.space.ok && !SP.space.easier() && !SP.space.full && a > 0.045) SP.space.stop(); } }
    const f = FL.f;
    const mapPause = MAP.open && !online();
    if (!FL.paused && !FL.ended && !mapPause && !FL.boarding) {
      input.turn = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
      input.thrust = !!(keys.arrowup || keys.w);
      input.brake = !!(keys.arrowdown || keys.s) || touchBrake;
      if (keys.f || touchFire) input.fire = true;
      input.aim = null;
      if (pointer && FL.view) {
        const sx = FL.view.SX(f.ship.x), sy = FL.view.SY(f.ship.y);
        const dx = pointer.x - sx, dy = pointer.y - sy;
        if (Math.hypot(dx, dy) > 18) { input.aim = Math.atan2(dy, dx); input.thrust = Math.abs(SP.angDiff(f.ship.ang, input.aim)) < 1.2; }
      }
      if (window.FlakePad && window.FlakePad.active) { const g = stick(0), q = stick(1); if (g) input.aim = Math.atan2(g[1], g[0]); peekTo = q ? [q[0] * W * 0.24, q[1] * H * 0.24] : [0, 0]; }
      SP.tick(f, dt, input);
      /* in the shared sky everyone's worlds must agree: keep this flight on the sky clock */
      if (online() && Math.abs(now() - f.T) > 0.6) f.T0 += now() - f.T;
      { const P = SP.pull(f, f.ship.x, f.ship.y), sp = Math.hypot(f.ship.vx, f.ship.vy); Z.fly({ on: true, thrust: f.ship.thrusting, boost: f.ship.boostT > 0, air: Math.min(1, sp / 900) * (0.35 + 0.65 * Math.max(0, 1 - P.alt / 900)), storm: f.inStorm ? 1 : 0 }); }
      f.events.forEach(ev => {
        A.event(ev, f);
        if (BUZZ[ev.t]) buzz(BUZZ[ev.t][0], ev.t === 'hit' ? Math.min(1, 0.35 + ev.n / 30) : BUZZ[ev.t][1]);
        if (ev.t === 'log') logLine(ev.text);
        else if (ev.t === 'hit') SFX.hit(ev.n); else if (ev.t === 'boost') SFX.boost(); else if (ev.t === 'lash') { SFX.lash(); lashRaiders(); }
        else if (ev.t === 'pop') SFX.pop(); else if (ev.t === 'mcfly') SFX.mcfly(); else if (ev.t === 'screech') SFX.screech();
        else if (ev.t === 'bolt' && Math.hypot(ev.x - f.ship.x, ev.y - f.ship.y) < 900) SFX.bolt();
        else if (ev.t === 'rescue') { SFX.dock(); pop('Rescued! +' + ev.coins, '#ffd890'); }
        else if (ev.t === 'sling') { SFX.mcfly(); pop('Slingshot!', '#a8e8ff'); }
        else if (ev.t === 'karn') { SFX.karn(); pop('A world on no chart…', '#ffe0a0'); }
        else if (ev.t === 'fire') SFX.cannon();
        else if (ev.t === 'touch') SFX.touch();
        else if (ev.t === 'wreck') SFX.wreck();
        else if (ev.t === 'shotHit') SFX.thud();
        else if (ev.t === 'ram') { SFX.hit(8); pop('Rammed!', '#ffb0a0'); }
        else if (ev.t === 'pirate') { const p = f.pirates.find(q => q.id === ev.id); if (p) { SFX.alarm(); pop((p.wanted ? 'Wanted: ' : '') + p.captain + ' of ' + theShip(p.ship) + '!', '#ff8a7a'); } }
        else if (ev.t === 'struck') { const p = f.pirates.find(q => q.id === ev.id); SFX.dock(); pop('She strikes her colours!', '#ffe2a0'); if (p) logLine(cap(theShip(p.ship)) + ' is struck. Hold alongside her and we board.'); D.ships.filter(sh => sh.role === 'escort').forEach(sh => { if (f.escorts.some(e => e.id === sh.id && e.alive)) giveXp(sh, 2); }); }
        else if (ev.t === 'escortDown') { const sh = D.ships.find(x => x.id === ev.id); if (sh) { sh.downUntil = now() + SP.DAY / 2; sh.role = 'docked'; save(); } pop(cap(theShip(ev.name)) + ' is out of the fight!', '#ffb0a0'); }
        else if (ev.t === 'board') startBoarding(ev.id);
      });
      f.events.length = 0;
      if (online()) {
        stepRaid(dt);
        if (t - FL.sentAt > NET.SEND_MS) { FL.sentAt = t; SKY.sendShip(f, D.hold.length, FL.raid ? FL.raid.target : '', myName()); }
      }
      A.stepParts(dt, f);
      if ((f.docked || f.wrecked) && !FL.ended) FL.ended = t + (f.wrecked ? 1800 : 1100);
      if (FL.logT > 0) { FL.logT -= dt; if (FL.logT <= 0) $('log').classList.add('hidden'); }
      if (FL.raidedBy && t - FL.raidedAt > 1500) { FL.raidedBy = null; FL.alarmed = false; }
    }
    if (FL.ended && t > FL.ended) { endFlight(); return; }
    if (FL.ended) A.stepParts(dt, f);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const marks = new Set(D.hold.map(j => j.to));
    const targets = D.hold.map(j => ({ port: j.to, label: SP.port(j.to).name }));
    D.route.forEach((id, i) => { if (!marks.has(id)) targets.push({ port: id, label: (i + 1) + ' · ' + SP.port(id).name, color: '#9fe0ff' }); });
    f.skiffs.forEach(k => { if (!k.saved && Math.hypot(k.x - f.ship.x, k.y - f.ship.y) < 4500) targets.push({ x: k.x, y: k.y, label: 'Distress', color: '#ff8a7a' }); });
    f.pirates.forEach(p => { if (p.state === 'gone') return; const d = Math.hypot(p.x - f.ship.x, p.y - f.ship.y); if (d < (p.wanted ? 9000 : 3600)) targets.push({ x: p.x, y: p.y, label: p.state === 'struck' ? 'Struck: board her!' : p.wanted ? 'WANTED: ' + p.captain : SP.FACTIONS[p.faction].name, color: p.state === 'struck' ? '#ffe2a0' : '#ff6a6a' }); });
    const others = SKY && online() ? SKY.flying().filter(p => p.x != null).map(p => ({ key: p.key, x: p.x, y: p.y, ang: p.ang || 0, vx: p.vx || 0, vy: p.vy || 0, th: p.net && p.net.th, name: p.name, color: p.color, cargo: p.net && p.net.h, raidingMe: p.net && p.net.r === myKey(), mine: FL.raid && FL.raid.target === p.key })) : [];
    const fleet = routeShips().map(sh => { const q = SP.fleetPos(sh, f.T, f.bodies); return q ? Object.assign(q, { name: sh.crew }) : null; }).filter(Boolean);
    { const q = Math.min(1, dt * 7); A.peek[0] += (peekTo[0] - A.peek[0]) * q; A.peek[1] += (peekTo[1] - A.peek[1]) * q; }
    FL.view = A.draw(ctx, W, H, f, t / 1000, { marks, targets, braking: input.brake, others, fleet, raid: FL.raid ? FL.raid.t / SP.RAID.time : 0 });
    if (!A.lowFx || miniN++ % 5 === 0) A.minimap(mctx, mini.width, mini.height, f, Array.from(marks), others, fleet);
    hud(f);
  }
  const BUZZ = { hit: [200, 0.6], boost: [240, 0.5], lash: [70, 0.3], fire: [90, 0.45], shotHit: [60, 0.25], ram: [320, 1], struck: [260, 0.6], dock: [160, 0.4], touch: [110, 0.35], wreck: [700, 1], bolt: [160, 0.5], sling: [160, 0.35], rescue: [160, 0.35] };
  let peekTo = [0, 0]; A.peek = [0, 0];
  function lashRaiders() {
    if (!online() || !FL) return;
    const s = FL.f.ship, reach = FL.f.S.lash + 60;
    Object.keys(SKY.raids).forEach(k => {
      const p = SKY.pilots[k];
      if (p && p.x != null && Math.hypot(p.x - s.x, p.y - s.y) < reach) { SKY.send({ t: 'cut', to: k }); delete SKY.raids[k]; D.raids.cut++; save(); pop('Cut loose!', '#b8f090'); say('cut'); FL.raidedBy = null; FL.alarmed = false; }
    });
  }
  function pop(text, col) {
    const p = el('div', { cls: 'pop', text }); p.style.color = col; $('hud').appendChild(p);
    setTimeout(() => p.remove(), 1500);
  }
  const HUDV = {};
  function hud(f) {
    const s = f.ship, Sh = f.S, T = f.T;
    const set = (id, v) => { if (HUDV[id] !== v) { HUDV[id] = v; $(id).textContent = v; } }, hk = Math.max(0, s.hull / Sh.hullMax), ht = Math.max(0, s.heat / Sh.heatMax);
    $('hHull').style.width = Math.round(hk * 100) + '%'; set('hHullN', String(Math.round(s.hull)));
    $('hHeat').style.width = Math.round(ht * 100) + '%'; set('hHeatN', Math.round(ht * 100) + '%');
    $('hHeatBar').classList.toggle('low', ht < 0.2); $('hHullBar').classList.toggle('low', hk < 0.3);
    const P = SP.pull(f, s.x, s.y);
    set('hSpeed', Math.round(Math.hypot(s.vx, s.vy) / 40 * 3.6) + ' km/h');
    set('hAlt', s.grounded ? 'on ' + P.near.name : Math.round(Math.max(0, P.alt - SP.SHIP_R) / 40) + ' m over ' + P.near.name);
    const la = A.landing; set('hLand', la ? (la.ok ? '● Gentle enough to land' : la.near ? '● Nearly: ease off a little' : '● Too fast to land') : ''); $('hLand').className = la ? la.ok ? 'ok' : la.near ? 'near' : 'fast' : '';
    /* the clock, and when things are due */
    const due = D.hold.slice().sort((a, b) => dueOf(a) - dueOf(b)).slice(0, 3).map(j => { const left = dueOf(j) - T; return '<div class="' + (left < 0 ? 'late' : left < 30 ? 'soon' : '') + '">' + SP.JOBS[j.kind].icon + ' <span>' + SP.port(j.to).name.replace(/^the /, '') + '</span><b>' + (left < 0 ? 'late' : SP.mmss(left)) + '</b></div>'; }).join('') || '<div class="muted">Nothing due</div>', ck = SP.clockOf(T) + ' <small>day ' + SP.skyDay(T) + '</small>';
    if (HUDV.due !== due) { HUDV.due = due; $('ckDue').innerHTML = due; } if (HUDV.ck !== ck) { HUDV.ck = ck; $('ckTime').innerHTML = ck; }
    $('hLash').classList.toggle('ready', s.lashCd <= 0);
    $('hFire').classList.toggle('ready', !(s.cannonCd > 0));
    set('hCrew', '⚔ ' + D.crew.reduce((n, c) => n + c.n, 0) + ' crew');
    $('tLash').classList.toggle('ready', s.lashCd <= 0);
    const target = online() && !FL.raid && FL.raidCd <= 0 ? raidTarget() : null;
    $('tRaid').classList.toggle('hidden', !online());
    $('tRaid').classList.toggle('ready', !!target);
    $('hRaid').textContent = !online() ? '' : FL.raid ? 'Raiding… ' + Math.min(100, Math.round(FL.raid.t / SP.RAID.time * 100)) + '%' : target ? (padOn() ? '△' : 'R') + ': raid ' + target.name + ' (' + target.net.h + ' in the hold)' : '';
    let msg = '';
    if (f.docked) msg = 'Docked: ' + SP.port(f.docked).name;
    else if (f.wrecked) msg = 'The hull is gone';
    else if (FL.raidedBy) msg = ((SKY && SKY.pilots[FL.raidedBy] && SKY.pilots[FL.raidedBy].name) || 'Someone') + ' is raiding your hold! Lash (' + (padOn() ? '□' : 'E') + ') to cut them off!';
    else if (s.grounded && f.t < 3) msg = padOn() ? 'Hold R2 to lift off' : touchy ? 'Hold above the ship to lift off' : 'Hold ↑ to lift off';
    else { const k = f.skiffs.find(k => !k.saved && k.hold > 0); if (k) msg = 'Towing… ' + Math.round(k.hold / 1.6 * 100) + '%'; const b = f.pirates.find(p => p.state === 'struck' && p.boardT > 0); if (b && !FL.boarding) msg = 'Hold alongside… vines across ' + Math.min(100, Math.round(b.boardT * 100)) + '%'; }
    const m = $('hMsg'); m.textContent = msg; m.classList.toggle('hidden', !msg); m.classList.toggle('alarm', !!FL.raidedBy);
  }

  function resize() {
    DPR = Math.min(A.lowFx ? 1.25 : 2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const ms = Math.round(Math.min(168, Math.max(92, W * 0.12)));
    mini.width = ms * 2; mini.height = ms * 2; mini.style.width = ms + 'px'; mini.style.height = ms + 'px';
    if (SP.space) SP.space.resize(W, H, DPR);
    if (MAP.open) resizeMap();
  }
  window.addEventListener('resize', resize);
  /* the minimap draws in its own pixels */
  const mm = A.minimap;
  A.minimap = (c, w, h, f, m, o, fl) => { c.setTransform(1, 0, 0, 1, 0, 0); mm(c, w, h, f, m, o, fl); };

  /* ================= boot ================= */
  if (SP.space) SP.space.init($('space'));
  resize();
  requestAnimationFrame(frame);
  ui.appendChild(el('p', { cls: 'center muted', text: 'Warming the seed…' }));
  SAVE.ready.then(d => {
    D = d;
    const b = blank();
    Object.keys(b).forEach(k => { if (D[k] == null) D[k] = b[k]; });
    /* saves from before the sky clock: jobs in the hold start their clocks now */
    const T = now();
    D.hold.forEach(j => { if (!j.taken || j.taken < 1e6 || j.taken > T + 60) j.taken = T; if (j.par < 40) j.par = j.par + 45; });
    if (!SP.port(D.at)) D.at = 'rakar';
    if (D.parts.cannon == null) D.parts.cannon = 1;
    if (!D.battles.bounties) D.battles = Object.assign(blank().battles, D.battles);
    if (SAVE.banned) { screen('Stryx Pilot', [el('div', { cls: 'card', text: SAVE.banned })]); return; }
    portScreen();
    skyConnect();
  });
  window.addEventListener('pagehide', () => { if (SKY) SKY.close(); });
  window.SP_GAME = { ask, tab: t => { PTAB = t; portScreen(); }, get D() { return D; }, get FL() { return FL; }, get SKY() { return SKY; }, fly, portScreen, input, openMap, closeMap, startRaid, skyConnect };
})();

// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   LITTLE DUNGEON — js/ld_ui.js
   The shared pieces of the new screens: the living stage behind
   everything, card faces, hints, sheets that slide in, the top
   bar and the sounds. The rules, saves and co-op still come from
   the shared engine; nothing here changes a number.
   ============================================================ */
(function () {
  'use strict';
  const D = DYA.piaData, EN = DYA.piaEngine, R = DYA.piaRun, S = DYA.piaSession, U = DYA.util, G = DYA.state, UI = DYA.ui;
  const LD = window.LD, BE = LD.beasts, SN = LD.scene, X = LD.ui = {}, el = U.el, ic = LD.icon, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  X.sfx = n => { try { DYA.audio && DYA.audio.play(n); } catch (e) { /* silent */ } };
  X.buzz = (ms, k) => { if (window.FlakePad && document.body.classList.contains('fpad-on')) FlakePad.rumble(ms, k); };
  X.me = run => R.player(run, S.myId) || run.players[0];
  X.tall = () => innerHeight > innerWidth * 1.05;
  X.btn = (label, icon, fn, cls) => { const b = el('button', { cls: 'ld-btn ' + (cls || ''), html: (icon ? ic(icon, 20) : '') + '<span>' + U.esc(label) + '</span>' }); b.type = 'button'; b.addEventListener('mouseenter', () => X.sfx('hover')); b.onclick = e => { X.sfx('click'); fn(e); }; return b; };

  /* ================= the stage ================= */
  const ST = X.stage = { place: null, want: null, draw: null, shake: 0, t: 0, W: 0, H: 0 };
  let raf = 0, last = 0, slow = 0, cur = null;
  X.open = function (root, cls) {
    document.body.classList.add('ld'); X.hideTip(); SN.calm = LD.calm();
    const scr = el('div', { cls: 'screen ld-screen ' + (cls || '') }), c = el('canvas', { cls: 'ld-stage' }), veil = el('div', { cls: 'ld-veil' }), ui = el('div', { cls: 'ld-ui' }); scr.append(c, ui, veil); root.appendChild(scr); cur = { scr, c, g: c.getContext('2d'), veil, ui }; ST.draw = null; ST.c = c; fit(); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); return cur;
  };
  X.close = function () { cancelAnimationFrame(raf); raf = 0; cur = null; ST.draw = null; X.hideTip(); };
  function fit() { if (!cur) return; ST.W = innerWidth; ST.H = innerHeight; ST.k = SN.low ? 1 : Math.min(ST.W > 1500 ? 1 : 1.6, window.devicePixelRatio || 1); cur.c.width = ST.W * ST.k; cur.c.height = ST.H * ST.k; if (ST.want) paintPlace(true); }
  let fitT = 0; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { fit(); if (X.onResize && cur) X.onResize(); }, 120); });
  /* ask for a place: the veil covers the moment it takes to paint */
  X.go = function (world, kind, n, o) { const k = [world, kind, n, JSON.stringify(o || {})].join('|'); if (ST.want && ST.wantKey === k && ST.place) return; ST.want = { world, kind, n, o }; ST.wantKey = k; paintPlace(); };
  function paintPlace(now) { if (!cur) return; const mine = cur, w = ST.want, go = () => { if (cur !== mine || ST.want !== w) return; ST.place = SN.get(w.world, w.kind, ST.W, ST.H, w.n, w.o); mine.veil.classList.remove('on'); if (X.onPlace) X.onPlace(); }; if (now) { go(); return; } mine.veil.classList.add('on'); setTimeout(go, ST.place ? 170 : 30); }
  function loop(now) {
    raf = requestAnimationFrame(loop); if (!cur || document.hidden) return; const dt = Math.min(0.05, (now - last) / 1000), real = now - last; if (real < 15) return; last = now; ST.t += dt; const g = cur.g, k = ST.k; work(); if (!ST.place) return;
    slow = slow * 0.96 + real * 0.04; if (!SN.low && slow > 44 && ST.t > 6) { SN.low = true; }
    g.setTransform(k, 0, 0, k, 0, 0); let sx = 0, sy = 0; if (ST.shake > 0) { ST.shake = Math.max(0, ST.shake - dt * 2.6); if (!SN.calm) { const a = ST.shake * ST.shake * 15; sx = Math.sin(now * 0.09) * a; sy = Math.cos(now * 0.11) * a * 0.7; } }
    const z = 1.015; g.save(); g.translate(ST.W / 2 + sx, ST.H / 2 + sy); g.scale(z, z); g.translate(-ST.W / 2, -ST.H / 2); g.drawImage(ST.place.base, 0, 0, ST.W, ST.H); SN.live(g, ST.place, ST.t); if (ST.draw) ST.draw(g, ST.t, dt, ST.place); SN.live(g, ST.place, ST.t, true); g.restore(); if (ST.over) ST.over(g, ST.t, dt, ST.place);
  }
  /* small paintings are made one at a time between frames */
  const jobs = []; function work() { if (!jobs.length) return; const t = performance.now(); do { const j = jobs.shift(); if (j.c.isConnected || j.keep) { try { j.f(); } catch (e) { console.error(e); } } } while (jobs.length && performance.now() - t < 12); } X.job = (c, f, keep) => jobs.push({ c, f, keep });
  X.fig = (sp, side, o) => BE.get(sp, Object.assign({ side, L: ST.place.KL, key: ST.place.KL.key, q: SN.low ? 1 : 1.3 }, o || {}));
  X.shadow = function (g, x, y, w, L, a) { g.save(); g.translate(x - L.dir * w * 0.16, y); g.scale(w * 0.62, Math.max(4, w * 0.12)); g.globalAlpha = a == null ? 1 : a; g.drawImage(shade(), -1, -1, 2, 2); g.restore(); };
  let sh = null; function shade() { if (sh) return sh; sh = FX.canvas(64, 64); const g = sh.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(6,5,12,.72)'); q.addColorStop(0.55, 'rgba(6,5,12,.42)'); q.addColorStop(1, 'rgba(6,5,12,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return sh; }
  /* one hero drawn on its own little canvas (tabs, lobby) */
  X.portrait = function (gid, w, h, zoom) { const c = el('canvas', { cls: 'ld-port' }); c.width = w * 1.5; c.height = h * 1.5; c.style.width = w + 'px'; c.style.height = h + 'px'; X.job(c, () => { const gd = D.guardian(gid), L = SN.kinder(SN.light({ Su: 'velki', Ular: 'xikia', Eldi: 'xikia', Fti: 'leotik' }[gd.element], 'home')), f = BE.get(gd.avatar, { side: 1, L, key: L.key, q: 1.3, guardian: gid }), g = c.getContext('2d'), s = h * 1.5 / f.h * (zoom || 1.35); const E = LD.ELEMENT[gd.element], q = g.createRadialGradient(c.width / 2, c.height * 0.4, 4, c.width / 2, c.height / 2, c.width * 0.8); q.addColorStop(0, E[0]); q.addColorStop(1, E[2]); g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height * 0.10 + f.h * s); g.scale(s, s); BE.draw(g, f, 1.2, {}); c.classList.add('in'); }, true); return c; };

  /* ================= hints ================= */
  let tip = null; X.showTip = h => { if (!tip) { tip = el('div', { cls: 'ld-tip' }); document.body.appendChild(tip); } tip.innerHTML = h; tip.style.display = 'block'; };
  X.moveTip = (x, y) => { if (!tip) return; const w = tip.offsetWidth, h = tip.offsetHeight; let a = x + 16, b = y + 16; if (a + w > innerWidth - 8) a = x - w - 14; if (b + h > innerHeight - 8) b = y - h - 14; tip.style.left = clamp(a, 6, innerWidth - w - 6) + 'px'; tip.style.top = Math.max(6, b) + 'px'; };
  X.hideTip = () => { if (tip) tip.style.display = 'none'; };
  X.tip = function (n, fn) {
    const html = () => typeof fn === 'function' ? fn() : fn; n._tip = html; const show = (x, y) => { const h = html(); if (h) { X.showTip(h); X.moveTip(x, y); } };
    n.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(e.clientX, e.clientY); }); n.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') X.moveTip(e.clientX, e.clientY); }); n.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') X.hideTip(); });
    let lp = 0, held = false, sx = 0, sy = 0; n.addEventListener('touchstart', e => { const t = e.touches[0]; if (!t) return; sx = t.clientX; sy = t.clientY; held = false; clearTimeout(lp); lp = setTimeout(() => { held = true; show(sx, sy - 40); }, 350); }, { passive: true });
    n.addEventListener('touchmove', e => { const t = e.touches[0]; if (t && Math.hypot(t.clientX - sx, t.clientY - sy) > 10) clearTimeout(lp); }, { passive: true }); n.addEventListener('touchend', () => { clearTimeout(lp); if (held) setTimeout(X.hideTip, 1800); }); n.addEventListener('touchcancel', () => clearTimeout(lp));
    n.addEventListener('click', e => { if (held) { e.preventDefault(); e.stopImmediatePropagation(); held = false; } }, true);
  };
  const GL = X.GLOSS = {
    vaelk: ['Vaelk', 'Your energy for the turn. Cards cost Vaelk to play; it refills at the start of each of your turns.'], block: ['Block', 'Absorbs incoming damage. Whatever is left is lost at the start of your next turn.'],
    poison: ['Poison', 'At the start of its turn the bearer loses HP equal to its Poison, then the Poison drops by 1.'], vuln: ['Vulnerable', 'Takes 50% more damage from attacks. Drops by 1 at the end of each of its turns.'],
    weak: ['Weak', 'Deals 25% less attack damage. Drops by 1 at the end of each of its turns.'], str: ['Strength', 'Adds its value to the damage of every attack the bearer makes.'], dex: ['Dexterity', 'Adds its value to the Block you gain from cards.'],
    regen: ['Regen', 'Heals HP equal to its value at the start of the turn, then drops by 1.'], taunt: ['Taunt', 'Foes must strike this called creature before they can reach your Guardians.'], lifesteal: ['Lifesteal', 'Heals you for the damage this attack deals.'],
  };
  X.tipBox = (title, body, icon) => '<div class="tt">' + (icon ? ic(icon, 18) + ' ' : '') + U.esc(title) + '</div><div>' + body + '</div>';
  X.statusTip = (k, v) => GL[k] ? X.tipBox(GL[k][0] + (v != null ? ' ' + v : ''), U.esc(GL[k][1]), k) : '';
  const SUM = c => c.summon ? [].concat(c.summon) : [];
  X.summons = c => SUM(c).map(k => D.summonDef(k)).filter(Boolean);
  function words(c) { const e = c.e || {}, o = [], a = k => { if (!o.includes(k)) o.push(k); }; if (e.block || e.blockAllies || e.bonusIfBlock) a('block'); if (e.poison || e.poisonAll || e.detonatePoison) a('poison'); ['vuln', 'weak', 'dex', 'regen', 'lifesteal'].forEach(k => { if (e[k]) a(k); }); if (e.str || e.strAllies) a('str'); return o; }
  X.cardTip = function (c) {
    let h = ''; X.summons(c).forEach(s => { const p = ['<b>' + s.hp + '</b> HP']; if (s.dmg) p.push('hits <b>' + s.dmg + '</b>'); if (s.block) p.push('gives <b>' + s.block + '</b> Block each turn'); if (s.healAlly) p.push('heals <b>' + s.healAlly + '</b> each turn'); if (s.poison) p.push('applies <b>' + s.poison + '</b> Poison'); if (s.taunt) p.push('taunts'); h += '<div class="tk"><b class="k">Calls ' + U.esc(s.name) + ':</b> ' + p.join(', ') + '.</div>'; });
    words(c).forEach(k => { h += '<div class="tk"><b class="k">' + GL[k][0] + ':</b> ' + U.esc(GL[k][1]) + '</div>'; }); return h ? '<div class="tt">' + U.esc(c.name) + '</div>' + h : '';
  };
  const UP = { damage: 'Damage', hits: 'Hits', block: 'Block', draw: 'Draw', energy: 'Vaelk', heal: 'Heal', poison: 'Poison', poisonAll: 'Poison (all)', vuln: 'Vulnerable', weak: 'Weak', str: 'Strength', dex: 'Dexterity', regen: 'Regen', blockAllies: 'Ally Block', strAllies: 'Ally Strength', bonusIfBlock: 'Bonus (if Block)', bonusBlockIfDex: 'Bonus Block (if Dex)', amount: 'Power', poisonGrowth: 'Poison/turn', strGrowth: 'Strength/turn', allyGrowth: 'Ally growth', lifesteal: 'Lifesteal', detonatePoison: 'Detonate' };
  X.upgradeText = function (id) { const b = D.card(id); if (!b || !b.upgrade) return ''; const u = b.upgrade, be = b.e || {}, ue = u.e || {}, p = []; if (u.cost != null && u.cost !== (b.cost || 0)) p.push('Cost <b>' + (b.cost || 0) + ' → ' + u.cost + '</b>'); for (const k in ue) if (be[k] !== ue[k] && typeof ue[k] === 'number') p.push((UP[k] || k) + ' <b>' + (be[k] != null ? be[k] : 0) + ' → ' + ue[k] + '</b>'); if (u.summonBonus) { const s = u.summonBonus, t = []; if (s.hp) t.push('+' + s.hp + ' HP'); if (s.dmg) t.push('+' + s.dmg + ' Strike'); if (s.healAlly) t.push('+' + s.healAlly + ' heal'); p.push('Creature ' + t.join(', ')); } return p.length ? p.join('<br>') : 'Sharper in every way.'; };

  /* ================= a card ================= */
  X.needsTarget = c => { if (c.type === 'summon') return false; const e = c.e || {}; if (e.aoe || e.poisonAll || e.detonatePoison || c.target === 'allEnemies' || c.target === 'self') return false; return !!(e.damage || e.poison || e.vuln || e.weak); };
  const TYPE = { attack: 'sword', skill: 'shield', power: 'ward', summon: 'plus' };
  const mark = t => U.esc(t).replace(/\b(\d+)\b/g, '<b>$1</b>').replace(/\b(Block|Poison|Vulnerable|Weak|Strength|Dexterity|Regen|Vaelk|taunts?|Taunts?|Strike)\b/g, '<i>$1</i>');
  X.card = function (c, o) {
    o = o || {}; const el0 = el('div', { cls: 'ld-card t-' + c.type + ' r-' + (c.rarity || 'starter') + ' e-' + SN.element(c) + (c.upg ? ' upg' : '') + (o.cls ? ' ' + o.cls : '') }), art = el('canvas', { cls: 'art' }); art.width = 300; art.height = 200;
    const len = (c.text || '').length; el0.innerHTML = '<div class="face"><div class="frame"></div></div>'; const f = el0.firstChild; f.appendChild(art); f.insertAdjacentHTML('beforeend', '<div class="cost">' + (o.cost != null ? o.cost : c.cost || 0) + '</div><div class="nm' + (c.name.length > 15 ? ' sm' : '') + '"><span>' + U.esc(c.name) + (c.upg ? '+' : '') + '</span></div><div class="ty">' + ic(TYPE[c.type] || 'ward', 12) + c.type + '</div><div class="tx' + (len > 78 ? ' xs' : len > 48 ? ' sm' : '') + '"><span>' + mark(c.text || '') + '</span></div><div class="sheen"></div>');
    X.job(art, () => { const sm = X.summons(c).map(s => s.species), run = S.run, who = run && X.me(run) ? X.me(run).guardianId : 'tanoc'; art.getContext('2d').drawImage(SN.cardArt(c, who, sm), 0, 0); art.classList.add('in'); }, true); if (!o.quiet) X.tip(el0, () => o.tip ? o.tip() : X.cardTip(c)); return el0;
  };
  X.still = (id, o) => { const c = D.card(id); if (o && o.upg) { const m = EN.mergedCard({ id, upg: true }); return X.card(m, o); } return X.card(c, o); };
  X.pick = function (n, fn, label) { n.classList.add('pick'); n.tabIndex = 0; n.setAttribute('role', 'button'); if (label) n.setAttribute('aria-label', label); n.addEventListener('mouseenter', () => X.sfx('hover')); n.addEventListener('click', () => { X.sfx('click'); fn(); }); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); n.click(); } }); return n; };

  /* ================= sheets ================= */
  X.sheet = function (title, body, o) { o = o || {}; X.hideTip(); const w = el('div', { cls: 'ld-sheet ' + (o.cls || '') }), old = document.activeElement; w.appendChild(el('h2', { text: title })); w.appendChild(body); const m = UI.modal(w), back = w.closest('.modal-back'); if (back) back.classList.add('ld-back'); const foot = el('div', { cls: 'ld-foot' }), shut = () => { X.hideTip(); m.close(); if (X.sheetNow && X.sheetNow.m === m) X.sheetNow = null; if (old && old.isConnected && old.focus) old.focus({ preventScroll: true }); }; (o.buttons || []).forEach(b => foot.appendChild(X.btn(b[0], b[1], () => { if (b[3] !== false) shut(); if (b[2]) b[2](); }, b[4]))); if (!o.noClose) foot.appendChild(X.btn(o.closeLabel || 'Close', 'back', shut, 'ghost')); w.appendChild(foot); X.sheetNow = { m, close: shut }; const f = w.querySelector('button,.pick'); if (f) f.focus({ preventScroll: true }); return { close: shut, w }; };
  X.deck = function (run) {
    const me = X.me(run); if (!me) return; const n = {}; me.deck.forEach(c => { const k = c.id + (c.upg ? '+' : ''); (n[k] = n[k] || { id: c.id, upg: c.upg, n: 0 }).n++; }); const list = Object.values(n).sort((a, b) => (D.card(a.id).cost - D.card(b.id).cost) || D.card(a.id).name.localeCompare(D.card(b.id).name)), grid = el('div', { cls: 'ld-cards wrap' });
    list.forEach(i => { const c = X.still(i.id, { upg: i.upg }); if (i.n > 1) c.firstChild.insertAdjacentHTML('beforeend', '<div class="count">×' + i.n + '</div>'); grid.appendChild(c); }); X.sheet('Your deck: ' + me.deck.length + ' cards', grid, { cls: 'wide' });
  };
  X.pause = function (run) {
    const b = el('div', { cls: 'ld-help' }); b.innerHTML = '<div class="kb-hint"><p><b>Mouse</b> Click a card to play it, or drag it onto a foe.</p><p><b>Touch</b> Tap a card to lift it, tap again to play, or drag it onto a foe. Hold anything to read about it.</p><p><b>Keys</b> <kbd>1</kbd> to <kbd>9</kbd> choose a card, <kbd>←</kbd> <kbd>→</kbd> move, <kbd>Enter</kbd> play, <kbd>E</kbd> end turn, <kbd>D</kbd> deck, <kbd>Esc</kbd> back.</p></div><div class="ps-hint"><p><kbd>←</kbd> <kbd>→</kbd> choose a card or a foe</p><p><kbd>✕</kbd> play &nbsp; <kbd>○</kbd> put it back</p><p><kbd>△</kbd> end turn &nbsp; <kbd>□</kbd> deck</p></div>';
    const A = DYA.audio, bt = [['Keep playing', 'next', null]]; if (run) bt.push(['Leave the run', 'home', () => X.leave()]); const s = X.sheet(run ? 'Resting' : 'How to play', b, { buttons: bt, noClose: true }); const snd = X.btn(A.muted.master ? 'Sound is off' : 'Sound is on', A.muted.master ? 'mute' : 'sound', () => { A.setMuted('master', !A.muted.master); snd.innerHTML = ic(A.muted.master ? 'mute' : 'sound', 20) + '<span>Sound is ' + (A.muted.master ? 'off' : 'on') + '</span>'; }, 'ghost'); s.w.querySelector('.ld-foot').appendChild(snd); s.w.appendChild(el('div', { cls: 'copyright', text: '© 2026 Isaac Flake. All Rights Reserved.' }));
  };
  X.leave = function () { const coop = S.run && S.run.mode === 'coop'; X.sheet('Leave the run?', el('p', { text: coop ? 'The run goes on without you.' : 'Your progress is saved. You can pick it up again from the first page.' }), { buttons: [['Leave', 'home', () => { if (coop) DYA.piaCoop.leave(); S.onUpdate = null; UI.show('pia'); }]], closeLabel: 'Stay' }); };
  X.banner = function (text, kind, sub) { document.querySelectorAll('.ld-banner').forEach(n => n.remove()); const n = el('div', { cls: 'ld-banner ' + (kind || '') }, [el('div', { cls: 'bt', text }), sub ? el('div', { cls: 'bs', text: sub }) : null].filter(Boolean)); document.body.appendChild(n); setTimeout(() => n.remove(), kind === 'end' ? 2100 : 1150); };

  /* ================= the bar at the top of a run ================= */
  X.hud = function (run, title) {
    const me = X.me(run), bar = el('div', { cls: 'ld-hud' }), chip = (icon, html, t, fn) => { const c = el('div', { cls: 'chip' + (fn ? ' go' : ''), html: ic(icon, 19) + html }); if (t) X.tip(c, t); if (fn) X.pick(c, fn); bar.appendChild(c); return c; };
    const m = X.btn('', 'gear', () => X.pause(run), 'round'); m.setAttribute('aria-label', 'Menu'); bar.appendChild(m); bar.appendChild(el('div', { cls: 'where', html: '<b>' + U.esc(D.planet(run.planet).name) + '</b><span>' + U.esc(title) + '</span>' })); bar.appendChild(el('div', { cls: 'gap' }));
    const rel = el('div', { cls: 'relics' }); me.relics.forEach(id => { const r = D.relic(id); if (!r) return; const n = el('div', { cls: 'relic', html: ic(id, 24) }); X.tip(n, X.tipBox(r.name, U.esc(r.text), id)); rel.appendChild(n); }); bar.appendChild(rel);
    if (run.diffId) { const d = D.difficulty(run.diffId); chip('skull', '<b>' + d.name + '</b>', X.tipBox(d.name + ' trial', U.esc(d.blurb))).classList.add('opt'); } if (run.campaign && run.campaign.total > 1) chip('map', '<b>' + run.campaign.leg + '</b>/' + run.campaign.total, X.tipBox('Pilgrimage', 'World ' + run.campaign.leg + ' of ' + run.campaign.total + '. Your deck, relics and gold carry between worlds; each world hits harder.')); if (run.mode === 'coop') chip('party', '<b>' + run.players.length + '</b>', X.tipBox('Party', run.players.map(p => U.esc(p.name)).join(', ')));
    const hp = chip('heart', '<b>' + Math.max(0, me.hp) + '</b>/' + me.maxHp, X.tipBox('Health', 'When it reaches 0 your Guardian falls. Rest sites and some cards restore it.', 'heart')); hp.classList.add('hp'); chip('coin', '<b>' + me.gold + '</b>', X.tipBox('Gold', 'Spend it at a merchant.', 'coin')); chip('cards', '<b>' + me.deck.length + '</b>', X.tipBox('Your deck', 'Look through every card you carry.', 'cards'), () => X.deck(run)); return bar;
  };
  X.party = (run, done) => { const r = el('div', { cls: 'ld-party' }); run.players.forEach(p => { const d = done(p); r.appendChild(el('span', { cls: d ? 'done' : '', html: ic(d ? 'check' : 'party', 14) + U.esc(p.name) })); }); return r; };
  X.relicRow = (id, got) => { const r = D.relic(id); return el('div', { cls: 'ld-relic' + (got ? ' got' : ''), html: '<div class="ri">' + ic(id, 44) + '</div><div><b>' + U.esc(r.name) + '</b><span>' + U.esc(r.text) + '</span></div>' }); };
  X.lerp = lerp; X.clamp = clamp; X.TAU = TAU;
})();

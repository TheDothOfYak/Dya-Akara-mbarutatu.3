// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   DYA'AKARA — ui/ui.js
   Screen manager, topbar, toasts/notifications, token card
   components with live animated placeholder art, modals, and
   the loading screen (spinning token coin + lore tips).
   ============================================================ */
(function () {
  'use strict';
  const U = DYA.util, G = DYA.state, SP = DYA.species, SPR = DYA.sprites, TK = DYA.token, L = DYA.lore;

  const UI = {
    root: null,
    current: null,
    currentName: null,
    screens: {},
    animCards: new Set(),   // live token-art canvases
    _animT: 0,
  };

  UI.init = function () {
    UI.root = U.qs('#app');
    /* toast container */
    document.body.appendChild(U.el('div', { id: 'toasts' }));
    /* global animation loop for card art */
    let last = performance.now();
    const gate = U.fpsGate(60);
    function loop(now) {
      requestAnimationFrame(loop);
      if (!UI.animCards.size || !gate(now)) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      UI._animT += dt;
      animateArt(UI._animT, now);
    }
    requestAnimationFrame(loop);
    /* world sim heartbeat */
    setInterval(() => { if (G.me && !G.me.ai) { G.simTick(); G.cleanExpiredRentals(); } }, 20000);
  };

  /* ================= screen management ================= */
  UI.register = function (name, screen) { UI.screens[name] = screen; };

  UI.show = function (name, params) {
    const next = UI.screens[name];
    if (!next) { console.error('no screen', name); return; }
    if (UI.current && UI.current.leave) UI.current.leave();
    UI.root.classList.toggle('same-page', UI.currentName === name);   // a page being refreshed does not slide in again
    UI.root.innerHTML = '';
    if (hoverTip) hoverTip.style.display = 'none';
    UI.current = next; UI.currentName = name;
    next.enter(UI.root, params || {});
    addSealWatermark(name);
    if (DYA.tutorial) DYA.tutorial.onScreen(name, params);
  };

  /* Re-render whatever screen is showing (used when the shared world updates
     live). Never disturbs an active battle/login, and no-ops if nothing shown. */
  const NO_REFRESH = { match: 1, spectate: 1, play: 1, login: 1 };
  UI.refreshCurrent = function () {
    if (!UI.currentName || NO_REFRESH[UI.currentName]) return;
    try { UI.show(UI.currentName); } catch (e) { /* a refresh must never crash the app */ }
  };

  /* the mods layer calls this whenever admin edits (species, balance, text…)
     are applied — repaint the current screen so the change shows live, with
     no manual reload */
  UI.onModsApplied = function () {
    /* if an organizer just marked a species unobtainable, pull it from the
       market on this client immediately (not only on next load) */
    if (DYA.state && DYA.state.delistUnobtainable) { if (DYA.state.delistUnobtainable() > 0) DYA.state.save(); }
    UI.refreshCurrent();
  };

  /* player seal as a faint background on every non-battle screen (§3).
     Battle surfaces (arena + HUD) stay clean. */
  const NO_SEAL_SCREENS = { match: 1, spectate: 1, login: 1 };
  let sealWmCache = null, sealWmKey = '';
  function addSealWatermark(name) {
    if (NO_SEAL_SCREENS[name]) return;
    const me = G.me;
    if (!me || !me.seal || !SPR.drawSeal) return;
    const key = [me.seal.avatarIdx || 0, me.seal.metal || 'gold', me.seal.emblem || 'acorn', (me.seal.patterns || []).join(',')].join('|');
    if (!sealWmCache || sealWmKey !== key) {
      sealWmCache = U.el('canvas', { width: 560, height: 560 });
      SPR.drawSeal(sealWmCache.getContext('2d'), 280, 280, 268, me.seal);
      sealWmKey = key;
    }
    const wm = U.el('div', { cls: 'seal-watermark' });
    const cv = U.el('canvas', { width: 560, height: 560 });
    cv.getContext('2d').drawImage(sealWmCache, 0, 0);
    wm.appendChild(cv);
    UI.root.appendChild(wm);
  }

  /* loading transition with the spinning-coin screen */
  UI.showWithLoading = function (name, params, minMs) {
    UI.loading(true);
    setTimeout(() => { UI.show(name, params); UI.loading(false); }, minMs || 900);
  };

  let loadingEl = null, loadingRAF = 0;
  UI.loading = function (on) {
    if (on && !loadingEl) {
      const cv = U.el('canvas', { width: 220, height: 220 });
      const tip = L.TIPS[Math.floor(Math.random() * L.TIPS.length)];
      loadingEl = U.el('div', { id: 'loadingOverlay' }, [
        cv,
        U.el('div', { cls: 'lo-title', text: "DYA'AKARA" }),
        U.el('div', { cls: 'lo-tip', text: tip }),
      ]);
      document.body.appendChild(loadingEl);
      const ctx = cv.getContext('2d');
      /* cycle through the player's own collection if logged in, else default set */
      let pool;
      if (G.me && Object.keys(G.me.tokens).length) {
        pool = Object.values(G.me.tokens).map(t => SP.get(t.speciesId));
      } else {
        pool = ['gynge', 'rubbermcfly', 'domestic_punk', 'su_naga'].map(id => SP.get(id));
      }
      let idx = 0, t0 = performance.now();
      const gate = U.fpsGate(60);
      function spin(now) {
        if (!loadingEl) return;
        if (!gate(now)) { loadingRAF = requestAnimationFrame(spin); return; }
        const t = (now - t0) / 1000;
        if (t > 2.6) { t0 = now; idx = (idx + 1) % pool.length; } // crossfade to next token
        ctx.clearRect(0, 0, 220, 220);
        ctx.save();
        const fade = t > 2.2 ? (2.6 - t) / 0.4 : t < 0.4 ? t / 0.4 : 1;
        ctx.globalAlpha = Math.max(0.15, fade);
        SPR.drawCoin(ctx, 110, 110, 88, t * 1.9, pool[idx], { spinRate: 1.2 });
        ctx.restore();
        loadingRAF = requestAnimationFrame(spin);
      }
      loadingRAF = requestAnimationFrame(spin);
    } else if (!on && loadingEl) {
      const el = loadingEl; loadingEl = null;
      cancelAnimationFrame(loadingRAF);
      el.style.transition = 'opacity .4s'; el.style.opacity = '0';
      setTimeout(() => el.remove(), 420);
    }
  };

  /* ================= topbar ================= */
  /* the top bar's name and whether it shows Dya'Akara's purse; another game
     built on these screens (Little Dungeon) swaps them before showing a screen */
  UI.brand = { logo: "DYA'AKARA", chips: true };
  UI.topbar = function (opts) {
    opts = opts || {};
    const me = G.me;
    const bar = U.el('div', { cls: 'topbar' });
    bar.appendChild(U.el('div', { cls: 'logo', text: UI.brand.logo, onclick: () => UI.show('menu') }));
    if (opts.title) bar.appendChild(U.el('div', { cls: 'muted', text: '— ' + opts.title }));
    bar.appendChild(U.el('div', { cls: 'spacer' }));
    if (me && UI.brand.chips) {
      const okidTotal = me.okid.reduce((a, b) => a + b, 0);
      bar.appendChild(U.el('span', { cls: 'res-chip', html: '🪙 <b>' + U.fmt(me.gold) + '</b> gold' }));
      bar.appendChild(U.el('span', { cls: 'res-chip', html: '⬡ <b>' + okidTotal + '</b> Okid' }));
      bar.appendChild(U.el('span', { cls: 'res-chip', html: '🧪 <b>' + me.ngakara + '</b> NgAkara' }));
      bar.appendChild(U.el('span', { cls: 'res-chip', html: 'Lv <b>' + me.level + '</b>' }));
      /* notifications bell */
      const bell = U.el('div', { cls: 'bell', html: '🔔' + (me.notifications.length ? '<span class="dot"></span>' : '') });
      bell.onclick = () => UI.toggleNotifPanel();
      bar.appendChild(bell);
      /* avatar */
      const av = U.el('div', { cls: 'avatar-mini' });
      const avc = U.el('canvas', { width: 34, height: 34 });
      SPR.drawAvatar(avc.getContext('2d'), me.avatarIdx, 34);
      av.appendChild(avc);
      av.onclick = () => UI.show('profile');
      bar.appendChild(av);
    }
    UI._topbar = bar;
    return bar;
  };
  UI.refreshTopbar = function () {
    if (UI._topbar && UI._topbar.isConnected) {
      const fresh = UI.topbar({ title: UI._topbarTitle });
      UI._topbar.replaceWith(fresh);
    }
  };

  /* ================= notifications ================= */
  UI.onNotify = function (n) {
    UI.toast(n);
    UI.refreshTopbar();
  };
  /* run a notification's stored action: a plain-data screen jump
     ({screen, params}) so it survives being saved with the world */
  UI.runAction = function (action) {
    if (!action || !action.screen) return;
    UI.show(action.screen, action.params || {});
  };
  UI.toast = function (n) {
    const t = U.el('div', { cls: 'toast' + (n.action ? ' actionable' : '') }, [
      U.el('div', { cls: 't-title', text: (n.icon ? n.icon + ' ' : '') + n.title }),
      U.el('div', { cls: 't-body', text: n.body || '' }),
    ]);
    if (n.action) {
      t.appendChild(U.el('div', { cls: 't-go', text: (n.actionLabel || 'View') + ' ›' }));
      t.onclick = () => { t.remove(); UI.runAction(n.action); };
    } else {
      t.onclick = () => t.remove();
    }
    U.qs('#toasts').appendChild(t);
    DYA.audio.play('notify');
    setTimeout(() => { t.style.transition = 'opacity .5s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 500); }, n.action ? 9000 : 5200);
  };
  let notifPanel = null;
  UI.toggleNotifPanel = function () {
    if (notifPanel) { notifPanel.remove(); notifPanel = null; return; }
    const me = G.me;
    notifPanel = U.el('div', { id: 'notifPanel' });
    if (!me.notifications.length) notifPanel.appendChild(U.el('div', { cls: 'muted center', style: 'padding:18px', text: 'Nothing new. The Guild sleeps.' }));
    me.notifications.slice().reverse().forEach(n => {
      const row = U.el('div', { cls: 'notif-row' + (n.action ? ' actionable' : '') }, [
        U.el('div', { text: n.icon || '📜' }),
        U.el('div', {}, [
          U.el('div', { style: 'color:var(--gold);font-size:13px', text: n.title }),
          U.el('div', { cls: 'small muted', text: n.body || '' }),
          U.el('div', { cls: 'small muted', text: U.timeAgo(n.at) + (n.action ? ' · click to view' : '') }),
        ]),
        U.el('div', { cls: 'n-x', text: '✕', onclick: (e) => { e.stopPropagation(); G.dismissNotification(n.id); row.remove(); UI.refreshTopbar(); } }),
      ]);
      if (n.action) {
        row.style.cursor = 'pointer';
        row.onclick = () => { notifPanel.remove(); notifPanel = null; UI.runAction(n.action); };
      }
      notifPanel.appendChild(row);
    });
    document.body.appendChild(notifPanel);
    const close = (e) => { if (notifPanel && !notifPanel.contains(e.target)) { notifPanel.remove(); notifPanel = null; document.removeEventListener('mousedown', close); } };
    setTimeout(() => document.addEventListener('mousedown', close), 10);
  };

  /* ================= modals ================= */
  UI.modal = function (contentEl, opts) {
    opts = opts || {};
    const back = U.el('div', { cls: 'modal-back' });
    const box = U.el('div', { cls: 'modal panel' });
    box.appendChild(contentEl);
    back.appendChild(box);
    back.onclick = (e) => { if (e.target === back && !opts.sticky) back.remove(); };
    document.body.appendChild(back);
    return { close: () => back.remove(), el: box };
  };
  UI.confirm = function (title, body, onYes, yesLabel) {
    const wrap = U.el('div', {}, [
      U.el('h3', { cls: 'gold', text: title }),
      U.el('p', { cls: 'mt', text: body }),
    ]);
    const m = UI.modal(wrap);
    const row = U.el('div', { cls: 'flex mt' });
    row.appendChild(U.el('button', { cls: 'btn danger', text: yesLabel || 'Confirm', onclick: () => { m.close(); onYes(); } }));
    row.appendChild(U.el('button', { cls: 'btn ghost', text: 'Cancel', onclick: () => m.close() }));
    wrap.appendChild(row);
  };
  UI.alert = function (title, body) {
    const wrap = U.el('div', {}, [
      U.el('h3', { cls: 'gold', text: title }),
      U.el('p', { cls: 'mt', text: body }),
    ]);
    const m = UI.modal(wrap);
    wrap.appendChild(U.el('div', { cls: 'mt' }, [U.el('button', { cls: 'btn', text: 'Very well', onclick: () => m.close() })]));
  };

  /* ================= token art & cards ================= */
  function drawTokenArt(cv, t) {
    const sp = cv._sp; if (!sp) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height, TS = DYA.tokenScene;
    ctx.clearRect(0, 0, w, h);
    /* a token under the pointer: the creature steps forward a little */
    const hot = UI._hot === cv; cv._near = (cv._near || 0) + ((hot ? 1 : 0) - (cv._near || 0)) * 0.22;
    const r = w * (0.245 + 0.022 * cv._near), y = h * 0.55;
    if (TS && w > 24) { ctx.drawImage(TS.coin(sp.element, w, cv._rar), 0, 0); TS.shadow(ctx, w / 2, y + r * 0.92, r); }
    ctx.save();
    ctx.translate(w / 2, y);
    SPR.draw(ctx, {
      sp, r, state: cv._state || 'idle', t: t, phase: cv._phase || 0,
      facing: 1, alpha: 1, shimmer: true, biolum: true,
      heads: cv._heads, heat: 0.7, indiv: cv._indiv,
    });
    ctx.restore();
    cv._at = performance.now();
  }

  /* only the tokens that can be seen move, the one under the pointer most smoothly; the rest take turns,
     within a few thousandths of a second each frame, so a full collection stays light */
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const watcher = window.IntersectionObserver ? new IntersectionObserver(es => es.forEach(e => { e.target._out = !e.isIntersecting; }), { rootMargin: '40px' }) : null;
  function animateArt(t, now) {
    if (UI._hot && UI._hot.isConnected && UI.animCards.has(UI._hot)) drawTokenArt(UI._hot, t);
    const budget = UI.currentName === 'match' ? 2 : 5, t0 = performance.now();
    let old = null;
    const wait = [];
    for (const c of UI.animCards) {
      if (!c.isConnected) { UI.animCards.delete(c); if (watcher) watcher.unobserve(c); continue; }
      if (c._out || c === UI._hot || (calm && c._at && !(c._near > 0.02))) continue;
      if (now - (c._at || 0) > 60) wait.push(c);
    }
    wait.sort((a, b) => (a._at || 0) - (b._at || 0));
    for (old of wait) { drawTokenArt(old, t); if (performance.now() - t0 > budget) break; }
  }
  document.addEventListener('pointerover', e => {
    const card = e.target.closest && e.target.closest('.tok-card, .wheel-card, .readied-slot, .play-card'), cv = card && card.querySelector('canvas');
    UI._hot = cv && cv._sp ? cv : null;
  });

  /* live animated art canvas for a species */
  UI.tokenArt = function (speciesId, size, state, heads, tok) {
    const px = Math.min(2, window.devicePixelRatio || 1);      // sharp on phones
    const cv = U.el('canvas', { width: Math.round(size * px), height: Math.round(size * px), style: 'width:' + size + 'px' });
    cv._sp = SP.get(speciesId);
    cv._rar = tok ? tok.rarity || 0 : null;
    cv._state = state || 'idle';
    cv._phase = Math.random() * 6.28;
    cv._heads = heads;
    /* with the token in hand, draw THIS individual — its own coat,
       build, and markings — not the species template */
    cv._indiv = tok && TK.physique ? TK.physique(tok) : null;
    UI.animCards.add(cv); if (watcher) watcher.observe(cv);
    drawTokenArt(cv, UI._animT);
    return cv;
  };

  /* standard token card */
  UI.tokenCard = function (tok, opts) {
    opts = opts || {};
    const sp = SP.get(tok.speciesId);
    /* rarity/element hooks for css/card_frames.css (harmless without it) */
    const card = U.el('div', { cls: 'tok-card rar' + (tok.rarity || 0) + (sp ? ' tel-' + sp.element : '') + (tok.isRental ? ' rental' : '') });
    card.appendChild(UI.tokenArt(tok.speciesId, opts.size || 92, 'idle', tok.picks && tok.picks.headCount, tok));
    card.appendChild(U.el('div', { cls: 'tc-name', text: tok.name }));
    if (opts.mode !== 'minimal') {
      card.appendChild(U.el('div', { cls: 'tc-meta', html: '<span class="rarity-dot br' + tok.rarity + '"></span>' + SP.RARITIES[tok.rarity] + ' · <span class="el-' + sp.element + '">' + sp.element + '</span>' }));
    }
    if (opts.mode === 'full') {
      card.appendChild(U.el('div', { cls: 'tc-meta', text: sp.name + ' · ' + SP.SIZES[tok.sizeIdx] }));
      card.appendChild(U.el('div', { cls: 'small muted', style: 'margin-top:4px;height:44px;overflow:hidden', text: sp.desc }));
    }
    card.appendChild(U.el('div', { cls: 'tc-cost', text: '◈' + TK.cost(tok) }));
    if (opts.onclick) card.onclick = () => opts.onclick(tok);
    if (tok.frozen) card.appendChild(U.el('div', { style: 'position:absolute;inset:0;background:#2a4a6a44;border-radius:9px;display:flex;align-items:center;justify-content:center;color:#9ac4df;font-size:12px', text: '❄ FROZEN — under review' }));
    if (opts.hover !== false) UI.attachHoverInfo(card, tok);
    return card;
  };

  /* §11 — hover info card: name, species/type, temperament summary, status.
     Same treatment as the battle hover; used in the pouch builder & grids. */
  let hoverTip = null;
  UI.attachHoverInfo = function (el, tok) {
    el.addEventListener('mouseenter', () => {
      const sp = SP.get(tok.speciesId);
      if (!hoverTip) { hoverTip = U.el('div', { cls: 'hover-info' }); document.body.appendChild(hoverTip); }
      const card = TK.descriptionCard ? TK.descriptionCard(tok) : null;
      const costVec = TK.costVec ? TK.costVec(tok) : null;
      hoverTip.innerHTML =
        '<div class="hi-name">' + U.esc(tok.name) + '</div>' +
        '<div class="hi-line">' + U.esc(sp.name) + ' · <span class="el-' + sp.element + '">' + sp.element + '</span> · ' + SP.RARITIES[tok.rarity] + '</div>' +
        (sp.special ? '<div class="hi-line" style="margin-top:4px"><span class="gold">On the field:</span> ' + U.esc(sp.special) + '</div>' : '') +
        (card ? '<div class="hi-temper">' + U.esc(card.temperament) + '</div>' : '') +
        (card && card.fieldNotes && card.fieldNotes.length ? '<div class="hi-line" style="color:var(--gold-dim)">\u25B8 ' + U.esc(card.fieldNotes[0]) + '</div>' : '') +
        '<div class="hi-line">Health ' + tok.stats.hp + ' · Strike ' + tok.stats.dmg + ' · Pace ' + tok.stats.speed + '</div>' +
        (costVec && TK.fmtCost ? '<div class="hi-line gold">Cost: ' + U.esc(TK.fmtCost(costVec)) + '</div>' : '') +
        (tok.status && tok.status !== 'collection' ? '<div class="hi-line muted">Status: ' + U.esc(tok.status) + '</div>' : '');
      hoverTip.style.display = 'block';
    });
    el.addEventListener('mousemove', (e) => {
      if (!hoverTip) return;
      const x = Math.min(window.innerWidth - 260, e.clientX + 16);
      const y = Math.min(window.innerHeight - 150, e.clientY + 14);
      hoverTip.style.left = x + 'px'; hoverTip.style.top = y + 'px';
    });
    el.addEventListener('mouseleave', () => { if (hoverTip) hoverTip.style.display = 'none'; });
  };

  /* full detail view content (3D-ish rotating render + all info) */
  UI.tokenDetail = function (tok, opts) {
    opts = opts || {};
    const sp = SP.get(tok.speciesId);
    const card = TK.descriptionCard(tok);
    const wrap = U.el('div', { cls: 'detail-wrap' });

    /* left: rotating render fills half */
    const left = U.el('div', { cls: 'detail-left' });
    const cv = U.el('canvas', { cls: 'detail-stage' });
    left.appendChild(cv);
    const back = U.el('div', { cls: 'back-arrow', text: '‹', style: 'position:absolute;top:14px;left:14px;font-size:30px;z-index:3' });
    back.onclick = () => opts.onBack && opts.onBack();
    left.appendChild(back);
    let raf, t0 = performance.now();
    const gate = U.fpsGate(60);
    function turntable(now) {
      if (!cv.isConnected) { cancelAnimationFrame(raf); return; }
      if (!gate(now)) { raf = requestAnimationFrame(turntable); return; }
      const t = (now - t0) / 1000;
      const px = Math.min(1.5, window.devicePixelRatio || 1), W = Math.round(cv.clientWidth * px), H = Math.round(cv.clientHeight * px);
      if (!W || !H) { raf = requestAnimationFrame(turntable); return; }
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const ctx = cv.getContext('2d'), TS = DYA.tokenScene, r = Math.min(W * 0.2, H * 0.185), cy = H * 0.72 - r * 0.9;
      ctx.clearRect(0, 0, W, H);
      if (TS) { ctx.drawImage(TS.scene(sp.element, W, H, 0.7), 0, 0); TS.shadow(ctx, W / 2, H * 0.725, r * 1.1); }
      /* it turns to look the other way now and then */
      const turn = U.clamp(Math.sin(t * 0.55) * 5, -1, 1);
      ctx.save();
      ctx.translate(W / 2, cy);
      SPR.draw(ctx, {
        sp, r, state: 'idle', t, facing: turn >= 0 ? 1 : -1, turn: Math.abs(turn) < 0.15 ? (turn < 0 ? -0.15 : 0.15) : turn,
        alpha: 1, shimmer: true, biolum: true, indiv: TK.physique ? TK.physique(tok) : null,
        heads: tok.picks && tok.picks.headCount, heat: 0.8,
      });
      ctx.restore();
      /* dust turning in the light */
      const P = TS && TS.PAL[sp.element];
      if (P) { ctx.fillStyle = P.mote; for (let i = 0; i < 26; i++) { const u = (i * 0.618 + t * (0.008 + (i % 5) * 0.003)) % 1, v = (i * 0.377 + t * 0.012 * (1 + i % 3)) % 1; ctx.globalAlpha = 0.5 * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(t * 1.4 + i)); ctx.beginPath(); ctx.arc(W * u + Math.sin(t * 0.6 + i) * 12, H * (1 - v), (1 + i % 3) * px, 0, 6.29); ctx.fill(); } ctx.globalAlpha = 1; }
      raf = requestAnimationFrame(turntable);
    }
    raf = requestAnimationFrame(turntable);

    /* right: all info */
    const right = U.el('div', { cls: 'detail-right' });
    right.appendChild(U.el('h2', { cls: 'gold', text: tok.name }));
    right.appendChild(U.el('div', { cls: 'muted', text: sp.name + ' — ' + sp.family }));
    const badges = U.el('div', { cls: 'mt' });
    badges.appendChild(U.el('span', { cls: 'type-badge r' + tok.rarity, style: 'border-color:currentColor', text: SP.RARITIES[tok.rarity] }));
    badges.appendChild(U.el('span', { cls: 'type-badge el-' + sp.element, style: 'border-color:currentColor', text: sp.element + ' · ' + SP.ELEMENT_NAMES[sp.element] }));
    badges.appendChild(U.el('span', { cls: 'type-badge', style: 'border-color:var(--line);color:var(--ink-dim)', text: SP.SIZES[tok.sizeIdx] }));
    right.appendChild(badges);
    const costRow = U.el('div', { cls: 'flex mt' }, [U.el('span', { cls: 'muted small', text: 'COST TO READY' })]);
    const costVec = TK.costVec(tok);
    const vecSpan = U.el('span', {});
    SP.ELEMENTS.forEach(e => { if (costVec[e] > 0) vecSpan.appendChild(U.el('span', { cls: 'el-' + e, style: 'margin-right:8px', text: costVec[e] + ' ' + e })); });
    costRow.appendChild(vecSpan);
    costRow.appendChild(U.el('span', { cls: 'gold', text: '(' + TK.cost(tok) + ' total)' }));
    right.appendChild(costRow);
    right.appendChild(U.el('div', { cls: 'divider' }));
    right.appendChild(U.el('div', { html: '<span class="muted small">DESCRIPTION</span><br>' + U.esc(sp.desc) }));
    right.appendChild(U.el('div', { cls: 'mt', html: '<span class="muted small">TEMPERAMENT (THIS INDIVIDUAL)</span><br>' + U.esc(card.temperament) }));
    if (card.marks) {
      right.appendChild(U.el('div', { cls: 'mt', html: '<span class="muted small">DISTINGUISHING MARKS</span><br>' + U.esc(card.marks) }));
    }
    if (card.fieldNotes && card.fieldNotes.length) {
      right.appendChild(U.el('div', { cls: 'mt', html: '<span class="muted small">FIELD NOTES (LIFE HISTORY)</span><br>' + card.fieldNotes.map(n => '\u25B8 ' + U.esc(n)).join('<br>') }));
    }
    right.appendChild(U.el('div', { cls: 'mt', html: '<span class="muted small">ON THE FIELD</span><br>' + U.esc(sp.special || '—') }));
    right.appendChild(U.el('div', { cls: 'mt', html: '<span class="muted small">BACKGROUND</span><br><i>' + U.esc(tok.story) + '</i>' }));
    /* diamonds */
    const dia = U.el('div', { cls: 'mt' });
    dia.appendChild(U.el('span', { cls: 'muted small', text: 'PERSONALITY' }));
    const diaRow = U.el('div', { cls: 'mt', style: 'display:flex;flex-wrap:wrap;gap:6px' });
    for (const k in tok.diamonds) diaRow.appendChild(U.el('span', { cls: 'pill', text: k + ': ' + tok.diamonds[k] }));
    dia.appendChild(diaRow);
    right.appendChild(dia);
    /* eikar/keilia layer */
    if (tok.layer) {
      const lay = U.el('div', { cls: 'mt' });
      lay.appendChild(U.el('span', { cls: 'muted small', text: tok.layer.race.toUpperCase() + ' TRAITS' }));
      const lr = U.el('div', { cls: 'mt', style: 'display:flex;flex-wrap:wrap;gap:6px' });
      ['subRace', 'loyalty', 'alignment', 'ambition', 'communication', 'defaultMind', 'specialty', 'guild'].forEach(k => {
        if (tok.layer[k]) lr.appendChild(U.el('span', { cls: 'pill', text: tok.layer[k] }));
      });
      if (tok.layer.quarethen) lr.appendChild(U.el('span', { cls: 'pill gold', text: '★ Quarethen' }));
      lay.appendChild(lr);
      right.appendChild(lay);
    }
    /* stats */
    right.appendChild(U.el('div', { cls: 'mt', html: '<span class="muted small">TRUTH-STATS</span><br>Health ' + tok.stats.hp + ' · Strike ' + tok.stats.dmg + ' · Pace ' + tok.stats.speed + ' · Behavior value <span class="gold">' + tok.behaviorValue + '</span>' }));
    if (tok.tradeHistory && tok.tradeHistory.length) {
      right.appendChild(U.el('div', { cls: 'mt', html: '<span class="muted small">TRADE HISTORY</span><br>' + tok.tradeHistory.map(h => U.esc(h.from + ' → ' + h.to + (h.gift ? ' (gift)' : ' — ' + U.fmt(h.price) + 'g'))).join('<br>') }));
    }
    /* actions */
    const actions = U.el('div', { cls: 'flex mt', style: 'flex-wrap:wrap' });
    if (opts.actions) opts.actions.forEach(a => actions.appendChild(a));
    right.appendChild(actions);

    wrap.appendChild(left);
    wrap.appendChild(right);
    return wrap;
  };

  /* guild seal element */
  UI.guildSeal = function (size, label) {
    const wrap = U.el('span', { cls: 'seal', title: 'Click to verify Guild seal' });
    const cv = U.el('canvas', { width: size, height: size });
    SPR.drawGuildSeal(cv.getContext('2d'), size / 2, size / 2, size / 2 - 1);
    wrap.appendChild(cv);
    if (label !== false) wrap.appendChild(U.el('span', { text: 'GUILD SEALED' }));
    wrap.onclick = (e) => {
      e.stopPropagation();
      UI.alert('Seal Verified', 'This seal is genuine. The event is sanctioned and regulated by the Dya Guild, and all official rules apply. Rulings are final. Glory is optional but encouraged.');
    };
    return wrap;
  };

  DYA.ui = UI;
})();

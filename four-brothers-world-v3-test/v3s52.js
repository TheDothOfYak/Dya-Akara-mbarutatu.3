// © 2026 Isaac Flake. All Rights Reserved.
// v3s52 (3.35.0): less lag (McKay 2026-11-30: "reduce lag as much as you can", "add options for all this").
// Behind the scenes (always on): boss pictures are painted faster (v3s46) and only near their lair in spare time (v3s48/50/51).
// Settings > Performance:
//  * Performance mode: one switch that sets all of the below to their fastest.
//  * Particles: Full / Fewer / Off (bubbles, embers, sparks, dust bursts).
//  * Glows: Full / Simple (Simple drops the faint extra lights: boss glows, flicker lights, small effect lights).
//  * Zoomed-out detail: Full / Low (Low reuses the block picture from 1.5x out and redraws it less often, v3s49).
//  * Resolution: Full / High / Medium / Low (how many screen pixels the game draws; lower is much faster on sharp screens).
//  * F3 shows a frames-per-second meter.
(function (RW) {
  'use strict';
  const U = RW.ui, S = RW.store; if (!U || typeof document === 'undefined') return;
  const get = (k, d) => { try { const v = S.get(k, d); return v == null ? d : v; } catch (e) { return d; } }, put = (k, v) => { try { S.set(k, v); } catch (e) { /* ignore */ } };
  const PF = RW.v3perf = { mode: !!get('v3_perfmode', 0), particles: get('v3_particles', 'full'), glows: get('v3_glows', 'full'), zoom: get('v3_zoomdetail', 'full'), res: get('v3_res', 'full'), fps: !!get('v3_fpsmeter', 0) };
  Object.defineProperty(PF, 'zoomLow', { get: () => PF.zoom === 'low' });
  const FAST = { particles: 'fewer', glows: 'simple', zoom: 'low', res: 'medium' };
  // resolution: a cap on the screen pixels drawn per CSS pixel
  const RES = { full: (d) => d, high: (d) => Math.min(d, 1.5), medium: () => 1, low: () => 0.75 };
  RW.v3resScale = (dpr) => (RES[PF.res] || RES.full)(dpr);
  const reapply = () => { try { RW.v2hdApply && RW.v2hdApply(true); } catch (e) { /* ignore */ } };
  // particles
  if (RW.fx && RW.fx.burst) { const bB = RW.fx.burst; RW.fx.burst = function (x, y, cols, n) { if (PF.particles === 'off') return; if (PF.particles === 'fewer') { const a = Array.prototype.slice.call(arguments); a[3] = Math.max(1, Math.round((n || 1) * 0.35)); if (Math.random() < 0.3 && (n || 1) <= 3) return; return bB.apply(this, a); } return bB.apply(this, arguments); }; }
  // glows: Simple drops faint extra lights
  if (RW.fx && RW.fx.light) { const bL = RW.fx.light; RW.fx.light = function (x, y, r, g, b) { if (PF.glows === 'simple' && (r || 0) + (g || 0) + (b || 0) < 0.75) return; return bL.apply(this, arguments); }; }
  // the F3 meter
  const meter = document.createElement('div'); meter.id = 'v3fps'; meter.style.cssText = 'position:fixed;right:10px;top:96px;z-index:70;font:bold 13px ui-monospace,monospace;color:#c8ffc8;background:#0008;padding:2px 6px;border-radius:3px;display:none;pointer-events:none';
  document.body.appendChild(meter);
  let frames = 0, t0 = performance.now(), worst = 0, last = t0;
  // McKay: if the game keeps running below 30 fps (8 s in a row while playing), Performance mode turns itself on and says so;
  // once you turn it back off yourself it won't do it again
  let slowFor = 0; const autoOff = () => !!get('v3_perfauto_off', 0);
  function autoCheck(fps, dt) { if (PF.mode || autoOff() || !(RW.game && RW.game.playing) || document.hidden) { slowFor = 0; return; } slowFor = fps < 30 ? slowFor + dt : 0;
    if (slowFor > 8) { slowFor = 0; PF.mode = true; put('v3_perfmode', 1); Object.keys(FAST).forEach((k) => { PF[k] = FAST[k]; }); put('v3_particles', FAST.particles); put('v3_glows', FAST.glows); put('v3_zoomdetail', FAST.zoom); put('v3_res', FAST.res); reapply(); U.toast && U.toast('The game was running slow, so Performance mode is now on (Settings > Performance).'); } }
  (function loop(now) { frames++; worst = Math.max(worst, now - last); last = now; if (now - t0 >= 500) { const fps = frames * 1000 / (now - t0); meter.textContent = fps.toFixed(0) + ' fps · ' + (1000 / Math.max(fps, 1)).toFixed(1) + ' ms · worst ' + worst.toFixed(0) + ' ms'; meter.style.color = fps >= 50 ? '#c8ffc8' : fps >= 30 ? '#ffe8a0' : '#ffa0a0'; autoCheck(fps, (now - t0) / 1000); frames = 0; t0 = now; worst = 0; } meter.style.display = PF.fps ? 'block' : 'none'; requestAnimationFrame(loop); })(t0);
  window.addEventListener('keydown', (e) => { if (e.code === 'F3') { e.preventDefault(); PF.fps = !PF.fps; put('v3_fpsmeter', PF.fps ? 1 : 0); } });
  // settings
  const set = (k, v, key) => { PF[k] = v; put(key, v); if (k === 'res') reapply(); };
  const baseOpts = U.renderOpts;
  if (baseOpts) U.renderOpts = function () {
    const r = baseOpts.apply(this, arguments);
    try {
      const box = document.getElementById('optbody'); if (!box) return r;
      const h = document.createElement('div'); h.className = 'label opt-h'; h.textContent = 'Performance';
      const rows = [];
      const check = (label, on, fn) => { const row = document.createElement('label'); row.className = 'opt-row'; const t = document.createElement('span'); t.textContent = label; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = on; cb.onchange = () => fn(cb.checked); row.append(t, cb); rows.push(row); return cb; };
      const pickRow = (label, cur, opts, fn) => { const row = document.createElement('label'); row.className = 'opt-row'; const t = document.createElement('span'); t.textContent = label; const sel = document.createElement('select'); opts.forEach(([v, n]) => { const o = document.createElement('option'); o.value = v; o.textContent = n; if (v === cur) o.selected = true; sel.append(o); }); sel.onchange = () => fn(sel.value); row.append(t, sel); rows.push(row); return sel; };
      const sels = {};
      check('Performance mode: everything below set to its fastest (less lag). Turns itself on if the game keeps running slow.', PF.mode, (on) => { PF.mode = on; put('v3_perfmode', on ? 1 : 0); if (!on) put('v3_perfauto_off', 1); const v = on ? FAST : { particles: 'full', glows: 'full', zoom: 'full', res: 'full' }; set('particles', v.particles, 'v3_particles'); set('glows', v.glows, 'v3_glows'); set('zoom', v.zoom, 'v3_zoomdetail'); set('res', v.res, 'v3_res'); Object.keys(sels).forEach((k) => (sels[k].value = PF[k])); U.toast(on ? 'Performance mode on.' : 'Performance mode off.'); });
      sels.particles = pickRow('Particles (bubbles, embers, sparks)', PF.particles, [['full', 'Full'], ['fewer', 'Fewer'], ['off', 'Off']], (v) => set('particles', v, 'v3_particles'));
      sels.glows = pickRow('Glows (extra lights from bosses, fire, effects)', PF.glows, [['full', 'Full'], ['simple', 'Simple']], (v) => set('glows', v, 'v3_glows'));
      sels.zoom = pickRow('Zoomed-out detail', PF.zoom, [['full', 'Full'], ['low', 'Low (faster)']], (v) => set('zoom', v, 'v3_zoomdetail'));
      sels.res = pickRow('Resolution (lower is much faster on sharp screens)', PF.res, [['full', 'Full'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], (v) => set('res', v, 'v3_res'));
      check('Show frames per second (F3)', PF.fps, (on) => { PF.fps = on; put('v3_fpsmeter', on ? 1 : 0); });
      box.append(h, ...rows);
    } catch (e) { /* settings still work without it */ }
    return r;
  };
  if (PF.res !== 'full') setTimeout(reapply, 0);
})(window.RW);

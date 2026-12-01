// © 2026 Isaac Flake. All Rights Reserved.
// Settings > Performance shows up and its switches work; F3 meter shows
const { open } = require('./game.js');
(async () => {
  const { b, p, errs } = await open({ width: 1100, height: 680 });
  const r = await p.evaluate(async () => { window.__v3rings = true; const P = RW.player; P.species = 'rock'; P.look = RW.art.defaultLook('rock'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 800));
    const box = document.getElementById('optbody') || (() => { const d = document.createElement('div'); d.id = 'optbody'; document.body.appendChild(d); return d; })(); RW.ui.renderOpts();
    const rows = [...document.querySelectorAll('#optbody .opt-row')].map((x) => x.textContent.slice(0, 40)), h = [...document.querySelectorAll('#optbody .opt-h')].map((x) => x.textContent);
    const cb = [...document.querySelectorAll('#optbody .opt-row')].find((x) => /Performance mode/.test(x.textContent)).querySelector('input'); cb.checked = true; cb.onchange();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F3' })); await new Promise((r) => setTimeout(r, 700));
    return { h, perfRows: rows.filter((x) => /Perf|Partic|Glow|Zoom|Resol|frames/.test(x)), pf: JSON.stringify(RW.v3perf), canvas: document.getElementById('game').width, fps: document.getElementById('v3fps').textContent }; });
  console.log(JSON.stringify(r, null, 1)); console.log('errors:', errs.slice(0, 3).join('\n') || 'none'); await b.close();
})();

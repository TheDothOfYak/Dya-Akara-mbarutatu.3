// © 2026 Isaac Flake. All Rights Reserved.
// the F9 test menu in V1 and V2: opens, every button works, no errors. argv[2] = 'four-brothers-world' or 'four-brothers-world-v2'
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..');
(async () => {
  const dir = process.argv[2], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 680 } }), errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
  await p.route('http://game.local/**', (r) => { const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); const ext = path.extname(f); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html' : 'application/octet-stream' }); });
  for (const pat of ['**fonts.googleapis**', '**fonts.gstatic**', '**peerjs**', '**supabase**', '**/js/config.js', '**account.js', '**broadcast.js']) await p.route(pat, (r) => r.abort());
  await p.goto('http://game.local/' + dir + '/index.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  const r1 = await p.evaluate(async () => { const P = RW.player; P.species = 'fuzzy'; P.look = RW.art.defaultLook('fuzzy'); RW.game.newCharacter(); await RW.game.start(); await new Promise((r) => setTimeout(r, 1500)); return [RW.VERSION, !!document.getElementById('bwtest')]; });
  await p.keyboard.press('F9'); await p.waitForTimeout(300);
  const btns = await p.evaluate(() => [...document.querySelectorAll('#bwtest button')].map((b) => b.textContent));
  const out = await p.evaluate(async () => { const log = [], P = RW.player, click = (t) => { const b = [...document.querySelectorAll('#bwtest button')].find((x) => x.textContent.startsWith(t)); if (b) { b.click(); log.push(t); } return b; };
    click('God mode'); const h0 = P.hp; P.hurt(50, 1, 'test'); log.push('hp after hit ' + P.hp + '/' + h0);
    click('Noclip'); const x0 = P.x; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd' })); await new Promise((r) => setTimeout(r, 600)); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd' })); log.push('noclip moved ' + Math.round(P.x - x0));
    click('Noclip');
    const tp = [...document.querySelectorAll('#bwtest button')].find((x) => /Village|Spawn|Tanglehold|Rift|Desert/.test(x.textContent)); if (tp) { tp.click(); log.push('tp ' + tp.textContent + ' -> ' + Math.round(P.x / 16) + ',' + Math.round(P.y / 16)); }
    const sel = document.querySelector('#bwtest select'); if (sel) { const before = P.inv.filter(Boolean).length; sel.selectedIndex = 3; click('Give'); log.push('give ' + sel.value + ' slots ' + before + '->' + P.inv.filter(Boolean).length); }
    click('Noon'); click('Midnight'); if (RW.v2setWeather) click('rain');
    if (click('Call the boss')) { await new Promise((r) => setTimeout(r, 1500)); log.push('boss ' + !!(RW.ent.boss)); }
    return log; });
  console.log(dir, JSON.stringify(r1), '\nbuttons:', btns.join(' | '), '\n', out.join('\n '), '\nerrors:', errs.slice(0, 4).join('\n') || 'none'); await b.close();
})();

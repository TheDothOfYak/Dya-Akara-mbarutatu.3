// © 2026 Isaac Flake. All Rights Reserved.
/* The web version is the light one. This puts "Get the full game" on its title screen: the same game with full
   graphics, as an app for Mac, Windows and Linux (rpg/desktop/), or in this very browser on a strong computer. */
import { APP, FULL } from './tier.js';

export const RELEASE = 'torcains-run-v1.3.0';                       // the release the links point to: made by .github/workflows/torcain-app.yml
const BASE = 'https://github.com/TheDothOfYak/Dya-Akara-mbarutatu.3/releases/download/' + RELEASE + '/';
const FILES = [
  ['mac', 'Mac (M1 or newer)', 'Torcains-Run-mac-arm64.dmg'], ['mac', 'Mac (Intel)', 'Torcains-Run-mac-x64.dmg'],
  ['win', 'Windows', 'Torcains-Run-win-x64.exe'], ['linux', 'Linux', 'Torcains-Run-linux-x86_64.AppImage'],
];
const HOW = {
  mac: 'Open the download and drag the game into Applications. The first time, your Mac will say it can’t check it: open System Settings → Privacy & Security, scroll down, and press Open Anyway.',
  win: 'Run the download. Windows may say it doesn’t know this game: press More info, then Run anyway.',
  linux: 'Allow the file to run (Properties → Permissions), then open it.',
};

export function downloadButton() {
  const row = document.querySelector('#title .btn-row'); if (!row) return;
  if (APP) { const back = row.querySelector('a[href="../index.html"]'); if (back) back.remove(); return; }
  if (FULL || matchMedia('(pointer: coarse)').matches) return;       // phones and tablets have the light version
  const os = /Mac/i.test(navigator.platform) ? 'mac' : /Win/i.test(navigator.platform) ? 'win' : 'linux';
  const b = document.createElement('button'); b.className = 'btn ghost'; b.id = 'btn-full'; b.textContent = 'Get the full game';
  const box = document.createElement('div'); box.id = 'full-box'; box.hidden = true;
  box.style.cssText = 'margin-top:18px;max-width:620px;font-size:16px;line-height:1.5;color:var(--ink);background:rgba(13,20,36,.72);border:1px solid var(--brass-dim);border-radius:14px;padding:16px 20px';
  const text = (tag, t, css = '') => { const e = document.createElement(tag); e.textContent = t; e.style.cssText = css; box.appendChild(e); return e; };
  text('p', 'You’re playing the light version, made to run in any browser. The full game is free: real leaves and stone, sculpted creatures, longer sight and softer light. Sign in and your run comes with you.', 'margin:0 0 12px');
  const links = text('div', '', 'display:flex;gap:10px;flex-wrap:wrap');
  const link = (label, href, ghost) => { const a = document.createElement('a'); a.className = 'btn' + (ghost ? ' ghost' : ''); a.href = href; a.textContent = label; a.style.cssText = 'font-size:13px;padding:9px 18px;text-decoration:none'; links.appendChild(a); return a; };
  for (const own of [true, false]) for (const [o, label, f] of FILES) if ((o === os) === own) link(label, BASE + f, !own);
  text('p', HOW[os], 'margin:12px 0;color:var(--ink-dim);font-size:15px');
  const p = text('p', 'Strong computer? ', 'margin:0;font-size:15px;color:var(--ink-dim)'), a = document.createElement('a'); a.href = '?full'; a.textContent = 'Play the full game right here'; a.style.color = 'var(--brass2)'; p.append(a, ' (a bigger download each time).');
  b.onclick = () => { box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); };
  b.setAttribute('aria-expanded', 'false'); row.appendChild(b); row.after(box);
}

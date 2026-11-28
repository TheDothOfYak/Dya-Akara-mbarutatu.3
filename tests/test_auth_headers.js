// © 2026 Isaac Flake. All Rights Reserved.
/* Every database request has to say who is asking (js/config.js
   DYA_CONFIG.authHeaders), or the locked-down database
   (supabase/security_2_lockdown.sql) treats it as a stranger. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, ok) { if (ok) { pass++; console.log('  PASS  ' + name); } else { fail++; console.log('  FAIL  ' + name); } }

function store() { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
global.window = global;
global.localStorage = store();
global.sessionStorage = store();
eval(fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8'));
const H = () => window.DYA_CONFIG.authHeaders();

console.log('Auth headers:');
check('signed out: no headers', Object.keys(H()).length === 0);
localStorage.setItem('flake-session', JSON.stringify({ id: 'acc_1', email: 'a@x.com', passHash: '123' }));
check('signed in: account id and hash', H()['x-flake-account'] === 'acc_1' && H()['x-flake-secret'] === '123');
check('the password itself is never sent', !JSON.stringify(H()).includes('a@x.com'));
check('no admin header outside the Admin Panel', !('x-flake-admin' in H()));
sessionStorage.setItem('flake-admin-ok', 'abc');
check('Admin Panel tab: admin header', H()['x-flake-admin'] === 'abc');
localStorage.setItem('flake-session', '{broken');
check('a broken session is ignored', !('x-flake-account' in H()));

/* every place that talks to the database sends them */
const files = [];
(function walk(d) {
  fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!/^(node_modules|vendor|tests|backups|\.git)$/.test(e.name)) walk(p); }
    else if (/\.(js|html)$/.test(e.name)) files.push(p);
  });
})(ROOT);
files.forEach(f => {
  const src = fs.readFileSync(f, 'utf8');
  const re = /fetch\([^;]*?\/rest\/v1\/[\s\S]{0,600}?\}\)/g;
  let m;
  while ((m = re.exec(src))) {
    const rel = path.relative(ROOT, f);
    check(rel + ' sends the auth headers', /authHeaders\(\)/.test(m[0]));
  }
});
console.log(fail ? fail + ' FAILED' : 'all passed (' + pass + ')');
process.exit(fail ? 1 : 0);

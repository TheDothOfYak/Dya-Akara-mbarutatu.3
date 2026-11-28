// © 2026 Isaac Flake. All Rights Reserved.
/* Database lock-down check: starts a throwaway local Postgres, builds the
   tables from supabase/schema.sql, applies supabase/security_1_functions.sql
   and security_2_lockdown.sql, then runs tests/sql/test_security.sql as the
   public "anon" role (the way the website reaches Supabase).
   Skips (and passes) when Postgres isn't installed on this computer. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
function findBin(name) {
  const base = '/usr/lib/postgresql';
  if (fs.existsSync(base)) {
    const v = fs.readdirSync(base).sort((a, b) => b - a).find(d => fs.existsSync(path.join(base, d, 'bin', name)));
    if (v) return path.join(base, v, 'bin', name);
  }
  const w = spawnSync('which', [name], { encoding: 'utf8' });
  return w.status === 0 ? w.stdout.trim() : null;
}
const initdb = findBin('initdb'), pgctl = findBin('pg_ctl'), psql = findBin('psql');
if (!initdb || !pgctl || !psql) { console.log('Database security: skipped (Postgres is not installed here)'); process.exit(0); }

const root = typeof process.getuid === 'function' && process.getuid() === 0;
const dir = fs.mkdtempSync(path.join(root ? '/var/tmp' : os.tmpdir(), 'flake-pg-'));
const port = String(54000 + Math.floor(Math.random() * 900));
/* Postgres refuses to run as root: run it as the postgres user then */
function asPg(cmd, args, opts) {
  if (!root) return execFileSync(cmd, args, Object.assign({ encoding: 'utf8' }, opts));
  const q = [cmd].concat(args).map(a => "'" + String(a).replace(/'/g, "'\\''") + "'").join(' ');
  return execFileSync('su', ['postgres', '-s', '/bin/sh', '-c', q], Object.assign({ encoding: 'utf8' }, opts));
}
if (root) execFileSync('chown', ['postgres', dir]);
const data = path.join(dir, 'data');
let started = false;
function stop() { if (started) { try { asPg(pgctl, ['-D', data, '-m', 'immediate', 'stop'], { stdio: 'ignore' }); } catch (e) { /* ignore */ } } try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* ignore */ } }
try {
  asPg(initdb, ['-D', data, '-A', 'trust', '-U', 'postgres'], { stdio: 'ignore' });
  asPg(pgctl, ['-D', data, '-w', '-o', '-p ' + port + ' -k ' + dir + ' -c listen_addresses=', '-l', path.join(dir, 'log'), 'start'], { stdio: 'ignore' });
  started = true;
  const run = (sql, file) => execFileSync(psql, ['-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt']
    .concat(file ? ['-f', file] : ['-c', sql]), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  /* what Supabase already has: the anon/authenticated roles with table rights */
  run("set client_min_messages=warning; create role anon nologin; create role authenticated nologin; grant usage on schema public to anon, authenticated;");
  const schema = fs.readFileSync(path.join(ROOT, 'supabase/schema.sql'), 'utf8').replace(/^create extension.*$/mg, '');
  const tmp = path.join(dir, 'schema.sql');
  fs.writeFileSync(tmp, 'set client_min_messages=warning;\n' + schema);
  if (root) execFileSync('chown', ['postgres', tmp]);
  run(null, tmp);
  run('grant select, insert, update, delete on all tables in schema public to anon, authenticated;');
  run('set client_min_messages=warning;');
  run(null, path.join(ROOT, 'supabase/security_1_functions.sql'));
  execFileSync(psql, ['-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt', '-c', 'set client_min_messages=warning', '-f', path.join(ROOT, 'supabase/security_2_lockdown.sql')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const out = run(null, path.join(ROOT, 'tests/sql/test_security.sql'));
  const lines = out.split('\n').filter(l => /^\s+(PASS|FAIL)|passed|FAILED/.test(l));
  /* re-running schema.sql (the setup guide says it is safe to) must not reopen anything */
  run(null, tmp);
  const reopened = run("select count(*) from pg_policies where schemaname = 'public' and policyname like 'dya % open'").trim();
  lines.splice(lines.length - 1, 0, (reopened === '0' ? '  PASS  ' : '  FAIL  ') + 're-running schema.sql keeps the lock-down');
  console.log('Database security:');
  lines.forEach(l => console.log(l));
  stop();
  process.exit(lines.some(l => /FAIL/.test(l)) ? 1 : 0);
} catch (e) {
  console.error('Database security: could not run —', (e.stderr || e.message || '').toString().trim());
  stop();
  process.exit(1);
}

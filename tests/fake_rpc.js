// © 2026 Isaac Flake. All Rights Reserved.
/* The server-side functions from supabase/security_1_functions.sql, played
   by the fake Supabase the tests run against (each test's global.fetch).
   Returns a fetch-style response for /rest/v1/rpc/<name>, or null for any
   other URL so the test's own table fake handles it. */
'use strict';
module.exports = function fakeRpc(db, url, opts) {
  const m = String(url).match(/\/rest\/v1\/rpc\/([a-z_]+)/);
  if (!m) return null;
  const a = opts && opts.body ? JSON.parse(opts.body) : {};
  const res = data => ({ ok: true, status: 200, json: async () => data, headers: { get: () => null } });
  const accounts = () => db.dya_accounts || [];
  const config = () => db.dya_config || [];
  const byEmail = e => accounts().find(r => r.email === String(e || '').trim().toLowerCase());
  const adminRec = () => { const r = config().find(x => x.key === 'admin_auth'); return r && r.value; };
  switch (m[1]) {
    case 'flake_sign_in': {
      const r = byEmail(a.p_email);
      if (!r) return res(null);
      if (r.pass_hash !== a.p_pass_hash) return res({ ok: false });
      return res({ ok: true, row: JSON.parse(JSON.stringify(r)) });
    }
    case 'flake_email_taken': return res(!!byEmail(a.p_email));
    case 'flake_change_password': {
      const r = accounts().find(x => x.id === a.p_id);
      if (!r || r.pass_hash !== a.p_old || !a.p_new) return res(false);
      r.pass_hash = a.p_new; r.data = Object.assign({}, r.data, { passHash: a.p_new, savedAt: Date.now() });
      return res(true);
    }
    case 'flake_request_reset': {
      const e = String(a.p_email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+$/.test(e)) return res(false);
      const key = 'pwreset:' + e, value = { email: e, note: String(a.p_note || '').slice(0, 300), at: Date.now() };
      const ex = config().find(x => x.key === key);
      if (ex) ex.value = value; else config().push({ key, value, updated_at: new Date().toISOString() });
      return res(true);
    }
    case 'flake_admin_params': { const r = adminRec(); return res(r ? { salt: r.salt, iter: r.iter } : null); }
    case 'flake_admin_check': { const r = adminRec(); return res(!!(r && r.hash === a.p_hash)); }
  }
  return { ok: false, status: 404, json: async () => ({ message: 'no such function ' + m[1] }), headers: { get: () => null } };
};

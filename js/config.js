// © 2026 Isaac Flake. All Rights Reserved.
(function () {
  'use strict';
  window.DYA_CONFIG = window.DYA_CONFIG || {};
  window.DYA_CONFIG.supabase = Object.assign({
    /* Paste your Supabase project's values here to switch the game online
       for EVERYONE who loads this deployment (Settings → API in the
       Supabase dashboard):
         url:     'https://YOURPROJECT.supabase.co'
         anonKey: 'eyJ…'   (the "anon public" key — never the service key)
       Alternatively, each player can paste them in-game:
       Friends → "Set up online play" (stored in that browser only). */
    url: 'https://pfqokjuztareqjdxaaiw.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBmcW9ranV6dGFyZXFqZHhhYWl3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3MTI0NDAsImV4cCI6MjA5OTI4ODQ0MH0.yn30h1YFtzETZoQ7Miqh7zZ9lio4NiRt3qYna6YP180',
    /* useAuth: when true, login goes through Supabase email/password
       accounts instead of this device's local accounts. Leave false —
       online friends & matches work fine with local accounts. */
    useAuth: false,
  }, window.DYA_CONFIG.supabase || {});
  window.DYA_CONFIG.firebase = Object.assign({
    projectId: 'dya-akara',
  }, window.DYA_CONFIG.firebase || {});
  window.DYA_CONFIG.storage = window.DYA_CONFIG.storage || 'local';

  /* per-browser override, set from the in-game "Set up online play" panel —
     lets players go online (or point at their own project) without editing
     files or redeploying. An explicitly-saved override wins over the baked-in
     default so the player's choice actually persists across reloads. */
  try {
    const saved = JSON.parse(localStorage.getItem('dyaakara_online_cfg') || 'null');
    if (saved && saved.url && saved.anonKey) {
      window.DYA_CONFIG.supabase.url = saved.url;
      window.DYA_CONFIG.supabase.anonKey = saved.anonKey;
    }
  } catch (e) { /* ignore malformed overrides */ }

  /* Who is asking: the extra headers every database request sends, so the
     database's rules (supabase/security_*.sql) can tell a player's own
     save from someone else's and the admin from everyone else.
       x-flake-account / x-flake-secret  the signed-in Flake Games account
                                         (its id and password hash, from
                                         js/flake/account.js's session)
       x-flake-admin                     only inside a signed-in Admin Panel tab
     The password itself is never sent. */
  window.DYA_CONFIG.authHeaders = function () {
    const h = {};
    try {
      const s = JSON.parse(localStorage.getItem('flake-session') || 'null');
      if (s && s.id && s.passHash) { h['x-flake-account'] = String(s.id); h['x-flake-secret'] = String(s.passHash); }
    } catch (e) { /* no storage: signed out */ }
    try {
      const a = sessionStorage.getItem('flake-admin-ok');
      if (a) h['x-flake-admin'] = a;
    } catch (e) { /* ignore */ }
    return h;
  };
})();

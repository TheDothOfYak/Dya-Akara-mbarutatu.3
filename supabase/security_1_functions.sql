-- © 2026 Isaac Flake. All Rights Reserved.
-- ============================================================
-- FLAKE GAMES — supabase/security_1_functions.sql
-- Step 1 of 2 of locking the database down. Run it after schema.sql.
--
-- This step only ADDS things (a private schema, helper checks and a few
-- server-side functions the game calls). It changes no table and no
-- policy, so a game page that is already open keeps working.
--
-- Step 2 (security_2_lockdown.sql) swaps the open "anyone can do
-- anything" policies for real ones. Run it only once the new game code
-- (the version that sends the x-flake-* headers and calls these
-- functions) is live on the site.
--
-- How a request proves who it is
--   The game sends three extra headers on every database request
--   (js/config.js DYA_CONFIG.authHeaders):
--     x-flake-account  the signed-in account's id
--     x-flake-secret   that account's password hash (never the password)
--     x-flake-admin    the Admin Panel's PBKDF2 hash, only inside a
--                      signed-in Admin Panel tab
--   PostgREST hands them to Postgres as request.headers, and the checks
--   below compare them with what the database stores. The stored hashes
--   themselves can no longer be read by anyone (step 2), so knowing an
--   account's id is not enough to act as it.
-- ============================================================

create schema if not exists flake_private;
revoke all on schema flake_private from public;
grant usage on schema flake_private to anon, authenticated;

-- one request header, or null
create or replace function flake_private.hdr(name text) returns text
language sql stable set search_path = '' as $$
  select nullif(coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> name, '')
$$;

-- is this request from a signed-in Admin Panel tab?
create or replace function flake_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select c.value ->> 'hash' from public.dya_config c where c.key = 'admin_auth') = flake_private.hdr('x-flake-admin'),
    false)
$$;

-- has the Admin Panel password been set up yet?
create or replace function flake_private.admin_exists() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dya_config c where c.key = 'admin_auth')
$$;

-- is this request from the owner of account p_id?
create or replace function flake_private.account_ok(p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_id is not null
     and p_id = flake_private.hdr('x-flake-account')
     and exists (select 1 from public.dya_accounts a
                 where a.id = p_id and a.pass_hash = flake_private.hdr('x-flake-secret'))
$$;

-- signed in with any real account, or the admin
create or replace function flake_private.signed_in() returns boolean
language sql stable set search_path = '' as $$
  select flake_private.account_ok(flake_private.hdr('x-flake-account')) or flake_private.is_admin()
$$;

-- ---------- what kind of dya_config row a key is ----------
-- The account a per-player save belongs to, or null:
--   rpg_save:<acc>   su_rooms:<acc>   su_rec:<acc>
--   fbw:<acc>:…  fbw2:<acc>:…  fbw3:<acc>:…  su:<acc>:<slot>
--   mini:<game>:<acc>
create or replace function flake_private.key_owner(k text) returns text
language sql immutable set search_path = '' as $$
  select case
    when k ~ '^(rpg_save|su_rooms|su_rec):[^:]+$' then split_part(k, ':', 2)
    when k ~ '^(fbw|fbw2|fbw3|su):[^:]+:' then split_part(k, ':', 2)
    when k ~ '^mini:[^:]+:[^:]+$' then split_part(k, ':', 3)
  end
$$;

--   secret  admin_auth: only a signed-in Admin Panel tab can see or change it
--   private pwreset:<email>: only the admin reads them (they hold emails)
--   owner   a player's own save: the player and the admin
--   shared  things every signed-in player writes during play:
--           mods (hunts, the Guild Market), Skaar Uverkhron rooms,
--           fights, chat and shared maps
--   admin   everything else (home page text, previews, bans, live
--           broadcast, the shared AI world, balance…): anyone reads,
--           only the admin writes
create or replace function flake_private.key_class(k text) returns text
language sql immutable set search_path = '' as $$
  select case
    when k = 'admin_auth' then 'secret'
    when k like 'pwreset:%' then 'private'
    when flake_private.key_owner(k) is not null then 'owner'
    when k = 'mods' or k ~ '^(su_room|su_fight|su_chat|su_map):' then 'shared'
    else 'admin'
  end
$$;

create or replace function flake_private.config_can_read(k text) returns boolean
language sql stable set search_path = '' as $$
  select case flake_private.key_class(k)
    when 'admin'   then true
    when 'shared'  then true
    when 'owner'   then flake_private.account_ok(flake_private.key_owner(k)) or flake_private.is_admin()
    when 'private' then flake_private.is_admin()
    when 'secret'  then flake_private.is_admin()   -- only to let the admin change it
    else false
  end
$$;

create or replace function flake_private.config_can_write(k text) returns boolean
language sql stable set search_path = '' as $$
  select case flake_private.key_class(k)
    when 'admin'   then flake_private.is_admin()
    when 'shared'  then flake_private.signed_in()
    when 'owner'   then flake_private.account_ok(flake_private.key_owner(k)) or flake_private.is_admin()
    when 'private' then flake_private.is_admin()
    when 'secret'  then flake_private.is_admin()
    else false
  end
$$;

-- a password hash may only change through flake_change_password or the admin;
-- a routine save carrying an old hash can no longer undo a password change
create or replace function flake_private.guard_pass_hash() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.pass_hash is distinct from old.pass_hash
     and coalesce(current_setting('flake.pass_change', true), '') <> 'on'
     and not flake_private.is_admin() then
    new.pass_hash := old.pass_hash;
    if new.data ? 'passHash' then new.data := jsonb_set(new.data, '{passHash}', to_jsonb(old.pass_hash)); end if;
  end if;
  return new;
end $$;

grant execute on all functions in schema flake_private to anon, authenticated;

-- ============================================================
-- Functions the game calls (POST /rest/v1/rpc/<name>)
-- ============================================================

-- Sign in. null: no account with that email. { ok:false }: wrong password.
-- { ok:true, row:{ id, email, pass_hash, data, … } }: signed in.
create or replace function public.flake_sign_in(p_email text, p_pass_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.dya_accounts;
begin
  select * into r from public.dya_accounts a where a.email = lower(trim(p_email));
  if not found then return null; end if;
  if r.pass_hash is distinct from p_pass_hash then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'row', to_jsonb(r));
end $$;

-- Is this email already used? (sign-up)
create or replace function public.flake_email_taken(p_email text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from public.dya_accounts a where a.email = lower(trim(p_email)))
$$;

-- Change a password. p_old is the current hash (the admin may pass anything).
create or replace function public.flake_change_password(p_id text, p_old text, p_new text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_new is null or length(p_new) = 0 then return false; end if;
  perform set_config('flake.pass_change', 'on', true);
  update public.dya_accounts a
     set pass_hash = p_new,
         data = a.data || jsonb_build_object('passHash', p_new, 'savedAt', floor(extract(epoch from now()) * 1000)::bigint),
         updated_at = now()
   where a.id = p_id and (a.pass_hash = p_old or flake_private.is_admin());
  return found;
end $$;

-- "Forgot your password?" A request for the Admin Panel; nobody else can read it.
create or replace function public.flake_request_reset(p_email text, p_note text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(coalesce(p_email, '')));
begin
  if e !~ '^[^@\s]+@[^@\s]+$' or length(e) > 200 then return false; end if;
  insert into public.dya_config (key, value, updated_at)
  values ('pwreset:' || e,
          jsonb_build_object('email', e, 'note', left(coalesce(p_note, ''), 300), 'at', floor(extract(epoch from now()) * 1000)::bigint),
          now())
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at;
  return true;
end $$;

-- The Admin Panel's salt and iteration count (not the hash), or null if it
-- has not been set up yet.
create or replace function public.flake_admin_params() returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('salt', c.value ->> 'salt', 'iter', (c.value ->> 'iter')::int)
    from public.dya_config c where c.key = 'admin_auth'
$$;

-- Is this the Admin Panel's PBKDF2 hash?
create or replace function public.flake_admin_check(p_hash text) returns boolean
language sql security definer set search_path = '' as $$
  select coalesce((select c.value ->> 'hash' from public.dya_config c where c.key = 'admin_auth') = p_hash, false)
$$;

-- Does the database recognise this request? (a check for the Admin Panel and
-- for testing: it says only whether YOUR OWN headers are good)
create or replace function public.flake_whoami() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'account', flake_private.hdr('x-flake-account'),
    'signed_in', flake_private.account_ok(flake_private.hdr('x-flake-account')),
    'admin', flake_private.is_admin())
$$;

revoke all on function public.flake_whoami() from public;
grant execute on function public.flake_whoami() to anon, authenticated;
revoke all on function public.flake_sign_in(text, text) from public;
revoke all on function public.flake_email_taken(text) from public;
revoke all on function public.flake_change_password(text, text, text) from public;
revoke all on function public.flake_request_reset(text, text) from public;
revoke all on function public.flake_admin_params() from public;
revoke all on function public.flake_admin_check(text) from public;
grant execute on function public.flake_sign_in(text, text) to anon, authenticated;
grant execute on function public.flake_email_taken(text) to anon, authenticated;
grant execute on function public.flake_change_password(text, text, text) to anon, authenticated;
grant execute on function public.flake_request_reset(text, text) to anon, authenticated;
grant execute on function public.flake_admin_params() to anon, authenticated;
grant execute on function public.flake_admin_check(text) to anon, authenticated;

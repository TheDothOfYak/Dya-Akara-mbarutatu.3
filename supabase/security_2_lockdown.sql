-- © 2026 Isaac Flake. All Rights Reserved.
-- ============================================================
-- FLAKE GAMES — supabase/security_2_lockdown.sql
-- Step 2 of 2. Replaces the open policies with real ones.
--
-- Run it only after security_1_functions.sql AND after the game code
-- that sends the x-flake-* headers is live on the site. A browser tab
-- still running the old code will stop saving until it is reloaded.
--
-- To undo it in an emergency, run security_undo.sql (puts the old open
-- policies back). Nothing here deletes any data.
--
-- What it does
--   dya_accounts  only the account itself (or the admin) can read or
--                 change its row: no more reading everyone's email and
--                 password hash. Sign-in goes through flake_sign_in.
--                 Anyone may still create a new account.
--   dya_config    see flake_private.key_class: the admin password can't
--                 be read or replaced, players' saves are private to them,
--                 password-reset requests are admin-only, and admin
--                 settings (home page, bans, previews, live broadcast, the
--                 AI world…) can only be changed by the admin.
--   dya_bans      anyone reads, only the admin writes.
--   the rest      (players, friends, messages, market, tournaments,
--                 season queue) anyone reads, only signed-in players
--                 write.
-- ============================================================

-- ---------- dya_accounts ----------
drop policy if exists "dya accounts open" on public.dya_accounts;
drop policy if exists "flake accounts read" on public.dya_accounts;
drop policy if exists "flake accounts create" on public.dya_accounts;
drop policy if exists "flake accounts update" on public.dya_accounts;
drop policy if exists "flake accounts delete" on public.dya_accounts;
create policy "flake accounts read"   on public.dya_accounts for select using (flake_private.account_ok(id) or flake_private.is_admin());
create policy "flake accounts create" on public.dya_accounts for insert with check (true);
create policy "flake accounts update" on public.dya_accounts for update using (flake_private.account_ok(id) or flake_private.is_admin()) with check (true);
create policy "flake accounts delete" on public.dya_accounts for delete using (flake_private.account_ok(id) or flake_private.is_admin());

drop trigger if exists flake_guard_pass_hash on public.dya_accounts;
create trigger flake_guard_pass_hash before update on public.dya_accounts
  for each row execute function flake_private.guard_pass_hash();

-- ---------- dya_config ----------
drop policy if exists "dya config open" on public.dya_config;
drop policy if exists "flake config read" on public.dya_config;
drop policy if exists "flake config create" on public.dya_config;
drop policy if exists "flake config update" on public.dya_config;
drop policy if exists "flake config delete" on public.dya_config;
create policy "flake config read"   on public.dya_config for select using (flake_private.config_can_read(key));
create policy "flake config create" on public.dya_config for insert with check (
  flake_private.config_can_write(key)
  or (key = 'admin_auth' and not flake_private.admin_exists()));   -- the very first Admin Panel setup
create policy "flake config update" on public.dya_config for update
  using (flake_private.config_can_write(key))
  with check (flake_private.config_can_write(key) or key = 'admin_auth');
create policy "flake config delete" on public.dya_config for delete using (flake_private.config_can_write(key));

-- ---------- dya_bans ----------
drop policy if exists "dya bans open" on public.dya_bans;
drop policy if exists "flake bans read" on public.dya_bans;
drop policy if exists "flake bans write" on public.dya_bans;
create policy "flake bans read"  on public.dya_bans for select using (true);
create policy "flake bans write" on public.dya_bans for all using (flake_private.is_admin()) with check (flake_private.is_admin());

-- ---------- the shared online tables: anyone reads, signed-in players write ----------
do $$
declare t text; old text;
begin
  foreach t in array array['dya_players','dya_friend_requests','dya_friends','dya_listings','dya_messages',
                           'dya_tournaments','dya_tournament_players','dya_season_queue'] loop
    old := case t
      when 'dya_players' then 'dya players open'
      when 'dya_friend_requests' then 'dya requests open'
      when 'dya_friends' then 'dya friends open'
      when 'dya_listings' then 'dya listings open'
      when 'dya_messages' then 'dya messages open'
      when 'dya_tournaments' then 'dya tournaments open'
      when 'dya_tournament_players' then 'dya trn players open'
      when 'dya_season_queue' then 'dya season queue open'
    end;
    execute format('drop policy if exists %I on public.%I', old, t);
    execute format('drop policy if exists %I on public.%I', 'flake read', t);
    execute format('drop policy if exists %I on public.%I', 'flake insert', t);
    execute format('drop policy if exists %I on public.%I', 'flake update', t);
    execute format('drop policy if exists %I on public.%I', 'flake delete', t);
    execute format('create policy %I on public.%I for select using (true)', 'flake read', t);
    execute format('create policy %I on public.%I for insert with check (flake_private.signed_in())', 'flake insert', t);
    execute format('create policy %I on public.%I for update using (flake_private.signed_in()) with check (flake_private.signed_in())', 'flake update', t);
    execute format('create policy %I on public.%I for delete using (flake_private.signed_in())', 'flake delete', t);
  end loop;
end $$;

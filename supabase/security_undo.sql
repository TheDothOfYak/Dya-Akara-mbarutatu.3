-- © 2026 Isaac Flake. All Rights Reserved.
-- ============================================================
-- FLAKE GAMES — supabase/security_undo.sql
-- EMERGENCY ONLY: puts back the old open policies that
-- security_2_lockdown.sql replaced, in case the lock-down breaks
-- something on the live site. It deletes no data. Once the problem is
-- fixed, run security_2_lockdown.sql again.
-- ============================================================

drop trigger if exists flake_guard_pass_hash on public.dya_accounts;

do $$
declare t text; p record;
begin
  foreach t in array array['dya_accounts','dya_config','dya_bans','dya_players','dya_friend_requests','dya_friends',
                           'dya_listings','dya_messages','dya_tournaments','dya_tournament_players','dya_season_queue'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t and policyname like 'flake %' loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;
end $$;

drop policy if exists "dya players open"  on public.dya_players;
drop policy if exists "dya requests open" on public.dya_friend_requests;
drop policy if exists "dya friends open"  on public.dya_friends;
drop policy if exists "dya listings open" on public.dya_listings;
drop policy if exists "dya config open"   on public.dya_config;
drop policy if exists "dya accounts open" on public.dya_accounts;
drop policy if exists "dya bans open"     on public.dya_bans;
drop policy if exists "dya tournaments open"  on public.dya_tournaments;
drop policy if exists "dya trn players open"  on public.dya_tournament_players;
drop policy if exists "dya season queue open" on public.dya_season_queue;
drop policy if exists "dya messages open"     on public.dya_messages;
create policy "dya players open"  on public.dya_players         for all using (true) with check (true);
create policy "dya requests open" on public.dya_friend_requests for all using (true) with check (true);
create policy "dya friends open"  on public.dya_friends         for all using (true) with check (true);
create policy "dya listings open" on public.dya_listings        for all using (true) with check (true);
create policy "dya config open"   on public.dya_config          for all using (true) with check (true);
create policy "dya accounts open" on public.dya_accounts        for all using (true) with check (true);
create policy "dya bans open"     on public.dya_bans            for all using (true) with check (true);
create policy "dya tournaments open"  on public.dya_tournaments        for all using (true) with check (true);
create policy "dya trn players open"  on public.dya_tournament_players for all using (true) with check (true);
create policy "dya season queue open" on public.dya_season_queue       for all using (true) with check (true);
create policy "dya messages open"     on public.dya_messages           for all using (true) with check (true);

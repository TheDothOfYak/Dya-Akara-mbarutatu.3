-- © 2026 Isaac Flake. All Rights Reserved.
-- Checks the database lock-down (supabase/security_*.sql) as the public
-- "anon" role, the way the website reaches the database. Run by
-- tests/test_db_security.js against a throwaway local Postgres.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- seed (as the owner, bypassing the rules)
insert into dya_accounts (id, email, pass_hash, data) values
  ('acc_a', 'a@x.com', '111', '{"displayName":"A","passHash":"111"}'),
  ('acc_b', 'b@x.com', '222', '{"displayName":"B","passHash":"222"}');
insert into dya_config (key, value) values
  ('admin_auth', '{"salt":"00","iter":1,"hash":"ADMINHASH"}'),
  ('mods', '{"rev":1}'), ('flake_hub', '{"studio":"X"}'),
  ('rpg_save:acc_a', '{"a":1}'), ('fbw3:acc_a:rw3_hero', '"h"'), ('mini:pr:acc_b', '{"b":1}'),
  ('pwreset:c@x.com', '{"email":"c@x.com"}'), ('su_room:ABCD', '{"seq":1}');
insert into dya_bans (account_id, reason) values ('acc_b', 'test');

create function pg_temp.as_who(acc text, secret text, adm text) returns void language sql as $$
  select set_config('request.headers', json_build_object('x-flake-account', acc, 'x-flake-secret', secret, 'x-flake-admin', adm)::text, false)
$$;
create table pg_temp.results (name text, ok boolean);
grant all on pg_temp.results to anon;
create function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into pg_temp.results values (name, coalesce(ok, false)) $$;

set role anon;

-- ---------- nobody signed in ----------
select pg_temp.as_who(null, null, null);
select pg_temp.check('stranger sees no accounts', (select count(*) from dya_accounts) = 0);
select pg_temp.check('stranger cannot read admin_auth', not exists (select 1 from dya_config where key = 'admin_auth'));
select pg_temp.check('stranger cannot read a player save', not exists (select 1 from dya_config where key like 'rpg_save:%' or key like 'fbw3:%' or key like 'mini:%'));
select pg_temp.check('stranger cannot read reset requests', not exists (select 1 from dya_config where key like 'pwreset:%'));
select pg_temp.check('stranger reads public settings', exists (select 1 from dya_config where key = 'flake_hub') and exists (select 1 from dya_config where key = 'mods'));
select pg_temp.check('stranger reads bans', exists (select 1 from dya_bans));
with u as (update dya_config set value = '{"hash":"MINE"}' where key = 'admin_auth' returning 1) select pg_temp.check('stranger cannot replace admin_auth', (select count(*) from u) = 0);
with u as (update dya_config set value = '{}' where key = 'flake_hub' returning 1) select pg_temp.check('stranger cannot change home page text', (select count(*) from u) = 0);
with d as (delete from dya_bans returning 1) select pg_temp.check('stranger cannot lift bans', (select count(*) from d) = 0);
with u as (update dya_config set value = '{}' where key = 'mods' returning 1) select pg_temp.check('stranger cannot change mods', (select count(*) from u) = 0);
select pg_temp.check('sign in: right password', (flake_sign_in('A@x.com ', '111') ->> 'ok')::boolean);
select pg_temp.check('sign in: wrong password', not (flake_sign_in('a@x.com', '999') ->> 'ok')::boolean);
select pg_temp.check('sign in: no such email', flake_sign_in('zz@x.com', '1') is null);
select pg_temp.check('sign in returns the save', flake_sign_in('a@x.com', '111') -> 'row' -> 'data' ->> 'displayName' = 'A');
select pg_temp.check('email taken', flake_email_taken('b@x.com') and not flake_email_taken('new@x.com'));
select pg_temp.check('reset request accepted', flake_request_reset('c@x.com', 'help'));
select pg_temp.check('bad reset email refused', not flake_request_reset('nope', ''));
select pg_temp.check('admin params give no hash', flake_admin_params() ->> 'hash' is null and flake_admin_params() ->> 'salt' = '00');
select pg_temp.check('admin check', flake_admin_check('ADMINHASH') and not flake_admin_check('x'));
insert into dya_accounts (id, email, pass_hash, data) values ('acc_c', 'c@x.com', '333', '{}');
select pg_temp.check('anyone can sign up', flake_email_taken('c@x.com'));
do $$ begin
  begin insert into dya_config (key, value) values ('admin_auth', '{"hash":"MINE"}');
        insert into pg_temp.results values ('stranger cannot add a second admin_auth', false);
  exception when others then insert into pg_temp.results values ('stranger cannot add a second admin_auth', true); end;
  begin insert into dya_players (id, friend_code) values (gen_random_uuid(), 'X1');
        insert into pg_temp.results values ('stranger cannot write online tables', false);
  exception when others then insert into pg_temp.results values ('stranger cannot write online tables', true); end;
end $$;

-- ---------- signed in as A ----------
select pg_temp.as_who('acc_a', '111', null);
select pg_temp.check('whoami: A', (flake_whoami() ->> 'signed_in')::boolean and not (flake_whoami() ->> 'admin')::boolean);
select pg_temp.check('A sees only A', (select array_agg(id) from dya_accounts) = array['acc_a']);
select pg_temp.check('A reads own saves', (select count(*) from dya_config where key in ('rpg_save:acc_a', 'fbw3:acc_a:rw3_hero')) = 2);
select pg_temp.check('A cannot read B save', not exists (select 1 from dya_config where key = 'mini:pr:acc_b'));
insert into dya_config (key, value) values ('mini:lr:acc_a', '{}') on conflict (key) do update set value = excluded.value;
insert into dya_config (key, value) values ('rpg_save:acc_a', '{"a":2}') on conflict (key) do update set value = excluded.value;
select pg_temp.check('A upserts own saves', (select value ->> 'a' from dya_config where key = 'rpg_save:acc_a') = '2');
with u as (update dya_config set value = '{}' where key = 'mini:pr:acc_b' returning 1) select pg_temp.check('A cannot change B save', (select count(*) from u) = 0);
update dya_config set value = '{"rev":2}' where key = 'mods';
select pg_temp.check('A (a player) can update mods', (select value ->> 'rev' from dya_config where key = 'mods') = '2');
update dya_config set value = '{"seq":2}' where key = 'su_room:ABCD';
select pg_temp.check('A can play in a shared room', (select value ->> 'seq' from dya_config where key = 'su_room:ABCD') = '2');
with u as (update dya_config set value = '{}' where key = 'flake_hub' returning 1) select pg_temp.check('A cannot change admin settings', (select count(*) from u) = 0);
with u as (update dya_accounts set data = '{}' where id = 'acc_b' returning 1) select pg_temp.check('A cannot change B account', (select count(*) from u) = 0);
insert into dya_accounts (id, email, pass_hash, data) values ('acc_a', 'a@x.com', 'OLD', '{"displayName":"A2","passHash":"OLD"}')
  on conflict (id) do update set data = excluded.data, pass_hash = excluded.pass_hash;
select pg_temp.check('A saves own account', (select data ->> 'displayName' from dya_accounts where id = 'acc_a') = 'A2');
select pg_temp.check('a save cannot change the password', (select pass_hash from dya_accounts where id = 'acc_a') = '111');
update dya_accounts set session_id = 'tok' where id = 'acc_a';
select pg_temp.check('A claims own session', (select session_id from dya_accounts where id = 'acc_a') = 'tok');
insert into dya_players (id, friend_code) values ('00000000-0000-0000-0000-000000000001', 'A1');
select pg_temp.check('A writes online tables', exists (select 1 from dya_players where friend_code = 'A1'));
select pg_temp.check('wrong old password refused', not flake_change_password('acc_a', '999', '444'));
select pg_temp.check('A changes password', flake_change_password('acc_a', '111', '444'));
select pg_temp.as_who('acc_a', '111', null);
select pg_temp.check('old secret stops working', (select count(*) from dya_accounts) = 0);
select pg_temp.as_who('acc_a', '444', null);
select pg_temp.check('new secret works', (select data ->> 'passHash' from dya_accounts where id = 'acc_a') = '444');
select pg_temp.as_who('acc_a', '111', null);
select pg_temp.check('A with a wrong secret reads no save', not exists (select 1 from dya_config where key like 'rpg_save:%'));

-- ---------- the admin ----------
select pg_temp.as_who(null, null, 'ADMINHASH');
select pg_temp.check('whoami: admin', (flake_whoami() ->> 'admin')::boolean and not (flake_whoami() ->> 'signed_in')::boolean);
select pg_temp.check('admin sees every account', (select count(*) from dya_accounts) = 3);
select pg_temp.check('admin reads reset requests', exists (select 1 from dya_config where key = 'pwreset:c@x.com'));
select pg_temp.check('admin reads every save', (select count(*) from dya_config where key like 'mini:%') = 2);
update dya_config set value = '{"studio":"Y"}' where key = 'flake_hub';
select pg_temp.check('admin changes settings', (select value ->> 'studio' from dya_config where key = 'flake_hub') = 'Y');
update dya_accounts set pass_hash = '555' where id = 'acc_b';
select pg_temp.check('admin sets a password', (select pass_hash from dya_accounts where id = 'acc_b') = '555');
delete from dya_bans where account_id = 'acc_b';
select pg_temp.check('admin lifts a ban', not exists (select 1 from dya_bans));
update dya_config set value = '{"salt":"01","iter":1,"hash":"NEWHASH"}' where key = 'admin_auth';
select pg_temp.check('admin changes the admin password', flake_admin_check('NEWHASH'));
select pg_temp.check('old admin hash stops working', not exists (select 1 from dya_accounts));
select pg_temp.as_who(null, null, 'ADMINHASH');
with u as (update dya_config set value = '{}' where key = 'flake_hub' returning 1) select pg_temp.check('old admin hash cannot write', (select count(*) from u) = 0);

reset role;
select case when ok then '  PASS  ' else '  FAIL  ' end || name from pg_temp.results;
select case when bool_and(ok) then 'all passed (' || count(*) || ')' else 'FAILED' end from pg_temp.results;

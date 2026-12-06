-- Tools Ka Pitara — Supabase schema (ONE project, separate schema per website)
-- Run this in Supabase Dashboard -> SQL Editor -> New query, then Run.
-- The same file pattern repeats for other sites: create schema `kalasha`,
-- `roastmyresume`, etc. and the same tables inside it. Data never mixes:
-- each site only ever queries its own schema.
--
-- Auth: Supabase Auth (email/password + Google) — passwords are stored by
-- Supabase, never in our tables. auth.users is shared across schemas, but
-- every row below is owned by one user_id and RLS blocks cross-user reads.

create schema if not exists pitara;

-- 1. Profile: one row per user, created at signup
create table if not exists pitara.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text,
  call_name text,          -- "What should we call you?" (Help AI uses this)
  profession text,
  language text default 'en',
  plan text default 'free', -- free | pro_monthly | pro_yearly
  created_at timestamptz default now()
);
alter table pitara.profiles enable row level security;
-- Idempotent: the file must be re-runnable (owner re-runs it to pick up the
-- trigger + RPC). Drop first, or a duplicate-policy error stops the script.
drop policy if exists "own profile only" on pitara.profiles;
create policy "own profile only" on pitara.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- 2. Favourites: one row per (user, tool)
create table if not exists pitara.favourites (
  user_id uuid references auth.users(id) on delete cascade,
  tool_id text not null,
  created_at timestamptz default now(),
  primary key (user_id, tool_id)
);
alter table pitara.favourites enable row level security;
drop policy if exists "own favourites only" on pitara.favourites;
create policy "own favourites only" on pitara.favourites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. Recents: last tools used (site keeps latest ~10 per user in the app)
create table if not exists pitara.recents (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,
  tool_id text not null,
  used_at timestamptz default now()
);
alter table pitara.recents enable row level security;
drop policy if exists "own recents only" on pitara.recents;
create policy "own recents only" on pitara.recents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Daily download count: enforces the "3 free downloads/day" server-side
-- (today's count survives a device change; Pro users bypass via plan check)
create table if not exists pitara.usage_daily (
  user_id uuid references auth.users(id) on delete cascade,
  day date not null,
  downloads int default 0,
  primary key (user_id, day)
);
alter table pitara.usage_daily enable row level security;
-- Split policies per operation, with NO DELETE policy: nothing legitimate
-- ever deletes a usage row, and a single FOR ALL policy let a user DELETE
-- (or PATCH downloads=0 / day=tomorrow) their own row and reset the quota.
-- Drop the old single policy name too, for DBs that ran the v2.5.1 file.
drop policy if exists "own usage only" on pitara.usage_daily;
drop policy if exists "own usage read" on pitara.usage_daily;
drop policy if exists "own usage insert" on pitara.usage_daily;
drop policy if exists "own usage update" on pitara.usage_daily;
create policy "own usage read" on pitara.usage_daily
  for select using (auth.uid() = user_id);
create policy "own usage insert" on pitara.usage_daily
  for insert with check (auth.uid() = user_id);
create policy "own usage update" on pitara.usage_daily
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. Tool events: anonymous-or-user analytics for the owner admin dashboard
-- (which tool, what action, when — NO file contents, NO file names)
create table if not exists pitara.tool_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  tool_id text not null,
  event text not null check (event in ('open','download','fav')),
  created_at timestamptz default now()
);
alter table pitara.tool_events enable row level security;
-- anyone using the site may log an event, but only their OWN user_id (or
-- anonymous); a forged event with someone else's user_id is rejected, so
-- admin stats cannot be poisoned with the public anon key. Only the owner
-- (service_role key, entered in admin.html on the owner's device only)
-- may read them.
drop policy if exists "anyone may log events" on pitara.tool_events;
create policy "anyone may log events" on pitara.tool_events
  for insert with check (user_id is null or user_id = auth.uid());
drop policy if exists "no public read of events" on pitara.tool_events;
create policy "no public read of events" on pitara.tool_events
  for select using (false);

-- 6. Free-download limit, enforced in the database (not just the browser):
-- a Free user may not record a 4th download on the same day.
create or replace function pitara.check_free_download()
returns trigger language plpgsql as $$
declare
  p text; ist_day date := (now() at time zone 'Asia/Kolkata')::date;
begin
  -- Checks NEW.downloads (the value being written), NOT the old row: in a
  -- BEFORE UPDATE trigger the old row is the pre-update value, so an upsert
  -- jumping 0 -> 100 or an insert of downloads=99 on a fresh day would have
  -- sailed through the old check. The day is IST, matching the client
  -- (the server date is UTC; 00:00-05:30 IST is a different UTC day).
  -- The limit 3 matches CONFIG.freePerDay=3; if the owner changes
  -- freePerDay, update the 3s here and in record_download() too.
  -- MONOTONIC + DAY-IMMUTABLE (v2.5.3): without these, the cap alone was
  -- bypassable — a user could PATCH downloads=0, PATCH day=tomorrow, or
  -- DELETE the row and count up from 0 again. UPDATE may only raise the
  -- counter (the RPC's +1 still passes) and may never move the day;
  -- DELETE is rejected outright (and there is no DELETE RLS policy either).
  if tg_op = 'DELETE' then
    raise exception 'usage rows cannot be deleted';
  end if;
  select plan into p from pitara.profiles where id = new.user_id;
  if p in ('pro_monthly','pro_yearly') then return new; end if;
  if tg_op = 'UPDATE' then
    if new.downloads < old.downloads then
      raise exception 'downloads can only increase';
    end if;
    if new.day <> old.day then
      raise exception 'day cannot be changed';
    end if;
  end if;
  if new.day <> ist_day then return new; end if; -- stale/future-dated row, not today's quota
  if new.downloads > 3 then
    raise exception 'free daily limit reached';
  end if;
  return new;
end $$;

-- Attach the trigger (the function above did nothing until this existed).
-- Re-run this file in SQL Editor if the schema was created from an older
-- version without the trigger; the client also enforces the limit in JS.
drop trigger if exists trg_check_free_download on pitara.usage_daily;
create trigger trg_check_free_download
  before insert or update or delete on pitara.usage_daily
  for each row execute function pitara.check_free_download();

-- 7. Atomic download counter (closes the read-then-write race).
-- One statement: INSERT ... ON CONFLICT DO UPDATE SET downloads =
-- downloads + 1, so two tabs / a double-click cannot both read used=2
-- and both write 3. Raises when the limit is passed; the failed statement
-- rolls back, so the 4th download is never recorded.
create or replace function pitara.record_download(p_user uuid, p_day date, p_limit int default 3)
returns int language plpgsql as $$
declare
  used int; p text; lim int := 3;
begin
  -- The limit is server-side (lim = 3); p_limit is accepted only for
  -- backward compatibility with the deployed client and is IGNORED —
  -- a direct RPC call with p_limit=999999 must not raise the cap (the
  -- trigger's hard cap of 3 was the only thing stopping that before).
  -- If the owner changes CONFIG.freePerDay, update `lim` here and the 3
  -- in check_free_download() too.
  select plan into p from pitara.profiles where id = p_user;
  if p in ('pro_monthly','pro_yearly') then return 0; end if; -- Pro: no quota consumed
  insert into pitara.usage_daily(user_id, day, downloads)
    values (p_user, p_day, 1)
    on conflict (user_id, day) do update set downloads = pitara.usage_daily.downloads + 1
    returning downloads into used;
  if used > lim then raise exception 'free daily limit reached'; end if;
  return used;
end $$;

-- 8. Plan is NOT client-writable.
-- profiles RLS lets a user update their own row, so without this any
-- logged-in user could PATCH {"plan":"pro_yearly"} with the public anon
-- key and grant themselves Pro. This trigger rejects plan changes made
-- by an authenticated user (auth.uid() is set); the owner / service_role
-- (auth.uid() is null) can still set plans, e.g. after a real payment.
-- The Settings "which plan would you consider?" answer is plan INTEREST
-- only — the client never sends it to the DB (see app.js saveSettings).
create or replace function pitara.protect_plan()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null
     and new.plan is distinct from coalesce(old.plan, 'free') then
    raise exception 'plan can only be changed by the owner';
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_plan on pitara.profiles;
create trigger trg_protect_plan
  before insert or update on pitara.profiles
  for each row execute function pitara.protect_plan();

-- 9. Grants — WITHOUT these, PostgREST answers every pitara call with
-- HTTP 401 {"code":"42501","message":"permission denied for schema pitara"}.
-- That error means the schema IS exposed (a non-exposed schema gives
-- PGRST106 "Invalid schema" instead), but the anon/authenticated roles
-- have no USAGE on the schema, so no table is reachable at all — the site
-- then runs in local mode even though the dashboard shows pitara exposed.
-- Tables created in SQL Editor as postgres do NOT inherit any grant to
-- anon/authenticated; RLS policies alone do not grant access, they only
-- restrict it. These statements are idempotent: re-running this file is
-- safe. The owner must re-run this file once in SQL Editor to pick them
-- up (same step as before — no new dashboard toggle is needed).
-- RLS stays on for every table: grants open the door, policies still
-- decide which rows each role may touch (e.g. tool_events SELECT stays
-- `using (false)` for anon, so only the service_role admin reads them).
grant usage on schema pitara to anon, authenticated;
grant select, insert, update, delete on all tables in schema pitara to anon, authenticated;
grant usage, select on all sequences in schema pitara to anon, authenticated;
alter default privileges in schema pitara grant select, insert, update, delete on tables to anon, authenticated;
alter default privileges in schema pitara grant usage, select on sequences to anon, authenticated;
-- F4 (v2.6.1): EXPLICIT grants for service_role too — the admin page reads
-- pitara with the service_role key, so the role must have USAGE on the
-- schema and SELECT on the tables/sequences (it bypasses RLS, but grants
-- are still required for the schema to be reachable at all). Harmless and
-- explicit; RLS policies above are unchanged.
-- v2.6.2: narrowed to SELECT only, to match the admin page's claim that it
-- "only ever runs SELECTs". (A service_role key holder already has full DB
-- access by nature of the key — this is about the grant matching the claim,
-- not a new vulnerability.)
grant usage on schema pitara to service_role;
grant select on all tables in schema pitara to service_role;
grant usage, select on all sequences in schema pitara to service_role;
alter default privileges in schema pitara grant select on tables to service_role;
alter default privileges in schema pitara grant usage, select on sequences to service_role;
-- The atomic download counter is called by the client with the anon key.
grant execute on function pitara.record_download(uuid, date, int) to anon, authenticated;

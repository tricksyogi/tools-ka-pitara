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
create policy "own usage only" on pitara.usage_daily
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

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
-- anyone using the site may log an event; only the owner (service_role key,
-- entered in admin.html on the owner's device only) may read them
create policy "anyone may log events" on pitara.tool_events
  for insert with check (true);
create policy "no public read of events" on pitara.tool_events
  for select using (false);

-- 6. Free-download limit, enforced in the database (not just the browser):
-- a Free user may not record a 4th download on the same day.
create or replace function pitara.check_free_download()
returns trigger language plpgsql as $$
declare
  d int; p text;
begin
  select plan into p from pitara.profiles where id = new.user_id;
  if p in ('pro_monthly','pro_yearly') then return new; end if;
  select downloads into d from pitara.usage_daily
    where user_id = new.user_id and day = current_date;
  if coalesce(d,0) >= 3 then
    raise exception 'free daily limit reached';
  end if;
  return new;
end $$;

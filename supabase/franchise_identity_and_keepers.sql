-- Run this once in your Supabase Dashboard -> SQL Editor
-- Sets up:
--   1. franchise_members      (maps login emails -> franchise_id + commissioner role)
--   2. keeper_portal_settings (controls league-wide Sealed vs Revealed state per season)
--   3. keeper_submissions     (locked by RLS so managers can only read/write their own picks)
--   4. keeper_submission_status view (lets everyone see WHO submitted without exposing picks)

-- ---------------------------------------------------------------------------
-- 1. Franchise Members (Email -> Franchise mapping)
-- ---------------------------------------------------------------------------
create table if not exists public.franchise_members (
  email text primary key,
  franchise_id text not null unique,
  manager_name text not null,
  is_commissioner boolean not null default false,
  claimed_at timestamptz not null default now()
);

alter table public.franchise_members enable row level security;

-- Helper functions (SECURITY DEFINER so RLS policies stay fast and non-recursive)
create or replace function public.current_user_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.is_league_commissioner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.franchise_members
    where lower(email) = public.current_user_email()
      and is_commissioner = true
  );
$$;

create or replace function public.current_user_franchise_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select franchise_id
  from public.franchise_members
  where lower(email) = public.current_user_email()
  limit 1;
$$;

-- Everyone signed in can read franchise_members (needed to know which teams are already claimed)
drop policy if exists "Authenticated users can read franchise members" on public.franchise_members;
create policy "Authenticated users can read franchise members"
  on public.franchise_members
  for select
  to authenticated
  using (true);

-- A signed-in user can self-claim an unclaimed franchise once (cannot grant themselves commissioner)
drop policy if exists "Users can self-claim an unclaimed franchise" on public.franchise_members;
create policy "Users can self-claim an unclaimed franchise"
  on public.franchise_members
  for insert
  to authenticated
  with check (
    lower(email) = public.current_user_email()
    and is_commissioner = false
  );

-- Commissioners can insert/update/delete any member mapping
drop policy if exists "Commissioners can manage franchise members" on public.franchise_members;
create policy "Commissioners can manage franchise members"
  on public.franchise_members
  for all
  to authenticated
  using (public.is_league_commissioner())
  with check (public.is_league_commissioner());

-- ---------------------------------------------------------------------------
-- 2. Keeper Portal Settings (League-wide Reveal toggle)
-- ---------------------------------------------------------------------------
create table if not exists public.keeper_portal_settings (
  target_season integer primary key,
  is_revealed boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.keeper_portal_settings enable row level security;

drop policy if exists "Authenticated users can read portal settings" on public.keeper_portal_settings;
create policy "Authenticated users can read portal settings"
  on public.keeper_portal_settings
  for select
  to authenticated
  using (true);

drop policy if exists "Commissioners can update portal settings" on public.keeper_portal_settings;
create policy "Commissioners can update portal settings"
  on public.keeper_portal_settings
  for all
  to authenticated
  using (public.is_league_commissioner())
  with check (public.is_league_commissioner());

-- ---------------------------------------------------------------------------
-- 3. Keeper Submissions (Strict RLS: own franchise or commissioner, or revealed)
-- ---------------------------------------------------------------------------
create table if not exists public.keeper_submissions (
  id uuid primary key default gen_random_uuid(),
  target_season integer not null,
  franchise_id text not null,
  manager_name text not null,
  veteran_player_name text,
  rookie_keepers jsonb not null default '[]'::jsonb,
  submitted_by_email text not null,
  updated_at timestamptz not null default now(),
  unique (target_season, franchise_id)
);

alter table public.keeper_submissions enable row level security;

-- Drop any old wide-open policies if you ran the earlier keeper_submissions.sql
drop policy if exists "Authenticated users can read keeper submissions" on public.keeper_submissions;
drop policy if exists "Authenticated users can insert keeper submissions" on public.keeper_submissions;
drop policy if exists "Authenticated users can update keeper submissions" on public.keeper_submissions;

drop policy if exists "Read own keepers or all when revealed or commissioner" on public.keeper_submissions;
create policy "Read own keepers or all when revealed or commissioner"
  on public.keeper_submissions
  for select
  to authenticated
  using (
    franchise_id = public.current_user_franchise_id()
    or public.is_league_commissioner()
    or exists (
      select 1
      from public.keeper_portal_settings s
      where s.target_season = keeper_submissions.target_season
        and s.is_revealed = true
    )
  );

drop policy if exists "Insert own keepers or commissioner" on public.keeper_submissions;
create policy "Insert own keepers or commissioner"
  on public.keeper_submissions
  for insert
  to authenticated
  with check (
    franchise_id = public.current_user_franchise_id()
    or public.is_league_commissioner()
  );

drop policy if exists "Update own keepers or commissioner" on public.keeper_submissions;
create policy "Update own keepers or commissioner"
  on public.keeper_submissions
  for update
  to authenticated
  using (
    franchise_id = public.current_user_franchise_id()
    or public.is_league_commissioner()
  )
  with check (
    franchise_id = public.current_user_franchise_id()
    or public.is_league_commissioner()
  );

-- ---------------------------------------------------------------------------
-- 4. Safe Submission Status Function (Shows WHO submitted, NEVER player names)
-- ---------------------------------------------------------------------------
create or replace function public.get_keeper_submission_status(p_target_season integer)
returns table (
  franchise_id text,
  manager_name text,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select ks.franchise_id, ks.manager_name, ks.updated_at
  from public.keeper_submissions ks
  where ks.target_season = p_target_season;
$$;

grant execute on function public.get_keeper_submission_status(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. OPTIONAL: Make yourself Commissioner right away!
--    After claiming your team in the app, run this (replace with your email):
--
--    update public.franchise_members
--    set is_commissioner = true
--    where lower(email) = lower('your-email@example.com');
-- ---------------------------------------------------------------------------

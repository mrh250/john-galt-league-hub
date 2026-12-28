-- Run this once in your Supabase Dashboard -> SQL Editor
-- Implements all 3 security upgrades:
--   1. Commissioner-approved franchise claims (status = 'pending' | 'approved')
--   2. Private Supabase Storage bucket ('league-data') readable ONLY by approved members
--   3. Hidden member emails (managers can only read their own franchise_members row)

-- ---------------------------------------------------------------------------
-- 1. Upgrade franchise_members with approval status + partial unique index
-- ---------------------------------------------------------------------------
alter table public.franchise_members
  add column if not exists status text not null default 'pending'
  check (status in ('pending', 'approved'));

-- Mark any existing rows (such as your commissioner row) as approved
update public.franchise_members
set status = 'approved'
where status is distinct from 'approved';

-- Replace the hard unique constraint on franchise_id with a partial unique index
-- so a pending request from someone else cannot block the real manager from requesting
alter table public.franchise_members
  drop constraint if exists franchise_members_franchise_id_key;

create unique index if not exists franchise_members_approved_franchise_uidx
  on public.franchise_members (franchise_id)
  where status = 'approved';

-- ---------------------------------------------------------------------------
-- 2. Update helper functions to require status = 'approved'
-- ---------------------------------------------------------------------------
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
      and status = 'approved'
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
    and status = 'approved'
  limit 1;
$$;

-- Safe RPC returning ONLY approved franchise_ids (never exposes member emails)
create or replace function public.get_approved_franchise_ids()
returns table (franchise_id text)
language sql
stable
security definer
set search_path = public
as $$
  select fm.franchise_id
  from public.franchise_members fm
  where fm.status = 'approved';
$$;

grant execute on function public.get_approved_franchise_ids() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Tighten franchise_members RLS (hide other managers' emails + pending-only self-claim)
-- ---------------------------------------------------------------------------
drop policy if exists "Authenticated users can read franchise members" on public.franchise_members;
drop policy if exists "Users can self-claim an unclaimed franchise" on public.franchise_members;
drop policy if exists "Commissioners can manage franchise members" on public.franchise_members;

-- Managers can ONLY read their own row; Commissioner can read all rows (to approve/reject)
drop policy if exists "Users can read own franchise membership or commissioner all" on public.franchise_members;
create policy "Users can read own franchise membership or commissioner all"
  on public.franchise_members
  for select
  to authenticated
  using (
    lower(email) = public.current_user_email()
    or public.is_league_commissioner()
  );

-- New users can only submit a PENDING claim request for themselves (cannot self-approve)
drop policy if exists "Users can submit pending franchise claim" on public.franchise_members;
create policy "Users can submit pending franchise claim"
  on public.franchise_members
  for insert
  to authenticated
  with check (
    lower(email) = public.current_user_email()
    and is_commissioner = false
    and status = 'pending'
  );

-- Commissioner has full control (approve, reject, reassign)
create policy "Commissioners can manage franchise members"
  on public.franchise_members
  for all
  to authenticated
  using (public.is_league_commissioner())
  with check (public.is_league_commissioner());

-- ---------------------------------------------------------------------------
-- 4. Private Supabase Storage bucket for league-data.json
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('league-data', 'league-data', false)
on conflict (id) do update set public = false;

-- Only approved league members (or commissioner) can download files from 'league-data'
drop policy if exists "Approved members can read private league data" on storage.objects;
create policy "Approved members can read private league data"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'league-data'
    and (
      public.current_user_franchise_id() is not null
      or public.is_league_commissioner()
    )
  );

-- Only commissioner can upload/overwrite files in 'league-data'
drop policy if exists "Commissioners can upload private league data" on storage.objects;
create policy "Commissioners can upload private league data"
  on storage.objects
  for all
  to authenticated
  using (
    bucket_id = 'league-data'
    and public.is_league_commissioner()
  )
  with check (
    bucket_id = 'league-data'
    and public.is_league_commissioner()
  );

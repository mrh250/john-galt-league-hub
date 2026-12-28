-- Run this once in your Supabase Dashboard -> SQL Editor
-- Creates the table powering the Keeper Submission Portal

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

-- Allow signed-in league members to read and submit keepers
create policy "Authenticated users can read keeper submissions"
  on public.keeper_submissions
  for select
  to authenticated
  using (true);

create policy "Authenticated users can insert keeper submissions"
  on public.keeper_submissions
  for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update keeper submissions"
  on public.keeper_submissions
  for update
  to authenticated
  using (true)
  with check (true);

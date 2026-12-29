-- Run this once in your Supabase Dashboard -> SQL Editor
-- Adds:
--   1. league_polls & league_poll_votes (strict 1-vote-per-approved-franchise RLS)
--   2. commissioner_posts (Commissioner's Bulletin & Weekly Power Rankings)

-- ---------------------------------------------------------------------------
-- 1. League Polls & Rule Votes
-- ---------------------------------------------------------------------------
create table if not exists public.league_polls (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  options jsonb not null default '[]'::jsonb,
  is_open boolean not null default true,
  created_by_email text not null,
  created_at timestamptz not null default now()
);

alter table public.league_polls enable row level security;

drop policy if exists "Approved members can read polls" on public.league_polls;
create policy "Approved members can read polls"
  on public.league_polls
  for select
  to authenticated
  using (
    public.current_user_franchise_id() is not null
    or public.is_league_commissioner()
  );

drop policy if exists "Commissioners can manage polls" on public.league_polls;
create policy "Commissioners can manage polls"
  on public.league_polls
  for all
  to authenticated
  using (public.is_league_commissioner())
  with check (public.is_league_commissioner());

create table if not exists public.league_poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.league_polls(id) on delete cascade,
  franchise_id text not null,
  manager_name text not null,
  option_index integer not null,
  updated_at timestamptz not null default now(),
  unique (poll_id, franchise_id)
);

alter table public.league_poll_votes enable row level security;

drop policy if exists "Approved members can read poll votes" on public.league_poll_votes;
create policy "Approved members can read poll votes"
  on public.league_poll_votes
  for select
  to authenticated
  using (
    public.current_user_franchise_id() is not null
    or public.is_league_commissioner()
  );

drop policy if exists "Approved members can cast own franchise vote on open polls" on public.league_poll_votes;
create policy "Approved members can cast own franchise vote on open polls"
  on public.league_poll_votes
  for insert
  to authenticated
  with check (
    franchise_id = public.current_user_franchise_id()
    and exists (
      select 1 from public.league_polls p
      where p.id = league_poll_votes.poll_id and p.is_open = true
    )
  );

drop policy if exists "Approved members can update own franchise vote on open polls" on public.league_poll_votes;
create policy "Approved members can update own franchise vote on open polls"
  on public.league_poll_votes
  for update
  to authenticated
  using (
    franchise_id = public.current_user_franchise_id()
    and exists (
      select 1 from public.league_polls p
      where p.id = league_poll_votes.poll_id and p.is_open = true
    )
  )
  with check (
    franchise_id = public.current_user_franchise_id()
    and exists (
      select 1 from public.league_polls p
      where p.id = league_poll_votes.poll_id and p.is_open = true
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Commissioner's Bulletin & Weekly Power Rankings
-- ---------------------------------------------------------------------------
create table if not exists public.commissioner_posts (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'announcement'
    check (category in ('announcement', 'power_rankings', 'rules', 'recap')),
  title text not null,
  body text not null,
  rankings jsonb not null default '[]'::jsonb,
  is_pinned boolean not null default false,
  author_name text not null,
  created_at timestamptz not null default now()
);

alter table public.commissioner_posts enable row level security;

drop policy if exists "Approved members can read commissioner posts" on public.commissioner_posts;
create policy "Approved members can read commissioner posts"
  on public.commissioner_posts
  for select
  to authenticated
  using (
    public.current_user_franchise_id() is not null
    or public.is_league_commissioner()
  );

drop policy if exists "Commissioners can manage commissioner posts" on public.commissioner_posts;
create policy "Commissioners can manage commissioner posts"
  on public.commissioner_posts
  for all
  to authenticated
  using (public.is_league_commissioner())
  with check (public.is_league_commissioner());

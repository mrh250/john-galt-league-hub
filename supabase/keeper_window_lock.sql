-- Run this once in your Supabase Dashboard -> SQL Editor
-- Adds a Commissioner-controlled Open/Locked toggle (is_open) to keeper_portal_settings
-- and enforces it in RLS so managers cannot submit while the portal is locked.

alter table public.keeper_portal_settings
  add column if not exists is_open boolean not null default false;

-- Enforce that regular managers can only insert/update keepers when is_open = true
drop policy if exists "Insert own keepers or commissioner" on public.keeper_submissions;
create policy "Insert own keepers or commissioner"
  on public.keeper_submissions
  for insert
  to authenticated
  with check (
    public.is_league_commissioner()
    or (
      franchise_id = public.current_user_franchise_id()
      and exists (
        select 1
        from public.keeper_portal_settings s
        where s.target_season = keeper_submissions.target_season
          and s.is_open = true
      )
    )
  );

drop policy if exists "Update own keepers or commissioner" on public.keeper_submissions;
create policy "Update own keepers or commissioner"
  on public.keeper_submissions
  for update
  to authenticated
  using (
    public.is_league_commissioner()
    or (
      franchise_id = public.current_user_franchise_id()
      and exists (
        select 1
        from public.keeper_portal_settings s
        where s.target_season = keeper_submissions.target_season
          and s.is_open = true
      )
    )
  )
  with check (
    public.is_league_commissioner()
    or (
      franchise_id = public.current_user_franchise_id()
      and exists (
        select 1
        from public.keeper_portal_settings s
        where s.target_season = keeper_submissions.target_season
          and s.is_open = true
      )
    )
  );

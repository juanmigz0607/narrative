-- Migration: 0002_rls_policies.sql
-- Purpose: Enable Row Level Security and strict per-user ownership policies
--          on all user-owned tables.

-- ============================================================================
-- RLS for public.profiles
-- ============================================================================
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============================================================================
-- RLS for public.daily_reports
-- ============================================================================
alter table public.daily_reports enable row level security;

drop policy if exists "daily_reports_select_own" on public.daily_reports;
create policy "daily_reports_select_own"
  on public.daily_reports
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "daily_reports_insert_own" on public.daily_reports;
create policy "daily_reports_insert_own"
  on public.daily_reports
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "daily_reports_update_own" on public.daily_reports;
create policy "daily_reports_update_own"
  on public.daily_reports
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "daily_reports_delete_own" on public.daily_reports;
create policy "daily_reports_delete_own"
  on public.daily_reports
  for delete
  to authenticated
  using (auth.uid() = user_id);

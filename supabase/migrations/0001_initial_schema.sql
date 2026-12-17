-- Migration: 0001_initial_schema.sql
-- Purpose: Create core profiles and daily_reports tables, constraints, indexes, triggers,
--          and single-student registration status helper.

create extension if not exists pgcrypto;

-- Automatically keep updated_at current on every UPDATE
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- Table: public.profiles
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  student_number text not null default '',
  school text not null default '',
  course text not null default '',
  year_level text not null default '',
  company_name text not null default '',
  department text not null default '',
  supervisor_name text not null default '',
  training_start_date date,
  required_ojt_hours integer,
  timezone text not null default 'Asia/Manila',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_required_ojt_hours_check
    check (required_ojt_hours is null or (required_ojt_hours > 0 and required_ojt_hours <= 5000)),
  constraint profiles_timezone_nonempty_check
    check (char_length(trim(timezone)) > 0)
);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- Table: public.daily_reports
-- ============================================================================
create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  report_date date not null,
  status text not null default 'draft',
  activities text not null default '',
  observations text not null default '',
  learnings text not null default '',
  generated_narrative text,
  approved_narrative text,
  approved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint daily_reports_status_check
    check (status in ('draft', 'generated', 'approved')),
  constraint daily_reports_user_date_unique
    unique (user_id, report_date),
  constraint daily_reports_approved_consistency_check
    check (
      (status = 'approved' and approved_at is not null)
      or (status <> 'approved' and approved_at is null)
    )
);

create index if not exists idx_daily_reports_user_date
  on public.daily_reports (user_id, report_date desc);

create index if not exists idx_daily_reports_user_status
  on public.daily_reports (user_id, status);

drop trigger if exists set_daily_reports_updated_at on public.daily_reports;
create trigger set_daily_reports_updated_at
  before update on public.daily_reports
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- Auth Trigger: auto-create profile row when a new auth user signs up
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ============================================================================
-- Single-student registration helper (returns boolean only; exposes no PII)
-- ============================================================================
create or replace function public.is_registration_open()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (select 1 from public.profiles limit 1);
$$;

revoke all on function public.is_registration_open() from public;
grant execute on function public.is_registration_open() to anon, authenticated;

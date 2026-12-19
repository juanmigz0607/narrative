-- Migration: 0004_guest_mode.sql
-- Purpose: Support optional login (guest mode via Supabase anonymous sign-ins).
--
-- Guests are real auth.users rows with is_anonymous = true. They use the
-- `authenticated` role, so the existing ownership policies (auth.uid() = owner)
-- already isolate each guest's profile, reports, and storage objects.
--
-- This migration makes the initial-registration check ignore guest accounts,
-- so a guest visiting the app does not close standalone registration.

create or replace function public.is_registration_open()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where coalesce(u.is_anonymous, false) = false
  );
$$;

revoke all on function public.is_registration_open() from public;
grant execute on function public.is_registration_open() to anon, authenticated;

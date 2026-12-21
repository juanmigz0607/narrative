-- Migration: 0008_student_registration_campus.sql
-- Purpose: Add campus column to public.profiles and populate full_name, course,
--          section, and campus from auth signup metadata in handle_new_user().

alter table public.profiles
  add column if not exists campus text not null default '';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, course, section, campus)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'course'), ''), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'section'), ''), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'campus'), ''), '')
  )
  on conflict (id) do update
  set
    full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end,
    course = case when excluded.course <> '' then excluded.course else public.profiles.course end,
    section = case when excluded.section <> '' then excluded.section else public.profiles.section end,
    campus = case when excluded.campus <> '' then excluded.campus else public.profiles.campus end;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

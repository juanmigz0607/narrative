-- Migration: 0005_workspace_templates_and_images.sql
-- Purpose: Add reusable report_templates, extend daily_reports with workspace
--          fields and template references, and add report_images metadata table
--          with strict Row Level Security and future AI observation fields.

-- ============================================================================
-- Table: public.report_templates
-- ============================================================================
create table if not exists public.report_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text not null default '',
  sections jsonb not null default '[]'::jsonb,
  formatting jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint report_templates_name_length_check
    check (char_length(trim(name)) between 1 and 120),
  constraint report_templates_sections_array_check
    check (jsonb_typeof(sections) = 'array'),
  constraint report_templates_formatting_object_check
    check (jsonb_typeof(formatting) = 'object')
);

create index if not exists idx_report_templates_user_created
  on public.report_templates (user_id, created_at asc);

create unique index if not exists idx_report_templates_one_default_per_user
  on public.report_templates (user_id)
  where is_default = true;

drop trigger if exists set_report_templates_updated_at on public.report_templates;
create trigger set_report_templates_updated_at
  before update on public.report_templates
  for each row
  execute function public.set_updated_at();

alter table public.report_templates enable row level security;

drop policy if exists "report_templates_select_own" on public.report_templates;
create policy "report_templates_select_own"
  on public.report_templates
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "report_templates_insert_own" on public.report_templates;
create policy "report_templates_insert_own"
  on public.report_templates
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "report_templates_update_own" on public.report_templates;
create policy "report_templates_update_own"
  on public.report_templates
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "report_templates_delete_own" on public.report_templates;
create policy "report_templates_delete_own"
  on public.report_templates
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- Extend Table: public.daily_reports
-- ============================================================================
alter table public.daily_reports
  add column if not exists tools_used text not null default '',
  add column if not exists problems_encountered text not null default '',
  add column if not exists template_id uuid references public.report_templates (id) on delete set null,
  add column if not exists template_snapshot jsonb;

create index if not exists idx_daily_reports_template_id
  on public.daily_reports (template_id)
  where template_id is not null;

-- Prevent attaching another user's template_id to a daily report
create or replace function public.validate_daily_report_template()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.template_id is not null then
    if not exists (
      select 1
      from public.report_templates t
      where t.id = new.template_id
        and t.user_id = new.user_id
    ) then
      raise exception 'Selected template does not belong to this user.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists check_daily_report_template_owner on public.daily_reports;
create trigger check_daily_report_template_owner
  before insert or update of template_id, user_id on public.daily_reports
  for each row
  execute function public.validate_daily_report_template();

-- ============================================================================
-- Table: public.report_images
-- ============================================================================
create table if not exists public.report_images (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.daily_reports (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  caption text not null default '',
  sort_order integer not null default 0,
  ai_observation text,
  ai_observation_verified boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint report_images_mime_type_check
    check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  constraint report_images_size_bytes_check
    check (size_bytes > 0 and size_bytes <= 10485760),
  constraint report_images_sort_order_check
    check (sort_order >= 0),
  constraint report_images_file_name_check
    check (char_length(trim(file_name)) between 1 and 255)
);

create index if not exists idx_report_images_report_order
  on public.report_images (report_id, sort_order asc, created_at asc);

create index if not exists idx_report_images_user_id
  on public.report_images (user_id);

drop trigger if exists set_report_images_updated_at on public.report_images;
create trigger set_report_images_updated_at
  before update on public.report_images
  for each row
  execute function public.set_updated_at();

alter table public.report_images enable row level security;

drop policy if exists "report_images_select_own" on public.report_images;
create policy "report_images_select_own"
  on public.report_images
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.daily_reports r
      where r.id = report_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "report_images_insert_own" on public.report_images;
create policy "report_images_insert_own"
  on public.report_images
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.daily_reports r
      where r.id = report_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "report_images_update_own" on public.report_images;
create policy "report_images_update_own"
  on public.report_images
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.daily_reports r
      where r.id = report_id
        and r.user_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.daily_reports r
      where r.id = report_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "report_images_delete_own" on public.report_images;
create policy "report_images_delete_own"
  on public.report_images
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.daily_reports r
      where r.id = report_id
        and r.user_id = (select auth.uid())
    )
  );

-- ============================================================================
-- Seed default template automatically when a new profile is created
-- ============================================================================
create or replace function public.seed_default_report_template()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.report_templates (
    user_id,
    name,
    description,
    sections,
    formatting,
    is_default
  )
  values (
    new.id,
    'Standard OJT Daily Narrative',
    'Default academic OJT daily narrative structure covering daily tasks, tools, learnings, and wrap-up.',
    '[
      {
        "id": "sec-introduction",
        "heading": "Introduction",
        "description": "Brief overview of the reporting date, workplace context, and shift focus.",
        "formatting": {
          "headingStyle": "numbered",
          "bodyStyle": "paragraph",
          "toneHint": "Concise, objective first-person opening",
          "required": true
        }
      },
      {
        "id": "sec-activities",
        "heading": "Activities Performed",
        "description": "Detailed chronological account of assigned tasks and completed deliverables.",
        "formatting": {
          "headingStyle": "numbered",
          "bodyStyle": "paragraph",
          "toneHint": "Clear, structured first-person narrative",
          "required": true
        }
      },
      {
        "id": "sec-tools",
        "heading": "Tools and Equipment Used",
        "description": "Software, hardware, instruments, and systems utilized during the shift.",
        "formatting": {
          "headingStyle": "numbered",
          "bodyStyle": "bullets",
          "toneHint": "Accurate technical naming",
          "required": false
        }
      },
      {
        "id": "sec-learnings",
        "heading": "Experiences and Learnings",
        "description": "Problems encountered, solutions applied, skills gained, and key workplace observations.",
        "formatting": {
          "headingStyle": "numbered",
          "bodyStyle": "paragraph",
          "toneHint": "Reflective and professional",
          "required": true
        }
      },
      {
        "id": "sec-conclusion",
        "heading": "Conclusion",
        "description": "Summary of the day''s overall progress and readiness for subsequent tasks.",
        "formatting": {
          "headingStyle": "numbered",
          "bodyStyle": "paragraph",
          "toneHint": "Formal closing summary",
          "required": true
        }
      }
    ]'::jsonb,
    '{
      "headingCase": "title",
      "numberingStyle": "numeric",
      "includeDateHeader": true,
      "includeStudentHeader": true,
      "includePhotoAppendix": true
    }'::jsonb,
    true
  )
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_profile_created_seed_template on public.profiles;
create trigger on_profile_created_seed_template
  after insert on public.profiles
  for each row
  execute function public.seed_default_report_template();

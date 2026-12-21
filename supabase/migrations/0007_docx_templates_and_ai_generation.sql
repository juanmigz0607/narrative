-- Migration: 0007_docx_templates_and_ai_generation.sql
-- Purpose: Add private report-templates storage bucket (immutable DOCX originals),
--          extend profiles, report_templates (DOCX metadata + field_mapping),
--          and daily_reports (work_time, structured AI output, export paths).

-- ============================================================================
-- Private Storage Bucket: report-templates (immutable original DOCX files)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-templates',
  'report-templates',
  false,
  26214400, -- 25 MiB
  array[
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================================
-- Extend Table: public.profiles
-- ============================================================================
alter table public.profiles
  add column if not exists section text not null default '',
  add column if not exists company_address text not null default '';

-- ============================================================================
-- Extend Table: public.report_templates
-- ============================================================================
alter table public.report_templates
  add column if not exists source_docx_path text unique,
  add column if not exists source_docx_name text,
  add column if not exists source_docx_size_bytes integer,
  add column if not exists source_docx_sha256 text,
  add column if not exists docx_structure jsonb,
  add column if not exists field_mapping jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'report_templates_docx_size_check'
  ) then
    alter table public.report_templates
      add constraint report_templates_docx_size_check
      check (
        source_docx_size_bytes is null
        or (source_docx_size_bytes > 0 and source_docx_size_bytes <= 26214400)
      );
  end if;
end $$;

-- ============================================================================
-- Extend Table: public.daily_reports
-- ============================================================================
alter table public.daily_reports
  add column if not exists work_time text not null default '',
  add column if not exists generated_structured jsonb,
  add column if not exists exported_docx_path text,
  add column if not exists exported_pdf_path text;

-- ============================================================================
-- Storage ownership helper & RLS policies for report-templates bucket
-- Path format: {user_id}/{template_id}/{filename}.docx
-- Note: No UPDATE policy is granted so uploaded DOCX originals remain immutable.
-- ============================================================================
create or replace function public.owns_template_storage_object(object_name text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    (select auth.uid()) is not null
    and array_length(storage.foldername(object_name), 1) = 2
    and (storage.foldername(object_name))[1] = (select auth.uid())::text
    and exists (
      select 1
      from public.report_templates t
      where t.id::text = (storage.foldername(object_name))[2]
        and t.user_id = (select auth.uid())
    );
$$;

revoke all on function public.owns_template_storage_object(text) from public, anon;
grant execute on function public.owns_template_storage_object(text) to authenticated;

drop policy if exists "template_storage_select_own" on storage.objects;
create policy "template_storage_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'report-templates'
    and public.owns_template_storage_object(name)
  );

drop policy if exists "template_storage_insert_own" on storage.objects;
create policy "template_storage_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'report-templates'
    and public.owns_template_storage_object(name)
  );

drop policy if exists "template_storage_delete_own" on storage.objects;
create policy "template_storage_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'report-templates'
    and public.owns_template_storage_object(name)
  );

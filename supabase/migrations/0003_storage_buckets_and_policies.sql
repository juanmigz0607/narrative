-- Migration: 0003_storage_buckets_and_policies.sql
-- Purpose: Provision private storage buckets (report-images, report-exports)
--          and enforce {user_id}/{report_id}/{filename} ownership policies.

-- ============================================================================
-- Private Storage Buckets
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'report-images',
    'report-images',
    false,
    10485760, -- 10 MiB
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'report-exports',
    'report-exports',
    false,
    26214400, -- 25 MiB
    array[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  )
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================================
-- Helper: verify storage object path matches {user_id}/{report_id}/{filename}
--         and that {report_id} is owned by auth.uid()
-- ============================================================================
create or replace function public.owns_report_storage_object(object_name text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    auth.uid() is not null
    and array_length(storage.foldername(object_name), 1) = 2
    and (storage.foldername(object_name))[1] = auth.uid()::text
    and exists (
      select 1
      from public.daily_reports r
      where r.id::text = (storage.foldername(object_name))[2]
        and r.user_id = auth.uid()
    );
$$;

revoke all on function public.owns_report_storage_object(text) from public;
grant execute on function public.owns_report_storage_object(text) to authenticated;

-- ============================================================================
-- Storage Policies on storage.objects (private buckets only)
-- ============================================================================
drop policy if exists "report_storage_select_own" on storage.objects;
create policy "report_storage_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id in ('report-images', 'report-exports')
    and public.owns_report_storage_object(name)
  );

drop policy if exists "report_storage_insert_own" on storage.objects;
create policy "report_storage_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id in ('report-images', 'report-exports')
    and public.owns_report_storage_object(name)
  );

drop policy if exists "report_storage_update_own" on storage.objects;
create policy "report_storage_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id in ('report-images', 'report-exports')
    and public.owns_report_storage_object(name)
  )
  with check (
    bucket_id in ('report-images', 'report-exports')
    and public.owns_report_storage_object(name)
  );

drop policy if exists "report_storage_delete_own" on storage.objects;
create policy "report_storage_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('report-images', 'report-exports')
    and public.owns_report_storage_object(name)
  );

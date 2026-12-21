-- Migration: 0006_security_hardening.sql
-- Purpose: Address Supabase security advisor findings on trigger functions and search_path.

alter function public.set_updated_at() set search_path = public;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.seed_default_report_template() from public, anon, authenticated;
revoke execute on function public.owns_report_storage_object(text) from public, anon;
grant execute on function public.owns_report_storage_object(text) to authenticated;

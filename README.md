# AutoNarrate — Phase 1: Foundation

AutoNarrate is a single-student OJT Daily Narrative Report workspace built with Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4, Zod, and Supabase (PostgreSQL, Auth, Storage, SSR).

## Prerequisites

- Node.js 20+ and npm
- A Supabase project (cloud or local via Supabase CLI + Docker)

## 1. Environment Configuration

Copy `.env.example` to `.env.local` and supply your Supabase project values:

```powershell
Copy-Item .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Your Supabase publishable key (`sb_publishable_...`)
- `NEXT_PUBLIC_APP_URL` — Base URL of the app (e.g., `http://localhost:3000`)
- `ALLOW_INITIAL_REGISTRATION` — Set to `true` **only** while provisioning the initial student account, then set to `false`
- `REGISTRATION_INVITE_CODE` — Optional one-time code required on `/register` during initial provisioning

Never place `SUPABASE_SERVICE_ROLE_KEY` or database passwords in `.env.local` or client-accessible files.

## 2. Apply Database & Storage Migrations

Run the version-controlled SQL migrations in order against your Supabase PostgreSQL database (via Supabase CLI `supabase db push` or the Supabase SQL Editor):

1. `supabase/migrations/0001_initial_schema.sql` — Creates `public.profiles`, `public.daily_reports`, indexes, `updated_at` triggers, unique `(user_id, report_date)` constraint, `handle_new_user()` trigger, and `is_registration_open()` helper.
2. `supabase/migrations/0002_rls_policies.sql` — Enables Row Level Security and strict per-user policies on `profiles` and `daily_reports`.
3. `supabase/migrations/0003_storage_buckets_and_policies.sql` — Creates private buckets `report-images` and `report-exports` and enforces `{user_id}/{report_id}/{filename}` ownership policies.

## 3. Initial Single-Student Provisioning

1. Set `ALLOW_INITIAL_REGISTRATION=true` (and optionally `REGISTRATION_INVITE_CODE`) in `.env.local`.
2. Start the dev server: `npm run dev`.
3. Visit `http://localhost:3000/register` and create the student account.
4. Once registered, set `ALLOW_INITIAL_REGISTRATION=false` in `.env.local` and restart the server.
5. In the Supabase Dashboard under **Authentication → Providers → Email**, disable **Allow new users to sign up** to enforce single-student lockdown at the Auth provider layer as well.

## 4. Optional Login (Guest Mode)

Login is optional. On `/login`, **Continue as guest** starts a Supabase anonymous session, so the app can be used right away for free.

- Guests are real (anonymous) Supabase users. RLS and storage ownership rules apply to them exactly as they do to signed-in students.
- Guest data is tied to the browser session. Signing out or clearing browser data loses access, and the app warns before a guest signs out.
- To keep their data, a guest opens **Profile Settings → Save your guest account**, enters an email, confirms it, then sets a password.

Required Supabase Dashboard settings (**Authentication → Sign In / Providers**):

1. Enable **Allow anonymous sign-ins**.
2. Enable **Allow manual linking** (required to convert a guest into a permanent account).
3. Recommended for production: enable CAPTCHA protection and review the anonymous sign-in rate limit (**Authentication → Rate Limits**) to limit abuse.
4. Add `http://localhost:3000/api/auth/callback` (and your production URL) under **Authentication → URL Configuration → Redirect URLs**.

Apply `supabase/migrations/0004_guest_mode.sql` after the first three migrations.

## 5. Verification Commands

```powershell
npm run typecheck
npm run lint
npm run build
```

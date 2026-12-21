import type { Metadata } from "next";
import { getCurrentProfile } from "@/lib/supabase/auth";
import { AppShell } from "@/components/layout/app-shell";
import { ProfileForm } from "@/components/settings/profile-form";
import { AccountCard } from "@/components/settings/account-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile Settings",
};

export default async function SettingsPage() {
  const { user, profile } = await getCurrentProfile();
  const isGuest = Boolean(user.is_anonymous);

  const studentName =
    profile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "") ||
    (isGuest ? "Guest" : "Student");

  return (
    <AppShell
      studentName={studentName}
      studentEmail={user.email ?? ""}
      isGuest={isGuest}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D63ED]">
            Student Configuration
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Profile Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your academic credentials and OJT placement information. All
            changes are validated and saved securely to your Supabase profile.
          </p>
        </div>

        <AccountCard
          isGuest={isGuest}
          email={user.email ?? null}
          pendingEmail={user.new_email ?? null}
        />

        <ProfileForm initialProfile={profile} />
      </div>
    </AppShell>
  );
}

import type { Metadata } from "next";
import { getCurrentProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { listUserTemplatesWithDefault } from "@/lib/templates/defaults";
import { AppShell } from "@/components/layout/app-shell";
import { ReportWorkspace } from "@/components/reports/report-workspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New Daily Report",
};

export default async function NewReportPage() {
  const { user, profile } = await getCurrentProfile();
  const isGuest = Boolean(user.is_anonymous);
  const supabase = await createClient();

  const { templates } = await listUserTemplatesWithDefault(supabase, user.id);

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
      <ReportWorkspace
        initialReport={null}
        initialImages={[]}
        templates={templates}
        profile={profile}
      />
    </AppShell>
  );
}

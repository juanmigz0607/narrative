import type { Metadata } from "next";
import { getCurrentProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { listUserTemplatesWithDefault } from "@/lib/templates/defaults";
import { AppShell } from "@/components/layout/app-shell";
import { TemplateManager } from "@/components/templates/template-manager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Report Templates",
};

export default async function TemplatesPage() {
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
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D63ED]">
            Reusable Structures
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Report Templates
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, customize, duplicate, and reorder sections for your OJT
            daily narrative reports.
          </p>
        </div>

        <TemplateManager
          initialTemplates={templates}
          profile={profile}
        />
      </div>
    </AppShell>
  );
}

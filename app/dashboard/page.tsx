import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";
import { StatCards } from "@/components/dashboard/stat-cards";
import { RecentReports } from "@/components/dashboard/recent-reports";
import { CreateReportTrigger } from "@/components/dashboard/create-report-trigger";
import { Alert } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const { user, profile } = await getCurrentProfile();
  const isGuest = Boolean(user.is_anonymous);
  const supabase = await createClient();

  const [
    { count: totalCount },
    { count: draftCount },
    { count: approvedCount },
    { data: recentReports },
  ] = await Promise.all([
    supabase
      .from("daily_reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("daily_reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "draft"),
    supabase
      .from("daily_reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "approved"),
    supabase
      .from("daily_reports")
      .select("*")
      .eq("user_id", user.id)
      .order("report_date", { ascending: false })
      .limit(10),
  ]);

  const studentName =
    profile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "") ||
    (isGuest ? "Guest" : "Student");

  const profileIncomplete =
    !profile ||
    !profile.full_name.trim() ||
    !profile.school.trim() ||
    !profile.company_name.trim();

  return (
    <AppShell
      studentName={studentName}
      studentEmail={user.email ?? ""}
      isGuest={isGuest}
    >
      <div className="space-y-8">
        {/* Welcome Section */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D63ED]">
              OJT Narrative Overview
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Welcome back, {studentName}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {profile?.company_name
                ? `${profile.company_name}${profile.department ? ` · ${profile.department}` : ""}`
                : "Track your daily OJT narrative reports and training progress."}
            </p>
          </div>
          <div className="shrink-0">
            <CreateReportTrigger />
          </div>
        </section>

        {isGuest && (
          <Alert variant="warning">
            You are using AutoNarrate as a guest. Your reports are saved to this
            browser only.{" "}
            <Link
              href="/settings"
              className="font-medium underline underline-offset-2"
            >
              Save your account
            </Link>{" "}
            to keep them.
          </Alert>
        )}

        {profileIncomplete && (
          <Alert variant="info">
            Complete your academic and OJT host organization details in{" "}
            <Link
              href="/settings"
              className="font-semibold text-[#1D63ED] underline underline-offset-2 hover:text-blue-700"
            >
              Profile Settings
            </Link>{" "}
            so your reports include accurate student metadata.
          </Alert>
        )}

        {/* Statistics */}
        <StatCards
          totalReports={totalCount ?? 0}
          draftReports={draftCount ?? 0}
          approvedReports={approvedCount ?? 0}
        />

        {/* Recent Reports */}
        <RecentReports reports={recentReports ?? []} />
      </div>
    </AppShell>
  );
}

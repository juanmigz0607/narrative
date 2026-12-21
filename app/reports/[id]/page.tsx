import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import {
  PRIVATE_STORAGE_BUCKETS,
  createPrivateSignedUrl,
} from "@/lib/supabase/storage";
import { listUserTemplatesWithDefault } from "@/lib/templates/defaults";
import { AppShell } from "@/components/layout/app-shell";
import { ReportWorkspace } from "@/components/reports/report-workspace";
import type { ReportImageWithUrl } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Daily Report Workspace",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const { user, profile } = await getCurrentProfile();
  const isGuest = Boolean(user.is_anonymous);
  const supabase = await createClient();

  const [{ data: report }, { data: rawImages }, { templates }] =
    await Promise.all([
      supabase
        .from("daily_reports")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("report_images")
        .select("*")
        .eq("report_id", id)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      listUserTemplatesWithDefault(supabase, user.id),
    ]);

  if (!report) {
    notFound();
  }

  const images: ReportImageWithUrl[] = await Promise.all(
    (rawImages ?? []).map(async (img) => {
      const { signedUrl } = await createPrivateSignedUrl(
        supabase,
        PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES,
        img.storage_path,
        3600
      );
      return { ...img, signed_url: signedUrl };
    })
  );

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
        initialReport={report}
        initialImages={images}
        templates={templates}
        profile={profile}
      />
    </AppShell>
  );
}

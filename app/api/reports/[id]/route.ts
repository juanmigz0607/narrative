import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  PRIVATE_STORAGE_BUCKETS,
  createPrivateSignedUrl,
} from "@/lib/supabase/storage";
import { updateDailyReportSchema } from "@/lib/validations/report";
import { buildTemplateSnapshot } from "@/lib/templates/defaults";
import type { DailyReportUpdate, ReportImageWithUrl } from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: report, error: reportError } = await supabase
    .from("daily_reports")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (reportError) {
    return NextResponse.json(
      { error: "Failed to load daily report." },
      { status: 500 }
    );
  }

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const { data: rawImages, error: imagesError } = await supabase
    .from("report_images")
    .select("*")
    .eq("report_id", report.id)
    .eq("user_id", user.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (imagesError) {
    return NextResponse.json(
      { error: "Failed to load report images." },
      { status: 500 }
    );
  }

  const images: ReportImageWithUrl[] = await Promise.all(
    (rawImages ?? []).map(async (img) => {
      const { signedUrl } = await createPrivateSignedUrl(
        supabase,
        PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES,
        img.storage_path,
        3600
      );
      return {
        ...img,
        signed_url: signedUrl,
      };
    })
  );

  return NextResponse.json({ report, images });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = updateDailyReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please fix the highlighted report fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const updates: DailyReportUpdate = {};
  if (parsed.data.report_date !== undefined) {
    updates.report_date = parsed.data.report_date;
  }
  if (parsed.data.activities !== undefined) {
    updates.activities = parsed.data.activities;
  }
  if (parsed.data.work_time !== undefined) {
    updates.work_time = parsed.data.work_time;
  }
  if (parsed.data.tools_used !== undefined) {
    updates.tools_used = parsed.data.tools_used;
  }
  if (parsed.data.problems_encountered !== undefined) {
    updates.problems_encountered = parsed.data.problems_encountered;
  }
  if (parsed.data.learnings !== undefined) {
    updates.learnings = parsed.data.learnings;
  }
  if (parsed.data.observations !== undefined) {
    updates.observations = parsed.data.observations;
  }

  if (parsed.data.template_id !== undefined) {
    if (parsed.data.template_id === null) {
      updates.template_id = null;
      updates.template_snapshot = null;
    } else {
      const { data: template, error: templateError } = await supabase
        .from("report_templates")
        .select("*")
        .eq("id", parsed.data.template_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (templateError || !template) {
        return NextResponse.json(
          { error: "Selected report template was not found." },
          { status: 404 }
        );
      }

      updates.template_id = template.id;
      updates.template_snapshot = buildTemplateSnapshot(template);
    }
  }

  const { data: report, error } = await supabase
    .from("daily_reports")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        {
          error:
            "Another report already uses this date. Choose a different reporting date.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to save report changes." },
      { status: 500 }
    );
  }

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  return NextResponse.json({ report });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: images } = await supabase
    .from("report_images")
    .select("storage_path")
    .eq("report_id", id)
    .eq("user_id", user.id);

  if (images && images.length > 0) {
    const paths = images.map((img) => img.storage_path);
    await supabase.storage
      .from(PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES)
      .remove(paths);
  }

  const { data: deleted, error } = await supabase
    .from("daily_reports")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete report." },
      { status: 500 }
    );
  }

  if (!deleted) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

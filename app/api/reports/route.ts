import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createDailyReportSchema } from "@/lib/validations/report";
import { buildTemplateSnapshot } from "@/lib/templates/defaults";
import type { TemplateSnapshot } from "@/types/database";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: reports, error } = await supabase
    .from("daily_reports")
    .select("*")
    .eq("user_id", user.id)
    .order("report_date", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load daily reports." },
      { status: 500 }
    );
  }

  return NextResponse.json({ reports: reports ?? [] });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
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

  const parsed = createDailyReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please fix the highlighted report fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  let templateId = parsed.data.template_id ?? null;
  let templateSnapshot: TemplateSnapshot | null = null;

  if (templateId) {
    const { data: template, error: templateError } = await supabase
      .from("report_templates")
      .select("*")
      .eq("id", templateId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (templateError || !template) {
      return NextResponse.json(
        { error: "Selected report template was not found." },
        { status: 404 }
      );
    }
    templateSnapshot = buildTemplateSnapshot(template);
  } else {
    // Default to the user's default template if one exists
    const { data: defaultTemplate } = await supabase
      .from("report_templates")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_default", true)
      .maybeSingle();

    if (defaultTemplate) {
      templateId = defaultTemplate.id;
      templateSnapshot = buildTemplateSnapshot(defaultTemplate);
    }
  }

  const { data: report, error } = await supabase
    .from("daily_reports")
    .insert({
      user_id: user.id,
      report_date: parsed.data.report_date,
      status: "draft",
      activities: parsed.data.activities,
      work_time: parsed.data.work_time,
      tools_used: parsed.data.tools_used,
      problems_encountered: parsed.data.problems_encountered,
      observations: parsed.data.observations,
      learnings: parsed.data.learnings,
      template_id: templateId,
      template_snapshot: templateSnapshot,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        {
          error:
            "A daily report for this date already exists. Open the existing report or choose another date.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Failed to create daily report." },
      { status: 500 }
    );
  }

  return NextResponse.json({ report }, { status: 201 });
}

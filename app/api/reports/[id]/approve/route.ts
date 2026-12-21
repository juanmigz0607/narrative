import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { generatedNarrativeOutputSchema } from "@/lib/ai/schemas";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id: reportId } = await context.params;
  if (!UUID_REGEX.test(reportId)) {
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

  const parsed = generatedNarrativeOutputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please ensure the approved narrative fields are valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  // Apply confirmed observation flags and suggested captions to report_images if present
  if (parsed.data.image_observations.length > 0) {
    await Promise.all(
      parsed.data.image_observations.map((obs) =>
        supabase
          .from("report_images")
          .update({
            ai_observation: obs.observation,
            ai_observation_verified: obs.confirmed_by_student,
          })
          .eq("id", obs.image_id)
          .eq("report_id", reportId)
          .eq("user_id", user.id)
      )
    );
  }

  const approvedAt = new Date().toISOString();
  const { data: report, error } = await supabase
    .from("daily_reports")
    .update({
      status: "approved",
      generated_structured: parsed.data,
      generated_narrative: parsed.data.narrative,
      approved_narrative: parsed.data.narrative,
      approved_at: approvedAt,
    })
    .eq("id", reportId)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to approve report." },
      { status: 500 }
    );
  }

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  return NextResponse.json({ report });
}

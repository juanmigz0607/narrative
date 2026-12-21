import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { reorderImagesSchema } from "@/lib/validations/report";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const parsed = reorderImagesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid list of image IDs." },
      { status: 400 }
    );
  }

  const { data: ownedImages, error: fetchError } = await supabase
    .from("report_images")
    .select("id")
    .eq("report_id", reportId)
    .eq("user_id", user.id);

  if (fetchError) {
    return NextResponse.json(
      { error: "Failed to verify report images." },
      { status: 500 }
    );
  }

  const ownedSet = new Set((ownedImages ?? []).map((row) => row.id));
  const uniqueIds = Array.from(new Set(parsed.data.orderedIds));
  if (uniqueIds.some((imgId) => !ownedSet.has(imgId))) {
    return NextResponse.json(
      { error: "One or more image IDs do not belong to this report." },
      { status: 400 }
    );
  }

  const updates = await Promise.all(
    uniqueIds.map((imgId, index) =>
      supabase
        .from("report_images")
        .update({ sort_order: index })
        .eq("id", imgId)
        .eq("report_id", reportId)
        .eq("user_id", user.id)
    )
  );

  if (updates.some((result) => result.error)) {
    return NextResponse.json(
      { error: "Failed to reorder images." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

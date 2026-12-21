import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PRIVATE_STORAGE_BUCKETS } from "@/lib/supabase/storage";
import { updateImageCaptionSchema } from "@/lib/validations/report";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; imageId: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id: reportId, imageId } = await context.params;
  if (!UUID_REGEX.test(reportId) || !UUID_REGEX.test(imageId)) {
    return NextResponse.json(
      { error: "Invalid report or image ID." },
      { status: 400 }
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

  const parsed = updateImageCaptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid caption.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { data: image, error } = await supabase
    .from("report_images")
    .update({ caption: parsed.data.caption })
    .eq("id", imageId)
    .eq("report_id", reportId)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update image caption." },
      { status: 500 }
    );
  }

  if (!image) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  return NextResponse.json({ image });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; imageId: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id: reportId, imageId } = await context.params;
  if (!UUID_REGEX.test(reportId) || !UUID_REGEX.test(imageId)) {
    return NextResponse.json(
      { error: "Invalid report or image ID." },
      { status: 400 }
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

  const { data: existing, error: fetchError } = await supabase
    .from("report_images")
    .select("id, storage_path")
    .eq("id", imageId)
    .eq("report_id", reportId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const { error: deleteError } = await supabase
    .from("report_images")
    .delete()
    .eq("id", imageId)
    .eq("report_id", reportId)
    .eq("user_id", user.id);

  if (deleteError) {
    return NextResponse.json(
      { error: "Failed to remove image." },
      { status: 500 }
    );
  }

  await supabase.storage
    .from(PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES)
    .remove([existing.storage_path]);

  return NextResponse.json({ ok: true });
}

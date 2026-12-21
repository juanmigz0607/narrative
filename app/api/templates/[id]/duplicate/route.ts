import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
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
    return NextResponse.json({ error: "Invalid template ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: source, error: fetchError } = await supabase
    .from("report_templates")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !source) {
    return NextResponse.json({ error: "Template not found." }, { status: 404 });
  }

  const copyName = `${source.name} (Copy)`.slice(0, 120);
  const clonedSections = (source.sections ?? []).map((sec, idx) => ({
    ...sec,
    id: `sec-${Date.now()}-${idx}`,
  }));

  const { data: duplicate, error: insertError } = await supabase
    .from("report_templates")
    .insert({
      user_id: user.id,
      name: copyName,
      description: source.description,
      sections: clonedSections,
      formatting: source.formatting,
      is_default: false,
    })
    .select("*")
    .single();

  if (insertError || !duplicate) {
    return NextResponse.json(
      { error: "Failed to duplicate template." },
      { status: 500 }
    );
  }

  return NextResponse.json({ template: duplicate }, { status: 201 });
}

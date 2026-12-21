import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { listUserTemplatesWithDefault } from "@/lib/templates/defaults";
import { createTemplateSchema } from "@/lib/validations/template";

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

  const { templates, error } = await listUserTemplatesWithDefault(
    supabase,
    user.id
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ templates });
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

  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please fix the highlighted template fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (parsed.data.is_default) {
    await supabase
      .from("report_templates")
      .update({ is_default: false })
      .eq("user_id", user.id)
      .eq("is_default", true);
  }

  const { data: template, error } = await supabase
    .from("report_templates")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      sections: parsed.data.sections,
      formatting: parsed.data.formatting,
      is_default: parsed.data.is_default,
    })
    .select("*")
    .single();

  if (error || !template) {
    return NextResponse.json(
      { error: "Failed to save report template." },
      { status: 500 }
    );
  }

  return NextResponse.json({ template }, { status: 201 });
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { registerSchema } from "@/lib/validations/auth";

function splitCourseAndSection(raw: string): {
  course: string;
  section: string;
} {
  const cleaned = raw.trim();
  const dashMatch = /^(.+?)\s*[-–—/|]\s*(.+)$/.exec(cleaned);
  if (dashMatch) {
    return {
      course: dashMatch[1].trim().slice(0, 160),
      section: dashMatch[2].trim().slice(0, 60),
    };
  }
  const tokens = cleaned.split(/\s+/);
  if (tokens.length >= 2) {
    return {
      course: tokens[0].slice(0, 160),
      section: tokens.slice(1).join(" ").slice(0, 60),
    };
  }
  return { course: cleaned.slice(0, 160), section: "" };
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  if (process.env.DISABLE_STUDENT_REGISTRATION?.toLowerCase() === "true") {
    return NextResponse.json(
      { error: "Student registration is currently disabled." },
      { status: 403 }
    );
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

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please fix the highlighted fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { course, section } = splitCourseAndSection(parsed.data.courseSection);
  const campus = parsed.data.campus?.trim() ?? "";

  const supabase = await createClient();
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        course,
        section,
        campus,
      },
      emailRedirectTo: `${origin.replace(/\/$/, "")}/api/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    if (/rate limit/i.test(error.message)) {
      return NextResponse.json(
        {
          error:
            "Too many verification emails were sent recently. Please wait a few minutes and try again.",
        },
        { status: 429 }
      );
    }

    if (/already registered|already exists|duplicate/i.test(error.message)) {
      return NextResponse.json(
        {
          error:
            "An account with this email address already exists. Please log in or reset your password.",
          fieldErrors: {
            email: ["This email address is already registered."],
          },
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Unable to complete registration." },
      { status: 400 }
    );
  }

  // Supabase returns an empty identities array when email confirmation is enabled
  // and the email already belongs to an existing account.
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return NextResponse.json(
      {
        error:
          "An account with this email address already exists. Please log in or reset your password.",
        fieldErrors: {
          email: ["This email address is already registered."],
        },
      },
      { status: 409 }
    );
  }

  // Ensure profile fields are saved when a session is immediately active.
  if (data.user && data.session) {
    await supabase
      .from("profiles")
      .upsert(
        {
          id: data.user.id,
          full_name: parsed.data.fullName,
          course,
          section,
          campus,
        },
        { onConflict: "id" }
      );
  }

  return NextResponse.json(
    {
      ok: true,
      requiresEmailConfirmation: !data.session,
    },
    { status: 201 }
  );
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { linkEmailSchema } from "@/lib/validations/auth";

/**
 * Step 1 of converting a guest (anonymous) account into a permanent account:
 * link an email identity. Supabase sends a verification email; once verified,
 * the user sets a password via /api/auth/password.
 */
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

  if (!user.is_anonymous) {
    return NextResponse.json(
      { error: "This account already has an email address." },
      { status: 400 }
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

  const parsed = linkEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please enter a valid email address.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const { data, error } = await supabase.auth.updateUser(
    { email: parsed.data.email },
    {
      emailRedirectTo: appUrl
        ? `${appUrl}/api/auth/callback?next=/settings`
        : undefined,
    }
  );

  if (error) {
    return NextResponse.json(
      {
        error:
          error.message ||
          "Unable to link this email address. It may already be in use.",
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    requiresEmailConfirmation: !data.user?.email_confirmed_at,
  });
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { forgotPasswordSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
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

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please enter a valid email address.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin.replace(/\/$/, "")}/api/auth/callback?next=/reset-password`,
    }
  );

  if (error && /rate limit/i.test(error.message)) {
    return NextResponse.json(
      { error: "Too many reset requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  // Always return a generic success message to avoid leaking account existence.
  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, a password reset link has been sent.",
  });
}

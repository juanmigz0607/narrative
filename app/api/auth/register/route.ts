import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRegistrationStatus } from "@/lib/supabase/auth";
import { getRegistrationInviteCode } from "@/lib/supabase/env";
import { registerSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  const status = await getRegistrationStatus();
  if (!status.allowed) {
    return NextResponse.json(
      {
        error:
          status.reason ??
          "Registration is closed for this single-student instance.",
      },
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

  const expectedCode = getRegistrationInviteCode();
  if (expectedCode && parsed.data.inviteCode !== expectedCode) {
    return NextResponse.json(
      {
        error: "Invalid registration invite code.",
        fieldErrors: { inviteCode: ["The invite code is incorrect."] },
      },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: appUrl ? `${appUrl}/api/auth/callback` : undefined,
    },
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Unable to complete registration." },
      { status: 400 }
    );
  }

  // Ensure profile row exists with full_name when a session is immediately active.
  if (data.user && data.session) {
    await supabase
      .from("profiles")
      .upsert(
        {
          id: data.user.id,
          full_name: parsed.data.fullName,
        },
        { onConflict: "id" }
      );
  }

  return NextResponse.json({
    ok: true,
    requiresEmailConfirmation: !data.session,
  });
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Starts a guest session using Supabase anonymous sign-in.
 * The guest gets a real (anonymous) auth user, so RLS ownership rules still apply.
 */
export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on this server." },
      { status: 503 }
    );
  }

  const supabase = await createClient();

  const {
    data: { user: existingUser },
  } = await supabase.auth.getUser();
  if (existingUser) {
    return NextResponse.json({ ok: true });
  }

  const { error } = await supabase.auth.signInAnonymously();

  if (error) {
    const disabled = /anonymous sign-ins are disabled/i.test(error.message);
    return NextResponse.json(
      {
        error: disabled
          ? "Guest access is not enabled yet. Enable Anonymous Sign-Ins in Supabase (Authentication → Sign In / Providers)."
          : "Unable to start a guest session. Please try again shortly.",
      },
      { status: disabled ? 503 : 400 }
    );
  }

  return NextResponse.json({ ok: true });
}

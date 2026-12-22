import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  SESSION_ONLY_COOKIE_NAME,
  getClearSessionOnlyPreferenceCookieOptions,
} from "@/lib/supabase/session-persistence";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return NextResponse.json(
      { error: "Unable to sign out cleanly." },
      { status: 500 }
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_ONLY_COOKIE_NAME,
    "",
    getClearSessionOnlyPreferenceCookieOptions()
  );

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  getCallbackOrigin,
  sanitizeRedirectPath,
} from "@/lib/validations/auth";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const { searchParams } = requestUrl;
  const origin = getCallbackOrigin(request);
  const safeNext = sanitizeRedirectPath(searchParams.get("next"), "/dashboard");

  const oauthError = searchParams.get("error");
  const code = searchParams.get("code")?.trim();

  if (!oauthError && code && isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    } catch {
      // Fall through to safe login error redirect without exposing tokens or secrets.
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth_callback_failed`);
}

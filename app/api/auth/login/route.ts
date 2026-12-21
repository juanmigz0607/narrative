import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { loginSchema } from "@/lib/validations/auth";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your email and password.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnv();
  const rememberMe = parsed.data.rememberMe ?? true;

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          if (rememberMe) {
            cookieStore.set(name, value, options);
          } else {
            // Session-only cookie: omit maxAge and expires so it clears when browser closes
            const { maxAge: _m, expires: _e, ...sessionOptions } = options;
            void _m;
            void _e;
            cookieStore.set(name, value, sessionOptions);
          }
        });
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    const unconfirmed = /email not confirmed/i.test(error.message);
    return NextResponse.json(
      {
        error: unconfirmed
          ? "Please verify your email address before logging in. Check your inbox for the confirmation link."
          : "Invalid email or password.",
      },
      { status: 401 }
    );
  }

  return NextResponse.json({ ok: true });
}

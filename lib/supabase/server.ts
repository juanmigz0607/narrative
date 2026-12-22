import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  applySessionPersistenceToCookieOptions,
  isSessionOnlyPreference,
} from "@/lib/supabase/session-persistence";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnv();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        const sessionOnly = isSessionOnlyPreference(cookieStore.getAll());
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(
              name,
              value,
              applySessionPersistenceToCookieOptions(options, sessionOnly)
            );
          });
        } catch {
          // Called from a Server Component where setting cookies is not permitted.
          // The session refresh is handled by proxy/middleware.
        }
      },
    },
  });
}

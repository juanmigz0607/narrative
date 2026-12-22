import type { CookieOptions } from "@supabase/ssr";

export const SESSION_ONLY_COOKIE_NAME = "autonarrate_session_only";
export const REMEMBERED_EMAIL_STORAGE_KEY = "autonarrate_remembered_email";
export const PERSISTENT_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export function isSessionOnlyPreference(
  cookieList: ReadonlyArray<{ name: string; value: string }>
): boolean {
  return cookieList.some(
    (c) => c.name === SESSION_ONLY_COOKIE_NAME && c.value === "1"
  );
}

function isCookieDeletion(options: CookieOptions): boolean {
  if (options.maxAge !== undefined && options.maxAge <= 0) {
    return true;
  }
  if (options.expires instanceof Date && options.expires.getTime() <= Date.now()) {
    return true;
  }
  return false;
}

/**
 * Adjusts Supabase SSR auth cookie options according to the user's "Remember me" choice:
 * - Deletion cookies (maxAge <= 0 or expired) are preserved unchanged so sign-out works cleanly.
 * - Session-only mode strips `maxAge` and `expires` so cookies expire when the browser closes.
 * - Persistent mode ensures a 30-day `maxAge` so the session survives browser restarts.
 * - Keeps `secure` compatible with both localhost (HTTP) and production/Vercel (HTTPS).
 */
export function applySessionPersistenceToCookieOptions(
  options: CookieOptions,
  sessionOnly: boolean,
  isProduction: boolean = process.env.NODE_ENV === "production"
): CookieOptions {
  const normalized: CookieOptions = {
    ...options,
    sameSite: options.sameSite ?? "lax",
    path: options.path ?? "/",
    secure: options.secure ?? isProduction,
  };

  if (isCookieDeletion(normalized)) {
    return normalized;
  }

  if (sessionOnly) {
    const { maxAge: _maxAge, expires: _expires, ...sessionOptions } = normalized;
    void _maxAge;
    void _expires;
    return sessionOptions;
  }

  const { expires: _expires, ...persistentOptions } = normalized;
  void _expires;
  return {
    ...persistentOptions,
    maxAge: Math.max(
      persistentOptions.maxAge ?? 0,
      PERSISTENT_SESSION_MAX_AGE_SECONDS
    ),
  };
}

export function getSessionOnlyPreferenceCookieOptions(
  isProduction: boolean = process.env.NODE_ENV === "production"
): CookieOptions {
  return {
    path: "/",
    sameSite: "lax",
    secure: isProduction,
  };
}

export function getClearSessionOnlyPreferenceCookieOptions(
  isProduction: boolean = process.env.NODE_ENV === "production"
): CookieOptions {
  return {
    path: "/",
    sameSite: "lax",
    secure: isProduction,
    maxAge: 0,
  };
}

export interface SupabasePublicEnv {
  url: string;
  publishableKey: string;
}

export function getSupabaseEnv(): SupabasePublicEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Missing Supabase environment variables. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local."
    );
  }

  return { url, publishableKey };
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

export function isInitialRegistrationFlagEnabled(): boolean {
  return process.env.ALLOW_INITIAL_REGISTRATION?.toLowerCase() === "true";
}

export function getRegistrationInviteCode(): string | null {
  const code = process.env.REGISTRATION_INVITE_CODE?.trim();
  return code ? code : null;
}

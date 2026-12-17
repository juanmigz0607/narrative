import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getRegistrationInviteCode,
  isInitialRegistrationFlagEnabled,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import type { Profile } from "@/types/database";

export interface RegistrationStatus {
  allowed: boolean;
  inviteCodeRequired: boolean;
  reason?: string;
}

export async function getAuthenticatedUser() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

export async function requireAuthenticatedUser() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function getCurrentProfile(): Promise<{
  user: NonNullable<Awaited<ReturnType<typeof getAuthenticatedUser>>>;
  profile: Profile | null;
}> {
  const user = await requireAuthenticatedUser();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return { user, profile };
}

export async function getRegistrationStatus(): Promise<RegistrationStatus> {
  if (!isSupabaseConfigured()) {
    return {
      allowed: false,
      inviteCodeRequired: false,
      reason: "Supabase environment variables are not configured.",
    };
  }

  if (!isInitialRegistrationFlagEnabled()) {
    return {
      allowed: false,
      inviteCodeRequired: false,
      reason:
        "Registration is disabled. This single-student instance is locked against new sign-ups.",
    };
  }

  const supabase = await createClient();
  const { data: isOpen, error } = await supabase.rpc("is_registration_open");

  if (error) {
    return {
      allowed: false,
      inviteCodeRequired: false,
      reason:
        "Unable to verify registration availability. Confirm database migrations have been applied.",
    };
  }

  if (!isOpen) {
    return {
      allowed: false,
      inviteCodeRequired: false,
      reason:
        "An initial student account is already provisioned. Public registration is closed.",
    };
  }

  return {
    allowed: true,
    inviteCodeRequired: Boolean(getRegistrationInviteCode()),
  };
}

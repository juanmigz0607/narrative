import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, getRegistrationStatus } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "@/components/auth/login-form";
import { GuestButton } from "@/components/auth/guest-button";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  const registrationStatus = configured
    ? await getRegistrationStatus()
    : { allowed: false, inviteCodeRequired: false };

  const initialError =
    params.error === "auth_callback_failed"
      ? "Authentication verification link was invalid or expired. Please sign in again."
      : undefined;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-sm font-semibold tracking-wider text-white">
            AN
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
            AutoNarrate
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            OJT Daily Narrative Report Workspace
          </p>
        </div>

        {!configured && (
          <Alert variant="warning">
            Supabase environment variables are not configured yet. Copy{" "}
            <code className="font-mono text-xs">.env.example</code> to{" "}
            <code className="font-mono text-xs">.env.local</code> and add your
            Supabase project URL and publishable key.
          </Alert>
        )}

        {configured && (
          <Card>
            <CardHeader>
              <CardTitle>Try it free</CardTitle>
              <CardDescription>
                Signing in is optional. Start right away without an account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <GuestButton />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Student Sign In</CardTitle>
            <CardDescription>
              Already saved your account? Sign in with your email and password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm
              nextPath={params.next}
              showRegisterLink={registrationStatus.allowed}
              initialError={initialError}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

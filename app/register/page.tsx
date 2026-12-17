import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, getRegistrationStatus } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { RegisterForm } from "@/components/auth/register-form";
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
  title: "Initial Student Registration",
};

export default async function RegisterPage() {
  if (isSupabaseConfigured()) {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  const registrationStatus = await getRegistrationStatus();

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
            Single-Student Initial Account Provisioning
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Create Student Account</CardTitle>
            <CardDescription>
              {registrationStatus.allowed
                ? "Provision the sole student account for this AutoNarrate workspace."
                : "Registration is restricted for this single-student application."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {registrationStatus.allowed ? (
              <RegisterForm
                inviteCodeRequired={registrationStatus.inviteCodeRequired}
              />
            ) : (
              <div className="space-y-4">
                <Alert variant="info">
                  {registrationStatus.reason ??
                    "Public account registration is disabled."}
                </Alert>
                <div className="text-center">
                  <Link
                    href="/login"
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                  >
                    Return to Sign In
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

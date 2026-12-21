import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { Alert } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Student Account",
};

export default async function RegisterPage() {
  const configured = isSupabaseConfigured();

  if (configured) {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  const registrationDisabled =
    process.env.DISABLE_STUDENT_REGISTRATION?.toLowerCase() === "true";

  return (
    <AuthSplitShell
      panelTitle="Create Your Account"
      panelSubtitle="Start turning your daily OJT activities and photos into polished, formal narrative reports in minutes."
      panelFooterTitle="Built for OJT Students"
      panelFooterText="Keep your school's official DOCX layout intact while saving hours of daily formatting."
      formTitle="Create Account"
      formSubtitle="Sign up to get started with AutoNarrate"
    >
      {!configured ? (
        <Alert variant="warning">
          Supabase environment variables are not configured yet.
        </Alert>
      ) : registrationDisabled ? (
        <Alert variant="info">
          Student registration is currently closed on this deployment.
        </Alert>
      ) : (
        <RegisterForm configured={configured} />
      )}
    </AuthSplitShell>
  );
}

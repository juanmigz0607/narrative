import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Alert } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default async function ResetPasswordPage() {
  const user = await getAuthenticatedUser();

  return (
    <AuthSplitShell
      panelTitle="Set a New Password"
      panelSubtitle="Choose a strong password containing at least 8 characters with letters and numbers."
      panelFooterTitle="Protected Session"
      panelFooterText="Your new password takes effect immediately across your AutoNarrate account."
      formTitle="Reset Password"
      formSubtitle="Enter and confirm your new password below"
    >
      {user ? (
        <ResetPasswordForm />
      ) : (
        <div className="space-y-4">
          <Alert variant="warning">
            Your password recovery session is missing or expired. Request a new
            password reset link to continue.
          </Alert>
          <Link
            href="/forgot-password"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Request New Reset Link
          </Link>
        </div>
      )}
    </AuthSplitShell>
  );
}

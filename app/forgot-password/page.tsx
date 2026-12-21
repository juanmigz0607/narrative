import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Forgot Password",
};

export default async function ForgotPasswordPage() {
  if (isSupabaseConfigured()) {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  return (
    <AuthSplitShell
      panelTitle="Account Recovery"
      panelSubtitle="We'll send a secure password reset link to your registered student email address."
      panelFooterTitle="Secure Recovery"
      panelFooterText="Reset links expire automatically and are verified server-side via Supabase Auth."
      formTitle="Forgot Password?"
      formSubtitle="Enter your student email to receive a reset link"
    >
      <ForgotPasswordForm />
    </AuthSplitShell>
  );
}

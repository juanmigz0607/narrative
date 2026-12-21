import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { LoginForm } from "@/components/auth/login-form";
import { Alert } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Log In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; message?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();

  if (configured) {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  const initialError =
    params.error === "oauth_callback_failed"
      ? "Google sign-in could not be completed. Please try again."
      : params.error === "auth_callback_failed"
        ? "The verification or recovery link was invalid or expired. Please try again."
        : undefined;

  return (
    <AuthSplitShell
      panelTitle={"Document Your Journey,\nPowered by AI"}
      panelFooterTitle="Secure & Private"
      panelFooterText="Your data is safe with us"
      formTitle="Welcome Back!"
      formSubtitle="Log in to your account to continue"
    >
      {!configured && (
        <Alert variant="warning" className="mb-4">
          Supabase environment variables are not configured yet. Copy{" "}
          <code className="font-mono text-xs">.env.example</code> to{" "}
          <code className="font-mono text-xs">.env.local</code> and add your
          Supabase URL and publishable key.
        </Alert>
      )}
      <LoginForm
        nextPath={params.next}
        initialError={initialError}
        initialMessage={params.message}
        configured={configured}
      />
    </AuthSplitShell>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  REMEMBERED_EMAIL_STORAGE_KEY,
  SESSION_ONLY_COOKIE_NAME,
} from "@/lib/supabase/session-persistence";
import { sanitizeRedirectPath } from "@/lib/validations/auth";
import { Alert } from "@/components/ui/alert";
import { FieldError } from "@/components/ui/input";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
  initialMessage?: string;
  configured?: boolean;
}

function EyeToggleIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

const REMEMBERED_EMAIL_EVENT = "autonarrate-remembered-email-change";

function subscribeRememberedEmail(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(REMEMBERED_EMAIL_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(REMEMBERED_EMAIL_EVENT, callback);
  };
}

function getRememberedEmailSnapshot(): string {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

function getRememberedEmailServerSnapshot(): string {
  return "";
}

export function LoginForm({
  nextPath = "/dashboard",
  initialError,
  initialMessage,
  configured = true,
}: LoginFormProps) {
  const router = useRouter();
  const storedEmail = useSyncExternalStore(
    subscribeRememberedEmail,
    getRememberedEmailSnapshot,
    getRememberedEmailServerSnapshot
  );
  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMeOverride, setRememberMeOverride] = useState<boolean | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const email = emailOverride ?? storedEmail;
  const rememberMe = rememberMeOverride ?? Boolean(storedEmail);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    const trimmedEmail = email.trim();

    try {
      if (!rememberMe) {
        window.localStorage.removeItem(REMEMBERED_EMAIL_STORAGE_KEY);
        window.dispatchEvent(new Event(REMEMBERED_EMAIL_EVENT));
      }
    } catch {
      // Ignore storage errors in restricted browser contexts.
    }

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password, rememberMe }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Invalid email or password.");
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        return;
      }

      if (rememberMe && trimmedEmail) {
        try {
          window.localStorage.setItem(
            REMEMBERED_EMAIL_STORAGE_KEY,
            trimmedEmail
          );
          window.dispatchEvent(new Event(REMEMBERED_EMAIL_EVENT));
        } catch {
          // Ignore storage errors in restricted browser contexts.
        }
      }

      const safeNext = sanitizeRedirectPath(nextPath, "/dashboard");
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error while logging in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    if (!configured) return;
    setGoogleLoading(true);
    setError(null);
    try {
      const secureFlag =
        window.location.protocol === "https:" ? "; Secure" : "";
      if (rememberMe) {
        document.cookie = `${SESSION_ONLY_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
      } else {
        document.cookie = `${SESSION_ONLY_COOKIE_NAME}=1; Path=/; SameSite=Lax${secureFlag}`;
      }

      const supabase = createClient();
      const safeNext = sanitizeRedirectPath(nextPath, "/dashboard");
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });
      if (oauthError) {
        setError(oauthError.message || "Unable to continue with Google.");
        setGoogleLoading(false);
      }
    } catch {
      setError("Unable to start Google sign-in. Please use email and password.");
      setGoogleLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {initialMessage && <Alert variant="success">{initialMessage}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label htmlFor="login_email" className="sr-only">
            Email Address
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-500">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </span>
            <input
              id="login_email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmailOverride(e.target.value)}
              className="block h-11 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15 sm:text-sm"
            />
          </div>
          <FieldError message={fieldErrors.email?.[0]} />
        </div>

        <div>
          <label htmlFor="login_password" className="sr-only">
            Password
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-500">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <input
              id="login_password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="block h-11 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-10 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15 sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-3 flex items-center text-slate-400 transition-colors hover:text-slate-700"
            >
              <EyeToggleIcon visible={showPassword} />
            </button>
          </div>
          <FieldError message={fieldErrors.password?.[0]} />
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
          <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMeOverride(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-[#0B57D0] focus:ring-[#0B57D0]"
            />
            Remember me
          </label>

          <Link
            href="/forgot-password"
            className="font-semibold text-[#0D5BE1] transition-colors hover:text-[#0846AA] hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={submitting || !configured}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B57D0] px-5 text-[14.5px] font-semibold text-white shadow-xs transition-all hover:bg-[#0846AA] disabled:cursor-not-allowed disabled:bg-blue-300"
        >
          <span>{submitting ? "Logging in..." : "Log In"}</span>
          {!submitting && (
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
              <polyline points="10 17 15 12 10 7" />
              <line x1="15" y1="12" x2="3" y2="12" />
            </svg>
          )}
        </button>
      </form>

      <div className="relative flex items-center py-0.5">
        <div className="grow border-t border-slate-200" />
        <span className="mx-3 shrink text-xs text-slate-400">or</span>
        <div className="grow border-t border-slate-200" />
      </div>

      <button
        type="button"
        disabled={googleLoading || !configured}
        onClick={handleGoogleLogin}
        className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.51-1.14 2.79-2.4 3.65v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.9Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.11C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.28A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.29A11.99 11.99 0 0 0 0 12c0 1.93.46 3.76 1.29 5.39l3.99-3.11Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.61l3.99 3.11c.95-2.85 3.6-4.97 6.72-4.97Z"
          />
        </svg>
        <span>
          {googleLoading ? "Connecting to Google..." : "Continue with Google"}
        </span>
      </button>

      <p className="pt-1 text-center text-xs text-slate-600">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-semibold text-[#0D5BE1] hover:text-[#0846AA] hover:underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}

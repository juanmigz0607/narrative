"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { FieldError, FieldLabel } from "@/components/ui/input";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    setFieldError(undefined);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Unable to send password reset email.");
        setFieldError(data.fieldErrors?.email?.[0]);
        return;
      }

      setSuccess(
        data.message ??
          "If an account exists for that email, a password reset link has been sent."
      );
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && <Alert variant="error">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      <div>
        <FieldLabel htmlFor="forgot_email">Student Email Address</FieldLabel>
        <input
          id="forgot_email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="student@university.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
        />
        <FieldError message={fieldError} />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:bg-blue-300"
      >
        {submitting ? "Sending reset link..." : "Send Reset Link"}
      </button>

      <p className="pt-1 text-center text-xs text-slate-500">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-700 hover:text-blue-800 hover:underline"
        >
          Back to Log In
        </Link>
      </p>
    </form>
  );
}

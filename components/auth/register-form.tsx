"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { FieldError, FieldLabel } from "@/components/ui/input";

export function RegisterForm({ configured = true }: { configured?: boolean }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [courseSection, setCourseSection] = useState("");
  const [campus, setCampus] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setConfirmationMessage(null);
    setFieldErrors({});

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          courseSection,
          campus,
          password,
          confirmPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Unable to create your account.");
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        return;
      }

      if (data.requiresEmailConfirmation) {
        setConfirmationMessage(
          "Account created! Check your student email inbox and click the verification link to activate your account, then log in."
        );
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while creating account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && <Alert variant="error">{error}</Alert>}
      {confirmationMessage && (
        <Alert variant="success">{confirmationMessage}</Alert>
      )}

      <div>
        <FieldLabel htmlFor="reg_fullName">Full Name</FieldLabel>
        <input
          id="reg_fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          placeholder="Juan Dela Cruz"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
        />
        <FieldError message={fieldErrors.fullName?.[0]} />
      </div>

      <div>
        <FieldLabel htmlFor="reg_email">Student Email</FieldLabel>
        <input
          id="reg_email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="student@university.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
        />
        <FieldError message={fieldErrors.email?.[0]} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="reg_courseSection">Course &amp; Section</FieldLabel>
          <input
            id="reg_courseSection"
            name="courseSection"
            type="text"
            required
            placeholder="e.g., BSIT 4-A"
            value={courseSection}
            onChange={(e) => setCourseSection(e.target.value)}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <FieldError message={fieldErrors.courseSection?.[0]} />
        </div>

        <div>
          <FieldLabel htmlFor="reg_campus">Campus (Optional)</FieldLabel>
          <input
            id="reg_campus"
            name="campus"
            type="text"
            placeholder="e.g., Main Campus"
            value={campus}
            onChange={(e) => setCampus(e.target.value)}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <FieldError message={fieldErrors.campus?.[0]} />
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="reg_password">Password</FieldLabel>
        <div className="relative mt-1.5">
          <input
            id="reg_password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            placeholder="At least 8 characters with letters and numbers"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-2.5 flex items-center px-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        <FieldError message={fieldErrors.password?.[0]} />
      </div>

      <div>
        <FieldLabel htmlFor="reg_confirmPassword">Confirm Password</FieldLabel>
        <div className="relative mt-1.5">
          <input
            id="reg_confirmPassword"
            name="confirmPassword"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            required
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-label={
              showConfirm ? "Hide confirm password" : "Show confirm password"
            }
            className="absolute inset-y-0 right-2.5 flex items-center px-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            {showConfirm ? "Hide" : "Show"}
          </button>
        </div>
        <FieldError message={fieldErrors.confirmPassword?.[0]} />
      </div>

      <button
        type="submit"
        disabled={submitting || !configured}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-blue-300"
      >
        {submitting ? "Creating account..." : "Sign Up"}
      </button>

      <p className="pt-1 text-center text-xs text-slate-500">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-700 hover:text-blue-800 hover:underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}

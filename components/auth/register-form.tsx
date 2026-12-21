"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { FieldError } from "@/components/ui/input";

const COURSE_SECTION_OPTIONS = [
  "BSIT 4-A",
  "BSIT 4-B",
  "BSIT 4-C",
  "BSIT 4-D",
  "BSCS 4-A",
  "BSCS 4-B",
  "BSIS 4-A",
  "BSCpE 4-A",
];

const CAMPUS_OPTIONS = [
  "MV Campus (Main)",
  "Bulacan Campus",
  "San Agustin Campus",
  "Novaliches Campus",
  "Other Campus",
];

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

export function RegisterForm({ configured = true }: { configured?: boolean }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [courseSection, setCourseSection] = useState("");
  const [customCourseMode, setCustomCourseMode] = useState(false);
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
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {error && <Alert variant="error">{error}</Alert>}
      {confirmationMessage && (
        <Alert variant="success">{confirmationMessage}</Alert>
      )}

      {/* Full Name */}
      <div>
        <label htmlFor="reg_fullName" className="sr-only">
          Full Name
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
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <input
            id="reg_fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="block h-10 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15"
          />
        </div>
        <FieldError message={fieldErrors.fullName?.[0]} />
      </div>

      {/* Student Email */}
      <div>
        <label htmlFor="reg_email" className="sr-only">
          Student Email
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
            id="reg_email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="Student Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="block h-10 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15"
          />
        </div>
        <FieldError message={fieldErrors.email?.[0]} />
      </div>

      {/* Course & Section */}
      <div>
        <label htmlFor="reg_courseSection" className="sr-only">
          Course &amp; Section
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
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </span>
          {customCourseMode ? (
            <input
              id="reg_courseSection"
              name="courseSection"
              type="text"
              required
              placeholder="Course & Section (e.g., BSIT 4-A)"
              value={courseSection}
              onChange={(e) => setCourseSection(e.target.value)}
              className="block h-10 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15"
            />
          ) : (
            <>
              <select
                id="reg_courseSection"
                name="courseSection"
                required
                value={courseSection}
                onChange={(e) => {
                  if (e.target.value === "__custom__") {
                    setCustomCourseMode(true);
                    setCourseSection("");
                  } else {
                    setCourseSection(e.target.value);
                  }
                }}
                className={`block h-10 w-full appearance-none rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-9 text-sm transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15 ${
                  courseSection ? "text-slate-900" : "text-slate-400"
                }`}
              >
                <option value="" disabled>
                  Course &amp; Section
                </option>
                {COURSE_SECTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} className="text-slate-900">
                    {opt}
                  </option>
                ))}
                <option value="__custom__" className="text-slate-900">
                  Other Course &amp; Section...
                </option>
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-400">
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </>
          )}
        </div>
        <FieldError message={fieldErrors.courseSection?.[0]} />
      </div>

      {/* Campus */}
      <div>
        <label htmlFor="reg_campus" className="sr-only">
          Campus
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
              <line x1="3" y1="22" x2="21" y2="22" />
              <line x1="6" y1="18" x2="6" y2="11" />
              <line x1="10" y1="18" x2="10" y2="11" />
              <line x1="14" y1="18" x2="14" y2="11" />
              <line x1="18" y1="18" x2="18" y2="11" />
              <polygon points="12 2 20 7 4 7" />
            </svg>
          </span>
          <select
            id="reg_campus"
            name="campus"
            value={campus}
            onChange={(e) => setCampus(e.target.value)}
            className={`block h-10 w-full appearance-none rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-9 text-sm transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15 ${
              campus ? "text-slate-900" : "text-slate-400"
            }`}
          >
            <option value="">Campus</option>
            {CAMPUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt} className="text-slate-900">
                {opt}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-400">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </div>
        <FieldError message={fieldErrors.campus?.[0]} />
      </div>

      {/* Password */}
      <div>
        <label htmlFor="reg_password" className="sr-only">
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
            id="reg_password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="block h-10 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15"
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

      {/* Confirm Password */}
      <div>
        <label htmlFor="reg_confirmPassword" className="sr-only">
          Confirm Password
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
            id="reg_confirmPassword"
            name="confirmPassword"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            required
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="block h-10 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D5BE1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5BE1]/15"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-label={
              showConfirm ? "Hide confirm password" : "Show confirm password"
            }
            className="absolute inset-y-0 right-3 flex items-center text-slate-400 transition-colors hover:text-slate-700"
          >
            <EyeToggleIcon visible={showConfirm} />
          </button>
        </div>
        <FieldError message={fieldErrors.confirmPassword?.[0]} />
      </div>

      <div className="pt-1.5">
        <button
          type="submit"
          disabled={submitting || !configured}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B57D0] px-5 text-[14.5px] font-semibold text-white shadow-xs transition-all hover:bg-[#0846AA] disabled:cursor-not-allowed disabled:bg-blue-300"
        >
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
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
          )}
          <span>{submitting ? "Creating account..." : "Sign Up"}</span>
        </button>
      </div>

      <p className="pt-1 text-center text-xs text-slate-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#0D5BE1] hover:text-[#0846AA] hover:underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}

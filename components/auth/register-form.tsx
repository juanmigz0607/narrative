"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel, Input } from "@/components/ui/input";

interface RegisterFormProps {
  inviteCodeRequired: boolean;
}

export function RegisterForm({ inviteCodeRequired }: RegisterFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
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
          password,
          confirmPassword,
          inviteCode: inviteCodeRequired ? inviteCode : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Unable to register account.");
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        return;
      }

      if (data.requiresEmailConfirmation) {
        setConfirmationMessage(
          "Account created. Please check your email inbox to confirm your address before signing in."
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
        <FieldLabel htmlFor="fullName">Full Name</FieldLabel>
        <Input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          placeholder="Juan Dela Cruz"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <FieldError message={fieldErrors.fullName?.[0]} />
      </div>

      <div>
        <FieldLabel htmlFor="email">Email Address</FieldLabel>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="student@university.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <FieldError message={fieldErrors.email?.[0]} />
      </div>

      <div>
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          placeholder="At least 8 characters with letters and numbers"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FieldError message={fieldErrors.password?.[0]} />
      </div>

      <div>
        <FieldLabel htmlFor="confirmPassword">Confirm Password</FieldLabel>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
        <FieldError message={fieldErrors.confirmPassword?.[0]} />
      </div>

      {inviteCodeRequired && (
        <div>
          <FieldLabel htmlFor="inviteCode">Registration Invite Code</FieldLabel>
          <Input
            id="inviteCode"
            name="inviteCode"
            type="password"
            required
            placeholder="Enter the provisioning code"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
          />
          <FieldError message={fieldErrors.inviteCode?.[0]} />
        </div>
      )}

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? "Creating account..." : "Create Student Account"}
      </Button>

      <p className="pt-2 text-center text-xs text-slate-500">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-slate-900 underline underline-offset-2 hover:text-slate-700"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

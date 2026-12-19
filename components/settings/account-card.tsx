"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldError, FieldLabel, Input } from "@/components/ui/input";

interface AccountCardProps {
  isGuest: boolean;
  email: string | null;
  pendingEmail: string | null;
}

export function AccountCard({ isGuest, email, pendingEmail }: AccountCardProps) {
  if (isGuest) {
    return <SaveGuestAccount pendingEmail={pendingEmail} />;
  }
  return <SetPassword email={email} />;
}

function SaveGuestAccount({ pendingEmail }: { pendingEmail: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [sentTo, setSentTo] = useState<string | null>(pendingEmail);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldError(undefined);
    try {
      const response = await fetch("/api/auth/link-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Unable to save your account.");
        setFieldError(data.fieldErrors?.email?.[0]);
        return;
      }
      setSentTo(email);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Save your guest account</CardTitle>
        <CardDescription>
          You are using AutoNarrate as a guest. If you sign out or clear this
          browser, your reports are lost. Add an email to keep them.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        {sentTo && (
          <Alert variant="success">
            We sent a confirmation link to <strong>{sentTo}</strong>. Open it on
            this device, then come back here to set your password.
          </Alert>
        )}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <FieldLabel htmlFor="link_email">Email Address</FieldLabel>
            <Input
              id="link_email"
              type="email"
              autoComplete="email"
              required
              placeholder="student@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <FieldError message={fieldError} />
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Sending..."
                : sentTo
                  ? "Resend confirmation"
                  : "Save account"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function SetPassword({ email }: { email: string | null }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    setFieldErrors({});
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Unable to update password.");
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setSuccess("Password saved. You can now sign in with your email.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account Password</CardTitle>
        <CardDescription>
          Set or change the password for {email ?? "your account"}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 sm:grid-cols-2"
          noValidate
        >
          <div>
            <FieldLabel htmlFor="new_password">New Password</FieldLabel>
            <Input
              id="new_password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <FieldError message={fieldErrors.password?.[0]} />
          </div>
          <div>
            <FieldLabel htmlFor="confirm_new_password">
              Confirm Password
            </FieldLabel>
            <Input
              id="confirm_new_password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <FieldError message={fieldErrors.confirmPassword?.[0]} />
          </div>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save password"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

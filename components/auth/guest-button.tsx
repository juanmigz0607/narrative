"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function GuestButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGuest() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/guest", { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Unable to start a guest session.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while starting a guest session.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && <Alert variant="error">{error}</Alert>}
      <Button
        variant="secondary"
        className="w-full"
        onClick={handleGuest}
        disabled={loading}
      >
        {loading ? "Starting guest session..." : "Continue as guest"}
      </Button>
      <p className="text-center text-xs leading-relaxed text-slate-500">
        No account needed. Guest data is saved to this browser only. You can
        save it to an email account later in Profile Settings.
      </p>
    </div>
  );
}

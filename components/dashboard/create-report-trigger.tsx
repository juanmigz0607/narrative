"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel, Input, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function CreateReportTrigger() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reportDate, setReportDate] = useState(getTodayIsoDate);
  const [activities, setActivities] = useState("");
  const [observations, setObservations] = useState("");
  const [learnings, setLearnings] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function resetAndClose() {
    setOpen(false);
    setError(null);
    setFieldErrors({});
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          report_date: reportDate,
          activities,
          observations,
          learnings,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Unable to create daily report.");
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        return;
      }

      setActivities("");
      setObservations("");
      setLearnings("");
      resetAndClose();
      router.refresh();
    } catch {
      setError("Network error while saving the report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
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
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
        Create Daily Report
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-report-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="create-report-title"
                  className="text-base font-semibold text-slate-900"
                >
                  Create Daily Report Draft
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Save a draft record for a single reporting date. One report is
                  allowed per date.
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {error && (
              <Alert variant="error" className="mt-4">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <FieldLabel htmlFor="report_date">Report Date</FieldLabel>
                <Input
                  id="report_date"
                  type="date"
                  required
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                />
                <FieldError message={fieldErrors.report_date?.[0]} />
              </div>

              <div>
                <FieldLabel htmlFor="activities">Daily Activities</FieldLabel>
                <Textarea
                  id="activities"
                  rows={3}
                  placeholder="Briefly describe tasks completed during today's OJT shift..."
                  value={activities}
                  onChange={(e) => setActivities(e.target.value)}
                />
                <FieldError message={fieldErrors.activities?.[0]} />
              </div>

              <div>
                <FieldLabel htmlFor="observations">Observations</FieldLabel>
                <Textarea
                  id="observations"
                  rows={2}
                  placeholder="Key workplace observations or workflows noted..."
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                />
                <FieldError message={fieldErrors.observations?.[0]} />
              </div>

              <div>
                <FieldLabel htmlFor="learnings">Learnings</FieldLabel>
                <Textarea
                  id="learnings"
                  rows={2}
                  placeholder="Skills or lessons gained today..."
                  value={learnings}
                  onChange={(e) => setLearnings(e.target.value)}
                />
                <FieldError message={fieldErrors.learnings?.[0]} />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  variant="secondary"
                  onClick={resetAndClose}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving draft..." : "Save Draft"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

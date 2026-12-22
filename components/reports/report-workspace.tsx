"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  DailyReport,
  Profile,
  ReportImageWithUrl,
  ReportTemplate,
} from "@/types/database";
import { Alert } from "@/components/ui/alert";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldError, FieldLabel, Input, Textarea } from "@/components/ui/input";
import {
  ImageUploader,
  type QueuedImageItem,
} from "@/components/reports/image-uploader";
import { NarrativeAndExportPanel } from "@/components/reports/narrative-and-export-panel";
import { composeWorkTime, parseWorkTimeRange } from "@/lib/utils/format";

interface ReportWorkspaceProps {
  initialReport: DailyReport | null;
  initialImages: ReportImageWithUrl[];
  templates: ReportTemplate[];
  profile?: Profile | null;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function uploadImageWithProgress(
  reportId: string,
  file: File,
  caption: string,
  onProgress: (percent: number) => void
): Promise<ReportImageWithUrl> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/reports/${reportId}/images`);

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    });

    xhr.addEventListener("load", () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && parsed.image) {
          onProgress(100);
          resolve(parsed.image as ReportImageWithUrl);
        } else {
          reject(new Error(parsed.error || "Image upload failed."));
        }
      } catch {
        reject(new Error("Unexpected response from image upload."));
      }
    });

    xhr.addEventListener("error", () => {
      reject(new Error("Network error while uploading image."));
    });

    const formData = new FormData();
    formData.append("file", file);
    if (caption.trim()) {
      formData.append("caption", caption.trim());
    }
    xhr.send(formData);
  });
}

export function ReportWorkspace({
  initialReport,
  initialImages,
  templates,
  profile = null,
}: ReportWorkspaceProps) {
  const router = useRouter();
  const defaultTemplateId = useMemo(() => {
    const def = templates.find((t) => t.is_default) ?? templates[0];
    return def ? def.id : "";
  }, [templates]);

  const [reportId, setReportId] = useState<string | null>(
    initialReport?.id ?? null
  );
  const [status, setStatus] = useState<DailyReport["status"]>(
    initialReport?.status ?? "draft"
  );
  const [reportDate, setReportDate] = useState(
    initialReport?.report_date ?? getTodayIsoDate()
  );
  const [templateId, setTemplateId] = useState(
    initialReport?.template_id ?? defaultTemplateId
  );
  const initialParsedTime = useMemo(
    () => parseWorkTimeRange(initialReport?.work_time),
    [initialReport?.work_time]
  );
  const [activities, setActivities] = useState(initialReport?.activities ?? "");
  const [timeIn, setTimeIn] = useState(initialParsedTime.timeIn);
  const [timeOut, setTimeOut] = useState(initialParsedTime.timeOut);
  const [workTime, setWorkTime] = useState(initialReport?.work_time ?? "");
  const [toolsUsed, setToolsUsed] = useState(initialReport?.tools_used ?? "");
  const [problemsEncountered, setProblemsEncountered] = useState(
    initialReport?.problems_encountered ?? ""
  );
  const [learnings, setLearnings] = useState(initialReport?.learnings ?? "");
  const [observations, setObservations] = useState(
    initialReport?.observations ?? ""
  );

  const [uploadedImages, setUploadedImages] =
    useState<ReportImageWithUrl[]>(initialImages);
  const [queuedImages, setQueuedImages] = useState<QueuedImageItem[]>([]);

  const [isDirty, setIsDirty] = useState(false);
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [deleting, setDeleting] = useState(false);

  const saveInFlightRef = useRef(false);
  const queuedImagesRef = useRef<QueuedImageItem[]>([]);

  useEffect(() => {
    queuedImagesRef.current = queuedImages;
  }, [queuedImages]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) ?? null,
    [templates, templateId]
  );

  const hasUnsavedWork = isDirty || queuedImages.length > 0;

  // Warn before closing/reloading tab with unsaved work
  useEffect(() => {
    if (!hasUnsavedWork) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedWork]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of queuedImagesRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const uploadSingleQueuedItem = useCallback(
    async (targetReportId: string, item: QueuedImageItem) => {
      setQueuedImages((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: "uploading", progress: 5, error: undefined }
            : q
        )
      );

      try {
        const saved = await uploadImageWithProgress(
          targetReportId,
          item.file,
          item.caption,
          (pct) => {
            setQueuedImages((prev) =>
              prev.map((q) =>
                q.localId === item.localId ? { ...q, progress: pct } : q
              )
            );
          }
        );

        URL.revokeObjectURL(item.previewUrl);
        setQueuedImages((prev) =>
          prev.filter((q) => q.localId !== item.localId)
        );
        setUploadedImages((prev) => [...prev, saved]);
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Upload failed.";
        setQueuedImages((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? { ...q, status: "error", progress: 0, error: message }
              : q
          )
        );
        return false;
      }
    },
    []
  );

  const flushQueuedImages = useCallback(
    async (targetReportId: string) => {
      const pending = [...queuedImagesRef.current];
      for (const item of pending) {
        await uploadSingleQueuedItem(targetReportId, item);
      }
    },
    [uploadSingleQueuedItem]
  );

  const persistReport = useCallback(
    async (mode: "auto" | "manual"): Promise<string | null> => {
      if (saveInFlightRef.current) return reportId;
      saveInFlightRef.current = true;
      setSaveState("saving");
      setError(null);
      setFieldErrors({});

      const payload = {
        report_date: reportDate,
        activities,
        work_time: workTime,
        tools_used: toolsUsed,
        problems_encountered: problemsEncountered,
        learnings,
        observations,
        template_id: templateId || null,
      };

      try {
        if (!reportId) {
          const response = await fetch("/api/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = await response.json();

          if (!response.ok || !data.report) {
            setSaveState("error");
            setError(data.error ?? "Unable to save daily report.");
            if (data.fieldErrors) setFieldErrors(data.fieldErrors);
            return null;
          }

          const created = data.report as DailyReport;
          setReportId(created.id);
          setStatus(created.status);
          setIsDirty(false);
          setLastSavedAt(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          );

          if (queuedImagesRef.current.length > 0) {
            await flushQueuedImages(created.id);
          }

          setSaveState("saved");
          if (mode === "manual") {
            router.replace(`/reports/${created.id}`);
          }
          router.refresh();
          return created.id;
        }

        const response = await fetch(`/api/reports/${reportId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await response.json();

        if (!response.ok || !data.report) {
          setSaveState("error");
          setError(data.error ?? "Unable to save report changes.");
          if (data.fieldErrors) setFieldErrors(data.fieldErrors);
          return null;
        }

        setIsDirty(false);
        setLastSavedAt(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        );

        if (queuedImagesRef.current.length > 0) {
          await flushQueuedImages(reportId);
        }

        setSaveState("saved");
        return reportId;
      } catch {
        setSaveState("error");
        setError("Network error while saving your report.");
        return null;
      } finally {
        saveInFlightRef.current = false;
      }
    },
    [
      activities,
      flushQueuedImages,
      learnings,
      observations,
      problemsEncountered,
      reportDate,
      reportId,
      router,
      templateId,
      toolsUsed,
      workTime,
    ]
  );

  // Debounced auto-save for existing saved reports
  useEffect(() => {
    if (!reportId || !isDirty) return;
    const timer = window.setTimeout(() => {
      void persistReport("auto");
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [
    reportId,
    isDirty,
    reportDate,
    templateId,
    activities,
    workTime,
    toolsUsed,
    problemsEncountered,
    learnings,
    observations,
    persistReport,
  ]);

  function handleQueueFiles(files: File[]) {
    const newItems: QueuedImageItem[] = files.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      caption: "",
      progress: 0,
      status: "queued",
    }));

    setQueuedImages((prev) => [...prev, ...newItems]);

    // If the report already exists in Supabase, start uploading immediately!
    if (reportId) {
      void (async () => {
        for (const item of newItems) {
          await uploadSingleQueuedItem(reportId, item);
        }
      })();
    }
  }

  function handleUpdateQueuedCaption(localId: string, caption: string) {
    setQueuedImages((prev) =>
      prev.map((q) => (q.localId === localId ? { ...q, caption } : q))
    );
  }

  function handleRemoveQueued(localId: string) {
    setQueuedImages((prev) => {
      const target = prev.find((q) => q.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.localId !== localId);
    });
  }

  function handleMoveQueued(localId: string, direction: "up" | "down") {
    setQueuedImages((prev) => {
      const idx = prev.findIndex((q) => q.localId === localId);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  }

  async function handleUpdateUploadedCaption(imageId: string, caption: string) {
    if (!reportId) return;
    setError(null);
    const response = await fetch(`/api/reports/${reportId}/images/${imageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Failed to update image caption.");
      return;
    }
    setUploadedImages((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, caption } : img))
    );
  }

  async function handleRemoveUploaded(imageId: string) {
    if (!reportId) return;
    setError(null);
    const response = await fetch(`/api/reports/${reportId}/images/${imageId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Failed to remove image.");
      return;
    }
    setUploadedImages((prev) => prev.filter((img) => img.id !== imageId));
  }

  async function handleReorderUploaded(orderedIds: string[]) {
    if (!reportId) return;
    const previous = uploadedImages;
    const byId = new Map(previous.map((img) => [img.id, img]));
    const reordered = orderedIds
      .map((id, idx) => {
        const item = byId.get(id);
        return item ? { ...item, sort_order: idx } : null;
      })
      .filter((x): x is ReportImageWithUrl => x !== null);

    setUploadedImages(reordered);

    const response = await fetch(`/api/reports/${reportId}/images/reorder`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    });

    if (!response.ok) {
      setUploadedImages(previous);
      setError("Failed to save new image order.");
    }
  }

  async function handleDeleteReport() {
    if (!reportId) return;
    if (
      !window.confirm(
        "Delete this daily report draft and all of its uploaded activity photos?"
      )
    ) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/reports/${reportId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Failed to delete report.");
        return;
      }
      setIsDirty(false);
      router.push("/dashboard");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs font-medium text-slate-500 transition-colors hover:text-[#1D63ED]"
            >
              ← Back to Dashboard
            </Link>
            <StatusBadge status={status} />
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {reportId ? "Daily Report Workspace" : "New Daily Report"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Write naturally in your own words. Upload activity photos, pick a
            reusable template, and save your draft.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs text-slate-500" aria-live="polite">
            {saveState === "saving"
              ? "Saving..."
              : isDirty
                ? "Unsaved changes"
                : lastSavedAt
                  ? `Saved at ${lastSavedAt}`
                  : reportId
                    ? "Draft loaded"
                    : "Not saved yet"}
          </span>
          {reportId && (
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={handleDeleteReport}
              className="text-red-600 hover:bg-red-50"
            >
              {deleting ? "Deleting..." : "Delete Draft"}
            </Button>
          )}
          <Button
            onClick={() => void persistReport("manual")}
            disabled={saveState === "saving"}
          >
            {saveState === "saving"
              ? "Saving..."
              : reportId
                ? "Save Changes"
                : "Save Draft"}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Column: Activity Inputs + Photos */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Daily Activity Log</CardTitle>
              <CardDescription>
                Capture what you did today in plain, natural language — formal
                academic narrative formatting will be handled in a later phase.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="workspace_report_date">
                    Report Date
                  </FieldLabel>
                  <Input
                    id="workspace_report_date"
                    type="date"
                    required
                    value={reportDate}
                    onChange={(e) => {
                      setReportDate(e.target.value);
                      setIsDirty(true);
                    }}
                  />
                  <FieldError message={fieldErrors.report_date?.[0]} />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="workspace_template">
                      Report Template
                    </FieldLabel>
                    <Link
                      href="/templates"
                      className="text-xs font-medium text-[#1D63ED] underline underline-offset-2 hover:text-blue-700"
                    >
                      Manage
                    </Link>
                  </div>
                  <select
                    id="workspace_template"
                    value={templateId}
                    onChange={(e) => {
                      setTemplateId(e.target.value);
                      setIsDirty(true);
                    }}
                    className="mt-1.5 block w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-base text-slate-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
                  >
                    <option value="">No template selected</option>
                    {templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                        {tpl.source_docx_path ? " [DOCX]" : ""}
                        {tpl.is_default ? " (Default)" : ""}
                      </option>
                    ))}
                  </select>
                  <FieldError message={fieldErrors.template_id?.[0]} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="workspace_time_in">Time In</FieldLabel>
                  <Input
                    id="workspace_time_in"
                    type="time"
                    value={timeIn}
                    onChange={(e) => {
                      const nextIn = e.target.value;
                      setTimeIn(nextIn);
                      setWorkTime(composeWorkTime(nextIn, timeOut));
                      setIsDirty(true);
                    }}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor="workspace_time_out">
                      Time Out
                    </FieldLabel>
                    {workTime && (
                      <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D63ED]">
                        {workTime}
                      </span>
                    )}
                  </div>
                  <Input
                    id="workspace_time_out"
                    type="time"
                    value={timeOut}
                    onChange={(e) => {
                      const nextOut = e.target.value;
                      setTimeOut(nextOut);
                      setWorkTime(composeWorkTime(timeIn, nextOut));
                      setIsDirty(true);
                    }}
                  />
                  <FieldError message={fieldErrors.work_time?.[0]} />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="workspace_activities">
                  Activities Performed
                </FieldLabel>
                <Textarea
                  id="workspace_activities"
                  rows={5}
                  placeholder="What did you work on today? Feel free to write in casual notes or bullet points..."
                  value={activities}
                  onChange={(e) => {
                    setActivities(e.target.value);
                    setIsDirty(true);
                  }}
                />
                <FieldError message={fieldErrors.activities?.[0]} />
              </div>

              <div>
                <FieldLabel htmlFor="workspace_tools">
                  Tools and Equipment Used
                </FieldLabel>
                <Textarea
                  id="workspace_tools"
                  rows={3}
                  placeholder="Software, hardware, machines, spreadsheets, frameworks, or instruments you used..."
                  value={toolsUsed}
                  onChange={(e) => {
                    setToolsUsed(e.target.value);
                    setIsDirty(true);
                  }}
                />
                <FieldError message={fieldErrors.tools_used?.[0]} />
              </div>

              <div>
                <FieldLabel htmlFor="workspace_problems">
                  Problems Encountered
                </FieldLabel>
                <Textarea
                  id="workspace_problems"
                  rows={3}
                  placeholder="Any blockers, bugs, errors, or challenges you ran into and how you handled them..."
                  value={problemsEncountered}
                  onChange={(e) => {
                    setProblemsEncountered(e.target.value);
                    setIsDirty(true);
                  }}
                />
                <FieldError message={fieldErrors.problems_encountered?.[0]} />
              </div>

              <div>
                <FieldLabel htmlFor="workspace_learnings">
                  Skills and Knowledge Learned
                </FieldLabel>
                <Textarea
                  id="workspace_learnings"
                  rows={3}
                  placeholder="New techniques, workflows, or concepts you picked up today..."
                  value={learnings}
                  onChange={(e) => {
                    setLearnings(e.target.value);
                    setIsDirty(true);
                  }}
                />
                <FieldError message={fieldErrors.learnings?.[0]} />
              </div>

              <div>
                <FieldLabel htmlFor="workspace_observations">
                  Additional Observations
                </FieldLabel>
                <Textarea
                  id="workspace_observations"
                  rows={3}
                  placeholder="Anything else notable about the workplace, team process, or next steps..."
                  value={observations}
                  onChange={(e) => {
                    setObservations(e.target.value);
                    setIsDirty(true);
                  }}
                />
                <FieldError message={fieldErrors.observations?.[0]} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity Pictures</CardTitle>
              <CardDescription>
                Upload photos of your daily OJT work. Images are kept in private
                Supabase Storage and linked strictly to this report.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ImageUploader
                reportId={reportId}
                uploadedImages={uploadedImages}
                queuedImages={queuedImages}
                onQueueFiles={handleQueueFiles}
                onUpdateQueuedCaption={handleUpdateQueuedCaption}
                onRemoveQueued={handleRemoveQueued}
                onMoveQueued={handleMoveQueued}
                onUpdateUploadedCaption={handleUpdateUploadedCaption}
                onRemoveUploaded={handleRemoveUploaded}
                onReorderUploaded={handleReorderUploaded}
                disabled={saveState === "saving"}
              />
            </CardContent>
          </Card>

          <NarrativeAndExportPanel
            reportId={reportId}
            status={status}
            reportDate={reportDate}
            profile={profile}
            fallbackWorkTime={workTime}
            fallbackActivities={activities}
            fallbackToolsUsed={toolsUsed}
            fallbackLearnings={learnings || observations}
            initialStructured={initialReport?.generated_structured ?? null}
            selectedTemplate={selectedTemplate}
            uploadedImages={uploadedImages}
            onEnsureSaved={() => persistReport("manual")}
            onApplyCaption={handleUpdateUploadedCaption}
            onReportUpdated={(updated) => {
              setStatus(updated.status);
              router.refresh();
            }}
          />
        </div>

        {/* Side Column: Selected Template Structure */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Selected Template Outline</CardTitle>
              <CardDescription>
                {selectedTemplate
                  ? selectedTemplate.name
                  : "Pick a template to structure your report sections."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedTemplate ? (
                <>
                  {selectedTemplate.description && (
                    <p className="text-xs leading-relaxed text-slate-600">
                      {selectedTemplate.description}
                    </p>
                  )}

                  <ol className="space-y-2.5">
                    {selectedTemplate.sections.map((section, idx) => (
                      <li
                        key={section.id}
                        className="rounded-xl border border-slate-200/80 bg-[#F8FAFF] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">
                            {idx + 1}. {section.heading}
                          </p>
                          <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1D63ED]">
                            {section.formatting.bodyStyle}
                          </span>
                        </div>
                        {section.description && (
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                            {section.description}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>

                  <div className="rounded-xl border border-blue-100/80 bg-[#EEF4FF]/60 px-3.5 py-2.5 text-[11px] text-slate-600">
                    <p className="font-semibold text-slate-800">Formatting</p>
                    <p className="mt-1">
                      Headings: {selectedTemplate.formatting.headingCase} ·
                      Numbering: {selectedTemplate.formatting.numberingStyle}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  No template selected. Choose one above or create a custom
                  template in{" "}
                  <Link
                    href="/templates"
                    className="font-semibold text-[#1D63ED] underline underline-offset-2 hover:text-blue-700"
                  >
                    Templates
                  </Link>
                  .
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

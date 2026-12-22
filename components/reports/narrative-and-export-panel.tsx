"use client";

import { useEffect, useRef, useState } from "react";
import type {
  DailyReport,
  GeneratedNarrativeStructured,
  Profile,
  ReportImageWithUrl,
  ReportTemplate,
} from "@/types/database";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldLabel, Input, Textarea } from "@/components/ui/input";
import { composeWorkTime, parseWorkTimeRange } from "@/lib/utils/format";

interface NarrativeAndExportPanelProps {
  reportId: string | null;
  status: DailyReport["status"];
  reportDate: string;
  profile?: Profile | null;
  fallbackWorkTime?: string;
  fallbackActivities?: string;
  fallbackToolsUsed?: string;
  fallbackLearnings?: string;
  initialStructured: GeneratedNarrativeStructured | null;
  selectedTemplate: ReportTemplate | null;
  uploadedImages: ReportImageWithUrl[];
  onEnsureSaved: () => Promise<string | null>;
  onApplyCaption: (imageId: string, caption: string) => Promise<void>;
  onReportUpdated: (report: DailyReport) => void;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function NarrativeAndExportPanel({
  reportId,
  status,
  fallbackLearnings = "",
  initialStructured,
  selectedTemplate,
  uploadedImages,
  onEnsureSaved,
  onApplyCaption,
  onReportUpdated,
}: NarrativeAndExportPanelProps) {
  const [structured, setStructured] =
    useState<GeneratedNarrativeStructured | null>(initialStructured);
  const [analyzePhotos, setAnalyzePhotos] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [exporting, setExporting] = useState<"docx" | "pdf" | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewDocx, setPreviewDocx] = useState<{
    blob: Blob;
    fileName: string;
  } | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [exportWarnings, setExportWarnings] = useState<string[]>([]);
  const [lastExportUrl, setLastExportUrl] = useState<{
    url: string;
    fileName: string;
  } | null>(null);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setSuccess(null);
    try {
      const id = reportId ?? (await onEnsureSaved());
      if (!id) {
        setError("Save your draft first before generating a narrative.");
        return;
      }

      const response = await fetch(`/api/reports/${id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analyzePhotos }),
      });
      const data = await response.json();

      if (!response.ok || !data.structured) {
        setError(data.error ?? "Failed to generate narrative.");
        return;
      }

      setStructured(data.structured as GeneratedNarrativeStructured);
      if (data.report) onReportUpdated(data.report as DailyReport);
      setSuccess(
        `Narrative generated with ${data.provider ?? "gemini"} (${data.model ?? "gemini-3.5-flash-lite"}). Review, edit, and approve before exporting.`
      );
    } catch {
      setError("Network error while calling AI narrative generator.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleApprove() {
    if (!reportId || !structured) return;
    setApproving(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/reports/${reportId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(structured),
      });
      const data = await response.json();
      if (!response.ok || !data.report) {
        setError(data.error ?? "Failed to approve narrative.");
        return;
      }
      onReportUpdated(data.report as DailyReport);
      setSuccess("Narrative approved and saved. Ready to export to DOCX.");
    } catch {
      setError("Network error while approving narrative.");
    } finally {
      setApproving(false);
    }
  }

  async function handleExport(format: "docx" | "pdf") {
    setExporting(format);
    setError(null);
    setSuccess(null);
    setExportWarnings([]);
    try {
      const id = reportId ?? (await onEnsureSaved());
      if (!id) {
        setError("Save your draft first before exporting.");
        return;
      }

      const response = await fetch(`/api/reports/${id}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });
      const data = await response.json();

      if (!response.ok || !data.downloadUrl) {
        setError(data.error ?? `Failed to export ${format.toUpperCase()}.`);
        if (Array.isArray(data.warnings)) setExportWarnings(data.warnings);
        return;
      }

      setExportWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setLastExportUrl({
        url: data.downloadUrl as string,
        fileName: (data.fileName as string) || `ojt-report.${format}`,
      });
      setSuccess(
        `Generated ${format.toUpperCase()} working copy from your original template (${(data.appliedFields ?? []).length} mapped field(s) populated).`
      );
      window.open(data.downloadUrl as string, "_blank", "noopener,noreferrer");
    } catch {
      setError(`Network error while exporting ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  }

  async function handleOpenDocxPreview() {
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewDocx(null);
    try {
      const id = reportId ?? (await onEnsureSaved());
      if (!id) {
        setPreviewError("Save your draft first before previewing the DOCX.");
        return;
      }

      const response = await fetch(`/api/reports/${id}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format: "docx", inlinePreview: true }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setPreviewError(
          (data as { error?: string }).error ??
            "Unable to build DOCX preview."
        );
        return;
      }

      const blob = await response.blob();
      const fileName =
        response.headers.get("X-Export-Filename") || "ojt-report.docx";
      setPreviewDocx({ blob, fileName });
    } catch {
      setPreviewError("Network error while building the DOCX preview.");
    } finally {
      setPreviewLoading(false);
    }
  }

  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPreviewOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewOpen]);

  useEffect(() => {
    if (!previewOpen || !previewDocx || !previewContainerRef.current) return;
    let cancelled = false;
    const container = previewContainerRef.current;
    container.innerHTML = "";

    void (async () => {
      try {
        const { renderAsync } = await import("docx-preview");
        if (cancelled) return;
        await renderAsync(previewDocx.blob, container, undefined, {
          className: "autonarrate-docx",
          inWrapper: true,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          renderFootnotes: true,
          renderEndnotes: true,
          ignoreWidth: false,
          ignoreHeight: false,
          ignoreFonts: false,
          useBase64URL: true,
        });
        if (!cancelled && previewScrollRef.current) {
          previewScrollRef.current.scrollTop = 0;
          previewScrollRef.current.scrollLeft = 0;
        }
      } catch {
        if (!cancelled) {
          setPreviewError(
            "Could not render the DOCX preview in this browser. You can still download the DOCX file directly."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [previewOpen, previewDocx]);

  function handleDownloadPreviewedDocx() {
    if (!previewDocx) return;
    const objectUrl = URL.createObjectURL(previewDocx.blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = previewDocx.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  const hasOriginalDocx = Boolean(selectedTemplate?.source_docx_path);

  // Resolve exact column headers from the uploaded DOCX template so generated output
  // directly references the student's template structure.
  const logCfg = selectedTemplate?.field_mapping?.daily_log_table ?? null;
  const logTable =
    logCfg && selectedTemplate?.docx_structure
      ? selectedTemplate.docx_structure.tables.find(
          (t) => t.index === logCfg.tableIndex
        )
      : null;
  const headerRow = logTable?.headerRow ?? [];

  const timeColLabel =
    (logCfg?.timeCol != null ? headerRow[logCfg.timeCol]?.trim() : "") ||
    "Time";
  const activityColLabel =
    (logCfg ? headerRow[logCfg.activityCol]?.trim() : "") || "Activity";
  const toolsColLabel =
    (logCfg?.toolsCol != null ? headerRow[logCfg.toolsCol]?.trim() : "") ||
    "Tools/Software Used";
  const narrativeColLabel =
    (logCfg?.narrativeCol != null
      ? headerRow[logCfg.narrativeCol]?.trim()
      : "") || "Narrative / Description of Work Done";

  const insightsWordCount = countWords(
    structured?.daily_insights ?? fallbackLearnings
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>AI Narrative Automation &amp; Original DOCX Export</CardTitle>
            <CardDescription>
              Generate a formal first-person academic narrative with Google
              Gemini (gemini-3.5-flash-lite), review and approve all edits, then
              export into a working copy of your original Word template.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {uploadedImages.length > 0 && (
              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={analyzePhotos}
                  onChange={(e) => setAnalyzePhotos(e.target.checked)}
                />
                Analyze photos
              </label>
            )}
            <Button onClick={handleGenerate} disabled={generating}>
              {generating ? "Generating..." : "Generate Narrative"}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        {exportWarnings.length > 0 && (
          <Alert variant="warning">
            <p className="font-medium">Manual Review Notes:</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
              {exportWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </Alert>
        )}

        {structured && (
          <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-[#F8FAFF] p-4 sm:p-5">
            {/* Uploaded Template Reference Banner */}
            {selectedTemplate && (
              <div className="rounded-xl border border-blue-100 bg-[#EEF4FF]/70 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Template Reference:{" "}
                    <span className="text-[#1D63ED]">
                      {selectedTemplate.source_docx_name || selectedTemplate.name}
                    </span>
                  </p>
                  <span className="rounded-full border border-blue-100 bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1D63ED]">
                    {hasOriginalDocx ? "Uploaded DOCX" : "Structured Outline"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    timeColLabel,
                    activityColLabel,
                    toolsColLabel,
                    narrativeColLabel,
                    "Daily Insights and Learning",
                  ].map((col) => (
                    <span
                      key={col}
                      className="rounded-full border border-blue-100 bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {structured.missing_information_flags.length > 0 && (
              <Alert variant="warning">
                <p className="text-xs font-semibold">
                  Missing Information Flagged by AI (not invented):
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                  {structured.missing_information_flags.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              </Alert>
            )}

            {/* Template Daily Log Table Preview */}
            <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
              <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Daily Log and Narrative — Template Column Preview
                </p>
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFF] text-[11px] font-semibold text-slate-700">
                    <th className="px-3 py-2">{timeColLabel}</th>
                    <th className="px-3 py-2">{activityColLabel}</th>
                    <th className="px-3 py-2">{toolsColLabel}</th>
                    <th className="px-3 py-2">{narrativeColLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="align-top text-slate-700">
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {structured.time || "—"}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {structured.activities.length > 0 ? (
                        <ul className="list-disc space-y-0.5 pl-4">
                          {structured.activities.map((act, idx) => (
                            <li key={idx}>{act}</li>
                          ))}
                        </ul>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {structured.tools_software.length > 0
                        ? structured.tools_software.join(", ")
                        : "N/A"}
                    </td>
                    <td className="max-w-md px-3 py-2.5 leading-relaxed text-slate-700">
                      {structured.narrative || "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <FieldLabel htmlFor="ai_activities">
                    {activityColLabel} (Confirmed Activities, one per line)
                  </FieldLabel>
                  <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D63ED]">
                    Template: {activityColLabel}
                  </span>
                </div>
                <Textarea
                  id="ai_activities"
                  rows={3}
                  value={structured.activities.join("\n")}
                  onChange={(e) =>
                    setStructured({
                      ...structured,
                      activities: e.target.value
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <FieldLabel htmlFor="ai_time_in">{timeColLabel}</FieldLabel>
                    <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D63ED]">
                      Template: {timeColLabel}
                    </span>
                  </div>
                  {(() => {
                    const parsedTime = parseWorkTimeRange(structured.time);
                    return (
                      <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="ai_time_in"
                            className="block text-[11px] font-medium text-slate-500"
                          >
                            Time In
                          </label>
                          <Input
                            id="ai_time_in"
                            type="time"
                            value={parsedTime.timeIn}
                            onChange={(e) => {
                              const composed = composeWorkTime(
                                e.target.value,
                                parsedTime.timeOut
                              );
                              setStructured({
                                ...structured,
                                time: composed || null,
                              });
                            }}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="ai_time_out"
                            className="block text-[11px] font-medium text-slate-500"
                          >
                            Time Out
                          </label>
                          <Input
                            id="ai_time_out"
                            type="time"
                            value={parsedTime.timeOut}
                            onChange={(e) => {
                              const composed = composeWorkTime(
                                parsedTime.timeIn,
                                e.target.value
                              );
                              setStructured({
                                ...structured,
                                time: composed || null,
                              });
                            }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <FieldLabel htmlFor="ai_tools">
                      {toolsColLabel} (comma-separated)
                    </FieldLabel>
                    <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D63ED]">
                      Template: {toolsColLabel}
                    </span>
                  </div>
                  <Input
                    id="ai_tools"
                    value={structured.tools_software.join(", ")}
                    onChange={(e) =>
                      setStructured({
                        ...structured,
                        tools_software: e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <FieldLabel htmlFor="ai_narrative">
                  {narrativeColLabel} (Confirmed Activities Narrative — Editable)
                </FieldLabel>
                <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D63ED]">
                  Template: {narrativeColLabel}
                </span>
              </div>
              <Textarea
                id="ai_narrative"
                rows={6}
                value={structured.narrative}
                onChange={(e) =>
                  setStructured({ ...structured, narrative: e.target.value })
                }
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <FieldLabel htmlFor="ai_insights">
                  Daily Insights and Learning (Editable)
                </FieldLabel>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      insightsWordCount >= 100
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {insightsWordCount} words
                  </span>
                  <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D63ED]">
                    Template: Daily Insights and Learning
                  </span>
                </div>
              </div>
              <Textarea
                id="ai_insights"
                rows={3}
                value={structured.daily_insights}
                onChange={(e) =>
                  setStructured({
                    ...structured,
                    daily_insights: e.target.value,
                  })
                }
              />
            </div>

            {/* Separate Visual Observations requiring student confirmation */}
            {structured.image_observations.length > 0 && (
              <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <p className="text-xs font-semibold text-amber-900">
                  Visual Observations (Separate from Confirmed Activities —
                  Verify Before Approving)
                </p>
                {structured.image_observations.map((obs, idx) => (
                  <label
                    key={obs.image_id + idx}
                    className="flex items-start gap-2 text-xs text-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={obs.confirmed_by_student}
                      onChange={(e) => {
                        const next = structured.image_observations.map((o, i) =>
                          i === idx
                            ? { ...o, confirmed_by_student: e.target.checked }
                            : o
                        );
                        setStructured({
                          ...structured,
                          image_observations: next,
                        });
                      }}
                      className="mt-0.5"
                    />
                    <span>{obs.observation}</span>
                  </label>
                ))}
              </div>
            )}

            {/* Suggested Photo Captions */}
            {structured.suggested_photo_captions.length > 0 && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs font-semibold text-slate-800">
                  Suggested Photo Captions
                </p>
                {structured.suggested_photo_captions.map((item) => (
                  <div
                    key={item.image_id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-700">{item.caption}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void onApplyCaption(item.image_id, item.caption)
                      }
                    >
                      Apply Caption
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <Button
                variant="primary"
                onClick={handleApprove}
                disabled={approving || !reportId}
              >
                {approving
                  ? "Approving..."
                  : status === "approved"
                    ? "Update Approved Narrative"
                    : "Approve Narrative"}
              </Button>
            </div>
          </div>
        )}

        {/* Original DOCX & Optional PDF Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Export Using Original Word Template
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {hasOriginalDocx
                ? `Source: ${selectedTemplate?.source_docx_name} (original stays untouched; exported as a working copy).`
                : "Select an imported DOCX template above to export with your original school/company layout."}
            </p>
            {lastExportUrl && (
              <a
                href={lastExportUrl.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-xs font-medium text-slate-900 underline"
              >
                Download {lastExportUrl.fileName}
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={!hasOriginalDocx || previewLoading || exporting !== null}
              onClick={() => void handleOpenDocxPreview()}
            >
              {previewLoading ? "Loading Preview..." : "Preview DOCX"}
            </Button>
            <Button
              variant="primary"
              disabled={!hasOriginalDocx || exporting !== null}
              onClick={() => void handleExport("docx")}
            >
              {exporting === "docx" ? "Building DOCX..." : "Export DOCX"}
            </Button>
            <Button
              variant="ghost"
              disabled={!hasOriginalDocx || exporting !== null}
              onClick={() => void handleExport("pdf")}
            >
              {exporting === "pdf" ? "Converting PDF..." : "Export PDF"}
            </Button>
          </div>
        </div>

        {/* Actual Rendered DOCX Preview Modal */}
        {previewOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Actual DOCX Document Preview"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs sm:p-4"
          >
            <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[92dvh] sm:w-[95vw] sm:max-w-6xl sm:rounded-2xl">
              {/* Modal Top Bar (non-overlapping, shrink-0) */}
              <div className="shrink-0 flex flex-col gap-2.5 border-b border-slate-200 bg-white px-4 py-3 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    Actual DOCX Preview
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {previewDocx?.fileName ||
                      selectedTemplate?.source_docx_name ||
                      "Generated Word Document"}{" "}
                    · Rendered directly from the exported .docx file
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    disabled={!previewDocx || previewLoading}
                    onClick={handleDownloadPreviewedDocx}
                    className="min-h-[38px]"
                  >
                    Download DOCX
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!hasOriginalDocx || exporting !== null}
                    onClick={() => void handleExport("pdf")}
                    className="min-h-[38px]"
                  >
                    {exporting === "pdf" ? "Converting PDF..." : "Export PDF"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewOpen(false)}
                    className="min-h-[38px]"
                  >
                    Close
                  </Button>
                </div>
              </div>

              {/* Rendered Word Document Canvas (independent scroll viewport, never clips top/left) */}
              <div
                ref={previewScrollRef}
                className="min-h-0 flex-1 overflow-auto bg-[#E8EEF7] px-3 pt-6 pb-10 sm:px-8 sm:pt-8 sm:pb-12"
              >
                {previewLoading && (
                  <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
                    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#1D63ED] border-t-transparent" />
                    <p className="mt-3 text-sm font-medium text-slate-800">
                      Building actual Word document preview…
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Populating your original DOCX template with your details,
                      narrative, and photos.
                    </p>
                  </div>
                )}

                {previewError && (
                  <div className="mx-auto max-w-xl">
                    <Alert variant="error">{previewError}</Alert>
                  </div>
                )}

                <div
                  ref={previewContainerRef}
                  className={`autonarrate-docx-host mx-auto w-fit min-w-full ${previewLoading || previewError ? "hidden" : ""}`}
                />
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

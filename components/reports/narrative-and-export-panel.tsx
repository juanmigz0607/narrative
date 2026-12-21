"use client";

import { useState } from "react";
import type {
  DailyReport,
  GeneratedNarrativeStructured,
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

interface NarrativeAndExportPanelProps {
  reportId: string | null;
  status: DailyReport["status"];
  initialStructured: GeneratedNarrativeStructured | null;
  selectedTemplate: ReportTemplate | null;
  uploadedImages: ReportImageWithUrl[];
  onEnsureSaved: () => Promise<string | null>;
  onApplyCaption: (imageId: string, caption: string) => Promise<void>;
  onReportUpdated: (report: DailyReport) => void;
}

export function NarrativeAndExportPanel({
  reportId,
  status,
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

  const hasOriginalDocx = Boolean(selectedTemplate?.source_docx_path);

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
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="ai_activities">
                  Confirmed Activities (one per line)
                </FieldLabel>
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
                  <FieldLabel htmlFor="ai_time">Time</FieldLabel>
                  <Input
                    id="ai_time"
                    value={structured.time ?? ""}
                    placeholder="Not specified"
                    onChange={(e) =>
                      setStructured({
                        ...structured,
                        time: e.target.value.trim() || null,
                      })
                    }
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="ai_tools">
                    Tools / Software (comma-separated)
                  </FieldLabel>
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
              <FieldLabel htmlFor="ai_narrative">
                Formal First-Person Narrative (Editable)
              </FieldLabel>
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
              <FieldLabel htmlFor="ai_insights">
                Daily Insights &amp; Learning (Editable)
              </FieldLabel>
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
      </CardContent>
    </Card>
  );
}

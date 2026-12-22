"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import type { Profile, ReportTemplate } from "@/types/database";
import type {
  DailyLogTableMapping,
  DocxFieldMapping,
  FieldTarget,
  PhotoAreaMapping,
} from "@/lib/docx/types";
import { suggestInitialFieldMapping } from "@/lib/docx/auto-map";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldLabel, Input } from "@/components/ui/input";

interface DocxImportCardProps {
  onImported: (template: ReportTemplate) => void;
}

export function DocxImportCard({ onImported }: DocxImportCardProps) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [isDefault, setIsDefault] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    setFile(picked);
    setError(null);
    if (picked && !name.trim()) {
      setName(picked.name.replace(/\.docx$/i, ""));
    }
  }

  async function handleImport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Select a .docx Word template file to upload.");
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (name.trim()) formData.append("name", name.trim());
      formData.append("is_default", isDefault ? "true" : "false");

      const response = await fetch("/api/templates/import-docx", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok || !data.template) {
        setError(data.error ?? "Failed to import DOCX template.");
        return;
      }

      setFile(null);
      setName("");
      setSuccess(
        `Imported "${data.template.name}". Review the extracted structure and field mapping below.`
      );
      onImported(data.template as ReportTemplate);
    } catch {
      setError("Network error while importing DOCX template.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Official DOCX Template</CardTitle>
        <CardDescription>
          Upload your school or company&apos;s existing Word (.docx) template.
          The original file is stored privately and never modified; every
          exported report uses a fresh working copy.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" className="mb-4">
            {success}
          </Alert>
        )}
        <form onSubmit={handleImport} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <FieldLabel htmlFor="docx_file">Word Template (.docx)</FieldLabel>
            <input
              id="docx_file"
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="mt-1.5 block w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 file:mr-2.5 file:rounded-lg file:border-0 file:bg-[#1D63ED] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-blue-700 sm:text-xs"
            />
          </div>

          <div className="min-w-0">
            <FieldLabel htmlFor="docx_name">Template Name</FieldLabel>
            <Input
              id="docx_name"
              placeholder="e.g., Official School OJT Daily Narrative"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-3 sm:col-span-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#1D63ED] text-[#1D63ED] focus:ring-blue-500"
              />
              <span>Set as default template for daily reports</span>
            </label>

            <Button
              type="submit"
              disabled={uploading || !file}
              className="w-full sm:w-auto"
            >
              {uploading ? "Importing DOCX..." : "Upload Original DOCX"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

type MappableTextFieldKey =
  | "student_name"
  | "student_number"
  | "school"
  | "course_section"
  | "year_level"
  | "section"
  | "company_name"
  | "company_address"
  | "department"
  | "report_date"
  | "company_supervisor"
  | "daily_insights";

const MAPPABLE_TEXT_FIELDS: Array<{
  key: MappableTextFieldKey;
  label: string;
  isProfileField?: boolean;
}> = [
  { key: "student_name", label: "Student Name", isProfileField: true },
  { key: "student_number", label: "Student Number", isProfileField: true },
  { key: "school", label: "School / University", isProfileField: true },
  { key: "course_section", label: "Course & Section", isProfileField: true },
  { key: "year_level", label: "Year Level", isProfileField: true },
  { key: "section", label: "Section", isProfileField: true },
  { key: "company_name", label: "Company Name", isProfileField: true },
  { key: "company_address", label: "Company Address", isProfileField: true },
  { key: "department", label: "Department", isProfileField: true },
  { key: "company_supervisor", label: "Company Supervisor", isProfileField: true },
  { key: "report_date", label: "Report Date" },
  { key: "daily_insights", label: "Daily Insights & Learning Paragraph" },
];

function getProfilePreviewValue(
  key: MappableTextFieldKey,
  profile: Profile | null,
  mapping: DocxFieldMapping
): string | null {
  if (!profile) return null;
  switch (key) {
    case "student_name":
      return profile.full_name.trim() || null;
    case "student_number":
      return profile.student_number.trim() || null;
    case "school":
      return profile.school.trim() || null;
    case "course_section": {
      const courseVal = profile.course.trim();
      const yearVal = mapping.year_level ? "" : profile.year_level.trim();
      const sectionVal = mapping.section ? "" : profile.section.trim();
      const parts = sectionVal
        ? [courseVal, sectionVal].filter(Boolean)
        : [courseVal, yearVal].filter(Boolean);
      return parts.length > 0 ? parts.join(" - ") : null;
    }
    case "year_level":
      return profile.year_level.trim() || null;
    case "section":
      return profile.section.trim() || null;
    case "company_name":
      return profile.company_name.trim() || null;
    case "company_address":
      return profile.company_address.trim() || null;
    case "department":
      return profile.department.trim() || null;
    case "company_supervisor":
      return profile.supervisor_name.trim() || null;
    default:
      return null;
  }
}

interface DocxMappingEditorProps {
  template: ReportTemplate;
  profile?: Profile | null;
  onSaved: (updated: ReportTemplate) => void;
}

export function DocxMappingEditor({
  template,
  profile = null,
  onSaved,
}: DocxMappingEditorProps) {
  const [mapping, setMapping] = useState<DocxFieldMapping>(
    template.field_mapping ?? {}
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const structure = template.docx_structure;

  function handleAutoMatchProfile() {
    if (!structure) return;
    const matched = suggestInitialFieldMapping(structure, profile);
    setMapping(matched);
    const matchedCount = MAPPABLE_TEXT_FIELDS.filter(
      ({ key }) => Boolean(matched[key])
    ).length;
    setError(null);
    setSuccess(
      `Automatically matched ${matchedCount} field${matchedCount === 1 ? "" : "s"} using your template structure and existing profile details. Click "Save Field Mapping" to keep these changes.`
    );
  }

  function setTextField(
    key: MappableTextFieldKey,
    target: FieldTarget | null
  ) {
    setMapping((prev) => ({ ...prev, [key]: target }));
  }

  function updateDailyLog(
    updater: (prev: DailyLogTableMapping) => DailyLogTableMapping | null
  ) {
    setMapping((prev) => {
      const base: DailyLogTableMapping = prev.daily_log_table ?? {
        tableIndex: 0,
        startRowIndex: 1,
        activityCol: 0,
        timeCol: null,
        toolsCol: null,
        narrativeCol: null,
      };
      return { ...prev, daily_log_table: updater(base) };
    });
  }

  function updatePhotoArea(next: PhotoAreaMapping | null) {
    setMapping((prev) => ({ ...prev, photo_area: next }));
  }

  async function handleSaveMapping() {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/templates/${template.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field_mapping: mapping }),
      });
      const data = await response.json();
      if (!response.ok || !data.template) {
        setError(data.error ?? "Failed to save field mapping.");
        return;
      }
      setSuccess("Field mapping saved for this DOCX template.");
      onSaved(data.template as ReportTemplate);
    } catch {
      setError("Network error while saving field mapping.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle>Original DOCX Preview &amp; Field Mapping</CardTitle>
            <CardDescription className="break-words">
              File:{" "}
              <strong className="break-all">{template.source_docx_name}</strong>{" "}
              · Immutable original preserved in private storage
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {structure && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAutoMatchProfile}
                disabled={saving}
                className="min-h-[38px]"
              >
                Auto-Match My Details
              </Button>
            )}
            <Button
              size="sm"
              onClick={handleSaveMapping}
              disabled={saving}
              className="min-h-[38px]"
            >
              {saving ? "Saving mapping..." : "Save Field Mapping"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        {structure && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs text-slate-600">
              <span className="rounded-md bg-slate-100 px-2.5 py-1">
                {structure.paragraphs.length} body paragraphs
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1">
                {structure.tables.length} tables
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1">
                {structure.mediaFiles.length} embedded logos/images
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1">
                {structure.headerFiles.length} headers ·{" "}
                {structure.footerFiles.length} footers
              </span>
            </div>

            {structure.warnings.length > 0 && (
              <Alert variant="warning">
                <ul className="list-disc space-y-1 pl-4 text-xs">
                  {structure.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </Alert>
            )}

            {/* Collapsible Structure Preview */}
            <details className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <summary className="cursor-pointer font-medium text-slate-800">
                Inspect extracted paragraphs &amp; tables (for exact index
                mapping)
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="max-h-56 min-w-0 overflow-auto space-y-1 rounded bg-white p-2.5 ring-1 ring-slate-200">
                  <p className="font-semibold text-slate-700">Paragraphs</p>
                  {structure.paragraphs.map((p) => (
                    <p key={p.index} className="truncate text-[11px] text-slate-600">
                      <span className="font-mono text-slate-400">
                        P#{p.index}:
                      </span>{" "}
                      {p.text || "(empty)"}
                    </p>
                  ))}
                </div>
                <div className="max-h-56 min-w-0 overflow-auto space-y-2 rounded bg-white p-2.5 ring-1 ring-slate-200">
                  <p className="font-semibold text-slate-700">Tables</p>
                  {structure.tables.map((t) => (
                    <div key={t.index} className="min-w-0 text-[11px] text-slate-600">
                      <p className="font-mono font-semibold text-slate-800">
                        Table #{t.index} ({t.rowCount}×{t.colCount})
                      </p>
                      <p className="truncate text-slate-500">
                        Row 0: {t.headerRow.map((c, i) => `[${i}] ${c}`).join(" | ")}
                      </p>
                      {t.sampleRows.slice(0, 2).map((row, rIdx) => (
                        <p key={rIdx} className="truncate text-slate-400">
                          Row {rIdx + 1}:{" "}
                          {row.map((c, i) => `[${i}] ${c}`).join(" | ")}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </details>
          </div>
        )}

        {/* Metadata & Insights Mappings */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Header, Metadata &amp; Insights Field Mapping
          </p>
          <div className="space-y-2.5">
            {MAPPABLE_TEXT_FIELDS.map(({ key, label, isProfileField }) => {
              const current = mapping[key] ?? null;
              const mode = current ? current.kind : "none";
              const profileValue = isProfileField
                ? getProfilePreviewValue(key, profile, mapping)
                : null;

              return (
                <div
                  key={key}
                  className="grid gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAFF] p-3 sm:grid-cols-12 sm:items-center"
                >
                  <div className="min-w-0 sm:col-span-3">
                    <span className="block text-xs font-medium text-slate-800">
                      {label}
                    </span>
                    {isProfileField && (
                      <span
                        className={`mt-1 inline-block max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          profileValue
                            ? "border border-blue-100 bg-[#EEF4FF] text-[#1D63ED]"
                            : "bg-slate-100 text-slate-400"
                        }`}
                        title={profileValue ?? "Not set in Profile Settings"}
                      >
                        {profileValue
                          ? `Auto-fill: ${profileValue}`
                          : "Not set in Profile Settings"}
                      </span>
                    )}
                  </div>

                  <select
                    value={mode}
                    onChange={(e) => {
                      const nextMode = e.target.value;
                      if (nextMode === "none") setTextField(key, null);
                      else if (nextMode === "table_cell")
                        setTextField(key, {
                          kind: "table_cell",
                          tableIndex: 0,
                          rowIndex: 0,
                          colIndex: 1,
                        });
                      else if (nextMode === "paragraph")
                        setTextField(key, {
                          kind: "paragraph",
                          paragraphIndex: 0,
                        });
                      else if (nextMode === "search_replace")
                        setTextField(key, {
                          kind: "search_replace",
                          searchText: "",
                        });
                    }}
                    className="w-full min-w-0 rounded-md border border-slate-300 bg-white px-2 py-2 text-base sm:col-span-3 sm:py-1.5 sm:text-xs"
                  >
                    <option value="none">Unmapped</option>
                    <option value="table_cell">Table Cell</option>
                    <option value="paragraph">Body Paragraph</option>
                    <option value="search_replace">Sample Text Replace</option>
                  </select>

                  <div className="flex min-w-0 flex-wrap items-center gap-2 sm:col-span-6">
                    {current?.kind === "table_cell" && (
                      <>
                        <label className="text-[11px] text-slate-600">
                          Tbl
                          <input
                            type="number"
                            min={0}
                            value={current.tableIndex}
                            onChange={(e) =>
                              setTextField(key, {
                                ...current,
                                tableIndex: Number(e.target.value) || 0,
                              })
                            }
                            className="ml-1 w-12 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          />
                        </label>
                        <label className="text-[11px] text-slate-600">
                          Row
                          <input
                            type="number"
                            min={0}
                            value={current.rowIndex}
                            onChange={(e) =>
                              setTextField(key, {
                                ...current,
                                rowIndex: Number(e.target.value) || 0,
                              })
                            }
                            className="ml-1 w-12 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          />
                        </label>
                        <label className="text-[11px] text-slate-600">
                          Col
                          <input
                            type="number"
                            min={0}
                            value={current.colIndex}
                            onChange={(e) =>
                              setTextField(key, {
                                ...current,
                                colIndex: Number(e.target.value) || 0,
                              })
                            }
                            className="ml-1 w-12 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          />
                        </label>
                        <input
                          type="text"
                          placeholder="Optional prefix (e.g. Name: )"
                          value={current.prefixLabel ?? ""}
                          onChange={(e) =>
                            setTextField(key, {
                              ...current,
                              prefixLabel: e.target.value || undefined,
                            })
                          }
                          className="w-full min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-base sm:min-w-[140px] sm:py-1 sm:text-xs"
                        />
                      </>
                    )}

                    {current?.kind === "paragraph" && (
                      <>
                        <label className="text-[11px] text-slate-600">
                          Para #
                          <input
                            type="number"
                            min={0}
                            value={current.paragraphIndex}
                            onChange={(e) =>
                              setTextField(key, {
                                ...current,
                                paragraphIndex: Number(e.target.value) || 0,
                              })
                            }
                            className="ml-1 w-16 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          />
                        </label>
                        <input
                          type="text"
                          placeholder="Optional prefix (e.g. Date: )"
                          value={current.prefixLabel ?? ""}
                          onChange={(e) =>
                            setTextField(key, {
                              ...current,
                              prefixLabel: e.target.value || undefined,
                            })
                          }
                          className="w-full min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-base sm:min-w-[140px] sm:py-1 sm:text-xs"
                        />
                      </>
                    )}

                    {current?.kind === "search_replace" && (
                      <input
                        type="text"
                        placeholder="Exact sample text in DOCX to replace"
                        value={current.searchText}
                        onChange={(e) =>
                          setTextField(key, {
                            kind: "search_replace",
                            searchText: e.target.value,
                          })
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Log Table Mapping */}
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-800">
              Daily Log Table Columns
            </p>
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={Boolean(mapping.daily_log_table)}
                onChange={(e) =>
                  updateDailyLog((base) => (e.target.checked ? base : null))
                }
              />
              Enable table mapping
            </label>
          </div>
          {mapping.daily_log_table && (
            <div className="grid gap-2 pt-2 sm:grid-cols-6">
              {(
                [
                  ["tableIndex", "Table #"],
                  ["startRowIndex", "Start Row"],
                  ["activityCol", "Activity Col"],
                  ["timeCol", "Time Col"],
                  ["toolsCol", "Tools Col"],
                  ["narrativeCol", "Narrative Col"],
                ] as const
              ).map(([field, lbl]) => {
                const val = mapping.daily_log_table?.[field];
                return (
                  <label key={field} className="text-[11px] text-slate-600">
                    {lbl}
                    <input
                      type="number"
                      min={0}
                      placeholder="-"
                      value={val === null || val === undefined ? "" : val}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateDailyLog((prev) => ({
                          ...prev,
                          [field]:
                            raw === ""
                              ? field === "tableIndex" ||
                                field === "startRowIndex" ||
                                field === "activityCol"
                                ? 0
                                : null
                              : Number(raw),
                        }));
                      }}
                      className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Photo Documentation Area Mapping */}
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-800">
              Photo Documentation Area &amp; Captions
            </p>
            <select
              value={mapping.photo_area?.kind ?? "none"}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "none") updatePhotoArea(null);
                else if (v === "table")
                  updatePhotoArea({
                    kind: "table",
                    tableIndex: Math.max(0, (structure?.tables.length ?? 1) - 1),
                    startRowIndex: 0,
                    photoCols: [0, 1],
                    captionRowOffset: 1,
                    maxWidthInches: 2.8,
                    maxHeightInches: 2.0,
                  });
                else
                  updatePhotoArea({
                    kind: "paragraph_anchor",
                    paragraphIndex: Math.max(
                      0,
                      (structure?.paragraphs.length ?? 1) - 1
                    ),
                    captionMode: "below_photo",
                    maxWidthInches: 2.8,
                    maxHeightInches: 2.0,
                  });
              }}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              <option value="none">Unmapped</option>
              <option value="table">Existing Photo Table</option>
              <option value="paragraph_anchor">After Heading Paragraph</option>
            </select>
          </div>

          {mapping.photo_area?.kind === "table" && (
            <div className="grid gap-2 pt-2 sm:grid-cols-4">
              <label className="text-[11px] text-slate-600">
                Table #
                <input
                  type="number"
                  min={0}
                  value={mapping.photo_area.tableIndex}
                  onChange={(e) =>
                    updatePhotoArea({
                      ...mapping.photo_area!,
                      kind: "table",
                      tableIndex: Number(e.target.value) || 0,
                      startRowIndex:
                        mapping.photo_area?.kind === "table"
                          ? mapping.photo_area.startRowIndex
                          : 0,
                      photoCols:
                        mapping.photo_area?.kind === "table"
                          ? mapping.photo_area.photoCols
                          : [0, 1],
                    })
                  }
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Start Row
                <input
                  type="number"
                  min={0}
                  value={mapping.photo_area.startRowIndex}
                  onChange={(e) =>
                    updatePhotoArea({
                      ...(mapping.photo_area as Extract<
                        PhotoAreaMapping,
                        { kind: "table" }
                      >),
                      startRowIndex: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Photo Cols (csv)
                <input
                  type="text"
                  value={mapping.photo_area.photoCols.join(",")}
                  onChange={(e) => {
                    const cols = e.target.value
                      .split(",")
                      .map((s) => Number(s.trim()))
                      .filter((n) => Number.isInteger(n) && n >= 0);
                    updatePhotoArea({
                      ...(mapping.photo_area as Extract<
                        PhotoAreaMapping,
                        { kind: "table" }
                      >),
                      photoCols: cols.length > 0 ? cols : [0],
                    });
                  }}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Caption Row Offset
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={mapping.photo_area.captionRowOffset ?? 0}
                  onChange={(e) =>
                    updatePhotoArea({
                      ...(mapping.photo_area as Extract<
                        PhotoAreaMapping,
                        { kind: "table" }
                      >),
                      captionRowOffset: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />
              </label>
            </div>
          )}

          {mapping.photo_area?.kind === "paragraph_anchor" && (
            <div className="grid gap-2 pt-2 sm:grid-cols-2">
              <label className="text-[11px] text-slate-600">
                Anchor Paragraph #
                <input
                  type="number"
                  min={0}
                  value={mapping.photo_area.paragraphIndex}
                  onChange={(e) =>
                    updatePhotoArea({
                      ...(mapping.photo_area as Extract<
                        PhotoAreaMapping,
                        { kind: "paragraph_anchor" }
                      >),
                      paragraphIndex: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Caption Placement
                <select
                  value={mapping.photo_area.captionMode ?? "below_photo"}
                  onChange={(e) =>
                    updatePhotoArea({
                      ...(mapping.photo_area as Extract<
                        PhotoAreaMapping,
                        { kind: "paragraph_anchor" }
                      >),
                      captionMode: e.target.value as "below_photo" | "none",
                    })
                  }
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="below_photo">Below each photo</option>
                  <option value="none">No captions</option>
                </select>
              </label>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

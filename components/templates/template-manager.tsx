"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type {
  Profile,
  ReportTemplate,
  SectionBodyStyle,
  SectionHeadingStyle,
  TemplateFormatting,
  TemplateHeadingCase,
  TemplateNumberingStyle,
  TemplateSection,
} from "@/types/database";
import {
  DEFAULT_TEMPLATE_FORMATTING,
  DEFAULT_TEMPLATE_SECTIONS,
} from "@/lib/templates/defaults";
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
import {
  DocxImportCard,
  DocxMappingEditor,
} from "@/components/templates/docx-template-panel";

interface TemplateManagerProps {
  initialTemplates: ReportTemplate[];
  profile: Profile | null;
}

function createEmptySection(index: number): TemplateSection {
  return {
    id: `sec-${Date.now()}-${index}`,
    heading: `Section ${index + 1}`,
    description: "",
    formatting: {
      headingStyle: "numbered",
      bodyStyle: "paragraph",
      toneHint: "",
      required: true,
    },
  };
}

export function TemplateManager({
  initialTemplates,
  profile,
}: TemplateManagerProps) {
  const router = useRouter();
  const [templates, setTemplates] =
    useState<ReportTemplate[]>(initialTemplates);
  const [editingId, setEditingId] = useState<string | null>(
    initialTemplates[0]?.id ?? null
  );

  const initial = initialTemplates[0] ?? null;
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [isDefault, setIsDefault] = useState(initial?.is_default ?? false);
  const [formatting, setFormatting] = useState<TemplateFormatting>(
    initial?.formatting ?? DEFAULT_TEMPLATE_FORMATTING
  );
  const [sections, setSections] = useState<TemplateSection[]>(
    initial?.sections?.length ? initial.sections : DEFAULT_TEMPLATE_SECTIONS
  );

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function loadTemplateIntoEditor(template: ReportTemplate) {
    setEditingId(template.id);
    setName(template.name);
    setDescription(template.description);
    setIsDefault(template.is_default);
    setFormatting({ ...DEFAULT_TEMPLATE_FORMATTING, ...template.formatting });
    setSections(
      template.sections.length > 0
        ? template.sections.map((s) => ({
            ...s,
            formatting: { ...s.formatting },
          }))
        : [createEmptySection(0)]
    );
    setError(null);
    setSuccess(null);
  }

  function startNewTemplate() {
    setEditingId(null);
    setName("");
    setDescription("");
    setIsDefault(false);
    setFormatting({ ...DEFAULT_TEMPLATE_FORMATTING });
    setSections([createEmptySection(0)]);
    setError(null);
    setSuccess(null);
  }

  function updateSection(
    idx: number,
    updater: (prev: TemplateSection) => TemplateSection
  ) {
    setSections((prev) => prev.map((sec, i) => (i === idx ? updater(sec) : sec)));
  }

  function moveSection(idx: number, direction: "up" | "down") {
    const target = direction === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function removeSection(idx: number) {
    if (sections.length <= 1) return;
    setSections((prev) => prev.filter((_, i) => i !== idx));
  }

  function addSection() {
    setSections((prev) => [...prev, createEmptySection(prev.length)]);
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const payload = {
      name: name.trim(),
      description: description.trim(),
      is_default: isDefault,
      formatting,
      sections,
    };

    try {
      const url = editingId ? `/api/templates/${editingId}` : "/api/templates";
      const method = editingId ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok || !data.template) {
        setError(data.error ?? "Failed to save template.");
        return;
      }

      const saved = data.template as ReportTemplate;
      setTemplates((prev) => {
        const updatedList = editingId
          ? prev.map((t) => (t.id === saved.id ? saved : t))
          : [...prev, saved];
        return saved.is_default
          ? updatedList.map((t) =>
              t.id === saved.id ? saved : { ...t, is_default: false }
            )
          : updatedList;
      });
      setEditingId(saved.id);
      setSuccess(
        editingId
          ? "Template updated successfully."
          : "Custom template created and saved."
      );
      router.refresh();
    } catch {
      setError("Network error while saving template.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicate(templateId: string) {
    setBusyId(templateId);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/templates/${templateId}/duplicate`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok || !data.template) {
        setError(data.error ?? "Failed to duplicate template.");
        return;
      }
      const copy = data.template as ReportTemplate;
      setTemplates((prev) => [...prev, copy]);
      loadTemplateIntoEditor(copy);
      setSuccess(`Duplicated as "${copy.name}".`);
      router.refresh();
    } catch {
      setError("Network error while duplicating template.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(templateId: string) {
    if (templates.length <= 1) {
      setError("Keep at least one report template in your workspace.");
      return;
    }
    if (!window.confirm("Delete this report template? Existing reports keep their saved snapshot.")) {
      return;
    }
    setBusyId(templateId);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/templates/${templateId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Failed to delete template.");
        return;
      }
      const remaining = templates.filter((t) => t.id !== templateId);
      setTemplates(remaining);
      if (editingId === templateId && remaining[0]) {
        loadTemplateIntoEditor(remaining[0]);
      }
      setSuccess("Template deleted.");
      router.refresh();
    } catch {
      setError("Network error while deleting template.");
    } finally {
      setBusyId(null);
    }
  }

  const activeTemplate =
    templates.find((t) => t.id === editingId) ?? null;

  return (
    <div className="space-y-6">
      <DocxImportCard
        onImported={(imported) => {
          setTemplates((prev) => {
            const next = imported.is_default
              ? prev.map((t) => ({ ...t, is_default: false }))
              : prev;
            return [imported, ...next];
          });
          loadTemplateIntoEditor(imported);
          router.refresh();
        }}
      />

      {activeTemplate?.source_docx_path && (
        <DocxMappingEditor
          key={activeTemplate.id}
          template={activeTemplate}
          profile={profile}
          onSaved={(updated) => {
            setTemplates((prev) =>
              prev.map((t) => (t.id === updated.id ? updated : t))
            );
            router.refresh();
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Saved Templates List */}
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Saved Templates ({templates.length})
          </h2>
          <Button size="sm" onClick={startNewTemplate} className="min-h-[38px]">
            + New Template
          </Button>
        </div>

        <div className="space-y-3">
          {templates.map((tpl) => {
            const active = editingId === tpl.id;
            return (
              <div
                key={tpl.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  active
                    ? "border-[#1D63ED] bg-[#F8FAFF]/50 shadow-sm ring-1 ring-blue-500/15"
                    : "border-slate-200/80 bg-white hover:border-blue-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => loadTemplateIntoEditor(tpl)}
                  className="block w-full text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {tpl.name}
                    </p>
                    <div className="flex items-center gap-1">
                      {tpl.source_docx_path && (
                        <span className="rounded-full border border-blue-100 bg-[#EEF4FF] px-2.5 py-0.5 text-[10px] font-semibold text-[#1D63ED]">
                          DOCX
                        </span>
                      )}
                      {tpl.is_default && (
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                          Default
                        </span>
                      )}
                    </div>
                  </div>
                  {tpl.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {tpl.description}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-slate-400">
                    {tpl.sections.length} section
                    {tpl.sections.length === 1 ? "" : "s"} ·{" "}
                    {tpl.formatting.numberingStyle} numbering
                  </p>
                </button>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyId === tpl.id}
                    onClick={() => void handleDuplicate(tpl.id)}
                    className="min-h-[38px]"
                  >
                    Duplicate
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busyId === tpl.id || templates.length <= 1}
                    onClick={() => void handleDelete(tpl.id)}
                    className="min-h-[38px] text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Template Editor */}
      <form onSubmit={handleSave} className="min-w-0 space-y-6 lg:col-span-2" noValidate>
        {error && <Alert variant="error">{error}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        <Card>
          <CardHeader>
            <CardTitle>
              {editingId ? "Edit Report Template" : "Create Custom Template"}
            </CardTitle>
            <CardDescription>
              Configure the template name, headings, formatting rules, and
              reusable section order for future daily reports.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <FieldLabel htmlFor="template_name">Template Name</FieldLabel>
              <Input
                id="template_name"
                required
                maxLength={120}
                placeholder="e.g., Standard OJT Daily Narrative"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <FieldLabel htmlFor="template_description">Description</FieldLabel>
              <Textarea
                id="template_description"
                rows={2}
                maxLength={500}
                placeholder="Briefly describe when to use this template..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#1D63ED] text-[#1D63ED] focus:ring-blue-500"
              />
              Set as default template for new daily reports
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Headings &amp; Document Formatting</CardTitle>
            <CardDescription>
              Control how section headings and document headers are formatted.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="heading_case">Heading Case</FieldLabel>
                <select
                  id="heading_case"
                  value={formatting.headingCase}
                  onChange={(e) =>
                    setFormatting((prev) => ({
                      ...prev,
                      headingCase: e.target.value as TemplateHeadingCase,
                    }))
                  }
                  className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="title">Title Case</option>
                  <option value="uppercase">UPPERCASE</option>
                  <option value="sentence">Sentence case</option>
                </select>
              </div>

              <div>
                <FieldLabel htmlFor="numbering_style">
                  Section Numbering
                </FieldLabel>
                <select
                  id="numbering_style"
                  value={formatting.numberingStyle}
                  onChange={(e) =>
                    setFormatting((prev) => ({
                      ...prev,
                      numberingStyle: e.target.value as TemplateNumberingStyle,
                    }))
                  }
                  className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="numeric">Numeric (1, 2, 3)</option>
                  <option value="roman">Roman (I, II, III)</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={formatting.includeDateHeader}
                  onChange={(e) =>
                    setFormatting((prev) => ({
                      ...prev,
                      includeDateHeader: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Include date header
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={formatting.includeStudentHeader}
                  onChange={(e) =>
                    setFormatting((prev) => ({
                      ...prev,
                      includeStudentHeader: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Include student &amp; company header
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={formatting.includePhotoAppendix}
                  onChange={(e) =>
                    setFormatting((prev) => ({
                      ...prev,
                      includePhotoAppendix: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Include photo appendix
              </label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Template Sections ({sections.length})</CardTitle>
              <CardDescription>
                Add, edit, remove, or reorder the sections included in this
                template.
              </CardDescription>
            </div>
            <Button variant="secondary" size="sm" onClick={addSection}>
              + Add Section
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {sections.map((section, idx) => (
              <div
                key={section.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Section {idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, "up")}
                      aria-label={`Move section ${idx + 1} up`}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={idx === sections.length - 1}
                      onClick={() => moveSection(idx, "down")}
                      aria-label={`Move section ${idx + 1} down`}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={sections.length <= 1}
                      onClick={() => removeSection(idx)}
                      className="text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <FieldLabel htmlFor={`sec-heading-${section.id}`}>
                      Section Heading
                    </FieldLabel>
                    <Input
                      id={`sec-heading-${section.id}`}
                      required
                      maxLength={120}
                      value={section.heading}
                      onChange={(e) =>
                        updateSection(idx, (prev) => ({
                          ...prev,
                          heading: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <FieldLabel htmlFor={`sec-desc-${section.id}`}>
                      Section Guidance
                    </FieldLabel>
                    <Textarea
                      id={`sec-desc-${section.id}`}
                      rows={2}
                      maxLength={500}
                      placeholder="What should be covered in this section?"
                      value={section.description}
                      onChange={(e) =>
                        updateSection(idx, (prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div>
                    <FieldLabel htmlFor={`sec-hstyle-${section.id}`}>
                      Heading Style
                    </FieldLabel>
                    <select
                      id={`sec-hstyle-${section.id}`}
                      value={section.formatting.headingStyle}
                      onChange={(e) =>
                        updateSection(idx, (prev) => ({
                          ...prev,
                          formatting: {
                            ...prev.formatting,
                            headingStyle: e.target.value as SectionHeadingStyle,
                          },
                        }))
                      }
                      className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="numbered">Numbered Heading</option>
                      <option value="section">Section Heading</option>
                      <option value="title">Title Heading</option>
                    </select>
                  </div>

                  <div>
                    <FieldLabel htmlFor={`sec-bstyle-${section.id}`}>
                      Body Format
                    </FieldLabel>
                    <select
                      id={`sec-bstyle-${section.id}`}
                      value={section.formatting.bodyStyle}
                      onChange={(e) =>
                        updateSection(idx, (prev) => ({
                          ...prev,
                          formatting: {
                            ...prev.formatting,
                            bodyStyle: e.target.value as SectionBodyStyle,
                          },
                        }))
                      }
                      className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="paragraph">Paragraph Narrative</option>
                      <option value="bullets">Bulleted List</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={saving}>
            {saving
              ? "Saving template..."
              : editingId
                ? "Save Template Changes"
                : "Create Template"}
          </Button>
        </div>
      </form>
      </div>
    </div>
  );
}

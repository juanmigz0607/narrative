import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  PRIVATE_STORAGE_BUCKETS,
  buildReportStoragePath,
  createPrivateSignedUrl,
} from "@/lib/supabase/storage";
import { DOCX_MIME_TYPE, inspectDocxBuffer } from "@/lib/docx/inspect";
import { suggestInitialFieldMapping } from "@/lib/docx/auto-map";
import { populateOriginalDocx } from "@/lib/docx/populate";
import { convertDocxBufferToPdf } from "@/lib/docx/pdf";
import type { DocxFieldMapping, DocxPhotoInput } from "@/lib/docx/types";
import { formatReportDate } from "@/lib/utils/format";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id: reportId } = await context.params;
  if (!UUID_REGEX.test(reportId)) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let format: "docx" | "pdf" = "docx";
  let inlinePreview = false;
  try {
    const body = (await request.json()) as {
      format?: string;
      inlinePreview?: boolean;
    };
    if (body?.format === "pdf") format = "pdf";
    inlinePreview = Boolean(body?.inlinePreview);
  } catch {
    // default docx
  }

  const [{ data: report }, { data: profile }, { data: images }] =
    await Promise.all([
      supabase
        .from("daily_reports")
        .select("*")
        .eq("id", reportId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("report_images")
        .select("*")
        .eq("report_id", reportId)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  if (!report.template_id) {
    return NextResponse.json(
      {
        error:
          "Select an imported DOCX template on this report before exporting.",
      },
      { status: 400 }
    );
  }

  const { data: template } = await supabase
    .from("report_templates")
    .select("*")
    .eq("id", report.template_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!template || !template.source_docx_path) {
    return NextResponse.json(
      {
        error:
          "The selected template does not have an uploaded original DOCX file. Upload your official DOCX template in Templates first.",
      },
      { status: 400 }
    );
  }

  // Download immutable original DOCX template from private storage
  const { data: templateBlob, error: downloadError } = await supabase.storage
    .from(PRIVATE_STORAGE_BUCKETS.REPORT_TEMPLATES)
    .download(template.source_docx_path);

  if (downloadError || !templateBlob) {
    return NextResponse.json(
      { error: "Unable to load the original DOCX template from private storage." },
      { status: 500 }
    );
  }

  const templateBytes = new Uint8Array(await templateBlob.arrayBuffer());

  // Download uploaded report photos from private storage
  const suggestedCaptionMap = new Map(
    (report.generated_structured?.suggested_photo_captions ?? []).map((c) => [
      c.image_id,
      c.caption,
    ])
  );

  const structured = report.generated_structured;

  const shortenCaption = (text: string, maxLen = 100): string => {
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (!cleaned) return "";
    const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] ?? cleaned;
    if (firstSentence.length <= maxLen) return firstSentence;
    return `${firstSentence.slice(0, maxLen - 1).trimEnd()}…`;
  };

  const toFirstPersonExperience = (activity: string): string => {
    const clean = activity.replace(/^[•\-*]\s*/, "").replace(/\.+$/, "").trim();
    if (!clean) return "";
    const sentence = /^I\b/.test(clean)
      ? `${clean}.`
      : `I ${clean.charAt(0).toLowerCase()}${clean.slice(1)}.`;
    return shortenCaption(sentence, 100);
  };

  const photos: DocxPhotoInput[] = [];
  for (let idx = 0; idx < (images ?? []).length; idx += 1) {
    const img = (images ?? [])[idx];
    const { data: blob } = await supabase.storage
      .from(PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES)
      .download(img.storage_path);
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const mimeType =
      img.mime_type === "image/png" || img.mime_type === "image/webp"
        ? img.mime_type
        : "image/jpeg";

    const fallbackActivity =
      structured?.activities[idx] ?? structured?.activities[0] ?? "";
    const rawCaption =
      shortenCaption(img.caption) ||
      shortenCaption(suggestedCaptionMap.get(img.id) ?? "") ||
      toFirstPersonExperience(fallbackActivity) ||
      shortenCaption(img.ai_observation ?? "") ||
      `I documented my daily OJT tasks and workplace experience.`;

    photos.push({
      bytes,
      mimeType,
      fileName: img.file_name,
      caption: rawCaption,
    });
  }

  // Re-inspect the live templateBytes (up to 20 rows per table) so even templates
  // uploaded before our 20-row upgrade auto-match Row 5+ fields like Company Supervisor.
  let liveStructure = template.docx_structure;
  try {
    const inspectedLive = await inspectDocxBuffer(templateBytes);
    liveStructure = inspectedLive.structure;
  } catch {
    // Fall back to stored docx_structure if live inspection fails.
  }

  // Merge saved field_mapping with automatic profile-aware fallback so unmapped fields
  // (like standalone "Name" or Row 5 "Company Supervisor") always auto-populate.
  const autoFallbackMapping: DocxFieldMapping = liveStructure
    ? suggestInitialFieldMapping(liveStructure, profile)
    : {};
  const savedMapping: DocxFieldMapping = template.field_mapping ?? {};
  const fieldMapping: DocxFieldMapping = {
    student_name: savedMapping.student_name ?? autoFallbackMapping.student_name,
    student_number:
      savedMapping.student_number ?? autoFallbackMapping.student_number,
    school: savedMapping.school ?? autoFallbackMapping.school,
    course_section:
      savedMapping.course_section ?? autoFallbackMapping.course_section,
    year_level: savedMapping.year_level ?? autoFallbackMapping.year_level,
    section: savedMapping.section ?? autoFallbackMapping.section,
    company_name: savedMapping.company_name ?? autoFallbackMapping.company_name,
    company_address:
      savedMapping.company_address ?? autoFallbackMapping.company_address,
    department: savedMapping.department ?? autoFallbackMapping.department,
    report_date: savedMapping.report_date ?? autoFallbackMapping.report_date,
    company_supervisor:
      savedMapping.company_supervisor ?? autoFallbackMapping.company_supervisor,
    daily_log_table:
      savedMapping.daily_log_table ?? autoFallbackMapping.daily_log_table,
    daily_insights:
      savedMapping.daily_insights ?? autoFallbackMapping.daily_insights,
    photo_area: savedMapping.photo_area ?? autoFallbackMapping.photo_area,
  };
  const hasSeparateYear = Boolean(fieldMapping.year_level);
  const hasSeparateSection = Boolean(fieldMapping.section);

  const courseVal = profile?.course?.trim() || "";
  const yearVal = hasSeparateYear ? "" : profile?.year_level?.trim() || "";
  const sectionVal = hasSeparateSection ? "" : profile?.section?.trim() || "";

  // Format Course/Section cleanly (e.g., "BSIT - 42006" when course & section exist,
  // or include year level if section is empty) so it stays crisp in compact table cells.
  const courseParts = sectionVal
    ? [courseVal, sectionVal].filter(Boolean)
    : [courseVal, yearVal].filter(Boolean);

  const formatBulletedActivities = (lines: string[]): string =>
    lines
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => (/^[•\-*]\s/.test(line) ? line : `• ${line}`))
      .join("\n");

  const dailyLogEntries =
    structured && structured.activities.length > 0
      ? [
          {
            activities: formatBulletedActivities(structured.activities),
            time: structured.time ?? report.work_time,
            tools:
              structured.tools_software.length > 0
                ? structured.tools_software.join(", ")
                : report.tools_used,
            narrative:
              report.approved_narrative ??
              structured.narrative ??
              report.activities,
          },
        ]
      : [
          {
            activities: formatBulletedActivities(
              report.activities.split(/\r?\n/)
            ),
            time: report.work_time,
            tools: report.tools_used,
            narrative:
              report.approved_narrative ??
              report.generated_narrative ??
              report.activities,
          },
        ];

  const { docxBuffer, appliedFields, warnings } = await populateOriginalDocx(
    templateBytes,
    fieldMapping,
    {
      studentName: profile?.full_name?.trim() ?? "",
      studentNumber: profile?.student_number?.trim() ?? "",
      school: profile?.school?.trim() ?? "",
      courseSection: courseParts.join(" - "),
      yearLevel: profile?.year_level?.trim() ?? "",
      section: profile?.section?.trim() ?? "",
      companyName: profile?.company_name?.trim() ?? "",
      companyAddress: profile?.company_address?.trim() ?? "",
      department: profile?.department?.trim() ?? "",
      reportDate: formatReportDate(report.report_date),
      companySupervisor: profile?.supervisor_name?.trim() ?? "",
      dailyLogEntries,
      dailyInsights:
        structured?.daily_insights?.trim() || report.learnings.trim() || report.observations.trim(),
      photos,
    }
  );

  // Build safe filename prefixed with the student's name when available
  const safeStudentName = (profile?.full_name ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const exportBaseName = safeStudentName
    ? `${safeStudentName}-ojt-report-${report.report_date}`
    : `ojt-report-${report.report_date}`;

  // Store working copy in private report-exports bucket (never touching report-templates!)
  const docxFileName = `${exportBaseName}.docx`;
  const docxExportPath = buildReportStoragePath(
    user.id,
    report.id,
    docxFileName
  );

  const { error: uploadDocxError } = await supabase.storage
    .from(PRIVATE_STORAGE_BUCKETS.REPORT_EXPORTS)
    .upload(docxExportPath, docxBuffer, {
      contentType: DOCX_MIME_TYPE,
      upsert: true,
    });

  if (uploadDocxError) {
    return NextResponse.json(
      { error: "Failed to save generated DOCX to private exports storage." },
      { status: 500 }
    );
  }

  if (format === "pdf") {
    const { pdfBuffer, error: pdfError } = await convertDocxBufferToPdf(
      docxBuffer,
      exportBaseName
    );

    if (!pdfBuffer || pdfError) {
      await supabase
        .from("daily_reports")
        .update({ exported_docx_path: docxExportPath })
        .eq("id", report.id)
        .eq("user_id", user.id);

      return NextResponse.json(
        {
          error: pdfError ?? "PDF export is unavailable on this server.",
          warnings,
        },
        { status: 501 }
      );
    }

    const pdfFileName = `${exportBaseName}.pdf`;
    const pdfExportPath = buildReportStoragePath(
      user.id,
      report.id,
      pdfFileName
    );

    const { error: uploadPdfError } = await supabase.storage
      .from(PRIVATE_STORAGE_BUCKETS.REPORT_EXPORTS)
      .upload(pdfExportPath, pdfBuffer, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadPdfError) {
      return NextResponse.json(
        { error: "Failed to save generated PDF to private exports storage." },
        { status: 500 }
      );
    }

    await supabase
      .from("daily_reports")
      .update({
        exported_docx_path: docxExportPath,
        exported_pdf_path: pdfExportPath,
      })
      .eq("id", report.id)
      .eq("user_id", user.id);

    const { signedUrl } = await createPrivateSignedUrl(
      supabase,
      PRIVATE_STORAGE_BUCKETS.REPORT_EXPORTS,
      pdfExportPath,
      600
    );

    return NextResponse.json({
      format: "pdf",
      fileName: pdfFileName,
      downloadUrl: signedUrl,
      appliedFields,
      warnings,
    });
  }

  await supabase
    .from("daily_reports")
    .update({ exported_docx_path: docxExportPath })
    .eq("id", report.id)
    .eq("user_id", user.id);

  if (inlinePreview) {
    return new NextResponse(Buffer.from(docxBuffer), {
      status: 200,
      headers: {
        "Content-Type": DOCX_MIME_TYPE,
        "Content-Disposition": `inline; filename="${docxFileName}"`,
        "X-Export-Filename": docxFileName,
        "X-Applied-Fields": String(appliedFields.length),
        "Cache-Control": "private, no-store",
      },
    });
  }

  const { signedUrl } = await createPrivateSignedUrl(
    supabase,
    PRIVATE_STORAGE_BUCKETS.REPORT_EXPORTS,
    docxExportPath,
    600
  );

  return NextResponse.json({
    format: "docx",
    fileName: docxFileName,
    downloadUrl: signedUrl,
    appliedFields,
    warnings,
  });
}

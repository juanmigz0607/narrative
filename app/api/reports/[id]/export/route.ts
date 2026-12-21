import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  PRIVATE_STORAGE_BUCKETS,
  buildReportStoragePath,
  createPrivateSignedUrl,
} from "@/lib/supabase/storage";
import { DOCX_MIME_TYPE } from "@/lib/docx/inspect";
import { populateOriginalDocx } from "@/lib/docx/populate";
import { convertDocxBufferToPdf } from "@/lib/docx/pdf";
import type { DocxPhotoInput } from "@/lib/docx/types";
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
  try {
    const body = (await request.json()) as { format?: string };
    if (body?.format === "pdf") format = "pdf";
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

  const photos: DocxPhotoInput[] = [];
  for (const img of images ?? []) {
    const { data: blob } = await supabase.storage
      .from(PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES)
      .download(img.storage_path);
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const mimeType =
      img.mime_type === "image/png" || img.mime_type === "image/webp"
        ? img.mime_type
        : "image/jpeg";
    photos.push({
      bytes,
      mimeType,
      fileName: img.file_name,
      caption:
        img.caption.trim() || suggestedCaptionMap.get(img.id) || "",
    });
  }

  const structured = report.generated_structured;
  const courseParts = [
    profile?.course?.trim(),
    profile?.year_level?.trim(),
    profile?.section?.trim(),
  ].filter(Boolean);

  const dailyLogEntries =
    structured && structured.activities.length > 0
      ? [
          {
            activities: structured.activities.join("\n"),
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
            activities: report.activities,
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
    template.field_mapping ?? {},
    {
      studentName: profile?.full_name?.trim() ?? "",
      courseSection: courseParts.join(" — "),
      companyName: profile?.company_name?.trim() ?? "",
      companyAddress: profile?.company_address?.trim() ?? "",
      reportDate: formatReportDate(report.report_date),
      companySupervisor: profile?.supervisor_name?.trim() ?? "",
      dailyLogEntries,
      dailyInsights:
        structured?.daily_insights?.trim() || report.learnings.trim() || report.observations.trim(),
      photos,
    }
  );

  // Store working copy in private report-exports bucket (never touching report-templates!)
  const docxFileName = `ojt-report-${report.report_date}.docx`;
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
      `ojt-report-${report.report_date}`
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

    const pdfFileName = `ojt-report-${report.report_date}.pdf`;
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

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PRIVATE_STORAGE_BUCKETS } from "@/lib/supabase/storage";
import {
  AIProviderError,
  getNarrativeProvider,
  getVisionProvider,
} from "@/lib/ai/registry";
import type {
  DocxTemplatePromptContext,
  ImageObservation,
} from "@/lib/ai/types";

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

  let analyzePhotos = false;
  try {
    const body = (await request.json()) as { analyzePhotos?: boolean };
    analyzePhotos = Boolean(body?.analyzePhotos);
  } catch {
    // Default analyzePhotos = false
  }

  // Note: Do not fetch or forward student profile PII to external AI providers.
  const [{ data: report }, { data: images }] = await Promise.all([
    supabase
      .from("daily_reports")
      .select("*")
      .eq("id", reportId)
      .eq("user_id", user.id)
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

  if (
    !report.activities.trim() &&
    !report.learnings.trim() &&
    !report.observations.trim()
  ) {
    return NextResponse.json(
      {
        error:
          "Enter at least a short description of your daily activities before generating a narrative.",
      },
      { status: 400 }
    );
  }

  const reportImages = images ?? [];
  let observations: ImageObservation[] = reportImages
    .filter((img) => Boolean(img.ai_observation))
    .map((img) => ({
      imageId: img.id,
      summary: img.ai_observation ?? "",
      detectedActivities: [],
      detectedTools: [],
      verifiedByStudent: img.ai_observation_verified,
    }));

  try {
    if (analyzePhotos && reportImages.length > 0) {
      const visionProvider = getVisionProvider();

      // Download image bytes server-side from private storage rather than exposing URLs
      const downloadedInputs = await Promise.all(
        reportImages.map(async (img) => {
          const { data: blob } = await supabase.storage
            .from(PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES)
            .download(img.storage_path);
          if (!blob) return null;
          return {
            imageId: img.id,
            bytes: new Uint8Array(await blob.arrayBuffer()),
            mimeType: img.mime_type,
            studentCaption: img.caption,
          };
        })
      );

      const validInputs = downloadedInputs.filter(
        (x): x is NonNullable<typeof x> => x !== null
      );

      if (validInputs.length > 0) {
        const visionResult = await visionProvider.analyzeImages({
          reportId: report.id,
          images: validInputs,
        });
        observations = visionResult.observations;

        await Promise.all(
          visionResult.observations.map((obs) =>
            supabase
              .from("report_images")
              .update({
                ai_observation: obs.summary,
                ai_observation_verified: false,
              })
              .eq("id", obs.imageId)
              .eq("report_id", report.id)
              .eq("user_id", user.id)
          )
        );
      }
    }

    // Load uploaded DOCX template structure (non-PII headings & table column headers only)
    // so the generated output directly references the student's uploaded template layout.
    let docxTemplateContext: DocxTemplatePromptContext | null = null;
    if (report.template_id) {
      const { data: linkedTemplate } = await supabase
        .from("report_templates")
        .select("name, source_docx_name, docx_structure, field_mapping")
        .eq("id", report.template_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (linkedTemplate) {
        const structure = linkedTemplate.docx_structure;
        const mapping = linkedTemplate.field_mapping;
        const logCfg = mapping?.daily_log_table;
        const logTable =
          logCfg && structure
            ? structure.tables.find((t) => t.index === logCfg.tableIndex)
            : null;
        const headerRow = logTable?.headerRow ?? [];

        const sectionHeadings = (structure?.paragraphs ?? [])
          .filter(
            (p) =>
              p.text.trim().length > 0 &&
              p.text.trim().length <= 80 &&
              !p.text.includes(":")
          )
          .map((p) => p.text.trim())
          .slice(0, 8);

        docxTemplateContext = {
          templateName: linkedTemplate.name,
          sourceFileName: linkedTemplate.source_docx_name,
          dailyLogColumns: logCfg
            ? {
                timeHeader:
                  logCfg.timeCol != null
                    ? headerRow[logCfg.timeCol] ?? "Time"
                    : null,
                activityHeader: headerRow[logCfg.activityCol] ?? "Activity",
                toolsHeader:
                  logCfg.toolsCol != null
                    ? headerRow[logCfg.toolsCol] ?? "Tools/Software Used"
                    : null,
                narrativeHeader:
                  logCfg.narrativeCol != null
                    ? headerRow[logCfg.narrativeCol] ??
                      "Narrative / Description of Work Done"
                    : null,
              }
            : null,
          hasDailyInsightsSection: Boolean(mapping?.daily_insights),
          hasPhotoSection: Boolean(mapping?.photo_area),
          sectionHeadings,
        };
      }
    }

    const narrativeProvider = getNarrativeProvider();
    const result = await narrativeProvider.generateNarrative({
      report,
      studentProfile: null,
      template: report.template_snapshot,
      docxTemplateContext,
      images: reportImages.map((img) => ({
        id: img.id,
        file_name: img.file_name,
        caption: img.caption,
      })),
      verifiedObservations: observations,
      perspective: "first-person",
      register: "formal-academic",
    });

    const { data: updated, error: updateError } = await supabase
      .from("daily_reports")
      .update({
        status: "generated",
        generated_narrative: result.structured.narrative,
        generated_structured: result.structured,
        approved_at: null,
      })
      .eq("id", report.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "Generated narrative could not be saved to the database." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      report: updated,
      structured: result.structured,
      provider: result.provider,
      model: result.model,
    });
  } catch (err) {
    if (err instanceof AIProviderError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          provider: err.provider,
        },
        { status: err.httpStatus }
      );
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate narrative.",
      },
      { status: 502 }
    );
  }
}

import type {
  ImageObservation,
  NarrativeGenerationRequest,
  NarrativeGenerationResult,
  NarrativeProvider,
  VisionAnalysisRequest,
  VisionAnalysisResult,
  VisionProvider,
} from "@/lib/ai/types";
import {
  generatedNarrativeOutputSchema,
  visionObservationOutputSchema,
} from "./schemas.ts";

export interface DeepSeekConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  fetchImpl?: typeof fetch;
}

export const NARRATIVE_SYSTEM_PROMPT = `You are an academic OJT (On-the-Job Training) Daily Narrative Report assistant.
Follow EVERY rule strictly:
1. Write in formal academic English.
2. Write strictly in first-person perspective ("I assisted...", "I observed...", "I learned...").
3. Preserve the student's actual meaning accurately.
4. Correct grammar and improve sentence structure without embellishing facts.
5. NEVER invent tasks, dates, times, equipment, software, people, or accomplishments not explicitly stated by the student.
6. NEVER assume that an object visible in a photograph was used by the student unless the student explicitly confirmed it.
7. Flag missing information in "missing_information_flags" rather than guessing or fabricating values.
8. Clearly separate unconfirmed visual observations ("image_observations" with confirmed_by_student: false) from confirmed activities ("activities").
9. Format each output field to fit an OJT Daily Narrative Report template cleanly:
   - "activities": concise, crisp task titles/items for the template's Activity column.
   - "narrative" (for the "Narrative / Description of Work Done" column): be direct, concrete, and task-focused (2–3 clear first-person sentences describing the exact work performed and any tasks or issues handled). Do NOT repeat the report date or shift time at the start (those are already in separate template fields) and do NOT pad with general reflections that belong in "daily_insights".
   - "daily_insights" (for the "Daily Insights and Learning" section): write a natural, genuine first-person reflective paragraph of 5–6 sentences (100–200 words; minimum 100 words) that sounds like a real college OJT student writing in clear, simple, everyday English—polite and well-written, NOT overly deep, stiff, or AI-sounding. Avoid robotic or fancy words like "navigated", "fostered", "pivotal", "paramount", "underscored", "delved", "endeavors", "trajectory", "honed", "bolstered", "multifaceted", "testament", "facilitated", "instrumental", or stiff transitions like "Furthermore" / "Moreover". Ground every sentence strictly in the student's stated activities, problems encountered, learnings, and observations—sharing honestly what the day was like, what felt challenging at first, what practical lesson they picked up, and how it helps them feel more ready for their next OJT days—without inventing any unstated facts, tools, people, or tasks.
   - "suggested_photo_captions": for EVERY photo in "uploaded_photos", write 1 short, concise first-person experience sentence (8–16 words, max 100 characters) describing the student's actual OJT work/experience from their confirmed activities (e.g., "I handled front desk inquiries and processed tasks in the company system."). Do NOT describe clothing/appearance in third person and do NOT invent unstated tasks.
10. Return ONLY a valid JSON object matching this exact schema:
{
  "activities": string[],
  "time": string | null,
  "tools_software": string[],
  "narrative": string,
  "daily_insights": string,
  "suggested_photo_captions": [{ "image_id": string, "caption": string }],
  "image_observations": [{ "image_id": string, "observation": string, "confirmed_by_student": false }],
  "missing_information_flags": string[]
}`;

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

async function callDeepSeekChat(
  config: DeepSeekConfig,
  messages: Array<{ role: "system" | "user"; content: unknown }>
): Promise<string> {
  const fetchFn = config.fetchImpl ?? fetch;
  const endpoint = `${config.baseUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const response = await fetchFn(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `DeepSeek API returned HTTP ${response.status}: ${errText.slice(0, 200)}`
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("DeepSeek API returned an empty completion.");
  }
  return content;
}

export class DeepSeekNarrativeProvider implements NarrativeProvider {
  readonly name = "deepseek";
  private readonly config: DeepSeekConfig;

  constructor(config: DeepSeekConfig) {
    this.config = config;
  }

  async generateNarrative(
    request: NarrativeGenerationRequest
  ): Promise<NarrativeGenerationResult> {
    const userPayload = {
      report_date: request.report.report_date,
      work_time: request.report.work_time || null,
      student_informal_activities: request.report.activities,
      student_tools_and_software: request.report.tools_used || null,
      student_problems_encountered: request.report.problems_encountered || null,
      student_learnings: request.report.learnings || null,
      student_observations: request.report.observations || null,
      template_sections: request.template?.sections.map((s) => ({
        heading: s.heading,
        description: s.description,
        bodyStyle: s.formatting.bodyStyle,
      })) ?? [],
      ...(request.docxTemplateContext
        ? { uploaded_docx_template: request.docxTemplateContext }
        : {}),
      uploaded_photos: request.images.map((img) => ({
        image_id: img.id,
        file_name: img.file_name,
        student_caption: img.caption || null,
      })),
      unconfirmed_visual_observations: request.verifiedObservations.map((o) => ({
        image_id: o.imageId,
        summary: o.studentEditedSummary ?? o.summary,
        verified_by_student: o.verifiedByStudent,
      })),
    };

    const raw = await callDeepSeekChat(this.config, [
      { role: "system", content: NARRATIVE_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Convert the following student OJT notes into structured formal academic JSON without inventing any facts:\n${JSON.stringify(userPayload, null, 2)}`,
      },
    ]);

    const parsedJson = extractJsonObject(raw);
    const validated = generatedNarrativeOutputSchema.parse(parsedJson);

    // Enforce server-side that observations start unconfirmed unless already verified
    const verifiedIds = new Set(
      request.verifiedObservations
        .filter((o) => o.verifiedByStudent)
        .map((o) => o.imageId)
    );

    const safeStructured = {
      ...validated,
      image_observations: validated.image_observations.map((obs) => ({
        ...obs,
        confirmed_by_student: verifiedIds.has(obs.image_id),
      })),
    };

    return {
      provider: this.name,
      model: this.config.model,
      structured: safeStructured,
      generatedAt: new Date().toISOString(),
    };
  }
}

export class DeepSeekVisionProvider implements VisionProvider {
  readonly name = "deepseek";
  private readonly config: DeepSeekConfig;

  constructor(config: DeepSeekConfig) {
    this.config = config;
  }

  async analyzeImages(
    request: VisionAnalysisRequest
  ): Promise<VisionAnalysisResult> {
    if (request.images.length === 0) {
      return {
        provider: this.name,
        observations: [],
        analyzedAt: new Date().toISOString(),
      };
    }

    const contentParts: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `Describe ONLY what is directly visible in each OJT activity photograph. Do NOT assume the student used any object unless stated in the caption. Return JSON: { "observations": [{ "image_id": string, "summary": string, "detected_activities": string[], "detected_tools": string[] }] }. Image metadata: ${JSON.stringify(
          request.images.map((i) => ({
            image_id: i.imageId,
            student_caption: i.studentCaption || null,
          }))
        )}`,
      },
    ];

    for (const img of request.images) {
      const url =
        img.signedUrl ??
        (img.bytes
          ? `data:${img.mimeType};base64,${Buffer.from(img.bytes).toString("base64")}`
          : null);
      if (!url) continue;
      contentParts.push({
        type: "image_url",
        image_url: { url },
      });
    }

    const raw = await callDeepSeekChat(this.config, [
      {
        role: "system",
        content:
          "You are an objective visual observer for OJT activity photos. Report only visible facts. Never claim the student performed an action not visibly confirmed. Return valid JSON only.",
      },
      { role: "user", content: contentParts },
    ]);

    const parsedJson = extractJsonObject(raw);
    const validated = visionObservationOutputSchema.parse(parsedJson);

    const observations: ImageObservation[] = validated.observations.map((o) => ({
      imageId: o.image_id,
      summary: o.summary,
      detectedActivities: o.detected_activities,
      detectedTools: o.detected_tools,
      verifiedByStudent: false,
    }));

    return {
      provider: this.name,
      observations,
      analyzedAt: new Date().toISOString(),
    };
  }
}

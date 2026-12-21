import type {
  ImageObservation,
  NarrativeGenerationRequest,
  NarrativeGenerationResult,
  NarrativeProvider,
  VisionAnalysisRequest,
  VisionAnalysisResult,
  VisionProvider,
} from "./types.ts";
import {
  generatedNarrativeOutputSchema,
  visionObservationOutputSchema,
} from "./schemas.ts";
import { AIProviderError } from "./errors.ts";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com";

/**
 * Models verified as free-tier eligible on the Google AI Studio / Gemini Developer API
 * with multimodal (text + image) input support.
 * Requests for unlisted/paid-only models are rejected unless ALLOW_PAID_GEMINI_MODELS=true.
 */
export const GEMINI_FREE_TIER_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
] as const;

export interface GeminiConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  allowPaidModels?: boolean;
  fetchImpl?: typeof fetch;
}

export const GEMINI_NARRATIVE_SYSTEM_PROMPT = `You are an academic OJT (On-the-Job Training) Daily Narrative Report assistant.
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

export function assertAllowedGeminiModel(
  model: string,
  allowPaidModels = false
): void {
  if (allowPaidModels) return;
  const isFreeTier = (GEMINI_FREE_TIER_MODELS as readonly string[]).includes(
    model
  );
  if (!isFreeTier) {
    throw new AIProviderError({
      code: "DISALLOWED_MODEL",
      httpStatus: 400,
      provider: "gemini",
      message: `Gemini model "${model}" is not in the verified free-tier allow-list (${GEMINI_FREE_TIER_MODELS.join(", ")}). Use "${DEFAULT_GEMINI_MODEL}" or set ALLOW_PAID_GEMINI_MODELS=true explicitly.`,
    });
  }
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    throw new AIProviderError({
      code: "INVALID_RESPONSE",
      httpStatus: 502,
      provider: "gemini",
      message: "Gemini returned malformed JSON. Please try generating again.",
    });
  }
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    status?: string;
    message?: string;
  };
}

async function callGeminiGenerateContent(
  config: GeminiConfig,
  systemInstruction: string,
  parts: Array<Record<string, unknown>>
): Promise<string> {
  assertAllowedGeminiModel(config.model, config.allowPaidModels);

  const fetchFn = config.fetchImpl ?? fetch;
  const baseUrl = (config.baseUrl ?? DEFAULT_GEMINI_BASE_URL).replace(
    /\/$/,
    ""
  );
  const endpoint = `${baseUrl}/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;

  let response: Response;
  try {
    response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Keep API key in header rather than URL query string
        "x-goog-api-key": config.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });
  } catch {
    throw new AIProviderError({
      code: "PROVIDER_ERROR",
      httpStatus: 502,
      provider: "gemini",
      message: "Network error while contacting Google Gemini API.",
    });
  }

  if (!response.ok) {
    let apiMessage = "";
    let apiStatus = "";
    try {
      const errBody = (await response.json()) as GeminiGenerateContentResponse;
      apiMessage = errBody.error?.message ?? "";
      apiStatus = errBody.error?.status ?? "";
    } catch {
      apiMessage = await response.text().catch(() => "");
    }

    if (
      response.status === 429 ||
      apiStatus === "RESOURCE_EXHAUSTED" ||
      /quota|rate limit/i.test(apiMessage)
    ) {
      throw new AIProviderError({
        code: "QUOTA_EXCEEDED",
        httpStatus: 429,
        provider: "gemini",
        message:
          "Gemini free-tier rate limit or daily quota reached. Wait a moment and try again, or review your quota in Google AI Studio.",
      });
    }

    if (
      response.status === 401 ||
      response.status === 403 ||
      /api key not valid|invalid api key|permission denied/i.test(apiMessage)
    ) {
      throw new AIProviderError({
        code: "INVALID_API_KEY",
        httpStatus: 503,
        provider: "gemini",
        message:
          "The configured GEMINI_API_KEY is invalid or lacks access to this model. Verify your key in Google AI Studio.",
      });
    }

    throw new AIProviderError({
      code: "PROVIDER_ERROR",
      httpStatus: 502,
      provider: "gemini",
      message: `Google Gemini API returned HTTP ${response.status}${apiMessage ? `: ${apiMessage.slice(0, 180)}` : ""}.`,
    });
  }

  const data = (await response.json()) as GeminiGenerateContentResponse;
  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new AIProviderError({
      code: "INVALID_RESPONSE",
      httpStatus: 502,
      provider: "gemini",
      message: "Google Gemini returned an empty response.",
    });
  }

  return text;
}

export class GeminiNarrativeProvider implements NarrativeProvider {
  readonly name = "gemini";
  private readonly config: GeminiConfig;

  constructor(config: GeminiConfig) {
    this.config = config;
  }

  async generateNarrative(
    request: NarrativeGenerationRequest
  ): Promise<NarrativeGenerationResult> {
    // Privacy safeguard: intentionally omit student name, student number, school,
    // email, supervisor name, and company address from prompts sent to Gemini.
    const sanitizedPayload = {
      report_date: request.report.report_date,
      work_time: request.report.work_time || null,
      student_informal_activities: request.report.activities,
      student_tools_and_software: request.report.tools_used || null,
      student_problems_encountered: request.report.problems_encountered || null,
      student_learnings: request.report.learnings || null,
      student_observations: request.report.observations || null,
      template_sections:
        request.template?.sections.map((s) => ({
          heading: s.heading,
          description: s.description,
          bodyStyle: s.formatting.bodyStyle,
        })) ?? [],
      ...(request.docxTemplateContext
        ? { uploaded_docx_template: request.docxTemplateContext }
        : {}),
      uploaded_photos: request.images.map((img) => ({
        image_id: img.id,
        student_caption: img.caption || null,
      })),
      unconfirmed_visual_observations: request.verifiedObservations.map((o) => ({
        image_id: o.imageId,
        summary: o.studentEditedSummary ?? o.summary,
        verified_by_student: o.verifiedByStudent,
      })),
    };

    const raw = await callGeminiGenerateContent(
      this.config,
      GEMINI_NARRATIVE_SYSTEM_PROMPT,
      [
        {
          text: `Convert the following student OJT notes into structured formal academic JSON without inventing any facts:\n${JSON.stringify(sanitizedPayload, null, 2)}`,
        },
      ]
    );

    const parsedJson = extractJsonObject(raw);
    const parsedResult = generatedNarrativeOutputSchema.safeParse(parsedJson);
    if (!parsedResult.success) {
      throw new AIProviderError({
        code: "INVALID_RESPONSE",
        httpStatus: 502,
        provider: "gemini",
        message: "Gemini response did not match the required structured report schema.",
      });
    }

    const verifiedIds = new Set(
      request.verifiedObservations
        .filter((o) => o.verifiedByStudent)
        .map((o) => o.imageId)
    );

    return {
      provider: this.name,
      model: this.config.model,
      structured: {
        ...parsedResult.data,
        image_observations: parsedResult.data.image_observations.map((obs) => ({
          ...obs,
          confirmed_by_student: verifiedIds.has(obs.image_id),
        })),
      },
      generatedAt: new Date().toISOString(),
    };
  }
}

export class GeminiVisionProvider implements VisionProvider {
  readonly name = "gemini";
  private readonly config: GeminiConfig;

  constructor(config: GeminiConfig) {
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

    const parts: Array<Record<string, unknown>> = [
      {
        text: `Describe ONLY what is directly visible in each OJT activity photograph. Do NOT assume the student used any object unless stated in the caption. Return ONLY valid JSON matching: { "observations": [{ "image_id": string, "summary": string, "detected_activities": string[], "detected_tools": string[] }] }. Image metadata (in order): ${JSON.stringify(
          request.images.map((i) => ({
            image_id: i.imageId,
            student_caption: i.studentCaption || null,
          }))
        )}`,
      },
    ];

    for (const img of request.images) {
      let imageBytes = img.bytes;
      if (!imageBytes && img.signedUrl) {
        const fetchFn = this.config.fetchImpl ?? fetch;
        const imgResp = await fetchFn(img.signedUrl);
        if (!imgResp.ok) {
          throw new AIProviderError({
            code: "PROVIDER_ERROR",
            httpStatus: 502,
            provider: "gemini",
            message: "Unable to read uploaded image for visual analysis.",
          });
        }
        imageBytes = new Uint8Array(await imgResp.arrayBuffer());
      }

      if (!imageBytes) {
        continue;
      }

      parts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: Buffer.from(imageBytes).toString("base64"),
        },
      });
    }

    const raw = await callGeminiGenerateContent(
      this.config,
      "You are an objective visual observer for OJT activity photos. Report only visible facts. Never claim the student performed an action not visibly confirmed. Return valid JSON only.",
      parts
    );

    const parsedJson = extractJsonObject(raw);
    const parsedResult = visionObservationOutputSchema.safeParse(parsedJson);
    if (!parsedResult.success) {
      throw new AIProviderError({
        code: "INVALID_RESPONSE",
        httpStatus: 502,
        provider: "gemini",
        message: "Gemini vision response did not match the required observation schema.",
      });
    }

    const observations: ImageObservation[] = parsedResult.data.observations.map(
      (o) => ({
        imageId: o.image_id,
        summary: o.summary,
        detectedActivities: o.detected_activities,
        detectedTools: o.detected_tools,
        verifiedByStudent: false,
      })
    );

    return {
      provider: this.name,
      observations,
      analyzedAt: new Date().toISOString(),
    };
  }
}

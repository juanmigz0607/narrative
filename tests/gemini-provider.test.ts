import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_GEMINI_MODEL,
  GeminiNarrativeProvider,
  GeminiVisionProvider,
  assertAllowedGeminiModel,
} from "../lib/ai/gemini.ts";
import { AIProviderError, AIProviderNotConfiguredError } from "../lib/ai/errors.ts";
import {
  getActiveAIProviderName,
  getNarrativeProvider,
  getVisionProvider,
} from "../lib/ai/registry.ts";

const SAMPLE_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe("Google Gemini NarrativeProvider (text generation)", () => {
  it("uses gemini-3.5-flash-lite with x-goog-api-key header, omits PII, and returns Zod-validated JSON", async () => {
    let capturedUrl = "";
    let capturedApiKeyHeader = "";
    let capturedBodyText = "";

    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      const headers = new Headers(init?.headers);
      capturedApiKeyHeader = headers.get("x-goog-api-key") ?? "";
      capturedBodyText = String(init?.body ?? "");

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      activities: ["Assisted in documenting server rack labels"],
                      time: "8:00 AM - 5:00 PM",
                      tools_software: ["Excel"],
                      narrative:
                        "I assisted in documenting server rack labels using Excel during my shift.",
                      daily_insights:
                        "I learned how consistent asset labeling speeds up troubleshooting.",
                      suggested_photo_captions: [
                        { image_id: "img-1", caption: "Server rack labeling sheet." },
                      ],
                      image_observations: [
                        {
                          image_id: "img-1",
                          observation: "A printed rack diagram is visible on a desk.",
                          confirmed_by_student: true, // Must be forced false server-side
                        },
                      ],
                      missing_information_flags: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const provider = new GeminiNarrativeProvider({
      apiKey: "gm-secret-key",
      model: DEFAULT_GEMINI_MODEL,
      fetchImpl: mockFetch,
    });

    const result = await provider.generateNarrative({
      report: {
        id: "rep-1",
        report_date: "2026-12-21",
        activities: "helped label server racks in excel",
        work_time: "8:00 AM - 5:00 PM",
        tools_used: "Excel",
        problems_encountered: "",
        learnings: "labeling helps troubleshooting",
        observations: "",
      },
      // Pass PII to verify the provider strips it before calling Gemini
      studentProfile: {
        full_name: "SENSITIVE_STUDENT_NAME",
        school: "SENSITIVE_UNIVERSITY",
        course: "BSIT",
        year_level: "4th",
        section: "4-A",
        company_name: "SENSITIVE_CORP",
        company_address: "SENSITIVE_ADDRESS",
        department: "IT",
        supervisor_name: "SENSITIVE_SUPERVISOR",
      },
      template: null,
      images: [{ id: "img-1", file_name: "rack.png", caption: "" }],
      verifiedObservations: [],
      perspective: "first-person",
      register: "formal-academic",
    });

    assert.match(capturedUrl, /\/v1beta\/models\/gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(capturedUrl.includes("gm-secret-key"), false);
    assert.equal(capturedApiKeyHeader, "gm-secret-key");
    // Privacy check: PII never sent to Gemini
    assert.equal(capturedBodyText.includes("SENSITIVE_STUDENT_NAME"), false);
    assert.equal(capturedBodyText.includes("SENSITIVE_UNIVERSITY"), false);
    assert.equal(capturedBodyText.includes("SENSITIVE_SUPERVISOR"), false);
    assert.equal(capturedBodyText.includes("SENSITIVE_ADDRESS"), false);

    assert.equal(result.provider, "gemini");
    assert.equal(result.model, "gemini-3.5-flash-lite");
    assert.equal(result.structured.image_observations[0].confirmed_by_student, false);
  });
});

describe("Google Gemini VisionProvider (image analysis)", () => {
  it("sends base64 inlineData and returns unverified visual observations", async () => {
    let capturedParts: Array<Record<string, unknown>> = [];

    const mockFetch: typeof fetch = async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      capturedParts = body.contents[0].parts;

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      observations: [
                        {
                          image_id: "img-1",
                          summary: "A workstation desk with two monitors is visible.",
                          detected_activities: [],
                          detected_tools: ["Monitor"],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const vision = new GeminiVisionProvider({
      apiKey: "gm-secret-key",
      model: DEFAULT_GEMINI_MODEL,
      fetchImpl: mockFetch,
    });

    const out = await vision.analyzeImages({
      reportId: "rep-1",
      images: [
        {
          imageId: "img-1",
          bytes: SAMPLE_PNG,
          mimeType: "image/png",
          studentCaption: "Morning workstation",
        },
      ],
    });

    assert.equal(capturedParts.length, 2);
    assert.deepEqual(capturedParts[1], {
      inlineData: {
        mimeType: "image/png",
        data: Buffer.from(SAMPLE_PNG).toString("base64"),
      },
    });
    assert.equal(out.observations.length, 1);
    assert.equal(out.observations[0].verifiedByStudent, false);
  });
});

describe("Gemini free-tier guard, error handling, and provider configurability", () => {
  it("blocks paid-only Gemini models unless explicitly allowed", () => {
    assert.throws(
      () => assertAllowedGeminiModel("gemini-2.5-pro", false),
      (err: unknown) =>
        err instanceof AIProviderError &&
        err.code === "DISALLOWED_MODEL" &&
        err.httpStatus === 400
    );
    assert.doesNotThrow(() =>
      assertAllowedGeminiModel("gemini-3.5-flash-lite", false)
    );
  });

  it("handles 429 quota exceeded and 401/403 invalid API keys gracefully", async () => {
    const quotaProvider = new GeminiNarrativeProvider({
      apiKey: "k",
      model: DEFAULT_GEMINI_MODEL,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 429,
              status: "RESOURCE_EXHAUSTED",
              message: "Quota exceeded for quota metric.",
            },
          }),
          { status: 429 }
        ),
    });

    await assert.rejects(
      () =>
        quotaProvider.generateNarrative({
          report: {
            id: "r1",
            report_date: "2026-12-21",
            activities: "worked on docs",
            work_time: "",
            tools_used: "",
            problems_encountered: "",
            learnings: "",
            observations: "",
          },
          studentProfile: null,
          template: null,
          images: [],
          verifiedObservations: [],
          perspective: "first-person",
          register: "formal-academic",
        }),
      (err: unknown) =>
        err instanceof AIProviderError &&
        err.code === "QUOTA_EXCEEDED" &&
        err.httpStatus === 429
    );

    const badKeyProvider = new GeminiNarrativeProvider({
      apiKey: "bad",
      model: DEFAULT_GEMINI_MODEL,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            error: { code: 400, message: "API key not valid. Please pass a valid API key." },
          }),
          { status: 400 }
        ),
    });

    await assert.rejects(
      () =>
        badKeyProvider.generateNarrative({
          report: {
            id: "r1",
            report_date: "2026-12-21",
            activities: "worked on docs",
            work_time: "",
            tools_used: "",
            problems_encountered: "",
            learnings: "",
            observations: "",
          },
          studentProfile: null,
          template: null,
          images: [],
          verifiedObservations: [],
          perspective: "first-person",
          register: "formal-academic",
        }),
      (err: unknown) =>
        err instanceof AIProviderError &&
        err.code === "INVALID_API_KEY" &&
        err.httpStatus === 503
    );
  });

  it("defaults AI_PROVIDER to gemini and requires GEMINI_API_KEY", () => {
    const prevProvider = process.env.AI_PROVIDER;
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.AI_PROVIDER;
    delete process.env.GEMINI_API_KEY;
    try {
      assert.equal(getActiveAIProviderName(), "gemini");
      assert.throws(
        () => getNarrativeProvider(),
        (err: unknown) =>
          err instanceof AIProviderNotConfiguredError &&
          /GEMINI_API_KEY/.test(err.message)
      );
      assert.throws(
        () => getVisionProvider(),
        (err: unknown) =>
          err instanceof AIProviderNotConfiguredError &&
          /GEMINI_API_KEY/.test(err.message)
      );
    } finally {
      if (prevProvider !== undefined) process.env.AI_PROVIDER = prevProvider;
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});

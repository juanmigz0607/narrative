import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createDailyReportSchema,
  isAllowedImageMimeType,
  reorderImagesSchema,
  updateDailyReportSchema,
  updateImageCaptionSchema,
  verifyImageMagicBytes,
} from "../lib/validations/report.ts";
import {
  createTemplateSchema,
  updateTemplateSchema,
} from "../lib/validations/template.ts";
import { buildReportStoragePath } from "../lib/supabase/storage.ts";
import {
  DEFAULT_TEMPLATE_NAME,
  DEFAULT_TEMPLATE_SECTIONS,
} from "../lib/templates/defaults.ts";
import {
  AIProviderNotConfiguredError,
  areAllObservationsVerified,
  getNarrativeProvider,
  getVisionProvider,
} from "../lib/ai/registry.ts";

describe("Image upload validation", () => {
  it("accepts JPEG, PNG, and WebP MIME types and rejects others", () => {
    assert.equal(isAllowedImageMimeType("image/jpeg"), true);
    assert.equal(isAllowedImageMimeType("image/png"), true);
    assert.equal(isAllowedImageMimeType("image/webp"), true);
    assert.equal(isAllowedImageMimeType("image/gif"), false);
    assert.equal(isAllowedImageMimeType("application/pdf"), false);
  });

  it("verifies JPEG, PNG, and WebP magic bytes and rejects spoofed payloads", () => {
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const jpegBytes = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const webpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const spoofed = new TextEncoder().encode("not really a png file at all");

    assert.equal(verifyImageMagicBytes(pngBytes, "image/png"), true);
    assert.equal(verifyImageMagicBytes(jpegBytes, "image/jpeg"), true);
    assert.equal(verifyImageMagicBytes(webpBytes, "image/webp"), true);
    assert.equal(verifyImageMagicBytes(spoofed, "image/png"), false);
    assert.equal(verifyImageMagicBytes(pngBytes, "image/jpeg"), false);
  });

  it("validates private storage paths and blocks traversal", () => {
    const uid = "11111111-1111-4111-8111-111111111111";
    const rid = "22222222-2222-4222-8222-222222222222";
    assert.equal(
      buildReportStoragePath(uid, rid, "photo_1.png"),
      `${uid}/${rid}/photo_1.png`
    );
    assert.throws(() => buildReportStoragePath(uid, rid, "../secret.png"));
    assert.throws(() => buildReportStoragePath("not-a-uuid", rid, "a.png"));
  });

  it("validates captions and reorder payloads", () => {
    assert.equal(
      updateImageCaptionSchema.safeParse({ caption: "Testing router setup" })
        .success,
      true
    );
    assert.equal(
      updateImageCaptionSchema.safeParse({ caption: "x".repeat(501) }).success,
      false
    );
    assert.equal(
      reorderImagesSchema.safeParse({
        orderedIds: ["11111111-1111-4111-8111-111111111111"],
      }).success,
      true
    );
    assert.equal(
      reorderImagesSchema.safeParse({ orderedIds: [] }).success,
      false
    );
  });
});

describe("Daily report & template validation", () => {
  it("provides the default Standard OJT Daily Narrative template with 5 sections", () => {
    assert.equal(DEFAULT_TEMPLATE_NAME, "Standard OJT Daily Narrative");
    assert.equal(DEFAULT_TEMPLATE_SECTIONS.length, 5);
    assert.deepEqual(
      DEFAULT_TEMPLATE_SECTIONS.map((s) => s.heading),
      [
        "Introduction",
        "Activities Performed",
        "Tools and Equipment Used",
        "Experiences and Learnings",
        "Conclusion",
      ]
    );
  });

  it("validates natural-language daily report creation and updates", () => {
    const valid = createDailyReportSchema.safeParse({
      report_date: "2026-12-21",
      activities: "Helped set up the office LAN cables and tested printer.",
      tools_used: "RJ45 crimper, LAN tester, Windows 11",
      problems_encountered: "One cable had a loose pin; re-crimped it.",
      learnings: "Learned T568B color coding.",
      observations: "Team documents every ticket in Jira.",
      template_id: "33333333-3333-4333-8333-333333333333",
    });
    assert.equal(valid.success, true);

    const badDate = createDailyReportSchema.safeParse({
      report_date: "12/21/2026",
    });
    assert.equal(badDate.success, false);

    const partialUpdate = updateDailyReportSchema.safeParse({
      tools_used: "VS Code, PostgreSQL",
    });
    assert.equal(partialUpdate.success, true);
  });

  it("validates custom template creation and rejects empty sections", () => {
    const valid = createTemplateSchema.safeParse({
      name: "Engineering Log",
      description: "Daily engineering shift template",
      sections: DEFAULT_TEMPLATE_SECTIONS,
    });
    assert.equal(valid.success, true);

    const noSections = createTemplateSchema.safeParse({
      name: "Broken Template",
      sections: [],
    });
    assert.equal(noSections.success, false);

    const validPatch = updateTemplateSchema.safeParse({
      name: "Renamed Template",
    });
    assert.equal(validPatch.success, true);
  });
});

describe("Future AI integration architecture", () => {
  it("keeps AI providers disabled during foundation phase", () => {
    assert.throws(() => getVisionProvider(), AIProviderNotConfiguredError);
    assert.throws(() => getNarrativeProvider(), AIProviderNotConfiguredError);
  });

  it("requires student verification of all image observations", () => {
    assert.equal(
      areAllObservationsVerified([
        {
          imageId: "img-1",
          summary: "Student configuring network switch",
          detectedActivities: ["Cable patching"],
          detectedTools: ["Network switch"],
          verifiedByStudent: true,
        },
      ]),
      true
    );
    assert.equal(
      areAllObservationsVerified([
        {
          imageId: "img-1",
          summary: "Unverified AI summary",
          detectedActivities: [],
          detectedTools: [],
          verifiedByStudent: false,
        },
      ]),
      false
    );
  });
});

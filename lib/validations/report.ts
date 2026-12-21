import { z } from "zod";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MiB
export const MAX_IMAGES_PER_REPORT = 20;

const optionalTemplateId = z
  .union([z.string().trim().regex(UUID_REGEX, "Invalid template ID."), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "" || v === undefined ? null : v));

export const createDailyReportSchema = z.object({
  report_date: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Report date must be in YYYY-MM-DD format."),
  activities: z
    .string()
    .trim()
    .max(10000, "Activities must be 10,000 characters or fewer.")
    .default(""),
  work_time: z
    .string()
    .trim()
    .max(120, "Time must be 120 characters or fewer.")
    .default(""),
  tools_used: z
    .string()
    .trim()
    .max(5000, "Tools and equipment must be 5,000 characters or fewer.")
    .default(""),
  problems_encountered: z
    .string()
    .trim()
    .max(5000, "Problems encountered must be 5,000 characters or fewer.")
    .default(""),
  learnings: z
    .string()
    .trim()
    .max(5000, "Skills and knowledge learned must be 5,000 characters or fewer.")
    .default(""),
  observations: z
    .string()
    .trim()
    .max(5000, "Additional observations must be 5,000 characters or fewer.")
    .default(""),
  template_id: optionalTemplateId,
});

export const updateDailyReportSchema = z.object({
  report_date: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Report date must be in YYYY-MM-DD format.")
    .optional(),
  activities: z
    .string()
    .max(10000, "Activities must be 10,000 characters or fewer.")
    .optional(),
  work_time: z
    .string()
    .max(120, "Time must be 120 characters or fewer.")
    .optional(),
  tools_used: z
    .string()
    .max(5000, "Tools and equipment must be 5,000 characters or fewer.")
    .optional(),
  problems_encountered: z
    .string()
    .max(5000, "Problems encountered must be 5,000 characters or fewer.")
    .optional(),
  learnings: z
    .string()
    .max(5000, "Skills and knowledge learned must be 5,000 characters or fewer.")
    .optional(),
  observations: z
    .string()
    .max(5000, "Additional observations must be 5,000 characters or fewer.")
    .optional(),
  template_id: z
    .union([z.string().trim().regex(UUID_REGEX, "Invalid template ID."), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" ? null : v)),
});

export const updateImageCaptionSchema = z.object({
  caption: z
    .string()
    .trim()
    .max(500, "Caption must be 500 characters or fewer."),
});

export const reorderImagesSchema = z.object({
  orderedIds: z
    .array(z.string().regex(UUID_REGEX, "Invalid image ID."))
    .min(1, "Provide at least one image ID."),
});

export function isAllowedImageMimeType(
  mimeType: string
): mimeType is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
}

/**
 * Inspects file magic bytes to verify the binary matches the declared image MIME type.
 */
export function verifyImageMagicBytes(
  bytes: Uint8Array,
  declaredMime: AllowedImageMimeType
): boolean {
  if (bytes.length < 12) return false;

  if (declaredMime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (declaredMime === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (declaredMime === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }

  return false;
}

export function extensionForMimeType(mime: AllowedImageMimeType): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}

export type CreateDailyReportInput = z.infer<typeof createDailyReportSchema>;
export type UpdateDailyReportInput = z.infer<typeof updateDailyReportSchema>;

import { z } from "zod";

export const templateSectionFormattingSchema = z.object({
  headingStyle: z.enum(["title", "section", "numbered"]).default("numbered"),
  bodyStyle: z.enum(["paragraph", "bullets"]).default("paragraph"),
  toneHint: z
    .string()
    .trim()
    .max(200, "Tone hint must be 200 characters or fewer.")
    .default(""),
  required: z.boolean().default(true),
});

export const templateSectionSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, "Section ID is required.")
    .max(64, "Section ID is too long."),
  heading: z
    .string()
    .trim()
    .min(1, "Section heading is required.")
    .max(120, "Section heading must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Section guidance must be 500 characters or fewer.")
    .default(""),
  formatting: templateSectionFormattingSchema.default({
    headingStyle: "numbered",
    bodyStyle: "paragraph",
    toneHint: "",
    required: true,
  }),
});

export const templateFormattingSchema = z.object({
  headingCase: z.enum(["title", "uppercase", "sentence"]).default("title"),
  numberingStyle: z.enum(["none", "numeric", "roman"]).default("numeric"),
  includeDateHeader: z.boolean().default(true),
  includeStudentHeader: z.boolean().default(true),
  includePhotoAppendix: z.boolean().default(true),
});

export const createTemplateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Template name is required.")
    .max(120, "Template name must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .default(""),
  sections: z
    .array(templateSectionSchema)
    .min(1, "Add at least one section to the template.")
    .max(20, "A template can have at most 20 sections."),
  formatting: templateFormattingSchema.default({
    headingCase: "title",
    numberingStyle: "numeric",
    includeDateHeader: true,
    includeStudentHeader: true,
    includePhotoAppendix: true,
  }),
  is_default: z.boolean().optional().default(false),
});

export const updateTemplateSchema = createTemplateSchema.partial();

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;

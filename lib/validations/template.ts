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

export const fieldTargetSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("paragraph"),
    paragraphIndex: z.number().int().min(0),
    prefixLabel: z.string().max(120).optional(),
  }),
  z.object({
    kind: z.literal("table_cell"),
    tableIndex: z.number().int().min(0),
    rowIndex: z.number().int().min(0),
    colIndex: z.number().int().min(0),
    prefixLabel: z.string().max(120).optional(),
  }),
  z.object({
    kind: z.literal("search_replace"),
    searchText: z.string().trim().min(1).max(200),
  }),
]);

export const dailyLogTableMappingSchema = z.object({
  tableIndex: z.number().int().min(0),
  startRowIndex: z.number().int().min(0),
  activityCol: z.number().int().min(0),
  timeCol: z.number().int().min(0).nullable().optional(),
  toolsCol: z.number().int().min(0).nullable().optional(),
  narrativeCol: z.number().int().min(0).nullable().optional(),
});

export const photoAreaMappingSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("table"),
    tableIndex: z.number().int().min(0),
    startRowIndex: z.number().int().min(0),
    photoCols: z.array(z.number().int().min(0)).min(1),
    captionRowOffset: z.number().int().min(0).max(5).optional(),
    maxWidthInches: z.number().min(0.5).max(7).optional(),
    maxHeightInches: z.number().min(0.5).max(8).optional(),
  }),
  z.object({
    kind: z.literal("paragraph_anchor"),
    paragraphIndex: z.number().int().min(0),
    captionMode: z.enum(["below_photo", "none"]).optional(),
    maxWidthInches: z.number().min(0.5).max(7).optional(),
    maxHeightInches: z.number().min(0.5).max(8).optional(),
  }),
]);

export const docxFieldMappingSchema = z.object({
  student_name: fieldTargetSchema.nullable().optional(),
  student_number: fieldTargetSchema.nullable().optional(),
  school: fieldTargetSchema.nullable().optional(),
  course_section: fieldTargetSchema.nullable().optional(),
  year_level: fieldTargetSchema.nullable().optional(),
  section: fieldTargetSchema.nullable().optional(),
  company_name: fieldTargetSchema.nullable().optional(),
  company_address: fieldTargetSchema.nullable().optional(),
  department: fieldTargetSchema.nullable().optional(),
  report_date: fieldTargetSchema.nullable().optional(),
  company_supervisor: fieldTargetSchema.nullable().optional(),
  daily_log_table: dailyLogTableMappingSchema.nullable().optional(),
  daily_insights: fieldTargetSchema.nullable().optional(),
  photo_area: photoAreaMappingSchema.nullable().optional(),
});

export const updateTemplateSchema = createTemplateSchema.partial().extend({
  field_mapping: docxFieldMappingSchema.nullable().optional(),
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;

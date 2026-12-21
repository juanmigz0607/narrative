import { z } from "zod";

export const suggestedPhotoCaptionSchema = z.object({
  image_id: z.string().min(1),
  caption: z.string().trim().max(500),
});

export const aiImageObservationSchema = z.object({
  image_id: z.string().min(1),
  observation: z.string().trim().max(1000),
  confirmed_by_student: z.boolean().default(false),
});

export const generatedNarrativeOutputSchema = z.object({
  activities: z.array(z.string().trim().min(1)).default([]),
  time: z.string().trim().nullable().default(null),
  tools_software: z.array(z.string().trim().min(1)).default([]),
  narrative: z.string().trim().min(1, "Generated narrative cannot be empty."),
  daily_insights: z.string().trim().default(""),
  suggested_photo_captions: z.array(suggestedPhotoCaptionSchema).default([]),
  image_observations: z.array(aiImageObservationSchema).default([]),
  missing_information_flags: z.array(z.string().trim().min(1)).default([]),
});

export type ValidatedNarrativeOutput = z.infer<
  typeof generatedNarrativeOutputSchema
>;

export const visionObservationOutputSchema = z.object({
  observations: z.array(
    z.object({
      image_id: z.string().min(1),
      summary: z.string().trim().min(1),
      detected_activities: z.array(z.string().trim()).default([]),
      detected_tools: z.array(z.string().trim()).default([]),
    })
  ),
});

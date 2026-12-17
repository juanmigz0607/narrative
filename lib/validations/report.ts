import { z } from "zod";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const createDailyReportSchema = z.object({
  report_date: z
    .string()
    .trim()
    .regex(DATE_REGEX, "Report date must be in YYYY-MM-DD format."),
  activities: z
    .string()
    .trim()
    .max(5000, "Activities must be 5000 characters or fewer.")
    .default(""),
  observations: z
    .string()
    .trim()
    .max(5000, "Observations must be 5000 characters or fewer.")
    .default(""),
  learnings: z
    .string()
    .trim()
    .max(5000, "Learnings must be 5000 characters or fewer.")
    .default(""),
});

export type CreateDailyReportInput = z.infer<typeof createDailyReportSchema>;

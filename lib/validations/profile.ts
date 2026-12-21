import { z } from "zod";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const optionalDateString = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || DATE_REGEX.test(val),
    "Use YYYY-MM-DD date format."
  )
  .transform((val) => (val === "" ? null : val));

const optionalHours = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") {
      return null;
    }
    const parsed = typeof val === "number" ? val : Number(val);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  })
  .refine(
    (val) =>
      val === null || (Number.isInteger(val) && val > 0 && val <= 5000),
    "Required OJT hours must be a whole number between 1 and 5000."
  );

export const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name must be 120 characters or fewer."),
  student_number: z
    .string()
    .trim()
    .max(60, "Student number must be 60 characters or fewer."),
  school: z
    .string()
    .trim()
    .max(160, "School name must be 160 characters or fewer."),
  course: z
    .string()
    .trim()
    .max(160, "Course must be 160 characters or fewer."),
  year_level: z
    .string()
    .trim()
    .max(40, "Year level must be 40 characters or fewer."),
  section: z
    .string()
    .trim()
    .max(60, "Section must be 60 characters or fewer.")
    .default(""),
  campus: z
    .string()
    .trim()
    .max(120, "Campus must be 120 characters or fewer.")
    .default(""),
  company_name: z
    .string()
    .trim()
    .max(160, "Company name must be 160 characters or fewer."),
  company_address: z
    .string()
    .trim()
    .max(250, "Company address must be 250 characters or fewer.")
    .default(""),
  department: z
    .string()
    .trim()
    .max(120, "Department must be 120 characters or fewer."),
  supervisor_name: z
    .string()
    .trim()
    .max(120, "Supervisor name must be 120 characters or fewer."),
  training_start_date: optionalDateString,
  required_ojt_hours: optionalHours,
  timezone: z
    .string()
    .trim()
    .min(1, "Timezone is required.")
    .max(64, "Timezone must be 64 characters or fewer."),
});

export type ProfileFormInput = z.input<typeof profileSchema>;
export type ProfileFormData = z.output<typeof profileSchema>;

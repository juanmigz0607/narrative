import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  ReportTemplate,
  TemplateFormatting,
  TemplateSection,
  TemplateSnapshot,
} from "@/types/database";

export const DEFAULT_TEMPLATE_NAME = "Standard OJT Daily Narrative";

export const DEFAULT_TEMPLATE_DESCRIPTION =
  "Default academic OJT daily narrative structure covering daily tasks, tools, learnings, and wrap-up.";

export const DEFAULT_TEMPLATE_FORMATTING: TemplateFormatting = {
  headingCase: "title",
  numberingStyle: "numeric",
  includeDateHeader: true,
  includeStudentHeader: true,
  includePhotoAppendix: true,
};

export const DEFAULT_TEMPLATE_SECTIONS: TemplateSection[] = [
  {
    id: "sec-introduction",
    heading: "Introduction",
    description:
      "Brief overview of the reporting date, workplace context, and shift focus.",
    formatting: {
      headingStyle: "numbered",
      bodyStyle: "paragraph",
      toneHint: "Concise, objective first-person opening",
      required: true,
    },
  },
  {
    id: "sec-activities",
    heading: "Activities Performed",
    description:
      "Detailed chronological account of assigned tasks and completed deliverables.",
    formatting: {
      headingStyle: "numbered",
      bodyStyle: "paragraph",
      toneHint: "Clear, structured first-person narrative",
      required: true,
    },
  },
  {
    id: "sec-tools",
    heading: "Tools and Equipment Used",
    description:
      "Software, hardware, instruments, and systems utilized during the shift.",
    formatting: {
      headingStyle: "numbered",
      bodyStyle: "bullets",
      toneHint: "Accurate technical naming",
      required: false,
    },
  },
  {
    id: "sec-learnings",
    heading: "Experiences and Learnings",
    description:
      "Problems encountered, solutions applied, skills gained, and key workplace observations.",
    formatting: {
      headingStyle: "numbered",
      bodyStyle: "paragraph",
      toneHint: "Reflective and professional",
      required: true,
    },
  },
  {
    id: "sec-conclusion",
    heading: "Conclusion",
    description:
      "Summary of the day's overall progress and readiness for subsequent tasks.",
    formatting: {
      headingStyle: "numbered",
      bodyStyle: "paragraph",
      toneHint: "Formal closing summary",
      required: true,
    },
  },
];

export function buildTemplateSnapshot(
  template: Pick<ReportTemplate, "id" | "name" | "description" | "sections" | "formatting">
): TemplateSnapshot {
  return {
    id: template.id,
    name: template.name,
    description: template.description,
    sections: template.sections,
    formatting: template.formatting,
  };
}

/**
 * Loads all templates for the user, seeding the default
 * "Standard OJT Daily Narrative" template if the user has none yet.
 */
export async function listUserTemplatesWithDefault(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<{ templates: ReportTemplate[]; error: string | null }> {
  const { data: existing, error: fetchError } = await supabase
    .from("report_templates")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  if (fetchError) {
    return { templates: [], error: "Failed to load report templates." };
  }

  if (existing && existing.length > 0) {
    return { templates: existing, error: null };
  }

  const { data: seeded, error: seedError } = await supabase
    .from("report_templates")
    .insert({
      user_id: userId,
      name: DEFAULT_TEMPLATE_NAME,
      description: DEFAULT_TEMPLATE_DESCRIPTION,
      sections: DEFAULT_TEMPLATE_SECTIONS,
      formatting: DEFAULT_TEMPLATE_FORMATTING,
      is_default: true,
    })
    .select("*")
    .single();

  if (seedError || !seeded) {
    return { templates: [], error: "Failed to initialize default template." };
  }

  return { templates: [seeded], error: null };
}

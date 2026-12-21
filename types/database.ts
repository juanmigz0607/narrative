import type {
  DocxFieldMapping,
  DocxStructurePreview,
} from "@/lib/docx/types";

export type ReportStatus = "draft" | "generated" | "approved";

export type GeneratedNarrativeStructured = {
  activities: string[];
  time: string | null;
  tools_software: string[];
  narrative: string;
  daily_insights: string;
  suggested_photo_captions: Array<{
    image_id: string;
    caption: string;
  }>;
  image_observations: Array<{
    image_id: string;
    observation: string;
    confirmed_by_student: boolean;
  }>;
  missing_information_flags: string[];
};

export type SectionHeadingStyle = "title" | "section" | "numbered";
export type SectionBodyStyle = "paragraph" | "bullets";
export type TemplateHeadingCase = "title" | "uppercase" | "sentence";
export type TemplateNumberingStyle = "none" | "numeric" | "roman";

export type TemplateSectionFormatting = {
  headingStyle: SectionHeadingStyle;
  bodyStyle: SectionBodyStyle;
  toneHint: string;
  required: boolean;
};

export type TemplateSection = {
  id: string;
  heading: string;
  description: string;
  formatting: TemplateSectionFormatting;
};

export type TemplateFormatting = {
  headingCase: TemplateHeadingCase;
  numberingStyle: TemplateNumberingStyle;
  includeDateHeader: boolean;
  includeStudentHeader: boolean;
  includePhotoAppendix: boolean;
};

export type TemplateSnapshot = {
  id: string;
  name: string;
  description: string;
  sections: TemplateSection[];
  formatting: TemplateFormatting;
};

export type Profile = {
  id: string;
  full_name: string;
  student_number: string;
  school: string;
  course: string;
  year_level: string;
  section: string;
  campus: string;
  company_name: string;
  company_address: string;
  department: string;
  supervisor_name: string;
  training_start_date: string | null;
  required_ojt_hours: number | null;
  timezone: string;
  created_at: string;
  updated_at: string;
};

export type ProfileInsert = {
  id: string;
  full_name?: string;
  student_number?: string;
  school?: string;
  course?: string;
  year_level?: string;
  section?: string;
  campus?: string;
  company_name?: string;
  company_address?: string;
  department?: string;
  supervisor_name?: string;
  training_start_date?: string | null;
  required_ojt_hours?: number | null;
  timezone?: string;
  created_at?: string;
  updated_at?: string;
};

export type ProfileUpdate = {
  full_name?: string;
  student_number?: string;
  school?: string;
  course?: string;
  year_level?: string;
  section?: string;
  campus?: string;
  company_name?: string;
  company_address?: string;
  department?: string;
  supervisor_name?: string;
  training_start_date?: string | null;
  required_ojt_hours?: number | null;
  timezone?: string;
  updated_at?: string;
};

export type ReportTemplate = {
  id: string;
  user_id: string;
  name: string;
  description: string;
  sections: TemplateSection[];
  formatting: TemplateFormatting;
  is_default: boolean;
  source_docx_path: string | null;
  source_docx_name: string | null;
  source_docx_size_bytes: number | null;
  source_docx_sha256: string | null;
  docx_structure: DocxStructurePreview | null;
  field_mapping: DocxFieldMapping | null;
  created_at: string;
  updated_at: string;
};

export type ReportTemplateInsert = {
  id?: string;
  user_id: string;
  name: string;
  description?: string;
  sections: TemplateSection[];
  formatting: TemplateFormatting;
  is_default?: boolean;
  source_docx_path?: string | null;
  source_docx_name?: string | null;
  source_docx_size_bytes?: number | null;
  source_docx_sha256?: string | null;
  docx_structure?: DocxStructurePreview | null;
  field_mapping?: DocxFieldMapping | null;
  created_at?: string;
  updated_at?: string;
};

export type ReportTemplateUpdate = {
  name?: string;
  description?: string;
  sections?: TemplateSection[];
  formatting?: TemplateFormatting;
  is_default?: boolean;
  source_docx_path?: string | null;
  source_docx_name?: string | null;
  source_docx_size_bytes?: number | null;
  source_docx_sha256?: string | null;
  docx_structure?: DocxStructurePreview | null;
  field_mapping?: DocxFieldMapping | null;
  updated_at?: string;
};

export type DailyReport = {
  id: string;
  user_id: string;
  report_date: string;
  status: ReportStatus;
  activities: string;
  work_time: string;
  tools_used: string;
  problems_encountered: string;
  observations: string;
  learnings: string;
  template_id: string | null;
  template_snapshot: TemplateSnapshot | null;
  generated_narrative: string | null;
  generated_structured: GeneratedNarrativeStructured | null;
  approved_narrative: string | null;
  approved_at: string | null;
  exported_docx_path: string | null;
  exported_pdf_path: string | null;
  created_at: string;
  updated_at: string;
};

export type DailyReportInsert = {
  id?: string;
  user_id: string;
  report_date: string;
  status?: ReportStatus;
  activities?: string;
  work_time?: string;
  tools_used?: string;
  problems_encountered?: string;
  observations?: string;
  learnings?: string;
  template_id?: string | null;
  template_snapshot?: TemplateSnapshot | null;
  generated_narrative?: string | null;
  generated_structured?: GeneratedNarrativeStructured | null;
  approved_narrative?: string | null;
  approved_at?: string | null;
  exported_docx_path?: string | null;
  exported_pdf_path?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type DailyReportUpdate = {
  report_date?: string;
  status?: ReportStatus;
  activities?: string;
  work_time?: string;
  tools_used?: string;
  problems_encountered?: string;
  observations?: string;
  learnings?: string;
  template_id?: string | null;
  template_snapshot?: TemplateSnapshot | null;
  generated_narrative?: string | null;
  generated_structured?: GeneratedNarrativeStructured | null;
  approved_narrative?: string | null;
  approved_at?: string | null;
  exported_docx_path?: string | null;
  exported_pdf_path?: string | null;
  updated_at?: string;
};

export type ReportImage = {
  id: string;
  report_id: string;
  user_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  caption: string;
  sort_order: number;
  ai_observation: string | null;
  ai_observation_verified: boolean;
  created_at: string;
  updated_at: string;
};

export type ReportImageInsert = {
  id?: string;
  report_id: string;
  user_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  caption?: string;
  sort_order?: number;
  ai_observation?: string | null;
  ai_observation_verified?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type ReportImageUpdate = {
  caption?: string;
  sort_order?: number;
  ai_observation?: string | null;
  ai_observation_verified?: boolean;
  updated_at?: string;
};

export type ReportImageWithUrl = ReportImage & {
  signed_url: string | null;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        Relationships: [];
      };
      report_templates: {
        Row: ReportTemplate;
        Insert: ReportTemplateInsert;
        Update: ReportTemplateUpdate;
        Relationships: [
          {
            foreignKeyName: "report_templates_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_reports: {
        Row: DailyReport;
        Insert: DailyReportInsert;
        Update: DailyReportUpdate;
        Relationships: [
          {
            foreignKeyName: "daily_reports_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_reports_template_id_fkey";
            columns: ["template_id"];
            isOneToOne: false;
            referencedRelation: "report_templates";
            referencedColumns: ["id"];
          },
        ];
      };
      report_images: {
        Row: ReportImage;
        Insert: ReportImageInsert;
        Update: ReportImageUpdate;
        Relationships: [
          {
            foreignKeyName: "report_images_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "daily_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_images_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_registration_open: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      owns_report_storage_object: {
        Args: { object_name: string };
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

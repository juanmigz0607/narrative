export type ReportStatus = "draft" | "generated" | "approved";

export type Profile = {
  id: string;
  full_name: string;
  student_number: string;
  school: string;
  course: string;
  year_level: string;
  company_name: string;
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
  company_name?: string;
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
  company_name?: string;
  department?: string;
  supervisor_name?: string;
  training_start_date?: string | null;
  required_ojt_hours?: number | null;
  timezone?: string;
  updated_at?: string;
};

export type DailyReport = {
  id: string;
  user_id: string;
  report_date: string;
  status: ReportStatus;
  activities: string;
  observations: string;
  learnings: string;
  generated_narrative: string | null;
  approved_narrative: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DailyReportInsert = {
  id?: string;
  user_id: string;
  report_date: string;
  status?: ReportStatus;
  activities?: string;
  observations?: string;
  learnings?: string;
  generated_narrative?: string | null;
  approved_narrative?: string | null;
  approved_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type DailyReportUpdate = {
  report_date?: string;
  status?: ReportStatus;
  activities?: string;
  observations?: string;
  learnings?: string;
  generated_narrative?: string | null;
  approved_narrative?: string | null;
  approved_at?: string | null;
  updated_at?: string;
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

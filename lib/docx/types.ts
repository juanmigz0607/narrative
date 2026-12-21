export interface DocxParagraphPreview {
  index: number;
  text: string;
  styleId: string | null;
  hasDrawing: boolean;
}

export interface DocxTablePreview {
  index: number;
  rowCount: number;
  colCount: number;
  headerRow: string[];
  sampleRows: string[][];
}

export interface DocxStructurePreview {
  paragraphs: DocxParagraphPreview[];
  tables: DocxTablePreview[];
  headerFiles: string[];
  footerFiles: string[];
  mediaFiles: string[];
  hasPageBreak: boolean;
  warnings: string[];
}

export type FieldTarget =
  | {
      kind: "paragraph";
      paragraphIndex: number;
      prefixLabel?: string;
    }
  | {
      kind: "table_cell";
      tableIndex: number;
      rowIndex: number;
      colIndex: number;
      prefixLabel?: string;
    }
  | {
      kind: "search_replace";
      searchText: string;
    };

export interface DailyLogTableMapping {
  tableIndex: number;
  startRowIndex: number;
  activityCol: number;
  timeCol?: number | null;
  toolsCol?: number | null;
  narrativeCol?: number | null;
}

export type PhotoAreaMapping =
  | {
      kind: "table";
      tableIndex: number;
      startRowIndex: number;
      photoCols: number[];
      captionRowOffset?: number;
      maxWidthInches?: number;
      maxHeightInches?: number;
    }
  | {
      kind: "paragraph_anchor";
      paragraphIndex: number;
      captionMode?: "below_photo" | "none";
      maxWidthInches?: number;
      maxHeightInches?: number;
    };

export interface DocxFieldMapping {
  student_name?: FieldTarget | null;
  student_number?: FieldTarget | null;
  school?: FieldTarget | null;
  course_section?: FieldTarget | null;
  year_level?: FieldTarget | null;
  section?: FieldTarget | null;
  company_name?: FieldTarget | null;
  company_address?: FieldTarget | null;
  department?: FieldTarget | null;
  report_date?: FieldTarget | null;
  company_supervisor?: FieldTarget | null;
  daily_log_table?: DailyLogTableMapping | null;
  daily_insights?: FieldTarget | null;
  photo_area?: PhotoAreaMapping | null;
}

export interface ProfileAutoMatchDetails {
  full_name?: string | null;
  student_number?: string | null;
  school?: string | null;
  course?: string | null;
  year_level?: string | null;
  section?: string | null;
  company_name?: string | null;
  company_address?: string | null;
  department?: string | null;
  supervisor_name?: string | null;
}

export interface DocxPhotoInput {
  bytes: Uint8Array;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  fileName: string;
  caption: string;
}

export interface DocxDailyLogEntry {
  activities: string;
  time?: string;
  tools?: string;
  narrative?: string;
}

export interface DocxPopulateData {
  studentName: string;
  studentNumber?: string;
  school?: string;
  courseSection: string;
  yearLevel?: string;
  section?: string;
  companyName: string;
  companyAddress: string;
  department?: string;
  reportDate: string;
  companySupervisor: string;
  dailyLogEntries: DocxDailyLogEntry[];
  dailyInsights: string;
  photos: DocxPhotoInput[];
}

export interface DocxPopulateResult {
  docxBuffer: Uint8Array;
  appliedFields: string[];
  warnings: string[];
}

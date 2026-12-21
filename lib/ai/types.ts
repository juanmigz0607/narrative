import type {
  DailyReport,
  GeneratedNarrativeStructured,
  Profile,
  TemplateSnapshot,
} from "@/types/database";

export interface ImageObservation {
  imageId: string;
  summary: string;
  detectedActivities: string[];
  detectedTools: string[];
  confidence?: number;
  verifiedByStudent: boolean;
  studentEditedSummary?: string;
}

export interface VisionImageInput {
  imageId: string;
  signedUrl?: string;
  bytes?: Uint8Array;
  mimeType: string;
  studentCaption: string;
}

export interface VisionAnalysisRequest {
  reportId: string;
  images: VisionImageInput[];
}

export interface VisionAnalysisResult {
  provider: string;
  observations: ImageObservation[];
  analyzedAt: string;
}

export interface VisionProvider {
  readonly name: string;
  analyzeImages(request: VisionAnalysisRequest): Promise<VisionAnalysisResult>;
}

export interface DocxTemplatePromptContext {
  templateName: string;
  sourceFileName: string | null;
  dailyLogColumns: {
    timeHeader?: string | null;
    activityHeader?: string | null;
    toolsHeader?: string | null;
    narrativeHeader?: string | null;
  } | null;
  hasDailyInsightsSection: boolean;
  hasPhotoSection: boolean;
  sectionHeadings: string[];
}

export interface NarrativeGenerationRequest {
  report: Pick<
    DailyReport,
    | "id"
    | "report_date"
    | "activities"
    | "work_time"
    | "tools_used"
    | "problems_encountered"
    | "learnings"
    | "observations"
  >;
  studentProfile: Pick<
    Profile,
    | "full_name"
    | "school"
    | "course"
    | "year_level"
    | "section"
    | "company_name"
    | "company_address"
    | "department"
    | "supervisor_name"
  > | null;
  template: TemplateSnapshot | null;
  docxTemplateContext?: DocxTemplatePromptContext | null;
  images: Array<{
    id: string;
    file_name: string;
    caption: string;
  }>;
  verifiedObservations: ImageObservation[];
  perspective: "first-person";
  register: "formal-academic";
}

export interface NarrativeGenerationResult {
  provider: string;
  model: string;
  structured: GeneratedNarrativeStructured;
  generatedAt: string;
}

export interface NarrativeProvider {
  readonly name: string;
  generateNarrative(
    request: NarrativeGenerationRequest
  ): Promise<NarrativeGenerationResult>;
}

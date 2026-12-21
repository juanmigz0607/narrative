import type {
  DailyReport,
  Profile,
  TemplateSnapshot,
} from "@/types/database";

/**
 * Structured observation produced by a VisionProvider for a single uploaded image.
 * Students must review and verify observations before narrative generation.
 */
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
  signedUrl: string;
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

/**
 * Contract for future AI image analysis providers.
 * Implementations are intentionally deferred to a later development phase.
 */
export interface VisionProvider {
  readonly name: string;
  analyzeImages(request: VisionAnalysisRequest): Promise<VisionAnalysisResult>;
}

export interface NarrativeGenerationRequest {
  report: Pick<
    DailyReport,
    | "id"
    | "report_date"
    | "activities"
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
    | "company_name"
    | "department"
    | "supervisor_name"
  > | null;
  template: TemplateSnapshot;
  verifiedObservations: ImageObservation[];
  perspective: "first-person";
  register: "formal-academic";
}

export interface GeneratedNarrativeSection {
  sectionId: string;
  heading: string;
  content: string;
}

export interface NarrativeGenerationResult {
  provider: string;
  narrative: string;
  sections: GeneratedNarrativeSection[];
  generatedAt: string;
}

/**
 * Contract for future formal first-person academic narrative generation providers.
 * Implementations are intentionally deferred to a later development phase.
 */
export interface NarrativeProvider {
  readonly name: string;
  generateNarrative(
    request: NarrativeGenerationRequest
  ): Promise<NarrativeGenerationResult>;
}

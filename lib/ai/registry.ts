import type {
  ImageObservation,
  NarrativeProvider,
  VisionProvider,
} from "@/lib/ai/types";

export class AIProviderNotConfiguredError extends Error {
  constructor(providerKind: "VisionProvider" | "NarrativeProvider") {
    super(
      `${providerKind} is not configured in this phase. AI image analysis and narrative generation will be enabled in a later phase.`
    );
    this.name = "AIProviderNotConfiguredError";
  }
}

export function getVisionProvider(): VisionProvider {
  throw new AIProviderNotConfiguredError("VisionProvider");
}

export function getNarrativeProvider(): NarrativeProvider {
  throw new AIProviderNotConfiguredError("NarrativeProvider");
}

/**
 * Ensures every image observation has been explicitly verified by the student
 * before it can be passed to a NarrativeProvider in future phases.
 */
export function areAllObservationsVerified(
  observations: readonly ImageObservation[]
): boolean {
  return observations.every((obs) => obs.verifiedByStudent === true);
}

import type {
  ImageObservation,
  NarrativeProvider,
  VisionProvider,
} from "@/lib/ai/types";
import {
  DeepSeekNarrativeProvider,
  DeepSeekVisionProvider,
  type DeepSeekConfig,
} from "./deepseek.ts";

export class AIProviderNotConfiguredError extends Error {
  constructor(providerKind: "VisionProvider" | "NarrativeProvider") {
    super(
      `${providerKind} requires DEEPSEEK_API_KEY in server environment variables (.env).`
    );
    this.name = "AIProviderNotConfiguredError";
  }
}

export function getDeepSeekConfig(): DeepSeekConfig | null {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) return null;

  return {
    apiKey,
    baseUrl:
      process.env.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com",
    model: process.env.DEEPSEEK_MODEL?.trim() || "deepseek-flash",
  };
}

export function getVisionProvider(): VisionProvider {
  const config = getDeepSeekConfig();
  if (!config) {
    throw new AIProviderNotConfiguredError("VisionProvider");
  }
  return new DeepSeekVisionProvider(config);
}

export function getNarrativeProvider(): NarrativeProvider {
  const config = getDeepSeekConfig();
  if (!config) {
    throw new AIProviderNotConfiguredError("NarrativeProvider");
  }
  return new DeepSeekNarrativeProvider(config);
}

/**
 * Ensures every image observation has been explicitly verified by the student
 * before final approval.
 */
export function areAllObservationsVerified(
  observations: readonly ImageObservation[]
): boolean {
  return observations.every((obs) => obs.verifiedByStudent === true);
}

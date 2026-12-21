import type {
  ImageObservation,
  NarrativeProvider,
  VisionProvider,
} from "./types.ts";
import {
  DeepSeekNarrativeProvider,
  DeepSeekVisionProvider,
  type DeepSeekConfig,
} from "./deepseek.ts";
import {
  DEFAULT_GEMINI_BASE_URL,
  DEFAULT_GEMINI_MODEL,
  GEMINI_FREE_TIER_MODELS,
  GeminiNarrativeProvider,
  GeminiVisionProvider,
  assertAllowedGeminiModel,
  type GeminiConfig,
} from "./gemini.ts";
import { AIProviderError, AIProviderNotConfiguredError } from "./errors.ts";

export {
  AIProviderError,
  AIProviderNotConfiguredError,
  DEFAULT_GEMINI_MODEL,
  GEMINI_FREE_TIER_MODELS,
};

export type ConfiguredAIProviderName = "gemini" | "deepseek";

export function getActiveAIProviderName(): ConfiguredAIProviderName {
  const configured = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (!configured || configured === "gemini") {
    return "gemini";
  }
  if (configured === "deepseek") {
    return "deepseek";
  }
  throw new AIProviderError({
    code: "NOT_CONFIGURED",
    httpStatus: 503,
    provider: configured,
    message: `Unsupported AI_PROVIDER "${configured}". Supported values: gemini (default), deepseek.`,
  });
}

export function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const allowPaidModels =
    process.env.ALLOW_PAID_GEMINI_MODELS?.trim().toLowerCase() === "true";

  assertAllowedGeminiModel(model, allowPaidModels);

  return {
    apiKey,
    model,
    baseUrl: process.env.GEMINI_BASE_URL?.trim() || DEFAULT_GEMINI_BASE_URL,
    allowPaidModels,
  };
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
  const active = getActiveAIProviderName();

  if (active === "gemini") {
    const config = getGeminiConfig();
    if (!config) {
      throw new AIProviderNotConfiguredError(
        "VisionProvider",
        "GEMINI_API_KEY",
        "gemini"
      );
    }
    return new GeminiVisionProvider(config);
  }

  const ds = getDeepSeekConfig();
  if (!ds) {
    throw new AIProviderNotConfiguredError(
      "VisionProvider",
      "DEEPSEEK_API_KEY",
      "deepseek"
    );
  }
  return new DeepSeekVisionProvider(ds);
}

export function getNarrativeProvider(): NarrativeProvider {
  const active = getActiveAIProviderName();

  if (active === "gemini") {
    const config = getGeminiConfig();
    if (!config) {
      throw new AIProviderNotConfiguredError(
        "NarrativeProvider",
        "GEMINI_API_KEY",
        "gemini"
      );
    }
    return new GeminiNarrativeProvider(config);
  }

  const ds = getDeepSeekConfig();
  if (!ds) {
    throw new AIProviderNotConfiguredError(
      "NarrativeProvider",
      "DEEPSEEK_API_KEY",
      "deepseek"
    );
  }
  return new DeepSeekNarrativeProvider(ds);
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

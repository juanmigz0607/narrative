export type AIProviderErrorCode =
  | "NOT_CONFIGURED"
  | "INVALID_API_KEY"
  | "QUOTA_EXCEEDED"
  | "DISALLOWED_MODEL"
  | "INVALID_RESPONSE"
  | "PROVIDER_ERROR";

export class AIProviderError extends Error {
  readonly code: AIProviderErrorCode;
  readonly httpStatus: number;
  readonly provider: string;

  constructor(options: {
    code: AIProviderErrorCode;
    httpStatus: number;
    provider: string;
    message: string;
  }) {
    super(options.message);
    this.name = "AIProviderError";
    this.code = options.code;
    this.httpStatus = options.httpStatus;
    this.provider = options.provider;
  }
}

export class AIProviderNotConfiguredError extends AIProviderError {
  constructor(
    providerKind: "VisionProvider" | "NarrativeProvider",
    envVarName = "GEMINI_API_KEY",
    provider = "gemini"
  ) {
    super({
      code: "NOT_CONFIGURED",
      httpStatus: 503,
      provider,
      message: `${providerKind} requires ${envVarName} in server environment variables (.env or Vercel Environment Variables).`,
    });
    this.name = "AIProviderNotConfiguredError";
  }
}

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const PRIVATE_STORAGE_BUCKETS = {
  REPORT_IMAGES: "report-images",
  REPORT_EXPORTS: "report-exports",
  REPORT_TEMPLATES: "report-templates",
} as const;

export type PrivateStorageBucket =
  (typeof PRIVATE_STORAGE_BUCKETS)[keyof typeof PRIVATE_STORAGE_BUCKETS];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Builds a validated private storage object path in the format:
 * `{user_id}/{report_id}/{filename}`
 */
export function buildReportStoragePath(
  userId: string,
  reportId: string,
  filename: string
): string {
  if (!UUID_REGEX.test(userId)) {
    throw new Error("Invalid user identifier for storage path.");
  }
  if (!UUID_REGEX.test(reportId)) {
    throw new Error("Invalid report identifier for storage path.");
  }
  const cleanName = filename.trim();
  if (
    !cleanName ||
    cleanName.includes("..") ||
    !SAFE_FILENAME_REGEX.test(cleanName)
  ) {
    throw new Error("Invalid filename for storage path.");
  }

  return `${userId}/${reportId}/${cleanName}`;
}

/**
 * Builds a validated private storage object path for an immutable DOCX template:
 * `{user_id}/{template_id}/{filename}`
 */
export function buildTemplateStoragePath(
  userId: string,
  templateId: string,
  filename: string
): string {
  return buildReportStoragePath(userId, templateId, filename);
}

/**
 * Generates a short-lived signed URL for an authorized user's private file.
 * Never returns permanent public URLs.
 */
export async function createPrivateSignedUrl(
  supabase: SupabaseClient<Database>,
  bucket: PrivateStorageBucket,
  objectPath: string,
  expiresInSeconds = 300
): Promise<{ signedUrl: string | null; error: string | null }> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return {
      signedUrl: null,
      error: error?.message ?? "Unable to generate signed URL.",
    };
  }

  return { signedUrl: data.signedUrl, error: null };
}

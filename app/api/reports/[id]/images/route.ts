import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  PRIVATE_STORAGE_BUCKETS,
  buildReportStoragePath,
  createPrivateSignedUrl,
} from "@/lib/supabase/storage";
import {
  MAX_IMAGES_PER_REPORT,
  MAX_IMAGE_SIZE_BYTES,
  extensionForMimeType,
  isAllowedImageMimeType,
  verifyImageMagicBytes,
} from "@/lib/validations/report";
import type { ReportImageWithUrl } from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id: reportId } = await context.params;
  if (!UUID_REGEX.test(reportId)) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: rows, error } = await supabase
    .from("report_images")
    .select("*")
    .eq("report_id", reportId)
    .eq("user_id", user.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load report images." },
      { status: 500 }
    );
  }

  const images: ReportImageWithUrl[] = await Promise.all(
    (rows ?? []).map(async (img) => {
      const { signedUrl } = await createPrivateSignedUrl(
        supabase,
        PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES,
        img.storage_path,
        3600
      );
      return { ...img, signed_url: signedUrl };
    })
  );

  return NextResponse.json({ images });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { id: reportId } = await context.params;
  if (!UUID_REGEX.test(reportId)) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // Verify the report belongs to this user before uploading
  const { data: report, error: reportError } = await supabase
    .from("daily_reports")
    .select("id")
    .eq("id", reportId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (reportError || !report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  // Enforce per-report image limit
  const { count: currentCount } = await supabase
    .from("report_images")
    .select("id", { count: "exact", head: true })
    .eq("report_id", reportId)
    .eq("user_id", user.id);

  if ((currentCount ?? 0) >= MAX_IMAGES_PER_REPORT) {
    return NextResponse.json(
      {
        error: `A daily report can have at most ${MAX_IMAGES_PER_REPORT} images.`,
      },
      { status: 400 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data with an image file." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  const captionEntry = formData.get("caption");
  const caption =
    typeof captionEntry === "string" ? captionEntry.trim().slice(0, 500) : "";

  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "Image file is required." },
      { status: 400 }
    );
  }

  if (!isAllowedImageMimeType(fileEntry.type)) {
    return NextResponse.json(
      {
        error:
          "Unsupported file type. Upload a JPEG, PNG, or WebP image.",
      },
      { status: 400 }
    );
  }

  if (fileEntry.size <= 0 || fileEntry.size > MAX_IMAGE_SIZE_BYTES) {
    return NextResponse.json(
      {
        error: "Image must be larger than 0 bytes and 10 MB or smaller.",
      },
      { status: 400 }
    );
  }

  const arrayBuffer = await fileEntry.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  if (!verifyImageMagicBytes(bytes, fileEntry.type)) {
    return NextResponse.json(
      {
        error:
          "File contents do not match a valid JPEG, PNG, or WebP image.",
      },
      { status: 400 }
    );
  }

  const ext = extensionForMimeType(fileEntry.type);
  const safeObjectName = `${crypto.randomUUID()}.${ext}`;
  const storagePath = buildReportStoragePath(
    user.id,
    reportId,
    safeObjectName
  );
  const displayName =
    fileEntry.name.replace(/[^\w.\-\s()]/g, "").trim().slice(0, 255) ||
    safeObjectName;

  const { error: uploadError } = await supabase.storage
    .from(PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES)
    .upload(storagePath, bytes, {
      contentType: fileEntry.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: "Failed to upload image to private storage." },
      { status: 500 }
    );
  }

  // Determine next sort order
  const { data: lastImage } = await supabase
    .from("report_images")
    .select("sort_order")
    .eq("report_id", reportId)
    .eq("user_id", user.id)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSortOrder =
    lastImage && typeof lastImage.sort_order === "number"
      ? lastImage.sort_order + 1
      : 0;

  const { data: inserted, error: insertError } = await supabase
    .from("report_images")
    .insert({
      report_id: reportId,
      user_id: user.id,
      storage_path: storagePath,
      file_name: displayName,
      mime_type: fileEntry.type,
      size_bytes: fileEntry.size,
      caption,
      sort_order: nextSortOrder,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    // Clean up orphaned file in private storage
    await supabase.storage
      .from(PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES)
      .remove([storagePath]);

    return NextResponse.json(
      { error: "Failed to save image metadata." },
      { status: 500 }
    );
  }

  const { signedUrl } = await createPrivateSignedUrl(
    supabase,
    PRIVATE_STORAGE_BUCKETS.REPORT_IMAGES,
    inserted.storage_path,
    3600
  );

  const image: ReportImageWithUrl = {
    ...inserted,
    signed_url: signedUrl,
  };

  return NextResponse.json({ image }, { status: 201 });
}

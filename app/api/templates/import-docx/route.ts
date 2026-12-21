import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  PRIVATE_STORAGE_BUCKETS,
  buildTemplateStoragePath,
} from "@/lib/supabase/storage";
import {
  DOCX_MIME_TYPE,
  MAX_DOCX_SIZE_BYTES,
  inspectDocxBuffer,
  suggestInitialFieldMapping,
} from "@/lib/docx/inspect";
import {
  DEFAULT_TEMPLATE_FORMATTING,
  DEFAULT_TEMPLATE_SECTIONS,
} from "@/lib/templates/defaults";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data containing a DOCX file." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  const nameEntry = formData.get("name");
  const descriptionEntry = formData.get("description");
  const isDefaultEntry = formData.get("is_default");

  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "A .docx template file is required." },
      { status: 400 }
    );
  }

  const fileName = fileEntry.name.trim();
  const isDocxName = fileName.toLowerCase().endsWith(".docx");
  const isDocxMime =
    fileEntry.type === DOCX_MIME_TYPE ||
    fileEntry.type === "application/octet-stream" ||
    fileEntry.type === "";

  if (!isDocxName || !isDocxMime) {
    return NextResponse.json(
      { error: "Only valid Microsoft Word (.docx) files are accepted." },
      { status: 400 }
    );
  }

  if (fileEntry.size <= 0 || fileEntry.size > MAX_DOCX_SIZE_BYTES) {
    return NextResponse.json(
      { error: "DOCX file must be larger than 0 bytes and 25 MB or smaller." },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await fileEntry.arrayBuffer());

  let inspected: Awaited<ReturnType<typeof inspectDocxBuffer>>;
  try {
    inspected = await inspectDocxBuffer(bytes);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Uploaded file is not a valid Word DOCX document.",
      },
      { status: 400 }
    );
  }

  const templateName =
    (typeof nameEntry === "string" && nameEntry.trim()) ||
    fileName.replace(/\.docx$/i, "").trim().slice(0, 120) ||
    "Imported OJT DOCX Template";

  const description =
    typeof descriptionEntry === "string"
      ? descriptionEntry.trim().slice(0, 500)
      : `Imported original Word template (${fileName})`;

  const isDefault = isDefaultEntry === "true";

  // Fetch existing student profile details so newly uploaded templates auto-match automatically
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "full_name, student_number, school, course, year_level, section, company_name, company_address, department, supervisor_name"
    )
    .eq("id", user.id)
    .maybeSingle();

  const suggestedMapping = suggestInitialFieldMapping(
    inspected.structure,
    profile
  );

  if (isDefault) {
    await supabase
      .from("report_templates")
      .update({ is_default: false })
      .eq("user_id", user.id)
      .eq("is_default", true);
  }

  // Insert template row first so storage RLS owns_template_storage_object(path) succeeds
  const { data: created, error: createError } = await supabase
    .from("report_templates")
    .insert({
      user_id: user.id,
      name: templateName.slice(0, 120),
      description,
      sections: DEFAULT_TEMPLATE_SECTIONS,
      formatting: DEFAULT_TEMPLATE_FORMATTING,
      is_default: isDefault,
      source_docx_name: fileName.slice(0, 255),
      source_docx_size_bytes: fileEntry.size,
      source_docx_sha256: inspected.sha256,
      docx_structure: inspected.structure,
      field_mapping: suggestedMapping,
    })
    .select("*")
    .single();

  if (createError || !created) {
    return NextResponse.json(
      { error: "Failed to register DOCX template in database." },
      { status: 500 }
    );
  }

  const storagePath = buildTemplateStoragePath(
    user.id,
    created.id,
    "original.docx"
  );

  const { error: uploadError } = await supabase.storage
    .from(PRIVATE_STORAGE_BUCKETS.REPORT_TEMPLATES)
    .upload(storagePath, bytes, {
      contentType: DOCX_MIME_TYPE,
      upsert: false,
    });

  if (uploadError) {
    await supabase
      .from("report_templates")
      .delete()
      .eq("id", created.id)
      .eq("user_id", user.id);

    return NextResponse.json(
      { error: "Failed to store original DOCX template in private storage." },
      { status: 500 }
    );
  }

  const { data: finalized, error: updateError } = await supabase
    .from("report_templates")
    .update({ source_docx_path: storagePath })
    .eq("id", created.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (updateError || !finalized) {
    return NextResponse.json(
      { error: "Template uploaded but failed to link storage path." },
      { status: 500 }
    );
  }

  return NextResponse.json({ template: finalized }, { status: 201 });
}

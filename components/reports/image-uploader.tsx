"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type { ReportImageWithUrl } from "@/types/database";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGES_PER_REPORT,
  MAX_IMAGE_SIZE_BYTES,
  isAllowedImageMimeType,
} from "@/lib/validations/report";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export interface QueuedImageItem {
  localId: string;
  file: File;
  previewUrl: string;
  caption: string;
  progress: number;
  status: "queued" | "uploading" | "error";
  error?: string;
}

interface ImageUploaderProps {
  reportId: string | null;
  uploadedImages: ReportImageWithUrl[];
  queuedImages: QueuedImageItem[];
  onQueueFiles: (files: File[]) => void;
  onUpdateQueuedCaption: (localId: string, caption: string) => void;
  onRemoveQueued: (localId: string) => void;
  onMoveQueued: (localId: string, direction: "up" | "down") => void;
  onUpdateUploadedCaption: (imageId: string, caption: string) => Promise<void>;
  onRemoveUploaded: (imageId: string) => Promise<void>;
  onReorderUploaded: (orderedIds: string[]) => Promise<void>;
  disabled?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImageUploader({
  reportId,
  uploadedImages,
  queuedImages,
  onQueueFiles,
  onUpdateQueuedCaption,
  onRemoveQueued,
  onMoveQueued,
  onUpdateUploadedCaption,
  onRemoveUploaded,
  onReorderUploaded,
  disabled = false,
}: ImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [draggedUploadedId, setDraggedUploadedId] = useState<string | null>(
    null
  );
  const [busyImageId, setBusyImageId] = useState<string | null>(null);

  const totalCount = uploadedImages.length + queuedImages.length;

  function validateAndAdd(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const errors: string[] = [];
    const valid: File[] = [];
    const remainingSlots = Math.max(0, MAX_IMAGES_PER_REPORT - totalCount);

    for (const file of incoming) {
      if (!isAllowedImageMimeType(file.type)) {
        errors.push(
          `${file.name}: unsupported format (${file.type || "unknown"}). Use JPEG, PNG, or WebP.`
        );
        continue;
      }
      if (file.size <= 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
        errors.push(
          `${file.name}: file size must be 10 MB or smaller (got ${formatFileSize(file.size)}).`
        );
        continue;
      }
      if (valid.length >= remainingSlots) {
        errors.push(
          `${file.name}: maximum of ${MAX_IMAGES_PER_REPORT} images per report reached.`
        );
        continue;
      }
      valid.push(file);
    }

    setValidationErrors(errors);
    if (valid.length > 0) {
      onQueueFiles(valid);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      validateAndAdd(e.target.files);
    }
    e.target.value = "";
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!disabled) {
      setIsDraggingFiles(true);
    }
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingFiles(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingFiles(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndAdd(e.dataTransfer.files);
    }
  }

  async function moveUploaded(index: number, direction: "up" | "down") {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= uploadedImages.length) return;
    const next = [...uploadedImages];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    await onReorderUploaded(next.map((img) => img.id));
  }

  async function handleCardDrop(targetId: string) {
    if (!draggedUploadedId || draggedUploadedId === targetId) {
      setDraggedUploadedId(null);
      return;
    }
    const fromIndex = uploadedImages.findIndex((i) => i.id === draggedUploadedId);
    const toIndex = uploadedImages.findIndex((i) => i.id === targetId);
    setDraggedUploadedId(null);
    if (fromIndex === -1 || toIndex === -1) return;
    const next = [...uploadedImages];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    await onReorderUploaded(next.map((img) => img.id));
  }

  return (
    <div className="space-y-4">
      {/* Drag-and-Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          isDraggingFiles
            ? "border-[#1D63ED] bg-[#EEF4FF]/80"
            : "border-slate-200 bg-[#F8FAFF] hover:border-blue-300"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ALLOWED_IMAGE_MIME_TYPES.join(",")}
          onChange={handleFileChange}
          disabled={disabled}
          className="hidden"
          aria-label="Upload activity pictures"
        />

        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF4FF] text-[#1D63ED] shadow-xs ring-1 ring-blue-100">
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
        </div>

        <p className="mt-3 text-sm font-medium text-slate-800">
          Drag and drop activity photos here
        </p>
        <p className="mt-1 text-xs text-slate-500">
          JPEG, PNG, or WebP up to 10 MB each · {totalCount}/
          {MAX_IMAGES_PER_REPORT} attached · Stored privately in Supabase
          Storage
        </p>
        <div className="mt-4">
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled || totalCount >= MAX_IMAGES_PER_REPORT}
            onClick={() => fileInputRef.current?.click()}
          >
            Browse Files
          </Button>
        </div>
        {!reportId && queuedImages.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Previews are ready below. Files will upload to private storage when
            you save this draft.
          </p>
        )}
      </div>

      {validationErrors.length > 0 && (
        <Alert variant="error">
          <ul className="list-disc space-y-1 pl-4 text-xs">
            {validationErrors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </Alert>
      )}

      {/* Uploaded Images (Saved in Private Storage) */}
      {uploadedImages.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Saved Activity Photos ({uploadedImages.length})
            </p>
            <p className="text-xs text-slate-400">
              Drag cards or use arrows to reorder
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {uploadedImages.map((img, index) => (
              <div
                key={img.id}
                draggable
                onDragStart={() => setDraggedUploadedId(img.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleCardDrop(img.id)}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
              >
                <div className="relative aspect-video bg-slate-100">
                  {img.signed_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img.signed_url}
                      alt={img.caption || img.file_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Preview unavailable
                    </div>
                  )}
                  <span className="absolute left-2 top-2 rounded-full bg-[#1D63ED]/90 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    #{index + 1}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate font-medium text-slate-700">
                      {img.file_name}
                    </span>
                    <span className="shrink-0">
                      {formatFileSize(img.size_bytes)}
                    </span>
                  </div>

                  <input
                    type="text"
                    defaultValue={img.caption}
                    maxLength={500}
                    placeholder="Add a short caption (what were you doing here?)"
                    onBlur={(e) => {
                      const nextCaption = e.target.value.trim();
                      if (nextCaption !== img.caption) {
                        void onUpdateUploadedCaption(img.id, nextCaption);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />

                  <div className="mt-auto flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={index === 0}
                        onClick={() => void moveUploaded(index, "up")}
                        aria-label={`Move ${img.file_name} earlier`}
                      >
                        ↑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={index === uploadedImages.length - 1}
                        onClick={() => void moveUploaded(index, "down")}
                        aria-label={`Move ${img.file_name} later`}
                      >
                        ↓
                      </Button>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyImageId === img.id}
                      onClick={async () => {
                        setBusyImageId(img.id);
                        try {
                          await onRemoveUploaded(img.id);
                        } finally {
                          setBusyImageId(null);
                        }
                      }}
                      className="text-red-600 hover:bg-red-50"
                    >
                      {busyImageId === img.id ? "Removing..." : "Remove"}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Queued / Uploading Local Previews */}
      {queuedImages.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Pending Uploads ({queuedImages.length})
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {queuedImages.map((item, index) => (
              <div
                key={item.localId}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
              >
                <div className="relative aspect-video bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt={item.caption || item.file.name}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-2 top-2 rounded-md bg-amber-600/90 px-2 py-0.5 text-[11px] font-medium text-white">
                    {item.status === "uploading"
                      ? `Uploading ${item.progress}%`
                      : item.status === "error"
                        ? "Upload failed"
                        : "Queued"}
                  </span>
                </div>

                {item.status === "uploading" && (
                  <div className="h-1.5 w-full bg-blue-50">
                    <div
                      className="h-full bg-[#1D63ED] transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col gap-2.5 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate font-medium text-slate-700">
                      {item.file.name}
                    </span>
                    <span className="shrink-0">
                      {formatFileSize(item.file.size)}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={item.caption}
                    maxLength={500}
                    disabled={item.status === "uploading"}
                    placeholder="Add a short caption..."
                    onChange={(e) =>
                      onUpdateQueuedCaption(item.localId, e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />

                  {item.error && (
                    <p className="text-xs text-red-600">{item.error}</p>
                  )}

                  <div className="mt-auto flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={index === 0 || item.status === "uploading"}
                        onClick={() => onMoveQueued(item.localId, "up")}
                        aria-label={`Move ${item.file.name} earlier`}
                      >
                        ↑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={
                          index === queuedImages.length - 1 ||
                          item.status === "uploading"
                        }
                        onClick={() => onMoveQueued(item.localId, "down")}
                        aria-label={`Move ${item.file.name} later`}
                      >
                        ↓
                      </Button>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={item.status === "uploading"}
                      onClick={() => onRemoveQueued(item.localId)}
                      className="text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

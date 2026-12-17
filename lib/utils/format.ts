import type { ReportStatus } from "@/types/database";

export function formatReportDate(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatStatusLabel(status: ReportStatus): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "generated":
      return "Generated";
    case "approved":
      return "Approved";
  }
}

export function getInitials(name: string, fallbackEmail?: string | null): string {
  const trimmed = name.trim();
  if (trimmed) {
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    if (tokens.length >= 2) {
      return `${tokens[0][0]}${tokens[tokens.length - 1][0]}`.toUpperCase();
    }
    return trimmed.slice(0, 2).toUpperCase();
  }
  if (fallbackEmail) {
    return fallbackEmail.slice(0, 2).toUpperCase();
  }
  return "ST";
}

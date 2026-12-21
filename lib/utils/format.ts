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

function parseSingleTimeTo24h(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return "";
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(cleaned);
  if (!match) return "";
  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    minutes > 59
  ) {
    return "";
  }
  if (meridiem) {
    if (hours < 1 || hours > 12) return "";
    if (meridiem === "pm" && hours !== 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
  } else if (hours < 0 || hours > 23) {
    return "";
  }
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function parseWorkTimeRange(raw: string | null | undefined): {
  timeIn: string;
  timeOut: string;
} {
  if (!raw?.trim()) return { timeIn: "", timeOut: "" };
  const parts = raw.split(/\s*(?:-|–|—|\bto\b)\s*/i);
  if (parts.length >= 2) {
    return {
      timeIn: parseSingleTimeTo24h(parts[0]),
      timeOut: parseSingleTimeTo24h(parts[1]),
    };
  }
  return { timeIn: parseSingleTimeTo24h(parts[0]), timeOut: "" };
}

export function format24hTo12h(hhmm: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return "";
  const h24 = Number(match[1]);
  const mins = match[2];
  const meridiem = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${meridiem}`;
}

export function composeWorkTime(timeIn: string, timeOut: string): string {
  const start = format24hTo12h(timeIn);
  const end = format24hTo12h(timeOut);
  if (start && end) return `${start} - ${end}`;
  return start || end || "";
}

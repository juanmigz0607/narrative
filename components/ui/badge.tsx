import type { ReportStatus } from "@/types/database";
import { formatStatusLabel } from "@/lib/utils/format";

const STATUS_STYLES: Record<ReportStatus, string> = {
  draft: "bg-amber-50 text-amber-700 ring-amber-200/80",
  generated: "bg-[#EEF4FF] text-[#1D63ED] ring-blue-100",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      {formatStatusLabel(status)}
    </span>
  );
}

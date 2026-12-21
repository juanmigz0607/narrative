import Link from "next/link";
import type { DailyReport } from "@/types/database";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { formatReportDate } from "@/lib/utils/format";

interface RecentReportsProps {
  reports: DailyReport[];
}

export function RecentReports({ reports }: RecentReportsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Reports</CardTitle>
        <CardDescription>
          Your most recent OJT daily narrative records. Click any report to
          reopen and continue editing.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {reports.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 bg-[#F8FAFF] px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              No daily reports yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Use the &ldquo;Create Daily Report&rdquo; button above to open the
              workspace, upload activity photos, pick a template, and save your
              first draft.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <th className="pb-3 pr-4">Report Date</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Template</th>
                  <th className="pb-3 pr-4">Activities Summary</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-[#F8FAFF]">
                    <td className="whitespace-nowrap py-3.5 pr-4 font-medium text-slate-900">
                      <Link
                        href={`/reports/${report.id}`}
                        className="transition-colors hover:text-[#1D63ED] hover:underline"
                      >
                        {formatReportDate(report.report_date)}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-4">
                      <StatusBadge status={report.status} />
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-4 text-xs text-slate-500">
                      {report.template_snapshot?.name ?? "No template"}
                    </td>
                    <td className="max-w-sm truncate py-3.5 pr-4 text-slate-600">
                      {report.activities.trim() || "No activity notes entered yet."}
                    </td>
                    <td className="whitespace-nowrap py-3.5 text-right">
                      <Link
                        href={`/reports/${report.id}`}
                        className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-[#EEF4FF] hover:text-[#1D63ED]"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

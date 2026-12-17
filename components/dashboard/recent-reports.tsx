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
          Your most recent OJT daily narrative records stored in Supabase.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {reports.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              No daily reports yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Use the &ldquo;Create Daily Report&rdquo; button above to start
              logging your first OJT reporting date. Photo uploads, AI narrative
              generation, and DOCX/PDF exports will be added in upcoming phases.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <th className="pb-3 pr-4">Report Date</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3">Activities Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((report) => (
                  <tr key={report.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap py-3.5 pr-4 font-medium text-slate-900">
                      {formatReportDate(report.report_date)}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-4">
                      <StatusBadge status={report.status} />
                    </td>
                    <td className="max-w-md truncate py-3.5 text-slate-600">
                      {report.activities.trim() || "No activity notes entered yet."}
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

import { Card, CardContent } from "@/components/ui/card";

interface StatCardsProps {
  totalReports: number;
  draftReports: number;
  approvedReports: number;
}

export function StatCards({
  totalReports,
  draftReports,
  approvedReports,
}: StatCardsProps) {
  const stats = [
    {
      label: "Total Reports",
      value: totalReports,
      detail: "All logged OJT reporting dates",
      accent: "bg-slate-900",
    },
    {
      label: "Draft Reports",
      value: draftReports,
      detail: "In progress and awaiting narrative approval",
      accent: "bg-amber-500",
    },
    {
      label: "Approved Reports",
      value: approvedReports,
      detail: "Finalized academic narrative entries",
      accent: "bg-emerald-600",
    },
  ];

  return (
    <section aria-label="Report summary statistics" className="grid gap-4 sm:grid-cols-3">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-600">{stat.label}</p>
              <span
                className={`h-2 w-2 rounded-full ${stat.accent}`}
                aria-hidden="true"
              />
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
              {stat.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{stat.detail}</p>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

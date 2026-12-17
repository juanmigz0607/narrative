import type { ReactNode } from "react";

type AlertVariant = "info" | "success" | "error" | "warning";

const ALERT_STYLES: Record<AlertVariant, string> = {
  info: "border-slate-200 bg-slate-50 text-slate-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  error: "border-red-200 bg-red-50 text-red-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
};

export function Alert({
  variant = "info",
  children,
  className = "",
}: {
  variant?: AlertVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm leading-relaxed ${ALERT_STYLES[variant]} ${className}`}
    >
      {children}
    </div>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandIcon } from "@/components/ui/brand-logo";

interface AuthSplitShellProps {
  panelTitle: string;
  panelSubtitle: string;
  panelFooterTitle: string;
  panelFooterText: string;
  formTitle: string;
  formSubtitle: string;
  children: ReactNode;
}

export function AuthSplitShell({
  panelTitle,
  panelSubtitle,
  panelFooterTitle,
  panelFooterText,
  formTitle,
  formSubtitle,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-indigo-50/70 px-4 py-10">
      <div className="mb-4 w-full max-w-4xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-blue-700"
        >
          ← Back to AutoNarrate Home
        </Link>
      </div>

      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-lg md:grid-cols-12">
        {/* Left Deep-Blue Brand Panel */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-blue-950 via-blue-800 to-blue-700 p-8 text-white md:col-span-5 md:p-10">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <BrandIcon size="lg" inverted />
              <span className="text-xl font-bold tracking-tight">
                AutoNarrate
              </span>
            </Link>

            <div className="pt-4">
              <h2 className="text-xl font-bold leading-snug">{panelTitle}</h2>
              <p className="mt-2 text-sm leading-relaxed text-blue-100">
                {panelSubtitle}
              </p>
            </div>
          </div>

          <div className="mt-10 flex items-start gap-3 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-xs">
            <svg
              className="mt-0.5 h-5 w-5 shrink-0 text-blue-200"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <div>
              <p className="text-xs font-semibold text-white">
                {panelFooterTitle}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-blue-100">
                {panelFooterText}
              </p>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-10 md:col-span-7">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {formTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{formSubtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandIcon } from "@/components/ui/brand-logo";

interface AuthSplitShellProps {
  panelTitle: string;
  panelSubtitle?: string;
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
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#F4F7FB] px-4 py-6 sm:py-8">
      <div className="animate-entrance grid w-full max-w-[900px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.08)] md:grid-cols-12">
        {/* Left Dark-Blue Branding Panel with Campus Building Background */}
        <div className="relative flex min-h-[168px] flex-col justify-between overflow-hidden bg-[#0A358A] text-white md:col-span-5 md:min-h-[540px]">
          {/* Campus Building Photo at Bottom */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-cover bg-bottom bg-no-repeat"
            style={{ backgroundImage: "url('/images/campus-building.png')" }}
            aria-hidden="true"
          />
          {/* Smooth Top & Bottom Royal-Blue Gradient Overlays */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, #093282 0%, #0B3A94 38%, rgba(11,58,148,0.45) 68%, rgba(7,34,92,0.88) 100%)",
            }}
            aria-hidden="true"
          />

          {/* Centered Logo & Branding Copy */}
          <div className="relative z-10 flex flex-col items-center px-5 pt-6 pb-4 text-center md:px-6 md:pt-14 md:pb-0">
            <Link
              href="/"
              aria-label="AutoNarrate Home"
              className="inline-flex flex-col items-center transition-opacity hover:opacity-95"
            >
              <BrandIcon size="lg" inverted />
              <span className="mt-2 text-2xl font-bold tracking-tight text-white md:mt-3 md:text-[29px]">
                AutoNarrate
              </span>
            </Link>

            <p className="mt-1.5 max-w-[260px] whitespace-pre-line text-[13.5px] font-medium leading-snug text-blue-50 md:mt-2.5 md:max-w-[230px] md:text-[14.5px]">
              {panelTitle}
            </p>
            {panelSubtitle && (
              <p className="mt-1 max-w-[250px] text-[12px] leading-snug text-blue-100/90 md:text-[12.5px]">
                {panelSubtitle}
              </p>
            )}
          </div>

          {/* Bottom-Left Shield Security Message */}
          <div className="relative z-10 hidden items-center gap-3 px-6 pt-6 pb-6 md:flex">
            <svg
              className="h-7 w-7 shrink-0 text-blue-100"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <div className="leading-tight">
              <p className="text-[12px] font-semibold text-white">
                {panelFooterTitle}
              </p>
              <p className="mt-0.5 text-[11.5px] text-blue-100/90">
                {panelFooterText}
              </p>
            </div>
          </div>
        </div>

        {/* Right White Form Panel */}
        <div className="flex min-w-0 flex-col justify-center bg-white px-5 py-6 sm:px-10 sm:py-9 md:col-span-7">
          <div className="mb-5">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-[26px]">
              {formTitle}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#334155]">{formSubtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";

export function CreateReportTrigger() {
  return (
    <Link
      href="/reports/new"
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1D63ED] px-5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:h-10 sm:w-auto"
    >
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 5v14" />
        <path d="M5 12h14" />
      </svg>
      Create Daily Report
    </Link>
  );
}

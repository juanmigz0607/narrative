export function HeroIllustration() {
  return (
    <div
      className="relative mx-auto w-full max-w-lg select-none"
      aria-label="Illustration of AutoNarrate generating an OJT daily narrative report with photos and DOCX/PDF export"
    >
      {/* Soft blue radial backdrop */}
      <div className="relative rounded-3xl bg-gradient-to-br from-blue-50 via-sky-50 to-indigo-100/70 p-6 sm:p-8 ring-1 ring-blue-100">
        {/* Top floating badges */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/80">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 text-amber-500">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
              </svg>
            </span>
            <span>Generate Narrative with AI</span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/80">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M9 21V9" />
              </svg>
            </span>
            <span>Use Your DOCX Template</span>
          </div>
        </div>

        {/* Laptop + Document Preview */}
        <div className="rounded-2xl border border-slate-200 bg-slate-900 p-2.5 shadow-lg">
          <div className="rounded-xl bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold tracking-tight text-slate-900">
                  OJT Daily Narrative Report
                </p>
                <p className="text-[10px] text-slate-400">
                  Original Word Layout · Auto-Filled
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700">
                Approved
              </span>
            </div>

            <div className="mt-3.5 grid gap-3 sm:grid-cols-5">
              <div className="space-y-2 sm:col-span-3">
                <div className="h-2.5 w-4/5 rounded-full bg-blue-100" />
                <div className="h-2 w-full rounded-full bg-slate-100" />
                <div className="h-2 w-11/12 rounded-full bg-slate-100" />
                <div className="h-2 w-3/4 rounded-full bg-slate-100" />
                <div className="pt-1.5">
                  <div className="h-2.5 w-3/5 rounded-full bg-blue-100" />
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100" />
                  <div className="mt-1.5 h-2 w-5/6 rounded-full bg-slate-100" />
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-sky-100 p-3 ring-1 ring-blue-100 sm:col-span-2">
                <svg
                  className="h-9 w-9 text-blue-500"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="m21 15-5-5L5 21" />
                </svg>
                <span className="mt-1.5 text-[10px] font-medium text-blue-800">
                  Activity Photos
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto h-2.5 w-3/4 rounded-b-xl bg-slate-300/80" />

        {/* Bottom floating badges */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/80">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
            <span>Add Photos Easily</span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/80">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </span>
            <span>Export to DOCX &amp; PDF</span>
          </div>
        </div>
      </div>
    </div>
  );
}

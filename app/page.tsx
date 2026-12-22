import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { BrandIcon } from "@/components/ui/brand-logo";
import { HeroIllustration } from "@/components/landing/hero-illustration";
import { LandingNavbar } from "@/components/landing/landing-navbar";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    title: "AI-Powered Narrative Generation",
    description:
      "Turn brief daily notes into formal first-person academic narratives without inventing unsupported tasks or tools.",
  },
  {
    title: "Drag-and-Drop Photo Documentation",
    description:
      "Upload multiple activity photos with instant previews, captions, reordering, and private storage protection.",
  },
  {
    title: "Upload & Reuse Original DOCX Templates",
    description:
      "Import your school's official Word template once. Original logos, headers, footers, margins, and tables stay untouched.",
  },
  {
    title: "DOCX & PDF Export",
    description:
      "Populate a clean working copy of your official DOCX template and optionally export to PDF ready for submission.",
  },
  {
    title: "Saved Daily Reports",
    description:
      "Auto-save drafts as you type, reopen previous reporting dates anytime, and prevent duplicate daily entries.",
  },
  {
    title: "Secure Student Workspace",
    description:
      "Protected by Supabase Authentication, Row Level Security, and short-lived private signed URLs.",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Describe your daily activities",
    description:
      "Enter your reporting date, tasks performed, time, tools, and daily insights in natural language.",
  },
  {
    step: "2",
    title: "Upload documentation photos",
    description:
      "Drag and drop your OJT activity pictures, set their order, and add captions.",
  },
  {
    step: "3",
    title: "Generate your narrative with AI",
    description:
      "Refine your notes into formal first-person academic English while flagging any missing details.",
  },
  {
    step: "4",
    title: "Review and edit",
    description:
      "Verify visual observations, edit every section freely, and approve the final report.",
  },
  {
    step: "5",
    title: "Export your report",
    description:
      "Download a working copy of your original DOCX template or export it directly as PDF.",
  },
];

const FAQS = [
  {
    q: "Does AutoNarrate alter my school's original DOCX template?",
    a: "No. Your uploaded DOCX template is kept immutable in private storage. AutoNarrate populates a separate working copy so your logos, headers, footers, tables, and margins stay intact.",
  },
  {
    q: "Will the AI invent activities or equipment I did not mention?",
    a: "No. AutoNarrate preserves your actual meaning, separates unconfirmed visual observations from confirmed tasks, and flags missing information rather than guessing.",
  },
  {
    q: "Can I edit the generated narrative before exporting?",
    a: "Yes. Every generated field—activities, time, tools, narrative, insights, and captions—is editable and requires your approval.",
  },
  {
    q: "Are my reports and uploaded photos private?",
    a: "Yes. Row Level Security and private storage buckets ensure only your authenticated student account can access your records.",
  },
];

export default async function HomePage() {
  const user = isSupabaseConfigured() ? await getAuthenticatedUser() : null;
  const isAuthenticated = Boolean(user);

  return (
    <div className="min-h-screen bg-[#F5F8FD] text-[#0F172A]">
      {/* Official Reference Hero Card Container */}
      <div className="bg-white shadow-[0_2px_20px_rgba(15,23,42,0.04)]">
        <LandingNavbar isAuthenticated={isAuthenticated} />

        <section className="relative overflow-hidden bg-gradient-to-r from-white via-white to-[#EEF5FF]">
          <div className="mx-auto grid max-w-[1280px] items-center gap-8 px-5 pt-6 pb-10 sm:px-8 lg:grid-cols-12 lg:gap-6 lg:px-12 lg:pt-8 lg:pb-12">
            {/* Left Hero Copy */}
            <div className="animate-entrance space-y-5 lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#ECF3FF] px-4 py-1.5 text-[13px] font-semibold">
                <svg
                  className="h-3.5 w-3.5 text-[#F59E0B]"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
                </svg>
                <span className="text-[#1E293B]">AI-Powered</span>
                <span className="text-[#0D5BE1]">• OJT Ready</span>
              </div>

              <h1 className="text-[38px] leading-[1.05] font-extrabold tracking-tight sm:text-[58px]">
                <span className="text-[#0F172A]">Auto</span>
                <span className="text-[#0D5BE1]">Narrate</span>
              </h1>

              <h2 className="text-[22px] leading-[1.28] font-bold text-[#111827] sm:text-[26px]">
                Your AI-Powered OJT Daily Narrative
                <br className="hidden sm:inline" /> Report Generator
              </h2>

              <p className="max-w-[490px] text-[15px] leading-[1.6] text-[#334155]">
                Turn your daily activities into professional narrative reports
                using the power of AI. Upload your template, add your details,
                and get a ready-to-use report in minutes!
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                <Link
                  href="/register"
                  className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#0B57D0] px-7 text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(11,87,208,0.28)] transition-all hover:-translate-y-0.5 hover:bg-[#0846AA] sm:w-auto"
                >
                  {/* Rocket Icon */}
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M13.13 22.19L11.5 18.36C13.07 17.78 14.54 17 15.9 16.09L13.13 22.19M5.64 12.5L1.81 10.87L7.91 8.1C7 9.46 6.22 10.93 5.64 12.5M21.61 2.39C21.61 2.39 16.66 .269 11 5.93C8.81 8.12 7.5 10.53 6.65 12.64C6.37 13.39 6.56 14.21 7.11 14.77L9.24 16.89C9.79 17.45 10.61 17.63 11.36 17.35C13.5 16.53 15.88 15.19 18.07 13C23.73 7.34 21.61 2.39 21.61 2.39M14.54 9.46C13.76 8.68 13.76 7.41 14.54 6.63S16.59 5.85 17.37 6.63C18.14 7.41 18.15 8.68 17.37 9.46C16.59 10.24 15.32 10.24 14.54 9.46Z" />
                  </svg>
                  Get Started Free
                </Link>

                <a
                  href="#features"
                  className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#CBD5E1] bg-white px-7 text-[15px] font-semibold text-[#1E293B] shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#94A3B8] hover:bg-slate-50 sm:w-auto"
                >
                  <svg
                    className="h-3.5 w-3.5 text-[#0D5BE1]"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <polygon points="6,4 20,12 6,20" />
                  </svg>
                  Learn More
                </a>
              </div>
            </div>

            {/* Right Robot & Laptop Illustration */}
            <div className="lg:col-span-7">
              <HeroIllustration />
            </div>
          </div>
        </section>

        {/* Bottom 3-Column Feature Strip (Exact Reference Match) */}
        <div className="border-t border-slate-200/80 bg-white">
          <div className="mx-auto grid max-w-[1080px] gap-6 px-5 py-6 sm:grid-cols-3 sm:divide-x sm:divide-slate-200 sm:gap-0 sm:px-8">
            <div className="flex items-center gap-3.5 sm:justify-center sm:px-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center text-[#1D5CE5]">
                <svg
                  className="h-8 w-8"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 3L1 9L12 15L21 10.09V17H23V9M5 13.18V17.18L12 21L19 17.18V13.18L12 17L5 13.18Z" />
                </svg>
              </span>
              <div>
                <p className="text-[15px] font-bold text-[#0F172A]">
                  For Students
                </p>
                <p className="text-xs leading-snug text-[#475569]">
                  Create professional
                  <br />
                  OJT reports effortlessly
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 sm:justify-center sm:px-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center text-[#1D5CE5]">
                <svg
                  className="h-7 w-7"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M10 2H14A2 2 0 0 1 16 4V6H20A2 2 0 0 1 22 8V19A2 2 0 0 1 20 21H4C2.89 21 2 20.1 2 19V8C2 6.89 2.89 6 4 6H8V4C8 2.89 8.89 2 10 2M14 6V4H10V6H14Z" />
                </svg>
              </span>
              <div>
                <p className="text-[15px] font-bold text-[#0F172A]">
                  For Institutions
                </p>
                <p className="text-xs leading-snug text-[#475569]">
                  Streamline OJT documentation
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 sm:justify-center sm:px-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center text-[#14B8A6]">
                <svg
                  className="h-7 w-7"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 1L3 5V11C3 16.55 6.84 21.74 12 23C17.16 21.74 21 16.55 21 11V5L12 1M10 17L6 13L7.41 11.59L10 14.17L16.59 7.58L18 9L10 17Z" />
                </svg>
              </span>
              <div>
                <p className="text-[15px] font-bold text-[#0F172A]">
                  Powered by AI
                </p>
                <p className="text-xs leading-snug text-[#475569]">
                  Smart, accurate, and reliable
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Anchor Sections (#features, #how-it-works, #faq) */}
      <section id="features" className="mx-auto max-w-[1280px] px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0D5BE1]">
            Features
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Everything you need for daily OJT documentation
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => (
            <div
              key={f.title}
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition-shadow hover:shadow-sm"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECF3FF] text-xs font-bold text-[#0D5BE1]">
                0{idx + 1}
              </span>
              <h3 className="mt-3.5 text-base font-bold text-[#0F172A]">
                {f.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="how-it-works"
        className="border-y border-slate-200/70 bg-white py-16"
      >
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0D5BE1]">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Generate your OJT report in five simple steps
            </h2>
          </div>

          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s) => (
              <li
                key={s.step}
                className="rounded-2xl border border-blue-100 bg-[#F8FBFF] p-5"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0B57D0] text-xs font-bold text-white">
                  {s.step}
                </span>
                <h3 className="mt-3 text-sm font-bold text-[#0F172A]">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                  {s.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0D5BE1]">
            FAQ
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#0F172A]">
                <span>{faq.q}</span>
                <span className="text-slate-400 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-5 sm:flex-row sm:px-8 lg:px-12">
          <div className="flex items-center gap-2.5">
            <BrandIcon size="sm" />
            <span className="text-sm font-bold text-[#0D5BE1]">AutoNarrate</span>
          </div>
          <p className="text-xs text-slate-500">
            AI-Powered OJT Daily Narrative Report Generator
          </p>
        </div>
      </footer>
    </div>
  );
}

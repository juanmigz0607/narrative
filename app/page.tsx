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
      "Turn brief, casual daily notes into formal first-person academic narratives without inventing unsupported tasks or tools.",
  },
  {
    title: "Drag-and-Drop Photo Documentation",
    description:
      "Upload multiple daily activity photos with instant previews, captions, reordering, and private storage protection.",
  },
  {
    title: "Upload & Reuse Original DOCX Templates",
    description:
      "Import your school or company Word template once. Original logos, headers, footers, margins, and tables stay untouched.",
  },
  {
    title: "DOCX & PDF Export",
    description:
      "Populate a clean working copy of your official DOCX template and optionally convert it to PDF ready for submission.",
  },
  {
    title: "Saved Daily Reports",
    description:
      "Auto-save drafts as you type, reopen previous reporting dates anytime, and prevent duplicate daily entries.",
  },
  {
    title: "Secure Student Workspace",
    description:
      "Backed by Supabase Authentication, Row Level Security, and private signed URLs so only you can access your records.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Describe your daily activities",
    description:
      "Log your reporting date, time, tasks performed, tools used, and daily insights in plain, natural language.",
  },
  {
    step: "02",
    title: "Upload documentation photos",
    description:
      "Drag and drop your activity pictures, arrange their order, and add short captions for each photo.",
  },
  {
    step: "03",
    title: "Generate your narrative with AI",
    description:
      "Let AutoNarrate refine your notes into formal first-person academic English while flagging any missing details.",
  },
  {
    step: "04",
    title: "Review and edit",
    description:
      "Verify visual observations, edit every section freely, and approve the final narrative before exporting.",
  },
  {
    step: "05",
    title: "Export your report",
    description:
      "Download a working copy of your official DOCX template with photos and captions inserted, or export as PDF.",
  },
];

const FAQS = [
  {
    q: "Does AutoNarrate change or redesign my school's DOCX template?",
    a: "No. Your uploaded DOCX template is stored as an immutable original. AutoNarrate edits only the mapped content regions in a separate working copy, preserving your original logos, headers, footers, tables, typography, and margins.",
  },
  {
    q: "Will the AI invent tasks or tools I didn't do?",
    a: "No. AutoNarrate is configured to preserve your actual meaning, separate unconfirmed visual observations from confirmed activities, and flag missing details rather than guessing.",
  },
  {
    q: "Who can see my daily reports and uploaded photos?",
    a: "Only you. Every report, template, and photo is protected by Supabase Row Level Security and private storage buckets accessed exclusively via short-lived signed URLs.",
  },
  {
    q: "Can I edit the AI-generated narrative before exporting?",
    a: "Yes. Every generated field—activities, time, tools, narrative, daily insights, and photo captions—is fully editable and requires your approval.",
  },
  {
    q: "Is AutoNarrate free for OJT students?",
    a: "Yes. You can create a free student account (or try guest mode) and generate daily reports using eligible free-tier AI models.",
  },
];

export default async function HomePage() {
  const user = isSupabaseConfigured() ? await getAuthenticatedUser() : null;
  const isAuthenticated = Boolean(user);

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/60 via-white to-slate-50 text-slate-900">
      <LandingNavbar isAuthenticated={isAuthenticated} />

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-800">
                <span className="text-amber-500" aria-hidden="true">
                  ✦
                </span>
                AI-Powered · OJT Ready
              </div>

              <div>
                <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
                  Auto<span className="text-blue-700">Narrate</span>
                </h1>
                <p className="mt-3 text-xl font-bold leading-snug text-slate-800 sm:text-2xl">
                  Your AI-Powered OJT Daily Narrative Report Generator
                </p>
              </div>

              <p className="max-w-xl text-base leading-relaxed text-slate-600">
                Turn your daily OJT activities into professional, formal
                academic narrative reports in minutes. Upload your school&apos;s
                original DOCX template, attach your activity photos, review the
                AI draft, and export a ready-to-submit document.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={isAuthenticated ? "/dashboard" : "/register"}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-blue-700 px-7 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
                >
                  {isAuthenticated ? "Open Workspace" : "Get Started Free"}
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-7 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700"
                >
                  Learn More
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroIllustration />
            </div>
          </div>

          {/* Audience / Value Strip */}
          <div className="mt-14 grid gap-4 rounded-2xl border border-blue-100 bg-white p-6 shadow-xs sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  For Students
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Create professional OJT narrative reports effortlessly.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  For Institutions
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Preserves official school DOCX formats and layouts.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Private &amp; Reliable
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Private storage, RLS isolation, and student-approved edits.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section
          id="features"
          className="border-t border-slate-100 bg-white py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                Features
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Everything you need for daily OJT documentation
              </h2>
              <p className="mt-3 text-sm text-slate-600">
                Built specifically for OJT students who want structured, accurate
                reports without fighting Word formatting every evening.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, idx) => (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/40 p-6 transition-colors hover:border-blue-200 hover:bg-blue-50/30"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-xs font-bold text-white">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="border-t border-blue-100/70 bg-gradient-to-b from-blue-50/50 to-white py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                How It Works
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                From daily notes to polished report in five steps
              </h2>
            </div>

            <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {STEPS.map((item) => (
                <li
                  key={item.step}
                  className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                    {item.step}
                  </span>
                  <h3 className="mt-3.5 text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="border-t border-slate-100 bg-white py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                FAQ
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {FAQS.map((faq) => (
                <details key={faq.q} className="group p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900">
                    <span>{faq.q}</span>
                    <span className="text-slate-400 transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>

            <div className="mt-12 rounded-2xl bg-gradient-to-r from-blue-800 to-blue-700 p-8 text-center text-white shadow-sm">
              <h3 className="text-xl font-bold">
                Ready to simplify your OJT daily narrative reports?
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm text-blue-100">
                Create your free student account and start generating accurate,
                well-formatted reports with your original DOCX template.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href={isAuthenticated ? "/dashboard" : "/register"}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-blue-800 transition-colors hover:bg-blue-50"
                >
                  {isAuthenticated ? "Go to Dashboard" : "Get Started Free"}
                </Link>
                {!isAuthenticated && (
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center justify-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                  >
                    Log In
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandIcon size="sm" />
            <div>
              <p className="text-sm font-bold text-slate-900">AutoNarrate</p>
              <p className="text-xs text-slate-500">
                AI-Powered OJT Daily Narrative Report Generator
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            <a href="#features" className="hover:text-blue-700">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-blue-700">
              How It Works
            </a>
            <a href="#faq" className="hover:text-blue-700">
              FAQ
            </a>
            <Link href="/login" className="hover:text-blue-700">
              Log In
            </Link>
            <Link href="/register" className="hover:text-blue-700">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

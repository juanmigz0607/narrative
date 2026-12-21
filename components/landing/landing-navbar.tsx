"use client";

import Link from "next/link";
import { useState } from "react";
import { BrandIcon } from "@/components/ui/brand-logo";

interface LandingNavbarProps {
  isAuthenticated: boolean;
}

export function LandingNavbar({ isAuthenticated }: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="w-full bg-white">
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandIcon size="md" />
          <span className="text-[21px] font-extrabold tracking-tight text-[#0D5BE1]">
            AutoNarrate
          </span>
        </Link>

        <nav
          className="hidden items-center gap-9 text-[15px] font-medium text-[#1E293B] md:flex"
          aria-label="Primary navigation"
        >
          <a
            href="#features"
            className="transition-colors hover:text-[#0D5BE1]"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="transition-colors hover:text-[#0D5BE1]"
          >
            How It Works
          </a>
          <a href="#faq" className="transition-colors hover:text-[#0D5BE1]">
            FAQ
          </a>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center justify-center rounded-full bg-[#0B57D0] px-6 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#0846AA]"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-6 text-sm font-semibold text-[#1E293B] transition-all hover:border-[#94A3B8] hover:bg-slate-50"
              >
                Log In
              </Link>
              <Link
                href="/register"
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#0B57D0] px-6 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#0846AA]"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 md:hidden"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {mobileOpen ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </>
            )}
          </svg>
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-100 bg-white px-5 py-4 md:hidden">
          <div className="flex flex-col space-y-2.5 text-sm font-medium text-slate-700">
            <a
              href="#features"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-blue-50"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-blue-50"
            >
              How It Works
            </a>
            <a
              href="#faq"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-blue-50"
            >
              FAQ
            </a>
            <div className="flex flex-col gap-2 pt-2">
              {isAuthenticated ? (
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 items-center justify-center rounded-full bg-[#0B57D0] px-5 text-sm font-semibold text-white"
                >
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex h-10 items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-slate-800"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-10 items-center justify-center rounded-full bg-[#0B57D0] px-5 text-sm font-semibold text-white"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

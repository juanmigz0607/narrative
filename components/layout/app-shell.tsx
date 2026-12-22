"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { getInitials } from "@/lib/utils/format";
import { BrandIcon } from "@/components/ui/brand-logo";

interface AppShellProps {
  studentName: string;
  studentEmail: string;
  isGuest?: boolean;
  children: ReactNode;
}

const SIDEBAR_STORAGE_KEY = "autonarrate.sidebar.open";
const SIDEBAR_EVENT = "autonarrate-sidebar-change";

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function getSidebarSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function getSidebarServerSnapshot(): boolean {
  return true;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/reports/new", label: "New Report" },
  { href: "/templates", label: "Templates" },
  { href: "/settings", label: "Profile Settings" },
];

function NavIcon({
  href,
  active,
}: {
  href: string;
  active: boolean;
}) {
  const cls = `h-4 w-4 shrink-0 ${
    active ? "text-[#1D63ED]" : "text-slate-400 group-hover:text-slate-600"
  }`;

  if (href === "/dashboard") {
    return (
      <svg
        className={cls}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="9" rx="1" />
        <rect x="14" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="12" width="7" height="9" rx="1" />
        <rect x="3" y="16" width="7" height="5" rx="1" />
      </svg>
    );
  }

  if (href === "/reports/new") {
    return (
      <svg
        className={cls}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="12" y1="18" x2="12" y2="12" />
        <line x1="9" y1="15" x2="15" y2="15" />
      </svg>
    );
  }

  if (href === "/templates") {
    return (
      <svg
        className={cls}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18" />
        <path d="M9 21V9" />
      </svg>
    );
  }

  return (
    <svg
      className={cls}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export function AppShell({
  studentName,
  studentEmail,
  isGuest = false,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const sidebarOpen = useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    getSidebarServerSnapshot
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  function updateSidebarOpen(next: boolean) {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event(SIDEBAR_EVENT));
    } catch {
      // Ignore storage errors in restricted browser contexts.
    }
  }

  const initials = getInitials(studentName, studentEmail);
  const displayName = studentName.trim() || "Student";
  const accountLabel = isGuest ? "Guest session" : studentEmail;

  async function handleLogout() {
    if (
      isGuest &&
      !window.confirm(
        "You are signed in as a guest. Signing out will permanently lose access to your reports unless you save your account first. Sign out anyway?"
      )
    ) {
      return;
    }
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-dvh w-full max-w-full bg-[#F8FAFF] lg:flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden transition-[width] duration-200 ease-out lg:flex lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200/80 lg:bg-white ${
          sidebarOpen ? "lg:w-64" : "lg:w-[72px]"
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-slate-200/80 ${
            sidebarOpen ? "justify-between gap-2 pl-5 pr-3" : "justify-center px-2"
          }`}
        >
          <Link
            href="/dashboard"
            title="AutoNarrate"
            className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-90"
          >
            <BrandIcon size="sm" />
            {sidebarOpen && (
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold tracking-tight">
                  <span className="text-[#0F172A]">Auto</span>
                  <span className="text-[#1D63ED]">Narrate</span>
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  OJT Report Workspace
                </p>
              </div>
            )}
          </Link>

          {sidebarOpen && (
            <button
              type="button"
              onClick={() => updateSidebarOpen(false)}
              aria-label="Close sidebar"
              title="Close sidebar"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition-colors hover:border-blue-200 hover:bg-[#EEF4FF] hover:text-[#1D63ED] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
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
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 3v18" />
                <path d="m16 15-3-3 3-3" />
              </svg>
            </button>
          )}
        </div>

        <nav
          className={`flex-1 space-y-1 py-4 ${sidebarOpen ? "px-3" : "px-2.5"}`}
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={sidebarOpen ? undefined : item.label}
                aria-label={sidebarOpen ? undefined : item.label}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center rounded-xl text-sm font-medium transition-colors ${
                  sidebarOpen
                    ? "gap-3 px-3 py-2.5"
                    : "mx-auto h-10 w-10 justify-center"
                } ${
                  active
                    ? "bg-[#EEF4FF] text-[#1D63ED] ring-1 ring-blue-100/80"
                    : "text-slate-600 hover:bg-[#F8FAFF] hover:text-slate-900"
                }`}
              >
                <NavIcon href={item.href} active={active} />
                {sidebarOpen && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/80 p-3">
          {sidebarOpen ? (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200/70 bg-[#F8FAFF] px-3 py-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF4FF] text-xs font-semibold text-[#1D63ED] ring-1 ring-blue-100">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {accountLabel}
                </p>
              </div>
            </div>
          ) : (
            <div
              title={displayName}
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF4FF] text-xs font-semibold text-[#1D63ED] ring-1 ring-blue-100"
            >
              {initials}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Show navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:border-blue-200 hover:bg-[#EEF4FF] hover:text-[#1D63ED] lg:hidden"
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
                {mobileMenuOpen ? (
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

            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => updateSidebarOpen(true)}
                aria-label="Show sidebar"
                title="Show sidebar"
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition-colors hover:border-blue-200 hover:bg-[#EEF4FF] hover:text-[#1D63ED] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 lg:inline-flex"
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
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M9 3v18" />
                  <path d="m14 9 3 3-3 3" />
                </svg>
              </button>
            )}

            <Link
              href="/dashboard"
              className="flex items-center gap-2 lg:hidden"
            >
              <BrandIcon size="sm" />
              <span className="text-[15px] font-bold tracking-tight">
                <span className="text-[#0F172A]">Auto</span>
                <span className="text-[#1D63ED]">Narrate</span>
              </span>
            </Link>
            <span className="hidden items-center rounded-full border border-blue-100 bg-[#EEF4FF] px-3 py-1 text-xs font-medium text-[#1D63ED] lg:inline-flex">
              OJT Daily Narrative Workspace
            </span>
          </div>

          {/* Account / Profile Menu */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setAccountMenuOpen((prev) => !prev);
              }}
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              className="flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-left transition-colors hover:border-blue-200 hover:bg-blue-50/40 sm:gap-2.5 sm:pr-3"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF4FF] text-xs font-semibold text-[#1D63ED] ring-1 ring-blue-100">
                {initials}
              </span>
              <span className="hidden max-w-[140px] truncate text-sm font-medium text-slate-800 sm:block">
                {displayName}
              </span>
              <svg
                className="h-4 w-4 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {accountMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  aria-hidden="true"
                  onClick={() => setAccountMenuOpen(false)}
                />
                <div
                  role="menu"
                  className="absolute right-0 z-30 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200/80 bg-white py-1.5 shadow-lg shadow-slate-900/5"
                >
                  <div className="border-b border-slate-100 px-3.5 py-2">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {accountLabel}
                    </p>
                  </div>
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-3.5 py-2.5 text-sm text-slate-700 hover:bg-[#EEF4FF] hover:text-[#1D63ED]"
                  >
                    Profile Settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={loggingOut}
                    onClick={handleLogout}
                    className="block w-full px-3.5 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    {loggingOut ? "Signing out..." : "Sign out"}
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <>
            <div
              className="fixed inset-0 top-16 z-10 bg-slate-900/20 backdrop-blur-[1px] lg:hidden"
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-20 border-b border-slate-200/80 bg-white px-4 py-3 shadow-sm lg:hidden">
              <nav className="space-y-1" aria-label="Mobile navigation">
                {NAV_ITEMS.map((item) => {
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`group flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-[#EEF4FF] text-[#1D63ED]"
                          : "text-slate-600 hover:bg-[#F8FAFF] hover:text-slate-900"
                      }`}
                    >
                      <NavIcon href={item.href} active={active} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </>
        )}

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

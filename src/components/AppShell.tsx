"use client";

import {
  Archive,
  BarChart3,
  BookX,
  FolderTree,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/AppContext";
import { BrandMark } from "@/components/BrandMark";
import { LoginScreen } from "@/components/LoginScreen";
import { useTheme } from "@/components/ThemeProvider";
import type { JobRole } from "@/types/domain";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/create", label: "Start Mock", icon: PlusCircle },
  { href: "/remix", label: "Weakness Drill", icon: Sparkles },
  { href: "/mistakes", label: "Mistakes", icon: BookX },
  { href: "/roadmap", label: "Roadmap", icon: FolderTree },
  { href: "/vault", label: "History & Bank", icon: Archive },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const {
    loading,
    user,
    activeRole,
    setActiveRole,
    refreshBootstrap,
    logout,
  } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] dark:bg-[#0B1220]">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0A224E] dark:text-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-[#1557C0]" />
          Loading InterviewGoal...
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const isTestRunner = pathname?.startsWith("/test");
  if (isTestRunner) {
    return <>{children}</>;
  }

  const activeNav =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href)
    ) ?? NAV_ITEMS[0];

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refreshBootstrap();
    setRefreshing(false);
  };

  const renderSidebarBody = (onNavigate?: () => void) => (
    <>
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <Link href="/" onClick={onNavigate}>
          <BrandMark />
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Role Switcher */}
      <div className="border-b border-slate-200 p-3 dark:border-slate-800">
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Track
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
          {(["QuantDeveloper", "SDE/SWE"] as JobRole[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setActiveRole(role)}
              className={`rounded-lg py-1.5 transition ${
                activeRole === role
                  ? "bg-[#1557C0] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#0A224E] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {role === "QuantDeveloper" ? "QuantDev" : "SDE/SWE"}
            </button>
          ))}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#0A224E] dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[#1557C0] dark:text-sky-300" : ""
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Signed-in User Bar */}
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-bold text-[#0A224E] dark:text-white">
              <span className="truncate">{user.username}</span>
              {user.isAdmin && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#FFF3EE] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                  <Shield className="h-2.5 w-2.5" />
                  Admin
                </span>
              )}
            </div>
            <div className="text-[11px] font-medium text-[#0CA84B]">
              {activeRole}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              void logout();
            }}
            title="Sign Out"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-[#F2541B] dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] text-[#0A224E] dark:bg-[#0B1220] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            role="button"
            tabIndex={0}
            aria-label="Close menu overlay"
            onClick={() => setMobileMenuOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setMobileMenuOpen(false);
            }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            {renderSidebarBody(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/" className="shrink-0 lg:hidden">
              <BrandMark compact />
            </Link>
            <h1 className="truncate text-sm font-bold text-[#0A224E] dark:text-white sm:text-base">
              {pathname?.startsWith("/analysis")
                ? "Mock Analysis"
                : activeNav.label}
            </h1>
            <span className="hidden rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300 sm:inline-block">
              {activeRole}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-md bg-[#EEF4FF] px-2 py-1 text-[11px] font-bold text-[#1557C0] sm:hidden dark:bg-[#1557C0]/20 dark:text-sky-300">
              {activeRole === "QuantDeveloper" ? "Quant" : "SWE"}
            </span>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              title="Refresh data"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

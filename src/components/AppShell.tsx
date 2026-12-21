"use client";

import {
  Archive,
  BarChart3,
  BookX,
  CalendarClock,
  FolderTree,
  Loader2,
  LogOut,
  Moon,
  PlusCircle,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/AppContext";
import { LoginScreen } from "@/components/LoginScreen";
import { useTheme } from "@/components/ThemeProvider";
import type { JobRole } from "@/types/domain";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard & Analytics", icon: BarChart3 },
  { href: "/roadmap", label: "Roadmap & Topic Bank", icon: FolderTree },
  { href: "/daily", label: "Daily Mock", icon: CalendarClock },
  { href: "/create", label: "Create Mock", icon: PlusCircle },
  { href: "/remix", label: "Remix Weaknesses", icon: Sparkles },
  { href: "/mistakes", label: "Mistake Notebook", icon: BookX },
  { href: "/vault", label: "Mock History & Vault", icon: Archive },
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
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

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4 dark:border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">InterviewGoal</div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cloudflare D1 CBT
            </div>
          </div>
        </div>

        {/* Role Switcher */}
        <div className="border-b border-slate-200 p-3 dark:border-slate-800">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Target Role
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-[11px] font-semibold dark:bg-slate-800">
            {(["QuantDeveloper", "SDE/SWE"] as JobRole[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setActiveRole(role)}
                className={`rounded-md py-1.5 transition ${
                  activeRole === role
                    ? "bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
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
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Signed-in User Bar */}
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-bold">
                <span className="truncate">{user.username}</span>
                {user.isAdmin && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Shield className="h-2.5 w-2.5" />
                    Admin
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-500">
                Active: {activeRole}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200 hover:text-rose-600 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 font-bold lg:hidden"
            >
              <Terminal className="h-4 w-4 text-indigo-600" />
              <span>InterviewGoal</span>
            </Link>
            <h1 className="hidden text-sm font-semibold text-slate-800 dark:text-slate-100 lg:block">
              {pathname?.startsWith("/analysis")
                ? "Post-Test Analysis Report"
                : activeNav.label}
            </h1>
            <span className="hidden rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 sm:inline-block">
              {activeRole}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 lg:hidden">
              {(["QuantDeveloper", "SDE/SWE"] as JobRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setActiveRole(role)}
                  className={`rounded px-2 py-1 text-[10px] font-bold ${
                    activeRole === role
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {role === "QuantDeveloper" ? "Quant" : "SWE"}
                </button>
              ))}
              {NAV_ITEMS.slice(0, 6).map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    className={`rounded-md p-1.5 ${
                      active
                        ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300"
                        : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </Link>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              title="Sync latest data from Cloudflare D1"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>

            <Link
              href="/daily"
              className="hidden items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 sm:inline-flex"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Daily Mock
            </Link>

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

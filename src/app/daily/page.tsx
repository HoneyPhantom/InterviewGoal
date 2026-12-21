"use client";

import {
  CalendarClock,
  CheckCircle2,
  FileJson,
  Loader2,
  Play,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { getQuestionTitle } from "@/lib/presets";
import type { MockTest } from "@/types/domain";

export default function DailyMockPage() {
  const router = useRouter();
  const { user, activeRole, questions, mocks, refreshBootstrap } = useApp();
  const [importOpen, setImportOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        activeRole === "SDE/SWE" ? q.forSwe : q.forQuant
      ),
    [questions, activeRole]
  );

  const dailyDates = useMemo(() => {
    const set = new Set<string>();
    for (const q of roleQuestions) {
      if (q.dailyDate) set.add(q.dailyDate);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [roleQuestions]);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const activeDailyDate = selectedDate || dailyDates[0] || null;

  const dailyQuestions = useMemo(() => {
    if (!activeDailyDate) return [];
    return roleQuestions.filter((q) => q.dailyDate === activeDailyDate);
  }, [roleQuestions, activeDailyDate]);

  const pastDailyAttempts = useMemo(
    () =>
      mocks.filter(
        (m) =>
          m.role === activeRole &&
          m.mode === "daily" &&
          m.dailyDate === activeDailyDate
      ),
    [mocks, activeRole, activeDailyDate]
  );

  const handleStartDaily = async () => {
    if (!activeDailyDate || dailyQuestions.length === 0) return;
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          mode: "daily",
          dailyDate: activeDailyDate,
          timeLimitMinutes: Math.max(10, dailyQuestions.length * 7),
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to start Daily Mock");
      }
      await refreshBootstrap();
      router.push(`/test?id=${encodeURIComponent(data.mock.id)}`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to start Daily Mock"
      );
      setLaunching(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-bold">
              {activeRole} Daily Mock (Admin Drop)
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Automatically built from the newly added Question Bank questions by{" "}
            <code className="font-mono">admin</code>. Users can attend anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dailyDates.length > 1 && (
            <select
              value={activeDailyDate || ""}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
            >
              {dailyDates.map((d) => (
                <option key={d} value={d}>
                  Drop: {d}
                </option>
              ))}
            </select>
          )}
          {user?.isAdmin && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <FileJson className="h-3.5 w-3.5" />
              Admin: Publish Daily Drop
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {dailyQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <Sparkles className="mx-auto h-8 w-8 text-indigo-500" />
          <h3 className="mt-2 text-sm font-bold">
            No Daily Drop Yet for {activeRole}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {user?.isAdmin
              ? "Click 'Admin: Publish Daily Drop' above to add today's newly curated questions."
              : "Admin hasn't published a Daily Mock drop for this role yet. You can still create unlimited custom mocks!"}
          </p>
          <Link
            href="/create"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Create Custom Mock
          </Link>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                Daily Drop: {activeDailyDate}
              </span>
              <h3 className="mt-1.5 text-base font-bold">
                {dailyQuestions.length} Newly Added {activeRole} Questions
              </h3>
              <p className="text-xs text-slate-500">
                Suggested Time: {Math.max(10, dailyQuestions.length * 7)} mins •
                1-call Gemini grading on completion
              </p>
            </div>

            <button
              type="button"
              disabled={launching}
              onClick={handleStartDaily}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {launching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Start Daily Mock
            </button>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {dailyQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold">
                    #{idx + 1}. {getQuestionTitle(q)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {q.topic} • {q.difficulty}
                  </div>
                </div>
                {q.attemptCount > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {q.lastScore ?? q.avgScore}/100
                  </span>
                )}
              </div>
            ))}
          </div>

          {pastDailyAttempts.length > 0 && (
            <div className="pt-2">
              <div className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                Your Attempts on {activeDailyDate}
              </div>
              <div className="flex flex-wrap gap-2">
                {pastDailyAttempts.map((m) => (
                  <Link
                    key={m.id}
                    href={
                      m.status === "evaluated" || m.status === "submitted"
                        ? `/analysis?id=${encodeURIComponent(m.id)}`
                        : `/test?id=${encodeURIComponent(m.id)}`
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-950"
                  >
                    {m.status === "evaluated"
                      ? `Score: ${m.overallScore}/100 (View Report)`
                      : "Resume Attempt"}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ImportQuestionsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={refreshBootstrap}
      />
    </div>
  );
}

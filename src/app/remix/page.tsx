"use client";

import {
  CheckSquare,
  Clock,
  Flag,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  Square,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { getRemixEligibleQuestions } from "@/lib/analytics";
import { getQuestionTitle } from "@/lib/presets";
import type { MockLevel, MockTest } from "@/types/domain";

export default function RemixPage() {
  const router = useRouter();
  const { activeRole, questions, analyses, refreshBootstrap } = useApp();

  const { eligible, bottom30Topics } = useMemo(
    () => getRemixEligibleQuestions(questions, analyses, activeRole),
    [questions, analyses, activeRole]
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(eligible.slice(0, 5).map((q) => q.id))
  );
  const [mockLevel, setMockLevel] = useState<MockLevel>("Mixed");
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(30);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleLaunchRemix = async () => {
    const picked = Array.from(selectedIds).filter((id) =>
      eligible.some((q) => q.id === id)
    );
    const idsToRun =
      picked.length > 0 ? picked : eligible.slice(0, 5).map((q) => q.id);
    if (idsToRun.length === 0) return;

    setLaunching(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          mode: "remix_retry",
          questionIds: idsToRun,
          questionCount: idsToRun.length,
          timeLimitMinutes,
          mockLevel,
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to launch remix");
      }
      await refreshBootstrap();
      router.push(`/test?id=${encodeURIComponent(data.mock.id)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to launch remix");
      setLaunching(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold">
          {activeRole} Adaptive Weakness Remix
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Pulls {activeRole} questions with Score &lt;= 60/100 (6/10), Flagged
          Difficult, Bottom 30% Topics, or Overtime &amp; Weak attempts.
        </p>
        {bottom30Topics.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              Bottom 30% Topics:
            </span>
            {bottom30Topics.map((t) => (
              <span
                key={t}
                className="rounded-full bg-rose-100 px-2 py-0.5 font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {eligible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Sparkles className="mx-auto h-8 w-8 text-indigo-500" />
          <h3 className="mt-2 text-sm font-bold">
            No {activeRole} Weaknesses Eligible Yet
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Complete and grade a mock test (or flag difficult questions) to
            populate your adaptive remix pool.
          </p>
          <Link
            href="/create"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Create a Mock Test
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                Eligible Questions ({eligible.length}) • {selectedIds.size}{" "}
                selected
              </h3>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(new Set(eligible.map((q) => q.id)))
                  }
                  className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="text-slate-500 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {eligible.map((q) => {
                const checked = selectedIds.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => toggleId(q.id)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                      checked
                        ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
                        : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="pt-0.5">
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold">
                          {getQuestionTitle(q)}
                        </span>
                        <span className="font-mono text-xs font-bold text-rose-600 tabular-nums dark:text-rose-400">
                          {q.lastScore ?? q.avgScore}/100
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {q.topic} • {q.difficulty}
                        </span>
                        {q.flaggedDifficult && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <Flag className="h-2.5 w-2.5" /> Flagged
                          </span>
                        )}
                        {q.reasons.map((r) => (
                          <span
                            key={r}
                            className="rounded border border-slate-200 px-1.5 py-0.5 text-slate-500 dark:border-slate-700"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="flex items-center gap-1.5 text-sm font-bold">
                <RefreshCw className="h-4 w-4 text-indigo-600" />
                Weakness Retry Drill Settings
              </h3>

              <div className="grid grid-cols-4 gap-1.5">
                {(["Easy", "Medium", "Hard", "Mixed"] as MockLevel[]).map(
                  (lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setMockLevel(lvl)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold ${
                        mockLevel === lvl
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {lvl}
                    </button>
                  )
                )}
              </div>

              <div>
                <label className="mb-1 flex justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Strict Timer (min)
                  </span>
                  <span className="font-mono text-indigo-600">
                    {timeLimitMinutes} min
                  </span>
                </label>
                <input
                  type="range"
                  min={5}
                  max={120}
                  step={5}
                  value={timeLimitMinutes}
                  onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <button
                type="button"
                disabled={launching || selectedIds.size === 0}
                onClick={handleLaunchRemix}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                {launching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting Retry Drill...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Launch Retry Drill ({selectedIds.size} Qs)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

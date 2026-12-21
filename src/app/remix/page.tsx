"use client";

import {
  CheckSquare,
  Clock,
  Flag,
  Loader2,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Square,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { getRemixEligibleQuestions } from "@/lib/analytics";
import { getQuestionTitle } from "@/lib/presets";
import type { DifficultyLevel, MockTest } from "@/types/domain";

const ALL_DIFFS: DifficultyLevel[] = ["Easy", "Medium", "Hard"];

export default function RemixPage() {
  const router = useRouter();
  const { activeRole, questions, analyses, refreshBootstrap } = useApp();

  const { eligible, bottom30Topics } = useMemo(
    () => getRemixEligibleQuestions(questions, analyses, activeRole),
    [questions, analyses, activeRole]
  );

  const [selectedDiffs, setSelectedDiffs] = useState<DifficultyLevel[]>([
    "Easy",
    "Medium",
    "Hard",
  ]);
  const [questionCount, setQuestionCount] = useState(5);
  const [manualSelection, setManualSelection] = useState<Set<string> | null>(
    null
  );
  const [timeLimitOverride, setTimeLimitOverride] = useState<number | null>(
    null
  );
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const diffCounts = useMemo(() => {
    const counts: Record<DifficultyLevel, number> = {
      Easy: 0,
      Medium: 0,
      Hard: 0,
    };
    for (const q of eligible) {
      counts[q.difficulty] += 1;
    }
    return counts;
  }, [eligible]);

  const filteredEligible = useMemo(
    () => eligible.filter((q) => selectedDiffs.includes(q.difficulty)),
    [eligible, selectedDiffs]
  );

  const maxCount = Math.max(1, Math.min(40, filteredEligible.length));
  const clampedCount = Math.min(questionCount, maxCount);

  const autoPickedIds = useMemo(
    () => new Set(filteredEligible.slice(0, clampedCount).map((q) => q.id)),
    [filteredEligible, clampedCount]
  );

  const activeSelection = useMemo(() => {
    if (!manualSelection) return autoPickedIds;
    const valid = new Set(
      filteredEligible
        .filter((q) => manualSelection.has(q.id))
        .map((q) => q.id)
    );
    return valid;
  }, [manualSelection, autoPickedIds, filteredEligible]);

  const finalQuestionIds = useMemo(() => {
    if (manualSelection) {
      return Array.from(activeSelection).slice(0, 40);
    }
    return filteredEligible.slice(0, clampedCount).map((q) => q.id);
  }, [manualSelection, activeSelection, filteredEligible, clampedCount]);

  const suggestedMinutes = useMemo(() => {
    const idSet = new Set(finalQuestionIds);
    const total = filteredEligible
      .filter((q) => idSet.has(q.id))
      .reduce((sum, q) => sum + (q.solveTimeMinutes || 10), 0);
    return Math.min(180, Math.max(10, total));
  }, [finalQuestionIds, filteredEligible]);

  const timeLimitMinutes = timeLimitOverride ?? suggestedMinutes;

  const toggleDifficulty = (diff: DifficultyLevel) => {
    setSelectedDiffs((prev) => {
      if (prev.includes(diff)) {
        return prev.length > 1 ? prev.filter((d) => d !== diff) : prev;
      }
      return [...prev, diff];
    });
  };

  const applyRangePreset = (diffs: DifficultyLevel[]) => {
    setSelectedDiffs(diffs);
    setManualSelection(null);
    setTimeLimitOverride(null);
  };

  const toggleId = (id: string) => {
    const base = new Set(activeSelection);
    if (base.has(id)) base.delete(id);
    else base.add(id);
    setManualSelection(base);
    setTimeLimitOverride(null);
  };

  const handleLaunchRemix = async () => {
    if (finalQuestionIds.length === 0) return;
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          mode: "remix_retry",
          difficulties: selectedDiffs,
          questionIds: finalQuestionIds,
          questionCount: finalQuestionIds.length,
          timeLimitMinutes,
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to start remix");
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
        <h2 className="text-lg font-bold text-[#0A224E] dark:text-white">
          {activeRole} Weakness Remix
        </h2>
        {bottom30Topics.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-[#F2541B]">Weakest Topics:</span>
            {bottom30Topics.map((t) => (
              <span
                key={t}
                className="rounded-full bg-[#FFF3EE] px-2.5 py-0.5 font-semibold text-[#C83D0B] dark:bg-[#F2541B]/20 dark:text-orange-300"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-4 py-3 text-sm font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          {error}
        </div>
      )}

      {eligible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <Sparkles className="mx-auto h-8 w-8 text-[#1557C0]" />
          <h3 className="mt-2 text-base font-bold text-[#0A224E] dark:text-white">
            No Weaknesses Flagged Yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Finish and grade a mock test first to unlock your weakness drill.
          </p>
          <Link
            href="/create"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E]"
          >
            Create Mock
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
                Matching Pool ({filteredEligible.length}) •{" "}
                <span className="text-[#1557C0] dark:text-sky-300">
                  {finalQuestionIds.length} in mock
                </span>
              </h3>
              <div className="flex gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setManualSelection(null)}
                  className="text-[#1557C0] hover:underline dark:text-sky-300"
                >
                  Auto-pick ({clampedCount})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setManualSelection(
                      new Set(filteredEligible.map((q) => q.id))
                    )
                  }
                  className="text-slate-600 hover:underline dark:text-slate-300"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setManualSelection(new Set())}
                  className="text-slate-500 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            {filteredEligible.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
                No weak questions in this difficulty range. Select more levels
                on the right.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredEligible.map((q) => {
                  const checked = activeSelection.has(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => toggleId(q.id)}
                      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                        checked
                          ? "border-[#1557C0] bg-[#EEF4FF]/60 dark:bg-[#1557C0]/15"
                          : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <div className="pt-0.5">
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-[#1557C0] dark:text-sky-300" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#0A224E] dark:text-white">
                            {getQuestionTitle(q)}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#F2541B] tabular-nums">
                            {q.lastScore ?? q.avgScore}/100
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {q.topic} • {q.difficulty} • ~{q.solveTimeMinutes}m
                          </span>
                          {q.flaggedDifficult && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#FFF3EE] px-2 py-0.5 font-semibold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                              <Flag className="h-3 w-3" /> Flagged
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#0A224E] dark:text-white">
                  <SlidersHorizontal className="h-4 w-4 text-[#1557C0]" />
                  Remix Configuration
                </h3>
                <div className="flex gap-1 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => applyRangePreset(["Easy", "Medium"])}
                    className="rounded-md border border-slate-200 px-2 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Easy–Med
                  </button>
                  <button
                    type="button"
                    onClick={() => applyRangePreset(["Medium", "Hard"])}
                    className="rounded-md border border-slate-200 px-2 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Med–Hard
                  </button>
                  <button
                    type="button"
                    onClick={() => applyRangePreset(["Easy", "Medium", "Hard"])}
                    className="rounded-md border border-slate-200 px-2 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    All
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                  Difficulty Range
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {ALL_DIFFS.map((lvl) => {
                    const active = selectedDiffs.includes(lvl);
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => toggleDifficulty(lvl)}
                        className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                          active
                            ? "border-[#1557C0] bg-[#1557C0] text-white"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {lvl} ({diffCounts[lvl]})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-600 dark:text-slate-300">
                    Number of Questions
                  </span>
                  <span className="font-mono text-[#1557C0] dark:text-sky-300">
                    {manualSelection
                      ? `${finalQuestionIds.length} manual`
                      : `${clampedCount} / ${filteredEligible.length}`}
                  </span>
                </div>
                <input
                  type="range"
                  disabled={
                    filteredEligible.length === 0 || manualSelection !== null
                  }
                  min={1}
                  max={maxCount}
                  value={clampedCount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setQuestionCount(val);
                    setTimeLimitOverride(null);
                  }}
                  className="w-full disabled:opacity-40"
                />
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {[5, 10, 15, 20]
                    .filter((n) => n <= filteredEligible.length)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setManualSelection(null);
                          setQuestionCount(n);
                          setTimeLimitOverride(null);
                        }}
                        className={`rounded-lg border px-2.5 py-1 ${
                          !manualSelection && clampedCount === n
                            ? "border-[#1557C0] bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {n} Qs
                      </button>
                    ))}
                  {filteredEligible.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualSelection(null);
                        setQuestionCount(filteredEligible.length);
                        setTimeLimitOverride(null);
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 dark:border-slate-700"
                    >
                      All ({filteredEligible.length})
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex justify-between text-xs font-bold">
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <Clock className="h-3.5 w-3.5" />
                    Timer (minutes)
                  </span>
                  <span className="font-mono text-[#1557C0] dark:text-sky-300">
                    {timeLimitMinutes} min
                    {timeLimitOverride !== null && (
                      <button
                        type="button"
                        onClick={() => setTimeLimitOverride(null)}
                        className="ml-2 underline"
                      >
                        Reset
                      </button>
                    )}
                  </span>
                </label>
                <input
                  type="range"
                  min={5}
                  max={180}
                  step={5}
                  value={timeLimitMinutes}
                  onChange={(e) => setTimeLimitOverride(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <button
                type="button"
                disabled={launching || finalQuestionIds.length === 0}
                onClick={handleLaunchRemix}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1557C0] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#10469E] disabled:opacity-50"
              >
                {launching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting Remix...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Remix Mock ({finalQuestionIds.length} Qs)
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

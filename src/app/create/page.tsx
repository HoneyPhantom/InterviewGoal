"use client";

import {
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  Database,
  FileJson,
  Layers,
  Loader2,
  Lock,
  Play,
  SlidersHorizontal,
  Sparkles,
  Square,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AdminDailyScheduler } from "@/components/AdminDailyScheduler";
import { useApp } from "@/components/AppContext";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { WeaknessDrillPanel } from "@/components/WeaknessDrillPanel";
import { getRemixEligibleQuestions } from "@/lib/analytics";
import {
  formatCountdown,
  formatReleaseTimestamp,
} from "@/lib/daily-schedule";
import { getQuestionTitle } from "@/lib/presets";
import { getLeavesForRole } from "@/lib/roadmap";
import type { DifficultyLevel, MockTest } from "@/types/domain";

const ALL_DIFFS: DifficultyLevel[] = ["Easy", "Medium", "Hard"];
type StartMockTab = "custom" | "daily" | "weakness";

function CreateMockContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const modeTab: StartMockTab =
    modeParam === "daily"
      ? "daily"
      : modeParam === "weakness"
        ? "weakness"
        : "custom";
  const setModeTab = (next: StartMockTab) => {
    const href =
      next === "daily"
        ? "/create?mode=daily"
        : next === "weakness"
          ? "/create?mode=weakness"
          : "/create";
    router.replace(href, { scroll: false });
  };

  const {
    user,
    activeRole,
    questions,
    mocks,
    analyses,
    nextDailyDropByRole,
    refreshBootstrap,
  } = useApp();
  const [importOpen, setImportOpen] = useState(false);

  const nextDailyDrop = nextDailyDropByRole[activeRole] ?? null;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const autoRefreshedReleaseRef = useRef<string | null>(null);

  // Live countdown & automatic unlock refresh at exact release timestamp (e.g., 4:00:00 PM)
  useEffect(() => {
    if (!nextDailyDrop?.releaseAt) return;
    const targetMs = Date.parse(nextDailyDrop.releaseAt);
    if (Number.isNaN(targetMs)) return;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      if (
        current >= targetMs &&
        autoRefreshedReleaseRef.current !== nextDailyDrop.releaseAt
      ) {
        autoRefreshedReleaseRef.current = nextDailyDrop.releaseAt;
        void refreshBootstrap();
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [nextDailyDrop?.releaseAt, refreshBootstrap]);

  const roleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        activeRole === "SDE/SWE" ? q.forSwe : q.forQuant
      ),
    [questions, activeRole]
  );

  const weaknessCount = useMemo(
    () => getRemixEligibleQuestions(questions, analyses, activeRole).eligible.length,
    [questions, analyses, activeRole]
  );

  // Daily Mock data
  const dailyDates = useMemo(() => {
    const set = new Set<string>();
    for (const q of roleQuestions) {
      if (q.dailyDate) set.add(q.dailyDate);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [roleQuestions]);

  const [selectedDailyDate, setSelectedDailyDate] = useState<string | null>(
    null
  );
  const activeDailyDate =
    selectedDailyDate && dailyDates.includes(selectedDailyDate)
      ? selectedDailyDate
      : dailyDates[0] || null;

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

  const [dailyTimeLimit, setDailyTimeLimit] = useState<number | null>(null);
  const dailySuggestedMinutes = useMemo(
    () =>
      Math.max(
        10,
        dailyQuestions.reduce((sum, q) => sum + (q.solveTimeMinutes || 10), 0)
      ),
    [dailyQuestions]
  );
  const resolvedDailyMinutes = dailyTimeLimit ?? dailySuggestedMinutes;

  // Custom Mock state
  const availableLeaves = useMemo(() => {
    const roleLeaves = getLeavesForRole(activeRole);
    const counts = new Map<string, number>();
    for (const q of roleQuestions) {
      counts.set(q.topicId, (counts.get(q.topicId) ?? 0) + 1);
    }
    return roleLeaves
      .map((l) => ({ ...l, count: counts.get(l.id) ?? 0 }))
      .filter((l) => l.count > 0);
  }, [activeRole, roleQuestions]);

  const [title, setTitle] = useState("");
  const [selectedDiffs, setSelectedDiffs] = useState<DifficultyLevel[]>([
    "Easy",
    "Medium",
    "Hard",
  ]);
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [manualSelection, setManualSelection] = useState<Set<string>>(new Set());
  const [useManualPick, setUseManualPick] = useState(false);
  const [questionCount, setQuestionCount] = useState(5);
  const [timeLimitOverride, setTimeLimitOverride] = useState<number | null>(
    null
  );

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchingPool = useMemo(() => {
    return roleQuestions.filter((q) => {
      if (
        selectedTopicIds.length > 0 &&
        !selectedTopicIds.includes(q.topicId)
      ) {
        return false;
      }
      if (!selectedDiffs.includes(q.difficulty)) {
        return false;
      }
      return true;
    });
  }, [roleQuestions, selectedTopicIds, selectedDiffs]);

  const toggleDiff = (diff: DifficultyLevel) => {
    setSelectedDiffs((prev) => {
      if (prev.includes(diff)) {
        return prev.length > 1 ? prev.filter((d) => d !== diff) : prev;
      }
      return [...prev, diff];
    });
  };

  const toggleTopicId = (tid: string) => {
    setSelectedTopicIds((prev) =>
      prev.includes(tid) ? prev.filter((t) => t !== tid) : [...prev, tid]
    );
  };

  const toggleManualId = (id: string) => {
    setManualSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const effectiveCount = useManualPick
    ? manualSelection.size
    : Math.min(questionCount, Math.max(0, matchingPool.length));

  const activeCustomSubset = useMemo(() => {
    if (useManualPick) {
      return matchingPool.filter((q) => manualSelection.has(q.id));
    }
    return matchingPool.slice(0, effectiveCount);
  }, [useManualPick, matchingPool, manualSelection, effectiveCount]);

  const suggestedCustomMinutes = useMemo(
    () =>
      Math.max(
        5,
        activeCustomSubset.reduce(
          (sum, q) => sum + (q.solveTimeMinutes || 10),
          0
        )
      ),
    [activeCustomSubset]
  );

  const timeLimitMinutes = timeLimitOverride ?? suggestedCustomMinutes;

  const targetMinutesPerQ = (
    timeLimitMinutes / Math.max(1, effectiveCount)
  ).toFixed(1);

  const handleStartCustomMock = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          role: activeRole,
          mode: "create",
          difficulties: selectedDiffs,
          topicIds: selectedTopicIds.length > 0 ? selectedTopicIds : undefined,
          questionIds: useManualPick ? Array.from(manualSelection) : undefined,
          questionCount: effectiveCount,
          timeLimitMinutes,
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to start mock test");
      }
      await refreshBootstrap();
      router.push(`/test?id=${encodeURIComponent(data.mock.id)}`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to create mock test"
      );
      setCreating(false);
    }
  };

  const handleStartDailyMock = async () => {
    if (!activeDailyDate || dailyQuestions.length === 0) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          mode: "daily",
          dailyDate: activeDailyDate,
          timeLimitMinutes: resolvedDailyMinutes,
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
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header & Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-bold text-[#0A224E] dark:text-white">
            Start {activeRole} Mock
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {roleQuestions.length} questions ready in {activeRole} bank
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setModeTab("custom")}
              className={`rounded-lg px-3.5 py-2 transition ${
                modeTab === "custom"
                  ? "bg-[#1557C0] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#0A224E] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Custom Mock
            </button>
            <button
              type="button"
              onClick={() => setModeTab("daily")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                modeTab === "daily"
                  ? "bg-[#F2541B] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#0A224E] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Daily Mock ({dailyQuestions.length})
            </button>
            <button
              type="button"
              onClick={() => setModeTab("weakness")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                modeTab === "weakness"
                  ? "bg-[#0CA84B] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#0A224E] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Weakness Drill ({weaknessCount})
            </button>
          </div>

          {user?.isAdmin && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1557C0]/30 bg-[#EEF4FF] px-3.5 py-2 text-xs font-bold text-[#1557C0] hover:bg-[#1557C0]/15 dark:border-[#1557C0]/40 dark:bg-[#1557C0]/20 dark:text-sky-300"
            >
              <FileJson className="h-3.5 w-3.5" />
              Add Questions
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-4 py-3 text-sm font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          {error}
        </div>
      )}

      {modeTab === "weakness" ? (
        <WeaknessDrillPanel onSwitchToCustom={() => setModeTab("custom")} />
      ) : modeTab === "daily" ? (
        <div className="space-y-5">
          {/* Next Scheduled Daily Drop Countdown (non-leaking metadata only) */}
          {nextDailyDrop && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2541B]/35 bg-[#FFF5F0] p-4 dark:border-[#F2541B]/40 dark:bg-[#F2541B]/10">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F2541B]" />
                <div>
                  <div className="text-xs font-extrabold text-[#0A224E] dark:text-white">
                    Upcoming Daily Mock: {nextDailyDrop.dailyDate}
                    {nextDailyDrop.title ? ` — ${nextDailyDrop.title}` : ""}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-700 dark:text-orange-200">
                    {nextDailyDrop.questionCount} {activeRole} question(s) unlock
                    automatically at{" "}
                    <strong>
                      {formatReleaseTimestamp(
                        nextDailyDrop.releaseAt,
                        nextDailyDrop.timezone
                      )}
                    </strong>
                    {nextDailyDrop.timezone ? ` (${nextDailyDrop.timezone})` : ""}
                    .
                  </p>
                </div>
              </div>
              <span className="rounded-xl bg-white px-3.5 py-2 font-mono text-sm font-extrabold text-[#F2541B] shadow-2xs tabular-nums dark:bg-slate-900 dark:text-orange-300">
                {formatCountdown(nextDailyDrop.releaseAt, nowMs)}
              </span>
            </div>
          )}

          {dailyQuestions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <CalendarClock className="mx-auto h-8 w-8 text-[#F2541B]" />
              <h3 className="mt-2 text-base font-bold text-[#0A224E] dark:text-white">
                No Daily Mock Live Yet for {activeRole}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {nextDailyDrop
                  ? `The next drop unlocks automatically at ${formatReleaseTimestamp(
                      nextDailyDrop.releaseAt,
                      nextDailyDrop.timezone
                    )}.`
                  : user?.isAdmin
                    ? "Use the Admin Daily Mock Scheduler below to schedule or release a drop."
                    : "Switch to Custom Mock or Weakness Drill to practice now."}
              </p>
              <button
                type="button"
                onClick={() => setModeTab("custom")}
                className="mt-4 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E]"
              >
                Open Custom Mock
              </button>
            </div>
          ) : (
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <span className="inline-block rounded-full bg-[#FFF3EE] px-2.5 py-0.5 text-xs font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                    Daily Drop • {activeDailyDate}
                  </span>
                  <h3 className="mt-1.5 text-lg font-bold text-[#0A224E] dark:text-white">
                    {dailyQuestions.length} Questions • {resolvedDailyMinutes}{" "}
                    min
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {dailyDates.length > 1 && (
                    <select
                      value={activeDailyDate || ""}
                      onChange={(e) => setSelectedDailyDate(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
                    >
                      {dailyDates.map((d) => (
                        <option key={d} value={d}>
                          Drop: {d}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={creating}
                    onClick={handleStartDailyMock}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F2541B] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#D94612] disabled:opacity-50"
                  >
                    {creating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                    {creating ? "Starting..." : "Start Daily Mock"}
                  </button>
                </div>
              </div>

              <div className="max-w-sm">
                <label className="mb-1 flex justify-between text-xs font-semibold">
                  <span>Timer Override</span>
                  <span className="font-mono font-bold text-[#1557C0] dark:text-sky-300">
                    {resolvedDailyMinutes} min
                  </span>
                </label>
                <input
                  type="range"
                  min={10}
                  max={180}
                  step={5}
                  value={resolvedDailyMinutes}
                  onChange={(e) => setDailyTimeLimit(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {dailyQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="mr-2 font-mono text-xs font-bold text-[#1557C0] dark:text-sky-300">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-[#0A224E] dark:text-white">
                        {getQuestionTitle(q)}
                      </span>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                        <span>{q.topic}</span>
                        <span>• {q.difficulty}</span>
                        <span className="font-mono font-semibold text-[#1557C0] dark:text-sky-300">
                          • ~{q.solveTimeMinutes}m
                        </span>
                        {q.forSwe && q.forQuant && (
                          <span className="rounded bg-[#ECFDF3] px-1.5 py-0.5 text-[11px] font-semibold text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300">
                            SWE + Quant
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {pastDailyAttempts.length > 0 && (
                <div className="pt-1">
                  <div className="mb-2 text-xs font-bold text-slate-500">
                    Previous Attempts ({activeDailyDate})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {pastDailyAttempts.map((m) => (
                      <Link
                        key={m.id}
                        href={
                          m.status === "evaluated"
                            ? `/analysis?id=${encodeURIComponent(m.id)}`
                            : `/test?id=${encodeURIComponent(m.id)}`
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0CA84B]" />
                        {m.status === "evaluated"
                          ? `Score: ${m.overallScore ?? 0}/100`
                          : "Resume"}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Admin Daily Mock Scheduler (insert/schedule any date + optional 4:00 PM release) */}
          {user?.isAdmin && (
            <AdminDailyScheduler onChanged={refreshBootstrap} />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0A224E] dark:text-slate-200">
                  Mock Title (Optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`${activeRole} Practice Mock`}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#0A224E] dark:text-slate-200">
                    <Layers className="h-4 w-4 text-[#1557C0]" />
                    Topics (
                    {selectedTopicIds.length === 0
                      ? "All"
                      : `${selectedTopicIds.length} selected`}
                    )
                  </span>
                  {selectedTopicIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedTopicIds([])}
                      className="text-xs font-bold text-[#1557C0] hover:underline dark:text-sky-300"
                    >
                      Clear filter
                    </button>
                  )}
                </div>
                <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto pr-1">
                  {availableLeaves.map((leaf) => {
                    const active = selectedTopicIds.includes(leaf.id);
                    return (
                      <button
                        key={leaf.id}
                        type="button"
                        onClick={() => toggleTopicId(leaf.id)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-[#1557C0] bg-[#EEF4FF] text-[#1557C0] dark:border-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
                        }`}
                      >
                        {leaf.label} ({leaf.count})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-bold text-[#0A224E] dark:text-white">
                  <SlidersHorizontal className="h-4 w-4 text-[#1557C0]" />
                  Difficulty Range &amp; Timing
                </span>
                <div className="flex gap-1.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setSelectedDiffs(["Easy", "Medium"])}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Easy–Med
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDiffs(["Medium", "Hard"])}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Med–Hard
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDiffs(["Easy", "Medium", "Hard"])}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {ALL_DIFFS.map((lvl) => {
                  const active = selectedDiffs.includes(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => toggleDiff(lvl)}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        active
                          ? "border-[#1557C0] bg-[#1557C0] text-white"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold">
                    <span>Questions</span>
                    <span className="font-mono text-[#1557C0] dark:text-sky-300">
                      {effectiveCount} / {matchingPool.length}
                    </span>
                  </label>
                  <input
                    type="range"
                    disabled={useManualPick || matchingPool.length === 0}
                    min={1}
                    max={Math.max(1, Math.min(40, matchingPool.length))}
                    value={Math.min(
                      questionCount,
                      Math.max(1, Math.min(40, matchingPool.length))
                    )}
                    onChange={(e) => {
                      const count = Number(e.target.value);
                      setQuestionCount(count);
                      setTimeLimitOverride(null);
                    }}
                    className="w-full disabled:opacity-40"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Time Limit
                    </span>
                    <span className="font-mono text-[#1557C0] dark:text-sky-300">
                      {timeLimitMinutes} min ({targetMinutesPerQ}m/Q)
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
                    onChange={(e) =>
                      setTimeLimitOverride(Number(e.target.value))
                    }
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0A224E] dark:text-white">
                  <Database className="h-4 w-4 text-[#1557C0]" />
                  Matching Pool ({matchingPool.length})
                </h3>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={useManualPick}
                    onChange={(e) => setUseManualPick(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Manual pick
                </label>
              </div>

              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {matchingPool.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">
                    No questions match these filters.
                  </p>
                ) : (
                  matchingPool.map((q) => {
                    const picked = manualSelection.has(q.id);
                    return (
                      <div
                        key={q.id}
                        onClick={() => useManualPick && toggleManualId(q.id)}
                        className={`flex items-start gap-2.5 p-3 text-xs ${
                          useManualPick
                            ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                            : ""
                        }`}
                      >
                        {useManualPick && (
                          <div className="pt-0.5">
                            {picked ? (
                              <CheckSquare className="h-4 w-4 text-[#1557C0]" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-[#0A224E] dark:text-white">
                            {getQuestionTitle(q)}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                            <span>{q.topic}</span>
                            <span>• {q.difficulty}</span>
                            <span className="font-mono font-semibold text-[#1557C0] dark:text-sky-300">
                              • ~{q.solveTimeMinutes}m
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                disabled={
                  creating ||
                  matchingPool.length === 0 ||
                  (useManualPick && manualSelection.size === 0)
                }
                onClick={handleStartCustomMock}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1557C0] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#10469E] disabled:opacity-50"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting Exam...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Mock ({effectiveCount} Qs)
                  </>
                )}
              </button>
            </div>
          </div>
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

export default function CreateMockPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#1557C0]" />
          Loading...
        </div>
      }
    >
      <CreateMockContent />
    </Suspense>
  );
}

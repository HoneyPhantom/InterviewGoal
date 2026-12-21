"use client";

import {
  Activity,
  AlertTriangle,
  Award,
  BookX,
  CalendarClock,
  CheckCircle2,
  Flame,
  PlusCircle,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { useApp } from "@/components/AppContext";
import { MockProgressionChart } from "@/components/MockProgressionChart";
import { computeDashboardAnalytics } from "@/lib/analytics";
import type { MockTest } from "@/types/domain";

const QUADRANT_COLORS: Record<string, string> = {
  fast_and_strong: "#10b981",
  overtime_and_strong: "#0ea5e9",
  rushed_and_weak: "#f59e0b",
  overtime_and_weak: "#ef4444",
};

export default function DashboardPage() {
  const router = useRouter();
  const { activeRole, mocks, questions, analyses, refreshBootstrap } = useApp();
  const [remixingTopicId, setRemixingTopicId] = useState<string | null>(null);
  const [remixingWeakest, setRemixingWeakest] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analytics = useMemo(
    () => computeDashboardAnalytics(mocks, questions, analyses, activeRole),
    [mocks, questions, analyses, activeRole]
  );

  const handleLaunchTopicRemix = async (topicIds: string[], label?: string) => {
    if (topicIds.length === 0) return;
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          mode: "remix_retry",
          title: label,
          topicIds,
          questionCount: Math.min(8, Math.max(3, topicIds.length * 2)),
          mockLevel: "Mixed",
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to launch remix");
      }
      await refreshBootstrap();
      router.push(`/test?id=${encodeURIComponent(data.mock.id)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Remix failed");
    }
  };

  const heatmapWeeks = useMemo(() => {
    const weeks: typeof analytics.heatmap[] = [];
    for (let i = 0; i < analytics.heatmap.length; i += 7) {
      weeks.push(analytics.heatmap.slice(i, i + 7));
    }
    return weeks;
  }, [analytics]);

  const { summary } = analytics;
  const hasEvaluated = summary.evaluatedMocks > 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-bold tracking-tight">
            {activeRole} ExamGoal Readiness &amp; Error Diagnostics
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Role-scoped strengths, root-cause error breakdown, roadmap radar,
            and mock-to-mock score deltas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/daily"
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Daily Mock
          </Link>
          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Create Mock
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Average Mock Score</span>
            <Award className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tabular-nums">
              {summary.avgScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </span>
            {summary.latestScoreDelta !== null && (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  summary.latestScoreDelta >= 0
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                }`}
              >
                {summary.latestScoreDelta >= 0 ? "+" : ""}
                {summary.latestScoreDelta}
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Across {summary.evaluatedMocks} graded {activeRole} mock(s)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Accuracy (&gt; 6/10 Pass Rate)</span>
            <Target className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            {summary.avgAccuracy}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {summary.totalAttempts} total {activeRole} attempt(s)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Mistake Vault Queue</span>
            <BookX className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
            {summary.weakQuestionsCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Score &lt;= 6/10 or flagged ({summary.totalQuestionsBank} in bank)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Practice Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-amber-600 tabular-nums dark:text-amber-400">
            {summary.currentStreakDays}{" "}
            <span className="text-sm font-normal text-slate-400">day(s)</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {summary.totalMocks} total {activeRole} session(s)
          </div>
        </div>
      </div>

      {!hasEvaluated && (
        <div className="rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-6 text-center dark:border-indigo-800 dark:bg-indigo-950/20">
          <Activity className="mx-auto h-7 w-7 text-indigo-600 dark:text-indigo-400" />
          <h3 className="mt-2 text-sm font-bold">
            No Graded {activeRole} Mocks Yet
          </h3>
          <p className="mx-auto mt-1 max-w-lg text-xs text-slate-600 dark:text-slate-400">
            Take today&apos;s Daily Mock, pick a leaf topic from the Roadmap Tree,
            or assemble a custom mock. Once graded, all 8 ExamGoal charts
            populate automatically.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Link
              href="/roadmap"
              className="rounded-lg border border-indigo-300 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
            >
              Explore Roadmap Tree
            </Link>
            <Link
              href="/create"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Start a Mock
            </Link>
          </div>
        </div>
      )}

      {/* Strengths vs Priority Improvement Areas */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/10">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold">Top Strengths (&gt; 60/100)</h3>
          </div>
          {analytics.strongestTopics.length === 0 ? (
            <p className="text-xs text-slate-500">
              Complete graded mocks to reveal your strongest roadmap topics.
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.strongestTopics.map((s) => (
                <div
                  key={s.topicId}
                  className="flex items-center justify-between rounded-lg border border-emerald-200/70 bg-white px-3 py-2 text-xs dark:border-emerald-900/50 dark:bg-slate-900"
                >
                  <div>
                    <div className="font-semibold">{s.topic}</div>
                    <div className="text-[10px] text-slate-500">
                      {s.attempts} question(s) attempted
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono font-bold text-emerald-800 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                    {s.avgScore}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/30 p-5 dark:border-rose-900/50 dark:bg-rose-950/10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <h3 className="text-sm font-bold">
                Places for Improvement (Priority Focus)
              </h3>
            </div>
            {analytics.weakestTopics.length > 0 && (
              <button
                type="button"
                disabled={remixingWeakest}
                onClick={async () => {
                  setRemixingWeakest(true);
                  await handleLaunchTopicRemix(
                    analytics.weakestTopics,
                    `${activeRole} Weakest Topics Drill`
                  );
                  setRemixingWeakest(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" />
                {remixingWeakest ? "Starting..." : "Remix All Weak"}
              </button>
            )}
          </div>
          {analytics.improvementAreas.length === 0 ? (
            <p className="text-xs text-slate-500">
              No weak topics (&lt;= 65/100) detected yet for {activeRole}.
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.improvementAreas.map((w) => (
                <div
                  key={w.topicId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-rose-200/70 bg-white px-3 py-2 text-xs dark:border-rose-900/50 dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{w.topic}</div>
                    <div className="text-[10px] text-rose-600 dark:text-rose-400">
                      Top Error: {w.topMistake} • {w.attempts} attempted
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 font-mono font-bold text-rose-800 tabular-nums dark:bg-rose-950/60 dark:text-rose-300">
                      {w.avgScore}/100
                    </span>
                    <button
                      type="button"
                      disabled={remixingTopicId === w.topicId}
                      onClick={async () => {
                        setRemixingTopicId(w.topicId);
                        await handleLaunchTopicRemix(
                          [w.topicId],
                          `Fix: ${w.topic}`
                        );
                        setRemixingTopicId(null);
                      }}
                      className="rounded-md bg-indigo-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-indigo-700"
                    >
                      Drill
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mock-to-Mock Stats Progression & Delta */}
      <MockProgressionChart data={analytics.mockProgression} />

      {/* ExamGoal Error, Strength & Proficiency Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Roadmap Pillar Proficiency Radar */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold">
              {activeRole} Pillar Proficiency Radar (0–100)
            </h3>
          </div>
          <p className="mb-3 text-xs text-slate-500">
            Visualizes strong vs underdeveloped roadmap pillars across your
            attempts
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={analytics.branchRadar}>
                <PolarGrid opacity={0.35} />
                <PolarAngleAxis dataKey="branch" tick={{ fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                <Radar
                  name="Avg Score"
                  dataKey="avgScore"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.35}
                />
                <Tooltip formatter={(v: unknown) => [`${v}/100`, "Avg Score"]} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Difficulty Mastery Matrix (Easy vs Medium vs Hard) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">
            Difficulty Mastery Matrix (Easy / Medium / Hard)
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Compares Average Score (0–100) and Pass Rate (&gt; 6/10) across
            difficulty tiers
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.difficultyBreakdown}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="difficulty" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <ReferenceLine y={60} stroke="#64748b" strokeDasharray="4 4" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="avgScore"
                  name="Avg Score (0–100)"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="passRate"
                  name="Pass Rate %"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Error Root-Cause Pareto */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">Error Root-Cause Pareto Chart</h3>
          <p className="mb-3 text-xs text-slate-500">
            Identifies the 20% of mistake types causing 80% of lost marks
          </p>
          <div className="h-64 w-full">
            {analytics.mistakePareto.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No mistake tags recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={analytics.mistakePareto}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11 }}
                    allowDecimals={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="count"
                    name="Errors"
                    fill="#ef4444"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativePct"
                    name="Cumulative %"
                    stroke="#6366f1"
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 4. Error Categories Across Mocks (Stacked Trend) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">
            Error Categories Over Time (Mock by Mock)
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Track whether Conceptual Gaps or Time Pressure shrink over successive
            mocks
          </p>
          <div className="h-64 w-full">
            {analytics.mistakeTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No mock error trend yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.mistakeTrend}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar
                    dataKey="Conceptual Gap"
                    stackId="err"
                    fill="#ef4444"
                  />
                  <Bar
                    dataKey="Missed Edge Cases"
                    stackId="err"
                    fill="#f59e0b"
                  />
                  <Bar dataKey="Time Pressure" stackId="err" fill="#8b5cf6" />
                  <Bar
                    dataKey="Unclear Structure"
                    stackId="err"
                    fill="#0ea5e9"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 5. Topic Mastery Bar Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">Topic Mastery Breakdown (0–100)</h3>
          <p className="mb-3 text-xs text-slate-500">
            Green &gt; 60 mastery • Red indicates bottom 30% or &lt;= 60
          </p>
          <div className="h-64 w-full">
            {analytics.topicMastery.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Complete a mock to see topic mastery scores.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.topicMastery}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="topic" tick={{ fontSize: 9 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <ReferenceLine y={60} stroke="#64748b" strokeDasharray="4 4" />
                  <Tooltip
                    formatter={(v: unknown) => [`${v}/100`, "Avg Score"]}
                  />
                  <Bar
                    dataKey="avgScore"
                    name="Avg Score"
                    radius={[4, 4, 0, 0]}
                  >
                    {analytics.topicMastery.map((entry) => (
                      <Cell
                        key={entry.topicId}
                        fill={
                          entry.isBottom30 || entry.avgScore <= 60
                            ? "#ef4444"
                            : "#10b981"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 6. Mode Comparison (Create vs Remix vs Daily) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">
            Create vs. Daily vs. Remix Trend (0–100)
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Compares custom mocks, admin daily mocks, and weakness drills
          </p>
          <div className="h-64 w-full">
            {analytics.performanceTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No trend data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.performanceTrend}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <ReferenceLine y={60} stroke="#64748b" strokeDasharray="4 4" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="createScore"
                    name="Custom Mock"
                    stroke="#6366f1"
                    strokeWidth={2}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="dailyScore"
                    name="Daily Mock"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="remixScore"
                    name="Remix Drill"
                    stroke="#10b981"
                    strokeWidth={2}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Time vs Score Scatter + Heatmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">
            Speed vs. Accuracy Quadrant Scatter (0–100)
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Spots rushing (&lt;=100% target, &lt;=60 score) vs. overthinking
          </p>
          <div className="h-64 w-full">
            {analytics.timeVsScore.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No question timing data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis
                    type="number"
                    dataKey="timeRatioPct"
                    name="% Target Time"
                    unit="%"
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="score"
                    name="Score"
                    domain={[0, 100]}
                    tick={{ fontSize: 11 }}
                  />
                  <ZAxis range={[70, 70]} />
                  <ReferenceLine x={100} stroke="#64748b" strokeDasharray="4 4" />
                  <ReferenceLine y={60} stroke="#64748b" strokeDasharray="4 4" />
                  <Tooltip
                    formatter={(value: unknown, name: string) => [
                      name === "Score" ? `${value}/100` : `${value}%`,
                      name,
                    ]}
                  />
                  <Scatter name="Attempts" data={analytics.timeVsScore}>
                    {analytics.timeVsScore.map((item, idx) => (
                      <Cell
                        key={`${item.questionTitle}_${idx}`}
                        fill={QUADRANT_COLORS[item.quadrant] || "#6366f1"}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                Daily Practice Heatmap (16 Weeks)
              </h3>
              <p className="text-xs text-slate-500">
                {activeRole} questions practiced per day
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
              <span>Less</span>
              <span className="h-3 w-3 rounded-xs bg-slate-200 dark:bg-slate-800" />
              <span className="h-3 w-3 rounded-xs bg-emerald-200 dark:bg-emerald-900" />
              <span className="h-3 w-3 rounded-xs bg-emerald-400 dark:bg-emerald-700" />
              <span className="h-3 w-3 rounded-xs bg-emerald-600 dark:bg-emerald-500" />
              <span>More</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1.5">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((day) => {
                    const color =
                      day.count === 0
                        ? "bg-slate-200/80 dark:bg-slate-800"
                        : day.count <= 3
                          ? "bg-emerald-200 dark:bg-emerald-900"
                          : day.count <= 7
                            ? "bg-emerald-400 dark:bg-emerald-700"
                            : "bg-emerald-600 dark:bg-emerald-500";
                    return (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.count} question(s)${
                          day.avgScore !== null
                            ? ` • Avg Score ${day.avgScore}/100`
                            : ""
                        }`}
                        className={`h-4 w-4 rounded-xs transition hover:ring-2 hover:ring-indigo-500 ${color}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

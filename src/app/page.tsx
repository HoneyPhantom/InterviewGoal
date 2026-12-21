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
  Pie,
  PieChart,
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
import { ImprovementGuide } from "@/components/ImprovementGuide";
import { PeriodProgressionChart } from "@/components/PeriodProgressionChart";
import { computeDashboardAnalytics } from "@/lib/analytics";
import type { MockTest } from "@/types/domain";

const QUADRANT_COLORS: Record<string, string> = {
  fast_and_strong: "#0CA84B",
  overtime_and_strong: "#1557C0",
  rushed_and_weak: "#FB8C59",
  overtime_and_weak: "#F2541B",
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
          difficulties: ["Easy", "Medium", "Hard"],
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
          <h2 className="text-xl font-extrabold tracking-tight text-[#0A224E] dark:text-white">
            {activeRole} Performance Overview
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {summary.totalQuestionsBank} bank questions •{" "}
            {summary.evaluatedMocks} completed mocks
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/create?mode=daily"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F2541B]/30 bg-[#FFF5F0] px-4 py-2 text-xs font-bold text-[#F2541B] hover:bg-[#F2541B]/15 dark:bg-[#F2541B]/20 dark:text-orange-300"
          >
            <CalendarClock className="h-4 w-4" />
            Daily Mock
          </Link>
          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#10469E]"
          >
            <PlusCircle className="h-4 w-4" />
            Create Mock
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-4 py-3 text-sm font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          {error}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Average Score</span>
            <Award className="h-4 w-4 text-[#1557C0]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#0A224E] tabular-nums dark:text-white">
              {summary.avgScore}
              <span className="text-sm font-medium text-slate-400">/100</span>
            </span>
            {summary.latestScoreDelta !== null && (
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                  summary.latestScoreDelta >= 0
                    ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                    : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                }`}
              >
                {summary.latestScoreDelta >= 0 ? "+" : ""}
                {summary.latestScoreDelta}
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.evaluatedMocks} graded mock(s)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Accuracy (&gt; 60%)</span>
            <Target className="h-4 w-4 text-[#0CA84B]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#0CA84B] tabular-nums">
            {summary.avgAccuracy}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.totalAttempts} question attempt(s)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Weak Queue</span>
            <BookX className="h-4 w-4 text-[#F2541B]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#F2541B] tabular-nums">
            {summary.weakQuestionsCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Score &le; 60 or flagged
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Streak</span>
            <Flame className="h-4 w-4 text-[#F2541B]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#0A224E] tabular-nums dark:text-white">
            {summary.currentStreakDays}{" "}
            <span className="text-sm font-medium text-slate-400">day(s)</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.totalMocks} total mock(s)
          </div>
        </div>
      </div>

      {!hasEvaluated && (
        <div className="rounded-2xl border border-dashed border-[#1557C0]/40 bg-[#EEF4FF]/60 p-7 text-center dark:bg-[#1557C0]/10">
          <Activity className="mx-auto h-7 w-7 text-[#1557C0]" />
          <h3 className="mt-2 text-base font-bold text-[#0A224E] dark:text-white">
            Take Your First {activeRole} Mock
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Once you complete and grade a mock, all charts and weak-area tools
            populate here automatically.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              href="/roadmap"
              className="rounded-xl border border-[#1557C0]/30 bg-white px-4 py-2 text-xs font-bold text-[#1557C0] hover:bg-slate-50 dark:bg-slate-900 dark:text-sky-300"
            >
              Browse Topic Roadmap
            </Link>
            <Link
              href="/create"
              className="rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E]"
            >
              Create Mock
            </Link>
          </div>
        </div>
      )}

      {/* Strengths vs Priority Improvement Areas */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#0CA84B]/30 bg-white p-5 shadow-2xs dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#0CA84B]" />
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              Top Strengths
            </h3>
          </div>
          {analytics.strongestTopics.length === 0 ? (
            <p className="text-sm text-slate-500">
              No topic above 60/100 yet.
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.strongestTopics.map((s) => (
                <div
                  key={s.topicId}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950"
                >
                  <div>
                    <div className="font-semibold text-[#0A224E] dark:text-white">
                      {s.topic}
                    </div>
                    <div className="text-xs text-slate-500">
                      {s.attempts} attempt(s)
                    </div>
                  </div>
                  <span className="rounded-full bg-[#ECFDF3] px-3 py-0.5 font-mono text-xs font-bold text-[#0CA84B] tabular-nums dark:bg-[#0CA84B]/20 dark:text-emerald-300">
                    {s.avgScore}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#F2541B]/30 bg-white p-5 shadow-2xs dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#F2541B]" />
              <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
                Priority Improvement Areas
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
                    `${activeRole} Weakest Topics`
                  );
                  setRemixingWeakest(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F2541B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D94612] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {remixingWeakest ? "Starting..." : "Drill All Weak"}
              </button>
            )}
          </div>
          {analytics.improvementAreas.length === 0 ? (
            <p className="text-sm text-slate-500">
              No weak topics (&le; 65/100) right now.
            </p>
          ) : (
            <div className="space-y-2">
              {analytics.improvementAreas.map((w) => (
                <div
                  key={w.topicId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#0A224E] dark:text-white">
                      {w.topic}
                    </div>
                    <div className="text-xs text-[#F2541B]">
                      Top Error: {w.topMistake} • {w.attempts} attempt(s)
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-[#FFF3EE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F2541B] tabular-nums dark:bg-[#F2541B]/20 dark:text-orange-300">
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
                      className="rounded-lg bg-[#1557C0] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#10469E]"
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

      {/* Week / Month / Year / Mock Progression & Net Deltas */}
      <PeriodProgressionChart
        mocks={mocks}
        analyses={analyses}
        role={activeRole}
      />

      {/* ExamGoal Diagnostic Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Roadmap Pillar Proficiency Radar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#1557C0]" />
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              Topic Pillar Radar
            </h3>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={analytics.branchRadar}>
                <PolarGrid opacity={0.35} />
                <PolarAngleAxis dataKey="branch" tick={{ fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                <Radar
                  name="Avg Score"
                  dataKey="avgScore"
                  stroke="#1557C0"
                  fill="#1557C0"
                  fillOpacity={0.28}
                />
                <Tooltip formatter={(v: unknown) => [`${v}/100`, "Avg Score"]} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Difficulty Mastery Matrix */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-base font-bold text-[#0A224E] dark:text-white">
            Difficulty Mastery (Easy / Medium / Hard)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.difficultyBreakdown}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="difficulty" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <ReferenceLine y={60} stroke="#64748b" strokeDasharray="4 4" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="avgScore"
                  name="Avg Score"
                  fill="#1557C0"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="passRate"
                  name="Pass Rate %"
                  fill="#0CA84B"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Error Root-Cause Pareto */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-base font-bold text-[#0A224E] dark:text-white">
            Error Root-Cause Pareto
          </h3>
          <div className="h-64 w-full">
            {analytics.mistakePareto.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No mistakes recorded yet.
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
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="count"
                    name="Errors"
                    fill="#F2541B"
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativePct"
                    name="Cumulative %"
                    stroke="#1557C0"
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 4. Error Categories Over Time */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-base font-bold text-[#0A224E] dark:text-white">
            Error Trend Across Mocks
          </h3>
          <div className="h-64 w-full">
            {analytics.mistakeTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No mock error trend yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.mistakeTrend}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="Conceptual Gap"
                    stackId="err"
                    fill="#F2541B"
                  />
                  <Bar
                    dataKey="Missed Edge Cases"
                    stackId="err"
                    fill="#FB8C59"
                  />
                  <Bar dataKey="Time Pressure" stackId="err" fill="#1557C0" />
                  <Bar
                    dataKey="Unclear Structure"
                    stackId="err"
                    fill="#0A224E"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 5. All Errors Pie Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              All Errors Breakdown (Pie Chart)
            </h3>
            <span className="rounded-full bg-[#FFF3EE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
              {analytics.summary.totalErrorsCount} errors
            </span>
          </div>
          <div className="h-64 w-full">
            {analytics.errorPie.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No errors recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.errorPie}
                    dataKey="count"
                    nameKey="category"
                    cx="50%"
                    cy="46%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {analytics.errorPie.map((slice) => (
                      <Cell key={slice.category} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown, _name: unknown, item: unknown) => {
                      const payload = (item as { payload?: { pct?: number } })
                        ?.payload;
                      return [`${value} Q(s) (${payload?.pct ?? 0}%)`, "Errors"];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* 6. Mode Comparison */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-base font-bold text-[#0A224E] dark:text-white">
            Custom vs. Daily vs. Remix Trend
          </h3>
          <div className="h-64 w-full">
            {analytics.performanceTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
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
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="createScore"
                    name="Custom Mock"
                    stroke="#1557C0"
                    strokeWidth={2}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="dailyScore"
                    name="Daily Mock"
                    stroke="#F2541B"
                    strokeWidth={2}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="remixScore"
                    name="Remix Drill"
                    stroke="#0CA84B"
                    strokeWidth={2}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Vertical Stacked Topic Mastery & Strength Breakdown ("down and down") */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              Topic Strength Breakdown (All Practiced Topics)
            </h3>
            <p className="text-xs text-slate-500">
              Stacked vertically with your average score Strength (0–100) per topic
            </p>
          </div>
          <span className="rounded-full bg-[#EEF4FF] px-3 py-1 font-mono text-xs font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
            {analytics.topicMastery.length} Topics
          </span>
        </div>

        {analytics.topicMastery.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            Complete a mock to see per-topic Strength scores.
          </div>
        ) : (
          <div className="space-y-2.5">
            {analytics.topicMastery.map((item, idx) => {
              const strong = !item.isBottom30 && item.avgScore > 60;
              return (
                <div
                  key={item.topicId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-6 shrink-0 font-mono text-xs font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <span className="truncate text-sm font-bold text-[#0A224E] dark:text-white">
                        {item.topic}
                      </span>
                      {item.weakCount > 0 && (
                        <span className="rounded-full bg-[#FFF3EE] px-2 py-0.5 text-[11px] font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                          {item.weakCount} weak
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-xs text-slate-500">
                        {item.attempts} Q(s)
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-extrabold tabular-nums ${
                          strong
                            ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                            : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                        }`}
                      >
                        Strength {item.avgScore}/100
                      </span>
                      <button
                        type="button"
                        disabled={remixingTopicId === item.topicId}
                        onClick={async () => {
                          setRemixingTopicId(item.topicId);
                          await handleLaunchTopicRemix(
                            [item.topicId],
                            `Drill: ${item.topic}`
                          );
                          setRemixingTopicId(null);
                        }}
                        className="rounded-lg bg-[#1557C0] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-50"
                      >
                        {remixingTopicId === item.topicId ? "..." : "Drill"}
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        strong ? "bg-[#0CA84B]" : "bg-[#F2541B]"
                      }`}
                      style={{
                        width: `${Math.max(0, Math.min(100, item.avgScore))}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Time vs Score Scatter + Heatmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-base font-bold text-[#0A224E] dark:text-white">
            Speed vs. Accuracy Quadrant
          </h3>
          <div className="h-64 w-full">
            {analytics.timeVsScore.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No timing data yet.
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
                  <ZAxis range={[75, 75]} />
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
                        fill={QUADRANT_COLORS[item.quadrant] || "#1557C0"}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              Practice Heatmap (16 Weeks)
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>Less</span>
              <span className="h-3 w-3 rounded-xs bg-slate-200 dark:bg-slate-800" />
              <span className="h-3 w-3 rounded-xs bg-[#0CA84B]/30" />
              <span className="h-3 w-3 rounded-xs bg-[#0CA84B]/65" />
              <span className="h-3 w-3 rounded-xs bg-[#0CA84B]" />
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
                          ? "bg-[#0CA84B]/35"
                          : day.count <= 7
                            ? "bg-[#0CA84B]/70"
                            : "bg-[#0CA84B]";
                    return (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.count} question(s)${
                          day.avgScore !== null
                            ? ` • Avg Score ${day.avgScore}/100`
                            : ""
                        }`}
                        className={`h-4 w-4 rounded-xs transition hover:ring-2 hover:ring-[#1557C0] ${color}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Actionable Self-Improvement Guide */}
      <ImprovementGuide variant="dashboard" />
    </div>
  );
}

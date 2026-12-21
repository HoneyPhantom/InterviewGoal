"use client";

import { CalendarDays, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  computePeriodAnalytics,
  type PeriodPoint,
  type PeriodTimeframe,
} from "@/lib/analytics";
import type { AnalysisReport, JobRole, MockTest } from "@/types/domain";

const TIMEFRAME_TABS: Array<{ id: PeriodTimeframe; label: string }> = [
  { id: "week", label: "Current Week" },
  { id: "month", label: "Current Month" },
  { id: "year", label: "Current Year" },
  { id: "mocks", label: "By Mock" },
];

export function PeriodProgressionChart({
  mocks,
  analyses,
  role,
}: {
  mocks: MockTest[];
  analyses: AnalysisReport[];
  role: JobRole;
}) {
  const [period, setPeriod] = useState<PeriodTimeframe>("week");

  const periodData = useMemo(
    () => computePeriodAnalytics(mocks, analyses, role, period),
    [mocks, analyses, role, period]
  );

  const { points, summary, periodLabel } = periodData;
  const hasAnyScore = points.some((p) => p.overallScore !== null);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#1557C0]" />
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              Score, Accuracy &amp; Error Changes — {periodLabel}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Track score deltas (+Δ / -Δ), questions solved, and errors made
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
          {TIMEFRAME_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPeriod(t.id)}
              className={`rounded-lg px-3 py-1.5 transition ${
                period === t.id
                  ? "bg-[#1557C0] text-white shadow-2xs"
                  : "text-slate-600 hover:text-[#0A224E] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-[11px] font-semibold text-slate-500">Mocks</div>
          <div className="font-mono text-base font-extrabold text-[#0A224E] tabular-nums dark:text-white">
            {summary.mocksCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-[11px] font-semibold text-slate-500">
            Solved Qs
          </div>
          <div className="font-mono text-base font-extrabold text-[#1557C0] tabular-nums dark:text-sky-300">
            {summary.questionsSolved}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-[11px] font-semibold text-slate-500">
            Avg Score
          </div>
          <div className="font-mono text-base font-extrabold text-[#0A224E] tabular-nums dark:text-white">
            {summary.avgScore}/100
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-[11px] font-semibold text-slate-500">
            Accuracy
          </div>
          <div className="font-mono text-base font-extrabold text-[#0CA84B] tabular-nums">
            {summary.avgAccuracy}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-[11px] font-semibold text-slate-500">Errors</div>
          <div className="font-mono text-base font-extrabold text-[#F2541B] tabular-nums">
            {summary.errorsCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-[11px] font-semibold text-slate-500">
            Net Change
          </div>
          <div
            className={`inline-flex items-center gap-1 font-mono text-base font-extrabold tabular-nums ${
              summary.netScoreDelta === null
                ? "text-slate-400"
                : summary.netScoreDelta >= 0
                  ? "text-[#0CA84B]"
                  : "text-[#F2541B]"
            }`}
          >
            {summary.netScoreDelta !== null ? (
              <>
                {summary.netScoreDelta >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {summary.netScoreDelta >= 0 ? "+" : ""}
                {summary.netScoreDelta}
              </>
            ) : (
              "—"
            )}
          </div>
        </div>
      </div>

      <div className="h-72 w-full">
        {!hasAnyScore && summary.mocksCount === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            No {role} activity recorded in {periodLabel.toLowerCase()} yet.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={points}
              margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                yAxisId="score"
                domain={[0, 100]}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                yAxisId="delta"
                orientation="right"
                domain={[-100, 100]}
                tick={{ fontSize: 10 }}
              />
              <ReferenceLine
                yAxisId="score"
                y={60}
                stroke="#64748b"
                strokeDasharray="4 4"
              />
              <ReferenceLine yAxisId="delta" y={0} stroke="#94a3b8" />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as PeriodPoint;
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                      <div className="font-bold text-[#0A224E] dark:text-white">
                        {pt.fullTitle}
                      </div>
                      <div className="mt-1 space-y-0.5 font-mono tabular-nums">
                        <div>
                          Score:{" "}
                          <strong className="text-[#1557C0] dark:text-sky-300">
                            {pt.overallScore !== null
                              ? `${pt.overallScore}/100`
                              : "—"}
                          </strong>{" "}
                          {pt.overallScore !== null && pt.scoreDelta !== 0
                            ? `(${pt.scoreDelta >= 0 ? "+" : ""}${pt.scoreDelta})`
                            : ""}
                        </div>
                        <div>
                          Accuracy:{" "}
                          <strong className="text-[#0CA84B]">
                            {pt.accuracyPercent !== null
                              ? `${pt.accuracyPercent}%`
                              : "—"}
                          </strong>
                        </div>
                        <div>
                          Mocks: <strong>{pt.mocksCount}</strong> • Solved:{" "}
                          <strong>{pt.questionsSolved}</strong>
                        </div>
                        <div>
                          Errors:{" "}
                          <strong className="text-[#F2541B]">
                            {pt.errorsCount}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                yAxisId="delta"
                dataKey="scoreDelta"
                name="Score Δ"
                barSize={18}
                radius={[4, 4, 0, 0]}
              >
                {points.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={
                      entry.scoreDelta >= 0
                        ? "rgba(12, 168, 75, 0.35)"
                        : "rgba(242, 84, 27, 0.35)"
                    }
                  />
                ))}
              </Bar>
              <Line
                yAxisId="score"
                type="monotone"
                dataKey="overallScore"
                name="Avg Score"
                stroke="#1557C0"
                strokeWidth={2.5}
                dot={{ r: 4 }}
                connectNulls
              />
              <Line
                yAxisId="score"
                type="monotone"
                dataKey="accuracyPercent"
                name="Accuracy %"
                stroke="#0CA84B"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

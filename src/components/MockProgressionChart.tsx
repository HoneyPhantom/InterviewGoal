"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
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
import type { MockProgressionPoint } from "@/lib/analytics";

export function MockProgressionChart({
  data,
  title = "Mock-to-Mock Stats Change",
  subtitle = "Tracks Overall Score (0–100), Accuracy %, and Score Delta (+Δ / -Δ vs previous mock)",
}: {
  data: MockProgressionPoint[];
  title?: string;
  subtitle?: string;
}) {
  const latest = data.length > 0 ? data[data.length - 1] : null;
  const first = data.length > 0 ? data[0] : null;
  const netGain =
    latest && first && data.length > 1
      ? latest.overallScore - first.overallScore
      : null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>

        {latest && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-slate-800 dark:bg-slate-950">
              <span className="text-slate-500">Latest Score: </span>
              <strong className="font-mono tabular-nums">
                {latest.overallScore}/100
              </strong>
            </div>

            {data.length > 1 && (
              <div
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono font-semibold tabular-nums ${
                  latest.scoreDelta >= 0
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                }`}
              >
                {latest.scoreDelta >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                Last Δ: {latest.scoreDelta >= 0 ? "+" : ""}
                {latest.scoreDelta} pts
              </div>
            )}

            {netGain !== null && (
              <div
                className={`rounded-lg px-2.5 py-1 font-mono font-semibold tabular-nums ${
                  netGain >= 0
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                    : "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                }`}
              >
                Net Change (#1→#{data.length}): {netGain >= 0 ? "+" : ""}
                {netGain} pts
              </div>
            )}
          </div>
        )}
      </div>

      <div className="h-72 w-full">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            Complete and grade at least 1 mock test to visualize your stats
            progression.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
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
                  const pt = payload[0].payload as MockProgressionPoint;
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                      <div className="font-bold">{pt.fullTitle}</div>
                      <div className="mb-1.5 text-[10px] text-slate-500">
                        {pt.date} • {pt.attemptedCount}/{pt.totalQuestions}{" "}
                        attempted
                      </div>
                      <div className="space-y-0.5 font-mono tabular-nums">
                        <div>
                          Score:{" "}
                          <strong className="text-indigo-600 dark:text-indigo-400">
                            {pt.overallScore}/100
                          </strong>{" "}
                          ({pt.scoreDelta >= 0 ? "+" : ""}
                          {pt.scoreDelta} vs prev)
                        </div>
                        <div>
                          Accuracy:{" "}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {pt.accuracyPercent}%
                          </strong>{" "}
                          ({pt.accuracyDelta >= 0 ? "+" : ""}
                          {pt.accuracyDelta}%)
                        </div>
                        <div>Avg Time/Q: {pt.avgTimePerQuestionSec}s</div>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                yAxisId="delta"
                dataKey="scoreDelta"
                name="Score Change (Δ vs Prev)"
                barSize={24}
                radius={[4, 4, 0, 0]}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.mockId}
                    fill={
                      entry.scoreDelta >= 0
                        ? "rgba(16, 185, 129, 0.35)"
                        : "rgba(239, 68, 68, 0.35)"
                    }
                  />
                ))}
              </Bar>
              <Line
                yAxisId="score"
                type="monotone"
                dataKey="overallScore"
                name="Overall Score (0–100)"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
              <Line
                yAxisId="score"
                type="monotone"
                dataKey="accuracyPercent"
                name="Accuracy %"
                stroke="#10b981"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

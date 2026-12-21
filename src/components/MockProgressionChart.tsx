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
  title = "Mock-to-Mock Progression",
  subtitle = "Score (0–100), Accuracy %, and change (+Δ / -Δ)",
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
            {title}
          </h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>

        {latest && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950">
              <span className="text-slate-500">Latest: </span>
              <strong className="font-mono text-[#0A224E] tabular-nums dark:text-white">
                {latest.overallScore}/100
              </strong>
            </div>

            {data.length > 1 && (
              <div
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-mono font-bold tabular-nums ${
                  latest.scoreDelta >= 0
                    ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                    : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                }`}
              >
                {latest.scoreDelta >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {latest.scoreDelta >= 0 ? "+" : ""}
                {latest.scoreDelta} pts
              </div>
            )}

            {netGain !== null && (
              <div
                className={`rounded-lg px-3 py-1.5 font-mono font-bold tabular-nums ${
                  netGain >= 0
                    ? "bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                    : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                }`}
              >
                Net: {netGain >= 0 ? "+" : ""}
                {netGain} pts
              </div>
            )}
          </div>
        )}
      </div>

      <div className="h-72 w-full">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            Finish a mock test to track score progression.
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
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                      <div className="font-bold text-[#0A224E] dark:text-white">
                        {pt.fullTitle}
                      </div>
                      <div className="mb-1.5 text-[11px] text-slate-500">
                        {pt.date} • {pt.attemptedCount}/{pt.totalQuestions}{" "}
                        attempted
                      </div>
                      <div className="space-y-0.5 font-mono tabular-nums">
                        <div>
                          Score:{" "}
                          <strong className="text-[#1557C0] dark:text-sky-300">
                            {pt.overallScore}/100
                          </strong>{" "}
                          ({pt.scoreDelta >= 0 ? "+" : ""}
                          {pt.scoreDelta})
                        </div>
                        <div>
                          Accuracy:{" "}
                          <strong className="text-[#0CA84B] dark:text-emerald-300">
                            {pt.accuracyPercent}%
                          </strong>
                        </div>
                        <div>Avg Time/Q: {pt.avgTimePerQuestionSec}s</div>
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
                barSize={24}
                radius={[4, 4, 0, 0]}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.mockId}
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
                name="Overall Score"
                stroke="#1557C0"
                strokeWidth={2.5}
                dot={{ r: 4 }}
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
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

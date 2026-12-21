"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Flag,
  Layers,
  ListChecks,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Cell,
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
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { formatDuration, getQuestionTitle } from "@/lib/presets";
import type {
  AnalysisReport,
  MockTest,
  QuestionEvaluation,
  QuestionRecord,
  TimeQuadrant,
} from "@/types/domain";

type TabKey = "overview" | "quadrant" | "review";
type ReviewFilter = "all" | "weak" | "flagged" | "overtime" | "unattempted";

const QUADRANT_META: Record<
  TimeQuadrant,
  {
    label: string;
    subtitle: string;
    rule: string;
    cardClass: string;
    badgeClass: string;
    dotColor: string;
  }
> = {
  fast_and_strong: {
    label: "Fast & Strong",
    subtitle: "Optimal mastery & speed",
    rule: "Time <= Target AND Score > 6/10",
    cardClass:
      "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30",
    badgeClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200",
    dotColor: "#10b981",
  },
  overtime_and_strong: {
    label: "Overtime & Strong",
    subtitle: "Accurate, needs speed",
    rule: "Time > Target AND Score > 6/10",
    cardClass:
      "border-sky-200 bg-sky-50/60 dark:border-sky-900/60 dark:bg-sky-950/30",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200",
    dotColor: "#0ea5e9",
  },
  rushed_and_weak: {
    label: "Rushed & Weak",
    subtitle: "Careless / shallow pass",
    rule: "Time <= Target AND Score <= 6/10",
    cardClass:
      "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/30",
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200",
    dotColor: "#f59e0b",
  },
  overtime_and_weak: {
    label: "Overtime & Weak",
    subtitle: "Conceptual gap / bottleneck",
    rule: "Time > Target AND Score <= 6/10",
    cardClass:
      "border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30",
    badgeClass:
      "bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200",
    dotColor: "#ef4444",
  },
};

export function AnalysisReportView({ mockId }: { mockId: string }) {
  const router = useRouter();
  const {
    mocks: cachedMocks,
    questions: cachedQuestions,
    analyses: cachedAnalyses,
    refreshBootstrap,
    patchQuestionLocal,
  } = useApp();

  const [mock, setMock] = useState<MockTest | null>(null);
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(
    null
  );
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [retryingGrade, setRetryingGrade] = useState(false);
  const [launchingRemix, setLaunchingRemix] = useState(false);

  const loadAll = useCallback(
    async (forceRemote = false) => {
      try {
        let m = !forceRemote
          ? cachedMocks.find((x) => x.id === mockId) || null
          : null;
        let a = !forceRemote
          ? cachedAnalyses.find((x) => x.mockId === mockId) || null
          : null;
        let qs: QuestionRecord[] = [];

        if (m && a) {
          const qMap = new Map(cachedQuestions.map((q) => [q.id, q]));
          qs = m.questionIds
            .map((id) => qMap.get(id))
            .filter((q): q is QuestionRecord => Boolean(q));
        } else {
          const res = await fetch(`/api/mocks/${encodeURIComponent(mockId)}`);
          const data = (await res.json()) as {
            mock?: MockTest;
            questions?: QuestionRecord[];
            analysis?: AnalysisReport | null;
            error?: string;
          };
          if (!res.ok || !data.mock) {
            throw new Error(data.error || "Failed to load analysis");
          }
          m = data.mock;
          qs = data.questions || [];
          a = data.analysis ?? null;
        }

        if (!a) {
          router.replace(`/test?id=${encodeURIComponent(mockId)}`);
          return;
        }

        setMock(m);
        setQuestions(qs);
        setAnalysis(a);
        if (a.gradingStatus !== "graded") {
          setActiveTab("review");
        }

        const drafts: Record<string, string> = {};
        qs.forEach((q) => {
          drafts[q.id] = q.personalNote || "";
        });
        setNotesDraft(drafts);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Unable to load report");
      } finally {
        setLoading(false);
      }
    },
    [mockId, cachedMocks, cachedAnalyses, cachedQuestions, router]
  );

  useEffect(() => {
    Promise.resolve().then(() => loadAll(false));
  }, [loadAll]);

  const questionMap = useMemo(
    () => new Map(questions.map((q) => [q.id, q])),
    [questions]
  );

  const filteredEvaluations = useMemo(() => {
    if (!analysis || !mock) return [];
    return analysis.questionEvaluations.filter((ev) => {
      const st = mock.questionStates[ev.questionId];
      if (reviewFilter === "weak") return ev.scoreNormalized100 <= 60;
      if (reviewFilter === "flagged") return Boolean(st?.flaggedDifficult);
      if (reviewFilter === "overtime")
        return ev.timeSpentSeconds > ev.targetTimeSeconds;
      if (reviewFilter === "unattempted") return !ev.attempted;
      return true;
    });
  }, [analysis, mock, reviewFilter]);

  const scatterData = useMemo(() => {
    if (!analysis) return [];
    return analysis.questionEvaluations.map((ev, idx) => {
      const q = questionMap.get(ev.questionId);
      const target = Math.max(1, ev.targetTimeSeconds);
      return {
        idx: idx + 1,
        questionId: ev.questionId,
        title: q ? getQuestionTitle(q) : `Q#${idx + 1}`,
        timePct: Math.round((ev.timeSpentSeconds / target) * 100),
        timeSpentSeconds: ev.timeSpentSeconds,
        score: ev.scoreNormalized100,
        quadrant: ev.quadrant,
      };
    });
  }, [analysis, questionMap]);

  const handleSaveNote = async (questionId: string) => {
    setSavingNoteId(questionId);
    const note = notesDraft[questionId] ?? "";
    try {
      const res = await fetch(
        `/api/questions/${encodeURIComponent(questionId)}/note`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ personalNote: note }),
        }
      );
      if (res.ok) {
        patchQuestionLocal(questionId, { personalNote: note });
        setSavedNoteId(questionId);
        setTimeout(() => setSavedNoteId(null), 2000);
      }
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleRetryGrading = async () => {
    if (!mock || retryingGrade) return;
    setRetryingGrade(true);
    try {
      await fetch(`/api/mocks/${encodeURIComponent(mockId)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          remainingSeconds: mock.remainingSeconds,
          questionStates: mock.questionStates,
        }),
      });
      await refreshBootstrap();
      await loadAll(true);
    } finally {
      setRetryingGrade(false);
    }
  };

  const handleRemixWeakFromMock = async () => {
    if (!analysis || !mock) return;
    const weakIds = analysis.questionEvaluations
      .filter(
        (ev) =>
          ev.scoreNormalized100 <= 60 ||
          mock.questionStates[ev.questionId]?.flaggedDifficult
      )
      .map((ev) => ev.questionId);
    if (weakIds.length === 0) return;

    setLaunchingRemix(true);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: mock.role,
          mode: "remix_retry",
          questionIds: weakIds,
          questionCount: weakIds.length,
          mockLevel: mock.mockLevel,
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to launch remix");
      }
      await refreshBootstrap();
      router.push(`/test?id=${encodeURIComponent(data.mock.id)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Remix launch failed");
      setLaunchingRemix(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading Post-Test Evaluation Report...
      </div>
    );
  }

  if (error || !analysis || !mock) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
        {error || "Report unavailable."}
      </div>
    );
  }

  const isGraded = analysis.gradingStatus === "graded";
  const weakCount = analysis.questionEvaluations.filter(
    (ev) =>
      ev.scoreNormalized100 <= 60 ||
      mock.questionStates[ev.questionId]?.flaggedDifficult
  ).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {!isGraded && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <div className="font-bold">
                {analysis.gradingStatus === "rate_limited"
                  ? "Gemini API Rate Limit (429) — Local Self-Review Mode Active"
                  : "AI Grading Unavailable — Local Self-Review Mode Active"}
              </div>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                {analysis.gradingError || analysis.summaryFeedback} Every
                question&apos;s local <strong>Ideal Answer</strong> and{" "}
                <strong>Key Points</strong> are ready below.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={retryingGrade}
            onClick={handleRetryGrading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {retryingGrade ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Retry AI Grading (1 Call)
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {analysis.role} • {analysis.mockMode.replace("_", " ")}
            </span>
            {analysis.gradingModel && (
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Graded by {analysis.gradingModel} (1 API call)
              </span>
            )}
            <span className="text-xs text-slate-500">
              {new Date(analysis.createdAt).toLocaleString()}
            </span>
          </div>
          <h1 className="mt-1.5 text-xl font-bold">{analysis.mockTitle}</h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {analysis.summaryFeedback}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {weakCount > 0 && isGraded && (
            <button
              type="button"
              disabled={launchingRemix}
              onClick={handleRemixWeakFromMock}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Retry {weakCount} Weak Question(s)
            </button>
          )}
          <Link
            href="/vault"
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Back to Vault
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: "overview", label: "1. Scorecard & Overview", icon: Award },
            {
              id: "quadrant",
              label: "2. Time Management Quadrant",
              icon: Target,
            },
            {
              id: "review",
              label: "3. Question-by-Question Review",
              icon: Layers,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">
                Overall Score (0–100)
              </div>
              <div
                className={`mt-1 text-3xl font-extrabold tabular-nums ${
                  !isGraded
                    ? "text-amber-600"
                    : analysis.overallScore > 60
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {isGraded ? analysis.overallScore : "—"}
                <span className="text-sm font-medium text-slate-400">/100</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {isGraded ? "Pass bar > 60/100" : "Pending AI grading"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">
                Accuracy (&gt; 6/10 Rate)
              </div>
              <div className="mt-1 text-3xl font-extrabold text-indigo-600 tabular-nums dark:text-indigo-400">
                {isGraded ? `${analysis.accuracyPercent}%` : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {analysis.attemptedCount} / {analysis.totalQuestions} attempted
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">
                Time Taken vs Allotted
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                {formatDuration(analysis.totalTimeTakenSeconds)}
                <span className="text-sm font-normal text-slate-400">
                  {" "}
                  / {formatDuration(analysis.timeLimitSeconds)}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Target/Q: {formatDuration(analysis.targetTimePerQuestionSeconds)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-medium text-slate-500">
                Mistake Vault Additions
              </div>
              <div className="mt-1 text-3xl font-extrabold text-amber-600 tabular-nums dark:text-amber-400">
                {isGraded ? weakCount : "—"}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Score &lt;= 6/10 or Flagged Difficult
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm font-bold">Topic / Section Breakdown</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Topic / Section</th>
                    <th className="px-5 py-3 font-semibold">Avg Score (0–100)</th>
                    <th className="px-5 py-3 font-semibold">Attempted</th>
                    <th className="px-5 py-3 font-semibold">Avg Time / Q</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.sectionBreakdown.map((sec) => (
                    <tr key={sec.section}>
                      <td className="px-5 py-3 font-semibold">{sec.section}</td>
                      <td className="px-5 py-3 font-mono font-bold tabular-nums">
                        {isGraded ? (
                          <span
                            className={
                              sec.avgScore > 60
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }
                          >
                            {sec.avgScore}/100
                          </span>
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="px-5 py-3 tabular-nums">
                        {sec.attempted} / {sec.total}
                      </td>
                      <td className="px-5 py-3 font-mono tabular-nums">
                        {formatDuration(sec.avgTimeSeconds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "quadrant" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(
              [
                "fast_and_strong",
                "overtime_and_strong",
                "rushed_and_weak",
                "overtime_and_weak",
              ] as TimeQuadrant[]
            ).map((qKey) => {
              const meta = QUADRANT_META[qKey];
              const items = analysis.questionEvaluations.filter(
                (ev) => ev.quadrant === qKey
              );
              return (
                <div
                  key={qKey}
                  className={`rounded-xl border p-4 ${meta.cardClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">{meta.label}</h3>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {meta.subtitle} •{" "}
                        <span className="font-mono">{meta.rule}</span>
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${meta.badgeClass}`}
                    >
                      {items.length}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {items.length === 0 ? (
                      <span className="text-xs text-slate-400">
                        No questions in this quadrant.
                      </span>
                    ) : (
                      items.map((ev) => {
                        const q = questionMap.get(ev.questionId);
                        const qNum =
                          mock.questionIds.indexOf(ev.questionId) + 1;
                        return (
                          <button
                            key={ev.questionId}
                            type="button"
                            onClick={() => {
                              setFocusedQuestionId(ev.questionId);
                              setReviewFilter("all");
                              setActiveTab("review");
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs shadow-2xs transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
                          >
                            <div className="font-semibold">
                              Q#{qNum}:{" "}
                              {q ? getQuestionTitle(q).slice(0, 32) : ev.questionId}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                              Score {ev.score}/10 •{" "}
                              {formatDuration(ev.timeSpentSeconds)} /{" "}
                              {formatDuration(ev.targetTimeSeconds)}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-1 text-sm font-bold">
              Time (% of Target) vs. Score (0–100)
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              Vertical line at 100% marks Target Time; horizontal line at 60
              marks 6/10 Weakness threshold.
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  margin={{ top: 10, right: 20, bottom: 20, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis
                    type="number"
                    dataKey="timePct"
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
                  <ZAxis range={[90, 90]} />
                  <ReferenceLine x={100} stroke="#64748b" strokeDasharray="4 4" />
                  <ReferenceLine y={60} stroke="#64748b" strokeDasharray="4 4" />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    formatter={(value: unknown, name: string) => [
                      name === "Score" ? `${value}/100` : `${value}%`,
                      name,
                    ]}
                  />
                  <Scatter name="Questions" data={scatterData}>
                    {scatterData.map((entry) => (
                      <Cell
                        key={entry.questionId}
                        fill={QUADRANT_META[entry.quadrant].dotColor}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === "review" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                {
                  id: "all",
                  label: `All (${analysis.questionEvaluations.length})`,
                },
                {
                  id: "weak",
                  label: `Weak (<= 6/10) (${analysis.questionEvaluations.filter((e) => e.scoreNormalized100 <= 60).length})`,
                },
                {
                  id: "flagged",
                  label: `Flagged Difficult (${
                    analysis.questionEvaluations.filter(
                      (e) => mock.questionStates[e.questionId]?.flaggedDifficult
                    ).length
                  })`,
                },
                {
                  id: "overtime",
                  label: `Overtime (${
                    analysis.questionEvaluations.filter(
                      (e) => e.timeSpentSeconds > e.targetTimeSeconds
                    ).length
                  })`,
                },
                {
                  id: "unattempted",
                  label: `Unattempted (${
                    analysis.questionEvaluations.filter((e) => !e.attempted)
                      .length
                  })`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReviewFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  reviewFilter === f.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredEvaluations.map((ev: QuestionEvaluation) => {
            const q = questionMap.get(ev.questionId);
            const st = mock.questionStates[ev.questionId];
            const qNum = mock.questionIds.indexOf(ev.questionId) + 1;
            const qMeta = QUADRANT_META[ev.quadrant];
            const isFocused = focusedQuestionId === ev.questionId;

            const candidateAnswer =
              st?.answerMode === "code"
                ? st.answerCode.trim()
                  ? `\`\`\`${st.codeLanguage}\n${st.answerCode}\n\`\`\``
                  : ""
                : st?.answerText || "";

            return (
              <div
                key={ev.questionId}
                className={`rounded-xl border bg-white p-5 shadow-xs dark:bg-slate-900 ${
                  isFocused
                    ? "border-indigo-500 ring-2 ring-indigo-500/30"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-bold text-white dark:bg-slate-100 dark:text-slate-900">
                        Q#{qNum}
                      </span>
                      <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        {q?.topic} • {q?.difficulty}
                      </span>
                      {isGraded && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${qMeta.badgeClass}`}
                        >
                          {qMeta.label}
                        </span>
                      )}
                      {st?.flaggedDifficult && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <Flag className="h-2.5 w-2.5" />
                          Flagged
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right">
                    <div className="font-mono text-xs text-slate-500 tabular-nums">
                      <Clock className="mr-1 inline h-3.5 w-3.5" />
                      {formatDuration(ev.timeSpentSeconds)} /{" "}
                      {formatDuration(ev.targetTimeSeconds)}
                    </div>
                    <div
                      className={`rounded-lg px-3 py-1 font-mono text-base font-extrabold tabular-nums ${
                        !isGraded
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                          : ev.score > 6
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                      }`}
                    >
                      {isGraded ? `${ev.score}/10` : "Self-Review"}
                    </div>
                  </div>
                </div>

                {q && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                    <MarkdownRenderer content={q.question} />
                  </div>
                )}

                {ev.keyPoints.length > 0 && (
                  <div className="mt-3 rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-3 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-indigo-800 dark:text-indigo-300">
                      <ListChecks className="h-3.5 w-3.5" />
                      Key Points Checklist
                    </div>
                    <ul className="list-disc space-y-0.5 pl-5 text-xs text-slate-700 dark:text-slate-300">
                      {ev.keyPoints.map((kp, i) => (
                        <li key={i}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                      <span>Your Answer</span>
                      {!ev.attempted && (
                        <span className="text-rose-600">Unattempted</span>
                      )}
                    </div>
                    {candidateAnswer ? (
                      <MarkdownRenderer content={candidateAnswer} />
                    ) : (
                      <p className="text-xs italic text-slate-400">
                        No response submitted for this question.
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/10">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Local Ideal Answer
                    </div>
                    <MarkdownRenderer content={ev.idealAnswer} />
                  </div>
                </div>

                {isGraded && (
                  <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Strengths
                        </div>
                        <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-600 dark:text-slate-400">
                          {ev.strengths.length > 0 ? (
                            ev.strengths.map((s, i) => <li key={i}>{s}</li>)
                          ) : (
                            <li>None noted</li>
                          )}
                        </ul>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400">
                          <XCircle className="h-3.5 w-3.5" />
                          Missing Points
                        </div>
                        <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-600 dark:text-slate-400">
                          {ev.missingPoints.length > 0 ? (
                            ev.missingPoints.map((g, i) => <li key={i}>{g}</li>)
                          ) : (
                            <li>All key points covered!</li>
                          )}
                        </ul>
                      </div>
                    </div>

                    {ev.improvedAnswer && (
                      <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                        <div className="mb-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                          AI Improved Answer
                        </div>
                        <MarkdownRenderer content={ev.improvedAnswer} />
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Personal Note (saved to D1 per user)
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <textarea
                      rows={2}
                      value={notesDraft[ev.questionId] ?? ""}
                      onChange={(e) =>
                        setNotesDraft((prev) => ({
                          ...prev,
                          [ev.questionId]: e.target.value,
                        }))
                      }
                      placeholder="Add your own takeaway or reminder..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white p-2 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      disabled={savingNoteId === ev.questionId}
                      onClick={() => handleSaveNote(ev.questionId)}
                      className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savedNoteId === ev.questionId
                        ? "Saved!"
                        : savingNoteId === ev.questionId
                          ? "Saving..."
                          : "Save Note"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

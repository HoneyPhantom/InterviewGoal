"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  Layers,
  ListChecks,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  StickyNote,
  Target,
  User,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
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
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { formatDuration, getQuestionTitle } from "@/lib/presets";
import {
  getMistakeCategoryColor,
  type AnalysisReport,
  type MockTest,
  type QuestionEvaluation,
  type QuestionRecord,
  type RoadmapNote,
  type TimeQuadrant,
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
    subtitle: "Accurate & within target time",
    rule: "Time <= Target AND Score > 6/10",
    cardClass:
      "border-[#0CA84B]/30 bg-[#ECFDF3]/70 dark:border-[#0CA84B]/40 dark:bg-[#0CA84B]/10",
    badgeClass:
      "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300",
    dotColor: "#0CA84B",
  },
  overtime_and_strong: {
    label: "Overtime & Strong",
    subtitle: "Accurate, needs speed",
    rule: "Time > Target AND Score > 6/10",
    cardClass:
      "border-[#1557C0]/30 bg-[#EEF4FF]/70 dark:border-[#1557C0]/40 dark:bg-[#1557C0]/10",
    badgeClass:
      "bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300",
    dotColor: "#1557C0",
  },
  rushed_and_weak: {
    label: "Rushed & Weak",
    subtitle: "Too fast / shallow pass",
    rule: "Time <= Target AND Score <= 6/10",
    cardClass:
      "border-[#FB8C59]/40 bg-[#FFF8F4] dark:border-[#FB8C59]/40 dark:bg-[#FB8C59]/10",
    badgeClass:
      "bg-[#FFF3EE] text-[#D95B26] dark:bg-[#FB8C59]/20 dark:text-orange-300",
    dotColor: "#FB8C59",
  },
  overtime_and_weak: {
    label: "Overtime & Weak",
    subtitle: "Conceptual bottleneck",
    rule: "Time > Target AND Score <= 6/10",
    cardClass:
      "border-[#F2541B]/40 bg-[#FFF5F0] dark:border-[#F2541B]/40 dark:bg-[#F2541B]/10",
    badgeClass:
      "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300",
    dotColor: "#F2541B",
  },
};

export function AnalysisReportView({ mockId }: { mockId: string }) {
  const router = useRouter();
  const {
    user,
    mocks: cachedMocks,
    questions: cachedQuestions,
    analyses: cachedAnalyses,
    roadmapNotes,
    geminiConfigured,
    refreshBootstrap,
    patchQuestionLocal,
    upsertRoadmapNoteLocal,
    removeRoadmapNoteLocal,
    patchNoteViewLocal,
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
  const [expandedCommunityIds, setExpandedCommunityIds] = useState<Set<string>>(
    () => new Set()
  );
  const viewedCommunityRef = useRef<Set<string>>(new Set());
  const [retryingGrade, setRetryingGrade] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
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

  const errorPieData = useMemo(() => {
    if (!analysis) return [];
    const counts = new Map<string, number>();
    let total = 0;
    for (const ev of analysis.questionEvaluations) {
      if (ev.mistakeCategory && ev.mistakeCategory !== "None") {
        counts.set(ev.mistakeCategory, (counts.get(ev.mistakeCategory) ?? 0) + 1);
        total += 1;
      }
    }
    return Array.from(counts.entries())
      .map(([category, count], idx) => ({
        category,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
        color: getMistakeCategoryColor(category, idx),
      }))
      .sort((a, b) => b.count - a.count);
  }, [analysis]);

  const handleSaveNote = async (questionId: string) => {
    setSavingNoteId(questionId);
    const note = notesDraft[questionId] ?? "";
    try {
      const res = await fetch(
        `/api/questions/${encodeURIComponent(questionId)}/note`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ personalNote: note, role: mock?.role }),
        }
      );
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          publishedNote?: RoadmapNote | null;
          deletedNoteId?: string;
        };
        patchQuestionLocal(questionId, { personalNote: note });
        if (json.publishedNote) {
          upsertRoadmapNoteLocal(json.publishedNote);
        } else if (json.deletedNoteId) {
          removeRoadmapNoteLocal(json.deletedNoteId);
        }
        setSavedNoteId(questionId);
        setTimeout(() => setSavedNoteId(null), 2000);
      }
    } finally {
      setSavingNoteId(null);
    }
  };

  const toggleCommunityNote = async (note: RoadmapNote) => {
    const isOpen = expandedCommunityIds.has(note.id);
    setExpandedCommunityIds((prev) => {
      const next = new Set(prev);
      if (isOpen) next.delete(note.id);
      else next.add(note.id);
      return next;
    });
    if (!isOpen && !viewedCommunityRef.current.has(note.id)) {
      viewedCommunityRef.current.add(note.id);
      try {
        const res = await fetch(
          `/api/roadmap-notes/${encodeURIComponent(note.id)}/view`,
          { method: "POST" }
        );
        if (res.ok) {
          const json = (await res.json()) as { viewCount?: number };
          if (typeof json.viewCount === "number") {
            patchNoteViewLocal(note.id, json.viewCount);
          }
        }
      } catch {
        // Ignore silent view tracking failure
      }
    }
  };

  const handleRetryGrading = async () => {
    if (!mock || retryingGrade) return;
    setRetryingGrade(true);
    setRetryError(null);
    try {
      const res = await fetch(`/api/mocks/${encodeURIComponent(mockId)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          remainingSeconds: mock.remainingSeconds,
          questionStates: mock.questionStates,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        mock?: MockTest;
        analysis?: AnalysisReport;
        error?: string;
      };
      if (!res.ok || !data.analysis) {
        setRetryError(data.error || "Gemini grading request failed.");
        return;
      }
      if (data.mock) setMock(data.mock);
      setAnalysis(data.analysis);
      if (data.analysis.gradingStatus === "graded") {
        setActiveTab("review");
      } else if (data.analysis.gradingError) {
        setRetryError(data.analysis.gradingError);
      }
      await refreshBootstrap();
    } catch (err: unknown) {
      setRetryError(
        err instanceof Error ? err.message : "Network error retrying grading."
      );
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
      setError(err instanceof Error ? err.message : "Remix launch failed");
      setLaunchingRemix(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm font-medium text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#1557C0]" />
        Loading Analysis Report...
      </div>
    );
  }

  if (error || !analysis || !mock) {
    return (
      <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] p-6 text-sm font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2541B]/40 bg-[#FFF5F0] p-4 text-xs text-[#0A224E] dark:bg-[#F2541B]/15 dark:text-orange-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F2541B]" />
            <div>
              <div className="font-bold">
                {analysis.gradingStatus === "rate_limited"
                  ? "Gemini Rate Limit (429) — Local Review Mode"
                  : "AI Grading Unavailable — Local Review Mode"}
              </div>
              <p className="mt-0.5 text-slate-700 dark:text-orange-300">
                {retryError || analysis.gradingError || analysis.summaryFeedback}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!geminiConfigured && (
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1557C0]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#1557C0] hover:bg-[#EEF4FF] dark:bg-slate-900 dark:text-sky-300"
              >
                Configure API Key
              </Link>
            )}
            <button
              type="button"
              disabled={retryingGrade}
              onClick={handleRetryGrading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2541B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#D94612] disabled:opacity-60"
            >
              {retryingGrade ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Retry AI Grading
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#EEF4FF] px-3 py-0.5 text-xs font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
              {analysis.role} • {analysis.mockMode.replace("_", " ")}
            </span>
            {analysis.gradingModel && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {analysis.gradingModel}
              </span>
            )}
            <span className="text-xs text-slate-500">
              {new Date(analysis.createdAt).toLocaleString()}
            </span>
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold text-[#0A224E] dark:text-white">
            {analysis.mockTitle}
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {analysis.summaryFeedback}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {weakCount > 0 && isGraded && (
            <button
              type="button"
              disabled={launchingRemix}
              onClick={handleRemixWeakFromMock}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Retry {weakCount} Weak Question(s)
            </button>
          )}
          <Link
            href="/vault"
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            History &amp; Bank
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: "overview", label: "1. Scorecard & Topics", icon: Award },
            {
              id: "quadrant",
              label: "2. Time Quadrants",
              icon: Target,
            },
            {
              id: "review",
              label: "3. Question Review",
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
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                active
                  ? "bg-[#1557C0] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-bold text-slate-500">
                Overall Score
              </div>
              <div
                className={`mt-1 text-3xl font-extrabold tabular-nums ${
                  !isGraded
                    ? "text-[#F2541B]"
                    : analysis.overallScore > 60
                      ? "text-[#0CA84B]"
                      : "text-[#F2541B]"
                }`}
              >
                {isGraded ? analysis.overallScore : "—"}
                <span className="text-sm font-medium text-slate-400">/100</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {isGraded ? "Target > 60/100" : "Pending grading"}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-bold text-slate-500">
                Accuracy (&gt; 6/10)
              </div>
              <div className="mt-1 text-3xl font-extrabold text-[#1557C0] tabular-nums dark:text-sky-300">
                {isGraded ? `${analysis.accuracyPercent}%` : "—"}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {analysis.attemptedCount} / {analysis.totalQuestions} attempted
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-bold text-slate-500">
                Time Used
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#0A224E] tabular-nums dark:text-white">
                {formatDuration(analysis.totalTimeTakenSeconds)}
                <span className="text-sm font-normal text-slate-400">
                  {" "}
                  / {formatDuration(analysis.timeLimitSeconds)}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Target: {formatDuration(analysis.targetTimePerQuestionSeconds)}/Q
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-bold text-slate-500">
                Needs Review
              </div>
              <div className="mt-1 text-3xl font-extrabold text-[#F2541B] tabular-nums">
                {isGraded ? weakCount : "—"}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Score &le; 6/10 or Flagged
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0A224E] dark:text-white">
                  Errors Breakdown (Pie Chart)
                </h2>
                <span className="font-mono text-xs font-bold text-[#F2541B]">
                  {errorPieData.reduce((s, d) => s + d.count, 0)} errors
                </span>
              </div>
              <div className="h-60 w-full">
                {errorPieData.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center text-xs text-slate-500">
                    <CheckCircle2 className="h-6 w-6 text-[#0CA84B]" />
                    <span>
                      {isGraded
                        ? "Zero errors in this mock."
                        : "Grade with Gemini to classify error categories."}
                    </span>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={errorPieData}
                        dataKey="count"
                        nameKey="category"
                        cx="50%"
                        cy="46%"
                        innerRadius={44}
                        outerRadius={74}
                        paddingAngle={3}
                      >
                        {errorPieData.map((slice) => (
                          <Cell key={slice.category} fill={slice.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown, _name: unknown, item: unknown) => {
                          const p = (item as { payload?: { pct?: number } })?.payload;
                          return [`${value} Q(s) (${p?.pct ?? 0}%)`, "Errors"];
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <h2 className="text-sm font-bold text-[#0A224E] dark:text-white">
                  Topic Strength Breakdown
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {analysis.sectionBreakdown.map((sec) => {
                  const pct = isGraded
                    ? Math.max(0, Math.min(100, Math.round(sec.avgScore)))
                    : 0;
                  return (
                    <div key={sec.section} className="space-y-1.5 px-5 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0A224E] dark:text-white">
                          {sec.section}
                        </span>
                        <div className="flex items-center gap-3 font-mono tabular-nums">
                          <span className="text-slate-500">
                            {sec.attempted}/{sec.total} Qs •{" "}
                            {formatDuration(sec.avgTimeSeconds)}/Q
                          </span>
                          {isGraded ? (
                            <span
                              className={`font-extrabold ${
                                sec.avgScore > 60
                                  ? "text-[#0CA84B]"
                                  : "text-[#F2541B]"
                              }`}
                            >
                              {sec.avgScore}/100
                            </span>
                          ) : (
                            <span className="text-slate-400">Pending</span>
                          )}
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct > 60 ? "bg-[#0CA84B]" : "bg-[#F2541B]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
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
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs shadow-2xs transition hover:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
                          >
                            <div className="font-bold text-[#0A224E] dark:text-white">
                              Q#{qNum}:{" "}
                              {q ? getQuestionTitle(q).slice(0, 32) : ev.questionId}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              {ev.score}/10 •{" "}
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
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  reviewFilter === f.id
                    ? "bg-[#1557C0] text-white"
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
                className={`rounded-2xl border bg-white p-5 shadow-xs dark:bg-slate-900 ${
                  isFocused
                    ? "border-[#1557C0] ring-2 ring-[#1557C0]/25"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#0A224E] px-2.5 py-0.5 text-xs font-bold text-white">
                        Q#{qNum}
                      </span>
                      <span className="text-xs font-bold text-[#1557C0] dark:text-sky-300">
                        {q?.topic} • {q?.difficulty}
                      </span>
                      {isGraded && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${qMeta.badgeClass}`}
                        >
                          {qMeta.label}
                        </span>
                      )}
                      {isGraded &&
                        ev.mistakeCategory &&
                        ev.mistakeCategory !== "None" && (
                          <span className="rounded-full border border-[#F2541B]/30 bg-[#FFF3EE] px-2.5 py-0.5 text-[11px] font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                            {ev.mistakeCategory}
                          </span>
                        )}
                      {st?.flaggedDifficult && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3EE] px-2.5 py-0.5 text-[11px] font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                          <Flag className="h-3 w-3" />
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
                      className={`rounded-xl px-3 py-1 font-mono text-base font-extrabold tabular-nums ${
                        !isGraded
                          ? "bg-[#FFF3EE] text-[#F2541B]"
                          : ev.score > 6
                            ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                            : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                      }`}
                    >
                      {isGraded ? `${ev.score}/10` : "Self-Review"}
                    </div>
                  </div>
                </div>

                {q && (
                  <div className="mt-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
                    <MarkdownRenderer content={q.question} />
                  </div>
                )}

                {ev.keyPoints.length > 0 && (
                  <div className="mt-3 rounded-xl border border-[#1557C0]/25 bg-[#EEF4FF]/50 p-3.5 dark:border-[#1557C0]/40 dark:bg-[#1557C0]/10">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#1557C0] dark:text-sky-300">
                      <ListChecks className="h-4 w-4" />
                      Key Points
                    </div>
                    <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                      {ev.keyPoints.map((kp, i) => (
                        <li key={i}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                      <span>Your Answer</span>
                      {!ev.attempted && (
                        <span className="text-[#F2541B]">Unattempted</span>
                      )}
                    </div>
                    {candidateAnswer ? (
                      <MarkdownRenderer content={candidateAnswer} />
                    ) : (
                      <p className="text-xs italic text-slate-400">
                        No answer submitted.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#0CA84B]/30 bg-[#ECFDF3]/40 p-3.5 dark:border-[#0CA84B]/30 dark:bg-[#0CA84B]/10">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0CA84B]">
                      Ideal Answer
                    </div>
                    <MarkdownRenderer content={ev.idealAnswer} />
                  </div>
                </div>

                {isGraded && (
                  <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <div className="mb-1 flex items-center gap-1 text-xs font-bold text-[#0CA84B]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Strengths
                        </div>
                        <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-700 dark:text-slate-300">
                          {ev.strengths.length > 0 ? (
                            ev.strengths.map((s, i) => <li key={i}>{s}</li>)
                          ) : (
                            <li>None noted</li>
                          )}
                        </ul>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center gap-1 text-xs font-bold text-[#F2541B]">
                          <XCircle className="h-3.5 w-3.5" />
                          Missing Points
                        </div>
                        <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-700 dark:text-slate-300">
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
                        <div className="mb-1 text-xs font-bold text-[#1557C0] dark:text-sky-300">
                          Improved Answer
                        </div>
                        <MarkdownRenderer content={ev.improvedAnswer} />
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-bold text-[#0A224E] dark:text-slate-200">
                    Personal Note{" "}
                    <span className="font-normal text-slate-500">
                      (also published to All Users notes)
                    </span>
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
                      placeholder="Write a takeaway or formula ($...$) — saved privately & shared to All Users..."
                      className="flex-1 rounded-xl border border-slate-300 bg-white p-2.5 text-xs focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      disabled={savingNoteId === ev.questionId}
                      onClick={() => handleSaveNote(ev.questionId)}
                      className="inline-flex items-center justify-center gap-1.5 self-start rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savedNoteId === ev.questionId
                        ? "Saved & Shared!"
                        : savingNoteId === ev.questionId
                          ? "Saving..."
                          : "Save Note"}
                    </button>
                  </div>
                </div>

                {(() => {
                  const relatedNotes = roadmapNotes
                    .filter(
                      (n) =>
                        n.questionId === ev.questionId ||
                        (q && n.scopeId === q.topicId)
                    )
                    .sort(
                      (a, b) =>
                        (a.questionId === ev.questionId ? 0 : 1) -
                          (b.questionId === ev.questionId ? 0 : 1) ||
                        b.viewCount - a.viewCount ||
                        b.updatedAt.localeCompare(a.updatedAt)
                    );
                  if (relatedNotes.length === 0) return null;
                  return (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0A224E] dark:text-slate-200">
                        <StickyNote className="h-3.5 w-3.5 text-[#1557C0]" />
                        Community Notes ({relatedNotes.length})
                      </div>
                      <div className="space-y-2">
                        {relatedNotes.slice(0, 6).map((note) => {
                          const isOpen = expandedCommunityIds.has(note.id);
                          const isMine = note.userId === user?.id;
                          return (
                            <div
                              key={note.id}
                              className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                            >
                              <button
                                type="button"
                                onClick={() => toggleCommunityNote(note)}
                                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50"
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  {isOpen ? (
                                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#1557C0]" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                  )}
                                  <span className="truncate font-bold text-[#0A224E] dark:text-white">
                                    {note.heading}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      isMine
                                        ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                    }`}
                                  >
                                    <User className="h-2.5 w-2.5" />@
                                    {note.username}
                                  </span>
                                  {note.questionId === ev.questionId && (
                                    <span className="shrink-0 rounded bg-[#EEF4FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                                      This Question
                                    </span>
                                  )}
                                </span>
                                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-slate-500">
                                  <Eye className="h-3 w-3 text-[#1557C0]" />
                                  {note.viewCount}
                                </span>
                              </button>
                              {isOpen && (
                                <div className="border-t border-slate-100 px-3.5 py-3 dark:border-slate-800">
                                  <MarkdownRenderer content={note.content} />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* Actionable Self-Improvement Guide */}
      <ImprovementGuide variant="analysis" />
    </div>
  );
}

"use client";

import {
  Archive,
  Database,
  FileJson,
  FileText,
  Flag,
  Play,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { MockProgressionChart } from "@/components/MockProgressionChart";
import { computeDashboardAnalytics } from "@/lib/analytics";
import { formatDuration, getQuestionTitle } from "@/lib/presets";

type VaultTab = "mocks" | "questions";

export default function VaultPage() {
  const { user, activeRole, mocks, questions, analyses, refreshBootstrap } =
    useApp();
  const [tab, setTab] = useState<VaultTab>("mocks");
  const [importOpen, setImportOpen] = useState(false);

  const roleMocks = useMemo(
    () => mocks.filter((m) => m.role === activeRole),
    [mocks, activeRole]
  );

  const roleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        activeRole === "SDE/SWE" ? q.forSwe : q.forQuant
      ),
    [questions, activeRole]
  );

  const analytics = useMemo(
    () => computeDashboardAnalytics(mocks, questions, analyses, activeRole),
    [mocks, questions, analyses, activeRole]
  );

  const deltaByMockId = useMemo(() => {
    const map = new Map<string, number>();
    for (const pt of analytics.mockProgression) {
      map.set(pt.mockId, pt.scoreDelta);
    }
    return map;
  }, [analytics.mockProgression]);

  const handleDeleteMock = async (id: string) => {
    await fetch(`/api/mocks/${encodeURIComponent(id)}`, { method: "DELETE" });
    await refreshBootstrap();
  };

  const handleDeleteQuestion = async (id: string) => {
    await fetch(`/api/questions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await refreshBootstrap();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <Archive className="h-5 w-5 text-[#1557C0]" />
          <h2 className="text-lg font-extrabold text-[#0A224E] dark:text-white">
            {activeRole} History &amp; Question Bank
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user?.isAdmin && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1557C0]/30 bg-[#EEF4FF] px-3.5 py-2 text-xs font-bold text-[#1557C0] hover:bg-[#1557C0]/15 dark:bg-[#1557C0]/20 dark:text-sky-300"
            >
              <FileJson className="h-3.5 w-3.5" />
              Admin: Add Questions
            </button>
          )}

          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab("mocks")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 ${
                tab === "mocks"
                  ? "bg-white text-[#0A224E] shadow-2xs dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Mocks ({roleMocks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("questions")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 ${
                tab === "questions"
                  ? "bg-white text-[#0A224E] shadow-2xs dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              Bank ({roleQuestions.length})
            </button>
          </div>
        </div>
      </div>

      {tab === "mocks" && (
        <div className="space-y-5">
          <MockProgressionChart data={analytics.mockProgression} />

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {roleMocks.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No {activeRole} mocks yet.{" "}
                <Link
                  href="/create"
                  className="font-bold text-[#1557C0] hover:underline"
                >
                  Create your first mock
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                    <tr>
                      <th className="px-4 py-3 font-bold">Mock</th>
                      <th className="px-4 py-3 font-bold">Mode / Level</th>
                      <th className="px-4 py-3 font-bold">Length</th>
                      <th className="px-4 py-3 font-bold">Score &amp; Δ</th>
                      <th className="px-4 py-3 font-bold">Accuracy</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                      <th className="px-4 py-3 text-right font-bold">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {roleMocks.map((m) => {
                      const delta = deltaByMockId.get(m.id);
                      return (
                        <tr key={m.id}>
                          <td className="px-4 py-3">
                            <div className="text-sm font-bold text-[#0A224E] dark:text-white">
                              {m.title}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {new Date(m.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase dark:bg-slate-800">
                              {m.mode.replace("_", " ")}
                            </span>{" "}
                            <span className="text-xs text-slate-500">
                              ({m.mockLevel})
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {m.questionIds.length}Q •{" "}
                            {formatDuration(m.timeLimitSeconds)}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold tabular-nums">
                            {typeof m.overallScore === "number" ? (
                              <div className="flex items-center gap-2">
                                <span
                                  className={
                                    m.overallScore > 60
                                      ? "text-[#0CA84B]"
                                      : "text-[#F2541B]"
                                  }
                                >
                                  {m.overallScore}/100
                                </span>
                                {delta !== undefined && delta !== 0 && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[11px] ${
                                      delta > 0
                                        ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                                        : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                                    }`}
                                  >
                                    {delta > 0 ? `+${delta}` : delta}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {typeof m.accuracyPercent === "number"
                              ? `${m.accuracyPercent}%`
                              : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                m.status === "evaluated"
                                  ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                                  : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                              }`}
                            >
                              {m.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              {m.status === "evaluated" ||
                              m.status === "submitted" ? (
                                <Link
                                  href={`/analysis?id=${encodeURIComponent(m.id)}`}
                                  className="rounded-lg bg-[#1557C0] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#10469E]"
                                >
                                  View Report
                                </Link>
                              ) : (
                                <Link
                                  href={`/test?id=${encodeURIComponent(m.id)}`}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0CA84B] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                                >
                                  <Play className="h-3 w-3" />
                                  Resume
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteMock(m.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#FFF3EE] hover:text-[#F2541B]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "questions" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {roleQuestions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No questions for {activeRole} yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-3 font-bold">Question</th>
                    <th className="px-4 py-3 font-bold">Topic</th>
                    <th className="px-4 py-3 font-bold">Difficulty</th>
                    <th className="px-4 py-3 font-bold">Tracks</th>
                    <th className="px-4 py-3 font-bold">Avg Score</th>
                    {user?.isAdmin && (
                      <th className="px-4 py-3 text-right font-bold">Admin</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {roleQuestions.map((q) => (
                    <tr key={q.id}>
                      <td className="max-w-md px-4 py-3">
                        <div className="truncate text-sm font-semibold text-[#0A224E] dark:text-white">
                          {getQuestionTitle(q)}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {q.attemptCount} attempt(s)
                          {q.flagCount > 0 && (
                            <span className="ml-2 inline-flex items-center gap-0.5 font-semibold text-[#F2541B]">
                              <Flag className="h-3 w-3" /> {q.flagCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {q.topic}
                      </td>
                      <td className="px-4 py-3 font-bold">{q.difficulty}</td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex gap-1">
                          {q.forSwe && (
                            <span className="rounded bg-[#EEF4FF] px-2 py-0.5 font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                              SWE
                            </span>
                          )}
                          {q.forQuant && (
                            <span className="rounded bg-[#ECFDF3] px-2 py-0.5 font-bold text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300">
                              Quant
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">
                        {q.attemptCount > 0 ? (
                          <span
                            className={
                              q.avgScore > 60
                                ? "text-[#0CA84B]"
                                : "text-[#F2541B]"
                            }
                          >
                            {q.avgScore}/100
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      {user?.isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#FFF3EE] hover:text-[#F2541B]"
                            title="Delete Question"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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

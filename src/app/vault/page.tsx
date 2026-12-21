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
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Archive className="h-5 w-5 text-indigo-600" />
            {activeRole} Mock History &amp; Question Bank
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Track score deltas across mocks, open reports, and browse your role
            bank stored in Cloudflare D1.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user?.isAdmin && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <FileJson className="h-3.5 w-3.5" />
              Admin: Add Questions
            </button>
          )}

          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab("mocks")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === "mocks"
                  ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              All Mocks &amp; Reports ({roleMocks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("questions")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === "questions"
                  ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              {activeRole} Bank ({roleQuestions.length})
            </button>
          </div>
        </div>
      </div>

      {tab === "mocks" && (
        <div className="space-y-5">
          <MockProgressionChart data={analytics.mockProgression} />

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {roleMocks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No {activeRole} mock tests yet.{" "}
                <Link href="/create" className="font-semibold text-indigo-600">
                  Create your first mock
                </Link>
                .
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Mock Title</th>
                      <th className="px-4 py-3 font-semibold">Mode / Level</th>
                      <th className="px-4 py-3 font-semibold">Questions</th>
                      <th className="px-4 py-3 font-semibold">
                        Score &amp; Δ Change
                      </th>
                      <th className="px-4 py-3 font-semibold">Accuracy</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">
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
                            <div className="font-semibold">{m.title}</div>
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              {m.source} •{" "}
                              {new Date(m.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase dark:bg-slate-800">
                              {m.mode.replace("_", " ")}
                            </span>{" "}
                            <span className="text-[11px] text-slate-500">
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
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-rose-600 dark:text-rose-400"
                                  }
                                >
                                  {m.overallScore}/100
                                </span>
                                {delta !== undefined && delta !== 0 && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                                      delta > 0
                                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                        : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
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
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                m.status === "evaluated"
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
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
                                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                                >
                                  View Report
                                </Link>
                              ) : (
                                <Link
                                  href={`/test?id=${encodeURIComponent(m.id)}`}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  <Play className="h-3 w-3" />
                                  Resume
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteMock(m.id)}
                                className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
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
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {roleQuestions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Question Bank is empty for {activeRole}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Question</th>
                    <th className="px-4 py-3 font-semibold">Topic</th>
                    <th className="px-4 py-3 font-semibold">Difficulty</th>
                    <th className="px-4 py-3 font-semibold">Roles</th>
                    <th className="px-4 py-3 font-semibold">Your Avg</th>
                    {user?.isAdmin && (
                      <th className="px-4 py-3 text-right font-semibold">
                        Admin
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {roleQuestions.map((q) => (
                    <tr key={q.id}>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        {q.id}
                      </td>
                      <td className="max-w-md px-4 py-3 font-semibold">
                        <div className="truncate">{getQuestionTitle(q)}</div>
                        <div className="mt-0.5 text-[10px] font-normal text-slate-400">
                          {q.sourceLabel} • {q.attemptCount} attempt(s)
                          {q.flagCount > 0 && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-rose-500">
                              <Flag className="h-2.5 w-2.5" /> {q.flagCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {q.topic}
                      </td>
                      <td className="px-4 py-3 text-[11px] font-semibold">
                        {q.difficulty}
                      </td>
                      <td className="px-4 py-3 text-[10px]">
                        <div className="flex gap-1">
                          {q.forSwe && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              SWE
                            </span>
                          )}
                          {q.forQuant && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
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
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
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
                            className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            title="Delete Question"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

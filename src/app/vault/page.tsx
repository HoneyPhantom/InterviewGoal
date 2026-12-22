"use client";

import {
  Archive,
  Check,
  Copy,
  Database,
  FileJson,
  FileText,
  Flag,
  Pencil,
  Play,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { EditQuestionModal } from "@/components/EditQuestionModal";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { computeDashboardAnalytics } from "@/lib/analytics";
import { formatDuration, getQuestionTitle } from "@/lib/presets";
import type { QuestionRecord } from "@/types/domain";

type VaultTab = "mocks" | "questions";

export default function VaultPage() {
  const { user, activeRole, mocks, questions, analyses, refreshBootstrap } =
    useApp();
  const [tab, setTab] = useState<VaultTab>("mocks");
  const [mockSearch, setMockSearch] = useState("");
  const [questionSearch, setQuestionSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionRecord | null>(
    null
  );

  const roleMocks = useMemo(
    () => mocks.filter((m) => m.role === activeRole),
    [mocks, activeRole]
  );

  const filteredMocks = useMemo(() => {
    const term = mockSearch.trim().toLowerCase();
    if (!term) return roleMocks;
    return roleMocks.filter(
      (m) =>
        m.id.toLowerCase().includes(term) ||
        m.title.toLowerCase().includes(term) ||
        m.mockLevel.toLowerCase().includes(term) ||
        m.mode.toLowerCase().includes(term) ||
        (m.dailyDate || "").toLowerCase().includes(term) ||
        m.questionIds.some((qid) => qid.toLowerCase().includes(term)) ||
        m.topics.some((t) => t.toLowerCase().includes(term))
    );
  }, [roleMocks, mockSearch]);

  const roleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        activeRole === "SDE/SWE" ? q.forSwe : q.forQuant
      ),
    [questions, activeRole]
  );

  const filteredQuestions = useMemo(() => {
    const term = questionSearch.trim().toLowerCase();
    if (!term) return roleQuestions;
    return roleQuestions.filter(
      (q) =>
        q.id.toLowerCase().includes(term) ||
        q.topicId.toLowerCase().includes(term) ||
        q.question.toLowerCase().includes(term) ||
        q.idealAnswer.toLowerCase().includes(term) ||
        q.topic.toLowerCase().includes(term) ||
        q.subtopic.toLowerCase().includes(term) ||
        q.difficulty.toLowerCase().includes(term) ||
        q.sourceLabel.toLowerCase().includes(term) ||
        (q.dailyDate || "").toLowerCase().includes(term) ||
        q.keyPoints.some((kp) => kp.toLowerCase().includes(term))
    );
  }, [roleQuestions, questionSearch]);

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

  const handleCopyId = async (id: string) => {
    await navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
  };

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
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
            <span className="text-xs font-bold text-[#0A224E] dark:text-white">
              Mock Sessions ({filteredMocks.length})
            </span>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={mockSearch}
                onChange={(e) => setMockSearch(e.target.value)}
                placeholder="Search title, question ID, topic..."
                className="w-64 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          {filteredMocks.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No {activeRole} mocks match your search.{" "}
              <Link
                href="/create"
                className="font-bold text-[#1557C0] hover:underline"
              >
                Create a mock
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-3 font-bold">Mock</th>
                    <th className="px-4 py-3 font-bold">Question IDs</th>
                    <th className="px-4 py-3 font-bold">Mode / Level</th>
                    <th className="px-4 py-3 font-bold">Length</th>
                    <th className="px-4 py-3 font-bold">Score &amp; Δ</th>
                    <th className="px-4 py-3 font-bold">Accuracy</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMocks.map((m) => {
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
                        <td className="max-w-xs px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {m.questionIds.map((qid) => (
                              <button
                                key={qid}
                                type="button"
                                onClick={() => handleCopyId(qid)}
                                title="Click to copy Question ID"
                                className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-[#EEF4FF] hover:text-[#1557C0] dark:bg-slate-800 dark:text-slate-300"
                              >
                                {qid}
                                {copiedId === qid && (
                                  <Check className="h-2.5 w-2.5 text-[#0CA84B]" />
                                )}
                              </button>
                            ))}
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
                        <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                          {m.questionIds.length}Q •{" "}
                          {formatDuration(m.timeLimitSeconds)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums whitespace-nowrap">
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
                        <td className="px-4 py-3 text-right whitespace-nowrap">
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
      )}

      {tab === "questions" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
            <span className="text-xs font-bold text-[#0A224E] dark:text-white">
              Question Bank ({filteredQuestions.length})
            </span>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                placeholder="Search ID, question, topic, answer..."
                className="w-64 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No questions match this search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-3 font-bold">Question ID</th>
                    <th className="px-4 py-3 font-bold">Question</th>
                    <th className="px-4 py-3 font-bold">Topic &amp; Topic ID</th>
                    <th className="px-4 py-3 font-bold">Difficulty</th>
                    <th className="px-4 py-3 font-bold">Tracks</th>
                    <th className="px-4 py-3 font-bold">Avg Score</th>
                    {user?.isAdmin && (
                      <th className="px-4 py-3 text-right font-bold">Admin</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredQuestions.map((q) => (
                    <tr key={q.id}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleCopyId(q.id)}
                          title="Copy Question ID"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-bold text-[#0A224E] hover:border-[#1557C0]/40 hover:bg-[#EEF4FF] hover:text-[#1557C0] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {q.id}
                          {copiedId === q.id ? (
                            <Check className="h-3 w-3 text-[#0CA84B]" />
                          ) : (
                            <Copy className="h-3 w-3 text-slate-400" />
                          )}
                        </button>
                      </td>
                      <td className="max-w-md px-4 py-3">
                        <div className="truncate text-sm font-semibold text-[#0A224E] dark:text-white">
                          {getQuestionTitle(q)}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {q.attemptCount} attempt(s)
                          {q.dailyDate ? ` • Daily (${q.dailyDate})` : ""}
                          {q.flagCount > 0 && (
                            <span className="ml-2 inline-flex items-center gap-0.5 font-semibold text-[#F2541B]">
                              <Flag className="h-3 w-3" /> {q.flagCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        <div className="font-medium">{q.topic}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {q.topicId}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-bold whitespace-nowrap">
                        {q.difficulty}{" "}
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          ~{q.solveTimeMinutes}m
                        </span>
                      </td>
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
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingQuestion(q)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EEF4FF] hover:text-[#1557C0]"
                              title="Edit Question"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-[#FFF3EE] hover:text-[#F2541B]"
                              title="Delete Question"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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

      <EditQuestionModal
        question={editingQuestion}
        onClose={() => setEditingQuestion(null)}
        onSaved={refreshBootstrap}
      />
    </div>
  );
}

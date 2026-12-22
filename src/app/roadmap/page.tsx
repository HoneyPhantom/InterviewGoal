"use client";

import {
  CheckCircle2,
  Database,
  FileJson,
  Loader2,
  Pencil,
  Play,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { EditQuestionModal } from "@/components/EditQuestionModal";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { RoadmapTree } from "@/components/RoadmapTree";
import { getQuestionTitle } from "@/lib/presets";
import { LEAF_BY_ID } from "@/lib/roadmap";
import type { MockTest, QuestionRecord } from "@/types/domain";

export default function RoadmapPage() {
  const router = useRouter();
  const { user, activeRole, questions, refreshBootstrap } = useApp();
  const [selectedLeafId, setSelectedLeafId] = useState<string | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [launching, setLaunching] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionRecord | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const roleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        activeRole === "SDE/SWE" ? q.forSwe : q.forQuant
      ),
    [questions, activeRole]
  );

  const displayedQuestions = useMemo(() => {
    const byLeaf =
      selectedLeafId === "ALL"
        ? roleQuestions
        : roleQuestions.filter((q) => q.topicId === selectedLeafId);
    const term = searchQuery.trim().toLowerCase();
    if (!term) return byLeaf;
    return byLeaf.filter(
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
  }, [roleQuestions, selectedLeafId, searchQuery]);

  const selectedLeaf =
    selectedLeafId === "ALL" ? null : LEAF_BY_ID.get(selectedLeafId) ?? null;

  const handleLaunchLeafMock = async (leafId?: string) => {
    const targetLeaf =
      leafId ?? (selectedLeafId === "ALL" ? undefined : selectedLeafId);
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          mode: "create",
          topicIds: targetLeaf ? [targetLeaf] : undefined,
          questionCount: targetLeaf ? 10 : 6,
          difficulties: ["Easy", "Medium", "Hard"],
          title: targetLeaf
            ? `${LEAF_BY_ID.get(targetLeaf)?.label || targetLeaf} Practice`
            : `${activeRole} Full Bank Mock`,
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to launch mock");
      }
      await refreshBootstrap();
      router.push(`/test?id=${encodeURIComponent(data.mock.id)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to start mock");
      setLaunching(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    await fetch(`/api/questions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await refreshBootstrap();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-extrabold text-[#0A224E] dark:text-white">
            {activeRole} Roadmap &amp; Bank
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Click a topic leaf to filter questions or start a drill
          </p>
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
          <button
            type="button"
            disabled={launching || displayedQuestions.length === 0}
            onClick={() => handleLaunchLeafMock()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-50"
          >
            {launching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Practice {selectedLeaf ? "Topic" : `Full Bank`} (
            {displayedQuestions.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-4 py-3 text-sm font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          {error}
        </div>
      )}

      {/* Interactive Roadmap Tree */}
      <RoadmapTree
        role={activeRole}
        questions={questions}
        selectedLeafId={selectedLeafId}
        onSelectLeaf={setSelectedLeafId}
        onLaunchTopicMock={(lid) => handleLaunchLeafMock(lid)}
      />

      {/* Selected Leaf or Entire Question Bank Panel */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap items-center gap-2">
            <Database className="h-4 w-4 text-[#1557C0]" />
            <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
              {selectedLeaf
                ? `${selectedLeaf.label} (${displayedQuestions.length})`
                : `All ${activeRole} Questions (${displayedQuestions.length})`}
            </h3>
            {selectedLeaf && selectedLeaf.roles.length > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-xs font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                <Share2 className="h-3 w-3" />
                Shared (SWE + Quant)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, question, topic, answer..."
                className="w-64 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            {selectedLeaf && (
              <button
                type="button"
                onClick={() => setSelectedLeafId("ALL")}
                className="text-xs font-bold text-[#1557C0] hover:underline dark:text-sky-300"
              >
                Show All
              </button>
            )}
          </div>
        </div>

        {displayedQuestions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No questions match this topic/search filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-xs text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-bold">Question</th>
                  <th className="px-4 py-3 font-bold">Topic</th>
                  <th className="px-4 py-3 font-bold">Difficulty</th>
                  <th className="px-4 py-3 font-bold">Tracks</th>
                  <th className="px-4 py-3 font-bold">Score</th>
                  {user?.isAdmin && (
                    <th className="px-4 py-3 text-right font-bold">Admin</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedQuestions.map((q) => (
                  <tr key={q.id}>
                    <td className="max-w-md px-4 py-3">
                      <div className="text-sm font-semibold text-[#0A224E] dark:text-white">
                        {getQuestionTitle(q)}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {q.id}
                        </code>
                        <span>• {q.keyPoints.length} key points</span>
                        {q.dailyDate ? <span>• Daily ({q.dailyDate})</span> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      <div>{q.topic}</div>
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
                      <div className="flex flex-wrap gap-1">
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
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              q.avgScore > 60
                                ? "text-[#0CA84B]"
                                : "text-[#F2541B]"
                            }`}
                          />
                          {q.avgScore}/100
                        </span>
                      ) : (
                        <span className="text-slate-400">New</span>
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

"use client";

import {
  CheckCircle2,
  Database,
  FileJson,
  Loader2,
  Play,
  Share2,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { RoadmapTree } from "@/components/RoadmapTree";
import { getQuestionTitle } from "@/lib/presets";
import { LEAF_BY_ID } from "@/lib/roadmap";
import type { MockTest } from "@/types/domain";

export default function RoadmapPage() {
  const router = useRouter();
  const { user, activeRole, questions, refreshBootstrap } = useApp();
  const [selectedLeafId, setSelectedLeafId] = useState<string | "ALL">("ALL");
  const [launching, setLaunching] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        activeRole === "SDE/SWE" ? q.forSwe : q.forQuant
      ),
    [questions, activeRole]
  );

  const displayedQuestions = useMemo(() => {
    if (selectedLeafId === "ALL") return roleQuestions;
    return roleQuestions.filter((q) => q.topicId === selectedLeafId);
  }, [roleQuestions, selectedLeafId]);

  const selectedLeaf =
    selectedLeafId === "ALL" ? null : LEAF_BY_ID.get(selectedLeafId) ?? null;

  const handleLaunchLeafMock = async (leafId?: string) => {
    const targetLeaf = leafId ?? (selectedLeafId === "ALL" ? undefined : selectedLeafId);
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
          mockLevel: "Mixed",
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
          <h2 className="text-lg font-bold">
            {activeRole} Roadmap Tree &amp; Topic Question Bank
          </h2>
          <p className="text-xs text-slate-500">
            Select any leaf node to view &amp; practice just that topic&apos;s
            questions, or switch to the entire role question bank.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user?.isAdmin && (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <FileJson className="h-3.5 w-3.5" />
              Admin: Add Questions
            </button>
          )}
          <button
            type="button"
            disabled={launching || displayedQuestions.length === 0}
            onClick={() => handleLaunchLeafMock()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {launching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Practice {selectedLeaf ? "Selected Leaf" : `Entire ${activeRole} Bank`}{" "}
            ({displayedQuestions.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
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
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold">
              {selectedLeaf
                ? `${selectedLeaf.label} (${displayedQuestions.length} Questions)`
                : `Entire ${activeRole} Question Bank (${displayedQuestions.length} Questions)`}
            </h3>
            {selectedLeaf && selectedLeaf.roles.length > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                <Share2 className="h-2.5 w-2.5" />
                Shared across SDE/SWE &amp; QuantDeveloper
              </span>
            )}
          </div>
          {selectedLeaf && (
            <button
              type="button"
              onClick={() => setSelectedLeafId("ALL")}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Show Entire {activeRole} Bank
            </button>
          )}
        </div>

        {displayedQuestions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No questions in this leaf yet.{" "}
            {user?.isAdmin
              ? "Click 'Admin: Add Questions' above to populate this topic."
              : "Ask admin to add questions for this topic."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">ID</th>
                  <th className="px-4 py-2.5 font-semibold">Question</th>
                  <th className="px-4 py-2.5 font-semibold">Topic</th>
                  <th className="px-4 py-2.5 font-semibold">Difficulty</th>
                  <th className="px-4 py-2.5 font-semibold">Roles</th>
                  <th className="px-4 py-2.5 font-semibold">Your Score</th>
                  {user?.isAdmin && (
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Admin
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {displayedQuestions.map((q) => (
                  <tr key={q.id}>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {q.id}
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <div className="font-semibold">
                        {getQuestionTitle(q)}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {q.keyPoints.length} key points
                        {q.dailyDate ? ` • Daily (${q.dailyDate})` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {q.topic}
                    </td>
                    <td className="px-4 py-3 font-semibold">{q.difficulty}</td>
                    <td className="px-4 py-3 text-[10px]">
                      <div className="flex flex-wrap gap-1">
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
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              q.avgScore > 60
                                ? "text-emerald-500"
                                : "text-rose-500"
                            }`}
                          />
                          {q.avgScore}/100
                        </span>
                      ) : (
                        <span className="text-slate-400">Unattempted</span>
                      )}
                    </td>
                    {user?.isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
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

      <ImportQuestionsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={refreshBootstrap}
      />
    </div>
  );
}

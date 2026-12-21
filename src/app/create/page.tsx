"use client";

import {
  CheckSquare,
  Clock,
  Database,
  FileJson,
  Layers,
  Loader2,
  Play,
  SlidersHorizontal,
  Square,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { getQuestionTitle } from "@/lib/presets";
import { getLeavesForRole } from "@/lib/roadmap";
import type { MockLevel, MockTest } from "@/types/domain";

export default function CreateMockPage() {
  const router = useRouter();
  const { user, activeRole, questions, refreshBootstrap } = useApp();
  const [importOpen, setImportOpen] = useState(false);

  const roleQuestions = useMemo(
    () =>
      questions.filter((q) =>
        activeRole === "SDE/SWE" ? q.forSwe : q.forQuant
      ),
    [questions, activeRole]
  );

  const availableLeaves = useMemo(() => {
    const roleLeaves = getLeavesForRole(activeRole);
    const counts = new Map<string, number>();
    for (const q of roleQuestions) {
      counts.set(q.topicId, (counts.get(q.topicId) ?? 0) + 1);
    }
    return roleLeaves
      .map((l) => ({ ...l, count: counts.get(l.id) ?? 0 }))
      .filter((l) => l.count > 0);
  }, [activeRole, roleQuestions]);

  const [title, setTitle] = useState("");
  const [mockLevel, setMockLevel] = useState<MockLevel>("Mixed");
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [manualSelection, setManualSelection] = useState<Set<string>>(new Set());
  const [useManualPick, setUseManualPick] = useState(false);
  const [questionCount, setQuestionCount] = useState(5);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(35);

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchingPool = useMemo(() => {
    return roleQuestions.filter((q) => {
      if (
        selectedTopicIds.length > 0 &&
        !selectedTopicIds.includes(q.topicId)
      ) {
        return false;
      }
      if (mockLevel !== "Mixed" && q.difficulty !== mockLevel) {
        return false;
      }
      return true;
    });
  }, [roleQuestions, selectedTopicIds, mockLevel]);

  const toggleTopicId = (tid: string) => {
    setSelectedTopicIds((prev) =>
      prev.includes(tid) ? prev.filter((t) => t !== tid) : [...prev, tid]
    );
  };

  const toggleManualId = (id: string) => {
    setManualSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const effectiveCount = useManualPick
    ? manualSelection.size
    : Math.min(questionCount, Math.max(1, matchingPool.length));

  const targetMinutesPerQ = (
    timeLimitMinutes / Math.max(1, effectiveCount)
  ).toFixed(1);

  const handleStartMock = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          role: activeRole,
          mode: "create",
          mockLevel,
          topicIds: selectedTopicIds.length > 0 ? selectedTopicIds : undefined,
          questionIds: useManualPick ? Array.from(manualSelection) : undefined,
          questionCount: effectiveCount,
          timeLimitMinutes,
        }),
      });
      const data = (await res.json()) as { mock?: MockTest; error?: string };
      if (!res.ok || !data.mock) {
        throw new Error(data.error || "Failed to assemble mock test");
      }
      await refreshBootstrap();
      router.push(`/test?id=${encodeURIComponent(data.mock.id)}`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to create mock test"
      );
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-bold">
            Create Custom {activeRole} Mock Exam
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Select roadmap leaf topics from the {activeRole} bank (
            {roleQuestions.length} questions). Unlimited custom mocks; 1 Gemini
            grading call on submission.
          </p>
        </div>
        {user?.isAdmin && (
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            <FileJson className="h-3.5 w-3.5" />
            Admin: Add Questions (JSON)
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">
                Mock Title (Optional)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`e.g., ${activeRole} Practice Sprint`}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Layers className="h-3.5 w-3.5 text-indigo-600" />
                  Filter by Roadmap Leaves (
                  {selectedTopicIds.length === 0
                    ? "All Topics"
                    : `${selectedTopicIds.length} selected`}
                  )
                </span>
                {selectedTopicIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTopicIds([])}
                    className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Reset to All
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableLeaves.map((leaf) => {
                  const active = selectedTopicIds.includes(leaf.id);
                  return (
                    <button
                      key={leaf.id}
                      type="button"
                      onClick={() => toggleTopicId(leaf.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        active
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
                      }`}
                    >
                      {leaf.label} ({leaf.count})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              Difficulty, Question Count &amp; Timer
            </div>

            <div className="grid grid-cols-4 gap-2">
              {(["Easy", "Medium", "Hard", "Mixed"] as MockLevel[]).map(
                (lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setMockLevel(lvl)}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      mockLevel === lvl
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {lvl}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold">
                  <span>Question Count</span>
                  <span className="font-mono text-indigo-600">
                    {effectiveCount} Qs (Pool: {matchingPool.length})
                  </span>
                </label>
                <input
                  type="range"
                  disabled={useManualPick}
                  min={1}
                  max={Math.max(1, matchingPool.length)}
                  value={Math.min(
                    questionCount,
                    Math.max(1, matchingPool.length)
                  )}
                  onChange={(e) => {
                    const count = Number(e.target.value);
                    setQuestionCount(count);
                    setTimeLimitMinutes(count * 7);
                  }}
                  className="w-full disabled:opacity-40"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Time Limit (minutes)
                  </span>
                  <span className="font-mono text-indigo-600">
                    {timeLimitMinutes} min ({targetMinutesPerQ}m/Q)
                  </span>
                </label>
                <input
                  type="range"
                  min={5}
                  max={180}
                  step={5}
                  value={timeLimitMinutes}
                  onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold">
                <Database className="h-4 w-4 text-indigo-600" />
                Matching {activeRole} Bank ({matchingPool.length})
              </h3>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={useManualPick}
                  onChange={(e) => setUseManualPick(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Pick manually
              </label>
            </div>

            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {matchingPool.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">
                  No questions match these filters.
                </p>
              ) : (
                matchingPool.map((q) => {
                  const picked = manualSelection.has(q.id);
                  return (
                    <div
                      key={q.id}
                      onClick={() => useManualPick && toggleManualId(q.id)}
                      className={`flex items-start gap-2.5 p-2.5 text-xs ${
                        useManualPick
                          ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                          : ""
                      }`}
                    >
                      {useManualPick && (
                        <div className="pt-0.5">
                          {picked ? (
                            <CheckSquare className="h-4 w-4 text-indigo-600" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">
                          {getQuestionTitle(q)}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                          <span className="font-mono">{q.id}</span>
                          <span>• {q.topic}</span>
                          <span>• {q.difficulty}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              disabled={
                creating ||
                matchingPool.length === 0 ||
                (useManualPick && manualSelection.size === 0)
              }
              onClick={handleStartMock}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Starting CBT Exam...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start {activeRole} Mock ({effectiveCount} Qs)
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <ImportQuestionsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={refreshBootstrap}
      />
    </div>
  );
}

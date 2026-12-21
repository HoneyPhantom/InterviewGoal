"use client";

import { CalendarClock, Loader2, Save, Share2, X } from "lucide-react";
import { useState } from "react";
import { LEAF_BY_ID, ROADMAP_LEAVES } from "@/lib/roadmap";
import type { DifficultyLevel, QuestionRecord } from "@/types/domain";

export function EditQuestionModal({
  question,
  onClose,
  onSaved,
}: {
  question: QuestionRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!question) return null;

  return (
    <EditQuestionModalForm
      key={question.id}
      question={question}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function EditQuestionModalForm({
  question,
  onClose,
  onSaved,
}: {
  question: QuestionRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [topicId, setTopicId] = useState(question.topicId);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    question.difficulty
  );
  const [solveTimeMinutes, setSolveTimeMinutes] = useState<number>(
    question.solveTimeMinutes || 10
  );
  const [forSwe, setForSwe] = useState<boolean>(question.forSwe);
  const [forQuant, setForQuant] = useState<boolean>(question.forQuant);
  const [isDaily, setIsDaily] = useState<boolean>(Boolean(question.dailyDate));
  const [dailyDate, setDailyDate] = useState<string>(
    question.dailyDate || new Date().toISOString().slice(0, 10)
  );
  const [sourceLabel, setSourceLabel] = useState<string>(
    question.sourceLabel || "Admin Bank"
  );
  const [promptText, setPromptText] = useState<string>(question.question);
  const [idealAnswer, setIdealAnswer] = useState<string>(question.idealAnswer);
  const [keyPointsText, setKeyPointsText] = useState<string>(
    question.keyPoints.join("\n")
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedLeaf = LEAF_BY_ID.get(topicId);

  const handleTopicChange = (nextTopicId: string) => {
    setTopicId(nextTopicId);
    const leaf = LEAF_BY_ID.get(nextTopicId);
    if (leaf) {
      setForSwe(leaf.roles.includes("SDE/SWE"));
      setForQuant(leaf.roles.includes("QuantDeveloper"));
    }
  };

  const handleSave = async () => {
    const keyPoints = keyPointsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (!promptText.trim()) {
      setError("Question text cannot be empty.");
      return;
    }
    if (!idealAnswer.trim()) {
      setError("Ideal answer cannot be empty.");
      return;
    }
    if (keyPoints.length === 0) {
      setError("Provide at least 1 key point (one per line).");
      return;
    }
    if (!forSwe && !forQuant) {
      setError("Select at least one track (SDE/SWE or QuantDeveloper).");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/questions/${encodeURIComponent(question.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topicId,
            topic: selectedLeaf?.label || question.topic,
            subtopic: selectedLeaf?.subtopic || question.subtopic,
            difficulty,
            solveTimeMinutes: Math.max(
              1,
              Math.min(120, Math.round(solveTimeMinutes || 10))
            ),
            forSwe,
            forQuant,
            dailyDate: isDaily ? dailyDate : null,
            sourceLabel: sourceLabel.trim() || "Admin Bank",
            question: promptText.trim(),
            idealAnswer: idealAnswer.trim(),
            keyPoints,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to update question");
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save question");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
              Admin: Edit Question
            </h3>
            <p className="font-mono text-[11px] text-slate-500">
              ID: {question.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                Roadmap Topic Leaf
              </label>
              <select
                value={topicId}
                onChange={(e) => handleTopicChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
              >
                {!selectedLeaf && (
                  <option value={question.topicId}>{question.topic}</option>
                )}
                {ROADMAP_LEAVES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label} ({l.roles.join(" + ")})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as DifficultyLevel)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
                  Solve (min)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={solveTimeMinutes}
                  onChange={(e) => setSolveTimeMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1 font-bold text-[#0A224E] dark:text-white">
                <Share2 className="h-3.5 w-3.5 text-[#1557C0]" />
                Tracks:
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={forSwe}
                  onChange={(e) => setForSwe(e.target.checked)}
                  className="rounded border-slate-300"
                />
                SDE/SWE
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={forQuant}
                  onChange={(e) => setForQuant(e.target.checked)}
                  className="rounded border-slate-300"
                />
                QuantDeveloper
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={isDaily}
                  onChange={(e) => setIsDaily(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <CalendarClock className="h-3.5 w-3.5 text-[#F2541B]" />
                Daily Drop
              </label>
              {isDaily && (
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              )}
              <input
                type="text"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="Source label"
                className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-600 dark:text-slate-300">
              Question Prompt (Markdown)
            </label>
            <textarea
              rows={4}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#0CA84B]">
              Ideal Answer (Markdown)
            </label>
            <textarea
              rows={5}
              value={idealAnswer}
              onChange={(e) => setIdealAnswer(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#1557C0] dark:text-sky-300">
              Key Points (one rubric point per line)
            </label>
            <textarea
              rows={4}
              value={keyPointsText}
              onChange={(e) => setKeyPointsText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-3 py-2 text-xs font-semibold text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

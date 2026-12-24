"use client";

import {
  BookX,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flag,
  Layers,
  ListChecks,
  Loader2,
  RefreshCw,
  RotateCw,
  Search,
  Square,
  Star,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { getQuestionTitle } from "@/lib/presets";
import type { MockTest, QuestionRecord } from "@/types/domain";

export default function MistakeNotebookPage() {
  const router = useRouter();
  const { activeRole, questions, refreshBootstrap } = useApp();

  const weakQuestions = useMemo(
    () =>
      questions.filter((q) => {
        const matchesRole = activeRole === "SDE/SWE" ? q.forSwe : q.forQuant;
        if (!matchesRole) return false;
        return (
          (q.attemptCount > 0 && q.avgScore <= 60) ||
          q.flaggedDifficult ||
          q.bookmarked
        );
      }),
    [questions, activeRole]
  );

  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "flashcards">("table");
  const [groupBy, setGroupBy] = useState<"topic" | "mistake" | "flat">("topic");
  const [filterTopic, setFilterTopic] = useState("ALL");
  const [filterMistake, setFilterMistake] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const topics = useMemo(
    () => Array.from(new Set(weakQuestions.map((q) => q.topic))).sort(),
    [weakQuestions]
  );
  const mistakes = useMemo(
    () =>
      Array.from(
        new Set(
          weakQuestions
            .map((q) => q.lastMistakeCategory)
            .filter((m): m is NonNullable<typeof m> => Boolean(m && m !== "None"))
        )
      ).sort(),
    [weakQuestions]
  );

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return weakQuestions.filter((q) => {
      if (filterTopic !== "ALL" && q.topic !== filterTopic) return false;
      if (
        filterMistake !== "ALL" &&
        (q.lastMistakeCategory || "None") !== filterMistake
      ) {
        return false;
      }
      if (!qLower) return true;
      return (
        q.question.toLowerCase().includes(qLower) ||
        q.topic.toLowerCase().includes(qLower) ||
        (q.personalNote || "").toLowerCase().includes(qLower) ||
        q.idealAnswer.toLowerCase().includes(qLower)
      );
    });
  }, [weakQuestions, search, filterTopic, filterMistake]);

  const grouped = useMemo(() => {
    if (groupBy === "flat") return [["All Mistakes", filtered]] as const;
    const map = new Map<string, QuestionRecord[]>();
    for (const q of filtered) {
      const key =
        groupBy === "topic"
          ? q.topic
          : q.lastMistakeCategory && q.lastMistakeCategory !== "None"
            ? q.lastMistakeCategory
            : "Flagged / Saved";
      const list = map.get(key) ?? [];
      list.push(q);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [filtered, groupBy]);

  const safeCardIndex =
    filtered.length === 0 ? 0 : Math.min(cardIndex, filtered.length - 1);
  const currentCard = filtered[safeCardIndex] ?? null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRevealRow = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRemixSelected = async () => {
    if (selectedIds.size === 0) return;
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          mode: "remix_retry",
          questionIds: Array.from(selectedIds),
          questionCount: selectedIds.size,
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
      setError(err instanceof Error ? err.message : "Remix failed");
      setLaunching(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <BookX className="h-5 w-5 text-[#F2541B]" />
          <div>
            <h2 className="text-lg font-extrabold text-[#0A224E] dark:text-white">
              {activeRole} Mistakes ({weakQuestions.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Questions with EMA score &le; 60/100, flagged, or starred
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-lg px-3 py-1.5 transition ${
                viewMode === "table"
                  ? "bg-white text-[#0A224E] shadow-2xs dark:bg-slate-900 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              Table View
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("flashcards");
                setCardFlipped(false);
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 transition ${
                viewMode === "flashcards"
                  ? "bg-[#1557C0] text-white shadow-2xs"
                  : "text-slate-500"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Flashcards (0 Tokens)
            </button>
          </div>

          <button
            type="button"
            disabled={selectedIds.size === 0 || launching}
            onClick={handleRemixSelected}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-40"
          >
            {launching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Retry Selected ({selectedIds.size})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-4 py-3 text-sm font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCardIndex(0);
              setCardFlipped(false);
            }}
            placeholder="Search mistakes or personal notes..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm focus:border-[#1557C0] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <select
          value={filterTopic}
          onChange={(e) => {
            setFilterTopic(e.target.value);
            setCardIndex(0);
            setCardFlipped(false);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="ALL">All Topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={filterMistake}
          onChange={(e) => {
            setFilterMistake(e.target.value);
            setCardIndex(0);
            setCardFlipped(false);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="ALL">All Error Types</option>
          {mistakes.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        {viewMode === "table" && (
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
            {(
              [
                { id: "topic", label: "Topic" },
                { id: "mistake", label: "Error Type" },
                { id: "flat", label: "All" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupBy(g.id)}
                className={`rounded-lg px-3 py-1.5 ${
                  groupBy === g.id
                    ? "bg-white text-[#0A224E] shadow-2xs dark:bg-slate-900 dark:text-white"
                    : "text-slate-500"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No weak or flagged questions right now.
        </div>
      ) : viewMode === "flashcards" && currentCard ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="font-mono text-xs font-bold text-[#0A224E] dark:text-white">
              Card {safeCardIndex + 1} / {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeCardIndex === 0}
                onClick={() => {
                  setCardIndex((i) => Math.max(0, i - 1));
                  setCardFlipped(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => setCardFlipped((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#10469E]"
              >
                <RotateCw className="h-3.5 w-3.5" />
                {cardFlipped
                  ? "Hide Answer"
                  : "Flip / Reveal Key Points & Answer"}
              </button>
              <button
                type="button"
                disabled={safeCardIndex >= filtered.length - 1}
                onClick={() => {
                  setCardIndex((i) => Math.min(filtered.length - 1, i + 1));
                  setCardFlipped(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-[#EEF4FF] px-2.5 py-1 font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                  {currentCard.topic}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {currentCard.difficulty} • ~{currentCard.solveTimeMinutes}m
                </span>
                {currentCard.lastMistakeCategory &&
                  currentCard.lastMistakeCategory !== "None" && (
                    <span className="rounded-full bg-[#FFF3EE] px-2.5 py-0.5 font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                      {currentCard.lastMistakeCategory}
                    </span>
                  )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`font-mono text-xs font-extrabold tabular-nums ${
                    currentCard.avgScore <= 60
                      ? "text-[#F2541B]"
                      : "text-[#0CA84B]"
                  }`}
                >
                  EMA {currentCard.avgScore}/100
                </span>
                <button
                  type="button"
                  onClick={() => toggleSelect(currentCard.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  {selectedIds.has(currentCard.id) ? (
                    <>
                      <CheckSquare className="h-3.5 w-3.5 text-[#1557C0]" />
                      Queued
                    </>
                  ) : (
                    <>
                      <Square className="h-3.5 w-3.5 text-slate-400" />
                      Select for Drill
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
              <MarkdownRenderer content={currentCard.question} />
            </div>

            {!cardFlipped ? (
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => setCardFlipped(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#1557C0]/40 bg-[#EEF4FF] px-5 py-2.5 text-xs font-bold text-[#1557C0] hover:bg-[#1557C0]/15 dark:bg-[#1557C0]/20 dark:text-sky-300"
                >
                  <Eye className="h-4 w-4" />
                  Reveal Key Points &amp; Ideal Answer (0 AI Tokens)
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
                {currentCard.keyPoints.length > 0 && (
                  <div className="rounded-xl border border-[#1557C0]/25 bg-[#EEF4FF]/50 p-4 dark:border-[#1557C0]/40 dark:bg-[#1557C0]/10">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#1557C0] dark:text-sky-300">
                      <ListChecks className="h-4 w-4" />
                      Key Points
                    </div>
                    <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                      {currentCard.keyPoints.map((kp, i) => (
                        <li key={i}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-xl border border-[#0CA84B]/30 bg-[#ECFDF3]/40 p-4 dark:border-[#0CA84B]/30 dark:bg-[#0CA84B]/10">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0CA84B]">
                    Ideal Answer
                  </div>
                  <MarkdownRenderer content={currentCard.idealAnswer} />
                </div>

                {currentCard.personalNote && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                    <div className="mb-1 text-xs font-bold text-[#0A224E] dark:text-slate-200">
                      Your Note
                    </div>
                    <MarkdownRenderer content={currentCard.personalNote} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([groupName, items]) => (
            <div
              key={groupName}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-sm font-bold text-[#0A224E] dark:text-white">
                  {groupName}
                </span>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold tabular-nums dark:bg-slate-800">
                  {items.length} Qs
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-xs text-slate-500 dark:border-slate-800">
                    <tr>
                      <th className="w-10 px-4 py-2.5"></th>
                      <th className="px-4 py-2.5 font-bold">Question</th>
                      <th className="px-4 py-2.5 font-bold">Topic</th>
                      <th className="px-4 py-2.5 font-bold">Error Type</th>
                      <th className="px-4 py-2.5 font-bold">EMA Score</th>
                      <th className="px-4 py-2.5 font-bold">Note</th>
                      <th className="px-4 py-2.5 text-right font-bold">Flip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((q) => {
                      const checked = selectedIds.has(q.id);
                      const revealed = revealedIds.has(q.id);
                      return [
                        <tr
                          key={q.id}
                          onClick={() => toggleSelect(q.id)}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3">
                            {checked ? (
                              <CheckSquare className="h-4 w-4 text-[#1557C0]" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400" />
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-sm font-semibold text-[#0A224E] dark:text-white">
                              {getQuestionTitle(q)}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                              <span>
                                {q.difficulty} • ~{q.solveTimeMinutes}m
                              </span>
                              {q.flaggedDifficult && (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-[#F2541B]">
                                  <Flag className="h-3 w-3" /> Flagged
                                </span>
                              )}
                              {q.bookmarked && (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-[#1557C0]">
                                  <Star className="h-3 w-3 fill-[#1557C0]" />{" "}
                                  Starred
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {q.topic}
                          </td>
                          <td className="px-4 py-3">
                            {q.lastMistakeCategory &&
                            q.lastMistakeCategory !== "None" ? (
                              <span className="rounded-full bg-[#FFF3EE] px-2.5 py-0.5 text-xs font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                                {q.lastMistakeCategory}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold tabular-nums">
                            <span
                              className={
                                q.avgScore <= 60
                                  ? "text-[#F2541B]"
                                  : "text-[#0CA84B]"
                              }
                            >
                              {q.avgScore}/100
                            </span>
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                            {q.personalNote || "—"}
                          </td>
                          <td
                            className="px-4 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => toggleRevealRow(q.id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                                revealed
                                  ? "border-[#1557C0] bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                                  : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              }`}
                            >
                              {revealed ? (
                                <>
                                  <EyeOff className="h-3 w-3" />
                                  Hide
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3 w-3" />
                                  Reveal
                                </>
                              )}
                            </button>
                          </td>
                        </tr>,
                        revealed && (
                          <tr
                            key={`${q.id}-reveal`}
                            className="bg-slate-50/70 dark:bg-slate-950/60"
                          >
                            <td colSpan={7} className="px-6 py-4">
                              <div className="space-y-3">
                                <MarkdownRenderer content={q.question} />
                                {q.keyPoints.length > 0 && (
                                  <div className="rounded-xl border border-[#1557C0]/20 bg-[#EEF4FF]/50 p-3 dark:bg-[#1557C0]/10">
                                    <div className="mb-1 text-xs font-bold text-[#1557C0] dark:text-sky-300">
                                      Key Points
                                    </div>
                                    <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                                      {q.keyPoints.map((kp, i) => (
                                        <li key={i}>{kp}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                                <div className="rounded-xl border border-[#0CA84B]/30 bg-[#ECFDF3]/40 p-3 dark:bg-[#0CA84B]/10">
                                  <div className="mb-1.5 text-xs font-bold text-[#0CA84B]">
                                    Ideal Answer
                                  </div>
                                  <MarkdownRenderer content={q.idealAnswer} />
                                </div>
                              </div>
                            </td>
                          </tr>
                        ),
                      ];
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

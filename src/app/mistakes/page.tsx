"use client";

import {
  BookX,
  CheckSquare,
  Flag,
  Loader2,
  RefreshCw,
  Search,
  Square,
  Star,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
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
          (q.attemptCount > 0 && (q.lastScore ?? q.avgScore) <= 60) ||
          q.flaggedDifficult ||
          q.bookmarked
        );
      }),
    [questions, activeRole]
  );

  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState<"topic" | "mistake" | "flat">("topic");
  const [filterTopic, setFilterTopic] = useState("ALL");
  const [filterMistake, setFilterMistake] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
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
            : "Flagged / Uncategorized";
      const list = map.get(key) ?? [];
      list.push(q);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [filtered, groupBy]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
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
          mockLevel: "Mixed",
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
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <BookX className="h-5 w-5 text-rose-600" />
            {activeRole} Mistake Notebook
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Vault of your weak (score &lt;= 6/10), flagged difficult, or
            bookmarked {activeRole} questions.
          </p>
        </div>

        <button
          type="button"
          disabled={selectedIds.size === 0 || launching}
          onClick={handleRemixSelected}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
        >
          {launching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Retry Selected ({selectedIds.size})
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by question, topic, or personal note..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <select
          value={filterTopic}
          onChange={(e) => setFilterTopic(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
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
          onChange={(e) => setFilterMistake(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="ALL">All Mistake Categories</option>
          {mistakes.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs dark:bg-slate-800">
          {(
            [
              { id: "topic", label: "Group: Topic" },
              { id: "mistake", label: "Group: Mistake" },
              { id: "flat", label: "Flat" },
            ] as const
          ).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroupBy(g.id)}
              className={`rounded-md px-2.5 py-1 font-medium ${
                groupBy === g.id
                  ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100"
                  : "text-slate-500"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Your {activeRole} Mistake Notebook is clean!
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([groupName, items]) => (
            <div
              key={groupName}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-xs font-bold">{groupName}</span>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold tabular-nums dark:bg-slate-800">
                  {items.length} question(s)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                    <tr>
                      <th className="w-10 px-4 py-2.5"></th>
                      <th className="px-4 py-2.5 font-semibold">Question</th>
                      <th className="px-4 py-2.5 font-semibold">Topic</th>
                      <th className="px-4 py-2.5 font-semibold">
                        Mistake Category
                      </th>
                      <th className="px-4 py-2.5 font-semibold">
                        Last / Avg (0–100)
                      </th>
                      <th className="px-4 py-2.5 font-semibold">
                        Personal Note
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((q) => {
                      const checked = selectedIds.has(q.id);
                      return (
                        <tr
                          key={q.id}
                          onClick={() => toggleSelect(q.id)}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3">
                            {checked ? (
                              <CheckSquare className="h-4 w-4 text-indigo-600" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400" />
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {getQuestionTitle(q)}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                              <span className="font-mono">{q.id}</span>
                              <span>• {q.difficulty}</span>
                              {q.flaggedDifficult && (
                                <span className="inline-flex items-center gap-0.5 text-rose-600">
                                  <Flag className="h-2.5 w-2.5" /> Flagged
                                </span>
                              )}
                              {q.bookmarked && (
                                <span className="inline-flex items-center gap-0.5 text-amber-600">
                                  <Star className="h-2.5 w-2.5 fill-amber-500" />{" "}
                                  Bookmarked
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
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                {q.lastMistakeCategory}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold tabular-nums">
                            <span
                              className={
                                (q.lastScore ?? q.avgScore) <= 60
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-emerald-600 dark:text-emerald-400"
                              }
                            >
                              {q.lastScore ?? q.avgScore}
                            </span>
                            <span className="text-slate-400">
                              {" "}
                              / avg {q.avgScore}
                            </span>
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                            {q.personalNote || "—"}
                          </td>
                        </tr>
                      );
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

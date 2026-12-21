"use client";

import {
  ChevronDown,
  ChevronRight,
  FolderTree,
  GitBranch,
  Layers,
  Play,
  Share2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { getRoadmapForRole, LEAF_BY_ID } from "@/lib/roadmap";
import type { JobRole, QuestionRecord } from "@/types/domain";

export function RoadmapTree({
  role,
  questions,
  selectedLeafId,
  onSelectLeaf,
  onLaunchTopicMock,
}: {
  role: JobRole;
  questions: QuestionRecord[];
  selectedLeafId: string | "ALL";
  onSelectLeaf: (leafId: string | "ALL") => void;
  onLaunchTopicMock?: (leafId: string) => void;
}) {
  const branches = useMemo(() => getRoadmapForRole(role), [role]);
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(branches.map((b) => b.id))
  );

  const statsByLeaf = useMemo(() => {
    const map = new Map<
      string,
      { count: number; avgScore: number | null; attempted: number }
    >();
    const roleQuestions = questions.filter((q) =>
      role === "SDE/SWE" ? q.forSwe : q.forQuant
    );
    const grouped = new Map<string, QuestionRecord[]>();
    for (const q of roleQuestions) {
      const arr = grouped.get(q.topicId) ?? [];
      arr.push(q);
      grouped.set(q.topicId, arr);
    }
    for (const [tid, list] of grouped.entries()) {
      const attemptedList = list.filter((q) => q.attemptCount > 0);
      const avg =
        attemptedList.length > 0
          ? Math.round(
              attemptedList.reduce((s, q) => s + q.avgScore, 0) /
                attemptedList.length
            )
          : null;
      map.set(tid, {
        count: list.length,
        avgScore: avg,
        attempted: attemptedList.length,
      });
    }
    return map;
  }, [questions, role]);

  const toggleBranch = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {/* Root Node */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <FolderTree className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold">
              {role === "QuantDeveloper"
                ? "QuantDeveloper Roadmap (Quant-Developers-Resources)"
                : "SDE / SWE Engineering Roadmap"}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              Click any leaf node to inspect just that topic&apos;s bank, or
              view the entire role bank.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectLeaf("ALL")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            selectedLeafId === "ALL"
              ? "bg-indigo-600 text-white shadow-xs"
              : "border border-indigo-300 bg-white text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Entire {role} Bank
        </button>
      </div>

      {/* Tree Branches & Leaf Nodes */}
      <div className="space-y-3">
        {branches.map((branch) => {
          const isOpen = expanded.has(branch.id);
          const branchQCount = branch.leafIds.reduce(
            (sum, lid) => sum + (statsByLeaf.get(lid)?.count ?? 0),
            0
          );
          return (
            <div
              key={branch.id}
              className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => toggleBranch(branch.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-2.5">
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  )}
                  <GitBranch className="h-4 w-4 text-indigo-500" />
                  <div>
                    <div className="text-xs font-bold">{branch.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {branch.subtitle}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                  {branch.leafIds.length} topics • {branchQCount} Qs
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="relative space-y-2 border-l-2 border-indigo-200 pl-4 dark:border-indigo-900/70">
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                      {branch.leafIds.map((leafId) => {
                        const leaf = LEAF_BY_ID.get(leafId);
                        if (!leaf) return null;
                        const st = statsByLeaf.get(leafId) ?? {
                          count: 0,
                          avgScore: null,
                          attempted: 0,
                        };
                        const active = selectedLeafId === leafId;
                        const isShared = leaf.roles.length > 1;
                        const masteryTone =
                          st.avgScore === null
                            ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            : st.avgScore > 75
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : st.avgScore >= 50
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";

                        return (
                          <div
                            key={leafId}
                            onClick={() => onSelectLeaf(leafId)}
                            className={`group relative cursor-pointer rounded-xl border p-3 transition ${
                              active
                                ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:bg-indigo-950/40"
                                : "border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold leading-snug">
                                {leaf.label}
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${masteryTone}`}
                              >
                                {st.avgScore !== null
                                  ? `${st.avgScore}/100`
                                  : "New"}
                              </span>
                            </div>

                            <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                              {leaf.description}
                            </p>

                            <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px]">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {st.count} Qs
                                </span>
                                {isShared && (
                                  <span
                                    className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                                    title="Shared leaf across SDE/SWE and QuantDeveloper"
                                  >
                                    <Share2 className="h-2.5 w-2.5" />
                                    SWE+Quant
                                  </span>
                                )}
                              </div>

                              {onLaunchTopicMock && st.count > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onLaunchTopicMock(leafId);
                                  }}
                                  className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-0.5 font-semibold text-white opacity-90 hover:bg-indigo-700 group-hover:opacity-100"
                                >
                                  <Play className="h-2.5 w-2.5" />
                                  Mock
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

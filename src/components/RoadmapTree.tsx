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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1557C0]/25 bg-[#EEF4FF]/60 p-4 dark:border-[#1557C0]/40 dark:bg-[#1557C0]/10">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1557C0] text-white">
            <FolderTree className="h-4 w-4" />
          </div>
          <div className="text-sm font-bold text-[#0A224E] dark:text-white">
            {role} Topic Tree
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectLeaf("ALL")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
            selectedLeafId === "ALL"
              ? "bg-[#1557C0] text-white shadow-xs"
              : "border border-[#1557C0]/30 bg-white text-[#1557C0] hover:bg-slate-50 dark:bg-slate-900 dark:text-sky-300"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          All {role} Topics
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
              className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => toggleBranch(branch.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-2.5">
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  )}
                  <GitBranch className="h-4 w-4 text-[#1557C0]" />
                  <div>
                    <div className="text-sm font-bold text-[#0A224E] dark:text-white">
                      {branch.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {branch.subtitle}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-0.5 font-mono text-xs font-bold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                  {branchQCount} Qs
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="border-l-2 border-[#1557C0]/30 pl-4">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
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
                            : st.avgScore > 60
                              ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                              : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300";

                        return (
                          <div
                            key={leafId}
                            onClick={() => onSelectLeaf(leafId)}
                            className={`group cursor-pointer rounded-xl border p-3.5 transition ${
                              active
                                ? "border-[#1557C0] bg-[#EEF4FF]/80 ring-1 ring-[#1557C0] dark:bg-[#1557C0]/15"
                                : "border-slate-200 bg-white hover:border-[#1557C0]/60 dark:border-slate-800 dark:bg-slate-900"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold leading-snug text-[#0A224E] dark:text-white">
                                {leaf.label}
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${masteryTone}`}
                              >
                                {st.avgScore !== null
                                  ? `${st.avgScore}/100`
                                  : "New"}
                              </span>
                            </div>

                            <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                              {leaf.description}
                            </p>

                            <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {st.count} Qs
                                </span>
                                {isShared && (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#EEF4FF] px-2 py-0.5 font-semibold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                                    <Share2 className="h-3 w-3" />
                                    Shared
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
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#1557C0] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#10469E]"
                                >
                                  <Play className="h-3 w-3" />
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

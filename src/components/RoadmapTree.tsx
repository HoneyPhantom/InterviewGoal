"use client";

import {
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronDown,
  ChevronRight,
  FolderTree,
  GitBranch,
  Layers,
  Play,
  Search,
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
  const [search, setSearch] = useState("");
  const [hideEmpty, setHideEmpty] = useState(false);

  const statsByLeaf = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        avgScore: number | null;
        attempted: number;
        avgMinutes: number | null;
      }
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
      const avgMin =
        list.length > 0
          ? Math.round(
              list.reduce((s, q) => s + q.solveTimeMinutes, 0) / list.length
            )
          : null;
      map.set(tid, {
        count: list.length,
        avgScore: avg,
        attempted: attemptedList.length,
        avgMinutes: avgMin,
      });
    }
    return map;
  }, [questions, role]);

  const roleSummary = useMemo(() => {
    const allStats = branches.flatMap((b) =>
      b.leafIds.map((lid) => statsByLeaf.get(lid))
    );
    const totalQuestions = allStats.reduce((s, st) => s + (st?.count ?? 0), 0);
    const scoredLeaves = allStats.filter(
      (st): st is NonNullable<typeof st> =>
        Boolean(st && st.avgScore !== null)
    );
    const trackStrength =
      scoredLeaves.length > 0
        ? Math.round(
            scoredLeaves.reduce((s, st) => s + (st.avgScore ?? 0), 0) /
              scoredLeaves.length
          )
        : null;
    const totalTopics = branches.reduce((s, b) => s + b.leafIds.length, 0);
    const coveredTopics = allStats.filter((st) => (st?.count ?? 0) > 0).length;
    return { totalQuestions, trackStrength, totalTopics, coveredTopics };
  }, [branches, statsByLeaf]);

  const toggleBranch = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpanded(new Set(branches.map((b) => b.id)));
  const collapseAll = () => setExpanded(new Set());

  const searchLower = search.trim().toLowerCase();

  return (
    <div className="space-y-4">
      {/* Eagle-View Summary & Controls */}
      <div className="space-y-3 rounded-2xl border border-[#1557C0]/25 bg-[#EEF4FF]/60 p-4 dark:border-[#1557C0]/40 dark:bg-[#1557C0]/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1557C0] text-white">
              <FolderTree className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold text-[#0A224E] dark:text-white">
                {role} Eagle-View Topic Tree
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>
                  {roleSummary.coveredTopics}/{roleSummary.totalTopics} topics
                  populated ({roleSummary.totalQuestions} Qs)
                </span>
                <span>•</span>
                <span
                  className={
                    roleSummary.trackStrength === null
                      ? "text-slate-500"
                      : roleSummary.trackStrength > 60
                        ? "text-[#0CA84B]"
                        : "text-[#F2541B]"
                  }
                >
                  Track Strength:{" "}
                  {roleSummary.trackStrength !== null
                    ? `${roleSummary.trackStrength}/100`
                    : "Not graded yet"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectLeaf("ALL")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              selectedLeafId === "ALL"
                ? "bg-[#1557C0] text-white shadow-xs"
                : "border border-[#1557C0]/30 bg-white text-[#1557C0] hover:bg-slate-50 dark:bg-slate-900 dark:text-sky-300"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            All {role} Topics
          </button>
        </div>

        {/* Eagle-View Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter topics in tree..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs font-medium text-[#0A224E] focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={() => setHideEmpty((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
              hideEmpty
                ? "border-[#1557C0] bg-[#1557C0] text-white"
                : "border-slate-300 bg-white text-[#0A224E] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            {hideEmpty ? "Showing Active (>0 Qs)" : "Hide 0-Q Topics"}
          </button>

          <button
            type="button"
            onClick={expandAll}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0A224E] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
            Expand All
          </button>

          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0A224E] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" />
            Eagle Summary
          </button>
        </div>
      </div>

      {/* Tree Branches & Vertical Stacked Leaves (Down & Down) */}
      <div className="space-y-3">
        {branches.map((branch) => {
          const isOpen = expanded.has(branch.id) || Boolean(searchLower);
          const visibleLeaves = branch.leafIds
            .map((lid) => LEAF_BY_ID.get(lid))
            .filter((leaf): leaf is NonNullable<typeof leaf> => {
              if (!leaf) return false;
              const st = statsByLeaf.get(leaf.id);
              if (hideEmpty && (!st || st.count === 0)) return false;
              if (!searchLower) return true;
              return (
                leaf.label.toLowerCase().includes(searchLower) ||
                leaf.description.toLowerCase().includes(searchLower) ||
                branch.title.toLowerCase().includes(searchLower)
              );
            });

          if ((searchLower || hideEmpty) && visibleLeaves.length === 0) {
            return null;
          }

          const branchQCount = branch.leafIds.reduce(
            (sum, lid) => sum + (statsByLeaf.get(lid)?.count ?? 0),
            0
          );
          const branchAttemptedStats = branch.leafIds
            .map((lid) => statsByLeaf.get(lid))
            .filter(
              (st): st is NonNullable<typeof st> =>
                Boolean(st && st.avgScore !== null)
            );
          const branchStrength =
            branchAttemptedStats.length > 0
              ? Math.round(
                  branchAttemptedStats.reduce(
                    (sum, st) => sum + (st.avgScore ?? 0),
                    0
                  ) / branchAttemptedStats.length
                )
              : null;

          return (
            <div
              key={branch.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => toggleBranch(branch.id)}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <GitBranch className="h-4 w-4 shrink-0 text-[#1557C0]" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0A224E] dark:text-white">
                      {branch.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {branch.subtitle}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  {/* Branch Average Strength Bar */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Strength
                    </span>
                    <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          branchStrength === null
                            ? "bg-slate-300 dark:bg-slate-700"
                            : branchStrength > 60
                              ? "bg-[#0CA84B]"
                              : "bg-[#F2541B]"
                        }`}
                        style={{
                          width: `${branchStrength ?? 0}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`w-14 text-right font-mono text-xs font-bold tabular-nums ${
                        branchStrength === null
                          ? "text-slate-400"
                          : branchStrength > 60
                            ? "text-[#0CA84B]"
                            : "text-[#F2541B]"
                      }`}
                    >
                      {branchStrength !== null ? `${branchStrength}/100` : "New"}
                    </span>
                  </div>

                  <span className="rounded-full bg-slate-100 px-3 py-0.5 font-mono text-xs font-bold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                    {branchQCount} Qs
                  </span>
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="flex flex-col space-y-2 border-l-2 border-[#1557C0]/30 pl-4">
                    {visibleLeaves.map((leaf) => {
                      const st = statsByLeaf.get(leaf.id) ?? {
                        count: 0,
                        avgScore: null,
                        attempted: 0,
                        avgMinutes: null,
                      };
                      const active = selectedLeafId === leaf.id;
                      const isShared = leaf.roles.length > 1;
                      const strengthVal = st.avgScore;

                      return (
                        <div
                          key={leaf.id}
                          onClick={() => onSelectLeaf(leaf.id)}
                          className={`group relative flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                            active
                              ? "border-[#1557C0] bg-[#EEF4FF]/80 ring-1 ring-[#1557C0] dark:bg-[#1557C0]/15"
                              : "border-slate-200 bg-white hover:border-[#1557C0]/60 dark:border-slate-800 dark:bg-slate-900"
                          }`}
                        >
                          {/* Tree horizontal connector tick */}
                          <span
                            aria-hidden="true"
                            className="absolute top-1/2 -left-4 h-0.5 w-4 bg-[#1557C0]/30"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#0A224E] dark:text-white">
                                {leaf.label}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {st.count} Qs
                              </span>
                              {st.avgMinutes !== null && (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  ~{st.avgMinutes}m/Q
                                </span>
                              )}
                              {isShared && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                                  <Share2 className="h-3 w-3" />
                                  SWE + Quant
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {leaf.description}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            {/* Per-Topic Average Strength Score */}
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-slate-500">
                                Avg Score:
                              </span>
                              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    strengthVal === null
                                      ? "bg-slate-300 dark:bg-slate-700"
                                      : strengthVal > 60
                                        ? "bg-[#0CA84B]"
                                        : "bg-[#F2541B]"
                                  }`}
                                  style={{
                                    width: `${strengthVal ?? 0}%`,
                                  }}
                                />
                              </div>
                              <span
                                className={`w-16 text-right font-mono text-xs font-extrabold tabular-nums ${
                                  strengthVal === null
                                    ? "text-slate-400"
                                    : strengthVal > 60
                                      ? "text-[#0CA84B]"
                                      : "text-[#F2541B]"
                                }`}
                              >
                                {strengthVal !== null
                                  ? `${strengthVal}/100`
                                  : "New"}
                              </span>
                            </div>

                            {onLaunchTopicMock && st.count > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onLaunchTopicMock(leaf.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-[#1557C0] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#10469E]"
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
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

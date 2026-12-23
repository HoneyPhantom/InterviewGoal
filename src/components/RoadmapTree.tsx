"use client";

import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FolderTree,
  GitBranch,
  Layers,
  Play,
  Search,
  Share2,
  StickyNote,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import {
  RoadmapNotesModal,
  type RoadmapNoteTarget,
} from "@/components/RoadmapNotesModal";
import {
  getGroupLeafIds,
  getRoadmapForRole,
  LEAF_BY_ID,
  type RoadmapBranch,
  type RoadmapSubtopicGroup,
} from "@/lib/roadmap";
import type { JobRole, QuestionRecord } from "@/types/domain";

interface LeafStat {
  count: number;
  avgScore: number | null;
  attempted: number;
  avgMinutes: number | null;
}

function collectAllExpandableIds(role: JobRole): Set<string> {
  const branches = getRoadmapForRole(role);
  const ids = new Set<string>();
  const walkGroup = (g: RoadmapSubtopicGroup) => {
    ids.add(g.id);
    if (g.children) {
      for (const ch of g.children) walkGroup(ch);
    }
  };
  for (const b of branches) {
    ids.add(b.id);
    for (const sg of b.subtopics) walkGroup(sg);
  }
  return ids;
}

function collectGroupDescendantScopeIds(group: RoadmapSubtopicGroup): string[] {
  const ids: string[] = [group.id, ...getGroupLeafIds(group)];
  if (group.children) {
    for (const ch of group.children) {
      ids.push(...collectGroupDescendantScopeIds(ch));
    }
  }
  return Array.from(new Set(ids));
}

function collectBranchDescendantScopeIds(branch: RoadmapBranch): string[] {
  const ids: string[] = [branch.id, ...branch.leafIds];
  for (const sg of branch.subtopics) {
    ids.push(...collectGroupDescendantScopeIds(sg));
  }
  return Array.from(new Set(ids));
}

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
  const { roadmapNotes } = useApp();
  const branches = useMemo(() => getRoadmapForRole(role), [role]);
  const [expanded, setExpanded] = useState<Set<string>>(() =>
    collectAllExpandableIds(role)
  );
  const [search, setSearch] = useState("");
  const [hideEmpty, setHideEmpty] = useState(false);
  const [noteTarget, setNoteTarget] = useState<RoadmapNoteTarget | null>(null);

  const noteCountByScopeId = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of roadmapNotes) {
      map.set(n.scopeId, (map.get(n.scopeId) ?? 0) + 1);
    }
    return map;
  }, [roadmapNotes]);

  const countNotesInScopes = (scopeIds: string[]): number => {
    let total = 0;
    for (const id of scopeIds) {
      total += noteCountByScopeId.get(id) ?? 0;
    }
    return total;
  };

  const statsByLeaf = useMemo(() => {
    const map = new Map<string, LeafStat>();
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

  const computeAggregatedStats = (
    leafIds: string[]
  ): { qCount: number; strength: number | null } => {
    const qCount = leafIds.reduce(
      (sum, lid) => sum + (statsByLeaf.get(lid)?.count ?? 0),
      0
    );
    const attemptedStats = leafIds
      .map((lid) => statsByLeaf.get(lid))
      .filter((st): st is LeafStat => Boolean(st && st.avgScore !== null));
    const strength =
      attemptedStats.length > 0
        ? Math.round(
            attemptedStats.reduce((sum, st) => sum + (st.avgScore ?? 0), 0) /
              attemptedStats.length
          )
        : null;
    return { qCount, strength };
  };

  const roleSummary = useMemo(() => {
    const allIds = branches.flatMap((b) => b.leafIds);
    const uniqueIds = Array.from(new Set(allIds));
    const totalQuestions = uniqueIds.reduce(
      (s, lid) => s + (statsByLeaf.get(lid)?.count ?? 0),
      0
    );
    const scoredLeaves = uniqueIds
      .map((lid) => statsByLeaf.get(lid))
      .filter((st): st is LeafStat => Boolean(st && st.avgScore !== null));
    const trackStrength =
      scoredLeaves.length > 0
        ? Math.round(
            scoredLeaves.reduce((s, st) => s + (st.avgScore ?? 0), 0) /
              scoredLeaves.length
          )
        : null;
    const totalTopics = uniqueIds.length;
    const coveredTopics = uniqueIds.filter(
      (lid) => (statsByLeaf.get(lid)?.count ?? 0) > 0
    ).length;
    return { totalQuestions, trackStrength, totalTopics, coveredTopics };
  }, [branches, statsByLeaf]);

  const toggleNode = (nodeId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const expandAll = () => setExpanded(collectAllExpandableIds(role));
  const collapseAll = () => setExpanded(new Set());

  const searchLower = search.trim().toLowerCase();

  const leafMatches = (leafId: string, ancestorTitles: string[]): boolean => {
    const leaf = LEAF_BY_ID.get(leafId);
    if (!leaf) return false;
    const st = statsByLeaf.get(leaf.id);
    if (hideEmpty && (!st || st.count === 0)) return false;
    if (!searchLower) return true;
    return (
      leaf.id.toLowerCase().includes(searchLower) ||
      leaf.label.toLowerCase().includes(searchLower) ||
      leaf.subtopic.toLowerCase().includes(searchLower) ||
      leaf.description.toLowerCase().includes(searchLower) ||
      ancestorTitles.some((t) => t.toLowerCase().includes(searchLower))
    );
  };

  const groupHasVisibleLeaves = (
    group: RoadmapSubtopicGroup,
    ancestorTitles: string[]
  ): boolean => {
    const titles = [...ancestorTitles, group.title, group.subtitle || ""];
    if (group.leafIds?.some((lid) => leafMatches(lid, titles))) return true;
    if (group.children?.some((ch) => groupHasVisibleLeaves(ch, titles)))
      return true;
    return false;
  };

  const renderStrengthBadge = (strength: number | null, compact = false) => (
    <div className="flex items-center gap-2">
      {!compact && (
        <span className="text-[11px] font-semibold text-slate-500">
          Strength
        </span>
      )}
      <div
        className={`h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 ${
          compact ? "w-16" : "w-20"
        }`}
      >
        <div
          className={`h-full rounded-full transition-all ${
            strength === null
              ? "bg-slate-300 dark:bg-slate-700"
              : strength > 60
                ? "bg-[#0CA84B]"
                : "bg-[#F2541B]"
          }`}
          style={{ width: `${strength ?? 0}%` }}
        />
      </div>
      <span
        className={`w-14 text-right font-mono text-xs font-bold tabular-nums ${
          strength === null
            ? "text-slate-400"
            : strength > 60
              ? "text-[#0CA84B]"
              : "text-[#F2541B]"
        }`}
      >
        {strength !== null ? `${strength}/100` : "New"}
      </span>
    </div>
  );

  const renderNotesButton = (
    target: RoadmapNoteTarget,
    noteCount: number,
    compact = false
  ) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setNoteTarget(target);
      }}
      className={`inline-flex items-center gap-1 rounded-lg border font-bold transition ${
        compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${
        noteCount > 0
          ? "border-[#1557C0]/35 bg-[#EEF4FF] text-[#1557C0] hover:bg-[#1557C0]/15 dark:border-[#1557C0]/50 dark:bg-[#1557C0]/20 dark:text-sky-300"
          : "border-slate-300 bg-white text-slate-600 hover:border-[#1557C0]/50 hover:text-[#1557C0] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
      }`}
      title={`Open Personal & All-Users Notes for ${target.scopeLabel}`}
    >
      <StickyNote className="h-3 w-3" />
      Notes
      {noteCount > 0 && (
        <span className="rounded bg-white/80 px-1 font-mono text-[10px] dark:bg-slate-950/80">
          {noteCount}
        </span>
      )}
    </button>
  );

  const renderLeafRow = (leafId: string) => {
    const leaf = LEAF_BY_ID.get(leafId);
    if (!leaf) return null;
    const st: LeafStat = statsByLeaf.get(leaf.id) ?? {
      count: 0,
      avgScore: null,
      attempted: 0,
      avgMinutes: null,
    };
    const active = selectedLeafId === leaf.id;
    const isShared = leaf.roles.length > 1;
    const noteCount = noteCountByScopeId.get(leaf.id) ?? 0;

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
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {leaf.id}
            </code>
            <span>{leaf.description}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {renderStrengthBadge(st.avgScore, false)}
          {renderNotesButton(
            {
              scopeType: "leaf",
              scopeId: leaf.id,
              scopeLabel: leaf.label,
              descendantScopeIds: [],
            },
            noteCount,
            true
          )}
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
  };

  const renderSubtopicGroup = (
    group: RoadmapSubtopicGroup,
    ancestorTitles: string[],
    depth = 0
  ) => {
    if (!groupHasVisibleLeaves(group, ancestorTitles)) return null;
    const titles = [...ancestorTitles, group.title, group.subtitle || ""];
    const isGroupOpen = expanded.has(group.id) || Boolean(searchLower);
    const groupLeafIds = getGroupLeafIds(group);
    const { qCount, strength } = computeAggregatedStats(groupLeafIds);
    const directLeaves = (group.leafIds ?? []).filter((lid) =>
      leafMatches(lid, titles)
    );
    const descendantIds = collectGroupDescendantScopeIds(group);
    const noteCount = countNotesInScopes(descendantIds);

    return (
      <div
        key={group.id}
        className={`relative rounded-xl border ${
          depth === 0
            ? "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            : "border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60"
        }`}
      >
        <span
          aria-hidden="true"
          className="absolute top-5 -left-4 h-0.5 w-4 bg-[#1557C0]/30"
        />

        <div className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => toggleNode(group.id)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left hover:opacity-80"
          >
            {isGroupOpen ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            )}
            <div className="min-w-0">
              <div
                className={`font-bold ${
                  depth === 0
                    ? "text-[13px] text-[#0A224E] dark:text-slate-100"
                    : "text-xs text-[#1557C0] dark:text-sky-300"
                }`}
              >
                {group.title}
              </div>
              {group.subtitle && (
                <div className="text-[11px] text-slate-500">
                  {group.subtitle}
                </div>
              )}
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            {renderStrengthBadge(strength, true)}
            {renderNotesButton(
              {
                scopeType: "subtopic",
                scopeId: group.id,
                scopeLabel: group.title,
                descendantScopeIds: descendantIds,
              },
              noteCount,
              true
            )}
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
              {qCount} Qs
            </span>
          </div>
        </div>

        {isGroupOpen && (
          <div className="border-t border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
            <div className="flex flex-col space-y-2 border-l-2 border-[#1557C0]/25 pl-4">
              {group.children?.map((child) =>
                renderSubtopicGroup(child, titles, depth + 1)
              )}
              {directLeaves.map((lid) => renderLeafRow(lid))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Eagle View Summary & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-[#1557C0]" />
            <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
              {role} Roadmap &amp; Nested Topics Tree
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-[#EEF4FF] px-2.5 py-1 font-mono font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
              {roleSummary.totalQuestions} Qs
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {roleSummary.coveredTopics}/{roleSummary.totalTopics} Topics
            </span>
            {roleSummary.trackStrength !== null && (
              <span
                className={`rounded-lg px-2.5 py-1 font-mono font-bold ${
                  roleSummary.trackStrength > 60
                    ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                    : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                }`}
              >
                Strength {roleSummary.trackStrength}/100
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topic or topicId..."
              className="w-48 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <button
            type="button"
            onClick={() => setHideEmpty((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              hideEmpty
                ? "border-[#1557C0] bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {hideEmpty ? "Active Topics" : "Hide 0-Q"}
          </button>

          <button
            type="button"
            onClick={() => onSelectLeaf("ALL")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              selectedLeafId === "ALL"
                ? "bg-[#0A224E] text-white"
                : "border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            All Topics
          </button>

          <button
            type="button"
            onClick={expandAll}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0A224E] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
            Expand All
          </button>

          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0A224E] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" />
            Eagle Summary
          </button>
        </div>
      </div>

      {/* Vertical Stacked Pillars -> Subtopics -> Nested Child Subtopics -> Leaves */}
      <div className="space-y-3">
        {branches.map((branch) => {
          const isOpen = expanded.has(branch.id) || Boolean(searchLower);
          const branchVisible = branch.subtopics.some((sg) =>
            groupHasVisibleLeaves(sg, [branch.title, branch.subtitle])
          );
          if ((searchLower || hideEmpty) && !branchVisible) {
            return null;
          }

          const { qCount: branchQCount, strength: branchStrength } =
            computeAggregatedStats(branch.leafIds);
          const branchDescendantIds = collectBranchDescendantScopeIds(branch);
          const branchNoteCount = countNotesInScopes(branchDescendantIds);

          return (
            <div
              key={branch.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleNode(branch.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80"
                >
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
                </button>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  {renderStrengthBadge(branchStrength, false)}
                  {renderNotesButton(
                    {
                      scopeType: "branch",
                      scopeId: branch.id,
                      scopeLabel: branch.title,
                      descendantScopeIds: branchDescendantIds,
                    },
                    branchNoteCount,
                    false
                  )}
                  <span className="rounded-full bg-slate-100 px-3 py-0.5 font-mono text-xs font-bold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                    {branchQCount} Qs
                  </span>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="flex flex-col space-y-2.5 border-l-2 border-[#1557C0]/30 pl-4">
                    {branch.subtopics.map((sg) =>
                      renderSubtopicGroup(sg, [branch.title, branch.subtitle], 0)
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <RoadmapNotesModal
        key={noteTarget ? `${role}:${noteTarget.scopeId}` : "closed"}
        target={noteTarget}
        role={role}
        onClose={() => setNoteTarget(null)}
      />
    </div>
  );
}

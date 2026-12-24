"use client";

import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  Eye,
  FileJson,
  Loader2,
  Pencil,
  Play,
  Search,
  Share2,
  StickyNote,
  Trash2,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useApp } from "@/components/AppContext";
import { EditQuestionModal } from "@/components/EditQuestionModal";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { RoadmapTree } from "@/components/RoadmapTree";
import { getQuestionTitle } from "@/lib/presets";
import { LEAF_BY_ID } from "@/lib/roadmap";
import type { MockTest, QuestionRecord, RoadmapNote } from "@/types/domain";

export default function RoadmapPage() {
  const router = useRouter();
  const {
    user,
    activeRole,
    questions,
    roadmapNotes,
    totalNotesCount,
    notesHasMore,
    loadingMoreNotes,
    loadMoreRoadmapNotes,
    patchNoteViewLocal,
    refreshBootstrap,
  } = useApp();
  const [selectedLeafId, setSelectedLeafId] = useState<string | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [notesSearch, setNotesSearch] = useState("");
  const [notesFilterMine, setNotesFilterMine] = useState(false);
  const [showTopNotes, setShowTopNotes] = useState(false);
  const [expandedNoteIds, setExpandedNoteIds] = useState<Set<string>>(
    () => new Set()
  );
  const viewedNotesRef = useRef<Set<string>>(new Set());
  const [launching, setLaunching] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionRecord | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const matchingNotes = useMemo(() => {
    const term = notesSearch.trim().toLowerCase();
    return roadmapNotes
      .filter((n) => {
        if (notesFilterMine && n.userId !== user?.id) return false;
        if (!term) return n.role === activeRole;
        return (
          n.heading.toLowerCase().includes(term) ||
          n.content.toLowerCase().includes(term) ||
          n.scopeLabel.toLowerCase().includes(term) ||
          n.scopeId.toLowerCase().includes(term) ||
          n.username.toLowerCase().includes(term)
        );
      })
      .sort(
        (a, b) =>
          b.viewCount - a.viewCount || b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [roadmapNotes, notesSearch, notesFilterMine, user?.id, activeRole]);

  const toggleNoteExpand = async (note: RoadmapNote) => {
    const isOpen = expandedNoteIds.has(note.id);
    setExpandedNoteIds((prev) => {
      const next = new Set(prev);
      if (isOpen) next.delete(note.id);
      else next.add(note.id);
      return next;
    });
    if (!isOpen && !viewedNotesRef.current.has(note.id)) {
      viewedNotesRef.current.add(note.id);
      try {
        const res = await fetch(
          `/api/roadmap-notes/${encodeURIComponent(note.id)}/view`,
          { method: "POST" }
        );
        if (res.ok) {
          const json = (await res.json()) as { viewCount?: number };
          if (typeof json.viewCount === "number") {
            patchNoteViewLocal(note.id, json.viewCount);
          }
        }
      } catch {
        // Ignore telemetry errors
      }
    }
  };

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

  const showNotesResults = notesSearch.trim().length > 0 || showTopNotes;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-extrabold text-[#0A224E] dark:text-white">
            {activeRole} Roadmap
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Click a topic leaf to filter questions, view shared notes, or start a drill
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
              Add Questions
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

      {/* Search All Roadmap Notes */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-[#1557C0]" />
            <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
              Search All Notes
            </h3>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {totalNotesCount || roadmapNotes.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={notesSearch}
                onChange={(e) => setNotesSearch(e.target.value)}
                placeholder="Search note headings, content, @user..."
                className="w-64 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <button
              type="button"
              onClick={() => setNotesFilterMine((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                notesFilterMine
                  ? "border-[#0CA84B] bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {notesFilterMine ? "My Notes" : "All Users"}
            </button>

            <button
              type="button"
              onClick={() => setShowTopNotes((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                showNotesResults
                  ? "border-[#1557C0] bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {showNotesResults ? "Hide Notes" : "Browse Top Notes"}
            </button>

            {notesHasMore && (
              <button
                type="button"
                disabled={loadingMoreNotes}
                onClick={() =>
                  loadMoreRoadmapNotes(
                    notesSearch.trim()
                      ? { search: notesSearch.trim() }
                      : undefined
                  )
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#1557C0] hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300"
              >
                {loadingMoreNotes ? "Loading..." : "Search Server"}
              </button>
            )}
          </div>
        </div>

        {showNotesResults && (
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            {matchingNotes.length === 0 ? (
              <p className="text-xs text-slate-500">
                No matching notes found.
                {notesHasMore ? " Try Search Server to query older notes." : ""}
              </p>
            ) : (
              matchingNotes.slice(0, 12).map((note) => {
                const isOpen = expandedNoteIds.has(note.id);
                const isLeafScope = LEAF_BY_ID.has(note.scopeId);
                return (
                  <div
                    key={note.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleNoteExpand(note)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleNoteExpand(note);
                        }
                      }}
                      className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-100/70 dark:hover:bg-slate-900"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#1557C0]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        )}
                        <span className="truncate text-xs font-bold text-[#0A224E] dark:text-white">
                          {note.heading}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <User className="h-2.5 w-2.5" />@{note.username}
                        </span>
                        <span className="hidden truncate rounded bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-semibold text-[#1557C0] sm:inline dark:bg-[#1557C0]/20 dark:text-sky-300">
                          {note.scopeLabel}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <Eye className="h-3 w-3 text-[#1557C0]" />
                          {note.viewCount}
                        </span>
                        {isLeafScope && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLeafId(note.scopeId);
                            }}
                            className="rounded-lg border border-[#1557C0]/30 bg-white px-2 py-1 text-[11px] font-bold text-[#1557C0] hover:bg-[#EEF4FF] dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300"
                          >
                            Filter Topic
                          </button>
                        )}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                        <MarkdownRenderer content={note.content} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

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

"use client";

import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Search,
  StickyNote,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/AppContext";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import {
  loadLeafGuidesBatch,
  loadTopicGuide,
  type TopicGuide,
} from "@/data/topic-guides";
import type {
  JobRole,
  RoadmapNote,
  RoadmapNoteScopeType,
} from "@/types/domain";

export type NotesPanelTab = "general" | "personal" | "public";

export function RoadmapNotesPanel({
  role,
  scopeType,
  scopeId,
  scopeLabel,
  descendantScopeIds,
  questionId,
  showGeneralTab = false,
  defaultTab,
  defaultHeading = "",
  compact = false,
  onQuestionNoteChange,
}: {
  role: JobRole;
  scopeType: RoadmapNoteScopeType;
  scopeId: string;
  scopeLabel: string;
  descendantScopeIds: string[];
  questionId?: string;
  showGeneralTab?: boolean;
  defaultTab?: NotesPanelTab;
  defaultHeading?: string;
  compact?: boolean;
  onQuestionNoteChange?: (questionId: string, content: string) => void;
}) {
  const {
    user,
    roadmapNotes,
    notesHasMore,
    totalNotesCount,
    loadingMoreNotes,
    loadMoreRoadmapNotes,
    upsertRoadmapNoteLocal,
    removeRoadmapNoteLocal,
    patchNoteViewLocal,
    patchQuestionLocal,
  } = useApp();

  const initialTab: NotesPanelTab =
    defaultTab ?? (showGeneralTab ? "general" : "personal");
  const [activeTab, setActiveTab] = useState<NotesPanelTab>(initialTab);
  const [search, setSearch] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [heading, setHeading] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const viewedInSessionRef = useRef<Set<string>>(new Set());

  // Static General guide state (0 Worker calls, lazy CDN JS chunks)
  const [guide, setGuide] = useState<TopicGuide | null>(null);
  const [childGuides, setChildGuides] = useState<TopicGuide[]>([]);
  const [loadingGuide, setLoadingGuide] = useState(showGeneralTab);
  const [expandedGuideIds, setExpandedGuideIds] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    if (!showGeneralTab) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setLoadingGuide(true);
    });
    loadTopicGuide(scopeId)
      .then(async (loaded) => {
        if (cancelled) return;
        setGuide(loaded);
        if (loaded?.childLeafIds && loaded.childLeafIds.length > 0) {
          const children = await loadLeafGuidesBatch(loaded.childLeafIds);
          if (!cancelled) {
            setChildGuides(children);
          }
        } else {
          setChildGuides([]);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGuide(null);
          setChildGuides([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingGuide(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showGeneralTab, scopeId]);

  const scopeSet = useMemo(
    () => new Set([scopeId, ...descendantScopeIds]),
    [scopeId, descendantScopeIds]
  );

  const scopedNotes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return roadmapNotes
      .filter((n) => {
        if (questionId) {
          if (n.questionId !== questionId) return false;
        } else if (!scopeSet.has(n.scopeId)) {
          return false;
        }
        if (!term) return true;
        return (
          n.heading.toLowerCase().includes(term) ||
          n.content.toLowerCase().includes(term) ||
          n.username.toLowerCase().includes(term) ||
          n.scopeLabel.toLowerCase().includes(term)
        );
      })
      .sort(
        (a, b) =>
          b.viewCount - a.viewCount || b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [roadmapNotes, scopeSet, questionId, search]);

  const personalNotes = useMemo(
    () => scopedNotes.filter((n) => n.userId === user?.id),
    [scopedNotes, user?.id]
  );

  const visibleNotes =
    activeTab === "personal" ? personalNotes : scopedNotes;

  const guideTerm = search.trim().toLowerCase();
  const mainGuideMatches = useMemo(() => {
    if (!guide || !guideTerm) return true;
    return (
      guide.title.toLowerCase().includes(guideTerm) ||
      guide.subtitle.toLowerCase().includes(guideTerm) ||
      guide.markdown.toLowerCase().includes(guideTerm) ||
      guide.references.some((r) => r.toLowerCase().includes(guideTerm))
    );
  }, [guide, guideTerm]);

  const filteredChildGuides = useMemo(() => {
    if (!guideTerm) return childGuides;
    return childGuides.filter(
      (cg) =>
        cg.title.toLowerCase().includes(guideTerm) ||
        cg.subtitle.toLowerCase().includes(guideTerm) ||
        cg.markdown.toLowerCase().includes(guideTerm) ||
        cg.references.some((r) => r.toLowerCase().includes(guideTerm))
    );
  }, [childGuides, guideTerm]);

  const resetComposer = () => {
    setComposerOpen(false);
    setEditingNoteId(null);
    setHeading("");
    setContent("");
    setError(null);
  };

  const openNewComposer = () => {
    if (activeTab === "general") {
      setActiveTab("personal");
    }
    setEditingNoteId(null);
    setHeading(defaultHeading);
    setContent("");
    setError(null);
    setComposerOpen(true);
  };

  const startEdit = (note: RoadmapNote) => {
    if (activeTab === "general") {
      setActiveTab("personal");
    }
    setEditingNoteId(note.id);
    setHeading(note.heading);
    setContent(note.content);
    setError(null);
    setComposerOpen(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heading.trim() || !content.trim()) {
      setError("Both Heading and Notes body are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const isEdit = Boolean(editingNoteId);
      const res = await fetch(
        isEdit
          ? `/api/roadmap-notes/${encodeURIComponent(editingNoteId!)}`
          : "/api/roadmap-notes",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isEdit
              ? { heading: heading.trim(), content: content.trim() }
              : {
                  role,
                  scopeType,
                  scopeId,
                  scopeLabel,
                  ...(questionId ? { questionId } : {}),
                  heading: heading.trim(),
                  content: content.trim(),
                }
          ),
        }
      );
      const data = (await res.json()) as {
        note?: RoadmapNote | null;
        error?: string;
      };
      if (!res.ok || !data.note) {
        throw new Error(data.error || "Failed to save note");
      }
      upsertRoadmapNoteLocal(data.note);
      if (data.note.id.startsWith("qnote_") && data.note.questionId) {
        patchQuestionLocal(data.note.questionId, {
          personalNote: data.note.content,
        });
        onQuestionNoteChange?.(data.note.questionId, data.note.content);
      }
      resetComposer();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (note: RoadmapNote) => {
    setDeletingId(note.id);
    try {
      const res = await fetch(
        `/api/roadmap-notes/${encodeURIComponent(note.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        removeRoadmapNoteLocal(note.id);
        if (note.id.startsWith("qnote_") && note.questionId) {
          patchQuestionLocal(note.questionId, { personalNote: "" });
          onQuestionNoteChange?.(note.questionId, "");
        }
      }
    } finally {
      setDeletingId(null);
    }
  };

  const toggleExpandNote = async (note: RoadmapNote) => {
    const currentlyOpen = expandedIds.has(note.id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (currentlyOpen) next.delete(note.id);
      else next.add(note.id);
      return next;
    });

    if (!currentlyOpen && !viewedInSessionRef.current.has(note.id)) {
      viewedInSessionRef.current.add(note.id);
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
        // Ignore silent telemetry error
      }
    }
  };

  const toggleGuideSection = (id: string) => {
    setExpandedGuideIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div
      className={
        compact
          ? "overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          : "flex min-h-0 flex-1 flex-col overflow-hidden"
      }
    >
      {/* Top Tabs Bar: [General] | Personal Notes | All Users + Search + Add Note */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950 ${
          compact ? "px-3.5 py-2.5" : "px-5 py-3"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 text-xs font-bold dark:bg-slate-800">
          {showGeneralTab && (
            <button
              type="button"
              onClick={() => setActiveTab("general")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                activeTab === "general"
                  ? "bg-white text-[#1557C0] shadow-2xs dark:bg-slate-900 dark:text-sky-300"
                  : "text-slate-600 hover:text-[#0A224E] dark:text-slate-300"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              General
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab("personal")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              activeTab === "personal"
                ? "bg-white text-[#1557C0] shadow-2xs dark:bg-slate-900 dark:text-sky-300"
                : "text-slate-600 hover:text-[#0A224E] dark:text-slate-300"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Personal Notes ({personalNotes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("public")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              activeTab === "public"
                ? "bg-white text-[#1557C0] shadow-2xs dark:bg-slate-900 dark:text-sky-300"
                : "text-slate-600 hover:text-[#0A224E] dark:text-slate-300"
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            All Users ({scopedNotes.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === "general"
                  ? "Filter guide..."
                  : "Filter notes or @user..."
              }
              className="w-40 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] sm:w-44 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <button
            type="button"
            onClick={openNewComposer}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0CA84B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0A8F3F]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Note
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        className={`space-y-4 ${
          compact ? "p-3.5" : "flex-1 overflow-y-auto p-5"
        }`}
      >
        {activeTab === "general" && showGeneralTab ? (
          loadingGuide ? (
            <div className="flex h-48 items-center justify-center gap-2 text-xs font-semibold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#1557C0]" />
              Loading comprehensive reference guide...
            </div>
          ) : !guide ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <BookOpen className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                No General reference guide found for this node yet.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Node Header Card */}
              <div className="rounded-2xl border border-[#1557C0]/20 bg-[#EEF4FF]/50 p-4 dark:border-[#1557C0]/30 dark:bg-[#1557C0]/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[#1557C0] dark:text-sky-300">
                      <BookOpen className="h-3.5 w-3.5" />
                      Complete Reference Summary
                    </div>
                    <h4 className="mt-1 text-base font-extrabold text-[#0A224E] dark:text-white">
                      {guide.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {guide.subtitle}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#0CA84B] shadow-2xs dark:bg-slate-900 dark:text-emerald-300">
                    Cached Static Guide • 0 API Calls
                  </span>
                </div>
              </div>

              {/* Node's Own Full Reference Content */}
              {mainGuideMatches ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950/60">
                  <MarkdownRenderer content={guide.markdown} />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                  No direct match for &ldquo;{search}&rdquo; in this node&apos;s
                  overview. Check matching included topic guides below.
                </div>
              )}

              {/* Authoritative References */}
              {guide.references.length > 0 && mainGuideMatches && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0A224E] dark:text-slate-200">
                    <ExternalLink className="h-3.5 w-3.5 text-[#1557C0]" />
                    Authoritative References &amp; Sources
                  </div>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
                    {guide.references.map((ref, idx) => (
                      <li key={idx}>{ref}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Included Child Leaf Guides (branches, subtopics, nested subtopics) */}
              {childGuides.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-xs font-extrabold uppercase tracking-wide text-[#0A224E] dark:text-white">
                      Included Topics — Full Detailed Guides (
                      {filteredChildGuides.length} / {childGuides.length})
                    </h5>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedGuideIds(
                            new Set(filteredChildGuides.map((c) => c.id))
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        Expand All
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedGuideIds(new Set())}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        Collapse All
                      </button>
                    </div>
                  </div>

                  {filteredChildGuides.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                      No included topic guides match &ldquo;{search}&rdquo;.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredChildGuides.map((cg, idx) => {
                        const isOpen =
                          Boolean(guideTerm) || expandedGuideIds.has(cg.id);
                        return (
                          <div
                            key={cg.id}
                            className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/60"
                          >
                            <button
                              type="button"
                              onClick={() => toggleGuideSection(cg.id)}
                              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {isOpen ? (
                                  <ChevronDown className="h-4 w-4 shrink-0 text-[#1557C0]" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                                )}
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded bg-[#EEF4FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                                      {idx + 1}
                                    </span>
                                    <span className="truncate text-sm font-bold text-[#0A224E] dark:text-white">
                                      {cg.title}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                                    {cg.subtitle}
                                  </div>
                                </div>
                              </div>
                              <code className="hidden shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline dark:bg-slate-800 dark:text-slate-400">
                                {cg.id}
                              </code>
                            </button>

                            {isOpen && (
                              <div className="space-y-4 border-t border-slate-100 bg-slate-50/40 p-5 dark:border-slate-800 dark:bg-slate-900/40">
                                <MarkdownRenderer content={cg.markdown} />
                                {cg.references.length > 0 && (
                                  <div className="rounded-xl border border-slate-200 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-950/70">
                                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                      References
                                    </div>
                                    <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-600 dark:text-slate-300">
                                      {cg.references.map((r, ri) => (
                                        <li key={ri}>{r}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        ) : (
          <>
            {composerOpen && (
              <form
                onSubmit={handleSaveNote}
                className="space-y-3 rounded-2xl border border-[#1557C0]/30 bg-[#EEF4FF]/40 p-4 dark:border-[#1557C0]/40 dark:bg-slate-950"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0A224E] dark:text-white">
                    {editingNoteId ? "Edit Note" : "Create Shared Note"}
                  </span>
                  <button
                    type="button"
                    onClick={resetComposer}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                  >
                    Cancel
                  </button>
                </div>

                {error && (
                  <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-3 py-2 text-xs font-semibold text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
                    {error}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Heading
                  </label>
                  <input
                    type="text"
                    value={heading}
                    onChange={(e) => setHeading(e.target.value)}
                    placeholder="Heading (e.g., Memory barrier ordering in SPSC queue)..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Notes (Markdown &amp; KaTeX $...$ supported — visible in both
                    Personal &amp; All Users)
                  </label>
                  <textarea
                    rows={compact ? 4 : 5}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write your notes, key formulas, corner cases, or code patterns here..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetComposer}
                    className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {editingNoteId ? "Save Changes" : "Publish Note"}
                  </button>
                </div>
              </form>
            )}

            {visibleNotes.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed border-slate-300 text-center dark:border-slate-700 ${
                  compact ? "p-5" : "p-8"
                }`}
              >
                <StickyNote className="mx-auto h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {activeTab === "personal"
                    ? questionId
                      ? "You haven't created any notes on this question yet."
                      : "You haven't created any notes on this node yet."
                    : questionId
                      ? "No community notes on this question yet."
                      : "No community notes on this node yet."}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Click &ldquo;Add Note&rdquo; to save a heading &amp; notes card
                  for yourself and others.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleNotes.map((note) => {
                  const isOpen = expandedIds.has(note.id);
                  const canModify =
                    note.userId === user?.id || Boolean(user?.isAdmin);
                  const fromChildScope = !questionId && note.scopeId !== scopeId;
                  return (
                    <div
                      key={note.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white transition dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleExpandNote(note)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleExpandNote(note);
                          }
                        }}
                        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4 shrink-0 text-[#1557C0]" />
                          ) : (
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-[#0A224E] dark:text-white">
                              {note.heading}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                                  note.userId === user?.id
                                    ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                <User className="h-2.5 w-2.5" />@{note.username}
                                {note.userId === user?.id ? " (You)" : ""}
                              </span>
                              {fromChildScope && (
                                <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 font-semibold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                                  {note.scopeLabel}
                                </span>
                              )}
                              <span>
                                {new Date(note.updatedAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            title="Total expand views"
                          >
                            <Eye className="h-3 w-3 text-[#1557C0]" />
                            {note.viewCount}
                          </span>

                          {canModify && (
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => startEdit(note)}
                                title="Edit Note"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EEF4FF] hover:text-[#1557C0]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === note.id}
                                onClick={() => handleDeleteNote(note)}
                                title="Delete Note"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#FFF3EE] hover:text-[#F2541B]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/60">
                          <MarkdownRenderer content={note.content} />
                        </div>
                      )}
                    </div>
                  );
                })}

                {notesHasMore && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      disabled={loadingMoreNotes}
                      onClick={() =>
                        loadMoreRoadmapNotes(
                          search.trim() ? { search: search.trim() } : undefined
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0A224E] hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {loadingMoreNotes ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Loading Notes...
                        </>
                      ) : (
                        `Load More Notes (${roadmapNotes.length} / ${totalNotesCount})`
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

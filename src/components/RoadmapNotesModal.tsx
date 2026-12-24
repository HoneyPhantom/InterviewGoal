"use client";

import {
  ChevronDown,
  ChevronRight,
  Eye,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Search,
  StickyNote,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useApp } from "@/components/AppContext";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import type {
  JobRole,
  RoadmapNote,
  RoadmapNoteScopeType,
} from "@/types/domain";

export interface RoadmapNoteTarget {
  scopeType: RoadmapNoteScopeType;
  scopeId: string;
  scopeLabel: string;
  descendantScopeIds: string[];
}

export function RoadmapNotesModal({
  target,
  role,
  onClose,
}: {
  target: RoadmapNoteTarget | null;
  role: JobRole;
  onClose: () => void;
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
  } = useApp();

  const [activeTab, setActiveTab] = useState<"personal" | "public">("personal");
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

  const scopeSet = useMemo(() => {
    if (!target) return new Set<string>();
    return new Set([target.scopeId, ...target.descendantScopeIds]);
  }, [target]);

  const scopedNotes = useMemo(() => {
    if (!target) return [];
    const term = search.trim().toLowerCase();
    return roadmapNotes
      .filter((n) => {
        if (!scopeSet.has(n.scopeId)) return false;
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
  }, [target, roadmapNotes, scopeSet, search]);

  const personalNotes = useMemo(
    () => scopedNotes.filter((n) => n.userId === user?.id),
    [scopedNotes, user?.id]
  );

  const visibleNotes =
    activeTab === "personal" ? personalNotes : scopedNotes;

  if (!target) return null;

  const resetComposer = () => {
    setComposerOpen(false);
    setEditingNoteId(null);
    setHeading("");
    setContent("");
    setError(null);
  };

  const openNewComposer = () => {
    setEditingNoteId(null);
    setHeading("");
    setContent("");
    setError(null);
    setComposerOpen(true);
  };

  const startEdit = (note: RoadmapNote) => {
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
                  scopeType: target.scopeType,
                  scopeId: target.scopeId,
                  scopeLabel: target.scopeLabel,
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
      resetComposer();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setDeletingId(noteId);
    try {
      const res = await fetch(
        `/api/roadmap-notes/${encodeURIComponent(noteId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        removeRoadmapNoteLocal(noteId);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StickyNote className="h-4 w-4 text-[#1557C0]" />
              <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                {target.scopeType === "branch"
                  ? "Topic Pillar"
                  : target.scopeType === "subtopic"
                    ? "Subtopic"
                    : "Leaf Topic"}
              </span>
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {target.scopeId}
              </code>
            </div>
            <h3 className="mt-1 truncate text-base font-extrabold text-[#0A224E] dark:text-white">
              {target.scopeLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two Top Tabs: My Notes vs All Users + Search + New Note Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 text-xs font-bold dark:bg-slate-800">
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
              My Notes ({personalNotes.length})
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
                placeholder="Filter notes or @user..."
                className="w-44 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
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
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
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
                  Notes (Markdown supported — visible in both Personal &amp; All Users)
                </label>
                <textarea
                  rows={5}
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
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <StickyNote className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                {activeTab === "personal"
                  ? "You haven't created any notes on this node yet."
                  : "No community notes on this node yet."}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Click &ldquo;Add Note&rdquo; to save a heading &amp; notes card for yourself and others.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleNotes.map((note) => {
                const isOpen = expandedIds.has(note.id);
                const canModify = note.userId === user?.id || Boolean(user?.isAdmin);
                const fromChildScope = note.scopeId !== target.scopeId;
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
                              onClick={() => handleDeleteNote(note.id)}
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
        </div>
      </div>
    </div>
  );
}

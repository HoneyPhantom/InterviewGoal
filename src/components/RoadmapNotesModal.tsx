"use client";

import { StickyNote, X } from "lucide-react";
import { RoadmapNotesPanel } from "@/components/RoadmapNotesPanel";
import type { JobRole, RoadmapNoteScopeType } from "@/types/domain";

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
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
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

        <RoadmapNotesPanel
          key={target.scopeId}
          role={role}
          scopeType={target.scopeType}
          scopeId={target.scopeId}
          scopeLabel={target.scopeLabel}
          descendantScopeIds={target.descendantScopeIds}
          showGeneralTab
          defaultTab="general"
        />
      </div>
    </div>
  );
}

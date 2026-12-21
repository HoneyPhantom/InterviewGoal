"use client";

import {
  CalendarClock,
  CheckCircle2,
  Copy,
  FileJson,
  Loader2,
  Share2,
  Upload,
  X,
} from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/AppContext";
import { ROADMAP_LEAVES } from "@/lib/roadmap";
import type { BaseQuestion } from "@/types/domain";

const SAMPLE_JSON = `[
  {
    "id": "q_custom_1",
    "topicId": "os-concurrency-atomics",
    "topic": "OS Internals, Lock-Free & Atomics",
    "difficulty": "Medium",
    "solveTimeMinutes": 10,
    "question": "Explain the ABA problem in lock-free CAS loops and how tagged pointers or epoch-based reclamation solve it.",
    "idealAnswer": "The ABA problem happens when Thread 1 reads value A, gets preempted while Thread 2 changes A -> B -> A, and Thread 1's CAS(&ptr, A, C) wrongly succeeds even though underlying state changed. Fix using double-width CAS with a monotonic version counter (tagged pointer) or safe memory reclamation (Hazard Pointers / Epoch-Based Reclamation) so freed node addresses cannot be reused while readers hold references.",
    "keyPoints": [
      "CAS compares bit-pattern equality, missing A->B->A transitions",
      "Versioned/tagged pointer with double-width CAS (DWCAS)",
      "Hazard pointers or Epoch-Based Reclamation preventing premature address reuse"
    ]
  }
]`;

function validateQuestionsJson(rawJson: string): {
  valid: boolean;
  count: number;
  error: string | null;
} {
  if (!rawJson.trim()) return { valid: false, count: 0, error: null };
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!Array.isArray(parsed)) {
      return {
        valid: false,
        count: 0,
        error: "Root JSON value must be an array [...]",
      };
    }
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i] as Partial<BaseQuestion>;
      if (
        !item.id ||
        !item.topic ||
        !["Easy", "Medium", "Hard"].includes(String(item.difficulty)) ||
        !item.question ||
        !item.idealAnswer ||
        !Array.isArray(item.keyPoints) ||
        item.keyPoints.length === 0
      ) {
        return {
          valid: false,
          count: parsed.length,
          error: `Item #${i + 1} is missing required fields (id, topic, difficulty: Easy|Medium|Hard, question, idealAnswer, keyPoints[])`,
        };
      }
      if (
        item.solveTimeMinutes !== undefined &&
        (typeof item.solveTimeMinutes !== "number" ||
          item.solveTimeMinutes < 1 ||
          item.solveTimeMinutes > 120)
      ) {
        return {
          valid: false,
          count: parsed.length,
          error: `Item #${i + 1} solveTimeMinutes must be a number between 1 and 120`,
        };
      }
    }
    return { valid: true, count: parsed.length, error: null };
  } catch {
    return { valid: false, count: 0, error: "Invalid JSON syntax" };
  }
}

export function ImportQuestionsModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}) {
  const { user } = useApp();
  const [rawJson, setRawJson] = useState("");
  const [sourceLabel, setSourceLabel] = useState("Admin Drop");
  const [markAsDaily, setMarkAsDaily] = useState(true);
  const [dailyDate, setDailyDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [helperLeafId, setHelperLeafId] = useState("os-concurrency-atomics");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open || !user?.isAdmin) return null;

  const preview = validateQuestionsJson(rawJson);
  const helperLeaf = ROADMAP_LEAVES.find((l) => l.id === helperLeafId);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawJson(reader.result);
        setError(null);
        setSuccessMsg(null);
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!preview.valid) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const parsed = JSON.parse(rawJson) as BaseQuestion[];
      const res = await fetch("/api/questions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questions: parsed,
          sourceLabel,
          markAsDaily,
          dailyDate: markAsDaily ? dailyDate : undefined,
        }),
      });
      const data = (await res.json()) as {
        importedCount?: number;
        dailyDate?: string | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Import failed");
      }

      setSuccessMsg(
        `Saved ${data.importedCount ?? 0} question(s) to D1!${
          data.dailyDate ? ` Tagged for Daily Mock (${data.dailyDate}).` : ""
        }`
      );
      onImported();
      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to import JSON");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-[#1557C0]" />
            <div>
              <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
                Admin: Add Questions
              </h3>
              <p className="text-xs text-slate-500">
                Include beginner solveTimeMinutes (e.g. 7 Easy, 10 Medium, 15 Hard).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
          {/* Canonical Topic Picker Helper */}
          <div className="rounded-xl border border-[#1557C0]/25 bg-[#EEF4FF]/60 p-3.5 dark:border-[#1557C0]/40 dark:bg-[#1557C0]/10">
            <div className="mb-2 flex items-center justify-between font-bold text-[#1557C0] dark:text-sky-300">
              <span>Topic Template</span>
              {helperLeaf && (
                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#0A224E] dark:bg-slate-900 dark:text-white">
                  <Share2 className="h-3 w-3 text-[#0CA84B]" />
                  {helperLeaf.roles.join(" + ")}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={helperLeafId}
                onChange={(e) => setHelperLeafId(e.target.value)}
                className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {ROADMAP_LEAVES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label} [{l.id}] ({l.roles.join(" + ")})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!helperLeaf) return;
                  const tpl = [
                    {
                      id: `q_${Date.now().toString(36)}`,
                      topicId: helperLeaf.id,
                      topic: helperLeaf.label,
                      difficulty: "Medium",
                      solveTimeMinutes: 10,
                      question: "Write your question prompt here...",
                      idealAnswer: "Write your ideal reference answer here...",
                      keyPoints: ["Key point 1", "Key point 2"],
                    },
                  ];
                  setRawJson(JSON.stringify(tpl, null, 2));
                }}
                className="rounded-lg bg-[#1557C0] px-3 py-2 font-bold text-white hover:bg-[#10469E]"
              >
                Insert Template
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRawJson(SAMPLE_JSON);
                  setError(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
              >
                <Copy className="h-3 w-3" />
                Load Sample
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                <Upload className="h-3 w-3" />
                Upload .json
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={markAsDaily}
                  onChange={(e) => setMarkAsDaily(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <CalendarClock className="h-3.5 w-3.5 text-[#F2541B]" />
                Daily Drop:
              </label>
              {markAsDaily && (
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              )}
              <input
                type="text"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="Source label"
                className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <textarea
            rows={11}
            value={rawJson}
            onChange={(e) => {
              setRawJson(e.target.value);
              setError(null);
              setSuccessMsg(null);
            }}
            placeholder={SAMPLE_JSON}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />

          {rawJson.trim() && (
            <div className="flex items-center gap-2 text-xs">
              {preview.valid ? (
                <span className="inline-flex items-center gap-1 font-bold text-[#0CA84B]">
                  <CheckCircle2 className="h-4 w-4" />
                  Valid: {preview.count} question(s)
                </span>
              ) : (
                <span className="font-semibold text-[#F2541B]">
                  {preview.error}
                </span>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-3 py-2 text-xs font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl border border-[#0CA84B]/30 bg-[#ECFDF3] px-3 py-2 text-xs font-semibold text-[#0CA84B] dark:bg-[#0CA84B]/15 dark:text-emerald-300">
              {successMsg}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!preview.valid || saving}
            onClick={handleImport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Publishing...
              </>
            ) : (
              <>Publish {preview.valid ? `${preview.count} ` : ""}Questions</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

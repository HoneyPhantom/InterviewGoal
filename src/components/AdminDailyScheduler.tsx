"use client";

import {
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileJson,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import {
  COMMON_TIMEZONES,
  DEFAULT_DAILY_RELEASE_TIME,
  detectBrowserTimeZone,
  formatCountdown,
  formatReleaseTimestamp,
  todayInTimeZone,
  zonedDateTimeToUtcIso,
} from "@/lib/daily-schedule";
import { getQuestionTitle } from "@/lib/presets";
import type { BaseQuestion, DailyMockSchedule } from "@/types/domain";

function validateJsonQuestions(raw: string): {
  valid: boolean;
  count: number;
  error: string | null;
} {
  if (!raw.trim()) return { valid: false, count: 0, error: null };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return { valid: false, count: 0, error: "Root JSON must be an array [...]" };
    }
    if (parsed.length === 0) {
      return { valid: false, count: 0, error: "Array cannot be empty" };
    }
    for (let i = 0; i < parsed.length; i++) {
      const q = parsed[i] as Partial<BaseQuestion>;
      if (
        !q.id ||
        !q.topic ||
        !["Easy", "Medium", "Hard"].includes(String(q.difficulty)) ||
        !q.question ||
        !q.idealAnswer ||
        !Array.isArray(q.keyPoints) ||
        q.keyPoints.length === 0
      ) {
        return {
          valid: false,
          count: parsed.length,
          error: `Item #${i + 1} missing required fields (id, topic, difficulty, question, idealAnswer, keyPoints[])`,
        };
      }
    }
    return { valid: true, count: parsed.length, error: null };
  } catch {
    return { valid: false, count: 0, error: "Invalid JSON syntax" };
  }
}

export function AdminDailyScheduler({
  onChanged,
}: {
  onChanged: () => Promise<void> | void;
}) {
  const { user, questions } = useApp();

  const [timezone, setTimezone] = useState<string>(() => detectBrowserTimeZone());
  const [dailyDate, setDailyDate] = useState<string>(() =>
    todayInTimeZone(detectBrowserTimeZone())
  );
  const [title, setTitle] = useState("");
  const [scheduleAt4Pm, setScheduleAt4Pm] = useState(true);
  const [releaseTimeLocal, setReleaseTimeLocal] = useState(
    DEFAULT_DAILY_RELEASE_TIME
  );
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [sourceMode, setSourceMode] = useState<"json" | "bank">("bank");
  const [rawJson, setRawJson] = useState("");
  const [selectedBankIds, setSelectedBankIds] = useState<Set<string>>(
    () => new Set()
  );
  const [bankSearch, setBankSearch] = useState("");

  const [schedules, setSchedules] = useState<DailyMockSchedule[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionBusyDate, setActionBusyDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const loadSchedules = useCallback(async () => {
    if (!user?.isAdmin) return;
    setLoadingSchedules(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/daily-mocks");
      const data = (await res.json()) as {
        schedules?: DailyMockSchedule[];
        error?: string;
      };
      if (!res.ok || !data.schedules) {
        throw new Error(data.error || "Failed to load daily mock schedules");
      }
      setSchedules(data.schedules);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load schedules"
      );
    } finally {
      setLoadingSchedules(false);
    }
  }, [user?.isAdmin]);

  useEffect(() => {
    if (user?.isAdmin) {
      void Promise.resolve().then(() => loadSchedules());
    }
  }, [user?.isAdmin, loadSchedules]);

  useEffect(() => {
    const hasScheduled = schedules.some((s) => !s.isReleased && s.releaseAt);
    if (!hasScheduled) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [schedules]);

  const tzOptions = useMemo(() => {
    if (COMMON_TIMEZONES.some((t) => t.value === timezone)) {
      return COMMON_TIMEZONES;
    }
    return [
      { value: timezone, label: `${timezone} (Local)` },
      ...COMMON_TIMEZONES,
    ];
  }, [timezone]);

  const filteredBank = useMemo(() => {
    const term = bankSearch.trim().toLowerCase();
    return questions.filter((q) => {
      if (!term) return true;
      return (
        q.id.toLowerCase().includes(term) ||
        q.topic.toLowerCase().includes(term) ||
        q.question.toLowerCase().includes(term) ||
        (q.dailyDate || "").toLowerCase().includes(term)
      );
    });
  }, [questions, bankSearch]);

  if (!user?.isAdmin) return null;

  const jsonPreview = validateJsonQuestions(rawJson);

  const previewReleaseIso =
    scheduleAt4Pm && dailyDate && releaseTimeLocal
      ? zonedDateTimeToUtcIso(dailyDate, releaseTimeLocal, timezone)
      : null;

  const toggleBankId = (id: string) => {
    setSelectedBankIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleLoadScheduleForEdit = (s: DailyMockSchedule) => {
    setDailyDate(s.dailyDate);
    setTitle(s.title || "");
    if (s.releaseAt && !s.isReleasedOverride) {
      setScheduleAt4Pm(true);
      setReleaseTimeLocal(s.releaseTimeLocal || DEFAULT_DAILY_RELEASE_TIME);
      if (s.timezone) setTimezone(s.timezone);
    } else {
      setScheduleAt4Pm(false);
    }
    setSelectedBankIds(new Set(s.questionIds || []));
    setSourceMode("bank");
    setReplaceExisting(true);
    setError(null);
    setSuccess(null);
  };

  const handleJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawJson(reader.result);
        setError(null);
      }
    };
    reader.readAsText(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dailyDate) {
      setError("Pick a target date for the Daily Mock.");
      return;
    }
    if (sourceMode === "json" && !jsonPreview.valid) {
      setError(jsonPreview.error || "Paste valid JSON questions first.");
      return;
    }
    if (sourceMode === "bank" && selectedBankIds.size === 0) {
      setError("Select at least one question from the bank (or switch to JSON).");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const payload: Record<string, unknown> = {
        dailyDate,
        title: title.trim() || null,
        releaseScheduled: scheduleAt4Pm,
        releaseTimeLocal: scheduleAt4Pm ? releaseTimeLocal : undefined,
        timezone,
        replaceExisting,
      };
      if (sourceMode === "json") {
        payload.questions = JSON.parse(rawJson) as BaseQuestion[];
      } else {
        payload.questionIds = Array.from(selectedBankIds);
      }

      const res = await fetch("/api/admin/daily-mocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        schedules?: DailyMockSchedule[];
        schedule?: DailyMockSchedule | null;
        importedCount?: number;
        assignedExistingCount?: number;
        error?: string;
      };
      if (!res.ok || !data.schedules) {
        throw new Error(data.error || "Failed to save Daily Mock schedule");
      }

      setSchedules(data.schedules);
      const count =
        (data.importedCount ?? 0) + (data.assignedExistingCount ?? 0);
      setSuccess(
        `Saved ${count} question(s) for ${dailyDate} (${
          scheduleAt4Pm
            ? `auto-releases at ${formatReleaseTimestamp(
                data.schedule?.releaseAt ?? previewReleaseIso,
                timezone
              )}`
            : "released immediately"
        }).`
      );
      if (sourceMode === "json") setRawJson("");
      await onChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save schedule");
    } finally {
      setSaving(false);
    }
  };

  const handleReleaseAction = async (
    s: DailyMockSchedule,
    action: "release_now" | "schedule"
  ) => {
    setActionBusyDate(s.dailyDate);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(
        `/api/admin/daily-mocks/${encodeURIComponent(s.dailyDate)}/release`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            releaseTimeLocal:
              s.releaseTimeLocal || DEFAULT_DAILY_RELEASE_TIME,
            timezone: s.timezone || timezone,
          }),
        }
      );
      const data = (await res.json()) as {
        schedules?: DailyMockSchedule[];
        error?: string;
      };
      if (!res.ok || !data.schedules) {
        throw new Error(data.error || "Failed to update release status");
      }
      setSchedules(data.schedules);
      setSuccess(
        action === "release_now"
          ? `${s.dailyDate} Daily Mock is now LIVE.`
          : `${s.dailyDate} scheduled for ${
              s.releaseTimeLocal || DEFAULT_DAILY_RELEASE_TIME
            } (${s.timezone || timezone}).`
      );
      await onChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setActionBusyDate(null);
    }
  };

  const handleDeleteSchedule = async (date: string) => {
    setActionBusyDate(date);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(
        `/api/admin/daily-mocks/${encodeURIComponent(date)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as {
        schedules?: DailyMockSchedule[];
        error?: string;
      };
      if (!res.ok || !data.schedules) {
        throw new Error(data.error || "Failed to remove daily mock");
      }
      setSchedules(data.schedules);
      setSuccess(
        `Removed Daily Mock tag & schedule for ${date} (questions remain safely in Question Bank).`
      );
      await onChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setActionBusyDate(null);
    }
  };

  return (
    <div className="space-y-5 rounded-2xl border border-[#1557C0]/30 bg-[#EEF4FF]/40 p-5 dark:border-[#1557C0]/40 dark:bg-slate-900/90">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0A224E] dark:text-white">
            <CalendarClock className="h-4 w-4 text-[#F2541B]" />
            Admin: Daily Mock Scheduler
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Insert or curate a Daily Mock for any date. Scheduled mocks stay hidden from users and unlock automatically at 4:00 PM (or custom time).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSchedules()}
          disabled={loadingSchedules}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0A224E] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingSchedules ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-3.5 py-2.5 text-xs font-semibold text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-[#0CA84B]/40 bg-[#ECFDF3] px-3.5 py-2.5 text-xs font-semibold text-[#0CA84B] dark:bg-[#0CA84B]/15 dark:text-emerald-300">
          {success}
        </div>
      )}

      {/* Create / Update Daily Mock Form */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Mock Date
            </label>
            <input
              type="date"
              value={dailyDate}
              onChange={(e) => setDailyDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Title (Optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Daily Drop (${dailyDate})`}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Release Time
            </label>
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#0A224E] dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={scheduleAt4Pm}
                  onChange={(e) => setScheduleAt4Pm(e.target.checked)}
                  className="rounded border-slate-300"
                />
                4:00 PM
              </label>
              {scheduleAt4Pm && (
                <input
                  type="time"
                  value={releaseTimeLocal}
                  onChange={(e) => setReleaseTimeLocal(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-900"
                />
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Timezone
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={!scheduleAt4Pm}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
            >
              {tzOptions.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900">
          <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
            {scheduleAt4Pm && previewReleaseIso ? (
              <>
                <Clock className="h-3.5 w-3.5 text-[#F2541B]" />
                <span>
                  Unlocks automatically at{" "}
                  <strong>
                    {formatReleaseTimestamp(previewReleaseIso, timezone)}
                  </strong>{" "}
                  ({timezone})
                </span>
              </>
            ) : (
              <>
                <Unlock className="h-3.5 w-3.5 text-[#0CA84B]" />
                <span>Releases immediately when saved (4:00 PM gate off)</span>
              </>
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="rounded border-slate-300"
            />
            Replace existing Qs on {dailyDate}
          </label>
        </div>

        {/* Source Switcher: Pick from Bank vs Paste JSON */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSourceMode("bank")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                sourceMode === "bank"
                  ? "bg-white text-[#1557C0] shadow-2xs dark:bg-slate-800 dark:text-sky-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Pick From Bank ({selectedBankIds.size})
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("json")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                sourceMode === "json"
                  ? "bg-white text-[#1557C0] shadow-2xs dark:bg-slate-800 dark:text-sky-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <FileJson className="h-3.5 w-3.5" />
              Insert / Upload JSON
            </button>
          </div>

          {sourceMode === "json" && (
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900">
              <Upload className="h-3.5 w-3.5" />
              Upload .json
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleJsonFile}
                className="hidden"
              />
            </label>
          )}
        </div>

        {sourceMode === "bank" ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  placeholder="Search bank by ID, topic, text, or existing date..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              {selectedBankIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedBankIds(new Set())}
                  className="text-xs font-bold text-[#F2541B] hover:underline"
                >
                  Clear ({selectedBankIds.size})
                </button>
              )}
            </div>

            <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {filteredBank.map((q) => {
                const picked = selectedBankIds.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => toggleBankId(q.id)}
                    className={`flex w-full items-start gap-2.5 px-3 py-2 text-left text-xs transition ${
                      picked
                        ? "bg-[#EEF4FF]/70 dark:bg-[#1557C0]/15"
                        : "hover:bg-slate-50 dark:hover:bg-slate-900/60"
                    }`}
                  >
                    <div className="pt-0.5">
                      {picked ? (
                        <CheckSquare className="h-4 w-4 text-[#1557C0]" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-[#0A224E] dark:text-white">
                        {getQuestionTitle(q)}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                        <code className="font-mono text-[10px]">{q.id}</code>
                        <span>• {q.topic}</span>
                        <span>• {q.difficulty}</span>
                        <span>• {q.forQuant && q.forSwe ? "Quant+SWE" : q.forQuant ? "Quant" : "SWE"}</span>
                        {q.dailyDate && (
                          <span className="font-semibold text-[#F2541B]">
                            • Daily ({q.dailyDate})
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <textarea
              rows={7}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setError(null);
              }}
              placeholder='[{"id":"q_daily_1","topicId":"...","topic":"...","difficulty":"Medium","solveTimeMinutes":10,"question":"...","idealAnswer":"...","keyPoints":["..."]}]'
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
            {rawJson.trim() && (
              <div className="text-xs">
                {jsonPreview.valid ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[#0CA84B]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Valid JSON: {jsonPreview.count} question(s)
                  </span>
                ) : (
                  <span className="font-semibold text-[#F2541B]">
                    {jsonPreview.error}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {saving
              ? "Saving Schedule..."
              : scheduleAt4Pm
                ? `Save & Schedule (${dailyDate} @ ${releaseTimeLocal})`
                : `Save & Release Immediately (${dailyDate})`}
          </button>
        </div>
      </form>

      {/* Stored Daily Mocks List */}
      <div className="space-y-2">
        <div className="text-xs font-extrabold uppercase tracking-wide text-[#0A224E] dark:text-slate-200">
          Stored Daily Mock Dates ({schedules.length})
        </div>
        {schedules.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-950/60">
            No Daily Mocks stored yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
            {schedules.map((s) => {
              const busy = actionBusyDate === s.dailyDate;
              return (
                <div
                  key={s.dailyDate}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-[#0A224E] dark:text-white">
                        {s.dailyDate}
                      </span>
                      {s.title && (
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {s.title}
                        </span>
                      )}
                      {s.isReleased ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-bold text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300">
                          <Unlock className="h-3 w-3" />
                          Live
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3EE] px-2 py-0.5 text-[11px] font-bold text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                          <Lock className="h-3 w-3" />
                          Scheduled •{" "}
                          {s.releaseAt
                            ? formatCountdown(s.releaseAt, nowMs)
                            : "Locked"}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>
                        <strong>{s.totalCount ?? 0}</strong> Qs (Quant:{" "}
                        {s.quantCount ?? 0}, SWE: {s.sweCount ?? 0})
                      </span>
                      <span>
                        Release:{" "}
                        {s.isReleasedOverride || !s.releaseAt
                          ? "Immediate"
                          : `${formatReleaseTimestamp(s.releaseAt, s.timezone)} (${s.timezone || "UTC"})`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleLoadScheduleForEdit(s)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-[#0A224E] hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Edit
                    </button>
                    {!s.isReleased ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReleaseAction(s, "release_now")}
                        className="rounded-lg bg-[#0CA84B] px-2.5 py-1 font-bold text-white hover:bg-[#0A8F3F] disabled:opacity-50"
                      >
                        Release Now
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReleaseAction(s, "schedule")}
                        className="rounded-lg border border-[#F2541B]/30 bg-[#FFF5F0] px-2.5 py-1 font-bold text-[#F2541B] hover:bg-[#F2541B]/15 disabled:opacity-50"
                      >
                        Set 4:00 PM
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteSchedule(s.dailyDate)}
                      title="Remove daily date tag and schedule"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-[#FFF3EE] hover:text-[#F2541B] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

import type { DailyMockSchedule } from "@/types/domain";

export const DEFAULT_DAILY_RELEASE_TIME = "16:00";
export const DEFAULT_DAILY_TIMEZONE = "Asia/Kolkata";

export const COMMON_TIMEZONES: Array<{ value: string; label: string }> = [
  { value: "Asia/Kolkata", label: "IST (Asia/Kolkata, UTC+5:30)" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "America/New_York", label: "EST/EDT (America/New_York)" },
  { value: "America/Chicago", label: "CST/CDT (America/Chicago)" },
  { value: "America/Los_Angeles", label: "PST/PDT (America/Los_Angeles)" },
  { value: "Europe/London", label: "GMT/BST (Europe/London)" },
  { value: "Europe/Berlin", label: "CET/CEST (Europe/Berlin)" },
  { value: "Asia/Singapore", label: "SGT (Asia/Singapore, UTC+8)" },
  { value: "Asia/Tokyo", label: "JST (Asia/Tokyo, UTC+9)" },
];

export function isValidDateYmd(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim());
}

export function isValidTimeHm(timeStr: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr.trim());
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function detectBrowserTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && isValidTimeZone(tz)) return tz;
  } catch {
    // Fallback below
  }
  return DEFAULT_DAILY_TIMEZONE;
}

/**
 * Converts a local calendar date ("YYYY-MM-DD") and wall-clock time ("HH:MM")
 * inside an IANA timezone into an exact UTC ISO-8601 timestamp using Intl two-pass refinement.
 */
export function zonedDateTimeToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZone: string
): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_DAILY_TIMEZONE;
  const [y, m, d] = dateStr.trim().split("-").map(Number);
  const [hh, mm] = timeStr.trim().split(":").map(Number);
  const utcGuess = Date.UTC(y, m - 1, d, hh, mm, 0, 0);

  const getOffsetMs = (ts: number): number => {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: safeTz,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts = fmt.formatToParts(new Date(ts));
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = Number(p.value);
    }
    const hour = map.hour === 24 ? 0 : map.hour;
    const asUtc = Date.UTC(
      map.year,
      map.month - 1,
      map.day,
      hour,
      map.minute,
      map.second,
      0
    );
    return asUtc - ts;
  };

  const first = utcGuess - getOffsetMs(utcGuess);
  const second = utcGuess - getOffsetMs(first);
  return new Date(second).toISOString();
}

export function isDailyDateReleased(
  dailyDate: string | null | undefined,
  scheduleMap: Map<string, DailyMockSchedule>,
  nowMs: number = Date.now()
): boolean {
  if (!dailyDate) return true;
  const schedule = scheduleMap.get(dailyDate);
  if (!schedule) return true;
  if (schedule.isReleasedOverride) return true;
  if (!schedule.releaseAt) return true;
  const ts = Date.parse(schedule.releaseAt);
  if (Number.isNaN(ts)) return true;
  return ts <= nowMs;
}

export function formatReleaseTimestamp(
  releaseAtIso: string | null | undefined,
  timeZone?: string | null
): string {
  if (!releaseAtIso) return "Immediate";
  const date = new Date(releaseAtIso);
  if (Number.isNaN(date.getTime())) return releaseAtIso;
  const safeTz =
    timeZone && isValidTimeZone(timeZone) ? timeZone : undefined;
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      ...(safeTz ? { timeZone: safeTz } : {}),
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function formatCountdown(targetIso: string, nowMs: number): string {
  const diffMs = Math.max(0, Date.parse(targetIso) - nowMs);
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  if (hours > 0) return `${hours}h ${pad(mins)}m ${pad(secs)}s`;
  return `${pad(mins)}m ${pad(secs)}s`;
}

export function todayInTimeZone(timeZone: string): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_DAILY_TIMEZONE;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: safeTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const map: Record<string, string> = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = p.value;
    }
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

import type { DifficultyLevel, MockLevel, TimeQuadrant } from "@/types/domain";

export function getDifficultyMixForLevel(
  level: MockLevel
): Record<DifficultyLevel, number> {
  switch (level) {
    case "Easy":
      return { Easy: 70, Medium: 25, Hard: 5 };
    case "Medium":
      return { Easy: 20, Medium: 60, Hard: 20 };
    case "Hard":
      return { Easy: 5, Medium: 30, Hard: 65 };
    case "Mixed":
    default:
      return { Easy: 30, Medium: 45, Hard: 25 };
  }
}

export function computeTimeQuadrant(
  timeSpentSeconds: number,
  targetTimeSeconds: number,
  scoreOutOf100: number
): TimeQuadrant {
  const isStrong = scoreOutOf100 > 60;
  const isOnTime = timeSpentSeconds <= targetTimeSeconds;
  if (isOnTime && isStrong) return "fast_and_strong";
  if (!isOnTime && isStrong) return "overtime_and_strong";
  if (isOnTime && !isStrong) return "rushed_and_weak";
  return "overtime_and_weak";
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getQuestionTitle(q: { question: string; id?: string }): string {
  const firstLine = q.question.split(/\r?\n/)[0]?.replace(/^#+\s*/, "").trim() || "";
  if (!firstLine) return q.id || "Untitled Question";
  return firstLine.length > 90 ? firstLine.slice(0, 87) + "…" : firstLine;
}

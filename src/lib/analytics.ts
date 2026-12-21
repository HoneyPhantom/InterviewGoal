import { computeTimeQuadrant, getQuestionTitle } from "@/lib/presets";
import { getRoadmapForRole } from "@/lib/roadmap";
import {
  getMistakeCategoryColor,
  type AnalysisReport,
  type DifficultyLevel,
  type JobRole,
  type MistakeCategory,
  type MockTest,
  type QuestionRecord,
} from "@/types/domain";

export type PeriodTimeframe = "week" | "month" | "year" | "mocks";

export interface PeriodPoint {
  key: string;
  label: string;
  fullTitle: string;
  overallScore: number | null;
  accuracyPercent: number | null;
  scoreDelta: number;
  accuracyDelta: number;
  mocksCount: number;
  questionsSolved: number;
  errorsCount: number;
}

export interface PeriodAnalytics {
  period: PeriodTimeframe;
  periodLabel: string;
  points: PeriodPoint[];
  summary: {
    mocksCount: number;
    questionsSolved: number;
    errorsCount: number;
    avgScore: number;
    avgAccuracy: number;
    netScoreDelta: number | null;
  };
}

export interface ErrorPieSlice {
  category: string;
  count: number;
  pct: number;
  color: string;
}

export interface MockProgressionPoint {
  index: number;
  mockId: string;
  label: string;
  fullTitle: string;
  date: string;
  mode: string;
  overallScore: number;
  accuracyPercent: number;
  scoreDelta: number;
  accuracyDelta: number;
  avgTimePerQuestionSec: number;
  attemptedCount: number;
  totalQuestions: number;
  errorsCount: number;
}

export interface BranchRadarPoint {
  branch: string;
  avgScore: number;
  attempts: number;
  fullMark: 100;
}

export interface DifficultyStatPoint {
  difficulty: DifficultyLevel;
  avgScore: number;
  passRate: number;
  attempts: number;
}

export type MistakeTrendPoint = Record<string, string | number> & {
  label: string;
};

export interface DashboardAnalytics {
  summary: {
    totalMocks: number;
    evaluatedMocks: number;
    totalQuestionsBank: number;
    totalAttempts: number;
    avgScore: number;
    avgAccuracy: number;
    latestScoreDelta: number | null;
    weakQuestionsCount: number;
    currentStreakDays: number;
    totalErrorsCount: number;
  };
  mockProgression: MockProgressionPoint[];
  branchRadar: BranchRadarPoint[];
  difficultyBreakdown: DifficultyStatPoint[];
  strongestTopics: Array<{
    topicId: string;
    topic: string;
    avgScore: number;
    attempts: number;
  }>;
  improvementAreas: Array<{
    topicId: string;
    topic: string;
    avgScore: number;
    attempts: number;
    topMistake: string;
  }>;
  mistakePareto: Array<{
    category: string;
    count: number;
    cumulativePct: number;
  }>;
  errorPie: ErrorPieSlice[];
  mistakeTrend: MistakeTrendPoint[];
  mistakeTrendKeys: string[];
  topicMastery: Array<{
    topicId: string;
    topic: string;
    avgScore: number;
    attempts: number;
    weakCount: number;
    isBottom30: boolean;
  }>;
  weakestTopics: string[];
  performanceTrend: Array<{
    index: number;
    label: string;
    date: string;
    createScore: number | null;
    remixScore: number | null;
    dailyScore: number | null;
    accuracy: number;
    mode: string;
  }>;
  timeVsScore: Array<{
    questionTitle: string;
    topic: string;
    timeRatioPct: number;
    timeSpentSeconds: number;
    targetTimeSeconds: number;
    score: number;
    quadrant: string;
  }>;
  heatmap: Array<{
    date: string;
    count: number;
    avgScore: number | null;
  }>;
}

export function getBottom30Topics(questions: QuestionRecord[]): Set<string> {
  const byTopic = new Map<string, { sum: number; count: number }>();
  for (const q of questions) {
    if (q.attemptCount <= 0) continue;
    const entry = byTopic.get(q.topicId) ?? { sum: 0, count: 0 };
    entry.sum += q.avgScore;
    entry.count += 1;
    byTopic.set(q.topicId, entry);
  }
  const ranked = Array.from(byTopic.entries())
    .map(([topicId, stats]) => ({
      topicId,
      avg: stats.sum / stats.count,
    }))
    .sort((a, b) => a.avg - b.avg);

  if (ranked.length === 0) return new Set();
  const takeCount = Math.max(1, Math.ceil(ranked.length * 0.3));
  return new Set(ranked.slice(0, takeCount).map((r) => r.topicId));
}

export function getRemixEligibleQuestions(
  questions: QuestionRecord[],
  analyses: AnalysisReport[],
  role?: JobRole
): {
  eligible: Array<
    QuestionRecord & {
      reasons: string[];
      overtimeAndWrong: boolean;
      inBottom30Topic: boolean;
    }
  >;
  bottom30Topics: string[];
} {
  const roleQuestions = role
    ? questions.filter((q) => (role === "SDE/SWE" ? q.forSwe : q.forQuant))
    : questions;
  const roleAnalyses = role
    ? analyses.filter((a) => a.role === role)
    : analyses;

  const bottom30Set = getBottom30Topics(roleQuestions);

  const overtimeWrongIds = new Set<string>();
  for (const report of roleAnalyses) {
    if (report.gradingStatus !== "graded") continue;
    for (const ev of report.questionEvaluations) {
      const q = computeTimeQuadrant(
        ev.timeSpentSeconds,
        ev.targetTimeSeconds,
        ev.scoreNormalized100
      );
      if (q === "overtime_and_weak") {
        overtimeWrongIds.add(ev.questionId);
      }
    }
  }

  const eligible: Array<
    QuestionRecord & {
      reasons: string[];
      overtimeAndWrong: boolean;
      inBottom30Topic: boolean;
    }
  > = [];

  for (const q of roleQuestions) {
    const reasons: string[] = [];
    const effectiveScore = q.lastScore ?? q.avgScore;
    const hasAttempt = q.attemptCount > 0;
    const lowScore = hasAttempt && effectiveScore <= 60;
    const flagged = q.flaggedDifficult || q.flagCount > 0;
    const inBottom30Topic = bottom30Set.has(q.topicId);
    const overtimeAndWrong = overtimeWrongIds.has(q.id);

    if (lowScore) reasons.push(`Score ${Math.round(effectiveScore)}/100 (<= 60)`);
    if (flagged) reasons.push("Flagged Difficult");
    if (inBottom30Topic) reasons.push("Bottom 30% Topic");
    if (overtimeAndWrong) reasons.push("Overtime & Weak");

    if (reasons.length > 0) {
      eligible.push({
        ...q,
        reasons,
        overtimeAndWrong,
        inBottom30Topic,
      });
    }
  }

  eligible.sort((a, b) => {
    const scoreA = a.lastScore ?? a.avgScore ?? 0;
    const scoreB = b.lastScore ?? b.avgScore ?? 0;
    return scoreA - scoreB;
  });

  const bottomLabels = Array.from(bottom30Set).map(
    (tid) => roleQuestions.find((q) => q.topicId === tid)?.topic || tid
  );

  return {
    eligible,
    bottom30Topics: Array.from(new Set(bottomLabels)),
  };
}

export function computeDashboardAnalytics(
  mocks: MockTest[],
  questions: QuestionRecord[],
  analyses: AnalysisReport[],
  role: JobRole
): DashboardAnalytics {
  const roleMocks = mocks.filter((m) => m.role === role);
  const roleQuestions = questions.filter((q) =>
    role === "SDE/SWE" ? q.forSwe : q.forQuant
  );
  const roleAnalyses = analyses.filter((a) => a.role === role);

  const gradedAnalyses = roleAnalyses.filter(
    (a) => a.gradingStatus === "graded"
  );
  const sortedAnalyses = [...gradedAnalyses].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const evaluatedMocks = sortedAnalyses.length;
  const avgScore =
    evaluatedMocks > 0
      ? Math.round(
          sortedAnalyses.reduce((s, a) => s + a.overallScore, 0) /
            evaluatedMocks
        )
      : 0;
  const avgAccuracy =
    evaluatedMocks > 0
      ? Math.round(
          sortedAnalyses.reduce((s, a) => s + a.accuracyPercent, 0) /
            evaluatedMocks
        )
      : 0;

  const mockProgression: MockProgressionPoint[] = sortedAnalyses.map(
    (a, idx) => {
      const prev = idx > 0 ? sortedAnalyses[idx - 1] : null;
      const avgTime = Math.round(
        a.totalTimeTakenSeconds / Math.max(1, a.totalQuestions)
      );
      const errorsCount = a.questionEvaluations.filter(
        (e) => e.mistakeCategory && e.mistakeCategory !== "None"
      ).length;
      return {
        index: idx + 1,
        mockId: a.mockId,
        label: `#${idx + 1} ${
          a.mockTitle.length > 14
            ? a.mockTitle.slice(0, 12) + "…"
            : a.mockTitle
        }`,
        fullTitle: a.mockTitle,
        date: a.createdAt.slice(0, 10),
        mode: a.mockMode,
        overallScore: a.overallScore,
        accuracyPercent: a.accuracyPercent,
        scoreDelta: prev ? a.overallScore - prev.overallScore : 0,
        accuracyDelta: prev ? a.accuracyPercent - prev.accuracyPercent : 0,
        avgTimePerQuestionSec: avgTime,
        attemptedCount: a.attemptedCount,
        totalQuestions: a.totalQuestions,
        errorsCount,
      };
    }
  );

  const latestScoreDelta =
    mockProgression.length >= 2
      ? mockProgression[mockProgression.length - 1].scoreDelta
      : null;

  const totalAttempts = roleQuestions.reduce((s, q) => s + q.attemptCount, 0);

  // Error Root-Cause Pareto + Error Pie + Dynamic Error Trend across Mocks
  const mistakeCounts = new Map<MistakeCategory, number>();
  for (const report of sortedAnalyses) {
    for (const ev of report.questionEvaluations) {
      if (ev.mistakeCategory && ev.mistakeCategory !== "None") {
        mistakeCounts.set(
          ev.mistakeCategory,
          (mistakeCounts.get(ev.mistakeCategory) ?? 0) + 1
        );
      }
    }
  }

  const sortedMistakes = Array.from(mistakeCounts.entries()).sort(
    (a, b) => b[1] - a[1]
  );
  const rawTotalMistakes = sortedMistakes.reduce((s, [, c]) => s + c, 0);
  const totalMistakes = rawTotalMistakes || 1;
  let runningMistakes = 0;
  const mistakePareto = sortedMistakes.map(([category, count]) => {
    runningMistakes += count;
    return {
      category,
      count,
      cumulativePct: Math.round((runningMistakes / totalMistakes) * 100),
    };
  });

  const errorPie: ErrorPieSlice[] = sortedMistakes.map(
    ([category, count], idx) => ({
      category,
      count,
      pct: Math.round((count / totalMistakes) * 100),
      color: getMistakeCategoryColor(category, idx),
    })
  );

  const topTrendCats = sortedMistakes.slice(0, 7).map(([c]) => c);
  const hasOtherErrors = sortedMistakes.length > 7;
  const mistakeTrendKeys: string[] = hasOtherErrors
    ? [...topTrendCats, "Other Errors"]
    : [...topTrendCats];
  const topCatSet = new Set<string>(topTrendCats);

  const mistakeTrend: MistakeTrendPoint[] = sortedAnalyses.map((report, idx) => {
    const pt: MistakeTrendPoint = {
      label: `#${idx + 1}`,
    };
    for (const k of mistakeTrendKeys) {
      pt[k] = 0;
    }
    for (const ev of report.questionEvaluations) {
      if (ev.mistakeCategory && ev.mistakeCategory !== "None") {
        if (topCatSet.has(ev.mistakeCategory)) {
          pt[ev.mistakeCategory] = Number(pt[ev.mistakeCategory] || 0) + 1;
        } else if (hasOtherErrors) {
          pt["Other Errors"] = Number(pt["Other Errors"] || 0) + 1;
        }
      }
    }
    return pt;
  });

  // Topic Mastery, Strengths & Improvement Areas
  const topicMap = new Map<
    string,
    {
      topic: string;
      sumScore: number;
      attempts: number;
      weakCount: number;
      mistakes: Map<string, number>;
    }
  >();
  for (const q of roleQuestions) {
    if (q.attemptCount === 0) continue;
    const cur = topicMap.get(q.topicId) ?? {
      topic: q.topic,
      sumScore: 0,
      attempts: 0,
      weakCount: 0,
      mistakes: new Map<string, number>(),
    };
    cur.sumScore += q.avgScore;
    cur.attempts += 1;
    if ((q.lastScore ?? q.avgScore) <= 60 || q.flaggedDifficult) {
      cur.weakCount += 1;
    }
    if (q.lastMistakeCategory && q.lastMistakeCategory !== "None") {
      cur.mistakes.set(
        q.lastMistakeCategory,
        (cur.mistakes.get(q.lastMistakeCategory) ?? 0) + 1
      );
    }
    topicMap.set(q.topicId, cur);
  }

  const bottom30Set = getBottom30Topics(roleQuestions);
  const topicMastery = Array.from(topicMap.entries())
    .map(([topicId, data]) => ({
      topicId,
      topic: data.topic,
      avgScore: Math.round(data.sumScore / data.attempts),
      attempts: data.attempts,
      weakCount: data.weakCount,
      isBottom30: bottom30Set.has(topicId),
    }))
    .sort((a, b) => a.avgScore - b.avgScore);

  const strongestTopics = [...topicMastery]
    .filter((t) => t.avgScore > 60)
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 5)
    .map((t) => ({
      topicId: t.topicId,
      topic: t.topic,
      avgScore: t.avgScore,
      attempts: t.attempts,
    }));

  const improvementAreas = topicMastery
    .filter((t) => t.avgScore <= 65 || t.isBottom30)
    .slice(0, 5)
    .map((t) => {
      const mMap = topicMap.get(t.topicId)?.mistakes;
      const topMistake = mMap
        ? Array.from(mMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
          "Needs Practice"
        : "Needs Practice";
      return {
        topicId: t.topicId,
        topic: t.topic,
        avgScore: t.avgScore,
        attempts: t.attempts,
        topMistake,
      };
    });

  const weakestTopics = topicMastery
    .filter((t) => t.isBottom30 || t.avgScore <= 60)
    .map((t) => t.topicId);

  // Branch Proficiency Radar (based on active role's Roadmap Tree!)
  const roadmap = getRoadmapForRole(role);
  const branchRadar: BranchRadarPoint[] = roadmap.map((branch) => {
    const leafSet = new Set(branch.leafIds);
    const matching = topicMastery.filter((t) => leafSet.has(t.topicId));
    const attempts = matching.reduce((s, t) => s + t.attempts, 0);
    const avg =
      matching.length > 0
        ? Math.round(
            matching.reduce((s, t) => s + t.avgScore, 0) / matching.length
          )
        : 0;
    const shortBranch = branch.title.replace(/^\d+\.\s*/, "").slice(0, 22);
    return {
      branch: shortBranch,
      avgScore: avg,
      attempts,
      fullMark: 100,
    };
  });

  // Difficulty Mastery Matrix
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const diffAcc: Record<
    DifficultyLevel,
    { sumScore: number; passed: number; count: number }
  > = {
    Easy: { sumScore: 0, passed: 0, count: 0 },
    Medium: { sumScore: 0, passed: 0, count: 0 },
    Hard: { sumScore: 0, passed: 0, count: 0 },
  };
  for (const report of sortedAnalyses) {
    for (const ev of report.questionEvaluations) {
      const q = qMap.get(ev.questionId);
      const diff = q?.difficulty || "Medium";
      diffAcc[diff].sumScore += ev.scoreNormalized100;
      diffAcc[diff].passed += ev.scoreNormalized100 > 60 ? 1 : 0;
      diffAcc[diff].count += 1;
    }
  }
  const difficultyBreakdown: DifficultyStatPoint[] = (
    ["Easy", "Medium", "Hard"] as DifficultyLevel[]
  ).map((diff) => {
    const d = diffAcc[diff];
    return {
      difficulty: diff,
      avgScore: d.count > 0 ? Math.round(d.sumScore / d.count) : 0,
      passRate: d.count > 0 ? Math.round((d.passed / d.count) * 100) : 0,
      attempts: d.count,
    };
  });

  // Performance Trend (Create vs Remix vs Daily)
  const performanceTrend = sortedAnalyses.map((a, idx) => ({
    index: idx + 1,
    label:
      a.mockTitle.length > 18
        ? a.mockTitle.slice(0, 16) + "…"
        : a.mockTitle,
    date: a.createdAt.slice(0, 10),
    createScore: a.mockMode === "create" ? a.overallScore : null,
    remixScore: a.mockMode === "remix_retry" ? a.overallScore : null,
    dailyScore: a.mockMode === "daily" ? a.overallScore : null,
    accuracy: a.accuracyPercent,
    mode: a.mockMode,
  }));

  // Time vs Score Scatter
  const timeVsScore: DashboardAnalytics["timeVsScore"] = [];
  for (const report of sortedAnalyses.slice(-10)) {
    for (const ev of report.questionEvaluations) {
      const q = qMap.get(ev.questionId);
      const target = Math.max(1, ev.targetTimeSeconds);
      timeVsScore.push({
        questionTitle: q ? getQuestionTitle(q) : ev.questionId,
        topic: q?.topic || "General",
        timeRatioPct: Math.round((ev.timeSpentSeconds / target) * 100),
        timeSpentSeconds: ev.timeSpentSeconds,
        targetTimeSeconds: ev.targetTimeSeconds,
        score: ev.scoreNormalized100,
        quadrant: ev.quadrant,
      });
    }
  }

  // Daily Practice Heatmap (last 112 days)
  const dailyMap = new Map<
    string,
    { count: number; scoreSum: number; scoreCnt: number }
  >();
  for (const m of roleMocks) {
    const day = m.createdAt.slice(0, 10);
    const cur = dailyMap.get(day) ?? { count: 0, scoreSum: 0, scoreCnt: 0 };
    cur.count += m.questionIds.length;
    if (typeof m.overallScore === "number") {
      cur.scoreSum += m.overallScore;
      cur.scoreCnt += 1;
    }
    dailyMap.set(day, cur);
  }

  const today = new Date();
  const heatmap: DashboardAnalytics["heatmap"] = [];
  for (let offset = 111; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = d.toISOString().slice(0, 10);
    const entry = dailyMap.get(key);
    heatmap.push({
      date: key,
      count: entry?.count ?? 0,
      avgScore:
        entry && entry.scoreCnt > 0
          ? Math.round(entry.scoreSum / entry.scoreCnt)
          : null,
    });
  }

  let streak = 0;
  for (let i = heatmap.length - 1; i >= 0; i--) {
    if (heatmap[i].count > 0) {
      streak += 1;
    } else if (i === heatmap.length - 1) {
      continue;
    } else {
      break;
    }
  }

  const weakQuestionsCount = roleQuestions.filter(
    (q) =>
      (q.attemptCount > 0 && (q.lastScore ?? q.avgScore) <= 60) ||
      q.flaggedDifficult
  ).length;
  const totalErrorsCount = sortedMistakes.reduce((s, [, c]) => s + c, 0);

  return {
    summary: {
      totalMocks: roleMocks.length,
      evaluatedMocks,
      totalQuestionsBank: roleQuestions.length,
      totalAttempts,
      avgScore,
      avgAccuracy,
      latestScoreDelta,
      weakQuestionsCount,
      currentStreakDays: streak,
      totalErrorsCount,
    },
    mockProgression,
    branchRadar,
    difficultyBreakdown,
    strongestTopics,
    improvementAreas,
    mistakePareto,
    errorPie,
    mistakeTrend,
    mistakeTrendKeys,
    topicMastery,
    weakestTopics,
    performanceTrend,
    timeVsScore,
    heatmap,
  };
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computePeriodAnalytics(
  mocks: MockTest[],
  analyses: AnalysisReport[],
  role: JobRole,
  period: PeriodTimeframe
): PeriodAnalytics {
  const roleAnalyses = analyses
    .filter((a) => a.role === role && a.gradingStatus === "graded")
    .sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  const roleMocks = mocks.filter((m) => m.role === role);

  if (period === "mocks") {
    let prevScore: number | null = null;
    let prevAcc: number | null = null;
    const points: PeriodPoint[] = roleAnalyses.map((a, idx) => {
      const errorsCount = a.questionEvaluations.filter(
        (e) => e.mistakeCategory && e.mistakeCategory !== "None"
      ).length;
      const scoreDelta = prevScore !== null ? a.overallScore - prevScore : 0;
      const accuracyDelta = prevAcc !== null ? a.accuracyPercent - prevAcc : 0;
      prevScore = a.overallScore;
      prevAcc = a.accuracyPercent;
      return {
        key: a.mockId,
        label: `#${idx + 1}`,
        fullTitle: a.mockTitle,
        overallScore: a.overallScore,
        accuracyPercent: a.accuracyPercent,
        scoreDelta,
        accuracyDelta,
        mocksCount: 1,
        questionsSolved: a.attemptedCount,
        errorsCount,
      };
    });
    const first = points[0];
    const last = points[points.length - 1];
    return {
      period,
      periodLabel: "All Completed Mocks",
      points,
      summary: {
        mocksCount: roleAnalyses.length,
        questionsSolved: points.reduce((s, p) => s + p.questionsSolved, 0),
        errorsCount: points.reduce((s, p) => s + p.errorsCount, 0),
        avgScore:
          roleAnalyses.length > 0
            ? Math.round(
                roleAnalyses.reduce((s, a) => s + a.overallScore, 0) /
                  roleAnalyses.length
              )
            : 0,
        avgAccuracy:
          roleAnalyses.length > 0
            ? Math.round(
                roleAnalyses.reduce((s, a) => s + a.accuracyPercent, 0) /
                  roleAnalyses.length
              )
            : 0,
        netScoreDelta:
          points.length > 1 && first?.overallScore !== null && last?.overallScore !== null
            ? last.overallScore - first.overallScore
            : null,
      },
    };
  }

  const now = new Date();
  const buckets: Array<{ key: string; label: string; fullTitle: string }> = [];
  let periodLabel = "";

  if (period === "week") {
    const dayOfWeek = (now.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      buckets.push({
        key: toLocalDateKey(d),
        label: `${dayNames[i]} ${d.getDate()}`,
        fullTitle: d.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
      });
    }
    periodLabel = "Current Week (Mon – Sun)";
  } else if (period === "month") {
    const y = now.getFullYear();
    const m = now.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const shortMonth = now.toLocaleDateString(undefined, { month: "short" });
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(y, m, day);
      buckets.push({
        key: toLocalDateKey(d),
        label: `${day}`,
        fullTitle: `${shortMonth} ${day}, ${y}`,
      });
    }
    periodLabel = now.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  } else {
    const y = now.getFullYear();
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    for (let m = 0; m < 12; m++) {
      const mm = String(m + 1).padStart(2, "0");
      buckets.push({
        key: `${y}-${mm}`,
        label: monthNames[m],
        fullTitle: `${monthNames[m]} ${y}`,
      });
    }
    periodLabel = `Year ${y}`;
  }

  const bucketStats = new Map<
    string,
    {
      scoreSum: number;
      accSum: number;
      gradedCount: number;
      mocksCount: number;
      questionsSolved: number;
      errorsCount: number;
    }
  >();

  for (const b of buckets) {
    bucketStats.set(b.key, {
      scoreSum: 0,
      accSum: 0,
      gradedCount: 0,
      mocksCount: 0,
      questionsSolved: 0,
      errorsCount: 0,
    });
  }

  const toKey = (iso: string) => {
    const d = new Date(iso);
    return period === "year"
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      : toLocalDateKey(d);
  };

  for (const a of roleAnalyses) {
    const key = toKey(a.createdAt);
    const stat = bucketStats.get(key);
    if (!stat) continue;
    stat.scoreSum += a.overallScore;
    stat.accSum += a.accuracyPercent;
    stat.gradedCount += 1;
    stat.questionsSolved += a.attemptedCount;
    stat.errorsCount += a.questionEvaluations.filter(
      (e) => e.mistakeCategory && e.mistakeCategory !== "None"
    ).length;
  }

  for (const m of roleMocks) {
    const key = toKey(m.createdAt);
    const stat = bucketStats.get(key);
    if (!stat) continue;
    stat.mocksCount += 1;
  }

  let prevActiveScore: number | null = null;
  let prevActiveAcc: number | null = null;
  let totalScoreSum = 0;
  let totalAccSum = 0;
  let totalGraded = 0;

  const points: PeriodPoint[] = buckets.map((b) => {
    const st = bucketStats.get(b.key)!;
    const avgBucketScore =
      st.gradedCount > 0 ? Math.round(st.scoreSum / st.gradedCount) : null;
    const avgBucketAcc =
      st.gradedCount > 0 ? Math.round(st.accSum / st.gradedCount) : null;
    const scoreDelta =
      avgBucketScore !== null && prevActiveScore !== null
        ? avgBucketScore - prevActiveScore
        : 0;
    const accuracyDelta =
      avgBucketAcc !== null && prevActiveAcc !== null
        ? avgBucketAcc - prevActiveAcc
        : 0;
    if (avgBucketScore !== null) {
      prevActiveScore = avgBucketScore;
      prevActiveAcc = avgBucketAcc;
      totalScoreSum += st.scoreSum;
      totalAccSum += st.accSum;
      totalGraded += st.gradedCount;
    }
    return {
      key: b.key,
      label: b.label,
      fullTitle: b.fullTitle,
      overallScore: avgBucketScore,
      accuracyPercent: avgBucketAcc,
      scoreDelta,
      accuracyDelta,
      mocksCount: Math.max(st.mocksCount, st.gradedCount),
      questionsSolved: st.questionsSolved,
      errorsCount: st.errorsCount,
    };
  });

  const activePoints = points.filter((p) => p.overallScore !== null);
  const netScoreDelta =
    activePoints.length > 1
      ? (activePoints[activePoints.length - 1].overallScore ?? 0) -
        (activePoints[0].overallScore ?? 0)
      : null;

  return {
    period,
    periodLabel,
    points,
    summary: {
      mocksCount: points.reduce((s, p) => s + p.mocksCount, 0),
      questionsSolved: points.reduce((s, p) => s + p.questionsSolved, 0),
      errorsCount: points.reduce((s, p) => s + p.errorsCount, 0),
      avgScore: totalGraded > 0 ? Math.round(totalScoreSum / totalGraded) : 0,
      avgAccuracy: totalGraded > 0 ? Math.round(totalAccSum / totalGraded) : 0,
      netScoreDelta,
    },
  };
}

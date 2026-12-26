export type JobRole = "SDE/SWE" | "QuantDeveloper";

export type DifficultyLevel = "Easy" | "Medium" | "Hard";

export type MockLevel =
  | DifficultyLevel
  | "Easy–Medium"
  | "Medium–Hard"
  | "Custom Range"
  | "Mixed";

export type PaletteState =
  | "not_visited"
  | "not_answered"
  | "answered"
  | "marked_for_review"
  | "answered_and_marked";

export const ERROR_MISTAKE_CATEGORIES = [
  "Conceptual Gap",
  "Missed Edge Cases",
  "Suboptimal Complexity",
  "Memory / Cache Inefficiency",
  "Concurrency / Race Condition",
  "Math / Derivation Error",
  "Numerical Instability",
  "Weak Trade-offs",
  "System Design Bottleneck",
  "Incorrect Data Structure / Algorithm",
  "Incomplete Proof / Intuition",
  "API / Schema Design Flaw",
  "Syntax / Implementation Bug",
  "Unclear Structure",
  "Shallow Explanation",
  "Assumptions Not Stated",
  "Low-Latency / Networking Miss",
  "Overfitting / Stat Bias",
  "Codebase Context Miss",
  "Time Pressure",
  "Unattempted / Skipped",
] as const;

export const MISTAKE_CATEGORIES = [
  ...ERROR_MISTAKE_CATEGORIES,
  "None",
] as const;

export type MistakeCategory = (typeof MISTAKE_CATEGORIES)[number];

const MISTAKE_COLOR_MAP: Record<string, string> = {
  "Conceptual Gap": "#F2541B",
  "Missed Edge Cases": "#FB8C59",
  "Suboptimal Complexity": "#1557C0",
  "Memory / Cache Inefficiency": "#0A224E",
  "Concurrency / Race Condition": "#7C3AED",
  "Math / Derivation Error": "#DC2626",
  "Numerical Instability": "#D97706",
  "Weak Trade-offs": "#0EA5E9",
  "System Design Bottleneck": "#2563EB",
  "Incorrect Data Structure / Algorithm": "#E11D48",
  "Incomplete Proof / Intuition": "#9333EA",
  "API / Schema Design Flaw": "#0284C7",
  "Syntax / Implementation Bug": "#EA580C",
  "Unclear Structure": "#475569",
  "Shallow Explanation": "#64748B",
  "Assumptions Not Stated": "#0D9488",
  "Low-Latency / Networking Miss": "#1D4ED8",
  "Overfitting / Stat Bias": "#B45309",
  "Codebase Context Miss": "#4F46E5",
  "Time Pressure": "#0891B2",
  "Unattempted / Skipped": "#94A3B8",
  None: "#0CA84B",
};

const FALLBACK_MISTAKE_PALETTE = [
  "#F2541B",
  "#1557C0",
  "#0A224E",
  "#FB8C59",
  "#7C3AED",
  "#0EA5E9",
  "#D97706",
  "#0D9488",
  "#E11D48",
  "#475569",
];

export function getMistakeCategoryColor(category: string, index = 0): string {
  return (
    MISTAKE_COLOR_MAP[category] ||
    FALLBACK_MISTAKE_PALETTE[index % FALLBACK_MISTAKE_PALETTE.length]
  );
}

export type TimeQuadrant =
  | "fast_and_strong"
  | "overtime_and_strong"
  | "rushed_and_weak"
  | "overtime_and_weak";

export type AnswerMode = "markdown" | "code";

export type CodeLanguage =
  | "cpp"
  | "python"
  | "typescript"
  | "javascript"
  | "sql"
  | "rust";

export interface UserModelQuota {
  neonDailyLimit: number;
  hydrogenDailyLimit: number;
  neonUsedToday: number;
  hydrogenUsedToday: number;
  quotaDate: string;
}

export interface UserProfile {
  id: string;
  username: string;
  isAdmin: boolean;
  defaultRole: JobRole;
  createdAt: string;
  modelQuota?: UserModelQuota;
}

export interface AdminUserOverview {
  id: string;
  username: string;
  isAdmin: boolean;
  defaultRole: JobRole;
  createdAt: string;
  geminiModel: string;
  mocksCompleted: number;
  totalMocks: number;
  avgMockScore: number | null;
  lastActiveAt: string | null;
  modelQuota: UserModelQuota;
}

export type RoadmapNoteScopeType = "branch" | "subtopic" | "leaf";

export interface RoadmapNote {
  id: string;
  userId: string;
  username: string;
  role: JobRole;
  scopeType: RoadmapNoteScopeType;
  scopeId: string;
  scopeLabel: string;
  questionId?: string | null;
  heading: string;
  content: string;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BaseQuestion {
  id: string;
  topicId?: string;
  topic: string;
  subtopic?: string;
  difficulty: DifficultyLevel;
  solveTimeMinutes?: number;
  question: string;
  idealAnswer: string;
  keyPoints: string[];
  roles?: JobRole[];
  dailyDate?: string | null;
  initialDaily?: boolean;
}

export interface QuestionRecord {
  id: string;
  topicId: string;
  topic: string;
  subtopic: string;
  difficulty: DifficultyLevel;
  solveTimeMinutes: number;
  solveTimeSeconds: number;
  forSwe: boolean;
  forQuant: boolean;
  question: string;
  idealAnswer: string;
  keyPoints: string[];
  sourceLabel: string;
  dailyDate: string | null;
  createdBy: string;
  createdAt: string;
  // Per-user metrics (joined from user_question_stats)
  attemptCount: number;
  avgScore: number; // 0-100 scale
  lastScore?: number; // 0-100 scale
  lastScoreOutOf10?: number; // 0-10 scale
  flagCount: number;
  bookmarked: boolean;
  flaggedDifficult: boolean;
  lastMistakeCategory?: MistakeCategory;
  personalNote?: string;
  lastAttemptedAt?: string;
}

export interface MockQuestionState {
  questionId: string;
  order: number;
  section: string;
  paletteState: PaletteState;
  answerMode: AnswerMode;
  answerText: string;
  answerCode: string;
  codeLanguage: CodeLanguage;
  scratchpad: string;
  timeSpentSeconds: number;
  targetTimeSeconds?: number;
  flaggedDifficult: boolean;
  bookmarked: boolean;
  visited: boolean;
}

export interface MockTest {
  id: string;
  userId: string;
  role: JobRole;
  title: string;
  mode: "create" | "remix_retry" | "daily";
  source: string;
  mockLevel: MockLevel;
  dailyDate?: string | null;
  sections: string[];
  topics: string[];
  timeLimitSeconds: number;
  remainingSeconds: number;
  targetTimePerQuestionSeconds: number;
  status: "in_progress" | "paused" | "submitted" | "evaluated";
  currentQuestionIndex: number;
  questionIds: string[];
  questionStates: Record<string, MockQuestionState>;
  createdAt: string;
  startedAt: string;
  submittedAt?: string;
  overallScore?: number; // 0-100
  accuracyPercent?: number; // 0-100
  totalTimeTakenSeconds?: number;
  analysisId?: string;
}

export interface QuestionEvaluation {
  questionId: string;
  score: number; // 0 to 10
  scoreNormalized100: number; // score * 10
  attempted: boolean;
  timeSpentSeconds: number;
  targetTimeSeconds: number;
  quadrant: TimeQuadrant;
  mistakeCategory: MistakeCategory;
  strengths: string[];
  missingPoints: string[];
  improvedAnswer: string;
  idealAnswer: string;
  keyPoints: string[];
}

export interface SectionBreakdown {
  section: string;
  avgScore: number; // 0-100
  attempted: number;
  total: number;
  avgTimeSeconds: number;
}

export interface AnalysisReport {
  id: string;
  mockId: string;
  userId: string;
  role: JobRole;
  mockTitle: string;
  mockMode: "create" | "remix_retry" | "daily";
  createdAt: string;
  overallScore: number; // 0 to 100
  summaryFeedback: string;
  gradingStatus: "graded" | "rate_limited" | "fallback_local";
  gradingModel?: string;
  gradingError?: string;
  accuracyPercent: number; // 0 to 100
  attemptedCount: number;
  totalQuestions: number;
  totalTimeTakenSeconds: number;
  timeLimitSeconds: number;
  targetTimePerQuestionSeconds: number;
  sectionBreakdown: SectionBreakdown[];
  quadrantCounts: Record<TimeQuadrant, number>;
  questionEvaluations: QuestionEvaluation[];
}

export interface AppSettings {
  geminiModel: string;
  defaultRole: JobRole;
  theme: "light" | "dark";
}

export interface DailyMockSchedule {
  dailyDate: string;
  title: string | null;
  releaseAt: string | null;
  releaseTimeLocal: string | null;
  timezone: string | null;
  isReleasedOverride: boolean;
  isReleased: boolean;
  updatedBy: string;
  updatedAt: string;
  questionIds?: string[];
  totalCount?: number;
  quantCount?: number;
  sweCount?: number;
}

export interface UpcomingDailyDrop {
  dailyDate: string;
  title: string | null;
  releaseAt: string;
  releaseTimeLocal: string | null;
  timezone: string | null;
  questionCount: number;
}

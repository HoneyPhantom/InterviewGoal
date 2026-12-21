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

export type MistakeCategory =
  | "Missed Edge Cases"
  | "Suboptimal Complexity"
  | "Weak Trade-offs"
  | "Unclear Structure"
  | "Codebase Context Miss"
  | "Time Pressure"
  | "Conceptual Gap"
  | "None";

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

export interface UserProfile {
  id: string;
  username: string;
  isAdmin: boolean;
  defaultRole: JobRole;
  createdAt: string;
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

import starterQuestions from "../src/data/starter-questions.json";
import {
  DEFAULT_GEMINI_MODEL,
  isValidGeminiModel,
  type RestrictedQuotaKey,
} from "../src/lib/gemini-models";
import { isDailyDateReleased } from "../src/lib/daily-schedule";
import { resolveTopicMetadata } from "../src/lib/roadmap";
import type {
  AdminUserOverview,
  AnalysisReport,
  AppSettings,
  DailyMockSchedule,
  JobRole,
  MistakeCategory,
  MockTest,
  QuestionRecord,
  RoadmapNote,
  RoadmapNoteScopeType,
  UserModelQuota,
  UserProfile,
} from "../src/types/domain";
import { hashPin } from "./auth";

let isolateInitialized = false;

export const USER_SELECT_COLS =
  "id, username, is_admin, default_role, created_at, neon_daily_limit, hydrogen_daily_limit, neon_used_count, hydrogen_used_count, quota_usage_date";

export async function ensureInitialized(
  db: D1Database,
  adminPin = "6724"
): Promise<void> {
  if (isolateInitialized) return;

  // Ensure tables exist even before manual wrangler migrations
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      pin_hash TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      default_role TEXT NOT NULL DEFAULT 'QuantDeveloper',
      created_at TEXT NOT NULL,
      neon_daily_limit INTEGER NOT NULL DEFAULT 0,
      hydrogen_daily_limit INTEGER NOT NULL DEFAULT 0,
      neon_used_count INTEGER NOT NULL DEFAULT 0,
      hydrogen_used_count INTEGER NOT NULL DEFAULT 0,
      quota_usage_date TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL,
      topic TEXT NOT NULL,
      subtopic TEXT NOT NULL DEFAULT '',
      difficulty TEXT NOT NULL CHECK(difficulty IN ('Easy', 'Medium', 'Hard')),
      solve_time_seconds INTEGER NOT NULL DEFAULT 600,
      for_swe INTEGER NOT NULL DEFAULT 0,
      for_quant INTEGER NOT NULL DEFAULT 0,
      question TEXT NOT NULL,
      ideal_answer TEXT NOT NULL,
      key_points_json TEXT NOT NULL,
      source_label TEXT NOT NULL DEFAULT 'Admin Bank',
      daily_date TEXT,
      created_by TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS user_question_stats (
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      attempt_count INTEGER NOT NULL DEFAULT 0,
      avg_score INTEGER NOT NULL DEFAULT 0,
      last_score INTEGER,
      last_score_10 INTEGER,
      flag_count INTEGER NOT NULL DEFAULT 0,
      bookmarked INTEGER NOT NULL DEFAULT 0,
      flagged_difficult INTEGER NOT NULL DEFAULT 0,
      last_mistake_category TEXT,
      personal_note TEXT,
      last_attempted_at TEXT,
      PRIMARY KEY (user_id, question_id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS mocks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT NOT NULL,
      mode TEXT NOT NULL,
      source TEXT NOT NULL,
      mock_level TEXT NOT NULL,
      daily_date TEXT,
      sections_json TEXT NOT NULL,
      topics_json TEXT NOT NULL,
      time_limit_seconds INTEGER NOT NULL,
      remaining_seconds INTEGER NOT NULL,
      target_time_per_question_seconds INTEGER NOT NULL,
      status TEXT NOT NULL,
      current_question_index INTEGER NOT NULL DEFAULT 0,
      question_ids_json TEXT NOT NULL,
      question_states_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      started_at TEXT NOT NULL,
      submitted_at TEXT,
      overall_score INTEGER,
      accuracy_percent INTEGER,
      total_time_taken_seconds INTEGER,
      analysis_id TEXT
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS analyses (
      id TEXT PRIMARY KEY,
      mock_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      mock_title TEXT NOT NULL,
      mock_mode TEXT NOT NULL,
      created_at TEXT NOT NULL,
      overall_score INTEGER NOT NULL,
      summary_feedback TEXT NOT NULL,
      grading_status TEXT NOT NULL,
      grading_model TEXT,
      grading_error TEXT,
      accuracy_percent INTEGER NOT NULL,
      attempted_count INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      total_time_taken_seconds INTEGER NOT NULL,
      time_limit_seconds INTEGER NOT NULL,
      target_time_per_question_seconds INTEGER NOT NULL,
      section_breakdown_json TEXT NOT NULL,
      quadrant_counts_json TEXT NOT NULL,
      question_evaluations_json TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY,
      gemini_model TEXT NOT NULL DEFAULT 'gemini-3.5-flash-lite',
      default_role TEXT NOT NULL DEFAULT 'QuantDeveloper',
      theme TEXT NOT NULL DEFAULT 'light'
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS roadmap_notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      role TEXT NOT NULL,
      scope_type TEXT NOT NULL CHECK(scope_type IN ('branch', 'subtopic', 'leaf')),
      scope_id TEXT NOT NULL,
      scope_label TEXT NOT NULL,
      question_id TEXT,
      heading TEXT NOT NULL,
      content TEXT NOT NULL,
      view_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS roadmap_note_views (
      note_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      last_viewed_at TEXT NOT NULL,
      PRIMARY KEY (note_id, user_id)
    )`),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS idx_roadmap_notes_scope ON roadmap_notes(role, scope_id, updated_at DESC)"
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS idx_roadmap_notes_user ON roadmap_notes(user_id, updated_at DESC)"
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS idx_roadmap_notes_views ON roadmap_notes(view_count DESC, updated_at DESC)"
    ),
    db.prepare(`CREATE TABLE IF NOT EXISTS daily_mock_schedules (
      daily_date TEXT PRIMARY KEY,
      title TEXT,
      release_at TEXT,
      release_time_local TEXT,
      timezone TEXT,
      is_released_override INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT NOT NULL DEFAULT 'admin',
      updated_at TEXT NOT NULL
    )`),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS idx_daily_mock_schedules_release ON daily_mock_schedules(release_at)"
    ),
  ]);

  // Idempotent column checks for existing D1 databases before 0002 / 0003 / 0004
  const [colRes, userColRes, notesColRes] = await Promise.all([
    db.prepare("PRAGMA table_info(questions)").all<{ name: string }>(),
    db.prepare("PRAGMA table_info(users)").all<{ name: string }>(),
    db.prepare("PRAGMA table_info(roadmap_notes)").all<{ name: string }>(),
  ]);
  const hasSolveCol = (colRes.results || []).some(
    (col) => col.name === "solve_time_seconds"
  );
  if (!hasSolveCol) {
    await db
      .prepare(
        "ALTER TABLE questions ADD COLUMN solve_time_seconds INTEGER NOT NULL DEFAULT 600"
      )
      .run();
  }

  const hasNoteQuestionCol = (notesColRes.results || []).some(
    (col) => col.name === "question_id"
  );
  if (!hasNoteQuestionCol) {
    await db
      .prepare("ALTER TABLE roadmap_notes ADD COLUMN question_id TEXT")
      .run();
  }
  await db
    .prepare(
      "CREATE INDEX IF NOT EXISTS idx_roadmap_notes_question ON roadmap_notes(question_id)"
    )
    .run();

  const userColNames = new Set((userColRes.results || []).map((c) => c.name));
  const missingUserCols: Array<[string, string]> = [
    ["neon_daily_limit", "INTEGER NOT NULL DEFAULT 0"],
    ["hydrogen_daily_limit", "INTEGER NOT NULL DEFAULT 0"],
    ["neon_used_count", "INTEGER NOT NULL DEFAULT 0"],
    ["hydrogen_used_count", "INTEGER NOT NULL DEFAULT 0"],
    ["quota_usage_date", "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [colName, colDef] of missingUserCols) {
    if (!userColNames.has(colName)) {
      await db
        .prepare(`ALTER TABLE users ADD COLUMN ${colName} ${colDef}`)
        .run();
    }
  }

  // Ensure admin user exists
  const adminRow = await db
    .prepare("SELECT id FROM users WHERE username = 'admin'")
    .first<{ id: string }>();

  const now = new Date().toISOString();
  if (!adminRow) {
    const adminHash = await hashPin(adminPin, "admin");
    await db
      .prepare(
        `INSERT OR IGNORE INTO users (
          id, username, pin_hash, is_admin, default_role, created_at,
          neon_daily_limit, hydrogen_daily_limit
        ) VALUES (?, 'admin', ?, 1, 'QuantDeveloper', ?, 50, 50)`
      )
      .bind("user_admin", adminHash, now)
      .run();
  }

  // Seed all local starter questions into D1 (backfilling missing IDs safely)
  const qCount = await db
    .prepare("SELECT COUNT(*) as cnt FROM questions")
    .first<{ cnt: number }>();

  if (!qCount || qCount.cnt < starterQuestions.length) {
    const existingRes = await db
      .prepare("SELECT id FROM questions")
      .all<{ id: string }>();
    const existingIds = new Set(
      (existingRes.results || []).map((r) => String(r.id))
    );
    const hasDailyAlready =
      (
        await db
          .prepare(
            "SELECT COUNT(*) as cnt FROM questions WHERE daily_date IS NOT NULL"
          )
          .first<{ cnt: number }>()
      )?.cnt ?? 0;

    const todayDate = now.slice(0, 10);
    const missing = starterQuestions.filter((sq) => !existingIds.has(sq.id));

    const inserts = missing.map((sq) => {
      const meta = resolveTopicMetadata({
        topicId: sq.topicId,
        topic: sq.topic,
      });
      const roles = Array.isArray(sq.roles) ? sq.roles : [];
      const forSwe =
        roles.length > 0
          ? roles.includes("SDE/SWE")
            ? 1
            : 0
          : meta.forSwe
            ? 1
            : 0;
      const forQuant =
        roles.length > 0
          ? roles.includes("QuantDeveloper")
            ? 1
            : 0
          : meta.forQuant
            ? 1
            : 0;
      const isInitialDaily =
        hasDailyAlready === 0 &&
        Boolean((sq as { initialDaily?: boolean }).initialDaily);
      const solveSeconds =
        Math.max(1, Number((sq as { solveTimeMinutes?: number }).solveTimeMinutes || 10)) *
        60;

      return db
        .prepare(
          `INSERT OR IGNORE INTO questions (
            id, topic_id, topic, subtopic, difficulty, solve_time_seconds, for_swe, for_quant,
            question, ideal_answer, key_points_json, source_label, daily_date, created_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Local Question Bank', ?, 'admin', ?)`
        )
        .bind(
          sq.id,
          meta.topicId,
          meta.topic,
          sq.subtopic || meta.subtopic,
          sq.difficulty,
          solveSeconds,
          forSwe,
          forQuant,
          sq.question,
          sq.idealAnswer,
          JSON.stringify(sq.keyPoints),
          isInitialDaily ? todayDate : null,
          now
        );
    });

    for (let i = 0; i < inserts.length; i += 25) {
      await db.batch(inserts.slice(i, i + 25));
    }
  }

  // One-time backfill of calibrated beginner solve times onto pre-existing seeded questions
  const solveSyncFlag = await db
    .prepare("SELECT value FROM system_config WHERE key = 'seed_solve_times_v1'")
    .first<{ value: string }>();
  if (!solveSyncFlag) {
    const updates = starterQuestions.map((sq) => {
      const solveSeconds =
        Math.max(1, Number((sq as { solveTimeMinutes?: number }).solveTimeMinutes || 10)) *
        60;
      return db
        .prepare("UPDATE questions SET solve_time_seconds = ? WHERE id = ?")
        .bind(solveSeconds, sq.id);
    });
    for (let i = 0; i < updates.length; i += 25) {
      await db.batch(updates.slice(i, i + 25));
    }
    await db
      .prepare(
        "INSERT OR REPLACE INTO system_config (key, value, updated_at) VALUES ('seed_solve_times_v1', '1', ?)"
      )
      .bind(now)
      .run();
  }

  // One-time migration of legacy topic IDs -> descriptive name-matched topic IDs & nested subtopics
  const topicMigrateFlag = await db
    .prepare("SELECT value FROM system_config WHERE key = 'migrate_topic_ids_v2'")
    .first<{ value: string }>();
  if (!topicMigrateFlag) {
    const starterById = new Map(starterQuestions.map((s) => [s.id, s]));
    const existingRows = await db
      .prepare("SELECT id, topic_id, topic, subtopic FROM questions")
      .all<{ id: string; topic_id: string; topic: string; subtopic: string }>();

    const topicUpdates = (existingRows.results || [])
      .map((row) => {
        const starterMatch = starterById.get(row.id);
        const meta = starterMatch
          ? resolveTopicMetadata({
              topicId: starterMatch.topicId,
              topic: starterMatch.topic,
            })
          : resolveTopicMetadata({
              topicId: row.topic_id,
              topic: row.topic,
            });
        if (
          meta.topicId !== row.topic_id ||
          meta.topic !== row.topic ||
          meta.subtopic !== row.subtopic
        ) {
          return db
            .prepare(
              "UPDATE questions SET topic_id = ?, topic = ?, subtopic = ?, for_swe = ?, for_quant = ? WHERE id = ?"
            )
            .bind(
              meta.topicId,
              meta.topic,
              meta.subtopic,
              meta.forSwe ? 1 : 0,
              meta.forQuant ? 1 : 0,
              row.id
            );
        }
        return null;
      })
      .filter((stmt): stmt is D1PreparedStatement => stmt !== null);

    for (let i = 0; i < topicUpdates.length; i += 25) {
      await db.batch(topicUpdates.slice(i, i + 25));
    }
    await db
      .prepare(
        "INSERT OR REPLACE INTO system_config (key, value, updated_at) VALUES ('migrate_topic_ids_v2', '1', ?)"
      )
      .bind(now)
      .run();
  }

  // One-time migration moving removed Quant topics to SDE/SWE-only & keeping Quant daily batch at 8 Qs
  const scopeMigrateFlag = await db
    .prepare("SELECT value FROM system_config WHERE key = 'migrate_quant_swe_scope_v3'")
    .first<{ value: string }>();
  if (!scopeMigrateFlag) {
    const movedToSweOnly = [
      "fpga-hardware-pipelines-vhdl",
      "r-statsmodels-empirical-modeling",
      "distributed-storage-gfs-s3-kafka-streams",
      "reinforcement-learning-mdp-ppo-trading",
      "cuda-gpu-architecture-warps-roofline",
      "scalable-system-design-caching-sharding",
      "fixed-income-bonds-duration-swaps-rates",
      "randomized-bit-amortized-algorithms",
    ];
    const scopeUpdates = movedToSweOnly.map((tid) => {
      const meta = resolveTopicMetadata({ topicId: tid, topic: tid });
      return db
        .prepare(
          "UPDATE questions SET for_swe = ?, for_quant = ?, subtopic = ? WHERE topic_id = ?"
        )
        .bind(meta.forSwe ? 1 : 0, meta.forQuant ? 1 : 0, meta.subtopic, tid);
    });
    if (scopeUpdates.length > 0) {
      await db.batch(scopeUpdates);
    }

    const q6Row = await db
      .prepare("SELECT daily_date FROM questions WHERE id = 'q6'")
      .first<{ daily_date: string | null }>();
    const q15Row = await db
      .prepare("SELECT daily_date FROM questions WHERE id = 'q15'")
      .first<{ daily_date: string | null }>();
    if (q6Row?.daily_date && !q15Row?.daily_date) {
      await db
        .prepare("UPDATE questions SET daily_date = ? WHERE id = 'q15'")
        .bind(q6Row.daily_date)
        .run();
    }

    await db
      .prepare(
        "INSERT OR REPLACE INTO system_config (key, value, updated_at) VALUES ('migrate_quant_swe_scope_v3', '1', ?)"
      )
      .bind(now)
      .run();
  }

  // One-time migration granting admin initial Neon & Hydrogen quotas
  const adminQuotaFlag = await db
    .prepare("SELECT value FROM system_config WHERE key = 'migrate_admin_limits_v4'")
    .first<{ value: string }>();
  if (!adminQuotaFlag) {
    await db.batch([
      db
        .prepare(
          "UPDATE users SET neon_daily_limit = 50, hydrogen_daily_limit = 50 WHERE username = 'admin' AND neon_daily_limit = 0 AND hydrogen_daily_limit = 0"
        ),
      db
        .prepare(
          "INSERT OR REPLACE INTO system_config (key, value, updated_at) VALUES ('migrate_admin_limits_v4', '1', ?)"
        )
        .bind(now),
    ]);
  }

  isolateInitialized = true;
}

export async function resolveEffectiveGeminiKey(
  db: D1Database,
  envKey?: string
): Promise<string | undefined> {
  if (envKey && envKey !== "your_gemini_api_key_here" && envKey.trim()) {
    return envKey.trim();
  }
  const row = await db
    .prepare("SELECT value FROM system_config WHERE key = 'gemini_api_key'")
    .first<{ value: string }>();
  if (row?.value && row.value.trim()) {
    return row.value.trim();
  }
  return undefined;
}

export async function saveSystemGeminiKey(
  db: D1Database,
  apiKey: string
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO system_config (key, value, updated_at) VALUES ('gemini_api_key', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .bind(apiKey.trim(), new Date().toISOString())
    .run();
}

export function extractQuotaFromRow(row: {
  neon_daily_limit?: number | null;
  hydrogen_daily_limit?: number | null;
  neon_used_count?: number | null;
  hydrogen_used_count?: number | null;
  quota_usage_date?: string | null;
}): UserModelQuota {
  const today = new Date().toISOString().slice(0, 10);
  const sameDay = String(row.quota_usage_date || "") === today;
  return {
    neonDailyLimit: Math.max(0, Number(row.neon_daily_limit ?? 0)),
    hydrogenDailyLimit: Math.max(0, Number(row.hydrogen_daily_limit ?? 0)),
    neonUsedToday: sameDay ? Math.max(0, Number(row.neon_used_count ?? 0)) : 0,
    hydrogenUsedToday: sameDay
      ? Math.max(0, Number(row.hydrogen_used_count ?? 0))
      : 0,
    quotaDate: today,
  };
}

export function mapUserRow(row: {
  id: string;
  username: string;
  is_admin: number;
  default_role: string;
  created_at: string;
  neon_daily_limit?: number | null;
  hydrogen_daily_limit?: number | null;
  neon_used_count?: number | null;
  hydrogen_used_count?: number | null;
  quota_usage_date?: string | null;
}): UserProfile {
  return {
    id: row.id,
    username: row.username,
    isAdmin: row.is_admin === 1,
    defaultRole:
      row.default_role === "SDE/SWE" ? "SDE/SWE" : "QuantDeveloper",
    createdAt: row.created_at,
    modelQuota: extractQuotaFromRow(row),
  };
}

export async function getUserSettings(
  db: D1Database,
  userId: string,
  fallbackRole: JobRole
): Promise<AppSettings> {
  const row = await db
    .prepare(
      "SELECT gemini_model, default_role, theme FROM user_settings WHERE user_id = ?"
    )
    .bind(userId)
    .first<{
      gemini_model: string;
      default_role: string;
      theme: string;
    }>();

  const savedModel = row?.gemini_model;
  return {
    geminiModel: isValidGeminiModel(savedModel)
      ? savedModel!
      : DEFAULT_GEMINI_MODEL,
    defaultRole:
      row?.default_role === "SDE/SWE"
        ? "SDE/SWE"
        : row?.default_role === "QuantDeveloper"
          ? "QuantDeveloper"
          : fallbackRole,
    theme: row?.theme === "dark" ? "dark" : "light",
  };
}

export async function getQuestionsForUser(
  db: D1Database,
  userId: string
): Promise<QuestionRecord[]> {
  const res = await db
    .prepare(
      `SELECT
        q.id, q.topic_id, q.topic, q.subtopic, q.difficulty, q.solve_time_seconds,
        q.for_swe, q.for_quant,
        q.question, q.ideal_answer, q.key_points_json, q.source_label, q.daily_date, q.created_by, q.created_at,
        s.attempt_count, s.avg_score, s.last_score, s.last_score_10, s.flag_count,
        s.bookmarked, s.flagged_difficult, s.last_mistake_category, s.personal_note, s.last_attempted_at
      FROM questions q
      LEFT JOIN user_question_stats s
        ON s.question_id = q.id AND s.user_id = ?
      ORDER BY q.created_at DESC, q.id ASC`
    )
    .bind(userId)
    .all<Record<string, unknown>>();

  return (res.results || []).map((r) => {
    const diff = r.difficulty as QuestionRecord["difficulty"];
    const fallbackSec = diff === "Easy" ? 420 : diff === "Hard" ? 900 : 600;
    const solveTimeSeconds = Math.max(
      60,
      Number(r.solve_time_seconds ?? fallbackSec) || fallbackSec
    );
    return {
      id: String(r.id),
      topicId: String(r.topic_id),
      topic: String(r.topic),
      subtopic: String(r.subtopic || ""),
      difficulty: diff,
      solveTimeMinutes: Math.max(1, Math.round(solveTimeSeconds / 60)),
      solveTimeSeconds,
      forSwe: Number(r.for_swe) === 1,
      forQuant: Number(r.for_quant) === 1,
      question: String(r.question),
      idealAnswer: String(r.ideal_answer),
      keyPoints: JSON.parse(String(r.key_points_json || "[]")) as string[],
      sourceLabel: String(r.source_label || "Admin Bank"),
      dailyDate: r.daily_date ? String(r.daily_date) : null,
      createdBy: String(r.created_by || "admin"),
      createdAt: String(r.created_at),
      attemptCount: Number(r.attempt_count ?? 0),
      avgScore: Number(r.avg_score ?? 0),
      lastScore: r.last_score !== null && r.last_score !== undefined ? Number(r.last_score) : undefined,
      lastScoreOutOf10:
        r.last_score_10 !== null && r.last_score_10 !== undefined
          ? Number(r.last_score_10)
          : undefined,
      flagCount: Number(r.flag_count ?? 0),
      bookmarked: Number(r.bookmarked ?? 0) === 1,
      flaggedDifficult: Number(r.flagged_difficult ?? 0) === 1,
      lastMistakeCategory: r.last_mistake_category
        ? (String(r.last_mistake_category) as MistakeCategory)
        : undefined,
      personalNote: r.personal_note ? String(r.personal_note) : undefined,
      lastAttemptedAt: r.last_attempted_at ? String(r.last_attempted_at) : undefined,
    };
  });
}

export function mapMockRow(r: Record<string, unknown>): MockTest {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    role: (r.role === "SDE/SWE" ? "SDE/SWE" : "QuantDeveloper") as JobRole,
    title: String(r.title),
    mode: r.mode as MockTest["mode"],
    source: String(r.source),
    mockLevel: r.mock_level as MockTest["mockLevel"],
    dailyDate: r.daily_date ? String(r.daily_date) : null,
    sections: JSON.parse(String(r.sections_json || "[]")),
    topics: JSON.parse(String(r.topics_json || "[]")),
    timeLimitSeconds: Number(r.time_limit_seconds),
    remainingSeconds: Number(r.remaining_seconds),
    targetTimePerQuestionSeconds: Number(r.target_time_per_question_seconds),
    status: r.status as MockTest["status"],
    currentQuestionIndex: Number(r.current_question_index ?? 0),
    questionIds: JSON.parse(String(r.question_ids_json || "[]")),
    questionStates: JSON.parse(String(r.question_states_json || "{}")),
    createdAt: String(r.created_at),
    startedAt: String(r.started_at),
    submittedAt: r.submitted_at ? String(r.submitted_at) : undefined,
    overallScore:
      r.overall_score !== null && r.overall_score !== undefined
        ? Number(r.overall_score)
        : undefined,
    accuracyPercent:
      r.accuracy_percent !== null && r.accuracy_percent !== undefined
        ? Number(r.accuracy_percent)
        : undefined,
    totalTimeTakenSeconds:
      r.total_time_taken_seconds !== null &&
      r.total_time_taken_seconds !== undefined
        ? Number(r.total_time_taken_seconds)
        : undefined,
    analysisId: r.analysis_id ? String(r.analysis_id) : undefined,
  };
}

export function mapAnalysisRow(r: Record<string, unknown>): AnalysisReport {
  return {
    id: String(r.id),
    mockId: String(r.mock_id),
    userId: String(r.user_id),
    role: (r.role === "SDE/SWE" ? "SDE/SWE" : "QuantDeveloper") as JobRole,
    mockTitle: String(r.mock_title),
    mockMode: r.mock_mode as AnalysisReport["mockMode"],
    createdAt: String(r.created_at),
    overallScore: Number(r.overall_score),
    summaryFeedback: String(r.summary_feedback),
    gradingStatus: r.grading_status as AnalysisReport["gradingStatus"],
    gradingModel: r.grading_model ? String(r.grading_model) : undefined,
    gradingError: r.grading_error ? String(r.grading_error) : undefined,
    accuracyPercent: Number(r.accuracy_percent),
    attemptedCount: Number(r.attempted_count),
    totalQuestions: Number(r.total_questions),
    totalTimeTakenSeconds: Number(r.total_time_taken_seconds),
    timeLimitSeconds: Number(r.time_limit_seconds),
    targetTimePerQuestionSeconds: Number(r.target_time_per_question_seconds),
    sectionBreakdown: JSON.parse(String(r.section_breakdown_json || "[]")),
    quadrantCounts: JSON.parse(String(r.quadrant_counts_json || "{}")),
    questionEvaluations: JSON.parse(
      String(r.question_evaluations_json || "[]")
    ),
  };
}

export async function recordUserModelUsage(
  db: D1Database,
  userId: string,
  quotaKey: RestrictedQuotaKey
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  if (quotaKey === "neon") {
    await db
      .prepare(
        `UPDATE users SET
          neon_used_count = CASE WHEN quota_usage_date = ? THEN neon_used_count + 1 ELSE 1 END,
          hydrogen_used_count = CASE WHEN quota_usage_date = ? THEN hydrogen_used_count ELSE 0 END,
          quota_usage_date = ?
        WHERE id = ?`
      )
      .bind(today, today, today, userId)
      .run();
  } else {
    await db
      .prepare(
        `UPDATE users SET
          hydrogen_used_count = CASE WHEN quota_usage_date = ? THEN hydrogen_used_count + 1 ELSE 1 END,
          neon_used_count = CASE WHEN quota_usage_date = ? THEN neon_used_count ELSE 0 END,
          quota_usage_date = ?
        WHERE id = ?`
      )
      .bind(today, today, today, userId)
      .run();
  }
}

export async function getAdminUsersOverview(
  db: D1Database
): Promise<AdminUserOverview[]> {
  const res = await db
    .prepare(
      `SELECT
        u.id, u.username, u.is_admin, u.default_role, u.created_at,
        u.neon_daily_limit, u.hydrogen_daily_limit, u.neon_used_count, u.hydrogen_used_count, u.quota_usage_date,
        us.gemini_model,
        COUNT(m.id) AS total_mocks,
        COALESCE(SUM(CASE WHEN m.status = 'evaluated' THEN 1 ELSE 0 END), 0) AS mocks_completed,
        AVG(CASE WHEN m.overall_score IS NOT NULL THEN m.overall_score END) AS avg_mock_score,
        MAX(m.created_at) AS last_active_at
      FROM users u
      LEFT JOIN user_settings us ON us.user_id = u.id
      LEFT JOIN mocks m ON m.user_id = u.id
      GROUP BY u.id
      ORDER BY u.is_admin DESC, u.created_at ASC`
    )
    .all<Record<string, unknown>>();

  return (res.results || []).map((r) => ({
    id: String(r.id),
    username: String(r.username),
    isAdmin: Number(r.is_admin) === 1,
    defaultRole: (r.default_role === "SDE/SWE"
      ? "SDE/SWE"
      : "QuantDeveloper") as JobRole,
    createdAt: String(r.created_at),
    geminiModel: isValidGeminiModel(
      r.gemini_model ? String(r.gemini_model) : undefined
    )
      ? String(r.gemini_model)
      : DEFAULT_GEMINI_MODEL,
    mocksCompleted: Number(r.mocks_completed ?? 0),
    totalMocks: Number(r.total_mocks ?? 0),
    avgMockScore:
      r.avg_mock_score !== null && r.avg_mock_score !== undefined
        ? Math.round(Number(r.avg_mock_score))
        : null,
    lastActiveAt: r.last_active_at ? String(r.last_active_at) : null,
    modelQuota: extractQuotaFromRow({
      neon_daily_limit: Number(r.neon_daily_limit ?? 0),
      hydrogen_daily_limit: Number(r.hydrogen_daily_limit ?? 0),
      neon_used_count: Number(r.neon_used_count ?? 0),
      hydrogen_used_count: Number(r.hydrogen_used_count ?? 0),
      quota_usage_date: r.quota_usage_date ? String(r.quota_usage_date) : "",
    }),
  }));
}

export function mapRoadmapNoteRow(r: Record<string, unknown>): RoadmapNote {
  const scopeRaw = String(r.scope_type || "leaf");
  const scopeType: RoadmapNoteScopeType =
    scopeRaw === "branch" || scopeRaw === "subtopic" ? scopeRaw : "leaf";
  return {
    id: String(r.id),
    userId: String(r.user_id),
    username: String(r.username),
    role: (r.role === "SDE/SWE" ? "SDE/SWE" : "QuantDeveloper") as JobRole,
    scopeType,
    scopeId: String(r.scope_id),
    scopeLabel: String(r.scope_label),
    questionId: r.question_id ? String(r.question_id) : null,
    heading: String(r.heading),
    content: String(r.content),
    viewCount: Number(r.view_count ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export interface RoadmapNotesQuery {
  limit?: number;
  offset?: number;
  search?: string;
  role?: JobRole;
  scopeIds?: string[];
  userId?: string;
  questionId?: string;
}

function escapeSqlLike(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

export async function getRoadmapNotes(
  db: D1Database,
  options: RoadmapNotesQuery = {}
): Promise<{ notes: RoadmapNote[]; totalCount: number; hasMore: boolean }> {
  const where: string[] = [];
  const params: unknown[] = [];

  if (options.role) {
    where.push("role = ?");
    params.push(options.role);
  }
  if (options.userId) {
    where.push("user_id = ?");
    params.push(options.userId);
  }
  if (options.questionId) {
    where.push("question_id = ?");
    params.push(options.questionId);
  }
  if (options.scopeIds && options.scopeIds.length > 0) {
    const placeholders = options.scopeIds.map(() => "?").join(", ");
    where.push(`scope_id IN (${placeholders})`);
    params.push(...options.scopeIds);
  }
  const searchTerm = options.search?.trim().toLowerCase();
  if (searchTerm) {
    const pattern = `%${escapeSqlLike(searchTerm)}%`;
    where.push(
      "(LOWER(heading) LIKE ? ESCAPE '\\' OR LOWER(content) LIKE ? ESCAPE '\\' OR LOWER(scope_label) LIKE ? ESCAPE '\\' OR LOWER(username) LIKE ? ESCAPE '\\')"
    );
    params.push(pattern, pattern, pattern, pattern);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const limit = Math.max(1, Math.min(200, Math.round(options.limit ?? 100)));
  const offset = Math.max(0, Math.round(options.offset ?? 0));

  const countRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM roadmap_notes ${whereSql}`)
    .bind(...params)
    .first<{ total: number }>();
  const totalCount = Number(countRow?.total ?? 0);

  const res = await db
    .prepare(
      `SELECT id, user_id, username, role, scope_type, scope_id, scope_label, question_id, heading, content, view_count, created_at, updated_at
       FROM roadmap_notes
       ${whereSql}
       ORDER BY view_count DESC, updated_at DESC, created_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(...params, limit, offset)
    .all<Record<string, unknown>>();

  const notes = (res.results || []).map(mapRoadmapNoteRow);
  const hasMore = offset + notes.length < totalCount;
  return { notes, totalCount, hasMore };
}

export function mapDailyScheduleRow(
  r: Record<string, unknown>,
  nowMs: number = Date.now()
): DailyMockSchedule {
  const releaseAt = r.release_at ? String(r.release_at) : null;
  const isReleasedOverride = Number(r.is_released_override ?? 0) === 1;
  const isReleased =
    isReleasedOverride ||
    !releaseAt ||
    Number.isNaN(Date.parse(releaseAt)) ||
    Date.parse(releaseAt) <= nowMs;

  return {
    dailyDate: String(r.daily_date),
    title: r.title ? String(r.title) : null,
    releaseAt,
    releaseTimeLocal: r.release_time_local
      ? String(r.release_time_local)
      : null,
    timezone: r.timezone ? String(r.timezone) : null,
    isReleasedOverride,
    isReleased,
    updatedBy: String(r.updated_by || "admin"),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

export async function getDailyMockScheduleMap(
  db: D1Database,
  nowMs: number = Date.now()
): Promise<Map<string, DailyMockSchedule>> {
  const res = await db
    .prepare(
      "SELECT daily_date, title, release_at, release_time_local, timezone, is_released_override, updated_by, updated_at FROM daily_mock_schedules"
    )
    .all<Record<string, unknown>>();
  const map = new Map<string, DailyMockSchedule>();
  for (const row of res.results || []) {
    const s = mapDailyScheduleRow(row, nowMs);
    map.set(s.dailyDate, s);
  }
  return map;
}

export async function getDailyMockSchedulesWithCounts(
  db: D1Database,
  allQuestions: QuestionRecord[],
  nowMs: number = Date.now()
): Promise<DailyMockSchedule[]> {
  const scheduleMap = await getDailyMockScheduleMap(db, nowMs);
  const dateSet = new Set<string>(scheduleMap.keys());
  const byDate = new Map<string, QuestionRecord[]>();

  for (const q of allQuestions) {
    if (!q.dailyDate) continue;
    dateSet.add(q.dailyDate);
    const list = byDate.get(q.dailyDate) ?? [];
    list.push(q);
    byDate.set(q.dailyDate, list);
  }

  return Array.from(dateSet)
    .sort((a, b) => b.localeCompare(a))
    .map((dailyDate) => {
      const existing = scheduleMap.get(dailyDate);
      const qs = byDate.get(dailyDate) ?? [];
      const released = isDailyDateReleased(dailyDate, scheduleMap, nowMs);
      return {
        dailyDate,
        title: existing?.title ?? null,
        releaseAt: existing?.releaseAt ?? null,
        releaseTimeLocal: existing?.releaseTimeLocal ?? null,
        timezone: existing?.timezone ?? null,
        isReleasedOverride: existing?.isReleasedOverride ?? false,
        isReleased: released,
        updatedBy: existing?.updatedBy ?? "system",
        updatedAt: existing?.updatedAt ?? new Date(nowMs).toISOString(),
        questionIds: qs.map((q) => q.id),
        totalCount: qs.length,
        quantCount: qs.filter((q) => q.forQuant).length,
        sweCount: qs.filter((q) => q.forSwe).length,
      };
    });
}

export function buildUpsertDailyScheduleStmt(
  db: D1Database,
  params: {
    dailyDate: string;
    title?: string | null;
    releaseAt: string | null;
    releaseTimeLocal: string | null;
    timezone: string | null;
    isReleasedOverride: boolean;
    updatedBy: string;
    nowIso: string;
  }
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO daily_mock_schedules (
        daily_date, title, release_at, release_time_local, timezone, is_released_override, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(daily_date) DO UPDATE SET
        title = COALESCE(excluded.title, daily_mock_schedules.title),
        release_at = excluded.release_at,
        release_time_local = excluded.release_time_local,
        timezone = excluded.timezone,
        is_released_override = excluded.is_released_override,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at`
    )
    .bind(
      params.dailyDate,
      params.title ? params.title.trim() : null,
      params.releaseAt,
      params.releaseTimeLocal,
      params.timezone,
      params.isReleasedOverride ? 1 : 0,
      params.updatedBy,
      params.nowIso
    );
}



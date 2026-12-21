-- InterviewGoal Cloudflare D1 Schema

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pin_hash TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  default_role TEXT NOT NULL DEFAULT 'QuantDeveloper',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  subtopic TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL CHECK(difficulty IN ('Easy', 'Medium', 'Hard')),
  for_swe INTEGER NOT NULL DEFAULT 0,
  for_quant INTEGER NOT NULL DEFAULT 0,
  question TEXT NOT NULL,
  ideal_answer TEXT NOT NULL,
  key_points_json TEXT NOT NULL,
  source_label TEXT NOT NULL DEFAULT 'Admin Bank',
  daily_date TEXT,
  created_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_questions_roles ON questions(for_swe, for_quant);
CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(topic_id);
CREATE INDEX IF NOT EXISTS idx_questions_daily ON questions(daily_date);

CREATE TABLE IF NOT EXISTS user_question_stats (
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
);

CREATE TABLE IF NOT EXISTS mocks (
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
);

CREATE INDEX IF NOT EXISTS idx_mocks_user ON mocks(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS analyses (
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
);

CREATE INDEX IF NOT EXISTS idx_analyses_user ON analyses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_mock ON analyses(mock_id);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  gemini_model TEXT NOT NULL DEFAULT 'gemini-3.5-flash-lite',
  default_role TEXT NOT NULL DEFAULT 'QuantDeveloper',
  theme TEXT NOT NULL DEFAULT 'light'
);

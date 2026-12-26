-- Daily mock schedule table for storing per-date drops and optional exact release times (e.g. 16:00)

CREATE TABLE IF NOT EXISTS daily_mock_schedules (
  daily_date TEXT PRIMARY KEY,
  title TEXT,
  release_at TEXT,
  release_time_local TEXT,
  timezone TEXT,
  is_released_override INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT 'admin',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_daily_mock_schedules_release ON daily_mock_schedules(release_at);

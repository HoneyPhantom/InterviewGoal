-- Server-side config table (solve_time_seconds column is added idempotently via PRAGMA check in worker/db.ts)

CREATE TABLE IF NOT EXISTS system_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Admin user quotas for Neon & Hydrogen + shared Roadmap Notes

ALTER TABLE users ADD COLUMN neon_daily_limit INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN hydrogen_daily_limit INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN neon_used_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN hydrogen_used_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN quota_usage_date TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS roadmap_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  role TEXT NOT NULL,
  scope_type TEXT NOT NULL CHECK(scope_type IN ('branch', 'subtopic', 'leaf')),
  scope_id TEXT NOT NULL,
  scope_label TEXT NOT NULL,
  heading TEXT NOT NULL,
  content TEXT NOT NULL,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_roadmap_notes_scope ON roadmap_notes(role, scope_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_roadmap_notes_user ON roadmap_notes(user_id, updated_at DESC);

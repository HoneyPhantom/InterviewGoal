-- Add question_id link on roadmap_notes + per-user view cooldown table + view_count sorting index

ALTER TABLE roadmap_notes ADD COLUMN question_id TEXT;

CREATE INDEX IF NOT EXISTS idx_roadmap_notes_question ON roadmap_notes(question_id);
CREATE INDEX IF NOT EXISTS idx_roadmap_notes_views ON roadmap_notes(view_count DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS roadmap_note_views (
  note_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  last_viewed_at TEXT NOT NULL,
  PRIMARY KEY (note_id, user_id)
);

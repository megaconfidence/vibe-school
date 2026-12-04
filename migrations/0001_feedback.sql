-- Migration 0001: Public learner feedback table for Vibe School (#7)
-- Apply locally:  npx wrangler d1 migrations apply vibe-school-db --local
-- Apply remotely: npx wrangler d1 migrations apply vibe-school-db --remote

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  page TEXT,
  lesson_slug TEXT,
  surface TEXT,
  student_id TEXT,
  rating INTEGER,
  contact TEXT,
  user_agent TEXT,
  notion_synced INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_lesson_slug ON feedback (lesson_slug);
CREATE INDEX IF NOT EXISTS idx_feedback_kind ON feedback (kind);

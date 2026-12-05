-- Migration 0002: Learners analytics mirror, device-code linking, OAuth sessions, and cross-surface sync (#8, #9, #11)
-- Apply locally:  npx wrangler d1 migrations apply vibe-school-db --local
-- Apply remotely: npx wrangler d1 migrations apply vibe-school-db --remote

CREATE TABLE IF NOT EXISTS learners (
  student_id TEXT PRIMARY KEY,
  device_id TEXT,
  mistral_user_id TEXT,
  mistral_email TEXT,
  mistral_name TEXT,
  active_path TEXT NOT NULL DEFAULT 'all',
  primary_surface TEXT,
  active_surface TEXT,
  active_lesson TEXT,
  active_session_at TEXT,
  role TEXT,
  pace TEXT,
  lessons_completed INTEGER NOT NULL DEFAULT 0,
  exercises_completed INTEGER NOT NULL DEFAULT 0,
  path_completed INTEGER NOT NULL DEFAULT 0,
  completed_lessons_json TEXT NOT NULL DEFAULT '[]',
  surfaces_used_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_learners_updated_at ON learners (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_learners_mistral_user_id ON learners (mistral_user_id);
CREATE INDEX IF NOT EXISTS idx_learners_active_path ON learners (active_path);

CREATE TABLE IF NOT EXISTS link_codes (
  code TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  surface TEXT,
  expires_at TEXT NOT NULL,
  claimed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_link_codes_expires_at ON link_codes (expires_at);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token TEXT PRIMARY KEY,
  mistral_user_id TEXT NOT NULL,
  mistral_email TEXT,
  mistral_name TEXT,
  student_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_student_id ON auth_sessions (student_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions (expires_at);

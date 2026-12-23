-- SKY-140c: feedback from the web page and the Android app. No IP address and no account id by design.
-- Retention is a manual owner decision (docs/CLOUDFLARE.md, section 11); nothing deletes rows automatically.
CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('idea', 'bug', 'other')),
  message TEXT NOT NULL CHECK (length(message) BETWEEN 5 AND 2000),
  name TEXT,
  email TEXT,
  lang TEXT NOT NULL DEFAULT 'vi',
  context TEXT,
  error_log TEXT
);

CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at);

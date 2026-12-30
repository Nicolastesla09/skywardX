-- SKY-231: one voyage per account, and short-lived one-use codes for people who are not signed in.
-- Times are in milliseconds, as the client's clock arithmetic needs them.
CREATE TABLE IF NOT EXISTS voyages (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rev INTEGER NOT NULL,
  helm TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS voyage_codes (
  code_hash TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_voyage_codes_expires ON voyage_codes(expires_at);

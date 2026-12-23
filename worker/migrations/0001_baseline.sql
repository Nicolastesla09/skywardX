-- SKY-140a baseline: the 11 tables of worker/schema.sql as they were when migrations started.
-- Production already has these tables and no d1_migrations table, so every statement here MUST stay
-- "IF NOT EXISTS": applying it there only records the migration and touches no row.
-- Never edit this file again; add a new numbered migration (additive only: no DROP, DELETE, UPDATE).
-- It does not repair a table that already exists with other columns: compare first (docs/CLOUDFLARE.md).

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  display_name TEXT,
  avatar_url TEXT,
  tier TEXT NOT NULL DEFAULT 'explorer' CHECK (tier IN ('explorer', 'pro', 'educator')),
  is_owner INTEGER NOT NULL DEFAULT 0 CHECK (is_owner IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_login_at INTEGER NOT NULL
);

-- Enforce at most one Founder/owner account bound to a single Google sub.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_single_owner ON users(is_owner) WHERE is_owner = 1;
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS user_sessions (
  sid TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL DEFAULT 'web' CHECK (platform IN ('web', 'android', 'ios')),
  device_label TEXT,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);

CREATE TABLE IF NOT EXISTS auth_nonces (
  nonce TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_nonces_expires ON auth_nonces(expires_at);

CREATE TABLE IF NOT EXISTS user_entitlements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  external_customer_id TEXT,
  entitlement TEXT NOT NULL CHECK (entitlement IN ('pro', 'educator')),
  status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'revoked', 'billing_issue')),
  expires_at INTEGER,
  store TEXT,
  product_id TEXT,
  raw_event_id TEXT,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id, provider, entitlement)
);

CREATE INDEX IF NOT EXISTS idx_user_entitlements_user ON user_entitlements(user_id, status, expires_at);

CREATE TABLE IF NOT EXISTS licenses (
  license_key TEXT PRIMARY KEY,
  tier TEXT NOT NULL CHECK (tier IN ('pro', 'founder', 'educator')),
  provider TEXT NOT NULL, -- 'polar' | 'payos' | 'stripe' | 'paypal' | 'creem' | 'dodo'
  order_id TEXT UNIQUE,
  customer_email TEXT,
  max_devices INTEGER NOT NULL DEFAULT 3,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS activations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  license_key TEXT NOT NULL REFERENCES licenses(license_key) ON DELETE CASCADE,
  activation_id TEXT NOT NULL,
  device_label TEXT,
  last_ip TEXT,
  activated_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  UNIQUE(license_key, activation_id)
);

CREATE INDEX IF NOT EXISTS idx_activations_key ON activations(license_key);
CREATE INDEX IF NOT EXISTS idx_activations_act ON activations(activation_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  rl_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS founder_sessions (
  sid TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

-- The browser holds a separate HttpOnly receipt cookie. The return URL alone
-- never proves payment or confers access to the resulting license.
CREATE TABLE IF NOT EXISTS checkout_orders (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('stripe', 'paypal', 'payos')),
  provider_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('pro', 'founder', 'educator')),
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (provider, provider_id)
);

-- SKY-038: Pro is sold as a 1-month or 1-year pass (no auto-renew, no lifetime). Kept in side tables so
-- deploy can apply this file idempotently (no ALTER TABLE). A licence with no row here never expires (legacy).
CREATE TABLE IF NOT EXISTS order_terms (
  order_id TEXT PRIMARY KEY REFERENCES checkout_orders(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('pro_month', 'pro_year')),
  days INTEGER NOT NULL CHECK (days > 0)
);

CREATE TABLE IF NOT EXISTS license_expiry (
  license_key TEXT PRIMARY KEY REFERENCES licenses(license_key) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

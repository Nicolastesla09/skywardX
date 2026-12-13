-- SkywardX v3.1 Cloudflare D1 Schema (Licenses, 3-Device Activations, Rate Limits)

CREATE TABLE IF NOT EXISTS licenses (
  license_key TEXT PRIMARY KEY,
  tier TEXT NOT NULL CHECK (tier IN ('founder', 'educator')),
  provider TEXT NOT NULL, -- 'polar' | 'payos' | 'creem' | 'dodo'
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
  tier TEXT NOT NULL CHECK (tier IN ('founder', 'educator')),
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (provider, provider_id)
);

/* ==========================================================================
   SkywardX — Google OAuth 2.0 / OpenID Connect (PKCE + Native ID Token)
   Zero npm dependencies: pure WebCrypto RS256 JWKS verification & D1 users.
   ========================================================================== */

import { digest } from "./founder.js";
import { getActiveEntitlements } from "./revenuecat.js";

const ENC = new TextEncoder();
const DEC = new TextDecoder();

export const USER_SESSION_TTL = 30 * 86400; // 30 days
// Founder (owner) sessions are short and die when left idle: owner rights are worth more to an attacker.
export const OWNER_SESSION_TTL = 7 * 86400;
export const OWNER_IDLE_TTL = 86400;
export const LAST_SEEN_WRITE_INTERVAL = 300;

export function sessionTtlFor(userRow) {
  return userRow?.is_owner ? OWNER_SESSION_TTL : USER_SESSION_TTL;
}
export const NATIVE_NONCE_TTL = 300;
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const VALID_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

const jwksCache = new Map();

export function clearJwksCache() {
  jwksCache.clear();
}

function base64UrlEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str) {
  let b64 = String(str).replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqual(aStr, bStr) {
  const a = ENC.encode(String(aStr || ""));
  const b = ENC.encode(String(bStr || ""));
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a[i % (a.length || 1)] || 0) ^ (b[i % (b.length || 1)] || 0);
  }
  return diff === 0 && a.length > 0;
}

export function webConfigured(env) {
  return Boolean(
    String(env?.GOOGLE_WEB_CLIENT_ID || "").trim() &&
    String(env?.GOOGLE_WEB_CLIENT_SECRET || "").trim() &&
    env?.JWT_SECRET
  );
}

export function nativeConfigured(env) {
  return Boolean(allowedAudiences(env).length > 0 && env?.JWT_SECRET);
}

export function allowedAudiences(env) {
  return [env?.GOOGLE_WEB_CLIENT_ID, env?.GOOGLE_ANDROID_CLIENT_ID, env?.GOOGLE_IOS_CLIENT_ID]
    .map((v) => String(v || "").trim())
    .filter(Boolean);
}

export function randomToken(byteLen = 32) {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(byteLen)));
}

export async function sha256Base64Url(input) {
  const buf = await crypto.subtle.digest("SHA-256", ENC.encode(String(input || "")));
  return base64UrlEncode(new Uint8Array(buf));
}

export function buildGoogleAuthUrl({ clientId, redirectUri, state, nonce, codeChallenge }) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeAuthCode({
  code,
  codeVerifier,
  redirectUri,
  clientId,
  clientSecret,
  tokenUrl = GOOGLE_TOKEN_URL,
}) {
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: String(code || ""),
      code_verifier: String(codeVerifier || ""),
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
    redirect: "manual",
    signal: AbortSignal.timeout(12000),
  });
  if (res.status >= 300 && res.status < 400) {
    throw new Error("token_exchange_redirect");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.id_token) {
    throw new Error("token_exchange_failed:" + String(data?.error || res.status));
  }
  return data;
}

async function fetchJwks(jwksUrl, forceRefresh = false) {
  const nowMs = Date.now();
  const cached = jwksCache.get(jwksUrl);
  if (!forceRefresh && cached && cached.expiresAt > nowMs) {
    return cached.keys;
  }
  const res = await fetch(jwksUrl, {
    method: "GET",
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
  });
  if (res.status >= 300 && res.status < 400) throw new Error("jwks_redirect");
  if (!res.ok) throw new Error("jwks_fetch_failed");
  const data = await res.json().catch(() => null);
  if (!Array.isArray(data?.keys)) throw new Error("jwks_invalid");
  const cc = res.headers.get("Cache-Control") || "";
  const m = cc.match(/max-age=(\d+)/i);
  const ttlSec = m ? Math.min(3600, Math.max(60, Number(m[1]))) : 300;
  jwksCache.set(jwksUrl, { keys: data.keys, expiresAt: nowMs + ttlSec * 1000 });
  return data.keys;
}

async function findJwk(jwksUrl, kid) {
  let keys = await fetchJwks(jwksUrl, false);
  let match = keys.find((k) => k && k.kid === kid && k.kty === "RSA");
  if (!match) {
    keys = await fetchJwks(jwksUrl, true);
    match = keys.find((k) => k && k.kid === kid && k.kty === "RSA");
  }
  return match || null;
}

export async function verifyGoogleIdToken(idToken, {
  audiences,
  expectedNonce = null,
  now = Math.floor(Date.now() / 1000),
  jwksUrl = GOOGLE_JWKS_URL,
} = {}) {
  if (typeof idToken !== "string" || idToken.length > 8192) {
    throw new Error("invalid_id_token");
  }
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("invalid_id_token");
  const [headB64, bodyB64, sigB64] = parts;

  let header, claims;
  try {
    header = JSON.parse(DEC.decode(base64UrlDecode(headB64)));
    claims = JSON.parse(DEC.decode(base64UrlDecode(bodyB64)));
  } catch {
    throw new Error("invalid_id_token");
  }

  if (header?.alg !== "RS256" || typeof header?.kid !== "string" || !header.kid) {
    throw new Error("invalid_token_alg");
  }
  if (!VALID_ISSUERS.has(claims?.iss)) {
    throw new Error("invalid_issuer");
  }
  const audList = Array.isArray(audiences) ? audiences.filter(Boolean) : [];
  if (!audList.length || typeof claims?.aud !== "string" || !audList.includes(claims.aud)) {
    throw new Error("invalid_audience");
  }
  if (!Number.isFinite(claims?.exp) || claims.exp <= now - 60) {
    throw new Error("token_expired");
  }
  if (claims?.nbf != null && (!Number.isFinite(claims.nbf) || claims.nbf > now + 60)) {
    throw new Error("token_not_active");
  }
  if (typeof claims?.sub !== "string" || !claims.sub || claims.sub.length > 255) {
    throw new Error("invalid_subject");
  }
  if (typeof claims?.email !== "string" || !claims.email.includes("@") || claims.email.length > 254) {
    throw new Error("invalid_email");
  }
  if (claims.email_verified !== true) {
    throw new Error("email_not_verified");
  }
  if (expectedNonce != null && claims.nonce !== expectedNonce) {
    throw new Error("invalid_nonce");
  }

  const jwk = await findJwk(jwksUrl, header.kid);
  if (!jwk) throw new Error("unknown_jwk");

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const sigBytes = base64UrlDecode(sigB64);
  const signedData = ENC.encode(`${headB64}.${bodyB64}`);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cryptoKey, sigBytes, signedData);
  if (!ok) throw new Error("invalid_signature");

  const email = claims.email.trim().toLowerCase();
  const name = typeof claims.name === "string" ? claims.name.trim().slice(0, 120) : "";
  const picture = typeof claims.picture === "string" && claims.picture.startsWith("https://")
    ? claims.picture.slice(0, 512)
    : "";

  return { sub: claims.sub, email, emailVerified: true, name, picture };
}

export async function upsertGoogleUser(env, profile, now) {
  const db = env.DB;
  const founderEmailHash = String(env.FOUNDER_EMAIL_SHA256 || "").trim().toLowerCase();
  const founderSubPin = String(env.FOUNDER_GOOGLE_SUB || "").trim();
  const emailHash = await digest(profile.email);
  const emailMatchesFounder = /^[a-f0-9]{64}$/.test(founderEmailHash) && timingSafeEqual(emailHash, founderEmailHash);
  const subMatchesPin = !founderSubPin || timingSafeEqual(profile.sub, founderSubPin);

  const existing = await db.prepare("SELECT * FROM users WHERE google_sub = ?").bind(profile.sub).first();
  const boundOwner = await db.prepare("SELECT id, google_sub FROM users WHERE is_owner = 1").bind().first();

  const canBeOwner = emailMatchesFounder && subMatchesPin && (!boundOwner || boundOwner.google_sub === profile.sub);
  const isOwner = canBeOwner ? 1 : 0;

  if (existing) {
    await db.prepare(
      `UPDATE users
       SET email = ?, email_verified = ?, display_name = ?, avatar_url = ?, is_owner = ?, updated_at = ?, last_login_at = ?
       WHERE id = ?`
    ).bind(
      profile.email,
      profile.emailVerified ? 1 : 0,
      profile.name,
      profile.picture,
      isOwner,
      now,
      now,
      existing.id
    ).run();
    return {
      ...existing,
      email: profile.email,
      email_verified: profile.emailVerified ? 1 : 0,
      display_name: profile.name,
      avatar_url: profile.picture,
      is_owner: isOwner,
      updated_at: now,
      last_login_at: now,
    };
  }

  const id = "usr_" + crypto.randomUUID();
  await db.prepare(
    `INSERT INTO users
      (id, google_sub, email, email_verified, display_name, avatar_url, tier, is_owner, created_at, updated_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, 'explorer', ?, ?, ?, ?)`
  ).bind(
    id,
    profile.sub,
    profile.email,
    profile.emailVerified ? 1 : 0,
    profile.name,
    profile.picture,
    isOwner,
    now,
    now,
    now
  ).run();

  return {
    id,
    google_sub: profile.sub,
    email: profile.email,
    email_verified: profile.emailVerified ? 1 : 0,
    display_name: profile.name,
    avatar_url: profile.picture,
    tier: "explorer",
    is_owner: isOwner,
    created_at: now,
    updated_at: now,
    last_login_at: now,
  };
}

export async function createUserSession(env, user, platform, deviceLabel, now) {
  const sid = crypto.randomUUID();
  const plt = ["web", "android", "ios"].includes(platform) ? platform : "web";
  const label = String(deviceLabel || plt).slice(0, 48);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM user_sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL").bind(now),
    env.DB.prepare(
      `INSERT INTO user_sessions (sid, user_id, platform, device_label, created_at, last_seen_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(sid, user.id, plt, label, now, now, now + sessionTtlFor(user)),
  ]);
  return { typ: "user", sid, uid: user.id, plt };
}

export function formatUserSession(userRow, platform = "web", entitlements = []) {
  const owner = Boolean(userRow?.is_owner);
  const ents = Array.isArray(entitlements) ? entitlements : [];
  const activeEdu = ents.find((e) => e?.entitlement === "educator" && e?.status === "active");
  const activePro = ents.find((e) => e?.entitlement === "pro" && e?.status === "active");

  let tier = "explorer";
  let entitlementSource = "free";
  if (owner) {
    tier = "founder";
    entitlementSource = "founder_owner";
  } else if (userRow?.tier === "educator") {
    tier = "educator";
    entitlementSource = "account";
  } else if (activeEdu) {
    tier = "educator";
    entitlementSource = activeEdu.provider || "revenuecat";
  } else if (userRow?.tier === "pro") {
    tier = "pro";
    entitlementSource = "account";
  } else if (activePro) {
    tier = "pro";
    entitlementSource = activePro.provider || "revenuecat";
  }

  const active = owner || tier !== "explorer";
  return {
    active,
    authenticated: true,
    owner,
    tier,
    entitlementSource,
    platform,
    user: {
      id: userRow.user_id || userRow.id,
      email: userRow.email,
      name: userRow.display_name || "",
      picture: userRow.avatar_url || "",
    },
  };
}

export async function loadUserSession(env, claims, now) {
  if (claims?.typ !== "user" || typeof claims.sid !== "string" || typeof claims.uid !== "string") {
    return null;
  }
  const row = await env.DB.prepare(
    `SELECT s.sid, s.user_id, s.platform, s.created_at, s.last_seen_at, s.expires_at,
            u.google_sub, u.email, u.display_name, u.avatar_url, u.tier, u.is_owner
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.sid = ? AND s.user_id = ? AND s.revoked_at IS NULL AND s.expires_at > ?`
  ).bind(claims.sid, claims.uid, now).first();
  if (!row) return null;

  if (row.is_owner && env.FOUNDER_GOOGLE_SUB && !timingSafeEqual(row.google_sub, env.FOUNDER_GOOGLE_SUB)) {
    return null;
  }

  const idle = now - Number(row.last_seen_at || 0);
  // Owner sessions also die by age, which caps sessions issued before OWNER_SESSION_TTL existed.
  const age = now - Number(row.created_at || 0);
  if (row.is_owner && (idle > OWNER_IDLE_TTL || age > OWNER_SESSION_TTL)) {
    await env.DB.prepare("UPDATE user_sessions SET revoked_at = ? WHERE sid = ? AND revoked_at IS NULL").bind(now, row.sid).run();
    return null;
  }
  if (idle >= LAST_SEEN_WRITE_INTERVAL) {
    await env.DB.prepare("UPDATE user_sessions SET last_seen_at = ? WHERE sid = ?").bind(now, row.sid).run();
  }
  const entitlements = await getActiveEntitlements(env.DB, row.user_id, now);
  return formatUserSession(row, row.platform, entitlements);
}

export async function revokeUserSession(env, claims, now) {
  if (claims?.typ !== "user" || typeof claims.sid !== "string") return false;
  await env.DB.prepare("UPDATE user_sessions SET revoked_at = ? WHERE sid = ? AND revoked_at IS NULL")
    .bind(now, claims.sid)
    .run();
  return true;
}

export async function deleteUserAccount(env, userId) {
  const user = await env.DB.prepare("SELECT id, is_owner FROM users WHERE id = ?").bind(userId).first();
  if (!user) return { ok: false, status: 404, error: "not_found" };
  if (user.is_owner) return { ok: false, status: 403, error: "owner_protected" };
  // The Worker may be deployed before migration 0003: deleting an account must still work then.
  const voyages = await env.DB.prepare("SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?").bind("voyages").first();
  await env.DB.batch([
    ...(voyages ? [env.DB.prepare("DELETE FROM voyages WHERE user_id = ?").bind(userId)] : []),
    env.DB.prepare("DELETE FROM user_entitlements WHERE user_id = ?").bind(userId),
    env.DB.prepare("DELETE FROM user_sessions WHERE user_id = ?").bind(userId),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId),
  ]);
  return { ok: true, status: 200 };
}

/* Native sign-in nonce: issued by the server, single use, 5 minutes. A nonce the
   client generates itself proves nothing, since a stolen ID token carries it. */
export async function issueNativeNonce(env, now) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const nonce = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM auth_nonces WHERE expires_at <= ?").bind(now),
    env.DB.prepare("INSERT INTO auth_nonces (nonce, expires_at) VALUES (?, ?)").bind(nonce, now + NATIVE_NONCE_TTL),
  ]);
  return nonce;
}

export async function consumeNativeNonce(env, nonce, now) {
  if (typeof nonce !== "string" || nonce.length < 16 || nonce.length > 128) return false;
  const row = await env.DB.prepare("DELETE FROM auth_nonces WHERE nonce = ? AND expires_at > ? RETURNING nonce")
    .bind(nonce, now).first();
  return Boolean(row);
}

export async function listUserSessions(env, claims, now) {
  if (claims?.typ !== "user" || typeof claims.uid !== "string") return [];
  const { results = [] } = await env.DB.prepare(
    `SELECT sid, platform, device_label, created_at, last_seen_at FROM user_sessions
     WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
     ORDER BY last_seen_at DESC`
  ).bind(claims.uid, now).all();
  return results.map(r => ({
    id: String(r.sid).slice(0, 8),
    platform: r.platform,
    deviceLabel: r.device_label || r.platform,
    createdAt: Number(r.created_at),
    lastSeenAt: Number(r.last_seen_at),
    current: r.sid === claims.sid,
  }));
}

export async function revokeOtherUserSessions(env, claims, now) {
  const res = await env.DB.prepare(
    "UPDATE user_sessions SET revoked_at = ? WHERE user_id = ? AND sid <> ? AND revoked_at IS NULL"
  ).bind(now, claims.uid, claims.sid).run();
  return Number(res?.meta?.changes ?? res?.changes ?? 0);
}

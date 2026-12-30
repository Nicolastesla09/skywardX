/* ==========================================================================
   SkywardX v3.2 — Cloudflare Worker Gatekeeper (Google OAuth PKCE/Native,
   3-Device D1 Licenses, Webhooks, R2 SigV4)
   Zero npm dependencies: runs natively on Cloudflare Workers & testable in Node WebCrypto.
   ========================================================================== */

import * as founder from "./founder.js";
import * as billing from "./billing.js";
import * as googleAuth from "./google-auth.js";
import * as revenuecat from "./revenuecat.js";
import * as feedback from "./feedback.js";
import * as voyage from "./voyage.js";

const ENC = new TextEncoder();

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

async function hmacSha256Raw(secret, data) {
  const keyBytes = typeof secret === "string" ? ENC.encode(secret) : secret;
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const payload = typeof data === "string" ? ENC.encode(data) : data;
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, payload));
}

async function hmacSha256Hex(secret, data) {
  const raw = await hmacSha256Raw(secret, data);
  return Array.from(raw, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(data) {
  const buf = await crypto.subtle.digest("SHA-256", typeof data === "string" ? ENC.encode(data) : data);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signJwt(payload, secret, ttlSec = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const full = { ...payload, iat: now, exp: now + ttlSec };
  const head = base64UrlEncode(ENC.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = base64UrlEncode(ENC.encode(JSON.stringify(full)));
  const sig = base64UrlEncode(await hmacSha256Raw(secret, `${head}.${body}`));
  return `${head}.${body}.${sig}`;
}

export async function verifyJwt(token, secret) {
  if (!token || !secret) return null;
  const parts = String(token).split(".");
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts;
  const expected = base64UrlEncode(await hmacSha256Raw(secret, `${head}.${body}`));
  if (!timingSafeEqual(sig, expected)) return null;
  try {
    const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(body)));
    if (!Number.isFinite(claims?.exp) || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch (_) {
    return null;
  }
}

export function parseCookies(req) {
  const raw = req.headers.get("Cookie") || "";
  const map = Object.create(null);
  raw.split(";").forEach((pair) => {
    const idx = pair.indexOf("=");
    if (idx > 0) map[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  });
  return map;
}

function extractBearerToken(req) {
  const auth = req.headers.get("Authorization") || "";
  const match = auth.match(/^Bearer\s+([^\s]+)$/i);
  return match ? match[1] : "";
}

function generateLicenseKey() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const rnd = new Uint8Array(12);
  crypto.getRandomValues(rnd);
  const seg = (start) => Array.from(rnd.slice(start, start + 4), (v) => chars[v % chars.length]).join("");
  return `SKYW-${seg(0)}-${seg(4)}-${seg(8)}`;
}

// AWS Signature Version 4 Presigned GET URL for Private Cloudflare R2 Objects (5-min expiry default)
export async function createPresignedR2Url({ endpoint, bucket, key, accessKeyId, secretAccessKey, expiresIn = 300, nowDate = new Date() }) {
  const cleanEndpoint = String(endpoint || "").replace(/\/+$/, "");
  const u = new URL(cleanEndpoint);
  const host = u.host;
  const cleanKey = String(key || "").replace(/^\/+/, "");
  const amzDate = nowDate.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const canonicalUri = `/${encodeURIComponent(bucket)}/${cleanKey.split("/").map(encodeURIComponent).join("/")}`;

  const qp = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${accessKeyId}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresIn)],
    ["X-Amz-SignedHeaders", "host"],
  ].sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalQuery = qp.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  const canonicalReq = `GET\n${canonicalUri}\n${canonicalQuery}\nhost:${host}\n\nhost\nUNSIGNED-PAYLOAD`;
  const reqHash = await sha256Hex(canonicalReq);
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${reqHash}`;

  const kDate = await hmacSha256Raw(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256Raw(kDate, region);
  const kService = await hmacSha256Raw(kRegion, service);
  const kSigning = await hmacSha256Raw(kService, "aws4_request");
  const signature = await hmacSha256Hex(kSigning, stringToSign);

  return `${cleanEndpoint}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

async function verifyPolarWebhook(req, bodyText, secret) {
  const sigHeader = req.headers.get("webhook-signature") || req.headers.get("x-polar-signature") || "";
  if (!sigHeader || !secret) return false;
  const webhookId = req.headers.get("webhook-id") || "";
  const webhookTs = req.headers.get("webhook-timestamp") || "";
  if (webhookId && webhookTs) {
    const signedContent = `${webhookId}.${webhookTs}.${bodyText}`;
    const rawKey = secret.startsWith("whsec_") ? base64UrlDecode(secret.slice(6)) : secret;
    const expectedB64 = btoa(String.fromCharCode(...(await hmacSha256Raw(rawKey, signedContent))));
    const sigs = sigHeader.split(/\s+/).map((s) => s.replace(/^v1,/, ""));
    return sigs.some((s) => timingSafeEqual(s, expectedB64));
  }
  const hex = await hmacSha256Hex(secret, bodyText);
  return timingSafeEqual(sigHeader.replace(/^sha256=/, ""), hex);
}

async function verifyPayOSWebhook(bodyObj, secret) {
  if (!bodyObj || !bodyObj.signature || !secret) return false;
  const data = bodyObj.data || {};
  const keys = Object.keys(data).sort();
  const queryStr = keys.map((k) => `${k}=${data[k] == null ? "" : data[k]}`).join("&");
  const expected = await hmacSha256Hex(secret, queryStr);
  return timingSafeEqual(String(bodyObj.signature).toLowerCase(), expected);
}

async function checkRateLimit(db, key, limit = 15, windowSec = 60) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - now % windowSec;
  const row = await db.prepare(`INSERT INTO rate_limits (rl_key, count, window_start) VALUES (?, 1, ?)
    ON CONFLICT(rl_key) DO UPDATE SET
      count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END,
      window_start = excluded.window_start RETURNING count`).bind(key, windowStart).first();
  return row.count <= limit;
}

// Pro-only files served from R2 via short-lived signed URLs (SKY-021). Never ship these in the public bundle.
const ALLOWED_ASSETS = new Set([
  // 4K all-sky survey maps for the spectrum lab
  "hi21_4k.ktx2",
  "cmb_planck_4k.ktx2",
  "xray_erosita_4k.ktx2",
  "gamma_fermi_4k.ktx2",
  // deep star tier, mag 8.0-10.5
  "sky-c.bin",
  // 4K planet albedo maps (free build ships 2K)
  "earth_day_4k.webp",
  "earth_night_4k.webp",
  "jupiter_4k.webp",
  "saturn_4k.webp",
  "mars_4k.webp",
  "moon_4k.webp",
  "mercury_4k.webp",
  "neptune_4k.webp",
]);

const NATIVE_API_PATHS = new Set([
  "/api/session",
  "/api/auth/google/native",
  "/api/auth/google/nonce",
  "/api/auth/sessions",
  "/api/auth/sessions/revoke-others",
  "/api/auth/logout",
  "/api/auth/account/delete",
  "/api/entitlements/revenuecat/sync",
  "/api/activate",
  "/api/deactivate",
  "/api/asset-url",
  "/api/feedback",
  "/api/voyage",
  "/api/voyage/code",
  "/api/voyage/claim",
]);

function resolveAllowedOrigin(req, env, path) {
  const webOrigin = env.ALLOWED_ORIGIN || "https://skywardx.pages.dev";
  const reqOrigin = req.headers.get("Origin");
  if (!reqOrigin) return webOrigin;
  if (reqOrigin === webOrigin) return webOrigin;
  const nativeOrigins = String(env.ALLOWED_NATIVE_ORIGINS || "https://localhost,capacitor://localhost")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (nativeOrigins.includes(reqOrigin) && NATIVE_API_PATHS.has(path)) return reqOrigin;
  return null;
}

// SKY-140b: the site's _headers file covers static files only, so API answers set their own.
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};

function corsHeaders(allowedOrigin) {
  return {
    ...SECURITY_HEADERS,
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
}

function jsonResp(allowedOrigin, data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(allowedOrigin), ...extraHeaders },
  });
}

function redirectResp(location, cookiesList = []) {
  const headers = new Headers({ ...SECURITY_HEADERS, Location: location, "Cache-Control": "no-store" });
  for (const c of cookiesList) {
    if (c) headers.append("Set-Cookie", c);
  }
  return new Response(null, { status: 302, headers });
}

const month = 30 * 86400;
const cookie = (token, age = month, name = "skyw_session") =>
  `${name}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;

async function issueLicense(db, provider, orderId, tier, now, email = "", key = generateLicenseKey()) {
  const ref = provider + ":" + orderId;
  await db.prepare(`INSERT INTO licenses (license_key, tier, provider, order_id, customer_email, created_at)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(order_id) DO NOTHING`).bind(key, tier, provider, ref, email, now).run();
  const lic = await db.prepare("SELECT * FROM licenses WHERE order_id = ?").bind(ref).first();
  // A pass (SKY-038) ends `days` after the licence is first issued; a retry never moves the date.
  const terms = await db.prepare("SELECT days FROM order_terms WHERE order_id = ?").bind(orderId).first();
  if (lic && terms) {
    await db.prepare("INSERT INTO license_expiry (license_key, expires_at) VALUES (?, ?) ON CONFLICT(license_key) DO NOTHING")
      .bind(lic.license_key, now + terms.days * 86400).run();
  }
  return lic;
}

// Unix seconds when the licence stops granting access, or null for a licence that never expires (legacy).
async function licenseExpiry(db, key) {
  const row = await db.prepare("SELECT expires_at FROM license_expiry WHERE license_key = ?").bind(key).first();
  return row ? row.expires_at : null;
}

async function activate(env, lic, body, ip, now, reply, purchased = false) {
  if (!lic || lic.revoked) return reply({ error: "invalid_key" }, 403);
  if (!env.JWT_SECRET) return reply({ error: "unavailable" }, 503);
  const key = lic.license_key;
  const expiresAt = await licenseExpiry(env.DB, key);
  if (expiresAt !== null && expiresAt <= now) return reply({ error: "expired", expiresAt }, 403);
  const device = body?.activation_id;
  if (typeof device !== "string" || device.length < 8 || device.length > 128) return reply({ error: "bad_request" }, 400);
  const label = String(body.label || "Web").slice(0, 48);
  const row = await env.DB.prepare(`INSERT INTO activations
      (license_key, activation_id, device_label, last_ip, activated_at, last_seen_at)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE EXISTS (SELECT 1 FROM activations WHERE license_key = ? AND activation_id = ?)
       OR (SELECT COUNT(*) FROM activations WHERE license_key = ?) < ?
    ON CONFLICT(license_key, activation_id) DO UPDATE SET last_seen_at = excluded.last_seen_at, last_ip = excluded.last_ip
    RETURNING id`).bind(key, device, label, ip, now, now, key, device, key, lic.max_devices).first();
  if (!row) return reply({ error: "device_limit_reached" }, 409);
  const token = await signJwt({ sub: key, act: device, slot: row.id }, env.JWT_SECRET, month);
  return reply({
    active: true,
    authenticated: false,
    owner: false,
    tier: lic.tier,
    entitlementSource: "license_key",
    maskedKey: key.slice(0, 9) + "****",
    devicesUsed: await countDevices(env.DB, key),
    maxDevices: lic.max_devices,
    expiresAt,
    ...(purchased ? { licenseKey: key } : {}),
  }, 200, { "Set-Cookie": cookie(token) });
}

async function countDevices(db, key) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM activations WHERE license_key = ?").bind(key).first()).n;
}

async function currentSession(env, claims, now) {
  const userSess = await googleAuth.loadUserSession(env, claims, now);
  if (userSess) return userSess;
  if (await founder.validSession(env, claims, now)) {
    return { active: true, authenticated: true, owner: true, tier: "founder", entitlementSource: "founder_legacy", user: null };
  }
  if (!claims?.sub || !claims.act || claims.typ) return null;
  const lic = await env.DB.prepare(`SELECT l.tier, l.max_devices FROM activations a
    JOIN licenses l ON l.license_key = a.license_key
    WHERE l.revoked = 0 AND a.license_key = ? AND a.activation_id = ? AND a.id = ?`)
    .bind(claims.sub, claims.act, claims.slot ?? -1).first();
  if (!lic) return null;
  const expiresAt = await licenseExpiry(env.DB, claims.sub);
  if (expiresAt !== null && expiresAt <= now) return null;
  return {
    active: true,
    authenticated: false,
    owner: false,
    tier: lic.tier,
    entitlementSource: "license_key",
    maskedKey: claims.sub.slice(0, 9) + "****",
    devicesUsed: await countDevices(env.DB, claims.sub),
    maxDevices: lic.max_devices,
    expiresAt,
  };
}

async function verifyStripe(req, raw, secret, now) {
  if (!secret) return false;
  const fields = (req.headers.get("Stripe-Signature") || "").split(",").map(x => x.trim());
  const time = fields.find(x => x.startsWith("t="))?.slice(2);
  if (!/^\d+$/.test(time || "") || Math.abs(now - Number(time)) > 300) return false;
  const expected = await hmacSha256Hex(secret, time + "." + raw);
  return fields.some(x => x.startsWith("v1=") && timingSafeEqual(x.slice(3), expected));
}

async function webhook(req, env, provider, reply, now) {
  if (provider === "revenuecat") {
    const auth = revenuecat.verifyWebhookAuth(req, env);
    if (!auth.configured) return reply({ error: "unavailable" }, 503);
    if (!auth.ok) return reply({ error: "invalid_signature" }, 401);
    const payload = await req.json().catch(() => null);
    if (!payload) return reply({ error: "bad_request" }, 400);
    const parsed = revenuecat.parseWebhookEvent(payload, now);
    if (parsed.ignored) return reply({ ignored: true });
    const res = await revenuecat.upsertRevenueCatEntitlement(env.DB, parsed.userIds, parsed, now);
    return reply({ matched: res.matched, status: parsed.status });
  }
  if (provider !== "polar" && !billing.methods(env).includes(provider)) return reply({ error: "unavailable" }, 503);
  const raw = await req.text();
  let event;
  try { event = JSON.parse(raw); } catch { return reply({ error: "bad_request" }, 400); }
  const invalid = () => reply({ error: "invalid_signature" }, 401);
  const ignored = () => reply({ ignored: true });
  const lookup = id => env.DB.prepare("SELECT * FROM checkout_orders WHERE provider = ? AND provider_id = ?")
    .bind(provider, String(id)).first();
  let order;
  if (provider === "stripe") {
    if (!await verifyStripe(req, raw, env.STRIPE_WEBHOOK_SECRET, now)) return invalid();
    if (!["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event?.type)) return ignored();
    const session = event.data?.object;
    order = await lookup(session?.id);
    if (!order || !billing.stripePaid(order, session)) return ignored();
  } else if (provider === "payos") {
    if (!await verifyPayOSWebhook(event, env.PAYOS_CHECKSUM_KEY)) return invalid();
    const data = event.data;
    order = await lookup(data?.orderCode);
    if (!order || event.code !== "00" || data.code !== "00" || data.amount !== order.amount || data.currency !== order.currency) return ignored();
  } else if (provider === "polar") {
    if (!await verifyPolarWebhook(req, raw, env.POLAR_WEBHOOK_SECRET)) return invalid();
    const data = event?.data;
    if (event?.type !== "order.paid" || !data?.id || !data.product_id) return ignored();
    const tier = data.product_id === env.POLAR_FOUNDER_PRODUCT_ID ? "founder"
      : data.product_id === env.POLAR_EDUCATOR_PRODUCT_ID ? "educator" : null;
    if (!tier) return ignored();
    const key = String(data.license_key || "").toUpperCase();
    await issueLicense(env.DB, provider, data.id, tier, now, data.customer?.email || "", key || undefined);
    return reply({});
  } else {
    return reply({ error: "not_found" }, 404);
  }
  await issueLicense(env.DB, provider, order.id, order.tier, now);
  return reply({});
}

export default {
  async fetch(req, env) {
    const urlObj = new URL(req.url);
    const path = urlObj.pathname;
    const webOrigin = env.ALLOWED_ORIGIN || "https://skywardx.pages.dev";
    const allowedOrigin = resolveAllowedOrigin(req, env, path);
    const reply = (data, status = 200, headers) =>
      jsonResp(allowedOrigin || webOrigin, { ok: status < 400, ...data }, status, headers);

    const db = env.DB;
    const now = Math.floor(Date.now() / 1000);
    const ip = req.headers.get("CF-Connecting-IP") || "0.0.0.0";
    const post = req.method === "POST";
    const get = req.method === "GET";
    const limited = () => reply({ error: "rate_limited" }, 429);
    const unavailable = () => reply({ error: "unavailable" }, 503);

    if (post && path.startsWith("/api/webhooks/")) {
      return webhook(req, env, path.slice("/api/webhooks/".length), reply, now);
    }
    if (!allowedOrigin) return reply({ error: "forbidden_origin" }, 403);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
    if (post && req.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
      return reply({ error: "bad_request" }, 415);
    }

    // Before the session lookup: feedback needs no account. The rate-limit key holds a hash, not the IP.
    if (post && path === "/api/feedback") {
      return feedback.submit(req, env, now, reply,
        async (limit, windowSec) => checkRateLimit(db, "fb:" + await sha256Hex((env.JWT_SECRET || "") + ip), limit, windowSec));
    }

    const allow = (key, limit, windowSec) => checkRateLimit(db, key, limit, windowSec);
    // A code needs no account either.
    if (post && (path === "/api/voyage/code" || path === "/api/voyage/claim")) {
      const handle = path === "/api/voyage/code" ? voyage.makeCode : voyage.claim;
      return handle(req, env, await sha256Hex((env.JWT_SECRET || "") + ip), reply, allow, hmacSha256Hex);
    }

    const cookies = parseCookies(req);
    const bearer = extractBearerToken(req);
    const claims = await verifyJwt(bearer || cookies.skyw_session, env.JWT_SECRET);

    if (get && path === "/api/session") {
      const info = await currentSession(env, claims, now);
      const googleAuthReady = googleAuth.webConfigured(env);
      const nativeGoogleReady = googleAuth.nativeConfigured(env);
      const legacyLoginEnabled = founder.configured(env) && !googleAuthReady && env.ALLOW_LEGACY_PASSWORD_LOGIN !== "false";
      return reply(
        {
          ...(info || { active: false, authenticated: false, owner: false, tier: "explorer", user: null }),
          methods: billing.methods(env),
          googleAuthReady,
          nativeGoogleReady,
          loginReady: googleAuthReady || legacyLoginEnabled,
        },
        200,
        !info && !bearer && cookies.skyw_session ? { "Set-Cookie": cookie("", 0) } : {}
      );
    }

    if (get && path === "/api/auth/google/start") {
      if (!googleAuth.webConfigured(env)) return unavailable();
      if (!await checkRateLimit(db, "gstart:" + ip, 20, 60)) return limited();
      const state = googleAuth.randomToken(24);
      const nonce = googleAuth.randomToken(24);
      const codeVerifier = googleAuth.randomToken(48);
      const codeChallenge = await googleAuth.sha256Base64Url(codeVerifier);
      const oauthJwt = await signJwt({ state, nonce, cv: codeVerifier }, env.JWT_SECRET, 600);
      const redirectUri = env.GOOGLE_REDIRECT_URI || `${webOrigin}/api/auth/google/callback`;
      const target = googleAuth.buildGoogleAuthUrl({
        clientId: env.GOOGLE_WEB_CLIENT_ID,
        redirectUri,
        state,
        nonce,
        codeChallenge,
      });
      return redirectResp(target, [cookie(oauthJwt, 600, "skyw_oauth_state")]);
    }

    if (get && path === "/api/auth/google/callback") {
      const clearState = cookie("", 0, "skyw_oauth_state");
      if (!googleAuth.webConfigured(env)) return unavailable();
      if (!await checkRateLimit(db, "gcb:" + ip, 20, 60)) return limited();
      const errParam = urlObj.searchParams.get("error");
      if (errParam) {
        const tag = errParam === "access_denied" ? "cancelled" : "error";
        return redirectResp(`${webOrigin}/?auth=${tag}`, [clearState]);
      }
      const code = urlObj.searchParams.get("code");
      const state = urlObj.searchParams.get("state");
      const stateClaims = await verifyJwt(cookies.skyw_oauth_state, env.JWT_SECRET);
      if (!code || !state || !stateClaims || !timingSafeEqual(state, stateClaims.state) ||
          typeof stateClaims.cv !== "string" || typeof stateClaims.nonce !== "string") {
        console.error(JSON.stringify({
          event: "google_callback_invalid_state",
          hasCode: Boolean(code),
          hasState: Boolean(state),
          hasCookie: Boolean(cookies.skyw_oauth_state),
          stateValid: Boolean(stateClaims),
        }));
        return redirectResp(`${webOrigin}/?auth=error&reason=invalid_state`, [clearState]);
      }
      try {
        const redirectUri = env.GOOGLE_REDIRECT_URI || `${webOrigin}/api/auth/google/callback`;
        const tokens = await googleAuth.exchangeAuthCode({
          code,
          codeVerifier: stateClaims.cv,
          redirectUri,
          clientId: env.GOOGLE_WEB_CLIENT_ID,
          clientSecret: env.GOOGLE_WEB_CLIENT_SECRET,
          tokenUrl: env.GOOGLE_TOKEN_URL,
        });
        const profile = await googleAuth.verifyGoogleIdToken(tokens.id_token, {
          audiences: [env.GOOGLE_WEB_CLIENT_ID],
          expectedNonce: stateClaims.nonce,
          now,
          jwksUrl: env.GOOGLE_JWKS_URL,
        });
        const user = await googleAuth.upsertGoogleUser(env, profile, now);
        const sessClaims = await googleAuth.createUserSession(env, user, "web", "Web", now);
        const ttl = googleAuth.sessionTtlFor(user);
        const sessionJwt = await signJwt(sessClaims, env.JWT_SECRET, ttl);
        return redirectResp(`${webOrigin}/?auth=ok`, [
          cookie(sessionJwt, ttl, "skyw_session"),
          clearState,
        ]);
      } catch (err) {
        console.error(JSON.stringify({
          event: "google_callback_failed",
          error: String(err?.message || "unknown").slice(0, 120),
        }));
        return redirectResp(`${webOrigin}/?auth=error&reason=google_verify_failed`, [clearState]);
      }
    }

    if (post && path === "/api/auth/google/nonce") {
      if (!googleAuth.nativeConfigured(env)) return unavailable();
      if (!await checkRateLimit(db, "gnonce:" + ip, 20, 60)) return limited();
      const nonce = await googleAuth.issueNativeNonce(env, now);
      return reply({ nonce, expiresIn: googleAuth.NATIVE_NONCE_TTL });
    }

    if (post && path === "/api/auth/google/native") {
      if (Number(req.headers.get("Content-Length")) > 16384) return reply({ error: "bad_request" }, 413);
      if (!googleAuth.nativeConfigured(env)) return unavailable();
      if (!await checkRateLimit(db, "gnat:" + ip, 15, 60)) return limited();
      const body = await req.json().catch(() => null);
      if (!body || typeof body.id_token !== "string") return reply({ error: "bad_request" }, 400);
      if (typeof body.nonce !== "string" || !body.nonce) return reply({ error: "nonce_required" }, 400);
      if (!await googleAuth.consumeNativeNonce(env, body.nonce, now)) return reply({ error: "nonce_invalid" }, 401);
      try {
        const profile = await googleAuth.verifyGoogleIdToken(body.id_token, {
          audiences: googleAuth.allowedAudiences(env),
          expectedNonce: body.nonce,
          now,
          jwksUrl: env.GOOGLE_JWKS_URL,
        });
        const user = await googleAuth.upsertGoogleUser(env, profile, now);
        const platform = body.platform === "ios" ? "ios" : "android";
        const sessClaims = await googleAuth.createUserSession(env, user, platform, body.label || platform, now);
        const sessionToken = await signJwt(sessClaims, env.JWT_SECRET, googleAuth.sessionTtlFor(user));
        const ents = await revenuecat.getActiveEntitlements(env.DB, user.id, now);
        return reply({
          ...googleAuth.formatUserSession(user, platform, ents),
          sessionToken,
        });
      } catch (err) {
        console.error(JSON.stringify({
          event: "google_native_failed",
          error: String(err?.message || "unknown").slice(0, 120),
        }));
        return reply({ error: "invalid_google_token" }, 401);
      }
    }

    if (get && path === "/api/auth/sessions") {
      const sess = await googleAuth.loadUserSession(env, claims, now);
      if (!sess) return reply({ error: "unauthorized" }, 401);
      return reply({ sessions: await googleAuth.listUserSessions(env, claims, now) });
    }

    if (post && path === "/api/auth/sessions/revoke-others") {
      if (!await checkRateLimit(db, "srev:" + ip, 10, 300)) return limited();
      const sess = await googleAuth.loadUserSession(env, claims, now);
      if (!sess) return reply({ error: "unauthorized" }, 401);
      return reply({ revoked: await googleAuth.revokeOtherUserSessions(env, claims, now) });
    }

    if (post && (path === "/api/auth/logout" || path === "/api/deactivate")) {
      if (claims?.typ === "user") {
        await googleAuth.revokeUserSession(env, claims, now);
      } else if (claims?.sid && claims.sub === "owner") {
        await db.prepare("DELETE FROM founder_sessions WHERE sid = ?").bind(claims.sid).run();
      } else if (claims?.slot && claims.act) {
        await db.prepare("DELETE FROM activations WHERE license_key = ? AND activation_id = ? AND id = ?")
          .bind(claims.sub, claims.act, claims.slot).run();
      }
      return reply({}, 200, { "Set-Cookie": cookie("", 0) });
    }

    if (post && path === "/api/auth/account/delete") {
      if (!await checkRateLimit(db, "udel:" + ip, 10, 300)) return limited();
      const sess = await googleAuth.loadUserSession(env, claims, now);
      if (!sess) return reply({ error: "unauthorized" }, 401);
      const res = await googleAuth.deleteUserAccount(env, sess.user.id);
      if (!res.ok) return reply({ error: res.error }, res.status);
      return reply({ deleted: true }, 200, { "Set-Cookie": cookie("", 0) });
    }

    if ((get || post) && path === "/api/voyage") {
      const sess = await googleAuth.loadUserSession(env, claims, now);
      if (!sess) return reply({ error: "unauthorized", now: Date.now() }, 401);
      return get ? voyage.read(env, sess.user.id, reply) : voyage.save(req, env, sess.user.id, reply, allow);
    }

    if (post && path === "/api/entitlements/revenuecat/sync") {
      if (!await checkRateLimit(db, "rcsync:" + ip, 15, 60)) return limited();
      const sess = await googleAuth.loadUserSession(env, claims, now);
      if (!sess) return reply({ error: "unauthorized" }, 401);
      const syncRes = await revenuecat.syncSubscriberFromRevenueCat(env, sess.user.id, now);
      if (!syncRes.ok) return reply({ error: syncRes.error }, syncRes.status);
      const updated = await googleAuth.loadUserSession(env, claims, now);
      return reply({ synced: true, status: syncRes.status, session: updated || sess });
    }

    if (post && path === "/api/login") {
      if (googleAuth.webConfigured(env) && env.ALLOW_LEGACY_PASSWORD_LOGIN !== "true") {
        return reply({ error: "use_google_signin" }, 410);
      }
      if (Number(req.headers.get("Content-Length")) > 4096) return reply({ error: "bad_request" }, 413);
      if (!founder.configured(env)) return unavailable();
      if (!await checkRateLimit(db, "login:" + ip, 6, 300)) return limited();
      const body = await req.json().catch(() => null);
      if (!await founder.authenticate(env, body)) return reply({ error: "invalid_credentials" }, 401);
      const session = await founder.startSession(env, now);
      const token = await signJwt(session, env.JWT_SECRET, founder.lifetime);
      return reply({ active: true, authenticated: true, owner: true, tier: "founder" }, 200, { "Set-Cookie": cookie(token, founder.lifetime) });
    }

    if (post && path === "/api/activate") {
      if (!await checkRateLimit(db, "act:" + ip)) return limited();
      const body = await req.json().catch(() => null);
      const key = String(body?.key || "").trim().toUpperCase();
      const lic = await db.prepare("SELECT * FROM licenses WHERE license_key = ?").bind(key).first();
      return activate(env, lic, body, ip, now, reply);
    }

    if (get && path === "/api/asset-url") {
      const sess = await currentSession(env, claims, now);
      if (!sess) return reply({ error: "unauthorized" }, 401);
      if (!sess.active && !sess.owner) return reply({ error: "pro_required" }, 403);
      const asset = urlObj.searchParams.get("asset");
      if (!ALLOWED_ASSETS.has(asset)) return reply({ error: "unknown_asset" }, 404);
      if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_ENDPOINT || env.R2_ENDPOINT.includes("<")) return unavailable();
      const url = await createPresignedR2Url({
        endpoint: env.R2_ENDPOINT, bucket: env.R2_BUCKET || "skywardx-pro-assets",
        key: asset, accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      });
      return reply({ url, expiresIn: 300 });
    }

    if (post && path === "/api/checkout") {
      if (!await checkRateLimit(db, "checkout:" + ip, 10)) return limited();
      const body = await req.json().catch(() => null);
      if (!billing.methods(env).includes(body?.provider)) return unavailable();
      if (!Object.hasOwn(billing.PLANS, body?.plan)) return reply({ error: "bad_request" }, 400);
      let order;
      try {
        order = await billing.createCheckout(env, body.plan, body.provider, webOrigin, now, hmacSha256Hex);
      } catch { return reply({ error: "provider_error" }, 502); }
      const token = await signJwt({ order: order.id }, env.JWT_SECRET, 86400);
      return reply(order, 200, { "Set-Cookie": cookie(token, 86400, "skyw_order_" + order.id) });
    }

    if (post && path === "/api/checkout/complete") {
      const body = await req.json().catch(() => null);
      const id = body?.order;
      if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return reply({ error: "bad_request" }, 400);
      const receipt = await verifyJwt(cookies["skyw_order_" + id], env.JWT_SECRET);
      if (receipt?.order !== id) return reply({ error: "missing_receipt" }, 403);
      if (!await checkRateLimit(db, "receipt:" + id, 15)) return limited();
      const order = await db.prepare("SELECT * FROM checkout_orders WHERE id = ?").bind(id).first();
      if (!order) return reply({ error: "not_found" }, 404);
      let lic = await db.prepare("SELECT * FROM licenses WHERE order_id = ?").bind(order.provider + ":" + id).first();
      if (!lic) {
        if (!billing.methods(env).includes(order.provider)) return unavailable();
        try {
          if (!await billing.paid(env, order)) return reply({ error: "payment_pending" }, 409);
        } catch { return reply({ error: "provider_error" }, 502); }
        lic = await issueLicense(db, order.provider, id, order.tier, now);
      }
      return activate(env, lic, body, ip, now, reply, true);
    }
    return reply({ error: "not_found" }, 404);
  },
};

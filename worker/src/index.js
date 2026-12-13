/* ==========================================================================
   SkywardX v3.1 — Cloudflare Worker Gatekeeper (Auth, 3-Device D1, Webhooks, R2 SigV4)
   Zero npm dependencies: runs natively on Cloudflare Workers & testable in Node WebCrypto.
   ========================================================================== */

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
    if (!claims || (claims.exp && claims.exp < Math.floor(Date.now() / 1000))) return null;
    return claims;
  } catch (_) {
    return null;
  }
}

export function parseCookies(req) {
  const raw = req.headers.get("Cookie") || "";
  const map = {};
  raw.split(";").forEach((pair) => {
    const idx = pair.indexOf("=");
    if (idx > 0) map[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
  });
  return map;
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
  // Supports Standard Webhooks ("v1,<base64>") or raw hex HMAC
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
  const row = await db.prepare("SELECT count, window_start FROM rate_limits WHERE rl_key = ?").bind(key).first();
  if (!row || now - row.window_start >= windowSec) {
    await db.prepare("INSERT INTO rate_limits (rl_key, count, window_start) VALUES (?, 1, ?) ON CONFLICT(rl_key) DO UPDATE SET count = 1, window_start = excluded.window_start").bind(key, now).run();
    return true;
  }
  if (row.count >= limit) return false;
  await db.prepare("UPDATE rate_limits SET count = count + 1 WHERE rl_key = ?").bind(key).run();
  return true;
}

const ALLOWED_ASSETS = new Set([
  "hi21_4k.ktx2",
  "cmb_planck_4k.ktx2",
  "xray_erosita_4k.ktx2",
  "gamma_fermi_4k.ktx2",
]);

function corsHeaders(req, env) {
  const allowed = env.ALLOWED_ORIGIN || "https://skywardx.app";
  const reqOrigin = req.headers.get("Origin") || "";
  const isOk = reqOrigin === allowed;
  return {
    "Access-Control-Allow-Origin": isOk ? allowed : allowed,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
}

function jsonResp(req, env, data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(req, env), ...extraHeaders },
  });
}

function buildCookie(token, env, maxAgeSec = 86400 * 30) {
  const dom = env.COOKIE_DOMAIN ? `; Domain=${env.COOKIE_DOMAIN}` : "";
  return `skyw_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}${dom}`;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = corsHeaders(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    // Strict origin check on state-changing browser routes (webhooks use HMAC auth instead)
    const reqOrigin = req.headers.get("Origin");
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://skywardx.app";
    if (reqOrigin && reqOrigin !== allowedOrigin) {
      return jsonResp(req, env, { ok: false, error: "forbidden_origin" }, 403);
    }

    const db = env.DB;
    const now = Math.floor(Date.now() / 1000);
    const ip = req.headers.get("CF-Connecting-IP") || "0.0.0.0";

    // 1. Activate License (3-Device D1 Enforcement + Rate Limiting + HttpOnly JWT)
    if (url.pathname === "/api/activate" && req.method === "POST") {
      const okRl = await checkRateLimit(db, `act:${ip}`, 15, 60);
      if (!okRl) return jsonResp(req, env, { ok: false, error: "rate_limited" }, 429);

      const body = await req.json().catch(() => null);
      const key = String(body?.key || "").trim().toUpperCase();
      const activationId = String(body?.activation_id || "").trim();
      const label = String(body?.label || "Web").slice(0, 48);
      if (!key || activationId.length < 8) return jsonResp(req, env, { ok: false, error: "bad_request" }, 400);

      const lic = await db.prepare("SELECT license_key, tier, max_devices, revoked FROM licenses WHERE license_key = ?").bind(key).first();
      if (!lic || lic.revoked) return jsonResp(req, env, { ok: false, error: "invalid_key" }, 403);

      const existing = await db.prepare("SELECT id FROM activations WHERE license_key = ? AND activation_id = ?").bind(key, activationId).first();
      if (!existing) {
        const cntRow = await db.prepare("SELECT COUNT(*) AS n FROM activations WHERE license_key = ?").bind(key).first();
        if ((cntRow?.n || 0) >= (lic.max_devices || 3)) {
          return jsonResp(req, env, { ok: false, error: "device_limit_reached", maxDevices: lic.max_devices || 3 }, 409);
        }
        await db.prepare("INSERT INTO activations (license_key, activation_id, device_label, last_ip, activated_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)").bind(key, activationId, label, ip, now, now).run();
      } else {
        await db.prepare("UPDATE activations SET last_seen_at = ?, last_ip = ? WHERE id = ?").bind(now, ip, existing.id).run();
      }

      const usedRow = await db.prepare("SELECT COUNT(*) AS n FROM activations WHERE license_key = ?").bind(key).first();
      const token = await signJwt({ sub: key, act: activationId, tier: lic.tier }, env.JWT_SECRET, 86400 * 30);
      return jsonResp(req, env, {
        ok: true,
        tier: lic.tier,
        maskedKey: `${key.slice(0, 9)}****`,
        devicesUsed: usedRow?.n || 1,
        maxDevices: lic.max_devices || 3,
      }, 200, { "Set-Cookie": buildCookie(token, env) });
    }

    // 2. Deactivate Current Device Slot ("Hủy kích hoạt máy này")
    if (url.pathname === "/api/deactivate" && req.method === "POST") {
      const cookies = parseCookies(req);
      const claims = await verifyJwt(cookies.skyw_session, env.JWT_SECRET);
      const body = await req.json().catch(() => null);
      const actId = claims?.act || String(body?.activation_id || "").trim();
      const key = claims?.sub || String(body?.key || "").trim().toUpperCase();
      if (!actId) return jsonResp(req, env, { ok: false, error: "missing_activation" }, 400);

      if (key) {
        await db.prepare("DELETE FROM activations WHERE license_key = ? AND activation_id = ?").bind(key, actId).run();
      } else {
        await db.prepare("DELETE FROM activations WHERE activation_id = ?").bind(actId).run();
      }
      const rem = key ? (await db.prepare("SELECT COUNT(*) AS n FROM activations WHERE license_key = ?").bind(key).first())?.n || 0 : 0;
      return jsonResp(req, env, { ok: true, remainingDevices: rem }, 200, {
        "Set-Cookie": buildCookie("", env, 0),
      });
    }

    // 3. Check Active HttpOnly Session
    if (url.pathname === "/api/session" && req.method === "GET") {
      const cookies = parseCookies(req);
      const claims = await verifyJwt(cookies.skyw_session, env.JWT_SECRET);
      if (!claims?.sub || !claims?.act) return jsonResp(req, env, { ok: true, active: false, tier: "explorer" });

      const valid = await db.prepare("SELECT l.tier, l.max_devices, l.revoked FROM activations a JOIN licenses l ON l.license_key = a.license_key WHERE a.license_key = ? AND a.activation_id = ?").bind(claims.sub, claims.act).first();
      if (!valid || valid.revoked) {
        return jsonResp(req, env, { ok: true, active: false, tier: "explorer" }, 200, { "Set-Cookie": buildCookie("", env, 0) });
      }
      const cnt = (await db.prepare("SELECT COUNT(*) AS n FROM activations WHERE license_key = ?").bind(claims.sub).first())?.n || 1;
      return jsonResp(req, env, {
        ok: true,
        active: true,
        tier: valid.tier,
        maskedKey: `${claims.sub.slice(0, 9)}****`,
        devicesUsed: cnt,
        maxDevices: valid.max_devices || 3,
      });
    }

    // 4. R2 Presigned Asset URL (5-Minute TTL, Pro/Educator Only)
    if (url.pathname === "/api/asset-url" && req.method === "GET") {
      const cookies = parseCookies(req);
      const claims = await verifyJwt(cookies.skyw_session, env.JWT_SECRET);
      if (!claims?.sub || !claims?.act) return jsonResp(req, env, { ok: false, error: "unauthorized" }, 401);

      const asset = url.searchParams.get("asset") || "";
      if (!ALLOWED_ASSETS.has(asset)) return jsonResp(req, env, { ok: false, error: "unknown_asset" }, 404);

      const valid = await db.prepare("SELECT l.tier, l.revoked FROM activations a JOIN licenses l ON l.license_key = a.license_key WHERE a.license_key = ? AND a.activation_id = ?").bind(claims.sub, claims.act).first();
      if (!valid || valid.revoked) return jsonResp(req, env, { ok: false, error: "license_revoked" }, 403);

      const presigned = await createPresignedR2Url({
        endpoint: env.R2_ENDPOINT,
        bucket: env.R2_BUCKET || "skywardx-pro-assets",
        key: asset,
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        expiresIn: 300,
      });
      return jsonResp(req, env, { ok: true, url: presigned, expiresIn: 300 });
    }

    // 5. Checkout Redirect Helper (Polar.sh USD / PayOS VietQR VND)
    if (url.pathname === "/api/checkout" && req.method === "GET") {
      const plan = url.searchParams.get("plan") === "educator" ? "educator" : "founder";
      const currency = url.searchParams.get("currency") === "VND" ? "VND" : "USD";
      const target = currency === "VND"
        ? (env.PAYOS_CHECKOUT_URL || "https://pay.payos.vn")
        : (plan === "educator" ? (env.POLAR_CHECKOUT_EDUCATOR_URL || "https://polar.sh") : (env.POLAR_CHECKOUT_FOUNDER_URL || "https://polar.sh"));
      return Response.redirect(target, 302);
    }

    // 6. Polar.sh Webhook (Timing-Safe HMAC Verification)
    if (url.pathname === "/api/webhooks/polar" && req.method === "POST") {
      const rawBody = await req.text();
      if (!(await verifyPolarWebhook(req, rawBody, env.POLAR_WEBHOOK_SECRET))) {
        return jsonResp(req, env, { ok: false, error: "invalid_signature" }, 401);
      }
      const ev = JSON.parse(rawBody);
      if (ev.type === "order.paid" || ev.type === "order.created" || ev.type === "benefit_grant.created") {
        const orderId = String(ev.data?.id || "");
        const tier = /educator/i.test(String(ev.data?.product?.name || "")) ? "educator" : "founder";
        const key = String(ev.data?.license_key || "").toUpperCase() || generateLicenseKey();
        const email = ev.data?.customer?.email || "";
        await db.prepare("INSERT OR IGNORE INTO licenses (license_key, tier, provider, order_id, customer_email, max_devices, created_at) VALUES (?, ?, 'polar', ?, ?, 3, ?)").bind(key, tier, orderId, email, now).run();
        return jsonResp(req, env, { ok: true, license_key: key, tier });
      }
      return jsonResp(req, env, { ok: true, ignored: true });
    }

    // 7. PayOS VietQR Webhook (Timing-Safe HMAC-SHA256)
    if (url.pathname === "/api/webhooks/payos" && req.method === "POST") {
      const bodyObj = await req.json().catch(() => null);
      if (!(await verifyPayOSWebhook(bodyObj, env.PAYOS_CHECKSUM_KEY))) {
        return jsonResp(req, env, { ok: false, error: "invalid_signature" }, 401);
      }
      if (bodyObj.code === "00" && bodyObj.data) {
        const orderId = String(bodyObj.data.orderCode || "");
        const tier = Number(bodyObj.data.amount || 0) >= 900000 ? "educator" : "founder";
        const key = generateLicenseKey();
        await db.prepare("INSERT OR IGNORE INTO licenses (license_key, tier, provider, order_id, customer_email, max_devices, created_at) VALUES (?, ?, 'payos', ?, '', 3, ?)").bind(key, tier, orderId, now).run();
        return jsonResp(req, env, { ok: true, license_key: key, tier });
      }
      return jsonResp(req, env, { ok: true, ignored: true });
    }

    return jsonResp(req, env, { ok: false, error: "not_found" }, 404);
  },
};

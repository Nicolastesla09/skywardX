/* RevenueCat webhook & REST API server-side entitlement verification for SkywardX */

const ENC = new TextEncoder();

function timingSafeEqual(a, b) {
  const x = ENC.encode(String(a || ""));
  const y = ENC.encode(String(b || ""));
  const max = Math.max(x.length, y.length);
  let diff = x.length ^ y.length;
  for (let i = 0; i < max; i++) {
    diff |= (x[i] || 0) ^ (y[i] || 0);
  }
  return diff === 0;
}

export function verifyWebhookAuth(req, env) {
  const rawSecret = String(env?.REVENUECAT_WEBHOOK_AUTH || "").trim();
  if (!rawSecret) return { ok: false, configured: false };
  const expected = rawSecret.toLowerCase().startsWith("bearer ")
    ? rawSecret.slice(7).trim()
    : rawSecret;
  const header = String(req.headers.get("Authorization") || "").trim();
  const presented = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : header;
  return {
    configured: true,
    ok: Boolean(presented) && timingSafeEqual(presented, expected),
  };
}

function parseTimestampSec(msVal, isoVal, secVal) {
  if (msVal !== undefined && msVal !== null && Number.isFinite(Number(msVal))) {
    return Math.floor(Number(msVal) / 1000);
  }
  if (secVal !== undefined && secVal !== null && Number.isFinite(Number(secVal))) {
    return Math.floor(Number(secVal));
  }
  if (typeof isoVal === "string" && isoVal) {
    const ms = Date.parse(isoVal);
    if (Number.isFinite(ms)) return Math.floor(ms / 1000);
  }
  return null;
}

export function parseWebhookEvent(payload, now) {
  const ev = payload && typeof payload === "object" && payload.event ? payload.event : payload;
  if (!ev || typeof ev !== "object") return { ignored: true };
  const type = String(ev.type || "").toUpperCase();
  if (!type || type === "TEST") return { ignored: true };

  const candidates = [];
  const pushId = (v) => {
    if (typeof v === "string" && v.trim() && !candidates.includes(v.trim())) {
      candidates.push(v.trim());
    }
  };
  pushId(ev.app_user_id);
  pushId(ev.original_app_user_id);
  if (Array.isArray(ev.aliases)) ev.aliases.forEach(pushId);
  if (candidates.length === 0) return { ignored: true };

  const rawEnt = String(
    ev.entitlement_id || (Array.isArray(ev.entitlement_ids) && ev.entitlement_ids[0]) || "pro"
  ).toLowerCase();
  const entitlement = rawEnt === "educator" ? "educator" : "pro";
  const expiresAt = parseTimestampSec(ev.expiration_at_ms, ev.expiration_date, ev.expires_at);

  let status = null;
  if (["INITIAL_PURCHASE", "RENEWAL", "UNCANCELLATION", "PRODUCT_CHANGE", "NON_RENEWING_PURCHASE"].includes(type)) {
    status = !expiresAt || expiresAt > now ? "active" : "expired";
  } else if (type === "CANCELLATION") {
    const cancelReason = String(ev.cancel_reason || "").toUpperCase();
    if (cancelReason === "CUSTOMER_SUPPORT" || ev.is_refund) {
      status = "revoked";
    } else {
      status = expiresAt && expiresAt > now ? "active" : "expired";
    }
  } else if (type === "EXPIRATION") {
    status = "expired";
  } else if (type === "REFUND" || type === "REVOKE") {
    status = "revoked";
  } else if (type === "BILLING_ISSUE") {
    status = "billing_issue";
  } else {
    return { ignored: true };
  }

  return {
    ignored: false,
    userIds: candidates,
    externalCustomerId: candidates[0],
    entitlement,
    status,
    expiresAt,
    store: String(ev.store || "play_store").toLowerCase(),
    productId: String(ev.product_id || ""),
    eventId: String(ev.id || ""),
  };
}

export async function upsertRevenueCatEntitlement(db, userIds, rec, now) {
  let matchedUser = null;
  for (const id of userIds) {
    const row = await db.prepare("SELECT id, is_owner FROM users WHERE id = ?").bind(id).first();
    if (row) {
      matchedUser = row;
      break;
    }
  }
  if (!matchedUser) return { matched: false };

  await db.prepare(
    `INSERT INTO user_entitlements
      (user_id, provider, external_customer_id, entitlement, status, expires_at, store, product_id, raw_event_id, updated_at)
     VALUES (?, 'revenuecat', ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, provider, entitlement) DO UPDATE SET
       external_customer_id = excluded.external_customer_id,
       status = excluded.status,
       expires_at = excluded.expires_at,
       store = excluded.store,
       product_id = excluded.product_id,
       raw_event_id = excluded.raw_event_id,
       updated_at = excluded.updated_at`
  ).bind(
    matchedUser.id,
    rec.externalCustomerId || matchedUser.id,
    rec.entitlement || "pro",
    rec.status,
    rec.expiresAt ?? null,
    rec.store || "play_store",
    rec.productId || "",
    rec.eventId || "",
    now
  ).run();

  return { matched: true, userId: matchedUser.id, status: rec.status };
}

export async function getActiveEntitlements(db, userId, now) {
  if (!db || !userId) return [];
  const res = await db.prepare(
    `SELECT provider, entitlement, status, expires_at, store, product_id
     FROM user_entitlements
     WHERE user_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > ?)`
  ).bind(userId, now).all();
  return Array.isArray(res?.results) ? res.results : [];
}

export async function syncSubscriberFromRevenueCat(env, userId, now) {
  const apiKey = String(env?.REVENUECAT_SECRET_API_KEY || "").trim();
  if (!apiKey) return { ok: false, status: 503, error: "unavailable" };

  const base = String(env?.REVENUECAT_API_BASE || "https://api.revenuecat.com").replace(/\/+$/, "");
  const res = await fetch(`${base}/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
    redirect: "manual",
  });
  if ((res.status >= 300 && res.status < 400) || !res.ok) return { ok: false, status: 502, error: "revenuecat_upstream_error" };

  const body = await res.json().catch(() => null);
  const entitlements = body?.subscriber?.entitlements || {};
  const synced = [];

  for (const key of ["pro", "educator"]) {
    const ent = entitlements[key];
    if (!ent && key === "educator") continue;
    const expiresAt = ent ? parseTimestampSec(null, ent.expires_date, null) : null;
    const isActive = Boolean(ent && (!expiresAt || expiresAt > now));
    const status = isActive ? "active" : "expired";
    await upsertRevenueCatEntitlement(env.DB, [userId], {
      externalCustomerId: userId,
      entitlement: key,
      status,
      expiresAt,
      store: String(ent?.product_identifier || "play_store").toLowerCase().includes("ios") ? "app_store" : "play_store",
      productId: String(ent?.product_identifier || ""),
      eventId: "sync",
    }, now);
    synced.push({ entitlement: key, status, expiresAt });
  }

  const proRow = synced.find((s) => s.entitlement === "pro");
  return {
    ok: true,
    active: Boolean(proRow && proRow.status === "active"),
    status: proRow ? proRow.status : "expired",
    expiresAt: proRow ? proRow.expiresAt : null,
  };
}

/* SKY-231: one voyage per account (GET/POST /api/voyage), and a copy handed over by a six-character code
   (POST /api/voyage/code and /claim) with no account. The save is free: no entitlement is looked at. */
import { readLimited } from "./feedback.js";

export const MAX_SAVE_BYTES = 65536;
export const CODE_TTL_MS = 600000;
const MAX_REQUEST_BYTES = MAX_SAVE_BYTES + 512; // base, device and take around the journey
const WINDOW_SEC = 600;
const LIMITS = { code: 6, claim: 10, claimAll: 600, save: 60 };
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0 or 1
const CODE = new RegExp(`^[${ALPHABET}]{6}$`);
const DEVICE = /^[\w-]{8,64}$/;
const ID = /^[\w-]{1,64}$/;

// Every answer carries the server's time: the client corrects its own clock by it.
async function guard(reply, run) {
  const answer = (data, status) => reply({ ...data, now: Date.now() }, status);
  try {
    return await run(answer);
  } catch (err) {
    // Missing table (migration not applied) or D1 trouble. Never log the journey or the code.
    console.error(JSON.stringify({ event: "voyage_failed", error: String(err?.message || "unknown").slice(0, 120) }));
    return answer({ error: "unavailable" }, 503);
  }
}

async function readJson(req, max) {
  const text = await readLimited(req, max);
  if (text === null) return { error: "too_large", status: 413 };
  try {
    return { data: JSON.parse(text) };
  } catch {
    return { error: "bad_request", status: 400 };
  }
}

// Only the outline is checked here; the client treats what it gets back as untrusted.
function journeyText(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) || body.v !== 1 ||
      typeof body.id !== "string" || !ID.test(body.id) || !Array.isArray(body.log)) return { error: "bad_request", status: 400 };
  const text = JSON.stringify(body);
  if (new TextEncoder().encode(text).length > MAX_SAVE_BYTES) return { error: "too_large", status: 413 };
  return { text };
}

async function stored(db, userId) {
  const row = await db.prepare("SELECT rev, helm, body FROM voyages WHERE user_id = ?").bind(userId).first();
  return row ? { rev: row.rev, helm: row.helm, body: JSON.parse(row.body) } : null;
}

export const read = (env, userId, reply) => guard(reply, async answer => answer({ voyage: await stored(env.DB, userId) }));

export const save = (req, env, userId, reply, allow) => guard(reply, async answer => {
  if (!await allow("vp:" + userId, LIMITS.save, WINDOW_SEC)) return answer({ error: "rate_limited" }, 429);
  const input = await readJson(req, MAX_REQUEST_BYTES);
  if (input.error) return answer({ error: input.error }, input.status);
  const { base, device, take, body } = input.data || {};
  if (!Number.isSafeInteger(base) || base < 0 || typeof device !== "string" || !DEVICE.test(device)) {
    return answer({ error: "bad_request" }, 400);
  }
  const journey = journeyText(body);
  if (journey.error) return answer({ error: journey.error }, journey.status);
  // One statement decides, so two writers with the same base cannot both win. A row is only created for base 0.
  const row = await env.DB.prepare(`INSERT INTO voyages (user_id, rev, helm, body, updated_at)
    SELECT ?, 1, ?, ?, ? WHERE ? = 0 OR EXISTS (SELECT 1 FROM voyages WHERE user_id = ?)
    ON CONFLICT(user_id) DO UPDATE SET
      rev = rev + 1, helm = excluded.helm, body = excluded.body, updated_at = excluded.updated_at
    WHERE rev = ? AND (helm = excluded.helm OR ?) RETURNING rev`)
    .bind(userId, device, journey.text, Date.now(), base, userId, base, take === true ? 1 : 0).first();
  if (!row) return answer({ accepted: false, voyage: await stored(env.DB, userId) });
  return answer({ accepted: true, rev: row.rev });
});

function newCode() {
  let code = "";
  while (code.length < 6) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte < 256 - 256 % ALPHABET.length) code += ALPHABET[byte % ALPHABET.length]; // no modulo bias
  }
  return code;
}

export const makeCode = (req, env, who, reply, allow, hmac) => guard(reply, async answer => {
  if (!env.DB || !env.JWT_SECRET) return answer({ error: "unavailable" }, 503);
  if (!await allow("vc:" + who, LIMITS.code, WINDOW_SEC)) return answer({ error: "rate_limited" }, 429);
  const input = await readJson(req, MAX_REQUEST_BYTES);
  if (input.error) return answer({ error: input.error }, input.status);
  const journey = journeyText(input.data?.body);
  if (journey.error) return answer({ error: journey.error }, journey.status);
  const code = newCode(), now = Date.now(), expires = now + CODE_TTL_MS;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM voyage_codes WHERE expires_at <= ?").bind(now),
    env.DB.prepare("INSERT INTO voyage_codes (code_hash, body, expires_at) VALUES (?, ?, ?)")
      .bind(await hmac(env.JWT_SECRET, "voyage:" + code), journey.text, expires),
  ]);
  return answer({ code, expires }, 201);
});

export const claim = (req, env, who, reply, allow, hmac) => guard(reply, async answer => {
  if (!env.DB || !env.JWT_SECRET) return answer({ error: "unavailable" }, 503);
  // Per address first, so one that is already refused does not use up everybody's share.
  if (!await allow("vl:" + who, LIMITS.claim, WINDOW_SEC) || !await allow("vl:all", LIMITS.claimAll, WINDOW_SEC)) {
    return answer({ error: "rate_limited" }, 429);
  }
  const input = await readJson(req, 1024);
  if (input.error) return answer({ error: input.error }, input.status);
  const typed = input.data?.code;
  const code = typeof typed === "string" ? typed.replace(/[\s-]/g, "").toUpperCase() : "";
  // Deleted by the claim itself, so it works once.
  const row = CODE.test(code) && await env.DB.prepare("DELETE FROM voyage_codes WHERE code_hash = ? AND expires_at > ? RETURNING body")
    .bind(await hmac(env.JWT_SECRET, "voyage:" + code), Date.now()).first();
  if (!row) return answer({ error: "bad_code" }, 404);
  return answer({ body: JSON.parse(row.body) });
});

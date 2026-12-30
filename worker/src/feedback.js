/* SKY-140c: POST /api/feedback. Stores what the person typed; no IP address, no account id, no location.
   201 is answered only after D1 reports the row was written. */

/* Same rules as app/core/scrub-log.js (the client cleans too); tests/feedback-scrub.test.mjs runs both.
   A rule that starts with a long run ([\w-]+) must begin at the edge of that run, "(^|[^\w-])": without it every
   character is a new start and 32 KB takes over 10 s. No lookbehind: older iPhones cannot parse it. */
const RULES = [
  [/(^|[^\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "$1[email]"],
  [/\bBearer\s+\S+/gi, "Bearer [token]"],
  [/(^|[^\w-])eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "$1[token]"],
  [/\bSKYW(?:-[A-Z0-9]{4}){3}\b/gi, "[key]"],
  [/\b(?:sk|pk|rk|whsec|goog|appl)_\w{8,}|\bAIza[\w-]{20,}|\bya29\.[\w-]+/g, "[key]"],
  [/\b(token|key|secret|password|code|state|session|auth|sid)=[^&\s"']+/gi, "$1=[redacted]"],
  [/\b(lat|lon|lng|latitude|longitude)(["']?\s*[:=]\s*["']?)-?\d+(?:\.\d+)?/gi, "$1$2[coord]"],
  [/-?\d{1,3}(?:\.\d+)?\s*°\s*[NSEW]\b/g, "[coord]"],
  [/-?\d{1,3}\.\d{3,}\s*[,;]\s*-?\d{1,3}\.\d{3,}/g, "[coords]"],
  [/-?\b\d{1,3}\.\d{4,}\b/g, "[number]"],
  [/(^|[^\w-])(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{32,}/g, "$1[token]"],
];
export const scrub = text => RULES.reduce((s, [from, to]) => s.replace(from, to), String(text || ""));

export const MAX_BODY_BYTES = 32768; // 2000 characters of message + 6000 of log, UTF-8 and JSON escaping
export const RATE_LIMIT = 8;
export const RATE_WINDOW_SEC = 600;
const KINDS = new Set(["idea", "bug", "other"]);

// Reads at most `max` bytes, whatever Content-Length says.
export async function readLimited(req, max) {
  if (Number(req.headers.get("Content-Length")) > max) return null;
  if (!req.body) return "";
  const chunks = [];
  let size = 0;
  for await (const chunk of req.body) {
    size += chunk.byteLength;
    if (size > max) return null;
    chunks.push(chunk);
  }
  return new Response(new Blob(chunks)).text();
}

const optional = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "") || null;

export function validate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "bad_request" };
  if (body.website) return { error: "bad_request" }; // honeypot: a field people never see
  if (!KINDS.has(body.kind)) return { error: "invalid_kind" };
  if (typeof body.message !== "string") return { error: "invalid_message" };
  const message = body.message.trim();
  const length = [...message].length; // characters, as SQLite counts them
  if (length < 5 || length > 2000) return { error: "invalid_message" };
  if (body.email != null && typeof body.email !== "string") return { error: "invalid_email" };
  const email = String(body.email || "").trim();
  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { error: "invalid_email" };
  return {
    value: {
      kind: body.kind,
      message,
      name: optional(body.name, 80),
      email: email || null,
      lang: body.lang === "en" ? "en" : "vi",
      context: body.context ? scrub(optional(body.context, 400)) || null : null,
      // Attached only on explicit consent.
      errorLog: body.attachLog === true && typeof body.errorLog === "string" ? scrub(body.errorLog).slice(0, 6000) || null : null,
    },
  };
}

export async function submit(req, env, now, reply, allowRequest) {
  try {
    if (!env.DB) return reply({ error: "unavailable" }, 503);
    if (!await allowRequest(RATE_LIMIT, RATE_WINDOW_SEC)) return reply({ error: "rate_limited" }, 429);
    const text = await readLimited(req, MAX_BODY_BYTES);
    if (text === null) return reply({ error: "too_large" }, 413);
    let body = null;
    try { body = JSON.parse(text); } catch { /* validate() answers */ }
    const { value, error } = validate(body);
    if (error) return reply({ error }, 400);
    const id = crypto.randomUUID();
    const res = await env.DB.prepare(`INSERT INTO feedback (id, created_at, kind, message, name, email, lang, context, error_log)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, now, value.kind, value.message, value.name, value.email, value.lang, value.context, value.errorLog).run();
    if (Number(res?.meta?.changes ?? res?.changes) !== 1) return reply({ error: "unavailable" }, 503);
    return reply({ id }, 201);
  } catch (err) {
    // Missing table (migration not applied) or D1 trouble. Never log what the person wrote.
    console.error(JSON.stringify({ event: "feedback_failed", error: String(err?.message || "unknown").slice(0, 120) }));
    return reply({ error: "unavailable" }, 503);
  }
}

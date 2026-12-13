// The owner is provisioned out of band. There is no public signup or role parameter.
const enc = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, "0")).join("");
export async function digest(value) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(value)));
}

export async function passwordVerifier(password, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  // Workers WebCrypto caps each PBKDF2 invocation at 100,000 iterations.
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000,
  }, key, 256);
  return salt + ":" + hex(bits);
}

export function configured(env) {
  return /^[a-f0-9]{64}$/.test(env.FOUNDER_EMAIL_SHA256 || "") &&
    /^[a-f0-9]{32}:[a-f0-9]{64}$/.test(env.FOUNDER_PASSWORD_HASH || "") &&
    Boolean(env.JWT_SECRET);
}

export async function authenticate(env, body) {
  if (typeof body?.email !== "string" || typeof body.password !== "string" ||
      body.email.length > 254 || !body.password || body.password.length > 256) return false;
  const emailHash = await digest(body.email.trim().toLowerCase());
  const verifier = await passwordVerifier(body.password, env.FOUNDER_PASSWORD_HASH.split(":")[0]);
  const expected = env.FOUNDER_EMAIL_SHA256 + env.FOUNDER_PASSWORD_HASH;
  const supplied = emailHash + verifier;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  return diff === 0;
}

export const lifetime = 12 * 3600;

export async function startSession(env, now) {
  const sid = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM founder_sessions WHERE expires_at <= ?").bind(now),
    env.DB.prepare("INSERT INTO founder_sessions (sid, expires_at) VALUES (?, ?)").bind(sid, now + lifetime),
  ]);
  return { sub: "owner", sid, version: await digest(env.FOUNDER_EMAIL_SHA256 + env.FOUNDER_PASSWORD_HASH) };
}

export async function validSession(env, claims, now) {
  if (!configured(env) || claims?.sub !== "owner" || !claims.sid ||
      claims.version !== await digest(env.FOUNDER_EMAIL_SHA256 + env.FOUNDER_PASSWORD_HASH)) return false;
  return !!await env.DB.prepare("SELECT 1 FROM founder_sessions WHERE sid = ? AND expires_at > ?")
    .bind(claims.sid, now).first();
}

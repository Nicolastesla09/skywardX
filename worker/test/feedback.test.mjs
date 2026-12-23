// SKY-140c: POST /api/feedback against SQLite built from the migrations. No external calls.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import worker from "../src/index.js";

const origin = "https://app.example.test";
const dir = new URL("../migrations/", import.meta.url);

function setup(t, { migrations = 2, env: extra = {} } = {}) {
  const sql = new DatabaseSync(":memory:");
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort().slice(0, migrations)) sql.exec(readFileSync(new URL(f, dir), "utf8"));
  t.after(() => sql.close());
  t.mock.method(console, "error", () => {});
  const DB = {
    prepare(query) {
      return { bind: (...args) => {
        const s = sql.prepare(query);
        return { first: async () => s.get(...args), run: async () => ({ success: true, meta: { changes: Number(s.run(...args).changes) } }) };
      } };
    },
  };
  const env = { DB, JWT_SECRET: "test-secret", ALLOWED_ORIGIN: origin, ...extra };
  const send = (body, { headers = {}, method = "POST" } = {}) => worker.fetch(new Request(origin + "/api/feedback", {
    method,
    headers: { "Content-Type": "application/json", Origin: origin, "CF-Connecting-IP": "203.0.113.7", ...headers },
    body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  }), env);
  const rows = () => sql.prepare("SELECT * FROM feedback").all();
  return { send, rows, sql, env };
}
const ok = { kind: "bug", message: "Trời sao bị đen", lang: "vi", context: "from=sky | viewport=390x800" };

test("201 only after the row is written; no IP anywhere in it", async t => {
  const { send, rows, sql } = setup(t);
  const res = await send({ ...ok, name: "An", email: "an@example.test" });
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  const [row] = rows();
  assert.equal((await res.json()).id, row.id);
  assert.equal(row.message, ok.message);
  assert.equal(row.email, "an@example.test");
  assert.equal(row.error_log, null);
  assert.doesNotMatch(JSON.stringify(row), /203\.0\.113/);
  assert.doesNotMatch(sql.prepare("SELECT rl_key FROM rate_limits").get().rl_key, /203\.0\.113/);
});

test("the error log is stored only on explicit consent, and scrubbed", async t => {
  const { send, rows } = setup(t);
  const errorLog = "boom for a@b.test at lat=21.0285 token=abc123 Bearer eyJaaa.bbb.ccc";
  assert.equal((await send({ ...ok, errorLog })).status, 201);
  assert.equal((await send({ ...ok, errorLog, attachLog: "true" })).status, 201);
  assert.equal((await send({ ...ok, errorLog, attachLog: true })).status, 201);
  const [a, b, c] = rows();
  assert.equal(a.error_log, null);
  assert.equal(b.error_log, null);
  assert.doesNotMatch(c.error_log, /a@b\.test|21\.0285|abc123|eyJ/);
  assert.match(c.error_log, /^boom for \[email\]/);
});

test("bad input is refused and nothing is written", async t => {
  const { send, rows } = setup(t);
  const cases = [
    [{ ...ok, kind: "spam" }, "invalid_kind"],
    [{ ...ok, message: "  abc " }, "invalid_message"],
    [{ ...ok, message: "x".repeat(2001) }, "invalid_message"],
    [{ ...ok, message: 12345 }, "invalid_message"],
    [{ ...ok, email: "not-mail" }, "invalid_email"],
    [{ ...ok, website: "http://spam.test" }, "bad_request"],
    ["{not json", "bad_request"],
  ];
  for (const [body, error] of cases) {
    const res = await send(body);
    assert.equal(res.status, 400, error);
    assert.equal((await res.json()).error, error);
  }
  assert.equal(rows().length, 0);
});

test("length limits are inclusive and count characters", async t => {
  const { send, rows } = setup(t);
  assert.equal((await send({ ...ok, message: "abcde" })).status, 201);
  assert.equal((await send({ ...ok, message: "🌟".repeat(2000) })).status, 201);
  assert.equal((await send({ ...ok, message: "🌟🌟🌟" })).status, 400);
  assert.equal(rows().length, 2);
});

test("oversized bodies get 413, wrong content type 415, other origins 403", async t => {
  const { send, rows } = setup(t);
  assert.equal((await send("x".repeat(40000))).status, 413);
  assert.equal((await send(ok, { headers: { "Content-Length": "999999" } })).status, 413);
  assert.equal((await send(ok, { headers: { "Content-Type": "application/x-www-form-urlencoded" } })).status, 415);
  assert.equal((await send(ok, { headers: { Origin: "https://evil.example" } })).status, 403);
  assert.equal(rows().length, 0);
});

test("rate limit: the ninth message in the window is 429", async t => {
  const { send, rows } = setup(t);
  for (let i = 0; i < 8; i++) assert.equal((await send(ok)).status, 201);
  assert.equal((await send(ok)).status, 429);
  assert.equal(rows().length, 8);
});

test("the Android app's origin may preflight and send", async t => {
  const { send } = setup(t);
  const pre = await send(null, { method: "OPTIONS", headers: { Origin: "https://localhost" } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("Access-Control-Allow-Origin"), "https://localhost");
  const res = await send(ok, { headers: { Origin: "https://localhost" } });
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://localhost");
});

test("no table, no database or a write D1 does not confirm: clean 503", async t => {
  const noTable = setup(t, { migrations: 1 });
  const res = await noTable.send(ok);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { ok: false, error: "unavailable" });
  assert.equal((await setup(t, { env: { DB: undefined } }).send(ok)).status, 503);
  const unconfirmed = setup(t);
  const real = unconfirmed.env.DB;
  unconfirmed.env.DB = { prepare: q => q.includes("INSERT INTO feedback") ? { bind: () => ({ run: async () => ({ success: true, meta: { changes: 0 } }) }) } : real.prepare(q) };
  assert.equal((await unconfirmed.send(ok)).status, 503);
});

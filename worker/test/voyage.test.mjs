// SKY-231: the voyage routes against SQLite built from the migrations. No external calls.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import worker, { signJwt } from "../src/index.js";

const origin = "https://app.example.test";
const dir = new URL("../migrations/", import.meta.url);
const START = 1_800_000_000_000; // the start of a 10-minute rate window
const phone = "device-phone-1", pc = "device-pc-0001";
const journey = (extra = {}) => ({ v: 1, id: "voyage-1", log: [], anchor: "secret-anchor", ...extra });

function setup(t, { migrations = 3, env: extra = {}, foreignKeys = true } = {}) {
  const clock = { now: START };
  t.mock.method(Date, "now", () => clock.now);
  const errors = t.mock.method(console, "error", () => {});
  const sql = new DatabaseSync(":memory:");
  sql.exec(`PRAGMA foreign_keys = ${foreignKeys ? "ON" : "OFF"};`);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort().slice(0, migrations)) sql.exec(readFileSync(new URL(f, dir), "utf8"));
  t.after(() => sql.close());
  const DB = {
    prepare(query) {
      return { bind: (...args) => {
        const s = sql.prepare(query);
        return {
          first: async () => s.get(...args) ?? null,
          run: async () => ({ success: true, meta: { changes: Number(s.run(...args).changes) } }),
          all: async () => ({ results: s.all(...args) }),
        };
      } };
    },
    async batch(statements) {
      const out = [];
      for (const s of statements) out.push(await s.run());
      return out;
    },
  };
  const env = { DB, JWT_SECRET: "test-secret", ALLOWED_ORIGIN: origin, ...extra };
  async function call(path, { body, token, ip = "203.0.113.7", method = body === undefined ? "GET" : "POST", headers = {} } = {}) {
    const res = await worker.fetch(new Request(origin + path, {
      method,
      headers: {
        "Content-Type": "application/json", Origin: origin, "CF-Connecting-IP": ip,
        ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers,
      },
      body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
    }), env);
    return { status: res.status, headers: res.headers, data: res.status === 204 ? null : await res.json() };
  }
  async function user(id) {
    const s = Math.floor(clock.now / 1000);
    sql.prepare(`INSERT INTO users (id, google_sub, email, created_at, updated_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, "sub-" + id, id + "@example.test", s, s, s);
    sql.prepare(`INSERT INTO user_sessions (sid, user_id, platform, created_at, last_seen_at, expires_at) VALUES (?, ?, 'web', ?, ?, ?)`)
      .run("sid-" + id, id, s, s, s + 86400 * 30);
    return signJwt({ typ: "user", uid: id, sid: "sid-" + id }, env.JWT_SECRET, 86400 * 30);
  }
  const save = (token, extra = {}, opts) => call("/api/voyage", { token, body: { base: 0, device: phone, body: journey(), ...extra }, ...opts });
  const code = (body = journey(), opts) => call("/api/voyage/code", { body: { body }, ...opts });
  const claim = (value, opts) => call("/api/voyage/claim", { body: { code: value }, ...opts });
  const rows = table => sql.prepare(`SELECT * FROM ${table}`).all();
  return { call, user, save, code, claim, rows, sql, env, clock, errors };
}

test("without a session: 401 for reading and writing", async t => {
  const { call, save, rows } = setup(t);
  for (const res of [await call("/api/voyage"), await save(undefined), await save("not.a.token")]) {
    assert.equal(res.status, 401);
    assert.deepEqual(res.data, { ok: false, error: "unauthorized", now: START });
  }
  assert.equal(rows("voyages").length, 0);
});

test("nothing saved, then base 0 creates it, and reading gives it back", async t => {
  const { call, user, save, rows } = setup(t);
  const token = await user("usr_a");
  assert.deepEqual((await call("/api/voyage", { token })).data, { ok: true, voyage: null, now: START });
  const first = await save(token);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(first.data, { ok: true, accepted: true, rev: 1, now: START });
  assert.deepEqual((await call("/api/voyage", { token })).data,
    { ok: true, voyage: { rev: 1, helm: phone, body: journey() }, now: START });
  assert.equal(rows("voyages")[0].updated_at, START);
  assert.equal((await save(token, { base: 1 })).data.rev, 2);
});

test("a wrong base is not written and the stored copy comes back", async t => {
  const { user, save, rows } = setup(t);
  const token = await user("usr_a");
  assert.deepEqual((await save(token, { base: 4 })).data, { ok: true, accepted: false, voyage: null, now: START });
  assert.equal(rows("voyages").length, 0);
  await save(token);
  for (const base of [0, 2]) {
    const res = await save(token, { base, body: journey({ anchor: "other" }) });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data, { ok: true, accepted: false, voyage: { rev: 1, helm: phone, body: journey() }, now: START });
  }
  assert.equal(rows("voyages")[0].rev, 1);
});

test("two writers with the same base: one wins, the other gets the winner's copy", async t => {
  const { user, save, rows } = setup(t);
  const token = await user("usr_a");
  await save(token);
  const results = await Promise.all([
    save(token, { base: 1, body: journey({ anchor: "one" }) }),
    save(token, { base: 1, body: journey({ anchor: "two" }) }),
  ]);
  const won = results.filter(r => r.data.accepted), lost = results.filter(r => !r.data.accepted);
  assert.equal(won.length, 1);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].data.voyage.rev, 2);
  assert.equal(lost[0].data.voyage.body.anchor, JSON.parse(rows("voyages")[0].body).anchor);
});

test("another device has the helm: only take: true moves it", async t => {
  const { user, save, rows } = setup(t);
  const token = await user("usr_a");
  await save(token);
  for (const take of [undefined, false, "true", 1]) {
    const res = await save(token, { base: 1, device: pc, take });
    assert.equal(res.data.accepted, false, String(take));
    assert.equal(res.data.voyage.helm, phone);
  }
  assert.equal((await save(token, { base: 0, device: pc, take: true })).data.accepted, false); // take does not skip the rev
  assert.deepEqual((await save(token, { base: 1, device: pc, take: true })).data, { ok: true, accepted: true, rev: 2, now: START });
  assert.equal(rows("voyages")[0].helm, pc);
  assert.equal((await save(token, { base: 2 })).data.accepted, false);
});

test("one user never reads or writes another's row", async t => {
  const { call, user, save, rows } = setup(t);
  const a = await user("usr_a"), b = await user("usr_b");
  await save(a);
  assert.equal((await call("/api/voyage", { token: b })).data.voyage, null);
  assert.deepEqual((await save(b, { base: 1 })).data, { ok: true, accepted: false, voyage: null, now: START });
  await save(b, { device: pc, body: journey({ id: "voyage-b" }) });
  const stored = Object.fromEntries(rows("voyages").map(r => [r.user_id, JSON.parse(r.body).id]));
  assert.deepEqual(stored, { usr_a: "voyage-1", usr_b: "voyage-b" });
  assert.equal((await call("/api/voyage", { token: a })).data.voyage.body.id, "voyage-1");
});

test("bad saves and bad codes are refused and nothing is written", async t => {
  const { call, user, rows } = setup(t);
  const token = await user("usr_a");
  const good = { base: 0, device: phone, body: journey() };
  const bodies = [undefined, null, [], "x", journey({ v: 2 }), journey({ v: "1" }), journey({ id: "" }), journey({ id: "a b" }),
    journey({ id: "x".repeat(65) }), journey({ id: 7 }), journey({ log: {} }), journey({ log: undefined })];
  const saves = [
    "{not json", "null",
    { ...good, base: -1 }, { ...good, base: 1.5 }, { ...good, base: "0" }, { ...good, base: undefined },
    { ...good, device: "short" }, { ...good, device: "d".repeat(65) }, { ...good, device: "has space1" }, { ...good, device: 12345678 },
    ...bodies.map(body => ({ ...good, body })),
  ];
  for (const [i, body] of saves.entries()) {
    const res = await call("/api/voyage", { token, body, ip: "198.51.100." + i });
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.data.error, "bad_request");
    assert.equal(res.data.now, START);
  }
  for (const [i, body] of bodies.entries()) {
    const res = await call("/api/voyage/code", { body: { body }, ip: "192.0.2." + i });
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal(rows("voyages").length + rows("voyage_codes").length, 0);
});

test("65 KB of journey is refused, just under 64 KB is taken, whatever Content-Length says", async t => {
  const { call, user, save, code, rows } = setup(t);
  const token = await user("usr_a");
  const big = n => journey({ pad: "x".repeat(n) });
  const room = 65536 - JSON.stringify(big(0)).length;
  for (const body of [big(room + 1), big(66560), journey({ pad: "é".repeat(33000) })]) {
    for (const res of [await save(token, { body }), await code(body)]) {
      assert.equal(res.status, 413);
      assert.equal(res.data.error, "too_large");
    }
  }
  assert.equal((await save(token, {}, { headers: { "Content-Length": "999999" } })).status, 413);
  assert.equal((await call("/api/voyage/claim", { body: { code: "x".repeat(5000) } })).status, 413);
  assert.equal(rows("voyages").length + rows("voyage_codes").length, 0);
  assert.equal((await save(token, { body: big(room) })).status, 200);
  assert.equal((await code(big(room))).status, 201);
});

test("a code: six clear characters, stored only as an HMAC, works once", async t => {
  const { code, claim, rows, env } = setup(t);
  const made = await code();
  assert.equal(made.status, 201);
  assert.match(made.data.code, /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/);
  assert.deepEqual(made.data, { ok: true, code: made.data.code, expires: START + 600000, now: START });
  const [row] = rows("voyage_codes");
  assert.equal(row.code_hash, createHmac("sha256", env.JWT_SECRET).update("voyage:" + made.data.code).digest("hex"));
  assert.doesNotMatch(JSON.stringify(row), new RegExp(made.data.code));

  const got = await claim(made.data.code);
  assert.equal(got.status, 200);
  assert.deepEqual(got.data, { ok: true, body: journey(), now: START });
  assert.equal(rows("voyage_codes").length, 0);
  const again = await claim(made.data.code);
  assert.equal(again.status, 404);
  assert.deepEqual(again.data, { ok: false, error: "bad_code", now: START });
});

test("a code is accepted in lower case with spaces and dashes; a wrong letter is not", async t => {
  const { code, claim, rows } = setup(t);
  const { code: value } = (await code()).data;
  const wrong = value.slice(0, 5) + (value[5] === "A" ? "B" : "A");
  for (const bad of [wrong, value.slice(0, 5), value + "A", "IL0O11", "", 123456, undefined, null]) {
    const res = await claim(bad);
    assert.equal(res.status, 404, String(bad));
    assert.equal(res.data.error, "bad_code");
  }
  assert.equal(rows("voyage_codes").length, 1);
  const typed = ` ${value.slice(0, 3).toLowerCase()}-${value.slice(3).toLowerCase()} `;
  assert.equal((await claim(typed)).status, 200);
});

test("a code dies after 10 minutes, and making a new one removes the dead", async t => {
  const { code, claim, rows, clock } = setup(t);
  const { code: old } = (await code()).data;
  clock.now += 599999;
  const { code: young } = (await code()).data;
  clock.now += 1;
  assert.equal((await claim(old)).status, 404);
  await code();
  assert.equal(rows("voyage_codes").length, 2);
  assert.equal((await claim(young)).status, 200);
});

test("limits: 6 codes and 10 claims per address in 10 minutes", async t => {
  const { code, claim, rows, clock } = setup(t);
  for (let i = 0; i < 6; i++) assert.equal((await code()).status, 201);
  const refused = await code();
  assert.equal(refused.status, 429);
  assert.deepEqual(refused.data, { ok: false, error: "rate_limited", now: START });
  assert.equal(rows("voyage_codes").length, 6);
  for (let i = 0; i < 10; i++) assert.equal((await claim("AAAAAA")).status, 404);
  assert.equal((await claim("AAAAAA")).status, 429);
  assert.equal((await code(journey(), { ip: "198.51.100.1" })).status, 201);
  for (const { rl_key } of rows("rate_limits")) assert.doesNotMatch(rl_key, /203\.0\.113|198\.51/);
  clock.now += 600000;
  assert.equal((await code()).status, 201);
  assert.equal((await claim("AAAAAA")).status, 404);
});

test("limit: 600 claims in 10 minutes over all visitors", async t => {
  const { code, claim } = setup(t);
  const { code: value } = (await code()).data;
  for (let ip = 0; ip < 60; ip++) {
    for (let i = 0; i < 10; i++) assert.equal((await claim("AAAAAA", { ip: "10.0.0." + ip })).status, 404);
  }
  assert.equal((await claim(value, { ip: "10.0.1.1" })).status, 429);
});

test("limit: 60 saves per user in 10 minutes, whatever the address", async t => {
  const { user, save } = setup(t);
  const a = await user("usr_a"), b = await user("usr_b");
  for (let i = 0; i < 60; i++) assert.equal((await save(a, { base: i }, { ip: "10.0.0." + i })).data.accepted, true);
  assert.equal((await save(a, { base: 60 })).status, 429);
  assert.equal((await save(b)).status, 200);
});

test("deleting the account deletes its voyage and no other", async t => {
  // Foreign keys off: the delete itself must remove the row, not only the cascade.
  for (const foreignKeys of [true, false]) await t.test(`foreign keys ${foreignKeys}`, async t => {
    const { call, user, save, rows } = setup(t, { foreignKeys });
    const a = await user("usr_a"), b = await user("usr_b");
    await save(a);
    await save(b);
    assert.equal((await call("/api/auth/account/delete", { token: a, body: {} })).status, 200);
    assert.deepEqual(rows("voyages").map(r => r.user_id), ["usr_b"]);
    assert.equal((await call("/api/voyage", { token: a })).status, 401);
  });
});

test("before migration 0003: 503 unavailable, and accounts can still be deleted", async t => {
  const { call, user, save, code, claim, rows } = setup(t, { migrations: 2 });
  const token = await user("usr_a");
  for (const res of [await call("/api/voyage", { token }), await save(token), await code(), await claim("AAAAAA")]) {
    assert.equal(res.status, 503);
    assert.deepEqual(res.data, { ok: false, error: "unavailable", now: START });
  }
  assert.equal((await call("/api/auth/account/delete", { token, body: {} })).status, 200);
  assert.equal(rows("users").length, 0);
});

test("no database or no secret: 503 for the code routes", async t => {
  for (const env of [{ DB: undefined }, { JWT_SECRET: "" }]) await t.test(Object.keys(env)[0], async t => {
    const { code, claim } = setup(t, { env });
    assert.equal((await code()).status, 503);
    assert.equal((await claim("AAAAAA")).status, 503);
  });
});

test("the Android app's origin may use all three routes; other origins may not", async t => {
  const { call, user, save, code, claim } = setup(t);
  const token = await user("usr_a");
  const native = { headers: { Origin: "https://localhost" } };
  for (const path of ["/api/voyage", "/api/voyage/code", "/api/voyage/claim"]) {
    const pre = await call(path, { method: "OPTIONS", ...native });
    assert.equal(pre.status, 204, path);
    assert.equal(pre.headers.get("Access-Control-Allow-Origin"), "https://localhost");
  }
  const made = await code(journey(), native);
  for (const res of [made, await claim(made.data.code, native), await save(token, {}, native), await call("/api/voyage", { token, ...native })]) {
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://localhost");
    assert.equal(res.data.ok, true);
  }
  assert.equal((await code(journey(), { headers: { Origin: "https://evil.example" } })).status, 403);
  assert.equal((await save(token, {}, { headers: { "Content-Type": "text/plain" } })).status, 415);
});

test("a database failure says 503 and nothing of the journey, code or address is logged", async t => {
  const { user, save, code, claim, env, errors } = setup(t);
  const token = await user("usr_a");
  const real = env.DB;
  env.DB = {
    ...real,
    prepare: q => /voyage(s|_codes)/.test(q)
      ? { bind: () => ({ first: async () => { throw Error("D1 is down"); }, run: async () => { throw Error("D1 is down"); } }) }
      : real.prepare(q),
  };
  for (const res of [await save(token), await code(), await claim("ABCDEF")]) assert.equal(res.status, 503);
  assert.equal(errors.mock.callCount(), 3);
  const logged = JSON.stringify(errors.mock.calls.map(c => c.arguments));
  assert.match(logged, /voyage_failed/);
  assert.doesNotMatch(logged, /secret-anchor|voyage-1|ABCDEF|203\.0\.113/);
});

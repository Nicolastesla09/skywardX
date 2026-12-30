// SKY-235: the renewed data files: the reader (app/core/live-data.js) and the writer (tools/live/run.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renew } from "../tools/live/run.mjs";
const L = createRequire(import.meta.url)("../app/core/live-data.js");

const file = (made, extra) => ({ v: 1, kind: "daily", made, ...extra });
const answer = (d) => ({ ok: true, text: async () => (typeof d === "string" ? d : JSON.stringify(d)) });

test("the newest valid copy wins; a broken or foreign one is passed over", async () => {
  L.forget();
  const copies = { a: file("2026-12-01T00:00:00Z", { n: 1 }), b: file("2026-12-30T00:00:00Z", { n: 2 }), c: "{oops", d: { v: 1, kind: "exoplanets", made: "2027-01-01T00:00:00Z" } };
  const d = await L.load("daily", { urls: ["a", "b", "c", "d"], fetchImpl: async (u) => answer(copies[u]) });
  assert.equal(d.n, 2);
});
test("no network, an error page or an unknown name give null, and a later call asks again", async () => {
  L.forget();
  let calls = 0;
  const down = async () => { calls++; throw TypeError("offline"); };
  assert.equal(await L.load("daily", { urls: ["a"], fetchImpl: down }), null);
  assert.equal(await L.load("daily", { urls: ["a"], fetchImpl: async () => ({ ok: false }) }), null);
  assert.equal(await L.load("secrets", { urls: ["a"], fetchImpl: down }), null);
  assert.equal(calls, 1);
  assert.ok(await L.load("daily", { urls: ["a"], fetchImpl: async () => answer(file("2026-12-30T00:00:00Z")) }));
});
test("within the hour it answers from memory", async () => {
  L.forget();
  let calls = 0, t = 0;
  const o = { urls: ["a"], now: () => t, fetchImpl: async () => { calls++; return answer(file("2026-12-30T00:00:00Z")); } };
  await L.load("daily", o); await L.load("daily", o); assert.equal(calls, 1);
  t = 3700000; await L.load("daily", o); assert.equal(calls, 2);
});
test("a file that fails its check, or a source that is down, leaves the old one alone", async () => {
  const dir = mkdtempSync(join(tmpdir(), "live-")), at = (d) => new Date(d), read = () => JSON.parse(readFileSync(join(dir, "daily.json"), "utf8"));
  const source = (n) => ({ build: async () => ({ n }), check: (d, old) => { if (old && d.n < old.n / 2) throw Error("shrunk"); } });
  await assert.rejects(renew("daily", { build: async () => { throw Error("down"); }, check() {} }, { dir }));
  assert.equal(existsSync(join(dir, "daily.json")), false);
  assert.equal(await renew("daily", source(10), { dir, now: at("2026-12-29") }), "written");
  await assert.rejects(renew("daily", source(3), { dir, now: at("2026-12-30") }), /shrunk/);
  assert.equal(read().n, 10);
  assert.equal(await renew("daily", source(10), { dir, now: at("2026-12-30") }), "same");
  assert.equal(read().made, "2026-12-29T00:00:00.000Z");
  assert.equal(await renew("daily", source(11), { dir, now: at("2026-12-31") }), "written");
  assert.ok(L.valid("daily", read()));
});

// SKY-014: sharing a sky photo is free for 7 days from the first open, then Pro. Nothing here can grant Pro.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../app/core/share-trial.js");

const DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 12);
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => m.set(k, v), m }; };

test("firstSeen writes once and then returns the stored time", () => {
  const s = mem();
  assert.equal(T.firstSeen(s, T0), T0);
  assert.equal(s.m.get("skyward_first_seen_v1"), String(T0));
  assert.equal(T.firstSeen(s, T0 + 3 * DAY), T0, "never overwritten");
});

test("firstSeen also works with a localStorage-shaped storage", () => {
  const m = new Map();
  const ls = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  assert.equal(T.firstSeen(ls, T0), T0);
  assert.equal(T.firstSeen(ls, T0 + DAY), T0);
});

test("garbage is replaced by now; a time in the future (clock moved back) counts as now", () => {
  for (const bad of ["abc", "", "-5", "0", "NaN"]) {
    const s = mem({ skyward_first_seen_v1: bad });
    assert.equal(T.firstSeen(s, T0), T0, "garbage " + JSON.stringify(bad));
    assert.equal(s.m.get("skyward_first_seen_v1"), String(T0));
  }
  const s = mem({ skyward_first_seen_v1: String(T0 + 30 * DAY) });
  assert.equal(T.firstSeen(s, T0), T0, "future clamps to now");
  assert.equal(T.status({ firstSeenMs: T.firstSeen(s, T0), nowMs: T0 }).daysLeft, 7);
});

test("day 0 gives 7 days; day 6.99 still allowed with 1 day left; day 7 is over", () => {
  assert.deepEqual(T.status({ firstSeenMs: T0, nowMs: T0 }), { allowed: true, daysLeft: 7, expired: false });
  assert.deepEqual(T.status({ firstSeenMs: T0, nowMs: T0 + 2 * DAY }), { allowed: true, daysLeft: 5, expired: false });
  assert.deepEqual(T.status({ firstSeenMs: T0, nowMs: T0 + 6.99 * DAY }), { allowed: true, daysLeft: 1, expired: false });
  assert.deepEqual(T.status({ firstSeenMs: T0, nowMs: T0 + 7 * DAY }), { allowed: false, daysLeft: 0, expired: true });
  assert.equal(T.status({ firstSeenMs: T0, nowMs: T0 + 400 * DAY }).expired, true);
});

test("Pro is always allowed, even long after the trial", () => {
  const r = T.status({ firstSeenMs: T0, nowMs: T0 + 100 * DAY, pro: true });
  assert.equal(r.allowed, true);
  assert.equal(r.expired, false);
});

test("a clock moved back cannot extend the trial", () => {
  assert.equal(T.status({ firstSeenMs: T0 + 5 * DAY, nowMs: T0 }).daysLeft, 7, "stored time in the future counts as now");
  assert.equal(T.status({ firstSeenMs: T0, nowMs: T0 - DAY }).allowed, true);
});

test("the earlier of the local and the store's first-seen time counts", () => {
  const now = T0 + 10 * DAY;
  assert.equal(T.status({ firstSeenMs: T0 + 9 * DAY, nativeFirstSeenMs: T0, nowMs: now }).expired, true, "app data cleared, the store still remembers");
  assert.equal(T.status({ firstSeenMs: T0, nativeFirstSeenMs: T0 + 9 * DAY, nowMs: now }).expired, true, "local is earlier");
  assert.equal(T.status({ firstSeenMs: T0 + 9 * DAY, nativeFirstSeenMs: null, nowMs: now }).daysLeft, 6);
  assert.equal(T.status({ firstSeenMs: undefined, nativeFirstSeenMs: undefined, nowMs: now }).daysLeft, 7);
});

// SKY-047: the notification feed (app/news.js) — owner posts from assets/news.json, plus the coming sky events.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const N = require("../app/news.js");
const NOW = Date.parse("2026-12-16T12:00:00Z");

test("sanitizeFeed keeps well-formed items, newest first, and drops scheduled and expired ones", () => {
  const items = N.sanitizeFeed({
    v: 1,
    items: [
      { id: "a1", date: "2026-12-10", tag: "update", title: { vi: "Cũ", en: "Old" }, body: { vi: "x", en: "x" } },
      { id: "a2", date: "2026-12-15T08:00:00Z", title: { vi: "Mới", en: "New" }, body: { vi: "y" } },
      { id: "later", date: "2027-01-05", title: { vi: "Hẹn giờ" } },
      { id: "gone", date: "2026-11-01", until: "2026-12-01", title: { vi: "Hết hạn" } },
    ],
  }, NOW);
  assert.deepEqual(items.map((i) => i.id), ["a2", "a1"]);
  assert.equal(items[0].tag, "news", "unknown or missing tag falls back to news");
  assert.equal(items[1].tag, "update");
  assert.equal(N.text(items[0].body, "en"), "y", "a missing language falls back to Vietnamese");
});

test("sanitizeFeed refuses anything that is not plain text or a whitelisted action", () => {
  const items = N.sanitizeFeed({
    items: [
      { id: "<script>", date: "2026-12-10", title: { vi: "bad id" } },
      { id: "nodate", title: { vi: "no date" } },
      { id: "notitle", date: "2026-12-10" },
      { id: "obj", date: "2026-12-10", title: { vi: { toString: 1 } } },
      { id: "ok1", date: "2026-12-10", title: { vi: "A\u0000B‮c" }, action: { type: "url", value: "javascript:alert(1)" } },
      { id: "ok2", date: "2026-12-10", title: { vi: "T" }, action: { type: "url", value: "https://example.org/x" } },
      { id: "ok3", date: "2026-12-10", title: { vi: "T" }, action: { type: "tab", value: "admin" } },
      { id: "ok4", date: "2026-12-10", title: { vi: "T" }, action: { type: "tab", value: "tuvi" } },
      { id: "ok5", date: "2026-12-10", title: { vi: "T".repeat(500) }, action: { type: "search", value: "HD 209458" } },
    ],
  }, NOW);
  assert.deepEqual(items.map((i) => i.id).sort(), ["ok1", "ok2", "ok3", "ok4", "ok5"]);
  const by = Object.fromEntries(items.map((i) => [i.id, i]));
  assert.equal(N.text(by.ok1.title, "vi"), "ABc", "control and bidi characters stripped");
  assert.equal(by.ok1.action, null, "javascript: links are dropped");
  assert.deepEqual(by.ok2.action, { type: "url", value: "https://example.org/x" });
  assert.deepEqual(N.sanitizeFeed({ items: [{ id: "h", date: "2026-12-10", title: { vi: "T" }, action: { type: "help", value: "x" } }] }, NOW)[0].action, { type: "help", value: "" }, "help opens the chat, value ignored");
  assert.equal(by.ok3.action, null, "only the app's own tabs");
  assert.deepEqual(by.ok4.action, { type: "tab", value: "tuvi" });
  // SKY-075: a post about the universe map opens the map, not whatever sky view was last used
  const mp = (v) => N.sanitizeFeed({ items: [{ id: "m", date: "2026-12-10", title: { vi: "T" }, action: { type: "map", value: v } }] }, NOW)[0].action;
  assert.deepEqual(mp("solar"), { type: "map", value: "solar" });
  assert.equal(mp("evil"), null, "only the map's own levels");
  // SKY-084: a post about Camera AR opens the camera (back or front only)
  const ar = (v) => N.sanitizeFeed({ items: [{ id: "a", date: "2026-12-10", title: { vi: "T" }, action: { type: "ar", value: v } }] }, NOW)[0].action;
  assert.deepEqual(ar("back"), { type: "ar", value: "back" });
  assert.deepEqual(ar("front"), { type: "ar", value: "front" });
  assert.equal(ar("javascript:1"), null);
  assert.ok(N.text(by.ok5.title, "vi").length <= 120);
  assert.deepEqual(N.sanitizeFeed(null, NOW), []);
  assert.deepEqual(N.sanitizeFeed({ items: "x" }, NOW), []);
});

test("fromEvents turns the next 7 days of sky events into notices; unread counts what was not seen", () => {
  const ev = [
    { id: "fullMoon:2026-12-24", kind: "fullMoon", at: NOW + 8 * 86400000, vi: "Trăng tròn", en: "Full Moon" },
    { id: "meteorPeak:2026-12-14", kind: "meteorPeak", at: NOW + 2 * 86400000, vi: "Mưa sao băng Song Tử", en: "Geminids", localVisible: true },
  ];
  const sky = N.fromEvents(ev, NOW, 7);
  assert.deepEqual(sky.map((i) => i.id), ["sky:meteorPeak:2026-12-14"]);
  assert.equal(sky[0].tag, "sky");
  assert.deepEqual(sky[0].action, { type: "event", value: String(NOW + 2 * 86400000) });
  const feed = N.sanitizeFeed({ items: [{ id: "a", date: "2026-12-15", title: { vi: "A" } }] }, NOW);
  const all = feed.concat(sky);
  assert.equal(N.unread(all, []), 2);
  const seen = N.markSeen([], all);
  assert.equal(N.unread(all, seen), 0);
  assert.deepEqual(N.parseSeen(N.serializeSeen(seen)), seen);
  assert.deepEqual(N.parseSeen("not json"), []);
  assert.ok(N.markSeen(Array.from({ length: 400 }, (_, i) => "x" + i), all).length <= 300, "the seen list stays bounded");
});

test("the shipped assets/news.json is a valid feed", () => {
  const raw = JSON.parse(readFileSync(new URL("../assets/news.json", import.meta.url), "utf8"));
  const items = N.sanitizeFeed(raw, Date.parse("2030-01-01T00:00:00Z"));
  assert.ok(items.length >= 1);
  assert.equal(items.length, raw.items.length, "every shipped item passes the sanitizer");
});

test("SKY-054: past sky events stay 30 days as missed (not unread, not announced); the action keeps the event id", () => {
  const ev = [
    { id: "meteorPeak:2026-12-14:MS_GEM", kind: "meteorPeak", at: NOW - 2 * 86400000, vi: "Mưa sao băng Song Tử", en: "Geminids" },
    { id: "fullMoon:2026-11-01", kind: "fullMoon", at: NOW - 45 * 86400000, vi: "Trăng tròn", en: "Full Moon" },
    { id: "newMoon:2026-12-16", kind: "newMoon", at: NOW + 3600000, vi: "Trăng mới", en: "New Moon" },
  ];
  const st = (e, now) => (e.at < now - 86400000 ? "missed" : e.at > now + 7200000 ? "upcoming" : "now");
  const sky = N.fromEvents(ev, NOW, 7, { pastDays: 30, status: st });
  assert.deepEqual(sky.map((i) => [i.id, i.status]), [["sky:newMoon:2026-12-16", "now"], ["sky:meteorPeak:2026-12-14:MS_GEM", "missed"]]);
  assert.deepEqual(sky[1].action, { type: "event", value: String(NOW - 2 * 86400000), ev: "meteorPeak:2026-12-14:MS_GEM" });
  assert.equal(N.unread(sky, []), 1, "a missed event is never counted as new");
  const T = require("../app/notify.js");
  assert.equal(T.pickNews(sky.filter((i) => i.status === "missed"), [], []).item, null, "and never pops a banner");
});

import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const S = require("../app/core/snap-caption.js");

const MS = Date.UTC(2026, 11, 13, 18, 50);   // 14/12/2026 01:50 in Ho Chi Minh City

test("SKY-078: the caption names the moment, the time where you are, and the place only when asked", () => {
  const c = S.caption({ title: "⏪ Cực điểm mưa sao băng Geminids (Song Tử)", ms: MS, tz: "Asia/Ho_Chi_Minh", lang: "vi", place: "TP.HCM", withPlace: true });
  assert.equal(c.title, "Cực điểm mưa sao băng Geminids (Song Tử)", "the bar's ⏪/🔴/🔭 marker is not part of the photo");
  assert.equal(c.line, "14/12/2026 · 01:50 · TP.HCM");
  assert.equal(c.brand, "SkyWardX");
  assert.equal(S.caption({ title: "x", ms: MS, tz: "Asia/Ho_Chi_Minh", lang: "vi", place: "TP.HCM", withPlace: false }).line, "14/12/2026 · 01:50");
  assert.equal(S.caption({ title: "", ms: MS, tz: "Asia/Ho_Chi_Minh", lang: "en", place: "" , withPlace: true }).title, "The night sky");
  assert.equal(S.caption({ title: "", ms: MS, tz: "Asia/Ho_Chi_Minh", lang: "vi", place: "", withPlace: true }).title, "Bầu trời đêm");
  assert.equal(S.caption({ title: "a".repeat(200), ms: MS, tz: "UTC", lang: "vi" }).title.length <= 80, true, "a long title is cut");
  assert.equal(S.caption({ title: "x", ms: MS, tz: "Not/AZone", lang: "vi" }).line, "13/12/2026 · 18:50", "an unknown zone falls back to UTC");
});

test("SKY-078: the place goes on the photo by default only for a city picked from the list, never for GPS or an address", () => {
  assert.equal(S.placeByDefault("preset"), true);
  for (const src of ["gps", "address", "map", "custom", undefined, ""]) assert.equal(S.placeByDefault(src), false, String(src));
});

test("SKY-078: the file name is the moment, safe on every system", () => {
  assert.equal(S.fileName(MS, "Asia/Ho_Chi_Minh"), "skywardx-2026-12-14-0150.png");
  assert.match(S.fileName(NaN, "UTC"), /^skywardx-\d{4}-\d{2}-\d{2}-\d{4}\.png$/);
});

// SKY-048: phone-style notifications when the user allows them (app/notify.js)
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../app/notify.js");
const H = 3600000, DAY = 86400000;
const NOW = Date.parse("2026-12-16T05:00:00Z");   // 12:00 in Vietnam (UTC+7)
const VN = 420;

test("planReminders: an hour before eclipses and oppositions, 20:00 local on the evening of a meteor peak; not moon phases, not invisible ones", () => {
  const ev = [
    { id: "lunarEclipse:2026-12-20", kind: "lunarEclipse", at: NOW + 4 * DAY, vi: "Nguyệt thực toàn phần", en: "Total lunar eclipse", localVisible: true },
    { id: "solarEclipse:2026-12-21", kind: "solarEclipse", at: NOW + 5 * DAY, vi: "Nhật thực", en: "Solar eclipse", localVisible: false },
    { id: "meteorPeak:2026-12-22", kind: "meteorPeak", at: Date.parse("2026-12-22T01:00:00Z"), vi: "Mưa sao băng Ursids", en: "Ursids", localVisible: true },
    { id: "fullMoon:2026-12-24", kind: "fullMoon", at: NOW + 8 * DAY, vi: "Trăng tròn", en: "Full Moon" },
    { id: "opposition:2027-01-02:Mars", kind: "opposition", at: NOW + 17 * DAY, vi: "Sao Hỏa xung đối", en: "Mars at opposition" },
    { id: "elongation:2027-03-01:Venus", kind: "elongation", at: NOW + 75 * DAY, vi: "Sao Kim", en: "Venus" },
  ];
  const r = T.planReminders(ev, NOW, { tzOffsetMin: VN, lang: "vi" });
  assert.deepEqual(r.map((x) => x.key), ["lunarEclipse:2026-12-20", "meteorPeak:2026-12-22", "opposition:2027-01-02:Mars"]);
  assert.equal(r[0].at, NOW + 4 * DAY - H);
  // the peak is 08:00 VN on the 22nd: remind at 20:00 VN the evening before (21st, 13:00 UTC)
  assert.equal(new Date(r[1].at).toISOString(), "2026-12-21T13:00:00.000Z");
  assert.match(r[0].title, /Nguyệt thực/);
  assert.match(r[0].body, /1 giờ nữa/);
  assert.ok(r.every((x) => Number.isInteger(x.id) && x.id > 0 && x.id < 2 ** 31), "plugin ids are positive 31-bit ints");
  assert.equal(new Set(r.map((x) => x.id)).size, r.length);
  assert.equal(T.planReminders(ev, NOW, { tzOffsetMin: VN, lang: "en" })[0].title.includes("lunar"), true);
});

test("planReminders skips reminders already in the past and stays within the window", () => {
  const ev = [
    { id: "lunarEclipse:soon", kind: "lunarEclipse", at: NOW + 20 * 60000, vi: "x", en: "x", localVisible: true },
    { id: "lunarEclipse:far", kind: "lunarEclipse", at: NOW + 40 * DAY, vi: "y", en: "y", localVisible: true },
  ];
  assert.deepEqual(T.planReminders(ev, NOW, { tzOffsetMin: VN, days: 30 }), []);
  assert.deepEqual(T.planReminders(null, NOW, {}), []);
});

test("pickNews: one notice per check, the newest post neither seen nor already announced; the rest count as announced", () => {
  const feed = [
    { id: "c", at: 3, title: { vi: "C" } },
    { id: "b", at: 2, title: { vi: "B" } },
    { id: "a", at: 1, title: { vi: "A" } },
  ];
  let p = T.pickNews(feed, [], []);
  assert.equal(p.item.id, "c");
  assert.deepEqual(p.announced.slice(0, 3).sort(), ["a", "b", "c"]);
  p = T.pickNews(feed, [], p.announced);
  assert.equal(p.item, null, "nothing twice");
  p = T.pickNews([{ id: "d", at: 4, title: { vi: "D" } }].concat(feed), ["d"], ["a", "b", "c"]);
  assert.equal(p.item, null, "already read in the tab");
  assert.deepEqual(T.parseList("{bad"), []);
  assert.equal(T.idOf("x"), T.idOf("x"));
});

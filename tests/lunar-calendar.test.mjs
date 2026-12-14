import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const L = require("../app/astronomy/lunar-calendar.js");
const lunar = iso => { const [y, m, d] = iso.split("-").map(Number); return L.convertSolar2Lunar(d, m, y, 7); };

// Vietnamese Tết (lunar 1/1, UTC+7). Verified against the in-app implementation on 2026-12-14.
const TET = ["1985-01-21", "2000-02-05", "2001-01-24", "2002-02-12", "2003-02-01", "2004-01-22", "2005-02-09",
  "2006-01-29", "2007-02-17", "2008-02-07", "2009-01-26", "2010-02-14", "2011-02-03", "2012-01-23", "2013-02-10",
  "2014-01-31", "2015-02-19", "2016-02-08", "2017-01-28", "2018-02-16", "2019-02-05", "2020-01-25", "2021-02-12",
  "2022-02-01", "2023-01-22", "2024-02-10", "2025-01-29", "2026-02-17", "2027-02-06", "2028-01-26", "2029-02-13",
  "2030-02-02"];

test("Tết dates 1985 and 2000-2030 (UTC+7)", () => {
  for (const iso of TET) {
    assert.deepEqual(lunar(iso), { day: 1, month: 1, year: Number(iso.slice(0, 4)), leap: 0 }, iso);
  }
});

test("UTC+7 differs from China (UTC+8) on 1985 and 2030", () => {
  assert.deepEqual(lunar("1985-01-20"), { day: 30, month: 12, year: 1984, leap: 0 });
  assert.deepEqual(lunar("2030-02-03"), { day: 2, month: 1, year: 2030, leap: 0 });
});

test("first day of each leap month 2001-2028", () => {
  const LEAP = [["2001-05-23", 4], ["2004-03-21", 2], ["2006-08-24", 7], ["2009-06-23", 5], ["2012-05-21", 4],
    ["2014-10-24", 9], ["2017-07-23", 6], ["2020-05-23", 4], ["2023-03-22", 2], ["2025-07-25", 6], ["2028-06-23", 5]];
  for (const [iso, month] of LEAP) {
    assert.deepEqual(lunar(iso), { day: 1, month, year: Number(iso.slice(0, 4)), leap: 1 }, iso);
  }
});

test("ordinary dates", () => {
  assert.deepEqual(lunar("2023-04-21"), { day: 2, month: 3, year: 2023, leap: 0 });
  assert.deepEqual(lunar("2000-01-01"), { day: 25, month: 11, year: 1999, leap: 0 });
});

test("index.html uses SkyLunar and the service worker caches it", () => {
  const html = read("index.html");
  assert.ok(!html.includes("function getNewMoonDay("), "algorithm must live only in the module");
  assert.ok(html.includes("window.SkyLunar.convertSolar2Lunar("), "index.html delegates to SkyLunar");
  assert.ok(html.includes('<script src="./app/astronomy/lunar-calendar.js"></script>'));
  assert.ok(read("sw.js").includes("./app/astronomy/lunar-calendar.js"));
});

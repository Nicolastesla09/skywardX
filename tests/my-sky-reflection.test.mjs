import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../assets/vendor/astronomy.browser.min.js");
const MS = require("../app/astronomy/my-star.js");
const R = require("../assets/my-sky/reflection.js");

test("SKY-208: wrap180 and computeAspects return [] when no aspect falls inside orb (zero fake fallback)", () => {
  assert.equal(R.wrap180(359), -1);
  assert.equal(R.wrap180(-359), 1);
  assert.equal(R.wrap180(180), 180);

  // 22° separation is outside 0±8, 60±6, 90±7, 120±7, 180±8
  const none = R.computeAspects(
    [{ id: "Jupiter", lon: 10 }],
    [{ id: "Sun", lon: 32 }]
  );
  assert.deepEqual(none, [], "must return empty array — never fabricate Jupiter-Sun 120°");

  // Exact trine 120° and tight conjunction across 359°/1° wrap
  const found = R.computeAspects(
    [{ id: "Sun", lon: 359 }, { id: "Jupiter", lon: 120 }],
    [{ id: "Moon", lon: 1 }, { id: "Venus", lon: 0 }]
  );
  assert.ok(found.some((h) => h.aId === "Sun" && h.bId === "Moon" && h.aspect.ang === 0 && Math.abs(h.orb - 2) < 1e-6));
  assert.ok(found.some((h) => h.aId === "Jupiter" && h.bId === "Venus" && h.aspect.ang === 120 && Math.abs(h.orb - 0) < 1e-6));
  assert.ok(found[0].orb <= found[1].orb, "sorted deterministically by orb ascending");
});

test("SKY-208 Checkpoint B: Profile A Sun tropical Capricorn vs real constellation Sgr, layer toggles do not move sky", () => {
  const birthMs = Date.UTC(2000, 0, 10, 3, 30, 0);
  const obsA = { lat: 10.8231, lon: 106.6297 };
  const wBefore = MS.where(A, "Sun", birthMs, obsA);
  const lon = MS.eclLon(A, "Sun", birthMs, false);
  assert.ok(Math.abs(lon - 289.18) < 0.25);
  assert.equal(MS.SIGNS[MS.sunSign(A, birthMs)].en, "Capricorn");
  assert.equal(wBefore.con.symbol, "Sgr");

  const rAstro = R.buildEventReflection({
    lang: "en",
    bodyId: "Sun",
    cursorMs: birthMs,
    nowMs: birthMs,
    layers: { astronomy: true, vietnamese: false, western: false },
    bodyWhere: wBefore,
    signName: "♑ Capricorn",
  });
  const rBoth = R.buildEventReflection({
    lang: "en",
    bodyId: "Sun",
    cursorMs: birthMs,
    nowMs: birthMs,
    layers: { astronomy: true, vietnamese: true, western: true },
    bodyWhere: wBefore,
    signName: "♑ Capricorn",
  });
  assert.equal(rAstro.traditions.length, 0);
  assert.equal(rBoth.traditions.length, 2);
  assert.equal(rAstro.disclaimer, R.DISCLAIMER.en);

  const wAfter = MS.where(A, "Sun", birthMs, obsA);
  assert.equal(wAfter.ra, wBefore.ra);
  assert.equal(wAfter.dec, wBefore.dec);
  assert.equal(wAfter.alt, wBefore.alt);
});

test("SKY-208: Distinct prompt copy across topics, Today vs At this moment, lunar node safety", () => {
  const now = Date.UTC(2026, 11, 27, 12, 0, 0);
  const prompts = new Set(
    R.TOPICS.map((topic) =>
      R.buildEventReflection({ lang: "en", bodyId: "Mercury", event: { kind: "station", dir: "retro" }, topic, nowMs: now, cursorMs: now }).promptText
    )
  );
  assert.equal(prompts.size, R.TOPICS.length, "each topic must provide distinct prompt copy");

  const pNow = R.buildEventReflection({ lang: "en", bodyId: "Mercury", nowMs: now, cursorMs: now });
  const pLater = R.buildEventReflection({ lang: "en", bodyId: "Mercury", nowMs: now, cursorMs: now + 10 * 86400e3 });
  assert.equal(pNow.promptTitle, "Today's prompt");
  assert.equal(pLater.promptTitle, "At this moment");

  const nodeRefl = R.buildEventReflection({ lang: "vi", bodyId: "NorthNode", nowMs: now, cursorMs: now, layers: { astronomy: true, vietnamese: true, western: false } });
  assert.match(nodeRefl.skyText, /không nhìn thấy bằng mắt thường/i);
});

test("SKY-208: Tet transition banner detects Cuu Dieu year-star change without auto-jumping target", () => {
  const Lunar = require("../app/astronomy/lunar-calendar.js");
  const birthMs = Date.UTC(2000, 0, 10, 3, 30, 0);
  const beforeTet = Date.UTC(2027, 0, 15, 0, 0, 0);
  const afterTet = Date.UTC(2027, 1, 25, 0, 0, 0);
  const tet = R.detectTetTransition(MS, birthMs, "male", beforeTet, afterTet, "vi", Lunar);
  assert.ok(tet, "crossing Tet lunar new year should emit a transition notice");
  assert.ok(tet.toYear > tet.fromYear);
  assert.match(tet.message, /Mục tiêu hiện tại vẫn giữ nguyên/);

  const sameYear = R.detectTetTransition(MS, birthMs, "male", beforeTet, beforeTet + 3 * 86400e3, "vi", Lunar);
  assert.equal(sameYear, null);
});

test("SKY-208: index.html has removed the fake Jupiter-Sun 120° fallback", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /hits\[0\]\s*\|\|\s*\{\s*tk:\s*"Jupiter"/);
});

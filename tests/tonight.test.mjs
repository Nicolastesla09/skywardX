// SKY-039: tonight's sky for one place. Reference values computed with the vendored Astronomy Engine.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../app/astronomy/tonight.js");
const ctx = { window: {}, console };
ctx.self = ctx.window;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
const A = ctx.Astronomy || ctx.window.Astronomy;

const HCMC = { lat: 10.8231, lon: 106.6297 };
const near = (ms, iso, min = 15) => ms != null && Math.abs(ms - Date.parse(iso)) <= min * 60000;

test("Ho Chi Minh City, evening of 2026-12-15: Sun, Moon and the planets that are up", () => {
  const r = T.tonight(A, HCMC, Date.parse("2026-12-15T05:00:00Z")); // 12:00 local
  assert.equal(r.polar, null);
  assert.ok(near(r.sunset, "2026-12-15T10:33:25Z", 2), "sunset");
  assert.ok(near(r.duskCivil, "2026-12-15T10:56:00Z", 3), "civil dusk");
  assert.ok(near(r.darkStart, "2026-12-15T11:48:56Z", 2), "dark start");
  assert.ok(near(r.darkEnd, "2026-12-15T21:48:29Z", 2), "dark end");
  assert.ok(near(r.sunrise, "2026-12-15T23:04:00Z", 2), "sunrise");
  assert.equal(r.moon.phaseKey, "waxingCrescent");
  assert.ok(Math.abs(r.moon.illum - 30.6) < 0.5);
  assert.ok(near(r.moon.set, "2026-12-15T15:37:00Z", 3), "moonset");
  assert.ok(near(r.moon.rise, "2026-12-16T04:09:00Z", 3), "moonrise");
  const ids = r.planets.map(p => p.id);
  assert.deepEqual(ids, ["Saturn", "Jupiter", "Mars", "Venus"], "sorted by first visible time; Mercury is not up");
  const by = Object.fromEntries(r.planets.map(p => [p.id, p]));
  assert.ok(near(by.Saturn.from, "2026-12-15T10:56:00Z") && near(by.Saturn.to, "2026-12-15T17:06:00Z"));
  assert.ok(near(by.Jupiter.from, "2026-12-15T15:46:00Z") && near(by.Venus.from, "2026-12-15T20:36:00Z"));
  assert.ok(by.Venus.mag < -4 && by.Saturn.bestAlt >= 75);
  assert.equal(T.PHASE_KEYS.length, 8);
  for (const p of r.planets) assert.ok(typeof p.dir8 === "string" && p.from <= p.to && Number.isInteger(p.bestAlt));
});

test("opened at 01:00 local, the report is for the night in progress", () => {
  const r = T.tonight(A, HCMC, Date.parse("2026-12-15T18:00:00Z")); // 01:00 on 16 Dec local
  assert.ok(near(r.duskCivil, "2026-12-15T10:56:00Z", 3));
  assert.ok(r.dawnCivil > Date.parse("2026-12-15T18:00:00Z"));
});

test("polar night in Tromsø and midnight sun in Svalbard do not throw", () => {
  const n = T.tonight(A, { lat: 69.65, lon: 18.96 }, Date.parse("2026-12-15T12:00:00Z"));
  assert.equal(n.polar, "night");
  assert.equal(n.sunrise, null);
  assert.equal(n.sunset, null);
  assert.ok(near(n.duskCivil, "2026-12-15T12:53:41Z", 3), "civil twilight still happens");
  const d = T.tonight(A, { lat: 78.22, lon: 15.65 }, Date.parse("2026-06-21T12:00:00Z"));
  assert.equal(d.polar, "day");
  assert.deepEqual(d.planets, []);
});

test("a 35%-lit Moon is a crescent, not a half Moon; quarter names only within ±6° of the exact phase", () => {
  assert.equal(T.phaseKeyOf(79), "waxingCrescent");
  assert.equal(T.phaseKeyOf(90), "firstQuarter");
  assert.equal(T.phaseKeyOf(95.9), "firstQuarter");
  assert.equal(T.phaseKeyOf(97), "waxingGibbous");
  assert.equal(T.phaseKeyOf(180), "full");
  assert.equal(T.phaseKeyOf(359), "new");
  assert.equal(T.phaseKeyOf(3), "new");
  assert.equal(T.phaseKeyOf(200), "waningGibbous");
  assert.equal(T.phaseKeyOf(270), "lastQuarter");
  assert.equal(T.phaseKeyOf(300), "waningCrescent");
});

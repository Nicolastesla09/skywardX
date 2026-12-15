// SKY-039: coming sky events. Eclipse dates match the published 2026–27 eclipses; the rest were computed with
// the vendored Astronomy Engine.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const E = require("../app/astronomy/sky-events.js");
const ctx = { window: {}, console };
ctx.self = ctx.window;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
const A = ctx.Astronomy || ctx.window.Astronomy;

const HCMC = { lat: 10.8231, lon: 106.6297 };
const Y2026 = Date.UTC(2026, 0, 1);
const SHOWERS = [{ id: "MS_GEM", nameVi: "Geminids (Song Tử)", nameEn: "Geminids", peakMd: [12, 14], zhr: 150 }];
const on = (ev, kind, iso, h = 2) => ev.find(e => e.kind === kind && Math.abs(e.at - Date.parse(iso)) <= h * 3600e3);

test("2026 eclipses match the published dates and say whether Ho Chi Minh City sees them", () => {
  const ev = E.upcoming(A, HCMC, Y2026, 365, []);
  const t = on(ev, "lunarEclipse", "2026-03-03T11:33:40Z");
  assert.ok(t && t.detail.type === "total" && t.localVisible === true && t.vi === "Nguyệt thực toàn phần");
  const p = on(ev, "lunarEclipse", "2026-08-28T04:12:49Z");
  assert.ok(p && p.detail.type === "partial" && p.localVisible === false);
  assert.equal(on(ev, "solarEclipse", "2026-02-17T12:11:54Z")?.detail.type, "annular");
  const s = on(ev, "solarEclipse", "2026-08-12T17:45:47Z");
  assert.ok(s && s.detail.type === "total" && s.localVisible === false);
});

test("a partial solar eclipse seen from Ho Chi Minh City carries its obscuration", () => {
  const ev = E.upcoming(A, HCMC, Date.UTC(2027, 6, 1), 60, []);
  const s = on(ev, "solarEclipse", "2027-08-02T10:06:35Z");
  assert.ok(s && s.localVisible === true && Math.abs(s.detail.obscuration - 0.129) < 0.01);
});

test("moons, oppositions, elongations and meteor peaks in 2026", () => {
  const ev = E.upcoming(A, HCMC, Y2026, 365, SHOWERS);
  assert.ok(on(ev, "fullMoon", "2026-12-24T01:28:00Z", 1));
  assert.ok(on(ev, "newMoon", "2026-12-09T00:52:00Z", 1));
  assert.equal(on(ev, "opposition", "2026-01-10T12:00:00Z", 24)?.body, "Jupiter");
  assert.equal(on(ev, "opposition", "2026-10-04T12:00:00Z", 24)?.body, "Saturn");
  assert.equal(ev.filter(e => e.kind === "opposition" && e.body === "Mars").length, 0, "Mars opposition is 2027-02-19");
  const m = on(ev, "elongation", "2026-02-19T12:00:00Z", 24);
  assert.ok(m && m.body === "Mercury" && m.detail.visibility === "evening");
  const g = ev.find(e => e.kind === "meteorPeak");
  assert.ok(g && new Date(g.at).toISOString().startsWith("2026-12-14") && Number.isInteger(g.detail.moonIllum));
  assert.ok(ev.every((e, i) => i === 0 || ev[i - 1].at <= e.at), "sorted");
  assert.equal(new Set(ev.map(e => e.id)).size, ev.length, "ids are unique");
  for (const e of ev) assert.ok(e.vi && e.en, e.id);
});

test("a 400-day span is computed quickly", () => {
  const t0 = performance.now();
  E.upcoming(A, HCMC, Y2026, 400, SHOWERS);
  assert.ok(performance.now() - t0 < 1500);
});

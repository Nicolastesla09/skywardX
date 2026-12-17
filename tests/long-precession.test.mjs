// SKY-057: long-term precession (Vondrák, Capitaine & Wallace 2011, as ERFA eraLtpecl / eraLtpequ).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../app/astronomy/long-precession.js");

test("pole vectors match ERFA's own test values (t_erfa_c.c)", () => {
  const e = L.eclPole(-1500);
  assert.ok(Math.abs(e[0] - 0.4768625676477096525e-3) < 1e-13);
  assert.ok(Math.abs(e[1] - -0.4052259533091875112) < 1e-13);
  assert.ok(Math.abs(e[2] - 0.9142164401096448012) < 1e-13);
  const q = L.equPole(-2500);
  assert.ok(Math.abs(q[0] - -0.3586652560237326659) < 1e-13);
  assert.ok(Math.abs(q[1] - -0.1996978910771128475) < 1e-13);
  assert.ok(Math.abs(q[2] - 0.9118552442250819624) < 1e-13);
});

test("obliquity of date: 23.439° at J2000, larger in 1600, smaller in 2400, within 22–24.6° over ±26,000 years", () => {
  assert.ok(Math.abs(L.obliquity(2000) - 23.4393) < 0.001, String(L.obliquity(2000)));
  assert.ok(L.obliquity(1600) > 23.48 && L.obliquity(1600) < 23.51, String(L.obliquity(1600)));
  assert.ok(L.obliquity(2400) > 23.37 && L.obliquity(2400) < 23.40, String(L.obliquity(2400)));
  for (let y = -26000; y <= 26000; y += 500) {
    const o = L.obliquity(y);
    assert.ok(o > 22 && o < 24.6, y + ": " + o);
  }
});

test("the spin axis goes once round its cone in roughly 25,000–26,000 years", () => {
  const ang = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180 / Math.PI;
  const p0 = L.eclAxes(2000), p1 = L.eclAxes(2000 + 25772 / 2);
  assert.ok(ang(p0.spin, p1.spin) > 40, "half a turn: across the cone (~2 × 23°)");
  // relative to the fixed J2000 ecliptic the cone is not closed (the ecliptic itself moves): the axis comes back within ~1.5°
  let best = { d: 99, y: 0 };
  for (let y = 22000; y <= 29000; y += 50) { const d = ang(p0.spin, L.eclAxes(2000 + y).spin); if (d < best.d) best = { d, y }; }
  assert.ok(best.d < 1.5 && best.y > 24000 && best.y < 26500, JSON.stringify(best));
  // ecliptic J2000 frame: the precession axis starts at the ecliptic pole and stays within a few degrees of it
  assert.ok(ang(p0.prec, [0, 0, 1]) < 1e-3);
  assert.ok(ang(p1.prec, [0, 0, 1]) < 5);
  assert.ok(Math.abs(p1.obl - L.obliquity(2000 + 25772 / 2)) < 1e-9);
});

test("pole star through history: Thuban for the pyramids, Polaris now, Errai, Alderamin, Vega", () => {
  const at = (y) => L.poleStar(y);
  assert.equal(at(-2800).id, "Thuban"); assert.ok(at(-2800).sepDeg < 1, JSON.stringify(at(-2800)));
  assert.equal(at(2000).id, "Polaris"); assert.ok(Math.abs(at(2000).sepDeg - 0.74) < 0.05, JSON.stringify(at(2000)));
  assert.equal(at(2100).id, "Polaris"); assert.ok(at(2100).sepDeg < 0.5);
  assert.equal(at(4000).id, "Errai");
  assert.equal(at(7500).id, "Alderamin");
  assert.equal(at(13600).id, "Vega"); assert.ok(at(13600).sepDeg < 6, JSON.stringify(at(13600)));
  assert.equal(at(13600).near, true);
  const gap = at(-8000);   // no bright star close to the pole then
  assert.ok(gap.id && Number.isFinite(gap.sepDeg));
  assert.equal(gap.near, gap.sepDeg <= L.NEAR_DEG);
});

test("year helpers: epoch from milliseconds, clamp to the model's ±200,000-year range", () => {
  assert.ok(Math.abs(L.epochOf(Date.UTC(2000, 0, 1, 12)) - 2000) < 1e-6);
  assert.equal(L.clampYear(-1e9), -200000);
  assert.equal(L.clampYear(3e5), 200000);
});

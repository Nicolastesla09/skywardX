import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const C = require("../app/physics/lab-controls.js");

test("rapidity and beta round-trip", () => {
  for (const b of [0, 0.1, 0.6, 0.85, 0.99, 0.999, 0.9999]) {
    assert.ok(Math.abs(C.betaFromRapidity(C.rapidityFromBeta(b)) - b) < 1e-12, String(b));
  }
  assert.ok(Math.abs(C.RAPIDITY_MAX - 4.9517) < 1e-4);
  assert.equal(C.betaFromRapidity(-1), 0);
  assert.ok(C.betaFromRapidity(50) < 1);
});

test("rapidity slider resolves near c far better than a linear beta slider", () => {
  const step = 0.001;
  const dBeta = C.betaFromRapidity(C.RAPIDITY_MAX) - C.betaFromRapidity(C.RAPIDITY_MAX - step);
  assert.ok(dBeta < 1e-6, String(dBeta));
});

test("numeric input parser", () => {
  const ok = { "0.85": 0.85, "0,85": 0.85, " 4.3e6 ": 4.3e6, "4,3e6": 4.3e6, "4.3×10^6": 4.3e6, "4.3x10^6": 4.3e6, "4.3·10^-3": 4.3e-3, "10": 10 };
  for (const [s, v] of Object.entries(ok)) assert.ok(Math.abs(C.parseNumberInput(s) - v) < Math.abs(v) * 1e-12, s);
  for (const s of ["", "abc", "1.2.3", "e5", "4.3×10^"]) assert.ok(Number.isNaN(C.parseNumberInput(s)), s);
});

test("model assumptions exist for each lab tab in both languages", () => {
  for (const tab of ["spectrum", "relativity", "bh"]) {
    const a = C.MODEL_ASSUMPTIONS[tab];
    assert.ok(a.vi.length >= 3 && a.vi.length === a.en.length, tab);
    for (const line of [...a.vi, ...a.en]) assert.ok(typeof line === "string" && line.length > 10, tab);
  }
});

// Typed values: the slider moves to the nearest position, the exact value is kept when the
// slider (after Pro gating) still sits on it.
test("planTypedInput: exact typed values survive slider rounding", () => {
  const beta = { min: 0, max: 4.9517, step: 0.001 };
  const toRap = (b) => (b >= 0 && b < 1 ? C.rapidityFromBeta(b) : NaN);

  const p1 = C.planTypedInput("0.9999", toRap, beta);
  assert.equal(p1.ok, true);
  assert.equal(p1.inRange, true, "0.9999 sits just past the rounded max");
  assert.equal(p1.sliderValue, 4.9517);
  assert.equal(C.keepExactValue(p1, 4.9517, beta.step), true);

  const p2 = C.planTypedInput("0,6", toRap, beta);
  assert.equal(p2.value, 0.6);
  assert.equal(C.keepExactValue(p2, p2.sliderValue, beta.step), true);
  // Explorer gating snaps the slider back to beta 0.85: the typed value must not be kept
  assert.equal(C.keepExactValue(p2, C.rapidityFromBeta(0.85), beta.step), false);

  const mass = { min: -20, max: 10, step: 0.2 };
  const p3 = C.planTypedInput("1e12", (m) => (m > 0 ? Math.log10(m) : NaN), mass);
  assert.equal(p3.inRange, false);
  assert.equal(p3.sliderValue, 10);
  assert.equal(C.keepExactValue(p3, 10, mass.step), false, "out-of-range values clamp, not kept");

  const p4 = C.planTypedInput("4,3×10^6", (m) => (m > 0 ? Math.log10(m) : NaN), mass);
  assert.equal(p4.value, 4.3e6);
  assert.equal(C.keepExactValue(p4, 6.6, mass.step), true);

  assert.equal(C.planTypedInput("abc", toRap, beta).ok, false);
  assert.equal(C.planTypedInput("1.5", toRap, beta).ok, false, "beta >= 1 is invalid");
});

test("index.html uses planTypedInput/keepExactValue for typed lab values", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /planTypedInput\(e\.target\.value, \(x\) => toSlider\(x, C\), sl\)/);
  assert.match(html, /keepExactValue\(plan, Number\(sl\.value\), Number\(sl\.step \|\| 0\)\)/);
});

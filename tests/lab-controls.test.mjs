import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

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

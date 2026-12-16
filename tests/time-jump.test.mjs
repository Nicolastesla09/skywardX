import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const TJ = require("../app/time-jump.js");

const MIN = Date.UTC(1600, 0, 1), MAX = Date.UTC(2400, 0, 1);
const T0 = Date.UTC(2026, 11, 16, 13, 43); // 16/12/2026 20:43 VN

test("SKY-050: jump keeps the clock time for months, years and centuries", () => {
  assert.equal(TJ.jump(T0, 3, "hour", MIN, MAX).ms, T0 + 3 * 3600e3);
  assert.equal(TJ.jump(T0, -2, "day", MIN, MAX).ms, T0 - 2 * 86400e3);
  assert.equal(TJ.jump(T0, 1, "month", MIN, MAX).ms, Date.UTC(2027, 0, 16, 13, 43));
  assert.equal(TJ.jump(T0, -100, "year", MIN, MAX).ms, Date.UTC(1926, 11, 16, 13, 43));
  assert.equal(TJ.jump(T0, 2, "century", MIN, MAX).ms, Date.UTC(2226, 11, 16, 13, 43));
  // 31 Jan + 1 month lands on the last day of February, not in March
  assert.equal(TJ.jump(Date.UTC(2027, 0, 31, 5), 1, "month", MIN, MAX).ms, Date.UTC(2027, 1, 28, 5));
  // 29 Feb + 1 year → 28 Feb
  assert.equal(TJ.jump(Date.UTC(2028, 1, 29), 1, "year", MIN, MAX).ms, Date.UTC(2029, 1, 28));
});

test("SKY-050: jump clamps to the 1600–2400 calendar and rejects junk", () => {
  const r = TJ.jump(T0, -5, "century", MIN, MAX);
  assert.equal(r.ms, MIN); assert.equal(r.clamped, true);
  assert.equal(TJ.jump(T0, 9, "century", MIN, MAX).ms, MAX);
  assert.equal(TJ.jump(T0, 0, "day", MIN, MAX), null);
  assert.equal(TJ.jump(T0, NaN, "day", MIN, MAX), null);
  assert.equal(TJ.jump(T0, 1, "eon", MIN, MAX), null);
  assert.equal(TJ.jump(T0, 1e7, "year", MIN, MAX).ms, MAX);
});

test("SKY-050: custom speed in simulated seconds per real second", () => {
  assert.deepEqual(TJ.rate(5, "year"), { rate: 5 * 31557600, dir: 1, capped: false });
  assert.deepEqual(TJ.rate(-2, "hour"), { rate: 7200, dir: -1, capped: false });
  assert.equal(TJ.rate(1, "minute").rate, 60);
  const big = TJ.rate(50, "century");
  assert.equal(big.capped, true); assert.equal(big.rate, TJ.MAX_RATE);
  assert.equal(TJ.MAX_RATE, 100 * 31557600);
  assert.equal(TJ.rate(0, "day"), null);
  assert.equal(TJ.rate("x", "day"), null);
  assert.equal(TJ.rate(1, "bogus"), null);
  assert.equal(TJ.rate(0.001, "minute").rate, 1); // never slower than real time
});

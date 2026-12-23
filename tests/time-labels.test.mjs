import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const T = createRequire(import.meta.url)("../app/ui/time-transport.js");

test("a calendar year reads as one: no thousands separator below 10,000, TCN/BC for the past", () => {
  assert.equal(T.calendarYear(2026, "vi"), "2026");
  assert.equal(T.calendarYear(-1999, "vi"), "2000 TCN");
  assert.equal(T.calendarYear(-1999, "en"), "2000 BC");
  assert.equal(T.calendarYear(0, "en"), "1 BC");
  assert.equal(T.calendarYear(9999, "en"), "9999");
  assert.equal(T.calendarYear(12026, "vi"), "12.026");
  assert.equal(T.calendarYear(102026, "en"), "102,026");
});

test("the title of the time sheet", () => {
  assert.equal(T.yearText("millennia", 0, "vi", 2026), "Năm 2026");
  assert.equal(T.yearText("millennia", 0, "en", 2026), "2026");
  assert.equal(T.yearText("millennia", -4025, "vi", 2026), "2000 TCN");
  assert.equal(T.yearText("cosmic", 6.6e6, "vi", 2026), "+6,6 triệu năm");
  assert.equal(T.yearText("cosmic", 0, "en", 2026), "Now");
  assert.equal(T.signedYears(2183, "vi"), "+2.183 năm");
  assert.equal(T.signedYears(-2183, "en"), "−2,183 yr");
});

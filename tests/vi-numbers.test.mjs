// SKY-152: numbers in Vietnamese text use the Vietnamese marks (1.344 năm ánh sáng, 2,54 triệu năm ánh sáng).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const cut = (name) => { const a = html.indexOf("      function " + name + "("); assert.ok(a > 0, name); return html.slice(a, html.indexOf("\n      }\n", a) + 9); };
const oneLine = (name) => { const a = html.indexOf("      function " + name + "("); assert.ok(a > 0, name); return html.slice(a, html.indexOf("\n", a) + 1); };
const src = cut("viNumbers") + '\nconst numbersFor = (text, lang) => (lang === "en" ? text : viNumbers(text));\n'
  + ["formatDistance", "formatLookbackTime", "formatTravelTimes"].map((n) => oneLine(n) + cut(n + "Raw")).join("\n");
const F = new Function(src + "\nreturn { viNumbers, formatDistance, formatLookbackTime, formatTravelTimes };")();

test("English marks become Vietnamese ones; text that is already Vietnamese is left alone", () => {
  for (const [a, b] of [
    ["1,344 năm ánh sáng", "1.344 năm ánh sáng"], ["163,000 năm ánh sáng", "163.000 năm ánh sáng"], ["1,234,567 km", "1.234.567 km"],
    ["2.54 triệu năm ánh sáng", "2,54 triệu năm ánh sáng"], ["11.0 năm ánh sáng", "11,0 năm ánh sáng"], ["0.048 AU quanh Proxima", "0,048 AU quanh Proxima"], ["0.0485 AU", "0,0485 AU"],
    ["26.700 năm ánh sáng", "26.700 năm ánh sáng"], ["10,8 tỷ năm ánh sáng", "10,8 tỷ năm ánh sáng"], ["444 năm ánh sáng", "444 năm ánh sáng"], ["", ""],
  ]) { assert.equal(F.viNumbers(a), b); assert.equal(F.viNumbers(b), b, "a second pass changes nothing: " + b); }
});

test("distance, light time and travel time in both languages", () => {
  assert.equal(F.formatDistance(1344, "vi"), "1.344 năm ánh sáng");
  assert.equal(F.formatDistance(1344, "en"), "1,344 ly");
  assert.equal(F.formatDistance(4.2465, "vi"), "4,25 năm ánh sáng");
  assert.equal(F.formatDistance(2.54e6, "en"), "2.54 M ly");
  assert.match(F.formatLookbackTime(2.54e6, "vi"), /2,54 triệu năm trước/);
  // SKY-264: human-readable Vietnamese travel duration ("23,7 triệu năm", no duplicate "M tr năm").
  assert.equal(F.formatTravelTimes(1344, "vi"), "1c: 1.344 năm • Voyager: 23,7 triệu năm");
  assert.match(F.formatTravelTimes(1344, "en"), /^1c: 1,344 yr/);
});

test("trip durations in the lab", () => {
  const P = createRequire(import.meta.url)("../assets/physics-core.js");
  assert.equal(P.formatDurationShort(1344, "vi"), "1.344 năm");
  assert.equal(P.formatDurationShort(1344, "en"), "1,344 yr");
  assert.equal(P.formatDurationShort(2.5e6, "vi"), "2,50 tr năm");
  assert.equal(P.formatDurationShort(4.24, "vi"), "4,2 năm");
});

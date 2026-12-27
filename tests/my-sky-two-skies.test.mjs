import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../assets/vendor/astronomy.browser.min.js");
const MS = require("../app/astronomy/my-star.js");
const BT = require("../assets/my-sky/birth.js");
const R = require("../assets/my-sky/reflection.js");
const TS = require("../assets/my-sky/two-skies.js");

const profA = {
  id: "pa", name: "Profile A", dob: "2000-01-10", birthTime: "10:30",
  birthTz: "Asia/Ho_Chi_Minh", birthLat: 10.8231, birthLon: 106.6297,
};
const profB = {
  id: "pb", name: "Profile B", dob: "1998-06-15", birthTime: "22:15",
  birthTz: "America/New_York", birthLat: 40.7128, birthLon: -74.006,
};

test("SKY-209: comparePeople is geometrically symmetric under A <-> B swap", () => {
  const ab = TS.comparePeople(A, MS, BT, R, profA, profB);
  const ba = TS.comparePeople(A, MS, BT, R, profB, profA);
  assert.ok(ab && ba);
  assert.equal(ab.aspects.length, ba.aspects.length, "same number of cross-aspects after swap");

  const sigAB = ab.aspects.map((h) => `${h.aspect.key}|${h.orb.toFixed(6)}|${[h.aId, h.bId].sort().join("-")}`).sort();
  const sigBA = ba.aspects.map((h) => `${h.aspect.key}|${h.orb.toFixed(6)}|${[h.aId, h.bId].sort().join("-")}`).sort();
  assert.deepEqual(sigAB, sigBA, "swapping A <-> B preserves identical geometry and orbs");
});

test("SKY-209: dual ring SVG encodes A as circle and B as dashed diamond (Night-Vision safe)", () => {
  const cmp = TS.comparePeople(A, MS, BT, R, profA, profB);
  const svg = TS.buildDualRingSvg(cmp, { lang: "en" });
  assert.match(svg, /data-marker="A-Sun"[^>]*><circle /);
  assert.match(svg, /data-marker="B-Sun"[^>]*><polygon /);
  assert.match(svg, /stroke-dasharray="2\.5 1\.5"/);
  assert.doesNotMatch(svg, /soulmate|destiny|lover|người yêu/i, "framing must stay neutral");
});

test("SKY-209: isolated chord dims non-selected chords", () => {
  const cmp = TS.comparePeople(A, MS, BT, R, profA, profB);
  assert.ok(cmp.aspects.length >= 2, "expected multiple cross-aspects between synthetic A and B");
  const target = cmp.aspects[0].id;
  const svg = TS.buildDualRingSvg(cmp, { isolatedId: target, lang: "en" });
  assert.match(svg, /stroke-opacity="0\.95"/);
  assert.match(svg, /stroke-opacity="0\.14"/);
});

test("SKY-209: handlePersonDeleted clears cached DOM preview safely", () => {
  const prevDoc = globalThis.document;
  let cleared = false;
  try {
    globalThis.document = {
      getElementById: (id) => (id === "mysky-two-skies-card" ? {
        querySelector: () => ({ set textContent(v) { if (v === "") cleared = true; } }),
      } : null),
    };
    TS.handlePersonDeleted("pa");
    assert.equal(cleared, true);
  } finally {
    globalThis.document = prevDoc;
  }
});

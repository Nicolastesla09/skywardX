import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const N = createRequire(import.meta.url)("../app/core/star-nav.js");

const S = (id, az, alt, mag) => ({ id, name: id, az, alt, mag });

test("pick: the best star near the bearing — bright, sightable, close; nothing usable → null", () => {
  const cands = [
    S("Dim", 91, 25, 2.0),         // right on the bearing but faint
    S("Bright", 100, 30, 0.1),     // 10° off, bright
    S("Zenith", 90, 80, -1.4),     // overhead: useless to walk toward
    S("Ground", 90, 2, -1.4),      // in the trees
    S("Behind", 270, 30, -1.4),    // the wrong way
  ];
  const p = N.pick(cands, 90);
  assert.equal(p.id, "Bright");
  assert.equal(p.off, 10);
  assert.equal(N.pick([S("Behind", 270, 30, -1)], 90), null);
  assert.equal(N.pick([S("Far", 125, 30, -1)], 90), null, "30° or more away is no guide");
  assert.equal(N.pick([], 90), null);
  // wraps through north
  assert.equal(N.pick([S("A", 355, 30, 0.5)], 5).off, -10);
});

test("step: keeps the star while it is usable (no flapping), switches once it drifts, sets or climbs too high", () => {
  const b = 90;
  const keepMe = S("Old", 115, 30, 1.0);          // 25° off — still usable
  const better = S("New", 92, 30, 0.0);
  assert.equal(N.step("Old", [keepMe, better], b).id, "Old");
  assert.equal(N.step("Old", [S("Old", 125, 30, 1.0), better], b).id, "New", "drifted past 30°");
  assert.equal(N.step("Old", [S("Old", 95, 3, 1.0), better], b).id, "New", "set into the horizon");
  assert.equal(N.step("Old", [S("Old", 95, 70, 1.0), better], b).id, "New", "too high to aim at");
  assert.equal(N.step("Gone", [better], b).id, "New");
  assert.equal(N.step(null, [better], b).id, "New");
  assert.equal(N.step("Old", [keepMe], b).off, 25, "the offset is recomputed every step");
});

test("advice: which side of the star to walk and how far, in degrees and fists at arm's length", () => {
  assert.equal(N.advice(0.8, "vi"), "Đi thẳng về phía sao");
  assert.equal(N.advice(10, "vi"), "Đi lệch trái sao 10° (≈ 1 nắm tay)");
  assert.equal(N.advice(-15, "vi"), "Đi lệch phải sao 15° (≈ 1½ nắm tay)");
  assert.equal(N.advice(4, "vi"), "Đi lệch trái sao 4° (≈ ½ nắm tay)");
  assert.equal(N.advice(-10, "en"), "Keep the star 10° to your left (≈ 1 fist)");
  assert.equal(N.advice(20, "en"), "Keep the star 20° to your right (≈ 2 fists)");
  assert.equal(N.advice(-1, "en"), "Walk straight at the star");
});

test("untilSwitch: minutes until the star stops being a guide; null when it lasts past the horizon of the forecast", () => {
  // drifts 0.25°/min to the right from 10° off: past 30° after 80 min
  const posAt = (m) => ({ az: 100 + 0.25 * m, alt: 30 });
  assert.equal(N.untilSwitch(posAt, 90), 80);
  assert.equal(N.untilSwitch(() => ({ az: 95, alt: 30 }), 90), null);
  assert.equal(N.untilSwitch((m) => ({ az: 95, alt: 30 - m }), 90), 30, "sets below 5° (step 5 min)");
});

test("compass16 and parseBearing", () => {
  assert.equal(N.compass16(0, "vi"), "B");
  assert.equal(N.compass16(95, "vi"), "Đ");
  assert.equal(N.compass16(102, "vi"), "ĐĐN");
  assert.equal(N.compass16(135, "vi"), "ĐN");
  assert.equal(N.compass16(350, "en"), "N");
  assert.equal(N.compass16(292, "en"), "WNW");
  assert.equal(N.parseBearing("123.4"), 123.4);
  assert.equal(N.parseBearing("-10"), 350);
  assert.equal(N.parseBearing("abc"), null);
  assert.equal(N.parseBearing(null), null);
  assert.equal(N.parseBearing("Infinity"), null);
});

test("SKY-082 course: how far the walker is off the locked bearing, and which way to turn", () => {
  assert.equal(N.courseOff(110, 100), 10);
  assert.equal(N.courseOff(350, 10), -20);
  assert.deepEqual(N.course(3, "vi"), { state: "on", text: "✓ Đúng hướng" });
  assert.deepEqual(N.course(-4.6, "en"), { state: "on", text: "✓ On course" });
  assert.deepEqual(N.course(12, "vi"), { state: "near", text: "↰ Lệch phải 12° — quay trái" });
  assert.deepEqual(N.course(-20, "vi"), { state: "off", text: "↱ Lệch trái 20° — quay phải" });
  assert.deepEqual(N.course(20, "en"), { state: "off", text: "↰ 20° right of course — turn left" });
  assert.deepEqual(N.course(-15, "en"), { state: "off", text: "↱ 15° left of course — turn right" });
});

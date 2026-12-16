// SKY-040: planet spin axes and precession axes, and the edge-on orbit fade.
// Obliquity references: IAU WGCCRE 2015 poles vs. the planets' orbit planes (NASA planetary fact sheets).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { console };
ctx.window = ctx; ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
vm.runInContext(readFileSync(new URL("../assets/solar-system.js", import.meta.url), "utf8"), ctx);
const SS = ctx.SkySolarSystem;
const T0 = Date.UTC(2026, 11, 16, 12);

test("obliquity of each spin axis to its orbit matches the fact sheets", () => {
  const want = { Mercury: [0.03, 0.2], Venus: [177.36, 0.3], Earth: [23.44, 0.05], Mars: [25.19, 0.15], Jupiter: [3.13, 0.15],
    Saturn: [26.73, 0.15], Uranus: [97.77, 0.3], Neptune: [28.32, 0.3], Moon: [1.54, 0.1] };
  for (const [id, [deg, tol]] of Object.entries(want)) {
    const a = SS.axisInfo(id, T0);
    assert.ok(Math.abs(a.obliquityDeg - deg) <= tol, `${id}: ${a.obliquityDeg} vs ${deg}`);
    assert.ok(Math.abs(Math.hypot(...a.spinEcl) - 1) < 1e-9 && Math.abs(Math.hypot(...a.precEcl) - 1) < 1e-9, id);
  }
});

test("Earth's spin axis is 23.44° from the ecliptic pole and precesses in ~25,772 years", () => {
  const a = SS.axisInfo("Earth", T0);
  assert.ok(a.precEcl[2] > 0.99999, "precession axis = ecliptic north pole");
  assert.equal(a.precPeriodYr, 25772);
  assert.ok(a.precSrc.length > 0);
});

test("measured precession periods only: Earth, Mars, Moon; none for the giants", () => {
  assert.equal(SS.axisInfo("Mars", T0).precPeriodYr, 171000);
  assert.equal(SS.axisInfo("Moon", T0).precPeriodYr, 18.6);
  for (const id of ["Mercury", "Venus", "Jupiter", "Saturn", "Uranus", "Neptune"]) assert.equal(SS.axisInfo(id, T0).precPeriodYr, null, id);
  assert.equal(SS.axisInfo("Sun", T0), null);
});

test("retrograde spin is flagged (Venus, Uranus)", () => {
  assert.equal(SS.axisInfo("Venus", T0).retro, true);
  assert.equal(SS.axisInfo("Uranus", T0).retro, true);
  assert.equal(SS.axisInfo("Earth", T0).retro, false);
});

test("edge-on fade: dim near the plane, full from 12°, never fully hidden", () => {
  assert.equal(SS.edgeOnFade(0), 0.2);
  assert.equal(SS.edgeOnFade(-2), 0.2);
  assert.equal(SS.edgeOnFade(12), 1);
  assert.equal(SS.edgeOnFade(60), 1);
  const m = SS.edgeOnFade(7.5);
  assert.ok(m > 0.2 && m < 1);
  assert.ok(SS.edgeOnFade(5) < SS.edgeOnFade(9));
});

test("near-camera fade: orbit segments much nearer than the focus vanish, from 70 % of its distance they are whole", () => {
  assert.equal(SS.nearFade(0, 10), 0);
  assert.equal(SS.nearFade(2, 10), 0);
  assert.equal(SS.nearFade(7, 10), 1);
  assert.equal(SS.nearFade(10, 10), 1, "the focus itself (e.g. Earth on its own orbit) is never faded");
  const m = SS.nearFade(4.5, 10);
  assert.ok(m > 0 && m < 1);
});

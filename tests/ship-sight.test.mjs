// SKY-158: what can be seen from the ship (app/astronomy/ship-sight.js).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const S = require("../app/astronomy/ship-sight.js");
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, what + ": " + got + " is not " + want + " ± " + tol);

test("the Sun from 1 AU, from Sirius and from Betelgeuse", () => {
  near(S.sunMag(1), -26.7, 0.1, "from 1 AU");
  near(S.starMag(S.SUN_ABS, 8.6), 1.9, 0.3, "from Sirius");
  assert.ok(S.visible(S.starMag(S.SUN_ABS, 8.6)));
  assert.ok(!S.visible(S.starMag(S.SUN_ABS, 550)), "from Betelgeuse");
  near(S.starMag(S.absMag(-1.46, 8.6), 8.6), -1.46, 1e-9, "absolute and back");
});

test("planets by their sunlight", () => {
  near(S.bodyMag("Jupiter", 5.2, 4.2), -2.7, 0.4, "Jupiter at opposition");
  near(S.bodyMag("Neptune", 30.05, 29.05), 7.8, 0.3, "Neptune from the Earth");
  assert.ok(!S.visible(S.bodyMag("Neptune", 30.05, 29.05)));
  assert.equal(S.bodyMag("Sirius", 1, 1), null);
});

test("Mercury from Pluto is lost in the Sun's glare; the Sun is not", () => {
  // Pluto at 35.5 AU; Mercury at its widest is 0.6° from the Sun there
  const list = [
    { id: "Sun", v: [-35.5, 0, 0], au: 35.5, rSun: 0 },
    { id: "Mercury", v: [-35.5, 0.387, 0], au: Math.hypot(35.5, 0.387), rSun: 0.387 },
    { id: "Jupiter", v: [-35.5, 5.2, 0], au: Math.hypot(35.5, 5.2), rSun: 5.2 },
  ];
  assert.deepEqual(S.seen(list).map((o) => o.id), ["Sun", "Jupiter"]);
  assert.ok(S.visible(-1, 20) && !S.visible(-1, 0.5) && !S.visible(7, 20));
});

test("the place left behind: its name, then the Sun's, then nothing", () => {
  const earth = { id: "Earth", rSunAu: 1 }, at = (au) => S.originSight(earth, au / S.LY_AU);
  assert.equal(at(0.01).show, "origin");
  assert.equal(at(0.01).fade, 1);
  assert.equal(at(200).show, "sun");
  assert.equal(at(200).fade, 0);
  assert.equal(S.originSight(earth, 30).show, "sun");
  assert.equal(S.originSight(earth, 200).show, "");
  assert.equal(S.originSight({ abs: -5.8 }, 100).show, "origin", "a supergiant is seen from far");
  assert.equal(S.originSight({ abs: 15 }, 1).show, "", "a red dwarf is not");
  assert.equal(S.originSight(null, 0).show, "");
});

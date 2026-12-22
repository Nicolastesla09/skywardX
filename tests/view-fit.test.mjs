// SKY-102 / SKY-103 / SKY-105: pure camera, occlusion and galactic-path geometry of the universe map
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const VF = require("../app/astronomy/view-fit.js");
const GP = require("../app/astronomy/galactic-path.js");
const CM = require("../assets/cosmic-map.js");

const DEG = Math.PI / 180;

test("the camera longitude looks at the day side, 42° round from the Sun line", () => {
  for (const [x, z] of [[10, 0], [0, 10], [-7, -3]]) {
    const lon = VF.litViewLon(x, z) * DEG, cx = Math.sin(lon), cz = Math.cos(lon);   // body -> camera direction
    const toSun = [-x / Math.hypot(x, z), -z / Math.hypot(x, z)];
    assert.ok(Math.abs(Math.acos(cx * toSun[0] + cz * toSun[1]) / DEG - 42) < 1e-6);
  }
});

test("the zoom floor keeps the globe no larger than the 2K map stays sharp", () => {
  for (const dpr of [1, 2, 3]) for (const pxR of [3, 8, 16]) {
    const d = VF.minBodyDist({ pxR, lockD: 1.2, dpr, ch: 800 });
    assert.ok((pxR * 2.4 * 1.2 / d) * dpr <= VF.sharpRadiusPx() + 1e-6, `dpr ${dpr} pxR ${pxR}`);
  }
  const sat = VF.minBodyDist({ pxR: 14, lockD: 1.2, dpr: 1, ch: 800, ringed: true });
  assert.ok((14 * 2.4 * 1.2) / sat <= 0.15 * 800 + 1e-6, "Saturn leaves room for its rings");
  assert.ok(VF.minGlobeDist(2, 1, 800) >= 2.5);
});

test("marks behind a globe are hidden and lines are cut at its limb", () => {
  const disc = [{ x: 100, y: 100, r: 50, depth: 10 }];
  assert.equal(VF.occluded(disc, 1, 110, 100, 12, 24), true);
  assert.equal(VF.occluded(disc, 1, 110, 100, 8, 24), false, "in front");
  assert.equal(VF.occluded(disc, 1, 200, 100, 12, 24), false, "beside");
  assert.equal(VF.boxBehind(disc, 1, 140, 90, 60, 12, 12), true);
  assert.equal(VF.boxBehind(disc, 1, 160, 90, 60, 12, 12), false);
  const runs = VF.clipSegment({ x: 0, y: 100, depth: 12 }, { x: 200, y: 100, depth: 12 }, disc);
  assert.equal(runs.length, 2);
  assert.ok(runs[0][2] <= 50 + 5 && runs[1][0] >= 150 - 5, JSON.stringify(runs));
  assert.equal(VF.clipSegment({ x: 0, y: 100, depth: 8 }, { x: 200, y: 100, depth: 8 }, disc).length, 1);
});

test("the Earth's true helix is 51-54 AU long per turn and the travel is 58-63° off the ecliptic", () => {
  const v = CM.sunVelEcl("gc"), pitch = GP.pitchAU(v, 365.25);
  assert.ok(pitch > 51 && pitch < 54, "pitch " + pitch);
  const tilt = CM.sunVelTiltDeg("gc");
  assert.ok(tilt > 58 && tilt < 63, "tilt " + tilt);
});

test("shortened 12× the drawn track keeps its direction and planets lead as well as trail the Sun", () => {
  const v = CM.sunVelEcl("gc"), d = GP.drawnVel(v, 12);
  assert.ok(Math.abs(d[0] * 12 - v[0]) < 1e-9 && Math.abs(d[2] * 12 - v[2]) < 1e-9);
  assert.ok(Math.abs(GP.trackWorld(v, 12, 1) - 12 * GP.trackWorld(v, 12, 12)) < 1e-6);
  const s = Math.hypot(v[0], v[1], v[2]), u = v.map((c) => c / s), seen = new Set();
  for (let k = 0; k < 36; k++) {   // a 1 AU orbit in the ecliptic plane, projected on the direction of travel
    const a = (k / 36) * 2 * Math.PI, p = Math.cos(a) * u[0] + Math.sin(a) * u[1];
    if (Math.abs(p) > 1e-3) seen.add(Math.sign(p));
  }
  assert.equal(seen.size, 2);
});

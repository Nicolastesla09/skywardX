// SKY-267: Unit tests for unified Du hành / Bề mặt / Vũ trụ helpers, radar removal of Zen bar, and visual parity wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const OS = require("../assets/one-space.js");

test("SKY-267: shouldShowRadar enforces immersive off, flying off, arrived on, and system radius threshold", () => {
  assert.equal(OS.shouldShowRadar({ skyMode: "orbit3d", immersive: false }), true);
  assert.equal(OS.shouldShowRadar({ skyMode: "orbit3d", immersive: true }), false);
  assert.equal(OS.shouldShowRadar({ skyMode: "cockpit3d", ckPhase: "flying", ckProgress: 0.45 }), false);
  assert.equal(OS.shouldShowRadar({ skyMode: "cockpit3d", ckPhase: "parked", ckProgress: 0 }), false);
  assert.equal(OS.shouldShowRadar({ skyMode: "cockpit3d", ckPhase: "arrived", ckProgress: 1.0 }), true);
  assert.equal(OS.shouldShowRadar({ skyMode: "cockpit3d", ckPhase: "arrived", immersive: true }), false);
  assert.equal(OS.shouldShowRadar({ skyMode: "system3d", sysSelectedId: "Saturn", sysRadiusPx: 10 }), false);
  assert.equal(OS.shouldShowRadar({ skyMode: "system3d", sysSelectedId: "Saturn", sysRadiusPx: 24 }), true);
  assert.equal(OS.shouldShowRadar({ skyMode: "system3d", sysSelectedId: "", sysRadiusPx: 60 }), false);
});

test("SKY-267: resolveTravelAction never re-flies from Earth when already at destination", () => {
  assert.deepEqual(
    OS.resolveTravelAction({ currentMode: "orbit3d", currentBodyId: "Saturn", destId: "Saturn" }),
    { action: "already_here", targetId: "Saturn" },
  );
  assert.deepEqual(
    OS.resolveTravelAction({ currentMode: "cockpit3d", ckPhase: "arrived", currentBodyId: "Mars", destId: "Mars" }),
    { action: "already_here", targetId: "Mars" },
  );
  assert.deepEqual(
    OS.resolveTravelAction({ currentMode: "orbit3d", currentBodyId: "Mars", destId: "Saturn" }),
    { action: "fly_from_here", originId: "Mars", targetId: "Saturn" },
  );
  assert.deepEqual(
    OS.resolveTravelAction({ currentMode: "system3d", sysFocusId: "Jupiter", destId: "Saturn" }),
    { action: "fly_from_here", originId: "Jupiter", targetId: "Saturn" },
  );
});

test("SKY-267: avoidObstacleRect nudges callouts away from left cards and right rail", () => {
  const bounds = { minX: 16, maxX: 1200, minY: 68, maxY: 680 };
  const obs = { left: 0, top: 100, right: 320, bottom: 500 };
  const moved = OS.avoidObstacleRect({ x: 120, y: 200, w: 150, h: 48 }, obs, bounds);
  assert.ok(moved.x >= obs.right + 8);
});

test("SKY-267: radar-hud removes .rh-top-bar / toggleZen / rh-zen and wires unified assets & Sun parity", () => {
  const rhJs = readFileSync(new URL("../assets/radar-hud.js", import.meta.url), "utf8");
  const rhCss = readFileSync(new URL("../assets/radar-hud.css", import.meta.url), "utf8");
  const webgl = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(!rhJs.includes("toggleZen"));
  assert.ok(!rhJs.includes("rh-btn-eye"));
  assert.ok(!rhJs.includes("rh-btn-info"));
  assert.ok(!rhJs.includes("rh-top-bar"));
  assert.ok(!rhCss.includes("rh-zen-active"));
  assert.ok(!rhCss.includes(".rh-top-bar"));
  assert.ok(!html.includes("toggleZen"));

  // Sun shader parity + real projection bounds in sky-webgl.js
  assert.ok(webgl.includes("getOrbitScreenBounds"));
  assert.ok(webgl.includes("getCockpitScreenBounds"));
  assert.ok(webgl.includes("getSystemScreenBounds"));
  assert.ok(webgl.includes("u.uOrbit.value = 1.0"));
  assert.ok(webgl.includes("SHARED_MW_SCALE"));

  // Assets linked & cached in sw.js
  assert.ok(html.includes('href="./assets/one-space.css"'));
  assert.ok(html.includes('src="./assets/one-space.js"'));
  assert.ok(sw.includes('"./assets/one-space.css"'));
  assert.ok(sw.includes('"./assets/one-space.js"'));
  assert.ok(html.includes('id="sys-btn-profile"'));
});

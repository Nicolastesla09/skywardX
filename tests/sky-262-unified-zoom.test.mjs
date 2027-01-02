// SKY-262: Unit tests for seamless orbit3d <-> system3d zoom math, anti-bounce accumulator,
// moon/non-solar routing, Galactic Motion return ticket, and index.html/sw.js wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const UZ = require("../assets/unified-zoom.js");

test("SKY-262: matchSysDist and matchOrbDist round-trip planet angular size within < 0.01%", () => {
  for (const [orbDist, bodyR] of [[1.5, 0.04], [3.0, 0.06], [8.5, 0.056], [14.0, 0.12], [25.0, 0.09]]) {
    const sysDist = UZ.matchSysDist({ orbDist, bodyWorldR: bodyR });
    const backOrb = UZ.matchOrbDist({ sysDist, bodyWorldR: bodyR });
    const relErr = Math.abs(backOrb - orbDist) / orbDist;
    assert.ok(relErr < 1e-4, `round-trip error ${relErr} for orbDist=${orbDist}, bodyR=${bodyR}`);

    // Verify exact apparent half-height fraction equality
    const tanO = Math.tan((UZ.orbitFovDeg(orbDist) * 0.5) * Math.PI / 180);
    const tanS = Math.tan((UZ.SYS_FOV_DEG * 0.5) * Math.PI / 180);
    const hOrb = 1.0 / (orbDist * tanO);
    const hSys = bodyR / (sysDist * tanS);
    assert.ok(Math.abs(hOrb - hSys) / hOrb < 1e-4, `apparent size mismatch: ${hOrb} vs ${hSys}`);
  }
});

test("SKY-262: resolveZoomOutTarget routes Moon -> earth, planetary moons -> parent, solar -> solar, non-solar -> none", () => {
  const sysIds = new Set(["Sun", "Moon", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]);
  const mockMoons = {
    byId: (id) => ({ Europa: { parent: "Jupiter" }, Titan: { parent: "Saturn" }, Phobos: { parent: "Mars" } }[id] || null),
  };
  assert.deepEqual(UZ.resolveZoomOutTarget("Earth", mockMoons, sysIds), { kind: "solar", bodyId: "Earth", parent: "Earth", level: "earth" });
  assert.deepEqual(UZ.resolveZoomOutTarget("Moon", mockMoons, sysIds), { kind: "moon", bodyId: "Moon", parent: "Earth", level: "earth" });
  assert.deepEqual(UZ.resolveZoomOutTarget("Europa", mockMoons, sysIds), { kind: "moon", bodyId: "Europa", parent: "Jupiter", level: "solar", moonFocus: "Europa" });
  assert.deepEqual(UZ.resolveZoomOutTarget("Titan", mockMoons, sysIds), { kind: "moon", bodyId: "Titan", parent: "Saturn", level: "solar", moonFocus: "Titan" });
  assert.deepEqual(UZ.resolveZoomOutTarget("Saturn", mockMoons, sysIds), { kind: "solar", bodyId: "Saturn", parent: "Saturn", level: "solar" });
  assert.deepEqual(UZ.resolveZoomOutTarget("Pluto", mockMoons, sysIds), { kind: "solar", bodyId: "Pluto", parent: "Pluto", level: "solar" });
  assert.deepEqual(UZ.resolveZoomOutTarget("Sun", mockMoons, sysIds), { kind: "solar", bodyId: "Sun", parent: "Sun", level: "solar" });
  assert.deepEqual(UZ.resolveZoomOutTarget("SgrA", mockMoons, sysIds), { kind: "none" });
  assert.deepEqual(UZ.resolveZoomOutTarget("M31", mockMoons, sysIds), { kind: "none" });
  assert.deepEqual(UZ.resolveZoomOutTarget("TRAPPIST_1e", mockMoons, sysIds), { kind: "none" });
});

test("SKY-262: accumulator triggers at 1.25x, resets on direction flip or pause, and prevents reverse bounce", () => {
  const acc = UZ.createAccumulator({ threshold: 1.25, resetMs: 700, cooldownMs: 550 });
  assert.equal(acc.step(+1, 1.12, 1000), false);
  // Reverse mid-gesture resets cleanly
  assert.equal(acc.step(-1, 1.12, 1100), false);
  assert.equal(acc.step(-1, 1.15, 1200), true); // 1.12*1.15 = 1.288 >= 1.25 -> crosses IN
  // Anti-bounce blocks immediate reverse OUT crossing within cooldown (1200..1750)
  assert.equal(acc.step(+1, 1.40, 1400), false);
  // After cooldown expires, OUT works again
  assert.equal(acc.step(+1, 1.40, 2000), true);
  // Idle timeout resets partial progress
  assert.equal(acc.step(+1, 1.15, 3000), false);
  assert.equal(acc.step(+1, 1.15, 4200), false); // reset after 1200ms > 700ms
});

test("SKY-262: motion return ticket saves, cancels on manual camera move, and pops once", () => {
  const tk = UZ.createMotionTicket();
  assert.equal(tk.peek(), null);
  tk.save({ targetId: "Saturn", latDeg: 18, lonDeg: 42, dist: 5.5 });
  assert.equal(tk.peek().targetId, "Saturn");
  const got = tk.take();
  assert.deepEqual(got, { targetId: "Saturn", latDeg: 18, lonDeg: 42, dist: 5.5 });
  assert.equal(tk.take(), null);
  tk.save({ targetId: "Mars", latDeg: 10, lonDeg: 20, dist: 3.2 });
  tk.cancel();
  assert.equal(tk.peek(), null);
});

test("SKY-262: index.html, sky-webgl.js, and sw.js wire unified zoom, motion button, and reduced-motion guard", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const gl = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/unified-zoom.css", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(html.includes('href="./assets/unified-zoom.css"'));
  assert.ok(html.includes('src="./assets/unified-zoom.js"'));
  assert.ok(sw.includes('"./assets/unified-zoom.css"'));
  assert.ok(sw.includes('"./assets/unified-zoom.js"'));
  assert.ok(html.includes('id="orb-btn-motion"'));
  assert.ok(html.includes("function orbApplyZoom("));
  assert.ok(html.includes("function orbHandOffToSystem("));
  assert.ok(html.includes("function sysHandOffToOrbit("));
  assert.ok(html.includes("function uzToggleMotion("));
  assert.ok(gl.includes("engine.getSystemBodyRadius = function"));
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

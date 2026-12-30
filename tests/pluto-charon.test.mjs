// SKY-159: Pluto and Charon wear the New Horizons maps, the right way round.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const ctx = { console };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(read("assets/vendor/astronomy.browser.min.js"), ctx);
vm.runInContext(read("assets/orbit-realtime.js"), ctx);
const A = ctx.Astronomy, RT = ctx.SkyOrbitRealtime;
const M = require("../app/astronomy/planet-moons.js");
const SPIN = require("../app/astronomy/body-spin.js");
const webgl = read("assets/sky-webgl.js");
const T0 = Date.UTC(2026, 11, 24);

test("the registry: Pluto has its own map and look; nothing unknown borrows Mars", () => {
  assert.match(webgl, /Pluto:\s+\{ map: "\.\/assets\/planets\/pluto_2k\.webp" \}/);
  assert.ok(existsSync(new URL("../assets/planets/pluto_2k.webp", import.meta.url)));
  assert.match(webgl, /Pluto:\s+\{ kind: "pluto",\s+tilt: -119\.6,/);
  assert.match(webgl, /pluto:\s+\{ SURF_ROCKY: 1, SMOOTH_ROCK: 1 \}/);
  assert.ok(webgl.includes("BODY_LOOK[id] || NEUTRAL_LOOK") && !webgl.includes("BODY_LOOK.Mars"));
  assert.match(read("assets/sky-moons.js"), /Charon: \{[^}]*map: "\.\/assets\/planets\/charon_1k\.webp"/);
  assert.ok(existsSync(new URL("../assets/planets/charon_1k.webp", import.meta.url)));
});

test("real time: longitude 0 mid-map, and the globe turns at the IAU rate about the IAU pole", () => {
  assert.equal(RT.supports("Pluto"), true);
  assert.equal(RT.TEX_LON0.Pluto, 0);
  const a = RT.bodyBasis("Pluto", new Date(T0)), b = RT.bodyBasis("Pluto", new Date(T0 + 864e5));
  const turned = (((b.W - a.W) % 360) + 360) % 360;
  assert.ok(Math.abs(turned - (((RT.SPIN_RATE.Pluto % 360) + 360) % 360)) < 0.01, "deg/day " + turned);
  assert.ok(RT.sunDirFrom("Pluto", new Date(T0)) && RT.earthDirFrom("Pluto", new Date(T0)));
  assert.equal(SPIN.direction("Pluto"), 1, "the drawn globe turns forwards about its map's north");
  assert.equal(SPIN.direction("Uranus"), -1);
  assert.match(SPIN.periodText("Pluto", "en"), /backwards/);
});

test("Charon stands over Pluto's longitude 0 at every date, so the heart (175 E) faces away from it", () => {
  for (const ms of [T0, T0 + 36e5 * 37, T0 + 864e5 * 400, Date.UTC(2015, 6, 14)]) {
    const c = M.positions(A, "Pluto", ms)[0];
    const basis = RT.bodyBasis("Pluto", new Date(ms)), eq = RT.bodyToEqj(basis, 0, 0);
    const CO = 0.9174821430670688, SO = 0.3977769691083922;
    const e = { x: eq.x, y: CO * eq.y + SO * eq.z, z: -SO * eq.y + CO * eq.z };
    const cos = (c.x * e.x + c.y * e.y + c.z * e.z) / Math.hypot(c.x, c.y, c.z);
    assert.ok(cos > 0.999, "sub-Charon point " + cos);   // SKY-236: Charon is where JPL puts it, 1.5 degrees from the IAU spin angle
    const heart = RT.bodyToEqj(basis, 25, 175);
    assert.ok(heart.x * eq.x + heart.y * eq.y + heart.z * eq.z < -0.8);
  }
});

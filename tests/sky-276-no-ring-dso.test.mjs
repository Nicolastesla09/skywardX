import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RH = require(path.join(root, "assets/radar-hud.js"));

test("SKY-276: resolveHudStyle covers every real catalog type accurately", () => {
  // "ring" strictly for planets, moons, exoplanets, and dwarf planets with real metrics
  assert.equal(RH.resolveHudStyle({ id: "Earth", type: "planet" }, 6), "ring");
  assert.equal(RH.resolveHudStyle({ id: "Saturn", type: "planet" }, 6), "ring");
  assert.equal(RH.resolveHudStyle({ id: "Moon", type: "moon" }, 6), "ring");
  assert.equal(RH.resolveHudStyle({ id: "Pluto", type: "planet" }, 6), "ring");
  assert.equal(RH.resolveHudStyle({ id: "Ceres", type: "dwarf_planet" }, 3), "ring");
  assert.equal(RH.resolveHudStyle({ id: "TRAPPIST-1 e", type: "exoplanet", gravityG: 0.93 }, 2), "ring");

  // "quiet" for nebulae, galaxies, galaxy clusters, star clusters, stars (incl. Sun), black holes
  assert.equal(RH.resolveHudStyle({ id: "M42", type: "nebula" }, 3), "quiet");
  assert.equal(RH.resolveHudStyle({ id: "M16", type: "nebula" }, 3), "quiet");
  assert.equal(RH.resolveHudStyle({ id: "M31", type: "galaxy" }, 3), "quiet");
  assert.equal(RH.resolveHudStyle({ id: "Perseus", type: "galaxy_cluster" }, 3), "quiet");
  assert.equal(RH.resolveHudStyle({ id: "M45", type: "cluster" }, 2), "quiet");
  assert.equal(RH.resolveHudStyle({ id: "Sun", type: "star" }, 5), "quiet");
  assert.equal(RH.resolveHudStyle({ id: "Sun", type: "planet" }, 5), "quiet"); // historical catalog quirk!
  assert.equal(RH.resolveHudStyle({ id: "Betelgeuse", type: "star" }, 5), "quiet");
  assert.equal(RH.resolveHudStyle({ id: "SgrA", type: "blackhole", bh: { massSun: 4.3e6 } }, 3), "quiet");

  // "none" when zero metrics (e.g. M45/Sirius without data) or non-body types
  assert.equal(RH.resolveHudStyle({ id: "M45", type: "cluster" }, 0), "none");
  assert.equal(RH.resolveHudStyle({ id: "Sirius", type: "star" }, 0), "none");
  assert.equal(RH.resolveHudStyle({ id: "ISS", type: "spacecraft" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "Halley", type: "comet" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "Vesta", type: "asteroid" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "Orion", type: "constellation" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "Perseids", type: "meteor" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "Mauna Kea", type: "observatory" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "wp", type: "waypoint" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "evt", type: "event" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "reg", type: "region" }, 3), "none");
  assert.equal(RH.resolveHudStyle({ id: "x", type: "unknown_foo" }, 3), "none");
  assert.equal(RH.resolveHudStyle(null, 3), "none");
});

test("SKY-276: nebula/galaxy metric ordering and concise labels without ugly wrap", () => {
  const m42Vi = RH.buildRadarMetrics({ id: "M42", type: "nebula" }, "vi");
  assert.deepEqual(m42Vi.map((m) => m.key), ["kind", "dist", "width"]);
  assert.equal(m42Vi[0].value, "Tinh vân phát xạ");
  assert.match(m42Vi[0].note, /Vùng H II/);

  const m42En = RH.buildRadarMetrics({ id: "M42", type: "nebula" }, "en");
  assert.deepEqual(m42En.map((m) => m.key), ["kind", "dist", "width"]);
  assert.equal(m42En[0].value, "Emission nebula");
  assert.match(m42En[0].note, /H II region/);

  const m16Vi = RH.buildRadarMetrics({ id: "M16", type: "nebula" }, "vi");
  assert.deepEqual(m16Vi.map((m) => m.key), ["kind", "dist", "width"]);
  assert.equal(m16Vi[0].value, "Tinh vân phát xạ");
  assert.match(m16Vi[0].note, /Vùng H II/);

  const m31Vi = RH.buildRadarMetrics({ id: "M31", type: "galaxy" }, "vi");
  assert.deepEqual(m31Vi.map((m) => m.key), ["dist", "width", "count"]);
});

test("SKY-276: M42/M16/M31 removed from BODY_DIAM_LABELS, DSO_RIM_SCALE removed, canopy struts fade at DSO", () => {
  const rhSrc = fs.readFileSync(path.join(root, "assets/radar-hud.js"), "utf8");
  const diamBlock = rhSrc.slice(rhSrc.indexOf("const BODY_DIAM_LABELS"), rhSrc.indexOf("const rimPool"));
  assert.doesNotMatch(diamBlock, /\b(?:M42|M16|M31)\s*:/);

  const glSrc = fs.readFileSync(path.join(root, "assets/sky-webgl.js"), "utf8");
  assert.doesNotMatch(glSrc, /const DSO_RIM_SCALE/);

  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /isDeepSight[\s\S]*?strutFade/);
});

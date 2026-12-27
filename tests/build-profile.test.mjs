// SKY-195: core vs full build profile filtering tests.
import test from "node:test";
import assert from "node:assert/strict";
import { includeAsset, pagesForProfile, resolveProfile } from "../tools/build-profile.mjs";

test("SKY-195: resolveProfile defaults to core and validates values", () => {
  assert.equal(resolveProfile({}), "core");
  assert.equal(resolveProfile({ SKYWARD_BUILD_PROFILE: "full" }), "full");
  assert.equal(resolveProfile({ SKYWARD_BUILD_PROFILE: "CORE" }), "core");
  assert.throws(() => resolveProfile({ SKYWARD_BUILD_PROFILE: "invalid" }));
});

test("SKY-195: pagesForProfile excludes explore/journey in core and includes them in full", () => {
  const core = pagesForProfile("core");
  assert.equal(core.includes("explore.html"), false);
  assert.equal(core.includes("journey.html"), false);
  assert.equal(core.includes("starflight.html"), true);
  assert.equal(core.includes("index.html"), true);
  const full = pagesForProfile("full");
  assert.equal(full.includes("explore.html"), true);
  assert.equal(full.includes("journey.html"), true);
});

test("SKY-195: core profile excludes surface/journey/Nemo/Akasha/orb assets while keeping essentials", () => {
  // Excluded in core
  for (const rel of [
    "assets/explore/data/mars_h.bin",
    "assets/explore/explore.js",
    "assets/explore/terrain.js",
    "assets/explore/cockpit.js",
    "assets/explore/race.js",
    "assets/explore/blast.js",
    "assets/journey/route.js",
    "assets/journey/models/ship.skm",
    "assets/journey",
    "assets/assistant-orb.css",
    "assets/starflight/launch.mjs",
    "assets/starflight/inspection.mjs",
  ]) {
    assert.equal(includeAsset(`/repo/${rel}`, "core"), false, `expected excluded in core: ${rel}`);
    assert.equal(includeAsset(`/repo/${rel}`, "full"), true, `expected included in full: ${rel}`);
  }

  // Kept in core (for astronomy, cosmos, planets, Tử Vi, news, starflight + warp jump, and SKY-200 lab)
  for (const rel of [
    "assets/explore/jump.js",
    "assets/explore/sound.js",
    "assets/explore/tilt.js",
    "assets/explore/copilot.js",
    "assets/explore/data/p_apollo11.bin",
    "assets/explore/data/p_apollo11.webp",
    "assets/explore/data/p_tycho.bin",
    "assets/explore/data/p_tycho.webp",
    "assets/explore/data/p_copernicus.bin",
    "assets/explore/data/p_copernicus.webp",
    "assets/starflight/asteria.mjs",
    "assets/starflight/launch-sound.mjs",
    "assets/starflight/pacific.mjs",
    "assets/starflight/living.mjs",
    "assets/starflight/fleet/elytra.skm",
    "assets/planets/saturn_2k.webp",
    "assets/planets/saturn_rings_uvis.png",
    "assets/tuvi-engine.js",
    "assets/starflight/main.mjs",
    "assets/starflight/cabin.mjs",
    "assets/starflight/fleet/pelagos.skm",
    "assets/dso/M42-m.webp",
  ]) {
    assert.equal(includeAsset(`/repo/${rel}`, "core"), true, `expected kept in core: ${rel}`);
  }

  // Mobile exclusions apply in both profiles
  assert.equal(includeAsset("/repo/assets/audio/stories/s1.mp3", "core", { isMobile: true }), false);
  assert.equal(includeAsset("/repo/assets/audio/stories/s1.mp3", "full", { isMobile: true }), false);
  assert.equal(includeAsset("/repo/assets/dso/M42-l.webp", "core", { isMobile: true }), false);
  assert.equal(includeAsset("/repo/assets/dso/M42-l.webp", "core", { isMobile: false }), true);
});

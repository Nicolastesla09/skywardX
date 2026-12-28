import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const locales = require("../assets/i18n-locales.js");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("SKY-215: #target-hud includes prominent #thud-btn-fly button wired to cockpitFlyNow", () => {
  const hudMatch = html.match(/id="target-hud"[\s\S]*?<\/div>\s*<!-- 3-Tier Deep Time Machine/);
  assert.ok(hudMatch, "#target-hud block found");
  assert.match(hudMatch[0], /id="thud-btn-fly"/);
  assert.match(html, /thudFly:\s*"🚀 Du hành"/);
  assert.match(html, /thudFly:\s*"🚀 Travel"/);
  assert.match(html, /function thudFlyDest\(obj\)/);
  assert.match(html, /on\("thud-btn-fly",\s*"click",\s*\(\)\s*=>\s*\{[\s\S]*?thudFlyDest\(state\.lockedTarget\)[\s\S]*?cockpitFlyNow\(dest\)/);
  assert.match(html, /setTxt\("thud-btn-fly",\s*t\("thudFly"\)\)/);
});

test("SKY-215: thudFly localized across all 5 extra locales", () => {
  for (const code of ["zh", "ja", "ko", "es", "hi"]) {
    const val = locales.EXTRA_PACKS[code] && locales.EXTRA_PACKS[code].thudFly;
    assert.ok(typeof val === "string" && val.includes("🚀"), `missing thudFly for ${code}`);
  }
});

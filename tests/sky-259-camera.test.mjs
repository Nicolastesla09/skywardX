// SKY-259: Unit tests for iPhone-inspired Camera AR UI controller and index.html wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const AR = require("../assets/ar-camera.js");

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test("SKY-259: labelsFor provides VI and EN strings with zero emojis", () => {
  for (const lang of ["vi", "en"]) {
    const L = AR.labelsFor(lang);
    for (const [k, v] of Object.entries(L)) {
      assert.equal(typeof v, "string", `${lang}.${k} should be string`);
      assert.ok(v.trim().length > 0, `${lang}.${k} should be non-empty`);
      assert.ok(!EMOJI_RE.test(v), `${lang}.${k} must not contain emoji: ${v}`);
    }
  }
  assert.match(AR.labelsFor("vi").androidNoSave, /Android/);
  assert.match(AR.labelsFor("en").androidNoSave, /Android/);
  assert.ok(!/Đã lưu/i.test(AR.labelsFor("vi").androidNoSave));
  assert.ok(!/Photo saved/i.test(AR.labelsFor("en").androidNoSave));
});

test("SKY-259: custom SVG icons are inline vector paths with zero emojis", () => {
  for (const name of ["close", "cal", "reset", "flip", "ar", "photo"]) {
    const svg = AR.ICONS[name];
    assert.equal(typeof svg, "string");
    assert.match(svg, /^<svg viewBox="0 0 24 24"/);
    assert.match(svg, /<\/svg>$/);
    assert.ok(!EMOJI_RE.test(svg), `icon ${name} must not contain emoji`);
  }
  for (const name of ["camera", "pin", "share", "save", "link"]) {
    const svg = AR.SNAP_ICONS[name];
    assert.equal(typeof svg, "string");
    assert.match(svg, /^<svg viewBox="0 0 24 24"/);
    assert.match(svg, /<\/svg>$/);
    assert.ok(!EMOJI_RE.test(svg), `snap icon ${name} must not contain emoji`);
  }
});

test("SKY-259: index.html removes #ar-hint and emojis in #ar-bar, wires assets and privacy/save guards", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/ar-camera.css", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(html.includes('href="./assets/ar-camera.css"'));
  assert.ok(html.includes('src="./assets/ar-camera.js"'));
  assert.ok(sw.includes('"./assets/ar-camera.css"'));
  assert.ok(sw.includes('"./assets/ar-camera.js"'));

  const arBarMatch = html.match(/<div id="ar-bar"[\s\S]*?<\/div>/);
  assert.ok(arBarMatch, "missing #ar-bar");
  const arBarHtml = arBarMatch[0];
  assert.ok(!arBarHtml.includes("ar-hint"), "#ar-bar must not contain #ar-hint");
  assert.ok(!EMOJI_RE.test(arBarHtml), "#ar-bar must not contain emojis");
  for (const id of ['id="ar-flip"', 'id="ar-reset"', 'id="ar-x"']) {
    assert.ok(arBarHtml.includes(id), `missing ${id} in #ar-bar`);
  }

  // Sun/Moon calibrate function shared by #btn-ar-calibrate and SkyARCamera
  assert.match(html, /function calibrateArSunMoon\(\)/);
  assert.match(html, /onCalibrate:\s*\(\)\s*=>\s*calibrateArSunMoon\(\)/);
  assert.match(html, /on\("btn-ar-calibrate",\s*"click",\s*calibrateArSunMoon\)/);

  // AR-off hides sky overlay in snapGrab() and preserves private My Sky guard
  assert.match(html, /const showSky = !\(state\.cameraOn && window\.SkyARCamera && !window\.SkyARCamera\.isOverlayOn\(\)\)/);
  assert.match(html, /isPrivateMySky\(\)/);

  // Android WebView honest save guard inside snapSave()
  assert.match(html, /SkyARCamera\.isNativeAndroid\(\)/);
  assert.match(html, /androidNoSave/);

  // CSS rules for 72px shutter, >=44px touch targets, safe areas, night-vision, reduced motion
  assert.match(css, /width:\s*72px;\s*height:\s*72px/);
  assert.match(css, /min-width:\s*44px/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(css, /env\(safe-area-inset-top/);
  assert.match(css, /night-vision/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  // Hard specificity guard: #ar-bar must stay hidden outside .ar-full even on .sk-wide desktops
  assert.match(css, /\.phone-shell:not\(\.ar-full\)\s+#sky-stage\.sk-wide\s+#ar-bar\.ar-bar/);
  assert.match(css, /#sky-stage\.sk-wide\s+#ar-bar\.ar-bar\[hidden\]/);
});

test("SKY-259: isNativeAndroid detects Capacitor Android only", () => {
  const prev = globalThis.Capacitor;
  try {
    globalThis.Capacitor = undefined;
    assert.equal(AR.isNativeAndroid(), false);
    globalThis.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web" };
    assert.equal(AR.isNativeAndroid(), false);
    globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios" };
    assert.equal(AR.isNativeAndroid(), false);
    globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
    assert.equal(AR.isNativeAndroid(), true);
  } finally {
    globalThis.Capacitor = prev;
  }
});

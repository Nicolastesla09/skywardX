import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const EXP = require("../assets/my-sky/export.js");

test("SKY-210: default export options hide ALL personal details and use generic filename", () => {
  const opts = EXP.defaultExportOptions();
  assert.equal(opts.preset, "9:16");
  assert.equal(opts.includeName, false);
  assert.equal(opts.includeDate, false);
  assert.equal(opts.includePlace, false);
  assert.equal(EXP.GENERIC_FILENAME, "skywardx-sky.png");
  assert.deepEqual(EXP.PRESETS["9:16"], { width: 1080, height: 1920 });
  assert.deepEqual(EXP.PRESETS["16:9"], { width: 1920, height: 1080 });
});

test("SKY-210: buildCaptionLines omits name, date, place, and coords by default, honors opt-in cleanly", () => {
  const st = {
    kind: "birth",
    cursorMs: Date.UTC(2000, 0, 10, 3, 30, 0),
    birthContext: { tz: "Asia/Ho_Chi_Minh", place: "Ho Chi Minh City 10.8231°" },
    observerOverride: { tz: "Asia/Ho_Chi_Minh", locName: "Ho Chi Minh City" },
  };
  const hiddenCap = EXP.buildCaptionLines(st, { includeName: false, includeDate: false, includePlace: false, displayName: "Sample A" }, "en");
  assert.equal(hiddenCap.lines.length, 1);
  assert.equal(hiddenCap.lines[0], "Birth Sky");
  assert.equal(hiddenCap.hasHiddenDetails, true);
  assert.doesNotMatch(hiddenCap.lines.join(" "), /Sample A|2000|Ho Chi Minh|10\.8231/);

  const optInCap = EXP.buildCaptionLines(st, { includeName: true, includeDate: true, includePlace: true, displayName: "Sample A" }, "en");
  assert.ok(optInCap.lines.some((l) => l.includes("Sample A")));
  assert.ok(optInCap.lines.some((l) => l.includes("2000")));
  assert.ok(optInCap.lines.some((l) => l.includes("Ho Chi Minh")));
  assert.doesNotMatch(optInCap.lines.join(" "), /10\.8231/, "exact coordinates must NEVER appear even on opt-in");
});

test("SKY-210: shareOrSaveBlob returns cancelled on AbortError (never triggers download)", async () => {
  const fakeNav = {
    canShare: () => true,
    share: async () => {
      const err = new Error("User aborted");
      err.name = "AbortError";
      throw err;
    },
  };
  const prevFile = globalThis.File;
  try {
    globalThis.File = class FakeFile { constructor(parts, name, opts) { this.name = name; this.type = opts?.type; } };
    const res = await EXP.shareOrSaveBlob({ size: 10 }, EXP.GENERIC_FILENAME, fakeNav);
    assert.equal(res.action, "cancelled");
  } finally {
    globalThis.File = prevFile;
  }
});

test("SKY-210: recordProClip enforces clean_export entitlement and falls back gracefully without MediaRecorder", () => {
  const prevLic = globalThis.SkyLicense;
  let lockedCalled = false;
  let fallbackCalled = false;
  try {
    globalThis.SkyLicense = { can: () => false };
    const locked = EXP.recordProClip({ kind: "birth" }, {}, "en", { onLocked: () => { lockedCalled = true; } });
    assert.equal(locked.ok, false);
    assert.equal(locked.reason, "locked");
    assert.equal(lockedCalled, true);

    globalThis.SkyLicense = { can: () => true };
    const unsup = EXP.recordProClip({ kind: "birth" }, {}, "en", { onFallbackPng: () => { fallbackCalled = true; } });
    assert.equal(unsup.ok, false);
    assert.equal(unsup.reason, "unsupported");
    assert.equal(fallbackCalled, true);
  } finally {
    globalThis.SkyLicense = prevLic;
  }
});

test("SKY-210: index.html guards legacy shareLink, snapName, snapCompose, snapOpen during private My Sky sessions", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /function isPrivateMySky\(/);
  assert.match(html, /if \(isPrivateMySky\(\)\) return "";/);
  assert.match(html, /if \(isPrivateMySky\(\)\) return "skywardx-sky\.png";/);
});

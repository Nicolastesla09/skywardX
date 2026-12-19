import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const read = path => readFileSync(join(import.meta.dirname, path), "utf8");
test("both native projects use the release identity and app version", () => {
  const config = JSON.parse(read("capacitor.config.json"));
  const version = JSON.parse(read("package.json")).version;
  const ios = read("ios/App/App.xcodeproj/project.pbxproj");
  assert.ok(ios.includes("PRODUCT_BUNDLE_IDENTIFIER = " + config.appId + ";"));
  assert.ok(ios.includes("MARKETING_VERSION = " + version + ";"));
  assert.ok(read("android/app/build.gradle").includes('applicationId "' + config.appId + '"'));
  assert.match(read("android/app/build.gradle"), /versionCode = .*SKYWARD_BUILD_NUMBER.*\.toInteger\(\)/);
  assert.match(read("ios/App/App/Info.plist"), /NSCameraUsageDescription/);
  assert.match(ios, /PrivacyInfo.xcprivacy in Resources/);
});

test("release bundles require the matching public SDK key", () => {
  for (const platform of ["ios", "android"]) {
    const key = "RC_" + platform.toUpperCase() + "_PUBLIC_KEY";
    for (const value of ["", "invalid"]) {
      const run = spawnSync(process.execPath, ["build.mjs"], {
        cwd: import.meta.dirname, encoding: "utf8",
        env: { ...process.env, SKYWARD_RELEASE: platform, RC_ANDROID_PUBLIC_KEY: "", RC_IOS_PUBLIC_KEY: "", [key]: value },
      });
      assert.equal(run.status, 1);
      assert.ok(run.stderr.includes(key), run.stderr);
    }
  }
});

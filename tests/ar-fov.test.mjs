import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const A = require("../app/core/ar-fov.js");
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || "") + " " + a + " vs " + b);

test("SKY-080: the sky is drawn with the same field of view as the camera picture under it (object-fit: cover, rectilinear)", () => {
  assert.equal(A.DEFAULT_LONG_FOV, 67, "a phone's main camera (≈26 mm equivalent, 4:3) sees ≈67° along its long side");
  // a portrait stream fills a 390×660 stage: cropped at the sides; worked by hand: 2·atan(195 / (960/tan 33.5° × 390/1080))
  near(A.screenFov({ vw: 1080, vh: 1920, cw: 390, ch: 660 }), 40.84, 0.05, "portrait 1080×1920");
  // a landscape stream (desktop webcam) on the same stage: heavily cropped, narrower
  near(A.screenFov({ vw: 640, vh: 480, cw: 390, ch: 660 }), 32.7, 0.05, "landscape 640×480");
  // the calibration factor widens or narrows it
  assert.ok(A.screenFov({ vw: 1080, vh: 1920, cw: 390, ch: 660, k: 1.2 }) > 40.84 + 3);
  // the fov is across the stage's short side, as the dome projection uses it
  near(A.screenFov({ vw: 1920, vh: 1080, cw: 900, ch: 500 }), 2 * Math.atan(250 / ((960 / Math.tan(33.5 * Math.PI / 180)) * Math.max(900 / 1920, 500 / 1080))) * 180 / Math.PI, 1e-6, "landscape stage");
  assert.equal(A.screenFov({ vw: 0, vh: 0, cw: 390, ch: 660 }), null, "no picture yet");
});

test("SKY-080: the user's alignment is read back clamped; anything else is the default", () => {
  assert.deepEqual(A.DEFAULT_CAL, { daz: 0, dalt: 0, k: 1 });
  assert.deepEqual(A.parseCal('{"daz":12.5,"dalt":-3,"k":1.1}'), { daz: 12.5, dalt: -3, k: 1.1 });
  assert.deepEqual(A.parseCal('{"daz":400,"dalt":-90,"k":9}'), { daz: 45, dalt: -20, k: 1.4 }, "clamped");
  for (const bad of [null, "", "x", "[]", '{"daz":"1"}', '{"k":null}']) assert.deepEqual(A.parseCal(bad), A.DEFAULT_CAL, String(bad));
  assert.deepEqual(A.clampCal({ daz: -50, dalt: 30, k: 0.1 }), { daz: -45, dalt: 20, k: 0.7 });
});

test("SKY-082 front camera: it looks out of the screen, so the sky behind the phone; a wider lens by default", () => {
  assert.deepEqual(A.facingView({ az: 30, alt: 20 }, "user"), { az: 210, alt: -20 });
  assert.deepEqual(A.facingView({ az: 300, alt: -10 }, "user"), { az: 120, alt: 10 });
  assert.deepEqual(A.facingView({ az: 30, alt: 20 }, "environment"), { az: 30, alt: 20 });
  assert.equal(A.longFovFor("user"), 72);
  assert.equal(A.longFovFor("environment"), A.DEFAULT_LONG_FOV);
  assert.ok(A.screenFov({ vw: 1080, vh: 1920, cw: 390, ch: 660, longFov: A.longFovFor("user") }) > A.screenFov({ vw: 1080, vh: 1920, cw: 390, ch: 660 }));
});

test("SKY-083 camera errors: say why the camera did not open, and retry with lighter requests only when that can help", () => {
  assert.equal(A.cameraErrorKind({ name: "NotAllowedError" }), "blocked");
  assert.equal(A.cameraErrorKind({ name: "SecurityError" }), "blocked");
  assert.equal(A.cameraErrorKind({ name: "NotReadableError" }), "busy");
  assert.equal(A.cameraErrorKind({ name: "AbortError" }), "busy");
  assert.equal(A.cameraErrorKind({ name: "NotFoundError" }), "missing");
  assert.equal(A.cameraErrorKind({ name: "OverconstrainedError" }), "missing");
  assert.equal(A.cameraErrorKind(null), "other");
  const tries = A.cameraAttempts("user");
  assert.equal(tries.length, 3);
  assert.deepEqual(tries[0].video.facingMode, { ideal: "user" });
  assert.ok(tries[0].video.width, "first the sharp picture");
  assert.deepEqual(tries[1], { video: { facingMode: { ideal: "user" } }, audio: false }, "then any size");
  assert.deepEqual(tries[2], { video: true, audio: false }, "then any camera at all");
  assert.equal(A.retryable("busy"), true);
  assert.equal(A.retryable("missing"), true);
  assert.equal(A.retryable("blocked"), false, "asking again cannot lift a block");
});

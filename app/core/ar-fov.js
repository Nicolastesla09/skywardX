/* SKY-080: Camera AR — draw the sky with the same field of view as the live camera picture under it, so a label sits
   on the real star. The picture fills the stage with object-fit: cover (cropped, never stretched); the dome projection
   is rectilinear like a phone lens, and its fov is measured across the stage's short side. A phone's main camera
   (≈26 mm equivalent on a 4:3 sensor) sees ≈67° along its long side; the user's alignment (a turn, a tilt and a
   scale factor, set by dragging and pinching) corrects the compass and the lens. Pure, so it is testable in Node. */
(function (global) {
  "use strict";
  const DEG = Math.PI / 180;
  const DEFAULT_LONG_FOV = 67;
  const FRONT_LONG_FOV = 72;   // SKY-082: selfie cameras are a little wider (≈22–24 mm equivalent)
  const DEFAULT_CAL = Object.freeze({ daz: 0, dalt: 0, k: 1 });
  const LIM = { daz: 45, dalt: 20, kMin: 0.7, kMax: 1.4 };

  function screenFov(o) {
    const vw = Number(o && o.vw), vh = Number(o && o.vh), cw = Number(o && o.cw), ch = Number(o && o.ch);
    if (!(vw > 0 && vh > 0 && cw > 0 && ch > 0)) return null;
    const longFov = Math.max(20, Math.min(120, (Number(o.longFov) || DEFAULT_LONG_FOV) * (Number(o.k) || 1)));
    const f = (Math.max(vw, vh) / 2) / Math.tan((longFov / 2) * DEG);   // focal length in video pixels
    const F = f * Math.max(cw / vw, ch / vh);                            // …in stage pixels after the cover scaling
    return (2 * Math.atan((Math.min(cw, ch) / 2) / F)) / DEG;
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function clampCal(c) {
    return { daz: clamp(c.daz, -LIM.daz, LIM.daz), dalt: clamp(c.dalt, -LIM.dalt, LIM.dalt), k: clamp(c.k, LIM.kMin, LIM.kMax) };
  }
  function parseCal(raw) {
    let o;
    try { o = JSON.parse(raw); } catch (e) { return Object.assign({}, DEFAULT_CAL); }
    if (!o || typeof o !== "object" || Array.isArray(o)) return Object.assign({}, DEFAULT_CAL);
    const ok = ["daz", "dalt", "k"].every((n) => typeof o[n] === "number" && Number.isFinite(o[n]));
    return ok ? clampCal(o) : Object.assign({}, DEFAULT_CAL);
  }

  /* SKY-082: the front camera looks out of the screen, the opposite way to the back camera: the sky it sees is the
     one behind the phone (azimuth + 180°) and its tilt is mirrored (alt → −alt). The picture is shown as the camera
     takes it (not mirrored like a selfie preview), so the dome is drawn for that direction with no flip. */
  function facingView(v, facing) {
    if (facing !== "user") return { az: v.az, alt: v.alt };
    return { az: ((v.az + 180) % 360 + 360) % 360, alt: -v.alt };
  }
  function longFovFor(facing) { return facing === "user" ? FRONT_LONG_FOV : DEFAULT_LONG_FOV; }

  /* SKY-083: why getUserMedia failed, in words the user can act on, and a lighter retry where that can help: some
     phones refuse a 1920×1080 request or a camera another app holds for a moment ("Could not start video source"). */
  function cameraErrorKind(err) {
    const n = err && err.name;
    if (n === "NotAllowedError" || n === "SecurityError" || n === "PermissionDeniedError") return "blocked";
    if (n === "NotReadableError" || n === "TrackStartError" || n === "AbortError") return "busy";
    if (n === "NotFoundError" || n === "DevicesNotFoundError" || n === "OverconstrainedError" || n === "ConstraintNotSatisfiedError") return "missing";
    return "other";
  }
  function retryable(kind) { return kind !== "blocked"; }
  function cameraAttempts(facing) {
    const fm = { ideal: facing === "user" ? "user" : "environment" };
    return [
      { video: { facingMode: fm, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: fm }, audio: false },
      { video: true, audio: false },
    ];
  }

  const api = { DEFAULT_LONG_FOV, FRONT_LONG_FOV, DEFAULT_CAL, screenFov, parseCal, clampCal, facingView, longFovFor, cameraErrorKind, retryable, cameraAttempts };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyARFov = api;
})(typeof window !== "undefined" ? window : globalThis);

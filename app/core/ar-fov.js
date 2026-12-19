/* SKY-080: Camera AR — draw the sky with the same field of view as the live camera picture under it, so a label sits
   on the real star. The picture fills the stage with object-fit: cover (cropped, never stretched); the dome projection
   is rectilinear like a phone lens, and its fov is measured across the stage's short side. A phone's main camera
   (≈26 mm equivalent on a 4:3 sensor) sees ≈67° along its long side; the user's alignment (a turn, a tilt and a
   scale factor, set by dragging and pinching) corrects the compass and the lens. Pure, so it is testable in Node. */
(function (global) {
  "use strict";
  const DEG = Math.PI / 180;
  const DEFAULT_LONG_FOV = 67;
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

  const api = { DEFAULT_LONG_FOV, DEFAULT_CAL, screenFov, parseCal, clampCal };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyARFov = api;
})(typeof window !== "undefined" ? window : globalThis);

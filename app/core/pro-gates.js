/* SKY-071: what the free tier sees of the far future and of the Pro embodiments (owner's decision, 2026-12-18).
   Pure, so the rule is testable in Node. Every decision still goes through SkyLicense.can() in the app; nothing here
   grants anything. Free: the past and today, up to 1 million years ahead, and becoming any planet. Pro: the far future
   (the Sun's red giant, stars dying, the universe going dark) and becoming JWST, Hubble, Voyager 1 or a ray of light.
   Both get a short preview first: watch, then the lock. */
(function (global) {
  "use strict";
  const FUTURE_FREE_GYR = 0.001;      // 1 Myr from now
  const FUTURE_PREVIEW_MS = 6000;     // after a ⏩ / ▶ into the far future: this long, then back to today
  const EMBODY_PREVIEW_MS = 8000;     // a Pro embodiment: this long, then the lock
  function clampFuture(t, pro) {
    const v = Number.isFinite(t) ? t : 0;
    if (pro || v <= FUTURE_FREE_GYR) return { t: v, locked: false };
    return { t: FUTURE_FREE_GYR, locked: true };
  }
  function embodyIsPro(kind) { return kind !== "body"; }
  const api = { FUTURE_FREE_GYR, FUTURE_PREVIEW_MS, EMBODY_PREVIEW_MS, clampFuture, embodyIsPro };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyProGates = api;
})(typeof window !== "undefined" ? window : globalThis);

/* SKY-014: sharing a 📸 sky photo is free for the first 7 days after the app was first opened, then it needs Pro.
   Pure, so the rule is testable in Node. This only ever SHORTENS the free window: nothing here grants Pro (every
   Pro decision still goes through SkyLicense.can("share_unlimited")). The first-open time is kept on the device and,
   in the store apps, also read from RevenueCat (customerInfo.firstSeen); the EARLIER of the two counts, so clearing
   the app's data does not restart the trial once the store is connected. A clock set back is clamped to "now". */
(function (global) {
  "use strict";
  const TRIAL_DAYS = 7;
  const DAY_MS = 86400000;
  const KEY = "skyward_first_seen_v1";

  const valid = (n) => typeof n === "number" && Number.isFinite(n) && n > 0;
  function read(storage) {
    if (!storage) return null;
    try {
      const raw = typeof storage.get === "function" ? storage.get(KEY) : typeof storage.getItem === "function" ? storage.getItem(KEY) : null;
      const n = Number(raw);
      return raw != null && raw !== "" && valid(n) ? n : null;
    } catch (e) { return null; }
  }
  function write(storage, ms) {
    if (!storage) return;
    try {
      if (typeof storage.set === "function") storage.set(KEY, String(ms));
      else if (typeof storage.setItem === "function") storage.setItem(KEY, String(ms));
    } catch (e) { /* storage may be blocked: the trial then just starts again next time */ }
  }

  /* The stored first-open time, written once. Garbage is replaced by now; a time in the future (clock moved back
     since) counts as now but is left in storage as it was. */
  function firstSeen(storage, nowMs) {
    const now = valid(nowMs) ? nowMs : Date.now();
    const n = read(storage);
    if (n == null) { write(storage, now); return now; }
    return Math.min(n, now);
  }

  function status(o) {
    const opts = o || {};
    const now = valid(opts.nowMs) ? opts.nowMs : Date.now();
    if (opts.pro) return { allowed: true, daysLeft: null, expired: false };
    const seen = [opts.firstSeenMs, opts.nativeFirstSeenMs].filter(valid).map((v) => Math.min(v, now));
    const first = seen.length ? Math.min.apply(null, seen) : now;
    const left = TRIAL_DAYS * DAY_MS - (now - first);
    if (left <= 0) return { allowed: false, daysLeft: 0, expired: true };
    return { allowed: true, daysLeft: Math.min(TRIAL_DAYS, Math.ceil(left / DAY_MS)), expired: false };
  }

  const api = { TRIAL_DAYS, KEY, firstSeen, status };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyShareTrial = api;
})(typeof window !== "undefined" ? window : globalThis);

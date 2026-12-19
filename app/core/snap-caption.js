/* SKY-078: the words under a shared photo of the sky — what it shows, when (in the observer's own time zone), and
   where, only when the user leaves the place on. Pure, so it is testable in Node; the app draws it on the image.
   The place is on by default only for a city picked from the list: a GPS fix or a typed address can be someone's
   home, so those start off and the user turns them on. */
(function (global) {
  "use strict";
  const MAX_TITLE = 80;

  function parts(ms, tz) {
    const d = new Date(Number.isFinite(ms) ? ms : Date.now());
    let p;
    try {
      p = new Intl.DateTimeFormat("en-GB", { timeZone: tz || "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
    } catch (e) {
      p = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
    }
    const g = (t) => (p.find((x) => x.type === t) || {}).value || "00";
    return { y: g("year"), mo: g("month"), d: g("day"), h: g("hour"), mi: g("minute") };
  }

  function clean(s) {
    return String(s || "").replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "").replace(/^[⏪🔴🔭]\uFE0F?\s*/u, "").trim();
  }

  function caption(o) {
    const en = o && o.lang === "en";
    let title = clean(o && o.title);
    if (title.length > MAX_TITLE) title = title.slice(0, MAX_TITLE - 1).trimEnd() + "…";
    if (!title) title = en ? "The night sky" : "Bầu trời đêm";
    const t = parts(o && o.ms, o && o.tz);
    let line = t.d + "/" + t.mo + "/" + t.y + " · " + t.h + ":" + t.mi;
    const place = clean(o && o.place).slice(0, 40);
    if (o && o.withPlace && place) line += " · " + place;
    return { title, line, brand: "SkyWardX" };
  }

  function placeByDefault(locSource) { return locSource === "preset"; }

  function fileName(ms, tz) {
    const t = parts(ms, tz);
    return "skywardx-" + t.y + "-" + t.mo + "-" + t.d + "-" + t.h + t.mi + ".png";
  }

  const api = { caption, placeByDefault, fileName };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkySnap = api;
})(typeof window !== "undefined" ? window : globalThis);

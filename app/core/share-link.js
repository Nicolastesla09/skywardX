/* SKY-145: a link that opens the same object, UTC time and view in any browser.
   Only three things ever go in or come out: obj (a catalog id), t (UTC, to the minute) and view (a known sky mode).
   Never a position, a place name, profile or birth data, or a token; anything else in the address is ignored. */
(function () {
  "use strict";
  const MODES = ["globe3d", "dome2d", "cockpit3d", "orbit3d", "system3d"];
  const KEYS = ["obj", "t", "view"];
  const MIN_MS = Date.UTC(1900, 0, 1), MAX_MS = Date.UTC(2100, 11, 31, 23, 59);
  const ID_RE = /^[\p{L}\p{N} _.'+()-]{1,64}$/u;   // shape only; the caller's catalog is the allowlist
  const T_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/;
  const initialSearch = typeof location === "object" ? location.search : "";   // before anything rewrites the address

  function okTime(ms) { return Number.isFinite(ms) && ms >= MIN_MS && ms <= MAX_MS; }
  function isoMinute(ms) { return new Date(ms).toISOString().slice(0, 16) + "Z"; }

  /* the public address of the app, or "" when none is known (then there is no link to give) */
  function siteBase(win) {
    const set = win.SkySite && win.SkySite.origin;
    if (set) return /^https:\/\/[^/?#]+\/?$/.test(set) ? set.replace(/\/$/, "") + "/" : "";
    const l = win.location;
    if (!l || l.protocol !== "https:" || /^(localhost|127(\.\d+){3}|\[::1\])$|\.localhost$/.test(l.hostname)) return "";
    return l.origin + l.pathname.replace(/[^/]*\.html$/, "").replace(/\/?$/, "/");
  }

  /* o: {base, id, ms, mode, knownId(id)} → URL, or "" without a base */
  function build(o) {
    if (!o.base) return "";
    const q = new URLSearchParams();
    if (o.id && ID_RE.test(o.id) && o.knownId(o.id)) q.set("obj", o.id);
    if (okTime(o.ms)) q.set("t", isoMinute(o.ms));
    if (MODES.includes(o.mode)) q.set("view", o.mode);
    const s = q.toString().replace(/%3A/g, ":");
    return s ? o.base + "?" + s : o.base;
  }

  /* → {id?, ms?, mode?} or null when the address holds nothing usable */
  function parse(search, knownId) {
    const q = new URLSearchParams(search), out = {};
    const id = q.get("obj"), t = q.get("t"), view = q.get("view");
    if (id && ID_RE.test(id) && knownId(id)) out.id = id;
    if (t && T_RE.test(t)) {
      const ms = Date.parse(t);
      if (okTime(ms) && isoMinute(ms) === t) out.ms = ms;   // rejects 2026-02-31
    }
    if (MODES.includes(view)) out.mode = view;
    return Object.keys(out).length ? out : null;
  }

  /* the address without our three keys, so a reload does not send the user back to an old time */
  function strip(href) {
    const u = new URL(href);
    KEYS.forEach((k) => u.searchParams.delete(k));
    return u.pathname + u.search + u.hash;
  }

  const api = { MODES, initialSearch, siteBase, build, parse, strip, isoMinute };
  if (typeof window === "object") window.SkyShareLink = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})();

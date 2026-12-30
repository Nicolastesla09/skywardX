/* SKY-235: the data files that a daily job on GitHub renews (assets/live/*.json, tools/live/).
   The website reads its own copy (network first, the service worker keeps the last one for offline use); the Android
   app asks the live site first and falls back on the copy it was built with. Of the copies that arrive the newest
   valid one wins. Data only: numbers and short strings, put on the page with textContent.
   module.exports under node, window.SkyLive in the browser. */
(function (global) {
  "use strict";
  const NAMES = ["small-worlds", "exoplanets", "daily"];
  const MAX_BYTES = 8e6, WAIT_MS = 12000;
  const kept = {};

  function valid(name, d) {
    return !!d && typeof d === "object" && d.v === 1 && d.kind === name && Number.isFinite(Date.parse(d.made));
  }
  function urls(name) {
    const file = "assets/live/" + name + ".json";
    const cap = global.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
    const site = global.SkySite && global.SkySite.origin;
    return native && site ? [site + "/" + file, "./" + file] : ["./" + file];
  }
  async function get(url, fetchImpl) {
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), WAIT_MS) : 0;
    try {
      const res = await fetchImpl(url, ctl ? { signal: ctl.signal } : undefined);
      if (!res.ok) return null;
      const text = await res.text();
      return text.length > MAX_BYTES ? null : JSON.parse(text);
    } catch (_) { return null; } finally { if (timer) clearTimeout(timer); }
  }
  /* The data of one file, or null when no copy can be read. Asked again within the hour it answers from memory. */
  function load(name, opts) {
    const o = opts || {}, now = o.now || Date.now;
    if (NAMES.indexOf(name) < 0) return Promise.resolve(null);
    const k = kept[name];
    if (k && now() - k.at < 3600000) return k.job;
    const fetchImpl = o.fetchImpl || (global.fetch && global.fetch.bind(global));
    if (!fetchImpl) return Promise.resolve(null);
    const job = Promise.all((o.urls || urls(name)).map((u) => get(u, fetchImpl))).then((all) => {
      const good = all.filter((d) => valid(name, d)).sort((a, b) => Date.parse(b.made) - Date.parse(a.made))[0] || null;
      if (!good) delete kept[name];
      return good;
    });
    kept[name] = { at: now(), job };
    return job;
  }
  const forget = () => { for (const n in kept) delete kept[n]; };
  // whole days since the file was made
  const age = (d, nowMs) => Math.max(0, Math.floor(((nowMs == null ? Date.now() : nowMs) - Date.parse(d.made)) / 86400000));

  const api = { NAMES, load, valid, urls, forget, age };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyLive = api;
})(typeof window !== "undefined" ? window : globalThis);

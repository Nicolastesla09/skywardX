/* SkyNotify (SKY-048): which new post to announce inside the app — the newest one nobody has read in the
   🔔 tab or been shown before; one banner per check, never twice. No system notifications.
   Pure: module.exports under node, window.SkyNotify in the browser. */
(function (global) {
  "use strict";

  const MAX_LIST = 300;

  /* feed items → { item: the one to announce or null, announced: updated list } */
  function pickNews(feed, seen, announced) {
    const s = new Set(seen || []), a = new Set(announced || []);
    const fresh = (feed || []).filter((i) => i && i.status !== "missed" && !s.has(i.id) && !a.has(i.id));
    const ids = (feed || []).map((i) => i.id);
    const next = ids.concat((announced || []).filter((x) => ids.indexOf(x) < 0)).slice(0, MAX_LIST);
    return { item: fresh.length ? fresh.slice().sort((x, y) => y.at - x.at)[0] : null, announced: next };
  }
  function parseList(raw) {
    try { const a = JSON.parse(raw); return Array.isArray(a) ? a.filter((x) => typeof x === "string").slice(0, MAX_LIST) : []; } catch (e) { return []; }
  }

  const api = { pickNews, parseList, KEY_ANNOUNCED: "skw_news_announced_v1" };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyNotify = api;
})(typeof window !== "undefined" ? window : globalThis);

/* SkyNotify (SKY-048): phone-style notifications, only when the user turns them on and allows them.
   - Sky reminders are scheduled on the device (Android: @capacitor/local-notifications) from SkyEvents, so the
     user's place never leaves the phone: an hour before an eclipse, opposition or greatest elongation, and at
     20:00 local on the evening of a meteor-shower peak. Moon phases are left to the in-app list.
   - A new post in the feed becomes one notice per check (the newest one nobody has read or been told about).
   Pure: module.exports under node, window.SkyNotify in the browser. */
(function (global) {
  "use strict";

  const H = 3600000, DAY = 86400000;
  const KINDS = { lunarEclipse: 1, solarEclipse: 1, opposition: 1, elongation: 1, meteorPeak: 1 };
  const MAX_LIST = 300;

  /* stable positive 31-bit id from a string (the plugin wants ints) */
  function idOf(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 1) % 2147483646) + 1;
  }
  function when(ev, tzOffsetMin) {
    if (ev.kind !== "meteorPeak") return ev.at - H;
    // the evening before the peak's morning: 20:00 local on the local date of (peak − 12 h)
    const off = tzOffsetMin * 60000, local = ev.at - 12 * H + off;
    const day = Math.floor(local / DAY) * DAY;
    return day + 20 * H - off;
  }
  function planReminders(events, nowMs, opt) {
    const o = opt || {}, en = o.lang === "en", days = o.days || 30;
    const tz = Number.isFinite(o.tzOffsetMin) ? o.tzOffsetMin : -new Date(nowMs).getTimezoneOffset();
    const out = [];
    for (const ev of Array.isArray(events) ? events : []) {
      if (!ev || !KINDS[ev.kind] || ev.localVisible === false || typeof ev.id !== "string" || !Number.isFinite(ev.at)) continue;
      const at = when(ev, tz);
      if (at < nowMs + 60000 || at > nowMs + days * DAY) continue;
      const name = String((en ? ev.en : ev.vi) || ev.vi || "");
      const body = ev.kind === "meteorPeak"
        ? (en ? "Tonight is the peak. Find a dark spot and look up after midnight." : "Đêm nay là cực điểm. Tìm chỗ tối và ngắm sau nửa đêm.")
        : (en ? "In 1 hour. Tap to see where to look." : "Còn 1 giờ nữa. Chạm để xem nhìn hướng nào.");
      out.push({ key: ev.id, id: idOf("sky:" + ev.id), at, title: "🔭 " + name, body, evAt: ev.at });
    }
    return out.sort((a, b) => a.at - b.at);
  }

  /* feed items newest first → { item: the one to announce or null, announced: updated list } */
  function pickNews(feed, seen, announced) {
    const s = new Set(seen || []), a = new Set(announced || []);
    const fresh = (feed || []).filter((i) => i && !s.has(i.id) && !a.has(i.id));
    const ids = (feed || []).map((i) => i.id);
    const next = ids.concat((announced || []).filter((x) => ids.indexOf(x) < 0)).slice(0, MAX_LIST);
    return { item: fresh.length ? fresh.slice().sort((x, y) => y.at - x.at)[0] : null, announced: next };
  }
  function parseList(raw) {
    try { const a = JSON.parse(raw); return Array.isArray(a) ? a.filter((x) => typeof x === "string").slice(0, MAX_LIST) : []; } catch (e) { return []; }
  }

  const api = { planReminders, pickNews, parseList, idOf, KEY_ON: "skw_notify_on_v1", KEY_ANNOUNCED: "skw_news_announced_v1", KEY_SCHEDULED: "skw_notify_sched_v1" };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyNotify = api;
})(typeof window !== "undefined" ? window : globalThis);

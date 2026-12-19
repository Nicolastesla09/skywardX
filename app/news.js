/* SkyNews (SKY-047): the in-app notification feed.
   Two sources: the owner's posts in assets/news.json (fetched fresh, kept for offline) and the coming sky events
   for the user's place (computed on the device by SkyEvents). Everything from the feed is treated as untrusted
   text: plain strings only, control/bidi characters stripped, lengths capped, and actions limited to the app's
   own tabs, a star search, or an https link. Pure: module.exports under node, window.SkyNews in the browser. */
(function (global) {
  "use strict";

  const DAY = 86400000;
  const TAGS = ["news", "update", "sky", "promo"];
  const TABS = ["sky", "via", "tuvi", "profile", "settings"];
  const MAX_ITEMS = 50, MAX_TITLE = 120, MAX_BODY = 600, MAX_SEEN = 300;
  const ID_RE = /^[a-z0-9][a-z0-9._:-]{0,63}$/i;

  function clean(s, max) {
    if (typeof s !== "string") return "";
    // C0/C1 controls (newlines kept), zero-width and bidi overrides
    const t = s.replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩﻿]/g, "").trim();
    return t.length > max ? t.slice(0, max - 1) + "…" : t;
  }
  function langPair(v, max) {
    if (typeof v === "string") { const s = clean(v, max); return s ? { vi: s, en: "" } : null; }
    if (!v || typeof v !== "object") return null;
    const vi = clean(v.vi, max), en = clean(v.en, max);
    return vi || en ? { vi, en } : null;
  }
  function text(pair, lang) {
    if (!pair) return "";
    return (lang === "en" ? pair.en || pair.vi : pair.vi || pair.en) || "";
  }
  function action(a) {
    if (!a || typeof a !== "object" || typeof a.value !== "string") return null;
    if (a.type === "tab" && TABS.indexOf(a.value) >= 0) return { type: "tab", value: a.value };
    if (a.type === "search") { const v = clean(a.value, 60); return v ? { type: "search", value: v } : null; }
    if (a.type === "map" && a.value === "solar") return { type: "map", value: "solar" };   // SKY-075: the universe map
    if (a.type === "help") return { type: "help", value: "" }; // SKY-053: opens 💬 Hỏi đáp
    if (a.type === "ar" && (a.value === "back" || a.value === "front")) return { type: "ar", value: a.value };   // SKY-084: opens Camera AR
    if (a.type === "url") {
      let u = null;
      try { u = new URL(a.value); } catch (e) { u = null; }
      return u && u.protocol === "https:" ? { type: "url", value: u.href } : null;
    }
    return null;
  }
  function time(v) {
    if (typeof v !== "string" || v.length > 40) return NaN;
    return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + "T00:00:00Z" : v);
  }

  /* the owner's feed → items { id, at, tag, title, body, action }, newest first; items dated in the future
     (scheduled) and items past their "until" are left out */
  function sanitizeFeed(json, nowMs) {
    const list = json && Array.isArray(json.items) ? json.items : [];
    const out = [], ids = {};
    for (let i = 0; i < list.length && out.length < MAX_ITEMS; i++) {
      const r = list[i];
      if (!r || typeof r !== "object" || typeof r.id !== "string" || !ID_RE.test(r.id) || ids[r.id]) continue;
      const at = time(r.date);
      if (!Number.isFinite(at) || at > nowMs) continue;
      const until = r.until != null ? time(r.until) : NaN;
      if (Number.isFinite(until) && until < nowMs) continue;
      const title = langPair(r.title, MAX_TITLE);
      if (!title) continue;
      ids[r.id] = 1;
      out.push({ id: r.id, at, tag: TAGS.indexOf(r.tag) >= 0 ? r.tag : "news", title, body: langPair(r.body, MAX_BODY), action: action(r.action) });
    }
    return out.sort((a, b) => b.at - a.at);
  }

  /* SkyEvents.upcoming() rows in the next `days` → notices (soonest first) */
  /* SKY-054: opts.pastDays keeps events that are over (status "missed", newest first, after the coming ones);
     opts.status(ev, nowMs) → "upcoming" | "now" | "missed" (SkyEvents.status) */
  function fromEvents(events, nowMs, days, opts) {
    const end = nowMs + (days || 7) * DAY;
    const o = opts || {}, from = nowMs - (o.pastDays ? o.pastDays * DAY : DAY / 2);
    const rows = (Array.isArray(events) ? events : [])
      .filter((e) => e && typeof e.id === "string" && Number.isFinite(e.at) && e.at >= from && e.at < end)
      .map((e) => {
        const it = {
          id: "sky:" + e.id, at: e.at, tag: "sky", localVisible: e.localVisible,
          title: { vi: clean(e.vi, MAX_TITLE), en: clean(e.en, MAX_TITLE) }, body: null,
          action: o.status ? { type: "event", value: String(e.at), ev: e.id } : { type: "event", value: String(e.at) },
        };
        if (o.status) it.status = o.status(e, nowMs);
        return it;
      });
    const past = rows.filter((r) => r.status === "missed").sort((a, b) => b.at - a.at);
    return rows.filter((r) => r.status !== "missed").sort((a, b) => a.at - b.at).concat(past);
  }

  function unread(items, seen) {
    const s = new Set(seen || []);
    return (items || []).filter((i) => i.status !== "missed" && !s.has(i.id)).length;
  }
  function markSeen(seen, items) {
    const now = (items || []).map((i) => i.id);
    const keep = (seen || []).filter((id) => now.indexOf(id) < 0);
    return now.concat(keep).slice(0, MAX_SEEN);
  }
  function parseSeen(raw) {
    try { const a = JSON.parse(raw); return Array.isArray(a) ? a.filter((x) => typeof x === "string").slice(0, MAX_SEEN) : []; } catch (e) { return []; }
  }
  function serializeSeen(seen) { return JSON.stringify((seen || []).slice(0, MAX_SEEN)); }

  const api = { sanitizeFeed, fromEvents, unread, markSeen, parseSeen, serializeSeen, text, TABS, KEY_SEEN: "skw_news_seen_v1", KEY_CACHE: "skw_news_cache_v1" };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyNews = api;
})(typeof window !== "undefined" ? window : globalThis);

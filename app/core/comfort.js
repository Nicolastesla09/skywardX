/* SkyComfort (SKY-086…089): small things that make the app easier to live with.
   - pickLang: the first visit follows the device language (Vietnamese devices → vi, everything else → en).
   - createWakeLock: keep the screen on while the user holds the phone up to the sky (camera AR, AR compass,
     Đi theo sao). Several features can ask at once; the lock is held while any of them wants it and is taken
     again when the app comes back to the foreground (the browser drops it when the page is hidden).
   - createErrorLog: the last few script errors are kept on the device only, so "Báo lỗi" can attach them when the
     user chooses to send a report. Nothing is sent by itself.
   - backup: export / import the user's own settings and natal profiles as one JSON file (no server). Only a fixed
     list of keys moves; licences, sessions and caches never do, so a file cannot grant anything.
   Pure: module.exports under node, window.SkyComfort in the browser. */
(function (global) {
  "use strict";

  function pickLang(list) {
    const first = (Array.isArray(list) ? list : [list]).map((x) => String(x || "").trim()).find(Boolean);
    if (!first) return "vi";
    return /^vi\b/i.test(first) ? "vi" : "en";
  }

  function createWakeLock(nav, doc) {
    const reasons = new Set();
    let sentinel = null, pending = false;
    const supported = !!(nav && nav.wakeLock && typeof nav.wakeLock.request === "function");
    async function take() {
      if (!supported || sentinel || pending || !reasons.size) return;
      if (doc && doc.visibilityState && doc.visibilityState !== "visible") return;
      pending = true;
      try {
        const s = await nav.wakeLock.request("screen");
        if (!reasons.size) { try { await s.release(); } catch (e) { /* ignore */ } }
        else { sentinel = s; if (s.addEventListener) s.addEventListener("release", () => { if (sentinel === s) sentinel = null; }); }
      } catch (e) { /* battery saver, not allowed here: the screen just follows the system timeout */ }
      pending = false;
    }
    function drop() { const s = sentinel; sentinel = null; if (s) { try { s.release(); } catch (e) { /* ignore */ } } }
    if (doc && doc.addEventListener) doc.addEventListener("visibilitychange", () => { if (doc.visibilityState === "visible") take(); });
    return {
      supported,
      want(reason, on) {
        if (on) reasons.add(String(reason)); else reasons.delete(String(reason));
        if (reasons.size) return take();
        drop();
        return Promise.resolve();
      },
      held: () => !!sentinel,
      reasons: () => [...reasons],
    };
  }

  const ERR_KEY = "skw_errlog_v1", ERR_MAX = 20, ERR_LEN = 300;
  function createErrorLog(store, nowFn) {
    const now = nowFn || (() => Date.now());
    const read = () => {
      try { const a = JSON.parse(store.getItem(ERR_KEY) || "[]"); return Array.isArray(a) ? a.filter((e) => e && typeof e.m === "string") : []; }
      catch (e) { return []; }
    };
    let lastSig = "", lastT = 0;
    function add(msg, src, line) {
      const m = String(msg || "Error").slice(0, ERR_LEN);
      const s = String(src || "").replace(/^[a-z]+:\/\/[^/]*/i, "").slice(0, 120);   // keep the file path, drop the host
      const sig = m + "|" + s + "|" + (line | 0), t = now();
      if (sig === lastSig && t - lastT < 5000) return false;   // the same error every frame is one entry
      lastSig = sig; lastT = t;
      const a = read(); a.push({ t, m, s, l: line | 0 });
      try { store.setItem(ERR_KEY, JSON.stringify(a.slice(-ERR_MAX))); } catch (e) { /* storage full */ }
      return true;
    }
    function attach(win) {
      if (!win || !win.addEventListener) return;
      win.addEventListener("error", (e) => { if (e && e.message) add(e.message, e.filename, e.lineno); });
      win.addEventListener("unhandledrejection", (e) => { const r = e && e.reason; add("Promise: " + ((r && (r.message || r.name)) || String(r)), "", 0); });
    }
    function text(meta) {
      const lines = read().map((e) => new Date(e.t).toISOString().slice(0, 19) + "  " + e.m + (e.s ? "  @" + e.s + ":" + e.l : ""));
      const head = meta ? Object.keys(meta).map((k) => k + ": " + meta[k]) : [];
      return head.concat(lines.length ? lines : ["(no errors recorded)"]).join("\n");
    }
    return { add, attach, read, text, clear: () => { try { store.removeItem(ERR_KEY); } catch (e) { /* ignore */ } }, KEY: ERR_KEY };
  }

  // Keys that belong to the user and are safe to move between devices. Prefix match.
  const BACKUP_KEYS = [
    "skyward_profile", "skyward_tuvi", "skyward_location_v1", "skyward_lang_v1", "skyward_markers_v1", "skyward_lab_level",
    "skyward_ui_complexity", "skyward_guides_v1", "skyward_v31_app_mode", "skyward_rail_open_v1",
    "skw_sel_color_v1", "skw_red_night_v1", "skw_ar_cal", "skw_starnav_v1", "skw_ui_scale_v1", "skw_motion_v1",
    "SKYWARD_PEOPLE_V1",   // the relatives list: their names and birth data
  ];
  const PEOPLE_KEY = "SKYWARD_PEOPLE_V1", MAX_PEOPLE = 200;
  const ID = /^[\w-]{1,64}$/, WORD = /^[a-z_]{0,40}$/i;

  /* one person with known, well-shaped fields only, or null. The app puts id, dob and birthTime into HTML as they are. */
  function cleanPerson(p) {
    if (!p || typeof p !== "object") return null;
    const text = (v, max) => typeof v === "string" && v.length <= max;
    const time = text(p.birthTime || "", 5) && /^(\d{1,2}:\d{2})?$/.test(p.birthTime || "");
    const hc = p.hourChi === "" || p.hourChi == null ? null : Number(p.hourChi);
    const chi = hc === null ? !!p.birthTime : Number.isInteger(hc) && hc >= 0 && hc <= 11;
    if (!(ID.test(p.id || "") && text(p.name, 120) && p.name.trim() && /^\d{4}-\d{2}-\d{2}$/.test(p.dob || "") && time && chi &&
      (p.gender === "male" || p.gender === "female") && WORD.test(p.relation || "") && WORD.test(p.occupationGroup || "") && text(p.occupationDetail || "", 120))) return null;
    const out = {};
    for (const k of ["id", "name", "relation", "dob", "birthTime", "birthSouth", "hourChi", "gender", "occupationGroup", "occupationDetail"]) {
      if (p[k] !== undefined) out[k] = k === "birthSouth" ? p[k] === true : p[k];
    }
    return out;
  }

  /* the list as it may be stored, or null: then what is already on the device stays */
  function cleanPeople(raw) {
    let v;
    try { v = JSON.parse(raw); } catch (e) { return null; }
    const list = Array.isArray(v) ? v : v && v.people;
    if (!Array.isArray(list) || list.length > MAX_PEOPLE) return null;
    const people = list.map(cleanPerson).filter(Boolean);
    if (!people.length) return null;
    const activeId = v && people.some((p) => p.id === v.activeId) ? v.activeId : people[0].id;
    return JSON.stringify({ activeId, people });
  }
  const DENY = /licen|session|token|activation|auth|owner|founder|tier|entitle/i;
  const MAX_VALUE = 200000, MAX_TOTAL = 1000000;
  const allowedKey = (k) => typeof k === "string" && !DENY.test(k) && BACKUP_KEYS.some((p) => k === p || k.startsWith(p));

  function exportData(store, nowFn) {
    const data = {};
    let total = 0;
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (!allowedKey(k)) continue;
      const v = store.getItem(k);
      if (typeof v !== "string" || v.length > MAX_VALUE || total + v.length > MAX_TOTAL) continue;
      data[k] = v; total += v.length;
    }
    return { app: "skywardx", v: 1, at: new Date((nowFn || Date.now)()).toISOString(), data };
  }

  function importData(store, obj) {
    if (typeof obj === "string") { try { obj = JSON.parse(obj); } catch (e) { return { ok: false, error: "not_json" }; } }
    if (!obj || obj.app !== "skywardx" || obj.v !== 1 || !obj.data || typeof obj.data !== "object") return { ok: false, error: "not_backup" };
    const values = new Map();
    let total = 0;
    for (const k of Object.keys(obj.data)) {
      let v = obj.data[k];
      if (!allowedKey(k) || typeof v !== "string" || v.length > MAX_VALUE) continue;
      total += v.length;
      if (k === PEOPLE_KEY) v = cleanPeople(v);
      if (v !== null) values.set(k, v);
    }
    if (total > MAX_TOTAL) return { ok: false, error: "too_big" };
    const keys = [...values.keys()];
    for (const k of keys) { try { store.setItem(k, values.get(k)); } catch (e) { return { ok: false, error: "storage" }; } }
    return { ok: true, count: keys.length, skipped: Object.keys(obj.data).length - keys.length };
  }

  const api = { pickLang, createWakeLock, createErrorLog, exportData, importData, allowedKey, BACKUP_KEYS };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyComfort = api;
  // In the browser the error log starts as soon as this file loads, before the app's own scripts.
  if (typeof window !== "undefined" && global === window) {
    try { global.SkyErrors = createErrorLog(window.localStorage); global.SkyErrors.attach(window); } catch (e) { /* storage blocked */ }
  }
})(typeof window !== "undefined" ? window : globalThis);

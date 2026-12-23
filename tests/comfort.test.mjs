// SKY-085…092: Back button, wake lock, first-visit language, error log, backup, comfort settings wiring
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const C = require("../app/core/comfort.js");
const B = require("../app/ui/back-nav.js");

const memStore = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; }, _m: m,
  };
};

test("SKY-086: the first visit follows the device language", () => {
  assert.equal(C.pickLang(["vi-VN", "en-US"]), "vi");
  assert.equal(C.pickLang(["vi"]), "vi");
  assert.equal(C.pickLang(["en-GB", "vi-VN"]), "en");
  assert.equal(C.pickLang(["fr-FR"]), "en");
  assert.equal(C.pickLang([]), "vi");
  assert.equal(C.pickLang(["", null]), "vi");
});

test("SKY-086: the wake lock is held while any feature wants it and taken again on return", async () => {
  const calls = [];
  const listeners = {};
  const doc = { visibilityState: "visible", addEventListener: (ev, fn) => { listeners[ev] = fn; } };
  const mk = () => { const s = { released: false, ls: {}, addEventListener(ev, fn) { this.ls[ev] = fn; }, async release() { this.released = true; this.ls.release && this.ls.release(); } }; return s; };
  const nav = { wakeLock: { request: async (type) => { calls.push(type); return mk(); } } };
  const wl = C.createWakeLock(nav, doc);
  assert.equal(wl.supported, true);
  await wl.want("camera", true);
  await wl.want("starnav", true);
  assert.deepEqual(calls, ["screen"]);
  assert.equal(wl.held(), true);
  await wl.want("camera", false);
  assert.equal(wl.held(), true, "star navigation still wants it");
  await wl.want("starnav", false);
  assert.equal(wl.held(), false);
  await wl.want("camera", true);
  doc.visibilityState = "hidden";
  await wl.want("camera", false); await wl.want("camera", true);   // hidden page: no request
  assert.equal(calls.length, 2);
  doc.visibilityState = "visible"; listeners.visibilitychange();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls.length, 3);
  assert.equal(C.createWakeLock({}, doc).supported, false);
  await C.createWakeLock({}, doc).want("x", true);   // unsupported: no throw
});

test("SKY-088: the error log keeps the last 20 entries on the device, drops repeats and the host", () => {
  const st = memStore();
  let now = 1000;
  const log = C.createErrorLog(st, () => now);
  assert.equal(log.add("TypeError: x is undefined", "https://skywardx.netlify.app/index.html", 12), true);
  assert.equal(log.add("TypeError: x is undefined", "https://skywardx.netlify.app/index.html", 12), false, "same error within 5 s");
  now += 6000;
  assert.equal(log.add("TypeError: x is undefined", "https://skywardx.netlify.app/index.html", 12), true);
  assert.equal(log.read()[0].s, "/index.html");
  for (let i = 0; i < 30; i++) { now += 10; log.add("E" + i, "", i); }
  assert.equal(log.read().length, 20);
  assert.equal(log.read().at(-1).m, "E29");
  assert.match(log.text({ app: "SKYWARD" }), /^app: SKYWARD\n/);
  log.clear();
  assert.deepEqual(log.read(), []);
  st.setItem(log.KEY, "not json");
  assert.deepEqual(log.read(), []);
  const handlers = {};
  log.attach({ addEventListener: (ev, fn) => { handlers[ev] = fn; } });
  handlers.error({ message: "boom", filename: "app.js", lineno: 3 });
  handlers.unhandledrejection({ reason: new Error("nope") });
  assert.deepEqual(log.read().map((e) => e.m), ["boom", "Promise: nope"]);
});

test("SKY-089: a backup moves only the user's own settings, never licences or sessions", () => {
  const st = memStore();
  st.setItem("skyward_profile_v2", JSON.stringify({ name: "An" }));
  st.setItem("skyward_location_v1", "{\"lat\":10.8}");
  st.setItem("skw_sel_color_v1", "gold");
  st.setItem("skyward_v31_license_cache", "{\"tier\":\"pro\"}");
  st.setItem("skyward_v31_activation_id", "abc");
  st.setItem("skw_news_cache_v1", "[]");
  const data = C.exportData(st, () => 0);
  assert.equal(data.app, "skywardx");
  assert.deepEqual(Object.keys(data.data).sort(), ["skw_sel_color_v1", "skyward_location_v1", "skyward_profile_v2"]);

  const dst = memStore();
  const forged = { ...data, data: { ...data.data, skyward_v31_license_cache: "{\"tier\":\"founder\"}", skyward_profile_session: "x" } };
  const r = C.importData(dst, JSON.stringify(forged));
  assert.deepEqual(r, { ok: true, count: 3, skipped: 2 });
  assert.equal(dst.getItem("skyward_v31_license_cache"), null);
  assert.equal(dst.getItem("skyward_profile_v2"), JSON.stringify({ name: "An" }));
  assert.equal(C.importData(dst, "{oops").ok, false);
  assert.equal(C.importData(dst, { app: "other", v: 1, data: {} }).ok, false);
  assert.equal(C.importData(dst, { app: "skywardx", v: 1, data: { skyward_profile: "x".repeat(1100000) } }).count, 0);
  assert.equal(C.allowedKey("skyward_owner_flag"), false);
});

const PEOPLE = "SKYWARD_PEOPLE_V1";
const person = (over = {}) => ({ id: "p_1700000000000_0", name: "Nguyễn Thị Ân", relation: "mother", dob: "1960-02-03", birthTime: "07:30", birthSouth: false, hourChi: 4, gender: "female", occupationGroup: "health", occupationDetail: "Bác sĩ", ...over });

test("SKY-089: the relatives list goes into the backup and comes back", () => {
  const st = memStore();
  const list = { activeId: "p_2", people: [person(), person({ id: "p_2", name: "An", birthTime: "", hourChi: 0, gender: "male" })] };
  st.setItem(PEOPLE, JSON.stringify(list));
  const data = C.exportData(st, () => 0);
  assert.ok(data.data[PEOPLE]);
  const dst = memStore();
  assert.equal(C.importData(dst, JSON.stringify(data)).ok, true);
  assert.deepEqual(JSON.parse(dst.getItem(PEOPLE)), list);
});

test("SKY-089: an old backup, or an empty or broken list, never wipes the relatives already here", () => {
  const mine = JSON.stringify({ activeId: "p_1", people: [person({ id: "p_1" })] });
  for (const value of [undefined, "not json", "{}", "null", "\"x\"", "[]", JSON.stringify({ people: [] }), JSON.stringify({ people: "x" }), JSON.stringify({ people: [1, null, {}] })]) {
    const dst = memStore();
    dst.setItem(PEOPLE, mine);
    const data = { skw_sel_color_v1: "gold" };
    if (value !== undefined) data[PEOPLE] = value;
    const r = C.importData(dst, { app: "skywardx", v: 1, data });
    assert.equal(r.ok, true, String(value));
    assert.equal(r.count, 1, String(value));
    assert.equal(dst.getItem(PEOPLE), mine, String(value));
  }
});

test("SKY-089: a long name or work note is cut, not a reason to drop the person", () => {
  const dst = memStore();
  const long = person({ name: "Ă".repeat(300), occupationDetail: "😀".repeat(200) });
  const r = C.importData(dst, { app: "skywardx", v: 1, data: { [PEOPLE]: JSON.stringify([long]) } });
  assert.equal(r.peopleSkipped, undefined);
  const [p] = JSON.parse(dst.getItem(PEOPLE)).people;
  assert.equal(p.name, "Ă".repeat(120));
  assert.equal(p.occupationDetail, "😀".repeat(120));
});

test("SKY-089: skipped relatives are counted, and replacing a list is something the caller can ask about", () => {
  const mine = JSON.stringify({ activeId: "p_1", people: [person({ id: "p_1" })] });
  const file = (value) => ({ app: "skywardx", v: 1, data: { [PEOPLE]: value, skw_sel_color_v1: "gold" } });
  const dst = memStore();
  dst.setItem(PEOPLE, mine);
  assert.equal(C.importData(dst, file("oops"), {}).peopleSkipped, -1);
  assert.equal(C.importData(dst, file(JSON.stringify([1, null]))).peopleSkipped, 2);
  assert.equal(dst.getItem(PEOPLE), mine);
  const other = file(JSON.stringify([person({ id: "p_9" }), person({ dob: "x" })]));
  assert.deepEqual(C.peopleClash(dst, JSON.stringify(other)), { have: 1, incoming: 1 });
  const kept = C.importData(dst, other, { keepPeople: true });
  assert.deepEqual([kept.ok, kept.count, kept.peopleSkipped], [true, 1, undefined]);
  assert.equal(dst.getItem(PEOPLE), mine);
  assert.equal(C.importData(dst, other).peopleSkipped, 1);
  assert.equal(JSON.parse(dst.getItem(PEOPLE)).people[0].id, "p_9");
  assert.equal(C.peopleClash(dst, other), null, "the same list again: nothing to ask");
  assert.equal(C.peopleClash(memStore(), other), null, "nothing here yet: nothing to ask");
  assert.equal(C.peopleClash(dst, "{oops"), null);
});

test("SKY-089: only well-formed people and known fields are imported", () => {
  const bad = [
    person({ id: "p\"><img src=x onerror=alert(1)>" }), person({ dob: "<b>2000</b>" }), person({ birthTime: "<i>" }),
    person({ relation: "<svg>" }), person({ gender: "x" }), person({ name: "" }),
    person({ occupationGroup: "<a>" }), person({ birthTime: "", hourChi: 99 }),
  ];
  const good = person({ id: "p_ok", html: "<img>", __proto__x: 1 });
  const dst = memStore();
  C.importData(dst, { app: "skywardx", v: 1, data: { [PEOPLE]: JSON.stringify({ activeId: "<x>", people: [...bad, good] }) } });
  const out = JSON.parse(dst.getItem(PEOPLE));
  assert.deepEqual(out, { activeId: "p_ok", people: [person({ id: "p_ok" })] });
  const many = memStore();
  C.importData(many, { app: "skywardx", v: 1, data: { [PEOPLE]: JSON.stringify(Array.from({ length: 500 }, (_, i) => person({ id: "p_" + i }))) } });
  assert.equal(many.getItem(PEOPLE), null, "an implausibly long list is refused whole");
});

test("SKY-085: Back on the web pops a guard entry; it closes what is open, otherwise the browser leaves", () => {
  const ev = {};
  const hist = { stack: [{ s: null }], i: 0,
    get state() { return this.stack[this.i].s; },
    replaceState(s) { this.stack[this.i] = { s }; },
    pushState(s) { this.stack.splice(this.i + 1); this.stack.push({ s }); this.i++; },
    back() { this.backs = (this.backs || 0) + 1; } };
  const win = { history: hist, addEventListener: (n, fn) => { ev[n] = fn; } };
  let open = 2;
  const ctl = B.install(win, () => (open > 0 ? (open--, true) : false));
  assert.equal(ctl.native, false);
  assert.deepEqual(hist.stack.map((e) => e.s), [{ skyBase: 1 }, { [B.GUARD]: 1 }]);
  const pop = () => { hist.i--; ev.popstate({ state: hist.state }); };
  pop();
  assert.equal(open, 1); assert.equal(hist.stack.length, 2, "guard pushed again");
  pop(); pop();
  assert.equal(open, 0); assert.equal(hist.backs, 1, "nothing left to close: leave the page");
  assert.equal(typeof win.SkyBack.back, "function");

  const ev2 = {};
  const win2 = { history: hist, addEventListener: (n, fn) => { ev2[n] = fn; } };
  B.install(win2, () => true);
  ev2.popstate && ev2.popstate({ state: { imm: 1 } });   // someone else's entry: not ours to handle
});

test("SKY-085: in the Android app no history entry is added; MainActivity asks window.SkyBack", () => {
  const win = { Capacitor: { isNativePlatform: () => true }, history: { pushState() { throw new Error("no"); }, replaceState() { throw new Error("no"); } }, addEventListener() { throw new Error("no"); } };
  const ctl = B.install(win, () => { throw new Error("bug"); });
  assert.equal(ctl.native, true);
  assert.equal(win.SkyBack.back(), false, "an error in the app never blocks leaving");
  const java = readFileSync("mobile/android/app/src/main/java/app/skywardx/mobile/MainActivity.java", "utf8");
  assert.match(java, /OnBackPressedCallback/);
  assert.match(java, /window\.SkyBack\.back\(\)/);
});

test("SKY-085…092: index.html wires the comfort pieces", () => {
  const html = readFileSync("index.html", "utf8");
  assert.match(html, /function backStep\(\)/);
  assert.match(html, /SkyBackNav\.install\(window, backStep\)/);
  assert.match(html, /SkyComfort\.pickLang\(/);
  assert.match(html, /createWakeLock\(navigator, document\)/);
  for (const id of ["comfort-card", "comfort-motion", "comfort-export", "comfort-import-file", "wow-tuvi"]) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(!html.includes("fonts.googleapis.com"), "fonts are self-hosted");
  assert.ok(html.includes('href="./assets/fonts/fonts.css"'));
  const css = readFileSync("assets/fonts/fonts.css", "utf8");
  const sw = readFileSync("sw.js", "utf8");
  for (const m of css.matchAll(/url\('\.\/([^']+)'\)/g)) assert.ok(sw.includes(`"./assets/fonts/${m[1]}"`), "cached offline: " + m[1]);
  const man = JSON.parse(readFileSync("manifest.json", "utf8"));
  assert.ok(man.icons.some((i) => i.purpose === "maskable" && i.sizes === "512x512"));
  assert.ok(man.icons.some((i) => i.purpose === "any" && i.sizes === "192x192"));
});

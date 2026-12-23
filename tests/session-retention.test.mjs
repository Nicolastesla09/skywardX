// SKY-142: a failed session check is "unknown", not "signed out". The stored token is cleared only when the server says
// the session is no longer valid, or on sign-out; nothing paid is granted on a guess.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const GUEST = { ok: true, active: false, authenticated: false, owner: false, tier: "explorer", user: null };
const USER = { id: "u1", email: "a@example.test", name: "A", picture: "" };
const PRO = { ...GUEST, active: true, authenticated: true, tier: "pro", user: USER, entitlementSource: "account" };

const json = (data, status = 200) => ({ ok: status < 400, status, async json() { return data; } });
const NET = {
  online: () => async () => json(PRO),
  expired: () => async () => json(GUEST),   // what the Worker answers an expired bearer session: 200, authenticated:false
  offline: () => async () => { throw new TypeError("Failed to fetch"); },
  timeout: () => (url, o) => new Promise((_, no) => o.signal.addEventListener("abort", () => no(new Error("aborted")))),
  server500: () => async () => json({ ok: false, error: "unavailable" }, 500),
  limited: () => async () => json({ ok: false, error: "rate_limited" }, 429),
  unreadable: () => async () => ({ ok: true, status: 200, async json() { throw new SyntaxError("<!doctype html>"); } }),
  otherJson: () => async () => json({ ok: true, hello: "captive portal" }),
};

function fakeTimers() {
  let now = 0, id = 0;
  const q = new Map();
  return {
    setTimeout: (fn, ms) => { q.set(++id, { fn, at: now + (ms || 0), ms: ms || 0 }); return id; },
    clearTimeout: (t) => q.delete(t),
    pending: () => [...q.values()].map((t) => t.ms),
    async run(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...q.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        q.delete(next[0]); now = next[1].at; next[1].fn();
        await flush();
      }
      now = end;
      await flush();
    },
  };
}
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

function element() {
  return { hidden: false, textContent: "", disabled: false, open: false, dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, replaceChildren() {}, showModal() { this.open = true; }, close() { this.open = false; } };
}

/* license-client.js in a sandbox; with mobile=true also mobile/app.mjs (imports replaced by stubs), a secure-storage
   plugin holding `token`, and a fake DOM */
async function load({ net = "online", mobile = false, token = "tok-1" } = {}) {
  const timers = fakeTimers();
  const sent = [];
  const handlers = {};
  const server = { net: NET[net]() };
  const els = new Map();
  const $ = (id) => { if (!els.has(id)) els.set(id, element()); return els.get(id); };
  const secure = { token, cleared: 0 };
  const plugin = {
    async getSessionToken() { return { token: secure.token }; },
    async clearSessionToken() { secure.token = ""; secure.cleared++; },
    async saveSessionToken({ token }) { secure.token = token; },
    async signOutGoogle() {},
  };
  const window = {
    Capacitor: mobile ? { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { SkywardAuth: plugin } } : undefined,
    SKYWARD_API_BASE: "https://api.example.test",
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { origin: "https://app.example.test", protocol: "https:", hash: "" },
    navigator: { platform: "test" },
    addEventListener: (ev, fn) => { (handlers[ev] ||= []).push(fn); },
  };
  const ctx = vm.createContext({
    window, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, AbortController, console,
    fetch: (url, o) => { sent.push({ path: new URL(url).pathname, auth: o.headers?.Authorization || "" }); return server.net(url, o); },
  });
  if (mobile) {
    let listener = null;
    window.SkyAccount = { onAccess(fn) { listener = fn; } };
    vm.runInContext(readFileSync(new URL("../assets/license-client.js", import.meta.url), "utf8"), ctx);
    Object.assign(ctx, {
      document: { getElementById: $, addEventListener: (ev, fn) => { (handlers[ev] ||= []).push(fn); }, createElement: element, hidden: false },
      Capacitor: window.Capacitor,
      Purchases: {},
      subscription: () => ({ current: () => ({ pro: false, price: null, status: "unconfigured" }), refresh() {}, purchase() {}, restore() {} }),
      SKYWARD_API_ORIGIN: "https://api.example.test",
      REVENUECAT_ANDROID_PUBLIC_KEY: "",   // build-time defines
      REVENUECAT_IOS_PUBLIC_KEY: "",
    });
    const src = readFileSync(new URL("../mobile/app.mjs", import.meta.url), "utf8").replace(/^import .*$/gm, "");
    vm.runInContext("(() => {" + src + "})()", ctx);
    window.SkyAccount.init("vi");
  } else {
    vm.runInContext(readFileSync(new URL("../assets/license-client.js", import.meta.url), "utf8"), ctx);
  }
  await flush();
  return {
    api: window.SkyLicense, timers, sent, secure, $, flush,
    setNet: (n) => { server.net = NET[n](); },
    setFetch: (fn) => { server.net = fn; },
    fire: async (ev) => { for (const fn of handlers[ev] || []) fn({}); await flush(); },
  };
}

const UNKNOWN = ["offline", "server500", "limited", "unreadable", "otherJson"];

test("web client: an answered check is confirmed; a failed one is unverified and grants nothing", async () => {
  const ok = await load();
  let info = await ok.api.checkSession();
  assert.equal(info.sessionCheck, "confirmed");
  assert.equal(info.isPro, true);
  for (const n of UNKNOWN) {
    const c = await load({ net: n });
    info = await c.api.checkSession();
    assert.equal(info.sessionCheck, "unverified", n);
    assert.equal(info.tier, "explorer", n + " grants nothing");
    assert.equal(info.tokenRejected, false, n);
  }
});

test("web client: retries with a growing delay, at once when back online, and stops once answered", async () => {
  const c = await load({ net: "offline" });
  await c.api.checkSession();
  assert.deepEqual(c.timers.pending(), [5000]);
  await c.timers.run(5000);
  assert.deepEqual(c.timers.pending(), [15000]);
  await c.timers.run(15000);
  assert.deepEqual(c.timers.pending(), [60000]);
  await c.timers.run(60000 + 300000 + 900000);
  assert.deepEqual(c.timers.pending(), [900000], "capped at 15 minutes");
  c.setNet("online");
  await c.fire("online");
  assert.equal(c.api.getInfo().isPro, true);
  assert.deepEqual(c.timers.pending(), []);
  const before = c.sent.length;
  await c.fire("online");
  assert.equal(c.sent.length, before, "nothing left to check");
  const l = await load({ net: "limited" });
  await l.api.checkSession();
  assert.deepEqual(l.timers.pending(), [60000], "a 429 is not hammered");
});

test("web client: rights confirmed earlier in this run survive a failed recheck, but not their own end date", async () => {
  const c = await load();
  await c.api.checkSession();
  c.setNet("server500");
  let info = await c.api.checkSession();
  assert.equal(info.isPro, true);
  assert.equal(info.sessionCheck, "unverified");
  const d = await load();
  d.setFetch(async () => json({ ...PRO, expiresAt: Math.floor(Date.now() / 1000) - 5 }));
  await d.api.checkSession();
  d.setNet("offline");
  info = await d.api.checkSession();
  assert.equal(info.tier, "explorer", "a pass that has ended is not kept while offline");
});

test("Android: online keeps the token; offline, timeout, 500, 429 and unreadable replies keep it too", async () => {
  for (const n of ["online", ...UNKNOWN, "timeout"]) {
    const c = await load({ net: n, mobile: true });
    await c.timers.run(31000);
    assert.equal(c.secure.cleared, 0, n + ": token kept");
    assert.equal(c.secure.token, "tok-1", n);
    assert.equal(c.sent[0].auth, "Bearer tok-1");
    assert.equal(c.api.getInfo().isPro, n === "online", n);
  }
});

test("Android offline: says it could not check, offers sign-out, and recovers when the network returns", async () => {
  const c = await load({ net: "offline", mobile: true });
  assert.equal(c.$("set-lic-status").textContent, "Explorer");
  assert.match(c.$("set-lic-sub").textContent, /Chưa kiểm tra được đăng nhập/);
  assert.equal(c.$("btn-account-login").textContent, "Đăng xuất");
  c.setNet("online");
  await c.fire("online");
  assert.equal(c.api.getInfo().isPro, true);
  assert.equal(c.secure.token, "tok-1");
  assert.equal(c.$("set-lic-status").textContent, "SkywardX Pro");
});

test("Android: a session the server calls invalid is cleared, at once or on a later retry", async () => {
  const c = await load({ net: "expired", mobile: true });
  assert.equal(c.secure.token, "");
  assert.equal(c.secure.cleared, 1);
  const late = await load({ net: "offline", mobile: true });
  late.setNet("expired");
  await late.fire("online");
  assert.equal(late.secure.token, "");
});

test("Android: sign-out clears the token, also offline", async () => {
  for (const n of ["online", "offline"]) {
    const c = await load({ net: n, mobile: true });
    c.setFetch(n === "online" ? async () => json(GUEST) : NET.offline());
    c.$("btn-account-login").onclick();
    await c.flush();
    assert.equal(c.secure.token, "", n);
    assert.equal(c.api.getInfo().isPro, false, n);
    assert.equal(c.api.getInfo().authenticated, false, n);
    assert.deepEqual(c.timers.pending().filter((ms) => ms !== 30000), [], n + ": no retry left");
  }
});

test("Android: a check still in flight when the user signs out changes nothing", async () => {
  const c = await load({ mobile: true });
  let release;
  c.setFetch((url) => String(url).endsWith("/api/session") ? new Promise((r) => { release = () => r(json(PRO)); }) : Promise.resolve(json(GUEST)));
  const inFlight = c.api.checkSession();
  await c.flush();
  c.$("btn-account-login").onclick();
  await c.flush();
  release();
  await inFlight;
  await c.flush();
  assert.equal(c.api.getInfo().authenticated, false);
  assert.equal(c.api.getInfo().isPro, false);
  assert.equal(c.secure.token, "");
});

// SKY-023: a cached reload must not wait on a slow network for code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

function harness({ cached = {}, network }) {
  const store = new Map(Object.entries(cached));
  const listeners = {};
  const waits = [];
  const keyOf = k => typeof k === "string" ? new URL(k, "https://app.test/").href : k.url;
  const cache = {
    match: async k => store.get(keyOf(k)),
    put: async (k, r) => { store.set(keyOf(k), r); },
    addAll: async () => {},
  };
  const ctx = {
    self: { location: { origin: "https://app.test" }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: network,
    URL, Request: class { constructor(u) { this.url = u; } }, Response, Promise, setTimeout, clearTimeout, console,
  };
  vm.runInNewContext(src, ctx);
  async function get(path) {
    let responded;
    const event = {
      request: { method: "GET", url: "https://app.test" + path, cache: "default" },
      respondWith: p => { responded = p; },
      waitUntil: p => waits.push(p),
    };
    listeners.fetch(event);
    return { response: await responded, settle: () => Promise.all(waits) };
  }
  return { get, store };
}

const body = async r => (await r).text();
const later = (ms, value) => new Promise(r => setTimeout(() => r(value), ms));

test("cached code is served within the network timeout when the network is slow", async () => {
  const url = "https://app.test/assets/app.js";
  const h = harness({
    cached: { [url]: new Response("old") },
    network: () => later(3000, new Response("new", { status: 200 })),
  });
  const t0 = Date.now();
  const { response, settle } = await h.get("/assets/app.js");
  const took = Date.now() - t0;
  assert.equal(await body(response), "old");
  assert.ok(took < 2000, `took ${took} ms`);
  await settle();
  assert.equal(await h.store.get(url).text(), "new", "background revalidation updates the cache");
});

test("a fast network still wins for code", async () => {
  const url = "https://app.test/assets/app.js";
  const h = harness({
    cached: { [url]: new Response("old") },
    network: () => later(20, new Response("new", { status: 200 })),
  });
  const { response } = await h.get("/assets/app.js");
  assert.equal(await body(response), "new");
});

test("without a cached copy the page waits for the network", async () => {
  const h = harness({ network: () => later(1800, new Response("first", { status: 200 })) });
  const { response } = await h.get("/assets/app.js");
  assert.equal(await body(response), "first");
});

// SKY-143: Cloudflare Pages redirects the .html addresses; a redirected response cannot answer a page load.
test("install stores pages that came through a redirect as plain copies", async () => {
  const listeners = {}, store = new Map();
  const redirected = text => Object.defineProperty(new Response(text, { headers: { "Content-Type": "text/html" } }), "redirected", { value: true });
  const cache = {
    match: async k => store.get(k),
    put: async (k, r) => { store.set(k, r); },
    addAll: async () => { store.set("./index.html", redirected("home")); store.set("./feedback.html", redirected("form")); store.set("./assets/privacy.html", redirected("policy")); },
  };
  let done;
  vm.runInNewContext(src, {
    self: { location: { origin: "https://app.test" }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {} },
    caches: { open: async () => cache },
    URL, Request: class {}, Response, Promise,
  });
  listeners.install({ waitUntil: p => { done = p; } });
  await done;
  for (const [key, text] of [["./index.html", "home"], ["./feedback.html", "form"], ["./assets/privacy.html", "policy"]]) {
    assert.equal(store.get(key).redirected, false, key);
    assert.equal(store.get(key).headers.get("Content-Type"), "text/html");
    assert.equal(await store.get(key).text(), text);
  }
});

test("offline, the feedback page answers under both of its addresses, query included", async () => {
  const h = harness({ cached: { "https://app.test/feedback.html": new Response("form") }, network: () => Promise.reject(new TypeError("offline")) });
  for (const path of ["/feedback", "/feedback.html?lang=en", "/feedback?from=sky"]) {
    const { response } = await h.get(path);
    assert.equal(await response.clone().text(), "form", path);
  }
});

test("offline, the privacy page answers under both of its addresses", async () => {
  const h = harness({ cached: { "https://app.test/assets/privacy.html": new Response("policy") }, network: () => Promise.reject(new TypeError("offline")) });
  for (const path of ["/assets/privacy", "/assets/privacy.html"]) {
    const { response } = await h.get(path);
    assert.equal(await response.clone().text(), "policy", path);
  }
});

test("offline with a cached copy serves the cache", async () => {
  const url = "https://app.test/index.html";
  const h = harness({ cached: { [url]: new Response("home") }, network: () => Promise.reject(new TypeError("offline")) });
  const { response } = await h.get("/");
  assert.equal(await body(response), "home");
});

test("SKY-154: every precached file is one the fetch handler answers from the cache", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const core = [...src.slice(src.indexOf("CORE_ASSETS = ["), src.indexOf("];", src.indexOf("CORE_ASSETS = ["))).matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]);
  const kinds = [...src.matchAll(/const (?:code|data) = \/(.+?)\/\.test/g)].map((m) => new RegExp(m[1]));
  assert.equal(kinds.length, 2);
  assert.ok(core.length > 100);
  // Saturn's ring profile was stored but never served, so the rings vanished offline
  assert.deepEqual(core.filter((f) => f && !kinds.some((re) => re.test(f))), []);
});

test("SKY-230: the cockpit opened from the lab opens again without a network", async () => {
  let up = true;
  const h = harness({ network: async () => { if (!up) throw new Error("offline"); return new Response("cockpit", { status: 200 }); } });
  const first = await h.get("/starflight.html?from=lab&lang=vi");
  assert.equal(await body(first.response), "cockpit");
  await first.settle();
  up = false;
  const again = await h.get("/starflight.html?lang=en");
  assert.equal(await body(again.response), "cockpit");
  await again.settle();
});

/* SKY-239: the worker with the store of large files, a cache for each name. */
function release({ kept = new Map(), core = new Map(), network }) {
  const listeners = {}, waits = [], added = [];
  const stores = { "sky-data-v1": kept, core };
  const open = (name) => {
    const map = name === "sky-data-v1" ? kept : core;
    const key = (k) => new URL(typeof k === "string" ? k : k.url, "https://app.test/").href;
    return { match: async (k) => map.get(key(k))?.clone(), put: async (k, r) => void map.set(key(k), r), delete: async (k) => map.delete(key(k)),
      keys: async () => [...map.keys()].map((url) => ({ url })), addAll: async () => {}, add: async (r) => void added.push(r.url) };
  };
  const names = ["skywardx-old", "sky-data-v1"], gone = [];
  const ctx = { self: { location: { origin: "https://app.test" }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async (n) => open(n), keys: async () => names, delete: async (n) => void gone.push(n) },
    fetch: network, URL, Request: class { constructor(u) { this.url = u; } }, Response, Promise, setTimeout, clearTimeout, console };
  ctx.importScripts = (file) => vm.runInContext(readFileSync(new URL("../" + file.replace("./", ""), import.meta.url), "utf8"), ctx);
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const get = async (path, { range, cache = "default" } = {}) => {
    let responded;
    listeners.fetch({ request: { method: "GET", url: "https://app.test" + path, cache, headers: new Headers(range ? { Range: range } : {}) },
      respondWith: (p) => { responded = p; }, waitUntil: (p) => waits.push(p) });
    const response = await responded;
    await new Promise((r) => setTimeout(r, 30));
    await Promise.all(waits);
    return response;
  };
  const run = async (type) => { let done; listeners[type]({ waitUntil: (p) => { done = p; } }); await done; };
  return { get, run, added, gone, kept, stores };
}
const list = (hashes, bytes = 4) => new Response(JSON.stringify({ v: 1, packs: [{ id: "voice-vi", vi: "a", en: "a", f: { "assets/audio/stories/": Object.entries(hashes).map(([n, h]) => `${n},${h},${bytes}`).join(";") } }] }));
const sound = (hash) => new Response("abcdefgh", { headers: { "Content-Type": "audio/mpeg", "X-Sky-Hash": hash, "X-Sky-Bytes": "8" } });
const at = (n) => "https://app.test/assets/audio/stories/" + n;

test("SKY-239: a part of a kept recording is answered with 206, without a network", async () => {
  const h = release({ kept: new Map([[at("a.mp3"), sound("11111111")]]), core: new Map([["https://app.test/assets/packs.json", list({ "a.mp3": "11111111" }, 8)]]), network: async () => { throw new TypeError("offline"); } });
  const part = await h.get("/assets/audio/stories/a.mp3", { range: "bytes=2-4" });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("Content-Range"), "bytes 2-4/8");
  assert.equal(await part.text(), "cde");
  assert.equal(await (await h.get("/assets/audio/stories/a.mp3", { range: "bytes=-3" })).text(), "fgh");
  assert.equal(await (await h.get("/assets/audio/stories/a.mp3")).text(), "abcdefgh");
});

test("SKY-239: a large file goes to sky-data-v1 and not to the release cache; the page's own request passes", async () => {
  let n = 0;
  const h = release({ core: new Map([["https://app.test/assets/packs.json", list({ "b.mp3": "9f86d081" })]]), network: async () => { n++; return new Response("test"); } });
  assert.equal(await (await h.get("/assets/audio/stories/b.mp3")).text(), "test");
  assert.ok(h.kept.has(at("b.mp3")));
  assert.ok(!h.stores.core.has(at("b.mp3")));
  assert.equal(await (await h.get("/assets/audio/stories/b.mp3")).text(), "test");
  assert.equal(n, 1);
  assert.equal(await h.get("/assets/audio/stories/b.mp3", { cache: "no-store" }), undefined);
});

test("SKY-239: a release keeps sky-data-v1, drops only copies whose hash changed, and brings kept pages along", async () => {
  const kept = new Map([[at("same.mp3"), sound("11111111")], [at("changed.mp3"), sound("22222222")],
    ["https://app.test/__sky/kept", new Response(JSON.stringify({ packs: ["voice-vi"], code: ["./films.html"] }))]]);
  const h = release({ kept, core: new Map([["https://app.test/assets/packs.json", list({ "same.mp3": "11111111", "changed.mp3": "33333333" })]]), network: async () => new Response("") });
  await h.run("install");
  await h.run("activate");
  assert.deepEqual(h.gone, ["skywardx-old"]);
  assert.ok(h.kept.has(at("same.mp3")));
  assert.ok(!h.kept.has(at("changed.mp3")));
  assert.deepEqual(h.added, ["./films.html"]);
});

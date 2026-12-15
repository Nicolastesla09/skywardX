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

test("offline with a cached copy serves the cache", async () => {
  const url = "https://app.test/index.html";
  const h = harness({ cached: { [url]: new Response("home") }, network: () => Promise.reject(new TypeError("offline")) });
  const { response } = await h.get("/");
  assert.equal(await body(response), "home");
});

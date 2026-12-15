import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const P = require("../app/astronomy/pro-assets.js");
const SC = require("../assets/sky-catalog.js");

function lic(pro, url = "https://r2.example/signed") {
  const asked = [];
  return {
    asked,
    can: f => pro && (f === "deep_catalog" || f === "hd_planets"),
    getSignedAssetUrl: async key => { asked.push(key); return url; },
  };
}
const okFetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
const parse = buf => ({ parsed: buf.byteLength });

test("explorer never requests the deep star tier", async () => {
  const L = lic(false);
  assert.equal(await P.loadProStarTier(L, okFetch, parse), null);
  assert.deepEqual(L.asked, []);
});

test("pro loads and parses sky-c.bin through a signed URL", async () => {
  const L = lic(true);
  let fetched = "";
  const res = await P.loadProStarTier(L, async url => { fetched = url; return okFetch(); }, parse);
  assert.deepEqual(res, { parsed: 8 });
  assert.deepEqual(L.asked, ["sky-c.bin"]);
  assert.equal(fetched, "https://r2.example/signed");
});

test("deep tier fails closed: no URL, HTTP error or network error give null", async () => {
  assert.equal(await P.loadProStarTier(lic(true, null), okFetch, parse), null);
  assert.equal(await P.loadProStarTier(lic(true), async () => ({ ok: false }), parse), null);
  assert.equal(await P.loadProStarTier(lic(true), async () => { throw new Error("offline"); }, parse), null);
});

test("planet texture resolver only upgrades listed bodies for Pro", async () => {
  assert.equal(await P.resolvePlanetTexture(lic(true), "Jupiter", "map"), "https://r2.example/signed");
  const L = lic(true);
  await P.resolvePlanetTexture(L, "Earth", "night");
  assert.deepEqual(L.asked, ["earth_night_4k.webp"]);
  assert.equal(await P.resolvePlanetTexture(lic(true), "Venus", "map"), null);
  assert.equal(await P.resolvePlanetTexture(lic(true), "Moon", "nrm"), null);
  assert.equal(await P.resolvePlanetTexture(lic(false), "Jupiter", "map"), null);
});

test("star magnitude limit can go past 8.0 only when the Pro tier raises it", () => {
  const view = { mode: "globe3d", globeZoom: 400 };
  assert.ok(SC.limits(view).star <= 8.0);
  assert.ok(SC.limits(view, SC.PRO_STAR_LIMIT).star > 8.0);
  assert.equal(SC.PRO_STAR_LIMIT, 10.5);
});

test("license caps and wiring", () => {
  const lc = read("assets/license-client.js");
  const m = lc.match(/pro: new Set\(\[([\s\S]*?)\]\)/);
  assert.ok(m && m[1].includes('"deep_catalog"') && m[1].includes('"hd_planets"'), "pro");
  // legacy paid tiers inherit Pro's caps
  assert.match(lc, /TIER_CAPS\.founder = TIER_CAPS\.pro;/);
  assert.match(lc, /TIER_CAPS\.educator = new Set\(\[\.\.\.TIER_CAPS\.pro,/);
  assert.ok(!lc.match(/explorer: new Set\(\[([\s\S]*?)\]\)/)[1].includes("deep_catalog"));
  assert.match(read("index.html"), /SkyProAssets\.loadProStarTier\(/);
  assert.match(read("index.html"), /setOrbitTextureResolver\(/);
  assert.match(read("assets/sky-webgl.js"), /engine\.setOrbitTextureResolver = function/);
  assert.ok(read("sw.js").includes("./app/astronomy/pro-assets.js"));
});

function webglWithFakeThree(failUrl) {
  const vm = require("node:vm");
  const window = {};
  const loaded = [];
  class TextureLoader {
    load(url, onLoad, _p, onError) {
      loaded.push(url);
      setTimeout(() => (url === failUrl ? onError(new Error("cors")) : onLoad({ dispose() {} })), 0);
    }
  }
  window.THREE = { TextureLoader, RepeatWrapping: 1, ClampToEdgeWrapping: 2 };
  vm.runInNewContext(read("assets/sky-webgl.js"), { window, console, Math, Date, setTimeout, Promise });
  const E = window.SkyWebGLEngine;
  E.renderer = { capabilities: { getMaxAnisotropy: () => 4 } };
  E.textures = E.textures || {};
  return { E, loaded };
}
const tick = () => new Promise(r => setTimeout(r, 5));

test("a failing Pro 4K map falls back to the bundled 2K map", async () => {
  const { E, loaded } = webglWithFakeThree("https://r2.example/jupiter_4k");
  E.setOrbitTextureResolver(async () => "https://r2.example/jupiter_4k");
  E.ensureOrbitTextures("Jupiter");
  for (let i = 0; i < 4; i++) await tick();
  assert.deepEqual(loaded, ["https://r2.example/jupiter_4k", "./assets/planets/jupiter_2k.webp"]);
  assert.ok(E.textures.jupiter_map_hd, "2K texture installed after fallback");
});

test("without a Pro URL the 2K map loads directly", async () => {
  const { E, loaded } = webglWithFakeThree(null);
  E.setOrbitTextureResolver(async () => null);
  E.ensureOrbitTextures("Jupiter");
  for (let i = 0; i < 4; i++) await tick();
  assert.deepEqual(loaded, ["./assets/planets/jupiter_2k.webp"]);
});

test("signed URLs are renewed only for callers that asked for renewal", async () => {
  const vm = require("node:vm");
  const timers = [];
  const window = { location: { protocol: "https:", origin: "https://app.test" }, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }, SKYWARD_API_BASE: "https://api.test" };
  const fetch = async url => ({
    ok: true,
    async json() {
      return String(url).includes("asset-url")
        ? { ok: true, url: "https://r2.example/x", expiresIn: 300 }
        : { ok: true, active: true, authenticated: true, owner: false, tier: "pro", user: { id: "u" } };
    },
  });
  const fakeSetTimeout = (fn, ms) => { timers.push(ms); return timers.length; };
  vm.runInNewContext(read("assets/license-client.js"), { window, fetch, AbortController, clearTimeout() {}, setTimeout: fakeSetTimeout });
  const L = window.SkyLicense;
  await L.checkSession();
  assert.equal(L.getInfo().isPro, true);
  const before = timers.filter(ms => ms >= 30000).length;
  assert.equal(await L.getSignedAssetUrl("sky-c.bin"), "https://r2.example/x");
  assert.equal(timers.filter(ms => ms >= 30000).length, before, "no renewal without a callback");
  await L.getSignedAssetUrl("hi21_4k.ktx2", () => {});
  assert.equal(timers.filter(ms => ms >= 30000).length, before + 1, "renewal scheduled for spectrum textures");
});

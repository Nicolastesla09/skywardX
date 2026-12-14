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
  for (const tier of ["pro", "founder", "educator"]) {
    const m = lc.match(new RegExp(`${tier}: new Set\\(\\[([\\s\\S]*?)\\]\\)`));
    assert.ok(m && m[1].includes('"deep_catalog"') && m[1].includes('"hd_planets"'), tier);
  }
  assert.ok(!lc.match(/explorer: new Set\(\[([\s\S]*?)\]\)/)[1].includes("deep_catalog"));
  assert.match(read("index.html"), /SkyProAssets\.loadProStarTier\(/);
  assert.match(read("index.html"), /setOrbitTextureResolver\(/);
  assert.match(read("assets/sky-webgl.js"), /engine\.setOrbitTextureResolver = function/);
  assert.ok(read("sw.js").includes("./app/astronomy/pro-assets.js"));
});

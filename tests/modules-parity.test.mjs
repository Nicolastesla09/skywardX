import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SkyStorage = require("../app/core/storage.js");
const BLACKHOLES = require("../app/astronomy/catalog-blackholes.js");

test("SKY-011: SkyStorage CRUD and local-only Tử Vi/profile prefix boundary", () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    get length() { return mem.size; },
    key: (i) => Array.from(mem.keys())[i] || null,
  };
  try {
    assert.equal(SkyStorage.isLocalOnlyKey("skyward_profile"), true);
    assert.equal(SkyStorage.isLocalOnlyKey("skyward_tuvi_saved"), true);
    assert.equal(SkyStorage.isLocalOnlyKey("skyward_license_v1"), false);

    assert.equal(SkyStorage.setJson("skyward_profile", { name: "An" }), true);
    assert.deepEqual(SkyStorage.getJson("skyward_profile"), { name: "An" });
    assert.deepEqual(SkyStorage.listKeys("skyward_pro"), ["skyward_profile"]);
    assert.equal(SkyStorage.remove("skyward_profile"), true);
    assert.equal(SkyStorage.get("skyward_profile"), null);
  } finally {
    delete globalThis.localStorage;
  }
});

test("SKY-011: SKY_BLACKHOLES preserves all 7 calibrated black hole records", () => {
  assert.equal(BLACKHOLES.length, 7);
  const sgr = BLACKHOLES.find((b) => b.id === "SgrA");
  assert.ok(sgr);
  assert.equal(sgr.bh.massSun, 4.3e6);
  assert.equal(sgr.type, "blackhole");
  assert.ok(Math.abs(sgr.rsKm - 2.953 * 4.3e6) < 1e-3);
});

test("SKY-011: every local stylesheet/script in index.html exists on disk, is listed in sw.js, and keeps mobile build markers", () => {
  const html = readFileSync("index.html", "utf8");
  const sw = readFileSync("sw.js", "utf8");

  const refs = new Set();
  for (const m of html.matchAll(/<script\s+src="(\.\/(?:assets|app)\/[^"]+)"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/<link[^>]+href="(\.\/(?:assets|app)\/[^"]+\.css)"/g)) refs.add(m[1]);

  assert.ok(refs.size >= 25, `Expected >=25 local module refs in index.html, got ${refs.size}`);
  for (const rel of refs) {
    const diskPath = rel.replace(/^\.\//, "");
    assert.equal(existsSync(diskPath), true, `Missing asset referenced in index.html: ${diskPath}`);
    assert.equal(sw.includes(`"${rel}"`), true, `Asset missing from sw.js CORE_ASSETS: ${rel}`);
  }

  assert.equal(html.includes('  <script src="./assets/account.js"></script>'), true, "mobile/build.mjs account.js marker missing");
  assert.equal(html.includes('<script src="./assets/license-client.js">'), true, "mobile/build.mjs license-client.js marker missing");
});

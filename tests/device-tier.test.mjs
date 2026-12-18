import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
const require = createRequire(import.meta.url);

test("SKY-067: the 4K Milky Way is only for strong devices; phones and data savers keep 2K", () => {
  const T = require("../app/core/device-tier.js");
  const strongPhone = { deviceMemory: 8, coarse: true, maxTex: 8192 };
  assert.equal(T.wants4kSky(strongPhone), true, "8 GB phone");
  assert.equal(T.wants4kSky({ deviceMemory: 4, coarse: true, maxTex: 8192 }), false, "4 GB phone");
  assert.equal(T.wants4kSky({ coarse: true, maxTex: 8192 }), false, "iPhone (no deviceMemory) stays 2K");
  assert.equal(T.wants4kSky({ coarse: false, maxTex: 16384 }), true, "desktop without deviceMemory");
  assert.equal(T.wants4kSky({ ...strongPhone, saveData: true }), false, "Data Saver");
  assert.equal(T.wants4kSky({ ...strongPhone, effectiveType: "3g" }), false, "slow network");
  assert.equal(T.wants4kSky({ ...strongPhone, maxTex: 2048 }), false, "GPU cannot hold 4K");
  assert.equal(T.wants4kSky({}), false, "unknown → safe default");
});

test("SKY-067: the sky starts from the 2K Milky Way (≈0.5 MB, not 2.25 MB) and the 4K is an upgrade", () => {
  const kb = statSync(new URL("../assets/nasa_milkyway_2k.webp", import.meta.url)).size / 1024;
  assert.ok(kb < 600, `2K map is ${kb.toFixed(0)} KB`);
  const src = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
  assert.match(src, /loadTex\(THREE, "milkyway", "\.\/assets\/nasa_milkyway_2k\.webp"/);
  assert.equal((src.match(/nasa_milkyway_4k\.webp/g) || []).length, 1, "4K is referenced once, by the upgrade");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.indexOf("app/core/device-tier.js") > 0 && html.indexOf("app/core/device-tier.js") < html.indexOf("assets/sky-webgl.js"));
  assert.match(readFileSync(new URL("../sw.js", import.meta.url), "utf8"), /\.\/app\/core\/device-tier\.js/);
});

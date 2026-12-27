/* SKY-130/132: the extra catalogue rows and what ships where. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const extra = require("../app/astronomy/dso-extra.js");
const photos = require("../assets/dso/manifest.js");
const win = {};
new Function("window", readFileSync(new URL("../assets/catalog/dso.js", import.meta.url), "utf8"))(win);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("SKY-130: extra rows follow the catalogue's format, have a photograph and only sourced distances", () => {
  const data = win.SkyDsoData;
  assert.deepEqual(extra.fields, data.fields);
  const known = new Set(data.rows.map((r) => r[0]));
  const at = (name) => extra.fields.indexOf(name);
  for (const row of extra.rows) {
    const id = row[0];
    assert.equal(row.length, extra.fields.length, id);
    assert.ok(!known.has(id), id + " is not already in the catalogue");
    assert.ok(photos.get(id), id + " has a photograph");
    assert.ok(extra.names[id].vi && extra.names[id].en && extra.text[id].vi && extra.text[id].en, id + " VI and EN");
    if (row[at("distLy")] == null) assert.equal(row[at("distSrc")], "", id);
    else assert.match(row[at("distSrc")], /^https:\/\/(www\.eso\.org|esawebb\.org|esahubble\.org|science\.nasa\.gov|noirlab\.edu)\//, id);
  }
});

test("SKY-132: the service worker holds the picture code but no picture; the APK build leaves the -l files on the site", async () => {
  const sw = read("sw.js");
  for (const file of ["assets/dso.css", "assets/dso/manifest.js", "assets/dso-render.js", "app/astronomy/dso-morph.js", "app/astronomy/dso-extra.js",
    "app/ui/dso-sky.js", "app/ui/dso-app.js", "app/ui/dso-gallery.js"]) assert.ok(sw.includes('"./' + file + '"'), file);
  assert.doesNotMatch(sw, /"\.\/assets\/dso\/[^"]+\.(webp|bin)"/);
  assert.match(read("_headers"), /\/assets\/dso\/\*\r?\n\s+Access-Control-Allow-Origin: \*/);
  assert.equal(read("index.html").split('const DSO_REMOTE_BASE = "./assets/dso/";').length, 2, "the line mobile/build.mjs rewrites");
  const { includeAsset } = await import("../tools/build-profile.mjs");
  assert.equal(includeAsset("..\\assets\\dso\\M31-l.webp", "core", { isMobile: true }), false);
  assert.equal(includeAsset("../assets/dso/M31-l.webp", "core", { isMobile: true }), false);
  assert.equal(includeAsset("../assets/dso/M31-l.webp", "full", { isMobile: true }), false);
  assert.equal(includeAsset("../assets/dso/M31-m.webp", "core", { isMobile: true }), true);
  assert.equal(includeAsset("../assets/dso/M31.pts.bin", "core", { isMobile: true }), true);
});

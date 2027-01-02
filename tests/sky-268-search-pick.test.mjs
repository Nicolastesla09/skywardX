// SKY-268: Unit tests for instant search picking, DSO thumbnails, smart filter counts, and single-point drawer closing.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";

const require = createRequire(import.meta.url);
const SP = require("../assets/search-pick.js");

test("SKY-268: formatResultCount drops '0 hiện tượng' and names the active filter", () => {
  assert.equal(SP.formatResultCount({ fxCount: 0, objCount: 153, cat: "nebula", query: "", lang: "vi" }), "153 tinh vân");
  assert.equal(SP.formatResultCount({ fxCount: 0, objCount: 153, cat: "nebula", query: "", lang: "en" }), "153 nebulae");
  assert.equal(SP.formatResultCount({ fxCount: 0, objCount: 1318, cat: "all", query: "", lang: "vi" }), "1.318 thiên thể");
  assert.equal(SP.formatResultCount({ fxCount: 2, objCount: 8, cat: "weather", query: "mưa", lang: "vi" }), "2 hiện tượng • 8 thiên thể");
});

test("SKY-268: dsoThumbUrl returns real existing files in assets/dso/*-s.webp with zero 404s", () => {
  assert.equal(SP.dsoThumbUrl({ id: "M16" }), "./assets/dso/M16-s.webp");
  assert.equal(SP.dsoThumbUrl({ id: "M31" }), "./assets/dso/M31-s.webp");
  assert.equal(SP.dsoThumbUrl({ id: "NGC7293" }), "./assets/dso/NGC7293-s.webp");
  assert.equal(SP.dsoThumbUrl({ id: "Earth" }), "");
  for (const key of SP.DSO_THUMBS) {
    assert.ok(existsSync(new URL(`../assets/dso/${key}-s.webp`, import.meta.url)), `Missing thumbnail ${key}-s.webp`);
  }
});

test("SKY-268: formatRowStatus produces concise Vietnamese and English sky status", () => {
  assert.equal(SP.formatRowStatus({ alt: 65.4, lang: "vi" }), "Đang trên trời, cao 65°");
  assert.equal(SP.formatRowStatus({ alt: -12, lang: "vi" }), "Dưới chân trời");
  assert.equal(SP.formatRowStatus({ alt: 42, lang: "en" }), "In the sky, alt 42°");
  assert.equal(SP.formatRowStatus({ alt: -5, lang: "en" }), "Below horizon");
  assert.equal(SP.formatRowStatus({ isHomeWorld: true, lang: "vi" }), "Hành tinh nhà (xem 3D)");
});

test("SKY-268: resolveContextualMode stays in mode when supported", () => {
  assert.equal(SP.resolveContextualMode({ skyMode: "orbit3d", id: "M16", type: "nebula" }).action, "orbit");
  assert.equal(SP.resolveContextualMode({ skyMode: "cockpit3d", id: "Mars", type: "planet" }).action, "cockpit_route");
  assert.equal(SP.resolveContextualMode({ skyMode: "system3d", id: "Saturn", type: "planet", isSys: true }).action, "system");
  assert.equal(SP.resolveContextualMode({ skyMode: "system3d", id: "M16", type: "nebula", isSys: false }).action, "sky");
  assert.equal(SP.resolveContextualMode({ skyMode: "orbit3d", id: "Ori", type: "constellation" }).action, "sky");
});

test("SKY-268: index.html and sw.js wire single-point closeSearchOverlays and search-pick assets", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/search-pick.css", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(html.includes("function closeSearchOverlays("));
  assert.ok(html.includes("function runSearchPick("));
  assert.ok(html.includes('href="./assets/search-pick.css"'));
  assert.ok(html.includes('src="./assets/search-pick.js"'));
  assert.ok(sw.includes('"./assets/search-pick.css"'));
  assert.ok(sw.includes('"./assets/search-pick.js"'));
  assert.match(css, /body:has\(#search-drawer:not\(\.hidden\)\)\s*#toast/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.night-vision/);
});

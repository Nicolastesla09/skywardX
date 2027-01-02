// SKY-274: Post-build integrity check against dist/ so a missing asset (404) or broken CORE_ASSETS can never ship again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");

function extractCoreAssets(swSource) {
  const m = swSource.match(/const\s+CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  if (!m) throw new Error("CORE_ASSETS array not found in sw.js");
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

import { FULL_ONLY_PAGES } from "../tools/build-profile.mjs";

function extractLocalRefs(html) {
  const refs = [];
  for (const m of html.matchAll(/<([a-z0-9-]+)[^>]*\b(?:src|href)\s*=\s*"([^"]+)"/gi)) {
    const tag = m[1].toLowerCase();
    const raw = m[2].trim();
    if (!raw || /^(?:https?:|data:|blob:|mailto:|tel:|#|javascript:)/i.test(raw)) continue;
    const clean = raw.split(/[?#]/)[0];
    if (!clean || clean === "/") continue;
    if (clean.includes("${") || clean.includes("{{")) continue;
    // Allow core-excluded <a href="./explore.html"> archive link inside starflight.html dialog
    const base = clean.replace(/^\.\//, "").replace(/^\//, "");
    if (tag === "a" && FULL_ONLY_PAGES.includes(base)) continue;
    refs.push(clean);
  }
  return [...new Set(refs)];
}

test("SKY-274: every CORE_ASSETS entry in sw.js exists in built dist/", () => {
  assert.ok(fs.existsSync(dist), "dist/ missing — run node tools/build-site.mjs first");
  const sw = fs.readFileSync(path.join(dist, "sw.js"), "utf8");
  const assets = extractCoreAssets(sw);
  assert.ok(assets.length > 20, `expected >20 CORE_ASSETS, got ${assets.length}`);
  const missing = [];
  for (const a of assets) {
    const rel = a.replace(/^\.\//, "");
    const fp = path.join(dist, rel === "" ? "index.html" : rel);
    if (!fs.existsSync(fp)) missing.push(a);
  }
  assert.deepEqual(missing, [], `Missing CORE_ASSETS in dist/: ${missing.join(", ")}`);
});

test("SKY-274: every local src/href in every published HTML page exists in built dist/", () => {
  assert.ok(fs.existsSync(dist), "dist/ missing — run node tools/build-site.mjs first");
  const htmlFiles = fs.readdirSync(dist).filter((f) => f.endsWith(".html"));
  assert.ok(htmlFiles.length >= 5, `expected published HTML pages in dist/, got ${htmlFiles.length}`);
  const missing = [];
  for (const page of htmlFiles) {
    const html = fs.readFileSync(path.join(dist, page), "utf8");
    for (const ref of extractLocalRefs(html)) {
      const rel = ref.replace(/^\.\//, "").replace(/^\//, "");
      const fp = path.join(dist, rel);
      if (!fs.existsSync(fp)) missing.push(`${page} -> ${ref}`);
    }
  }
  assert.deepEqual(missing, [], `Missing local src/href in dist/: ${missing.join(", ")}`);
});

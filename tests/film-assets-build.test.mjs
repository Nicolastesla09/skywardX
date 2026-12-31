/* SKY-226: the data files films.html, lab.html and starflight.html read must be in the default build,
   and so must every folder above them (cpSync skips a refused folder whole). */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { APP_KEEPS, CORE_EXPLORE_KEEP, includeAsset } from "../tools/build-profile.mjs";

const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");

test("SKY-226: the films', the lab's and the flight's files pass the default build, folders included", () => {
  // the ages of the Earth that globe.js loads, as its comment lists them
  const ages = read("assets/films/globe.js").match(/age in million years: ([\d, ]+)/)[1].split(",").map(Number);
  assert.deepEqual(ages, [0, 50, 66, 100, 150, 250, 300, 540]);
  const need = new Set([
    ...[...CORE_EXPLORE_KEEP].map((f) => "explore/data/" === f.slice(0, 13) ? f : "explore/" + f),
    ...ages.map((a) => `explore/data/earth${a}_h.bin`),
    ...readdirSync(new URL("assets/films/data", root)).map((f) => "films/data/" + f),
    ...readdirSync(new URL("assets/films/data/hd", root)).map((f) => "films/data/hd/" + f),
  ]);
  for (const page of ["films.html", "lab.html", "starflight.html"]) {
    for (const m of read(page).matchAll(/(?:src|href)="\.\/assets\/([^"?#]+)"/g)) need.add(m[1]);
  }
  for (const f of ["universe", "sun", "earth", "collide"]) need.add(`films/${f}.webp`);
  assert.ok(need.has("explore/data/earth0_h.bin") && need.has("explore/data/p_tycho.bin") && need.has("lab/story.css"));
  for (const rel of need) {
    assert.ok(existsSync(new URL("assets/" + rel, root)), rel + " exists");
    const parts = rel.split("/");
    for (let i = 1; i <= parts.length; i++) {
      const path = "/repo/assets/" + parts.slice(0, i).join("/");
      // SKY-239: the phone app fetches the films' data when needed; only the voyage's small maps are inside
      const inApp = !rel.startsWith("films/data/") || APP_KEEPS.includes("assets/" + rel) || rel.endsWith("CREDITS.md") || rel === "films/data/hd" || (i < parts.length);
      assert.equal(includeAsset(path, "core", { isMobile: false }), true, `${path} (for ${rel})`);
      assert.equal(includeAsset(path, "core", { isMobile: true }), inApp, `${path} in the app (for ${rel})`);
    }
  }
});

test("SKY-227: the large film files can be served, packed and kept offline", () => {
  const dir = new URL("assets/films/data/hd/", root), files = readdirSync(dir), size = (f) => statSync(new URL(f, dir)).size;
  assert.ok(files.length > 80);
  // Android packaging unpacks *.gz and drops the ending, and sw.js keeps only .webp and .bin for offline use
  assert.deepEqual(files.filter((f) => !/\.(webp|bin|json)$/.test(f)), []);
  // one Cloudflare Pages file may have 25 MiB; the budget of SKY-227 is 20 MB a file and 150 MB in all
  assert.deepEqual(files.filter((f) => size(f) > 20e6 || size(f) === 0), []);
  assert.ok(files.reduce((sum, f) => sum + size(f), 0) < 150e6);
  // a volume is a header and its bytes
  const base = (end) => files.filter((f) => f.endsWith(end)).map((f) => f.slice(0, -end.length)).sort();
  assert.deepEqual(base(".vol.json"), base(".vol.bin"));
});

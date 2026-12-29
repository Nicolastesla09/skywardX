/* SKY-226: the data files films.html, lab.html and starflight.html read must be in the default build,
   and so must every folder above them (cpSync skips a refused folder whole). */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { CORE_EXPLORE_KEEP, includeAsset } from "../tools/build-profile.mjs";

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
      for (const isMobile of [false, true]) assert.equal(includeAsset(path, "core", { isMobile }), true, `${path} (for ${rel})`);
    }
  }
});

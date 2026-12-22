import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const G = require("../app/ui/level-guide.js");
const CM = require("../assets/cosmic-map.js");

test("SKY-112: every level of the universe map has a short caption in both languages", () => {
  assert.deepEqual([...G.LEVELS].sort(), [...CM.LEVEL_IDS].sort(), "one caption per map level");
  for (const lv of G.LEVELS) {
    const vi = G.text(lv, "vi"), en = G.text(lv, "en");
    assert.ok(vi && en && vi !== en, lv);
    assert.ok(vi.length <= 100 && en.length <= 100, `${lv} stays short: ${vi.length}/${en.length}`);
  }
  assert.equal(G.text("nowhere", "vi"), "");
  assert.equal(G.text("toString", "vi"), "");
});

test("SKY-112: the Solar System claims compressed distances only on the compressed scale", () => {
  assert.match(G.text("solar", "vi", { scale: "log" }), /thu gọn/);
  assert.match(G.text("solar", "en", { scale: "log" }), /compressed/);
  for (const scale of ["true", "inner"]) {
    assert.match(G.text("solar", "vi", { scale }), /đúng tỉ lệ thật/);
    assert.doesNotMatch(G.text("solar", "en", { scale }), /compressed/);
  }
});

test("SKY-112: a closed caption is remembered per level; a broken store closes nothing", () => {
  let raw = null;
  assert.equal(G.isHidden(raw, "neigh"), false);
  raw = G.hide(raw, "neigh");
  raw = G.hide(raw, "neigh");
  raw = G.hide(raw, "galaxy");
  assert.deepEqual(G.parseHidden(raw), ["neigh", "galaxy"]);
  assert.equal(G.isHidden(raw, "neigh"), true);
  assert.equal(G.isHidden(raw, "solar"), false);
  for (const bad of ["{", "7", "\"neigh\"", ""]) assert.deepEqual(G.parseHidden(bad), []);
});

test("SKY-112: the module ships with the offline app", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.match(read("../index.html"), /<script src="\.\/app\/ui\/level-guide\.js"><\/script>/);
  assert.match(read("../sw.js"), /"\.\/app\/ui\/level-guide\.js"/);
});

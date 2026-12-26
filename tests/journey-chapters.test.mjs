// SKY-180: the list of chapters and the way into them (assets/journey/chapters.js, its pure part).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";

const C = createRequire(import.meta.url)("../assets/journey/chapters.js");
const q = (s) => new URLSearchParams(s);

test("the address picks the chapter; without ?ch= the list is shown, but test addresses still open chapter 1", () => {
  assert.equal(C.pick(q("ch=hollow")).id, "hollow");
  assert.equal(C.pick(q("ch=dino")).id, "dino");
  assert.equal(C.pick(q("")), null);
  assert.equal(C.pick(q("ch=nothing")), null);
  assert.equal(C.pick(q("t=10")).id, "dino");
  assert.equal(C.pick(q("t=10&ch=hollow")).id, "hollow");
});

test("the chapter flown last comes first, and each end card leads to the next one", () => {
  assert.deepEqual(C.order(null).map((c) => c.id), ["dino", "hollow", "worm"]);
  assert.deepEqual(C.order("hollow").map((c) => c.id), ["hollow", "dino", "worm"]);
  assert.equal(C.other("dino").id, "hollow");
  assert.equal(C.other("hollow").id, "worm");
  assert.equal(C.other("worm").id, "dino");
});

test("a best score is kept per chapter and survives a broken store", () => {
  let r = C.record(null, "kpg", 500); assert.deepEqual([r.record, r.best], [true, 500]);
  r = C.record(r.json, "hollow", 300); assert.equal(C.best(r.json, "kpg"), 500);
  const worse = C.record(r.json, "kpg", 100); assert.deepEqual([worse.record, worse.best], [false, 500]);
  assert.equal(C.best("not json", "kpg"), 0); assert.equal(C.best("null", "kpg"), 0);
});

test("each chapter loads its own scripts, all present, the page's script last, and never the other one's scenery", () => {
  const html = readFileSync(new URL("../journey.html", import.meta.url), "utf8");
  for (const c of C.CHAPTERS) {
    for (const s of c.scripts) { assert.ok(existsSync(new URL("../" + s.slice(2), import.meta.url)), s); assert.ok(!html.includes('src="' + s + '"'), s + " must not be in the page itself"); }
    assert.match(c.scripts.at(-1), /journey\.js$/);
    for (const s of ["world", "hazards", "ship", "beasts"]) assert.ok(c.scripts.includes("./assets/journey/" + s + ".js"), s);
    for (const k of ["title", "line"]) assert.ok(c[k].vi && c[k].en);
  }
  const names = (id) => C.byId(id).scripts.join(" ");
  assert.doesNotMatch(names("dino"), /hollow/);
  assert.doesNotMatch(names("hollow"), /doom|route\.js|scene-dino/);
});

/* SKY-224: the stories of lab.html are long enough to be worth hearing, line up in both languages, and are written for the ear. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const S = require("../assets/lab/narration-scripts.js");
const ALL = Object.entries(S).flatMap(([id, list]) => list.map((c) => ({ at: id + "/" + c.id, c })));

test("SKY-224: six stories; every chapter has a title, a source, and matching sentences in both languages", () => {
  assert.deepEqual(Object.keys(S).sort(), ["drop", "dyson", "fast", "hole", "orbit", "worm"]);
  for (const [id, list] of Object.entries(S)) {
    assert.ok(list.length >= 3, id);
    assert.equal(new Set(list.map((c) => c.id)).size, list.length, id + " ids are unique");
  }
  for (const { at, c } of ALL) {
    for (const k of ["title", "src"]) for (const l of ["vi", "en"]) assert.ok(c[k][l].length > 3, at + " " + k + "." + l);
    assert.equal(c.vi.length, c.en.length, at + " lines up");
    assert.ok(c.vi.length >= 5 && c.vi.length <= 9, at + " has " + c.vi.length + " sentences");
    assert.ok(c.cam, at + " cam");
  }
});

test("SKY-224: written for the ear: no formulas, powers or bare symbols, and no line too long for a phone voice", () => {
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉ₛ^~≈≥≤×%°☉·–—=√ρΩℓγ]|(?<!\p{L})(K|AU|km|m\/s)(?!\p{L})/u;
  for (const { at, c } of ALL) for (const l of ["vi", "en"]) for (const s of c[l]) {
    assert.ok(!bad.test(s), at + ": " + s);
    assert.ok(s.length <= 270, at + " " + s.length + ": " + s);
  }
});

test("SKY-224: wormholes, negative energy and Hawking's glow are told as unproven", () => {
  const all = (id, l) => S[id].flatMap((c) => c[l]).join(" ");
  assert.match(all("worm", "vi"), /giả thuyết/); assert.match(all("worm", "en"), /hypothesis/);
  assert.match(all("dyson", "vi"), /giả thuyết/); assert.match(all("dyson", "en"), /hypothesis/);
  assert.match(all("hole", "vi"), /Chưa ai đo được bức xạ này/); assert.match(all("hole", "en"), /Nobody has measured this glow/);
});

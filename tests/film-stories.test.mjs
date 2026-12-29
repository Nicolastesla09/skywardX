/* SKY-226: the spoken stories of the films: one for each chapter, the same in both languages, written for the ear. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const S = require("../assets/films/stories.js");
const text = (f) => readFileSync(new URL("../assets/films/" + f, import.meta.url), "utf8");

test("SKY-226: every chapter of every film has its story, in both languages, with a source", () => {
  assert.deepEqual(Object.keys(S).sort(), ["collide", "earth", "sun", "universe"]);
  for (const [film, list] of Object.entries(S)) {
    const chapters = [...text(film + ".js").matchAll(/^\s+\[[\d.]+, L\("/gm)].length;
    assert.equal(list.length, chapters, film + ": one story a chapter");
    for (const c of list) {
      const at = film + "/" + c.id;
      assert.ok(c.src.vi && c.src.en, at + " src");
      assert.equal(c.vi.length, c.en.length, at + " lines up");
      assert.ok(c.vi.length >= 4 && c.vi.length <= 7, at + " " + c.vi.length);
    }
  }
});

test("SKY-226: written for the ear, and no line too long for a phone voice", () => {
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉^~≈≥≤×%°☉·–—=√]|(?<!\p{L})(K|AU|km|cm)(?!\p{L})/u;
  for (const [film, list] of Object.entries(S)) for (const c of list) for (const l of ["vi", "en"]) for (const s of c[l]) {
    assert.ok(!bad.test(s), film + "/" + c.id + ": " + s);
    assert.ok(s.length <= 270, film + "/" + c.id + " " + s.length + ": " + s);
  }
});

test("SKY-226: what is unproven is told as unproven", () => {
  const say = (f, id, l) => S[f].find((c) => c.id === id)[l].join(" ");
  assert.match(say("universe", "before", "vi"), /chưa ai biết/); assert.match(say("universe", "inflation", "vi"), /giả thuyết/);
  assert.match(say("universe", "holes", "vi"), /giả thuyết/); assert.match(say("universe", "holes", "en"), /hypothesis/);
  assert.match(say("collide", "certain", "vi"), /một nửa/); assert.match(say("collide", "certain", "en"), /one half/);
});

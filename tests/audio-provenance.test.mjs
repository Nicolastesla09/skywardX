import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../assets/physics-audio.js");
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("every cosmic sound is labelled as illustrative synthesis", () => {
  assert.ok(A.SOUND_CATALOG.length >= 14);
  for (const s of A.SOUND_CATALOG) {
    assert.equal(s.provenance, "illustrative", s.id);
    assert.match(s.methodVi, /minh hoạ/i, s.id);
    assert.match(s.methodEn, /illustrative/i, s.id);
    assert.ok(s.inspiredBy?.vi && s.inspiredBy?.en, s.id);
    assert.ok(!("eerie" in s), s.id);
    assert.doesNotMatch(s.nameVi + s.nameEn + s.shortVi + s.shortEn, /Mắt Chúa|Eye of God/, s.id);
    assert.doesNotMatch(s.descVi, /đồng bộ (ảnh|dữ liệu)/, s.id);
    assert.doesNotMatch(s.descEn, /mapped from/i, s.id);
  }
});

test("no sensational badge and Helix nickname only as a search alias", () => {
  const files = ["index.html", "assets/physics-audio.js", "app/localization/i18n-v32.js",
    ...readdirSync(new URL("../app/physics/", import.meta.url)).map(f => "app/physics/" + f)];
  for (const f of files) {
    const src = read(f);
    assert.ok(!src.includes("Rợn gáy"), f + " still has 'Rợn gáy'");
    // The nickname may appear in search aliases and in a sentence that calls it a nickname, never as a name or type label.
    assert.ok(!/(\bvi|\ben|name(Vi|En)|short(Vi|En)|starType(Vi|En)): "[^"]*(Mắt Chúa|Eye of God)/.test(src), f + " uses 'Eye of God' as a name");
    assert.ok(!/\((Mắt Chúa|Eye of God)\)/.test(src), f + " labels NGC 7293 '(Eye of God)'");
  }
  const names = read("assets/catalog/names-vi.js");
  assert.ok(!/"(vi|en)":"[^"]*(Mắt Chúa|Eye of God)/.test(names), "primary names must be neutral");
  assert.ok(names.includes('"mat chua"') && names.includes('"eye of god"'), "aliases kept for search");
});

test("Vietnamese provenance reads as Vietnamese", () => {
  for (const s of A.SOUND_CATALOG) {
    assert.doesNotMatch(s.inspiredBy.vi, /^Dữ liệu|sonification|frequency|synthesis|model|mapping|scan|downconversion|waveform|modulation|Direct/i, s.id);
  }
});

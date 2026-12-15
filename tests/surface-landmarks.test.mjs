import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../app/astronomy/surface-landmarks.js");

test("Mars lists Olympus Mons, Valles Marineris and Hellas with their sizes", () => {
  const m = L.landmarksFor("Mars");
  const names = m.map((x) => x.en);
  assert.ok(names.includes("Olympus Mons"));
  assert.ok(names.includes("Valles Marineris"));
  assert.ok(names.some((n) => /Hellas/.test(n)));
  const om = m.find((x) => x.en === "Olympus Mons");
  assert.match(om.valueVi, /21,9 km/);
  assert.match(om.valueEn, /21\.9 km/);
  assert.match(om.noteEn, /Vesta/, "the Rheasilvia peak caveat is stated");
});

test("every entry has both languages and Earth's extremes are the surveyed values", () => {
  for (const id of L.BODIES) {
    for (const x of L.landmarksFor(id)) {
      for (const k of ["vi", "en", "valueVi", "valueEn", "noteVi", "noteEn"]) assert.ok(x[k] && x[k].length > 2, `${id} ${x.en} ${k}`);
    }
  }
  const e = L.landmarksFor("Earth");
  assert.match(e.find((x) => /Everest/.test(x.en)).valueEn, /8,849 m/);
  assert.match(e.find((x) => /Challenger/.test(x.en)).valueEn, /10,9\d\d m/);
});

test("unknown bodies have no landmarks", () => {
  assert.deepEqual(L.landmarksFor("M42"), []);
  assert.deepEqual(L.landmarksFor(""), []);
  assert.deepEqual(L.landmarksFor(null), []);
});

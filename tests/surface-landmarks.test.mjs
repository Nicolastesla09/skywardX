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

test("landmarks on bodies with a verified texture carry coordinates the orbit view can fly to", () => {
  const om = L.landmarksFor("Mars").find((x) => x.en === "Olympus Mons");
  assert.ok(Math.abs(om.lat - 18.65) < 0.1 && Math.abs(om.lon - -133.8) < 0.2, "planetocentric, east-positive in −180..180");
  const ev = L.landmarksFor("Earth").find((x) => /Everest/.test(x.en));
  assert.ok(Math.abs(ev.lat - 27.99) < 0.05 && Math.abs(ev.lon - 86.93) < 0.05);
  for (const id of ["Mars", "Earth", "Moon"]) {
    assert.ok(L.canFly(id), id);
    for (const x of L.landmarksFor(id)) assert.ok(Number.isFinite(x.lat) && Number.isFinite(x.lon) && Math.abs(x.lon) <= 180 && Math.abs(x.lat) <= 90, id + " " + x.en);
  }
  // textures of these bodies are not georeferenced, so a fly-to would land on the wrong spot
  for (const id of ["Jupiter", "Saturn", "Venus", "Mercury", "Pluto"]) assert.equal(L.canFly(id), false, id);
});

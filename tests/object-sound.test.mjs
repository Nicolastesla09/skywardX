import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../assets/physics-audio.js");
const S = (obj) => A.soundForObject(obj);

test("named objects keep their own sound", () => {
  assert.equal(S({ id: "M42", type: "nebula" }).id, "orion_m42");
  assert.equal(S({ id: "M1", type: "nebula" }).id, "crab");
  assert.equal(S({ id: "Saturn", type: "planet" }).id, "saturn");
  assert.equal(S({ id: "SgrA", type: "blackhole" }).id, "perseus_bh");
});

test("every nebula, galaxy, cluster and star has a sound", () => {
  assert.equal(S({ id: "NGC1435", type: "nebula", sub: "en" }).id, "orion_m42", "emission nebula");
  assert.equal(S({ id: "NGC1435", type: "nebula", sub: "rn" }).id, "orion_m42", "reflection nebula");
  assert.equal(S({ id: "NGC6543", type: "nebula", sub: "pn" }).id, "ring_m57", "planetary nebula");
  assert.equal(S({ id: "NGC6960", type: "nebula", sub: "snr" }).id, "snr", "supernova remnant");
  assert.equal(S({ id: "M31", type: "galaxy" }).id, "galaxy");
  assert.equal(S({ id: "LMC", type: "lvgalaxy" }).id, "galaxy");
  assert.equal(S({ id: "M45", type: "cluster" }).id, "cluster");
  assert.equal(S({ id: "Vega", type: "star", bv: 0.0, mag: 0.03 }).id, "star");
  for (const type of ["constellation", "spacecraft", "observatory", "meteor"]) assert.equal(S({ id: "x", type }), null, type);
  assert.equal(S(null), null);
});

test("a star's sound is driven by its own data: hotter is higher, brighter is louder", () => {
  const vega = S({ id: "Vega", type: "star", bv: 0.0, mag: 0.03 });
  const betel = S({ id: "Betelgeuse", type: "star", bv: 1.85, mag: 0.42 });
  const faint = S({ id: "HIP1", type: "star", bv: 0.0, mag: 6 });
  assert.equal(vega.key, "star:Vega", "each star toggles on its own");
  assert.ok(vega.params.tempK > 9000 && vega.params.tempK < 10500, `Vega ~9,600 K, got ${vega.params.tempK}`);
  assert.ok(betel.params.tempK > 3000 && betel.params.tempK < 3800, `Betelgeuse ~3,500 K, got ${betel.params.tempK}`);
  assert.ok(vega.params.freq > betel.params.freq, "hotter star sounds higher");
  assert.ok(vega.params.gain > faint.params.gain, "brighter star sounds louder");
  const unknown = S({ id: "HIP2", type: "star" });
  assert.equal(unknown.params.tempK, null, "no colour index: no invented temperature");
  assert.ok(unknown.params.freq > 0);
});

test("B−V to temperature follows Ballesteros (2012)", () => {
  assert.ok(Math.abs(A.tempFromBv(0.65) - 5800) < 150, "Sun-like");
  assert.equal(A.tempFromBv(undefined), null);
  assert.equal(A.tempFromBv("x"), null);
});

test("the star's method text states the mapping in the user's language", () => {
  const s = S({ id: "Vega", type: "star", bv: 0.0, mag: 0.03 });
  assert.match(A.methodFor(s, "vi"), /nhiệt độ bề mặt.*K/);
  assert.match(A.methodFor(s, "en"), /surface temperature.*K/);
  assert.match(A.methodFor(S({ id: "HIP2", type: "star" }), "vi"), /chưa có chỉ số màu/);
  assert.match(A.methodFor(S({ id: "M31", type: "galaxy" }), "vi"), /minh hoạ/i);
});

test("toggle keys: the same star stops, a different star switches", () => {
  const v = S({ id: "Vega", type: "star", bv: 0, mag: 0 });
  const r = S({ id: "Rigel", type: "star", bv: -0.03, mag: 0.13 });
  assert.notEqual(v.key, r.key);
  assert.equal(S({ id: "M42", type: "nebula" }).key, "orion_m42", "fixed sounds key on their id");
});

test("planets, moons and dwarf planets without a named sound get one pitched by their orbital period", () => {
  const merc = S({ id: "Mercury", type: "planet" }), venus = S({ id: "Venus", type: "planet" });
  const uranus = S({ id: "Uranus", type: "planet" }), pluto = S({ id: "Pluto", type: "planet" });
  const moon = S({ id: "Moon", type: "planet" });
  for (const s of [merc, venus, uranus, pluto, moon]) assert.equal(s.id, "planet");
  assert.equal(merc.params.freq, 660, "Mercury anchors the scale at 660 Hz");
  assert.ok(merc.params.freq > venus.params.freq && venus.params.freq > uranus.params.freq && uranus.params.freq > pluto.params.freq, "longer year, lower note");
  assert.notEqual(merc.key, venus.key, "two planets are two different sounds");
  assert.equal(S({ id: "Pluto", kind: "dwarf" }).id, "planet", "system-view kind works too");
  assert.equal(S({ id: "Mars", type: "planet" }).id, "mars", "named planets keep their own sound");
  assert.ok(!A.getCatalog().some((s) => s.id === "planet"), "family sound stays out of the Lab library");
});

test("an exoplanet is pitched from its own period and unknown bodies get a neutral note", () => {
  const prox = S({ id: "Proxima_b", type: "exoplanet", dayOrbitEn: "11.2 days / Tidally locked" });
  assert.equal(prox.id, "planet");
  assert.equal(prox.params.periodDays, 11.2);
  assert.ok(prox.params.freq <= 880 && prox.params.freq >= 60);
  const unk = S({ id: "X1", type: "exoplanet" });
  assert.equal(unk.params.periodDays, null);
  assert.equal(unk.params.freq, 330);
  assert.match(A.methodFor(S({ id: "Venus", type: "planet" }), "vi"), /chu kỳ quỹ đạo/);
  assert.match(A.methodFor(unk, "en"), /neutral/);
});

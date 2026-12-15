import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const D = require("../app/astronomy/dso-climate.js");

test("emission nebulae are ~10,000 K ionised gas, dark nebulae are cold", () => {
  const en = D.dsoClimate({ type: "nebula", sub: "en" });
  assert.match(en.tempVi, /10\.000 K/);
  assert.match(en.tempEn, /10,000 K/);
  assert.match(en.envVi, /ion/i);
  const dn = D.dsoClimate({ type: "nebula", sub: "dn" });
  assert.match(dn.tempEn, /10–20 K/);
});

test("supernova remnants are millions of K; planetary nebulae have a very hot central star", () => {
  assert.match(D.dsoClimate({ type: "nebula", sub: "snr" }).tempEn, /million K/);
  assert.match(D.dsoClimate({ type: "nebula", sub: "pn" }).tempEn, /central star/);
});

test("galaxies, galaxy clusters and star clusters each get their own text", () => {
  const g = D.dsoClimate({ type: "galaxy" }), gc = D.dsoClimate({ type: "galaxycluster" });
  assert.match(g.tempEn, /10 K/); assert.match(gc.tempEn, /million K/);
  assert.match(D.dsoClimate({ type: "cluster", sub: "gc" }).envEn, /old/i);
  assert.match(D.dsoClimate({ type: "cluster", sub: "oc" }).envEn, /young/i);
  assert.equal(D.dsoClimate({ type: "lvgalaxy" }).tempEn, g.tempEn);
});

test("stars, planets and unknown things are left to their own data", () => {
  ["star", "planet", "moon", "exoplanet", "constellation", ""].forEach((type) => assert.equal(D.dsoClimate({ type }), null));
  assert.equal(D.dsoClimate(null), null);
  // every entry is marked as typical, not measured for this object
  D.KINDS.forEach((k) => { const c = D.dsoClimate(k); assert.ok(c.typical); assert.ok(c.tempVi && c.tempEn && c.envVi && c.envEn && c.massVi && c.massEn, JSON.stringify(k)); });
});

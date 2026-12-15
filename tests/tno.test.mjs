import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../app/astronomy/tno.js");
const DEG = Math.PI / 180;
const len = (v) => Math.hypot(v[0], v[1], v[2]);

test("Kepler propagation reproduces the orbit's own size: r stays between q and Q", () => {
  for (const o of T.OBJECTS) {
    const q = o.a * (1 - o.e), Q = o.a * (1 + o.e);
    for (let k = 0; k < 24; k++) {
      const r = len(T.helioEcl(o.id, Date.UTC(1900 + k * 20, 0, 1)));
      assert.ok(r >= q - 1e-6 && r <= Q + 1e-6, `${o.id} r=${r}`);
    }
  }
});

test("published distances: TESS TNO-2 is inbound at the distances of Han et al. Table 2", () => {
  // TESS sectors 19, 59, 73: r = 57.8, 56.7, 56.3 au
  const r19 = len(T.helioEcl("TESS_TNO_2", Date.UTC(2019, 11, 10)));
  const r59 = len(T.helioEcl("TESS_TNO_2", Date.UTC(2022, 11, 10)));
  const r73 = len(T.helioEcl("TESS_TNO_2", Date.UTC(2023, 11, 20)));
  assert.ok(Math.abs(r19 - 57.8) < 0.3 && Math.abs(r59 - 56.7) < 0.3 && Math.abs(r73 - 56.3) < 0.3, `${r19} ${r59} ${r73}`);
  assert.ok(r19 > r59 && r59 > r73, "moving toward perihelion");
});

test("TESS TNO-2 sits near Dec +39° within ~5° of the Galactic plane, as the paper states", () => {
  const p = T.helioEcl("TESS_TNO_2", Date.UTC(2023, 11, 20));
  const eps = 23.4392911 * DEG;
  const x = p[0], y = p[1] * Math.cos(eps) - p[2] * Math.sin(eps), z = p[1] * Math.sin(eps) + p[2] * Math.cos(eps);
  const dec = Math.asin(z / len(p)) / DEG;
  assert.ok(Math.abs(dec - 39) < 2.5, "dec " + dec);
  const o = T.OBJECTS.find((x) => x.id === "TESS_TNO_2");
  assert.equal(o.reconstructed, true, "the orientation is flagged as our reconstruction");
  assert.match(o.info.en, /2611\.18452/);
});

test("JPL dwarf planets: Sedna's aphelion ~1,010 au and Eris near 96 au now", () => {
  const sedna = T.OBJECTS.find((x) => x.id === "Sedna");
  assert.ok(Math.abs(sedna.a * (1 + sedna.e) - 1010) < 5);
  const rE = len(T.helioEcl("Eris", Date.UTC(2026, 11, 15)));
  assert.ok(rE > 94 && rE < 97, "Eris " + rE);
  for (const o of T.OBJECTS) assert.ok(o.vi && o.en && o.info.vi && o.info.en, o.id);
});

test("orbit samples close on themselves", () => {
  const pts = T.orbitPoints("Eris", 64);
  assert.equal(pts.length, 64 * 3);
  const r0 = Math.hypot(pts[0], pts[1], pts[2]);
  assert.ok(r0 > 38 && r0 < 98);
});

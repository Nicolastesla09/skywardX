import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

test("the Earth level shows LEO, GPS and geostationary rings plus L1/L2 with their facts", () => {
  const CMz = require("../assets/cosmic-map.js");
  const ids = CMz.EARTH_ZONES.map((z) => z.id);
  for (const id of ["LEO", "MEO", "GEO", "L1", "L2"]) assert.ok(ids.includes(id), id);
  const geo = CMz.EARTH_ZONES.find((z) => z.id === "GEO");
  assert.equal(geo.rKm, 42164);
  const items = CMz.levelItems("earth");
  for (const id of ids) {
    const it = items.find((x) => x.id === id);
    assert.ok(it && it.info && it.info.vi && it.info.en, "item with info " + id);
  }
});

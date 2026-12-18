import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const G = require("../app/core/pro-gates.js");

test("SKY-071: the past and today are free; the far future (beyond 1 Myr from now) is Pro", () => {
  assert.equal(G.FUTURE_FREE_GYR, 0.001);
  assert.deepEqual(G.clampFuture(-4.5, false), { t: -4.5, locked: false }, "Earth forming");
  assert.deepEqual(G.clampFuture(0, false), { t: 0, locked: false });
  assert.deepEqual(G.clampFuture(0.0005, false), { t: 0.0005, locked: false });
  assert.deepEqual(G.clampFuture(5, false), { t: 0.001, locked: true }, "the Sun's red giant");
  assert.deepEqual(G.clampFuture(5, true), { t: 5, locked: false }, "Pro sees it");
  assert.deepEqual(G.clampFuture(NaN, false), { t: 0, locked: false });
});

test("SKY-071: becoming a planet is free; JWST, Hubble, Voyager 1 and a ray of light are Pro, with an 8 s preview", () => {
  assert.equal(G.embodyIsPro("body"), false);
  for (const k of ["tool", "vgr", "photon"]) assert.equal(G.embodyIsPro(k), true, k);
  assert.equal(G.EMBODY_PREVIEW_MS, 8000);
  assert.equal(G.FUTURE_PREVIEW_MS, 6000);
});

test("SKY-071: the new Pro features exist only in the Pro tier; Tử Vi stays free", () => {
  const lc = readFileSync(new URL("../assets/license-client.js", import.meta.url), "utf8");
  const ex = lc.match(/explorer: new Set\(\[([\s\S]*?)\]\)/)[1], pro = lc.match(/pro: new Set\(\[([\s\S]*?)\]\)/)[1];
  for (const f of ["deep_future", "embody_pro"]) { assert.ok(pro.includes(`"${f}"`), f); assert.ok(!ex.includes(`"${f}"`), f); }
  assert.match(lc, /if \(feature === "eastern_sky"\) return true;/);
});

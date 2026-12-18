import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.SkyCosmos = require("../app/astronomy/cosmic-history.js");
globalThis.SkyStarLife = require("../app/astronomy/star-life.js");
const L = require("../app/astronomy/object-life.js");

test("SKY-065: the level objects have a sourced start, today and a future", () => {
  const u = L.modelFor({ id: "Universe", kind: "level" }, "universe");
  assert.ok(Math.abs(u.start.t + 13.787) < 0.01, "Big Bang 13.787 Gyr ago (Planck 2018)");
  assert.equal(u.visual, "expand");
  const mw = L.modelFor({ id: "MilkyWay", kind: "galaxy" }, "galaxy");
  assert.ok(mw.start.t < -12 && mw.start.src);
  assert.equal(mw.visual, "rotate");
  const lmc = mw.events.find((e) => /LMC|Magellan/.test(e.en));
  assert.ok(lmc && lmc.t > 1 && lmc.t < 4, "the LMC falls in within a few Gyr (Cautun 2019)");
  const m31 = mw.events.find((e) => /Andromeda/.test(e.en) && e.t > 0);
  assert.ok(m31 && m31.hypo, "the Andromeda merger is uncertain (Sawala 2025), flagged");
  assert.ok(L.modelFor({ id: "LocalGroup", kind: "group" }, "local"));
  assert.ok(L.modelFor({ id: "Laniakea", kind: "region" }, "lani"));
  assert.equal(L.modelFor({ id: "arm1", kind: "arm" }, "galaxy"), null, "an illustrative arm has no life");
});

test("SKY-065: stars use SkyStarLife — a measured age gives birth and death; no age, no invented birth", () => {
  const si = L.modelFor({ id: "Sirius", kind: "star", catId: "Sirius", spec: "A1V" }, "neigh");
  assert.ok(Math.abs(si.start.t + 0.242) < 0.01, "Sirius A formed ~242 Myr ago (Bond 2017)");
  assert.ok(si.end.t > 0.5 && si.end.t < 2, "an A star ends within ~1 Gyr");
  assert.match(si.end.en, /white dwarf/i);
  const px = L.modelFor({ id: "Proxima", kind: "star", catId: "Proxima", spec: "M5Ve" }, "neigh");
  assert.ok(px.end.t > 1000, `a red dwarf lives trillions of years (${px.end.t} Gyr)`);
  assert.match(px.end.en, /helium white dwarf/);
  const anon = L.modelFor({ id: "X", kind: "star", spec: "K5V" }, "neigh");
  assert.equal(anon.start, null, "no measured age: no birth date");
  assert.ok(anon.note.vi.length > 10);
});

test("SKY-065: slider maps both ways and today is inside", () => {
  const u = L.modelFor({ id: "Universe", kind: "level" }, "universe");
  for (const t of [u.tMin, -4.567, -0.001, 0, 0.5, 100, u.tMax]) {
    const back = L.tOfU(L.uOfT(t, u), u);
    assert.ok(Math.abs(back - t) <= Math.max(1e-6, Math.abs(t) * 1e-6), `t=${t} -> ${back}`);
  }
  const u0 = L.uOfT(0, u);
  assert.ok(u0 > 100 && u0 < 900);
});

test("SKY-065: the universe expands and the Galaxy turns", () => {
  const u = L.modelFor({ id: "Universe", kind: "level" }, "universe");
  assert.ok(Math.abs(L.xfAt(u, 0).scale - 1) < 1e-6);
  const past = L.xfAt(u, -13.4).scale;
  assert.ok(past > 0 && past < 0.2, "≈ 0.1 at z ≈ 9");
  assert.ok(L.xfAt(u, 10).scale > 1.5);
  const mw = L.modelFor({ id: "MilkyWay", kind: "galaxy" }, "galaxy");
  const r = L.xfAt(mw, 0.108).rot;
  assert.ok(Math.abs(Math.abs(r) - Math.PI) < 0.3, "half a lap in ~110 Myr");
  assert.ok(r < 0, "clockwise seen from the north galactic pole");
});

test("SKY-065: plain Vietnamese times", () => {
  assert.equal(L.fmtRel(0, "vi"), "Hôm nay");
  assert.equal(L.fmtRel(-4.567, "vi"), "4,57 tỷ năm trước");
  assert.equal(L.fmtRel(0.0025, "vi"), "2,5 triệu năm nữa");
  assert.equal(L.fmtRel(1e5, "vi"), "10¹⁴ năm nữa");
  assert.equal(L.fmtRel(-13.787, "en"), "13.79 billion years ago");
});

import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const D = createRequire(import.meta.url)("../app/astronomy/solar-deep-time.js");

const IDS = ["Sun", "Mercury", "Venus", "Earth", "Moon", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];

test("the Sun through its life (Schröder & Smith 2008)", () => {
  const now = D.sunAt(D.NOW_AGE);
  assert.ok(Math.abs(now.R - 1) < 1e-9 && Math.abs(now.L - 1) < 1e-9 && now.T === 5772 && now.M === 1);
  assert.equal(now.phase, "ms");
  const tip = D.sunAt(12.167);
  assert.ok(Math.abs(tip.R - 256) < 1 && Math.abs(tip.AU - 1.19) < 0.01 && Math.abs(tip.M - 0.668) < 1e-3, JSON.stringify(tip));
  assert.equal(tip.phase, "rgb");
  const wd = D.sunAt(13);
  assert.equal(wd.phase, "wd");
  assert.ok(Math.abs(wd.M - 0.54) < 1e-9 && wd.R < 0.02);
  assert.equal(D.sunAt(0.001).phase, "young");
});

test("every body has a beginning and an end, with a source", () => {
  for (const id of IDS) {
    const L = D.LIFE[id];
    assert.ok(L && L.start && L.end, id);
    assert.ok(L.start.src && L.end.src, id + " sources");
    assert.ok(L.start.age >= 0 && L.start.age < 0.1 && L.end.age > 12, id + " ages " + L.start.age + " " + L.end.age);
  }
  assert.equal(D.LIFE.Mercury.end.kind, "engulf");
  assert.equal(D.LIFE.Venus.end.kind, "engulf");
  assert.equal(D.LIFE.Earth.end.kind, "engulf");
  assert.ok(D.LIFE.Earth.end.approx, "Earth's end is uncertain");
  assert.equal(D.LIFE.Mars.end.kind, "survive");
  assert.equal(D.LIFE.Jupiter.end.kind, "survive");
  assert.equal(D.LIFE.Sun.end.kind, "wd");
  assert.ok(D.LIFE.Mercury.end.age < D.LIFE.Venus.end.age && D.LIFE.Venus.end.age <= D.LIFE.Earth.end.age, "swallowed inside out");
});

test("state: the disc, the planets growing, swallowed, orbits widening as 1/M, the nebula", () => {
  const young = D.stateAt(0.001);
  assert.ok(young.disk > 0.9, "a dusty disc at 1 Myr");
  assert.ok(young.grow.Jupiter > 0 && young.grow.Jupiter < 1 && young.grow.Earth === 0, JSON.stringify(young.grow));
  const now = D.stateAt(D.NOW_AGE);
  assert.ok(now.disk === 0 && now.neb === 0 && now.orbit === 1);
  for (const id of IDS) { assert.equal(now.grow[id], 1, id); assert.equal(now.gone[id], false, id); }
  const tip = D.stateAt(12.17);
  assert.ok(tip.gone.Mercury && tip.gone.Venus && tip.gone.Earth && tip.gone.Moon && !tip.gone.Mars, JSON.stringify(tip.gone));
  const wd = D.stateAt(12.42);
  assert.ok(wd.neb > 0.5 && wd.nebAU > 100 && wd.nebAU <= 400, "planetary nebula");
  assert.ok(Math.abs(wd.orbit - 1 / 0.54) < 1e-6 && !wd.gone.Jupiter);
  assert.ok(wd.gone.Mercury, "swallowed stays swallowed");
});

test("slider: fine at the start and around the giant phases, monotone, now in the middle", () => {
  let prev = -1;
  for (let u = 0; u <= D.U_MAX; u += 2) {
    const a = D.ageOfU(u);
    assert.ok(a > prev, "monotone at " + u);
    prev = a;
    assert.ok(Math.abs(D.uOfAge(a) - u) < 1e-6, "round trip at " + u);
  }
  assert.ok(Math.abs(D.ageOfU(D.U_NOW) - D.NOW_AGE) < 1e-9);
  assert.ok(D.ageOfU(0) <= 1e-4 && D.ageOfU(D.U_MAX) === 20);
  assert.ok(D.uOfAge(0.01) > 80, "the first 10 Myr get room");
});

test("labels", () => {
  assert.equal(D.fmtRel(D.NOW_AGE, "vi"), "Hôm nay");
  assert.equal(D.fmtRel(12.157, "vi"), "7,59 tỷ năm nữa");
  assert.equal(D.fmtRel(0, "vi"), "4,57 tỷ năm trước");
  assert.equal(D.fmtRel(12.157, "en"), "7.59 billion years from now");
  assert.equal(D.fmtAge(0.001, "vi"), "1 triệu năm tuổi");
  assert.equal(D.fmtAge(4.567, "en"), "4.57 billion years old");
  assert.equal(D.phaseName("rgb", "vi"), "sao khổng lồ đỏ");
});

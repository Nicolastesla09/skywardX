// SKY-041: star life cycle. Durations: Hurley, Pols & Tout (2000) SSE fits (appendix coefficients, Z = 0.02).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const L = createRequire(import.meta.url)("../app/astronomy/star-life.js");
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ""} ${a} vs ${b}`);

test("main-sequence lifetime of the Sun from eqs. 4-7 (t_BGB = 11.58 Gyr, x = 0.95)", () => {
  near(L.tBGByr(1) / 1e6, 11582, 2, "t_BGB");
  near(L.tMSyr(1) / 1e6, 0.95 * 11582, 3, "t_MS");
});

test("massive stars burn out in millions of years; lifetime falls with mass", () => {
  const t20 = L.tMSyr(20) / 1e6;
  assert.ok(t20 > 7 && t20 < 11, "20 Msun MS " + t20);
  let prev = Infinity;
  for (const m of [0.5, 0.8, 1, 1.5, 2, 3, 5, 8, 12, 20, 40, 80]) { const t = L.tMSyr(m); assert.ok(t < prev, "m " + m); prev = t; }
  assert.ok(L.tMSyr(0.5) > 13.8e9, "a red dwarf outlives the age of the Universe");
});

test("core-helium burning: eq. 57 for M >= M_HeF, b39 for low masses", () => {
  near(L.tHeyr(10) / L.tBGByr(10), 0.1132, 0.002, "10 Msun");
  near(L.tHeyr(1) / 1e6, 131.5, 0.5, "1 Msun");
});

test("pre-main-sequence contraction: Kelvin-Helmholtz time of the Sun ~31 Myr", () => {
  near(L.tKHyr(1) / 1e6, 31, 1.5);
});

test("end states by initial mass, white dwarf masses from Cummings et al. 2018", () => {
  assert.equal(L.fateOf(0.05).key, "brown_dwarf");
  assert.equal(L.fateOf(0.3).key, "he_wd");
  const sun = L.fateOf(1);
  assert.equal(sun.key, "co_wd"); near(sun.remnantSun, 0.569, 0.001);
  near(L.fateOf(3).remnantSun, 0.745, 0.001);
  near(L.fateOf(6).remnantSun, 1.113, 0.001);
  assert.equal(L.fateOf(15).key, "ns");
  assert.equal(L.fateOf(30).key, "ns_or_bh");
  assert.equal(L.fateOf(50).key, "bh");
});

test("Betelgeuse going supernova at 168 pc would peak near magnitude -10.6", () => {
  const s = L.snPeakMag(168);
  near(s.mag, -10.6, 0.05); near(s.lo, s.mag - 1, 1e-9); near(s.hi, s.mag + 1, 1e-9);
});

test("curated stars carry their sources; Betelgeuse is burning helium now", () => {
  const b = L.profileFor({ id: "Betelgeuse" });
  assert.equal(b.kind, "measured"); assert.equal(b.massLo, 16.5); assert.equal(b.massHi, 19);
  assert.equal(b.phase, "heb"); assert.match(b.src, /Joyce/);
  assert.equal(L.profileFor({ id: "Sun" }).ageYr, 4.567e9);
  assert.equal(L.profileFor({ id: "Proxima" }).mass, 0.122);
  assert.equal(L.profileFor({ id: "Polaris" }).ageYr, null, "no invented age");
});

test("other stars: mass estimated only for A-K dwarfs, never for giants", () => {
  const g = L.profileFor({ id: "x1", spect: "G2V", absmag: 4.83 });
  assert.equal(g.kind, "estimated"); near(g.mass, 1, 0.15); assert.equal(g.ageYr, null);
  assert.equal(L.profileFor({ id: "x2", spect: "K1III", absmag: 0.3 }).kind, "none");
  assert.equal(L.profileFor({ id: "x3", spect: "B2V", absmag: -2 }).kind, "none");
  assert.equal(L.profileFor({ id: "x4" }).kind, "none");
});

test("the life of a 1 Msun star: stages in order, the Sun's age falls on the main sequence", () => {
  const life = L.lifeOf(1);
  assert.deepEqual(life.stages.map((s) => s.key), ["pms", "ms", "hg", "giant", "heb"]);
  for (let i = 1; i < life.stages.length; i++) near(life.stages[i].start, life.stages[i - 1].start + life.stages[i - 1].dur, 1);
  assert.equal(L.stageAt(life, 4.567e9).key, "ms");
  near(L.stateAt(life, life.stages[1].start).L, 0.7, 0.01, "the young Sun was ~30 % fainter");
  near(L.stateAt(life, life.stages[1].start).T, 5570, 60, "ZAMS Teff of the Sun");
  const now = L.stateAt(life, 4.567e9);
  assert.ok(now.L > 0.9 && now.L < 1.2 && now.T > 5600 && now.T < 5900, "the Sun today " + JSON.stringify(now));
  assert.equal(L.lifeOf(15).stages.find((s) => s.key === "giant"), undefined, "no red-giant branch above M_HeF");
});

test("red dwarfs below 0.5 Msun never ignite helium: main sequence, then a helium white dwarf", () => {
  const life = L.lifeOf(0.3);
  assert.deepEqual(life.stages.map((s) => s.key), ["pms", "ms"]);
  assert.equal(life.fate.key, "he_wd");
  assert.equal(life.outlivesUniverse, true);
});

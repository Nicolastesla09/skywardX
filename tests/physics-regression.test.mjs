import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const P = require("../assets/physics-core.js");
const { C, G, HBAR, KB, M_SUN } = P.CONSTANTS;

const sgrAObj = {
  id: "SgrA",
  type: "blackhole",
  vi: "Hố đen Sagittarius A*",
  en: "Sagittarius A*",
  ra: 266.41684,
  dec: -29.00781,
  bh: { massSun: 4.3e6 },
};

test("Hawking radiation formulas match analytical SI constants for 10 M☉, Sgr A*, M87*, and Primordial BH", () => {
  for (const massSolar of [10, 4.3e6, 6.5e9, 1e-18]) {
    const M = massSolar * M_SUN;
    const expectedRs = (2 * G * M) / (C * C);
    const expectedTh = (HBAR * Math.pow(C, 3)) / (8 * Math.PI * G * M * KB);
    const hk = P.computeHawking(massSolar);
    assert.ok(Math.abs(hk.rsMeters - expectedRs) / expectedRs < 1e-12);
    assert.ok(Math.abs(hk.hawkingTempK - expectedTh) / expectedTh < 1e-12);
    assert.ok(Math.abs(hk.rPhotonMeters - 1.5 * expectedRs) / expectedRs < 1e-12);
    assert.ok(Math.abs(hk.bCritMeters - ((3 * Math.sqrt(3)) / 2) * expectedRs) / expectedRs < 1e-12);
  }
  assert.equal(P.computeHawking(10).exceedsGeometricOptics, false);
  assert.equal(P.computeHawking(1e-18).exceedsGeometricOptics, true);
  assert.ok(Math.abs(P.computeHawking(10).hawkingTempK - 6.17007e-9) < 1e-12);
  assert.ok(Math.abs(P.computeHawking(4.3e6).hawkingTempK - 1.4349e-14) < 1e-17);
});

test("Schwarzschild deflection agrees with weak-field post-Newtonian limit and 1D LUT interpolation", () => {
  const b = 100;
  const weakPn = 2 / b + (15 * Math.PI) / (16 * b * b);
  const exact = P.schwarzschildDeflection(b);
  assert.ok(Math.abs(exact - weakPn) < 5e-5, `expected ${exact} near ${weakPn}`);
  const lut = P.buildSchwarzschildLUT(512);
  assert.ok(Math.abs(P.sampleSchwarzschildLUT(10, lut) - P.schwarzschildDeflection(10)) < 2e-3);
  assert.ok(Math.abs(P.sampleSchwarzschildLUT(3.0, lut) - P.schwarzschildDeflection(3.0)) < 5e-3);
});

test("Special relativity flight times for Proxima Centauri (4.24 ly) and 1g Andromeda match reference math", () => {
  const f85 = P.computeRelativisticFlight(4.24, 0.85, false);
  assert.ok(Math.abs(f85.gamma - 1.898316) < 1e-5);
  assert.ok(Math.abs(f85.earthYears - 4.988235) < 1e-5);
  assert.ok(Math.abs(f85.shipYears - 2.627716) < 1e-5);

  const f99 = P.computeRelativisticFlight(4.24, 0.99, false);
  assert.ok(Math.abs(f99.gamma - 7.088812) < 1e-5);
  assert.ok(Math.abs(f99.earthYears - 4.282828) < 1e-5);
  assert.ok(Math.abs(f99.shipYears * 12 - 7.25) < 0.01);

  const f9999 = P.computeRelativisticFlight(4.24, 0.9999, false);
  assert.ok(Math.abs(f9999.earthYears - 4.240424) < 1e-5);
  assert.ok(Math.abs(f9999.shipYears * 365.25 - 21.903) < 0.02);

  const m31 = P.computeRelativisticFlight(2.54e6, 0.9999, true);
  assert.ok(Math.abs(m31.shipYears - 28.634) < 0.05);
  assert.ok(m31.peakGamma > 1.3e6);
});

test("IAU 1958 equatorial-to-galactic matrix places Sgr A* at l ≈ 359.944°, b ≈ -0.046°", () => {
  const gal = P.equatorialToGalactic(266.41684, -29.00781);
  assert.ok(Math.abs(gal.lDeg - 359.944) < 0.01);
  assert.ok(Math.abs(gal.bDeg - -0.046) < 0.01);
  const back = P.galacticToEquatorial(gal.lDeg, gal.bDeg);
  assert.ok(Math.abs(back.raDeg - 266.41684) < 1e-6);
  assert.ok(Math.abs(back.decDeg - -29.00781) < 1e-6);
});

test("Bug 01 fixed: Lab bhMassSolar=10 overrides Sgr A* default when source='lab', while source='object' uses celestial body mass", () => {
  const labPayload = P.getEquationsPayload(sgrAObj, { bhMassSolar: 10, bhMassSource: "lab" }, "en");
  const labBh = labPayload.blocks.find((b) => b.id === "schwarzschild");
  assert.ok(labBh.formulas.join(" ").includes("6.17"), "Expected 6.17e-9 K for 10 Msun Lab slider");
  assert.ok(Math.abs(labPayload.data.schwarzschild.hawkingTempK - 6.17007e-9) < 1e-12);

  const objPayload = P.getEquationsPayload(sgrAObj, { bhMassSolar: 10, bhMassSource: "object" }, "en");
  const objBh = objPayload.blocks.find((b) => b.id === "schwarzschild");
  assert.ok(objBh.formulas.join(" ").includes("1.43"), "Expected 1.43e-14 K for Sgr A* object");
  assert.ok(Math.abs(objPayload.data.schwarzschild.hawkingTempK - 1.4349e-14) < 1e-17);
});

test("Bug 02 fixed: beta=0 yields exact stationary state with beta=0, gamma=1, delta=1", () => {
  const flight = P.computeRelativisticFlight(4.24, 0, false);
  assert.equal(flight.beta, 0);
  assert.equal(flight.gamma, 1);
  assert.equal(flight.stationary, true);
  assert.equal(flight.earthYears, Infinity);
  assert.equal(flight.shipYears, Infinity);
  assert.match(P.formatDurationShort(flight.earthYears, "vi"), /đứng yên/);

  const metrics = P.computeRelativisticMetrics(0, 1.0, 5800, true);
  assert.equal(metrics.beta, 0);
  assert.equal(metrics.gamma, 1);
  assert.equal(metrics.delta, 1);
  assert.equal(metrics.surfaceIntensityRatio, 1);
  assert.equal(metrics.pointFluxRatio, 1);

  const eq = P.getEquationsPayload(sgrAObj, { relBeta: 0 }, "en");
  const relBlock = eq.blocks.find((b) => b.id === "relativity");
  assert.equal(eq.data.relativity.beta, 0);
  assert.equal(eq.data.relativity.gamma, 1);
  assert.equal(eq.data.relativity.deltaNose, 1);
  assert.equal(eq.data.relativity.stationary, true);
  assert.ok(relBlock.formulas.some((f) => f.includes("β = 0")));
});

test("Bug 03 fixed: dimensionless Schwarzschild Binet equation has no extra R_s factor", () => {
  const eq = P.getEquationsPayload(sgrAObj, { bhMassSolar: 4.3e6 }, "en");
  const bhBlock = eq.blocks.find((b) => b.id === "schwarzschild");
  assert.equal(bhBlock.convention.includes("R_s u²"), false);
  assert.ok(bhBlock.convention.includes("d²u/dφ² + u = (3/2)u²"));
  assert.ok(bhBlock.formulas.some((f) => f.includes("Δφ(b̃)")));
});

test("Bug 04 fixed: Proxima Centauri mission copy matches active velocity (0.85c vs 0.99c) and distinguishes ship/Earth frames", () => {
  const m = P.GUIDED_MISSIONS.find((x) => x.id === "proxima_rel");
  assert.equal(typeof P.getMissionDisplay, "function");
  const freeInfo = P.getMissionDisplay(m, false, "vi");
  assert.equal(freeInfo.effectiveBeta, 0.85);
  assert.equal(freeInfo.title.includes("7 tháng"), false);
  assert.ok(freeInfo.title.includes("0.85c"));
  assert.ok(freeInfo.title.includes("2.6 năm") && freeInfo.title.includes("5.0 năm"));

  const proInfo = P.getMissionDisplay(m, true, "en");
  assert.equal(proInfo.effectiveBeta, 0.99);
  assert.ok(proInfo.title.includes("0.99c"));
  assert.ok(proInfo.title.includes("7.3 mo") && proInfo.title.includes("4.3 yr"));
});

test("Bug 05 fixed: provenance, computed Sgr A* coords, unmodeled stars, Sirius White Dwarf fate, Rigel/Antares, and CIE visible flux", () => {
  const eq = P.getEquationsPayload(sgrAObj, { specLogEv: 0.35 }, "vi");
  const specBlock = eq.blocks.find((b) => b.id === "spectrum");
  assert.equal(specBlock.convention.includes("100%"), false);
  assert.equal(specBlock.formulas.join(" ").includes("l = 0°"), false);
  assert.ok(specBlock.formulas.join(" ").includes("359.944"));

  const unknownStar = P.getQuantumCoreData({ id: "Vega", type: "star", vi: "Vega", en: "Vega" }, "en");
  assert.equal(unknownStar.hasSpecificModel, false);
  assert.equal(unknownStar.massSun, null);
  assert.equal(unknownStar.coreTempMK, null);
  assert.equal(unknownStar.dataKind, "illustrative");

  const sirius = P.getQuantumCoreData({ id: "Sirius", type: "star", vi: "Sirius", en: "Sirius" }, "en");
  assert.equal(sirius.hasSpecificModel, true);
  assert.equal(sirius.thresholdNote.includes("Neutron Star"), false);
  assert.ok(sirius.thresholdNote.includes("White Dwarf"));
  assert.equal(sirius.z2, 7);

  const rigel = P.getQuantumCoreData({ id: "Rigel", type: "star", vi: "Rigel", en: "Rigel" }, "en");
  const antares = P.getQuantumCoreData({ id: "Antares", type: "star", vi: "Antares", en: "Antares" }, "en");
  assert.notEqual(rigel.coreTempMK, 600);
  assert.equal(antares.massSun, 12.0);

  // Visible-band point-star flux dims at extreme blueshift via solid-angle aberration delta^-2 without ad-hoc uvFade
  const m99 = P.computeRelativisticMetrics(0.99, 1.0, 5800, true);
  const m9999 = P.computeRelativisticMetrics(0.9999, 1.0, 5800, true);
  assert.ok(Math.abs(m99.pointFluxRatio - m99.surfaceIntensityRatio / (m99.delta * m99.delta)) < 1e-12);
  assert.ok(m9999.pointFluxRatio < m99.pointFluxRatio, "Forward star visible flux dims as peak leaves optical band into EUV/X-ray");
});

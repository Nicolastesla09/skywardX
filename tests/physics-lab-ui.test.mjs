import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const LabUI = require("../app/physics/lab-ui.js");

test("SKY-008: knowledge level normalization and persistence fallback", () => {
  assert.deepEqual(LabUI.LEVELS, ["basic", "advanced", "deep"]);
  assert.equal(LabUI.normalizeLevel("unknown"), "basic");
  assert.equal(LabUI.normalizeLevel("advanced"), "advanced");
  assert.equal(LabUI.normalizeLevel("deep"), "deep");

  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  try {
    assert.equal(LabUI.getLevel(), "basic");
    assert.equal(LabUI.setLevel("deep"), "deep");
    assert.equal(LabUI.getLevel(), "deep");
    assert.equal(LabUI.setLevel("bogus"), "basic");
  } finally {
    delete globalThis.localStorage;
  }
});

test("SKY-008: phenomenon explainer distinguishes 3 knowledge levels across panes in VI and EN", () => {
  const ctxRel = {
    tab: "relativity",
    relBeta: 0.9,
    relVisibleOnly: true,
    rel1gRocket: false,
    flight: { beta: 0.9, gamma: 2.294, stationary: false },
  };
  const basicVi = LabUI.getExplanation(ctxRel, "basic", "vi");
  const advVi = LabUI.getExplanation(ctxRel, "advanced", "vi");
  const deepVi = LabUI.getExplanation(ctxRel, "deep", "vi");

  assert.notEqual(basicVi.summary, advVi.summary);
  assert.notEqual(advVi.summary, deepVi.summary);
  assert.match(basicVi.title, /0\.900c/);
  assert.match(advVi.summary, /V\(λ\)/);
  assert.match(deepVi.summary, /Lorentz/);

  const bhEn = LabUI.getExplanation(
    {
      tab: "bh",
      bhMassSolar: 1e-22,
      hawking: { massSolar: 1e-22, rsMeters: 2.95e-19, hawkingTempK: 1.2e15, exceedsGeometricOptics: true },
    },
    "deep",
    "en"
  );
  assert.match(bhEn.observation, /400 nm/);
  assert.match(bhEn.equationHint, /d²u\/dφ²/);
});

test("SKY-008: experiment stepper respects Pro gating and cycles cleanly", () => {
  const freeSteps = LabUI.getExperimentsForTier(false);
  assert.ok(freeSteps.every((e) => !e.proOnly));
  const firstFree = LabUI.getNextExperiment({ canPro: false, lang: "vi" });
  assert.equal(firstFree.id, "spec-cmb");
  assert.equal(firstFree.apply.specLogEv, -3.18);
  assert.equal(firstFree.index, 1);
  assert.equal(firstFree.total, freeSteps.length);
  const secondFree = LabUI.getNextExperiment({ canPro: false, currentId: firstFree.id, lang: "en" });
  assert.equal(secondFree.index, 2);

  const proSteps = LabUI.getExperimentsForTier(true);
  assert.ok(proSteps.length > freeSteps.length);
  const lastPro = LabUI.getNextExperiment({ canPro: true, currentId: proSteps[proSteps.length - 1].id, lang: "en" });
  assert.equal(lastPro.index, 1);
});

test("SKY-008: cultural vs science separation banners are pure VI/EN", () => {
  const viaVi = LabUI.getNatureBanner("eastern_via", "vi");
  const tuviEn = LabUI.getNatureBanner("eastern_tuvi", "en");
  assert.match(viaVi.badge, /Văn hóa/);
  assert.match(viaVi.body, /độc lập/i);
  assert.match(tuviEn.badge, /Cultural Heritage/);
  assert.match(tuviEn.body, /IAU-verified astrophysics/);
});

test("SKY-008: all tabs x knowledge levels x languages render clean copy without draft markers", () => {
  const tabs = ["spectrum", "relativity", "bh", "media"];
  const ctx = {
    spec: { band: { nameVi: "Quang học", nameEn: "Optical", survey: "Gaia" }, energyLabel: "2.2 eV", wavelengthLabel: "550 nm", freqLabel: "5.4e14 Hz" },
    relBeta: 0.9,
    relVisibleOnly: true,
    rel1gRocket: false,
    flight: { beta: 0.9, gamma: 2.294, stationary: false },
    hawking: { massSolar: 4.3e6, rsMeters: 1.27e10, hawkingTempK: 1.4e-14, peakWavelengthLabel: "2e11 m", exceedsGeometricOptics: false },
    audioState: { physicsMode: "crab" },
  };
  for (const tab of tabs) {
    for (const lvl of LabUI.LEVELS) {
      for (const lang of ["vi", "en"]) {
        const res = LabUI.getExplanation({ ...ctx, tab }, lvl, lang);
        for (const field of [res.badge, res.title, res.summary, res.observation, res.equationHint]) {
          assert.equal(typeof field, "string");
          assert.ok(field.trim().length > 0, `Empty field for ${tab}/${lvl}/${lang}`);
          assert.doesNotMatch(field, /Wait:|\?!|TODO|FIXME/);
        }
      }
    }
  }
});

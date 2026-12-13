import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const P = require("../assets/physics-core.js");
const katex = require("../assets/vendor/katex/katex.min.js");
const EqUI = require("../assets/equations-ui.js");

test("bundled offline KaTeX compiles all textbook and live equations in VI and EN with MathML output", () => {
  const sgrA = { id: "SgrA", type: "blackhole", vi: "Hố đen Sgr A*", en: "Sgr A*", bh: { massSun: 4.3e6 } };
  const sirius = { id: "Sirius", type: "star", vi: "Sao Thiên Lang", en: "Sirius" };

  for (const [obj, phys] of [
    [null, { bhMassSolar: 10, bhMassSource: "lab", relBeta: 0.85, relVisibleOnly: true, specLogEv: 0.35 }],
    [sgrA, { bhMassSolar: 4.3e6, bhMassSource: "object", relBeta: 0, relVisibleOnly: true, specLogEv: -3.18 }],
    [sirius, { bhMassSolar: 1e-18, bhMassSource: "lab", relBeta: 0.9999, relVisibleOnly: false, specLogEv: 9.5, cosmicEpochYears: 5e9 }],
  ]) {
    for (const lang of ["vi", "en"]) {
      const data = P.getEquationsData(obj, phys, lang);
      const cards = EqUI.buildCardsSpec(data, lang, P);
      assert.ok(cards.length >= 6);
      for (const card of cards) {
        assert.ok(card.title && card.formulaTex && card.symbols.length && card.liveTex && card.liveExplain && card.source && card.scope);
        const formulaHtml = katex.renderToString(card.formulaTex, {
          displayMode: true,
          throwOnError: true,
          strict: "ignore",
          trust: false,
          output: "htmlAndMathml",
        });
        const liveHtml = katex.renderToString(card.liveTex, {
          displayMode: true,
          throwOnError: true,
          strict: "ignore",
          trust: false,
          output: "htmlAndMathml",
        });
        assert.ok(formulaHtml.includes("<math"), `Missing MathML in ${card.id} (${lang})`);
        assert.ok(liveHtml.includes("<math"), `Missing live MathML in ${card.id} (${lang})`);
        assert.ok(!formulaHtml.includes("katex-error"), `KaTeX error in ${card.id} (${lang})`);
        assert.ok(!liveHtml.includes("katex-error"), `KaTeX live error in ${card.id} (${lang})`);
      }
    }
  }
});

test("live KaTeX cards reflect exact values for 0c, 0.85c (1h vs 1h 54m), 10 M☉, and Sgr A*", () => {
  const data85 = P.getEquationsData(null, { bhMassSolar: 10, bhMassSource: "lab", relBeta: 0.85 }, "vi");
  const cards85 = EqUI.buildCardsSpec(data85, "vi", P);
  const lorentz = cards85.find(c => c.id === "lorentz_time_dilation");
  assert.ok(lorentz.liveTex.includes("1.898"));
  assert.ok(lorentz.liveExplain.includes("1 giờ 54 phút"));

  const hawking10 = cards85.find(c => c.id === "hawking_radiation");
  assert.ok(hawking10.liveTex.includes("6.17 \\times 10^{-9}"));

  const data0 = P.getEquationsData(null, { bhMassSolar: 4.3e6, bhMassSource: "lab", relBeta: 0 }, "vi");
  const cards0 = EqUI.buildCardsSpec(data0, "vi", P);
  const lorentz0 = cards0.find(c => c.id === "lorentz_time_dilation");
  assert.ok(lorentz0.liveTex.includes("\\beta=0"));
  assert.ok(lorentz0.liveTex.includes("\\gamma=1"));
  assert.ok(lorentz0.liveExplain.includes("đứng yên"));
});

test("untrusted strings in object names cannot inject HTML or LaTeX macros", () => {
  const evilObj = {
    id: "EvilStar",
    type: "star",
    vi: '<img src=x onerror=alert(1)> \\href{javascript:alert(1)}{bad}',
    en: '<script>alert(1)</script> \\input{/etc/passwd}',
  };
  for (const lang of ["vi", "en"]) {
    const data = P.getEquationsData(evilObj, { relBeta: 0.5, bhMassSolar: 10, bhMassSource: "lab" }, lang);
    const cards = EqUI.buildCardsSpec(data, lang, P);
    for (const card of cards) {
      assert.equal(card.formulaTex.includes("alert"), false);
      assert.equal(card.liveTex.includes("alert"), false);
      assert.equal(card.liveTex.includes("\\input"), false);
      assert.equal(card.liveTex.includes("\\href"), false);
    }
  }
  const htmlReadout = EqUI.formatPhysicsReadoutHtml("bh_hawking", P.computeHawking(10), "vi", P);
  assert.ok(htmlReadout.includes("<sub>H</sub>"));
  assert.ok(htmlReadout.includes("<sup>-9</sup>"));
});

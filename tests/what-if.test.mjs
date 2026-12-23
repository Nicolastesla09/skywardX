import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const W = require("../app/physics/what-if.js");
require("../app/astronomy/star-life.js");
require("../assets/physics-core.js");
const BH = require("../app/astronomy/catalog-blackholes.js");

const SIRIUS = { id: "Sirius", type: "star", vi: "Sao Thiên Lang (Sirius)", en: "Sirius", mag: -1.46, bv: 0, dist: "8.6 ly" };
const PROXIMA = { id: "Proxima", type: "star", vi: "Sao Cận Tinh (Proxima Centauri)", en: "Proxima Centauri", bv: 1.82, dist: "4.24 ly" };
const profile = { Sirius: { distLy: 8.6, tempK: "9,940 K (A) • 25,200 K (B)", massRad: "2.06 M☉ • 1.71 R☉" }, Proxima: { distLy: 4.24, tempK: "2,992 K", massRad: "0.122 M☉ • 0.154 R☉" } };
const MARS = { id: "Mars", type: "planet", vi: "Sao Hỏa", en: "Mars" };
const SGRA = Object.assign({}, BH.find((b) => b.id === "SgrA"));
const LEO = { id: "Leo", type: "constellation", vi: "Chòm sao Sư Tử", en: "Leo", lines: [[[152.1, 12.0], [154.99, 19.84], [177.26, 14.57]]] };
const STARS = [
  { id: "Regulus", vi: "Sao Hiên Viên Thập Tứ", en: "Regulus", ra: 152.093, dec: 11.967, mag: 1.35, dist: "79 ly" },
  { id: "a", en: "Algieba", ra: 154.993, dec: 19.842, mag: 2.01, distLy: 130 },
  { id: "d", en: "Denebola", ra: 177.265, dec: 14.572, mag: 2.14, distLy: 36 },
];
const ids = (c) => c.map((x) => x.id);
const get = (cards, id) => cards.find((c) => c.id === id);
const ctx = (o) => Object.assign({ year: 2026, profile: profile[o.id], stars: STARS }, {});

test("hand-checked numbers", () => {
  assert.ok(Math.abs(W.math.scaleKg(60, "Mars") - 22.6) < 0.2);
  assert.ok(Math.abs(W.math.schwarzschildM(5.9722e24) * 1000 - 8.87) < 0.01);
  assert.ok(Math.abs(W.math.equilibriumK(5772, 1, 1, 0.3) - 254.6) < 1);
  const f = W.math.flight(4.24, 0.99);
  assert.ok(Math.abs(f.earthYears - 4.283) < 0.01 && Math.abs(f.shipYears - 0.604) < 0.01);
  assert.ok(Math.abs(W.math.gravity("Titan") - 1.354) < 0.01);
  assert.ok(Math.abs(W.math.dilation(2) - Math.SQRT2) < 1e-9);
});

test("each kind of object gets its own cards, never another object's", () => {
  const star = W.cardsFor(SIRIUS, ctx(SIRIUS), "vi");
  assert.deepEqual(ids(star), ["colour", "size", "swap", "light", "travel", "ship", "death"]);
  assert.ok(ids(W.cardsFor(MARS, {}, "vi")).includes("weight"));
  assert.deepEqual(ids(W.cardsFor(SGRA, { year: 2026 }, "vi")), ["shadow", "clock", "marble", "tide", "light"]);
  const leo = W.cardsFor(LEO, { stars: STARS }, "vi");
  assert.ok(leo.length >= 2);
  for (const c of leo) assert.ok(!/hố đen|Sgr/i.test(JSON.stringify(c)), c.id);
  for (const list of [star, leo]) for (const c of list) assert.ok(!/Sgr A/.test(JSON.stringify(c)));
});

test("sentences carry the computed numbers", () => {
  assert.match(get(W.cardsFor(MARS, {}, "vi"), "weight").takeaway, /Sao Hỏa.*23 kg/);
  assert.match(get(W.cardsFor(MARS, {}, "en"), "weight").takeaway, /Mars.*23 kg/);
  assert.match(get(W.cardsFor(SIRIUS, ctx(SIRIUS), "vi"), "light").takeaway, /2017|2018/);
  const sw = get(W.cardsFor(SIRIUS, ctx(SIRIUS), "vi"), "swap");
  assert.match(sw.control.at(Math.log10(0.005)).takeaway, /bên trong/);
  assert.match(sw.control.at(Math.log10(5.07)).takeaway, /dễ chịu/);
});

test("cards have a full explanation, a kind and no NaN; sliders work at both ends", () => {
  for (const o of [SIRIUS, PROXIMA, MARS, SGRA, LEO, { id: "Titan", type: "moon" }, { id: "M31", type: "galaxy", dist: "2.54 triệu năm ánh sáng" }]) {
    for (const lang of ["vi", "en"]) {
      const cards = W.cardsFor(o, ctx(o), lang);
      assert.ok(cards.length, o.id);
      for (const c of cards) {
        assert.ok(c.title && c.takeaway && c.viz && c.viz.type, o.id + c.id);
        assert.ok(["observed", "theoretical_model", "illustrative"].includes(c.kind));
        assert.ok(c.why.formula && c.why.values && c.why.source && c.why.scope, o.id + c.id);
        const states = [c];
        if (c.control) states.push(c.control.at(c.control.min), c.control.at(c.control.max));
        for (const s of states) assert.ok(!/NaN|undefined|Infinity|null|\[object/.test(s.takeaway + JSON.stringify(s.viz) + c.why.values), `${o.id} ${c.id} ${s.takeaway}`);
      }
    }
  }
});

test("missing data means no card", () => {
  assert.deepEqual(W.cardsFor({ id: "X", type: "star" }, {}, "vi"), []);
  assert.deepEqual(W.cardsFor({ id: "Y", type: "galaxy" }, {}, "vi"), []);
  assert.deepEqual(W.cardsFor({ id: "Z", type: "constellation", lines: [] }, { stars: [] }, "vi"), []);
  assert.deepEqual(W.cardsFor(null), []);
});

test("every named object in the catalogues renders without throwing", () => {
  const html = readFileSync("index.html", "utf8");
  const arr = (name) => {
    const i = html.indexOf(`const ${name} = [`), j = html.indexOf("\n      ];", i);
    assert.ok(i > 0 && j > i, name);
    return new Function(`return ${html.slice(html.indexOf("[", i), j)}\n];`)();
  };
  const SC = require("../assets/sky-catalog.js");
  const win = {};
  for (const f of ["assets/catalog/dso.js", "assets/catalog/stars-named.js"]) new Function("window", readFileSync(f, "utf8"))(win);
  const cx = { normalize: (s) => String(s).toLowerCase(), conById: new Map(), blocked: new Set(), taken: new Set(), names: new Set() };
  const stars = SC.buildStarEntries(win.SkyNamedStarData, {}, cx);
  const cons = require("../assets/constellations-88.js").map((c) => Object.assign({ type: "constellation" }, c));
  const all = [...arr("MASTER_STARS").map((s) => Object.assign({ type: "star" }, s)), ...arr("MASTER_DSOS"), ...arr("MASTER_CONSTELLATIONS").map((c) => Object.assign({ type: "constellation" }, c)),
    ...arr("MASTER_EXOPLANETS").map((e) => Object.assign({ type: "exoplanet" }, e)), ...BH, ...stars, ...SC.buildDsoEntries(win.SkyDsoData, {}, cx), ...cons];
  let n = 0;
  for (const o of all) for (const lang of ["vi", "en"]) {
    for (const c of W.cardsFor(o, { year: 2026, stars }, lang)) {
      n++;
      assert.ok(!/NaN|undefined|Infinity|\bnull\b/.test(c.takeaway + c.why.values), `${o.id} ${c.id}: ${c.takeaway} | ${c.why.values}`);
    }
  }
  assert.ok(n > 3000, String(n));
});

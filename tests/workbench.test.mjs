// SKY-017: hypothesis workbench — predict, run the model, compare, pin, export.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const W = require("../app/physics/workbench.js");
const P = require("../assets/physics-core.js");

test("each lab tab offers quantities that read the real model payload", () => {
  const spec = P.spectrumFromLogEv(0); // 1 eV
  const lam = W.quantity("spectrum", "lambda").get(spec);
  assert.ok(Math.abs(lam - 1.23984e-6) / 1.23984e-6 < 1e-3, `λ(1 eV) = ${lam}`);
  const nu = W.quantity("spectrum", "nu").get(spec);
  assert.ok(Math.abs(nu * lam - 299792458) < 1);
  assert.deepEqual(W.quantities("relativity").map(q => q.id), ["gamma", "ship", "earth"]);
  assert.deepEqual(W.quantities("bh").map(q => q.id), ["rs", "bc", "th"]);
  assert.deepEqual(W.quantities("media"), []);
  for (const q of [...W.quantities("spectrum"), ...W.quantities("relativity"), ...W.quantities("bh")]) {
    assert.ok(q.vi && q.en && typeof q.unit === "string", q.id);
  }
});

test("compare gives signed deviation and a verdict band", () => {
  assert.deepEqual(W.compare(102, 100), { model: 100, prediction: 102, deviationPct: 2, verdict: "match" });
  assert.equal(W.compare(150, 100).verdict, "close");
  assert.equal(W.compare(40, 100).verdict, "order");
  assert.equal(W.compare(5, 100).verdict, "off");
  assert.equal(W.compare(-95, 100).deviationPct, -195);
  assert.equal(W.compare(NaN, 100), null);
  assert.equal(W.compare(1, Infinity), null);
  assert.equal(W.compare(1, 0), null);
});

test("verdict text exists in both languages", () => {
  for (const v of ["match", "close", "order", "off"]) {
    assert.ok(W.verdictText(v, "vi").length > 3);
    assert.ok(W.verdictText(v, "en").length > 3);
  }
});

test("pinning keeps the three most recent runs", () => {
  let runs = [];
  for (let i = 1; i <= 5; i++) runs = W.pin(runs, { id: i });
  assert.deepEqual(runs.map(r => r.id), [3, 4, 5]);
});

test("CSV export escapes fields and carries the assumptions", () => {
  const csv = W.toCsv([{
    quantity: "Bước sóng λ", unit: "m", inputs: 'E = 1 eV, "test"', prediction: 1.2e-6, model: 1.2398e-6,
    deviationPct: -3.21, verdict: "match", assumptions: ["Photon trong chân không", "E = hc/λ"],
  }]);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines[0], "quantity,unit,inputs,prediction,model,deviation_pct,verdict,assumptions");
  assert.equal(lines[1], 'Bước sóng λ,m,"E = 1 eV, ""test""",1.2e-6,1.2398e-6,-3.21,match,Photon trong chân không; E = hc/λ');
});

test("format keeps 4 significant digits and switches to scientific", () => {
  assert.equal(W.fmt(1.25), "1.25");
  assert.equal(W.fmt(70.71067), "70.71");
  assert.equal(W.fmt(1.27e10), "1.27e10");
  assert.equal(W.fmt(1.43e-14), "1.43e-14");
});

test("index.html wires the workbench into the lab", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const id of ["pl-workbench", "pl-wb-qty", "pl-wb-pred", "pl-wb-run", "pl-wb-pin", "pl-wb-csv", "pl-wb-result", "pl-wb-runs"]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(html, /<script src="\.\/app\/physics\/workbench\.js"><\/script>/);
  assert.match(html, /aria-live="polite"/);
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /"\.\/app\/physics\/workbench\.js"/);
});

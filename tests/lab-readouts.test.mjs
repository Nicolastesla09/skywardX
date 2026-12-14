import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const P = require("../assets/physics-core.js");
const UI = require("../assets/equations-ui.js");

test("relativity readout rows at 0.85c", () => {
  const rows = UI.physicsReadoutRows("relativity", P.computeRelativisticFlight(4.24, 0.85, false), "vi", P);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map(r => r.label), ["β = v/c", "γ (Lorentz)", "Thời gian trên tàu Δτ", "Thời gian Trái Đất Δt"]);
  assert.match(rows[1].html, /1\.898/);
  const en = UI.physicsReadoutRows("relativity", P.computeRelativisticFlight(4.24, 0.85, false), "en", P);
  assert.equal(en[2].label, "Ship time Δτ");
});

test("relativity readout at rest is exact", () => {
  const rows = UI.physicsReadoutRows("relativity", P.computeRelativisticFlight(4.24, 0, false), "en", P);
  assert.equal(rows[0].html, "0");
  assert.equal(rows[1].html, "1");
  assert.match(rows[2].html, /Stationary/);
});

test("spectrum and black hole rows", () => {
  const sp = UI.physicsReadoutRows("spectrum", P.spectrumFromLogEv(0.35), "en", P);
  assert.deepEqual(sp.map(r => r.label), ["Photon energy E", "Wavelength λ", "Frequency ν"]);
  const hk = P.computeHawking(10);
  const geom = UI.physicsReadoutRows("bh_geom", hk, "vi", P);
  assert.deepEqual(geom.map(r => r.label), ["Khối lượng M", "Bán kính Schwarzschild R_s", "Vành photon r_ph = 1,5 R_s", "Bán kính bóng b_c ≈ 2,598 R_s"]);
  assert.match(geom[1].html, /2\.95/);
  const hw = UI.physicsReadoutRows("bh_hawking", hk, "en", P);
  assert.equal(hw.length, 2);
  assert.match(hw[0].html, /6\.17/);
});

test("renderReadoutDl escapes labels and wraps rows", () => {
  const html = UI.renderReadoutDl([{ label: "a<b", html: "1" }]);
  assert.equal(html, '<div class="pl-ro-row"><dt>a&lt;b</dt><dd>1</dd></div>');
});

/* SKY-229 D: the Self-healing station: the solver's checks, the baked runs, the healing and leak numbers, the story. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const H = require("../assets/lab/ship/heal.js");
const C = require("../assets/lab/ship/core.js");
const STORY = require("../assets/lab/ship/story/heal.js");
const DATA = new URL("../assets/lab/ship/data/", import.meta.url);
const meta = JSON.parse(fs.readFileSync(new URL("heal.json", DATA)));
const near = (a, b, share) => assert.ok(Math.abs(a / b - 1) <= share, a + " is not within " + share + " of " + b);

test("SKY-229 D: the peridynamics solver against hand calculation", () => {
  const c = meta.check;
  near(c.energy_uniaxial_ratio, 1, 0.01);                      // strain energy against plane stress
  near(c.energy_iso_ratio, 1, 0.01);
  assert.ok(c.wave_ms > 0.97 * c.wave_bar_ms && c.wave_ms < 1.03 * c.wave_plate_ms, "wave " + c.wave_ms);
  assert.ok(c.crack_ms > 500 && c.crack_ms < c.rayleigh_ms, "a crack cannot outrun the surface wave: " + c.crack_ms);
  near(c.sent_fail_MPa, c.sent_handbook_MPa, 0.25);            // notched strip against K = Y s sqrt(pi a)
  near(c.G0, Math.pow(C.material("max").K * 1e6, 2) / C.material("max").E, 0.01);
});

test("SKY-229 D: all 27 strikes are there, their files open and have the size their heads promise", () => {
  const n = meta.nx * meta.ny, G = meta.gx * meta.gy;
  for (const w of [0, 1, 2]) for (const d of [5, 8, 12]) for (const v of [80, 150, 300]) {
    const key = `${w}_${d}_${v}`, r = meta.runs[key];
    assert.ok(r, key);
    const b = zlib.gunzipSync(fs.readFileSync(new URL(`heal_${key}.bin`, DATA)));
    const F = b.readInt32LE(0), P = b.readInt32LE(4), nd = b.readInt32LE(8);
    assert.equal(b.length, 16 + F * 12 + P * 8 + n * 5 + F * P * 6 + F * G * 4 + nd * 4, key);
    assert.equal(P, r.pieces); assert.equal(nd, r.loose);
    for (let i = 0, at = 16 + F * 12 + P * 8; i < n; i++) { const p = b.readUInt16LE(at + i * 2); assert.ok(p < P || p === 65535, key + " piece " + p); }
    assert.ok(r.energy_taken > 0 && r.energy_taken < r.energy_in, key + " the pellet cannot gain energy");
    assert.ok(r.frac_J < r.energy_taken * 1.05, key + " cracks cannot take more than the pellet gave");
  }
});

test("SKY-229 D: what the story and the panel say is what the runs show", () => {
  const at = (w, d, v) => meta.runs[`${w}_${d}_${v}`];
  for (const d of [5, 8, 12]) for (const v of [80, 150, 300]) {
    // a tap that barely cracks the plate has nothing for a seam to stop
    if (at(0, d, v).crack_mm > 100) assert.ok(at(2, d, v).crack_mm < at(0, d, v).crack_mm, `soft seams crack less than one plate, ${d} mm ${v} m/s`);
  }
  assert.ok(at(1, 8, 150).crack_mm < at(0, 8, 150).crack_mm);
  assert.ok(at(2, 8, 150).crack_mm < at(1, 8, 150).crack_mm);
  // the price the story names: unstruck block walls bend more weakly than one plate
  assert.ok(meta.intact[1].bend < meta.intact[0].bend && meta.intact[2].bend < meta.intact[0].bend);
});

test("SKY-229 D: healing time against heat: the three points it was fitted to, and the limits", () => {
  near(H.fullTime(1273), 3600, 0.01); near(H.fullTime(1173), 4 * 3600, 0.12); near(H.fullTime(1073), 16 * 3600, 0.1);
  near(H.closedWidth(1273, 900), H.W_MAX / 2, 0.01);           // parabolic: a quarter of the time, half the width
  assert.equal(H.closedWidth(700, 1e9), 0);
  assert.equal(H.closedWidth(1500, 1e9), H.W_MAX);
  assert.ok(H.openCode(20) > H.openCode(5) && H.openCode(0.5) === 0);
});

test("SKY-229 D: air loss", () => {
  const t = H.leakTau(10, false, C);
  near(t, C.leakTime(H.AIR_V, Math.PI * 25e-6, 293), 1e-6);
  assert.ok(H.leakTau(20, false, C) < t / 3.9);
  assert.equal(H.leakTau(0, false, C), Infinity);
  assert.ok(H.leakTau(0, true, C) < 24 * 3600 && H.leakTau(0, true, C) > 600, "dry joints are a real but slow leak");
  near(H.lowTime(100), 100 * Math.log(101325 / 70000), 1e-9);
});

test("SKY-229 D: ten kilometres a second: Christiansen's Whipple shield, its two forms and the energy", () => {
  const s = H.shield;
  near(s.holds, H.WHIP.d, 0.001);                      // the sizing form and the ballistic-limit form agree
  near(s.tb, 2, 1e-9);
  near(s.tw, 7.48, 0.005);                             // worked by hand: 0.16 x .894 x 1.392 x .898 x 10 x 1.323 / 3.162 cm
  assert.ok(H.critical(s.tw, 10, 20) > s.holds, "a wider gap stops a bigger pellet");
  assert.ok(H.critical(s.tw, 14, 10) < s.holds, "faster is harder above 7 km/s");
  assert.ok(5 < s.holds && 12 > s.holds);
  near(H.impactJ(8, 10000) / H.impactJ(8, 150), 4444, 0.001);
  near(H.impactJ(8, 10000), 36191, 0.001);
  assert.ok(s.kgm2 < 30);
});

test("SKY-229 D: the story: two languages line for line, for the ear", () => {
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉ₛ^~≈≥≤×%°☉·–—=√ρΩℓγ]|(?<!\p{L})(K|AU|km|m\/s)(?!\p{L})/u;
  assert.ok(STORY.length >= 5 && STORY.length <= 7);
  assert.equal(new Set(STORY.map((c) => c.id)).size, STORY.length);
  for (const c of STORY) {
    for (const k of ["title", "src"]) for (const l of ["vi", "en"]) assert.ok(c[k][l].length > 3, c.id);
    assert.equal(c.vi.length, c.en.length, c.id);
    assert.ok(c.vi.length >= 5 && c.vi.length <= 9, c.id);
    assert.ok(c.cam && c.set, c.id);
    for (const l of ["vi", "en"]) for (const s of c[l]) { assert.ok(!bad.test(s), s); assert.ok(s.length <= 270, s); }
  }
  assert.ok(STORY.flatMap((c) => c.en).filter((s) => /cold/i.test(s) && /weld/i.test(s)).length <= 1, "cold welding: one sentence, it belongs to Future");
});

test("SKY-229 D: weight: all healing data within 3 MB, only allowed kinds of file", () => {
  let all = 0;
  for (const f of fs.readdirSync(DATA)) if (f.startsWith("heal")) {
    assert.match(f, /\.(webp|bin|json)$/);
    all += fs.statSync(new URL(f, DATA)).size;
  }
  assert.ok(all < 3 * 1024 * 1024, (all / 1048576).toFixed(2) + " MB");
});

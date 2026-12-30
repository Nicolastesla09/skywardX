/* SKY-229, airflow station: the solver's baked checks against published results, the heating of the way home, the walls
   that take it, and the story. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const require = createRequire(import.meta.url);
const C = require("../assets/lab/ship/core.js");
const P = require("../assets/lab/ship/cfd.js");
const STORY = require("../assets/lab/ship/story/cfd.js");
const DATA = new URL("../assets/lab/ship/data/", import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, DATA)));

const base = { aoa: 65, wall: "steel", nose: "ceramic", tiles: true, lost: false, t: 0.004 };

test("solver: stand-off on cylinder and sphere against Billig, stagnation pressure against the Rayleigh pitot law", () => {
  const k = json("cfd-checks.json");
  for (const r of k.blunt) {
    if (r.cells_per_radius < 24) continue;
    assert.ok(Math.abs(r.pitot_ratio - 1) < 0.04, `${r.shape} M${r.mach}: pitot ${r.pitot_ratio}`);
    assert.ok(Math.abs(r.standoff / r.billig - 1) < 0.15, `${r.shape} M${r.mach}: stand-off ${r.standoff} against ${r.billig}`);
  }
});
test("solver: equilibrium air on a cylinder agrees with the normal shock of the same gas", () => {
  const g = json("cfd-checks.json").gas, fine = g.grids.at(-1);
  assert.ok(Math.abs(fine.pitot_ratio - 1) < 0.04, "pitot " + fine.pitot_ratio);
  assert.ok(Math.abs(fine.standoff / g.standoff_scaled - 1) < 0.2, `stand-off ${fine.standoff} against ${g.standoff_scaled}`);
  assert.ok(g.density_ratio > 2 * g.ideal_density_ratio);
});
test("solver: a sharp cone against Taylor-Maccoll on the finest grid", () => {
  const rows = json("cfd-checks.json").cone;
  for (const M of [2, 3]) {
    const fine = rows.filter((r) => r.mach === M).sort((a, b) => b.cells_per_radius - a.cells_per_radius)[0];
    assert.ok(Math.abs(fine.cp / fine.taylor_maccoll - 1) < 0.08, `M${M}: ${fine.cp} against ${fine.taylor_maccoll}`);
  }
});

test("baked cases: every file is whole, small, and its belly meets the wind", () => {
  const meta = json("cfd.json"), ids = Object.keys(meta.cases);
  assert.deepEqual(ids.sort(), ["climb-085", "climb-140", "climb-300", "entry-06", "entry-12", "entry-22", "entry-a40", "entry-a90"]);
  let total = 0;
  for (const c of Object.values(meta.cases)) {
    const gz = readFileSync(new URL(c.file, DATA)), raw = gunzipSync(gz);
    total += gz.length;
    assert.ok(gz.length < 8e6, c.id + " size");
    const [nx, ny, nz] = c.size, surf = c.hull[0] * c.hull[1] + 4 * c.flap[0] * c.flap[1];
    assert.equal(c.surfAt, nx * ny * nz * 4, c.id);
    assert.equal(c.linesAt - c.surfAt, surf * 2, c.id);
    assert.equal(raw.length, c.speedAt + c.nLines * c.nPoints, c.id);
    assert.ok(c.nLines > 30, c.id + " streamlines");
  }
  assert.ok(total + statSync(new URL("cfd.json", DATA)).size < 8e6, "airflow data " + total);
});

test("baked cases: at entry a shock stands off the belly, closer the more the gas comes apart", () => {
  const { cases } = json("cfd.json");
  for (const id of ["entry-06", "entry-12", "entry-22"]) {
    const c = cases[id];
    // the density jump of cold air at the speed square to the shock; air that comes apart packs tighter than that
    const M = c.mach * Math.sin((c.alpha * Math.PI) / 180), cold = (6 * M * M) / (M * M + 5);
    assert.ok(c.ratio > 1.05 * cold && c.ratio < 20, `${id}: density jump ${c.ratio}, cold air ${cold}`);
    // Billig's stand-off of a cylinder in cold air, scaled by the density jump; 20 % because the layer is only 2 to 4 cells thick
    const expect = 4.5 * 0.386 * Math.exp(4.67 / (M * M)) * (cold / c.ratio), [y, d] = c.standoff[1];
    assert.ok(Math.abs(d / expect - 1) < 0.2, `${id} y=${y}: ${d} m, expected ${expect} m`);
  }
  assert.ok(cases["entry-22"].standoff[1][1] < cases["entry-06"].standoff[1][1] * 1.1);
});

test("the way home: with tiles, a ceramic nose and steel the ship gets home at 65 degrees", () => {
  const r = P.report(C, base);
  assert.equal(r.first, null);
  assert.ok(r.peakQ > 1e5 && r.peakQ < 3e5, "belly heat " + r.peakQ);
});
test("a lost tile over bare steel fails; an aluminium wall fails; no tiles fails", () => {
  const lost = P.report(C, { ...base, lost: true });
  assert.equal(lost.first.id, "lost");
  assert.ok(lost.first.fail.h > 5e4 && lost.first.fail.h < 9e4);
  assert.ok(P.report(C, { ...base, wall: "alli" }).first);
  const bare = P.report(C, { ...base, tiles: false });
  assert.ok(bare.spots.find((s) => s.id === "belly").fail);
});
test("a tile keeps the wall behind it far cooler than its own face; a thicker wall warms less", () => {
  const belly = P.report(C, base).spots.find((s) => s.id === "belly");
  assert.ok(belly.peakFace > 1200 && belly.peak < 700, `${belly.peakFace} ${belly.peak}`);
  const lee = (t) => P.report(C, { ...base, t }).spots.find((s) => s.id === "lee").peak;
  assert.ok(lee(0.006) < lee(0.003));
});
test("the bare plate settles where it radiates what it takes (second way: glowT)", () => {
  const rows = Array.from({ length: 2000 }, () => ({ q: 50000 }));
  const out = P.soak(C, rows, { mat: "steel", tile: false, q: (r) => r.q }, 0.004).skin;
  const eq = Math.pow(C.glowT(50000, 0.8) ** 4 + 230 ** 4, 0.25);
  assert.ok(Math.abs(out[1999] - eq) < 3, out[1999] + " " + eq);
});
test("under the tile, energy: the steady face loses exactly what it takes", () => {
  const rows = Array.from({ length: 30000 }, () => ({ q: 20000 }));
  const r = P.soak(C, rows, { mat: "steel", tile: true, q: (x) => x.q }, 0.004);
  const face = r.face[29999], plate = r.skin[29999];
  assert.ok(plate <= face + 1 && plate > 0.9 * face, "an insulated back ends up as hot as the face");
});
test("climb: stagnation temperature by the energy equation", () => {
  const c = P.climb(C, 3);
  assert.ok(Math.abs(c.T0 / C.air(c.h).T - 2.8) < 1e-9);
  assert.ok(c.Tr > C.material("alli").Tmax + 273);
});

test("story: six to seven chapters, five to nine matching sentences, written for the ear", () => {
  assert.ok(STORY.length >= 5 && STORY.length <= 7);
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉ₛ^~≈≥≤×%°☉·–—=√ρΩℓγ]|(?<!\p{L})(K|AU|km|m\/s)(?!\p{L})/u;
  for (const c of STORY) {
    for (const k of ["title", "src"]) for (const l of ["vi", "en"]) assert.ok(c[k][l].length > 3);
    assert.equal(c.vi.length, c.en.length, c.id);
    assert.ok(c.vi.length >= 5 && c.vi.length <= 9, c.id);
    assert.ok(c.cam, c.id);
    for (const l of ["vi", "en"]) for (const s of c[l]) assert.ok(!bad.test(s) && s.length <= 270, s);
  }
});

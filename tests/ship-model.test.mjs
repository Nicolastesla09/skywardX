/* SKY-229 package C: the baked ship and hall agree with core.js, the small physics of the materials station behaves,
   and the two stories are written for the ear. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const C = require("../assets/lab/ship/core.js");
const A = require("../assets/lab/ship/anatomy.js");
const M = require("../assets/lab/ship/material.js");
const DATA = new URL("../assets/lab/ship/data/", import.meta.url);

function read(file) {
  const b = gunzipSync(readFileSync(new URL(file, DATA))), len = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + len));
  let bytes = 0;
  for (const m of head.meshes) {
    const idx = m.n < 65536 ? 2 : 4, size = m.n * 16 + (m.uv ? m.n * 8 : 0) + m.ni * idx;
    assert.ok(m.off + size <= b.length - 4 - len, file + " " + m.name + " fits");
    const at = 4 + len + m.off, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) { const v = b.readInt16LE(at + i * 8 + k * 2) * m.sc[k] + m.mid[k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
    for (let i = 0; i < m.ni; i += 97) { const q = at + m.n * 16 + (m.uv ? m.n * 8 : 0) + i * idx; assert.ok((idx === 2 ? b.readUInt16LE(q) : b.readUInt32LE(q)) < m.n); }
    m.lo = lo; m.hi = hi; bytes += size;
  }
  head.tris = head.meshes.reduce((s, m) => s + m.ni / 3, 0);
  return head;
}

test("the baked ship has the size of ShipCore.GEO and stays within the triangle budget", () => {
  const G = C.GEO;
  for (const [file, budget] of [["model.bin", 450000], ["model_lo.bin", 290000]]) {
    const h = read(file), by = Object.fromEntries(h.meshes.map((m) => [m.name, m]));
    assert.ok(h.tris < budget, file + " " + h.tris);
    assert.ok(Math.abs(by.wall_nose.hi[1] - G.L) < 0.1, "nose tip at 50 m");
    assert.ok(Math.abs(by.wall_loxwall.hi[0] - G.R) < 0.05, "9 m across");
    assert.ok(by.flap_aftR.hi[0] > G.R + G.aftFlap.reach - 0.2 && by.flap_aftL.lo[0] < -(G.R + G.aftFlap.reach - 0.2), "flaps along x");
    assert.ok(by.tps.hi[2] > G.R && by.tps.lo[2] > -1.2, "tiles on the belly, +z");
    assert.ok(by.engines_sea.lo[1] > -0.2 && by.engines_sea.hi[1] < G.lox[0], "engines in the skirt");
    assert.ok(by.engines_vac.hi[0] < G.R, "vacuum bells inside the skirt");
    assert.ok(Math.abs(by.dome_aft.lo[1] - (G.lox[0] - G.domeH)) < 0.2, "aft dome bulges down");
  }
});

test("data weight: each file under 8 MB, the whole package under 14 MB", () => {
  let all = 0;
  for (const f of ["model.bin", "model_lo.bin", "hall.bin", "material.bin", "hall_pano.webp", "hall_floor.webp"]) { const n = statSync(new URL(f, DATA)).size; assert.ok(n < 8e6, f); all += n; }
  assert.ok(all < 14e6, "sum " + all);
  read("hall.bin"); const s = read("material.bin").meshes.map((m) => m.name);
  for (const id of ["steel", "alli", "titanium", "carbon", "inconel", "copper", "ceramic", "cmc", "max", "akasha"]) assert.ok(s.includes(id), id);
});

test("areas and tank loads from the core geometry", () => {
  const a = A.areas(C), G = C.GEO;
  assert.ok(a.dome > Math.PI * G.R * G.R && a.dome < 2 * Math.PI * G.R * G.R, "a flattened dome lies between a disc and a half sphere");
  assert.ok(a.total > 1300 && a.total < 1900, String(a.total));
  const l = A.load(C, 1, 1, 6e5);
  assert.ok(Math.abs(l.pLox - (6e5 + G.rho.lox * C.G0 * l.hLox)) < 1);
  assert.ok(l.pLox > l.pCh4 && l.lox > l.ch4);
  assert.equal(A.load(C, 0, 3, 6e5).pLox, 6e5);
});

test("every mesh part of the ship has words", () => {
  for (const m of read("model.bin").meshes) assert.ok(A.PARTS[m.part], m.part);
});

test("strength against temperature: cold is not weaker for metals, hot falls, melted is gone", () => {
  for (const m of C.MATERIALS) {
    assert.ok(M.DATA[m.id], m.id);
    assert.ok(Math.abs(M.props(m, 293).u - m.u) < 1e-3 * m.u);
    assert.ok(M.props(m, 77).u >= M.props(m, 293).u * 0.9, m.id);
    assert.ok(M.props(m, 1500).u <= M.props(m, 293).u * 1.01, m.id);
    assert.equal(M.props(m, M.DATA[m.id].melt + 1).u, 0);
  }
  const hot = (id) => M.props(C.material(id), 873).u / C.material(id).u;
  assert.ok(hot("steel") > hot("alli") && hot("steel") > hot("carbon"));
});

test("the pull curve: starts at zero, climbs at the modulus to yield, peaks at the ultimate, breaks", () => {
  for (const m of C.MATERIALS) for (const T of [77, 293, 1073]) {
    const c = M.curve(m, T);
    if (!c.u) continue;
    for (let i = 1; i < c.pts.length; i++) assert.ok(c.pts[i][0] >= c.pts[i - 1][0] - 1e-9, m.id + " strain only grows");
    assert.ok(Math.abs(Math.max(...c.pts.map((p) => p[1])) - c.u) < 1e-3 * c.u, m.id + " " + T);
    assert.ok(Math.abs(M.stressAt(c, c.ey / 2) - c.E * c.ey / 2) < 0.02 * c.y + 1, m.id + " elastic slope");
  }
  assert.ok(M.curve(C.material("ceramic"), 293).el < 0.002, "brittle");
  assert.ok(M.curve(C.material("steel"), 293).el > 0.2, "ductile");
});

test("torch and nitrogen: steel glows red, aluminium passes its melting point, cooling speeds up when the film breaks", () => {
  const run = (id, on, sec, T = 293) => { for (let t = 0; t < sec; t += 0.5) T = M.heatStep(C.material(id), T, 0.5, on); return T; };
  const steel = run("steel", true, 90);
  assert.ok(steel > 900 && steel < 1673, String(steel));
  assert.ok(run("alli", true, 90) > M.DATA.alli.melt);
  assert.ok(run("steel", true, 10) < run("steel", true, 30));
  let T = 293; const trace = [];
  for (let i = 0; i < 1200; i++) { T = M.dipStep(C.material("steel"), T, 0.1); trace.push(T); assert.ok(T >= 77); }
  assert.ok(Math.abs(T - 77) < 1, "ends at the temperature of the bath");
  const k = trace.findIndex((v) => v < 122), slow = (293 - trace[0]) / 0.1, fast = (trace[k] - trace[k + 5]) / 0.5 / ((trace[k] - 77) / (293 - 77));
  assert.ok(fast > slow * 3, `boiling on the metal is far faster: ${fast} against ${slow}`);
});

test("tank walls at equal safety", () => {
  const o = { p: 1.0e6, ullage: 6e5, F: 150e3 * 3 * C.G0, stringers: true };
  const s = M.wall(C, C.material("steel"), o), t = M.wall(C, C.material("titanium"), o), c = M.wall(C, C.material("carbon"), o);
  assert.ok(s.t >= 0.003 && s.t < 0.02, String(s.t));
  assert.ok(c.mass < s.mass, "carbon is lighter than steel");
  assert.ok(t.mass < s.mass);
  assert.equal(M.wall(C, C.material("ceramic"), o), null);
  assert.ok(M.wall(C, C.material("steel"), Object.assign({}, o, { p: 2e6 })).t > s.t);
});

test("the two stories: five to seven chapters, five to nine matching sentences, written for the ear", () => {
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉ₛ^~≈≥≤×%°☉·–—=√ρΩℓγ]|(?<!\p{L})(K|AU|km|m\/s|MPa|mm)(?!\p{L})/u;
  for (const id of ["anatomy", "material"]) {
    const s = require("../assets/lab/ship/story/" + id + ".js");
    assert.ok(s.length >= 5 && s.length <= 7, id);
    assert.equal(new Set(s.map((c) => c.id)).size, s.length);
    for (const c of s) {
      assert.equal(c.vi.length, c.en.length, id + "/" + c.id);
      assert.ok(c.vi.length >= 5 && c.vi.length <= 9, id + "/" + c.id);
      assert.ok(c.cam && c.title.vi && c.title.en && c.src.vi && c.src.en);
      for (const l of ["vi", "en"]) for (const line of c[l]) { assert.ok(!bad.test(line), line); assert.ok(line.length <= 270, line); }
    }
  }
});

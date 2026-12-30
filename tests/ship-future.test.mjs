// SKY-229 package F: the physics of the station "Future", its baked files and its story.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const require = createRequire(import.meta.url);
const P = require("../assets/lab/ship/future.js");
const C = require("../assets/lab/ship/core.js");
const story = require("../assets/lab/ship/story/future.js");
const data = new URL("../assets/lab/ship/data/", import.meta.url);
const near = (a, b, rel) => assert.ok(Math.abs(a / b - 1) <= rel, `${a} not within ${rel} of ${b}`);
const m = P.material;

test("titanium gold from its crystal: density and share of gold", () => {
  const t = P.ti3au();
  near(t.rho, 8540, 0.01);
  near(t.gold, 0.578, 0.005);
  near(t.rho / 4506, 1.9, 0.01);
  assert.equal(P.CELL_AU.length * 3, P.CELL_TI.length);
  let d = 9;
  for (const a of P.CELL_AU) for (const b of P.CELL_TI) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) d = Math.min(d, Math.hypot(a[0] - b[0] + i, a[1] - b[1] + j, a[2] - b[2] + k));
  near(d * P.A15 * 1e10, 2.845, 0.01);      // the Ti-Au distance of the paper
});

test("the three ceilings: bonds, tested piece, flaw", () => {
  near(P.flawStrength(4.4, 1e-3), 78.5e6, 0.01);
  assert.ok(P.strength(m("graphene"), 1e-3) < m("alu").s, "a millimetre scratch leaves graphene below kitchen aluminium");
  assert.equal(P.strength(m("steel"), 1e-3), m("steel").s);
  for (const x of P.MATERIALS) {
    assert.ok(x.s <= x.bond * 1.001, x.id);
    const at = P.transition(x);
    near(P.flawStrength(x.K, at), x.s, 1e-6);
  }
  near(P.tolerated(200, 450e6) / 2, (200 / 450) ** 2 / Math.PI, 1e-9);
});

test("tank mass at equal safety: the tough metals beat graphene", () => {
  const mass = (id, a) => P.tank(C, m(id), a).mass;
  assert.ok(mass("steel", 1e-3) < mass("graphene", 1e-3));
  assert.ok(mass("crconi", 1e-3) < mass("steel", 1e-3));
  assert.ok(mass("graphene", 1e-8) < mass("steel", 1e-8), "without flaws graphene would win");
  const s = P.tank(C, m("steel"), 1e-3);
  assert.equal(s.by, "pressure");
  near(s.t, P.floorP() * 4.5 / (900e6 / 1.4), 1e-9);
  near(s.mass, P.AREA(C) * s.t * 7900, 1e-9);
});

test("choosing by the job", () => {
  const first = (task, ready) => P.rank(task, 1e-3, ready).find((r) => !r.no).id;
  assert.equal(first("tank", 2), "steel");
  assert.equal(first("tank", 1), "crconi");
  assert.equal(first("seam", 1), "crconi");
  assert.equal(first("hinge", 1), "ti3au");
  assert.equal(first("shield", 0), "poly");
  assert.equal(first("skin", 1), "max");
  near(P.zOverA([[13, 26.98, 1]]) / (13 / 26.98 * Math.pow(26.98, -1 / 3)), 1, 1e-9);
});

test("graphene gyroid scaling against the paper's sample", () => {
  const g = P.gyroid(366 / 2300);
  // the fitted laws against the paper's own 366 kg/m3 sample (2.8 GPa stiffness, 2.7 GPa strength): the difference
  // is written down in CREDITS.md
  near(g.tensile, 2.7e9, 0.25);
  assert.ok(g.E > 2.8e9 && g.E < 2.8e9 * 2.5, String(g.E));
});

test("layers stretch together and fight over heat", () => {
  const lay = [{ id: "a", E: 200e9, s: 1e9, t: 1e-3, alpha: 17e-6 }, { id: "b", E: 100e9, s: 2e9, t: 2e-3, alpha: 0 }];
  const sh = P.share(lay, 1e6);
  near(sh.parts[0].stress * lay[0].t + sh.parts[1].stress * lay[1].t, 1e6, 1e-9);
  near(sh.parts[0].stress / sh.parts[1].stress, 2, 1e-9);
  const h = P.heatStress(lay, -200);
  assert.ok(h[0] > 0 && h[1] < 0);
  assert.ok(Math.abs(h[0] * lay[0].t + h[1] * lay[1].t) < 1e-3);
  const now = P.hull(C, "now", 1e-3);
  assert.ok(now.mass < now.steel);
  assert.ok(now.chilled > now.yield, "cooling plus pressure takes the liner past yield");
  assert.ok(now.holds > now.squeeze);
});

test("the baked files", () => {
  const read = (f) => {
    const b = gunzipSync(readFileSync(new URL(f, data)));
    const n = b.readUInt32LE(0);
    return { head: JSON.parse(b.subarray(4, 4 + n).toString()), body: b.subarray(4 + n) };
  };
  const g = read("future_gyroid.bin").head;
  assert.ok(g.stats.three > 0.93, "nearly every atom has three bonds");
  near(g.stats.bond_mean, 0.142, 0.05);
  near(g.stats.atoms_per_nm2, 38.2, 0.04);
  near(g.stats.area_nm2 / 36, 3.09, 0.06);
  const c = read("future_crack.bin").head;
  // Griffith: three crack sizes must give nearly one toughness
  const K = c.griffith.map(([a, s, w]) => s * 1e9 * Math.sqrt(Math.PI * a * 1e-9) / Math.sqrt(Math.cos(Math.PI * a / w)) / 1e6);
  assert.ok(Math.max(...K) / Math.min(...K) < 1.35, K.join(" "));
  assert.ok(Math.min(...K) > 1.5 && Math.max(...K) < 4.5);
  let total = 0;
  for (const f of ["future_crack.bin", "future_gyroid.bin"]) total += statSync(new URL(f, data)).size;
  assert.ok(total < 2e6, String(total));
});

test("the story: shape and words fit for the ear", () => {
  const ban = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉ₛ^~≈≥≤×%°☉·–—=√ρΩℓγ]|(?<!\p{L})(K|AU|km|m\/s)(?!\p{L})/u;
  assert.ok(story.length >= 5 && story.length <= 7);
  for (const ch of story) {
    assert.ok(ch.cam && ch.title.vi.length > 3 && ch.title.en.length > 3 && ch.src.vi.length > 3 && ch.src.en.length > 3, ch.id);
    assert.ok(ch.vi.length >= 5 && ch.vi.length <= 9 && ch.vi.length === ch.en.length, ch.id);
    for (const s of [...ch.vi, ...ch.en]) {
      assert.ok(s.length <= 270, s);
      assert.doesNotMatch(s, ban);
      assert.doesNotMatch(s, /\d/);
    }
    if (ch.task) assert.ok(P.TASKS[ch.task]);
  }
});

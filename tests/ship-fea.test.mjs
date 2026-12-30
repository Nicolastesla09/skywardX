/* SKY-229 package A: the finite-element station. The baked CalculiX solutions against hand formulas, equilibrium,
   the superposition done in the page, the failure search, and the story. Run: node --test tests/ship-fea.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../assets/lab/ship/fea.js"), C = require("../assets/lab/ship/core.js"), story = require("../assets/lab/ship/story/fea.js");

const DATA = new URL("../assets/lab/ship/data/", import.meta.url);
const head = JSON.parse(fs.readFileSync(new URL("fea.json", DATA)));
const read = (n) => P.unpack(head, n, zlib.gunzipSync(fs.readFileSync(new URL("fea_" + n + ".bin", DATA))));
const D = { s1: read("s1"), s0: read("s0") };
const steel = C.material("steel");
const opts = (moment, o) => Object.assign({ p: 6e5, g: P.MOMENTS[moment].g, mat: steel, t: 0.004, Tw: 180 }, o);

/* the node of a patch nearest a height and an angle */
function node(d, name, y, th) {
  let best = -1, far = Infinity;
  for (let k = 0; k < d.n; k++) {
    if (d.patches[d.nodes.patch[k]].name !== name) continue;
    const e = Math.abs(d.nodes.y[k] - y) + Math.abs(d.nodes.th[k] - th) * 4.5;
    if (e < far) { far = e; best = k; }
  }
  return best;
}
const only = (d, c, t = 0.004, mat = steel) => P.combine(d, { factor: { [c]: 1 }, grow: { [c]: true } }, t, mat, "all");
const mid = (a, k, m) => (a[k * 9 + 3 + m] + a[k * 9 + 6 + m]) / 2;
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol * Math.abs(want), `${what}: ${got} against ${want}`);

test("the baked files stay inside the station's share of the weight", () => {
  const size = ["fea.json", "fea_s0.bin", "fea_s1.bin"].map((f) => fs.statSync(new URL(f, DATA)).size);
  assert.ok(size.reduce((a, b) => a + b) < 6e6, size.join(" "));
});

test("plain barrel under 1 bar: hoop p r / t and along p r / 2 t, at the three walls", () => {
  for (const d of [D.s1, D.s0]) for (const [t, y] of [[0.003, 10.5], [0.004, 10.5], [0.005, 10.5], [0.004, 19.5]]) {
    const s = only(d, y < 14.64 ? "pLOX" : "pCH4", t), k = node(d, "skin", y, Math.PI / 2);
    near(mid(s, k, 1), C.hoop(1e5, t), 0.01, "hoop " + t);
    near(mid(s, k, 0), C.axialP(1e5, t), 0.01, "along " + t);
  }
});

test("ellipsoidal dome away from its rim: the membrane solution", () => {
  const s = only(D.s1, "pLOX"), R = 4.5, h = 2.7;
  for (const r of [3.78, 2.93, 1.97, 1.05]) {
    const phi = Math.asin(r / R), y = 14.64 + h * Math.cos(phi), k = node(D.s1, "com", y, Math.PI / 2);
    const rr = D.s1.nodes.r[k], f = Math.asin(rr / R), q = Math.hypot(R * Math.cos(f), h * Math.sin(f));
    const r1 = q ** 3 / (R * h), r2 = (R * q) / h, along = (1e5 * r2) / 2 / 0.004, round = ((1e5 * r2) / 0.004) * (1 - r2 / (2 * r1));
    near(mid(s, k, 0), along, 0.03, "meridian at r " + r);
    assert.ok(Math.abs(mid(s, k, 1) - round) < 0.03 * along, `hoop at r ${r}: ${mid(s, k, 1)} against ${round}`);
  }
});

test("every unit case is in equilibrium: supports take what was applied", () => {
  for (const d of [D.s1, D.s0]) for (const t of head.t) for (const c of head.cases) {
    const a = d.meta.applied[t][c], r = d.meta.rf[t][c], size = Math.max(5e5, Math.hypot(...a));
    assert.ok(Math.hypot(a[0] + r[0], a[1] + r[1]) < 0.004 * size, `${c} ${t}: ${a} ${r}`);
  }
});

test("free flight needs no support; on the booster the skirt carries weight times g", () => {
  for (const m of ["cut", "entry", "catch"]) {
    const L = P.loads(D.s1, m, opts(m)), b = P.balance(D.s1, L, 0.004);
    assert.ok(b.residual < 0.006 * L.weight * L.n, m + " leaves " + b.residual);
  }
  const L = P.loads(D.s1, "lift", opts("lift")), b = P.balance(D.s1, L, 0.004);
  near(-b.load[0], 1.5 * L.weight, 0.02, "load at lift-off");
  near(b.react[0], 1.5 * L.weight, 0.02, "reaction at lift-off");
});

test("superposition: the parts add up to the whole, and a unit case scales", () => {
  const d = D.s1, o = opts("maxq"), L = P.loads(d, "maxq", o);
  const all = P.combine(d, L, o.t, o.mat, "all"), fix = P.combine(d, L, o.t, o.mat, "fix"), grow = P.combine(d, L, o.t, o.mat, "grow");
  for (let i = 0; i < all.length; i += 97) assert.ok(Math.abs(all[i] - fix[i] - grow[i]) < 1e-5 * (Math.abs(all[i]) + 1));
  const k = node(d, "skin", 10.5, Math.PI / 2), one = only(d, "pLOX"), six = P.combine(d, { factor: { pLOX: 6 }, grow: { pLOX: true } }, 0.004, steel, "all");
  near(six[k * 9 + 4], 6 * one[k * 9 + 4], 1e-5, "six bar");
  /* another material: the same stress, displacement as 1/E */
  const al = C.material("alli"), a = only(d, "pLOX", 0.004, al);
  near(a[k * 9 + 4], one[k * 9 + 4], 1e-6, "stress in Al-Li");
  near(Math.hypot(a[k * 9], a[k * 9 + 2]), (Math.hypot(one[k * 9], one[k * 9 + 2]) * head.E) / al.E, 1e-5, "displacement in Al-Li");
});

test("the wall between the solved walls: within 3 % of a direct solution at 3.5 mm", () => {
  assert.ok(head.checks && head.checks.wall35, "run fea_check.py wall");
  for (const c of head.checks.wall35) assert.ok(c.p99 < 0.03, c.case + " " + c.p99);
});

test("mesh study: the joint settles, the sharp corner climbs, the rounded corner settles", () => {
  const { joint, sharp, rounded } = head.study;
  const last = (a) => a[a.length - 1], before = (a) => a[a.length - 2];
  near(last(joint).off, before(joint).off, 0.05, "50 mm from the joint");
  for (let i = 1; i < sharp.length; i++) assert.ok(sharp[i].peak > 1.4 * sharp[i - 1].peak, "sharp corner keeps climbing");
  near(last(rounded).peak, before(rounded).peak, 0.02, "rounded corner");
});

test("buckling solutions: near or above the classical figure, raised by pressure and stringers", () => {
  const at = (s, p) => head.buckle.find((b) => b.stringers === s && b.p === p);
  for (const s of [0, 1]) {
    assert.ok(at(s, 3e5).N > at(s, 0).N && at(s, 6e5).N > at(s, 3e5).N, "pressure helps");
    const b = at(s, 0);
    assert.equal(b.mode.length, b.ny * b.nth);
  }
  near(at(0, 0).N, at(0, 0).classical, 0.2, "bare bay against 0.605 E t / R");
  assert.ok(at(1, 0).N > at(0, 0).N, "stringers help");
  /* what the page allows stays under what the perfect shell takes */
  assert.ok(C.bucklingN(head.E, head.nu, 0.004, 0) < 0.4 * at(0, 0).N);
});

test("failure search: the load found really is where the limit is reached", () => {
  const d = D.s1, o = opts("fill");
  const L = P.loads(d, "fill", o), fix = P.combine(d, L, o.t, o.mat, "fix"), grow = P.combine(d, L, o.t, o.mat, "grow");
  const allow = P.allowables(d, "fill", o, C), S = P.strength(d, C, o, fix, grow, null, allow), k = S.yield.k;
  const v = Math.max(...[3, 6].map((f) => { const p = k * 9 + f; return P.vm(fix[p] + S.yield.f * grow[p], fix[p + 1] + S.yield.f * grow[p + 1], fix[p + 2] + S.yield.f * grow[p + 2]); }));
  near(v, allow.y[k], 0.002, "von Mises at first yield");
  assert.ok(S.tear.f > S.yield.f, "tears after it yields");
  assert.ok(!P.singular(d, S.peak.k) && !P.singular(d, k), "never at a sharp corner or a point load");
  /* no pressure, full tanks, on the booster: the thin tank wall buckles first */
  const e = opts("lift", { p: 0 }), Le = P.loads(d, "lift", e);
  const Se = P.strength(d, C, e, P.combine(d, Le, e.t, e.mat, "fix"), P.combine(d, Le, e.t, e.mat, "grow"), null, P.allowables(d, "lift", e, C));
  assert.equal(P.firstFailure(Se).kind, "buckle");
});

const judge = (moment, o) => {
  const d = D.s1, q = opts(moment, o), L = P.loads(d, moment, q);
  const fix = P.combine(d, L, q.t, q.mat, "fix"), grow = P.combine(d, L, q.t, q.mat, "grow");
  const heat = L.factor.heat ? P.combine(d, L, q.t, q.mat, "heat") : null;
  return P.strength(d, C, q, fix, grow, heat, P.allowables(d, moment, q, C));
};

test("verdict below yield: belly first with a cool belly", () => {
  const S = judge("entry", { Tw: 20, p: 2e5 });
  assert.equal(P.verdict(S.range.r), "elastic", "ratio " + S.range.r);
  assert.equal(S.therm.v, 0);
});

test("verdict yields once then settles: belly first at 180 degC, the loads alone still below yield", () => {
  const S = judge("entry", { Tw: 180, p: 2e5 });
  assert.equal(P.verdict(S.range.r), "once", "ratio " + S.range.r);
  assert.ok(S.yield.f > 1 && S.tear.f > 1, "primary " + S.yield.f + " " + S.tear.f);
});

test("verdict yields at every flight: a belly far too hot", () => {
  const S = judge("entry", { Tw: 500, p: 2e5 });
  assert.equal(P.verdict(S.range.r), "every", "ratio " + S.range.r);
});

test("the primary part of belly first does not contain the thermal case", () => {
  const a = judge("entry", { Tw: 20 }), b = judge("entry", { Tw: 500 });
  assert.ok(b.therm.v > 1e8, "there is heat to leave out");
  near(b.buckle.f, a.buckle.f, 1e-3, "buckling factor without the heat");
  for (let i = 3; i < a.pf.length; i++) {
    if (i % 9 < 3) continue;
    assert.ok(Math.abs(a.pf[i] + a.pg[i] - b.pf[i] - b.pg[i]) < 2e3, "at " + i);
  }
});

test("story: six chapters, lines that match, written for the ear", () => {
  assert.ok(story.length >= 5 && story.length <= 7);
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉ₛ^~≈≥≤×%°☉·–—=√ρΩℓγ0-9]|(?<!\p{L})(K|AU|km|m\/s)(?!\p{L})/u;
  for (const c of story) {
    for (const k of ["title", "src"]) for (const l of ["vi", "en"]) assert.ok(c[k][l].length > 3, c.id + " " + k);
    assert.ok(c.cam && c.fea && c.fea.moment in P.MOMENTS, c.id);
    assert.equal(c.vi.length, c.en.length, c.id);
    assert.ok(c.vi.length >= 5 && c.vi.length <= 9, c.id);
    for (const l of ["vi", "en"]) for (const s of c[l]) {
      assert.ok(!bad.test(s), c.id + ": " + s);
      assert.ok(s.length <= 270, c.id + " " + s.length);
    }
  }
});

// SKY-056: the major moons of the planets for the Solar System view.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const M = require("../app/astronomy/planet-moons.js");
const ctx = { window: {}, console };
ctx.self = ctx.window;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
const A = ctx.Astronomy || ctx.window.Astronomy;

const KM_AU = 149597870.7;
const T0 = Date.UTC(2026, 11, 16, 12);
const len = (p) => Math.hypot(p.x, p.y, p.z);
const CO = 0.9174821430670688, SO = 0.3977769691083922;
const ecl = (v) => ({ x: v.x, y: CO * v.y + SO * v.z, z: -SO * v.y + CO * v.z });

test("each planet lists its major moons; since SKY-236 every moon's place is a real one", () => {
  assert.deepEqual(M.listFor("Jupiter").map((m) => m.id), ["Io", "Europa", "Ganymede", "Callisto"]);
  assert.ok(M.listFor("Jupiter").every((m) => m.exact));
  const sat = M.listFor("Saturn").map((m) => m.id);
  for (const id of ["Titan", "Enceladus", "Rhea", "Mimas", "Iapetus"]) assert.ok(sat.includes(id), id);
  assert.ok(M.listFor("Saturn").every((m) => m.exact));
  assert.deepEqual(M.listFor("Mars").map((m) => m.id), ["Phobos", "Deimos"]);
  assert.deepEqual(M.listFor("Neptune").map((m) => m.id), ["Triton"]);
  assert.ok(M.listFor("Uranus").length === 5 && M.listFor("Pluto")[0].id === "Charon");
  assert.deepEqual(M.listFor("Earth"), []);   // the Moon is drawn by the orrery itself
  assert.deepEqual(M.listFor("Nope"), []);
  assert.equal(M.hasMoons("Saturn"), true);
  assert.equal(M.hasMoons("Venus"), false);
});

test("Galilean moons come straight from Astronomy Engine's JupiterMoons (ecliptic, AU)", () => {
  const p = M.positions(A, "Jupiter", T0);
  const J = A.JupiterMoons(A.MakeTime((T0 - 946728000000) / 864e5));
  const io = p.find((m) => m.id === "Io"), ref = ecl(J.io);
  assert.ok(Math.abs(io.x - ref.x) < 1e-12 && Math.abs(io.y - ref.y) < 1e-12 && Math.abs(io.z - ref.z) < 1e-12);
  const cal = p.find((m) => m.id === "Callisto");
  assert.ok(Math.abs(len(cal) * KM_AU / 1882709 - 1) < 0.03, "Callisto distance");
});

test("the other moons move on their real orbits: Titan by Saturn's equator, back after one period", () => {
  const pe = ecl(A.RotationAxis("Saturn", A.MakeTime((T0 - 946728000000) / 864e5)).north);
  const titan = M.positions(A, "Saturn", T0).find((m) => m.id === "Titan");
  assert.ok(Math.abs(len(titan) * KM_AU / 1221870 - 1) < 0.04, "Titan's distance, its orbit a little oval");
  assert.ok(Math.abs((titan.x * pe.x + titan.y * pe.y + titan.z * pe.z) / len(titan)) < 0.01, "in Saturn's equator");
  assert.ok(Math.abs((titan.x * titan.n.x + titan.y * titan.n.y + titan.z * titan.n.z) / len(titan)) < 1e-9, "on its own orbit ring");
  const P = M.byId("Titan").periodD;
  const t2 = M.positions(A, "Saturn", T0 + P * 864e5).find((m) => m.id === "Titan");
  assert.ok(Math.hypot(titan.x - t2.x, titan.y - t2.y, titan.z - t2.z) / len(titan) < 0.02, "one period later, same place");
});

test("Triton goes round the wrong way (retrograde), Phobos the right way", () => {
  const spin = (parent, id) => {
    const pole = ecl(A.RotationAxis(parent, A.MakeTime((T0 - 946728000000) / 864e5)).north);
    const a = M.positions(A, parent, T0).find((m) => m.id === id), b = M.positions(A, parent, T0 + 3600e3).find((m) => m.id === id);
    const h = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
    return h.x * pole.x + h.y * pole.y + h.z * pole.z;
  };
  assert.ok(spin("Neptune", "Triton") < 0);
  assert.ok(spin("Mars", "Phobos") > 0);
});

test("display spacing: innermost moon at 1, outward moons further out but compressed", () => {
  const p = M.positions(A, "Saturn", T0);
  const k = p.map((m) => m.k);
  assert.equal(k[0], 1);
  for (let i = 1; i < k.length; i++) assert.ok(k[i] > k[i - 1], "ordered outward");
  assert.ok(k[k.length - 1] < 5, "Iapetus compressed");
  assert.ok(M.positions(A, "Venus", T0).length === 0);
});

test("SKY-108: positions carry the mean radius, so globes are drawn at the true size ratio", () => {
  const g = M.positions(A, "Jupiter", T0).find((m) => m.id === "Ganymede");
  assert.ok(Math.abs(g.rKm / M.PARENT_KM.Jupiter - 0.037) < 0.037 * 0.02);
  for (const m of M.MOONS) assert.ok(m.rKm > 0 && M.PARENT_KM[m.parent] > m.rKm, m.id);
});

/* SKY-236: real Horizons vectors (ecliptic J2000, km from the planet, TDB Julian dates) that the fit never saw */
const HZ = JSON.parse(readFileSync(new URL("./samples/moons-horizons.json", import.meta.url), "utf8"));
const msOf = (jd) => {                       // the UTC moment whose TT is this date
  const tt = jd - 2451545;
  let ms = 946728000000 + tt * 864e5;
  for (let i = 0; i < 3; i++) ms -= (A.MakeTime((ms - 946728000000) / 864e5).tt - tt) * 864e5;
  return ms;
};
const off = (o, x, y, z) => {
  const c = (o.x * x + o.y * y + o.z * z) / Math.hypot(o.x, o.y, o.z) / Math.hypot(x, y, z);
  return { deg: Math.acos(Math.min(1, c)) * 180 / Math.PI, dist: len(o) * KM_AU / Math.hypot(x, y, z) - 1 };
};

test("SKY-236: every fitted moon is within 1 degree of JPL Horizons, seen from its planet, 1950 to 2050", () => {
  const fitted = M.MOONS.filter((m) => !m.key).map((m) => m.id);
  assert.deepEqual(Object.keys(HZ).sort(), [...fitted].sort(), "a sample for every moon that is not Galilean");
  for (const [id, rows] of Object.entries(HZ)) {
    assert.ok(rows.length >= 6);
    for (const [jd, x, y, z] of rows) {
      const o = M.position(A, id, msOf(jd)), e = off(o, x, y, z);
      assert.ok(e.deg < 1 && Math.abs(e.dist) < 0.03, `${id} at ${jd}: ${e.deg.toFixed(2)} deg, ${(e.dist * 100).toFixed(1)} %`);
      assert.equal(o.exact, true, id);
    }
  }
});

test("SKY-236: outside the fitted years the place is marked an estimate, and only there", () => {
  for (const [ms, exact] of [[Date.UTC(1949, 5, 1), false], [Date.UTC(1950, 5, 1), true], [Date.UTC(2049, 5, 1), true], [Date.UTC(2051, 0, 1), false]]) {
    const all = M.positions(A, "Saturn", ms, true);
    assert.equal(all.length, M.allFor("Saturn").length);
    for (const o of all) { assert.equal(o.exact, exact, o.id + " " + ms); assert.ok(Math.abs(len(o) * KM_AU / o.aKm - 1) < 0.25, o.id + " stays on its orbit"); }
  }
  assert.match(M.cardText("Titan", false, false), /ước tính/);
  assert.doesNotMatch(M.cardText("Titan", false, true), /ước tính|minh họa/);
  assert.match(M.cardText("Proteus", true, true), /not a photograph/);
  assert.match(M.cardText("Hyperion", true, true), /tumbles/);
});

test("SKY-236: every moon of 20 km or more and Pluto's four, big ones apart from the small", () => {
  assert.equal(M.MOONS.length, 53);
  assert.equal(M.MOONS.filter((m) => m.major).length, 20);
  for (const id of ["Proteus", "Nereid", "Hyperion", "Phoebe", "Janus", "Himalia", "Amalthea", "Metis", "Puck", "Sycorax", "Nix", "Hydra", "Kerberos", "Styx"]) assert.ok(M.byId(id) && !M.byId(id).major, id);
  assert.deepEqual(M.listFor("Neptune").map((m) => m.id), ["Triton"], "the planet view and the cockpit keep the big ones");
  for (const p of Object.keys(M.PARENT_KM)) {
    const all = M.allFor(p);
    for (let i = 1; i < all.length; i++) assert.ok(all[i].aKm >= all[i - 1].aKm && all[i].k >= all[i - 1].k, p + " drawn in order: " + all[i].id);
    assert.ok(all.every((m) => m.k > 0.8 && m.k < 5), p);
  }
  assert.match(M.countLine("Saturn", true), /^293 moons known, 13 shown here$/);
  assert.match(M.countLine("Pluto", false), /Đã biết 5 vệ tinh, ở đây vẽ 5/);
});

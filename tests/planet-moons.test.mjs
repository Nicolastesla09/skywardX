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

test("each planet lists its major moons; the Galilean moons are exact, the rest illustrative", () => {
  assert.deepEqual(M.listFor("Jupiter").map((m) => m.id), ["Io", "Europa", "Ganymede", "Callisto"]);
  assert.ok(M.listFor("Jupiter").every((m) => m.exact));
  const sat = M.listFor("Saturn").map((m) => m.id);
  for (const id of ["Titan", "Enceladus", "Rhea", "Mimas", "Iapetus"]) assert.ok(sat.includes(id), id);
  assert.ok(M.listFor("Saturn").every((m) => !m.exact));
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

test("the other moons ride circles of their real radius in the planet's equator and repeat each period", () => {
  const pole = A.RotationAxis("Saturn", A.MakeTime((T0 - 946728000000) / 864e5)).north;
  const pe = ecl(pole);
  const titan = M.positions(A, "Saturn", T0).find((m) => m.id === "Titan");
  assert.ok(Math.abs(len(titan) * KM_AU / 1221870 - 1) < 1e-9);
  assert.ok(Math.abs((titan.x * pe.x + titan.y * pe.y + titan.z * pe.z) / len(titan)) < 1e-3, "in Saturn's equator");
  const P = M.listFor("Saturn").find((m) => m.id === "Titan").periodD;
  const t2 = M.positions(A, "Saturn", T0 + P * 864e5).find((m) => m.id === "Titan");
  assert.ok(Math.hypot(titan.x - t2.x, titan.y - t2.y, titan.z - t2.z) / len(titan) < 0.01, "one period later, same place");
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

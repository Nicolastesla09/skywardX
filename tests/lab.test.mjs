import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync, existsSync } from "node:fs";
const root = new URL("../", import.meta.url), text = (f) => readFileSync(new URL(f, root), "utf8"), m = { exports: {} }; new Function("module", "window", text("assets/lab/physics.js"))(m, undefined); const P = m.exports, near = (a, b, k, w) => assert.ok(Math.abs(a - b) <= k * Math.abs(b), `${w}: ${a} vs ${b}`);
test("SKY-176: gravity of each world follows from its mass and size; falls and jumps match", () => {
  for (const [id, w] of Object.entries(P.WORLDS)) near(P.G * w.m / w.R ** 2, w.g, id === "jupiter" ? 0.06 : 0.012, id);
  near(P.drop(10, 9.82, 0).t, Math.sqrt(20 / 9.82), 0.002, "fall on Earth"); near(P.drop(10, 1.62, 0).t, 3.514, 0.002, "fall on the Moon"); const f = P.drop(10, 9.82, P.FEATHER * 1.217); assert.ok(f.t > 8.5 && f.t < 9.6, "feather " + f.t); near(f.v, 1.1, 0.01, "steady speed"); near(P.drop(10, 9.82, P.BALL * 1.217).t, 1.427, 0.01, "steel ball in air"); near(P.jump(1.62).h, 2.73, 0.01, "jump on the Moon");
});
test("SKY-176: orbits: speeds, periods, escape, and the stepper keeps energy", () => {
  const E = P.WORLDS.earth, GM = P.G * E.m, r = E.R + 4e5; near(P.circ(GM, r), 7672, 0.002, "ISS speed"); near(P.esc(GM, E.R), 11186, 0.002, "escape"); const o = P.orbit(GM, E.R, [r, 0], [0, P.circ(GM, r)]); assert.equal(o.kind, "orbit"); near(o.T / 60, 92.4, 0.005, "period"); assert.equal(P.orbit(GM, E.R, [r, 0], [0, 5000]).kind, "hit"); assert.equal(P.orbit(GM, E.R, [r, 0], [0, 11000]).kind, "escape");
  const s = { r: [r, 0], v: [0, 9000] }, e0 = 9000 ** 2 / 2 - GM / r; for (let i = 0; i < 3000; i++) P.swing(GM, s, 20); near(Math.hypot(...s.v) ** 2 / 2 - GM / Math.hypot(...s.r), e0, 0.002, "energy");
});
test("SKY-176: black hole: circles, last stable orbit, photon ring, falling in, stopped for the far observer", () => {
  near(P.rs(4.3e6 * P.SUN), 1.27e10, 0.005, "Sgr A*"); const c = P.thrown(6, P.circV(6), Math.PI / 2); for (let i = 0; i < 40000; i++) P.ride(c, 0.01); near(c.r, 6, 0.002, "circle at 6"); near(P.circV(3), 0.5, 1e-9, "speed at 3"); assert.ok(Math.abs(P.pull(3, P.thrown(3, 0.5, Math.PI / 2).L, false)) < 1e-12);
  const l = P.thrown(1.5, 1, Math.PI / 2, true); assert.ok(Math.abs(P.pull(1.5, l.L, true)) < 1e-12); near(l.L, 1.5 * Math.sqrt(3), 1e-9, "impact parameter");
  const f = P.thrown(8, 0, 0); let n = 0; while (f.r > 1.0005 && n++ < 1e6) P.ride(f, Math.min(P.hstep(f.r), (f.r - 1) * 0.05 + 1e-6)); near(f.tau, 8 ** 1.5 * (Math.sqrt(1 / 8 * (1 - 1 / 8)) + Math.acos(Math.sqrt(1 / 8))), 0.01, "own time to the horizon"); assert.ok(f.t > f.tau * 1.3);
  assert.ok(P.tide(4.3e6 * P.SUN).at > 5 && P.tide(6.5e9 * P.SUN).at < 1, "M87* swallows a star whole");
});
test("SKY-176: wormhole rays: straight ones cross, wide ones stay; near light speed clocks part", () => {
  const w = P.worm(0, 1, 0.1, 0.1); assert.equal(w.r, 1); near(P.worm(50, 1, 0.1, 0.1).dr, 1, 0.01, "flat far away"); assert.ok(P.wormRay(8, -1, 1, 0.1, 0.1).l < 0); assert.ok(P.wormRay(8, -0.9, 1, 0.1, 0.1).l > 0); assert.ok(P.wormRay(8, -Math.cos(0.08), 1, 0.1, 0.1).l < 0);
  const t = P.trip(4.2465, 0.99); near(t.home, 4.289, 0.001, "Earth years"); near(t.ship, 0.605, 0.002, "ship years"); near(P.seen(0, 0.9), -0.9, 1e-9, "sideways light came from behind"); near(P.doppler(1, 0.6), 2, 1e-9, "blue shift");
});

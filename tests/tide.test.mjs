import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const m = { exports: {} }; new Function("module", "window", readFileSync(new URL("../assets/lab/physics.js", import.meta.url), "utf8"))(m, undefined); const P = m.exports;
const near = (a, b, k, w) => assert.ok(Math.abs(a - b) <= k * Math.abs(b), `${w}: ${a} vs ${b}`);
const M = { stellar: 10 * P.SUN, sgr: 4.3e6 * P.SUN, m87: 6.5e9 * P.SUN }, star = [P.SUN, P.SUN_R], earth = [P.EARTH_KG, P.EARTH_R];

test("SKY-250: r_t = R (M/m)^(1/3) for every hole and body, and on which side of the horizon it lies", () => {
  near(P.tidalBody(M.stellar, ...star).at, 50750, 0.002, "Sun, 10 suns"); near(P.tidalBody(M.stellar, ...star).size, 23556, 0.002, "the star is this many R_s wide");
  near(P.tidalBody(M.sgr, ...star).at, 8.91, 0.002, "Sun, Sgr A*"); near(P.tidalBody(M.sgr, ...star).size, 0.0548, 0.002, "star against Sgr A*");
  near(P.tidalBody(M.m87, ...star).at, 0.0676, 0.003, "Sun, M87*"); near(P.tidalBody(M.sgr, ...earth).at, 5.65, 0.002, "Earth, Sgr A*");
  assert.ok(P.tidalBody(M.m87, ...star).at < 1 && P.tidalBody(M.m87, ...earth).at < 1, "M87* takes both whole");
  assert.ok(P.tidalBody(M.sgr, ...star).at > 2 && P.tidalBody(M.sgr, ...earth).at > 2);
  near(P.tidalBody(M.sgr, ...star).at, P.tide(M.sgr).at, 1e-9, "the same as the old helper");
});

test("SKY-250: energy spread, fall-back time and the speed of what is thrown out", () => {
  const s = P.tdeSpread(M.sgr, ...star), rt = P.tidalBody(M.sgr, ...star).at * P.rs(M.sgr);
  near(s.de, P.G * M.sgr * P.SUN_R / rt ** 2, 1e-9, "de = G M R / r_t^2");
  near(s.tfb / 86400, 41 * Math.sqrt(4.3), 0.01, "41 days x (M/1e6)^1/2");
  near(P.tdeSpread(1e6 * P.SUN, ...star).tfb / 86400, 41, 0.01, "41 days");
  near(s.vinf, 7.88e6, 0.01, "v at infinity"); near(P.tdeSpread(M.sgr, ...earth).tfb / P.YEAR, 68, 0.02, "an Earth is back after decades");
});

test("SKY-250: how much is torn off (Guillochon and Ramirez-Ruiz 2013)", () => {
  near(P.massStripped(1, 4 / 3), 0.081, 0.05, "a Sun at beta 1 keeps most of itself"); assert.equal(P.massStripped(1.85, 4 / 3), 1); assert.equal(P.massStripped(2, 4 / 3), 1);
  assert.ok(P.massStripped(1.84, 4 / 3) > 0.9); assert.equal(P.massStripped(0.4, 4 / 3), 0); assert.equal(P.massStripped(0.9, 5 / 3), 1); assert.ok(P.massStripped(0.7, 5 / 3) > 0.2 && P.massStripped(0.7, 5 / 3) < 0.6);
});

test("SKY-250: half the gas bound and half thrown out; the fall-back goes as t^-5/3 (t^-9/4 with a core left)", () => {
  for (const share of [1, 0.4]) {
    let bound = 0, free = 0; const n = 22000, dx = 2 * P.X_MAX / n;
    for (let i = 0; i < n; i++) { const x = -P.X_MAX + (i + 0.5) * dx; if (x < 0) bound += P.dmde(x, share) * dx; else free += P.dmde(x, share) * dx; }
    near(bound, share / 2, 0.001, "bound " + share); near(free, share / 2, 0.001, "unbound " + share);
    const slope = Math.log(P.fallbackRate(1000, 1, share) / P.fallbackRate(100, 1, share)) / Math.log(10);
    near(slope, share < 0.95 ? -9 / 4 : -5 / 3, 0.001, "slope " + share);
    let back = 0; for (let t = 0.5; t < 4000; t *= 1.002) back += P.fallbackRate(t * 1.001, 1, share) * t * 0.002;
    near(back, share / 2, 0.01, "what falls back adds up to the bound half");
  }
  assert.equal(P.fallbackRate(0.8, 1, 1), 0, "nothing is back before 0.87 t_fb");
});

test("SKY-250: the parabola is the exact Schwarzschild path; precession and the place where the stream meets itself", () => {
  const rt = P.tidalBody(M.sgr, ...star).at, p1 = P.parabolaGR(rt), p2 = P.parabolaGR(rt / 2);
  near(p1.precession * 180 / Math.PI, 35.10, 0.002, "beta 1 (quadrature of the orbit equation: 35.10)"); near(p2.precession * 180 / Math.PI, 84.46, 0.002, "beta 2");
  near(P.parabolaGR(1000).precession, 3 * Math.PI / 2000, 0.01, "weak field: 3 pi R_s / (2 r_p)");
  const s = P.tdeSpread(M.sgr, ...star), de = s.de / P.C ** 2;
  near(P.selfCrossing(p2, de), 34.8, 0.02, "crossing, beta 2"); assert.ok(P.selfCrossing(p1, de) > 250, "shallow: far out, near the farthest point");
  assert.equal(P.parabolaGR(1.9), null, "closer than 2 R_s: it goes in");
  // parcels: the same integrator as the lab's test body
  const f = { r: rt / 2, phi: 0, pr: 0, L: p2.L, E: 1, tau: 0, t: 0 }; while (f.r < 40) P.ride(f, 0.002);
  near(P.parcel(p2, de, 0, 1) && f.phi - Math.acos(rt / f.r - 1), p2.delta(f.r), 0.002, "delta along the path");
});

test("SKY-250: Kepler's motion for every energy, and the same answer whichever way time was walked", () => {
  const mu = 0.5, rp = 4;
  for (const inva of [-0.05, -1e-9, 0, 1e-9, 0.0014, 0.2]) for (const t of [0.01, 5, 300, 1e4]) {
    const a = P.kepler(t, rp, inva, mu), b = P.kepler(-t, rp, inva, mu);
    near(a.r, b.r, 1e-9, "even in time"); assert.ok(Math.abs(a.nu + b.nu) < 1e-9 && a.turns === -b.turns);
    const h = t * 1e-4 + 1e-3, lo = P.kepler(t - h, rp, inva, mu).r, hi = P.kepler(t + h, rp, inva, mu).r, v2 = mu * (2 / a.r - inva), vt2 = mu * rp * (2 - inva * rp) / a.r ** 2;
    near(((hi - lo) / (2 * h)) ** 2 + vt2, v2, 0.02, "energy at " + [inva, t]);
  }
  const de = 3.45e-4, p = P.parabolaGR(4.45), one = 2 * Math.PI / Math.sqrt(mu * (4 * de) ** 3);
  near(one * P.rs(M.sgr) / P.C / 86400, 84.9, 0.01, "period of the most bound gas");
  assert.equal(P.parcel(p, de, -1, one).turns, 1); assert.ok(Math.abs(P.parcel(p, de, -1, one).r - 4.45) < 1e-3, "back at the closest point");
  assert.deepEqual(P.parcel(p, de, 0.7, 12345), P.parcel(p, de, 0.7, 12345));
});

test("SKY-250: M87* takes a star whole: the path goes in", () => {
  const b = P.tidalBody(M.m87, ...star); assert.ok(b.at / 0.6 < 2, "no closest point outside the capture radius at any depth of the lab");
  assert.equal(P.parabolaGR(b.at / 2), null);
});

test("SKY-250: the lens table: straight far away, bent near the hole, the shadow where it should be", () => {
  const rc = 30, t = P.lensTable(rc, 320, 256);
  near(Math.sin(t.ac), 1.5 * Math.sqrt(3) * Math.sqrt(1 - 1 / rc) / rc, 1e-9, "shadow edge");
  // a ray just outside the shadow comes out again, one just inside does not
  const rowOf = (al) => Math.round(P.lensV(al, t.ac) * (t.rows - 1));
  assert.ok(t.esc[rowOf(t.ac * 1.02)] > 0 && t.esc[rowOf(t.ac * 0.98)] < 0);
  // weak bending: a ray with impact parameter b far out turns by about 2 R_s / b
  const far = P.lensTable(1e5, 320, 256), al = 0.01, b = 1e5 * al; near(far.esc[Math.round(P.lensV(al, far.ac) * 319)] - (Math.PI - al), 2 / b, 0.15, "2 R_s / b");
  // a near point is seen where it is; one behind the hole is seen outside the shadow
  const near1 = P.lensFind(t, 25, 0.03), true1 = Math.atan2(25 * Math.sin(0.03), rc - 25 * Math.cos(0.03)); near(near1, true1, 0.03, "in front");
  const behind = P.lensFind(t, 40, Math.PI - 0.01); assert.ok(behind > t.ac * 1.3, "behind the hole, outside the shadow: " + behind);
  assert.ok(P.lensFind(t, 40, Math.PI + 0.01) < behind && P.lensFind(t, 40, 2 * Math.PI - 0.5) > t.ac, "second image, between the first and the shadow");
});

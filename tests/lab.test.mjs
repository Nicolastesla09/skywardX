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

test("SKY-200: Roche planetary tidal disruption, wormhole embedding, and exotic energy density", () => {
  const sgr = P.rocheBody(4.3e6 * P.SUN, P.EARTH_KG, P.EARTH_R);
  near(sgr.at, 13.8, 0.05, "Earth around Sgr A* Roche limit in Rs");
  const m87 = P.rocheBody(6.5e9 * P.SUN, P.EARTH_KG, P.EARTH_R);
  assert.ok(m87.at < 1.0, "M87* swallows Earth whole: " + m87.at);
  assert.equal(P.rocheBody(0, P.EARTH_KG, P.EARTH_R).at, 0);

  const w0 = P.wormEmbed(0, 1.0, 0.5, 0.4);
  assert.equal(w0.r, 1.0);
  assert.equal(w0.z, 0);
  const wp = P.wormEmbed(3.5, 1.0, 0.5, 0.4);
  const wn = P.wormEmbed(-3.5, 1.0, 0.5, 0.4);
  near(wp.z, -wn.z, 1e-9, "odd symmetry of z(l)");
  assert.ok(wp.z > P.wormEmbed(1.5, 1.0, 0.5, 0.4).z, "monotonic embedding height");

  const ex1 = P.wormExoticDensity(1000);
  const ex2 = P.wormExoticDensity(2000);
  assert.ok(Number.isFinite(ex1) && ex1 < 0, "negative exotic energy density");
  near(ex1 / ex2, 4, 1e-6, "scales as -1/rho^2");
});

test("SKY-200: Dyson solar harvest, velocity control (0 -> Mach 1 -> c), and cosmic milestones", () => {
  const h0 = P.dysonHarvest(0, 0.35);
  assert.equal(h0.watts, 0);
  assert.equal(h0.kardashev, 0);
  const h1 = P.dysonHarvest(1, 1);
  near(h1.watts, P.L_SUN, 1e-9, "full solar luminosity");
  near(h1.kardashev, 2.058, 0.01, "Type II Kardashev index");

  const s0 = P.speedFromControl(0);
  assert.equal(s0.v, 0);
  assert.equal(s0.gamma, 1);
  assert.equal(s0.regime, "rest");
  const sM1 = P.speedFromControl(0.13);
  near(sM1.v, P.SOUND_MS, 0.05, "Mach 1 crossing near u=0.13");
  const sMax = P.speedFromControl(1.0);
  assert.ok(sMax.beta < 1 && sMax.beta > 0.999999, "beta stays strictly below 1");
  assert.ok(Number.isFinite(sMax.gamma) && sMax.gamma > 1e10, "gamma > 1e10 at max rapidity");

  assert.equal(P.cosmicMilestone(0).id, "earth");
  assert.equal(P.cosmicMilestone(4e-5).id, "moon");
  assert.equal(P.cosmicMilestone(0.001).id, "solar");
  assert.equal(P.cosmicMilestone(4.2465).id, "neigh");
  assert.equal(P.cosmicMilestone(26673).id, "galaxy");
  assert.equal(P.cosmicMilestone(2.5e6).id, "local");
  assert.equal(P.cosmicMilestone(2e8).id, "lani");
  assert.equal(P.cosmicMilestone(5e9).id, "web");
  assert.equal(P.cosmicMilestone(46.5e9).id, "horizon");
});

const narrationModule = () => {
  const sm = { exports: {} };
  new Function("module", "window", text("assets/lab/narration-scripts.js"))(sm, undefined);
  const nm = { exports: {} };
  new Function("module", "window", text("assets/lab/narration.js"))(nm, undefined);
  return nm.exports;
};
const spoken = (script) => script.map((c) => c.vi.join(" ") + " " + c.en.join(" ")).join(" ");

test("SKY-200: bilingual narration scripts & lab.html script paths are complete", () => {
  const N = narrationModule();
  for (const id of ["dyson", "worm", "hole", "drop", "orbit", "fast"]) {
    const sc = N.SCRIPTS[id];
    assert.ok(Array.isArray(sc) && sc.length >= 2, "script exists: " + id);
    for (const ch of sc) {
      assert.ok(Array.isArray(ch.vi) && ch.vi.join(" ").length > 20, id + " vi text");
      assert.ok(Array.isArray(ch.en) && ch.en.join(" ").length > 20, id + " en text");
      assert.equal(ch.vi.length, ch.en.length, id + " sentences match");
    }
  }
  assert.match(spoken(N.SCRIPTS.dyson), /giả thuyết|hypothesis/i);
  assert.match(spoken(N.SCRIPTS.worm), /giả thuyết|hypothesis/i);

  const html = text("lab.html");
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((x) => x[1]);
  assert.ok(srcs.length >= 10, "expected all lab modules in lab.html");
  for (const src of srcs) {
    assert.ok(existsSync(new URL(src.replace(/^\.\//, ""), root)), "missing script: " + src);
  }
});

test("SKY-201: Laniakea velocity streamlines, Milky Way outskirts geometry, metadata, and narration", () => {
  const cmMod = { exports: {} };
  new Function("module", "window", text("assets/cosmic-map.js"))(cmMod, undefined);
  const CM = cmMod.exports;

  assert.equal(CM.LANIAKEA.diameterLy, 520e6);
  assert.equal(CM.LANIAKEA.galaxiesApprox, 100000);
  assert.ok(CM.LANIAKEA.massSolarApprox > 0);
  assert.match(CM.LANIAKEA.source, /Tully et al\. 2014/);
  assert.match(CM.LANIAKEA.update2024, /Cosmicflows-4/);

  const f1 = CM.buildLaniakeaFlows({ count: 60, outerCount: 24, dots: 300 });
  const f2 = CM.buildLaniakeaFlows({ count: 60, outerCount: 24, dots: 300 });
  assert.equal(f1.lines.segs, f2.lines.segs);
  assert.deepEqual(f1.lines.pos, f2.lines.pos);
  assert.deepEqual(f1.lines.col, f2.lines.col);
  assert.deepEqual(f1.dots.pos, f2.dots.pos);

  assert.deepEqual(f1.milkyWay, [0, 0, 0]);
  const dCentre = Math.hypot(
    f1.milkyWay[0] - f1.centre[0],
    f1.milkyWay[1] - f1.centre[1],
    f1.milkyWay[2] - f1.centre[2]
  );
  const dAttr = Math.hypot(
    f1.milkyWay[0] - f1.attractor[0],
    f1.milkyWay[1] - f1.attractor[1],
    f1.milkyWay[2] - f1.attractor[2]
  );
  near(dCentre, 150e6, 0.01, "Milky Way sits on outskirts ~150 Mly from centre");
  assert.ok(dCentre < CM.LANIAKEA.radiusLy, "Milky Way inside illustrative radius");
  near(dAttr, 220e6, 0.01, "Great Attractor / Norma ~220 Mly away");

  let hasInner = false, hasOuter = false, hasMw = false;
  for (let i = 0; i < f1.lines.segs; i++) {
    const k = f1.lines.kind[i];
    if (k === 0) hasInner = true;
    if (k === 1) hasOuter = true;
    if (k === 2) hasMw = true;
    assert.ok(f1.lines.prog[i * 2] >= 0 && f1.lines.prog[i * 2] <= 1);
    assert.ok(f1.lines.prog[i * 2 + 1] >= 0 && f1.lines.prog[i * 2 + 1] <= 1);
  }
  assert.ok(hasInner && hasOuter && hasMw, "contains golden, outer blue, and Milky Way streams");

  for (let i = 0; i < f1.lines.pos.length; i++) assert.ok(Number.isFinite(f1.lines.pos[i]));
  for (let i = 0; i < f1.lines.col.length; i++) assert.ok(Number.isFinite(f1.lines.col[i]) && f1.lines.col[i] >= 0 && f1.lines.col[i] <= 1);
  for (let i = 0; i < f1.dots.n; i++) {
    assert.ok(Number.isFinite(f1.dots.size[i]) && f1.dots.size[i] > 0);
    assert.ok(Number.isFinite(f1.dots.pos[i * 3]) && Number.isFinite(f1.dots.pos[i * 3 + 1]) && Number.isFinite(f1.dots.pos[i * 3 + 2]));
  }

  const laniItem = CM.levelItems("lani").find((x) => x.id === "Laniakea");
  assert.ok(laniItem && laniItem.info && laniItem.info.vi && laniItem.info.en);
  assert.match(laniItem.info.vi, /520.*100\.000.*Shapley/);
  assert.match(laniItem.info.en, /520.*100,000.*Shapley/);

  const lc = narrationModule().SCRIPTS.fast.find((c) => c.id === "laniakea");
  assert.ok(lc, "fast script contains laniakea chapter");
  for (const [words, galaxies] of [[lc.vi.join(" "), /một trăm nghìn/i], [lc.en.join(" "), /a hundred thousand/i]]) {
    assert.match(words, galaxies);
    for (const name of [/Laniakea/, /520/, /Norma/, /Shapley/]) assert.match(words, name);
  }
});

test("SKY-213: cosmos flight fades Milky Way, foreground stars, and warp streaks to pure void outside the galaxy", () => {
  const src = text("assets/lab/cosmos-flight.js");
  const cfMod = { exports: {} };
  new Function("module", "window", src)(cfMod, { LabPhysics: P });
  const bw = cfMod.exports.backdropWeights;
  assert.equal(typeof bw, "function", "backdropWeights exported");

  for (const logD of [-10.5, -3.8, 0.63]) {
    assert.deepEqual(bw(logD), { milky: 1, stars: 1 }, `full backdrop inside galaxy at logD=${logD}`);
  }
  const mid1 = bw(3.2);
  assert.ok(mid1.milky > 0 && mid1.milky < 1, "milky fading at logD=3.2");
  assert.equal(mid1.stars, 1, "stars still full at logD=3.2");

  const mid2 = bw(3.8);
  assert.equal(mid2.milky, 0, "milky faded out at logD=3.8");
  assert.ok(mid2.stars > 0 && mid2.stars < 1, "stars fading at logD=3.8");

  for (const logD of [4.43, 6.40, 8.34, 10.67]) {
    assert.deepEqual(bw(logD), { milky: 0, stars: 0 }, `pure void outside galaxy at logD=${logD}`);
  }

  assert.match(src, /uMilkyFade/);
  assert.match(src, /uStarFade/);
  assert.match(src, /vec4\(0\.0,\s*0\.0,\s*0\.0,\s*1\.0\)/);
  assert.match(src, /streakAmt[\s\S]*bw\.stars/);
});

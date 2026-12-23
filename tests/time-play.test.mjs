// SKY-133: the play / pause engine for the simulated timeline (pure maths, no DOM).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const T = createRequire(import.meta.url)("../app/core/time-play.js");
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const run = (p, seconds, dt = 0.05) => { for (let i = 0; i < Math.round(seconds / dt); i++) p.step(dt); return p.state(); };

test("ranges match the app's slider and outer epoch buttons", () => {
  assert.deepEqual({ ...T.RANGES.millennia }, { min: -10000, max: 100000 });
  assert.deepEqual({ ...T.RANGES.cosmic }, { min: -4e9, max: 5e9 });
  assert.deepEqual([...T.SPEEDS], [0.5, 1, 2, 4]);
});

test("a new player is paused and step does not move it", () => {
  const p = T.create({ tier: "millennia", value: -7974 });
  assert.equal(p.state().playing, false);
  assert.equal(run(p, 1).value, -7974);
});

test("millennia runs 1,000 years a second, about 110 s end to end", () => {
  const p = T.create({ tier: "millennia", value: 0 });
  p.resume();
  near(run(p, 1).value, 1000, 1e-6);
  const q = T.create({ tier: "millennia" });
  q.fromStart();
  assert.equal(q.state().value, -10000);
  assert.equal(run(q, 109).ended, false);
  const s = run(q, 2);
  assert.equal(s.value, 100000);
  assert.equal(s.ended, true);
  assert.equal(s.playing, false);
  assert.equal(s.progress, 1);
});

test("speeds scale the rate", () => {
  for (const k of T.SPEEDS) {
    const p = T.create({ tier: "millennia", value: 0, speed: k });
    p.resume();
    near(run(p, 1).value, 1000 * k, 1e-6);
  }
  assert.equal(T.nextSpeed(1), 2);
  assert.equal(T.nextSpeed(4), 0.5);
  assert.equal(T.create({ tier: "millennia", speed: 3 }).state().speed, 1);
});

test("a huge dt is clamped to 0.1 s; bad dt does nothing", () => {
  const p = T.create({ tier: "millennia", value: 0 });
  p.resume();
  assert.equal(p.step(30).value, 100);
  assert.equal(p.step(-1).value, 100);
  assert.equal(p.step(NaN).value, 100);
});

test("boundaries stop exactly and do not loop; the outward direction is unavailable", () => {
  const p = T.create({ tier: "millennia", value: -9950, dir: -1 });
  p.resume();
  const s = p.step(0.1);
  assert.equal(s.value, -10000);
  assert.equal(s.ended, true);
  assert.equal(s.playing, false);
  assert.equal(s.canBack, false);
  assert.equal(s.canForward, true);
  p.resume();
  assert.equal(p.state().playing, false);
  p.setDir(1);
  assert.equal(p.state().ended, false);
  p.resume();
  assert.equal(p.step(0.1).value, -9900);
});

test("changing direction while playing takes effect at once", () => {
  const p = T.create({ tier: "millennia", value: 500 });
  p.resume();
  p.step(0.1);
  p.setDir(-1);
  assert.equal(p.state().playing, true);
  near(p.step(0.1).value, 500);
});

test("pause keeps the exact value and resume continues from it", () => {
  const p = T.create({ tier: "millennia", value: -7974 });
  p.resume();
  run(p, 0.5);
  const v = p.state().value;
  p.pause();
  assert.equal(run(p, 3).value, v);
  p.resume();
  assert.ok(p.step(0.05).value > v);
});

test("toggle gives the button behaviour", () => {
  const p = T.create({ tier: "millennia", value: 0 });
  p.toggle(1);
  assert.equal(p.state().playing, true);
  p.toggle(1);
  assert.equal(p.state().playing, false);
  p.toggle(1);
  p.toggle(-1);
  assert.equal(p.state().playing, true);
  assert.equal(p.state().dir, -1);
});

test("seek pauses at the typed value, also outside the play range, without jumping", () => {
  const p = T.create({ tier: "millennia", value: 0 });
  p.resume();
  p.seek(250000);
  let s = p.state();
  assert.equal(s.playing, false);
  assert.equal(s.value, 250000);
  assert.equal(s.canForward, false);
  assert.equal(s.progress, 1);
  p.toggle(1);
  assert.equal(p.state().value, 250000);
  assert.equal(p.state().playing, false);
  p.toggle(-1);
  assert.equal(p.step(0.1).value, 249900);
  p.seek(NaN);
  assert.equal(p.state().value, 249900);
});

test("symlog is monotonic, passes through zero and inverts", () => {
  let prev = -Infinity;
  for (const v of [-4e9, -1e9, -1e8, -1e7, -1e5, 0, 1e5, 1e7, 1e8, 1e9, 5e9]) {
    const u = T.symlog(v);
    assert.ok(u > prev);
    prev = u;
    near(T.unsymlog(u), v, Math.abs(v) * 1e-9 + 1e-6);
  }
  assert.equal(T.symlog(0), 0);
});

test("cosmic: about 60 s end to end, slow near the present, crosses zero both ways", () => {
  for (const dir of [1, -1]) {
    const p = T.create({ tier: "cosmic", value: dir > 0 ? -4e9 : 5e9, dir });
    p.resume();
    let prev = p.state().value, crossed = false;
    for (let i = 0; i < 1180; i++) {
      const v = p.step(0.05).value;
      assert.ok(dir > 0 ? v > prev : v < prev);
      if (Math.sign(v) !== Math.sign(prev)) crossed = true;
      prev = v;
    }
    assert.ok(crossed);
    assert.equal(p.state().ended, false);
    run(p, 2);
    assert.equal(p.state().value, dir > 0 ? 5e9 : -4e9);
    assert.equal(p.state().ended, true);
  }
  const a = T.create({ tier: "cosmic", value: 0 }), b = T.create({ tier: "cosmic", value: 1e9 });
  a.resume(); b.resume();
  assert.ok(a.step(0.1).value < b.step(0.1).value - 1e9);
});

test("milestones: the ones just passed, in travel order, never the starting one", () => {
  const ids = (a, b, tier = "millennia") => T.milestones(tier, a, b).map((m) => m.at);
  assert.deepEqual(ids(-5000, 13000), [-4000, 0, 12000]);
  assert.deepEqual(ids(13000, -5000), [12000, 0, -4000]);
  assert.deepEqual(ids(-4000, -3000), []);
  assert.deepEqual(ids(-4100, -4000), [-4000]);
  assert.deepEqual(ids(5, 5), []);
  assert.deepEqual(ids(-1, 1, "cosmic"), [0]);
  for (const tier of ["millennia", "cosmic"]) for (const m of T.milestones(tier, -1e12, 1e12)) assert.ok(m.vi && m.en);
});

test("throttle: at most five writes a second, and a forced last write", () => {
  const due = T.throttle();
  let n = 0;
  for (let ms = 0; ms < 1000; ms += 16) if (due(ms)) n++;
  assert.equal(n, 5);
  assert.equal(due(1001, true), true);
  assert.equal(due(1002), false);
});

test("unknown tier is refused", () => {
  assert.throws(() => T.create({ tier: "realtime" }));
});

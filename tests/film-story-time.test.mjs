/* SKY-226: film time follows the words: it never goes back, never leaves a chapter before the voice, and survives seeking. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../assets/films/story-time.js");
const N = require("../assets/lab/narration.js");

const starts = [0, 10, 30], DUR = 40;
const say = (c, l, n) => Array.from({ length: n }, (_, i) => `${l} chapter ${c} sentence ${i} ${"x".repeat(20 + 30 * i)}`);
const list = [3, 4, 2].map((n, c) => ({ vi: say(c, "vi", n), en: say(c, "en", n) }));

// play the whole story with a voice that takes `pace` times the estimate; returns every frame
function run(mode, pace, dt = 1 / 30) {
  const segs = T.plan(starts, DUR, list, mode), f = T.follower(), frames = [];
  let t = 0;
  for (const s of segs) {
    f.aim(s, t, T.estimate(s.text));
    for (let x = 0; x < T.estimate(s.text) * pace; x += dt) {
      const was = t;
      t = f.step(t, dt);
      frames.push({ s, was, t, dt });
    }
  }
  return { segs, frames };
}

test("SKY-226: each chapter is shared by sentence length, halved for two languages, inside the chapter's fades", () => {
  for (const mode of ["vi", "en", "both"]) {
    const segs = T.plan(starts, DUR, list, mode);
    assert.equal(segs.length, 9 * (mode === "both" ? 2 : 1));
    for (const s of segs) assert.ok(s.a >= starts[s.ch] + 0.7 && s.b <= (starts[s.ch + 1] || DUR) - 0.7 && s.b > s.a && s.end >= s.b - 1e-9, JSON.stringify(s));
    segs.slice(1).forEach((s, i) => assert.ok(s.a >= segs[i].b - 1e-9, "shares follow one another"));
  }
  const one = T.plan(starts, DUR, list, "vi").filter((s) => s.ch === 0);
  assert.ok(Math.abs((one[1].b - one[1].a) / (one[0].b - one[0].a) - list[0].vi[1].length / list[0].vi[0].length) < 1e-9);
  const two = T.plan(starts, DUR, list, "both");
  assert.ok(Math.abs((two[0].b - two[0].a) - (two[1].b - two[1].a)) < 1e-9);
});

test("SKY-226: early, on time or late, film time never goes back, never jumps and never runs ahead of the voice", () => {
  for (const mode of ["vi", "both"]) for (const pace of [0.5, 1, 1.6]) {
    for (const { s, was, t, dt } of run(mode, pace).frames) {
      assert.ok(t >= was, "never back");
      assert.ok(t - was <= 3 * dt + 1e-9 || t - was < 0.2, "no jump " + (t - was));
      assert.ok(t <= Math.max(was, s.b), "never past the share being told");
      assert.ok(t < (starts[s.ch + 1] || DUR), "never into the next chapter before the voice");
    }
  }
});

test("SKY-226: a slow voice finds the film still moving, a fast one is caught up with", () => {
  const slow = run("vi", 1.3).frames, last = slow.filter((f) => f.s === slow.at(-1).s);
  assert.ok(last.at(-1).t > last.at(-2).t, "still moving when a 30% slower voice ends");
  const fast = run("vi", 0.6);
  for (const s of fast.segs.slice(1)) {
    const mine = fast.frames.filter((f) => f.s.ch === s.ch && f.s.line === s.line);
    assert.ok(mine.at(-1).t > s.a, "reaches its own share: " + s.ch + "." + s.line);
  }
});

test("SKY-226: a seek lands on the sentence of that moment and the film goes on from there", () => {
  const segs = T.plan(starts, DUR, list, "vi");
  assert.equal(T.find(segs, starts, 0).ch, 0);
  assert.equal(T.find(segs, starts, 10).ch, 1);
  assert.deepEqual([T.find(segs, starts, 10).line, T.find(segs, starts, 29.9).line, T.find(segs, starts, 40).ch], [0, 3, 2]);
  const f = T.follower(), t0 = (segs[4].a + segs[4].b) / 2, s = T.find(segs, starts, t0);
  assert.equal(s, segs[4]);
  f.aim(s, t0, 6);
  let t = t0;
  for (let i = 0; i < 30; i++) t = f.step(t, 1 / 30);
  assert.ok(t > t0 && t < s.b);
  // seeking into the English half of a "both" sentence: the Vietnamese half plays from there to the end of the sentence
  const two = T.plan(starts, DUR, list, "both"), x = two[1].a + 0.1;
  f.aim(T.at(two, 0, 0, 0), x, 5);
  const y = f.step(x, 1);
  assert.ok(y > x && y <= two[0].end);
});

test("SKY-226: the engine takes other stories and can begin or go to a given sentence", () => {
  const scripts = { film: list.map((c, i) => ({ id: "c" + i, title: { vi: "a", en: "a" }, src: null, ...c })) };
  const engine = N.createEngine({ scripts });
  engine.start("film", "vi", 1, 2);
  assert.deepEqual([engine.state.index, engine.state.line, engine.state.text], [1, 2, list[1].vi[2]]);
  engine.togglePause();
  engine.goTo(2, 1);
  assert.deepEqual([engine.state.index, engine.state.line], [2, 1]);
  engine.goTo(0, 99);
  assert.equal(engine.state.line, 2, "clamped");
  engine.goTo(1);
  assert.equal(engine.state.line, 0);
  engine.stop();
});

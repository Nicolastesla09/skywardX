/* SKY-233: drag to seek and playback speed. The time line of a story, the engine's place on it, and the speed. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../assets/films/story-time.js");
const source = readFileSync(new URL("../assets/lab/narration.js", import.meta.url), "utf8");

const long = "x".repeat(140); // ten seconds of reading
const SCRIPTS = {
  demo: [0, 1, 2].map((c) => ({
    id: "c" + c, title: { vi: "Chương " + c, en: "Chapter " + c }, src: null,
    vi: [long, long], en: [long + long, long],
  })),
};

function rig({ voices } = {}) {
  let now = 0, id = 0;
  const timers = new Map();
  const setTimeout = (fn, ms) => { timers.set(++id, { at: now + ms, fn }); return id; };
  const clearTimeout = (i) => { timers.delete(i); };
  const tick = (ms) => {
    const end = now + ms;
    for (;;) {
      let next = null;
      for (const [i, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [i, t];
      if (!next) break;
      timers.delete(next[0]);
      now = next[1].at;
      next[1].fn();
    }
    now = end;
  };
  const spoken = [];
  const synth = voices && {
    speaking: false,
    getVoices: () => voices,
    speak(u) { this.speaking = true; spoken.push(u); },
    cancel() { this.speaking = false; },
  };
  function Utterance(text) { this.text = text; }
  const module = { exports: {} };
  new Function("module", "window", "setTimeout", "clearTimeout", "SpeechSynthesisUtterance", source)(
    module, { speechSynthesis: synth, LabNarrationScripts: SCRIPTS }, setTimeout, clearTimeout, voices ? Utterance : undefined);
  const chapters = [];
  const engine = module.exports.createEngine({ now: () => now, onChapter: (c) => chapters.push(c.id) });
  return { engine, tick, spoken, chapters, api: module.exports };
}
const VOICES = [{ lang: "vi-VN", name: "vi" }, { lang: "en-US", name: "en" }];
const api = rig().api;

test("SKY-233: the time line gives every sentence part its share, in order, with no holes", () => {
  for (const [mode, n] of [["vi", 6], ["en", 6], ["both", 12]]) {
    const tl = api.timeline(SCRIPTS.demo, mode);
    assert.equal(tl.parts.length, n, mode);
    assert.equal(tl.parts[0].a, 0);
    tl.parts.slice(1).forEach((p, i) => assert.equal(p.a, tl.parts[i].b));
    assert.equal(tl.total, tl.parts.at(-1).b);
  }
  const vi = api.timeline(SCRIPTS.demo, "vi");
  assert.ok(Math.abs(vi.total - (6 * 10 + 3 * 0.25 + 3 * 0.9)) < 1e-9, "reading time plus the pauses: " + vi.total);
  const both = api.timeline(SCRIPTS.demo, "both");
  assert.deepEqual(both.parts.slice(0, 3).map((p) => [p.index, p.line, p.part]), [[0, 0, 0], [0, 0, 1], [0, 1, 0]]);
  assert.ok(both.parts[1].b - both.parts[1].a > both.parts[0].b - both.parts[0].a, "the longer English sentence takes longer");
});

test("SKY-233: find gives the sentence at a second, clamped at both ends", () => {
  const tl = api.timeline(SCRIPTS.demo, "vi");
  assert.equal(api.find(tl, -5), tl.parts[0]);
  assert.equal(api.find(tl, 0), tl.parts[0]);
  assert.equal(api.find(tl, tl.parts[3].a), tl.parts[3]);
  assert.equal(api.find(tl, tl.parts[3].b - 0.001), tl.parts[3]);
  assert.equal(api.find(tl, 1e9), tl.parts.at(-1));
});

test("SKY-233: a stored speed that is not on the list reads as 1, and Vietnamese writes a decimal comma", () => {
  assert.deepEqual(api.RATES, [0.5, 0.75, 1, 1.25, 1.5, 2]);
  for (const bad of [null, undefined, "", "abc", "3", "1.1", "-1", "Infinity"]) assert.equal(api.rateOf(bad), 1, String(bad));
  assert.equal(api.rateOf("1.25"), 1.25);
  assert.equal(api.rateOf("0.5"), 0.5);
  assert.equal(api.rateLabel(1.25, "vi"), "1,25×");
  assert.equal(api.rateLabel(1.25, "en"), "1.25×");
  assert.equal(api.rateLabel(1, "vi"), "1×");
  assert.equal(api.clock(0), "0:00");
  assert.equal(api.clock(65.9), "1:05");
});

test("SKY-233: the position moves smoothly, never back, never past the sentence, and keeps still while paused", () => {
  const r = rig({ voices: VOICES }), tl = r.api.timeline(SCRIPTS.demo, "vi");
  r.engine.start("demo", "vi");
  assert.equal(r.engine.position(), 0);
  let last = 0;
  for (let i = 0; i < 60; i++) { // a voice that takes much longer than the guess
    r.tick(200);
    const p = r.engine.position();
    assert.ok(p >= last && p < tl.parts[0].b, "step " + i + " " + p);
    if (i < 45) assert.ok(p > last, "it moves " + i);
    last = p;
  }
  r.spoken.at(-1).onend(); r.tick(250);
  assert.equal(r.engine.state.line, 1);
  assert.ok(Math.abs(r.engine.position() - tl.parts[1].a) < 1e-6);
  r.tick(4000);
  const held = r.engine.position();
  assert.ok(Math.abs(held - tl.parts[1].a - 4) < 1e-6, "four seconds in: " + held);
  r.engine.togglePause(); r.tick(30000);
  assert.equal(r.engine.position(), held, "still while paused");
  r.engine.togglePause(); // the sentence is said again, the line does not jump back
  assert.equal(r.engine.position(), held);
  r.tick(1000);
  assert.ok(r.engine.position() > held);
});

test("SKY-233: the position runs with the speed", () => {
  for (const rate of [0.5, 2]) {
    const r = rig();
    r.engine.setRate(rate);
    r.engine.start("demo", "vi");
    r.tick(3000);
    assert.ok(Math.abs(r.engine.position() - 3 * rate) < 1e-6, rate + ": " + r.engine.position());
  }
});

test("SKY-233: the speed scales the voice, the reading timer, the pauses and the watchdog", () => {
  const read = rig();
  read.engine.setRate(2);
  assert.equal(read.engine.state.rate, 2);
  read.engine.start("demo", "vi");
  read.tick(5000 + 124); assert.equal(read.engine.state.line, 0);
  read.tick(1); assert.equal(read.engine.state.line, 1, "half the reading time and half the pause");
  read.tick(5000 + 449); assert.equal(read.engine.state.index, 0);
  read.tick(1); assert.equal(read.engine.state.index, 1);

  const voice = rig({ voices: VOICES });
  voice.engine.setRate(1.5);
  voice.engine.start("demo", "both");
  assert.ok(Math.abs(voice.spoken[0].rate - 0.96 * 1.5) < 1e-9);
  voice.spoken[0].onend(); voice.tick(167);
  assert.ok(Math.abs(voice.spoken[1].rate - 0.95 * 1.5) < 1e-9);
  const dog = rig({ voices: VOICES }), estimate = (long.length / 11 + 4) * 1000 / 2;
  dog.engine.setRate(2);
  dog.engine.start("demo", "vi");
  dog.tick(estimate * 3 + 130);
  assert.equal(dog.engine.state.line, 1, "gave up after three faster estimates");
});

test("SKY-233: a change of speed says the same sentence again; paused stays paused", () => {
  const r = rig({ voices: VOICES });
  r.engine.start("demo", "vi");
  r.tick(2000);
  r.engine.setRate(1.5);
  assert.deepEqual([r.spoken.length, r.spoken[1].text, r.engine.state.line], [2, r.spoken[0].text, 0]);
  r.engine.setRate(1.5);
  assert.equal(r.spoken.length, 2, "no change, nothing said again");
  r.engine.togglePause();
  r.engine.setRate(2);
  assert.deepEqual([r.spoken.length, r.engine.state.paused, r.engine.state.rate], [2, true, 2]);
  r.engine.togglePause();
  assert.ok(Math.abs(r.spoken.at(-1).rate - 1.92) < 1e-9);
  // in the pause between two sentences the finished one is not said again
  r.spoken.at(-1).onend();
  const n = r.spoken.length;
  r.engine.setRate(1);
  assert.equal(r.spoken.length, n);
  r.tick(250);
  assert.deepEqual([r.spoken.length, r.engine.state.line], [n + 1, 1]);
});

test("SKY-233: holding for a drag is silent; letting go says one sentence", () => {
  const r = rig({ voices: VOICES });
  r.engine.start("demo", "both");
  r.tick(1000);
  r.engine.hold();
  const n = r.spoken.length, p = r.engine.position();
  r.tick(120000);
  assert.deepEqual([r.spoken.length, r.engine.state.index, r.engine.position()], [n, 0, p]);
  r.engine.release();
  assert.equal(r.spoken.length, n + 1);
  r.engine.hold();
  r.engine.goTo(2, 1, 1);
  assert.deepEqual([r.spoken.length, r.engine.state.index, r.engine.state.line, r.engine.state.part, r.spoken.at(-1).text], [n + 2, 2, 1, 1, long]);
  const tl = r.api.timeline(SCRIPTS.demo, "both");
  assert.ok(Math.abs(r.engine.position() - tl.parts.at(-1).a) < 1e-6);
  r.engine.togglePause();
  r.engine.hold(); r.engine.goTo(1, 0, 9);
  assert.deepEqual([r.spoken.length, r.engine.state.paused, r.engine.state.part], [n + 2, true, 1], "stays paused; the part is clamped");
  r.engine.release();
  assert.equal(r.spoken.length, n + 2);
});

test("SKY-233: film time at twice the speed is twice as fast, with the story and without it", () => {
  assert.equal(T.tick(10, 0.5, 1, null, 100), 10.5);
  assert.equal(T.tick(10, 0.5, 2, null, 100), 11);
  assert.equal(T.tick(99.9, 0.5, 2, null, 100), 100);
  const seg = { a: 0, b: 30, end: 30 };
  const run = (rate) => { const f = T.follower(); f.aim(seg, 0, 10); let t = 0; for (let i = 0; i < 100; i++) t = T.tick(t, 1 / 50, rate, f, 100); return [t, f.elapsed]; };
  const [one, e1] = run(1), [two, e2] = run(2);
  assert.ok(Math.abs(two / one - 2) < 0.02, one + " " + two);
  assert.ok(Math.abs(e2 - 2 * e1) < 1e-9, "the voice's pace is learnt with the speed counted in");
});

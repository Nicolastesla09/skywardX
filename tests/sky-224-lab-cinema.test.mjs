import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../assets/lab/narration.js", import.meta.url), "utf8");

const SCRIPTS = {
  demo: [0, 1, 2].map((c) => ({
    id: "c" + c, cam: "cam" + c,
    title: { vi: "Chương " + c, en: "Chapter " + c }, src: { vi: "Sách " + c, en: "Book " + c },
    vi: [0, 1, 2].map((s) => `câu ${c}.${s}`), en: [0, 1, 2].map((s) => `line ${c}.${s}`),
  })),
};

// The engine on a fake clock and, when `voices` is given, a fake speech synthesiser.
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
    speaking: false, cancels: 0,
    getVoices: () => voices,
    speak(u) { this.speaking = true; spoken.push(u); },
    cancel() { this.speaking = false; this.cancels++; },
  };
  const end = () => { synth.speaking = false; spoken.at(-1).onend(); };
  function Utterance(text) { this.text = text; }
  const module = { exports: {} };
  new Function("module", "window", "setTimeout", "clearTimeout", "SpeechSynthesisUtterance", source)(
    module, { speechSynthesis: synth, LabNarrationScripts: SCRIPTS }, setTimeout, clearTimeout, voices ? Utterance : undefined);
  const states = [], chapters = [];
  const engine = module.exports.createEngine({ onState: (s) => states.push(s), onChapter: (c) => chapters.push(c.id) });
  return { engine, tick, spoken, synth, end, states, chapters, api: module.exports };
}
const VOICES = [{ lang: "vi-VN", name: "vi" }, { lang: "en-US", name: "en" }];
const READ = 2200, GAP = 250, CHAPTER_GAP = 900;

test("SKY-224: without a voice it reads on a timer, sentence by sentence, then chapter by chapter", () => {
  const r = rig();
  r.engine.start("demo", "vi");
  let s = r.engine.state;
  assert.deepEqual([s.index, s.line, s.lines, s.total, s.text, s.speech], [0, 0, 3, 3, "câu 0.0", false]);
  assert.deepEqual([s.title.en, s.src.vi, s.textVi, s.textEn], ["Chapter 0", "Sách 0", "câu 0.0", "line 0.0"]);
  r.tick(READ + GAP - 1); assert.equal(r.engine.state.line, 0);
  r.tick(1); assert.equal(r.engine.state.text, "câu 0.1");
  r.tick(2 * (READ + GAP)); // third sentence, then the longer chapter pause
  assert.equal(r.engine.state.index, 0);
  r.tick(CHAPTER_GAP - GAP); assert.deepEqual([r.engine.state.index, r.engine.state.line], [1, 0]);
  assert.deepEqual(r.chapters, ["c0", "c1"]);
  r.tick(60000);
  assert.equal(r.engine.state.active, false);
  assert.deepEqual(r.chapters, ["c0", "c1", "c2"]);
});

test("SKY-224: both languages speak vi then en for each sentence, one utterance each", () => {
  const r = rig({ voices: VOICES });
  r.engine.start("demo", "both");
  for (let i = 0; i < 4; i++) { r.end(); r.tick(GAP); }
  assert.deepEqual(r.spoken.map((u) => u.text), ["câu 0.0", "line 0.0", "câu 0.1", "line 0.1", "câu 0.2"]);
  assert.deepEqual([r.engine.state.textVi, r.engine.state.textEn, r.engine.state.speakingLang], ["câu 0.2", "line 0.2", "vi"]);
});

test("SKY-224: pause and resume stay on the sentence and do not replay the chapter's scene", () => {
  const r = rig();
  r.engine.start("demo", "vi");
  r.tick(READ + GAP);
  r.engine.togglePause();
  r.tick(60000);
  assert.deepEqual([r.engine.state.paused, r.engine.state.line], [true, 1]);
  r.engine.togglePause();
  assert.equal(r.engine.state.text, "câu 0.1");
  r.engine.setMode("en");
  assert.equal(r.engine.state.text, "line 0.1");
  assert.deepEqual(r.chapters, ["c0"]);
});

test("SKY-224: next, prev and goTo move between chapters, playing or paused", () => {
  const r = rig();
  r.engine.start("demo", "vi");
  r.engine.next(); assert.equal(r.engine.state.text, "câu 1.0");
  r.tick(READ + GAP);
  r.engine.prev(); assert.deepEqual([r.engine.state.index, r.engine.state.line], [1, 0], "first back to the start of this chapter");
  r.engine.prev(); assert.equal(r.engine.state.index, 0);
  r.engine.togglePause();
  r.engine.goTo(2);
  assert.deepEqual([r.engine.state.paused, r.engine.state.text, r.states.at(-1).text], [true, "câu 2.0", "câu 2.0"]);
  r.tick(60000); assert.equal(r.engine.state.line, 0, "stays paused");
  r.engine.next(); assert.equal(r.engine.state.index, 2, "nothing after the last chapter");
  r.engine.goTo(9); r.engine.goTo(-1); assert.equal(r.engine.state.index, 2);
  assert.deepEqual(r.chapters, ["c0", "c1", "c1", "c0", "c2"]);
});

test("SKY-224: muting mid-sentence carries on with a reading timer; unmuting speaks the sentence again", () => {
  const r = rig({ voices: VOICES });
  r.engine.start("demo", "vi");
  r.end(); r.tick(GAP);
  r.engine.setMuted(true);
  assert.deepEqual([r.synth.speaking, r.engine.state.text, r.engine.state.speech], [false, "câu 0.1", false]);
  r.tick(READ + GAP); assert.equal(r.engine.state.text, "câu 0.2");
  r.engine.setMuted(false);
  assert.equal(r.spoken.at(-1).text, "câu 0.2");
  assert.equal(r.engine.state.speech, true);
});

test("SKY-224: the watchdog never cuts a sentence still being spoken, but gives up after three estimates", () => {
  const r = rig({ voices: VOICES });
  const estimate = ("câu 0.0".length / 11 + 4) * 1000;
  r.engine.start("demo", "vi");
  r.tick(estimate * 2.5);
  assert.deepEqual([r.engine.state.line, r.synth.speaking], [0, true]);
  r.tick(estimate * 0.5 + GAP + 5);
  assert.equal(r.engine.state.line, 1);

  const silent = rig({ voices: VOICES }); // onend never fires and nothing is being said
  silent.engine.start("demo", "vi");
  silent.synth.speaking = false;
  silent.tick(estimate + GAP + 5);
  assert.equal(silent.engine.state.line, 1);
});

test("SKY-224: a voice for one language only reads the other on the timer", () => {
  const r = rig({ voices: [VOICES[1]] });
  r.engine.start("demo", "both");
  assert.equal(r.spoken.length, 0);
  r.tick(READ + GAP);
  assert.equal(r.spoken.at(-1).text, "line 0.0");
});

test("SKY-224: lab.html has the full view, the subtitle player and loads the scripts before the engine", () => {
  const html = readFileSync(new URL("../lab.html", import.meta.url), "utf8");
  for (const id of ["btn-full", "full-exit", "btn-more", "exp-title", "nar-title", "nar-text", "nar-text2", "nar-src", "nar-progress", "nar-prev", "nar-pause", "nar-next", "nar-lang", "nar-mute", "nar-close"]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.ok(html.indexOf("narration-scripts.js") > 0 && html.indexOf("narration-scripts.js") < html.indexOf("assets/lab/narration.js"));
});

test("SKY-224: a story chapter flies without leaving its place, at the speed the sentence is about", () => {
  const load = (file, win) => {
    const module = { exports: {} };
    new Function("module", "window", readFileSync(new URL("../assets/lab/" + file, import.meta.url), "utf8"))(module, win);
    return module.exports;
  };
  const P = load("physics.js", undefined);
  const F = load("cosmos-flight.js", { LabPhysics: P });

  const st = { u: F.controlFor("beta", 0.9), mode: "cruise", flying: true, hold: true, logD: 2, distLy: 100, shipSec: 0, earthSec: 0 };
  const sp = P.speedFromControl(st.u);
  for (let i = 0; i < 1000; i++) F.advanceFlight(st, 0.05, sp); // fifty seconds
  assert.deepEqual([st.logD, st.distLy], [2, 100]);
  assert.ok(Math.abs(st.earthSec / st.shipSec - 1 / Math.sqrt(1 - 0.81)) < 1e-3, "the clocks part by gamma");
  st.hold = false;
  F.advanceFlight(st, 1, sp);
  assert.ok(st.logD > 2, "released, it travels on");

  for (const mach of [0.8, 1.1]) assert.ok(Math.abs(P.speedFromControl(F.controlFor("mach", mach)).mach - mach) < 1e-6);
  assert.deepEqual([F.storySpeed("mach", 0, 6), F.storySpeed("mach", 5, 6)], [0.8, 1.1]);
  assert.deepEqual([F.storySpeed("nearc", 0, 7), F.storySpeed("nearc", 6, 7).toFixed(2)], [0.9, "0.99"]);
});

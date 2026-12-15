import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SkyStory = require("../assets/story-player.js");

function fakeSynth(voices) {
  const s = { spoken: [], cancels: 0, voices };
  s.getVoices = () => s.voices;
  s.speak = (u) => { s.spoken.push(u.text); s.cur = u; };
  s.cancel = () => { s.cancels++; };
  return s;
}
function Utt(text) { this.text = text; }
const timers = () => {
  const q = [];
  return { q, st: (f, ms) => { q.push(f); return q.length; }, ct: () => {} };
};

test("switching to text only mid-guide stops speech and keeps the caption going", () => {
  const synth = fakeSynth([{ name: "Linh", lang: "vi-VN", localService: true }]);
  const tm = timers();
  const caps = [];
  const P = SkyStory.createPlayer({ synth, Utt, setTimeout: tm.st, clearTimeout: tm.ct, onCaption: (i, t) => caps.push(t) });
  P.play(["Câu một.", "Câu hai."], { lang: "vi" });
  assert.equal(P.state, "playing");
  assert.deepEqual(synth.spoken, ["Câu một."]);
  P.setCaptionsOnly(true);
  assert.equal(P.captionsOnly, true);
  assert.equal(P.state, "captions", "keeps going as captions");
  assert.ok(synth.cancels >= 1, "speech cancelled");
  assert.equal(caps[caps.length - 1], "Câu một.", "the same sentence is shown again, not skipped");
  P.setCaptionsOnly(false);
  assert.equal(P.captionsOnly, false);
  assert.equal(P.state, "playing");
  assert.equal(synth.spoken[synth.spoken.length - 1], "Câu một.", "speech resumes at the current sentence");
});

test("text-only stays chosen for the next guide, and never asks for a voice", () => {
  const synth = fakeSynth([{ name: "Linh", lang: "vi-VN" }]);
  const tm = timers();
  const P = SkyStory.createPlayer({ synth, Utt, setTimeout: tm.st, clearTimeout: tm.ct });
  P.setCaptionsOnly(true);
  P.play(["Một.", "Hai."], { lang: "vi" });
  assert.equal(P.state, "captions");
  assert.deepEqual(synth.spoken, []);
});

test("unmuting on a device with no voice for the language stays on captions", () => {
  const synth = fakeSynth([{ name: "Sam", lang: "en-US" }]);
  const tm = timers();
  const notices = [];
  const P = SkyStory.createPlayer({ synth, Utt, setTimeout: tm.st, clearTimeout: tm.ct, onNotice: (k) => notices.push(k) });
  P.setCaptionsOnly(true);
  P.play(["Một."], { lang: "vi" });
  P.setCaptionsOnly(false);
  assert.equal(P.captionsOnly, true);
  assert.deepEqual(notices, ["storyNoVoice"]);
});

test("better voices win: natural/neural/enhanced over a plain default", () => {
  const voices = [
    { name: "Google tiếng Việt", lang: "vi-VN", default: true },
    { name: "Microsoft HoaiMy Online (Natural) - Vietnamese (Vietnam)", lang: "vi-VN" },
  ];
  assert.match(SkyStory.pickVoice(voices, "vi").name, /Natural/);
  const en = [
    { name: "Samantha", lang: "en-US", localService: true, default: true },
    { name: "Samantha (Enhanced)", lang: "en-US", localService: true },
  ];
  assert.match(SkyStory.pickVoice(en, "en").name, /Enhanced/);
  // the user's own choice still beats quality
  assert.equal(SkyStory.pickVoice(voices, "vi", "Google tiếng Việt").name, "Google tiếng Việt");
  // robotic novelty voices are avoided when anything else exists
  const mac = [{ name: "Zarvox", lang: "en-US", localService: true, default: true }, { name: "Alex", lang: "en-US", localService: true }];
  assert.equal(SkyStory.pickVoice(mac, "en").name, "Alex");
});

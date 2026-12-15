import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SkyStory = require("../assets/story-player.js");

function Utt(text) { this.text = text; }
const timers = () => { const q = []; return { q, st: (f) => { q.push(f); return q.length; }, ct: () => {} }; };
function fakeSynth(voices) {
  const s = { spoken: [], cancels: 0, voices };
  s.getVoices = () => s.voices; s.speak = (u) => s.spoken.push(u.text); s.cancel = () => s.cancels++;
  return s;
}
// a minimal HTMLAudioElement; audios(log) lists the ones made for that log
const AUD = new Map();
const audios = (log) => AUD.get(log);
function audioFactory(log, { reject = null } = {}) {
  AUD.set(log, []);
  return (src) => {
    const a = { src, paused: true, playbackRate: 1, onended: null, onerror: null };
    a.play = () => { log.push(src); a.paused = false; return reject ? Promise.reject(reject) : Promise.resolve(); };
    a.pause = () => { a.paused = true; log.push("pause"); };
    AUD.get(log).push(a);
    return a;
  };
}
const flush = () => new Promise((r) => setImmediate(r));

test("clipKey is stable, depends on language and text", () => {
  const a = SkyStory.clipKey("vi", "Xin chào.");
  assert.match(a, /^vi-[0-9a-f]{8}$/);
  assert.equal(a, SkyStory.clipKey("vi", "Xin chào."));
  assert.notEqual(a, SkyStory.clipKey("en", "Xin chào."));
  assert.notEqual(a, SkyStory.clipKey("vi", "Xin chào!"));
});

test("a recorded sentence plays its clip, even with no device voice, then the next one", async () => {
  const synth = fakeSynth([]);           // no voices at all
  const tm = timers(); const log = []; const notices = [];
  const clips = { "Một.": "a.mp3", "Hai.": "b.mp3" };
  const P = SkyStory.createPlayer({ synth, Utt, setTimeout: tm.st, clearTimeout: tm.ct, onNotice: (k) => notices.push(k),
    clipFor: (t) => clips[t] || null, makeAudio: audioFactory(log) });
  P.play(["Một.", "Hai."], { lang: "vi" });
  assert.equal(P.state, "playing");
  assert.deepEqual(log, ["a.mp3"]);
  audios(log)[0].onended();
  assert.deepEqual(log, ["a.mp3", "b.mp3"]);
  audios(log)[1].onended();
  assert.equal(P.state, "idle");
  assert.deepEqual(synth.spoken, []);
  assert.deepEqual(notices, [], "no 'no voice' warning when everything is recorded");
});

test("a long sentence split into chunks still plays one clip, once", () => {
  const long = "Đây là một câu rất dài, " + "có nhiều phần, ".repeat(20) + "kết thúc ở đây.";
  const tm = timers(); const log = [];
  const P = SkyStory.createPlayer({ synth: fakeSynth([]), Utt, setTimeout: tm.st, clearTimeout: tm.ct, maxChunk: 60,
    clipFor: (t) => (t === long ? "long.mp3" : null), makeAudio: audioFactory(log) });
  P.play([long], { lang: "vi" });
  assert.ok(P.queue.length > 1);
  audios(log)[0].onended();
  assert.equal(P.state, "idle");
  assert.deepEqual(log, ["long.mp3"]);
});

test("pause stops the clip and resume replays the sentence; mute shows text only", () => {
  const tm = timers(); const log = [];
  const P = SkyStory.createPlayer({ synth: fakeSynth([]), Utt, setTimeout: tm.st, clearTimeout: tm.ct,
    clipFor: (t) => t + ".mp3", makeAudio: audioFactory(log) });
  P.play(["Một", "Hai"], { lang: "vi" });
  P.pause();
  assert.equal(P.state, "paused");
  assert.ok(log.includes("pause"));
  P.resume();
  assert.equal(log[log.length - 1], "Một.mp3");
  P.setCaptionsOnly(true);
  assert.equal(P.state, "captions");
  P.stop();
  assert.equal(P.state, "idle");
});

test("a sentence without a clip falls back to the device voice", () => {
  const synth = fakeSynth([{ name: "Linh", lang: "vi-VN" }]);
  const tm = timers(); const log = [];
  const P = SkyStory.createPlayer({ synth, Utt, setTimeout: tm.st, clearTimeout: tm.ct,
    clipFor: (t) => (t === "Một." ? "a.mp3" : null), makeAudio: audioFactory(log) });
  P.play(["Một.", "Hai."], { lang: "vi" });
  audios(log)[0].onended();
  assert.deepEqual(synth.spoken, ["Hai."]);
});

test("a blocked or broken clip: autoplay block pauses; a load error falls back", async () => {
  const tm = timers(); const log = []; const notices = [];
  const P = SkyStory.createPlayer({ synth: fakeSynth([]), Utt, setTimeout: tm.st, clearTimeout: tm.ct, onNotice: (k) => notices.push(k),
    clipFor: () => "a.mp3", makeAudio: audioFactory(log, { reject: { name: "NotAllowedError" } }) });
  P.play(["Một."], { lang: "vi" });
  await flush();
  assert.equal(P.state, "paused");
  assert.deepEqual(notices, ["storyTapToHear"]);

  const log2 = []; const tm2 = timers();
  const Q = SkyStory.createPlayer({ synth: fakeSynth([]), Utt, setTimeout: tm2.st, clearTimeout: tm2.ct,
    clipFor: () => "missing.mp3", makeAudio: audioFactory(log2) });
  Q.play(["Một."], { lang: "vi" });
  audios(log2)[0].onerror();
  assert.equal(Q.state, "captions", "no voice on the device either: the text still shows");
});

test("the clip manifest only lists clips that exist, for sentences a guide still speaks", async () => {
  const fs = await import("node:fs");
  const dir = new URL("../assets/audio/guides/", import.meta.url);
  const w = {};
  new Function("window", fs.readFileSync(new URL("manifest.js", dir), "utf8"))(w);
  const M = w.SkyGuideClips;
  assert.equal(M.v, 1);
  const { clipList } = await import("../tools/gen-guide-audio.mjs");
  const want = new Set(clipList().map((c) => c.key));
  assert.ok(want.size > 100);
  for (const k of Object.keys(M.clips)) {
    assert.ok(want.has(k), `${k} is not spoken by any guide (run tools/gen-guide-audio.mjs --prune)`);
    assert.ok(fs.existsSync(new URL(k + ".mp3", dir)), `${k}.mp3 is missing`);
  }
});

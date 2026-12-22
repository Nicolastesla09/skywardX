import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { clipList, loadStories, loadTopics, manifestText, sayText } from "../tools/gen-story-audio.mjs";

const require = createRequire(import.meta.url);
const S = require("../assets/story-player.js");
function Utt(text) { this.text = text; }

test("SKY-115: numbers and names are written out the way they are spoken", () => {
  assert.equal(sayText("cách 26.700 năm, 380.000 năm, 4,6 tỉ", "vi"), "cách 26700 năm, 380 nghìn năm, 4 phẩy 6 tỉ");
  assert.equal(sayText("sao G2V, M87, NGC 7000", "vi"), "sao G 2 V, M 87, NGC 7000");
  assert.equal(sayText("about 5,772 kelvin at 4.6 billion", "en"), "about 5772 kelvin at 4.6 billion");
});

test("SKY-115: every topic has a story in both languages, and each fixed sentence is on the recording list", () => {
  const X = loadStories(), keys = new Set(clipList().map((c) => c.key));
  assert.ok(loadTopics().length >= 34);
  for (const t of loadTopics()) for (const l of ["vi", "en"]) {
    assert.ok(X.topics[t.id]?.[l]?.length >= 8, `${t.id}/${l}`);
    for (const s of X.topics[t.id][l]) if (!/\{\w+\}/.test(s)) assert.ok(keys.has(S.clipKey(l, s)), s);
  }
});

test("SKY-115: the manifest only lists clips that exist, and unpacks to their names", () => {
  assert.match(manifestText(["vi-00000001", "en-0000000a"]), /"vi":"00000001","en":"0000000a"/);
  const w = {};
  new Function("window", readFileSync("assets/audio/stories/manifest.js", "utf8"))(w);
  for (const l of ["vi", "en"]) {
    const s = w.SkyStoryClips[l];
    assert.equal(s.length % 8, 0);
    for (let i = 0; i < s.length; i += 8) assert.ok(existsSync(`assets/audio/stories/${l}-${s.slice(i, i + 8)}.mp3`), `${l}-${s.slice(i, i + 8)}`);
  }
});

test("SKY-115: with no device voice a recorded story plays through, passing over its live sentence without a warning", () => {
  const log = [], notes = [], made = [];
  const P = S.createPlayer({ synth: { getVoices: () => [{ lang: "fr-FR", name: "x" }], speak() {}, cancel() {} }, Utt, setTimeout: () => 0, clearTimeout() {},
    onNotice: (k) => notes.push(k), clipFor: (t) => (/^live/.test(t) ? null : t + ".mp3"),
    makeAudio: (src) => { const a = { src, play() { log.push(src); return Promise.resolve(); }, pause() {} }; made.push(a); return a; } });
  P.play(["one", "live 12 min", "two"], { lang: "vi" });
  made[0].onended();
  assert.deepEqual(log, ["one.mp3", "two.mp3"]);
  made[1].onended();
  assert.equal(P.state, "idle");
  assert.deepEqual(notes, []);
});

test("SKY-115: a story with nothing recorded still says why it is silent", () => {
  const notes = [];
  const P = S.createPlayer({ synth: { getVoices: () => [{ lang: "fr-FR", name: "x" }], speak() {}, cancel() {} }, Utt, setTimeout: () => 0, clearTimeout() {}, onNotice: (k) => notes.push(k), clipFor: () => null, makeAudio: () => null });
  P.play(["a", "b"], { lang: "vi" });
  assert.equal(P.state, "captions");
  assert.deepEqual(notes, ["storyNoVoice"]);
});

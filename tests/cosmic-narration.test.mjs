import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { clipList } from "../tools/gen-guide-audio.mjs";

const require = createRequire(import.meta.url);
const N = require("../app/astronomy/cosmic-narration.js");
const C = require("../app/astronomy/cosmic-history.js");
const S = require("../assets/story-player.js");

test("every epoch has two or three spoken sentences in both languages", () => {
  for (const e of C.EPOCHS) for (const l of ["vi", "en"]) {
    const s = N.sentences(e.id, l);
    assert.ok(s.length >= 2 && s.length <= 3, `${e.id}/${l}: ${s.length}`);
  }
  assert.deepEqual(Object.keys(N.TEXT).sort(), C.EPOCHS.map((e) => e.id).sort());
});

test("written for the ear: no superscripts, powers or bare symbols", () => {
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺^~≈≥≤×%°☉·–—]|(?<!\p{L})(K|z|AU|km)(?!\p{L})|\d[.,]\d{3}\b/u;
  for (const c of N.allSentences()) assert.ok(!bad.test(c.text), c.text);
});

test("hypotheses and estimates are spoken as such", () => {
  for (const e of C.EPOCHS.filter((x) => x.hypo || x.approx)) {
    assert.match(N.sentences(e.id, "vi").join(" "), /giả thuyết|ước tính/i, e.id);
    assert.match(N.sentences(e.id, "en").join(" "), /hypothes|estimate/i, e.id);
  }
});

test("the opening says it was not an explosion into empty space", () => {
  assert.match(N.intro("vi").join(" "), /không phải .*vụ nổ.*giãn/);
  assert.match(N.intro("en").join(" "), /not an explosion/i);
  assert.equal(N.script("planck", "vi", true)[0], N.intro("vi")[0]);
  assert.equal(N.script("cmb", "vi", false)[0], N.sentences("cmb", "vi")[0]);
});

test("the recorder lists the narration, so clips can be made with Piper", () => {
  const keys = new Set(clipList().map((c) => c.key));
  for (const c of N.allSentences()) assert.ok(keys.has(S.clipKey(c.lang, c.text)), c.text);
});

test("the narrator cuts the old epoch, waits 400 ms after a jump, and reports busy", () => {
  const q = [], calls = [];
  const player = { state: "idle", play(s, o) { calls.push(["play", s[0], o.lang]); this.state = "playing"; }, stop() { calls.push(["stop"]); this.state = "idle"; } };
  const n = N.createNarrator({ player, setTimeout: (f, ms) => { q.push({ f, ms }); return q.length; }, clearTimeout: (h) => { q[h - 1].f = null; } });
  n.show("planck", "vi", {});
  assert.equal(calls.filter((c) => c[0] === "play").length, 1);
  assert.equal(calls.at(-1)[1], N.intro("vi")[0]);
  assert.ok(n.busy());
  n.show("cmb", "vi", { jump: true });
  assert.equal(calls.at(-1)[0], "stop");
  assert.equal(q.at(-1).ms, 400);
  assert.ok(n.busy(), "waiting counts as busy");
  n.show("sun", "vi", { jump: true });
  q.forEach((t) => t.f && t.f());
  assert.equal(calls.at(-1)[1], N.sentences("sun", "vi")[0]);
  assert.equal(calls.filter((c) => c[0] === "play").length, 2);
  n.stop();
  assert.ok(!n.busy());
});

// SKY-134: the microphone adapter, against a fake browser recogniser and a fake Capacitor plugin.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const I = createRequire(import.meta.url)("../app/ui/voice-input.js");
const tick = () => new Promise((r) => setImmediate(r));

function clock() {
  let now = 0, id = 0;
  const q = new Map();
  return {
    setTimeout: (fn, ms) => { q.set(++id, { fn, at: now + ms }); return id; },
    clearTimeout: (i) => { q.delete(i); },
    run(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...q].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        q.delete(next[0]); now = next[1].at; next[1].fn();
      }
      now = end;
    },
    pending: () => q.size,
  };
}
function fakeWeb(opts = {}) {
  const made = [];
  class Rec {
    constructor() { made.push(this); this.calls = []; }
    start() { if (opts.throws) throw Object.assign(new Error("already started"), { name: "InvalidStateError" }); this.calls.push("start"); }
    stop() { this.calls.push("stop"); }
    abort() { this.calls.push("abort"); }
    say(list) { this.onresult && this.onresult({ results: list.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: !!f })) }); }
    fail(error) { this.onerror && this.onerror({ error }); this.onend && this.onend(); }
    finish() { this.onend && this.onend(); }
  }
  return { made, Rec };
}
function setup(env) {
  const c = clock(), log = [];
  let silenced = 0;
  const v = I.create({ setTimeout: c.setTimeout, clearTimeout: c.clearTimeout, stopSpeech: () => silenced++, ...env });
  for (const type of ["partial", "final", "error", "end"]) v.on(type, (d) => log.push([type, d]));
  return { v, c, log, types: () => log.map((x) => x[0]), of: (t) => log.filter((x) => x[0] === t).map((x) => x[1]), silenced: () => silenced };
}
const web = (o, extra) => { const f = fakeWeb(o); return { ...setup({ window: { webkitSpeechRecognition: f.Rec, ...extra } }), made: f.made }; };

test("web: partial, then final, then end; app speech is stopped first", () => {
  const t = web();
  assert.equal(t.v.engine(), "web");
  assert.equal(t.v.available(), true);
  assert.equal(t.v.start({ lang: "vi" }), true);
  assert.equal(t.silenced(), 1);
  const r = t.made[0];
  assert.equal(r.lang, "vi-VN");
  assert.equal(r.interimResults, true);
  assert.equal(r.continuous, false);
  r.say([["bay tới", false]]);
  r.say([["bay tới sao Hỏa", true]]);
  r.finish();
  assert.deepEqual(t.types(), ["partial", "partial", "final", "end"]);
  assert.equal(t.of("final")[0].text, "bay tới sao Hỏa");
  assert.equal(t.of("final")[0].lang, "vi");
  assert.equal(t.v.listening(), false);
  assert.equal(t.c.pending(), 0);
});

for (const [error, code] of [["not-allowed", "denied"], ["service-not-allowed", "unsupported"], ["network", "network"], ["no-speech", "no-speech"], ["audio-capture", "no-mic"], ["language-not-supported", "language"], ["weird", "unknown"]]) {
  test(`web: ${error} → ${code}, with a message in both languages`, () => {
    const t = web();
    t.v.start({ lang: "en" });
    t.made[0].fail(error);
    assert.deepEqual(t.types(), ["error", "end"]);
    assert.equal(t.of("error")[0].code, code);
    assert.equal(t.of("error")[0].message, I.message(code, "en"));
    assert.notEqual(I.message(code, "vi"), I.message(code, "en"));
    assert.equal(t.v.listening(), false);
  });
}

test("web: an end with nothing heard is no-speech", () => {
  const t = web();
  t.v.start({ lang: "vi" });
  t.made[0].finish();
  assert.equal(t.of("error")[0].code, "no-speech");
});

test("unsupported browser says so", () => {
  const t = setup({ window: {} });
  assert.equal(t.v.engine(), "none");
  assert.equal(t.v.available(), false);
  assert.equal(t.v.start({ lang: "vi" }), false);
  assert.deepEqual(t.types(), ["error", "end"]);
  assert.equal(t.of("error")[0].code, "unsupported");
});

test("web: a second start while listening is ignored", () => {
  const t = web();
  t.v.start({ lang: "vi" });
  assert.equal(t.v.start({ lang: "vi" }), false);
  assert.equal(t.made.length, 1);
});

test("web: start() throwing is reported as busy and leaves it idle", () => {
  const t = web({ throws: true });
  t.v.start({ lang: "vi" });
  assert.equal(t.of("error")[0].code, "busy");
  assert.equal(t.v.listening(), false);
});

test("web: stop while listening keeps what was heard, and is not an error", () => {
  const t = web();
  t.v.start({ lang: "vi" });
  t.made[0].say([["phóng to", false]]);
  t.v.stop();
  assert.deepEqual(t.made[0].calls, ["start", "stop"]);
  t.made[0].finish();
  assert.deepEqual(t.types(), ["partial", "final", "end"]);
  const u = web();
  u.v.start({ lang: "vi" });
  u.v.stop();
  u.c.run(3000);   // the browser never fired onend
  assert.deepEqual(u.types(), ["end"]);
  assert.equal(u.v.listening(), false);
  u.v.stop();
  assert.deepEqual(u.types(), ["end"]);
});

test("web: switching language restarts without leaking the old session", () => {
  const t = web();
  t.v.start({ lang: "vi" });
  const old = t.made[0], lateResult = old.onresult;
  assert.equal(t.v.setLang("en"), true);
  assert.ok(old.calls.includes("abort"));
  assert.equal(old.onresult, null);
  lateResult({ results: [Object.assign([{ transcript: "cũ" }], { isFinal: true })] });
  t.c.run(300);
  assert.equal(t.made[1].lang, "en-US");
  assert.deepEqual(t.types(), []);
  t.made[1].say([["zoom in", true]]);
  t.made[1].finish();
  assert.equal(t.of("final")[0].lang, "en");
});

test("web: a recogniser that never ends is closed after the time limit", () => {
  const t = web();
  t.v.start({ lang: "vi" });
  t.c.run(20000);
  assert.deepEqual(t.types(), ["error", "end"]);
  assert.ok(t.made[0].calls.includes("abort"));
});

/* ---- Capacitor plugin ---- */
/* Mirrors @capacitor-community/speech-recognition 8 on Android (read from its source): start() with partialResults answers
   at once with no data; the microphone flag turns on with it and off when Android ends or fails (end(): no event is sent
   for a failure); stop() never answers. */
function fakePlugin(o = {}) {
  const calls = [], on = {};
  let removed = 0, listening = false;
  const plugin = {
    calls, emit: (n, d) => on[n] && on[n](d), removed: () => removed, end: () => { listening = false; },
    available: async () => ({ available: o.available !== false }),
    checkPermissions: async () => ({ speechRecognition: o.permission || "granted" }),
    requestPermissions: async () => { calls.push("ask"); return { speechRecognition: o.answer || "granted" }; },
    addListener: async (n, fn) => { on[n] = fn; return { remove: async () => { removed++; delete on[n]; } }; },
    start: async (opts) => { calls.push(["start", opts]); if (o.reject) throw new Error(o.reject); listening = true; return {}; },
    stop: async () => { calls.push("stop"); },
    isListening: async () => { calls.push("poll"); return { listening }; },
  };
  if (o.noPoll) delete plugin.isListening;   // a build of the plugin without it
  return plugin;
}
const native = (o, win) => {
  const p = fakePlugin(o);
  return { ...setup({ window: win || {}, capacitor: { isNativePlatform: () => true, Plugins: { SpeechRecognition: p } } }), p };
};
const started = (p) => p.calls.filter((c) => c[0] === "start");

test("native: asks for the microphone only on the first start, then listens", async () => {
  const t = native({ permission: "prompt" });
  assert.equal(t.v.engine(), "native");
  assert.deepEqual(t.p.calls, []);
  t.v.start({ lang: "vi" });
  await tick();
  assert.equal(t.p.calls[0], "ask");
  assert.deepEqual(started(t.p)[0][1], { language: "vi-VN", maxResults: 3, partialResults: true, popup: false });
  t.p.emit("partialResults", { matches: ["sao"] });
  t.p.emit("listeningState", { status: "stopped" });
  t.p.emit("partialResults", { matches: ["sao kim", "sao kem"] });   // Android sends the result after "stopped"
  t.c.run(2000);
  assert.deepEqual(t.types(), ["partial", "partial", "final", "end"]);
  assert.equal(t.of("final")[0].text, "sao kim");
  assert.deepEqual(t.of("final")[0].alternatives, ["sao kim", "sao kem"]);
  await tick();
  assert.equal(t.p.removed(), 2);
});

test("native: the web API inside the WebView is not used", () => {
  const f = fakeWeb();
  const t = native({}, { webkitSpeechRecognition: f.Rec });
  t.v.start({ lang: "en" });
  assert.equal(f.made.length, 0);
  const u = setup({ window: { webkitSpeechRecognition: f.Rec }, capacitor: { isNativePlatform: () => true, Plugins: {} } });
  assert.equal(u.v.engine(), "none");
});

for (const [name, opts, code] of [
  ["permission denied", { permission: "prompt", answer: "denied" }, "denied"],
  ["no speech service on the phone", { available: false }, "unsupported"],
  ["no network", { reject: "Network error" }, "network"],
  ["no speech", { reject: "No speech input" }, "no-speech"],
  ["not understood", { reject: "No match" }, "no-speech"],
  ["recogniser busy", { reject: "RecognitionService busy" }, "busy"],
]) test(`native: ${name} → ${code}`, async () => {
  const t = native(opts);
  t.v.start({ lang: "vi" });
  await tick(); await tick();
  assert.deepEqual(t.types(), ["error", "end"]);
  assert.equal(t.of("error")[0].code, code);
  assert.equal(t.v.listening(), false);
});

test("native: Android's failure (no match, network…) is never sent when partialResults is on; isListening() turning false ends it in about a second", async () => {
  for (const [onLine, code] of [[true, "no-speech"], [false, "network"]]) {
    const t = native({}, { navigator: { onLine } });
    t.v.start({ lang: "vi" });
    await tick();
    t.c.run(700); await tick();   // still listening: nothing happens
    t.c.run(700); await tick();
    assert.deepEqual(t.types(), []);
    assert.equal(t.v.listening(), true);
    t.p.end();   // Android failed: the plugin only clears its flag, no event, start() was answered long ago
    t.c.run(700); await tick();   // the next look sees it
    t.c.run(800);                 // …and waits the same moment as after "stopped"
    assert.deepEqual(t.types(), ["error", "end"]);
    assert.equal(t.of("error")[0].code, code);
    assert.equal(t.v.listening(), false);
    assert.equal(t.c.pending(), 0, "no timer is left behind");
  }
});

test("native: the flag turning false after something was heard (no 'stopped' event) gives that as the result", async () => {
  const t = native();
  t.v.start({ lang: "en" });
  await tick();
  t.p.emit("partialResults", { matches: ["zoom in"] });
  t.p.end();
  t.c.run(700); await tick();
  t.p.emit("partialResults", { matches: ["zoom in", "zoom"] });   // the last result can still follow
  t.c.run(800);
  assert.deepEqual(t.types(), ["partial", "partial", "final", "end"]);
  assert.deepEqual(t.of("final")[0].alternatives, ["zoom in", "zoom"]);
});

test("native: a normal 'stopped' then result is not cut short by the look at isListening()", async () => {
  const t = native();
  t.v.start({ lang: "vi" });
  await tick();
  t.p.emit("partialResults", { matches: ["sao"] });
  t.p.emit("listeningState", { status: "stopped" });
  t.p.end();   // Android's onEndOfSpeech clears the flag too
  t.c.run(400);
  t.p.emit("partialResults", { matches: ["sao kim"] });   // onResults, after the end of speech
  t.c.run(700); await tick();   // the look: false, but the end is already being waited for
  assert.deepEqual(t.types(), ["partial", "partial"]);
  t.c.run(2000);
  assert.deepEqual(t.types(), ["partial", "partial", "final", "end"]);
  assert.equal(t.of("final")[0].text, "sao kim");
});

test("native: the look stops with the session (stop, language switch) and a plugin without isListening still ends by silence", async () => {
  const t = native();
  t.v.start({ lang: "vi" });
  await tick();
  t.v.stop();
  t.c.run(2000); await tick();
  const polls = () => t.p.calls.filter((c) => c === "poll").length;
  const before = polls();
  t.c.run(5000); await tick();
  assert.equal(polls(), before, "no look after the session ended");
  assert.equal(t.c.pending(), 0);
  const u = native({ noPoll: true });
  u.v.start({ lang: "vi" });
  await tick();
  u.c.run(20000);
  assert.equal(u.of("error")[0].code, "no-speech");
  assert.equal(u.p.calls.includes("poll"), false);
});

test("native: silence with no error event still ends (offline is reported as network)", async () => {
  for (const [onLine, code] of [[true, "no-speech"], [false, "network"]]) {
    const t = native({ noPoll: true }, { navigator: { onLine } });
    t.v.start({ lang: "vi" });
    await tick();
    t.c.run(20000);
    assert.equal(t.of("error")[0].code, code);
    assert.ok(t.p.calls.includes("stop"));
  }
});

test("native: stop while the permission question is open never starts the microphone", async () => {
  const t = native({ permission: "prompt" });
  t.v.start({ lang: "vi" });
  t.v.stop();
  await tick(); await tick();
  assert.equal(started(t.p).length, 0);
  assert.deepEqual(t.types(), ["end"]);
});

test("native: stop while listening, double start, language switch", async () => {
  const t = native();
  t.v.start({ lang: "vi" });
  assert.equal(t.v.start({ lang: "vi" }), false);
  await tick();
  assert.equal(started(t.p).length, 1);
  t.v.setLang("en");
  t.c.run(300);
  await tick();
  assert.equal(started(t.p)[1][1].language, "en-US");
  assert.deepEqual(t.types(), []);
  t.p.emit("partialResults", { matches: ["go back"] });
  t.v.stop();
  t.c.run(2000);
  assert.deepEqual(t.types(), ["partial", "final", "end"]);
});

test("a throwing listener does not break the session", () => {
  const t = web();
  t.v.on("final", () => { throw new Error("boom"); });
  t.v.start({ lang: "vi" });
  t.made[0].say([["đóng", true]]);
  t.made[0].finish();
  assert.equal(t.types().at(-1), "end");
});

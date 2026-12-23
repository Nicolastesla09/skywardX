import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../assets/cosmos-audio.js");
const C = require("../app/astronomy/cosmic-history.js");
const YR = C.YR;
const cmb = C.EPOCHS.find((e) => e.id === "cmb").t;

test("the drone falls in pitch as space expands", () => {
  let last = Infinity;
  for (const t of [1e-43, 1e-36, 1e-12, 2e-5, 1, 180, 1e6, 1e10, cmb]) {
    const l = A.levels(t);
    assert.ok(l.drone.freq < last, String(t));
    assert.ok(l.drone.freq >= 90 && l.drone.freq <= 450, "audible on a phone speaker");
    assert.ok(l.drone.gain > 0);
    last = l.drone.freq;
  }
});

test("silent after the background light: the dark ages make no sound", () => {
  for (const t of [1e6 * YR, 3e6 * YR, 5e7 * YR]) assert.equal(A.total(A.levels(t)), 0, String(t / YR));
  assert.ok(A.total(A.levels(cmb)) < A.total(A.levels(1)));
  assert.ok(A.levels(1e8 * YR).notes.gain > 0);
  assert.ok(A.levels(C.NOW_S).pad.gain > 0);
  assert.equal(A.total(A.levels(1e14 * YR)), 0);
  assert.ok(A.levels(1e12 * YR).pad.gain < A.levels(C.NOW_S).pad.gain);
});

test("levels are continuous and bounded over the whole slider", () => {
  let prev = A.levels(C.tOfU(0));
  for (let u = 0.25; u <= C.U_MAX; u += 0.25) {
    const l = A.levels(C.tOfU(u));
    for (const k of ["drone", "notes", "pad"]) assert.ok(Math.abs(l[k].gain - prev[k].gain) < 0.03, `${k} at u=${u}`);
    assert.ok(A.total(l) <= 0.5);
    prev = l;
  }
});

test("thuds only at the Moon-forming impact and Chicxulub", () => {
  const hits = C.EPOCHS.map((e) => A.hitFor(e.t)).filter(Boolean);
  assert.deepEqual(hits, ["earth", "dinos"]);
});

test("preferences are remembered and survive bad data", () => {
  assert.deepEqual(A.parsePrefs(null), { sound: true, voice: true });
  assert.deepEqual(A.parsePrefs(A.serializePrefs({ sound: false, voice: true })), { sound: false, voice: true });
  assert.deepEqual(A.parsePrefs("{oops"), { sound: true, voice: true });
});

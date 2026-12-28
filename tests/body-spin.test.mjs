import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const S = createRequire(import.meta.url)("../app/astronomy/body-spin.js");
const TAU = Math.PI * 2;
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, a + " vs " + b);

test("the untouched control follows the scene; a touch is kept from scene to scene", () => {
  const choice = { mode: null, paused: false };
  assert.deepEqual(S.effective(choice, { mode: "real" }, true), { mode: "real", paused: false });
  assert.deepEqual(S.effective(choice, { mode: "slow", paused: true }, false), { mode: "slow", paused: true });
  S.step(choice, "faster", { mode: "slow" }, false);
  assert.deepEqual(choice, { mode: "mid", paused: false });
  assert.equal(S.effective(choice, { mode: "real" }, true).mode, "mid");
});

test("steps: real, 60 s, 20 s, 6 s; no real step where there is no real angle; pause stands still", () => {
  const c = { mode: null, paused: false }, d = { mode: "real" };
  const seen = [];
  for (let i = 0; i < 5; i++) { S.step(c, "faster", d, true); seen.push(c.mode); }
  assert.deepEqual(seen, ["slow", "mid", "fast", "fast", "fast"]);
  for (let i = 0; i < 5; i++) S.step(c, "slower", d, true);
  assert.equal(c.mode, "real");
  for (let i = 0; i < 5; i++) S.step(c, "slower", d, false);
  assert.equal(c.mode, "slow");
  S.step(c, "toggle", d, false);
  assert.equal(c.paused, true);
  S.step(c, "faster", d, false);
  assert.deepEqual(c, { mode: "mid", paused: false });
  c.mode = "real";
  assert.equal(S.effective(c, d, false).mode, "slow", "no real angle here: the slowest turn");
});

test("leaving real starts from the angle on screen; standing still holds it; large steps stay in one turn", () => {
  const s = S.create();
  let r = S.advance(s, { mode: "real", paused: false }, 0.016, 1.25);
  assert.equal(r.own, false); near(r.rad, 1.25);
  r = S.advance(s, { mode: "slow", paused: false }, 1, 1.25);
  assert.equal(r.own, true); near(r.rad, 1.25 + TAU / 60);
  const at = r.rad;
  r = S.advance(s, { mode: "slow", paused: true }, 5, 1.3);
  near(r.rad, at); assert.equal(r.own, true);
  r = S.advance(s, { mode: "fast", paused: false }, 1000, null);
  assert.ok(r.rad >= 0 && r.rad < TAU);
  const b = S.create(); b.rad = 1;
  near(S.advance(b, { mode: "slow", paused: false }, 1, null, false, -1).rad, 1 - TAU / 60);
});

test("returning to real turns the short way in 0.6 s, or jumps with reduced motion", () => {
  const s = S.create();
  S.advance(s, { mode: "slow", paused: true }, 0.1, 0.2);
  s.rad = TAU - 0.2;
  let r = S.advance(s, { mode: "real", paused: false }, 0.3, 0.2);
  assert.equal(r.own, true);
  assert.ok(r.rad > TAU - 0.2 || r.rad < 0.2, "through zero, not the long way: " + r.rad);
  r = S.advance(s, { mode: "real", paused: false }, 0.31, 0.2);
  near(r.rad, 0.2);
  assert.equal(S.advance(s, { mode: "real", paused: false }, 0.016, 0.21).own, false);
  S.advance(s, { mode: "slow", paused: false }, 2, 0.2);
  r = S.advance(s, { mode: "real", paused: false }, 0.016, 0.2, true);
  near(r.rad, 0.2); assert.equal(r.own, false);
});

test("the real rotation period is told beside the speed, in words", () => {
  assert.equal(S.periodText("Jupiter", "vi"), "9 giờ 56 phút/vòng");
  assert.equal(S.periodText("Earth", "en"), "23 h 56 min per turn");
  assert.equal(S.periodText("Venus", "vi"), "243 ngày/vòng (quay ngược)");
  assert.equal(S.periodText("Proxima_b", "vi"), "Chưa đo được chu kỳ quay");
  assert.equal(S.speedText("Jupiter", { mode: "slow", paused: false }, "vi"), "60 s/vòng • nhanh gấp 596 lần");
  assert.equal(S.speedText("Jupiter", { mode: "real", paused: false }, "en"), "Speed");
  assert.equal(S.speedText("Jupiter", { mode: "real", paused: false }, "vi"), "Tốc độ");
  assert.equal(S.speedText("Jupiter", { mode: "fast", paused: true }, "vi"), "Đứng yên");
  assert.equal(S.speedText("Proxima_b", { mode: "mid", paused: false }, "en"), "20 s per turn");
});

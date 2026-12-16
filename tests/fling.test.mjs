// SKY-055: fling speed from the pointer's last ~90 ms
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Fl = require("../app/ui/fling.js");

const track = (n, stepPx, stepMs, t0 = 1000) => Array.from({ length: n }, (_, i) => ({ t: t0 + i * stepMs, x: 200 - i * stepPx, y: 400 }));

test("a steady swipe keeps its speed: scale = (px per 60 Hz frame) / (last step)", () => {
  const pts = track(8, 10, 8);             // 10 px every 8 ms = 20.8 px/frame; last step 10 px
  const s = Fl.scale(pts, 10, 0, pts[7].t + 5);
  assert.ok(Math.abs(s - 2.08) < 0.05, String(s));
});

test("a finger that stopped before lifting does not fling", () => {
  const pts = track(8, 10, 8);
  assert.equal(Fl.scale(pts, 10, 0, pts[7].t + 120), 0);
});

test("only the last 90 ms count; one jittery sample or a missing step gives no fling; the boost is capped", () => {
  const slowThenFast = track(6, 1, 30).concat(track(4, 30, 8, 1180).map((p) => ({ ...p, x: p.x - 200 })));
  const last = slowThenFast[slowThenFast.length - 1];
  assert.ok(Fl.scale(slowThenFast, 30, 0, last.t + 2) > 1.5, "a late flick is not diluted by the slow start");
  assert.equal(Fl.scale([{ t: 1, x: 0, y: 0 }], 5, 0, 2), 0);
  assert.equal(Fl.scale(track(4, 10, 8), 0, 0, 1030), 0);
  assert.equal(Fl.scale(track(4, 200, 8), 1, 0, 1030), 3);
});

test("push keeps a short window", () => {
  const pts = [];
  for (let i = 0; i < 50; i++) Fl.push(pts, { t: i * 10, x: i, y: 0 });
  assert.ok(pts.length <= 14 && pts[pts.length - 1].t - pts[0].t <= 130, String(pts.length));
});

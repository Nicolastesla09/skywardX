// SKY-040: overlay labels do not overlap each other or the "You are here" pin.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const L = createRequire(import.meta.url)("../assets/label-place.js");
const R = (x, y, w, h) => ({ x, y, w, h });

test("takes the first candidate that collides with nothing", () => {
  const rects = [R(100, 100, 60, 12)];
  // right of the marker collides, left is free
  assert.equal(L.firstFree(rects, 1, [[120, 102], [20, 102]], 50, 12, 400, 800), 1);
  assert.equal(L.firstFree(rects, 1, [[300, 300]], 50, 12, 400, 800), 0);
});

test("only the first n rects count (the pool is reused frame to frame)", () => {
  const rects = [R(0, 0, 10, 10), R(100, 100, 60, 12)];
  assert.equal(L.firstFree(rects, 1, [[110, 100]], 50, 12, 400, 800), 0);
});

test("candidates off screen are skipped; none free gives -1", () => {
  const rects = [R(100, 100, 60, 12)];
  assert.equal(L.firstFree(rects, 1, [[380, 10], [100, 100]], 50, 12, 400, 800), -1);
  assert.equal(L.firstFree([], 0, [[-5, 10], [10, 10]], 50, 12, 400, 800), 1);
});

test("touching edges do not count as overlap", () => {
  const rects = [R(100, 100, 60, 12)];
  assert.equal(L.firstFree(rects, 1, [[160, 100], [100, 112]], 50, 12, 400, 800), 0);
});

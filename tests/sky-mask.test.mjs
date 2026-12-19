// SKY-014: the camera sky mask keeps stars on open sky and hides them behind buildings, trees and poles.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const M = require("../app/core/sky-mask.js");

const W = 48, H = 36;
function img(fn) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = fn(x, y) || [0, 0, 0];
    const j = (y * W + x) * 4; d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255;
  }
  return d;
}
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const frac = (m, x0, y0, x1, y1) => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += m[y * W + x]; n++; } return s / n; };

test("night sky above a bright lit building: sky on top, building hides the stars", () => {
  const d = img((x, y) => (y >= 20 && x >= 8 && x < 40) ? [210, 190, 150] : [10, 14, 26]);
  const m = M.computeMask(d, W, H);
  assert.ok(frac(m, 0, 0, W, 16) > 0.97, "top is sky");
  assert.ok(frac(m, 12, 24, 36, H) < 0.03, "building is not sky");
});

test("dark foliage with texture is not sky", () => {
  const d = img((x, y) => { if (y < 18) return [8, 12, 24]; const v = 5 + rnd() * 80; return [v, v * 1.1, v * 0.8]; });
  const m = M.computeMask(d, W, H);
  assert.ok(frac(m, 0, 0, W, 14) > 0.97);
  assert.ok(frac(m, 0, 22, W, H) < 0.1, "foliage cells are not sky");
});

test("blue daytime sky is sky, a warm building below is not", () => {
  const d = img((x, y) => (y >= 22 && x < 30) ? [150, 90, 60] : [110 + y, 160 + y, 235]);
  const m = M.computeMask(d, W, H);
  assert.ok(frac(m, 0, 0, W, 18) > 0.97);
  assert.ok(frac(m, 2, 25, 27, H) < 0.05);
  assert.ok(frac(m, 33, 8, W, 20) > 0.97, "sky right of the building stays sky");
});

test("stars and an aircraft light do not punch holes in the sky", () => {
  const d = img((x, y) => ((x === 10 && y === 5) || (x === 30 && y === 9) || (x === 20 && y === 12)) ? [255, 255, 255] : [10, 14, 26]);
  const m = M.computeMask(d, W, H);
  assert.equal(m[5 * W + 10], 1);
  assert.equal(m[9 * W + 30], 1);
  assert.equal(m[12 * W + 20], 1);
  assert.ok(frac(m, 0, 0, W, H) > 0.98);
});

test("horizonRow cuts everything below it", () => {
  const d = img(() => [10, 14, 26]);
  const m = M.computeMask(d, W, H, { horizonRow: 20 });
  assert.ok(frac(m, 0, 0, W, 19) > 0.97);
  assert.equal(frac(m, 0, 20, W, H), 0);
});

test("a dark region that does not connect to the top edge is not sky", () => {
  // bright wall ring around a dark window block, with sky above the wall
  const d = img((x, y) => {
    if (y < 10) return [10, 14, 26];
    if (x >= 14 && x < 34 && y >= 16 && y < 30) return [8, 10, 16];
    return [200, 180, 140];
  });
  const m = M.computeMask(d, W, H);
  assert.ok(frac(m, 0, 0, W, 8) > 0.97);
  assert.equal(frac(m, 16, 18, 32, 28), 0, "the dark block is not sky");
});

test("a frame with no sky on its top row gives no sky at all", () => {
  const d = img((x, y) => y < 6 ? [200, 170, 120] : [10, 14, 26]);
  const m = M.computeMask(d, W, H);
  assert.equal(frac(m, 0, 0, W, 6), 0);
  assert.ok(frac(m, 0, 8, W, H) === 0);
});

test("bad input gives an empty mask instead of throwing", () => {
  assert.equal(M.computeMask(null, 0, 0).length, 0);
  assert.equal(M.computeMask(new Uint8ClampedArray(8), 10, 10).reduce((a, b) => a + b, 0), 0);
});

test("smooth moves toward the new mask and converges", () => {
  const next = new Uint8Array([1, 0, 1, 0]);
  let sm = M.smooth(null, next, 0.5);
  assert.deepEqual(Array.from(sm), [1, 0, 1, 0]);
  const flip = new Uint8Array([0, 1, 0, 1]);
  sm = M.smooth(sm, flip, 0.5);
  assert.deepEqual(Array.from(sm), [0.5, 0.5, 0.5, 0.5]);
  for (let i = 0; i < 20; i++) sm = M.smooth(sm, flip, 0.5);
  assert.ok(Math.abs(sm[0]) < 1e-4 && Math.abs(sm[1] - 1) < 1e-4);
});

test("fillAlpha: sky is transparent, non-sky is opaque", () => {
  const rgba = M.fillAlpha(new Float32Array([1, 0, 0.5]), new Uint8ClampedArray(12));
  assert.equal(rgba[3], 0);
  assert.equal(rgba[7], 255);
  assert.ok(rgba[11] >= 127 && rgba[11] <= 128);
});

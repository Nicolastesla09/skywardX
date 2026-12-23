// SKY-129: the pure parts of the 2D deep-sky picture layer.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const S = require("../app/ui/dso-sky.js");
const M = S.math;
const near = (a, b, e, msg) => assert.ok(Math.abs(a - b) <= e, `${msg || ""} ${a} vs ${b}`);
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

test("matrix: north up and east left on screen, at the projected size and centre", () => {
  // 100 px per degree; screen y grows downwards, east is to the left
  const m = M.matrix({ x: 300, y: 200 }, { x: 300, y: 195 }, { x: 295, y: 200 }, 0.05, 60, 30, 600, 300);
  assert.deepEqual(apply(m, 300, 150).map(Math.round), [300, 200]);
  assert.deepEqual(apply(m, 0, 0).map(Math.round), [250, 175]); // top left of the picture: east and north
  assert.deepEqual(apply(m, 600, 300).map(Math.round), [350, 225]);
});

test("matrix: a mirrored and turned projection is followed without adding angles by hand", () => {
  // north to the right, east upwards
  const m = M.matrix({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 0, y: -5 }, 0.05, 60, 60, 100, 100);
  const top = apply(m, 50, 0), left = apply(m, 0, 50);
  near(top[0], 50, 1e-9, "top of the picture is north"); near(top[1], 0, 1e-9);
  near(left[0], 0, 1e-9); near(left[1], -50, 1e-9, "left of the picture is east");
});

test("level by width on screen, as in the wiring notes", () => {
  assert.equal(M.level(10).size, null);
  assert.equal(M.level(20).size, "s");
  assert.ok(M.level(20).alpha > 0 && M.level(20).alpha < 1);
  assert.equal(M.level(45).size, "s");
  assert.equal(M.level(45).alpha, 1);
  assert.equal(M.level(61).size, "m");
  assert.equal(M.level(399).size, "m");
  assert.equal(M.level(401).size, "l");
});

test("levels respect the cache caps: the largest pictures keep the larger files", () => {
  const list = Array.from({ length: 40 }, (_, i) => ({ id: "o" + i, W: 500 - i }));
  const got = M.assign(list, { l: 3, m: 12 });
  const count = (k) => [...got.values()].filter((v) => v === k).length;
  assert.equal(count("l"), 3);
  assert.equal(count("m"), 12);
  assert.equal(count("s"), 25);
  assert.equal(got.get("o0"), "l");
  assert.equal(got.get("o39"), "s");
});

test("cache: never over its limit, drops the least recently used and releases it", () => {
  const gone = [];
  const c = M.lru(2, (v) => gone.push(v));
  c.set("a", 1); c.set("b", 2); c.get("a"); c.set("c", 3);
  assert.equal(c.size, 2);
  assert.deepEqual(gone, [2]);
  assert.equal(c.get("b"), undefined);
  c.clear();
  assert.equal(c.size, 0);
  assert.deepEqual(gone.sort(), [1, 2, 3]);
});

test("draw: skips sky:false, tiny and off-screen pictures, loads what is visible once", () => {
  const items = [
    { id: "BIG", ra: 10, dec: 0, fw: 120, fh: 120, sky: true },
    { id: "CARD", ra: 10, dec: 0, fw: 120, fh: 120, sky: false },
    { id: "TINY", ra: 10, dec: 0, fw: 1, fh: 1, sky: true },
    { id: "FAR", ra: 190, dec: 0, fw: 120, fh: 120, sky: true },
  ];
  const asked = [], drawn = [];
  const sky = S.create({ items, url: (id, s) => id + "-" + s, load: (url) => { asked.push(url); return { width: 512, height: 512, complete: true }; } });
  const ctx = { save() {}, restore() {}, transform() {}, drawImage: (img) => drawn.push(img), globalAlpha: 1 };
  const project = (ra, dec) => (Math.abs(ra - 10) < 90 ? { x: 400 + (10 - ra) * 100, y: 300 - dec * 100 } : null);
  const hits = sky.draw(ctx, { project, width: 800, height: 600 });
  assert.deepEqual(hits.map((h) => h.id), ["BIG"]);
  assert.deepEqual(asked, ["BIG-m"]);
  assert.equal(drawn.length, 1);
  sky.draw(ctx, { project, width: 800, height: 600 });
  assert.deepEqual(asked, ["BIG-m"]);
});

const mockCtx = (drawn) => ({ save() {}, restore() {}, transform() {}, drawImage: (img) => drawn.push(img), globalAlpha: 1 });
const flat = (ra, dec) => ({ x: 400 + (10 - ra) * 100, y: 300 - dec * 100 });
const row = (i, deg) => ({ id: "P" + i, ra: 10 + (i % 5) * 0.3, dec: (i >> 2) * 0.1, fw: deg * 60, fh: deg * 60, sky: true });

test("moving: nothing new is decoded, cached pictures are drawn", () => {
  const asked = [], drawn = [];
  const items = [row(0, 2)];
  const sky = S.create({ items, url: (id, s) => id + "-" + s, load: (url) => { asked.push(url); return { url, width: 512, height: 512, complete: true }; } });
  const view = { project: flat, width: 800, height: 600 };
  assert.deepEqual(sky.draw(mockCtx(drawn), Object.assign({ moving: true }, view)), []);
  assert.deepEqual(asked, []);
  sky.draw(mockCtx(drawn), view);
  assert.equal(sky.draw(mockCtx(drawn), Object.assign({ moving: true }, view)).length, 1);
  assert.deepEqual(asked, ["P0-m"]);
});

test("moving: at most 12 pictures, the largest ones", () => {
  const drawn = [];
  const items = Array.from({ length: 20 }, (_, i) => row(i, 2 - i * 0.05));
  const sky = S.create({ items, url: (id, s) => id + "-" + s, load: (url) => ({ url, width: 512, height: 512, complete: true }) });
  const view = { project: flat, width: 800, height: 600 };
  for (let k = 0; k < 8; k++) sky.draw(mockCtx([]), view); // fill the caches
  const hits = sky.draw(mockCtx(drawn), Object.assign({ moving: true }, view));
  assert.equal(hits.length, 12);
  assert.deepEqual(hits.map((h) => h.id), items.slice(0, 12).map((i) => i.id));
  assert.ok(drawn.every((img) => !img.url.endsWith("-l")));
});

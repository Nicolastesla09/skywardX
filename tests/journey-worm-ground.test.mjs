import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const G = require("../assets/journey/worm-ground.js");
const rig = JSON.parse(readFileSync(new URL("../assets/journey/models/rig.json", import.meta.url)));

test("heights are finite, repeatable and sea-shaped", () => {
  for (let s = -900; s <= 5500; s += 37) for (let u = -360; u <= 900; u += 11) {
    const y = G.coast(u, s);
    assert.ok(Number.isFinite(y) && y >= -18 && y < 420, `coast(${u},${s}) = ${y}`);
    assert.equal(y, G.coast(u, s));
    assert.ok(Number.isFinite(G.fire(u, s)) && G.fire(u, s) >= -5);
  }
  for (let s = 0; s < 3700; s += 25) {
    const w = G.shore(s);
    assert.ok(G.coast(w - 20, s) < 0, "sea beyond the shore");
    assert.ok(G.coast(w + 12, s) > 0, "land inside the shore");
  }
});

test("the lane has no sudden steps along the way", () => {
  for (let u = -G.HALF; u <= 20; u += 4) for (let s = -200; s < 4600; s += 2) assert.ok(Math.abs(G.coast(u, s + 2) - G.coast(u, s)) < 3, `step at ${u},${s}`);
});

test("the flight line is clear of the ground, and there is beach to see at 20 m", () => {
  for (let s = -640; s <= G.LENGTH; s += 4) for (let u = -G.HALF; u <= 20; u += 4) assert.ok(G.coast(u, s) < G.LINE - 10, `ground at ${u},${s} = ${G.coast(u, s)}`);
  let beach = 0; for (let s = 0; s < 3600; s += 50) if (G.shore(s) < 25) beach++;
  assert.ok(beach > 20);
});

test("solids are capsules in order of s", () => {
  const list = G.solids("coast");
  assert.ok(list.length > 40);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    assert.ok(c.a.length === 3 && c.b.length === 3 && c.r > 0 && [...c.a, ...c.b].every(Number.isFinite));
    if (i) assert.ok(c.a[2] >= list[i - 1].a[2]);
  }
});

/* is there a free place for the ship, 2.4 ship widths wide, somewhere across the corridor at every s? */
function widest(s, y) {
  const list = G.solids("coast");
  let best = 0, run = 0;
  for (let u = -G.HALF; u <= G.HALF; u += 0.5) {
    const hit = G.coast(u, s) > y - 3 || list.some(({ a, b, r }) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = dx * dx + dy * dy + dz * dz;
      const q = len ? Math.min(1, Math.max(0, ((u - a[0]) * dx + (y - a[1]) * dy + (s - a[2]) * dz) / len)) : 0;
      return Math.hypot(u - a[0] - dx * q, y - a[1] - dy * q, s - a[2] - dz * q) < r;
    });
    run = hit ? 0 : run + 0.5;
    best = Math.max(best, run);
  }
  return best;
}
test("always a gap of 2.4 ship widths at flight height", () => {
  for (let s = 0; s <= G.LENGTH; s += 3) assert.ok(widest(s, G.LINE) >= 2.4 * G.SHIP_WIDE, `gap ${widest(s, G.LINE)} at ${s}`);
});

test("every arch can be threaded", () => {
  assert.equal(new Set(G.ARCH_AT.map((x) => x[2])).size, G.ARCH_AT.length, "no two arches alike");
  for (const [u, s] of G.ARCH_AT) {
    const own = G.solids("coast").filter((c) => c.kind === "arch" && c.of === s);
    const free = (x, y) => own.every(({ a, b, r }) => dist(x, y, a, b) > r);
    for (let y = G.LINE - 6; y <= G.LINE + 8; y += 2) {
      let left = u, right = u;
      assert.ok(free(u, y), `middle of the arch at ${s}, height ${y}`);
      while (left > u - 40 && free(left - 0.5, y)) left -= 0.5;
      while (right < u + 40 && free(right + 0.5, y)) right += 0.5;
      assert.ok(right - left >= 2.4 * G.SHIP_WIDE, `arch at ${s}, height ${y}: ${right - left}`);
    }
  }
  function dist(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], q = dx || dy ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
    return Math.hypot(x - a[0] - dx * q, y - a[1] - dy * q);
  }
});

test("models are drawn from the same numbers as the solids", () => {
  for (const [key, strands] of Object.entries(G.SHAPES)) {
    const name = key.startsWith("arch") ? "worm_" + key : "worm_stack_" + key;
    assert.deepEqual(rig[name].spine, strands, name);
  }
  const src = readFileSync(new URL("../assets/journey/worm-worlds.js", import.meta.url), "utf8");
  for (const name of src.match(/"worm_[a-z_]+"/g).map((s) => s.slice(1, -1)).filter((n) => !n.endsWith("_"))) {
    for (const f of [name, name + "_low"]) assert.ok(existsSync(new URL(`../assets/journey/models/${f}.skm`, import.meta.url)), f);
    assert.ok(rig[name], name);
  }
});

test("fire world: what is solid stays clear of the middle line and leaves a gap", () => {
  const list = G.solids("fire");
  assert.ok(list.length > 30);
  for (let i = 1; i < list.length; i++) assert.ok(list[i].a[2] >= list[i - 1].a[2]);
  const near = (u, y, s) => list.some(({ a, b, r }) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], q = dx || dy ? Math.min(1, Math.max(0, ((u - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
    return Math.abs(s - a[2]) < r && Math.hypot(u - a[0] - dx * q, y - a[1] - dy * q, s - a[2]) < r;
  });
  for (let s = 0; s <= 2750; s += 1.5) {
    for (let u = -8; u <= 8; u += 2) assert.ok(G.fire(u, s) < G.LINE - 10, `column in the lane at ${u},${s}`);
    let best = 0, run = 0;
    for (let u = -34; u <= 34; u += 0.5) { run = G.fire(u, s) > G.LINE - 3 || near(u, G.LINE, s) ? 0 : run + 0.5; best = Math.max(best, run); }
    assert.ok(best >= 2.4 * G.SHIP_WIDE, `gap ${best} at ${s}`);
  }
  for (const c of list) for (let k = 0; k <= 20; k++) {
    const u = c.a[0] + (c.b[0] - c.a[0]) * k / 20, y = c.a[1] + (c.b[1] - c.a[1]) * k / 20;
    assert.ok(Math.hypot(u, y - G.LINE) > c.r + 4.5 + 2, `${c.kind} at ${c.of} reaches the middle line`);
  }
});

test("fire world: a falling column has finished long before the ship is there", () => {
  assert.ok(G.FALL_DONE / (58 * 1.42) >= 1.2 && G.FALL_FROM > G.FALL_DONE + 150);
  assert.equal(G.solids("fire").filter((c) => c.kind === "fall").length, G.FIRE_FALLS.length);
});

test("fire world: the height is the height of the wall drawn there", () => {
  for (let i = 0; i < 4000; i++) {
    const side = i % 2 ? 1 : -1, s = (i * 13.7) % 2700, w = G.wallColumn(G.columnIndex(s, side), side);
    assert.ok(s >= w.s0 && s < w.s1 && w.s1 - w.s0 >= 0.55 && w.s1 - w.s0 <= 1.95, `column width ${w.s1 - w.s0}`);
    if (s > 1025 && s < 1275) continue;
    assert.equal(G.fire(w.c + side * (w.face + 0.1), s), w.top + w.cap);
    for (let j = 0; j < 3; j++) assert.ok(G.fire(w.c + side * (w.face - (j + 0.5) * G.STEP), s) >= w.steps[j]);
  }
});

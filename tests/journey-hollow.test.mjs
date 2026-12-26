// SKY-180 chapter 2: the route through green Antarctica and the hollow Earth, flown without a browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../assets/journey/route-hollow.js"), F = require("../assets/journey/flight.js");
const bin = readFileSync(new URL("../assets/journey/gorge.bin", import.meta.url));
R.setGorge(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
const DT = 1 / 60, ch = R.chapter;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* distance from (u, y, s) to the surface of a capsule */
function toCapsule(u, y, s, c) {
  const d = [0, 1, 2].map((i) => c.b[i] - c.a[i]), p = [u - c.a[0], y - c.a[1], s - c.a[2]];
  const q = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1), 0, 1);
  return Math.hypot(...p.map((v, i) => v - d[i] * q)) - c.r;
}
const near = (s) => ch.statics.filter((c) => Math.max(c.a[2], c.b[2]) + c.r > s && Math.min(c.a[2], c.b[2]) - c.r < s);
/* the widest stretch, sideways, that is free of rock and things at height y */
function widest(s, y) {
  const here = near(s), x0 = R.midX(s);
  let best = 0, from = null;
  for (let u = -70; u <= 70; u += 0.5) {
    const free = R.floor(x0 + u, s) < y - 1 && R.roof(x0 + u, s) > y + 1 && here.every((c) => toCapsule(u, y, s, c) > 0);
    if (free) { if (from === null) from = u; best = Math.max(best, u - from); } else from = null;
  }
  return best;
}

test("time line: scenes, captions and words are whole", () => {
  assert.equal(R.END, 240);
  assert.ok(Math.abs(R.tOfS(R.sOfT(100)) - 100) < 0.01);
  for (const c of R.CAPTIONS) { assert.ok(R.BADGE[c.badge], c.badge); assert.ok(c.text.vi && c.text.en && c.to > c.t); assert.ok(c.text.vi.length <= 130, c.text.vi); }
  for (let i = 1; i < R.CAPTIONS.length; i++) assert.ok(R.CAPTIONS[i].t >= R.CAPTIONS[i - 1].to);
  assert.equal(R.BADGE.myth.vi, "Giả thuyết đã bị bác");
  assert.equal(R.BADGE.myth.en, "Disproved idea");
  assert.ok(R.CAPTIONS.some((c) => c.t >= 24 && c.badge === "made"));
  for (const [k, v] of Object.entries(R.TEXT)) if (v.vi !== undefined) assert.ok(v.en, k);
  for (const c of ch.checkpoints) assert.ok(R.TEXT.savedAt[c.id], c.id);
  for (let i = 1; i < ch.statics.length; i++) assert.ok(ch.statics[i].a[2] >= ch.statics[i - 1].a[2]);
});

test("gorge walls are the measured ones, and the narrows are 25 to 40 m", () => {
  let narrow = Infinity;
  for (let s = R.sOfT(70); s < R.sOfT(90); s += 5) narrow = Math.min(narrow, 2 * R.floorHalf(s));
  assert.ok(narrow >= 25 && narrow <= 40, "narrowest " + narrow);
  assert.ok(R.wall(300, R.sOfT(80)) > 150 && R.wall(-300, R.sOfT(50)) > 150);
});

test("the middle line is clear for the ship, the whole way", () => {
  for (let s = 0; s < R.S_END; s += 2) {
    const x = R.midX(s), y = R.midY(s);
    assert.ok(R.floor(x, s) < y - R.R, "floor at t " + R.tOfS(s));
    assert.ok(R.roof(x, s) > y + R.R, "roof at t " + R.tOfS(s));
    for (const c of near(s)) assert.ok(toCapsule(0, y, s, c) > R.R, "thing at t " + R.tOfS(s).toFixed(2));
  }
});

test("there is always a gap of 2.4 ship widths", () => {
  for (let s = 0; s < R.S_END; s += 3) {
    const y = R.midY(s), gap = Math.max(...[-12, -6, 0, 6, 12].map((v) => widest(s, y + v)));
    assert.ok(gap >= 2.4 * 9, "gap " + gap + " at t " + R.tOfS(s).toFixed(2));
  }
});

test("falling rock is shown at least 1.2 s ahead", () => {
  const o = R.create(0, { challenge: true }), out = {};
  for (const h of ch.hazards) {
    o.s = h.s - ch.speed(ch.tOfS(h.s)) * 1.21; o.aim = {};
    assert.ok(F.hazardAt(ch, o, h, out), "hazard " + h.id);
  }
});

/* a plain look-ahead pilot, as in chapter 1's test */
function pilot(o) {
  const hz = F.hazards(ch, o).filter((h) => h.s > o.s - 8);
  const stone = ch.statics.filter((c) => c.a[2] > o.s - 12 && c.a[2] < o.s + 170);
  let best = null, bestScore = -Infinity;
  const w = Math.max(4, R.halfWidth(o.s + 50) - 2);
  for (let u = -w; u <= w; u += 3) for (const v of [-9, 0, 8]) {
    let score = -Math.abs(u - o.u) * 0.08 - Math.abs(u) * 0.05 - Math.abs(v) * 0.08;
    for (const h of hz) {
      const y = R.midY(h.s) + v, soon = 1 - clamp((h.s - o.s) / 320, 0, 0.8);
      score += Math.min(0, Math.hypot(u - h.hitU, y - h.hitY) - (h.r + R.R + 4)) * 6 * soon;
    }
    for (const c of stone) score += Math.min(0, toCapsule(u, R.midY(c.a[2]) + v, c.a[2], c) - (R.R + 2)) * 4;
    for (const d of [30, 70, 120]) {
      const s = o.s + d, x = R.midX(s) + u + Math.sign(u) * 6, y = R.midY(s) + v;
      if (R.floor(x, s) > y - 7 || R.roof(x, s) < y + 7) score -= 30;
    }
    if (score > bestScore) { bestScore = score; best = [u, v]; }
  }
  const bend = R.midX(o.s + 40) - 2 * R.midX(o.s) + R.midX(o.s - 40), drift = clamp(bend / 1600 * o.speed * o.speed * 0.09, -24, 24);
  return { x: clamp((best[0] - o.u) * 3 / 68 + drift / 68, -1, 1), y: clamp((best[1] - o.v) * 3 / 44, -1, 1), active: true };
}
function fly(input, opts, watch) {
  const o = R.create(0, opts);
  let wall = 0;
  while (!o.done && wall < 900) {
    const before = o.contacts;
    R.step(o, input(o), DT); wall += DT;
    for (const k of ["s", "u", "v", "speed", "hull", "score"]) if (!Number.isFinite(o[k])) assert.fail(k + " is not a number at " + wall);
    if (watch) watch(o, o.contacts > before);
  }
  return { o, wall };
}

test("Scenic: hands off flies the whole chapter without a scratch", () => {
  const hits = [];
  const { o } = fly(() => ({}), {}, (s, hit) => { if (hit) hits.push(s.t.toFixed(1) + " " + s.hitPart); });
  assert.ok(o.done);
  assert.deepEqual(hits, []);
});

test("Challenge: a look-ahead pilot gets through without breaking the ship", () => {
  const hits = [];
  const { o } = fly(pilot, { challenge: true }, (s, hit) => { if (hit) hits.push(s.t.toFixed(1) + " " + s.hitPart); });
  assert.ok(o.done);
  assert.equal(o.breaks, 0, "broke up: " + hits.join(", "));
  assert.ok(o.hull >= 50, "hull " + o.hull + ": " + hits.join(", "));
  assert.ok(o.near >= 8, "near misses " + o.near);
});

test("Challenge: hands off breaks the ship, and it comes back to a checkpoint", () => {
  let backAt = null;
  const { o } = fly(() => ({}), { challenge: true }, (s) => { if (s.back && backAt === null) backAt = [s.t, s.hull, s.checkpoint]; });
  assert.ok(o.breaks > 0, "never broke, hull " + o.hull);
  assert.equal(backAt[1], 60);
  assert.ok(Math.abs(backAt[0] - ch.checkpoints.find((c) => c.id === backAt[2]).t) < 0.01);
});

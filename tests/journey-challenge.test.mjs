// SKY-180: Challenge is hard but passable, and the knocks leave cracks. Flown without a browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../assets/journey/route.js"), F = require("../assets/journey/flight.js");
const DT = 1 / 60, ch = R.chapter;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* a plain look-ahead pilot: picks the clearest place to be a second and a bit ahead and steers there */
function pilot(o) {
  const near = F.hazards(ch, o).filter((h) => h.s > o.s - 8);
  const stone = ch.statics.filter((c) => c.a[2] > o.s - 8 && c.a[2] < o.s + 260);
  let best = null, bestScore = -Infinity;
  const w = R.halfWidth(o.s + 60) - 6;
  for (let u = -w; u <= w; u += 4) for (const v of [-9, 0, 8]) {
    let score = -Math.abs(u - o.u) * 0.05 - Math.abs(u) * 0.02 - Math.abs(v) * 0.05;
    for (const h of near) {
      const y = R.midY(h.s) + v, soon = 1 - clamp((h.s - o.s) / 320, 0, 0.8);
      score += Math.min(0, Math.hypot(u - h.hitU, y - h.hitY) - (h.r + R.R + 5)) * 6 * soon;
    }
    for (const c of stone) {
      const y = R.midY(c.a[2]) + v, dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], q = clamp(((u - c.a[0]) * dx + (y - c.a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      score += Math.min(0, Math.hypot(u - c.a[0] - dx * q, y - c.a[1] - dy * q) - (c.r + R.R + 3)) * 4;
    }
    for (const d of [40, 100, 160]) if (R.surface(R.midX(o.s + d) + u + Math.sign(u) * 8, o.s + d) > R.midY(o.s + d) + v - 8) score -= 40;
    if (score > bestScore) { bestScore = score; best = [u, v]; }
  }
  const bend = R.midX(o.s + 40) - 2 * R.midX(o.s) + R.midX(o.s - 40), drift = clamp(bend / 1600 * o.speed * o.speed * 0.09, -24, 24);
  return { x: clamp((best[0] - o.u) * 3 / 68 + drift / 68, -1, 1), y: clamp((best[1] - o.v) * 3 / 44, -1, 1), active: true };
}

function fly(input, opts, watch) {
  const o = R.create(0, opts);
  let wall = 0;
  while (!o.done && wall < 700) {
    R.step(o, input(o), DT); wall += DT;
    for (const k of ["s", "u", "v", "speed", "hull", "score"]) if (!Number.isFinite(o[k])) assert.fail(k + " is not a number at " + wall);
    if (watch) watch(o);
  }
  return { o, wall };
}

test("Challenge: a look-ahead pilot gets through without breaking the ship", () => {
  const { o } = fly(pilot, { challenge: true });
  assert.ok(o.done);
  assert.equal(o.breaks, 0, "broke up " + o.breaks + " times, hull " + o.hull);
  assert.ok(o.hull >= 50, "hull " + o.hull + " after " + o.contacts + " knocks");
  assert.ok(o.near >= 8, "near misses " + o.near);
  assert.ok(o.score > 500);
});

test("Challenge: hands off breaks the ship, and it comes back to a checkpoint", () => {
  let backAt = null, saves = 0;
  const { o } = fly(() => ({}), { challenge: true }, (s) => { if (s.back && backAt === null) backAt = [s.t, s.hull, s.checkpoint]; saves += s.saved; });
  assert.ok(o.breaks > 0, "never broke");
  assert.ok(backAt, "never restored");
  assert.equal(backAt[1], 60);
  assert.equal(backAt[0], ch.checkpoints.find((c) => c.id === backAt[2]).t);
  assert.ok(saves >= 1);
});

test("Scenic never breaks and has nothing falling", () => {
  const { o } = fly(() => ({ brake: true, active: true }), {});
  assert.ok(o.done); assert.equal(o.breaks, 0); assert.ok(o.hull >= 10); assert.equal(F.hazards(ch, o).length, 0);
});

test("a knock leaves a crack on the side that was hit, at most ten, and a second blow grows it", () => {
  const o = R.create(60, { challenge: true });
  F.knock(o, 0.5, "left");
  assert.equal(o.cracks.length, 1); assert.equal(o.cracks[0].part, "left"); assert.ok(o.cracks[0].p[0] < 0);
  assert.equal(o.cracks[0].p.length, 3); assert.equal(o.cracks[0].n.length, 3);
  for (let i = 0; i < 40; i++) { o.scrape = 0; o.safe = 0; F.knock(o, 0.5, ["left", "right", "nose", "tail", "belly"][i % 5]); }
  assert.ok(o.cracks.length <= F.MAX_CRACKS);
  assert.ok(o.cracks.some((c) => c.size > 1.3), "no crack grew");
  assert.equal(o.hull, 0);
});

test("each warning comes about a second and a quarter before the thing arrives", () => {
  for (const h of ch.hazards) assert.ok(F.LEAD >= 1.2 && F.LEAD <= 1.6 && h.r >= 4);
  assert.ok(ch.hazards.length > 30);
  for (const h of ch.hazards) assert.ok(ch.danger(R.tOfS(h.s)));
});

test("Challenge words exist in both languages", () => {
  const walk = (v) => { if (v && typeof v === "object") { if ("vi" in v) assert.ok(v.vi && v.en); else for (const x of Object.values(v)) walk(x); } };
  walk(R.TEXT);
});

test("the fracture pictures are broken in the middle, clean in the corners, and always the same", () => {
  const D = createRequire(import.meta.url)("../assets/journey/damage.js");
  for (const pane of [false, true]) {
    const a = D.fracture(128, 5, pane), at = (x, y) => a.slice((y * 128 + x) * 4, (y * 128 + x) * 4 + 4);
    assert.deepEqual(D.fracture(128, 5, pane), a);
    assert.equal(at(64, 64)[0], 255);
    for (const [x, y] of [[0, 0], [127, 0], [0, 127], [127, 127]]) assert.deepEqual([at(x, y)[0], at(x, y)[1]], [0, 0]);
    let gap = 0, rim = 0;
    for (let i = 0; i < a.length; i += 4) { if (a[i] > 128) gap++; if (a[i + 1] > 128) rim++; }
    assert.ok(gap > 100 && gap < 128 * 128 * 0.25 && rim > 100, `gap ${gap} rim ${rim}`);
  }
});

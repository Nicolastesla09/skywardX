// SKY-182 chapter 3: the route through the wormhole flown without a browser, and the wormhole's lens against the lab's maths.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../assets/journey/route-worm.js"), F = require("../assets/journey/flight.js"), P = require("../assets/lab/physics.js");
const Ground = require("../assets/journey/worm-ground.js");
const C = require("../assets/journey/chapters.js");
const DT = 1 / 60, ch = R.chapter, DEG = 180 / Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function toCapsule(u, y, s, c) {
  const d = [0, 1, 2].map((i) => c.b[i] - c.a[i]), p = [u - c.a[0], y - c.a[1], s - c.a[2]];
  const q = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1), 0, 1);
  return Math.hypot(...p.map((v, i) => v - d[i] * q)) - c.r;
}
const near = (s) => ch.statics.filter((c) => Math.max(c.a[2], c.b[2]) + c.r > s && Math.min(c.a[2], c.b[2]) - c.r < s);
function widest(s, y) {
  const here = near(s);
  let best = 0, from = null;
  for (let u = -70; u <= 70; u += 0.5) {
    const free = R.floor(u, s) < y - 1 && here.every((c) => toCapsule(u, y, s, c) > 0);
    if (free) { if (from === null) from = u; best = Math.max(best, u - from); } else from = null;
  }
  return best;
}

test("time line: scenes, captions and words are whole, in both languages", () => {
  assert.equal(R.END, 240);
  assert.ok(Math.abs(R.tOfS(R.sOfT(100)) - 100) < 0.01);
  assert.deepEqual(R.SCENES.map((c) => c.from), [0, 50, 82, 130, 150, 168, 226]);
  for (const c of R.CAPTIONS) { assert.ok(R.BADGE[c.badge], c.badge); assert.ok(c.text.vi && c.text.en && c.to > c.t); assert.ok(c.text.vi.length <= 130, c.text.vi); }
  for (let i = 1; i < R.CAPTIONS.length; i++) assert.ok(R.CAPTIONS[i].t >= R.CAPTIONS[i - 1].to);
  assert.equal(R.BADGE.hyp.vi, "Giả thuyết");
  assert.equal(R.BADGE.hyp.en, "Hypothesis");
  assert.ok(R.CAPTIONS.some((c) => c.t >= 50 && c.t < 60 && c.badge === "hyp"), "the wormhole is called a hypothesis as it appears");
  const words = JSON.stringify([R.TEXT, R.CAPTIONS]);
  const walk = (o) => { if (!o || typeof o !== "object") return; if ("vi" in o) assert.ok(o.vi && o.en, JSON.stringify(o)); else Object.values(o).forEach(walk); };
  walk(R.TEXT);
  assert.doesNotMatch(words, /interstellar|gargantua|endurance|ranger|stargate|star wars|avatar|dune/i);
  for (const c of ch.checkpoints) assert.ok(R.TEXT.savedAt[c.id], c.id);
  for (let i = 1; i < ch.statics.length; i++) assert.ok(ch.statics[i].a[2] >= ch.statics[i - 1].a[2]);
});

test("the third card: its scripts are there, and the other cards lead round to it", () => {
  const c = C.byId("worm");
  assert.equal(C.pick(new URLSearchParams("ch=worm")), c);
  for (const s of c.scripts) if (!(c.optional || []).includes(s)) assert.ok(existsSync(new URL("../" + s.slice(2), import.meta.url)), s);
  assert.match(c.scripts.at(-1), /journey\.js$/);
  assert.equal(C.other("dino").id, "hollow"); assert.equal(C.other("hollow").id, "worm"); assert.equal(C.other("worm").id, "dino");
});

test("the lens table agrees with the lab's ray tracing to 0.5 degrees", () => {
  const w = R.WORM;
  let worst = 0;
  for (const l of [30, 8, 3, 1.2, 0.5, -0.6, -2, -9]) {
    const table = R.lensTable(l), rim = R.rim(l);
    for (let k = 0; k <= 180; k++) {
      const th = k / DEG;
      if (Math.abs(th - rim) < 0.02) continue;   // at the very rim the ray goes round and round
      const r = P.wormRay(l, -Math.cos(th), w.rho, w.a, w.M), want = r.psi + Math.atan2(r.B / P.worm(r.l, w.rho, w.a, w.M).r, Math.abs(r.p)), got = R.lensRead(table, l, th);
      const d = Math.atan2(got.s, got.c) - want, off = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * DEG;
      worst = Math.max(worst, off);
      assert.ok(off < 0.5, `l ${l}, angle ${k}: off by ${off.toFixed(2)} degrees`);
      assert.equal(r.l > 0, th > rim, `l ${l}, angle ${k}: wrong sky`);
    }
  }
  assert.ok(worst > 0);
});

test("the ball grows from a coin to half the sky in 15 s, then the old one closes behind", () => {
  const ball = (t) => R.rim(R.lOfT(t)) * DEG;
  assert.ok(ball(50) < 3, "coin " + ball(50));
  for (let t = 50.25; t <= 90; t += 0.25) assert.ok(R.lOfT(t) <= R.lOfT(t - 0.25) + 1e-9, "goes back at " + t);
  assert.ok(Math.abs(ball(R.THROAT_T) - 90) < 1);
  assert.ok(180 - ball(82) < 10, "old sky still " + (180 - ball(82)));
  assert.equal(R.glance(66), 0); assert.ok(R.glance(72) > 0.99); assert.equal(R.glance(76), 0);
});

test("the lane is clear for the ship, the whole way", () => {
  for (let s = 0; s < R.S_END; s += 2) {
    const u = R.lane(s), y = R.midY(s);
    assert.ok(R.floor(u, s) < y - R.R, "floor at t " + R.tOfS(s).toFixed(2));
    for (const c of near(s)) assert.ok(toCapsule(u, y, s, c) > R.R, "thing at t " + R.tOfS(s).toFixed(2));
  }
});

test("what stands in the fire world and on the coast is solid on the route", () => {
  for (const [which, from, to] of [["fire", R.S_FIRE, R.S_HOLE], ["coast", R.S_COAST, R.S_END + 2000]]) {
    const list = Ground.solids(which);
    assert.ok(list.length > 0, which);
    for (const c of list) {
      const s = c.a[2] + from;
      if (s < to) assert.ok(ch.statics.some((o) => Math.abs(o.a[0] - c.a[0]) < 1e-6 && Math.abs(o.a[1] - c.a[1]) < 1e-6 && Math.abs(o.a[2] - s) < 1e-6 && o.r === c.r), which + " at " + s.toFixed(0));
    }
  }
});

test("there is always a gap of 2.4 ship widths", () => {
  for (let s = 0; s < R.S_END; s += 3) {
    const y = R.midY(s), gap = Math.max(...[-10, -5, 0, 5, 10, 18].map((v) => widest(s, y + v)));
    assert.ok(gap >= 2.4 * 9, "gap " + gap + " at t " + R.tOfS(s).toFixed(2));
  }
});

/* a plain look-ahead pilot, as in the other chapters' tests */
function pilot(o) {
  const hz = F.hazards(ch, o).filter((h) => h.s > o.s - 8);
  const things = ch.statics.filter((c) => c.a[2] > o.s - 12 && c.a[2] < o.s + 170);
  let best = null, bestScore = -Infinity;
  const home = R.lane(o.s + 60), w = R.halfWidth(o.s) - 2;
  for (let u = -w; u <= w; u += 3) for (const v of [-6, 0, 9]) {
    let score = -Math.abs(u - o.u) * 0.08 - Math.abs(u - home) * 0.3 - Math.abs(v) * 0.08;
    for (const h of hz) {
      const y = R.midY(h.s) + v, soon = 1 - clamp((h.s - o.s) / 320, 0, 0.8);
      score += Math.min(0, Math.hypot(u - h.hitU, y - h.hitY) - (h.r + R.R + 4)) * 6 * soon;
    }
    for (const c of things) score += Math.min(0, toCapsule(u, R.midY(c.a[2]) + v, c.a[2], c) - (R.R + 3)) * 4;
    if (score > bestScore) { bestScore = score; best = [u, v]; }
  }
  return { x: clamp((best[0] - o.u) * 3 / 68, -1, 1), y: clamp((best[1] - o.v) * 3 / 44, -1, 1), active: true };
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
  assert.ok(o.hull >= 40, "hull " + o.hull + ": " + hits.join(", "));
});

test("Challenge: hands off breaks the ship", () => {
  const { o } = fly(() => ({}), { challenge: true });
  assert.ok(o.breaks > 0, "never broke, hull " + o.hull);
});

test("the page's files say nothing they should not", () => {
  for (const f of ["route-worm", "worm-space", "scene-worm"]) {
    const text = readFileSync(new URL(`../assets/journey/${f}.js`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /blob:|\beval\(|new Function|https?:\/\/|interstellar|gargantua/i, f);
  }
});

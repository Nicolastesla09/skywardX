// SKY-234: the long watch, its logic and the true events of long roads.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { gate, viewAt, turn, drift, quality, night, TURN, CYCLE } from "../assets/starflight/watch.mjs";
const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { plan, along } = await import("../assets/starflight/voyage.mjs");
const { places, settle } = await import("../assets/starflight/places.mjs");
const { Flight } = await import("../assets/starflight/navigation.mjs");
const { open, marks, KEY } = await import("../assets/starflight/journey.mjs");
const { cleanJourney } = await import("../assets/starflight/logbook.mjs");
const { merge } = await import("../assets/starflight/sync.mjs");
const Astronomy = require("../assets/vendor/astronomy.browser.min.js");
const win = {};
for (const file of ["near-stars", "galaxies"])
  new Function("window", readFileSync(new URL("../assets/catalog/" + file + ".js", import.meta.url), "utf8"))(win);
const T0 = Date.parse("2027-01-15T00:00:00Z"), DAY = 86400, YEAR = 31557600;
const list = places({ stars: win.SkyNearStarsHYG, clouds: require("../assets/nebula/list.js").LIST,
  map: require("../assets/cosmic-map.js"), galaxies: win.SkyGalaxyData, astronomy: Astronomy, date: T0 });
const by = id => list.find(p => p.id === id);

test("frame gate: even pictures on 60, 90, 120 and 144 Hz displays, at 30 and on battery at 20", () => {
  for (const hz of [60, 90, 120, 144]) for (const fps of [30, 20]) {
    const g = gate(fps), at = [];
    for (let i = 0; i < hz * 20; i++) {
      const now = i * 1000 / hz + (i % 3 - 1) * .4;   // a display's own small wobble
      if (g.tick(now) && i > hz) at.push(now);
    }
    const gaps = at.slice(1).map((x, i) => x - at[i]), mean = gaps.reduce((s, x) => s + x, 0) / gaps.length;
    for (const d of gaps) assert.ok(Math.abs(d - mean) <= 2, `${hz} Hz ${fps} fps: gap ${d}, mean ${mean}`);
    const n = Math.round(mean * hz / 1000);
    assert.ok(Math.abs(mean - n * 1000 / hz) < .1 && Math.abs(n - hz / fps) <= .5, `${hz} Hz ${fps}: ${1000 / mean}`);
    if (fps === 30) assert.ok(1000 / mean > 28 && 1000 / mean <= 30.1);
  }
});

test("view plan: the goal at least half the time, turns of 10 s or more, nothing jumps", () => {
  let goal = 0, all = 0, last = null;
  const out = {};
  for (let t = TURN; t < TURN + CYCLE * 3; t += .1) {
    viewAt(t, out);
    all++;
    if (out.from === "goal" && out.to === "goal" && !out.sweep) goal++;
    // yaw with the goal at 0 and the way back half a turn away
    const yaw = { goal: 0, back: Math.PI }, y = yaw[out.from] + turn(yaw[out.from], yaw[out.to]) * out.mix + out.sweep;
    if (last !== null) assert.ok(Math.abs(turn(last, y)) / .1 < Math.PI / 8 * 1.6, `too fast at ${t}`);
    last = y;
  }
  assert.ok(goal / all >= .5, String(goal / all));
  assert.ok(TURN >= 8);
  assert.equal(viewAt(0).mix, 0);
  assert.equal(viewAt(TURN - .001).to, "goal");
});

test("view plan when the way back is dark: a second look about the goal in its place, to the other side", () => {
  const out = {}, lit = {};
  let last = 0, lowest = 0, highest = 0;
  for (let t = TURN; t < TURN + CYCLE; t += .1) {
    viewAt(t, out, true); viewAt(t, lit);
    assert.equal(out.from + out.to, "goalgoal", String(t));
    assert.ok(Math.abs(out.sweep - last) / .1 < Math.PI / 8, `jump at ${t}`);
    last = out.sweep;
    const s = t - TURN;
    if (s >= 60 && s < 100) { lowest = Math.min(lowest, out.sweep); highest = Math.max(highest, out.sweep); }
    else assert.deepEqual(out, lit);
    if (out.rest) assert.equal(out.sweep, 0);
  }
  assert.ok(lowest < -.5 && highest > .5);
  // it goes first the way the other sweep goes last
  assert.ok(viewAt(TURN + 70, out, true).sweep < 0 && viewAt(TURN + 170, lit).sweep > 0);
  assert.equal(viewAt(TURN + 30, out).rest, true);
  assert.equal(viewAt(TURN + 80, out).rest, false);
});

test("half a turn goes the same way whichever side of half it measures", () => {
  assert.ok(turn(0, Math.PI - .05) > 0);
  assert.ok(turn(0, Math.PI + .05) > 0);
  assert.ok(Math.abs(turn(3, -3) - (2 * Math.PI - 6)) < 1e-12);
});

test("burn-in path: within 24 px, a new place each minute, no leap", () => {
  let last = drift(0).slice(), places = new Set();
  for (let m = 1; m < 24 * 60; m++) {
    const [x, y] = drift(m);
    assert.ok(Math.abs(x) <= 12 && Math.abs(y) <= 12);
    assert.ok(Math.hypot(x - last[0], y - last[1]) <= 8);
    places.add(x + "," + y); last = [x, y];
  }
  assert.ok(places.size > 200);
});

test("quality: down after 30 s of heavy frames, up after 10 quiet minutes, no more than twice an hour", () => {
  const q = quality();
  let now = 0;
  const run = (cost, seconds) => {
    const steps = [];
    for (let i = 0; i < seconds; i++) { const s = q.feed(cost, 33, 1, now++); if (s) steps.push([s, now]); }
    return steps;
  };
  assert.deepEqual(run(25, 29), []);
  assert.deepEqual(run(25, 1).map(s => s[0]), [-1]);
  assert.deepEqual(run(10, 599), []);
  assert.deepEqual(run(10, 1).map(s => s[0]), [1]);
  // a device that is always a little too slow at full size does not swing
  const changes = [];
  for (let i = 0; i < 6 * 3600; i++) { const s = q.feed(q.down ? 10 : 25, 33, 1, now++); if (s > 0) changes.push(now); }
  for (let i = 2; i < changes.length; i++) assert.ok(changes[i] - changes[i - 2] >= 3600);
});

test("night is 22:00 to 6:00", () => {
  assert.deepEqual([21, 22, 0, 5, 6, 12].map(night), [false, true, true, true, false, false]);
});

function voyage(target, mode = "real") {
  settle(list, T0);
  const ship = new Flight(list);
  const kept = new Map(), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const journey = open(storage, list, T0);
  ship.sail(by(target), { mode, now: T0 });
  journey.save(ship, T0);
  return { ship, journey, storage, size: () => new TextEncoder().encode(storage.getItem(KEY)).length };
}
const andromeda = () => list.find(p => p.catId === "M31").id;

test("events come once, in order, at the times of the law of motion", () => {
  const { ship, journey } = voyage("M42");
  const road = ship.course.road, end = T0 + road.ship * 1000;
  ship.resume(end);
  const events = journey.watch(ship, end);
  assert.deepEqual(events.map(e => e.at), events.map(e => e.at).slice().sort((a, b) => a - b));
  const ids = events.map(e => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["speed:10", "halfc", "speed:90", "speed:99", "lightday", "lightmonth", "lightyear", "midpoint", "aboard:100", "earth:y1", "earth:y5", "aboard:y2", "sun:6"])
    assert.ok(ids.includes(id), id);
  const ten = events.find(e => e.id === "speed:10"), x = (1 / Math.sqrt(1 - .01) - 1) * 299792458 / 9.80665 * 299792458 / (299792458 * YEAR);
  assert.ok(Math.abs(ten.at - (T0 + along(road, x).ship * 1000)) < 1000);
  const year = events.find(e => e.id === "earth:y1");
  assert.ok(Math.abs(year.earth - YEAR) < 1, String(year.earth));
  assert.equal(journey.watch(ship, end + 1000).length, 0);
});

test("a day aboard is told once and the log keeps only the latest", () => {
  const { ship, journey } = voyage(andromeda());
  let told = [];
  for (let day = 1; day <= 12; day++) {
    const now = T0 + (day * DAY + 100) * 1000;
    ship.resume(now);
    told.push(...journey.watch(ship, now).map(e => e.id).filter(id => id.startsWith("day:")));
  }
  assert.deepEqual(told, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => "day:" + n));
  assert.deepEqual(journey.log.filter(e => e.id?.startsWith("day:")).map(e => e.id), ["day:12"]);
});

test("a road of more than 20 years aboard stays inside the log and the save", () => {
  const { ship, journey, storage, size } = voyage(andromeda());
  const whole = ship.course.seconds;
  assert.ok(whole > 20 * YEAR);
  journey.note("keep me", T0 + 1);
  for (let day = 1; day * DAY < whole + 40 * DAY; day += 9) {
    const now = T0 + day * DAY * 1000;
    ship.resume(now);
    journey.watch(ship, now);
  }
  journey.save(ship, T0 + 40 * YEAR * 1000);
  assert.ok(journey.log.length < 200, String(journey.log.length));
  assert.ok(journey.log.some(e => e.text === "keep me"));
  assert.ok(size() < 64 * 1024);
  const saved = JSON.parse(storage.getItem(KEY));
  assert.equal(cleanJourney(saved, list).log.length, saved.log.length);
});

test("marks of a voyage under way survive cleaning, and merging keeps one day line", () => {
  const { ship, journey, storage } = voyage(andromeda());
  const now = T0 + 25 * YEAR * 1000;
  ship.resume(now);
  journey.watch(ship, now);
  const saved = JSON.parse(storage.getItem(KEY));
  assert.ok(saved.course.passed.length > 40);
  assert.deepEqual(cleanJourney(saved, list).course.passed, saved.course.passed);
  const older = structuredClone(saved);
  older.log = older.log.map(e => e.id?.startsWith("day:") ? { ...e, id: "day:5", at: T0 + 5 * DAY * 1000 } : e);
  assert.equal(merge(saved, older, "mine").log.filter(e => e.id?.startsWith("day:")).length, 1);
});

test("a star passed within a light-year is told, the goal and the start are not", () => {
  settle(list, T0);
  const sun = by("Sun"), near = list.filter(p => p.type === "star").map(star => {
    const goal = star.pos.clone().multiplyScalar(3);
    return { star, goal };
  })[5];
  const course = { line: near.goal.length(), length: near.goal.length(), arc: 0, start: sun.pos.clone(), end: near.goal,
    sun: sun.pos.clone(), earthAt: sun.pos.clone(), mode: "real", origin: by("earth"), target: { id: "x" } };
  const star = marks(course, list).filter(m => m.id.startsWith("star:"));
  assert.equal(star.length, 1);
  assert.ok(star[0].id.length <= 40 && /cách/.test(star[0].vi));
});

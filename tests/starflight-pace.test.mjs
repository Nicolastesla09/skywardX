// SKY-245. The pace of time: a voyage can be hurried. The ship's physics is the same law of the road, only more of it
// goes by in a second of yours. The departure moment stays as it was (it names the voyage); what was hurried is kept
// beside it as `skip` seconds, so a closed, reloaded or second device carries on from the same place.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { places, settle } = await import("../assets/starflight/places.mjs");
const { Flight } = await import("../assets/starflight/navigation.mjs");
const { KEY, open } = await import("../assets/starflight/journey.mjs");
const { Pace, gears, limit } = await import("../assets/starflight/pace.mjs");
const { shift, merge, place, syncer } = await import("../assets/starflight/sync.mjs");
const { cleanJourney } = await import("../assets/starflight/logbook.mjs");
const { fleet } = await import("../assets/starflight/mission.mjs");

const Astronomy = require("../assets/vendor/astronomy.browser.min.js");
const map = require("../assets/cosmic-map.js");
const win = {};
for (const file of ["near-stars", "galaxies"])
  new Function("window", readFileSync(new URL("../assets/catalog/" + file + ".js", import.meta.url), "utf8"))(win);
const T0 = Date.parse("2027-01-15T00:00:00Z");
const list = places({ stars: win.SkyNearStarsHYG, clouds: require("../assets/nebula/list.js").LIST, map,
  galaxies: win.SkyGalaxyData, astronomy: Astronomy, date: T0 });
const by = id => list.find(p => p.id === id);
const world = () => { settle(list, T0); const ship = new Flight(list); ship.craft = fleet[2]; return ship; };
const store = () => {
  const data = new Map();
  return { data, getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => void data.set(k, String(v)) };
};
const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what || "value"}: ${a} is not ${b} +- ${tol}`);

test("the gears are powers of ten, up to what still leaves ten seconds", () => {
  assert.deepEqual(gears(12300), [1, 10, 100, 1000]);
  assert.deepEqual(gears(15), [1]);
  assert.deepEqual(gears(100), [1, 10]);
  assert.deepEqual(gears(55), [1, 3]);   // a compressed crossing still gives the key something to do
  assert.deepEqual(gears(29), [1]);
  assert.equal(gears(9.0e8).at(-1), 1e7);
  assert.deepEqual(gears(0), [1]);
});

test("the pace gives way before the half-way turn, during it and before arrival", () => {
  const c = (mode, t) => ({ mode, t, seconds: 12000 });
  close(limit(c("real", 0)), 1 + 6000 / 3, 1e-9, "far from the turn");
  close(limit(c("real", 5997)), 13, 1e-9, "three seconds short of the turn: the pace the turn is watched at");
  close(limit(c("real", 5940)), 21, 1e-9, "a minute short of it, coming down");
  assert.ok(limit(c("real", 6000)) <= 13 && limit(c("real", 6030)) <= 13, "the ship is seen turning");
  assert.ok(limit(c("real", 6100)) > 1000, "and then it runs again");
  close(limit(c("real", 11997)), 2, 1e-9, "three seconds short of the goal");
  close(limit(c("real", 12000)), 1, 1e-9);
  // a compressed trip does not turn over
  assert.ok(limit(c("cruise", 6000)) > 1000);
});

test("the pace eases in over about a second, keeps under the limit, and drops at once when told to stop", () => {
  const pace = new Pace(), c = { mode: "real", t: 100, seconds: 12300 };
  pace.set(100, c);
  let f = pace.step(c, 1 / 60);
  assert.ok(f > 1 && f < 40, "no jump in the first frame: " + f);
  for (let i = 0; i < 59; i++) f = pace.step(c, 1 / 60);
  assert.ok(f > 85 && f <= 100, "about there after a second: " + f);
  c.t = 6149.999 - 60 - 30;   // just short of the turn
  for (let i = 0; i < 600; i++) assert.ok((f = pace.step(c, 1 / 60)) <= limit(c) + 1e-9);
  assert.equal(pace.want, 100, "the wish stays");
  pace.stop();
  assert.equal(pace.step(c, 1 / 60), 1);
  assert.equal(pace.want, 1);
});

test("up and down walk the gears; a chosen gear stays while the limit holds it back", () => {
  const pace = new Pace(), c = { mode: "real", t: 0, seconds: 12300 };
  assert.deepEqual([pace.up(c), pace.up(c), pace.up(c), pace.up(c)], [10, 100, 1000, 1]);
  assert.equal(pace.up(c), 10);
  assert.equal(pace.down(c), 1);
  assert.equal(pace.down(c), 1);
  pace.set(1000, c);
  c.t = 12250;   // fifty seconds left: only the short crossing's ×3 is new, and the chosen gear stays
  assert.deepEqual(pace.offered(c), [1, 3, 1000]);
  for (let i = 0; i < 300; i++) assert.ok(pace.step(c, 1 / 60) <= limit(c));
  assert.equal(pace.set(1, c), 1);
  c.t = 12290;
  assert.deepEqual(pace.offered(c), [1]);
});

test("hurried, a real voyage runs `pace` voyage seconds a second and keeps its departure moment", () => {
  const ship = world(), course = ship.sail(by("Moon"), { mode: "real", now: T0 });
  let now = T0;
  for (let i = 0; i < 100; i++) {
    now += 100;
    ship.hasten(100, .1, now);
    ship.step(.1, {}, now);
  }
  close(course.t, 1000, .01, "ten seconds at a hundred");
  close(course.skip, 990, .01, "of which only ten passed by the clock");
  assert.equal(course.began, T0);
  close(course.state.ship, 1000, .01, "the ship's clock ran with it");
  assert.equal(course.hurried, now);
});

test("a hurried voyage is the same voyage after the page is closed and opened again", () => {
  const ship = world();
  ship.sail(by("Moon"), { mode: "real", now: T0 });
  ship.hasten(1000, 1, T0 + 1000);
  ship.step(.1, {}, T0 + 1000);
  const storage = store(), journey = open(storage, list, T0 + 1000);
  journey.save(ship, T0 + 1000);
  const again = world(), next = open(storage, list, T0 + 61000);
  assert.equal(next.restore(again, T0 + 61000), "under way");
  close(again.course.t, 1000 + 60, .01, "the minute away is added at ×1");
  assert.equal(again.course.began, T0);
  close(again.course.skip, 999, .01);
});

test("a system clock that steps back does not stop the speed lever from working, nor does the ship go back", () => {
  const ship = world(), course = ship.sail(by("Moon"), { mode: "real", now: T0 });
  ship.hasten(100, 1, T0 + 1000);
  ship.step(.1, {}, T0 + 1000);
  close(course.t, 100, .01);
  const hour = 3600e3;
  ship.step(.1, {}, T0 + 1100 - hour);
  close(course.t, 100, .01, "held, not turned round");
  ship.hasten(100, 1, T0 + 2000 - hour);
  ship.step(.1, {}, T0 + 2000 - hour);
  close(course.t, 200, .01, "and goes on when hurried");
});

test("at the highest gear a voyage arrives exactly, once, and the turn and the arrival are seen", () => {
  const ship = world(), course = ship.sail(by("Moon"), { mode: "real", now: T0 }), pace = new Pace();
  pace.set(1000, course);
  const turn = course.seconds / 2, total = course.seconds;
  let now = T0, turning = 0, ending = 0, real = 0, arrived = 0, last = 0;
  for (let i = 0; i < 60 * 600 && ship.course; i++) {
    const dt = 1 / 30;
    now += dt * 1000; real += dt;
    const factor = pace.step(course, dt);
    if (factor > 1) ship.hasten(factor, dt, now);
    if (ship.step(dt, {}, now)) arrived++;
    assert.ok(course.t <= total && course.t >= last, "never past the goal, never back");
    last = course.t;
    if (course.t > turn && course.t < turn + 60) turning += dt;
    if (course.t > total - 60) ending += dt;
  }
  assert.equal(arrived, 1);
  assert.equal(ship.course, null);
  assert.ok(turning > 3.5, "the flip takes a few seconds of your time: " + turning);
  assert.ok(ending > 8, "so does the last minute: " + ending);
  assert.ok(real < 90, "and the whole voyage is over in a short while: " + real);
  assert.ok(course.skip <= total);
});

test("hurried time is not time you have lived: the log counts it on the ship's clock, not on yours", () => {
  const storage = store(), journey = open(storage, list, T0), ship = world();
  const course = ship.sail(by("Proxima Centauri"), { mode: "real", now: T0 });
  journey.save(ship, T0);
  let now = T0;
  // one minute as it is
  now += 60e3; ship.step(.1, {}, now); journey.watch(ship, now);
  // ten seconds at ten million: three years on the ship's clock
  for (let i = 0; i < 100; i++) { now += 100; ship.hasten(1e7, .1, now); ship.step(.1, {}, now); if (i % 10 === 9) journey.watch(ship, now); }
  journey.watch(ship, now);
  assert.ok(journey.clocks.ship > 3 * 31557600, "ship clock " + journey.clocks.ship);
  close(journey.clocks.real, 70, 1, "lived");
  const events = journey.log.filter(e => e.type === "event");
  assert.ok(events.length > 3, "the road's marks are still passed");
  assert.ok(!events.some(e => /^(day:|aboard:)/.test(e.id)), "no days aboard that nobody lived: " + events.map(e => e.id));
  for (const e of journey.log) assert.ok(e.at >= T0 && e.at <= now, e.id + " at a moment that has been: " + (e.at - T0));
  assert.equal(new Set(events.map(e => e.id)).size, events.length, "each mark once");
  // the voyage then runs to its end at the highest gear; arrival is written once, at a true moment
  while (ship.course) { now += 100; ship.hasten(Math.min(1e7, 1 + (course.seconds - course.t) / 3), .1, now); ship.step(.1, {}, now); journey.watch(ship, now); }
  journey.save(ship, now);
  const arrivals = journey.log.filter(e => e.type === "arrive");
  assert.equal(arrivals.length, 1);
  assert.ok(arrivals[0].at >= T0 && arrivals[0].at <= now);
});

const saved = storage => JSON.parse(storage.data.get(KEY));

test("a voyage saved by an older page, without the new fields, goes on as before", () => {
  const storage = store(), journey = open(storage, list, T0), ship = world();
  ship.sail(by("Moon"), { mode: "real", now: T0 });
  journey.save(ship, T0);
  const raw = saved(storage);
  delete raw.course.skip; delete raw.course.hurried; delete raw.course.counted.skip;
  const cleaned = cleanJourney(raw, list);
  assert.equal(cleaned.course.skip, 0);
  const again = world(); again.unpack(cleaned);
  again.resume(T0 + 30e3);
  close(again.course.t, 30, .01);
});

test("a journey from a file or the server keeps what was hurried, and refuses nonsense there", () => {
  const storage = store(), journey = open(storage, list, T0), ship = world();
  ship.sail(by("Moon"), { mode: "real", now: T0 });
  ship.hasten(100, 5, T0 + 5000); ship.step(.1, {}, T0 + 5000);
  journey.save(ship, T0 + 5000);
  const raw = saved(storage), cleaned = cleanJourney(raw, list);
  close(cleaned.course.skip, 495, .01);
  assert.equal(cleaned.course.hurried, T0 + 5000);
  close(cleaned.course.counted.skip, 495, .01);
  for (const bad of [-5, "7", null, 1e99]) {
    const out = cleanJourney({ ...raw, course: { ...raw.course, skip: bad } }, list);
    assert.equal(out.course.skip, 0, String(bad));
  }
});

test("another device's clock: the moment of hurrying is shifted like every other time", () => {
  const j = { updated: T0, log: [], course: { began: T0, skip: 400, hurried: T0 + 5000 } };
  const out = shift(j, 7000);
  assert.deepEqual([out.course.began, out.course.hurried, out.course.skip], [T0 + 7000, T0 + 12000, 400]);
  assert.equal(shift({ ...j, course: { began: T0 } }, 7000).course.hurried, undefined);
});

const course = (extra = {}) => ({ mode: "real", began: T0, seconds: 1000, t: 0, target: { id: "Mars" }, passed: [], counted: { ship: 0, earth: 0 }, aboard: 0, ...extra });
const journeyOf = (extra = {}) => ({ v: 1, id: "a", rev: 1, updated: T0, craft: "c", anchor: "Earth", at: [0, 0, 0], local: [1, 2, 3], q: [0, 0, 0, 1],
  target: "Earth", course: null, visited: [], log: [], clocks: { ship: 0, earth: 0, real: 0 }, ...extra });

test("a hurried voyage is still the same road: marks and counts of both devices are joined, and the change is sent", () => {
  const mine = journeyOf({ course: course({ skip: 500, passed: ["a"], counted: { ship: 520, earth: 521, skip: 500 } }), clocks: { ship: 520, earth: 521, real: 20 } });
  const theirs = journeyOf({ course: course({ skip: 100, passed: ["b"], counted: { ship: 130, earth: 131, skip: 100 } }), clocks: { ship: 130, earth: 131, real: 30 } });
  const out = merge(mine, theirs, "mine");
  assert.deepEqual(out.course.passed.sort(), ["a", "b"]);
  assert.deepEqual(out.course.counted, { ship: 520, earth: 521, skip: 500 });
  assert.equal(out.clocks.real, 30);
  assert.notEqual(place(mine), place(journeyOf({ course: course() })));
  assert.equal(place(journeyOf({ course: course() })), place(journeyOf({ course: course({ skip: 0 }) })));
});

// The server of one row, as in worker/src/voyage.js.
function server() {
  let row = null;
  return { get row() { return row; }, set row(v) { row = v; },
    request: async (path, body) => {
      if (path === "session") return { ok: true, authenticated: true, user: { id: "u" } };
      if (!body) return { ok: true, voyage: structuredClone(row) };
      if (row ? body.base !== row.rev || (body.device !== row.helm && !body.take) : body.base !== 0) return { ok: true, accepted: false, voyage: structuredClone(row) };
      row = { rev: (row?.rev || 0) + 1, helm: body.device, body: structuredClone(body.body) };
      return { ok: true, accepted: true, rev: row.rev };
    } };
}
// One device with its own saved journey and ship.
function device(name, srv, at) {
  const storage = store(), journey = open(storage, list, at), ship = world(), kept = [];
  const sync = syncer({
    request: srv.request, device: name + "-device", storage: store(), now: () => at,
    prepare: () => { journey.save(ship, self.now); return journey.data; }, peek: () => journey.data,
    clean: raw => cleanJourney(raw, list), keep: other => kept.push(other),
    apply: (next, { backup } = {}) => { if (backup) kept.push(backup); return journey.take(next, ship, place(journey.data) !== place(next), self.now); },
    choose: { journeys: async () => "theirs", account: async () => true }, onChange() {},
  });
  const self = { journey, ship, sync, kept, now: at };
  return self;
}

test("the phone hurries, the computer takes the helm: it goes on from there, and nothing is set aside as lost", async () => {
  const srv = server(), phone = device("phone", srv, T0);
  phone.ship.sail(by("Proxima Centauri"), { mode: "real", now: T0 });
  await phone.sync.run();
  const pc = device("laptop", srv, T0 + 2000);
  await pc.sync.run();
  assert.equal(pc.ship.course.target.id, "Proxima Centauri");
  // the phone hurries and sends; then hurries on without sending
  for (const [ms, pace] of [[5000, 1e6], [6000, 1e6]]) {
    phone.now = T0 + ms;
    phone.ship.hasten(pace, 1, phone.now); phone.ship.step(.1, {}, phone.now);
    if (ms === 5000) await phone.sync.run();
  }
  pc.now = T0 + 7000;
  await pc.sync.run({ take: true });
  close(pc.ship.course.t, 1e6 + 6, .5, "from where the phone last said it was");
  assert.ok(srv.row.body.course.skip > 9e5);
  phone.now = T0 + 9000;
  await phone.sync.run();
  assert.equal(phone.kept.length, 0, "the same road further on is not a lost course");
  close(phone.ship.course.t, pc.ship.course.t + 2, .5, "the phone follows the helm");
  assert.equal(phone.journey.log.filter(e => e.type === "depart").length, 1);
  const marks = phone.journey.log.filter(e => e.type === "event").map(e => e.id);
  assert.equal(new Set(marks).size, marks.length, "no mark twice: " + marks);
});

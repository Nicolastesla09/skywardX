import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { G, REAL_MAX_LY, plan, at, along, optics } = await import("../assets/starflight/voyage.mjs");
const { places, settle } = await import("../assets/starflight/places.mjs");
const { Flight, KM_PER_LY } = await import("../assets/starflight/navigation.mjs");
const { galaxyAxis } = await import("../assets/starflight/galaxy-axis.mjs");
const { KEY, open, marks } = await import("../assets/starflight/journey.mjs");
const { description } = await import("../assets/starflight/survey.mjs");
const { fleet } = await import("../assets/starflight/mission.mjs");

const Astronomy = require("../assets/vendor/astronomy.browser.min.js");
const map = require("../assets/cosmic-map.js");
const win = {};
for (const file of ["near-stars", "galaxies"])
  new Function("window", readFileSync(new URL("../assets/catalog/" + file + ".js", import.meta.url), "utf8"))(win);
const sources = (date) => ({ stars: win.SkyNearStarsHYG, clouds: require("../assets/nebula/list.js").LIST, map,
  galaxies: win.SkyGalaxyData, astronomy: Astronomy, date });

const DAY = 86400, YEAR = 31557600, AU_KM = 149597870.7;
const AU = AU_KM / KM_PER_LY, METRE = 1 / (KM_PER_LY * 1000);
const T0 = Date.parse("2027-01-15T00:00:00Z");
const list = places(sources(T0));
const by = (id) => list.find((p) => p.id === id);
const close = (actual, wanted, tolerance, what) =>
  assert.ok(Math.abs(actual - wanted) <= tolerance, `${what || "value"}: ${actual} is not ${wanted} +- ${tolerance}`);
const world = (date = T0) => { settle(list, date); return new Flight(list); };
const fix = (id, ms) => by(id).locate ? by(id).locate(ms) : by(id).pos.clone();
const store = (initial) => {
  const data = new Map(initial ? [[KEY, initial]] : []);
  return { data, getItem: (k) => data.has(k) ? data.get(k) : null, setItem: (k, v) => void data.set(k, String(v)) };
};
const finite = (v) => [v.x, v.y, v.z].every(Number.isFinite);
const nose = (ship) => new THREE.Vector3(0, 0, -1).applyQuaternion(ship.orientation);

test("law: ship and Earth time of a 1 g trip", () => {
  assert.equal(G, 9.80665);
  assert.equal(REAL_MAX_LY, 4e6);
  close(plan(384400 / KM_PER_LY).ship / 3600, 3.5, .05, "Moon, hours");
  close(plan(.52 * AU).ship / DAY, 2.06, .05, "Mars, days");
  close(plan(4.246).ship / YEAR, 3.5, .05, "Proxima, years aboard");
  close(plan(4.246).earth / YEAR, 5.9, .05, "Proxima, Earth years");
  close(plan(26670).ship / YEAR, 19.8, .1, "galactic centre");
  close(plan(2.5e6).ship / YEAR, 28.6, .1, "Andromeda");
  const zero = plan(0);
  assert.deepEqual([zero.ship, zero.earth, zero.beta, zero.gamma], [0, 0, 0, 1]);
  assert.throws(() => plan(-1), RangeError);
  assert.throws(() => plan(NaN), RangeError);
});

test("law: at and along are inverse from 1 km to the edge, x + left is the distance", () => {
  for (const d of [1e-13, 1e-10, 3e-8, 1e-5, 1e-2, 1, 4.246, 26670, 2.5e6, 4e6, 4.65e10]) {
    const p = plan(d);
    let last = -1;
    for (const f of [0, 1e-9, 1e-4, .1, .25, .499999, .5, .500001, .75, .9, .99, .999999, 1]) {
      const s = at(p, f * p.ship);
      for (const k of ["x", "left", "beta", "gamma", "ship", "earth"]) assert.ok(Number.isFinite(s[k]), `${k} at ${d} ${f}`);
      close(s.x + s.left, d, d * 1e-12, "x + left");
      assert.ok(s.beta >= 0 && s.beta < 1, `beta ${s.beta} at ${d} ${f}`);
      assert.ok(s.x >= last, "x never decreases");
      last = s.x;
      const back = along(p, s.x);
      close(at(p, back.ship).x, s.x, s.x * 1e-9, `x again at ${d} ${f}`);
      if (f <= .99 && d <= REAL_MAX_LY) {
        close(back.ship, s.ship, s.ship * 1e-9, `ship time at ${d} ${f}`);
        close(back.earth, s.earth, s.earth * 1e-9, `Earth time at ${d} ${f}`);
        assert.equal(back.phase, s.phase === "done" ? "done" : back.phase);
      }
    }
    assert.equal(at(p, 0).x, 0);
    assert.equal(at(p, p.ship).phase, "done");
    assert.equal(at(p, p.ship * 2).left, 0);
    assert.equal(at(p, p.ship * 2).beta, 0);
    assert.equal(along(p, d).phase, "done");
    assert.equal(along(p, d / 4).phase, "rise");
    assert.equal(along(p, d * .75).phase, "fall");
  }
});

test("optics: aberration and Doppler seen from the ship", () => {
  const side = optics(.5, 0);
  close(side.cos, .5, 1e-12);
  close(side.doppler, 1.1547, 1e-4);
  close(optics(.5, 1).doppler, Math.sqrt(3), 1e-12);
  close(optics(.5, -1).cos, -1, 1e-12);
  assert.deepEqual(optics(0, .3), { cos: .3, doppler: 1 });
  for (const c of [-1, -.3, 0, 1]) {
    const o = optics(1, c);
    assert.ok(Number.isFinite(o.cos) && Number.isFinite(o.doppler) && o.doppler > 0);
  }
});

test("places: unique, finite, named, described, 120 to 220 of them on seven levels", () => {
  assert.ok(list.length >= 120 && list.length <= 220, "count " + list.length);
  assert.equal(new Set(list.map((p) => p.id)).size, list.length);
  assert.equal(list[0].id, "earth");
  const types = new Set(["earth", "sun", "planet", "star", "gas", "hole", "galaxy", "cluster", "edge"]);
  for (const p of list) {
    assert.ok(types.has(p.type), p.id + " " + p.type);
    assert.ok(finite(p.pos) && p.unit > 0 && Number.isFinite(p.unit), p.id);
    assert.ok(map.LEVEL_IDS.includes(p.level), p.id + " level " + p.level);
    assert.ok(p.name.vi && p.name.en, p.id);
    for (const lang of ["vi", "en"]) assert.ok(description(p, lang).length > 20, p.id + " " + lang);
  }
  assert.deepEqual([...new Set(list.map((p) => p.level))].sort(), [...map.LEVEL_IDS].sort());
  for (const id of ["earth", "Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto",
    "Proxima Centauri", "Sirius", "M42", "SgrA", "LMC", "M31", "Virgo", "Horizon"]) assert.ok(by(id), "missing " + id);
  assert.ok(by("Mars").map && by("M42").cloud && by("Sirius").spectrum && by("Saturn").rings);
  assert.equal(by("Sun").pos.length(), 0);
  close(by("SgrA").pos.length(), 26673, 1);
  close(by("M31").pos.length(), 2.53e6, 5e4);
  assert.ok(by("SgrA").pos.x > 26000, "galactic centre on +X");
});

test("places: Moon and Earth at true distances, settle moves them", () => {
  for (const date of ["2027-01-15T00:00:00Z", "2030-06-01T00:00:00Z"]) {
    settle(list, new Date(date));
    const km = by("Moon").pos.distanceTo(by("earth").pos) * KM_PER_LY;
    assert.ok(km > 356000 && km < 407000, "Moon " + km);
    const au = by("earth").pos.length() / AU;
    assert.ok(au > .983 && au < 1.017, "Earth " + au);
    close(by("Neptune").pos.length() / AU, 30, .5);
  }
  const before = by("Mars").pos.clone();
  settle(list, T0 + 30 * DAY * 1000);
  assert.ok(before.distanceTo(by("Mars").pos) > .1 * AU);
  settle(list, T0);
});

test("flight: a metre stays a metre beside M31 and beside Proxima", () => {
  const ship = world();
  for (const id of ["M31", "Proxima Centauri"]) {
    ship.arrive(by(id));
    assert.equal(ship.anchor, by(id));
    ship.local.set(0, 0, 1e-5);
    const before = ship.to(by(id), new THREE.Vector3());
    ship.shift(new THREE.Vector3(0, 0, METRE));
    const after = ship.to(by(id), new THREE.Vector3());
    close(before.sub(after).length() / METRE, 1, 1e-3, id);
    close((ship.local.z - 1e-5) / METRE, 1, 1e-3, id);
    assert.equal(ship.anchor, by(id));
    close(ship.position.distanceTo(by(id).pos), 1e-5, 1e-8);
  }
});

test("flight: the moored ship rides with its planet; an outside write of position is taken", () => {
  const ship = world();
  ship.arrive(by("Mars"));
  const rel = ship.local.clone();
  settle(list, T0 + 40 * DAY * 1000);
  close(ship.position.distanceTo(by("Mars").pos), rel.length(), 1e-12);
  assert.deepEqual(ship.local.toArray(), rel.toArray());
  ship.position.fromArray([0, 0, 2]);
  assert.deepEqual(ship.position.toArray(), [0, 0, 2]);
  close(ship.to(ship.anchor).add(ship.position).distanceTo(ship.anchor.pos), 0, 1e-12);
});

test("real voyage: arrives where the planet will be, never goes back, arrives once, ignores the stick", () => {
  const ship = world();
  const course = ship.sail(by("Mars"), { mode: "real", now: T0, fix });
  assert.equal(ship.course, course);
  const total = course.seconds * 1000;
  assert.ok(total > DAY * 1000 && total < 9 * DAY * 1000);
  assert.equal(ship.motion().factor, 1);
  ship.step(.1, { yaw: 1, thrust: 1, lift: 1 }, T0 + total / 4);
  assert.equal(ship.course, course, "an accidental touch must not end it");
  const x = ship.motion().x, place = ship.position.clone();
  assert.ok(x > 0 && ship.motion().beta > 0 && ship.motion().phase === "rise");
  ship.step(.1, {}, T0 - YEAR * 1000);
  assert.equal(ship.motion().x, x, "clock set backwards");
  assert.deepEqual(ship.position.toArray(), place.toArray());
  settle(list, T0 + total + 1000);
  assert.equal(ship.step(.1, {}, T0 + YEAR * 1000), by("Mars"), "a year ahead");
  assert.equal(ship.step(.1, {}, T0 + 2 * YEAR * 1000), undefined);
  assert.equal(ship.course, null);
  assert.equal(ship.anchor, by("Mars"));
  close(ship.position.distanceTo(by("Mars").pos), 3.35 * by("Mars").unit, 1e-11);
  assert.ok(ship.visited.has("Mars"));
  settle(list, T0);
});

test("real voyage: the length of the road is the gap between the two moving bodies at half time", () => {
  const ship = world(), asked = [];
  const course = ship.sail(by("Jupiter"), { mode: "real", now: T0, fix: (id, ms) => (asked.push([id, ms]), fix(id, ms)) });
  const half = T0 + course.seconds * 500;
  assert.deepEqual(asked.map(([id]) => id), ["Jupiter", "earth", "Jupiter", "earth"]);
  close(asked[3][1], half, 600000);
  close(course.length, fix("Jupiter", half).distanceTo(fix("earth", half)), 6 * by("Jupiter").unit);
});

test("real voyage to the Moon: three and a half hours, riding with the Earth at first and with the Moon at the end", () => {
  const ship = world(), moon = by("Moon"), home = by("earth");
  const course = ship.sail(moon, { mode: "real", now: T0 }), total = course.seconds;
  assert.ok(total > 3.2 * 3600 && total < 3.7 * 3600, total / 3600 + " h");
  // every ten seconds the bodies move on; the push the ship would feel stays near one g all the way
  const step = 10, points = [];
  for (let t = 0; t <= total; t += step) {
    settle(list, T0 + t * 1000); ship.step(.1, {}, T0 + t * 1000);
    points.push(ship.to(home).negate().multiplyScalar(KM_PER_LY * 1000));    // metres from the Earth
  }
  close(points[1].distanceTo(points[0]), .5 * 9.80665 * step * step, 300);
  // The way round the Earth (course.arc) is a drawn path, not a flown one; the law holds on the straight road after it.
  const n = 18, straight = along(course.road, course.arc).ship / step; let most = 0;
  for (let i = Math.ceil(straight) + 1; i + 2 * n < points.length; i += n) {
    const a = points[i].clone().add(points[i + 2 * n]).addScaledVector(points[i + n], -2).length() / (n * step) ** 2;
    most = Math.max(most, a);
  }
  assert.ok(most < 1.15 * 9.80665, "push " + most);
  settle(list, T0 + total * 1000 + 1000);
  assert.equal(ship.step(.1, {}, T0 + total * 1000 + 1000), moon);
  close(ship.to(moon).length(), 3.35 * moon.unit, 1e-13);
  settle(list, T0);
});

test("real voyage: tail first after the midpoint, brake ends it, far targets are refused", () => {
  const ship = world();
  const course = ship.sail(by("Proxima Centauri"), { mode: "real", now: T0 });
  const half = course.seconds * 500;
  ship.step(.1, {}, T0 + half / 2);
  assert.ok(nose(ship).dot(ship.motion().dir) > .99);
  ship.step(.1, {}, T0 + half + 61000);
  assert.equal(ship.motion().phase, "fall");
  assert.ok(nose(ship).dot(ship.motion().dir) < -.99);
  ship.step(.1, { brake: true }, T0 + half + 62000);
  assert.equal(ship.course, null);
  assert.equal(ship.motion(), null);
  const stopped = ship.position.clone();
  ship.step(.1, {}, T0 + 2 * half);
  assert.deepEqual(ship.position.toArray(), stopped.toArray());
  assert.throws(() => ship.sail(by("Virgo"), { mode: "real", now: T0 }), RangeError);
  assert.equal(ship.course, null);
  assert.ok(ship.sail(by("Virgo"), { mode: "cruise", seconds: 60, now: T0 }));
});

test("departure behind the body: the ship goes round Earth, also on a real course", () => {
  const ship = world(), home = by("earth");
  const behind = { id: "behind", type: "star", name: { vi: "x", en: "x" }, unit: 1e-7,
    pos: home.pos.clone().add(new THREE.Vector3(0, 0, -4)) };
  const course = ship.sail(behind, { mode: "real", now: T0 });
  assert.ok(course.arc > 0);
  for (let i = 0; i <= 400; i++) {
    ship.step(.1, {}, T0 + i * 20000);
    assert.ok(ship.to(home).length() > 1.5 * home.unit, "through Earth at " + i);
  }
  ship.step(.1, {}, T0 + course.seconds * 1000);
  assert.equal(ship.anchor, behind);
});

test("cruise: eased over the chosen time, clocks of the same road, steering ends it", () => {
  const ship = world();
  const course = ship.sail(by("M31"), { mode: "cruise", seconds: 60, now: T0 });
  const arc = course.outward ? 1.5 : 0;
  for (let i = 0; i < Math.round((arc + (60 - arc) / 2) * 60); i++) ship.step(1 / 60, {}, T0 + i * 1000 / 60);
  const half = ship.motion();
  close(half.x / half.distance, .5, .02);
  close(half.factor, plan(half.distance).ship / 60, half.factor * 1e-9);
  close(half.ship, along(plan(half.distance), half.x).ship, 1);
  for (let i = 0; i < 1802; i++) ship.step(1 / 60, {}, T0 + 30000 + i * 1000 / 60);
  assert.equal(ship.course, null);
  assert.equal(ship.anchor, by("M31"));
  close(ship.local.length(), 1.1 * by("M31").unit, 1);
  ship.sail(by("earth"), { mode: "cruise", seconds: 60, now: T0 });
  ship.step(.1, { yaw: .5 }, T0 + 100);
  assert.equal(ship.course, null);
});

test("journey: closing and opening in the middle gives the same place as staying open", () => {
  for (const [mode, seconds] of [["real"], ["cruise", 3600]]) {
    const storage = store(), ship = world(), journey = open(storage, list, T0);
    assert.equal(journey.restore(ship, T0), "new");
    ship.craft = fleet[2];
    const course = ship.sail(by("Proxima Centauri"), { mode, seconds, now: T0, fix });
    assert.ok(journey.save(ship, T0));
    const later = T0 + course.seconds * 400;
    ship.step(.1, {}, later);
    const other = world(), again = open(storage, list, later);
    assert.equal(again.restore(other, later), "under way");
    assert.deepEqual(other.position.toArray(), ship.position.toArray(), mode);
    assert.deepEqual(other.orientation.toArray(), ship.orientation.toArray(), mode);
    assert.equal(other.craft, fleet[2]);
    assert.equal(other.target.id, "Proxima Centauri");
    other.step(.1, { thrust: 0 }, later + 1000);
    assert.ok(other.motion().x > ship.motion().x);
  }
});

test("journey: a clock set back or a year ahead never turns the ship back, arrival happens once", () => {
  const storage = store(), ship = world(), journey = open(storage, list, T0);
  const course = ship.sail(by("Jupiter"), { mode: "real", now: T0, fix });
  const total = course.seconds * 1000;
  ship.step(.1, {}, T0 + total / 2);
  journey.save(ship, T0 + total / 2);
  let other = world(), again = open(storage, list, T0 - YEAR * 1000);
  assert.equal(again.restore(other, T0 - YEAR * 1000), "under way");
  close(other.motion().x, ship.motion().x, 0);
  const year = T0 + YEAR * 1000;
  other = world(year); again = open(storage, list, year);
  assert.equal(again.restore(other, year), "arrived");
  assert.equal(other.anchor.id, "Jupiter");
  close(other.local.length(), 3.35 * by("Jupiter").unit, 1e-11);
  again.save(other, year);
  const third = world(year), last = open(storage, list, year);
  assert.equal(last.restore(third, year), "moored");
  assert.equal(last.log.filter((e) => e.type === "arrive").length, 1);
  assert.equal(last.log.filter((e) => e.type === "depart").length, 1);
  settle(list, T0);
});

test("journey: each event fires once, also those passed while the page was closed", () => {
  const storage = store(), ship = world(), journey = open(storage, list, T0);
  const course = ship.sail(by("Proxima Centauri"), { mode: "real", now: T0 });
  journey.save(ship, T0);
  const all = marks(course);
  for (const id of ["orbit:Jupiter", "orbit:Neptune", "heliopause", "lightday", "lightyear", "halfc", "midpoint", "aboard:year"])
    assert.ok(all.some((m) => m.id === id), "no mark " + id);
  assert.ok(!all.some((m) => m.id === "cmb" || m.id === "andromeda"));
  for (const m of all) assert.ok(m.vi && m.en && (Number.isFinite(m.x) || Number.isFinite(m.ship)), m.id);
  ship.step(.1, {}, T0 + 14 * DAY * 1000);
  const first = journey.watch(ship, T0 + 14 * DAY * 1000).map((e) => e.id);
  assert.ok(first.includes("orbit:Neptune") && first.includes("aboard:week") && !first.includes("lightyear"));
  assert.deepEqual(journey.watch(ship, T0 + 14 * DAY * 1000), []);
  const end = T0 + course.seconds * 1000 + DAY * 1000;
  const other = world(end), again = open(storage, list, end);
  assert.equal(again.restore(other, end), "arrived");
  const rest = again.watch(other, end);
  const ids = rest.map((e) => e.id);
  assert.ok(ids.includes("lightyear") && ids.includes("midpoint") && ids.includes("halfc"));
  assert.ok(!ids.some((id) => first.includes(id)), "fired twice");
  // SKY-234: the latest day aboard is told as well, and a star passed (marks() needs the stars for that).
  assert.deepEqual([...first, ...ids].filter((id) => !id.startsWith("day:")).sort(), marks(course, list).map((m) => m.id).sort());
  assert.ok(rest.every((e) => e.at <= end && e.at > T0 + 14 * DAY * 1000));
  close(again.clocks.ship, course.seconds, 1);
  close(again.clocks.earth, plan(course.length).earth, 1);
  again.save(other, end);
  const third = world(end), last = open(storage, list, end);
  last.restore(third, end);
  assert.deepEqual(last.watch(third, end), []);
  settle(list, T0);
});

test("marks: the sky lights up ahead and the disc is left on the way to Andromeda", () => {
  const ship = world();
  const course = ship.sail(by("M31"), { mode: "real", now: T0 });
  const all = marks(course), ids = all.map((m) => m.id);
  for (const id of ["cmb", "disc", "andromeda", "sun:1", "sun:6"]) assert.ok(ids.includes(id), id);
  const cmb = at(plan(course.length), along(plan(course.length), all.find((m) => m.id === "cmb").x).ship);
  close(2.725 * optics(cmb.beta, 1).doppler, 798, 1);
  const moon = world().sail(by("Moon"), { mode: "real", now: T0 });
  assert.ok(!marks(moon).some((m) => m.id === "lightday" || m.id === "halfc"));
});

test("journey: damaged, foreign and older saves start at Earth and are kept", () => {
  for (const raw of ["{", "null", '"hello"', '{"v":0,"p":[1,2,3]}', '{"other":"app"}',
    '{"v":1,"id":"a","rev":1,"anchor":"earth","local":[null,0,0],"q":[0,0,0,1],"log":[]}',
    '{"v":1,"id":"a","rev":1,"anchor":"earth","local":[0,0,0],"q":[0,0,0,1],"course":{"mode":"real"},"log":[]}']) {
    const storage = store(raw), ship = world(), journey = open(storage, list, T0);
    assert.equal(journey.restore(ship, T0), "new", raw);
    assert.equal(ship.anchor.id, "earth");
    assert.equal(ship.course, null);
    assert.equal(storage.getItem(KEY + "_damaged"), raw);
    assert.ok(journey.save(ship, T0));
    assert.equal(JSON.parse(storage.getItem(KEY)).v, 1);
  }
  const broken = { getItem() { throw Error("no"); }, setItem() { throw Error("no"); } };
  const ship = world(), journey = open(broken, list, T0);
  assert.equal(journey.restore(ship, T0), "new");
  assert.equal(journey.save(ship, T0), false);
  journey.note("still here", T0);
  assert.equal(journey.log.length, 1);
});

test("journey: a target or anchor that left the list does not strand the voyage", () => {
  const storage = store(), ship = world(), journey = open(storage, list, T0);
  const course = ship.sail(by("Sirius"), { mode: "real", now: T0 });
  journey.save(ship, T0);
  const smaller = list.filter((p) => p.id !== "Sirius");
  const other = new Flight(smaller), again = open(storage, smaller, T0 + 1000);
  assert.equal(again.restore(other, T0 + DAY * 1000), "under way");
  assert.equal(other.course.target.id, "Sirius");
  assert.equal(other.step(.1, {}, T0 + course.seconds * 1000 + 1).id, "Sirius");
  again.save(other, T0 + course.seconds * 1000 + 1);
  const where = other.position.clone();
  const third = new Flight(smaller), last = open(storage, smaller, T0);
  assert.equal(last.restore(third, T0), "moored");
  close(third.position.distanceTo(where), 0, 1e-9);
});

test("journey: a mark during a real voyage keeps the voyage", () => {
  const storage = store(), ship = world(), journey = open(storage, list, T0);
  ship.sail(by("Jupiter"), { mode: "real", now: T0, fix });
  ship.target = by("Mars");
  journey.save(ship, T0);
  const other = world(), again = open(storage, list, T0 + 1000);
  assert.equal(again.restore(other, T0 + 1000), "under way");
  assert.equal(other.course.target.id, "Jupiter");
  assert.equal(other.target.id, "Mars");
});

test("journey: the older tab does not overwrite the newer one", () => {
  const storage = store(), a = world(), first = open(storage, list, T0);
  first.save(a, T0);
  const b = world(), second = open(storage, list, T0 + 1000);
  second.restore(b, T0 + 1000);
  b.sail(by("Mars"), { mode: "real", now: T0 + 1000 });
  assert.ok(second.save(b, T0 + 1000));
  assert.equal(second.stale, false);
  const kept = storage.getItem(KEY);
  assert.equal(first.save(a, T0 + 2000), false);
  assert.equal(first.stale, true);
  first.note("late", T0 + 3000);
  assert.equal(storage.getItem(KEY), kept);
  // two tabs that both started without a save
  const empty = store(), one = open(empty, list, T0), two = open(empty, list, T0);
  assert.ok(two.save(world(), T0 + 10));
  assert.equal(one.save(world(), T0 + 20), false);
  assert.equal(one.stale, true);
});

test("journey: plain JSON under 64 KB, at most 400 entries and 500 characters", () => {
  const storage = store(), ship = world(), journey = open(storage, list, T0);
  journey.save(ship, T0);
  for (let i = 0; i < 600; i++) journey.note("đường xa ".repeat(100) + i, T0 + i);
  assert.ok(journey.log.length <= 400);
  assert.ok(journey.log.every((e) => e.text.length <= 500));
  assert.ok(Buffer.byteLength(storage.getItem(KEY)) < 64 * 1024);
  assert.ok(journey.log.at(-1).text.length > 400, "newest kept");
  const data = JSON.parse(storage.getItem(KEY));
  for (const k of ["v", "id", "rev", "updated", "craft", "anchor", "local", "q", "target", "course", "visited", "log", "clocks"])
    assert.ok(k in data, k);
});

test("journey: a jump and a picture go into the log under the same limits as notes", () => {
  const storage = store(), ship = world(), journey = open(storage, list, T0);
  journey.save(ship, T0);
  assert.equal(journey.record("jump", { id: "M31", vi: "Tiên Nữ", en: "Andromeda", extra: "x" }, T0 + 1), true);
  journey.record("picture", { id: "earth", pic: "p".repeat(200), vi: "a".repeat(900) }, T0 + 2);
  assert.equal(journey.record("event", { id: "made-up" }, T0 + 3), false);
  const kept = JSON.parse(storage.getItem(KEY)).log;
  assert.deepEqual(kept.map((e) => e.type), ["jump", "picture"]);
  assert.equal(kept[0].extra, undefined);
  assert.equal(kept[1].pic.length, 64);
  assert.equal(kept[1].vi.length, 300);
  for (let i = 0; i < 500; i++) journey.record("jump", { id: "M31" }, T0 + 10 + i);
  assert.ok(journey.log.length <= 400);
  assert.ok(Buffer.byteLength(storage.getItem(KEY)) < 64 * 1024);
});

test("a galaxy is met from at least 35 degrees above its disc, by road and by jump", () => {
  const discs = list.filter((p) => p.type === "galaxy");
  assert.ok(discs.length > 20);
  for (const g of discs) {
    const ship = world(), axis = new THREE.Vector3(...galaxyAxis(g));
    const height = (v) => Math.abs(v.clone().normalize().dot(axis));
    assert.ok(height(ship.sail(g, { mode: "cruise", seconds: 60, now: T0 }).endOff) > Math.sin(34.99 * Math.PI / 180), g.id);
    ship.arrive(g);
    assert.ok(height(ship.local) > Math.sin(34.99 * Math.PI / 180), g.id);
    close(ship.local.length(), 1.1 * g.unit, 1e-6 * g.unit);
  }
});

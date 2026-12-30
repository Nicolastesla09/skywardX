// SKY-238: the exoplanet file's builder (tools/live/exoplanets.mjs) and its reader (app/astronomy/exoplanets.js),
// on a small saved piece of the archive's answer (tests/fixtures/exoplanets-sample.csv).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
import { compact, check, build } from "../tools/live/exoplanets.mjs";

const require = createRequire(import.meta.url);
const X = require("../app/astronomy/exoplanets.js");
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const csv = read("fixtures/exoplanets-sample.csv");
const data = compact(csv);
const store = X.parse({ made: "2026-12-30T00:00:00Z", ...data });
const planet = (name) => store.planets.find((p) => p.name === name);
const host = (name) => store.hosts.find((h) => h.name === name);

test("the same source gives the same content, whatever the order of its rows", async () => {
  const [head, ...rows] = csv.trim().split("\n");
  const again = await build({ getText: async () => [head, ...rows.reverse()].join("\n") + "\n" });
  assert.equal(JSON.stringify(again), JSON.stringify(data));
});
test("a short, shrunken or broken answer is refused", () => {
  assert.doesNotThrow(() => check(data, null, { least: 10 }));
  assert.throws(() => check(data, null), /only \d+ planets/);
  assert.throws(() => check(data, { hosts: data.hosts, planets: Array(100) }, { least: 10 }), /shrank/);
  assert.throws(() => check(compact(csv.replace(/3\.52474\d*/g, "9.5")), null, { least: 10 }), /HD 209458 b has period/);
  assert.throws(() => compact("pl_name,hostname\nx,y\n"), /missing column/);
});
test("the file in the repository passes and keeps the plan's size", () => {
  const file = JSON.parse(read("../assets/live/exoplanets.json"));
  assert.equal(file.kind, "exoplanets");
  assert.doesNotThrow(() => check(file, null));
  assert.ok(statSync(new URL("../assets/live/exoplanets.json", import.meta.url)).size < 900 * 1024);
});
test("measured, minimum and computed values are told apart", () => {
  assert.ok(planet("Proxima Cen b").flags & X.F.MASS_MIN);
  assert.match(X.massText(planet("Proxima Cen b"), true), /at least/);
  assert.match(X.sizeText(planet("Proxima Cen b"), true), /estimated from the mass/);
  assert.match(X.massText(planet("TRAPPIST-1 e"), true), /measured/);
});
test("a limit is shown as a limit and never used as a value", () => {
  const p = planet("Kepler-22 b");
  assert.equal(p.mass, 0);
  assert.equal(p.ecc, 0);
  assert.match(X.massText(p, false), /^dưới 9,1× khối lượng Trái Đất/);
  assert.match(X.massText(p, true), /^under 9\.1× Earth's mass/);
  const rows = Object.fromEntries(X.rows(store, p, false));
  assert.equal(rows["Độ lệch tâm quỹ đạo"], "dưới 0,72");
  assert.match(rows["Khối lượng"], /giới hạn/);
  assert.equal(X.planetObject(store, p).massRad, "");
  assert.equal(X.system(store, p.h).planets[0].e, 0, "drawn as a circle");
  const [x, y] = X.orbitPoint(1, 0.5, 0, 0);
  assert.deepEqual([x, y], [0.5, 0], "a measured eccentricity: closest point at a(1-e) from the star");
});
test("a planet is found by any of the spellings of its name", () => {
  for (const [q, want] of [["HD 209458 b", "HD 209458 b"], ["hip108859b", "HD 209458 b"], ["kepler 90 h", "KOI-351 h"], ["51 pegasi b", "51 Peg b"],
    ["Gliese 436 b", "GJ 436 b"], ["gl 436 b", "GJ 436 b"], ["proxima b", "Proxima Cen b"], ["trappist 1e", "TRAPPIST-1 e"]]) {
    assert.equal(X.findPlanet(store, q)?.name, want, q);
  }
  assert.equal(X.search(store, "TRAPPIST-1", 40).length, 7);
  assert.equal(X.search(store, "xy", 40).length, 0);
});
test("a catalogue star is a host by number or by place and brightness, never by name", () => {
  const h = host("HD 209458");
  assert.equal(X.hostOf(store, { id: "HIP108859" }), h);
  assert.equal(X.hostOf(store, { hd: 209458 }), h);
  assert.equal(X.hostOf(store, { ra: h.ra + 0.002, dec: h.dec, mag: h.vmag }), h);
  assert.equal(X.hostOf(store, { ra: h.ra, dec: h.dec + 0.01, mag: h.vmag }), null, "36 arc seconds away");
  assert.equal(X.hostOf(store, { ra: h.ra, dec: h.dec, mag: h.vmag + 4 }), null, "far too faint");
  assert.equal(X.hostOf(store, { id: "HD 209458", vi: "HD 209458", ra: 0, dec: 0, mag: 7 }), null, "name alone");
});
test("the words never promise life, and temperate is said as a maybe", () => {
  const words = [];
  for (const p of store.planets) {
    words.push(X.temperateText(p, false), X.temperateText(p, true), X.planetObject(store, p).desc, X.planetObject(store, p).descEn, ...X.rows(store, p, false).flat());
  }
  assert.doesNotMatch(words.join("\n"), /habitable|sự sống|ở được|\blife\b/i);
  assert.match(X.temperateText(planet("TRAPPIST-1 e"), false), /Có thể có nước lỏng nếu có khí quyển phù hợp/);
  assert.match(X.temperateText(planet("Kepler-22 b"), true), /no solid surface/);
});
test("kinds: only a giant close to its star is a hot Jupiter", () => {
  assert.equal(X.kindId(planet("HD 209458 b")), "hotjupiter");
  assert.equal(X.look(planet("HD 209458 b")), "hotjupiter");
  const far = { rade: 12, teq: 2600, period: 0, sma: 266, insol: 0, flags: 0 };
  assert.equal(X.kindId(far), "giant");
  assert.equal(X.look(far), "giant");
  assert.equal(X.kindId({ rade: 0 }), "unknown");
});
test("the system keeps real order, spacing and periods", () => {
  const s = X.system(store, host("TRAPPIST-1").i);
  assert.deepEqual(s.planets.map((q) => q.p.name.slice(-1)).join(""), "bcdefgh");
  assert.ok(Math.abs(s.planets[3].days - 6.101) < 0.07);
  assert.ok(s.planets.every((q, i) => !i || q.a > s.planets[i - 1].a));
  assert.ok(s.zone[0] < s.planets[4].a && s.zone[1] > s.planets[4].a);
  assert.equal(X.system(store, host("KOI-351").i).planets.length, 8);
  assert.equal(X.otherName(store, host("KOI-351")), "Kepler-90");
});
test("a card object is made for one planet, with no weights guessed", () => {
  const o = X.planetObject(store, planet("Proxima Cen b"));
  assert.equal(o.type, "exoplanet");
  assert.equal(o.massRad, "");
  assert.ok(Math.abs(o.distLy - 4.24) < 0.05);
});
test("the lists: nearest, newest, Earth-like by measured size and light", () => {
  const L = X.lists(store, 5);
  assert.match(L.nearest[0].name, /^Proxima Cen/);
  assert.ok(L.newest[0].year >= L.newest[4].year);
  assert.ok(L.earthlike.every((p) => p.rade <= 1.6 && X.temperate(p) && !(p.flags & X.F.RADIUS_CALC)));
});

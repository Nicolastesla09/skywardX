// SKY-235: the daily file (tools/live/daily.mjs), the TLEs the app takes from it and the list of close passes.
// The samples in tests/fixtures/live are real answers of 30 December 2026, shortened.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renew } from "../tools/live/run.mjs";
import * as daily from "../tools/live/daily.mjs";

const require = createRequire(import.meta.url);
const SC = require("../assets/spacecraft.js"), CP = require("../app/ui/close-passes.js"), L = require("../app/core/live-data.js");
const sample = (f) => readFileSync(new URL("fixtures/live/" + f, import.meta.url), "utf8");
const NOW = new Date("2026-12-30T12:00:00Z");
const ISS = sample("tle-iss.txt");

/* a stand-in for the network: `down` is a set of host fragments that fail; every request is noted */
function net({ down = [], notFound = true } = {}) {
  const asked = [];
  const fail = (u) => { asked.push(u); if (down.some((h) => u.includes(h))) throw Error("403 from " + new URL(u).host); };
  return {
    asked, pause: async () => {},
    getText: async (u) => {
      fail(u);
      if (u.includes("satellites") || u.includes("discovery")) return sample("satdisc.html");
      if (u.includes("CATNR=25544")) return ISS;
      if (notFound) throw Error("404 from celestrak.org");
      return "No GP data found";
    },
    getJson: async (u) => {
      fail(u);
      if (u.includes("cad.api")) return JSON.parse(sample("cad.json"));
      if (u.includes("sbdb_query")) return { count: u.includes("sb-group=neo") ? 43754 : u.includes("sb-kind=c") ? 4099 : 1604235 };
      if (u.includes("count(")) return [{ n: 6488, h: 4877 }];
      return [{ pl_name: "PDS 70 e", d: "2026-12-10" }, { pl_name: "sig1 CrB b", d: "2026-12-17" }];
    },
  };
}
const folder = () => mkdtempSync(join(tmpdir(), "daily-"));
const read = (dir) => JSON.parse(readFileSync(join(dir, "daily.json"), "utf8"));

test("a run builds the file from all the sources and a second run changes nothing", async () => {
  const dir = folder(), tools = net(), problems = [];
  assert.equal(await renew("daily", daily, { tools, now: NOW, dir, problem: (m) => problems.push(m) }), "written");
  const d = read(dir);
  assert.deepEqual(problems, []);
  assert.ok(L.valid("daily", d));
  assert.equal(d.close.length, 6);
  assert.deepEqual(d.close[0], { id: "2026 XO9", name: "2026 XO9", t: "2026-12-30T05:37Z", au: 0.01927, v: 10.5, h: 24.7 });
  assert.deepEqual(d.counts, { moons: { Mars: 2, Jupiter: 115, Saturn: 293, Uranus: 29, Neptune: 16, Pluto: 5 }, comets: 4099, asteroids: 1604235, neo: 43754, planets: 6488, hosts: 4877 });
  assert.deepEqual(d.newPlanets.map((p) => p.n), ["sig1 CrB b", "PDS 70 e"]);
  assert.deepEqual(Object.keys(d.tle), ["ISS"]);
  assert.ok(!d.stale);
  assert.ok(tools.asked.some((u) => u.includes("date-min=2026-12-30&date-max=2027-02-28")));
  // later the same day: the craft that already has elements is not asked for again
  // and a craft without public elements (TESS, 404) is no failure when the others already have theirs
  const again = net();
  assert.equal(await renew("daily", daily, { tools: again, now: new Date("2026-12-30T18:00:00Z"), dir, problem: (m) => problems.push(m) }), "same");
  assert.deepEqual(problems, []);
  assert.ok(!again.asked.some((u) => u.includes("CATNR=25544")));
});

test("a source that is down keeps its old part and is reported; the rest is renewed", async () => {
  const dir = folder();
  await renew("daily", daily, { tools: net(), now: NOW, dir });
  const problems = [], tools = net({ down: ["cad.api", "celestrak", "discovery.html", "sbdb_query"] });
  await renew("daily", daily, { tools, now: new Date("2026-12-31T03:23:00Z"), dir, problem: (m) => problems.push(m) });
  const d = read(dir);
  assert.equal(d.made, "2026-12-31T03:23:00.000Z");
  assert.equal(d.close.length, 6);
  assert.deepEqual(d.stale, { close: "2026-12-30", moons: "2026-12-30", small: "2026-12-30" });
  assert.equal(d.counts.comets, 4099);
  assert.equal(d.tle.ISS.l1, ISS.split(/\r?\n/)[1]);
  assert.equal(problems.length, 4, problems.join("; "));
  assert.equal(tools.asked.filter((u) => u.includes("celestrak")).length, 1, "after a refusal CelesTrak is left alone");
});

test("with every source down nothing is written", async () => {
  const dir = folder();
  await assert.rejects(renew("daily", daily, { tools: net({ down: ["http"] }), now: NOW, dir }), /no source/);
  assert.equal(existsSync(join(dir, "daily.json")), false);
});

test("doubtful answers are refused", () => {
  assert.throws(() => daily.moonCounts("<html>new layout</html>"), /moon count/);
  assert.throws(() => daily.moonCounts(sample("satdisc.html").replace(/115</, "11<")), /Jupiter/);
  assert.throws(() => daily.passes({ fields: ["des"], count: 1, data: [] }), /no field/);
  const d = { close: daily.passes(JSON.parse(sample("cad.json"))), tle: {}, counts: { comets: 4099 } };
  daily.check(d, null);
  assert.throws(() => daily.check(d, { counts: { comets: 5000 } }), /fell/);
  assert.throws(() => daily.check({ ...d, close: [{ ...d.close[0], au: 3 }] }, null), /distance/);
  assert.throws(() => daily.check({ ...d, tle: { ISS: { l1: "1 x", l2: "2 x" } } }, null), /bad TLE/);
  assert.throws(() => daily.check(d, { close: [], newPlanets: [] }), /missing newPlanets/);
});

test("the shipped assets/live/daily.json passes the check and is small", () => {
  const raw = readFileSync(new URL("../assets/live/daily.json", import.meta.url), "utf8");
  const d = JSON.parse(raw);
  assert.ok(L.valid("daily", d));
  daily.check(d, null);
  assert.ok(raw.length < 60000);
});

test("the app takes a craft's elements from the daily file and says their day", () => {
  SC.clearTleMemory();
  const [, l1, l2] = ISS.split(/\r?\n/), data = { tle: { ISS: { l1, l2 }, CSS: { l1: "1 bad", l2: "2 bad" } } };
  assert.deepEqual(SC.useDaily(data, ["ISS", "CSS"], +NOW), ["CSS"], "only what is missing is left for CelesTrak");
  assert.equal(SC.tleFor("ISS").source, "daily");
  assert.equal(SC.tleFor("CSS"), null);
  const st = { accuracy: "daily", epoch: SC.tleFor("ISS").epoch, ageDays: 0.3 };
  assert.equal(SC.badgeInfo(st, "vi").text, "🛰 TLE ngày 30/12/2026");
  assert.equal(SC.badgeInfo({ ...st, stale: true }, "en").text, "🛰 TLE of 2026-12-30 ⚠ old");
  assert.deepEqual(SC.useDaily(data, ["ISS"], +NOW + 9 * 86400000), ["ISS"], "old elements are worth asking again");
  assert.deepEqual(SC.useDaily(null, ["CSS"], +NOW), ["CSS"]);
  SC.clearTleMemory();
});

test("an older copy in the browser does not replace newer elements of the daily file", async () => {
  SC.clearTleMemory();
  const [, l1, l2] = ISS.split(/\r?\n/);
  SC.useDaily({ tle: { ISS: { l1, l2 } } }, [], +NOW);
  const kept = { [SC.CONST.TLE_KEY]: JSON.stringify({ 25544: { l1, l2, epoch: SC.tleEpochMs(l1) - 86400000, fetchedAt: +NOW } }) };
  await SC.loadTles(["ISS"], { now: () => +NOW, storage: { getItem: (k) => kept[k] || null, setItem() {} }, fetchImpl: null });
  assert.equal(SC.tleFor("ISS").source, "daily");
  SC.clearTleMemory();
});

test("close passes: size from H or as measured, distance in Moon distances, past ones left out", () => {
  const [lo, hi] = CP.sizeM({ h: 22 });
  assert.ok(Math.abs(lo - 106) < 2 && Math.abs(hi - 238) < 3, lo + " " + hi);
  assert.deepEqual(CP.sizeM({ h: 19, km: 0.34 }), [340]);
  assert.equal(CP.sizeM({}), null);
  const d = { close: daily.passes(JSON.parse(sample("cad.json"))) };
  assert.equal(CP.upcoming(d, Date.parse("2027-01-02T00:00:00Z")).length, d.close.filter((p) => p.t > "2027-01-01T12:00").length);
  const w = CP.words({ id: "x", name: "99942 Apophis", t: "2029-04-13T21:46Z", au: 0.000254, v: 7.4, h: 19.1, km: 0.34 }, "vi", "Asia/Ho_Chi_Minh");
  assert.match(w.dist, /^0,10 lần khoảng cách Mặt Trăng · 38\.000 km$/);
  assert.match(w.day, /14\/04\/2029/);
  assert.equal(w.size, "Cỡ 340 m (đã đo)");
  assert.equal(w.speed, "7,4 km/s");
  assert.match(CP.words(d.close[0], "en", "UTC").size, /^Size about \d+–\d+ m \(from brightness\)$/);
});

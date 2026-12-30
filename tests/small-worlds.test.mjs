// SKY-237: comets, interstellar visitors and near-Earth asteroids: the orbit maths against JPL Horizons vectors, the
// data file, and the tool that writes it. The samples in tests/fixtures are real answers; no network here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { build, check, wanted } from "../tools/live/small-worlds.mjs";
const require = createRequire(import.meta.url);
const S = require("../app/astronomy/small-worlds.js");
const A = require("../assets/vendor/astronomy.browser.min.js");
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const sample = read("./fixtures/small-worlds.json"), live = read("../assets/live/small-worlds.json");
S.parse({ ...sample, made: "2026-12-30T00:00:00Z" });

const AU = 149597870.7, DEG = Math.PI / 180;
const len = (v) => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]);
const angle = (a, b) => Math.acos(Math.min(1, a.reduce((s, x, i) => s + x * b[i], 0) / len(a) / len(b))) / DEG;
function earth(jd) {
  const v = A.HelioVector(A.Body.Earth, new Date(S.msOfJd(jd))), e = 23.4392911 * DEG;
  return [v.x, v.y * Math.cos(e) + v.z * Math.sin(e), -v.y * Math.sin(e) + v.z * Math.cos(e)];
}

test("the three kinds of orbit join: nothing jumps across the parabola, and perihelion is at q", () => {
  for (const dt of [-4000, -90, -1, 0, 1, 90, 4000]) {
    const at = (e) => S.inPlane(0.8, e, dt, [0, 0]);
    assert.ok(len(sub(at(1 - 1e-9), at(1))) < 1e-4 && len(sub(at(1 + 1e-9), at(1))) < 1e-4, "dt " + dt);
  }
  for (const e of [0, 0.5, 0.97, 1, 1.2, 6.1]) {
    assert.ok(Math.abs(len(S.inPlane(1.3, e, 0, [0, 0])) - 1.3) < 1e-12);
    // vis-viva, from two nearby places
    const o = { q: 1.3, e }, a = S.inPlane(1.3, e, 200 - 0.01, [0, 0]), b = S.inPlane(1.3, e, 200 + 0.01, [0, 0]);
    const v = len(sub(b, a)) / 0.02 * AU / 86400;
    assert.ok(Math.abs(v / S.speedKms(o, len(S.inPlane(1.3, e, 200, [0, 0]))) - 1) < 1e-4, "speed at e " + e);
  }
  // an ellipse comes round
  const P = S.periodDays({ q: 1, e: 0.5 });
  assert.ok(len(sub(S.inPlane(1, 0.5, 37, [0, 0]), S.inPlane(1, 0.5, 37 + 3 * P, [0, 0]))) < 1e-8);
});

/* [Horizons case, object, degrees seen from the Sun]. The famous ones carry JPL's orbits at many epochs */
const CASES = [
  ["halley1910", "1P"], ["halley1986", "1P"], ["halley1986mar", "1P"], ["halley2061", "1P"], ["halebopp1997", "C/1995 O1"],
  ["oumuamua2017", "1I"], ["borisov2019", "2I"], ["atlas2025", "3I"], ["atlas2027", "3I"], ["apophis2027", "99942"],
  ["apophis2029", "Apophis"], ["apophis2029jul", "Apophis"], ["apophis2036", "Apophis"], ["eros2027b", "433"],
];
test("places against JPL Horizons: the famous stay within 0.2 degrees", () => {
  for (const [name, id] of CASES) {
    const want = sample.horizons[name], o = S.find(id);
    assert.ok(o && o.table && want, name);
    const got = S.position(o, want.jd);
    assert.ok(angle(got, want.p) < 0.2, name + " " + angle(got, want.p).toFixed(3));
    assert.ok(Math.abs(len(got) / len(want.p) - 1) < 0.01, name + " distance");
  }
});
test("Apophis, 13 April 2029: before, at and after the pass, and on the new orbit", () => {
  const o = S.find("Apophis"), geo = (jd) => sub(S.position(o, jd), earth(jd));
  for (const name of ["apophis2029a", "apophis2029geo"]) {
    const g = sample.horizons[name];
    assert.ok(Math.abs(len(geo(g.jd)) - len(g.p)) * AU < 1000, name + " " + Math.round((len(geo(g.jd)) - len(g.p)) * AU) + " km");
  }
  const g = sample.horizons.apophis2029geo;
  let best = [1e9, 0];
  for (let jd = g.jd - 0.5; jd < g.jd + 0.5; jd += 1 / 1440) { const d = len(geo(jd)) * AU; if (d < best[0]) best = [d, jd]; }
  assert.ok(Math.abs(best[0] - len(g.p) * AU) < 1000, "closest " + Math.round(best[0]));
  assert.ok(Math.abs(best[1] - g.jd) * 1440 < 5, "within minutes of JPL's time");
  // the Earth turns it onto a wider orbit: about 0.9 years a lap before, 1.2 after
  assert.ok(S.periodYears(S.orbitAt(o, g.jd - 200)) < 0.95 && S.periodYears(S.orbitAt(o, g.jd + 200)) > 1.1);
});
test("perihelion dates, and no jumps where one row hands over to the next", () => {
  const day = (jd) => new Date(S.msOfJd(jd)).toISOString().slice(0, 10), jd = (y) => S.jdOfMs(Date.UTC(y, 0, 1));
  const h = S.find("Halley");
  assert.equal(day(S.nextPerihelion(h, jd(1909))), "1910-04-20");
  assert.equal(day(S.nextPerihelion(h, jd(1985))), "1986-02-09");
  assert.equal(day(S.nextPerihelion(h, jd(2026))), "2061-07-28");
  assert.equal(day(S.nextPerihelion(S.find("Hale-Bopp"), jd(1996))), "1997-04-01");
  for (const id of ["1P", "99942", "3I", "433"]) {
    const o = S.find(id), t = o.table;
    for (let k = 1; k < t.length; k++) {
      for (const u of [0.25, 0.5, 0.75]) {
        const at = t[k - 1].epoch + u * (t[k].epoch - t[k - 1].epoch);
        // a minute apart: less than 100 km/s of travel, so no step
        assert.ok(len(sub(S.position(o, at + 1 / 2880), S.position(o, at - 1 / 2880))) * AU < 6000, id + " row " + k + " at " + u);
      }
    }
  }
});
test("brightness of the famous visits gives the recorded peak", () => {
  S.parse(live);
  for (const id of ["1P", "1995 O1", "1996 B2", "2020 F3", "2023 A3"]) {
    const o = S.find(id);
    for (const c of S.recorded(o)) {
      let best = 99;
      for (let jd = c.tp - 200; jd < c.tp + 200; jd += 0.5) {
        const p = S.position(o, jd), E = earth(jd);
        best = Math.min(best, S.magnitude(o, len(p), len(sub(p, E)), jd, S.scatter(p, E)));
      }
      assert.ok(Math.abs(best - c.peak) < 0.4, id + " " + c.year + " " + best.toFixed(2));
    }
  }
  const hb = S.find("1995 O1"), at = S.jdOfMs(Date.UTC(1997, 2, 29)), p = S.position(hb, at);
  assert.ok(S.magnitude(hb, len(p), len(sub(p, earth(at))), at) < -0.3, "not the 5 that M1 and K1 give");
  assert.ok(readFileSync(new URL("../assets/catalog/small-world-elements.js", import.meta.url)).length <= 60 * 1024);
  S.parse({ ...sample, made: "2026-12-30T00:00:00Z" });
});

test("objects open by the ways people write them", () => {
  for (const q of ["1P", "1P/Halley", "halley", "C/1995 O1", "Hale-Bopp", "99942", "99942 Apophis", "apophis", "433", "Eros", "1I", "Oumuamua", "ʻOumuamua", "2I/Borisov", "C/2019 Q4", "3I", "3I/ATLAS", "C/2025 N1"]) assert.ok(S.find(q), q);
  assert.equal(S.find("nothing at all"), null);
  assert.equal(S.search("hall")[0].pdes, "1P");
  assert.ok(S.asksComets("Sao chổi") && S.asksComets("comets now") && !S.asksComets("Halley"));
});
test("what is drawn: not the destroyed, not a one-visit comet long after its visit, no tail far out", () => {
  const h = S.find("1P"), o = S.find("1I"), biela = S.find("3D"), jd = S.jdOfMs(Date.UTC(2026, 11, 30));
  assert.ok(S.lost(biela) && !S.drawable(biela, jd, 1));
  assert.ok(S.drawable(o, o.tp + 365, 6) && !S.drawable(o, o.tp + 365 * 200, 30));
  assert.ok(S.drawable(h, jd, 35) && !S.drawable(h, jd, 41));
  assert.equal(S.activity(h, 35), 0);
  assert.ok(S.activity(h, 0.6) > 0.9 && S.activity(h, 2.5) < S.activity(h, 1.2));
  // JPL's law: M1 + 5 log delta + K1 log r
  assert.equal(S.magnitude({ kind: "comet", M1: 5, K1: 8 }, 1, 10), 10);
});
test("the orbit line starts and ends where asked", () => {
  const o = S.find("3I"), pts = S.orbitLine(o, 45, 100);
  assert.ok(Math.abs(Math.hypot(pts[0], pts[1], pts[2]) - 45) < 1e-6);
  assert.ok(Math.abs(Math.hypot(pts[150], pts[151], pts[152]) - o.q) < 1e-9);
});

test("the published file passes its own check and is small", () => {
  check(live, live);
  assert.equal(live.kind, "small-worlds");
  const db = S.parse(live);
  assert.ok(db.comets.length > 4000 && db.neos.length > 3000, db.list.length);
  assert.equal(db.list.length, live.visitors.length + live.comets.length + live.neos.length, "every row is readable");
  assert.ok(JSON.stringify(live).length <= 1500 * 1024);
  S.parse({ ...sample, made: "2026-12-30T00:00:00Z" });
});
test("the check refuses a shrunken list, a lost famous comet and an impossible orbit", () => {
  const bad = (change, why) => { const d = structuredClone(live); change(d); assert.throws(() => check(d, live), why); };
  bad((d) => { d.neos = d.neos.slice(0, 2600); }, /shrank|missing/);
  bad((d) => { d.comets = d.comets.filter((r) => r[0] !== "1P"); }, /1P is missing/);
  bad((d) => { d.comets.find((r) => r[0] === "1P")[3] = 2; }, /far from/);
  bad((d) => { d.neos[0][3] = -1; }, /impossible/);
  bad((d) => { d.visitors = []; }, /too few/);
});
test("the tool: one request at a time, only the wanted asteroids, the same answer gives the same content", async () => {
  const table = (fields, data) => ({ fields: fields.split(","), data });
  const comets = table("pdes,name,full_name,q,e,i,om,w,tp,epoch,M1,K1", [
    ["2025 N1", "ATLAS", "     C/2025 N1 (ATLAS)", "1.35", "6.12", "175.1", "322.1", "128.0", "2460977.98", "2461000.5", "11.8", "7.5"],
    ["1P", "Halley<img>", "    1P/Halley", ".5748638313743413", ".9679359956953211", "162.19", "59.09", "112.24", "2446469.97", "2439875.5", "5.5", "8.0"],
  ]);
  const neos = table("pdes,name,q,e,i,om,w,tp,epoch,H,diameter,pha", [
    ["433", "Eros", "1.13", ".22", "10.8", "304.3", "178.9", "2461000.1", "2461200.5", "10.4", "16.84", "N"],
    ["2020 AB", null, "0.9", ".2", "1", "2", "3", "2461000.1", "2461200.5", "25", null, "N"],
    ["2004 XY", null, "0.9", ".2", "1", "2", "3", "2461000.1", "2460000.5", "22", null, "Y"],
    ["2030 ZZ", null, "0.9", ".2", "1", "2", "3", "2461000.1", "2461200.5", "28", null, "N"],
  ]);
  const one = { orbit: { epoch: "2458080.5", elements: [["e", "1.2"], ["q", ".256"], ["i", "122.7"], ["om", "24.6"], ["w", "241.8"], ["tp", "2458006.0"]].map(([name, value]) => ({ name, value })) }, phys_par: [{ name: "H", value: "22.08" }] };
  const cad = table("des,jd", [["2030 ZZ", "2461406.5"]]);
  let busy = false;
  const getJson = async (u) => {
    assert.ok(!busy, "one at a time");
    busy = true; await new Promise((r) => setTimeout(r, 1)); busy = false;
    return u.includes("cad.api") ? cad : u.includes("sb-kind=c") ? comets : u.includes("sb-group=neo") ? neos : one;
  };
  const a = await build({ getJson });
  assert.deepEqual(a.visitors.map((r) => r[0]), ["2017 U1", "2025 N1"]);
  assert.deepEqual(a.comets[0].slice(0, 5), ["1P", "Halleyimg", "P", 0.574864, 0.967936]);
  assert.deepEqual(a.neos.map((r) => [r[0], r[8]]), [["2004 XY", 2460000.5], ["2030 ZZ", 0], ["433", 0]]);
  assert.equal(a.neoEpoch, 2461200.5);
  assert.ok(!wanted({ H: "25", pha: "N" }) && !wanted({ H: null, pha: "N" }) && wanted({ H: "18", pha: "N" }));
  assert.equal(JSON.stringify(await build({ getJson })), JSON.stringify(a));
  await assert.rejects(build({ getJson: async () => ({ message: "busy" }) }), /no table/);
});

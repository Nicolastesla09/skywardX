// SKY-141: "right now" must use the direction at this moment, never the direction at tonight's highest point.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../app/astronomy/tonight.js");
const FR = require("../app/first-run.js");
const ctx = { window: {}, console };
ctx.self = ctx.window;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
const A = ctx.Astronomy || ctx.window.Astronomy;

const HCMC = { lat: 10.8231, lon: 106.6297 };
const EVENING = Date.parse("2026-01-01T13:00:00Z");   // 20:00 in Ho Chi Minh City
const MIN = 60000;
const fmt = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(11, 16);
const NAMES = { vi: { Jupiter: "Sao Mộc" }, en: { Jupiter: "Jupiter" } };
const DIR = { vi: ["Bắc", "Đông Bắc", "Đông", "Đông Nam", "Nam", "Tây Nam", "Tây", "Tây Bắc"], en: ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] };

const pick = () => FR.pickTarget(T.tonight(A, HCMC, EVENING), EVENING);
const say = (ms, lang, p = pick()) => FR.message(p, {
  lang, place: "TP.HCM", fmt, planetName: (id) => NAMES[lang][id] || id, nowMs: ms, now: T.nowAt(A, HCMC, p.id, ms),
}).line;

/* rise, transit and set of Jupiter around that evening, from the same engine */
const obs = new A.Observer(HCMC.lat, HCMC.lon, 0);
const time = (ms) => A.MakeTime((ms - 946728000000) / 86400000);
const msOf = (t) => Math.round(t.ut * 86400000 + 946728000000);
const RISE = msOf(A.SearchRiseSet("Jupiter", obs, +1, time(EVENING - 6 * 3600e3), 1));
const TRANSIT = msOf(A.SearchHourAngle("Jupiter", obs, 0, time(RISE)).time);
const SET = msOf(A.SearchRiseSet("Jupiter", obs, -1, time(RISE), 1));

test("Ho Chi Minh City, 2026-01-01 20:00: Jupiter is east, about azimuth 70.5 and 22° up, not where it peaks", () => {
  const h = T.nowAt(A, HCMC, "Jupiter", EVENING);
  assert.ok(Math.abs(h.az - 70.5) < 0.2, "az " + h.az);
  assert.ok(Math.abs(h.alt - 22.3) < 0.2, "alt " + h.alt);
  assert.equal(h.dir8, "E");
  const p = pick();
  assert.equal(p.id, "Jupiter");
  assert.equal(p.dir8, "N", "the peak of the night is in the north");
  const vi = say(EVENING, "vi"), en = say(EVENING, "en");
  assert.match(vi, /Ngay lúc này Sao Mộc đang ở trên trời: nhìn về hướng Đông \(phương vị 71°\), cao 22°/);
  assert.match(vi, /lên cao nhất \d+° về hướng Bắc lúc \d\d:\d\d/);
  assert.match(en, /Right now Jupiter is up: look east \(azimuth 71°\), 22° above the horizon/);
  assert.match(en, /peaks \d+° high in the north at \d\d:\d\d/);
});

test("just after rising, at transit and just before setting, the words follow the planet, in both languages", () => {
  for (const [what, ms] of [["just risen", RISE + 8 * MIN], ["transit", TRANSIT], ["about to set", SET - 8 * MIN]]) {
    const h = T.nowAt(A, HCMC, "Jupiter", ms);
    assert.ok(h.alt > 0, what + " is above the horizon");
    if (h.sunAlt >= -6) continue;   // daylight is covered below
    const i = Math.round(h.az / 45) % 8;
    for (const lang of ["vi", "en"]) {
      const line = say(ms, lang);
      assert.match(line, lang === "vi" ? /Ngay lúc này/ : /Right now/, what + " " + lang);
      assert.ok(line.includes(lang === "vi" ? `hướng ${DIR.vi[i]} (phương vị ${Math.round(h.az) % 360}°)` : `look ${DIR.en[i]} (azimuth ${Math.round(h.az) % 360}°)`), what + " " + lang + ": " + line);
    }
    if (h.alt < 10) assert.match(say(ms, "en"), /close to the horizon/, what);
  }
  assert.ok(T.nowAt(A, HCMC, "Jupiter", RISE + 8 * MIN).alt < 10, "the just-risen case is really low");
});

test("below the horizon the card never says the planet is up", () => {
  for (const ms of [RISE - 30 * MIN, SET + 30 * MIN]) {
    assert.ok(T.nowAt(A, HCMC, "Jupiter", ms).alt < 0);
    assert.doesNotMatch(say(ms, "vi"), /Ngay lúc này|đang ở trên trời/);
    assert.doesNotMatch(say(ms, "en"), /Right now| is up/);
  }
});

test("without a direction computed for this moment, or in daylight, nothing is claimed about right now", () => {
  const p = pick();
  const base = { lang: "en", place: "TP.HCM", fmt, planetName: (id) => id, nowMs: EVENING };
  assert.doesNotMatch(FR.message(p, base).line, /Right now/);
  assert.doesNotMatch(FR.message(p, { ...base, now: { alt: 30, az: 90, dir8: "E", sunAlt: 20 } }).line, /Right now/);
});

test("tonight's planets carry the time of their peak", () => {
  for (const pl of T.tonight(A, HCMC, EVENING).planets) assert.ok(pl.peakAt >= pl.from && pl.peakAt <= pl.to, pl.id);
});

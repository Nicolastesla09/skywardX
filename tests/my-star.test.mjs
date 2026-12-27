// SKY-052: ⭐ Sao của tôi — the folk "sao chiếu mệnh" (Cửu Diệu) and the Western ruling planet, as real places in the sky.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const M = require("../app/astronomy/my-star.js");
const ctx = { window: {}, console };
ctx.self = ctx.window;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
const A = ctx.Astronomy || ctx.window.Astronomy;
const HCMC = { lat: 10.8231, lon: 106.6297 };

test("Cửu Diệu by tuổi mụ and gender follows the folk table", () => {
  assert.equal(M.tuoiMu(1990, 2024), 35);
  // Canh Ngọ 1990 in Giáp Thìn 2024: men Thái Âm, women Thái Bạch
  assert.equal(M.cuuDieu(35, "male").key, "thaiAm");
  assert.equal(M.cuuDieu(35, "female").key, "thaiBach");
  // age 10 starts both cycles: La Hầu for men, Kế Đô for women; the cycle repeats every 9 years
  assert.equal(M.cuuDieu(10, "male").key, "laHau");
  assert.equal(M.cuuDieu(19, "male").key, "laHau");
  assert.equal(M.cuuDieu(10, "female").key, "keDo");
  assert.equal(M.cuuDieu(14, "male").key, "thaiDuong");
  assert.equal(M.cuuDieu(18, "female").key, "thuyDieu");
  assert.equal(M.cuuDieu(1, "male").key, M.cuuDieu(10, "male").key, "young ages wrap backwards");
  assert.equal(M.cuuDieu(30, "x"), null);
  // every star stands for a real sky object
  assert.deepEqual(M.CUU_DIEU.map((s) => s.body).sort(), ["Jupiter", "Mars", "Mercury", "Moon", "NorthNode", "SouthNode", "Saturn", "Sun", "Venus"].sort());
  assert.equal(M.CUU_DIEU.find((s) => s.key === "laHau").body, "NorthNode");
  assert.equal(M.CUU_DIEU.find((s) => s.key === "thaiBach").body, "Venus");
});

test("sun sign at birth and its traditional ruler", () => {
  assert.equal(M.SIGNS[M.sunSign(A, Date.UTC(1990, 6, 15, 5))].en, "Cancer");
  assert.equal(M.ruler(M.sunSign(A, Date.UTC(1990, 6, 15, 5))), "Moon");
  assert.equal(M.SIGNS[M.sunSign(A, Date.UTC(2000, 0, 10))].en, "Capricorn");
  assert.equal(M.ruler(9), "Saturn");
  assert.equal(M.ruler(0), "Mars");
  assert.equal(M.ruler(1), "Venus");
});

test("where: a planet's sign, real constellation, height and retrograde flag", () => {
  const w = M.where(A, "Jupiter", Date.UTC(2026, 11, 16, 13), HCMC);
  assert.ok(w.lon >= 0 && w.lon < 360);
  assert.equal(w.sign, Math.floor(w.lon / 30));
  assert.match(w.con.symbol, /^[A-Z][a-z]{2}$/);
  assert.ok(w.alt >= -90 && w.alt <= 90 && w.az >= 0 && w.az < 360);
  assert.equal(typeof w.retro, "boolean");
  assert.ok(Number.isFinite(w.ra) && Number.isFinite(w.dec));
  // Mercury was retrograde on 2024-04-10 and direct on 2024-06-01
  assert.equal(M.where(A, "Mercury", Date.UTC(2024, 3, 10), HCMC).retro, true);
  assert.equal(M.where(A, "Mercury", Date.UTC(2024, 5, 1), HCMC).retro, false);
});

test("where: the lunar nodes are opposite points on the ecliptic, always retrograde, no rise/set", () => {
  const n = M.where(A, "NorthNode", Date.UTC(2025, 5, 1), HCMC), s = M.where(A, "SouthNode", Date.UTC(2025, 5, 1), HCMC);
  // the mean ascending node entered Pisces at the end of January 2025 (~ 353° in June)
  assert.equal(M.SIGNS[n.sign].en, "Pisces");
  assert.ok(Math.abs(((s.lon - n.lon + 360) % 360) - 180) < 1e-6);
  assert.equal(n.retro, true);
  assert.equal(n.rise, null);
  assert.ok(Math.abs(n.dec) <= 23.5);
});

test("path: sign changes, retrograde stations and close meetings within the window", () => {
  // Mercury, April 2024: stationed retrograde 2024-04-01 ~22:14 UT, direct 2024-04-25 ~12:54 UT
  const p = M.path(A, "Mercury", Date.UTC(2024, 2, 25), 40);
  const st = p.filter((e) => e.kind === "station");
  assert.equal(st.length, 2);
  assert.equal(st[0].retro, true);
  assert.ok(Math.abs(st[0].at - Date.UTC(2024, 3, 1, 22, 14)) < 12 * 3600e3, new Date(st[0].at).toISOString());
  assert.equal(st[1].retro, false);
  assert.ok(Math.abs(st[1].at - Date.UTC(2024, 3, 25, 12, 54)) < 12 * 3600e3, new Date(st[1].at).toISOString());
  // Jupiter met the Sun (conjunction) on 2024-05-18
  const j = M.path(A, "Jupiter", Date.UTC(2024, 4, 1), 30).find((e) => e.kind === "conj" && e.other === "Sun");
  assert.ok(j && Math.abs(j.at - Date.UTC(2024, 4, 18, 9)) < 24 * 3600e3, j && new Date(j.at).toISOString());
  // the Sun enters Capricorn at the December solstice (2026-12-21 ~20:50 UT)
  const ing = M.path(A, "Sun", Date.UTC(2026, 11, 1), 30).find((e) => e.kind === "ingress");
  assert.equal(M.SIGNS[ing.sign].en, "Capricorn");
  assert.ok(Math.abs(ing.at - Date.UTC(2026, 11, 21, 20, 50)) < 2 * 3600e3, new Date(ing.at).toISOString());
  // ordered in time, all inside the window
  const all = M.path(A, "Moon", Date.UTC(2026, 11, 16), 30);
  assert.ok(all.length >= 12 && all.every((e, i) => i === 0 || e.at >= all[i - 1].at));
  assert.ok(all.every((e) => e.at >= Date.UTC(2026, 11, 16) && e.at <= Date.UTC(2027, 0, 15)));
});

test("readings are plain text in both languages for every star and event kind", () => {
  for (const s of M.CUU_DIEU) {
    assert.ok(s.vi && s.en && s.mean.vi.length > 20 && s.mean.en.length > 20, s.key);
    assert.ok(["good", "bad", "mixed"].includes(s.tone));
  }
  const ev = { kind: "station", retro: true, at: 0 };
  assert.match(M.describe(ev, "Mercury", "vi"), /nghịch hành/);
  assert.match(M.describe({ kind: "ingress", sign: 9, at: 0 }, "Sun", "en"), /Capricorn/);
  assert.match(M.describe({ kind: "conj", other: "Sun", at: 0 }, "Jupiter", "vi"), /Mặt Trời/);
  assert.equal(M.bodyName("NorthNode", "vi"), "La Hầu (điểm giao lên của quỹ đạo Mặt Trăng)");
});

test("My Star includes the last partial step of a 365-day window", () => {
  const day = 86_400_000;
  const start = Date.UTC(2025, 11, 22);
  const end = start + 365 * day;
  const findLastIngress = (days) => M.path(A, "Sun", start, days).find(
    (e) => e.kind === "ingress" && e.sign === 9 &&
      e.at > end - day && e.at < end
  );
  const reference = findLastIngress(366);
  assert.ok(reference, "the wider scan should find the December ingress");
  const actual = findLastIngress(365);
  assert.ok(actual, "the final partial step was dropped");
  assert.ok(Math.abs(actual.at - reference.at) < 60_000);
  assert.ok(Math.abs(actual.at - Date.UTC(2026, 11, 21, 20, 50)) < 2 * 3_600_000);
});

test("A1: short, odd (21d), zero/negative, and empty windows behave cleanly with stable IDs", () => {
  assert.equal(M.ALGO_VERSION, "2.0.0");
  assert.deepEqual(M.path(A, "Sun", Date.UTC(2026, 0, 1), 0), []);
  assert.deepEqual(M.path(A, "Sun", Date.UTC(2026, 0, 1), -5), []);
  // 21-day window from 2026-12-01 covers the solstice ingress
  const w21 = M.path(A, "Sun", Date.UTC(2026, 11, 1), 21);
  assert.ok(w21.some((e) => e.kind === "ingress" && e.sign === 9));
  // 1-day window shorter than the 2-day planet step still finds the solstice
  const w1 = M.path(A, "Sun", Date.UTC(2026, 11, 21, 12), 1);
  assert.equal(w1.length, 1);
  assert.equal(w1[0].kind, "ingress");
  assert.equal(w1[0].sign, 9);
  assert.ok(w1[0].id && w1[0].id.startsWith("Sun:ingress:9:"));
  // Quiet 1-day window for Saturn yields empty list
  assert.deepEqual(M.path(A, "Saturn", Date.UTC(2026, 5, 10), 1), []);
});

test("A1: 359°/0° vernal equinox wrap, retrograde velocity checks, and shared-boundary dedup", () => {
  // Sun crosses 359° -> 0° (Pisces -> Aries) around 2026-03-20
  const eqx = M.path(A, "Sun", Date.UTC(2026, 2, 18), 5);
  assert.ok(eqx.some((e) => e.kind === "ingress" && e.sign === 0));
  // Mercury Apr 2024 stations have opposite longitudinal velocity signs on either side
  const st = M.path(A, "Mercury", Date.UTC(2024, 2, 25), 40).filter((e) => e.kind === "station");
  assert.equal(st.length, 2);
  const spd = (ms) => M.dLon(M.eclLon(A, "Mercury", ms + 6 * 3600e3), M.eclLon(A, "Mercury", ms - 6 * 3600e3));
  assert.ok(spd(st[0].at - 24 * 3600e3) > 0 && spd(st[0].at + 24 * 3600e3) < 0, "first station turns retrograde");
  assert.ok(spd(st[1].at - 24 * 3600e3) < 0 && spd(st[1].at + 24 * 3600e3) > 0, "second station turns direct");
  // Same event computed over overlapping windows produces stable IDs
  const a = M.path(A, "Sun", Date.UTC(2026, 11, 1), 25).find((e) => e.kind === "ingress" && e.sign === 9);
  const b = M.path(A, "Sun", Date.UTC(2026, 11, 19), 5).find((e) => e.kind === "ingress" && e.sign === 9);
  assert.equal(a.id, b.id);
});

test("A1: Venus 2026-12-27 365d has >12 events and first event horizon state differs from initial time", () => {
  const start = Date.UTC(2026, 11, 27);
  const evs = M.path(A, "Venus", start, 365);
  assert.ok(evs.length > 12, `expected >12 Venus events, got ${evs.length}`);
  assert.ok(evs.every((e, i) => i === 0 || e.at >= evs[i - 1].at));
  assert.ok(evs.every((e) => typeof e.id === "string" && e.id.length > 0));
  const conj = evs.find((e) => e.kind === "conj");
  if (conj) assert.ok(Number.isFinite(conj.sepDeg), "conjunction includes true angular sepDeg");
  const wStart = M.where(A, "Venus", start, HCMC);
  const wEv = M.where(A, "Venus", evs[0].at, HCMC);
  assert.ok(Number.isFinite(wStart.alt) && Number.isFinite(wEv.alt));
  // Section 7.2: Venus enters Capricorn ~2027-01-07T08:48Z (below horizon in HCMC)
  assert.ok(Math.abs(evs[0].at - Date.UTC(2027, 0, 7, 8, 48)) < 2 * 3600e3, new Date(evs[0].at).toISOString());
  assert.ok(wEv.alt < 0, `expected below horizon at first event, got alt=${wEv.alt}`);
});

test("A1: validateObserver accepts 0 coords and rejects empty/NaN/out-of-range", () => {
  assert.deepEqual(M.validateObserver({ lat: 0, lon: 0 }), { ok: true, lat: 0, lon: 0, elevM: 0 });
  assert.deepEqual(M.validateObserver({ lat: 0, lon: 106 }), { ok: true, lat: 0, lon: 106, elevM: 0 });
  assert.deepEqual(M.validateObserver({ lat: 51.48, lon: 0 }), { ok: true, lat: 51.48, lon: 0, elevM: 0 });
  assert.equal(M.validateObserver({ lat: "", lon: 106 }).ok, false);
  assert.equal(M.validateObserver({ lat: NaN, lon: 0 }).ok, false);
  assert.equal(M.validateObserver({ lat: 95, lon: 0 }).ok, false);
  assert.equal(M.validateObserver({ lat: 10, lon: 185 }).ok, false);
  assert.equal(M.validateObserver(null).ok, false);
  // where() works at Null Island (0, 0)
  const w0 = M.where(A, "Sun", Date.UTC(2026, 2, 20, 12), { lat: 0, lon: 0 });
  assert.ok(Number.isFinite(w0.alt) && Number.isFinite(w0.az));
});

test("A1: sampleTrack separates EQJ stars vs topocentric Alt/Az, bestViewingMoment guards Sun/nodes, non-VI falls back to EN", () => {
  const t0 = Date.UTC(2026, 11, 27, 12);
  const trStars = M.sampleTrack(A, "Mercury", t0, t0 + 20 * 86400e3, { mode: "stars", steps: 20 });
  const trNight = M.sampleTrack(A, "Jupiter", t0, t0 + 12 * 3600e3, { mode: "tonight", observer: HCMC, steps: 20 });
  assert.equal(trStars.length, 21);
  assert.equal(trStars[0].frame, "eqj_geocentric");
  assert.ok(Number.isFinite(trStars[0].raDeg) && Number.isFinite(trStars[0].decDeg));
  assert.equal(trNight.length, 21);
  assert.equal(trNight[0].frame, "altaz_topocentric");
  assert.ok(Number.isFinite(trNight[0].alt) && Number.isFinite(trNight[0].az));

  assert.equal(M.bestViewingMoment(A, "Sun", t0, HCMC).reason, "sun_safety");
  assert.equal(M.bestViewingMoment(A, "NorthNode", t0, HCMC).reason, "invisible_node");
  const sep = M.angularSepDeg(A, "NorthNode", "SouthNode", t0);
  assert.ok(Math.abs(sep - 180) < 0.01, `nodes should be ~180° apart, got ${sep}`);

  // Non-VI locales fall back to EN, never VI
  for (const lang of ["en", "zh", "ja", "ko", "es", "hi"]) {
    assert.equal(M.bodyName("Venus", lang, true), "Venus");
    assert.match(M.describe({ kind: "station", retro: true, at: 0 }, "Mercury", lang), /retrograde/i);
  }
});

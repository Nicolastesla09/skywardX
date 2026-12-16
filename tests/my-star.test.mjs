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

// SKY-169: the flight page as a game: sharp famous places, the real Sun, weather, sound, controls.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { inflateSync } from "node:zlib";
const root = new URL("../", import.meta.url), text = (p) => readFileSync(new URL(p, root), "utf8"), R2D = 180 / Math.PI;
const box = {}; new Function("window", text("assets/explore/patches.js"))(box); new Function("window", text("assets/explore/eras.js"))(box); const P = box.ExplorePatches, js = text("assets/explore/explore.js"), html = text("explore.html");
/* the same unpacking as terrain.js, on purpose written again */
function heights(p) {
  const b = inflateSync(readFileSync(new URL(`assets/explore/data/p_${p.id}.bin`, root))), n = p.w * p.h, w = p.w, o = new Int16Array(n); assert.equal(b.length, n * 2, p.id);
  for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0; o[i] = (b[i] | (b[n + i] << 8)) + (y === 0 ? (x ? o[i - 1] : 0) : x === 0 ? o[i - w] : o[i - 1] + o[i - w] - o[i - w - 1]); }
  return (la, lo) => { const [W, N, dw, dh] = p.b.map((v) => v * R2D); return o[Math.min(p.h - 1, Math.floor((N - la) / dh * p.h)) * w + Math.min(w - 1, Math.floor((lo - W) / dw * w))] * p.q; };
}
const by = (id) => heights(P.find((p) => p.id === id)), near = (v, want, tol, what) => assert.ok(Math.abs(v - want) <= tol, `${what}: ${v} m, expected ${want} ± ${tol}`);
const peak = (id, la, lo, r) => { const h = by(id); let m = -1e9; for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) m = Math.max(m, h(la + i / 20 * r, lo + j / 20 * r)); return m; };

test("SKY-169: Olympus Mons has its broad shield, its deep caldera and the cliff around its foot", () => {
  const h = by("olympus"), top = peak("olympus", 18.4, -133.6, 1.4); near(top, 21200, 500, "summit"); let floor = 1e9; for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) floor = Math.min(floor, h(18.35 + i * 0.02, -133.2 + j * 0.02)); assert.ok(top - floor > 2200 && top - floor < 3800, "caldera depth " + (top - floor));
  let steep = 0; for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI, at = (d) => h(18.65 + Math.cos(a) * d, -133.8 + Math.sin(a) * d / 0.947); let best = 0; for (let d = 3.6; d < 6.6; d += 0.1) best = Math.max(best, at(d) - at(d + 0.4)); if (best > 2500) steep++; } assert.ok(steep >= 8, "cliff seen on " + steep + " of 24 sides");
});
test("SKY-169: known summits and floors on Earth, Mars and the Moon", () => {
  near(peak("everest", 27.988, 86.925, 0.03), 8849, 300, "Everest"); near(peak("fuji", 35.361, 138.728, 0.03), 3776, 200, "Fuji"); near(peak("kilimanjaro", -3.076, 37.353, 0.04), 5895, 200, "Kilimanjaro"); near(peak("fansipan", 22.303, 103.775, 0.03), 3143, 250, "Fansipan"); near(by("grandcanyon")(36.10, -112.11), 750, 450, "Grand Canyon floor");
  assert.ok(by("valles")(-10, -72) < -3500, "Melas Chasma"); const t = by("tycho"); assert.ok(peak("tycho", -43.3, -11.3, 0.4) - t(-42.6, -11.9) > 1000, "Tycho's central peak"); assert.ok(peak("tycho", -43.3, -11.3, 2) - t(-42.6, -11.9) > 3500, "Tycho's rim");
});
test("SKY-169: every patch belongs to a place that lies inside it, and all of them stay small for phones", () => {
  let sum = 0; for (const p of P) for (const e of ["bin", "webp"]) sum += statSync(new URL(`assets/explore/data/p_${p.id}.${e}`, root)).size; assert.ok(P.length >= 28, "patches " + P.length); assert.ok(sum < 25 * 1048576, (sum / 1048576).toFixed(1) + " MB");
  const inside = (w, la, lo) => P.some((p) => { const [W, N, dw, dh] = p.b.map((v) => v * R2D); return p.world === w && la < N && la > N - dh && lo > W && lo < W + dw; });
  const today = box.ExploreEras.list[0]; assert.ok(today.sites.length >= 21); for (const s of today.sites) { assert.ok(s.g.vi && s.g.en, s.n.en); assert.ok(inside("earth", s.view[3], s.view[4]), s.n.en + ": what one looks at"); }
});
test("SKY-169: weather is a simulation that fits the world, the season and the height", () => {
  const w = { THREE: {} }; new Function("window", text("assets/explore/weather.js"))(w); const rep = w.ExploreWeather.report, all = (o, n = 400) => Array.from({ length: n }, (_, slot) => rep({ age: 0, lat: 10, lon: 20, h: 0, el: 40, ls: 250, veg: 0.6, heat: [30, 62], ...o, slot }));
  const kinds = (l) => new Set(l.map((r) => r.kind)), avg = (l) => l.reduce((a, r) => a + r.temp, 0) / l.length;
  for (const world of ["moon", "mercury"]) for (const r of all({ world })) { assert.equal(r.kind, "none"); assert.equal(r.wind, 0); assert.equal(r.amount, 0); }
  near(rep({ world: "moon", el: 90, slot: 1 }).temp, 121, 8, "Moon at noon"); near(rep({ world: "mercury", el: 90, slot: 1 }).temp, 427, 10, "Mercury at noon"); assert.ok(rep({ world: "mercury", el: -20, slot: 1 }).temp < -160);
  const mars = all({ world: "mars" }); assert.ok(!kinds(mars).has("rain") && !kinds(mars).has("snow")); assert.ok(kinds(mars).has("dust")); assert.ok(avg(mars) < -10); const calm = all({ world: "mars", ls: 90 }).filter((r) => r.kind === "dust").length; assert.ok(calm < mars.filter((r) => r.kind === "dust").length, "dust season");
  const wet = all({ world: "earth" }), desert = all({ world: "earth", lat: 24, veg: 0.02 }), pole = all({ world: "earth", lat: -80, veg: 0 }); assert.ok(kinds(wet).has("rain") && kinds(wet).has("storm") && !kinds(wet).has("snow")); assert.ok(!kinds(desert).has("rain") && kinds(desert).has("sand")); assert.ok(kinds(pole).has("snow") && !kinds(pole).has("rain")); assert.ok(avg(all({ world: "earth", h: 5000 })) < avg(wet) - 25);
  for (const n of Object.values(w.ExploreWeather.NAMES)) assert.ok(n.vi && n.en);
});
test("SKY-169: the Sun is the real one, nobody can drag it, and the page says what is made up", () => {
  assert.doesNotMatch(js, /TX\.sun|S\.sun\b/); assert.match(js, /RT\.sunDirFrom\(n, d\)/); assert.match(html, /orbit-realtime\.js/); assert.match(html, /astronomy\.browser\.min\.js/);
  for (const r of [/thời tiết là mô phỏng, không phải dự báo/, /not a forecast/, /súng và sinh vật dưới băng là giả định/, /the gun and life under the ice are hypothetical/]) assert.match(text("index.html"), r);   // the owner had the notes window of the flight page removed; the sources page says it
  for (const id of ["p-boost", "p-fire", "p-hop", "stick", "atlas", "amap"]) assert.match(html, new RegExp(`id="${id}"`)); assert.match(js, /e\.code === "Space"/);
});
test("SKY-169: everything the page loads is shipped, credited and works offline from the app's own files", () => {
  const app = text("index.html"), cr = text("assets/planets/CREDITS.md"); for (const r of [/Terrain Tiles/, /GIBS|Blue Marble/, /LROC/, /MESSENGER/]) { assert.match(cr, r); } assert.equal((app.match(/exploreCredits: "[^\n]*Terrain Tiles/g) || []).length, 2);
  for (const m of html.matchAll(/<script src="\.\/([^"]+)"/g)) assert.ok(existsSync(new URL(m[1], root)), m[1]); assert.doesNotMatch(text("assets/explore/sound.js"), /fetch\(|https?:/);
});

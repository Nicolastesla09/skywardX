import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const text = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8"), w = {}; new Function("window", text("assets/explore/displays.js"))(w); const D = w.ExploreDisplays;
/* a pretend canvas that notes what is written and drawn */
function pen() { const log = { words: [], bad: 0 }, grad = { addColorStop() {} }; const g = new Proxy({ setLineDash() {}, createLinearGradient: (...a) => (a.every(Number.isFinite) || log.bad++, grad), createRadialGradient: (...a) => (a.every(Number.isFinite) || log.bad++, grad), fillText: (s, x, y) => { log.words.push(String(s)); if (![x, y].every(Number.isFinite)) log.bad++; } }, { get: (t, k) => (k in t ? t[k] : (...a) => { if (a.some((v) => typeof v === "number" && !Number.isFinite(v))) log.bad++; }), set: (t, k, v) => { t[k] = v; return true; } }); return { g, w: 512, h: 300, log }; }
const base = { num: (v, d = 0) => Number(v).toFixed(d), pitch: 0.1, roll: -0.4, vs: 30, v: 300, spd: 1080, alt: 900, hdg: 7, head: 0.12, auto: true, boost: false, low: false, map: { width: 1440, height: 720 }, la: 46, lo: 7.9, prof: Array.from({ length: 41 }, (_, i) => 1000 + 50 * i), alt0: 2400, sites: [[46, 7.7]], pos: "46° 7.9°" };

test("SKY-173: tape steps are round numbers and give a readable count of marks at any speed", () => {
  for (const span of [5, 40, 200, 900, 5000, 43200, 2e6]) { const s = D.step(span), m = s / 10 ** Math.floor(Math.log10(s) + 1e-9); assert.ok([1, 2, 5].some((q) => Math.abs(q - m) < 1e-6), span + " -> " + s); assert.ok(span / s >= 3 && span / s <= 11, span + " / " + s); }
});
test("SKY-173: the flight displays draw real numbers in every attitude, and warn when the ground comes close", () => {
  for (const o of [{}, { pitch: -1.4, vs: -2000, roll: 3 }, { spd: 0, v: 0, alt: 0 }, { spd: 43200, alt: 149000, hdg: 359, head: 6.2 }]) for (const f of [D.attitude, D.chart]) { const S = pen(); f(S, { ...base, ...o }); assert.equal(S.log.bad, 0); assert.ok(S.log.words.length > 5); }
  const S = pen(); D.attitude(S, { ...base, low: true }); assert.ok(S.log.words.includes("PULL UP")); const E = pen(); D.engines(E, { ...base, thr: 0.4, heat: 0.3, title: "MARS", words: ["THRUST %", "HEAT"], list: [["Sun", "15°"]] }); assert.equal(E.log.bad, 0); assert.ok(E.log.words.includes("15°"));
});
test("SKY-173: the flight deck has its parts, five displays, and says the ship's own figures are simulated", () => {
  const c = text("assets/explore/cockpit.js"), e = text("assets/explore/explore.js"), h = text("explore.html"); for (const s of ["THRUST", "WARNING", "LIFE SUPPORT", "this.wings", "this.comp", "look(pitch, half)"]) assert.ok(c.includes(s), s);
  assert.ok(h.indexOf("explore/displays.js") > 0 && h.indexOf("explore/displays.js") < h.indexOf("explore/explore.js")); assert.match(e, /Số liệu của tàu là mô phỏng/); assert.match(e, /The ship's own figures are simulated/);
});

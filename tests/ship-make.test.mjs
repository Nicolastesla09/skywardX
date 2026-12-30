/* SKY-229, package E: the physics of "Making it", its ways table, its story and its baked models. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
const require = createRequire(import.meta.url);
const P = require("../assets/lab/ship/make-phys.js");
const S = require("../assets/lab/ship/story/make.js");
const near = (a, b, rel, what) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${what || ""} ${a} vs ${b}`);

test("make: Rosenthal behind the source on the surface is Q / (2 pi k x), whatever the speed", () => {
  const m = P.alloy("in718");
  for (const v of [0.2, 0.8, 2]) near(P.rosenthal(-200e-6, 0, 0, 250, v, m) - P.T0, (m.eta * 250) / (2 * Math.PI * m.k * 200e-6), 1e-6, "v=" + v);
});

test("make: the pool width meets Rykalin's fast-source limit as the scan gets fast", () => {
  for (const m of ["in718", "ti64", "s316"].map(P.alloy)) {
    const slow = Math.abs(P.meltPool(250, 0.8, m).width / P.widthFast(250, 0.8, m) - 1), fast = Math.abs(P.meltPool(1000, 4, m).width / P.widthFast(1000, 4, m) - 1);
    assert.ok(fast < 0.03 && fast <= slow + 1e-3, `${slow} ${fast}`);
  }
});

test("make: too little energy gives lack of fusion, far too much gives a keyhole", () => {
  const at = (power, v) => P.printCheck({ alloy: "grcop", P: power, v, hatch: 80e-6, layer: 30e-6 }).verdict;
  assert.equal(at(500, 0.6), "sound");
  assert.equal(at(150, 2), "lack");
  assert.equal(at(1000, 0.2), "keyhole");
});

test("make: isogrid weight from the rib length of three families of lines", () => {
  const t = 0.003, b = 0.003, d = 0.022, h = 0.15;
  const lengthPerArea = 3 * (1 / h); // each family is parallel lines a triangle height apart
  near(P.isoThickness(t, b, d, h), t + b * d * lengthPerArea, 1e-12);
  near(P.isoBuyToFly(0.025, t, b, d, h), 5.77, 0.01);
});

test("make: milling feed is revolutions times teeth times feed per tooth", () => {
  const c = P.milling({ rpm: 24000, teeth: 3, fz: 0.0001, ae: 0.006, ap: 0.011 });
  near(c.feed * 60, 7.2, 1e-9, "m/min");
  near(c.mrr, 7.2 / 60 * 0.006 * 0.011, 1e-9);
  const m = P.millTime({ w: 1.2, l: 0.8, stock: 0.025, skin: 0.003, b: 0.003, h: 0.15 }, c);
  near(m.mass + m.removed * 2700, 1.2 * 0.8 * 0.025 * 2700, 1e-9, "mass balance");
});

test("make: spring-back agrees with integrating the stresses through the sheet and letting go", () => {
  const E = 193e9, Y = 700e6, t = 0.004;
  for (const Ri of [0.2, 0.3, 0.45]) {
    let M = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const z = -t / 2 + (i + 0.5) * t / n, s = Math.max(-Y, Math.min(Y, E * z / Ri)); M += s * z * (t / n); }
    const Rf = 1 / (1 / Ri - M / (E * t ** 3 / 12));
    near(P.springBack(Ri, t, Y, E), Rf, 1e-4, "Ri=" + Ri);
  }
  near(P.springBack(P.rollRadius(4.5, t, Y, E), t, Y, E), 4.5, 1e-6);
  assert.equal(P.springBack(P.elasticRadius(t, Y, E) * 1.01, t, Y, E), Infinity);
});

test("make: cold stretching: hoop stress pR/t, strain on the curve, the new yield is what was reached", () => {
  const r = P.stretch(7e5, 0.004, 4.5);
  near(r.stress, 787.5e6, 1e-12);
  near(P.coldStress(r.strain), r.stress, 1e-9);
  near(r.newYield, r.stress, 1e-12);
  near(r.grow, 4.5 * r.strain, 1e-12);
  assert.equal(P.stretch(1e5, 0.004, 4.5).strain, 0);
});

test("make: wire-arc deposit keeps the wire's volume", () => {
  const w = P.waam({ d: 0.0012, wfs: 0.1, travel: 0.008, h: 0.0025, rho: 4430 });
  near(w.rate, Math.PI * 0.0006 ** 2 * 0.1 * 4430 * 3600, 1e-9);
  near(w.area * 0.008, Math.PI * 0.0006 ** 2 * 0.1, 1e-9);
});

test("make: the ways are ranked the way a shop would expect", () => {
  const first = (id, n, by) => P.rank(id, n, by || "best")[0].way.id;
  assert.equal(first("ring", 1), "roll");
  assert.equal(first("chamber", 1), "lpbf");
  assert.equal(first("bracket", 1000), "cast");
  assert.equal(first("tile", 1000), "press");
  assert.equal(first("ring", 1, "wall"), "lpbf");
  const printed = P.part("ring").ways.find((w) => w.id === "lpbf");
  assert.ok(printed.fiction && P.hours(printed, 1) / 730 > 3, "a printed ring takes months");
  for (const part of P.PARTS) for (const w of part.ways) {
    assert.ok(w.btf >= 1 && w.str > 0 && w.str <= 1 && w.wall > 0 && w.cost >= 1 && w.cost <= 4, part.id + " " + w.id);
    for (const l of ["vi", "en"]) assert.ok(w.name[l].length > 2 && w.why[l].length > 10);
  }
});

test("make: the story lines up in both languages and is written for the ear", () => {
  assert.ok(S.length >= 5 && S.length <= 7);
  assert.equal(new Set(S.map((c) => c.id)).size, S.length);
  const bad = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺₀-₉ₛ^~≈≥≤×%°☉·–—=√ρΩℓγ0-9]|(?<!\p{L})(K|AU|km|m\/s)(?!\p{L})/u;
  for (const c of S) {
    for (const k of ["title", "src"]) for (const l of ["vi", "en"]) assert.ok(c[k][l].length > 3, c.id);
    assert.equal(c.vi.length, c.en.length, c.id);
    assert.ok(c.vi.length >= 5 && c.vi.length <= 9, c.id);
    assert.ok(c.cam, c.id);
    for (const l of ["vi", "en"]) for (const s of c[l]) { assert.ok(!bad.test(s), c.id + ": " + s); assert.ok(s.length <= 270, c.id + ": " + s); }
  }
});

test("make: baked models are within the weight allowed and every chunk lies inside the file", () => {
  const dir = new URL("../assets/lab/ship/data/", import.meta.url);
  const bin = statSync(new URL("make_models.bin", dir)).size, meta = JSON.parse(readFileSync(new URL("make_models.json", dir)));
  assert.ok(bin + statSync(new URL("make_models.json", dir)).size <= 3 * 1024 * 1024);
  let chunks = 0;
  const walk = (o) => {
    if (o && o.p != null && o.nv) { chunks++; assert.ok(o.p + o.nv * 6 <= bin && o.n + o.nv * 4 <= bin && o.i + o.ni * 2 <= bin && o.nv <= 65536); return; }
    if (o && typeof o === "object") Object.values(o).forEach(walk);
  };
  walk(meta);
  assert.ok(chunks > 30, "chunks " + chunks);
});

/* what the lab hands to a station, reading the real data files */
function kit() {
  const data = new URL("../assets/lab/ship/data/", import.meta.url);
  return {
    K: { ...globalThis.FilmKit, tier: 1 },
    ctx: { lang: () => "vi", cut() {}, refresh() {} },
    bin: async (f) => { const b = readFileSync(new URL(f, data)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); },
    json: async (f) => JSON.parse(readFileSync(new URL(f, data))),
  };
}

/* the station itself, headless: a stand-in for the film kit and the page, the real models and the real processes */
async function station(search) {
  const g = globalThis;
  g.window = g;
  g.THREE = require("../assets/vendor/three.min.js");
  const ink = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
  g.document = { querySelector: () => ({}), getElementById: () => null, body: { appendChild() {} }, createElement: () => ({ getContext: () => ink, setAttribute() {}, remove() {}, style: {} }) };
  g.location = { search };
  g.innerWidth = 1366; g.innerHeight = 768;
  g.matchMedia = () => ({ matches: false });
  g.FilmKit = { NOISE: "", noiseBlock: () => null, rng: (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, mat: (o) => new g.THREE.ShaderMaterial(o) };
  for (const f of ["make-phys", "make-lib", "make-print", "make-ring", "make-mill", "make-stack", "make-weld", "make-tape", "make-test", "make"]) require("../assets/lab/ship/" + f + ".js");
  g.ShipMakePhys = P; // in node make-phys.js hands itself to require, not to window
  const st = g.ShipStations.make.build(kit());
  await st.ready;
  return st;
}

test("make: clock and numbers belong to the shown moment before any frame, while dragging and when paused", async () => {
  const st = await station("?make=print&p=0.5");
  const bar = () => st.controls().find((c) => c.type === "range" && c.max === 1000);
  const num = (v, d) => v.toFixed(d);
  const pick = () => st.controls().find((c) => c.type === "opts" && c.options.some((o) => o[0] === "fsw"));
  const want = {
    print: /giờ [1-9]\d* \/ [1-9]/, ring: /cuốn [1-9]\d* %/, mill: /phút [1-9]\d* \/ [1-9]\d*/, stack: /hàn vòng [1-9]\d* %/,
    dome: /cẩu múi/, fsw: /đã hàn [1-9]\d* mm/, waam: /lớp [1-9]\d+ \/ 100/, tape: /dải 13 \/ 24/, test: /nạp nitơ [1-9]\d* %/,
  };
  assert.match(bar().fmt(), want.print, "first frame");
  for (const [id, re] of Object.entries(want)) {
    pick().set(id);
    bar().set(500);
    const clock = bar().fmt();
    assert.match(clock, re, id);
    const read = st.read(num);
    assert.ok(read.big.vi.length > 5 && read.lines.length > 2, id);
    assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(read)), id + " " + JSON.stringify(read));
    assert.equal(bar().fmt(), clock, id + " paused");
  }
  pick().set("dome"); bar().set(140);
  assert.match(bar().fmt(), /ép [1-9]\d* %/);
  pick().set("fsw"); bar().set(200); const a = bar().fmt(); bar().set(700);
  assert.notEqual(bar().fmt(), a, "follows the drag");
});

test("make: with reduced motion asked for, the eye does not follow the tool, the head or the torch", async () => {
  globalThis.matchMedia = () => ({ matches: true });
  const st = globalThis.ShipStations.make.build(kit());
  await st.ready;
  const bar = () => st.controls().find((c) => c.type === "range" && c.max === 1000);
  const eye = (p, t) => { let v; bar().set(p); st.frame(0.016, t, (c) => { v = c; }, null); return JSON.stringify([v.at, v.dist, v.yaw, v.pitch]); };
  const pick = () => st.controls().find((c) => c.type === "opts" && c.options.some((o) => o[0] === "fsw"));
  // each pair lies inside one phase of its process, where the tool travels and the picture must not
  for (const [id, a, b] of [["mill", 200, 800], ["fsw", 200, 800], ["waam", 200, 800], ["tape", 200, 800], ["stack", 250, 450], ["stack", 650, 900], ["ring", 100, 500], ["ring", 700, 950], ["dome", 650, 900], ["test", 50, 250]]) {
    pick().set(id);
    assert.equal(eye(a, 1), eye(b, 9), id + " " + a + " " + b);
  }
});

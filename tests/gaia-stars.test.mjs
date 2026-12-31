// SKY-241: the measured stars far from the Sun. Run on the committed files, together with the HYG file they complete.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { BYTES, CEILING, HIST, LIMIT, LOADED, apparent, cube, cutFor, parseNode, pick, readIndex, readNode, wanted, Starfield } from "../assets/starflight/starfield.mjs";
import { FLOOR, LENS, faintLimit, parseStars, spread } from "../assets/starflight/heavens.mjs";

const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { galactic } = await import("../assets/starflight/navigation.mjs");

const file = path => { const b = readFileSync(new URL("../" + path, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const DIR = "assets/stars/gaia/";
const index = readIndex(JSON.parse(readFileSync(new URL("../" + DIR + "index.json", import.meta.url))));
const nodes = [...index.nodes.values()].map(node => ({ node, ...parseNode(file(DIR + "r" + node.path + ".bin"), node) }));

// every star of both catalogues as [x, y, z, M]; HYG with the distances the page gives it
const hyg = parseStars(file("assets/starflight/data/stars.bin"));
const truer = new Uint16Array(file(DIR + "hyg.bin"));
const base = [];
for (let i = 0; i < hyg.count; i++) {
  let [x, y, z] = hyg.pos.subarray(i * 3, i * 3 + 3), M = hyg.data[i * 2];
  if (truer[i]) { const k = 10 ** (truer[i] / 10000) / Math.hypot(x, y, z); x *= k; y *= k; z *= k; M -= 5 * Math.log10(k); }
  base.push([x, y, z, M]);
}
const gaia = [];
for (const n of nodes) for (let i = 0; i < n.count; i++) gaia.push([n.pos[i * 3], n.pos[i * 3 + 1], n.pos[i * 3 + 2], n.data[i * 2]]);

// seen from the Sun: the stars of `list` within `arc` arcseconds of a place, with their apparent magnitude
function at(list, ra, dec, arc) {
  const u = galactic(ra, dec, 1), least = Math.cos(arc / 206265), out = [];
  for (const [x, y, z, M] of list) {
    const d = Math.hypot(x, y, z);
    if ((x * u.x + y * u.y + z * u.z) / d >= least) out.push({ d, V: apparent(M, d) });
  }
  return out;
}

test("SKY-241: the files are what the index says, and within the budget of the plan", () => {
  const names = readdirSync(new URL("../" + DIR, import.meta.url));
  assert.ok(names.length <= 1000, names.length + " files");
  assert.ok(names.reduce((s, n) => s + statSync(new URL("../" + DIR + n, import.meta.url)).size, 0) <= 20e6);
  assert.equal(names.length, index.nodes.size + 2);      // index.json and hyg.bin
  assert.equal(nodes.reduce((s, n) => s + n.count, 0), index.stars);
  assert.equal(truer.length, hyg.count);
  for (const { node, count, data } of nodes) {
    assert.equal(count, node.count);
    assert.ok(Math.abs(data[0] - node.M) < .11, "the brightest is first in " + node.path);
    for (let i = 1; i < count; i++) assert.ok(data[i * 2] >= data[i * 2 - 2]);
    // what lies below a node is no brighter than its brightest: this is what lets a whole branch be left out
    for (const kid of node.kids) assert.ok(kid.M >= node.M);
  }
  assert.throws(() => parseNode(new ArrayBuffer(BYTES), { count: 2, box: cube("", 16) }), /cut short/);
  assert.throws(() => readIndex({ version: 1, side: 16, nodes: [["7", 1, 0, 0]] }), /parent/);
});

test("SKY-241: a node is asked for only when its brightest star could be seen, within the ceiling", () => {
  assert.deepEqual(cube("7", 16), { x: 4, y: 4, z: 4, half: 4 });
  const p = galactic(100, -30, 1500);
  const [one, many] = LIMIT[1];
  const list = wanted(index, p);
  assert.equal(list[0].path, "");
  assert.ok(list.length > 10 && list.length < index.nodes.size / 3);
  for (const n of list) {
    const b = n.box, gap = v => Math.max(0, Math.abs(v) - b.half);
    const d = Math.hypot(gap(p.x - b.x), gap(p.y - b.y), gap(p.z - b.z));
    assert.ok(d === 0 || apparent(n.M, d) <= one || apparent(n.many, d) <= many);
  }
  const some = wanted(index, p, { points: LOADED[0] / 2 });
  assert.ok(some.reduce((s, n) => s + n.count, 0) <= LOADED[0] / 2);
  assert.equal(wanted(index, { x: 1e6, y: 0, z: 0 }).length, 0);
  // only what the camera could record leaves a node: nothing of it at all from far enough
  const root = nodes.find(n => n.node.path === ""), view = readNode(file(DIR + "r.bin"), root.node);
  const near = pick(view, root.node, p, 9.7);
  assert.ok(near.count > 0 && near.count <= root.count);
  assert.ok(pick(view, root.node, p, 6).count < near.count);
  for (let i = 0; i < near.count; i++) {
    const d = Math.hypot(near.pos[i * 3] - p.x, near.pos[i * 3 + 1] - p.y, near.pos[i * 3 + 2] - p.z);
    assert.ok(apparent(near.data[i * 2], d) <= 9.71);
  }
  assert.equal(pick(view, root.node, { x: 1e6, y: 0, z: 0 }, 9.7).count, 0);
});

// The stars of the whole catalogue a ship at p can see to magnitude 9.2, by the side of the sky (six cube faces).
function sides(p, list, cut) {
  const out = [0, 0, 0, 0, 0, 0];
  for (const n of list) {
    const s = pick(readNode(file(DIR + "r" + n.path + ".bin"), n), n, p, cut);
    for (let i = 0; i < s.count; i++) {
      const d = [s.pos[i * 3] - p.x, s.pos[i * 3 + 1] - p.y, s.pos[i * 3 + 2] - p.z];
      let a = 0;
      for (let k = 1; k < 3; k++) if (Math.abs(d[k]) > Math.abs(d[a])) a = k;
      out[a * 2 + (d[a] < 0 ? 1 : 0)]++;
    }
  }
  return out;
}

test("SKY-241: the faint dust does not thin out on one side of the sky, at the Sun or far from it", () => {
  for (const p of [{ x: 0, y: 0, z: .001 }, galactic(166.6, -23.5, 440), galactic(100, -30, 1500)]) {
    for (const [tier, cut] of [[0, 8.8], [1, 9.7]]) {
      const all = sides(p, [...index.nodes.values()], cut);
      const held = sides(p, wanted(index, p, { limit: LIMIT[tier], points: LOADED[tier] }), cut);
      held.forEach((n, k) => assert.ok(n >= .84 * all[k], `class ${tier}, side ${k}: ${n} of ${all[k]}`));
    }
  }
});

test("SKY-241: at the ceiling the faintest as seen from the ship go first, over the whole sky alike", () => {
  const hist = () => new Uint32Array(HIST.bins);
  const a = hist(), b = hist(), bin = m => Math.floor((m - HIST.from) / HIST.step);
  a[bin(7)] = 600; a[bin(9)] = 600; b[bin(8)] = 600;
  assert.equal(cutFor([a, b], 5000, 9.7), 9.7);
  const cut = cutFor([a, b], 1300, 9.7);
  assert.ok(cut + .5 <= 9.05 && cut > 7.5, "the stars of magnitude 9 are over the ceiling: " + cut);
  assert.ok(CEILING[0] < CEILING[1] && CEILING[1] <= CEILING[2]);
});

test("SKY-241: known stars are there once: in HYG, not a second time from Gaia", () => {
  // [name, ra, dec (degrees, J2000), V]
  for (const [name, ra, dec, V] of [["Vega", 279.2347, 38.7837, .03], ["Aldebaran", 68.9802, 16.5093, .86], ["Alcyone", 56.8712, 24.1051, 2.87],
    ["Rigel", 78.6345, -8.2016, .13], ["Polaris", 37.9546, 89.2641, 1.97], ["Barnard", 269.452, 4.6934, 9.5], ["61 Cyg A", 316.7248, 38.7494, 5.2],
    ["Asterope", 56.4770, 24.5545, 5.76], ["gamma Tau", 64.9483, 15.6276, 3.65]]) {
    const near = list => at(list, ra, dec, 30).filter(s => Math.abs(s.V - V) < .8);
    assert.equal(near(base).length, 1, name + " in HYG");
    assert.equal(near(gaia).length, 0, name + " again in Gaia");
  }
});

test("SKY-241: no star of the sky from the Sun is drawn twice", () => {
  // a double would be a Gaia star on top of a HYG star and as bright; true companions lie further apart
  const grid = new Map(), key = (x, y, z) => x + "," + y + "," + z, G = 2000;
  for (const [x, y, z, M] of base) {
    const d = Math.hypot(x, y, z), k = key(Math.round(x / d * G), Math.round(y / d * G), Math.round(z / d * G));
    (grid.get(k) || grid.set(k, []).get(k)).push([x / d, y / d, z / d, apparent(M, d)]);
  }
  let twice = 0, checked = 0;
  for (const [x, y, z, M] of gaia) {
    const d = Math.hypot(x, y, z), V = apparent(M, d);
    if (V > 8) continue;
    checked++;
    const u = [x / d, y / d, z / d], c = u.map(v => Math.round(v * G));
    let found = false;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++)
      for (const h of grid.get(key(c[0] + i, c[1] + j, c[2] + k)) || [])
        if (Math.hypot(h[0] - u[0], h[1] - u[1], h[2] - u[2]) < 4 / 206265 && Math.abs(h[3] - V) < .3) found = true;
    twice += found;
  }
  assert.ok(checked > 5000, checked + " checked");
  assert.ok(twice <= checked * .001, twice + " of " + checked);
});

test("SKY-241: clusters are knots of stars in space, at their place, and dense enough", () => {
  const all = base.concat(gaia);
  // [name, ra, dec, light-years, radius (ly), least count, of which HYG alone holds few]
  for (const [name, ra, dec, ly, r, least] of [["Pleiades", 56.75, 24.12, 443, 15, 100], ["Hyades", 66.75, 15.87, 153, 15, 90],
    ["Praesepe", 130.05, 19.67, 610, 15, 60], ["Trapezium", 83.82, -5.39, 1300, 30, 25]]) {
    const c = galactic(ra, dec, ly), count = list => list.filter(s => Math.hypot(s[0] - c.x, s[1] - c.y, s[2] - c.z) < r).length;
    assert.ok(count(all) >= least, name + ": " + count(all));
    const aside = galactic(ra + 12, dec, ly);
    assert.ok(count(all) > 3 * all.filter(s => Math.hypot(s[0] - aside.x, s[1] - aside.y, s[2] - aside.z) < r).length, name + " stands out");
  }
});

test("SKY-241: a place drawn as a body gets no point beside it", () => {
  const n = nodes.find(n => n.node.path === ""), [x, y, z] = n.pos, d = Math.hypot(x, y, z);
  const hidden = parseNode(file(DIR + "r.bin"), n.node, [{ x: x / d, y: y / d, z: z / d, d }]);
  assert.ok(hidden.count < n.count && hidden.count >= n.count - 3);
  assert.equal(hidden.pos.length, hidden.count * 3);
});

test("SKY-241: a star's light is a share of the frame, whatever the resolution", () => {
  for (const sigma of [FLOOR, .7, 1.2, 2]) for (const scale of [.3, .44, .73, 1, 1.6]) {
    const p = spread(sigma, scale);
    assert.ok(p.sigma >= FLOOR);
    // drawn light over the pixels of the frame (which go as scale squared) is the same at every resolution
    assert.ok(Math.abs(p.gain * p.sigma ** 2 / scale ** 2 - sigma ** 2) < 1e-9, `${sigma} at ${scale}`);
  }
  assert.deepEqual(spread(1, 1), { sigma: 1, gain: 1 });
});

test("SKY-241: the camera records fewer faint stars in a small frame and beside a lit body", () => {
  assert.equal(faintLimit(9.7, 1, 0), 9.7);
  assert.equal(faintLimit(9.7, 2, 0), 9.7);
  const small = faintLimit(9.7, 297 / LENS, 0);
  assert.ok(small > 8.5 && small < 9, String(small));
  let last = 9.7;
  for (let cover = 0; cover <= .02; cover += .001) {
    const m = faintLimit(9.7, 1, cover);
    assert.ok(m <= last && m >= 6.5);
    last = m;
  }
  assert.equal(last, 6.5);
});

test("with the network away the field stops asking, tries again with one node, less and less often, and comes back at once", async () => {
  const field = new Starfield({ tier: 1, faintest: 9, hide: [], make() {}, drop() {} });
  let asked = 0, up = false;
  field.index = index;
  field.get = path => { asked++; return up ? Promise.resolve({ arrayBuffer: () => file(DIR + path) }) : Promise.reject(Error("away")); };
  field.want = wanted(index, { x: 0, y: 0, z: 0 }, { limit: LIMIT[1] });
  field.on = true; field.at = { x: 0, y: 0, z: 0 };
  assert.ok(field.want.length > 50);
  const start = performance.now(), tick = async now => { field.pump(now); await new Promise(done => setImmediate(done)); };
  for (let i = 0; i < 40; i++) await tick(start);
  assert.ok(asked <= 8, "one handful, not every node: " + asked);
  assert.ok(field.settled(), "the page does not wait for stars that cannot come");
  const first = asked, pause = field.rest - performance.now();
  await tick(field.rest + 1);
  assert.equal(asked, first + 1, "one node tries for all");
  field.rest = 0; field.missed();
  assert.ok(field.rest - performance.now() > pause * 1.5, "each pause is longer");
  up = true; field.awake();
  for (let i = 0; i < 3; i++) await tick(performance.now());
  assert.ok(field.ready.length >= 16 && !field.misses, "all hands again");
});

// SKY-240: low orbit, its mathematics, what the quadtree draws, and the tiles the tool wrote.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { WORLDS, circular, plane, at, latLon, vec, seconds, theta, paced, restoreState, daylight, arrival, lunarApproach, nameAt, lookDown, lookingDown, descent } from "../assets/starflight/orbit.mjs";
import { cap, visible, screenError, key, parent } from "../assets/starflight/quadtree.mjs";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const near = (a, b, e, words) => assert.ok(Math.abs(a - b) <= e, `${words || ""} ${a} is not within ${e} of ${b}`);

test("speed and period are those of a circular orbit", () => {
  const moon = circular(WORLDS.Moon), earth = circular(WORLDS.earth);
  near(moon.speed, 1.633, .002); near(moon.period / 60, 117.8, .2);        // Apollo's parking orbit: 1.63 km/s, about 2 hours
  near(earth.speed, 7.67, .01); near(earth.period / 60, 92.4, .2);         // the ISS height
  near(circular(WORLDS.Mars).period / 60, 113, 1);
});

test("the circle runs through the two places of its track and the ship stays on it", () => {
  for (const world of Object.values(WORLDS)) {
    const p = plane(world);
    for (const [lat, lon] of world.track) near(dot(vec(lat, lon), p.n), 0, 1e-9);
    const here = at(p, 0);
    near(latLon(here.up).lat, world.track[0][0], 1e-6);
    near(dot(here.up, here.ahead), 0, 1e-9);
    const later = at(p, .01).up;
    assert.ok(dot(later, here.ahead) > 0, "flies forward");
  }
});

test("the ship's place comes from the clock, and a change of pace does not move it", () => {
  const world = WORLDS.Moon, state = { body: "Moon", k: 1, s: 100, at: 1000000 };
  assert.equal(seconds(state, 1000000 + 60000), 160);
  const faster = paced(state, 60, 1000000 + 60000);
  assert.equal(seconds(faster, 1000000 + 60000), 160);
  assert.equal(seconds(faster, 1000000 + 61000), 220);
  near(theta(faster, world, 1000000 + 60000), 160 / circular(world).period * 2 * Math.PI, 1e-9);
});

test("what the page finds in storage is checked", () => {
  assert.deepEqual(restoreState('{"body":"Moon","k":10,"s":5,"at":7}'), { body: "Moon", k: 10, s: 5, at: 7 });
  for (const bad of [null, "", "{", "[]", '{"body":"Sun","k":1,"s":0,"at":0}', '{"body":"Moon","k":7,"s":0,"at":0}', '{"body":"Moon","k":1,"s":"1","at":0}'])
    assert.equal(restoreState(bad), null);
});

test("sunrise and sunset below the ship", () => {
  const p = plane(WORLDS.Moon), period = 7000, sun = at(p, 1).up;           // the Sun straight above angle 1
  const noon = daylight(p, 1, sun, period);
  assert.equal(noon.day, true); near(noon.change, period / 4, 1e-6);
  const night = daylight(p, 1 + Math.PI, sun, period);
  assert.equal(night.day, false); near(night.change, period / 4, 1e-6);
  assert.equal(daylight(p, 0, p.n, period).change, null);                     // the Sun along the orbit's axis
  const start = arrival(p, sun, 24);
  near(Math.asin(dot(at(p, start).up, sun)) * 180 / Math.PI, 24, .01, "arrives with a low Sun");
  assert.ok(dot(at(p, start).ahead, sun) < 0, "and it is going down");
});

test("the name of the ground below, or of the next ahead", () => {
  const world = WORLDS.Moon, p = plane(world);
  const angle = (lat, lon) => { const v = vec(lat, lon); return Math.atan2(dot(v, p.e2), dot(v, p.e1)); };
  const over = nameAt(world, p, angle(-43.3, -11.4));
  assert.equal(over.name.en, "Tycho crater"); assert.equal(over.ahead, 0);
  const before = nameAt(world, p, angle(1, -18.5));
  assert.ok(before.name.en.includes("Copernicus") || before.ahead > 0);
});

test("the eye looks down so far that the limb crosses the upper third", () => {
  const down = lookDown(1737.4, 100, 59), limb = Math.acos(1737.4 / 1837.4);
  near(Math.tan(down - limb) / Math.tan(59 * Math.PI / 360), 1 / 3, 1e-9);
  near(descent(0, 4000, 100).height, 4000, 1e-9); near(descent(1, 4000, 100).height, 100, 1e-9);
  assert.ok(descent(.5, 4000, 100).height < 700, "quick from far out, slow near the ground");
});

test("the world never leaves the window on the way down or up", () => {
  const fov = 60, rad = Math.PI / 180;
  for (const w of Object.values(WORLDS)) for (let i = 0; i <= 100; i++) {
    const way = i / 100, { height } = descent(way, 4 * w.radius, w.height), dip = lookingDown(way, lookDown(w.radius, height, fov));
    const edge = Math.PI / 2 - dip - Math.asin(w.radius / (w.radius + height));   // from the middle of the view to the limb
    assert.ok(edge < fov / 2 * rad * .7, "the limb is well inside the view at " + way);
  }
  near(lookingDown(0, .4), Math.PI / 2, 1e-9); near(lookingDown(1, .4), .4, 1e-9);
});

test("tiles below the horizon or behind are not drawn; near ones ask for finer", () => {
  const eye = [1837.4, 0, 0];             // 100 km above 0 E
  const look = { eye, radius: 1737.4, forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1], tx: 1, ty: .6, pixel: .0015, top: 11 };
  const at5 = (lat, lon) => ({ l: 5, x: Math.floor((lon + 180) / 180 * 32), y: Math.floor((90 - lat) / 180 * 32) });
  assert.ok(visible(at5(1, 5), look), "ahead");
  assert.ok(!visible(at5(1, -40), look), "beyond the horizon behind");
  assert.ok(!visible(at5(1, 90), look), "far round the body");
  assert.ok(screenError(at5(1, 5), look) > screenError(at5(1, 18), look));
  assert.ok(cap(0, 0, 0).angle > 1.5);
  assert.equal(parent({ l: 3, x: 5, y: 2 }), key(2, 2, 1));
});

/* ---------------------------------------------------------------- the tiles ----------------------------------- */
const root = new URL("../assets/surface/", import.meta.url);
const worlds = existsSync(root) ? readdirSync(root) : [];
const index = dir => JSON.parse(readFileSync(new URL(dir + "/index.json", root)));
const cache = new Map();
// metres at a place, from the finest tile that has it (the same reading as ground-worker.js)
function height(dir, lat, lon, level) {
  const ix = index(dir);
  for (let l = level ?? ix.levels.length - 1; l >= 0; l--) {
    const size = 180 / (1 << l), x = Math.floor((lon + 180) / size), y = Math.floor((90 - lat) / size);
    if (!ix.tiles[l].includes(y * (2 << l) + x)) continue;
    const name = dir + "/" + l + "-" + x + "-" + y;
    let t = cache.get(name);
    if (!t) {
      // the file of its parent's four children, one after the other
      let b = readFileSync(new URL(dir + "/" + l + "-" + (x >> 1) + "-" + (y >> 1) + ".bin", root));
      const length = () => 26 + b.readUInt32LE(18) + b.readUInt32LE(22);
      for (let k = l ? (y & 1) * 2 + (x & 1) : x; k > 0; k--) b = b.subarray(length());
      b = b.subarray(0, length());
      assert.equal(b.toString("latin1", 0, 4), "SKT1");
      const n = b.readUInt16LE(8), lo = b.readFloatLE(10), step = b.readFloatLE(14), cl = b.readUInt32LE(18), hl = b.readUInt32LE(22);
      assert.equal(b.length, 26 + cl + hl);
      const raw = inflateRawSync(b.subarray(26 + cl)), w = n + 2, q = new Int32Array(w * w);
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i, z = raw[k] | (raw[w * w + k] << 8), r = (z >>> 1) ^ -(z & 1);
        q[k] = r + (i && j ? q[k - 1] + q[k - w] - q[k - w - 1] : i ? q[k - 1] : j ? q[k - w] : 0);
      }
      t = { n, w, lo, step, q };
      cache.set(name, t);
    }
    const u = ((lon + 180) / size - x) * (t.n - 1), v = ((90 - lat) / size - y) * (t.n - 1);
    return t.lo + t.q[(Math.round(v) + 1) * t.w + Math.round(u) + 1] * t.step;
  }
  throw Error("no tile");
}
const ring = (dir, lat, lon, km) => {
  const d = km / (index(dir).radius * Math.PI / 180), out = [];
  for (let a = 0; a < 360; a += 15) out.push(height(dir, lat + d * Math.sin(a * Math.PI / 180), lon + d * Math.cos(a * Math.PI / 180) / Math.cos(lat * Math.PI / 180)));
  return out.sort((a, b) => a - b)[12];
};

test("the tiles stay within the plan's size and agree with the orbits", () => {
  let files = 0, bytes = 0;
  for (const dir of worlds) for (const name of readdirSync(new URL(dir + "/", root))) { files++; bytes += statSync(new URL(dir + "/" + name, root)).size; }
  assert.ok(files > 100 && files <= 4500, "files " + files);
  assert.ok(bytes <= 110e6, "bytes " + bytes);
  for (const [id, world] of Object.entries(WORLDS)) {
    if (!worlds.includes(world.dir)) continue;
    const ix = index(world.dir);
    assert.equal(ix.radius, world.radius, id);
    if (ix.track) assert.deepEqual(ix.track, world.track, id);
    assert.equal(ix.tiles[0].length, 2);
    // a parent gives way to four children or to none
    for (let l = 1; l < ix.levels.length; l++) {
      const has = new Set(ix.tiles[l]);
      for (const i of has) { const x = i % (2 << l), y = Math.floor(i / (2 << l)); for (let j = 0; j < 4; j++) assert.ok(has.has((y - y % 2 + (j >> 1)) * (2 << l) + x - x % 2 + (j & 1)), id + " " + l); }
    }
    for (let l = 0; l < ix.levels.length; l++) assert.equal(readdirSync(new URL(world.dir + "/", root)).filter(f => f.startsWith(l + "-")).length, ix.tiles[l].length / (l ? 4 : 2));
  }
});

test("heights lie where the maps say: known craters and a volcano", { skip: !worlds.includes("moon") }, () => {
  // Tycho (43.31 S, 11.36 W, 86 km, floor about 3 km and more below the rim) and Copernicus (9.62 N, 20.08 W, 93 km)
  for (const [lat, lon, rim] of [[-43.31, -11.36, 46], [9.62, -20.08, 48]]) {
    const floor = ring("moon", lat, lon, 22), edge = ring("moon", lat, lon, rim);
    assert.ok(edge - floor > 2000, "crater at " + lat + ": rim " + edge + " floor " + floor);
    // mirrored or shifted by half a turn, there is no such hole
    assert.ok(ring("moon", lat, -lon, rim) - ring("moon", lat, -lon, 22) < 2000);
  }
  if (!worlds.includes("mars")) return;
  const summit = height("mars", 18.4, -133.4);
  assert.ok(summit > 17500, "Olympus Mons caldera " + summit);   // the floor lies about 3 km under the 21 km rim
  assert.ok(summit - ring("mars", 18.65, -133.8, 450) > 14000);
});

test("neighbouring tiles agree along their shared edge", { skip: !worlds.includes("moon") }, () => {
  const ix = index("moon");
  for (const l of [1, 3, ix.levels.length - 1]) {
    const has = new Set(ix.tiles[l]), nx = 2 << l, id = ix.tiles[l].find(i => has.has(i + 1) && i % nx < nx - 1);
    const size = 180 / (1 << l), x = id % nx, y = Math.floor(id / nx), lon = -180 + (x + 1) * size;
    for (let k = 1; k < 8; k++) {
      const lat = 90 - (y + k / 8) * size;
      near(height("moon", lat, lon - 1e-7, l), height("moon", lat, lon + 1e-7, l), 1, "seam at level " + l);
    }
  }
});

test("moons and Ceres stand at their true distances and have their maps", async () => {
  const require = (await import("node:module")).createRequire(import.meta.url);
  const fs = await import("node:fs"), at = p => new URL("../" + p, import.meta.url);
  globalThis.THREE = require("../assets/vendor/three.min.js");
  globalThis.SkyMoons = require("../app/astronomy/planet-moons.js");
  const win = {};
  for (const file of ["near-stars", "galaxies"]) new Function("window", fs.readFileSync(at("assets/catalog/" + file + ".js"), "utf8"))(win);
  const { places } = await import("../assets/starflight/places.mjs");
  const { KM_PER_LY } = await import("../assets/starflight/navigation.mjs");
  const ms = Date.parse("2027-01-15T00:00:00Z");
  const list = places({ stars: win.SkyNearStarsHYG, clouds: require("../assets/nebula/list.js").LIST, map: require("../assets/cosmic-map.js"),
    galaxies: win.SkyGalaxyData, astronomy: require("../assets/vendor/astronomy.browser.min.js"), date: ms });
  const where = id => list.find(p => p.id === id).locate(ms);
  // mean distance from the planet, km (NASA fact sheets); the orbits are all nearly circles
  for (const [id, planet, a] of [["Io", "Jupiter", 421700], ["Europa", "Jupiter", 671034], ["Ganymede", "Jupiter", 1070412], ["Callisto", "Jupiter", 1882709],
    ["Titan", "Saturn", 1221870], ["Enceladus", "Saturn", 238042], ["Triton", "Neptune", 354759], ["Charon", "Pluto", 19596]]) {
    const km = where(id).distanceTo(where(planet)) * KM_PER_LY;
    assert.ok(Math.abs(km / a - 1) < .03, id + " " + km);
    assert.ok(fs.existsSync(at("assets/planets/" + id.toLowerCase() + "_1k.webp")), id);
  }
  const au = where("Ceres").length() * KM_PER_LY / 149597870.7;
  assert.ok(au > 2.54 && au < 2.99, "Ceres " + au);
});

test("SKY-246: shared orbit encodes a fixed turn and viewing direction, with no saved voyage fields", async () => {
  const { orbitLink, readOrbitLink } = await import("../assets/starflight/orbit-link.mjs");
  const ms = Date.UTC(2026, 3, 12), look = [0, 0, 0, 1];
  for (const body of Object.keys(WORLDS)) {
    const url = new URL(orbitLink("https://example.test/app/?token=secret#profile", body, -Math.PI / 2, look, ms));
    assert.equal(url.pathname, "/app/starflight.html");
    assert.equal(url.hash, "");
    assert.deepEqual([...url.searchParams.keys()], ["low", "turn", "look", "t"]);
    assert.deepEqual(readOrbitLink(url.searchParams), { body, turn: .75, look, ms });
  }
  for (const [key, value] of [["low", "__proto__"], ["low", "Sun"], ["turn", "1"], ["turn", "-1"], ["turn", "NaN"], ["look", "0,0,0,0"], ["look", "0,,0,1"], ["t", "0"]]) {
    const url = new URL(orbitLink("https://example.test/", "Moon", 0, look, ms));
    url.searchParams.set(key, value);
    assert.equal(readOrbitLink(url.searchParams), null, key);
  }
  const tiny = new URL(orbitLink("https://example.test/", "Moon", 1e-6, [0.0000001, 0, 0, 1], ms));
  assert.ok(readOrbitLink(tiny.searchParams));
});

test("SKY-247: decoded terrain siblings can become visible together, with a per-frame budget", async () => {
  const require = (await import("node:module")).createRequire(import.meta.url);
  globalThis.THREE = require("../assets/vendor/three.min.js");
  const { Ground } = await import("../assets/starflight/ground.mjs");
  const g = Object.create(Ground.prototype);
  let ms = 0, cost = .1;
  g.arrived = Array.from({length: 8}, (_, i) => i);
  g.receive = () => { ms += cost; g.arrived.shift(); };
  g.receiveReady(() => ms);
  assert.deepEqual(g.arrived, [4, 5, 6, 7]);
  cost = 4;
  g.receiveReady(() => ms);
  assert.deepEqual(g.arrived, [5, 6, 7]);
  cost = .1;
  g.receiveReady(() => ms);
  assert.deepEqual(g.arrived, []);
  g.receiveReady(() => ms);
  assert.deepEqual(g.arrived, []);
});

test("SKY-247: an isolated slow frame does not cut resolution, sustained stalls do, recovery restores it", async () => {
  const { frameBudget } = await import("../assets/starflight/frame-budget.mjs");
  const budget = frameBudget();
  for (const dt of [1, .016, .27, .3]) assert.equal(budget.sample(dt), false);
  assert.equal(budget.limited, false);
  assert.equal(budget.sample(.4), true);
  assert.equal(budget.limited, true);
  for (let i = 0; i < 119; i++) assert.equal(budget.sample(.016), false);
  assert.equal(budget.sample(.016), true);
  assert.equal(budget.limited, false);
});

test("SKY-247: a slow renderer yields while data is pending, but never blocks a decoded mesh or a climb", async () => {
  const { frameBudget } = await import("../assets/starflight/frame-budget.mjs");
  const budget = frameBudget(), ground = { world: { loaded: true }, jobs: new Map([[1, {}]]), arrived: [] };
  const orbit = { ground, on: true, climbing: false };
  assert.equal(budget.yieldTerrain(orbit, 0), false);
  for (let i = 0; i < 3; i++) budget.sample(.4);
  assert.equal(budget.yieldTerrain(orbit, 0), true);
  assert.equal(budget.yieldTerrain(orbit, 250), false);
  assert.equal(budget.yieldTerrain(orbit, 251), true);
  ground.arrived.push({});
  assert.equal(budget.yieldTerrain(orbit, 252), false);
  ground.arrived.pop();
  orbit.climbing = true;
  assert.equal(budget.yieldTerrain(orbit, 253), false);
  orbit.climbing = false;
  ground.jobs.clear();
  assert.equal(budget.yieldTerrain(orbit, 254), false);
});

test("SKY-247: the local noon crater lies in the centre ray's footprint on either phone orientation", () => {
  const w = WORLDS.Moon, p = plane(w), radius = w.radius + w.height;
  for (const [name, lat, lon, width] of w.names.filter(([name]) => /Tycho|Copernicus|Keeler/.test(name.en))) {
    const sun = vec(lat, lon);
    for (const fov of [59, 79]) {
      const spot = lunarApproach(sun, fov);
      assert.equal(spot.name, name);
      assert.equal(nameAt(w, p, spot.angle).name, name);
      assert.ok(spot.angle >= 0 && spot.angle < 2 * Math.PI);
      const { up, ahead } = at(p, spot.angle), dip = lookDown(w.radius, w.height, fov);
      const ray = ahead.map((x, i) => x * Math.cos(dip) - up[i] * Math.sin(dip));
      const b = -radius * dot(ray, up);
      const t = b - Math.sqrt(b * b - radius * radius + w.radius * w.radius);
      const hit = up.map((x, i) => (x * radius + t * ray[i]) / w.radius);
      assert.ok(w.radius * Math.acos(Math.min(1, dot(hit, sun))) < width);
    }
  }
});

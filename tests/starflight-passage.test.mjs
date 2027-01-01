// SKY-254: unit tests for passage.mjs (drift direction, speed log cap, zones, relativistic suppression,
// flyby mark selection without backlog, safety corridor, seeded PRNG determinism, and save invariance).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const Astronomy = require("../assets/vendor/astronomy.browser.min.js");
const loadGlobal = (file, name) => {
  const ctx = { window: {}, globalThis: null };
  ctx.globalThis = ctx;
  runInNewContext(readFileSync(new URL("../" + file, import.meta.url), "utf8"), ctx);
  globalThis[name] = ctx.window[name] || ctx[name];
};
loadGlobal("assets/catalog/near-stars.js", "SkyNearStarsHYG");
loadGlobal("assets/nebula/list.js", "NebulaList");
loadGlobal("assets/cosmic-map.js", "SkyCosmicMap");
loadGlobal("assets/catalog/galaxies.js", "SkyGalaxyData");

const { Flight, KM_PER_LY } = await import("../assets/starflight/navigation.mjs");
const { places } = await import("../assets/starflight/places.mjs");
const { open: openJourney } = await import("../assets/starflight/journey.mjs");
const {
  rng, visualSpeed, zoneOf, driftVector, clearsSafety, pushOutsideSafety,
  pickFlyby, createPassage, cometTailAxes, SHIP_SAFE_R, CAM_SAFE_R, INNER_AU, HELIOPAUSE_AU,
} = await import("../assets/starflight/passage.mjs");
const { chaseCameraRig } = await import("../assets/starflight/exterior.mjs");

const AU_LY = 149597870.7 / KM_PER_LY;

function makeShip() {
  const list = places({
    stars: globalThis.SkyNearStarsHYG,
    clouds: globalThis.NebulaList.LIST,
    map: globalThis.SkyCosmicMap,
    galaxies: globalThis.SkyGalaxyData,
    astronomy: Astronomy,
    date: Date.UTC(2027, 0, 1),
  });
  return { list, ship: new Flight(list) };
}

test("SKY-254: drift direction follows true velocity (nose->tail accelerating, tail->nose braking)", () => {
  const { list, ship } = makeShip();
  const moon = list.find(p => p.id === "Moon");
  ship.arrive(list.find(p => p.id === "earth"));
  // Stationary at start
  let d = driftVector(ship);
  assert.equal(d.active, false);
  assert.equal(d.speedKms, 0);
  assert.equal(d.visual, 0);

  // Real voyage to Moon: accelerating (phase === "rise")
  const t0 = Date.UTC(2027, 0, 1);
  ship.sail(moon, { mode: "real", now: t0 });
  ship.advance(1, t0 + 1800 * 1000);
  assert.equal(ship.course.state.phase, "rise");
  d = driftVector(ship);
  assert.equal(d.active, true);
  assert.ok(d.dir.z > 0.99, "accelerating should drift nose->tail (+Z), got " + d.dir.z);
  assert.ok(d.visual > 0);

  // Braking (phase === "fall"): ship turns tail-first, so objects drift tail->nose (-Z)
  ship.advance(1, t0 + 10200 * 1000);
  assert.equal(ship.course.state.phase, "fall");
  d = driftVector(ship);
  assert.equal(d.active, true);
  assert.ok(d.dir.z < -0.99, "braking tail-first should drift tail->nose (-Z), got " + d.dir.z);

  // Low orbit pauses passage drift
  const o = driftVector(ship, { orbitOn: true });
  assert.equal(o.active, false);
  assert.equal(o.visual, 0);
});

test("SKY-254: visualSpeed is logarithmic, monotonic, capped, zero when stopped, and damped under calm", () => {
  assert.equal(visualSpeed(0), 0);
  assert.equal(visualSpeed(-5), 0);
  const v1 = visualSpeed(1), v2 = visualSpeed(100), v3 = visualSpeed(1e5), v4 = visualSpeed(1e9);
  assert.ok(v1 > 0 && v1 < v2 && v2 < v3 && v3 <= v4);
  assert.ok(v4 <= 46.0001, "cap <= 46, got " + v4);
  assert.ok(visualSpeed(1e5, { calm: true }) <= 14.0001, "calm cap <= 14");
  assert.equal(visualSpeed(1e5, { jumpK: 1 }), 0);
});

test("SKY-254: zone rules and relativistic suppression (>0.3 c in true view)", () => {
  const inner = zoneOf(10, { beta: 0.05, view: "true" });
  assert.equal(inner.zone, "inner");
  assert.equal(inner.rocks, true);
  assert.equal(inner.comets, true);
  assert.equal(inner.ice, false);

  const helio = zoneOf(80, { beta: 0.05, view: "true" });
  assert.equal(helio.zone, "heliosphere");
  assert.equal(helio.rocks, false);
  assert.equal(helio.ice, true);
  assert.equal(helio.comets, false);

  const inter = zoneOf(HELIOPAUSE_AU + 10, { beta: 0.1, view: "true" });
  assert.equal(inter.zone, "interstellar");
  assert.equal(inter.rocks, false);
  assert.equal(inter.ice, false);
  assert.equal(inter.comets, false);
  assert.equal(inter.starPass, true);
  assert.ok(inter.dustDensity < helio.dustDensity && helio.dustDensity < inner.dustDensity);

  // Relativistic suppression in true view hides rocks, ice, comets
  const relTrue = zoneOf(INNER_AU - 5, { beta: 0.45, view: "true" });
  assert.equal(relTrue.relativistic, true);
  assert.equal(relTrue.rocks, false);
  assert.equal(relTrue.comets, false);

  // Plain view disables relativistic suppression
  const relPlain = zoneOf(INNER_AU - 5, { beta: 0.45, view: "plain" });
  assert.equal(relPlain.relativistic, false);
  assert.equal(relPlain.rocks, true);
  assert.equal(relPlain.comets, true);
});

test("SKY-254: pickFlyby skips origin/target/wide bodies, fires once, and never queues backlogs", () => {
  const { list, ship } = makeShip();
  const saturn = list.find(p => p.id === "Saturn");
  const earth = list.find(p => p.id === "earth");
  const mars = list.find(p => p.id === "Mars");
  const jupiter = list.find(p => p.id === "Jupiter");
  ship.arrive(earth);
  ship.sail(saturn, { mode: "real", now: Date.UTC(2027, 0, 1) });
  const course = ship.course;

  // Simultaneous crossing of Mars, Jupiter, Saturn (target): skips Saturn, picks only ONE (no queue).
  const fakeMarks = [
    { id: "orbit:Mars", x: 1e-6 },
    { id: "orbit:Jupiter", x: 2e-6 },
    { id: "orbit:Saturn", x: 3e-6 },
  ];
  course.state.x = 4e-6;
  const triggered = new Set();
  const first = pickFlyby(course, list, ship, triggered, { cachedMarks: fakeMarks });
  assert.ok(first && first.kind === "planet");
  assert.notEqual(first.bodyId, "Saturn", "must skip target");
  assert.notEqual(first.bodyId, "earth", "must skip origin");
  assert.equal(triggered.has("orbit:Mars"), true);
  assert.equal(triggered.has("orbit:Jupiter"), true);
  assert.equal(triggered.has("orbit:Saturn"), true);
  // Next call returns null (no backlog queue!)
  const second = pickFlyby(course, list, ship, triggered, { cachedMarks: fakeMarks });
  assert.equal(second, null);

  // Skip real body wider than 1 degree
  const wideTriggered = new Set();
  const origTo = ship.to.bind(ship);
  ship.to = (body, out) => {
    if (body === mars) return (out || new THREE.Vector3()).set(mars.unit * 10, 0, 0); // ~11 deg wide
    return origTo(body, out);
  };
  const skipped = pickFlyby(course, list, ship, wideTriggered, { cachedMarks: [{ id: "orbit:Mars", x: 1e-6 }] });
  assert.equal(skipped, null, "must skip body wider than 1 deg");
  ship.to = origTo;

  // Does not start a second flyby while one is already active
  const busyTriggered = new Set();
  const busy = pickFlyby(course, list, ship, busyTriggered, { active: { id: "orbit:Mars" }, cachedMarks: [{ id: "orbit:Jupiter", x: 1e-6 }] });
  assert.equal(busy, null);
  assert.equal(jupiter.id, "Jupiter");

  // Star pass in interstellar marks
  const proxima = list.find(p => p.id === "Proxima Centauri");
  const starTriggered = new Set();
  const starPick = pickFlyby(course, list, ship, starTriggered, { cachedMarks: [{ id: "star:Proxima Centauri", x: 1e-6 }] });
  assert.ok(starPick && starPick.kind === "star" && starPick.bodyId === proxima.id);
});

test("SKY-254: safety corridor never cuts ship or camera across 1000 seeded trajectories", () => {
  const rand = rng(254);
  const camPos = { x: 4, y: 3.5, z: 28 };
  const driftDir = { x: 0, y: 0, z: 1 };
  for (let i = 0; i < 1000; i++) {
    const pos = { x: (rand() - 0.5) * 90, y: (rand() - 0.5) * 70, z: -90 + rand() * 10 };
    if (clearsSafety(pos, driftDir, SHIP_SAFE_R, camPos, CAM_SAFE_R)) {
      const shipClear = Math.hypot(pos.x, pos.y);
      const camClear = Math.hypot(pos.x - camPos.x, pos.y - camPos.y);
      assert.ok(shipClear > SHIP_SAFE_R, "ship clearance " + shipClear);
      assert.ok(camClear > CAM_SAFE_R, "cam clearance " + camClear);
    }
    const p = { x: (rand() - 0.5) * 16, y: (rand() - 0.5) * 16, z: (rand() - 0.5) * 16 };
    pushOutsideSafety(p, driftDir, SHIP_SAFE_R, camPos, CAM_SAFE_R);
    assert.ok(Math.hypot(p.x, p.y, p.z) >= SHIP_SAFE_R - 1e-6);
    assert.ok(Math.hypot(p.x - camPos.x, p.y - camPos.y, p.z - camPos.z) >= CAM_SAFE_R - 1e-6);
  }
});

test("SKY-254: seeded PRNG is deterministic and passage never alters saved journey", () => {
  const a = rng(42), b = rng(42), c = rng(99);
  const seqA = Array.from({ length: 10 }, () => a());
  const seqB = Array.from({ length: 10 }, () => b());
  const seqC = Array.from({ length: 10 }, () => c());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);

  const runWithMode = mode => {
    const store = new Map();
    const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    const { list, ship } = makeShip();
    const journey = openJourney(storage, list, Date.UTC(2027, 0, 1));
    const passage = createPassage({ list, calm: { matches: false }, seed: 254 });
    passage.setMode(mode);
    const moon = list.find(p => p.id === "Moon");
    ship.arrive(list.find(p => p.id === "earth"));
    const t0 = Date.UTC(2027, 0, 1);
    ship.sail(moon, { mode: "real", now: t0 });
    ship.advance(1, t0 + 1800 * 1000);
    // Do NOT invoke WebGL build() in Node — verify mode toggle and drift computation leave save untouched.
    driftVector(ship);
    journey.save(ship, t0 + 1800 * 1000);
    const data = journey.data;
    delete data.id;
    return JSON.stringify(data);
  };
  assert.equal(runWithMode("cinematic"), runWithMode("realistic"));
});

test("SKY-254: AU constant sanity aligns inner/heliosphere boundaries", () => {
  assert.ok(INNER_AU * AU_LY > 0 && HELIOPAUSE_AU > INNER_AU);
});

test("SKY-254: comet tail axes point anti-solar and never depend on ship drift", () => {
  const sun = { x: 0.6, y: 0.3, z: 0.74 };
  const a = cometTailAxes(sun);
  const sl = Math.hypot(sun.x, sun.y, sun.z);
  const dotAnti = (a.antiSun.x * sun.x + a.antiSun.y * sun.y + a.antiSun.z * sun.z) / sl;
  assert.ok(Math.abs(dotAnti + 1) < 1e-6, "ion tail must point strictly -sunDir, got dot=" + dotAnti);
  const dotOrtho = a.antiSun.x * a.dustTangent.x + a.antiSun.y * a.dustTangent.y + a.antiSun.z * a.dustTangent.z;
  assert.ok(Math.abs(dotOrtho) < 1e-6, "dust tangent must be orthogonal to antiSun");
  assert.equal(cometTailAxes.length, 1, "cometTailAxes must accept only sunDir (zero velocity input)");
});

test("SKY-254: auto-camera cycles smoothly, yields immediately on drag, and resumes after 8 seconds", () => {
  const rig = chaseCameraRig();
  assert.equal(rig.COOLDOWN_S, 8.0);
  // Start at tail shot
  let st = rig.update(0.1, { enabled: true });
  assert.equal(st.name, "tail");
  assert.ok(st.distMult >= 1.0);
  // Advance past tail hold (14s) -> flank shot
  for (let i = 0; i < 160; i++) st = rig.update(0.1, { enabled: true });
  assert.equal(st.name, "flank");
  assert.ok(Math.abs(st.yaw) > 0.25 && st.distMult >= 1.0);
  // Dragging yields immediately
  rig.setDragging(true);
  st = rig.update(0.05, { enabled: true });
  assert.equal(st.weight, 0);
  assert.equal(st.name, "manual");
  // Release drag -> stays suppressed for 8.0s
  rig.setDragging(false);
  for (let i = 0; i < 70; i++) st = rig.update(0.1, { enabled: true }); // 7.0s
  assert.equal(st.weight, 0, "must still be paused at 7.0s after drag release");
  for (let i = 0; i < 20; i++) st = rig.update(0.1, { enabled: true }); // 9.0s total
  assert.ok(st.weight > 0.1, "must resume after 8.0s cooldown");
  // Forced bow shot never gets closer than base distance
  rig.force("bow");
  st = rig.update(0.1, { enabled: true });
  assert.equal(st.name, "bow");
  assert.ok(st.distMult >= 1.0);
});

test("SKY-254: 8 Blender rock/comet LOD models parse cleanly and meet desktop/mobile budgets", async () => {
  const files = require("../assets/craft-models.js");
  const manifest = JSON.parse(readFileSync(new URL("../assets/starflight/rocks/manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.bodies.length, 8);
  assert.equal(manifest.bodies.filter(b => b.kind === "asteroid").length, 6);
  assert.equal(manifest.bodies.filter(b => b.kind === "comet").length, 2);
  assert.ok(manifest.desktopBytes <= 6_000_000, "desktop budget exceeded: " + manifest.desktopBytes);
  assert.ok(manifest.mobileBytes <= 1_500_000, "mobile budget exceeded: " + manifest.mobileBytes);
  for (const b of manifest.bodies) {
    assert.ok(b.tris.lod0 > b.tris.lod1 && b.tris.lod1 > b.tris.lod2);
    for (const lid of ["lod0", "lod1", "lod2"]) {
      const buf = readFileSync(new URL(`../assets/starflight/rocks/${b.id}-${lid}.skm`, import.meta.url));
      const raw = await files.unpack(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      const g = files.parse(raw);
      assert.equal(g.triangles, b.tris[lid], `${b.id}-${lid} tri mismatch`);
      assert.ok(g.prims[0].uv && g.prims[0].position.every(Number.isFinite));
      assert.ok(g.prims[0].uv.every(u => u >= 0 && u <= 1));
    }
  }
});

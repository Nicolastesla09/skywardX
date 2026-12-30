import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { optics } = await import("../assets/starflight/voyage.mjs");
const { flight, toShip, toRest, visibleRatio, photoWeight, edgeWeight, volumeWeight, parseStars } =
  await import("../assets/starflight/heavens.mjs");
const { temperature, planetMagnitude } = await import("../assets/starflight/worlds.mjs");

const close = (a, b, tol, what = "") => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} != ${b}`);
const at = theta => [Math.cos(theta), Math.sin(theta), 0];
const motion = beta => ({ beta, gamma: 1 / Math.sqrt(1 - beta * beta), dir: { x: 1, y: 0, z: 0 } });

test("the shaders' direction and Doppler rule is the law in voyage.mjs", () => {
  for (const beta of [0, .1, .5, .95, .999]) for (const theta of [0, .3, 1.2, 1.9, 3, Math.PI]) {
    const seen = toShip(at(theta), flight(motion(beta))), law = optics(beta, Math.cos(theta));
    close(seen.dir[0], law.cos, 1e-9, `cos at beta ${beta}, theta ${theta}`);
    close(seen.doppler / law.doppler, 1, 1e-9, `doppler at beta ${beta}, theta ${theta}`);
  }
});

test("toRest undoes toShip, also at gamma 1000", () => {
  const gamma = 1000, f = flight({ beta: Math.sqrt(1 - 1 / gamma ** 2), gamma, dir: { x: 0, y: 0, z: -1 } });
  for (const n of [[0, 0, -1], [1, 0, 0], [0, .6, .8], [.6, 0, -.8]]) {
    const back = toRest(toShip(n, f).dir, f).dir;
    n.forEach((x, i) => close(back[i], x, 1e-6, "axis " + i));
  }
  close(toShip([0, 0, -1], f).doppler, 2000, .01, "ahead");
  assert.ok(toShip([1, 0, 0], f).dir[2] < -.999, "the side of the sky is pulled to the front");
});

test("at rest nothing changes", () => {
  const f = flight({ beta: 0 }), seen = toShip([0, .6, .8], f);
  [0, .6, .8].forEach((x, i) => close(seen.dir[i], x, 1e-12));
  close(seen.doppler, 1, 1e-12);
  close(visibleRatio(5772, 1), 1, 1e-12);
});

test("visible light rises with blueshift and falls with redshift", () => {
  assert.ok(visibleRatio(5772, 2) > visibleRatio(5772, 1.2) && visibleRatio(5772, 1.2) > 1);
  assert.ok(visibleRatio(5772, .5) < 1);
  assert.ok(visibleRatio(2.725, 2000) > 1e6, "the background becomes visible dead ahead");
});

test("the ranges hand over without steps", () => {
  assert.equal(photoWeight(1), 1); assert.equal(photoWeight(1e4), 0);
  assert.equal(edgeWeight(1e9), 0); assert.equal(edgeWeight(4.6e10), 1);
  assert.equal(volumeWeight(10), 0); assert.equal(volumeWeight(60), 1);
  for (const [f, lo, hi] of [[photoWeight, 1, 1e5], [edgeWeight, 1e9, 1e11], [volumeWeight, 1, 100]]) {
    let was = f(lo);
    for (let i = 1; i <= 400; i++) { const now = f(lo * (hi / lo) ** (i / 400)); assert.ok(Math.abs(now - was) < .03); was = now; }
  }
});

test("the baked stars are real, ordered by brightness seen from the Sun, and small", () => {
  const file = new URL("../assets/starflight/data/stars.bin", import.meta.url), bytes = readFileSync(file);
  assert.ok(statSync(file).size <= 1.5e6);
  const stars = parseStars(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  assert.ok(stars.count > 40000);
  assert.ok(stars.pos.every(Number.isFinite));
  // Sirius, the brightest star of the night sky, comes first after nothing else (the Sun is not in this file).
  close(Math.hypot(stars.pos[0], stars.pos[1], stars.pos[2]), 8.6, .1, "distance of the first star");
});

test("surface temperature and planet brightness", () => {
  assert.ok(temperature("B2") > temperature("G2") && temperature("G2") > temperature("M5"));
  assert.equal(temperature(""), 4500);
  // Jupiter at opposition: 5.2 AU from the Sun, 4.2 AU from here, about -2.7 (Mallama & Hilton 2018).
  close(planetMagnitude(-9.4, 5.2, 4.2, 0), -2.7, .2);
});

const { galaxyAxis, galaxyFrame, TILT, GALAXY_STAND, GALAXY_RADIUS } = await import("../assets/starflight/galaxy-axis.mjs");
const { MAPS } = await import("../assets/starflight/data/gal-table.mjs");

test("a galaxy's axis: unit length, tilted to the line of sight by its inclination, the seen side towards the Sun", () => {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const [name, [i]] of Object.entries(TILT)) {
    const pos = [1e6, 2e6, -5e5], l = pos.map(x => x / Math.hypot(...pos)), f = galaxyFrame({ pos, name });
    close(Math.hypot(...f.normal), 1, 1e-9, name); close(dot(f.normal, f.major), 0, 1e-9, name + " major");
    close(-dot(f.normal, l), Math.cos(i * Math.PI / 180), 1e-9, name + " inclination");
  }
  const place = { id: "LV_ngc_5194", catId: "M51", pos: { x: 3, y: 4, z: 0 } };
  assert.deepEqual(galaxyAxis(place), galaxyFrame({ pos: [3, 4, 0], name: "M51", id: "LV_ngc_5194" }).normal);
  close(Math.hypot(...galaxyAxis({ id: "G:N1", pos: { x: 1, y: 0, z: 0 } })), 1, 1e-9, "made from the name");
  assert.ok(GALAXY_STAND > GALAXY_RADIUS);
});

test("the galaxy maps are there and the whole voyage adds less than 8 MB", () => {
  let total = 0;
  for (const name of Object.keys(MAPS)) total += statSync(new URL(`../assets/starflight/data/gal-${name}.webp`, import.meta.url)).size;
  total += statSync(new URL("../assets/starflight/data/stars.bin", import.meta.url)).size;
  assert.ok(total < 8e6, String(total));
});

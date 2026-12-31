import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { Leap, palette } = await import("../assets/starflight/jump-view.mjs");
const { offers } = await import("../assets/starflight/leap.mjs");
const { fleet } = await import("../assets/starflight/mission.mjs");

// Plays a jump at 60 frames a second; the deck copies the old sky in the first frame of the passage and moves
// the ship in the next step, as main.mjs does.
function play(leap, { arrive = true, limit = 1200 } = {}) {
  const frames = [];
  for (let i = 0; i < limit && leap.on; i++) {
    if (leap.stage === "passage") leap.old = true;
    if (arrive && leap.covered) leap.arrive();
    const done = leap.step(1 / 60);
    frames.push({ stage: leap.stage, beta: leap.beta, k: leap.k, u: leap.u, progress: leap.progress(), done });
    if (done) break;
  }
  return frames;
}

test("SKY-245: a jump charges for about 2.5 s, passes, ends once and leaves nothing behind", () => {
  const leap = new Leap();
  leap.start();
  assert.ok(leap.on && leap.charging);
  const frames = play(leap);
  const charge = frames.filter(f => f.stage === "charge"), seconds = frames.length / 60;
  assert.ok(Math.abs(charge.length / 60 - 2.5) < .1, "charge " + charge.length / 60);
  assert.ok(seconds > 5 && seconds < 7, "whole jump " + seconds);
  assert.ok(Math.abs(charge.at(-1).beta - .9999) < 1e-4);
  for (let i = 1; i < charge.length; i++) assert.ok(charge[i].beta >= charge[i - 1].beta);
  assert.equal(frames.filter(f => f.done).length, 1);
  assert.equal(leap.on, false);
  assert.equal(leap.beta, 0);
  // the bar only goes forward, and the lamps and the drive's pull never jump from one frame to the next
  for (let i = 1; i < frames.length - 1; i++) {
    assert.ok(frames[i].progress >= frames[i - 1].progress - 1e-9, "progress at " + i);
    assert.ok(Math.abs(frames[i].k - frames[i - 1].k) < .05, "k at " + i);
  }
});

test("SKY-245: the passage waits in the dark until the ship is there, and a skip only hurries it", () => {
  const leap = new Leap();
  leap.start();
  const frames = play(leap, { arrive: false, limit: 900 });
  assert.equal(leap.stage, "passage");
  assert.ok(leap.u < .5 && frames.at(-1).u === leap.u);
  leap.arrive();
  assert.ok(play(leap).at(-1).done);
  leap.start();
  leap.skip();
  assert.ok(play(leap).length / 60 < 2.3);
});

test("SKY-245: with reduced motion the sky does not move, and a stopped charge can start again", () => {
  const leap = new Leap();
  leap.start(true);
  const frames = play(leap);
  assert.ok(frames.every(f => f.beta === 0) && leap.wide === 0);
  leap.start();
  leap.step(1);
  assert.ok(leap.charging && leap.beta > 0);
  leap.stop();
  assert.ok(!leap.on && leap.beta === 0 && leap.progress() === 0);
  leap.start();
  assert.ok(leap.charging && leap.t === 0);
});

test("SKY-245: the threads take six colours from a sky, the bright and coloured first", () => {
  const pixels = new Uint8ClampedArray([250, 80, 40, 255, 251, 81, 40, 255, 60, 60, 66, 255, 2, 2, 2, 255]);
  const colours = palette(pixels);
  assert.equal(colours.length, 6);
  assert.deepEqual(colours[0].map(x => Math.round(x * 100)), [100, 32, 16]);
  assert.ok(colours.every(c => Math.max(...c) <= 1 && Math.max(...c) > .5));
  assert.equal(palette([]).length, 6);
});

test("SKY-245: the card offers the goal first and three places the ship can reach, never where it is", () => {
  const at = (x, unit = 1) => ({ distanceTo: o => Math.abs(x - o.x), x, unit });
  const place = (id, x, unit = 1) => ({ id, name: { vi: id, en: id }, pos: { x }, unit });
  // distances in light-years, as the fleet's ranges are
  const list = [place("earth", 0, 1e-8), place("Moon", 4e-8, 1e-10), place("Saturn", 1.5e-4, 1e-8), place("Proxima Centauri", 4.2, 1e-7), place("M42", 1344, 1)];
  const ship = { list, craft: fleet.find(v => v.id === "pelagos"), position: at(0), target: list[1], course: null };
  const first = offers(ship);
  assert.equal(first[0].place.id, "Moon");
  assert.ok(first[0].goal);
  assert.equal(first.filter(o => !o.goal).length, 3);
  assert.ok(first.every(o => o.place.id !== "earth"));
  assert.equal(new Set(first.map(o => o.place)).size, first.length);
  const home = offers({ ...ship, target: list[0] });
  assert.ok(home.every(o => !o.goal && o.place.id !== "earth"));
  // a small ship is offered nothing beyond its reach except the goal it already has, and that is marked
  const small = offers({ ...ship, craft: fleet.find(v => v.id === "nautilus"), target: list[4] });
  assert.ok(small[0].goal && !small[0].allowed);
  assert.ok(small.slice(1).every(o => o.allowed));
});

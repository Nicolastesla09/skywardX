// SKY-118: the tappable things of the sky (app/ui/sky-hits.js, app/ui/cockpit-picks.js).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const H = require("../app/ui/sky-hits.js");
const P = require("../app/ui/cockpit-picks.js");
const SM = require("../app/astronomy/planet-moons.js");

test("pick takes the nearest dot or label within a finger's reach", () => {
  H.reset();
  H.add({ kind: "moon", id: "Titan", x: 100, y: 100, r: 5, label: { x: 110, y: 93, w: 40, h: 14 } });
  H.add({ kind: "moon", id: "Rhea", x: 100, y: 130, r: 3, label: null });
  assert.equal(H.pick(101, 99).id, "Titan");
  assert.equal(H.pick(148, 100).id, "Titan", "its label counts too");
  assert.equal(H.pick(100, 128).id, "Rhea");
  assert.equal(H.pick(100, 112).id, "Titan", "nearest wins");
  assert.equal(H.pick(100, 116).id, "Rhea", "a tie at equal priority goes to the nearer dot");
  assert.equal(H.pick(200, 200), null);
  H.add({ kind: "planet", id: "Mars", x: 101, y: 99, r: 5, label: null, pri: 3 });
  assert.equal(H.pick(101, 99).id, "Mars", "same distance: the higher priority wins");
  H.reset();
  assert.equal(H.list().length, 0);
});

test("place keeps a label on screen and off what is taken", () => {
  const bounds = { x: 0, y: 0, w: 400, h: 700 }, taken = [{ x: 100, y: 200, w: 200, h: 200 }];
  for (const x of [2, 200, 398]) {
    for (let n = 0; n < 4; n++) {
      const r = H.place(x, 300, 8, 110, 28, bounds, taken);
      assert.ok(r && r.x >= 0 && r.x + r.w <= 400 && r.y >= 0 && r.y + r.h <= 700, "on screen " + JSON.stringify(r));
      assert.ok(!taken.some((t) => H.overlap(r, t)), "free " + JSON.stringify(r));
      taken.push(r);
    }
  }
  assert.equal(H.place(10, 10, 4, 500, 28, { x: 0, y: 0, w: 400, h: 20 }, []), null);
});

test("moons keep their real order, stay outside the rings and fit the screen", () => {
  const list = SM.listFor("Saturn");
  for (const fit of [2.9, 7, 40]) {
    const d = P.moonDistances(list, 2.6, fit);
    assert.equal(d[0], 2.6);
    for (let i = 1; i < d.length; i++) assert.ok(d[i] > d[i - 1], "order " + d);
    assert.ok(d[d.length - 1] <= Math.max(fit, 3.05) + 1e-9, fit + " " + d);
  }
  const places = P.moonPlaces(SM, null, "Saturn", Date.UTC(2026, 11, 23), 1, 3);
  assert.equal(places.length, list.length);
  for (const p of places) assert.ok(Math.hypot(...p.rel) > 2.33, p.m.id + " is outside the rings");
});

test("a moon goes round in its own period, backwards when retrograde", () => {
  const t = Date.UTC(2026, 0, 1), titan = SM.byId("Titan"), triton = SM.byId("Triton");
  const a = P.moonAngle(titan, t), b = P.moonAngle(titan, t + titan.periodD * 86400000);
  assert.ok(Math.abs(a - b) < 1e-6);
  const d = P.moonAngle(triton, t + 3600000) - P.moonAngle(triton, t);
  assert.ok(Math.sin(d) < 0);
});

test("from a planet, the other planets are in their heliocentric directions", () => {
  const pos = { Mercury: [0.4, 0, 0], Venus: [0, 0.7, 0], Earth: [1, 0, 0], Mars: [0, 1.5, 0], Jupiter: [5.2, 0, 0], Saturn: [9.5, 0, 0], Uranus: [19, 0, 0], Neptune: [30, 0, 0] };
  const A = { HelioVector: (id) => ({ x: pos[id][0], y: pos[id][1], z: pos[id][2] }) };
  const d = P.planetDirections(A, "Saturn", new Date());
  assert.deepEqual(d.map((o) => o.id), ["Sun", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Uranus", "Neptune"]);
  assert.deepEqual(d[0].v, [-9.5, 0, 0]);
  assert.ok(Math.abs(d.find((o) => o.id === "Jupiter").au - 4.3) < 1e-9);
  assert.deepEqual(P.planetDirections(A, "Sirius", new Date()), []);
  pos.Moon = [1.0025, 0, 0];
  assert.equal(P.planetDirections(A, "Earth", new Date()).at(-1).id, "Moon", "the Moon is marked from the Earth");
});

test("the destination is straight ahead in the Du hành frame", () => {
  for (const [ra, dec] of [[0, 0], [123, 40], [300, -75], [10, 89]]) {
    const a = ra * Math.PI / 180, d = dec * Math.PI / 180;
    const w = P.eqjToWorld(ra, dec, [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]);
    assert.ok(Math.abs(w[0]) < 1e-9 && Math.abs(w[1]) < 1e-9 && Math.abs(w[2] + 1) < 1e-9, ra + " " + dec + " " + w);
  }
});

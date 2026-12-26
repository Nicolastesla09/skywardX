import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.THREE = require("../assets/vendor/three.min.js");
const { Flight, catalogue, galactic } = await import("../assets/starflight/navigation.mjs");
const sky = {};
new Function("window", readFileSync(new URL("../assets/catalog/near-stars.js", import.meta.url), "utf8"))(sky);
const list = catalogue(sky.SkyNearStarsHYG, require("../assets/nebula/list.js").LIST);
const [home, proxima] = list, orion = list.find(x => x.id === "M42");
const tick = (ship, seconds, input) => {
  for (let i = 0; i < seconds * 60; ++i) ship.step(1/60, input);
};
test("catalogue in light-years, galactic centre and north pole on the correct axes", () => {
  assert.ok(galactic(266.4051,-28.936175,1).x > .99999);
  assert.ok(galactic(192.85948,27.12825,1).y > .99999);
  assert.ok(Math.abs(proxima.pos.length() - 4.23) < 1e-8);
  assert.ok(Math.abs(orion.pos.length() - 1344) < 1e-8);
  assert.equal(new Set(list.map(x=>x.id)).size, list.length);
  assert.equal(list.filter(x=>x.cloud).length, 6);
  for (const x of list) assert.ok(Number.isFinite(x.pos.length()) && x.unit > 0);
});
test("reverse, lateral lift, brake and ten minutes of idle never engage a route", () => {
  const s = new Flight(list), p = s.position.clone();
  tick(s, 1, { thrust: -1, lift: 1, strafe: 1 });
  assert.ok(s.position.z > p.z && s.position.x > 0 && s.position.y > 0);
  s.step(.01,{brake:true});
  const q = s.position.clone();
  tick(s, 600);
  assert.deepEqual(s.position,q);
  assert.equal(s.course,null);
});
test("turn back through 180 degrees, move away and keep outside solid bodies", () => {
  const s = new Flight(list);
  tick(s, 10, { thrust:1 });
  assert.ok(s.position.length() >= home.unit);
  s.stop();
  tick(s, 3, { yaw: Math.PI / 4.05 });
  tick(s, 3, { thrust:1 });
  assert.ok(s.position.z > 3 * home.unit);
});
test("continuous cruise can be interrupted and replotted from deep space", () => {
  const s = new Flight(list);
  s.fly(proxima);
  tick(s,6);
  assert.ok(s.position.length() > .01 && s.position.length() < 4.23);
  const p = s.position.clone();
  tick(s,1,{yaw:.5});
  assert.equal(s.course,null);
  assert.deepEqual(s.position,p);
  for (const body of [proxima,orion,home]) {
    s.fly(body);
    tick(s,21);
    assert.equal(s.course,null);
    assert.equal(s.closest(),body);
    assert.ok(s.position.distanceTo(body.pos) < 5 * body.unit);
    assert.ok(s.visited.has(body.id));
  }
});
test("a nebula can be traversed and left without a forced turnaround", () => {
  const s = new Flight(list);
  s.arrive(orion);
  tick(s,17,{thrust:1});
  assert.ok(s.position.z < orion.pos.z - 3.6 * orion.unit);
});
test("a destination below the launch horizon does not send cruise through Earth or the destination", () => {
  const s = new Flight(list);
  const behind = {...proxima, pos: new THREE.Vector3(0,0,-4)};
  s.fly(behind);
  for(let i=0;i<1500;i++){
    s.step(1/60);
    assert.ok(s.position.length() > home.unit);
    assert.ok(s.position.distanceTo(behind.pos) > behind.unit);
  }
  assert.equal(s.target,behind);
  assert.equal(s.course,null);
});

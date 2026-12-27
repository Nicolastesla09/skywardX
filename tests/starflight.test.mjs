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

import { surveyLog, description, comparison } from "../assets/starflight/survey.mjs";
test("observations require uninterrupted alignment and range, compare in either order and persist locally",()=>{
  let value;
  const store={getItem:()=>value,setItem:(_,v)=>value=v};
  const log=surveyLog(list,store);
  const helix=list.find(x=>x.id==="NGC7293");
  assert.equal(log.update(helix,1,true,true),undefined);
  assert.equal(log.update(helix,2,false,true),undefined);
  assert.equal(log.update(helix,1,true,true),undefined);
  assert.equal(log.update(helix,1,true,true),helix);
  assert.equal(log.next(helix),orion);
  assert.equal(log.update(orion,3,true,false),undefined);
  assert.equal(log.update(orion,3,true,true),orion);
  assert.equal(log.update(orion,3,true,true),undefined);
  const copy=surveyLog(list,store);
  assert.equal(copy.next(helix),undefined);
  assert.equal(copy.completed(),1);
  assert.match(comparison(orion.id,"vi"),/M42/);
  assert.match(comparison(helix.id,"en"),/NGC 7293/);
  for(const b of list) for(const lang of ["vi","en"])assert.ok(description(b,lang).length>5);
});
test("bad saved data and unavailable storage never block a survey",()=>{
  const log=surveyLog(list,{getItem:()=>'["unknown"]',setItem:()=>{throw Error()}});
  assert.equal(log.recorded.size,0);
  assert.equal(log.update(proxima,2,true,true),proxima);
  assert.equal(log.next(proxima).id,"Sirius");
});

const {answer}=await import("../assets/starflight/astra.mjs");
test("ASTRA resolves names and follow-up distance without steering or automatically jumping",()=>{
  const ship=new Flight(list), original=ship.position.clone();
  const reply=answer("Bay tới M16",ship,"vi");
  assert.equal(reply.body.id,"M16");
  assert.equal(answer("M42 cách bao xa?",ship,"vi").body,orion);
  assert.equal(answer("Tinh vân Lạp Hộ",ship,"vi").body,orion);
  assert.equal(answer("How far?",ship,"en",reply.body).body.id,"M16");
  assert.equal(answer("Tàu ở đâu?",ship,"vi").body,home);
  assert.equal(answer("completely unknown",ship,"en").body,undefined);
  assert.equal(ship.target,home);
  assert.deepEqual(ship.position,original);
});

const {chaseRotation}=await import("../assets/starflight/exterior.mjs");
test("chase view lags a turn but never writes back to the ship and can snap on reduced motion",()=>{
  const chase=chaseRotation(), q=new THREE.Quaternion(), drag=q.clone();
  assert.equal(chase.update(q,drag,.01,false).angleTo(q),0);
  q.setFromAxisAngle(new THREE.Vector3(0,1,0),.4);
  const heading=q.clone();
  const lag=chase.update(q,drag,.01,false).angleTo(drag);
  assert.ok(lag>0 && lag<.4);
  assert.ok(chase.update(q,drag,.1,false).angleTo(drag)<lag);
  drag.setFromAxisAngle(new THREE.Vector3(1,0,0),-.25);
  assert.ok(chase.update(q,drag,.01,true).angleTo(drag)<1e-6);
  assert.deepEqual(q,heading);
});

test("optional external camera reads the real painted ship and engine rig",async()=>{
  const files=require("../assets/craft-models.js");
  const rig=require("../assets/journey/models/rig.json").ship;
  const bytes=readFileSync(new URL("../assets/journey/models/ship.skm",import.meta.url));
  const data=await files.unpack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const {prims:[hull],triangles}=files.parse(data,{vertexColors:true});
  assert.equal(triangles,rig.triangles);
  assert.equal(hull.color.length/4,hull.position.length/3);
  assert.equal(hull.uv.length/2,hull.position.length/3);
  assert.ok(hull.uv.includes(21));
  assert.equal(rig.engines.length,2);
  assert.ok(!files.parse(data).prims[0].color);
});

const { SOLAR_PLANETS } = await import("../assets/starflight/navigation.mjs");
test("SKY-198: optional Solar System planets extend the Starflight catalogue with planet descriptions",()=>{
  const extended = catalogue(sky.SkyNearStarsHYG, require("../assets/nebula/list.js").LIST, SOLAR_PLANETS);
  for (const id of ["Moon", "Mars", "Jupiter", "Saturn"]) {
    const p = extended.find(x => x.id === id);
    assert.ok(p && p.type === "planet", "missing " + id);
    assert.ok(description(p, "vi").length > 20 && description(p, "en").length > 20);
    assert.doesNotMatch(description(p, "vi"), /HYG/);
  }
  assert.equal(extended.find(x => x.id === "Saturn").rings, true);
});

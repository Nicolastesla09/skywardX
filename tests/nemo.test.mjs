import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {readFileSync} from "node:fs";
import {ascent,duration,fleet,recommend,passage} from "../assets/starflight/mission.mjs";
const require=createRequire(import.meta.url);
test("Nemo: reaching 100 km is distinct from achieving orbital velocity",()=>{
  let apex=ascent(0),prev=apex;
  for(let i=0;i<=duration*30;i++){
    const s=ascent(i/30);
    assert.ok(s.km>=prev.km && s.speed>=prev.speed && s.pitch<=prev.pitch);
    if(s.km>=100)assert.equal(s.wind,0);
    if(s.q>apex.q)apex=s;
    prev=s;
  }
  assert.equal(ascent(3).km,0);
  assert.equal(apex.phase,"maxq");
  assert.ok(apex.km>6 && apex.km<18 && apex.q<42);
  assert.equal(ascent(23).orbit,false);
  assert.equal(prev.orbit,true);
  assert.ok(Math.abs(prev.orbitSpeed-7705)<10);
  assert.equal(prev.shake,0);
});
test("Nemo: mission budgets and travel times respect distance and time dilation",()=>{
  // SKY-230: the flagship has no range limit, the other two keep theirs.
  assert.equal(passage(46.5e9,fleet[2]).allowed,true);
  for(const v of fleet){
    if(Number.isFinite(v.range)){
      assert.equal(passage(v.range,v).allowed,true);
      assert.equal(passage(v.range+.001,v).allowed,false);
    }
    const trip=passage(4.23,v);
    assert.ok(trip.years>trip.properYears && trip.properYears>4.23);
  }
  assert.equal(recommend(4.23),fleet[0]);
  assert.equal(recommend(8.6),fleet[1]);
  assert.equal(recommend(1344),fleet[2]);
  assert.equal(recommend(21000),fleet[2]);
  assert.throws(()=>recommend(-1));
});
test("Nemo: four distinct Blender meshes have paint, engine sockets and finite bounds",async()=>{
  const files=require("../assets/craft-models.js");
  const rigs=require("../assets/starflight/fleet/rig.json");
  const counts=new Set();
  for(const id of [...fleet.map(v=>v.id),"elytra"]){
    const buf=readFileSync(new URL("../assets/starflight/fleet/"+id+".skm",import.meta.url));
    const data=await files.unpack(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
    const g=files.parse(data,{vertexColors:true});
    const {position,color,uv}=g.prims[0];
    assert.equal(position.length/3,color.length/4);
    assert.ok(uv.includes(21)&&position.every(Number.isFinite));
    assert.equal(g.triangles,rigs[id].triangles);
    assert.ok(rigs[id].engines.length>=1 && g.triangles<30000);
    counts.add(g.triangles);
  }
  assert.equal(counts.size,4);
});

import {launchSamples,rate} from "../assets/starflight/launch-sound.mjs";
test("Nemo audio peaks in air and loses its wind layer outside the atmosphere",()=>{
  const data=launchSamples();
  assert.equal(data.length,duration*rate);
  assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
  const rms=sec=>Math.sqrt(data.slice(sec*rate,(sec+1)*rate).reduce((a,b)=>a+b*b,0)/rate);
  assert.ok(rms(13)>rms(25));
  assert.ok(rms(25)>5*rms(35));
});

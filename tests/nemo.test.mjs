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
import {statSync} from "node:fs";
test("Nemo: four distinct HQ Blender meshes have UVs, baked PBR maps, dark throats, and meet budgets",async()=>{
  const files=require("../assets/craft-models.js");
  const rigs=require("../assets/starflight/fleet/rig.json");
  const counts=new Set();
  for(const id of [...fleet.map(v=>v.id),"elytra"]){
    const skmPath=new URL("../assets/starflight/fleet/"+id+".skm",import.meta.url);
    const loPath=new URL("../assets/starflight/fleet/"+id+"-lo.skm",import.meta.url);
    const buf=readFileSync(skmPath);
    const data=await files.unpack(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
    const g=files.parse(data,{vertexColors:true});
    const {position,color,uv}=g.prims[0];
    assert.equal(position.length/3,color.length/4);
    assert.ok(position.every(Number.isFinite));
    // Real normalized [0,1] UVs + material class IDs in COLOR_0.a including refractory engine throat (8)
    assert.ok(uv.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    let hasThroat=false, hasAlloy=false;
    for(let i=3;i<color.length;i+=4){
      const cid=Math.round(color[i]*255);
      if(cid===8)hasThroat=true;
      if(cid===4)hasAlloy=true;
    }
    assert.ok(hasThroat&&hasAlloy,id+" must tag engine throat (8) and refractory alloy (4)");
    assert.equal(g.triangles,rigs[id].triangles);
    assert.equal(rigs[id].hq,true);
    assert.ok(rigs[id].engines.length>=1 && g.triangles<300000);
    assert.ok(rigs[id].loTriangles>0 && rigs[id].loTriangles<60000);
    // Verify baked maps exist & fit desktop (<12 MB) and mobile (<3 MB) budgets
    let hiBytes=statSync(skmPath).size, loBytes=statSync(loPath).size;
    for(const kind of ["nm","ao","rm"]){
      hiBytes+=statSync(new URL(`../assets/starflight/fleet/${id}-${kind}.webp`,import.meta.url)).size;
      loBytes+=statSync(new URL(`../assets/starflight/fleet/${id}-${kind}-lo.webp`,import.meta.url)).size;
    }
    assert.ok(hiBytes<12_000_000,id+" desktop bytes exceed 12 MB: "+hiBytes);
    assert.ok(loBytes<3_000_000,id+" mobile bytes exceed 3 MB: "+loBytes);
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

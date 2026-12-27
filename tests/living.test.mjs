import test from "node:test";
import assert from "node:assert/strict";
import {mantle,heal,condition,transit,strike} from "../assets/starflight/living.mjs";
import {surfaceSignals} from "../assets/starflight/nacre.mjs";

test("Akasha closes the gap before replacing tissue, then restores reserves",()=>{
  const m=mantle();
  strike(m,.68);
  assert.equal(condition(m).phase,"seal");
  const damaged=condition(m).integrity;
  heal(m,4);
  assert.equal(condition(m).phase,"regrow");
  assert.ok(m.gap===0 && m.scar>0 && m.reserve<1 && condition(m).integrity>damaged);
  heal(m,15);
  assert.equal(condition(m).phase,"whole");
  assert.ok(m.reserve<1);
  heal(m,20);
  assert.deepEqual(condition(m),{phase:"whole",integrity:100,reserve:100});
});

test("Shield takes less damage, regrowth closes faster, state is vessel-local",()=>{
  const a=mantle({trait:"shield"}), b=mantle();
  for(const m of [a,b])strike(m,.68);
  assert.ok(Math.abs(a.gap/b.gap-.62)<1e-6);
  for(const m of [a,b])heal(m,4);
  assert.ok(a.gap>0 && !b.gap);
  const restored=mantle(JSON.parse(JSON.stringify(a)));
  assert.deepEqual(restored,a);
  strike(restored,1);
  assert.notEqual(restored.gap,a.gap);
  const invalid=mantle({trait:"unknown",gap:2,scar:-1,reserve:NaN});
  assert.deepEqual(invalid,mantle());
});

test("Repeated impacts cannot produce negative stock or permanently disable recovery",()=>{
  const m=mantle();
  for(let n=0;n<300;n++){
    strike(m,1);heal(m,.12);
    assert.ok(m.reserve>=0 && m.reserve<=1 && m.gap<=m.scar && m.scar<=1);
    assert.ok(condition(m).integrity>=0);
  }
  heal(m,120);
  assert.deepEqual(m,mantle({memory:1}));
});

test("A jump stresses the skin more than a cruise and drives the same shader signals",()=>{
  const near=mantle(), far=mantle(), cruise=mantle();
  transit(near,4,true);transit(far,1344,true);transit(cruise,1344,false);
  assert.ok(far.gap>near.gap && far.gap>cruise.gap);
  const surface=surfaceSignals();
  surface.update(far,0);
  assert.equal(surface.uniforms.gap.value,far.gap);
  assert.equal(surface.uniforms.beat.value,0);
  const slow=mantle(far);
  for(let i=0;i<240;i++)heal(far,1/60);
  for(let i=0;i<8;i++)heal(slow,.5);
  assert.deepEqual(condition(far),condition(slow));
  assert.ok(Math.abs(far.scar-slow.scar)<1e-6);
});

test("Only completed regrowth leaves a memory and resistance is capped",()=>{
  const m=mantle();
  for(let i=0;i<8;i++){
    strike(m,.4);
    assert.ok(Math.abs(m.gap-.4*(1-.03*Math.min(i,5)))<1e-6);
    assert.equal(m.memory,Math.min(i,5));
    heal(m,60);
    assert.equal(m.memory,Math.min(i+1,5));
  }
  assert.equal(mantle({memory:900}).memory,5);
});

// SKY-155: the cockpit spacecraft heroes are real, per-ID procedural models, batched and freed properly.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const THREE = require("../assets/vendor/three.min.js");
const SC = require("../assets/spacecraft.js");
const src = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
const a = src.indexOf("const SkyCraftModels"), b = src.indexOf("/* @craft-models:end */");
assert.ok(a > 0 && b > a, "craft-models block present in sky-webgl.js");
const CM = new Function(src.slice(a, b) + "\nreturn SkyCraftModels;")();
const kit = CM.createKit(THREE, { document: null });   // no canvas under node: materials fall back to flat colours

function geometryOk(m, label) {
  m.group.children.forEach((mesh) => {
    const g = mesh.geometry, P = g.attributes.position;
    assert.ok(g.index && g.attributes.normal && g.attributes.uv, label + ": indexed with normals + uv");
    for (let i = 0; i < P.array.length; i++) assert.ok(Number.isFinite(P.array[i]), label + ": finite positions");
    let max = 0;
    for (let i = 0; i < g.index.count; i++) max = Math.max(max, g.index.getX(i));
    assert.ok(max < P.count, label + ": index in range");
    assert.ok(mesh.material && mesh.material.isMeshStandardMaterial, label + ": lit kit material");
  });
}

test("every catalogue craft has its own design, chosen by ID", () => {
  const arches = new Set();
  SC.CRAFT.forEach((c) => {
    const k = CM.archetypeFor(c.id);
    assert.notEqual(k, "satellite", c.id + " has a dedicated model");
    arches.add(k);
  });
  assert.equal(arches.size, SC.CRAFT.length - 1, "only Voyager 1 and 2 share a design");
  assert.equal(CM.archetypeFor("SomethingNew"), "satellite", "unknown craft fall back to a generic satellite");
});

test("each model is merged per material, finite, centred and fitted to the hero frame", () => {
  [...SC.CRAFT.map((c) => c.id), "SomethingNew"].forEach((id) => {
    const m = CM.build(THREE, id, kit);
    geometryOk(m, id);
    assert.ok(m.draws >= 3 && m.draws <= 14, id + ": " + m.draws + " draw calls");
    assert.ok(m.verts > 300, id + ": has detail");
    assert.ok(m.fitScale * m.coreR <= CM.TARGET_R + 1e-6, id + ": body inside the target sphere");
    assert.ok(m.fitScale * m.fullR <= CM.MAX_R + 1e-6, id + ": booms stay on screen while it turns");
    assert.ok(m.fitScale * m.coreR >= 0.6 * CM.TARGET_R, id + ": not tiny");
    assert.ok(m.group.position.clone().add(m.center).length() < 1e-9, id + ": turns about its own middle");
    assert.ok(Array.isArray(CM.POSE[m.arch]) && Number.isFinite(m.tilt) && Number.isFinite(m.phase), id + ": has a 3/4 pose");
    let freed = 0;
    m.group.children.forEach((mesh) => mesh.geometry.addEventListener("dispose", () => freed++));
    const parent = new THREE.Group(); parent.add(m.group);
    m.dispose(); m.dispose();
    assert.equal(freed, m.draws, id + ": every merged buffer freed once");
    assert.equal(m.group.parent, null, id + ": detached");
  });
});

test("ISS: long truss, 8 wings of paired gridded blankets, radiators, modules, Canadarm2 and visitors", () => {
  const m = CM.build(THREE, "ISS", kit), p = m.parts;
  assert.equal(p.solarWing, 8);
  assert.equal(p.solarBlanket, 16);
  assert.ok(p.radiator >= 10, "4 PVR + 6 HRS radiators");
  assert.ok(p.trussBay >= 24, "lattice truss bays");
  assert.ok(p.module >= 12, "pressurised modules");
  assert.equal(p.dockedCraft, 5, "Dragon, Cygnus, Soyuz and two Progress");
  assert.equal(p.canadarm, 1);
  assert.ok(p.antenna >= 3);
  const [x, y, z] = m.boxSize;
  assert.ok(x > 108 && x < 116, "truss + wing tips ≈ 110 m, got " + x);
  assert.ok(x > z && x > y, "truss is the long axis");
  // the old hero was a 0.29-unit box with panels reaching 0.89 units; the truss now spans well over 3 units
  assert.ok((x / 2) * m.fitScale > 1.5, "half-truss " + ((x / 2) * m.fitScale).toFixed(2) + " hero units");
  const others = SC.CRAFT.filter((c) => c.id !== "ISS").map((c) => CM.build(THREE, c.id, kit));
  others.forEach((o) => { assert.ok(o.verts < m.verts, o.id + " is simpler than the ISS"); o.dispose(); });
  const low = CM.build(THREE, "ISS", kit, { low: true });
  assert.ok(low.verts < m.verts && low.parts.solarBlanket === 16, "low tier: fewer vertices, same parts");
  assert.ok(m.verts < 60000, "ISS stays light for phones: " + m.verts + " vertices");
  m.dispose(); low.dispose();
});

test("the other craft carry their signature parts", () => {
  const parts = (id) => { const m = CM.build(THREE, id, kit), p = m.parts; m.dispose(); return p; };
  const css = parts("CSS");
  assert.equal(css.solarBlanket, 8); assert.equal(css.dockedCraft, 3); assert.equal(css.roboticArm, 1);
  const hst = parts("HST");
  assert.equal(hst.solarPanel, 4); assert.equal(hst.antenna, 2);
  const jw = parts("JWST");
  assert.equal(jw.mirrorSegment, 18); assert.equal(jw.sunshieldLayer, 5);
  const v1 = parts("Voyager1");
  assert.equal(v1.rtg, 3); assert.equal(v1.goldenRecord, 1); assert.ok(v1.antenna >= 1);
  assert.equal(parts("XMM").mirrorModule, 3);
  assert.equal(parts("TESS").camera, 4);
  assert.equal(parts("Fermi").latTower, 16);
  assert.equal(parts("Gaia").sunshieldPanel, 12);
  assert.equal(parts("Parker").heatShield, 1);
  assert.equal(parts("NewHorizons").rtg, 1);
  assert.equal(parts("Euclid").sunshield, 1);
  assert.equal(parts("Chandra").solarPanel, 6);
});

test("cockpit wiring builds by target ID and frees the previous model", () => {
  assert.ok(!src.includes("buildCraftHero"), "the generic gold box is gone");
  assert.ok(src.includes("craftHeroFrame(THREE, ck, targetObj, timeSec, spinRad, p)"));
  assert.ok(/ck\.craftModel\.dispose\(\)/.test(src), "switching craft frees the old buffers");
  assert.ok(!/https?:\/\//.test(src.slice(a, b)), "no network fetches in the model code");
  kit.dispose();
});

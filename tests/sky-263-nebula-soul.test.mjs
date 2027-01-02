// SKY-263: Unit tests for 3-layer photo-faithful soul nebulae, NST1 star binaries,
// honest provenance, removal of SVL1 .vol files, and integration across nebula.html/dso-render.js/universe.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SA = require("../assets/nebula/soul.js");

const NEBS = ["M16", "M42", "M1", "NGC7293", "NGC3372", "M20"];
const SOUL_DIR = new URL("../assets/nebula/soul/", import.meta.url);

test("SKY-263: all 6 nebulae have starless gas, research depth, and valid NST1 star files under tight budgets", () => {
  for (const id of NEBS) {
    assert.equal(SA.hasSoul(id), true, `hasSoul(${id})`);
    const gas = new URL(`${id}-gas.webp`, SOUL_DIR);
    const dep = new URL(`${id}-depth.webp`, SOUL_DIR);
    const st = new URL(`${id}-stars.bin`, SOUL_DIR);
    assert.ok(existsSync(gas), `${id}-gas.webp exists`);
    assert.ok(existsSync(dep), `${id}-depth.webp exists`);
    assert.ok(existsSync(st), `${id}-stars.bin exists`);

    const gasBuf = readFileSync(gas);
    const depBuf = readFileSync(dep);
    const stBuf = readFileSync(st);
    assert.ok(gasBuf.length > 20000 && gasBuf.length < 1_500_000, `${id}-gas.webp size ${gasBuf.length}`);
    assert.ok(depBuf.length > 10000 && depBuf.length < 1_000_000, `${id}-depth.webp size ${depBuf.length}`);

    const parsed = SA.parseStarsBin(stBuf.buffer.slice(stBuf.byteOffset, stBuf.byteOffset + stBuf.byteLength));
    assert.ok(parsed && parsed.count >= 500, `${id} star count ${parsed && parsed.count}`);
    // Verify genuine multi-depth Z spread so flying through produces real side parallax
    let zMin = Infinity, zMax = -Infinity;
    for (let i = 0; i < parsed.count; i++) {
      const z = parsed.data[i * 8 + 2];
      if (z < zMin) zMin = z;
      if (z > zMax) zMax = z;
    }
    assert.ok(zMax - zMin > 1.2, `${id} star z-spread ${zMax - zMin}`);
  }
});

test("SKY-263: honest provenance label matches required VI/EN copy and SVL1 .vol files are gone", () => {
  assert.match(SA.NOTE.vi, /Màu và vân khí từ ảnh thật, chiều sâu minh hoạ/);
  assert.match(SA.NOTE.en, /illustrative depth/i);
  for (const id of NEBS) {
    assert.equal(existsSync(new URL(`../assets/nebula/${id}.vol`, import.meta.url)), false);
    assert.equal(existsSync(new URL(`../assets/nebula/${id}-lo.vol`, import.meta.url)), false);
  }
  assert.equal(existsSync(new URL("../assets/nebula/volumetric.mjs", import.meta.url)), false);
});

test("SKY-263: nebula.html, dso-render.js, starflight/universe.mjs, index.html, and sw.js wire soul.js", () => {
  const nebHtml = readFileSync(new URL("../nebula.html", import.meta.url), "utf8");
  const nebJs = readFileSync(new URL("../assets/nebula/nebula.js", import.meta.url), "utf8");
  const dsoJs = readFileSync(new URL("../assets/dso-render.js", import.meta.url), "utf8");
  const uniJs = readFileSync(new URL("../assets/starflight/universe.mjs", import.meta.url), "utf8");
  const idx = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(nebHtml.includes("./assets/nebula/soul.js"));
  assert.ok(nebJs.includes("SkyNebulaSoul"));
  assert.ok(dsoJs.includes("SkyNebulaSoul"));
  assert.ok(uniJs.includes("assets/nebula/soul.js"));
  assert.ok(idx.includes("./assets/nebula/soul.js"));
  assert.ok(sw.includes("./assets/nebula/soul.js"));
  // Zero leftover references to rejected SVL1 engine
  assert.ok(!idx.includes("volumetric.mjs"));
  assert.ok(!nebHtml.includes("volumetric.mjs"));
  assert.ok(!dsoJs.includes("SkyNebulaVol"));
  assert.ok(!uniJs.includes("SkyNebulaVol"));
});

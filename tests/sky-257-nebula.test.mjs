// SKY-257: True 3D volumetric nebula SVL1 format, budgets, star depth, and provenance checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const ROOT = new URL("../", import.meta.url);
const NEB_DIR = new URL("../assets/nebula/", import.meta.url);
const IDS = ["M16", "M42", "M1", "NGC7293", "NGC3372", "M20"];
const DESKTOP_MAX = 20_000_000;
const MOBILE_MAX = 5_000_000;

function loadApi() {
  const code = readFileSync(new URL("../assets/nebula/volumetric.mjs", import.meta.url), "utf8");
  const ctx = { TextDecoder, DataView, Uint8Array, Float32Array, Set, Math, JSON, String, Array, Error, console };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.runInNewContext(code, ctx);
  return ctx.SkyNebulaVol;
}

test("SVL1 parser exposes all 6 nebulae and rejects bad magic", () => {
  const api = loadApi();
  assert.ok(api, "SkyNebulaVol global exported");
  for (const id of IDS) assert.equal(api.hasVolume(id), true, id);
  assert.equal(api.hasVolume("M31"), false);
  assert.throws(() => api.parseSVL1(new Uint8Array(64).buffer), /bad magic/i);
});

test("no .gz volumetric files exist under assets/nebula", () => {
  const files = readdirSync(NEB_DIR);
  const gz = files.filter((f) => f.endsWith(".gz"));
  assert.deepEqual(gz, []);
});

test("all 6 desktop/mobile .vol files satisfy SVL1, size budgets, 3D star depth, and sparsity", () => {
  const api = loadApi();
  const man = JSON.parse(readFileSync(new URL("volumes.json", NEB_DIR), "utf8"));
  for (const id of IDS) {
    const pHi = new URL(`${id}.vol`, NEB_DIR);
    const pLo = new URL(`${id}-lo.vol`, NEB_DIR);
    assert.ok(existsSync(pHi), `${id}.vol exists`);
    assert.ok(existsSync(pLo), `${id}-lo.vol exists`);

    const hiBytes = statSync(pHi).size;
    const loBytes = statSync(pLo).size;
    assert.ok(hiBytes < DESKTOP_MAX, `${id}.vol ${hiBytes} < ${DESKTOP_MAX}`);
    assert.ok(loBytes < MOBILE_MAX, `${id}-lo.vol ${loBytes} < ${MOBILE_MAX}`);
    assert.equal(man.volumes[id].hiBytes, hiBytes, `${id} manifest hiBytes`);
    assert.equal(man.volumes[id].loBytes, loBytes, `${id} manifest loBytes`);

    const svl = api.parseSVL1(readFileSync(pHi).buffer);
    assert.equal(svl.version, 1);
    assert.equal(svl.meta.id, id);
    assert.ok(svl.nStars >= 100, `${id} embedded stars >= 100`);
    const zs = svl.meta.stars.map((s) => s.p[2]);
    const zMin = Math.min(...zs), zMax = Math.max(...zs);
    assert.ok(zMax - zMin > 0.8, `${id} stars span 3D depth (${zMin}..${zMax})`);

    // Ensure emission + dust exist AND empty black space dominates outer cube (no filled fog box)
    let emitNz = 0, dustNz = 0, empty = 0;
    const total = svl.nx * svl.ny * svl.nz;
    for (let i = 0; i < total * 4; i += 4) {
      const r = svl.voxels[i], g = svl.voxels[i + 1], b = svl.voxels[i + 2], a = svl.voxels[i + 3];
      if (r + g + b > 20) emitNz++;
      if (a > 20) dustNz++;
      if (r + g + b + a === 0) empty++;
    }
    assert.ok(emitNz > total * 0.01, `${id} has non-trivial emission (${emitNz}/${total})`);
    assert.ok(dustNz > total * 0.005, `${id} has non-trivial dust (${dustNz}/${total})`);
    assert.ok(empty > total * 0.40, `${id} keeps >=40% empty cosmos (${((empty / total) * 100).toFixed(1)}%)`);
  }
});

test("M16 encodes McLeod 2015 depth separation and CREDITS cites literature", () => {
  const api = loadApi();
  const svl = api.parseSVL1(readFileSync(new URL("M16.vol", NEB_DIR)).buffer);
  assert.match(svl.meta.ref, /McLeod/i);
  const credits = readFileSync(new URL("CREDITS.md", NEB_DIR), "utf8");
  for (const needle of ["McLeod", "Wen", "O'Dell", "Martin", "modeled"]) {
    assert.ok(credits.toLowerCase().includes(needle.toLowerCase()), `CREDITS mentions ${needle}`);
  }
});

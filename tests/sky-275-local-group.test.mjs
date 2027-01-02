import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

function loadLG() {
  const ctx = { window: null, globalThis: null, console };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(read("assets/local-group.js"), ctx);
  return ctx.SkyLocalGroup;
}

test("SKY-275 Part A: default Local Group shows only the 5 hero galaxy names (+ pin/sel)", () => {
  const LG = loadLG();
  const home = 133.4;
  for (const id of ["MilkyWay", "M31", "M33", "LMC", "SMC"]) {
    assert.equal(LG.shouldShowLabel(id, home, home, false, false), true, `${id} must show at default zoom`);
  }
  for (const dwarf of ["LV_andromeda_23", "LV_perseus_1", "LV_ngc_0185", "LeoI", "M32"]) {
    assert.equal(LG.shouldShowLabel(dwarf, home, home, false, false), false, `${dwarf} must hide at default zoom`);
    assert.equal(LG.shouldShowLabel(dwarf, home, home, true, false), true, `${dwarf} must show when selected`);
    assert.equal(LG.shouldShowLabel(dwarf, home * 0.45, home, false, false), true, `${dwarf} must reveal when zoomed in`);
  }
  assert.equal(LG.shouldShowLabel("you", home, home, false, true), true);
});

test("SKY-275 Part A: enlargement shrinks smoothly to 1.0 true scale when zooming in", () => {
  const LG = loadLG();
  const home = 133.4, proj = 820, trueWorld = 2.13; // real M31 world width at local level scale (152 kly)
  const fFar = LG.enlargeFactor(trueWorld, 128, home, home, proj);
  const fMid = LG.enlargeFactor(trueWorld, 128, home * 0.42, home, proj);
  const fNear = LG.enlargeFactor(trueWorld, 128, home * 0.14, home, proj);
  assert.ok(fFar > 1.05, `expected enlargement at default view, got ${fFar}`);
  assert.ok(fMid > 1 && fMid < fFar, `expected smooth shrink at mid zoom: ${fNear} < ${fMid} < ${fFar}`);
  assert.equal(fNear, 1, "must reach exact 1.0 true scale when zoomed close");
});

test("SKY-275 Part A: real NASA/ESA galaxy sprites exist, retry logic and honest note wired", () => {
  for (const f of ["m31-real.webp", "m33-real.webp", "lmc-real.webp", "smc-real.webp"]) {
    const p = path.join(root, "assets/galaxies", f);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 20000, `missing or tiny sprite ${f}`);
  }
  const html = read("index.html");
  assert.match(html, /Kích thước thiên hà được phóng to để dễ nhìn\./);
  assert.match(html, /Galaxy sizes are enlarged for visibility\./);
  assert.match(html, /_galPromise = null;/, "ensureGalaxyCatalog must clear failed promise for retry");
  assert.match(html, /_galRetries < 3/, "ensureGalaxyCatalog must auto-retry on network failure");
});

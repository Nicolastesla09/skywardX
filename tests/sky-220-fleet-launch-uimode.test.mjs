import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const require = createRequire(import.meta.url);

const Cat = require("../assets/lab/fleet-catalog.js");
const Pip = require("../assets/lab/orbit-pip.js");
const UX = require("../app/ui/ux-controls.js");

test("SKY-220: fleet catalog defines 8 distinct ships/rockets and 5 aerospace materials with valid specs", () => {
  const shipIds = Cat.SHIPS.map((s) => s.id);
  for (const id of ["elytra", "nautilus", "mobula", "pelagos", "falcon9", "saturnv", "starship", "ariane5"]) {
    assert.ok(shipIds.includes(id), `missing ship: ${id}`);
  }
  assert.equal(new Set(shipIds).size, 8);

  const matIds = Cat.MATERIALS.map((m) => m.id);
  for (const id of ["titanium", "steel", "carbon", "ceramic", "akasha"]) {
    assert.ok(matIds.includes(id), `missing material: ${id}`);
  }
  assert.equal(new Set(matIds).size, 5);

  for (const s of Cat.SHIPS) {
    assert.ok(Number.isFinite(s.dryTons) && s.dryTons > 0);
    assert.ok(Number.isFinite(s.wetTons) && s.wetTons > s.dryTons);
    assert.ok(Number.isFinite(s.thrustMN) && s.thrustMN > 0);
    assert.ok(Number.isFinite(s.ispS) && s.ispS > 0);
    assert.ok(Number.isFinite(s.stages) && s.stages >= 1);
  }
});

test("SKY-220: computeVehicleSpecs obeys Tsiolkovsky mass ratio and Earth TWR > 1 for rockets", () => {
  for (const id of ["falcon9", "saturnv", "starship", "ariane5"]) {
    const steel = Cat.computeVehicleSpecs(id, "steel", 9.81);
    const carbon = Cat.computeVehicleSpecs(id, "carbon", 9.81);
    assert.ok(Number.isFinite(steel.deltaVKms) && steel.deltaVKms > 0);
    assert.ok(Number.isFinite(carbon.deltaVKms) && carbon.deltaVKms > steel.deltaVKms, `${id}: carbon should yield higher deltaV than heavier steel`);
    assert.ok(steel.twr > 1, `${id}: Earth TWR should exceed 1 even with 304L steel (${steel.twr})`);
    assert.ok(carbon.twr > steel.twr, `${id}: lighter carbon should raise TWR`);
  }
  assert.equal(Cat.getShip("nonexistent").id, "elytra");
  assert.equal(Cat.getMaterial("nonexistent").id, "titanium");
});

test("SKY-220: orbit PiP sector classifier distinguishes atmosphere, LEO, MEO, GEO, HEO, and escape", () => {
  assert.match(Pip.classifySector(5, "orbit", "vi"), /đối lưu/i);
  assert.match(Pip.classifySector(30, "orbit", "vi"), /bình lưu/i);
  assert.match(Pip.classifySector(80, "orbit", "vi"), /Kármán/i);
  assert.match(Pip.classifySector(400, "orbit", "vi"), /^LEO/);
  assert.match(Pip.classifySector(12000, "orbit", "en"), /^MEO/);
  assert.match(Pip.classifySector(35786, "orbit", "en"), /^GEO/);
  assert.match(Pip.classifySector(50000, "orbit", "en"), /^HEO/);
  assert.match(Pip.classifySector(500, "escape", "en"), /Escape/i);
  assert.match(Pip.classifySector(200, "hit", "vi"), /Cận quỹ đạo/i);
});

test("SKY-220: Lab, Asteria, and Starflight wire hangar, materials, PiP tracker, live speed, and no inline disclaimers", () => {
  const labHtml = read("lab.html");
  assert.match(labHtml, /id="flight-hud"/);
  assert.match(labHtml, /id="orbit-pip"/);
  assert.match(labHtml, /id="lab-ui-basic"/);
  assert.match(labHtml, /id="lab-ui-pro"/);
  assert.match(labHtml, /assets\/lab\/fleet-catalog\.js/);
  assert.match(labHtml, /assets\/lab\/orbit-pip\.js/);
  assert.match(labHtml, /app\/ui\/ux-controls\.js/);

  const ground = read("assets/lab/ground.js");
  assert.match(ground, /rebuildOrbitShip/);
  assert.match(ground, /setVehicle/);
  assert.match(ground, /camFocus/);
  assert.match(ground, /S\.updateHud/);
  assert.doesNotMatch(ground, /minh ho[aạ]|mô phỏng|Nguồn:/i);

  const asteria = read("assets/starflight/asteria.mjs");
  assert.match(asteria, /async function setVehicle\(/);
  assert.match(asteria, /plumeCore/);
  assert.match(asteria, /cryoGroup/);
  assert.match(asteria, /trenchMat/);

  const sfHtml = read("starflight.html");
  assert.match(sfHtml, /id="fleet-pick"/);
  assert.match(sfHtml, /id="mat-pick"/);
  assert.match(sfHtml, /assets\/lab\/fleet-catalog\.js/);

  const ext = read("assets/starflight/exterior.mjs");
  assert.match(ext, /setMaterial/);
  assert.match(ext, /matNacre/);
});

test("SKY-221: Basic/Pro mode toggle syncs header, settings, and lab pills with decluttered sky CSS", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  try {
    assert.equal(UX.normalizeUiMode("pro"), "advanced");
    assert.equal(UX.normalizeUiMode("advanced"), "advanced");
    assert.equal(UX.normalizeUiMode("basic"), "basic");

    const els = {};
    for (const id of ["set-ui-basic", "set-ui-advanced", "ui-mode-basic", "ui-mode-pro", "lab-ui-basic", "lab-ui-pro"]) {
      els[id] = {
        attrs: {},
        cls: new Set(),
        setAttribute(k, v) { this.attrs[k] = v; },
        classList: { toggle(c, on) { if (on) els[id].cls.add(c); else els[id].cls.delete(c); } },
      };
    }
    const rootCls = new Set();
    const doc = {
      documentElement: { classList: { toggle(c, on) { if (on) rootCls.add(c); else rootCls.delete(c); } } },
      getElementById: (id) => els[id] || null,
    };
    UX.setUiMode("basic");
    UX.applyUiMode(doc, "basic");
    assert.ok(rootCls.has("ui-basic"));
    assert.equal(els["ui-mode-basic"].attrs["aria-pressed"], "true");
    assert.equal(els["ui-mode-pro"].attrs["aria-pressed"], "false");
    assert.equal(els["lab-ui-basic"].attrs["aria-pressed"], "true");

    const toggled = UX.toggleUiMode(doc);
    assert.equal(toggled, "advanced");
    assert.ok(rootCls.has("ui-advanced"));
    assert.equal(els["ui-mode-pro"].attrs["aria-pressed"], "true");
    assert.equal(els["lab-ui-pro"].attrs["aria-pressed"], "true");
    assert.equal(els["set-ui-advanced"].attrs["aria-pressed"], "true");
  } finally {
    delete globalThis.localStorage;
  }

  const indexHtml = read("index.html");
  assert.match(indexHtml, /id="ui-mode-basic"/);
  assert.match(indexHtml, /id="ui-mode-pro"/);

  const css = read("assets/ui-upgrade.css");
  for (const sel of ["#voice-mic-search", "#btn-help-chat", "#hud-telemetry-pill", "#sky-quick-chips", "#sky-compass-bar", "#sky-zoom-rocker", "#btn-toggle-xray"]) {
    assert.ok(css.includes(`html.ui-basic ${sel}`), `Basic mode CSS should hide ${sel}`);
  }

  const sw = read("sw.js");
  assert.match(sw, /skywardx-v3\.6-sky(?:22\d|2[3-9]\d|[3-9]\d\d)-/);
  assert.match(sw, /assets\/lab\/fleet-catalog\.js/);
  assert.match(sw, /assets\/lab\/orbit-pip\.js/);
});

test("SKY-248: the limb is 21 degrees below horizontal at 456 km over Earth", () => {
  const view = Pip.flightView(1, 5, 6371000, 1 + 456 / 6371, 48, 16 / 9);
  assert.ok(Math.abs(view.dip * 180 / Math.PI - 21.06) < .02);
  assert.ok(Math.abs(view.distanceM - 124.8) < 1e-8);
  assert.equal(view.centre, 1);
});

test("SKY-248: the camera centres the ship first and approaches in physical units on four worlds", () => {
  for (const radius of [6371000, 1737400, 3389500, 69911000]) {
    for (const ship of Cat.SHIPS) {
      const pose = t => Pip.flightView(t, 6, radius, 1 + 400000 / radius, ship.lengthM, .5);
      assert.equal(pose(0).distance, 6);
      assert.equal(pose(0).centre, 0);
      assert.equal(pose(1 / 3).centre, 1);
      assert.equal(pose(1 / 3).distance, 6);
      let last = Infinity;
      for (let i = 0; i <= 100; ++i) {
        const { distanceM, dip } = pose(i / 100);
        assert.ok(distanceM <= last && distanceM > 0);
        assert.ok(Math.abs(Math.cos(dip) - radius / (radius + 400000)) < 1e-12);
        last = distanceM;
      }
      assert.ok(Math.abs(last / ship.lengthM - 5.2) < 1e-8);
    }
  }
});

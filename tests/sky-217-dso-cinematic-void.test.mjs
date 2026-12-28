import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../assets/dso-render.js");
const P = require("../assets/dso/manifest.js");
const { deepSpaceBackdrop } = R.math;
const skyWebglSrc = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
const dsoAppSrc = readFileSync(new URL("../app/ui/dso-app.js", import.meta.url), "utf8");

test("SKY-217: deepSpaceBackdrop unifies void backdrop across Solar, galactic DSO, extragalactic DSO, BH, and spectral modes", () => {
  const solar = deepSpaceBackdrop({ distLy: 0.000151, isDso: false, isBlackHole: false, arrival: 1, specOn: false });
  assert.ok(solar.mwExp > 0.4, "Solar system keeps tasteful Milky Way backdrop");
  assert.equal(solar.showSkyBox, true);
  assert.ok(solar.starExp > 1.0);

  const m16 = deepSpaceBackdrop({ distLy: 6500, isDso: true, isBlackHole: false, arrival: 1, specOn: false });
  assert.equal(m16.mwExp, 0, "M16 arrived removes Milky Way wallpaper");
  assert.equal(m16.showSkyBox, false);
  assert.deepEqual(m16.floor, [0, 0, 0]);
  assert.ok(m16.starExp > 0 && m16.starExp < 0.5, "Galactic nebula keeps subtle sparse stars");

  const m42 = deepSpaceBackdrop({ distLy: 1344, isDso: true, isBlackHole: false, arrival: 1, specOn: false });
  assert.equal(m42.mwExp, 0, "M42 arrived removes Milky Way wallpaper");
  assert.equal(m42.showSkyBox, false);
  assert.deepEqual(m42.floor, [0, 0, 0]);

  const m31 = deepSpaceBackdrop({ distLy: 2.54e6, isDso: true, isBlackHole: false, arrival: 1, specOn: false });
  assert.equal(m31.mwExp, 0);
  assert.equal(m31.starExp, 0, "Extragalactic M31 has zero Milky Way/Earth stars");
  assert.equal(m31.showSkyBox, false);

  const m87 = deepSpaceBackdrop({ distLy: 5.35e7, isDso: true, isBlackHole: false, arrival: 1, specOn: false });
  assert.equal(m87.mwExp, 0);
  assert.equal(m87.starExp, 0);
  assert.equal(m87.showSkyBox, false);

  const sgrA = deepSpaceBackdrop({ distLy: 26670, isDso: false, isBlackHole: true, arrival: 1, specOn: false });
  assert.ok(sgrA.mwExp > 0.1, "Galactic Sgr A* keeps subtle Milky Way lensing input");
  assert.equal(sgrA.showSkyBox, false);

  const m87bh = deepSpaceBackdrop({ distLy: 5.35e7, isDso: false, isBlackHole: true, arrival: 1, specOn: false });
  assert.equal(m87bh.mwExp, 0, "Extragalactic M87* drops Milky Way lensing wallpaper");
  assert.equal(m87bh.showSkyBox, false);

  const spec = deepSpaceBackdrop({ distLy: 2.54e6, isDso: true, isBlackHole: false, arrival: 1, specOn: true });
  assert.equal(spec.showSkyBox, true, "Spectral mode restores skyBox for non-BH objects");
  assert.ok(spec.mwExp >= 0.45);
});

test("SKY-217: multi-layer relief stack stays crisp at close cockpit/orbit zoom and upgrades -l.webp even on lowTier", () => {
  const THREE = require("../assets/vendor/three.min.js");
  const requested = [];
  const waiting = [];
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      width: 48, height: 48,
      getContext: () => ({
        drawImage: () => {},
        getImageData: (_, __, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(180) }),
      }),
    }),
  };
  globalThis.Image = class {
    constructor() { this.width = 512; this.height = 512; this.complete = false; }
    set src(v) {
      if (!v) return;
      requested.push(v);
      waiting.push(() => { this.complete = true; this.onload(); });
    }
  };
  try {
  const group = new THREE.Group();
  const view = R.create(THREE, group, { photos: P, lowTier: true, reducedMotion: true, trueDistance: true, radius: 1 });
  view.show({ id: "M16", sub: "cn", majAx: 120, minAx: 25 });
  // Load -m.webp, then -l.webp
  waiting.splice(0).forEach((f) => f());
  assert.ok(requested.some((u) => u.endsWith("M16-l.webp")), "lowTier still upgrades to M16-l.webp");
  waiting.splice(0).forEach((f) => f());

  const root = group.children[0];
  const meshes = root.children.filter((c) => c.isMesh);
  assert.equal(meshes.length, 3, "relief DSO builds rear scatter, hero, and foreground veil layers");
  const hero = meshes.find((m) => m.userData.layer === 0);
  assert.ok(hero, "hero mesh present");
  for (const u of ["uTexel", "uZoomClarity", "uLightDir", "uNightVision", "uLayer", "uCamLocal"]) {
    assert.ok(u in hero.material.uniforms, `missing uniform ${u}`);
  }

  // Close zoom head-on & tilted 20° (cockpit/orbit arrival distances)
  for (const [x, y, z] of [[0, 0, 0.67], [0, 0, 0.91], [0, 0, 0.94], [0.32, 0.08, 0.85]]) {
    view.update(2.0, new THREE.Vector3(x, y, z), null, 0);
    assert.equal(hero.visible, true, `hero visible at ${x},${y},${z}`);
    assert.ok(hero.material.uniforms.uOpacity.value >= 0.85, `hero opacity sharp at ${x},${y},${z}: ${hero.material.uniforms.uOpacity.value}`);
  }

  // Night vision forwarded cleanly
  view.update(2.0, new THREE.Vector3(0, 0, 0.94), null, 1);
  assert.equal(hero.material.uniforms.uNightVision.value, 1);

  // Steep 75° angle fades photo mesh cleanly so 3D volume takes over
  view.update(2.0, new THREE.Vector3(0.96, 0, 0.25), null, 0);
  assert.ok(hero.material.uniforms.uOpacity.value < 0.05, `hero faded at steep angle: ${hero.material.uniforms.uOpacity.value}`);
  view.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test("SKY-217: sky-webgl.js and dso-app.js wire deepSpaceBackdrop, warp fade, and nightVis", () => {
  assert.match(skyWebglSrc, /engine\.deepSpaceBackdrop = computeDeepSpaceBackdrop/);
  assert.match(skyWebglSrc, /const warpOp = p\.ckFlying \? 0\.62 \* \(0\.15 \+ 0\.85 \* bd\.starByDist\) : 0;/);
  assert.match(skyWebglSrc, /engine\.renderer\.setClearColor\(bd\.showSkyBox \? 0x04070e : 0x000000/);
  assert.match(skyWebglSrc, /nightVis: nightVis \? 1 : 0/);
  assert.match(dsoAppSrc, /s\.view\.update\(o\.ts, dir, o\.camera\.projectionMatrix && o\.camera\.projectionMatrix\.elements, o\.nightVis \? 1 : 0\)/);
});

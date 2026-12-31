// SKY-251: the wormhole's light map in the lab against direct integration of the paper's ray equations (arXiv 1502.03809, A.7).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const P = require("../assets/lab/physics.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

/* Runge-Kutta on dl/dt = p, dpsi/dt = B/r^2, dp/dt = B^2 r'/r^3, out to where space is flat */
function direct(l, alpha, a, M) {
  let p = Math.cos(alpha), psi = 0;
  const B = P.worm(l, 1, a, M).r * Math.sin(alpha);
  const f = (l, p) => { const w = P.worm(l, 1, a, M); return [p, B / (w.r * w.r), (B * B * w.dr) / w.r ** 3]; };
  while (!(Math.abs(l) > 3000 && l * p > 0)) {
    const h = 0.004 * Math.max(Math.min(P.worm(l, 1, a, M).r, 1 + Math.abs(Math.abs(l) - a)), Math.min(M, 1) * 0.2) * Math.max(1, Math.abs(l) / 20);
    const k1 = f(l, p), k2 = f(l + (h / 2) * k1[0], p + (h / 2) * k1[2]), k3 = f(l + (h / 2) * k2[0], p + (h / 2) * k2[2]), k4 = f(l + h * k3[0], p + h * k3[2]);
    l += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    psi += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    p += (h / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
  }
  return { psi: psi + Math.atan2(B / P.worm(l, 1, a, M).r, Math.abs(p)), branch: l > 0 ? 0 : 1 };
}
const SHAPES = [[0.5, 0.315], [0.05, 0.035], [5, 0.315], [0.5, 0.84]];

test("SKY-251: the light map agrees with direct integration, inside, outside and on both sides", () => {
  let worst = 0;
  for (const [a, M] of SHAPES) for (const l of [a + 6, a + 0.3, a * 0.5, 0, -a - 2]) {
    const map = P.wormMap(l, a, M, 512);
    for (let k = 1; k < 24; k++) {
      const alpha = (Math.PI * k) / 24;
      if (Math.abs(alpha - map.rim) < 0.004) continue;
      const want = direct(l, alpha, a, M), got = P.wormLook(map, alpha);
      assert.equal(got.branch, want.branch, `sky a=${a} M=${M} l=${l} alpha=${alpha}`);
      const off = Math.abs(got.psi - want.psi);
      // far round the throat the angle is large and a fixed part of it is allowed
      assert.ok(off < 0.001 + 1e-4 * want.psi, `a=${a} M=${M} l=${l} alpha=${alpha}: ${got.psi} against ${want.psi}`);
      if (want.psi < 10) worst = Math.max(worst, off);
    }
  }
  assert.ok(worst < 0.001, "largest error " + worst);
});

test("SKY-251: the two sides mirror each other and the sweep only falls away from the rim", () => {
  for (const [a, M] of SHAPES) for (const l of [a + 4, a, a * 0.4]) {
    const here = P.wormMap(l, a, M, 256), there = P.wormMap(-l, a, M, 256);
    assert.ok(Math.abs(here.rim + there.rim - Math.PI) < 1e-12, "rims");
    for (let i = 0; i < 256; i++) for (const b of [0, 1]) {
      assert.ok(Math.abs(here.table[b * 256 + i] - there.table[(1 - b) * 256 + i]) < 1e-3 * (1 + here.table[b * 256 + i]), `mirror ${a} ${M} ${l} ${i}`);
      if (i) assert.ok(here.table[b * 256 + i] <= here.table[b * 256 + i - 1] + 1e-6, `falls ${a} ${M} ${l} ${i}`);
    }
    // straight ahead and straight behind nothing is bent
    assert.ok(here.table[255] < 1e-3 && here.table[511] < 1e-3);
  }
});

test("SKY-251: the flight is continuous: the sky direction of a fixed pixel moves smoothly through the throat", () => {
  for (const [a, M] of [[0.5, 0.315], [5, 0.315]]) for (const alpha of [0.3, 1.1, 2.4, 2.9, 3.14]) {
    const at = (l) => P.wormLook(P.wormMap(l, a, M, 384), alpha);
    let was = at(a + 8);
    for (let l = a + 8, h = 0.04; l > -a - 8; l -= h) {
      const mid = at(l - h / 2), now = at(l - h);
      // the two skies change over only where the picture is wound up past telling
      if (now.branch !== was.branch) assert.ok(Math.min(now.psi, was.psi) > 4, `skies change at l=${l.toFixed(2)} alpha=${alpha} ${was.psi} ${now.psi}`);
      // away from the winding, the sweep has no jump and no kink: the middle of a step lies on the line between its ends
      else if (now.psi < 3.5 && was.psi < 3.5) assert.ok(Math.abs(was.psi - 2 * mid.psi + now.psi) < 0.03 + 0.1 * Math.abs(now.psi - was.psi), `jump at l=${l.toFixed(2)} alpha=${alpha}: ${was.psi}, ${mid.psi}, ${now.psi}`);
      was = now;
    }
  }
});

test("SKY-251: the inverse map puts a star's image where the map says", () => {
  for (const [a, M] of SHAPES) {
    const map = P.wormMap(a + 6, a, M, 512), back = P.wormBack(map, 512, 20);
    for (const b of [0, 1]) for (let k = 4; k < 300; k += 7) {
      const got = P.wormLook(map, back[b * 512 + k]), psi = (k / 511) * 20;
      if (Math.abs(back[b * 512 + k] - map.rim) < 1e-4) continue;
      assert.equal(got.branch, b);
      assert.ok(Math.abs(got.psi - psi) < 0.02 + 0.002 * psi, `a=${a} M=${M} sky ${b}: ${got.psi} for ${psi}`);
    }
  }
});

test("SKY-251: the embedding diagram comes from the same metric and can be built: dr/dl never passes 1", () => {
  for (const [a, M] of SHAPES) {
    for (let l = -12; l <= 12; l += 0.05) assert.ok(Math.abs(P.worm(l, 1, a, M).dr) <= 1, "slope");
    assert.equal(P.wormHeight(0, a, M), 0);
    for (let l = 0.1; l < 10; l += 0.37) {
      const h = P.wormHeight(l, a, M);
      assert.ok(Math.abs(P.wormHeight(-l, a, M) + h) < 1e-9, "odd");
      // the surface is as long as the metric says: dz^2 + dr^2 = dl^2
      const e = 1e-4, dz = P.wormHeight(l + e, a, M) - h, dr = P.worm(l + e, 1, a, M).r - P.worm(l, 1, a, M).r;
      if (Math.abs(l - a) > 2 * e) assert.ok(Math.abs(Math.hypot(dz, dr) - e) < 1e-8, `length at ${l}`);
    }
  }
});

test("SKY-251: the lab loads the new wormhole scene and its story only asks for the views it has", () => {
  const html = read("lab.html"), bent = read("assets/lab/bent.js"), lab = read("assets/lab/lab.js");
  assert.ok(html.indexOf("assets/lab/worm.js") > 0 && html.indexOf("assets/lab/worm.js") < html.indexOf("assets/lab/lab.js"));
  assert.doesNotMatch(bent, /buildWorm|makeCraft/);
  assert.match(lab, /window\.LabWorm/);
  const chapters = require("../assets/lab/narration-scripts.js").worm;
  for (const c of chapters) assert.ok(["far", "fly", "map"].includes(c.cam), c.id + " " + c.cam);
  for (const f of ["lab-worm-far_2k.webp", "lab-worm-far_4k.webp", "lab-worm-stars.bin"]) assert.ok(read("assets/films/data/hd/" + f).length > 1000, f);
});

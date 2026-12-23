// SKY-126: morphology for deep-sky objects without a photo (pure maths, seeded).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const M = require("../app/astronomy/dso-morph.js");
globalThis.window = globalThis.window || {};
require("../assets/catalog/dso.js");
require("../assets/catalog/galaxies.js");
require("../assets/catalog/stars-hyg.js");

const S = M.STRIDE;
const gx = (hubble, extra) => Object.assign({ id: "T1", sub: "gx", hubble, majAx: 10, minAx: 6, pa: 40 }, extra);
const rows = (table) => {
  const d = globalThis.window.SkyDsoData;
  return d.rows.map((r) => Object.fromEntries(d.fields.map((k, i) => [k, r[i]]))).filter(table);
};

// Second moments on the sky plane. +x is west, +y is north, so east = -x and PA = atan2(east, north).
function shape(pts) {
  let sxx = 0, syy = 0, sxy = 0, mx = 0, my = 0;
  const n = pts.length / S;
  for (let i = 0; i < pts.length; i += S) { mx += pts[i] / n; my += pts[i + 1] / n; }
  for (let i = 0; i < pts.length; i += S) {
    const e = -(pts[i] - mx), v = pts[i + 1] - my;
    sxx += e * e; syy += v * v; sxy += e * v;
  }
  const t = 0.5 * Math.atan2(2 * sxy, syy - sxx);
  const d = Math.hypot((syy - sxx) / 2, sxy), m = (sxx + syy) / 2;
  return { pa: ((t * 180) / Math.PI + 180) % 180, q: Math.sqrt((m - d) / (m + d)) };
}
const paDiff = (a, b) => Math.abs(((a - b + 270) % 180) - 90);

test("classify: ellipticals and lenticulars have no arms", () => {
  assert.equal(M.classify(gx("E")).kind, "elliptical");
  assert.equal(M.classify(gx("E")).arms, 0);
  assert.equal(M.classify({ id: "M87", sub: "gx", hubble: "E", majAx: 7.11, minAx: 6.67, pa: 153 }).arms, 0);
  assert.equal(M.classify(gx("S0")).kind, "lenticular");
  assert.equal(M.classify(gx("S0")).arms, 0);
  assert.equal(M.classify(gx("S0-a")).arms, 0);
  assert.equal(M.classify(gx("E-S0")).arms, 0);
});

test("classify: unknown type is a plain disc, never a spiral", () => {
  for (const h of ["", null, undefined, "?", "S?"]) {
    const c = M.classify(gx(h));
    assert.equal(c.kind, "disc", String(h));
    assert.equal(c.arms, 0, String(h));
  }
});

test("classify: spiral sequence loosens its arms and shrinks its bulge", () => {
  const seq = ["Sa", "Sab", "Sb", "Sbc", "Sc", "Scd", "Sd"].map((h) => M.classify(gx(h)));
  for (const c of seq) { assert.equal(c.kind, "spiral"); assert.ok(c.arms >= 2); assert.equal(c.bar, false); }
  for (let i = 1; i < seq.length; i++) {
    assert.ok(seq[i].pitch > seq[i - 1].pitch);
    assert.ok(seq[i].bulge < seq[i - 1].bulge);
  }
  assert.ok(Math.abs(seq[0].pitch - 8) < 0.5 && Math.abs(seq[6].pitch - 25) < 0.5);
  assert.equal(M.classify(gx("SBb")).bar, true);
  assert.equal(M.classify(gx("SB(s)m")).bar, true);
  assert.equal(M.classify(gx("SA(s)b")).kind, "spiral");
});

test("classify: irregulars and edge-on galaxies", () => {
  for (const h of ["I", "Irr", "Im", "I0", "IB", "IAB"]) assert.equal(M.classify(gx(h)).kind, "irregular", h);
  const e = M.classify(gx("Sb", { minAx: 2 }));
  assert.equal(e.kind, "edge");
  assert.equal(e.arms, 0);
});

test("classify: M82 is irregular although the catalogue says S?", () => {
  for (const id of ["M82", "NGC3034", "m 82"]) {
    const c = M.classify({ id, sub: "gx", hubble: "S?", majAx: 10.99, minAx: 5.11, pa: 66 });
    assert.equal(c.kind, "irregular", id);
    assert.equal(c.arms, 0, id);
  }
});

test("classify: inclination, missing axes and missing PA are not invented", () => {
  assert.ok(Math.abs(M.classify(gx("Sb", { majAx: 10, minAx: 10 })).incl) < 0.01);
  const c = M.classify(gx("Sb", { majAx: 10, minAx: 6 }));
  assert.ok(Math.abs(Math.cos((c.incl * Math.PI) / 180) ** 2 - (0.36 - 0.04) / 0.96) < 1e-6);
  const n = M.classify({ id: "x", sub: "pn", majAx: 4, minAx: null, pa: null });
  assert.equal(n.q, 1);
  assert.equal(n.pa, 0);
});

test("classify: nebulae and clusters by sub-type", () => {
  const k = (sub) => M.classify({ id: "x", sub, majAx: 5, minAx: null, pa: null }).kind;
  assert.equal(k("pn"), "shell");
  assert.equal(k("snr"), "filaments");
  assert.equal(k("rn"), "reflection");
  assert.equal(k("dn"), "dark");
  assert.equal(k("en"), "cloud");
  assert.equal(k("cn"), "cloud");
  assert.equal(k("gc"), "gc");
  assert.equal(k("oc"), "oc");
});

test("points: axis ratio and position angle follow the catalogue", () => {
  for (const h of ["E", "S0", "Sa", "Sc", "SBb", "I", ""]) {
    for (const [minAx, pa] of [[6, 35], [4.5, 120], [2, 70]]) {
      const c = M.classify(gx(h, { minAx, pa }));
      const s = shape(M.points(c, 6000, 7));
      assert.ok(Math.abs(s.q / (minAx / 10) - 1) <= 0.1, `${h} b/a ${s.q.toFixed(3)} want ${minAx / 10}`);
      assert.ok(paDiff(s.pa, pa) <= 5, `${h} pa ${s.pa.toFixed(1)} want ${pa}`);
    }
  }
});

test("points: same seed same cloud, another seed another cloud", () => {
  const c = M.classify(gx("Sc"));
  assert.deepEqual(M.points(c, 500, 3), M.points(c, 500, 3));
  assert.notDeepEqual(M.points(c, 500, 3), M.points(c, 500, 4));
  assert.equal(M.points(c, 500, 3).length, 500 * S);
  assert.ok(M.points(c, 500, 3).every(Number.isFinite));
});

test("raster: deterministic RGBA with transparent border; planetary shell is hollow", () => {
  const pn = M.classify({ id: "p", sub: "pn", majAx: 4, minAx: 4, pa: null });
  const a = M.raster(pn, 96), b = M.raster(pn, 96);
  assert.deepEqual(a.data, b.data);
  assert.equal(a.data.length, 96 * 96 * 4);
  for (let i = 0; i < 96; i++) {
    for (const [x, y] of [[i, 0], [i, 95], [0, i], [95, i]]) assert.equal(a.data[(y * 96 + x) * 4 + 3], 0);
  }
  const alpha = (x, y) => a.data[(y * 96 + x) * 4 + 3];
  let ring = 0;
  for (let k = 0; k < 36; k++) ring += alpha(Math.round(48 + 31 * Math.cos(k / 5.73)), Math.round(48 + 31 * Math.sin(k / 5.73))) / 36;
  assert.ok(ring > alpha(48, 48) * 1.4, `rim ${ring} centre ${alpha(48, 48)}`);
});

test("raster: a supernova remnant is brighter at its limb than in the middle", () => {
  for (const id of ["snr1", "M1", "C34"]) {
    const a = M.raster(M.classify({ id, sub: "snr", majAx: 10, minAx: 10, pa: null }), 128);
    const mean = (lo, hi) => {
      let s = 0, n = 0;
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        const r = Math.hypot(x + 0.5 - 64, y + 0.5 - 64) / (128 * 0.44);
        if (r >= lo && r < hi) { s += a.data[(y * 128 + x) * 4 + 3]; n++; }
      }
      return s / n;
    };
    assert.ok(mean(0.72, 1.02) > mean(0, 0.45) * 1.5, `${id}: limb ${mean(0.72, 1.02).toFixed(1)} centre ${mean(0, 0.45).toFixed(1)}`);
  }
});

test("sprite: cached per class and size, LRU of 200", () => {
  let made = 0;
  M.setCanvasFactory((w, h) => {
    made++;
    return { width: w, height: h, getContext: () => ({ createImageData: (x, y) => ({ data: new Uint8ClampedArray(x * y * 4) }), putImageData() {} }) };
  });
  const c = M.classify(gx("E", { id: "a" }));
  assert.equal(M.sprite(c, 32), M.sprite(c, 32));
  assert.equal(made, 1);
  for (let i = 0; i < 200; i++) M.sprite(M.classify(gx("E", { id: "n" + i })), 16);
  M.sprite(c, 32);
  assert.equal(made, 202);
  M.setCanvasFactory(null);
});

test("every catalogue galaxy and every Local Volume galaxy classifies without throwing", () => {
  const list = rows((o) => o.sub === "gx");
  assert.ok(list.length >= 80);
  const g = globalThis.window.SkyGalaxyData;
  const lv = g.lv.map((r) => Object.fromEntries(g.lvFields.map((k, i) => [k, r[i]])));
  assert.equal(lv.length, 681);
  for (const o of list.concat(lv.map((r) => ({ id: r.id, sub: "gx", hubble: r.hubble })))) {
    const c = M.classify(o);
    if (!o.hubble) assert.equal(c.arms, 0, o.id);
    assert.ok(M.points(c, 60, M.seedOf(o.id)).every(Number.isFinite), o.id);
  }
  for (const o of rows(() => true)) M.classify(o);
});

test("M45 and NGC869 are drawn from real HYG stars only", () => {
  const hyg = globalThis.window.SkyHygIndex.rows;
  const p = M.fromStars("M45", hyg);
  assert.ok(p.stars.length > 30);
  const alcyone = p.stars.reduce((a, b) => (a.mag < b.mag ? a : b));
  assert.ok(Math.abs(alcyone.mag - 2.85) < 0.1);
  assert.match(p.note.vi, /minh ho/);
  assert.equal(p.points.length, p.stars.length * S);
  for (const s of p.stars) assert.ok(Math.hypot(s.x, s.y) <= 1.0001);
  // Atlas (HIP 17847, RA 57.29 Dec +24.05) lies east (-x) and slightly south of the centre.
  const atlas = p.stars.find((s) => Math.abs(s.mag - 3.62) < 0.02);
  assert.ok(atlas.x < 0 && atlas.y < 0);
  const h = M.fromStars("NGC869", hyg);
  assert.ok(h.stars.length > 5);
  assert.equal(h.note, null);
  assert.equal(M.fromStars("M31", hyg), null);
});

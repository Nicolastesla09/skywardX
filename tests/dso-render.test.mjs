// SKY-127/128: depth maths of the deep-sky 3D renderer.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../assets/dso-render.js");
const P = require("../assets/dso/manifest.js");
const M = R.math;
const near = (a, b, e, msg) => assert.ok(Math.abs(a - b) <= e, `${msg || ""} ${a} vs ${b}`);

test("geometry: the longer side of the picture spans 2 units and the catalogue axes scale with it", () => {
  const g = M.geometry({ fw: 100, fh: 50, morph: { maj: 80, min: 40, pa: 30 } });
  assert.equal(g.hw, 1);
  assert.equal(g.hh, 0.5);
  near(g.a, 0.8, 1e-9);
  near(g.b, 0.4, 1e-9);
  assert.equal(g.pa, 30);
});

test("geometry: without a catalogue shape it is a circle inside the picture, not an invented angle", () => {
  const g = M.geometry({ fw: 100, fh: 50, morph: null });
  assert.equal(g.a, g.b);
  assert.ok(g.a > 0 && g.a <= 0.5);
  assert.equal(g.pa, 0);
});

test("geometry: a picture without a sky scale keeps its frame shape", () => {
  const g = M.geometry({ fw: null, fh: null, w: 200, h: 100, morph: { maj: 1.3, min: null, pa: null } });
  assert.equal(g.hw, 1);
  assert.equal(g.hh, 0.5);
  assert.ok(g.a > 0 && g.a <= 0.5);
});

test("seen from Earth every displaced point lies exactly on the flat picture", () => {
  const D = 4;
  for (const [x, y, z] of [[0.7, -0.3, 0.5], [-0.9, 0.9, -0.6], [0, 0, 0.3]]) {
    const p = M.onRay(x, y, z, D);
    const s = D / (D - p[2]); // central projection from (0,0,D) back onto z = 0
    near(p[0] * s, x, 1e-9);
    near(p[1] * s, y, 1e-9);
    assert.equal(p[2], z);
  }
});

test("disc: the depth gives back the inclination of the axis ratio, zero along the major axis", () => {
  const g = M.geometry({ fw: 200, fh: 200, morph: { maj: 100, min: 50, pa: 0 } });
  const cos2 = (0.25 - 0.04) / 0.96, tan = Math.sqrt(1 / cos2 - 1);
  near(M.depth("disc", g, 0, 0.3, 0).z, 0, 1e-9, "major axis (north here)");
  near(M.depth("disc", g, 0.1, 0, 0).z, 0.1 * tan, 1e-9, "minor axis (west here)");
  near(M.depth("disc", g, 0.95, 0, 0).z, 0, 1e-9, "far outside the disc stays in the picture plane");
});

test("disc: edge-on galaxies are not flung to infinity", () => {
  const g = M.geometry({ fw: 100, fh: 100, morph: { maj: 90, min: 5, pa: 0 } });
  assert.ok(Math.abs(M.depth("disc", g, 0.05, 0, 0).z) <= 0.05 * 4 + 1e-9);
});

test("shell: a hollow sphere of the catalogue radius, flat outside it", () => {
  const g = M.geometry({ fw: 100, fh: 100, morph: { maj: 100, min: 100, pa: 0 } });
  const c = M.depth("shell", g, 0, 0, 0);
  near(c.z, 1, 1e-9);
  near(c.back, -1, 1e-9);
  const h = M.depth("shell", g, 0.6, 0, 0);
  near(h.z, 0.8, 1e-9);
  near(h.back, -0.8, 1e-9);
  assert.deepEqual(M.depth("shell", g, 0.9, 0.9, 0), { z: 0, back: null });
});

test("relief: at most 15% of the width, brighter gas comes forward", () => {
  const g = M.geometry({ fw: 100, fh: 100, morph: null });
  const lo = M.depth("relief", g, 0, 0, 0).z, hi = M.depth("relief", g, 0, 0, 1).z;
  assert.ok(hi > lo);
  assert.ok(hi - lo <= 0.3 + 1e-9);
});

test("flat: no depth", () => {
  const g = M.geometry({ fw: 100, fh: 100, morph: null });
  assert.equal(M.depth("flat", g, 0.4, 0.4, 1).z, 0);
});

test("turn limits: discs 45, globular clusters free, everything else 28", () => {
  assert.equal(M.limitOf("disc"), 45);
  assert.equal(M.limitOf("ball"), 180);
  for (const k of ["shell", "relief", "ellipsoid", "flat", "irregular", "elliptical", "cloud"]) assert.equal(M.limitOf(k), 28, k);
});

test("turn limits: soft, never past the limit, and springing back to it", () => {
  assert.equal(M.softAngle(10, 28), 10);
  for (let a = 0; a < 179; a++) {
    assert.ok(M.softAngle(a + 1, 28) >= M.softAngle(a, 28), "monotonic");
    assert.ok(M.softAngle(a, 28) <= 28);
    assert.ok(M.softAngle(a + 1, 28) - M.softAngle(a, 28) <= 1 + 1e-9, "no jump");
  }
  assert.ok(M.softAngle(90, 28) > 27.9);
  assert.equal(M.softAngle(140, 180), 140);
  assert.equal(M.spring(20, 28, 0.016), 20);
  const once = M.spring(60, 28, 0.016);
  assert.ok(once < 60 && once > 28);
  near(M.spring(60, 28, 5), 28, 1e-6);
});

test("particles read from pts.bin and sampled from the picture use the same frame", () => {
  const buf = new ArrayBuffer(8), v = new DataView(buf);
  v.setInt16(0, 32767, true); v.setInt16(2, -32767, true);
  new Uint8Array(buf).set([10, 20, 30, 40], 4);
  const s = M.parsePts(buf);
  assert.equal(s.n, 1);
  near(s.u[0], 1, 1e-6); near(s.v[0], -1, 1e-6);
  assert.deepEqual([...s.rgb], [10, 20, 30]);
  // one opaque white pixel at the upper right of a 4x4 picture
  const img = new Uint8ClampedArray(64);
  img.set([255, 255, 255, 255], (0 * 4 + 3) * 4);
  const t = M.sampleImage(img, 4, 4, 50, "x");
  assert.equal(t.n, 50);
  for (let i = 0; i < 50; i++) assert.ok(t.u[i] >= 0.5 && t.u[i] <= 1 && t.v[i] >= 0.5 && t.v[i] <= 1);
  assert.equal(M.sampleImage(new Uint8ClampedArray(64), 4, 4, 50, "x").n, 0);
});

test("every baked picture gets finite depth", () => {
  for (const item of P.items) {
    const g = M.geometry(item);
    for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) {
      const d = M.depth(item.depth, g, u * g.hw, v * g.hh, 0.7);
      assert.ok(Number.isFinite(d.z) && Math.abs(d.z) <= 4, `${item.id} ${d.z}`);
    }
  }
});

test("credit text: author and licence, with the source and licence links", () => {
  const c = R.credit(P.get("M31"));
  assert.equal(c.text, "horizon_productions_sfl · CC0");
  assert.ok(c.href.startsWith("https://commons.wikimedia.org/"));
  assert.ok(c.licHref.includes("creativecommons.org/publicdomain/zero"));
  assert.equal(R.credit(P.get("M57")).licHref, null);
});

test("cluster: the stars are as deep as the cluster is wide", () => {
  let k = 1;
  const r = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  const n = 4000, u = new Float32Array(n), v = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = r() * 6.2831853, q = r() * 0.9, d = 0.2 * Math.sqrt(q / (1 - q)); u[i] = d * Math.cos(a); v[i] = d * Math.sin(a); } // Plummer in projection
  const g = M.geometry({ fw: 100, fh: 100, morph: null });
  const p = M.placeSamples({ n, u, v }, "ball", g, "M13", () => 0);
  const mid = (c) => Array.from({ length: n }, (_, i) => Math.abs(p[i * 3 + c])).sort((a, b) => a - b)[n >> 1];
  near(mid(2) / mid(0), 1, 0.15);
});

// The scene part, with three.js in node and a stand-in for the browser's Image.
function rig(ok) {
  const THREE = require("../assets/vendor/three.min.js");
  const made = [];
  const container = {
    ownerDocument: { createElement: () => ({ style: {}, addEventListener() {}, remove() { made.splice(made.indexOf(this), 1); } }) },
    appendChild: (el) => made.push(el),
  };
  const waiting = [];
  globalThis.Image = class { constructor() { this.width = 8; this.height = 8; this.complete = false; } set src(v) { if (v) waiting.push(() => { this.complete = true; (ok ? this.onload : this.onerror)(); }); } };
  const view = R.create(THREE, new THREE.Group(), { photos: P, creditContainer: container, lowTier: true, reducedMotion: true });
  return { THREE, view, made, load: () => waiting.splice(0).forEach((f) => f()) };
}

test("credit line: mounted only once the picture is up, removed on leaving", () => {
  const r = rig(true);
  const info = r.view.show({ id: "IC434", sub: "en", majAx: 6, minAx: 4, pa: 90 });
  assert.equal(info.maxAngle, 28);
  assert.equal(r.made.length, 0);
  r.load();
  assert.equal(r.made.length, 1);
  const st = r.view.update(0, new r.THREE.Vector3(0, 0, 4));
  assert.equal(st.label.vi, "Ảnh thật");
  assert.equal(r.view.update(1, new r.THREE.Vector3(4, 0, 0.1)).angle <= 28, true);
  const back = r.view.settle(new r.THREE.Vector3(4, 0, 0), 5);
  near(Math.atan2(back.x, back.z) * 180 / Math.PI, 28, 0.01);
  near(back.length(), 4, 1e-6);
  r.view.dispose();
  assert.equal(r.made.length, 0);
});

test("credit line: none when the picture cannot be loaded", () => {
  const r = rig(false);
  r.view.show({ id: "IC434", sub: "en", majAx: 6, minAx: 4, pa: 90 });
  r.load();
  assert.equal(r.made.length, 0);
  assert.equal(r.view.update(0, new r.THREE.Vector3(0, 0, 4)).level, null);
});

test("disc turn: 45 degrees toward face-on, less toward edge-on so the galaxy never becomes a line", () => {
  const g = M.geometry({ fw: 200, fh: 200, morph: { maj: 100, min: 39, pa: 0 } });
  const tan = M.tanIncl(g.q), incl = Math.atan(tan) * 180 / Math.PI;
  // the near side depth grows toward +x (west), so a camera moving to +x sees the disc more edge-on
  near(M.discLimit(-1, 0, g), 45, 0.6);
  near(M.discLimit(1, 0, g), 80 - incl, 0.6);
  const up = M.discLimit(0, 1, g);
  assert.ok(up > 40 && up <= 45);
});

test("a companion beside the disc keeps one depth; one lying on the disc stays on it", () => {
  const g = M.geometry(P.get("M31"));
  assert.equal(g.companions.length, 2);
  const [m110, m32] = g.companions;
  const span = (c) => M.depth("disc", g, c[0] + c[2] * 0.4, c[1], 0).z - M.depth("disc", g, c[0] - c[2] * 0.4, c[1], 0).z;
  near(span(m110), 0, 1e-9);
  const bare = Object.assign({}, g, { companions: [] });
  near(M.depth("disc", g, m32[0], m32[1], 0).z, M.depth("disc", bare, m32[0], m32[1], 0).z, 1e-9);
});

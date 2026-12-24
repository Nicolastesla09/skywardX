// SKY-155: the close-up volume rebuilt from a photograph (assets/dso-render.js api.math.buildVolume).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../assets/dso-render.js");
const { buildVolume, volumeMix, fillMix, fillOf, geometry, fbm } = R.math;

// A synthetic picture: dark sky, a reddish glow with a dark lane through it, and a few point stars.
function picture(w = 96, h = 64) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, u = (x / w) * 2 - 1, v = (y / h) * 2 - 1;
    let glow = Math.exp(-(u * u + v * v) * 3) * 220;
    if (Math.abs(u - 0.1) < 0.04) glow *= 0.25; // dust lane
    d[i] = 8 + glow; d[i + 1] = 8 + glow * 0.5; d[i + 2] = 10 + glow * 0.6; d[i + 3] = 255;
  }
  for (const [x, y] of [[20, 10], [70, 50], [80, 12]]) { const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; }
  return { d, w, h };
}
const g = geometry({ w: 96, h: 64, fw: 90, fh: 60, morph: { maj: 60, min: 40, pa: 30 } });

for (const kind of ["relief", "flat", "shell", "disc", "ellipsoid", "ball"]) {
  test(`SKY-155: ${kind} volume is bounded, finite, truly 3D and deterministic`, () => {
    const { d, w, h } = picture();
    const v = buildVolume(d, w, h, { kind, g, n: 4000, stars: 50, seed: "M42" });
    assert.ok(v.n > 3000 && v.n <= 4000);
    let zmin = Infinity, zmax = -Infinity;
    for (let i = 0; i < v.n; i++) {
      for (let c = 0; c < 3; c++) {
        assert.ok(Number.isFinite(v.pos[i * 3 + c]), "finite position");
        assert.ok(v.rgb[i * 3 + c] >= 0 && v.rgb[i * 3 + c] <= 2.5, "no white burn");
      }
      assert.ok(v.alpha[i] >= 0 && v.alpha[i] <= 0.4);
      assert.ok(v.size[i] >= 0 && v.size[i] <= 0.25, "size capped");
      assert.ok(Math.abs(v.pos[i * 3]) <= g.hw + 0.2 && Math.abs(v.pos[i * 3 + 1]) <= g.hh + 0.2, "stays on the picture");
      zmin = Math.min(zmin, v.pos[i * 3 + 2]); zmax = Math.max(zmax, v.pos[i * 3 + 2]);
    }
    assert.ok(zmax - zmin > 0.2, kind + " has real depth: " + (zmax - zmin));
    assert.ok(v.stars.n > 0 && v.stars.n <= 50, "stars found in the picture");
    const again = buildVolume(d, w, h, { kind, g, n: 4000, stars: 50, seed: "M42" });
    assert.deepEqual(Array.from(again.pos.slice(0, 60)), Array.from(v.pos.slice(0, 60)));
  });
}

test("SKY-155: splats follow the picture's colour and brightness; dark sky is not gas", () => {
  const { d, w, h } = picture();
  const v = buildVolume(d, w, h, { kind: "relief", g, n: 6000, stars: 0, seed: "x" });
  let inner = 0, outer = 0, red = 0, blue = 0;
  for (let i = 0; i < v.n * 0.9; i++) {
    const r = Math.hypot(v.pos[i * 3] / g.hw, v.pos[i * 3 + 1] / g.hh);
    if (r < 0.4) inner++; else if (r > 0.9) outer++;
    red += v.rgb[i * 3]; blue += v.rgb[i * 3 + 2];
  }
  assert.ok(inner > outer * 3, "denser where the picture is bright");
  assert.ok(red > blue, "keeps the picture's hue");
});

test("SKY-155: dust is dark and an empty picture gives no volume", () => {
  const { d, w, h } = picture();
  const v = buildVolume(d, w, h, { kind: "relief", g, n: 4000, stars: 0, seed: "x" });
  const last = v.n - 1;
  assert.ok(v.rgb[last * 3] < 0.2 && v.alpha[last] > 0.1, "dust absorbs");
  const black = new Uint8ClampedArray(32 * 32 * 4);
  const e = buildVolume(black, 32, 32, { kind: "relief", g, n: 500, stars: 10, seed: "x" });
  assert.equal(e.stars.n, 0);
  for (let i = 0; i < e.n; i++) assert.equal(e.size[i] * (e.rgb[i * 3] + e.alpha[i]), 0);
});

test("SKY-155: the photograph far away, the volume at Du hành arrival and in Soi 3D, smooth in between", () => {
  assert.equal(volumeMix(8), 0);
  assert.equal(volumeMix(4.2), 0);
  assert.ok(volumeMix(2.3) === 1, "Du hành arrival (D about 2.3)");
  assert.ok(volumeMix(2.85 / 1.1) > 0.99, "Soi 3D default distance");
  assert.equal(volumeMix(0.5), 1, "inside: no reset to the photograph");
  let prev = 1;
  for (let D = 2.6; D <= 4.2; D += 0.05) { const m = volumeMix(D); assert.ok(m <= prev + 1e-12); assert.ok(prev - m < 0.06, "no jump"); prev = m; }
  assert.ok(Math.abs(fbm(0.3, 0.7, 5) - fbm(0.3001, 0.7, 5)) < 0.01, "coherent turbulence");
});

// Soi 3D: index.html orbHomeDist = orbDistForFill(0.8), orbMaxDist = orbDistForFill(0.35) (planet radii); the
// picture's half-side is RADIUS.orb = 1.1 of those units, the field of view 46 degrees when zoomed out.
const orbDistForFill = (fill, w, h) => 1 / Math.sin(Math.atan(fill * Math.tan(23 * Math.PI / 180) * Math.min(1, w / h)));
const proj = (fovDeg, aspect) => { const f = 1 / Math.tan((fovDeg * Math.PI) / 360), P = new Array(16).fill(0); P[0] = f / aspect; P[5] = f; return P; };

test("SKY-155: Soi 3D home is all volume in both orientations; its farthest zoom is the photograph", () => {
  // orbDistForFill reads the sky canvas. Cover both a portrait canvas between the toolbars and a full-screen canvas.
  for (const [w, h] of [[390, 663], [390, 844], [844, 390], [1280, 720], [412, 700]]) {
    const P = proj(46, w / h);
    const home = Math.max(2.2, orbDistForFill(0.8, w, h)) / 1.1, far = orbDistForFill(0.35, w, h) / 1.1;
    if (w === 390 && h === 663) assert.ok(Math.abs(home - 4.64) < 0.01, "portrait with toolbars home D " + home);
    if (w === 390 && h === 844) assert.ok(Math.abs(home - 5.8644) < 0.001, "full portrait home D " + home);
    assert.equal(Math.max(volumeMix(home), fillMix(fillOf(home, P))), 1, `home ${w}x${h} fill ${fillOf(home, P)}`);
    assert.ok(Math.max(volumeMix(far), fillMix(fillOf(far, P))) < 0.02, `farthest ${w}x${h} fill ${fillOf(far, P)}`);
    let prev = 1;
    for (let D = home; D <= far; D += (far - home) / 80) {
      const m = Math.max(volumeMix(D), fillMix(fillOf(D, P)));
      assert.ok(m <= prev + 1e-12 && prev - m < 0.08, "smooth zoom-out");
      prev = m;
    }
  }
  assert.equal(fillOf(3, null), 0, "no projection: distance alone decides");
});

test("SKY-155: a rich deterministic stellar population: counts, depth, foreground, few radiant, low budget", () => {
  const { buildStars, starBudget } = R.math;
  const { d, w, h } = picture();
  assert.ok(starBudget("relief", false) >= 5000, "several thousand stars for a nebula");
  assert.ok(starBudget("disc", false) > starBudget("relief", false), "more for galaxies");
  for (const kind of ["relief", "disc", "ellipsoid", "ball", "shell"]) {
    assert.ok(starBudget(kind, true) <= 0.35 * starBudget(kind, false), "low tier budget " + kind);
    const n = starBudget(kind, false), s = buildStars(d, w, h, { kind, g, n, seed: "M42" });
    assert.equal(s.n, n);
    let zmin = Infinity, zmax = -Infinity, front = 0, radiant = 0, faint = 0;
    for (let i = 0; i < s.n; i++) {
      for (let c = 0; c < 3; c++) {
        assert.ok(Number.isFinite(s.pos[i * 3 + c]));
        assert.ok(s.rgb[i * 3 + c] >= 0 && s.rgb[i * 3 + c] <= 1.0001);
      }
      assert.ok(s.mag[i] > 0 && s.mag[i] <= 1 && s.halo[i] >= 0 && s.halo[i] <= 1);
      zmin = Math.min(zmin, s.pos[i * 3 + 2]); zmax = Math.max(zmax, s.pos[i * 3 + 2]);
      if (s.pos[i * 3 + 2] > 1.5) front++;
      if (s.halo[i] > 0) radiant++;
      if (s.mag[i] < 0.2) faint++;
    }
    assert.ok(zmax - zmin > 1, kind + " stars have real depth");
    assert.ok(front > 0.02 * n && front < 0.15 * n, kind + " sparse stars pass the camera on approach: " + front);
    assert.ok(radiant > 0 && radiant < 0.06 * n, kind + " few radiant stars: " + radiant);
    assert.ok(faint > 0.6 * n, kind + " mostly faint");
    const again = buildStars(d, w, h, { kind, g, n, seed: "M42" });
    assert.deepEqual(Array.from(again.pos), Array.from(s.pos), "deterministic");
    assert.deepEqual(Array.from(again.mag), Array.from(s.mag));
  }
  const other = buildStars(d, w, h, { kind: "relief", g, n: 500, seed: "M51" });
  const one = buildStars(d, w, h, { kind: "relief", g, n: 500, seed: "M42" });
  assert.notDeepEqual(Array.from(other.pos.slice(0, 30)), Array.from(one.pos.slice(0, 30)), "per-object");
});

test("SKY-155: stars follow the picture's light", () => {
  const { buildStars } = R.math;
  const { d, w, h } = picture();
  const s = buildStars(d, w, h, { kind: "relief", g, n: 6000, seed: "x" });
  let inner = 0, outer = 0;
  for (let i = s.nFg; i < s.n; i++) {
    const r = Math.hypot(s.pos[i * 3] / g.hw, s.pos[i * 3 + 1] / g.hh);
    if (r < 0.4) inner++; else if (r > 0.9) outer++;
  }
  assert.ok(inner > outer * 3, "denser where the picture is bright");
  const black = new Uint8ClampedArray(32 * 32 * 4);
  const e = buildStars(black, 32, 32, { kind: "relief", g, n: 300, seed: "x" });
  assert.ok(e.n === 0 && e.nFg === 0, "no picture light: no invented stars, not even a uniform foreground");
});

test("SKY-155: every star layer, foreground included, follows the picture: mirrored image, mirrored field", () => {
  const { buildStars } = R.math;
  const w = 96, h = 64, A = new Uint8ClampedArray(w * h * 4), B = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x / w) * 2 - 1, v = (y / h) * 2 - 1, glow = Math.exp(-((u + 0.55) ** 2 + v * v) * 10) * 230;
    const i = (y * w + x) * 4, j = (y * w + (w - 1 - x)) * 4;
    for (const [D, k] of [[A, i], [B, j]]) { D[k] = 6 + glow; D[k + 1] = 6 + glow * 0.4; D[k + 2] = 8 + glow * 0.9; D[k + 3] = 255; }
  }
  const n = 4000, a = buildStars(A, w, h, { kind: "relief", g, n, seed: "M42" }), b = buildStars(B, w, h, { kind: "relief", g, n, seed: "M42" });
  assert.equal(a.n, n); assert.equal(b.n, n); assert.equal(a.nFg, b.nFg);
  const west = (s, i0, i1) => { let l = 0; for (let i = i0; i < i1; i++) if (s.pos[i * 3] < 0) l++; return l / (i1 - i0); };
  for (const [name, i0, i1] of [["foreground", 0, a.nFg], ["body and clusters", a.nFg, n], ["full field", 0, n]]) {
    assert.ok(west(a, i0, i1) > 0.85, name + " follows the glow on the left: " + west(a, i0, i1));
    assert.ok(west(b, i0, i1) < 0.15, name + " follows the mirrored glow: " + west(b, i0, i1));
  }
});

test("SKY-155: gas is smooth light, not sand: broad splats, capped peaks, extinction tied to light", () => {
  const { d, w, h } = picture();
  const v = buildVolume(d, w, h, { kind: "relief", g, n: 6000, stars: 0, seed: "M42" });
  const gasN = Math.floor(v.n * 0.88); // the last tenth is dust
  for (let i = 0; i < gasN; i++) {
    if (!v.size[i]) continue;
    assert.ok(v.size[i] / 2 >= 0.015 - 1e-9, "no speck smaller than the fine tier: " + v.size[i]);
    const e = Math.max(v.rgb[i * 3], v.rgb[i * 3 + 1], v.rgb[i * 3 + 2]);
    assert.ok(e <= 0.45 + 1e-6, "single splat peak capped: " + e);
    assert.ok(v.alpha[i] >= Math.min(0.38, 0.85 * e) - 1e-6, "premultiplied alpha follows the light");
  }
  // Fewer splats on weak devices cover more each.
  const low = buildVolume(d, w, h, { kind: "relief", g, n: 1500, stars: 0, seed: "M42", nRef: 6000 });
  const mean = (x, n) => { let s = 0; for (let i = 0; i < n; i++) s += x.size[i]; return s / n; };
  assert.ok(mean(low, Math.round(low.n * 0.9)) > 1.3 * mean(v, gasN), "low tier footprint grows");
});

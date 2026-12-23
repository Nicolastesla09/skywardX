// SKY-123: Saturn's rings from Cassini UVIS occultations (assets/sky-rings.js + saturn_rings_uvis.png).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../assets/sky-rings.js");
const PNG = new URL("../assets/planets/saturn_rings_uvis.png", import.meta.url);

/* minimal decoder for the one format the build tool writes: 8-bit RGB, one row */
function readProfile() {
  const buf = readFileSync(PNG);
  assert.equal(buf.toString("hex", 0, 8), "89504e470d0a1a0a");
  const idat = [];
  let w = 0, h = 0, depth = 0, type = 0;
  for (let o = 8; o < buf.length;) {
    const len = buf.readUInt32BE(o), tag = buf.toString("ascii", o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (tag === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; }
    if (tag === "IDAT") idat.push(d);
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), px = Buffer.from(raw.subarray(1)), filter = raw[0];
  for (let i = 0; i < px.length; i++) {
    const left = i >= 3 ? px[i - 3] : 0;
    if (filter === 1 || filter === 4) px[i] = (px[i] + left) & 255;   // on a single row Paeth predicts the left pixel
    else if (filter === 3) px[i] = (px[i] + (left >> 1)) & 255;
  }
  return { w, h, depth, type, px, bytes: buf.length };
}
const P = readProfile();
const taus = (lo, hi) => {
  const out = [];
  for (let i = 0; i < P.w; i++) {
    const km = R.radiusOfSample(i);
    if (km >= lo && km < hi) out.push(R.decodeTau(P.px[i * 3]));
  }
  assert.ok(out.length > 0, `no sample in ${lo}-${hi}`);
  return out;
};
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

test("profile file: 4096x1 RGB, under 20 KB", () => {
  assert.deepEqual([P.w, P.h, P.depth, P.type], [4096, 1, 8, 2]);
  assert.ok(P.bytes < 20 * 1024, `${P.bytes} bytes`);
});

test("the profile covers 1.24 to 2.33 Saturn radii", () => {
  assert.ok(Math.abs(R.INNER_KM - 1.24 * 60268) < 1 && Math.abs(R.OUTER_KM - 2.33 * 60268) < 1);
  assert.ok(R.radiusOfSample(0) > R.INNER_KM && R.radiusOfSample(4095) < R.OUTER_KM);
});

test("decodeTau inverts the sqrt coding", () => {
  assert.equal(R.decodeTau(0), 0);
  assert.equal(R.decodeTau(255), 6);
  assert.ok(Math.abs(R.decodeTau(Math.round(255 * Math.sqrt(0.75 / 6))) - 0.75) < 0.02);
});

test("measured optical depth per zone matches what Cassini saw", () => {
  assert.ok(mean(taus(74700, 92000)) > 0.07 && mean(taus(74700, 92000)) < 0.15, "C");
  assert.ok(mean(taus(92100, 117500)) > 2.0, "B");
  const cass = median(taus(117700, 122000));
  assert.ok(cass > 0.05 && cass < 0.2, `Cassini Division ${cass}`);
  const a = mean([...taus(122200, 133400), ...taus(133800, 136450)]);
  assert.ok(a > 0.45 && a < 0.9, `A ${a}`);
  assert.ok(median(taus(133440, 133740)) < 0.02, "Encke gap");
  assert.ok(Math.min(...taus(136490, 136520)) < 0.02, "Keeler gap");
  assert.ok(Math.max(...taus(140000, 140420)) > 0.08, "F ring core");
});

test("zone table: limits, optical depth agreeing with the file, VI and EN texts", () => {
  assert.deepEqual(R.ZONES.map((z) => z.id), ["C", "B", "cassini", "A", "encke", "keeler", "F"]);
  for (const z of R.ZONES) {
    assert.ok(z.lo < z.hi && z.tau >= 0, z.id);
    const v = taus(z.sample[0], z.sample[1]), m = z.peak ? Math.max(...v) : mean(v);
    assert.ok(Math.abs(m - z.tau) <= Math.max(0.01, z.tau * 0.1), `${z.id}: table ${z.tau} vs file ${m}`);
    for (const lang of ["vi", "en"]) assert.ok(z[lang].name.length > 1 && z[lang].text.length > 20, `${z.id} ${lang}`);
  }
  assert.equal(R.zoneAt(80000).id, "C");
  assert.equal(R.zoneAt(100000).id, "B");
  assert.equal(R.zoneAt(120000).id, "cassini");
  assert.equal(R.zoneAt(130000).id, "A");
  assert.equal(R.zoneAt(133589).id, "encke");
  assert.equal(R.zoneAt(136505).id, "keeler");
  assert.equal(R.zoneAt(140180).id, "F");
  assert.equal(R.zoneAt(70000), null);
  assert.equal(R.zoneAt(138000), null);
  for (const lang of ["vi", "en"]) {
    const c = R.CARD[lang];
    assert.ok(c.title && c.intro && c.tau && c.distance && c.source && c.note);
  }
  assert.ok(R.CARD.sourceUrl.startsWith("https://pds-rings.seti.org/"));
  assert.match(R.CARD.vi.intro, /băng nước/);
});

test("radiance: continuous at mu = mu0 on the unlit side, finite everywhere", () => {
  for (const tau of [0.01, 0.1, 1, 5]) {
    // the two formulas meet at |mu - mu0| = 0.01: no step there
    for (const side of [-1, 1]) {
      const inside = R.radiance(0.4 + side * 0.009999, 0.4, tau, false), outside = R.radiance(0.4 + side * 0.010001, 0.4, tau, false);
      assert.ok(Math.abs(inside - outside) < inside * 0.01 + 1e-9, `tau ${tau}: ${inside} vs ${outside}`);
    }
  }
  for (const mu of [0, 0.02, 0.5, 1]) for (const mu0 of [0, 0.02, 0.5, 1]) for (const lit of [true, false]) {
    const v = R.radiance(mu, mu0, 3, lit);
    assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `${mu} ${mu0} ${lit} ${v}`);
  }
});

test("radiance: lit side B beats C; unlit side B goes dark while C and the Cassini Division glow", () => {
  const mu = 0.34, mu0 = 0.45;
  assert.ok(R.radiance(mu, mu0, 3.4, true) > R.radiance(mu, mu0, 0.1, true) * 2);
  assert.ok(R.radiance(mu, mu0, 3.4, false) < R.radiance(mu, mu0, 0.1, false) / 5);
  assert.ok(R.radiance(mu, mu0, 3.4, false) < R.radiance(mu, mu0, 0.13, false) / 5);
  assert.ok(Math.abs(R.coverage(1, 1) - (1 - Math.exp(-1))) < 1e-12);
  assert.ok(R.coverage(0.02, 0.1) > R.coverage(1, 0.1));   // grazing views look denser
});

/* a stand-in for three.js r149: just what the factory touches */
class V3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
const THREE = {
  Vector3: V3,
  ShaderMaterial: class { constructor(p) { Object.assign(this, p); } },
  DoubleSide: 2, CustomBlending: 5, OneFactor: 201, OneMinusSrcAlphaFactor: 205,
  ClampToEdgeWrapping: 1001, LinearFilter: 1006, LinearMipmapLinearFilter: 1008,
};

test("material: every uniform the callers set, premultiplied blend, no depth write", () => {
  const m = R.material(THREE);
  for (const n of ["uMap", "uHasMap", "uFull", "uFullLight", "uSunDir", "uSunPos", "uCenter", "uRingN", "uRadius", "uUnit", "uExposure", "uSunI"]) {
    assert.ok(m.uniforms[n], n);
  }
  assert.equal(m.uniforms.uRadius.value, 1);
  assert.equal(m.uniforms.uUnit.value, 1);
  assert.deepEqual([m.transparent, m.depthWrite, m.side, m.blending, m.blendSrc, m.blendDst], [true, false, 2, 5, 201, 205]);
  const hero = R.material(THREE, { unit: 2, fromModel: true });
  assert.equal(hero.uniforms.uUnit.value, 2);
  assert.equal(hero.uniforms.uRadius.value, 0);   // 0 = centre, normal and radius come from the mesh's own matrix
});

test("texture setup: clamped, mipmapped, anisotropic", () => {
  const tex = {};
  R.configureTexture(THREE, tex, { capabilities: { getMaxAnisotropy: () => 16 } });
  assert.deepEqual([tex.wrapS, tex.wrapT, tex.minFilter, tex.magFilter, tex.generateMipmaps, tex.anisotropy, tex.needsUpdate],
    [1001, 1001, 1008, 1006, true, 8, true]);
});

test("shader: the profile is the only source of ringlets", () => {
  const src = R.VERT + R.FRAG + R.GLSL;
  assert.doesNotMatch(src, /sin\s*\(/);
  assert.equal(R.FRAG.replace(R.GLSL, "").match(/texture2D\s*\(/g).length, 1, "one texture read per pixel");
  assert.doesNotMatch(R.FRAG, /for\s*\(/);
  for (const fn of ["skyRingTau", "skyRingShade", "skyRingGlobeShadow"]) assert.ok(R.GLSL.includes(fn), fn);
});

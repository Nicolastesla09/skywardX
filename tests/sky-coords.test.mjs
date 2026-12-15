// SKY-026: catalog, planets and Milky Way are J2000; the horizon frame is of-date.
// Reference: Astronomy Engine (vendored; its authors validate it against JPL Horizons to under 1').
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const C = require("../app/astronomy/coords.js");
const ctx = { window: {}, console };
ctx.self = ctx.window;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
const A = ctx.Astronomy || ctx.window.Astronomy;
const VDate = vm.runInContext("Date", ctx); // Astronomy Engine checks instanceof its own realm's Date
const mk = d => A.MakeTime(new VDate(d.getTime()));

const DEG = Math.PI / 180;
const jdOf = d => d.getTime() / 86400000 + 2440587.5;
const unit = (ra, dec) => [Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)];
const sepArcmin = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / DEG * 60;
const horVec = h => unit(-h.az, h.alt); // any consistent az/alt -> unit map works for separations

const EPOCHS = ["2000-01-01T12:00:00Z", "2026-12-15T14:00:00Z", "2045-06-21T20:30:00Z"].map(s => new Date(s));
const HANOI = { lat: 21.0285, lon: 105.8542 };

test("precession matrix is identity at J2000 and orthonormal", () => {
  const P = C.precessionMatrix(2451545.0);
  [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, i) => assert.ok(Math.abs(P[i] - v) < 1e-12));
  const Q = C.precessionMatrix(jdOf(EPOCHS[2]));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const dot = Q[i * 3] * Q[j * 3] + Q[i * 3 + 1] * Q[j * 3 + 1] + Q[i * 3 + 2] * Q[j * 3 + 2];
    assert.ok(Math.abs(dot - (i === j ? 1 : 0)) < 1e-12);
  }
});

test("precession agrees with Astronomy Engine EQJ->EQD within 0.5' (nutation excluded)", () => {
  for (const d of EPOCHS) {
    const P = C.precessionMatrix(jdOf(d));
    const R = A.Rotation_EQJ_EQD(mk(d));
    for (const [ra, dec] of [[0, 0], [83.8, -5.4], [279.2, 38.8], [37.9, 89.26], [266.4, -29.0]]) {
      const v = unit(ra, dec);
      const mine = C.applyMatrix(P, v);
      const ref = A.RotateVector(R, new A.Vector(v[0], v[1], v[2], mk(d)));
      assert.ok(sepArcmin(mine, [ref.x, ref.y, ref.z]) < 0.5, `${d.toISOString()} ra ${ra}`);
    }
  }
});

test("planet alt/az matches Astronomy Engine within 1' at three epochs", () => {
  const obs = new A.Observer(HANOI.lat, HANOI.lon, 0);
  for (const d of EPOCHS) {
    const t = mk(d), jd = jdOf(d);
    const P = C.precessionMatrix(jd), lst = C.localSiderealDeg(jd, HANOI.lon);
    for (const body of ["Mars", "Jupiter", "Saturn", "Venus"]) {
      const g = A.GeoVector(body, t, true);
      const eqj = A.EquatorFromVector(g); // the app's J2000 input
      const mine = C.raDecToAltAz(eqj.ra * 15, eqj.dec, lst, HANOI.lat, P);
      const eqd = A.Equator(body, t, obs, true, true);
      const ref = A.Horizon(t, obs, eqd.ra, eqd.dec, null);
      const err = sepArcmin(horVec(mine), horVec({ az: ref.azimuth, alt: ref.altitude }));
      assert.ok(err < 1, `${body} ${d.toISOString()}: ${err.toFixed(2)}'`);
      if (d.getUTCFullYear() > 2020) {
        const naive = C.raDecToAltAz(eqj.ra * 15, eqj.dec, lst, HANOI.lat);
        assert.ok(sepArcmin(horVec(naive), horVec({ az: ref.azimuth, alt: ref.altitude })) > 8, "without precession the error is large");
      }
    }
  }
});

test("engine local-axis matrix is the same rotation as raDecToAltAz", () => {
  const jd = jdOf(EPOCHS[1]), P = C.precessionMatrix(jd), lst = C.localSiderealDeg(jd, HANOI.lon);
  const L = C.localAxesMatrix(P); // local (x=X, y=Z, z=Y) frame used by sky-webgl
  const latR = HANOI.lat * DEG, lstR = lst * DEG;
  const M = [-Math.sin(lstR), 0, Math.cos(lstR),
    Math.cos(latR) * Math.cos(lstR), Math.sin(latR), Math.cos(latR) * Math.sin(lstR),
    -Math.sin(latR) * Math.cos(lstR), Math.cos(latR), -Math.sin(latR) * Math.sin(lstR)];
  for (const [ra, dec] of [[10, 20], [200, -40], [310, 65]]) {
    const v = unit(ra, dec), local = [v[0], v[2], v[1]];
    const h = C.applyMatrix(M, C.applyMatrix(L, local)); // (East, Up, North)
    const hor = C.raDecToAltAz(ra, dec, lst, HANOI.lat, P);
    const exp = [Math.cos(hor.alt * DEG) * Math.sin(hor.az * DEG), Math.sin(hor.alt * DEG), Math.cos(hor.alt * DEG) * Math.cos(hor.az * DEG)];
    assert.ok(sepArcmin(h, exp) < 0.01, `ra ${ra}`);
  }
});

test("index.html delegates to SkyCoords and wires precession into every frame path", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<script src="\.\/app\/astronomy\/coords\.js"><\/script>/);
  assert.match(html, /function raDecToAltAz\(raDeg, decDeg, lstDeg, latDeg\) \{\s*return window\.SkyCoords\.raDecToAltAz\(raDeg, decDeg, lstDeg, latDeg, skyPrec\(\)\);/);
  assert.match(html, /function conCam\(v, o, F, out\) \{[\s\S]{0,200}F\.P/);
  assert.match(html, /precLocal: /);
  const gl = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
  assert.equal((gl.match(/applyPrecession\(g\.skyGroup|applyPrecession\(d\.skyGroup/g) || []).length, 2);
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /"\.\/app\/astronomy\/coords\.js"/);
});

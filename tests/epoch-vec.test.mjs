import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const E = createRequire(import.meta.url)("../app/astronomy/epoch-vec.js");
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
// the app's own one-star formula is the reference
const grab = (name) => { const m = html.match(new RegExp("^      function " + name + "\\([\\s\\S]*?^      }", "m")); assert.ok(m, name); return m[0]; };
const ref = new Function("const DEG = Math.PI / 180, RAD = 180 / Math.PI, mod360 = (x) => ((x % 360) + 360) % 360;" +
  grab("eclipticToRaDec") + grab("raDecToEcliptic") + grab("getApparentRaDecAtEpoch") + "return getApparentRaDecAtEpoch;")();

const DEG = Math.PI / 180;
const stars = [];
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 400; i++) stars.push({ ra: rnd() * 360, dec: rnd() * 178 - 89, ...(i % 3 ? {} : { pmRA: rnd() * 8000 - 4000, pmDec: rnd() * 8000 - 4000 }) });
stars.push({ ra: 0, dec: 89.9 }, { ra: 270, dec: -89.9 }, { ra: 359.999, dec: 0, pmRA: 100 }, { ra: 90, dec: 89.7, pmDec: 5000 });

test("the whole-catalogue vectors match the one-star formula to 0.001 degrees at any epoch", () => {
  const prep = E.prepare(stars.length, (i) => stars[i]);
  const out = new Float64Array(stars.length * 3);
  for (const yr of [1, -1, 2183, -10000, 12000, 100000, -1000000, 1000000]) {
    E.at(prep, yr, out);
    let worst = 0;
    stars.forEach((s, i) => {
      const e = ref(s.ra, s.dec, s.pmRA || 0, s.pmDec || 0, yr), cd = Math.cos(e.dec * DEG);
      const v = [cd * Math.cos(e.ra * DEG), cd * Math.sin(e.ra * DEG), Math.sin(e.dec * DEG)];
      const d = Math.hypot(v[0] - out[i * 3], v[1] - out[i * 3 + 1], v[2] - out[i * 3 + 2]) / DEG;
      worst = Math.max(worst, d);
    });
    assert.ok(worst < 0.001, "year " + yr + ": " + worst + " deg");
  }
});

test("year 0 gives back the J2000 places, proper motion or not", () => {
  const prep = E.prepare(2, (i) => [{ ra: 10, dec: 20 }, { ra: 10, dec: 20, pmRA: 900, pmDec: 900 }][i]);
  const out = E.at(prep, 0, new Float64Array(6));
  for (const k of [0, 3]) assert.ok(Math.abs(out[k] - Math.cos(20 * DEG) * Math.cos(10 * DEG)) < 1e-12);
});

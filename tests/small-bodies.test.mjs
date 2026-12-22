// SKY-098: synthetic small-body populations (app/astronomy/small-bodies.js)
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const SB = require("../app/astronomy/small-bodies.js");
const DEG = Math.PI / 180;

test("Kirkwood gaps and resonances follow from Kepler's third law", () => {
  const a = Object.fromEntries(SB.KIRKWOOD.map((g) => [g.p + ":" + g.q, g.a]));
  assert.ok(Math.abs(a["3:1"] - 2.50) < 0.01, a["3:1"]);
  assert.ok(Math.abs(a["5:2"] - 2.82) < 0.01, a["5:2"]);
  assert.ok(Math.abs(a["7:3"] - 2.95) < 0.01, a["7:3"]);
  assert.ok(Math.abs(a["2:1"] - 3.28) < 0.01, a["2:1"]);
  assert.ok(Math.abs(SB.HILDA_A - 3.97) < 0.01, SB.HILDA_A);
  assert.ok(Math.abs(SB.PLUTINO_A - 39.4) < 0.05, SB.PLUTINO_A);
  // a p:q resonance has a period ratio q/p
  const P = (x) => 2 * Math.PI / SB.meanMotion(x);
  assert.ok(Math.abs(P(SB.JUPITER.a) / P(a["3:1"]) - 3) < 1e-9);
});

test("the main belt is emptied at the gaps and stays within 2.1–3.3 au", () => {
  const g = SB.generate({ belt: 20000, hilda: 0, trojan: 0, cold: 0, hot: 0, plutino: 0, scattered: 0 });
  const as = []; for (let i = 0; i < g.n; i++) as.push(g.el[i * 6]);
  assert.ok(Math.min(...as) >= 2.1 && Math.max(...as) <= 3.3);
  const dens = (c, w) => as.filter((x) => Math.abs(x - c) < w).length / (2 * w);
  for (const [c, w] of [[2.502, 0.02], [2.825, 0.015], [3.278, 0.03]]) {
    const inGap = dens(c, w), beside = (dens(c - 3 * w, w) + dens(c + 3 * w, w)) / 2;
    assert.ok(inGap < 0.25 * beside, `gap at ${c}: ${inGap} vs ${beside}`);
  }
});

test("Trojans sit 60° ahead of and behind Jupiter, and keep there", () => {
  const g = SB.generate({ belt: 0, hilda: 0, trojan: 3000, cold: 0, hot: 0, plutino: 0, scattered: 0 });
  for (const t of [0, 150]) {
    const lj = SB.meanLongitude("Jupiter", t), p = [0, 0, 0];
    let l4 = 0, l5 = 0, other = 0;
    for (let i = 0; i < g.n; i++) {
      SB.position(g.el, g.nn, i, t, p);
      let d = (Math.atan2(p[1], p[0]) - lj) / DEG; d = (((d % 360) + 540) % 360) - 180;
      if (Math.abs(d - 60) < 35) l4++; else if (Math.abs(d + 60) < 35) l5++; else other++;
    }
    assert.ok(l4 > l5 && l5 > 0.5 * l4 && other < 0.05 * g.n, JSON.stringify({ t, l4, l5, other }));
  }
});

test("Hildas avoid Jupiter at aphelion: few lie within 30° of it", () => {
  const g = SB.generate({ belt: 0, hilda: 3000, trojan: 0, cold: 0, hot: 0, plutino: 0, scattered: 0 });
  const lj = SB.meanLongitude("Jupiter", 0), p = [0, 0, 0];
  let near = 0;
  for (let i = 0; i < g.n; i++) {
    SB.position(g.el, g.nn, i, 0, p);
    const r = Math.hypot(p[0], p[1]);
    let d = (Math.atan2(p[1], p[0]) - lj) / DEG; d = (((d % 360) + 540) % 360) - 180;
    if (r > 4.2 && Math.abs(d) < 30) near++;
  }
  assert.ok(near < 0.01 * g.n, String(near));
});

test("Kepler positions: radius between perihelion and aphelion, one orbit per period", () => {
  const g = SB.generate({ belt: 200, hilda: 0, trojan: 0, cold: 50, hot: 0, plutino: 50, scattered: 50 });
  const p = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < g.n; i++) {
    const a = g.el[i * 6], e = g.el[i * 6 + 1];
    SB.position(g.el, g.nn, i, 3.3, p);
    const r = Math.hypot(...p);
    assert.ok(r >= a * (1 - e) - 1e-6 && r <= a * (1 + e) + 1e-6);
    SB.position(g.el, g.nn, i, 3.3 + 2 * Math.PI / g.nn[i], q);
    assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-6 * a);
  }
  // the cold classical belt is thin, the hot one is not
  const g2 = SB.generate({ belt: 0, hilda: 0, trojan: 0, cold: 3000, hot: 3000, plutino: 0, scattered: 0 });
  const mi = (P) => { let s = 0, n = 0; for (let i = 0; i < g2.n; i++) if (g2.pop[i] === P) { s += g2.el[i * 6 + 2]; n++; } return s / n / DEG; };
  assert.ok(mi(SB.POP.COLD) < 4 && mi(SB.POP.HOT) > 12, `${mi(SB.POP.COLD)} ${mi(SB.POP.HOT)}`);
});

test("SKY-110: the catalogue is real (Ceres and Vesta where JPL Horizons puts them) and shows the Kirkwood gaps", () => {
  globalThis.window = {};
  require("../assets/catalog/small-bodies.js");
  const data = globalThis.window.SkySmallBodyData;
  delete globalThis.window;
  const g = SB.fromCatalogue(data);
  assert.ok(g.n > 15000, String(g.n));
  assert.match(g.source, /JPL/);
  // heliocentric ecliptic J2000 vectors from JPL Horizons, 2026-12-22 00:00 TDB
  const ref = { Ceres: [-0.5801300, 2.5429392, 0.1873644], Vesta: [2.0097758, 1.4914842, -0.2889994] };
  const t = SB.yearsSinceJ2000(Date.UTC(2026, 11, 22)), p = [0, 0, 0];
  for (const [name, v] of Object.entries(ref)) {
    const o = g.named.find((x) => x.name === name);
    assert.ok(o, name);
    SB.position(g.el, g.nn, o.idx, t, p);
    const cos = (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) / (Math.hypot(...p) * Math.hypot(...v));
    const off = Math.acos(Math.min(1, cos)) / DEG;
    assert.ok(off < 0.5, `${name}: ${off.toFixed(3)} deg`);
    assert.ok(Math.abs(Math.hypot(...p) - Math.hypot(...v)) < 0.01, name);
  }
  const as = []; for (let i = 0; i < g.n; i++) if (g.pop[i] === SB.POP.BELT) as.push(g.el[i * 6]);
  const dens = (c, w) => as.filter((x) => Math.abs(x - c) < w).length / (2 * w);
  for (const [c, w] of [[2.502, 0.015], [2.825, 0.012], [2.958, 0.008]]) {
    const inGap = dens(c, w), beside = (dens(c - 3 * w, w) + dens(c + 3 * w, w)) / 2;
    assert.ok(inGap < 0.4 * beside, `gap at ${c}: ${inGap} vs ${beside}`);
  }
  assert.equal(SB.fromCatalogue(data, 0.6).n, Math.round(data.groups.belt * 0.6) + Math.round(data.groups.tjn * 0.6) + Math.round(data.groups.tno * 0.6));
});

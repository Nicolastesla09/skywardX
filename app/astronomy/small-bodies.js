/* SKY-098: the small-body populations of the Solar System for the universe map, as Keplerian orbits that move with
   the simulation clock (positions solved on the GPU, see assets/sky-webgl.js). SKY-110: the map draws the real
   catalogue (fromCatalogue) once it has loaded; generate() below is the SYNTHETIC fallback, drawn to match the
   known structure:
   - Main belt, 2.1–3.3 au, emptied at the Kirkwood gaps, the mean-motion resonances with Jupiter 3:1, 5:2, 7:3, 2:1
     (JPL SSD, main-belt histogram https://ssd.jpl.nasa.gov/diagrams/mb_hist.html). The gap positions are not typed in:
     they follow from Kepler's third law, a = a_J (q/p)^(2/3) for an asteroid making p orbits per q of Jupiter's.
   - Hildas in the 3:2 resonance (~3.97 au): resonant angle 3λ_J − 2λ − ϖ near 0, which draws their triangle.
   - Jupiter Trojans around L4 / L5, 60° ahead of / behind Jupiter on its orbit, co-moving with Jupiter
     (libration not modelled).
   - Kuiper belt: cold classical (low inclination, 42–47 au), hot classical, plutinos in the 3:2 resonance with
     Neptune (~39.4 au, resonant angle 3λ − 2λ_N − ϖ near 180°), and a scattered disc (perihelion 30–38 au).
   Shape parameters (spreads of e and i) are rough, rounded literature values: the picture is illustrative.
   Elements are heliocentric J2000 ecliptic; mean motions from Kepler's third law (two-body, Sun only).
   Pure: module.exports under node, window.SkySmallBodies in the browser. */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const TAU = 2 * Math.PI;
  const K_RAD_YR = 2 * Math.PI;            // mean motion for a = 1 au: one turn per (sidereal) year, rad/yr
  /* J2000 mean elements (Standish, JPL "Approximate positions of the planets", Table 1): a (au), mean longitude L, longitude of perihelion ϖ (deg) */
  const JUPITER = { a: 5.20288700, L: 34.39644051, w: 14.72847983 };
  const NEPTUNE = { a: 30.06992276, L: -55.12002969, w: 44.96476227 };

  /* semi-major axis of the p:q mean-motion resonance with a planet of semi-major axis aP
     (p orbits of the small body for q of the planet; p > q inside the planet's orbit) */
  function resonanceA(aP, p, q) { return aP * Math.pow(q / p, 2 / 3); }
  const KIRKWOOD = [[3, 1], [5, 2], [7, 3], [2, 1]].map(([p, q]) => ({ p, q, a: resonanceA(JUPITER.a, p, q) }));
  const HILDA_A = resonanceA(JUPITER.a, 3, 2);
  const PLUTINO_A = resonanceA(NEPTUNE.a, 2, 3);
  function meanMotion(a) { return K_RAD_YR / Math.pow(a, 1.5); }   // rad per year

  function rng(seed) {
    let a = seed | 0;
    return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const POP = { BELT: 0, HILDA: 1, TROJAN: 2, COLD: 3, HOT: 4, PLUTINO: 5, SCATTERED: 6 };

  /* Generate n orbits into typed arrays: el = [a, e, i, Ω, ω, M0] (rad) at J2000, n (rad/yr), pop, size (relative). */
  function generate(opts) {
    const o = Object.assign({ seed: 20261222, belt: 12000, hilda: 600, trojan: 1500, cold: 1800, hot: 900, plutino: 700, scattered: 500 }, opts || {});
    const R = rng(o.seed), u = () => R();
    const gauss = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(TAU * u());
    const rayleigh = (s) => s * Math.sqrt(-2 * Math.log(1 - u()));
    const total = o.belt + o.hilda + o.trojan + o.cold + o.hot + o.plutino + o.scattered;
    const el = new Float32Array(total * 6), nn = new Float32Array(total), pop = new Uint8Array(total), size = new Float32Array(total);
    let k = 0;
    const lamJ = JUPITER.L * DEG, lamN = NEPTUNE.L * DEG;
    const put = (a, e, inc, Om, w, M, P, sz) => {
      el[k * 6] = a; el[k * 6 + 1] = Math.min(0.95, Math.max(0, e)); el[k * 6 + 2] = Math.abs(inc);
      el[k * 6 + 3] = ((Om % TAU) + TAU) % TAU; el[k * 6 + 4] = ((w % TAU) + TAU) % TAU; el[k * 6 + 5] = ((M % TAU) + TAU) % TAU;
      nn[k] = meanMotion(a); pop[k] = P; size[k] = sz; k++;
    };
    // sizes: a steep power law (many small, few large), relative 0.5–3
    const sz = () => Math.min(3, 0.5 * Math.pow(1 - u(), -0.35));
    // main belt: a over 2.1–3.3 au, denser inward; each Kirkwood gap emptied over its width
    const gapW = { "3:1": 0.03, "5:2": 0.025, "7:3": 0.015, "2:1": 0.05 };
    for (let i = 0; i < o.belt; i++) {
      let a;
      for (;;) {
        a = 2.1 + 1.2 * Math.pow(u(), 1.25);
        let keep = true;
        for (const g of KIRKWOOD) { const w = gapW[g.p + ":" + g.q]; if (Math.abs(a - g.a) < w && u() < 0.96) { keep = false; break; } }
        if (keep) break;
      }
      put(a, rayleigh(0.09), rayleigh(6.5 * DEG), TAU * u(), TAU * u(), TAU * u(), POP.BELT, sz());
    }
    // Hildas: 3:2 with Jupiter, ϖ = 3 λ_J − 2 λ + libration (λ = ϖ + M at the epoch)
    for (let i = 0; i < o.hilda; i++) {
      const a = HILDA_A + 0.03 * gauss(), lam = TAU * u(), varpi = 3 * lamJ - 2 * lam + 25 * DEG * gauss();
      const Om = TAU * u();
      put(a, 0.08 + 0.2 * u(), rayleigh(5 * DEG), Om, varpi - Om, lam - varpi, POP.HILDA, sz());
    }
    // Trojans: Jupiter's semi-major axis (same mean motion), mean longitude λ_J ± 60° with a spread; L4 a little richer
    for (let i = 0; i < o.trojan; i++) {
      const L4 = u() < 0.6, lam = lamJ + (L4 ? 60 : -60) * DEG + 14 * DEG * gauss(), Om = TAU * u(), varpi = TAU * u();
      put(JUPITER.a, rayleigh(0.06), rayleigh(11 * DEG), Om, varpi - Om, lam - varpi, POP.TROJAN, sz());
    }
    // Kuiper belt
    for (let i = 0; i < o.cold; i++) put(42.4 + 4.6 * u(), rayleigh(0.04), rayleigh(2 * DEG), TAU * u(), TAU * u(), TAU * u(), POP.COLD, sz());
    for (let i = 0; i < o.hot; i++) put(40 + 8 * u(), rayleigh(0.1), rayleigh(13 * DEG), TAU * u(), TAU * u(), TAU * u(), POP.HOT, sz());
    for (let i = 0; i < o.plutino; i++) {
      const a = PLUTINO_A + 0.15 * gauss(), lam = TAU * u(), varpi = 3 * lam - 2 * lamN - Math.PI + 40 * DEG * gauss(), Om = TAU * u();
      put(a, 0.1 + 0.2 * u(), rayleigh(10 * DEG), Om, varpi - Om, lam - varpi, POP.PLUTINO, sz());
    }
    for (let i = 0; i < o.scattered; i++) {
      const q = 30 + 8 * u(), a = 50 * Math.pow(4, u()), e = 1 - q / a;
      put(a, e, rayleigh(16 * DEG), TAU * u(), TAU * u(), TAU * u(), POP.SCATTERED, sz());
    }
    return { n: total, el, nn, pop, size, counts: o };
  }

  /* SKY-110: real orbits from assets/catalog/small-bodies.js (NASA/JPL SBDB), same shape as generate().
     Each group is sorted brightest first, so `keep` < 1 (phones) keeps the best-known fraction of every group. */
  function fromCatalogue(data, keep) {
    const bin = atob(data.b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const dv = new DataView(bytes.buffer);
    const want = [], named = new Map(data.names.map((r) => [r[0], r]));
    let start = 0;
    for (const id of ["belt", "tjn", "tno"]) {
      const n = data.groups[id], m = Math.round(n * (keep > 0 && keep < 1 ? keep : 1));
      for (let i = 0; i < m; i++) want.push([start + i, id]);
      start += n;
    }
    const total = want.length;
    const el = new Float32Array(total * 6), nn = new Float32Array(total), pop = new Uint8Array(total), size = new Float32Array(total);
    const list = [], tEpoch = (data.epochJD - 2451545) / 365.25, turn = TAU / 65536;
    want.forEach(([src, id], k) => {
      const p = src * 14, u = (o) => dv.getUint16(p + o, true);
      const a = data.aMin * Math.pow(data.aMax / data.aMin, u(0) / 65535), e = u(2) / 65535, inc = u(4) * turn, H = dv.getInt16(p + 12, true) / 100;
      const n = meanMotion(a);
      let M0 = (u(10) * turn - n * tEpoch) % TAU; if (M0 < 0) M0 += TAU;
      el.set([a, Math.min(0.95, e), inc, u(6) * turn, u(8) * turn, M0], k * 6);
      nn[k] = n;
      let P = POP.BELT;
      if (id === "tjn") P = POP.TROJAN;
      else if (id === "belt") P = a > 3.7 && a < 4.2 ? POP.HILDA : POP.BELT;
      else if (Math.abs(a - PLUTINO_A) < 0.4) P = POP.PLUTINO;
      else if (e > 0.24 || a > 50) P = POP.SCATTERED;
      else P = a > 42 && a < 47.5 && inc < 5 * DEG ? POP.COLD : POP.HOT;
      pop[k] = P;
      // drawn size from the absolute magnitude H (lower H = bigger), relative 0.5–3 as in generate()
      const Href = id === "tno" ? 7 : id === "tjn" ? 13 : 15;
      size[k] = Math.min(3, Math.max(0.5, 0.5 * Math.pow(10, (Href - H) / 10)));
      const nm = named.get(src);
      if (nm) list.push({ idx: k, name: nm[1], number: nm[2], H, group: id, a, e: el[k * 6 + 1], i: inc / DEG });
    });
    return { n: total, el, nn, pop, size, named: list, source: data.source, epochJD: data.epochJD };
  }

  /* heliocentric J2000 ecliptic position (au) after t years from J2000 (two-body Kepler). Same maths as the GPU. */
  function position(el, nn, idx, tYr, out) {
    const a = el[idx * 6], e = el[idx * 6 + 1], inc = el[idx * 6 + 2], Om = el[idx * 6 + 3], w = el[idx * 6 + 4], M0 = el[idx * 6 + 5];
    const M = M0 + nn[idx] * tYr;
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cO = Math.cos(Om), sO = Math.sin(Om), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
    out = out || [0, 0, 0];
    out[0] = (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp;
    out[1] = (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp;
    out[2] = (sw * si) * xp + (cw * si) * yp;
    return out;
  }
  /* Jupiter's / Neptune's mean longitude (rad) t years after J2000, from the same mean elements */
  function meanLongitude(planet, tYr) { const P = planet === "Neptune" ? NEPTUNE : JUPITER; return P.L * DEG + meanMotion(P.a) * tYr; }
  function yearsSinceJ2000(ms) { return (ms - Date.UTC(2000, 0, 1, 12)) / (365.25 * 864e5); }

  const api = { generate, fromCatalogue, position, resonanceA, meanMotion, meanLongitude, yearsSinceJ2000, KIRKWOOD, HILDA_A, PLUTINO_A, JUPITER, NEPTUNE, POP };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkySmallBodies = api;
})(typeof window !== "undefined" ? window : globalThis);

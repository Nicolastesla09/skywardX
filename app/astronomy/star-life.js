/* SkyStarLife (SKY-041): how a star is born, how long each stage lasts and how it ends.
   - Stage durations: Hurley, Pols & Tout 2000, MNRAS 315, 543 (astro-ph/0001295) "SSE" fits: eqs. 4-7 (t_BGB, t_MS),
     eq. 57 (core-helium burning, M >= M_HeF branch; low masses: the b39 term with the paper's continuity factor),
     Table 1 (giant-branch time (t_HeI - t_BGB) / t_BGB, log-log interpolation). Coefficients from the paper's appendix,
     zeta = log10(Z / 0.02); default Z = 0.02. Valid for 0.1-100 Msun.
   - Pre-main sequence: Kelvin-Helmholtz time G M^2 / (R L) = 3.14e7 yr * M^2 / (R L) in solar units.
   - Luminosity / radius: textbook mass-luminosity relation and R = M^0.8 describe a star part-way along its main
     sequence (the Sun today); at the ZAMS a star is ~30 % fainter and ~10 % smaller (the young Sun: 0.7 Lsun), and it
     brightens geometrically to L_TMS (eq. 8). The L, R, T path after the main sequence (stateAt) is illustrative only.
   - End states by initial mass (approximate boundaries; rotation, binarity and metallicity move them); white-dwarf
     masses from the Cummings et al. 2018 (ApJ 866, 21) initial-final mass relation.
   - Curated stars carry published mass / age / stage with their source. Other stars get a mass estimate only when they
     are A-K dwarfs with an absolute magnitude; never an age.
   Pure: module.exports under node, window.SkyStarLife in the browser. Times in years. */
(function (global) {
  "use strict";

  const poly = (c, z) => c.reduce((s, k, i) => s + k * Math.pow(z, i), 0);
  const A = {
    a1: [1.593890e3, 2.053038e3, 1.231226e3, 2.327785e2],
    a2: [2.706708e3, 1.483131e3, 5.772723e2, 7.411230e1],
    a3: [1.466143e2, -1.048442e2, -6.795374e1, -1.391127e1],
    a4: [4.141960e-2, 4.564888e-2, 2.958542e-2, 5.571483e-3],
    a5: [3.426349e-1],
    a6: [1.949814e1, 1.758178, -6.008212, -4.470533],
    a7: [4.903830],
    a8: [5.212154e-2, 3.166411e-2, -2.750074e-3, -2.271549e-3],
    a9: [1.312179, -3.294936e-1, 9.231860e-2, 2.610989e-2],
    a10: [8.073972e-1],
    a11p: [1.031538, -2.434480e-1, 7.732821, 6.460705, 1.374484],
    a12p: [1.043715, -1.577474, -5.168234, -5.596506, -1.299394],
    a13: [7.859573e2, -8.542048, -2.642511e1, -9.585707],
    a14: [3.858911e3, 2.459681e3, -7.630093e1, -3.486057e2, -4.861703e1],
    a15: [2.888720e2, 2.952979e2, 1.850341e2, 3.797254e1],
    a16: [7.196580, 5.613746e-1, 3.805871e-1, 8.398728e-2],
    b39: [1.314955e2, 2.009258e1, -5.143082e-1, -1.379140],
    b41p: [2.327037, 2.403445, 1.208407, 2.087263e-1],
    b42: [1.997378, -8.126205e-1],
    b43: [1.079113e-1, 1.762409e-2, 1.096601e-2, 3.058818e-3],
    b44p: [2.327409, 6.901582e-1, -2.158431e-1, -1.084117e-1],
  };
  const zetaOf = (Z) => Math.log10((Z || 0.02) / 0.02);
  const c = (k, Z) => poly(A[k], zetaOf(Z));
  const MYR = 1e6;
  const AGE_UNIVERSE = 13.8e9;

  function mHeF(Z) { const z = zetaOf(Z); return 1.995 + 0.25 * z + 0.087 * z * z; }
  /* eq. 4 (Myr in the paper) */
  function tBGByr(M, Z) {
    return MYR * (c("a1", Z) + c("a2", Z) * Math.pow(M, 4) + c("a3", Z) * Math.pow(M, 5.5) + Math.pow(M, 7)) /
      (c("a4", Z) * M * M + c("a5", Z) * Math.pow(M, 7));
  }
  /* eqs. 5-7 */
  function tMSyr(M, Z) {
    const z = zetaOf(Z);
    const x = Math.max(0.95, Math.min(0.95 - 0.03 * (z + 0.30103), 0.99));
    const mu = Math.max(0.5, 1 - 0.01 * Math.max(c("a6", Z) / Math.pow(M, c("a7", Z)), c("a8", Z) + c("a9", Z) / Math.pow(M, c("a10", Z))));
    return Math.max(mu, x) * tBGByr(M, Z);
  }
  function tHeHigh(M, Z) {
    const b42 = c("b42", Z), b41 = Math.pow(c("b41p", Z), b42), b43 = c("b43", Z), b44 = Math.pow(c("b44p", Z), 5);
    return tBGByr(M, Z) * (b41 * Math.pow(M, b42) + b43 * Math.pow(M, 5)) / (b44 + Math.pow(M, 5));
  }
  /* eq. 57: M >= M_HeF as in the paper; below, b39 x [1 + a4 exp(15 (M - M_HeF))] (the core-mass term is dropped) */
  function tHeyr(M, Z) {
    const mf = mHeF(Z);
    if (M >= mf) return tHeHigh(M, Z);
    const b39 = c("b39", Z) * MYR, a4 = (tHeHigh(mf, Z) - b39) / b39;
    return b39 * (1 + a4 * Math.exp(15 * (M - mf)));
  }
  /* Table 1: (t_HeI - t_BGB) / t_BGB at 1, 2, 5 Msun */
  function giantRatio(M) {
    const T = [[1, 6.4e-2], [2, 2.0e-2], [5, 2.4e-3]];
    if (M <= 1) return T[0][1];
    if (M >= 5) return T[2][1];
    const i = M < 2 ? 0 : 1, [m0, r0] = T[i], [m1, r1] = T[i + 1];
    const k = Math.log(M / m0) / Math.log(m1 / m0);
    return Math.exp(Math.log(r0) + k * (Math.log(r1) - Math.log(r0)));
  }
  function lZams(M) {
    if (M < 0.43) return 0.23 * Math.pow(M, 2.3);
    if (M < 2) return Math.pow(M, 4);
    if (M < 55) return 1.4 * Math.pow(M, 3.5);
    return 32000 * M;
  }
  const rZams = (M) => Math.pow(M, 0.8);
  const teff = (L, R) => 5772 * Math.pow(L / (R * R), 0.25);
  function tKHyr(M) { return 3.14e7 * M * M / (rZams(M) * lZams(M)); }
  /* eq. 8: luminosity at the end of the main sequence */
  function lTMS(M, Z) {
    const a14 = c("a14", Z), a11 = c("a11p", Z) * a14, a12 = c("a12p", Z) * a14, a13 = c("a13", Z), a15 = c("a15", Z), a16 = c("a16", Z);
    return (a11 * Math.pow(M, 3) + a12 * Math.pow(M, 4) + a13 * Math.pow(M, a16 + 1.8)) / (a14 + a15 * Math.pow(M, 5) + Math.pow(M, a16));
  }
  /* Cummings et al. 2018 IFMR (MIST-based), extended linearly below 0.83 Msun */
  function wdMass(M) {
    if (M < 2.85) return 0.080 * M + 0.489;
    if (M < 3.60) return 0.187 * M + 0.184;
    return 0.107 * M + 0.471;
  }
  function fateOf(M) {
    if (M < 0.08) return { key: "brown_dwarf", remnantSun: null };
    if (M < 0.5) return { key: "he_wd", remnantSun: null };
    if (M < 8) return { key: "co_wd", remnantSun: Math.round(wdMass(M) * 1000) / 1000 };
    if (M < 20) return { key: "ns", remnantSun: 1.4 };
    if (M < 40) return { key: "ns_or_bh", remnantSun: null };
    return { key: "bh", remnantSun: null };
  }
  /* peak brightness of a type II-P supernova (M_V ~ -16.7 +- 1) at distance d (pc) */
  function snPeakMag(dPc) {
    const mag = -16.7 + 5 * Math.log10(dPc / 10);
    return { mag, lo: mag - 1, hi: mag + 1 };
  }

  const DISPLAY = { pms: 1, ms: 3, hg: 0.6, giant: 1, heb: 1.2 };
  function lifeOf(M, Z) {
    const stages = [], push = (key, dur) => { const s = stages.length ? stages[stages.length - 1] : null; stages.push({ key, start: s ? s.start + s.dur : 0, dur, w: DISPLAY[key] }); };
    const tms = tMSyr(M, Z), tbgb = tBGByr(M, Z);
    push("pms", tKHyr(M));
    push("ms", tms);
    if (M >= 0.5) {   // below ~0.5 Msun (fully convective) helium never ignites: straight to a helium white dwarf
      push("hg", tbgb - tms);
      if (M < mHeF(Z)) push("giant", giantRatio(M) * tbgb);
      push("heb", tHeyr(M, Z));
    }
    const last = stages[stages.length - 1];
    const L0 = 0.7 * lZams(M), R0 = 0.9 * rZams(M);
    return { M, Z: Z || 0.02, stages, total: last.start + last.dur, fate: fateOf(M), L0, R0, T0: teff(L0, R0), Ltms: lTMS(M, Z), lowMass: M < mHeF(Z), outlivesUniverse: tms > AGE_UNIVERSE };
  }
  function stageAt(life, t) {
    for (let i = 0; i < life.stages.length; i++) { const s = life.stages[i]; if (t < s.start + s.dur) return s; }
    return { key: "end", start: life.total, dur: 0 };
  }
  /* illustrative L (Lsun), R (Rsun), T (K) at age t */
  function stateAt(life, t) {
    const s = stageAt(life, t), k = s.dur > 0 ? Math.max(0, Math.min(1, (t - s.start) / s.dur)) : 1;
    const lerp = (a, b) => a + (b - a) * k, fromLT = (L, T) => ({ L, T, R: Math.sqrt(L) / Math.pow(T / 5772, 2) });
    const { L0, R0, T0, Ltms } = life, Lb = Ltms * 1.2;
    let o;
    switch (s.key) {
      case "pms": { const R = R0 * (1 + 7 * (1 - k) * (1 - k)), T = T0 < 4000 ? T0 : lerp(4000, T0); o = { R, T, L: R * R * Math.pow(T / 5772, 4) }; break; }
      case "ms": o = fromLT(L0 * Math.pow(Math.max(Ltms, L0) / L0, k), lerp(T0, T0 * 1.04)); break;
      case "hg": o = fromLT(lerp(Ltms, Lb), Math.min(T0 * 1.04, lerp(T0 * 1.04, life.lowMass ? 4500 : 4000))); break;
      case "giant": o = fromLT(lerp(Lb, Math.max(Lb, 2500)), lerp(4500, 3300)); break;
      case "heb":
        if (life.lowMass) o = k < 0.8 ? fromLT(50, 4800) : fromLT(50 + (3000 - 50) * (k - 0.8) / 0.2, 4800 - 1500 * (k - 0.8) / 0.2);
        else o = fromLT(lerp(Ltms * 1.5, Ltms * 2.2), lerp(4000, 3500));
        break;
      default: o = { L: 0, R: 0, T: 0 };
    }
    return Object.assign({ stage: s.key, k }, o);
  }

  /* curated stars: published values only */
  const CURATED = {
    Sun: { mass: 1, massLo: 1, massHi: 1, ageYr: 4.567e9, phase: "ms", distPc: 4.848e-6, src: "Bouvier & Wadhwa 2010 (age of the oldest meteorite grains)" },
    Betelgeuse: { mass: 17.75, massLo: 16.5, massHi: 19, ageYr: 8.25e6, ageLo: 8.0e6, ageHi: 8.5e6, phase: "heb", distPc: 168, collapseInYr: 1e5, src: "Joyce et al. 2020, ApJ 902, 63" },
    Sirius: { mass: 2.063, massLo: 2.040, massHi: 2.086, ageYr: 2.42e8, ageLo: 2.04e8, ageHi: 2.80e8, phase: "ms", distPc: 2.64, src: "Bond et al. 2017, ApJ 840, 70" },
    Vega: { mass: 2.15, massLo: 2.09, massHi: 2.21, ageYr: 4.55e8, ageLo: 4.42e8, ageHi: 4.68e8, phase: "ms", distPc: 7.68, src: "Yoon et al. 2010, ApJ 708, 71" },
    Proxima: { mass: 0.122, massLo: 0.122, massHi: 0.122, ageYr: 4.85e9, phase: "ms", distPc: 1.30, src: "Kervella et al. 2017 (mass); Thévenin et al. 2002 (age of the α Centauri system)" },
    Arcturus: { mass: 1.08, massLo: 1.02, massHi: 1.14, ageYr: 7.1e9, ageLo: 5.9e9, ageHi: 8.6e9, phase: "giant", distPc: 11.26, src: "Ramírez & Allende Prieto 2011, ApJ 743, 135" },
    Aldebaran: { mass: 1.16, massLo: 1.09, massHi: 1.23, ageYr: 6.4e9, ageLo: 5.3e9, ageHi: 7.8e9, phase: "giant", distPc: 20.4, src: "Hatzes et al. 2015, A&A 580, A31" },
    Polaris: { mass: 5.4, massLo: 4.4, massHi: 6.4, ageYr: null, phase: null, distPc: 133, src: "Evans et al. 2018, ApJ 863, 187 (mass; its age is not measured)" },
  };
  const BC = { A: -0.2, F: -0.05, G: -0.07, K: -0.4 };
  function massFromL(L) {
    if (L < 0.034) return Math.pow(L / 0.23, 1 / 2.3);
    if (L < 16) return Math.pow(L, 0.25);
    return Math.pow(L / 1.4, 1 / 3.5);
  }
  function profileFor(obj) {
    if (!obj) return { kind: "none", reason: "no_data" };
    const cu = CURATED[obj.id];
    if (cu) return Object.assign({ kind: "measured", ageLo: null, ageHi: null }, cu);
    const m = typeof obj.spect === "string" ? /^([AFGK])[0-9.]*\s*V(?!I)/.exec(obj.spect) : null;
    if (!m || !Number.isFinite(obj.absmag)) return { kind: "none", reason: "not_dwarf" };
    const L = Math.pow(10, 0.4 * (4.74 - (obj.absmag + BC[m[1]])));
    const mass = Math.round(massFromL(L) * 100) / 100;
    return { kind: "estimated", mass, massLo: Math.round(mass * 85) / 100, massHi: Math.round(mass * 115) / 100, ageYr: null, ageLo: null, ageHi: null, phase: null, distPc: null, src: "" };
  }

  const api = { tBGByr, tMSyr, tHeyr, tKHyr, lTMS, giantRatio, mHeF, lZams, rZams, teff, wdMass, fateOf, snPeakMag, lifeOf, stageAt, stateAt, profileFor, CURATED, AGE_UNIVERSE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyStarLife = api;
})(typeof window !== "undefined" ? window : globalThis);

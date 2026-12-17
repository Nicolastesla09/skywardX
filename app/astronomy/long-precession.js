/* SkyLtp (SKY-057): Earth's axes over tens of thousands of years.
   Long-term precession of Vondrák, Capitaine & Wallace 2011 (A&A 534, A22; erratum A&A 541, C1, 2012), valid for
   ±200,000 years, ported from ERFA's eraLtpecl / eraLtpequ (BSD-3-Clause, derived with permission from the IAU SOFA
   library; see assets/LIVE_DATA_CREDITS.md). Mean poles only: nutation (≤ 0.005°) is left out.
   Vectors are unit vectors in the J2000 mean equator frame (EQJ) unless named Ecl (ecliptic J2000).
   Pole-star candidates: J2000 positions and Hipparcos proper motions (mas/yr), rounded; motion applied linearly,
   good to a fraction of a degree over these spans (Vega, the fastest, moves about 1° in 12,000 years).
   Pure: module.exports under node, window.SkyLtp in the browser. */
(function (global) {
  "use strict";

  const DAS2R = Math.PI / (180 * 3600);
  const D2PI = 2 * Math.PI;
  const RAD = 180 / Math.PI;
  const EPS0 = 84381.406 * DAS2R;               // obliquity at J2000
  const CO = Math.cos(EPS0), SO = Math.sin(EPS0);
  const NEAR_DEG = 6;                            // a bright star this close to the pole counts as the pole star
  const YEAR_MIN = -200000, YEAR_MAX = 200000;

  // eraLtpecl: ecliptic pole
  const PQPOL = [[5851.607687, -0.1189000, -0.00028913, 0.000000101], [-1600.886300, 1.1689818, -0.00000020, -0.000000437]];
  const PQPER = [
    [708.15, -5486.751211, -684.661560, 667.666730, -5523.863691],
    [2309.00, -17.127623, 2446.283880, -2354.886252, -549.747450],
    [1620.00, -617.517403, 399.671049, -428.152441, -310.998056],
    [492.20, 413.442940, -356.652376, 376.202861, 421.535876],
    [1183.00, 78.614193, -186.387003, 184.778874, -36.776172],
    [622.00, -180.732815, -316.800070, 335.321713, -145.278396],
    [882.00, -87.676083, 198.296701, -185.138669, -34.744450],
    [547.00, 46.140315, 101.135679, -120.972830, 22.885731],
  ];
  // eraLtpequ: equator pole
  const XYPOL = [[5453.282155, 0.4252841, -0.00037173, -0.000000152], [-73750.930350, -0.7675452, -0.00018725, 0.000000231]];
  const XYPER = [
    [256.75, -819.940624, 75004.344875, 81491.287984, 1558.515853],
    [708.15, -8444.676815, 624.033993, 787.163481, 7774.939698],
    [274.20, 2600.009459, 1251.136893, 1251.296102, -2219.534038],
    [241.45, 2755.175630, -1102.212834, -1257.950837, -2523.969396],
    [2309.00, -167.659835, -2660.664980, -2966.799730, 247.850422],
    [492.20, 871.855056, 699.291817, 639.744522, -846.485643],
    [396.10, 44.769698, 153.167220, 131.600209, -1393.124055],
    [288.90, -512.313065, -950.865637, -445.040117, 368.526116],
    [231.10, -819.415595, 499.754645, 584.522874, 749.045012],
    [1610.00, -538.071099, -145.188210, -89.756563, 444.704518],
    [620.00, -189.793622, 558.116553, 524.429630, 235.934465],
    [157.87, -402.922932, -23.923029, -13.549067, 374.049623],
    [220.30, 179.516345, -165.405086, -210.157124, -171.330180],
    [1200.00, -9.814756, 9.344131, -44.919798, -22.899655],
  ];

  function series(epj, POL, PER) {
    const t = (epj - 2000) / 100;
    let a = 0, b = 0;
    const w = D2PI * t;
    for (let i = 0; i < PER.length; i++) {
      const x = w / PER[i][0], s = Math.sin(x), c = Math.cos(x);
      a += c * PER[i][1] + s * PER[i][3];
      b += c * PER[i][2] + s * PER[i][4];
    }
    let p = 1;
    for (let i = 0; i < 4; i++) { a += POL[0][i] * p; b += POL[1][i] * p; p *= t; }
    return [a * DAS2R, b * DAS2R];
  }
  /* ecliptic pole of date (EQJ) */
  function eclPole(epj) {
    const [p, q] = series(epj, PQPOL, PQPER);
    const w = Math.sqrt(Math.max(0, 1 - p * p - q * q));
    return [p, -q * CO - w * SO, -q * SO + w * CO];
  }
  /* mean north celestial pole of date (EQJ) */
  function equPole(epj) {
    const [x, y] = series(epj, XYPOL, XYPER);
    return [x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))];
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const angDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * RAD;
  /* obliquity of date (deg): the angle between the two poles */
  const obliquity = (epj) => angDeg(equPole(epj), eclPole(epj));
  const toEcl = (v) => [v[0], CO * v[1] + SO * v[2], -SO * v[1] + CO * v[2]];
  /* the two axes as the Universe map draws them (ecliptic J2000): spin = north pole, prec = ecliptic pole of date */
  function eclAxes(epj) {
    const e = eclPole(epj), q = equPole(epj);
    return { spin: toEcl(q), prec: toEcl(e), obl: angDeg(q, e) };
  }

  // id, vi, en, RA, Dec (J2000 deg), V mag, pmRA*cosδ, pmDec (mas/yr)
  const STARS = [
    ["Polaris", "Sao Bắc Cực (Polaris)", "Polaris", 37.9546, 89.2641, 1.98, 44.5, -11.9],
    ["Kochab", "Kochab (β Tiểu Hùng)", "Kochab", 222.6764, 74.1555, 2.08, -32.3, 11.9],
    ["Thuban", "Hữu Khu (Thuban)", "Thuban", 211.0973, 64.3758, 3.67, -56.5, 17.2],
    ["Edasich", "Edasich (ι Thiên Long)", "Edasich", 231.2324, 58.9661, 3.29, -8.6, 17.4],
    ["Eltanin", "Eltanin (γ Thiên Long)", "Eltanin", 269.1516, 51.4889, 2.23, -8.5, -23.1],
    ["Rastaban", "Rastaban (β Thiên Long)", "Rastaban", 262.6082, 52.3014, 2.79, -15.6, 11.6],
    ["Vega", "Chức Nữ (Vega)", "Vega", 279.2347, 38.7837, 0.03, 200.9, 286.2],
    ["Deneb", "Thiên Tân Tứ (Deneb)", "Deneb", 310.3580, 45.2803, 1.25, 2.0, 1.9],
    ["DeltaCyg", "δ Thiên Nga", "Delta Cygni", 296.2437, 45.1308, 2.87, 44.0, 48.7],
    ["Alderamin", "Alderamin (α Tiên Vương)", "Alderamin", 319.6449, 62.5856, 2.45, 149.9, 48.3],
    ["Alfirk", "Alfirk (β Tiên Vương)", "Alfirk", 322.1650, 70.5607, 3.23, 12.6, 8.1],
    ["Errai", "Errai (γ Tiên Vương)", "Errai", 354.8366, 77.6323, 3.21, -65.4, 116.4],
    ["Dubhe", "Dubhe (α Đại Hùng)", "Dubhe", 165.9320, 61.7510, 1.79, -134.1, -34.7],
    ["Caph", "Caph (β Tiên Hậu)", "Caph", 2.2945, 59.1498, 2.27, 523.4, -180.4],
  ];
  const MAS2DEG = 1 / 3600000;
  function starVec(s, epj) {
    const dy = epj - 2000;
    const dec = s[4] + s[7] * dy * MAS2DEG;
    const cd = Math.max(0.02, Math.cos(s[4] / RAD));
    const ra = s[3] + (s[6] * dy * MAS2DEG) / cd;
    const r = ra / RAD, d = Math.max(-89.999, Math.min(89.999, dec)) / RAD;
    return [Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)];
  }
  /* the bright star nearest the north celestial pole in that year: {id, vi, en, mag, sepDeg, near} */
  function poleStar(epj) {
    const P = equPole(epj);
    let best = null;
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i], d = angDeg(starVec(s, epj), P);
      if (!best || d < best.sepDeg) best = { id: s[0], vi: s[1], en: s[2], mag: s[5], sepDeg: d };
    }
    best.near = best.sepDeg <= NEAR_DEG;
    return best;
  }
  const epochOf = (ms) => 2000 + (ms - 946728000000) / (365.25 * 86400000);
  const clampYear = (y) => Math.max(YEAR_MIN, Math.min(YEAR_MAX, y));

  const api = { eclPole, equPole, obliquity, eclAxes, poleStar, epochOf, clampYear, STARS, NEAR_DEG, YEAR_MIN, YEAR_MAX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyLtp = api;
})(typeof window !== "undefined" ? window : globalThis);

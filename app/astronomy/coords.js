/* Sky coordinates (SKY-026). Catalog stars, DSOs, planets (Astronomy Engine EQJ) and the Milky Way
   texture are all J2000; the observer's horizon frame is built from mean sidereal time of date.
   precessionMatrix() (IAU 1976, Lieske) carries J2000 vectors to the mean equator of date so both
   sides use the same frame. Nutation (< 20") and aberration (20") are left out on purpose. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyCoords = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DEG = Math.PI / 180;
  const ARCSEC = DEG / 3600;
  const mod360 = x => ((x % 360) + 360) % 360;

  /* Row-major 3x3: v_date = P * v_J2000 */
  function precessionMatrix(jd) {
    const T = (jd - 2451545.0) / 36525;
    const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T * T * T) * ARCSEC;
    const z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T * T * T) * ARCSEC;
    const theta = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T * T * T) * ARCSEC;
    const cz = Math.cos(zeta), sz = Math.sin(zeta);
    const cZ = Math.cos(z), sZ = Math.sin(z);
    const ct = Math.cos(theta), st = Math.sin(theta);
    return [
      cz * ct * cZ - sz * sZ, -sz * ct * cZ - cz * sZ, -st * cZ,
      cz * ct * sZ + sz * cZ, -sz * ct * sZ + cz * cZ, -st * sZ,
      cz * st, -sz * st, ct,
    ];
  }

  function applyMatrix(M, v) {
    return [
      M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
      M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
      M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
    ];
  }

  /* The same rotation in sky-webgl's local axes (x = X, y = Z toward the pole, z = Y). */
  function localAxesMatrix(P) {
    const s = [0, 2, 1];
    const L = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) L[i * 3 + j] = P[s[i] * 3 + s[j]];
    return L;
  }

  /* Greenwich mean sidereal time + east longitude, degrees (UTC used for UT1). */
  function localSiderealDeg(jd, lonDeg) {
    const d = jd - 2451545.0;
    return mod360(280.46061837 + 360.98564736629 * d + lonDeg);
  }

  function precessRaDec(raDeg, decDeg, P) {
    const r = raDeg * DEG, d = decDeg * DEG, cd = Math.cos(d);
    const v = applyMatrix(P, [cd * Math.cos(r), cd * Math.sin(r), Math.sin(d)]);
    return { ra: mod360(Math.atan2(v[1], v[0]) / DEG), dec: Math.asin(Math.max(-1, Math.min(1, v[2]))) / DEG };
  }

  /* J2000 RA/Dec -> horizon. Without P the input is taken as already of-date. */
  function raDecToAltAz(raDeg, decDeg, lstDeg, latDeg, P) {
    if (P) {
      const p = precessRaDec(raDeg, decDeg, P);
      raDeg = p.ra; decDeg = p.dec;
    }
    const ha = (lstDeg - raDeg) * DEG;
    const dec = decDeg * DEG;
    const lat = latDeg * DEG;
    const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    const cosAlt = Math.max(1e-6, Math.cos(alt));
    const cosAz = (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (cosAlt * Math.cos(lat));
    let az = Math.acos(Math.max(-1, Math.min(1, cosAz))) / DEG;
    if (Math.sin(ha) > 0) az = 360 - az;
    return { az: mod360(az), alt: alt / DEG };
  }

  return { precessionMatrix, applyMatrix, localAxesMatrix, localSiderealDeg, precessRaDec, raDecToAltAz };
});

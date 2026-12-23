/* SkyEpochVec (SKY-133b): unit vectors of a whole catalogue at another epoch.
   The same steps as getApparentRaDecAtEpoch in index.html (proper motion, then precession as a turn in ecliptic
   longitude), but the precession is one rotation matrix per epoch instead of a round trip of trigonometry per star.
   prepare(n, get) once per catalogue (get(i) -> {ra, dec, pmRA, pmDec}); at(prep, yearOffset, out) every frame.
   Pure: module.exports under node, window.SkyEpochVec in the browser. */
(function (global) {
  "use strict";
  const DEG = Math.PI / 180, EPS = 23.4393 * DEG, TURN_PER_YEAR = (2 * Math.PI) / 25772;

  function put(out, i, ra, dec) {
    const r = ra * DEG, d = dec * DEG, cd = Math.cos(d);
    out[i * 3] = cd * Math.cos(r); out[i * 3 + 1] = cd * Math.sin(r); out[i * 3 + 2] = Math.sin(d);
  }

  function prepare(n, get) {
    const base = new Float64Array(n * 3), moving = [];
    for (let i = 0; i < n; i++) {
      const s = get(i);
      put(base, i, s.ra, s.dec);
      if (s.pmRA || s.pmDec) moving.push({ i, ra: s.ra, dec: s.dec, pmRA: s.pmRA || 0, pmDec: s.pmDec || 0 });
    }
    return { n, base, moving, shifted: moving.length ? new Float64Array(n * 3) : null };
  }

  function at(prep, yearOffset, out) {
    let from = prep.base;
    if (prep.moving.length && yearOffset) {
      from = prep.shifted;
      from.set(prep.base);
      for (const s of prep.moving) {
        const cosD = Math.max(0.15, Math.cos(s.dec * DEG));
        const ra = s.ra + (s.pmRA * yearOffset) / (3600000 * cosD);
        const dec = Math.max(-89.8, Math.min(89.8, s.dec + (s.pmDec * yearOffset) / 3600000));
        put(from, s.i, ((ra % 360) + 360) % 360, dec);
      }
    }
    // equator -> ecliptic (about x), turn by dLon about the ecliptic pole, and back
    const a = TURN_PER_YEAR * yearOffset, c = Math.cos(a), s = Math.sin(a), ce = Math.cos(EPS), se = Math.sin(EPS);
    const m00 = c, m01 = -s * ce, m02 = -s * se;
    const m10 = ce * s, m11 = ce * c * ce + se * se, m12 = ce * c * se - se * ce;
    const m20 = se * s, m21 = se * c * ce - ce * se, m22 = se * c * se + ce * ce;
    for (let k = 0, end = prep.n * 3; k < end; k += 3) {
      const x = from[k], y = from[k + 1], z = from[k + 2];
      out[k] = m00 * x + m01 * y + m02 * z;
      out[k + 1] = m10 * x + m11 * y + m12 * z;
      out[k + 2] = m20 * x + m21 * y + m22 * z;
    }
    return out;
  }

  const api = { prepare, at };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyEpochVec = api;
})(typeof window !== "undefined" ? window : globalThis);

/* SkyTonight (SKY-039): tonight's sky for one place, computed on the device with the vendored Astronomy Engine.
   - Night = civil dusk to civil dawn (Sun at −6°); "fully dark" = Sun below −18°.
   - A planet counts as up when it is at least 10° high during that night (10-minute samples).
   - Polar night / midnight sun are decided by the horizon: no sunrise and no sunset within a day either side.
   Times in and out are UTC milliseconds. No Date object is handed to Astronomy Engine (it checks instanceof Date
   against its own realm), so times cross over as days since J2000.
   Pure: module.exports under node, window.SkyTonight in the browser. */
(function (global) {
  "use strict";

  const J2000_MS = 946728000000;
  const DAY = 86400000;
  const STEP = 600000;               // 10 min
  const MIN_ALT = 10;                // deg
  const PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
  const PHASE_KEYS = ["new", "waxingCrescent", "firstQuarter", "waxingGibbous", "full", "waningGibbous", "lastQuarter", "waningCrescent"];
  const DIRS8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

  // Named phases (new, quarters, full) only within ±6° of the exact phase (about half a day); between them,
  // crescent or gibbous. phaseDeg is Astronomy.MoonPhase: 0 new, 90 first quarter, 180 full, 270 last quarter.
  function phaseKeyOf(phaseDeg) {
    const d = ((phaseDeg % 360) + 360) % 360;
    const exact = [[0, "new"], [90, "firstQuarter"], [180, "full"], [270, "lastQuarter"], [360, "new"]];
    for (const [c, k] of exact) if (Math.abs(d - c) <= 6) return k;
    if (d < 90) return "waxingCrescent";
    if (d < 180) return "waxingGibbous";
    if (d < 270) return "waningGibbous";
    return "waningCrescent";
  }

  const toTime = (A, ms) => A.MakeTime((ms - J2000_MS) / DAY);
  const toMs = (t) => (t ? Math.round(t.ut * DAY + J2000_MS) : null);

  function altAz(A, obs, body, ms) {
    const t = toTime(A, ms);
    const eq = A.Equator(body, t, obs, true, true);
    const h = A.Horizon(t, obs, eq.ra, eq.dec, "normal");
    return { alt: h.altitude, az: h.azimuth };
  }
  // next crossing of `alt` by the Sun after ms (direction −1 descending, +1 ascending), within limitDays
  function sunCross(A, obs, dir, ms, limitDays, alt) {
    const t = alt == null
      ? A.SearchRiseSet("Sun", obs, dir, toTime(A, ms), limitDays)
      : A.SearchAltitude("Sun", obs, dir, toTime(A, ms), limitDays, alt);
    return toMs(t);
  }

  /* SKY-141: where a body is at this moment (never cached), with the Sun's height so callers know whether it is dark.
     bestAlt / bestAz / dir8 in tonight() describe the night's highest point, not "now". */
  function nowAt(A, observer, id, ms) {
    const obs = new A.Observer(observer.lat, observer.lon, 0);
    const h = altAz(A, obs, id, ms);
    return { alt: h.alt, az: h.az, dir8: DIRS8[Math.round(h.az / 45) % 8], sunAlt: altAz(A, obs, "Sun", ms).alt };
  }

  function tonight(A, observer, nowMs) {
    const obs = new A.Observer(observer.lat, observer.lon, 0);
    const sunNow = altAz(A, obs, "Sun", nowMs).alt;

    // polar: no sunrise and no sunset within a day either side
    const anyHorizon = sunCross(A, obs, +1, nowMs - DAY, 2) != null || sunCross(A, obs, -1, nowMs - DAY, 2) != null;
    const polar = anyHorizon ? null : sunNow < 0 ? "night" : "day";

    // which night: the one in progress if the Sun is already below −6°, else the coming one
    let duskCivil = null;
    if (sunNow < -6) {
      // last descending −6° crossing before now
      let from = nowMs - DAY, found = null;
      for (let k = 0; k < 3; k++) {
        const c = sunCross(A, obs, -1, from, 1, -6);
        if (c == null || c > nowMs) break;
        found = c; from = c + 60000;
      }
      duskCivil = found;
    } else {
      duskCivil = sunCross(A, obs, -1, nowMs, 2, -6);
    }
    const dawnCivil = duskCivil != null ? sunCross(A, obs, +1, duskCivil, 2, -6) : null;

    let winFrom = null, winTo = null;
    if (duskCivil != null && dawnCivil != null) { winFrom = duskCivil; winTo = dawnCivil; }
    else if (sunNow < -6 && duskCivil == null && sunCross(A, obs, +1, nowMs, 2, -6) == null) { winFrom = nowMs; winTo = nowMs + DAY; }

    const anchor = duskCivil != null ? duskCivil : nowMs;
    let sunset = null, sunrise = null, darkStart = null, darkEnd = null;
    if (polar == null) {
      // the sunset that ends this day: last one at or before civil dusk
      sunset = sunCross(A, obs, -1, anchor - DAY / 2, 1);
      if (sunset != null && sunset > anchor) sunset = null;
      sunrise = sunCross(A, obs, +1, anchor, 1);
    }
    if (winFrom != null && duskCivil != null) {
      darkStart = sunCross(A, obs, -1, duskCivil, 1, -18);
      if (darkStart != null && darkStart > winTo) darkStart = null;
      darkEnd = darkStart != null ? sunCross(A, obs, +1, darkStart, 1, -18) : null;
      if (darkEnd != null && darkEnd > winTo) darkEnd = null;
    }

    const planets = [];
    if (winFrom != null) {
      for (const id of PLANETS) {
        let from = null, to = null, best = null;
        for (let ms = winFrom; ms <= winTo; ms += STEP) {
          const h = altAz(A, obs, id, ms);
          if (h.alt >= MIN_ALT) {
            if (from == null) from = ms;
            to = ms;
            if (!best || h.alt > best.alt) best = { alt: h.alt, az: h.az, ms };
          }
        }
        if (from == null) continue;
        const mag = A.Illumination(id, toTime(A, best.ms)).mag;
        planets.push({
          id, from, to, peakAt: best.ms,
          bestAlt: Math.round(best.alt), bestAz: Math.round(best.az) % 360,
          dir8: DIRS8[Math.round(best.az / 45) % 8],
          mag: Math.round(mag * 10) / 10,
        });
      }
      planets.sort((a, b) => a.from - b.from);
    }

    const tNow = toTime(A, nowMs);
    const phaseDeg = A.MoonPhase(tNow);
    const illum = Math.round(A.Illumination("Moon", tNow).phase_fraction * 1000) / 10;
    const moon = {
      illum, phaseDeg,
      phaseKey: phaseKeyOf(phaseDeg),
      rise: toMs(A.SearchRiseSet("Moon", obs, +1, tNow, 1)),
      set: toMs(A.SearchRiseSet("Moon", obs, -1, tNow, 1)),
    };

    return { duskCivil, dawnCivil, darkStart, darkEnd, sunset, sunrise, polar, moon, planets };
  }

  const api = { tonight, nowAt, phaseKeyOf, PHASE_KEYS };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyTonight = api;
})(typeof window !== "undefined" ? window : globalThis);

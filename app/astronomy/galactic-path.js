/* SKY-105: pure geometry of the galactic-motion view. The Sun covers about 50 AU a year while the Earth's orbit is 1 AU
   across, so at true scale its helix looks like a straight line: the direction of travel is shortened (12× by default)
   and the screen says so. No DOM, no THREE. */
(function (global) {
  "use strict";
  const DEG = Math.PI / 180;
  const COMPRESS = 12;          // default shortening of the direction of travel
  const WORLD_PER_AU = 2.75;    // world units per AU at true scale
  const VIEW_LAT = 20, VIEW_OFF = 20, VIEW_DIST = 60;

  const factor = (c) => (c === 1 ? 1 : COMPRESS);

  /* the Sun's velocity as drawn (ecliptic AU/yr) */
  function drawnVel(vE, c, out) {
    const k = factor(c);
    out = out || [0, 0, 0];
    out[0] = vE[0] / k; out[1] = vE[1] / k; out[2] = vE[2] / k;
    return out;
  }
  /* length of the drawn track, world units */
  function trackWorld(vE, spanYr, c) { return Math.hypot(vE[0], vE[1], vE[2]) * spanYr * WORLD_PER_AU / factor(c); }

  /* camera: a little above, 20° off the side view of the direction of travel (world = (x, z, -y) of the ecliptic vector);
     a narrow screen stands further back so several turns stay in view */
  function viewAim(vE, aspect) {
    const vx = vE[0], vz = -vE[1], h = Math.hypot(vx, vz);
    const lon = h > 1e-6 ? Math.atan2(vz, -vx) / DEG + VIEW_OFF : 0;
    const dist = VIEW_DIST * Math.max(1, Math.min(1.8, 1.2 / Math.max(0.2, aspect || 1.2)));
    return { lat: VIEW_LAT, lon: ((lon % 360) + 360) % 360, dist };
  }

  /* distance the Sun covers in one orbit of a planet (AU): the pitch of its true helix */
  const pitchAU = (vE, periodDays) => Math.hypot(vE[0], vE[1], vE[2]) * periodDays / 365.25;

  const api = { COMPRESS, WORLD_PER_AU, factor, drawnVel, trackWorld, viewAim, pitchAU };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyGalacticPath = api;
})(typeof window !== "undefined" ? window : globalThis);

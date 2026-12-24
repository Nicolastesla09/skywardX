/* SkyShipSight (SKY-158): what a traveller could really see with the naked eye from where the ship is.
   Apparent magnitudes and disc sizes only, no drawing: module.exports under node, window.SkyShipSight in the browser.
   - a sunlit body: m = H + 5 log10(r·d), r = its distance from the Sun, d = its distance from the eye, both in AU.
     The phase is left out: every body is taken as fully lit, so near the Sun's side it is really fainter than this;
   - a star (and the Sun): from its absolute magnitude and distance. */
(function (global) {
  "use strict";
  const LY_AU = 63241.077, PC_LY = 3.261564, AU_KM = 149597870.7;
  const EARTH_KM = 12742;          // diameter
  const DISC_FULL = 4, DISC_GONE = 1;   // arcminutes: clearly a disc to the eye / a point
  const LIMIT = 6.5;               // the faintest thing a naked eye sees in a dark sky
  const SUN_ABS = 4.83;
  const GLARE_DEG = 1;             // closer than this to a blazing Sun a faint point is lost in its glare
  /* V(1,0): the magnitude at 1 AU from the Sun and from the eye */
  const H = { Mercury: -0.61, Venus: -4.38, Earth: -3.99, Moon: 0.21, Mars: -1.60, Jupiter: -9.40, Saturn: -8.91, Uranus: -7.11, Neptune: -7.00, Pluto: -0.70 };
  const log5 = (v) => 5 * Math.log10(Math.max(1e-12, v));

  const bodyMag = (id, rSunAu, dAu) => (id in H ? H[id] + log5(rSunAu * dAu) : null);
  const starMag = (absMag, distLy) => absMag + log5(Math.max(1e-12, distLy) / PC_LY / 10);
  const absMag = (appMag, distLy) => appMag - log5(distLy / PC_LY / 10);
  const sunMag = (dAu) => starMag(SUN_ABS, dAu / LY_AU);
  /* sunElongDeg: how far from the Sun the point is in the sky (leave out for the Sun itself or a sky without it) */
  const visible = (m, sunElongDeg) => m != null && m <= LIMIT && !(sunElongDeg < GLARE_DEG);
  const discArcmin = (diamKm, distKm) => (diamKm / Math.max(1, distKm)) * (180 / Math.PI) * 60;
  /* how much of the Earth's globe to draw from distLy away: 1 while the eye resolves a disc, 0 once it is a point */
  const globeFade = (distLy) => Math.max(0, Math.min(1, (discArcmin(EARTH_KM, distLy * LY_AU * AU_KM) - DISC_GONE) / (DISC_FULL - DISC_GONE)));

  function angleDeg(a, b) {
    const l = Math.hypot(a[0], a[1], a[2]) * Math.hypot(b[0], b[1], b[2]);
    return l ? Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / l))) * 180 / Math.PI : 0;
  }
  /* list = SkyCockpitPicks.planetDirections(): [{id, v (from the eye to it), au, rSun}]; only what can be seen, with mag */
  function seen(list) {
    const sun = list.find((o) => o.id === "Sun");
    const glare = (o) => (sun && o.id !== "Sun" && !(o.id === "Earth" && o.au < 0.01) ? angleDeg(o.v, sun.v) : undefined);   // the Earth from the Moon is a wide disc
    return list.map((o) => Object.assign({ mag: o.id === "Sun" ? sunMag(o.au) : bodyMag(o.id, o.rSun, o.au) }, o))
      .filter((o) => visible(o.mag, glare(o)));
  }

  /* The place left behind, seen from distLy away. origin = {id} of a Solar System body (rSunAu its distance from the
     Sun), {abs} for a star or galaxy of known brightness, or null for a point of empty space.
     -> {show: "origin" | "sun" | "", mag (of what is shown)} */
  function originSight(origin, distLy) {
    if (!origin) return { show: "", mag: null };
    const solar = origin.id in H, dAu = distLy * LY_AU;
    const m = solar ? bodyMag(origin.id, origin.rSunAu || 1, dAu) : origin.id === "Sun" ? sunMag(dAu) : origin.abs != null ? starMag(origin.abs, distLy) : null;
    if (visible(m)) return { show: "origin", mag: m };
    if (solar) {
      const s = sunMag(Math.max(dAu, origin.rSunAu || 1));
      if (visible(s)) return { show: "sun", mag: s };
    }
    return { show: "", mag: null };
  }

  const api = { LY_AU, LIMIT, SUN_ABS, GLARE_DEG, H, bodyMag, starMag, absMag, sunMag, visible, discArcmin, globeFade, angleDeg, seen, originSight };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyShipSight = api;
})(typeof window !== "undefined" ? window : globalThis);

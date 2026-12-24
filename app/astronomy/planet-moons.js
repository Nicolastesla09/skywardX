/* SkyMoons (SKY-056): the major moons of the planets, for the Solar System view.
   Jupiter's four Galilean moons are placed exactly by Astronomy Engine's JupiterMoons() (exact: true).
   The others ride a circle of their real mean radius and real sidereal period in the planet's equator
   (IAU pole from Astronomy Engine's RotationAxis), with an illustrative phase (exact: false): the distance,
   the plane, the period and the sense of motion are real, where on the circle the moon sits is not.
   Radii (km) and periods (days) are the rounded JPL Solar System Dynamics mean values.
   Vectors out are ecliptic J2000, AU, relative to the planet. Pure: module.exports under node, window.SkyMoons in the browser. */
(function (global) {
  "use strict";

  const J2000_MS = 946728000000;
  const DAY = 86400000;
  const KM_AU = 149597870.7;
  const CO = 0.9174821430670688, SO = 0.3977769691083922;   // EQJ -> ecliptic, as assets/solar-system.js

  // retro: moves clockwise about the IAU north pole (Triton; and Uranus/Pluto, whose IAU north is the side
  // of the invariable plane while they spin backwards, so their moons, which follow the spin, read retrograde)
  const MOONS = [
    { id: "Phobos", rKm: 11.1, parent: "Mars", aKm: 9376, periodD: 0.31891 },
    { id: "Deimos", rKm: 6.2, parent: "Mars", aKm: 23463, periodD: 1.26244 },
    { id: "Io", rKm: 1821.6, parent: "Jupiter", aKm: 421700, periodD: 1.769138, exact: true, key: "io" },
    { id: "Europa", rKm: 1560.8, parent: "Jupiter", aKm: 671034, periodD: 3.551181, exact: true, key: "europa" },
    { id: "Ganymede", rKm: 2634.1, parent: "Jupiter", aKm: 1070412, periodD: 7.154553, exact: true, key: "ganymede" },
    { id: "Callisto", rKm: 2410.3, parent: "Jupiter", aKm: 1882709, periodD: 16.689018, exact: true, key: "callisto" },
    { id: "Mimas", rKm: 198.2, parent: "Saturn", aKm: 185539, periodD: 0.942422 },
    { id: "Enceladus", rKm: 252.1, parent: "Saturn", aKm: 238042, periodD: 1.370218 },
    { id: "Tethys", rKm: 531.1, parent: "Saturn", aKm: 294672, periodD: 1.887802 },
    { id: "Dione", rKm: 561.4, parent: "Saturn", aKm: 377415, periodD: 2.736915 },
    { id: "Rhea", rKm: 763.8, parent: "Saturn", aKm: 527068, periodD: 4.518212 },
    { id: "Titan", rKm: 2574.7, parent: "Saturn", aKm: 1221870, periodD: 15.945421 },
    { id: "Iapetus", rKm: 734.5, parent: "Saturn", aKm: 3560854, periodD: 79.3215 },
    { id: "Miranda", rKm: 235.8, parent: "Uranus", aKm: 129900, periodD: 1.413479, retro: true },
    { id: "Ariel", rKm: 578.9, parent: "Uranus", aKm: 190900, periodD: 2.520379, retro: true },
    { id: "Umbriel", rKm: 584.7, parent: "Uranus", aKm: 266000, periodD: 4.144177, retro: true },
    { id: "Titania", rKm: 788.4, parent: "Uranus", aKm: 436300, periodD: 8.705872, retro: true },
    { id: "Oberon", rKm: 761.4, parent: "Uranus", aKm: 583500, periodD: 13.463239, retro: true },
    { id: "Triton", rKm: 1353.4, parent: "Neptune", aKm: 354759, periodD: 5.876854, retro: true },
    { id: "Charon", rKm: 606, parent: "Pluto", aKm: 19591, periodD: 6.38723, retro: true },
  ];
  /* mean radii (km, rKm above) and equatorial radii of the parents: the drawn size ratio is the real one (SKY-108) */
  const PARENT_KM = { Mars: 3396.2, Jupiter: 71492, Saturn: 60268, Uranus: 25559, Neptune: 24764, Pluto: 1188.3 };
  /* irregular moons: measured semi-axes (km), longest (towards the planet), then in-plane, then polar */
  const AXES_KM = { Phobos: [13.0, 11.4, 9.1], Deimos: [7.8, 6.0, 5.1] };
  const byId = (id) => MOONS.find((m) => m.id === id) || null;
  MOONS.forEach((m) => { m.exact = !!m.exact; m.retro = !!m.retro; });
  const BY_PARENT = {};
  MOONS.forEach((m) => { (BY_PARENT[m.parent] = BY_PARENT[m.parent] || []).push(m); });

  const listFor = (parent) => BY_PARENT[parent] || [];
  const hasMoons = (parent) => listFor(parent).length > 0;
  const toTime = (A, ms) => A.MakeTime((ms - J2000_MS) / DAY);
  const toEcl = (x, y, z, o) => { o.x = x; o.y = CO * y + SO * z; o.z = -SO * y + CO * z; return o; };

  const _pole = {};   // parent -> {day, P, U, V}: the equator basis changes over centuries, one per day is plenty
  function basis(A, parent, ms) {
    const day = Math.floor(ms / DAY), c = _pole[parent];
    if (c && c.day === day) return c;
    const n = A.RotationAxis(parent, toTime(A, ms)).north;
    const P = { x: n.x, y: n.y, z: n.z };
    let ux = -P.y, uy = P.x, uz = 0;                 // U = ẑ × P: the equator's ascending node on the J2000 equator
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const V = { x: P.y * uz - P.z * uy, y: P.z * ux - P.x * uz, z: P.x * uy - P.y * ux };   // P × U
    return (_pole[parent] = { day, P, U: { x: ux, y: uy, z: uz }, V });
  }

  /* [{id, parent, exact, aKm, periodD, x, y, z (ecliptic AU, from the planet), k (display spacing, innermost = 1)}] */
  function positions(A, parent, ms) {
    const list = listFor(parent);
    if (!list.length || !A) return [];
    const out = [];
    const a0 = list[0].aKm;
    let J = null, B = null;
    for (let i = 0; i < list.length; i++) {
      const m = list[i], o = { id: m.id, parent, rKm: m.rKm, exact: m.exact, aKm: m.aKm, periodD: m.periodD, x: 0, y: 0, z: 0, k: Math.pow(m.aKm / a0, 0.45) };
      if (m.exact) {
        if (!J) J = A.JupiterMoons(toTime(A, ms));
        const s = J[m.key];
        toEcl(s.x, s.y, s.z, o);
      } else {
        if (!B) B = basis(A, parent, ms);
        // SKY-159: Charon and Pluto keep one face to each other, so Charon stands over Pluto's longitude 0 (IAU W)
        const th = m.id === "Charon" ? A.RotationAxis(parent, toTime(A, ms)).spin * (Math.PI / 180)
          : (2 * Math.PI * (((ms - J2000_MS) / DAY / m.periodD) % 1)) * (m.retro ? -1 : 1);
        const r = m.aKm / KM_AU, c = Math.cos(th) * r, s = Math.sin(th) * r;
        toEcl(c * B.U.x + s * B.V.x, c * B.U.y + s * B.V.y, c * B.U.z + s * B.V.z, o);
      }
      out.push(o);
    }
    return out;
  }

  /* ecliptic unit pole of the circle a moon rides (for drawing its orbit ring), null for an unknown parent */
  function orbitPole(A, parent, ms) {
    if (!hasMoons(parent) || !A) return null;
    const B = basis(A, parent, ms);
    return toEcl(B.P.x, B.P.y, B.P.z, {});
  }

  const api = { MOONS, PARENT_KM, AXES_KM, byId, listFor, hasMoons, positions, orbitPole };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMoons = api;
})(typeof window !== "undefined" ? window : globalThis);

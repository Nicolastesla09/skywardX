// SKY-230. Every place a voyage can go to. Sun at the origin, light-years, scene axes of Starflight
// (+X galactic centre, +Y galactic north, -Z towards l = 90), the same as the world frame of cosmic-map.js.
import { catalogue, equatorial, galactic, KM_PER_LY } from "./navigation.mjs";
const { Vector3 } = globalThis.THREE;
const AU_LY = 149597870.7 / KM_PER_LY;
const LY_PER_PC = 3.26156;
const L = (vi, en) => ({ vi, en });
// Mean radius, km: NASA planetary fact sheets (nssdc.gsfc.nasa.gov/planetary/factsheet).
// Positions: Astronomy Engine, geometric heliocentric vectors in the J2000 equator.
const solar = [
  ["Mercury", L("Sao Thủy", "Mercury"), 2439.7, "mercury_2k.jpg", null],
  ["Venus", L("Sao Kim", "Venus"), 6051.8, "venus.webp", "#e8cf9a"],
  ["Mars", L("Sao Hỏa", "Mars"), 3389.5, "mars_2k.jpg", "#d87a52"],
  ["Jupiter", L("Sao Mộc", "Jupiter"), 69911, "jupiter_2k.webp", "#c8b28e"],
  ["Saturn", L("Sao Thổ", "Saturn"), 58232, "saturn_2k.webp", "#d9c28a"],
  ["Uranus", L("Sao Thiên Vương", "Uranus"), 25362, null, "#a9dbe0"],
  ["Neptune", L("Sao Hải Vương", "Neptune"), 24622, "neptune_2k.webp", "#6f95e0"],
  ["Pluto", L("Sao Diêm Vương", "Pluto"), 1188.3, "pluto_2k.webp", null]
];
// Schwarzschild radius of Sgr A*: 2.953 km per solar mass, 4.154e6 solar masses (GRAVITY Collaboration 2019).
const SGR_A_KM = 2.953 * 4.154e6;
const CLUSTER_LY = 3e6;   // radius used for a cluster of galaxies, a round figure
const EDGE_LY = 1e9;      // the particle horizon is not a body; this only sets how close a ship goes

const inAU = v => equatorial(v.x * AU_LY, v.y * AU_LY, v.z * AU_LY);
function bodies(astronomy) {
  const helio = body => ms => inAU(astronomy.HelioVector(body, new Date(ms)));
  const make = (id, type, level, name, km, locate, rest) =>
    ({ id, type, level, name, unit: km / KM_PER_LY, pos: new Vector3(), locate, ...rest });
  const picture = file => file ? "./assets/planets/" + file : null;
  return [
    make("earth", "earth", "earth", L("Trái Đất", "Earth"), 6371, helio("Earth")),
    make("Sun", "sun", "solar", L("Mặt Trời", "Sun"), 695700, () => new Vector3(), { spectrum: "G2V" }),
    make("Moon", "planet", "earth", L("Mặt Trăng", "Moon"), 1737.4, ms => {
      const date = new Date(ms), e = astronomy.HelioVector("Earth", date), m = astronomy.GeoMoon(date);
      return inAU({ x: e.x + m.x, y: e.y + m.y, z: e.z + m.z });
    }, { map: picture("moon_2k.jpg"), atmo: null, rings: false }),
    ...solar.map(([id, name, km, file, atmo]) => make(id, "planet", "solar", name, km, helio(id),
      { map: picture(file), atmo, rings: id === "Saturn" })),
    ...(globalThis.SkyMoons ? MOONS : []).map(([id, planet, name, km, atmo]) => make(id, "planet", "solar", name, km, ms => {
      const m = globalThis.SkyMoons.position(astronomy, id, ms);
      return helio(planet)(ms).add(fromEcliptic(m.x, m.y, m.z));
    }, { map: picture(id.toLowerCase() + "_1k.webp"), atmo: atmo || null, rings: false, of: planet })),
    make("Ceres", "planet", "solar", L("Ceres", "Ceres"), 469.7, ceres, { map: picture("ceres_1k.webp"), atmo: null, rings: false })
  ];
}

// SKY-240. The large moons (where app/astronomy/planet-moons.js has them: a fit to JPL Horizons, J2000 ecliptic AU from
// the planet) and Ceres. [id, planet, name, mean radius km, air colour]
const MOONS = [
  ["Io", "Jupiter", L("Io", "Io"), 1821.6], ["Europa", "Jupiter", L("Europa", "Europa"), 1560.8],
  ["Ganymede", "Jupiter", L("Ganymede", "Ganymede"), 2634.1], ["Callisto", "Jupiter", L("Callisto", "Callisto"), 2410.3],
  ["Titan", "Saturn", L("Titan", "Titan"), 2574.7, "#d79a52"], ["Enceladus", "Saturn", L("Enceladus", "Enceladus"), 252.1],
  ["Triton", "Neptune", L("Triton", "Triton"), 1353.4], ["Charon", "Pluto", L("Charon", "Charon"), 606]
];
// Osculating heliocentric J2000 ecliptic elements of Ceres from JPL Horizons at JD 2461396.5, the same numbers as
// assets/sky-shapes.js; used two-body, so they drift slowly far from that date.
const CERES = { a: 2.766610035849, e: .079891137881, i: 10.586243229186, om: 80.247440231309, w: 73.073064418253, ma: 316.641677726, epoch: 2461396.5 };
const rad = Math.PI / 180, OBLIQUITY = 23.4392911 * rad;
const fromEcliptic = (x, y, z) => inAU({ x, y: y * Math.cos(OBLIQUITY) - z * Math.sin(OBLIQUITY), z: y * Math.sin(OBLIQUITY) + z * Math.cos(OBLIQUITY) });
function ceres(ms) {
  const o = CERES, days = ms / 86400000 + 2440587.5 - o.epoch, M = o.ma * rad + 0.01720209895 / Math.pow(o.a, 1.5) * days;
  let E = M;
  for (let k = 0; k < 8; k++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
  const x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
  const cw = Math.cos(o.w * rad), sw = Math.sin(o.w * rad), cn = Math.cos(o.om * rad), sn = Math.sin(o.om * rad), ci = Math.cos(o.i * rad), si = Math.sin(o.i * rad);
  const u = x * cw - y * sw, v = x * sw + y * cw;
  return fromEcliptic(u * cn - v * ci * sn, u * sn + v * ci * cn, v * si);
}

// Messier and Caldwell galaxies, the two Magellanic Clouds, the three best known dwarfs of the Milky Way,
// and anything brighter than absolute magnitude -18.4. The catalogue's other galaxies are scenery, not places.
const FAMOUS = new Set(["LMC", "SMC", "SgrDSph", "LV_fornax_1", "LeoI", "LV_sculptor_1"]);
const absolute = it => Number.isFinite(it.mv) ? it.mv
  : Number.isFinite(it.mag) ? it.mag - 5 * Math.log10(it.dist / LY_PER_PC) + 5 : null;
function galaxy(map, it, level, pos) {
  const mv = absolute(it);
  // Twice and a half the half-light radius where the catalogue has one; else an estimate from the luminosity.
  const measured = it.rPc > 0;
  const unit = measured ? 2.5 * it.rPc * LY_PER_PC : 5e4 * Math.pow(10, -.2 * ((mv ?? -20) + 21));
  const named = name => it.catId && /^[MC]\d+$/.test(it.catId) && !name.includes(it.catId) && !name.includes("(") ? it.catId + " (" + name + ")" : name;
  const kind = map.GAL_TYPES[it.gtype] || map.GAL_TYPES.unk;
  return { id: it.id, type: "galaxy", level, name: L(named(it.vi), named(it.en)), pos, unit,
    catId: it.catId || "", gtype: it.gtype, kind: L(kind.vi, kind.en), mv, sizeEstimated: !measured, approx: !!it.approx };
}

function far(map, galaxies) {
  map.setGalaxyData(galaxies);
  const out = [], seen = new Set();
  for (const level of ["galaxy", "local", "lani", "universe"]) for (const it of map.levelItems(level)) {
    // cosmic-map stores galactic (centre, l = 90, north); the Milky Way level is measured from the galactic centre.
    const p = it.p.slice();
    if (level === "galaxy") { p[0] += map.R0_LY; p[2] -= map.Z_SUN_LY; }
    const pos = new Vector3(p[0], p[2], -p[1]);
    let place = null;
    if (it.id === "SgrA") place = { id: "SgrA", type: "hole", level, name: L(it.vi, it.en),
      pos: galactic(266.41683, -29.00781, map.R0_LY), unit: SGR_A_KM / KM_PER_LY };
    else if (it.kind === "cluster") place = { id: it.id, type: "cluster", level, name: L(it.vi, it.en), pos, unit: CLUSTER_LY, approx: true };
    else if (it.id === "Horizon") place = { id: it.id, type: "edge", level, name: L(it.vi, it.en), pos, unit: EDGE_LY, approx: true };
    else if (it.kind === "galaxy" && it.id !== "MilkyWay") {   // the Milky Way is where we are; its centre is Sgr A*
      const mv = absolute(it);
      if (FAMOUS.has(it.id) || /^[MC]\d+$/.test(it.catId || "") || (mv !== null && mv < -18.4)) place = galaxy(map, it, level, pos);
    }
    if (!place) continue;
    const keys = [place.id, place.catId].filter(Boolean);
    if (keys.some(k => seen.has(k))) continue;
    keys.forEach(k => seen.add(k));
    out.push(place);
  }
  return out;
}

export function places({ stars, clouds, map, galaxies, astronomy, date = Date.now() }) {
  const local = bodies(astronomy);
  const known = catalogue(stars, clouds).slice(1)
    .map(p => ({ ...p, level: p.type === "gas" ? "galaxy" : "neigh" }));
  const list = [...local, ...known, ...far(map, galaxies)];
  return settle(list, date);
}

// Move the bodies of the Solar System to where they are at `date` (Date or ms).
export function settle(list, date) {
  const ms = +new Date(date);
  for (const p of list) if (p.locate) p.pos.copy(p.locate(ms));
  return list;
}

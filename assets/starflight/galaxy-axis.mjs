// SKY-230. Which way the disc of a galaxy faces. No drawing code: the sky (heavens.mjs) and navigation share it.
// Scene axes: +X galactic centre, +Y galactic north, -Z towards l = 90; positions are seen from the Sun.
//
// Inclination and position angle of the major axis (degrees) of the best known galaxies, as commonly published
// (NED / HyperLEDA, rounded, typed by hand). A negative inclination keeps the outline and turns the other side of the
// disc towards us. The maps in data/gal-*.webp were turned face-on with the same figures. Other galaxies get a tilt made
// from their name, because the catalogue does not carry it.
export const TILT = { LMC: [30, 140], NGC292: [40, 45], M31: [-76, 37], M33: [54, 23], M51: [22, 170], M81: [59, 157],
  M82: [80, 65], M101: [18, 39], M104: [84, 89], M64: [60, 115], M63: [59, 105], M106: [68, 160], NGC253: [78, 52], M83: [25, 45], M74: [9, 25] };

// Half-width of the drawn disc, in the place's `unit`; and the distance from the centre, in `unit`, at which a disc
// seen from 35 degrees or more above its plane fills about 70 % of the window's height (vertical field of 59 degrees).
export const GALAXY_RADIUS = .5;
export const GALAXY_STAND = .95;

export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

const deg = Math.PI / 180, POLE = [-.4838350155, .4559837762, -.7469822445];   // the north celestial pole, in scene axes
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

// pos: [x, y, z] or {x, y, z}; name: catalogue name ("M31"); id: the place's id. Returns {normal, major}: unit
// vectors; normal is the disc's axis, on the side seen from the Sun.
export function galaxyFrame({ pos, name, id = name }) {
  const l = unit(Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z]);
  const north = unit(POLE.map((x, i) => x - l[i] * dot(POLE, l))), east = unit(cross(POLE, l));
  const [i, pa] = TILT[name] || [Math.acos(1 - .85 * hash(id + "i")) / deg, 360 * hash(id + "p")];
  const major = north.map((x, k) => x * Math.cos(pa * deg) + east[k] * Math.sin(pa * deg)), side = cross(l, major);
  return { normal: unit(l.map((x, k) => -x * Math.cos(i * deg) + side[k] * Math.sin(i * deg))), major };
}
// The unit normal of a galaxy place (as made by places.mjs), pointing to the side of the disc seen from the Sun.
export const galaxyAxis = place => galaxyFrame({ pos: place.pos, name: place.catId || place.id, id: place.id }).normal;

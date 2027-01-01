// SKY-240. Low orbit, the pure part (no three.js): a circular orbit, its great circle over the ground, the Sun as the
// ship sees it, the names below. Body frame: x to 0 E on the equator, y to 90 E, z to the north pole; km and seconds.
// The ground does not turn under the orbit: the circle is fixed to the body, so the same places pass again.
const rad = Math.PI / 180;
const L = (vi, en) => ({ vi, en });

// gm km^3/s^2 (JPL DE440), height of the orbit km, the two places the circle passes through (lat, east lon; the same
// numbers cut the tiles in tools/build-surface.py), and the named places near it (IAU gazetteer, lat, east lon,
// half width km, optional feature type).
export const WORLDS = {
  Moon: { dir: "moon", radius: 1737.4, gm: 4902.800, height: 100, track: [[-43.3, -11.4], [9.6, -20.1]], names: [
    [L("Miệng hố Plato", "Plato crater"), 51.6, -9.4, 90, "crater"], [L("Biển Mưa", "Mare Imbrium"), 34.7, -14.9, 500],
    [L("Miệng hố Eratosthenes", "Eratosthenes crater"), 14.5, -11.3, 60, "crater"], [L("Miệng hố Copernicus", "Copernicus crater"), 9.6, -20.1, 90, "crater"],
    [L("Biển Đảo", "Mare Insularum"), 7.8, -30.6, 250], [L("Biển Mây", "Mare Nubium"), -20.6, -17.3, 350],
    [L("Miệng hố Tycho", "Tycho crater"), -43.3, -11.4, 85, "crater"], [L("Miệng hố Clavius", "Clavius crater"), -58.6, -14.7, 120, "crater"],
    [L("Cực Nam", "South pole"), -89, 0, 200], [L("Miệng hố Von Kármán", "Von Kármán crater"), -44.4, 176.2, 90, "crater"],
    [L("Miệng hố Jules Verne", "Jules Verne crater"), -34.9, 147, 75, "crater"], [L("Miệng hố Daedalus", "Daedalus crater"), -5.9, 179.4, 50, "crater"],
    [L("Miệng hố Keeler", "Keeler crater"), -10.2, 161.9, 80, "crater"], [L("Biển Moscow", "Mare Moscoviense"), 27.3, 147.9, 140],
    [L("Cực Bắc", "North pole"), 89, 0, 200]] },
  Mars: { dir: "mars", radius: 3389.5, gm: 42828.37, height: 300, track: [[18.65, -133.8], [-8, -70]], names: [
    [L("Núi lửa Olympus Mons", "Olympus Mons"), 18.65, -133.8, 300], [L("Cao nguyên Tharsis", "Tharsis plateau"), 2, -112, 900],
    [L("Núi lửa Pavonis Mons", "Pavonis Mons"), 1.5, -113, 190], [L("Mê cung Noctis", "Noctis Labyrinthus"), -7, -102, 450],
    [L("Thung lũng Valles Marineris", "Valles Marineris"), -10, -72, 900], [L("Đồng bằng Argyre", "Argyre Planitia"), -49.7, -43, 700],
    [L("Đồng bằng Amazonis", "Amazonis Planitia"), 25, -158, 900], [L("Đồng bằng Chryse", "Chryse Planitia"), 27, -40, 700],
    [L("Đồng bằng Hellas", "Hellas Planitia"), -42.4, 70.5, 1100], [L("Cao nguyên Syrtis Major", "Syrtis Major"), 8.4, 69.5, 600],
    [L("Đồng bằng Utopia", "Utopia Planitia"), 46.7, 117.5, 1200], [L("Đồng bằng Elysium", "Elysium Planitia"), 3, 154.7, 900],
    [L("Đồng bằng Isidis", "Isidis Planitia"), 12.9, 87, 600], [L("Cao nguyên Arabia", "Arabia Terra"), 20, 6, 1500]] },
  earth: { dir: "earth", radius: 6371, gm: 398600.4418, height: 400, track: [[45.9, 7.0], [28.0, 86.9]], names: [
    [L("Dãy Alps", "The Alps"), 46.3, 10, 350], [L("Bán đảo Balkan", "Balkans"), 43, 22, 400], [L("Biển Đen", "Black Sea"), 43.2, 34, 450],
    [L("Dãy Kavkaz", "Caucasus"), 42.5, 45, 400], [L("Biển Caspi", "Caspian Sea"), 41, 51, 450], [L("Dãy Himalaya", "Himalaya"), 29, 84, 700],
    [L("Cao nguyên Tây Tạng", "Tibetan Plateau"), 32, 88, 800], [L("Đông Dương", "Indochina"), 17, 105, 700],
    [L("Biển Đông", "East Sea"), 13, 114, 800], [L("Úc", "Australia"), -25, 134, 1900], [L("Thái Bình Dương", "Pacific Ocean"), -20, -140, 3500],
    [L("Dãy Andes", "Andes"), -20, -68, 1200], [L("Nam Mỹ", "South America"), -10, -55, 2200], [L("Đại Tây Dương", "Atlantic Ocean"), 20, -38, 2500],
    [L("Bán đảo Iberia", "Iberia"), 40, -4, 500], [L("Sa mạc Sahara", "Sahara"), 23, 10, 1800], [L("Ấn Độ Dương", "Indian Ocean"), -15, 80, 3000]] },
  Mercury: { dir: "mercury", radius: 2439.7, gm: 22031.87, height: 200, track: [[31.5, 162.7], [27.6, 57.6]], names: [
    [L("Lòng chảo Caloris", "Caloris basin"), 31.5, 162.7, 750], [L("Lòng chảo Rachmaninoff", "Rachmaninoff basin"), 27.6, 57.6, 150],
    [L("Miệng hố Raditladi", "Raditladi basin"), 27, 119, 130], [L("Miệng hố Hokusai", "Hokusai crater"), 57.8, 16.9, 80],
    [L("Đồng bằng Borealis", "Borealis Planitia"), 73, -80, 900], [L("Miệng hố Kuiper", "Kuiper crater"), -11.3, -31.2, 60],
    [L("Lòng chảo Rembrandt", "Rembrandt basin"), -33, 88, 350], [L("Miệng hố Beethoven", "Beethoven basin"), -20.8, -123.6, 320],
    [L("Lòng chảo Tolstoj", "Tolstoj basin"), -16.3, -165, 180]] },
  Pluto: { dir: "pluto", radius: 1188.3, gm: 869.6, height: 150, track: [[22, 178], [-4, 105]], names: [
    [L("Đồng bằng Sputnik", "Sputnik Planitia"), 20, 178, 500], [L("Dãy núi Tenzing", "Tenzing Montes"), -15, 176, 200],
    [L("Dãy núi al-Idrisi", "al-Idrisi Montes"), 34, 156, 200], [L("Vùng Cthulhu", "Cthulhu Macula"), -5, 100, 700],
    [L("Miệng hố Burney", "Burney crater"), 45, 133, 150], [L("Vùng Lowell", "Lowell Regio"), 75, 190, 500],
    [L("Vùng Tartarus Dorsa", "Tartarus Dorsa"), 8, 230, 300]] },
  // the small worlds with measured heights (moons without them have no low orbit: a flat coarse map would only blur)
  Enceladus: { dir: "enceladus", radius: 252.1, gm: 7.211, height: 100, track: [[0, 0], [30, 90]], names: [] },
  Charon: { dir: "charon", radius: 606, gm: 105.9, height: 200, track: [[0, 0], [30, 90]], names: [] },
  Ceres: { dir: "ceres", radius: 469.7, gm: 62.628, height: 150, track: [[0, 0], [30, 90]], names: [
    [L("Miệng hố Occator", "Occator crater"), 19.8, 239.3, 50], [L("Núi Ahuna Mons", "Ahuna Mons"), -10.5, 316.2, 30]] }
};
export const FACTORS = [1, 10, 60];

export const vec = (lat, lon) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const mod = (a, m) => ((a % m) + m) % m;

// Speed km/s and period s of a circular orbit: v = sqrt(GM / r).
export function circular(world, height = world.height) {
  const r = world.radius + height, speed = Math.sqrt(world.gm / r);
  return { r, speed, period: 2 * Math.PI * r / speed };
}
// Two unit vectors spanning the orbit's plane, and its normal: angle 0 is over the first place of the track.
export function plane(world) {
  const a = vec(...world.track[0]), n = unit(cross(a, vec(...world.track[1])));
  return { n, e1: a, e2: cross(n, a) };
}
// Where the ship is at angle theta: the unit vector out from the centre, and the way it flies.
export function at(p, theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  return { up: p.e1.map((x, i) => x * c + p.e2[i] * s), ahead: p.e1.map((x, i) => p.e2[i] * c - x * s) };
}
export function latLon(v) {
  return { lat: Math.asin(Math.max(-1, Math.min(1, v[2]))) / rad, lon: Math.atan2(v[1], v[0]) / rad };
}

// The flight's own clock: seconds along the orbit run k times as fast as the wall clock, from the moment it was set.
export const seconds = (state, now) => state.s + (now - state.at) / 1000 * state.k;
export const theta = (state, world, now) => mod(seconds(state, now) / circular(world).period, 1) * 2 * Math.PI;
export function paced(state, k, now) {
  return { ...state, s: seconds(state, now), at: now, k };
}
// What a page finds in storage is not trusted.
export function restoreState(text) {
  try {
    const s = JSON.parse(text);
    if (!WORLDS[s.body] || !FACTORS.includes(s.k) || !Number.isFinite(s.s) || !Number.isFinite(s.at)) return null;
    return { body: s.body, k: s.k, s: s.s, at: s.at };
  } catch { return null; }
}

// Is the ground below in daylight, and in how many seconds of flight does that change (null: not on this orbit).
export function daylight(p, angle, sun, period) {
  const a = dot(sun, p.e1), b = dot(sun, p.e2), size = Math.hypot(a, b);
  const day = a * Math.cos(angle) + b * Math.sin(angle) > 0;
  if (size < 1e-3) return { day, change: null };
  const noon = Math.atan2(b, a), edge = day ? noon + Math.PI / 2 : noon - Math.PI / 2;
  return { day, change: mod(edge - angle, 2 * Math.PI) / (2 * Math.PI) * period };
}
// A good moment to arrive: the Sun this high over the ground below and sinking, so long shadows lie ahead.
export function arrival(p, sun, elevation = 24) {
  const a = dot(sun, p.e1), b = dot(sun, p.e2), size = Math.hypot(a, b), noon = Math.atan2(b, a);
  if (size < 1e-3) return 0;
  return mod(noon + Math.acos(Math.min(1, Math.sin(elevation * rad) / size)), 2 * Math.PI);
}

// SKY-247. Tycho and Copernicus are on the track. On the far side the
// track passes within 62 km of Keeler's centre. Choose the best-lit approach.
// Subtract the angle from nadir to the centre ray's hit on the lunar sphere.
export function lunarApproach(sun, fov) {
  const world = WORLDS.Moon, p = plane(world);
  const dip = lookDown(world.radius, world.height, fov);
  const ahead = Math.asin((1 + world.height / world.radius) * Math.cos(dip)) - (Math.PI / 2 - dip);
  let best;
  for (const [name, lat, lon, width, kind] of world.names) {
    if (kind !== "crater") continue;
    const v = vec(lat, lon);
    if (Math.abs(Math.asin(dot(v, p.n))) * world.radius > width) continue;
    const light = dot(v, sun);
    if (!best || light > best.light) {
      const angle = Math.atan2(dot(v, p.e2), dot(v, p.e1));
      best = { name, light, angle: mod(angle - ahead, Math.PI * 2) };
    }
  }
  return best;
}

// The name of the ground below, or else of the next named ground ahead on the track.
export function nameAt(world, p, angle, sideways = 450) {
  const { up } = at(p, angle);
  const apart = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * world.radius;
  let here = null, near = 1, next = null, ahead = Infinity, crossing = null;
  for (const [name, lat, lon, half] of world.names) {
    const v = vec(lat, lon), d = apart(up, v);
    if (d / half < near) { near = d / half; here = name; }
    const off = Math.abs(Math.asin(Math.max(-1, Math.min(1, dot(v, p.n))))) * world.radius;
    if (off > half + sideways) continue;
    const go = mod(Math.atan2(dot(v, p.e2), dot(v, p.e1)) - angle, 2 * Math.PI) * world.radius;
    // Copernicus and Mare Insularum project to almost the same point along
    // the track. Prefer the crater we cross to a region off to one side.
    if (off <= half && go < 300 && (!crossing || go < crossing.ahead)) crossing = { name, ahead: go };
    if (go < ahead) { ahead = go; next = name; }
  }
  if (here) return { name: here, ahead: 0 };
  return crossing || (next ? { name: next, ahead } : null);
}

// How far below the horizontal the limb lies, and how far down to look so that it crosses the upper third of a
// picture with vertical field `fov` (degrees).
export function lookDown(radius, height, fov) {
  const limb = Math.acos(radius / (radius + height));
  return limb + Math.atan(Math.tan(fov * rad / 2) / 3);
}
// The way down: from the stop above the body to the orbit; t in 0..1, height falls evenly in its logarithm.
export function descent(t, from, to) {
  const k = t * t * (3 - 2 * t);
  return { height: from * Math.pow(to / from, k), k };
}
// Angle below the level to look at on the way (0..1): straight down at the start, `dip` in orbit.
export function lookingDown(way, dip) {
  const t = Math.min(1, Math.max(0, (way - .3) / .7)), k = t * t * (3 - 2 * t);
  return Math.PI / 2 + (dip - Math.PI / 2) * k;
}
export const DOWN_SECONDS = 12;

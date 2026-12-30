// SKY-230. The law of the voyage: constant proper acceleration of 1 g to the midpoint, then the mirror image.
// Relativistic rocket (Misner, Thorne & Wheeler, Gravitation, sect. 6.2). Lengths in light-years, times in seconds.
// The engine that can do this is fiction; the law of motion is not. Expansion of space is left out (REAL_MAX_LY).
export const G = 9.80665;                    // m/s2, standard gravity (BIPM)
export const REAL_MAX_LY = 4e6;              // farther out this law without expansion is wrong
const C = 299792458, YEAR = 31557600;        // m/s; Julian year, s
const K = G / C;                             // rapidity gained per second of ship time
const X0 = 1 / (K * YEAR);                   // c2/g in light-years, 0.9687
const BELOW_ONE = 1 - Number.EPSILON / 2;    // a ship never reaches the speed of light, a double would round to it

// u = gamma - 1 = distance from the nearer end of the road, in units of c2/g.
const speed = u => Math.min(BELOW_ONE, Math.sqrt(u * (u + 2)) / (1 + u));
const rapidity = u => 2 * Math.asinh(Math.sqrt(u / 2));   // acosh(1 + u), exact for tiny u
const earthTime = u => Math.sqrt(u * (u + 2)) / K;        // sinh(rapidity) / K

export function plan(ly) {
  if (!Number.isFinite(ly) || ly < 0) throw RangeError("Invalid distance");
  const u = ly / 2 / X0;
  return { distance: ly, ship: 2 * rapidity(u) / K, earth: 2 * earthTime(u), beta: speed(u), gamma: 1 + u };
}

export function at(road, shipSeconds) {
  const d = road.distance, ship = Math.min(road.ship, Math.max(0, shipSeconds));
  const done = ship >= road.ship, rising = !done && ship < road.ship / 2;
  const a = K * (rising ? ship : road.ship - ship), s = Math.sinh(a / 2), u = 2 * s * s;
  const near = Math.min(d, X0 * u);
  return {
    x: rising ? near : d - near, left: rising ? d - near : near,
    beta: speed(u), gamma: 1 + u, ship,
    earth: rising ? Math.sinh(a) / K : road.earth - Math.sinh(a) / K,
    phase: done ? "done" : rising ? "rise" : "fall"
  };
}

export function along(road, x) {
  const d = road.distance, gone = Math.min(d, Math.max(0, x));
  const done = gone >= d, rising = !done && gone <= d / 2;
  const u = (rising ? gone : d - gone) / X0, t = rapidity(u) / K;
  return {
    x: gone, left: d - gone, beta: speed(u), gamma: 1 + u,
    ship: rising ? t : road.ship - t,
    earth: rising ? earthTime(u) : road.earth - earthTime(u),
    phase: done ? "done" : rising ? "rise" : "fall"
  };
}

// What the ship sees of a source whose direction makes cosTheta with the velocity in the frame of the stars:
// relativistic aberration and Doppler ratio (seen / sent frequency).
export function optics(beta, cosTheta) {
  const b = Math.min(BELOW_ONE, Math.max(0, beta)), turn = 1 + b * cosTheta;
  return { cos: (cosTheta + b) / turn, doppler: turn / Math.sqrt((1 - b) * (1 + b)) };
}

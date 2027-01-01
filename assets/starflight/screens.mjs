// SKY-244. What the cockpit's three displays show, and the light that falls into it. The cockpit (cabin.mjs) owns the
// glass and the geometry; here are only the pictures and plain numbers. Node may import this file.
import { tripState, drawTrip, drawIdle, drawSpeed, drawGoal, whereText } from "./trip.mjs";

const { Vector3, Quaternion } = globalThis.THREE;
const AU_LY = 149597870.7 / 9.46073047258e12;
const BACK = "#040a10";
const COLOUR = { earth: [.40, .56, .86], Moon: [.62, .61, .58], Mercury: [.6, .58, .55], Venus: [.92, .85, .66], Mars: [.75, .46, .3],
  Jupiter: [.8, .71, .6], Saturn: [.85, .76, .57], Uranus: [.66, .84, .87], Neptune: [.36, .52, .85], Pluto: [.75, .66, .56],
  Io: [.8, .72, .4], Europa: [.78, .76, .7], Ganymede: [.62, .58, .52], Callisto: [.45, .42, .38], Titan: [.76, .55, .26],
  Enceladus: [.9, .92, .93], Triton: [.7, .72, .66], Charon: [.56, .53, .5], Ceres: [.52, .51, .49] };
const radius = b => b.unit;   // planets, moons, the Earth and the Sun: unit is the radius, in light-years

/* The light of the moment, in the ship's axes: { sun, sunK, planet: { dir, color, k } }.
   The Sun is where it truly is, weaker with distance (the eye adapts, so as 1/sqrt(d) and not 1/d²), and hidden while
   a world stands in front of it. The world is the one that looks largest from here, as bright as the part of it that
   the Sun lights toward the ship. */
export function lightOf(ship) {
  const turn = new Quaternion().copy(ship.orientation).invert();
  const sun = ship.list.find(p => p.id === "Sun");
  const toSun = sun.pos.clone().sub(ship.position), far = Math.max(1e-12, toSun.length());
  const sunDir = toSun.clone().divideScalar(far);
  let sunK = Math.min(1.25, Math.sqrt(AU_LY / far));
  const sunSize = Math.asin(Math.min(1, radius(sun) / far));
  let near = null, size = 0;
  const way = new Vector3();
  for (const b of ship.list) {
    if (b.type !== "planet" && b.type !== "earth") continue;
    way.copy(b.pos).sub(ship.position);
    const d = way.length();
    if (!(d > 0) || d > 2000 * radius(b)) continue;   // a point of light: it lights nothing
    const a = Math.asin(Math.min(1, radius(b) / d));
    if (d < far) {   // does it cover the Sun?
      const apart = Math.acos(Math.max(-1, Math.min(1, way.dot(sunDir) / d)));
      sunK *= Math.max(0, Math.min(1, (apart - a + sunSize) / Math.max(1e-9, 2 * sunSize)));
    }
    if (a > size) { size = a; near = b; }
  }
  let planet = { dir: new Vector3(0, -1, 0), color: [0, 0, 0], k: 0 };
  if (near) {
    const to = near.pos.clone().sub(ship.position).normalize();
    const lit = (1 - to.dot(sun.pos.clone().sub(near.pos).normalize())) / 2;   // 1: the Sun is behind us, 0: behind it
    const fills = (1 - Math.cos(size)) / 2;
    const strength = Math.min(1, Math.sqrt(AU_LY / Math.max(AU_LY * .3, sun.pos.distanceTo(near.pos))));
    planet = { dir: to.applyQuaternion(turn), color: COLOUR[near.id] || [.6, .6, .65],
      k: Math.min(.9, Math.sqrt(fills) * 3.5 * (.08 + .92 * lit) * strength) };
  }
  return { sun: sunDir.applyQuaternion(turn), sunK, planet };
}

// How the nose stands to the place in question, in words: true angles, not the drive's intention.
export function attitude(ship, to, lang) {
  const way = to.pos.clone().sub(ship.position).normalize();
  const nose = new Vector3(0, 0, -1).applyQuaternion(ship.orientation);
  const angle = Math.round(Math.acos(Math.max(-1, Math.min(1, nose.dot(way)))) * 180 / Math.PI);
  const vi = lang === "vi";
  if (angle <= 3) return vi ? "Mũi tàu hướng tới đích" : "Nose on the goal";
  if (angle >= 177) return vi ? "Đuôi hướng tới đích" : "Tail toward the goal";
  return vi ? "Đích lệch " + angle + "° khỏi mũi" : "Goal " + angle + "° off the nose";
}

function clear(screen) {
  const g = screen.ctx, k = screen.scale || 1;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = BACK;
  g.fillRect(0, 0, screen.width, screen.height);
  return g;
}
/* Paint the three displays. `now` in ms; view: { target, lowOrbitFacts, rate, beta, pace, warp, lang, images }. */
export function paintScreens(screens, ship, now, { target, lowOrbitFacts, rate, beta = 0, pace = 1, warp = false, lang = "vi", images } = {}) {
  const state = tripState(ship, now, { pace });
  const goal = state ? ship.course.target : target;
  // Low orbit only borrows the flight position while painting the terrain.
  // Here the ship is back at its mooring, so take the same readings as the panel.
  const orbit = !state && lowOrbitFacts;
  const distance = orbit ? undefined : ship.position.distanceTo(goal.pos);
  const { left, centre, right } = screens;
  if (centre) {
    const g = clear(centre);
    if (state) drawTrip(g, centre.width, centre.height, state, { lang, dense: true, images });
    else if (orbit) drawIdle(g, centre.width, centre.height, { where: orbit.place + " · " + orbit.height }, { lang });
    else drawIdle(g, centre.width, centre.height, { where: whereText(ship, lang), to: goal, distance }, { lang });
    centre.dirty();
  }
  if (left) {
    drawSpeed(clear(left), left.width, left.height, { beta: state ? state.beta : beta, rate: state ? undefined : rate, clocks: state?.clocks, pace, warp }, { lang });
    left.dirty();
  }
  if (right) {
    drawGoal(clear(right), right.width, right.height, { to: goal, distance, height: orbit?.height,
      attitude: orbit ? (lang === "vi" ? "Quỹ đạo thấp" : "Low orbit") : attitude(ship, goal, lang) }, { lang, images });
    right.dirty();
  }
}

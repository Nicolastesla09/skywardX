// SKY-184. Use the same three.js vectors in the browser and in the Node flight tests.
import { REAL_MAX_LY, plan, at, along } from "./voyage.mjs";
import { galaxyAxis } from "./galaxy-axis.mjs";
const { Vector3, Quaternion, Euler, Matrix4 } = globalThis.THREE;
const rad = Math.PI / 180;
export const KM_PER_LY = 9.46073047258e12;
const AU_KM = 149597870.7;
const AU_LY = AU_KM / KM_PER_LY;

// Major Solar System destinations (heliocentric illustrative positions in the ecliptic plane for quick orbital warp-jumps).
export const SOLAR_PLANETS = [
  {
    id: "Moon",
    type: "planet",
    name: { vi: "Mặt Trăng", en: "Moon" },
    pos: new Vector3(0.00257 * AU_LY * 40, 0, -0.001 * AU_LY * 40),
    unit: 1737.4 / KM_PER_LY,
    map: "./assets/planets/moon_2k.jpg",
    atmo: null,
    rings: false,
  },
  {
    id: "Mars",
    type: "planet",
    name: { vi: "Sao Hỏa", en: "Mars" },
    pos: new Vector3(1.524 * AU_LY, 0.03 * AU_LY, -0.45 * AU_LY),
    unit: 3389.5 / KM_PER_LY,
    map: "./assets/planets/mars_2k.jpg",
    atmo: "#d87a52",
    rings: false,
  },
  {
    id: "Jupiter",
    type: "planet",
    name: { vi: "Sao Mộc", en: "Jupiter" },
    pos: new Vector3(3.9 * AU_LY, -0.1 * AU_LY, -3.4 * AU_LY),
    unit: 69911 / KM_PER_LY,
    map: "./assets/planets/jupiter_2k.webp",
    atmo: "#c8b28e",
    rings: false,
  },
  {
    id: "Saturn",
    type: "planet",
    name: { vi: "Sao Thổ", en: "Saturn" },
    pos: new Vector3(-6.4 * AU_LY, 0.2 * AU_LY, -7.1 * AU_LY),
    unit: 58232 / KM_PER_LY,
    map: "./assets/planets/saturn_2k.webp",
    atmo: "#d9c28a",
    rings: true,
  },
];
const directions = { // J2000 degrees, from the main viewer's deep-sky catalogue
  M42: [83.8221, -5.3911], M16: [274.7, -13.8167], M20: [270.675, -23.0333],
  NGC3372: [161.265, -59.8678], M1: [83.6331, 22.0145], NGC7293: [337.4107, -20.8373]
};

// ICRS to Galactic rotation. Right-handed scene: +X toward centre, +Y north, -Z toward l=90°.
export function equatorial(x, y, z) {
  return new Vector3(
    -0.0548755604*x - 0.8734370902*y - 0.4838350155*z,
    -0.8676661490*x - 0.1980763734*y + 0.4559837762*z,
    -0.4941094279*x + 0.4448296300*y - 0.7469822445*z
  );
}
export function galactic(ra, dec, distance) {
  return equatorial(Math.cos(dec * rad) * Math.cos(ra * rad), Math.cos(dec * rad) * Math.sin(ra * rad),
    Math.sin(dec * rad)).normalize().multiplyScalar(distance);
}

export function catalogue(stars, clouds, planets = []) {
  const home = { id: "earth", type: "earth", name: { vi: "Trái Đất", en: "Earth" },
    pos: new Vector3(), unit: 6371 / KM_PER_LY };
  // Coincident binaries cannot be navigated separately at the precision of this catalogue.
  const seen = new Set();
  const list = [home];
  for (const p of planets) {
    list.push({ ...p, pos: p.pos.clone ? p.pos.clone() : new Vector3(p.pos.x, p.pos.y, p.pos.z) });
  }
  for (const [raw, ra, dec, ly, spectrum, , hip] of stars) {
    const base = raw.trim().replace(/\s+/g, " ");
    const name = base === "61 Cyg" ? base + (hip === 104214 ? " A" : " B") : base;
    const key = [ra, dec, ly].join("/");
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ id: name, type: "star", name: { vi: name, en: name }, spectrum,
      pos: galactic(ra, dec, ly), unit: 695700 / KM_PER_LY });
  }
  for (const cloud of clouds) list.push({ id: cloud.id, type: "gas", cloud,
    name: cloud.full, unit: cloud.unit, pos: galactic(...directions[cloud.id], cloud.ly) });
  return list;
}

const up = new Vector3(0, 1, 0);
const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, up));
const zero = new Vector3();
const YEAR = 31557600;       // s; beta light-years per year
const WALL_SECONDS = 600;    // a cruise this long runs on the wall clock, like a real voyage
const ARC_SECONDS = 1.5;     // cruise: the swing round the body behind which the goal lies
// Stopping distance from the centre, in the place's unit.
const standoffs = { earth: 3.25, sun: 4.8, planet: 3.35, star: 4.8, gas: 1.95, hole: 14, galaxy: 1.1, cluster: 1.6, edge: 2 };
const solid = new Set(["earth", "sun", "planet", "star", "hole"]);
const soft = new Set(["gas", "galaxy", "cluster", "edge"]);
const ABOVE = 35 * rad;      // a galaxy is met from this far above its disc, never edge-on
// `back`: from the goal towards where the ship comes from.
function standoff(target, back) {
  // Approach nebulae on their photographic axis. Leave room to fly into the cloud or frame Saturn's rings.
  const out = new Vector3(0, target.rings ? 0.55 * target.unit : 0, (target.rings ? 4.4 : standoffs[target.type] || 4.8) * target.unit);
  const length = out.length();
  if (target.type === "galaxy") {
    const from = (back?.lengthSq() > 0 ? back.clone() : target.pos.clone().negate()).normalize();
    const axis = new Vector3(...galaxyAxis(target)), height = from.dot(axis);
    if (Math.abs(height) < Math.sin(ABOVE)) {
      from.addScaledVector(axis, -height).setLength(Math.cos(ABOVE)).addScaledVector(axis, (height < 0 ? -1 : 1) * Math.sin(ABOVE));
    }
    return from.setLength(length);
  }
  // The horizon is only approached from our side of it.
  if (target.type === "edge") return target.pos.clone().negate().setLength(length);
  // Stop on the near side. Otherwise an approach from -Z would cross the star.
  return target.type !== "gas" && back?.lengthSq() > 0 ? back.clone().setLength(length) : out;
}

const brief = p => ({ id: p.id, type: p.type, unit: p.unit, rings: !!p.rings, name: p.name, pos: p.pos.toArray() });
const number = (v, min = -Infinity) => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min) throw TypeError("Bad number");
  return v;
};
const vector = a => {
  if (!Array.isArray(a) || a.length !== 3) throw TypeError("Bad vector");
  return new Vector3(...a.map(v => number(v)));
};
const turn = a => {
  if (!Array.isArray(a) || a.length !== 4) throw TypeError("Bad turn");
  const q = new Quaternion(...a.map(v => number(v)));
  if (!(q.length() > 0)) throw TypeError("Bad turn");
  return q;
};
const VECTORS = ["startOff", "endAt", "endOff", "start", "end", "earthAt", "sun"];

// The ship is an anchor place plus a local offset, so it stays exact beside any place, also 46e9 ly out.
export class Flight {
  constructor(list) {
    this.list = list;
    this._position = new Vector3();
    this._seen = new Vector3();
    this.local = new Vector3();
    this.anchor = list[0];
    this.orientation = new Quaternion();
    this.velocity = new Vector3();
    this.visited = new Set();
    this.arrive(list[0]);
  }
  // Ship in light-years from the Sun (from Earth in the small catalogue). Writing to the vector moves the ship.
  get position() { this.sync(); return this._position; }
  sync() {
    if (!this._position.equals(this._seen)) {
      this.anchor = this.nearest(this._position);
      this.local.subVectors(this._position, this.anchor.pos);
    } else this._position.copy(this.anchor.pos).add(this.local);
    this._seen.copy(this._position);
  }
  nearest(point) {
    let nearest = this.list[0], d = Infinity;
    for (const item of this.list) {
      const distance = item.pos.distanceToSquared(point);
      if (distance < d) { nearest = item; d = distance; }
    }
    return nearest;
  }
  to(body, out = new Vector3()) {
    this.sync();
    return out.subVectors(body.pos, this.anchor.pos).sub(this.local);
  }
  closest() {
    let nearest = this.list[0], d = Infinity;
    const out = new Vector3();
    for (const item of this.list) {
      const distance = this.to(item, out).lengthSq();
      if (distance < d) { nearest = item; d = distance; }
    }
    return nearest;
  }
  reanchor(place) {
    if (place === this.anchor) return;
    this.local.add(this.anchor.pos).sub(place.pos);   // the point stays where it is
    this.anchor = place;
  }
  // The anchor for a free ship: the nearest place, but not a moving body far away, which would drag the ship along.
  home() {
    let place = this.closest();
    if (place.locate && this.to(place).length() > 1000 * place.unit) place = this.list.find(p => p.id === "Sun") || place;
    this.reanchor(place);
  }
  shift(delta) {
    this.sync();
    this.local.add(delta);
    this.home();
    this.sync();
  }
  stop() {
    this.sync();
    this.course = null;
    this.velocity.set(0, 0, 0);
    if (this.anchor.locate && this.local.length() > 1000 * this.anchor.unit) this.home();
  }
  arrive(target, end) {
    const local = end ? end.clone().sub(target.pos) : standoff(target);
    this.course = null;
    this.velocity.set(0, 0, 0);
    this.anchor = target;
    this.local.copy(local);
    this._seen.copy(this._position);
    this.sync();
    this.orientation.copy(facing(this.local, zero));
    this.target = target;
    this.visited.add(target.id);
  }
  // The short compressed cruise of the cockpit, on the clock of the frames.
  fly(target) {
    this.plot(target, "cruise", { wall: false });
  }
  sail(target, { mode = "cruise", seconds, now = Date.now(), fix } = {}) {
    return this.plot(target, mode, { seconds, now, fix, sail: true });
  }
  plot(target, mode, { seconds, now = Date.now(), fix, wall, sail = false }) {
    const real = mode === "real";
    // A moving body far off is not a harbour: its frame would drag the start of the road along.
    let origin = this.closest();
    if (origin.locate && this.to(origin).length() > 1000 * origin.unit) origin = this.anchor;
    const out = this.to(origin).negate();            // from the body we leave to the ship
    const where = (p, ms) => fix ? new Vector3().copy(fix(p.id, ms)) : p.locate ? p.locate(ms) : p.pos;
    // `gap` runs from the body we leave to the goal. Both ends of the road ride with their bodies, so the ship starts
    // with the Earth's own 30 km/s and never has to win it back: the length is the gap at half time, not the way the
    // Earth travels meanwhile.
    const geometry = gap => {
      const endOff = standoff(target, out.clone().sub(gap));
      const toEnd = gap.clone().sub(out).add(endOff);
      const startOff = out.clone(), dir = toEnd.clone().normalize();
      let outward = null, tangent = null;
      // If the destination is below the launch horizon, follow a short arc around
      // the departure body before accelerating. Interpolate around its centre.
      const behind = sail ? solid.has(origin.type) && out.length() < 50 * origin.unit : origin.type !== "gas";
      if (behind && origin !== target && dir.dot(out) < 0) {
        const ray = out.clone().normalize();
        tangent = dir.clone().addScaledVector(ray, -dir.dot(ray));
        if (tangent.lengthSq() < 1e-10) tangent.crossVectors(ray, Math.abs(ray.y) < .99 ? up : new Vector3(1, 0, 0));
        tangent.setLength(out.length());
        outward = out.clone();
        startOff.copy(tangent);
      }
      const line = gap.clone().add(endOff).sub(startOff).length();
      const arc = real && outward ? outward.length() * Math.PI / 2 : 0;
      return { gap, endOff, startOff, outward, tangent, line, arc, direct: toEnd.length() };
    };
    let g = geometry(target.pos.clone().sub(origin.pos));
    if (target.locate) for (let pass = 0; pass < 2; pass++) {
      const half = now + (real ? plan(g.arc + g.line).ship : seconds || 60) * 500;
      g = geometry(where(target, half).clone().sub(where(origin, half)));
    }
    const length = g.arc + g.line;
    if (real && length > REAL_MAX_LY) throw RangeError("Too far for a real voyage");
    const road = plan(length);
    const duration = real ? road.ship : Math.max(2, seconds || 11 + 2 * Math.log10(1 + g.direct));
    const earth = this.list.find(p => p.id === "earth");
    const endAt = origin.pos.clone().add(g.gap);     // the goal, seen from the moving body we leave
    delete g.gap;
    const c = {
      mode: real ? "real" : "cruise", wall: wall ?? (real || duration >= WALL_SECONDS),
      began: now, seconds: duration, t: 0, skip: 0, origin, target, ...g, endAt, length, distance: length, road,
      start: origin.pos.clone().add(g.startOff), end: endAt.clone().add(g.endOff),
      earthAt: (earth || origin).pos.clone(), sun: (this.list.find(p => p.id === "Sun")?.pos || zero).clone(),
      initial: this.orientation.clone(), arrived: false
    };
    this.stop();
    this.course = c;
    this.target = target;
    c.state = real ? at(road, 0) : along(road, 0);
    return c;
  }
  // The straight part of the road now, between two ends that ride with their bodies.
  road(c) { return c.target.pos.clone().sub(c.origin.pos).add(c.endOff).sub(c.startOff); }
  // Put the ship on the road of a course: s of the line done, f = 1 - s, each exact near its own end.
  place(c, s, f) {
    const line = this.road(c);
    if (s <= f) {
      this.anchor = c.origin;
      this.local.copy(c.startOff).addScaledVector(line, s);
    } else {
      this.anchor = c.target;
      this.local.copy(c.endOff).addScaledVector(line, -f);
    }
    return line.normalize();
  }
  swing(c, share) {
    const angle = Math.PI * .5 * share;
    this.anchor = c.origin;
    this.local.set(0, 0, 0).addScaledVector(c.outward, Math.cos(angle)).addScaledVector(c.tangent, Math.sin(angle));
  }
  advance(dt, now) {
    const c = this.course, real = c.mode === "real", before = this.position.clone();
    // The high water mark of the clock: a clock set back holds the ship, it never turns it round.
    // SKY-245: `skip` is what was hurried on top of the clock.
    const t = c.wall ? (now - c.began) / 1000 + c.skip : c.t + dt;
    if (t > c.t) c.t = Math.min(c.seconds, t);
    let line, done, share;
    if (real) {
      c.state = at(c.road, c.t);
      const { x, left } = c.state;
      if (c.outward && x < c.arc) { this.swing(c, x / c.arc); line = c.tangent.clone().normalize(); }
      else line = this.place(c, c.line ? Math.min(1, (x - c.arc) / c.line) : 1, c.line ? Math.min(1, left / c.line) : 0);
      done = c.state.phase === "done";
    } else {
      // Logistic easing gives a visible departure and approach even between bodies
      // separated by billions of their radii. Use the nearer endpoint to avoid cancellation.
      const arc = c.outward ? ARC_SECONDS : 0;
      share = Math.max(0, Math.min(1, (c.t - arc) / (c.seconds - arc)));
      const k = Math.min(48, Math.max(9, 2 * Math.log(c.line / c.target.unit)));
      const edge = 1 / (1 + Math.exp(k / 2));
      const a = (1 / (1 + Math.exp(k * Math.abs(0.5 - share))) - edge) / (1 - 2 * edge);
      const near = share < .5;
      if (c.t < arc) { this.swing(c, c.t / arc); line = c.tangent.clone().normalize(); }
      else line = this.place(c, near ? a : 1 - a, near ? 1 - a : a);
      const gone = c.t < arc ? 0 : near ? a * c.length : c.length - a * c.length;
      c.state = along(c.road, share === 1 ? c.length : gone);
      done = share === 1;
    }
    this.sync();
    c.dir = line;
    if (real) this.velocity.copy(line).multiplyScalar(c.state.beta / YEAR);
    else if (dt > 0) this.velocity.subVectors(this.position, before).multiplyScalar(1 / dt);
    this.attitude(c, share);
    if (done) {
      c.arrived = true;
      c.state = along(c.road, c.length);
      this.arrive(c.target, c.target.pos.clone().add(c.endOff));
      this.anchor = c.target;
      this.local.copy(c.endOff);       // moored: from here the ship rides with its goal
      this.sync();
      return c.target;
    }
  }
  attitude(c, share) {
    const line = this.road(c);
    const heading = facing(zero, line.clone().sub(c.endOff));
    const final = facing(c.endOff, zero);
    if (c.mode !== "real") {
      this.orientation.slerpQuaternions(c.initial, heading, Math.min(1, share * 5));
      this.orientation.slerp(final, Math.max(0, (share - 0.72) / 0.28));
      return;
    }
    this.orientation.slerpQuaternions(c.initial, heading, Math.min(1, c.t / 5));
    // Past the midpoint the drive must push backwards: tail first within a minute, nose round again at the end.
    const after = c.t - c.seconds / 2, last = c.t - (c.seconds - 60);
    if (after > 0) this.orientation.slerp(facing(line, zero), Math.min(1, after / 60));
    if (last > 0 && after > 0) this.orientation.slerp(final, Math.min(1, last / 60));
  }
  motion() {
    const c = this.course;
    if (!c) return null;
    const { beta, gamma, phase, x, left, ship, earth } = c.state;
    const dir = (c.dir || this.road(c)).clone().normalize();
    return { mode: c.mode, beta, gamma, dir, phase, x, left, distance: c.length, ship, earth,
      factor: c.mode === "real" ? 1 : c.road.ship / c.seconds };
  }
  /* SKY-245: hurry the voyage for a frame of dt seconds: `pace` voyage seconds go by in one of yours. The step()
     that follows moves the ship. The departure moment stays (it names the voyage, journey.mjs and sync.mjs): what
     was hurried is added up beside it. Never past the goal. */
  hasten(pace, dt, now = Date.now()) {
    const c = this.course;
    if (!c || !(pace > 1) || !(dt > 0)) return;
    const extra = Math.min((pace - 1) * dt, Math.max(0, c.seconds - c.t - dt));
    if (!(extra > 0)) return;
    // A clock set back holds the ship at c.t: the hurry is counted from there.
    if (c.wall) c.skip = Math.max(c.skip + extra, c.t + dt + extra - (now - c.began) / 1000);
    else c.t += extra;
    c.hurried = now;
  }
  // Catch up with the clock after the page was closed or hidden.
  resume(now = Date.now()) {
    if (this.course) return this.advance(0, now);
  }
  step(dt, { yaw = 0, pitch = 0, roll = 0, thrust = 0, strafe = 0, lift = 0, brake = false } = {}, now = Date.now()) {
    if (!(dt > 0)) return;
    if (brake) { this.stop(); return; }
    if (this.course) {
      // Only the brake ends a real voyage or a long cruise: a touch or a gust of tilt must not.
      if (this.course.wall || !(yaw || pitch || roll || thrust || strafe || lift)) return this.advance(dt, now);
      this.stop(); // discard the compressed cruise velocity on manual override
    }
    const delta = new Euler(pitch * dt, -yaw * 1.35 * dt, -roll * dt, "YXZ");
    this.orientation.multiply(new Quaternion().setFromEuler(delta)).normalize();
    const body = this.closest(), distance = this.to(body).length();
    const scale = soft.has(body.type) ? Math.max(body.unit * 0.36, distance * 0.18)
      : Math.max(body.unit * 0.9, distance * 0.42);
    // SKY-245: by hand the speed lever is the engine's gear.
    const request = new Vector3(strafe, lift, -thrust).clampLength(0, 1)
      .applyQuaternion(this.orientation).multiplyScalar(scale * (this.gear || 1));
    this.velocity.lerp(request, 1 - Math.exp(-5 * dt));
    if (this.velocity.length() < scale * 0.0001) this.velocity.setScalar(0);
    const moving = this.velocity.lengthSq() > 0;
    this.local.addScaledVector(this.velocity, dt);
    if (!soft.has(body.type) && this.to(body).length() < body.unit * 1.045) {
      const outward = this.to(body).negate().normalize();
      this.local.copy(body.pos).sub(this.anchor.pos).addScaledVector(outward, body.unit * 1.045);
      this.velocity.addScaledVector(outward, -Math.min(0, this.velocity.dot(outward)));
    }
    if (moving) this.home();
    this.sync();
    if (this.to(body).length() < body.unit * 6) this.visited.add(body.id);
  }
  // A course as plain data, and the whole ship back from it. unpack throws on anything it cannot trust.
  pack() {
    const c = this.course;
    if (!c) return null;
    const data = { mode: c.mode, wall: c.wall, began: c.began, seconds: c.seconds, t: c.t, line: c.line, arc: c.arc,
      skip: c.skip, hurried: c.hurried || 0,
      origin: brief(c.origin), target: brief(c.target), initial: c.initial.toArray(),
      outward: c.outward?.toArray() || null, tangent: c.tangent?.toArray() || null,
      aboard: c.aboard || 0, passed: c.passed || [], counted: c.counted || { ship: 0, earth: 0, skip: 0 } };
    for (const key of VECTORS) data[key] = c[key].toArray();
    return data;
  }
  unpack({ anchor, at: was, local, q, target, visited, course }) {
    const byId = id => this.list.find(p => p.id === id);
    // A place that has left the list keeps the shape it had when it was saved.
    const restore = b => {
      if (!b || typeof b.id !== "string" || !b.name) throw TypeError("Bad place");
      return byId(b.id) || { id: b.id, type: String(b.type), unit: number(b.unit, 0), rings: !!b.rings,
        name: b.name, pos: vector(b.pos) };
    };
    const offset = vector(local), turned = turn(q);
    let held = byId(anchor);
    if (!held) {
      const point = vector(was).add(offset);
      held = this.nearest(point);
      offset.subVectors(point, held.pos);
    }
    let c = null;
    if (course) {
      if (course.mode !== "real" && course.mode !== "cruise") throw TypeError("Bad course");
      const line = number(course.line, 0), arc = number(course.arc, 0), length = line + arc;
      const road = plan(length);
      c = { mode: course.mode, wall: !!course.wall, began: number(course.began), t: number(course.t, 0),
        seconds: course.mode === "real" ? road.ship : number(course.seconds, 2), line, arc, length, distance: length, road,
        origin: restore(course.origin), target: restore(course.target), initial: turn(course.initial),
        outward: course.outward ? vector(course.outward) : null, tangent: course.tangent ? vector(course.tangent) : null,
        aboard: number(course.aboard, 0), passed: Array.from(course.passed, String),
        skip: number(course.skip ?? 0, 0), hurried: number(course.hurried ?? 0, 0),
        counted: { ship: number(course.counted.ship), earth: number(course.counted.earth), skip: number(course.counted.skip ?? 0, 0) }, arrived: false };
      for (const key of VECTORS) c[key] = vector(course[key]);
      c.state = c.mode === "real" ? at(road, c.t) : along(road, 0);
    }
    this.anchor = held;
    this.local.copy(offset);
    this._seen.copy(this._position);
    this.sync();
    this.orientation.copy(turned).normalize();
    this.velocity.set(0, 0, 0);
    this.visited = new Set(Array.isArray(visited) ? visited : []);
    this.course = c;
    this.target = c?.target && target === c.target.id ? c.target : byId(target) || held;
  }
}

// SKY-184. Use the same three.js vectors in the browser and in the Node flight tests.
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
export function galactic(ra, dec, distance) {
  const x = Math.cos(dec * rad) * Math.cos(ra * rad);
  const y = Math.cos(dec * rad) * Math.sin(ra * rad);
  const z = Math.sin(dec * rad);
  return new Vector3(
    -0.0548755604*x - 0.8734370902*y - 0.4838350155*z,
    -0.8676661490*x - 0.1980763734*y + 0.4559837762*z,
    -0.4941094279*x + 0.4448296300*y - 0.7469822445*z
  ).normalize().multiplyScalar(distance);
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
function approach(target) {
  // Approach nebulae on their photographic axis. Leave room to fly into the cloud or frame Saturn's rings.
  const offset = target.type === "gas" ? 1.95 : target.rings ? 4.4 : target.type === "earth" ? 3.25 : target.type === "planet" ? 3.35 : 4.8;
  return target.pos.clone().add(new Vector3(0, target.rings ? 0.55 * target.unit : 0, offset * target.unit));
}

export class Flight {
  constructor(list) {
    this.list = list;
    this.position = approach(list[0]);
    this.orientation = new Quaternion();
    this.velocity = new Vector3();
    this.visited = new Set();
    this.arrive(list[0]);
  }
  closest() {
    let nearest = this.list[0], d = Infinity;
    for (const item of this.list) {
      const distance = item.pos.distanceToSquared(this.position);
      if (distance < d) { nearest = item; d = distance; }
    }
    return nearest;
  }
  stop() {
    this.course = null;
    this.velocity.set(0, 0, 0);
  }
  arrive(target, end = approach(target)) {
    this.stop();
    this.position.copy(end);
    this.orientation.copy(facing(this.position, target.pos));
    this.target = target;
    this.visited.add(target.id);
  }
  fly(target) {
    this.stop();
    this.target = target;
    const start = this.position.clone(), end = approach(target);
    // Cruise stops on the near side. Otherwise an approach from -Z would cross the star.
    if (target.type !== "gas") {
      const standoff = end.distanceTo(target.pos);
      end.subVectors(start,target.pos).setLength(standoff).add(target.pos);
    }
    const distance = start.distanceTo(end);
    const origin = this.closest();
    const outward = start.clone().sub(origin.pos);
    const dir = end.clone().sub(start).normalize();
    let departure = null;
    // If the destination is below the launch horizon, follow a short arc around
    // the departure body before accelerating. Interpolate around its centre.
    if (origin.type !== "gas" && origin!==target && dir.dot(outward)<0) {
      const ray = outward.clone().normalize();
      const tangent = dir.clone().addScaledVector(ray,-dir.dot(ray));
      if (tangent.lengthSq()<1e-10) tangent.crossVectors(ray, Math.abs(ray.y)<.99 ? up : new Vector3(1,0,0));
      tangent.setLength(outward.length());
      departure = { origin, outward, tangent };
      start.copy(origin.pos).add(tangent);
    }
    const heading = facing(start, target.pos);
    this.course = { start, end, departure, heading, initial: this.orientation.clone(), t: 0,
      final: facing(end, target.pos), seconds: 11 + 2 * Math.log10(1 + distance) };
  }
  guided(dt) {
    // Logistic easing gives a visible departure and approach even between bodies
    // separated by billions of their radii. Use the nearer endpoint to avoid cancellation.
    const c = this.course;
    c.t += dt;
    const arc = c.departure ? 1.5 : 0;
    const t = Math.max(0, Math.min(1, (c.t - arc) / (c.seconds - arc)));
    const k = Math.min(48, Math.max(9, 2 * Math.log(c.start.distanceTo(c.end) / this.target.unit)));
    const edge = 1 / (1 + Math.exp(k / 2));
    const a = (1 / (1 + Math.exp(k * Math.abs(0.5 - t))) - edge) / (1 - 2 * edge);
    const before = this.position.clone();
    if (c.t < arc) {
      const { origin, outward, tangent } = c.departure;
      const angle = Math.PI * .5 * c.t / arc;
      this.position.copy(origin.pos).addScaledVector(outward, Math.cos(angle)).addScaledVector(tangent, Math.sin(angle));
    } else if (t < 0.5) this.position.lerpVectors(c.start, c.end, a);
    else this.position.lerpVectors(c.end, c.start, a);
    this.velocity.subVectors(this.position, before).multiplyScalar(1 / dt);
    this.orientation.slerpQuaternions(c.initial, c.heading, Math.min(1, t * 5));
    this.orientation.slerp(c.final, Math.max(0, (t - 0.72) / 0.28));
    if (t === 1) { this.arrive(this.target, c.end); return this.target; }
  }
  step(dt, { yaw = 0, pitch = 0, roll = 0, thrust = 0, strafe = 0, lift = 0, brake = false } = {}) {
    if (!(dt > 0)) return;
    if (brake) { this.stop(); return; }
    if (this.course) {
      if (!(yaw || pitch || roll || thrust || strafe || lift)) return this.guided(dt);
      this.stop(); // discard the compressed cruise velocity on manual override
    }
    const delta = new Euler(pitch * dt, -yaw * 1.35 * dt, -roll * dt, "YXZ");
    this.orientation.multiply(new Quaternion().setFromEuler(delta)).normalize();
    const body = this.closest(), distance = this.position.distanceTo(body.pos);
    const scale = body.type === "gas" ? Math.max(body.unit * 0.36, distance * 0.18)
      : Math.max(body.unit * 0.9, distance * 0.42);
    const request = new Vector3(strafe, lift, -thrust).clampLength(0, 1)
      .applyQuaternion(this.orientation).multiplyScalar(scale);
    this.velocity.lerp(request, 1 - Math.exp(-5 * dt));
    if (this.velocity.length() < scale * 0.0001) this.velocity.setScalar(0);
    this.position.addScaledVector(this.velocity, dt);
    if (body.type !== "gas" && this.position.distanceTo(body.pos) < body.unit * 1.045) {
      const outward = this.position.clone().sub(body.pos).normalize();
      this.position.copy(body.pos).addScaledVector(outward, body.unit * 1.045);
      this.velocity.addScaledVector(outward, -Math.min(0, this.velocity.dot(outward)));
    }
    if (this.position.distanceTo(body.pos) < body.unit * 6) this.visited.add(body.id);
  }
}

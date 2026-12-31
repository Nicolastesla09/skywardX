// SKY-230. The journey that is saved on this device: the ship, its course, its log and its two clocks,
// and the true things passed on the way. Plain JSON under one key of localStorage.
import { fleet } from "./mission.mjs";
import { KM_PER_LY } from "./navigation.mjs";
import { plan, along, at as roadAt } from "./voyage.mjs";
const { Vector3 } = globalThis.THREE;
export const KEY = "skyward_voyage_v1";
const MAX_BYTES = 64 * 1024 - 1, MAX_ENTRIES = 400, MAX_NOTE = 500;
const AU_LY = 149597870.7 / KM_PER_LY;
const DAY = 86400, YEAR = 31557600;

// Semi-major axes, au (NASA planetary fact sheets). Earth's own orbit is where most journeys start.
const orbits = [["Mercury", .387, "Sao Thủy", "Mercury"], ["Venus", .723, "Sao Kim", "Venus"], ["Mars", 1.524, "Sao Hỏa", "Mars"],
  ["Jupiter", 5.204, "Sao Mộc", "Jupiter"], ["Saturn", 9.583, "Sao Thổ", "Saturn"], ["Uranus", 19.19, "Sao Thiên Vương", "Uranus"],
  ["Neptune", 30.07, "Sao Hải Vương", "Neptune"]];
const MOON_KM = 384400;            // mean distance of the Moon
const HELIOPAUSE_AU = 121.6;       // Voyager 1 crossed it in August 2012 at about this distance (NASA/JPL)
const SUN_MV = 4.83;               // absolute magnitude of the Sun
const sunAt = mag => Math.pow(10, (mag - SUN_MV) / 5 + 1) * 3.26156;   // light-years where the Sun has that magnitude
const Z_SUN = 68, CENTRE_X = 26673, DISC_HALF = 1000, DISC_RADIUS = 5e4; // ly, the numbers of cosmic-map.js
const ANDROMEDA_HALF = 2.53e6 / 2;
const CMB_K = 2.725, DRAPER_K = 798; // the background today (Fixsen 2009); where a hot body starts to glow (Draper point)

// Distances along the straight road at which it passes `radius` from `centre`; `outward`: only when starting inside.
function sphere(start, dir, centre, radius, outward) {
  const w = start.clone().sub(centre), b = w.dot(dir), c = w.lengthSq() - radius * radius;
  const disc = b * b - c;
  if (disc <= 0 || (outward && c >= 0)) return [];
  const big = -(b + (b < 0 ? -1 : 1) * Math.sqrt(disc));   // the two roots without cancellation
  return [big, c / big].filter(x => x > 0).sort((p, q) => p - q);
}

export function marks(course, places = []) {
  const line = course.line, out = [];
  if (!(line > 0)) return out;
  const start = course.start, dir = course.end.clone().sub(start).normalize(), length = course.length;
  const road = plan(length);
  const add = (id, x, vi, en) => {
    if (x > 0 && x <= line) out.push({ id, x: course.arc + x, vi, en });
  };
  const pass = (id, centre, radius, vi, en, outward) => {
    // A crossing within a thousandth of the radius of the start is where we already are.
    const x = sphere(start, dir, centre, radius, outward).find(v => v > radius * 1e-3);
    if (x !== undefined) add(id, x, vi, en);
  };
  pass("orbit:Moon", course.earthAt, MOON_KM / KM_PER_LY, "Ngang quỹ đạo Mặt Trăng", "Passing the distance of the Moon's orbit");
  for (const [id, au, vi, en] of orbits)
    pass("orbit:" + id, course.sun, au * AU_LY, "Ngang quỹ đạo " + vi, "Passing the distance of " + en + "'s orbit");
  pass("heliopause", course.sun, HELIOPAUSE_AU * AU_LY, "Qua nhật quyển, ra không gian liên sao (cỡ nơi Voyager 1 đã qua)",
    "Through the heliopause into interstellar space, as far as where Voyager 1 crossed it");
  pass("lightday", course.sun, 1 / 365.25, "Cách Mặt Trời một ngày ánh sáng", "One light-day from the Sun", true);
  pass("lightmonth", course.sun, 1 / 12, "Cách Mặt Trời một tháng ánh sáng", "One light-month from the Sun", true);
  pass("lightyear", course.sun, 1, "Cách Mặt Trời một năm ánh sáng", "One light-year from the Sun", true);
  pass("sun:1", course.sun, sunAt(1), "Mặt Trời chỉ còn là một ngôi sao sáng cấp 1", "The Sun is now just a first-magnitude star", true);
  pass("sun:6", course.sun, sunAt(6), "Mặt Trời mờ tới cấp 6, gần giới hạn mắt thường", "The Sun has faded to magnitude 6, near the limit of the naked eye", true);
  pass("andromeda", course.sun, ANDROMEDA_HALF, "Xa nhà bằng nửa đường tới thiên hà Tiên Nữ", "As far from home as half way to Andromeda", true);
  // Leaving the disc: through its faces or past its rim, whichever comes first.
  const height = start.y + Z_SUN, rim = new Vector3(start.x - CENTRE_X, 0, start.z);
  if (Math.abs(height) < DISC_HALF && rim.length() < DISC_RADIUS) {
    const flat = new Vector3(dir.x, 0, dir.z), a = flat.lengthSq(), exits = [];
    if (dir.y) exits.push(((dir.y > 0 ? DISC_HALF : -DISC_HALF) - height) / dir.y);
    if (a > 0) {
      const b = rim.dot(flat), c = rim.lengthSq() - DISC_RADIUS * DISC_RADIUS;
      exits.push((-b + Math.sqrt(b * b - a * c)) / a);
    }
    add("disc", Math.min(...exits), "Rời đĩa Ngân Hà", "Leaving the disc of the Milky Way");
  }
  // The one star the road passes closest to, if it comes within a light-year.
  let best = null, closest = 1;
  for (const p of places) {
    if (p.type !== "star" || p.id === course.target?.id || p.id === course.origin?.id) continue;
    const w = p.pos.clone().sub(start), x = w.dot(dir), off = Math.sqrt(Math.max(0, w.lengthSq() - x * x));
    if (off < closest && w.length() > 1 && x > 0 && x < line) { best = { p, x }; closest = off; }
  }
  if (best) {
    const far = lang => closest.toLocaleString(lang, { maximumSignificantDigits: 2 });
    add(("star:" + best.p.id).slice(0, 40), best.x, "Ngang qua " + best.p.name.vi + ", cách " + far("vi-VN") + " năm ánh sáng",
      "Passing " + best.p.name.en + ", " + far("en-US") + " light-years off");
  }
  // The speeds are reached on the way up, at gamma - 1 = distance in c2/g.
  const c2g = 299792458 / 9.80665 / YEAR;
  const speedAt = (id, gamma, vi, en) => {
    const x = (gamma - 1) * c2g;
    if (x < length / 2) add(id, x - course.arc, vi, en);
  };
  const gammaAt = beta => 1 / Math.sqrt(1 - beta * beta);
  speedAt("speed:10", gammaAt(.1), "Đạt 10% vận tốc ánh sáng", "10% of the speed of light");
  speedAt("halfc", 2 / Math.sqrt(3), "Đạt nửa vận tốc ánh sáng", "Half the speed of light");
  speedAt("speed:90", gammaAt(.9), "Đạt 90% vận tốc ánh sáng", "90% of the speed of light");
  speedAt("speed:99", gammaAt(.99), "Đạt 99% vận tốc ánh sáng", "99% of the speed of light");
  const d = DRAPER_K / CMB_K;
  speedAt("cmb", (d + 1 / d) / 2, "Bức xạ nền vũ trụ phía trước dịch vào vùng ánh sáng thấy được",
    "The cosmic background ahead is shifted into visible light");
  add("midpoint", length / 2 - course.arc, "Nửa đường: quay đuôi tàu để giảm tốc", "Midpoint: turning tail first to slow down");
  // Days aboard are days somebody lived through: a compressed trip does not count.
  if (course.mode === "real") {
    // SKY-245: hurried time was not lived, so those days come later on the ship's clock.
    const aboard = (id, after, vi, en) => {
      const ship = after - (course.aboard || 0) + (course.skip || 0);
      if (ship > 0 && ship <= road.ship) out.push({ id: "aboard:" + id, ship, vi, en });
    };
    aboard("day", DAY, "Ngày đầu tiên trên tàu", "First day aboard");
    aboard("week", 7 * DAY, "Tuần đầu tiên trên tàu", "First week aboard");
    aboard("month", YEAR / 12, "Tháng đầu tiên trên tàu", "First month aboard");
    aboard("100", 100 * DAY, "Trăm ngày trên tàu", "A hundred days aboard");
    aboard("year", YEAR, "Năm đầu tiên trên tàu", "First year aboard");
    for (let n = 2; n * YEAR <= (course.aboard || 0) + road.ship && n <= 100; n++)
      aboard("y" + n, n * YEAR, n + " năm trên tàu", n + " years aboard");
    // Years gone by at home, counted from departure: each of the first ten, then only the round ones.
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 50, 100, 1e3, 1e4, 1e5, 1e6]) {
      if (n * YEAR >= road.earth) break;
      const x = earthAt(road, n * YEAR);
      out.push({ id: "earth:y" + n, ship: along(road, x).ship, vi: "Trái Đất đã qua " + n.toLocaleString("vi-VN") + " năm",
        en: n.toLocaleString("en-US") + (n === 1 ? " year has" : " years have") + " gone by on Earth" });
    }
  }
  return out;
}
// The ship second at which the clock at home shows `earth`: found on the road itself.
function earthAt(road, earth) {
  let low = 0, high = road.ship;
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    if (roadAt(road, mid).earth < earth) low = mid; else high = mid;
  }
  return roadAt(road, high).x;
}
// Every further day lived aboard is an event too. Only the latest is kept in the log.
export const dayMark = n => ({ id: "day:" + n, vi: "Ngày thứ " + n.toLocaleString("vi-VN") + " trên tàu", en: "Day " + n.toLocaleString("en-US") + " aboard" });

const random = () => Math.random().toString(36).slice(2, 10);
const bytes = text => new TextEncoder().encode(text).length;
function read(storage) {
  try { return storage.getItem(KEY); } catch { return null; }
}
function parse(raw) {
  try {
    const data = JSON.parse(raw);
    if (data?.v === 1 && typeof data.id === "string" && Number.isFinite(data.rev) && Array.isArray(data.log)) return data;
  } catch {}
  return null;
}

export function open(storage, list, now = Date.now()) {
  const raw = read(storage);
  let data = raw === null ? null : parse(raw);
  // A save this page cannot read is set aside, never thrown away.
  const setAside = () => { try { storage.setItem(KEY + "_damaged", raw); } catch {} };
  if (raw !== null && !data) setAside();
  const fresh = () => ({ v: 1, id: now.toString(36) + "-" + random(), rev: 0, updated: now, craft: null,
    anchor: null, at: null, local: null, q: null, target: null, course: null, visited: [], log: [], clocks: { ship: 0, earth: 0, real: 0 } });
  data ||= fresh();
  const clocks = data.clocks;
  data.clocks = { ship: Number.isFinite(clocks?.ship) ? clocks.ship : 0, earth: Number.isFinite(clocks?.earth) ? clocks.earth : 0,
    real: Number.isFinite(clocks?.real) ? clocks.real : 0 };
  data.log = data.log.filter(e => e && typeof e === "object");
  let course = null, pending = [], changed = false;

  const entry = (type, at, rest) => { data.log.push({ type, at, ...rest }); changed = true; };
  const named = place => ({ id: place.id, vi: place.name.vi, en: place.name.en });
  // Add the road covered since the last look to the clocks, and collect what was passed.
  function flush(c, moment) {
    const s = c.state;
    data.clocks.ship += s.ship - c.counted.ship;
    // Time the traveller really spent under way: the ship's time, less what was hurried (SKY-245).
    if (c.mode === "real") data.clocks.real += s.ship - c.counted.ship - ((c.skip || 0) - (c.counted.skip || 0));
    data.clocks.earth += s.earth - c.counted.earth;
    c.counted = { ship: s.ship, earth: s.earth, skip: c.skip || 0 };
    const road = plan(c.length);
    const due = marks(c, list).filter(m => !c.passed.includes(m.id) && (m.x !== undefined ? s.x >= m.x : s.ship >= m.ship))
      .map(m => ({ ...m, ship: m.ship ?? along(road, m.x).ship }));
    const isDay = e => e.type === "event" && e.id?.startsWith("day:") && e.at >= c.began - 60000;
    const lived = (c.aboard || 0) - (c.skip || 0);   // plus the ship's time on this road
    const day = c.mode === "real" ? Math.floor((lived + s.ship) / DAY) : 0;
    if (day > 1 && day !== 100 && day > Math.max(1, ...data.log.filter(isDay).map(e => +e.id.slice(4) || 0)))
      due.push({ ...dayMark(day), ship: day * DAY - lived, daily: true });
    due.sort((a, b) => a.ship - b.ship);
    for (const m of due) {
      if (m.daily) data.log = data.log.filter(e => !isDay(e));
      else c.passed.push(m.id);
      // On a real voyage the moment is known; a compressed one is noticed when it happens.
      const at = c.mode === "real" ? happened(c, m.ship, moment) : moment;
      pending.push({ id: m.id, vi: m.vi, en: m.en, at, ship: m.ship, earth: roadAt(road, m.ship).earth });
      if (!had("event", m.id, c)) entry("event", at, { id: m.id, vi: m.vi, en: m.en });
    }
  }
  /* The time of day at which a course on the wall clock was at `ship` seconds. What a hurried course passed while
     it was being hurried happened then, not before (SKY-245). */
  const happened = (c, ship, moment) => Math.min(moment, Math.max(c.began + (ship - (c.skip || 0)) * 1000, c.hurried || 0));
  // Notice departures, arrivals and stops since the last look.
  // A passing or an arrival already written for this voyage, perhaps by another device.
  const had = (type, id, c) => data.log.some(e => e.type === type && e.id === id && e.at >= c.began - 60000);
  function track(ship, moment) {
    const c = ship.course || null;
    if (course && course !== c) {
      flush(course, moment);
      if (course.arrived) {
        if (!had("arrive", course.target.id, course))
          entry("arrive", course.wall ? happened(course, course.seconds, moment) : moment, named(course.target));
      }
      else entry("stop", moment, named(course.target));
      course = null;
    }
    if (c && !course) {
      course = c;
      if (!c.passed) {
        c.aboard = data.clocks.real;
        c.passed = [];
        c.counted = { ship: 0, earth: 0, skip: 0 };
        entry("depart", c.began, named(c.target));
      }
    }
    if (course) flush(course, moment);
  }

  function write(moment, replacing = false) {
    if (journey.stale) return false;
    const stored = parse(read(storage) ?? "");
    // Another tab has moved on: a later revision of this journey, or another journey saved since we opened.
    if (!replacing && stored && (stored.id === data.id ? stored.rev > data.rev : stored.updated >= now)) {
      journey.stale = true;
      return false;
    }
    data.log.splice(0, data.log.length - MAX_ENTRIES);
    const next = { ...data, rev: data.rev + 1, updated: moment };
    let text = JSON.stringify(next);
    while (bytes(text) > MAX_BYTES && next.log.length) {
      next.log.shift();   // the oldest first
      text = JSON.stringify(next);
    }
    try { storage.setItem(KEY, text); } catch { return false; }
    data.rev = next.rev;
    data.updated = moment;
    changed = false;
    return true;
  }

  const journey = {
    stale: false,
    get log() { return data.log; },
    // The journey as it is saved, to compare and send.
    get data() { return structuredClone(data); },
    get clocks() { return { ...data.clocks }; },
    save(ship, moment = Date.now()) {
      track(ship, moment);
      ship.sync();
      Object.assign(data, { craft: ship.craft?.id ?? data.craft, anchor: ship.anchor.id, at: ship.anchor.pos.toArray(),
        local: ship.local.toArray(), q: ship.orientation.toArray(), target: ship.target.id,
        course: ship.pack(), visited: [...ship.visited] });
      return write(moment);
    },
    restore(ship, moment = Date.now()) {
      if (!data.anchor) return "new";
      try {
        ship.unpack(data);
      } catch {
        if (raw !== null) setAside();
        data = fresh();
        return "new";
      }
      ship.craft = fleet.find(v => v.id === data.craft) || ship.craft || fleet[2];
      if (!ship.course) return "moored";
      course = ship.course;
      const reached = ship.resume(moment);
      track(ship, moment);
      return reached ? "arrived" : "under way";
    },
    /* Take in a journey from another device or merged with one. `move` false: only what was lived through
       (log, visited places, clocks) is new, and the ship is left as it is. The caller has cleaned it. */
    take(next, ship, move = true, moment = Date.now()) {
      if (!this.save(ship, moment)) return false;   // also tells whether another tab has taken over
      data = { ...structuredClone(next), rev: data.rev };
      pending = [];
      if (move) {
        ship.unpack(data);
        ship.craft = fleet.find(v => v.id === data.craft) || ship.craft;
        course = ship.course;
        if (course) ship.resume(moment);
      } else {
        ship.visited = new Set(data.visited);
        course = ship.course || null;
        if (course && data.course) Object.assign(course, { passed: [...data.course.passed], counted: { ...data.course.counted }, aboard: data.course.aboard });
        data.course = ship.pack();
      }
      if (course) track(ship, moment);
      write(moment, true);   // the save just above proved that this tab holds the journey
      this.save(ship, moment);
      return true;
    },
    note(text, moment = Date.now()) {
      const words = [...String(text).trim()].slice(0, MAX_NOTE).join("");
      if (!words) return;
      entry("note", moment, { text: words });
      write(moment);
    },
    // An entry the course does not tell of: a jump, or a picture of the view (the log keeps only its id).
    record(kind, { id, vi, en, pic } = {}, moment = Date.now()) {
      if (kind !== "jump" && kind !== "picture") return false;
      const rest = {};
      for (const [key, value, max] of [["id", id, 80], ["vi", vi, 300], ["en", en, 300], ["pic", pic, 64]])
        if (typeof value === "string") rest[key] = [...value].slice(0, max).join("");
      entry(kind, moment, rest);
      return write(moment);
    },
    watch(ship, moment = Date.now()) {
      track(ship, moment);
      const events = pending;
      pending = [];
      const due = changed || events.length;
      changed = false;   // one try: a stale or full storage is not retried on every frame
      if (due) journey.save(ship, moment);
      return events;
    }
  };
  return journey;
}

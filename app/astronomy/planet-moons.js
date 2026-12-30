/* SkyMoons (SKY-056, SKY-236): the moons of the planets, for the Solar System view and the cards.
   Jupiter's four Galilean moons come from Astronomy Engine's JupiterMoons(). Every other moon is computed from
   SkyMoonData (assets/catalog/moons.js), a fit to JPL Horizons vectors of 1950 to 2050: within 1 degree of JPL, as
   seen from its planet, inside those years. `exact` says so; outside them it is false and the place is an estimate.
   Without the data file a moon falls back to a circle of its real size and period in the planet's equator.
   Radii (km): JPL sats/phys_par, and for the inner moons of Uranus, Sycorax and Caliban the published NASA values.
   Vectors out are ecliptic J2000, AU, relative to the planet (geometric, no light time).
   Pure: module.exports under node, window.SkyMoons in the browser. */
(function (global) {
  "use strict";

  const J2000_MS = 946728000000;
  const DAY = 86400000;
  const KM_AU = 149597870.7;
  const CO = 0.9174821430670688, SO = 0.3977769691083922;   // EQJ -> ecliptic, as assets/solar-system.js
  const PLUTO_SHARE = 106.1 / (869.6 + 106.1);              // Charon's share of the mass: how far Pluto swings about the pair's centre

  /* major: named on the map and shown in the 3D planet view and the cockpit; the others are dots there until chosen.
     retro: moves clockwise about the IAU north pole (Triton; the irregulars Phoebe, Caliban, Sycorax; and the moons of
     Uranus and Pluto, whose IAU north is the side of the invariable plane while they spin backwards).
     against: really goes against its planet's spin, which is what a card may call retrograde. */
  const moon = (id, rKm, parent, aKm, periodD, extra) => Object.assign({ id, rKm, parent, aKm, periodD }, extra);
  const big = { major: true }, back = { retro: true }, against = { retro: true, against: true }, bigBack = { major: true, retro: true };
  const MOONS = [
    moon("Phobos", 11.1, "Mars", 9376, 0.31891, big), moon("Deimos", 6.2, "Mars", 23463, 1.26244, big),
    moon("Metis", 21.5, "Jupiter", 127978, 0.29478), moon("Amalthea", 83.5, "Jupiter", 181357, 0.49818), moon("Thebe", 49.3, "Jupiter", 221889, 0.67454),
    moon("Io", 1821.6, "Jupiter", 421700, 1.769138, { major: true, key: "io" }), moon("Europa", 1560.8, "Jupiter", 671034, 3.551181, { major: true, key: "europa" }),
    moon("Ganymede", 2634.1, "Jupiter", 1070412, 7.154553, { major: true, key: "ganymede" }), moon("Callisto", 2410.3, "Jupiter", 1882709, 16.689018, { major: true, key: "callisto" }),
    moon("Himalia", 85, "Jupiter", 11454488, 250.51),
    moon("Prometheus", 43.1, "Saturn", 139380, 0.61299), moon("Pandora", 40.6, "Saturn", 141714, 0.62851),
    moon("Epimetheus", 58.2, "Saturn", 151440, 0.69459), moon("Janus", 89.2, "Saturn", 151450, 0.69459),
    moon("Mimas", 198.2, "Saturn", 185539, 0.942422, big), moon("Enceladus", 252.1, "Saturn", 238042, 1.370218, big),
    moon("Tethys", 531.1, "Saturn", 294672, 1.887802, big), moon("Dione", 561.4, "Saturn", 377415, 2.736915, big),
    moon("Rhea", 763.8, "Saturn", 527068, 4.518212, big), moon("Titan", 2574.7, "Saturn", 1221870, 15.945421, big),
    moon("Hyperion", 135, "Saturn", 1481218, 21.27666), moon("Iapetus", 734.5, "Saturn", 3560854, 79.3215, big),
    moon("Phoebe", 106.5, "Saturn", 12941350, 550.3, against),
    moon("Cordelia", 20, "Uranus", 49755, 0.33504, back), moon("Ophelia", 21, "Uranus", 53762, 0.37638, back), moon("Bianca", 26, "Uranus", 59172, 0.43458, back),
    moon("Cressida", 40, "Uranus", 61770, 0.46357, back), moon("Desdemona", 32, "Uranus", 62663, 0.47365, back), moon("Juliet", 47, "Uranus", 64363, 0.49307, back),
    moon("Portia", 68, "Uranus", 66096, 0.51319, back), moon("Rosalind", 36, "Uranus", 69934, 0.55846, back), moon("Belinda", 40, "Uranus", 75258, 0.62353, back),
    moon("Puck", 81, "Uranus", 86011, 0.76183, back),
    moon("Miranda", 235.8, "Uranus", 129900, 1.413479, bigBack), moon("Ariel", 578.9, "Uranus", 190900, 2.520379, bigBack),
    moon("Umbriel", 584.7, "Uranus", 266000, 4.144177, bigBack), moon("Titania", 788.4, "Uranus", 436300, 8.705872, bigBack),
    moon("Oberon", 761.4, "Uranus", 583500, 13.463239, bigBack),
    moon("Caliban", 36, "Uranus", 7167445, 579.73, against), moon("Sycorax", 78, "Uranus", 12223507, 1288.2, against),
    moon("Naiad", 29, "Neptune", 48227, 0.29439), moon("Thalassa", 40, "Neptune", 50074, 0.31148), moon("Despina", 74, "Neptune", 52526, 0.33466),
    moon("Galatea", 79, "Neptune", 61952, 0.42874), moon("Larissa", 96, "Neptune", 73547, 0.55465), moon("Proteus", 208, "Neptune", 117646, 1.12231),
    moon("Triton", 1353.4, "Neptune", 354759, 5.876854, { major: true, retro: true, against: true }), moon("Nereid", 170, "Neptune", 5507497, 360.13),
    moon("Charon", 606, "Pluto", 19591, 6.38723, bigBack), moon("Styx", 5.2, "Pluto", 42414, 20.162, back), moon("Nix", 18, "Pluto", 48691, 24.855, back),
    moon("Kerberos", 6, "Pluto", 57749, 32.168, back), moon("Hydra", 18.5, "Pluto", 64720, 38.202, back),
  ];
  /* how many moons each planet is known to have, when assets/live/daily.json cannot say */
  const KNOWN = { Mars: 2, Jupiter: 115, Saturn: 293, Uranus: 29, Neptune: 16, Pluto: 5 };
  /* mean radii (km, rKm above) and equatorial radii of the parents: the drawn size ratio is the real one (SKY-108) */
  const PARENT_KM = { Mars: 3396.2, Jupiter: 71492, Saturn: 60268, Uranus: 25559, Neptune: 24764, Pluto: 1188.3 };
  /* irregular moons: measured semi-axes (km), longest (towards the planet), then in-plane, then polar */
  const AXES_KM = {
    Phobos: [13.0, 11.4, 9.1], Deimos: [7.8, 6.0, 5.1],
    // from JPL and the imaging teams (Cassini, Galileo, Voyager, New Horizons)
    Amalthea: [125, 73, 64], Thebe: [58, 49, 42], Metis: [30, 20, 17], Prometheus: [68, 40, 30], Pandora: [52, 40, 32],
    Janus: [102, 93, 76], Epimetheus: [65, 57, 53], Hyperion: [180, 133, 103], Proteus: [220, 208, 202], Larissa: [108, 102, 84],
    Nix: [25, 17, 16], Hydra: [25, 18, 15],
  };
  const INDEX = new Map(MOONS.map((m) => [m.id, m]));
  const byId = (id) => INDEX.get(id) || null;
  MOONS.forEach((m) => { m.exact = true; m.major = !!m.major; m.retro = !!m.retro; m.against = !!m.against; });
  const ALL = {}, MAJOR = {};
  MOONS.forEach((m) => { (ALL[m.parent] = ALL[m.parent] || []).push(m); if (m.major) (MAJOR[m.parent] = MAJOR[m.parent] || []).push(m); });
  /* drawn spacing (not to scale): the first major moon is 1, the others (a / a1)^0.45; moons nearer than it are kept
     off the planet and its rings, and the far captured ones are drawn in so they stay in the picture */
  for (const p in ALL) {
    const a1 = MAJOR[p][0].aKm, aOut = MAJOR[p][MAJOR[p].length - 1].aKm, pow = (a) => Math.pow(a / a1, 0.45);
    ALL[p].forEach((m) => {
      m.k = m.aKm < a1 ? 1 - (1 - pow(m.aKm)) * 0.3 : m.aKm <= aOut || m.major ? pow(m.aKm) : pow(aOut) * (1 + (p === "Pluto" ? 0.35 : 0.2) * Math.log(m.aKm / aOut));
    });
  }

  const listFor = (parent) => MAJOR[parent] || [];
  const allFor = (parent) => ALL[parent] || [];
  const hasMoons = (parent) => listFor(parent).length > 0;
  const data = () => global.SkyMoonData || (typeof require === "function" ? require("../../assets/catalog/moons.js") : null);
  const toTime = (A, ms) => A.MakeTime((ms - J2000_MS) / DAY);
  const toEcl = (x, y, z, o) => { o.x = x; o.y = CO * y + SO * z; o.z = -SO * y + CO * z; return o; };

  /* the fitted orbit at t days from J2000 (TT): o.x, y, z in km from the fit's centre, o.n the orbit's unit normal */
  function orbit(rec, t, o) {
    const T = Math.max(-1, Math.min(1, t / 18262.5));       // the slow cubic is not carried past the fitted years
    const [sl, sz, si, sa] = rec.s;
    const real = (s) => {
      const p = s[0], w = s[1];
      let v = p[0] + T * (p[1] + T * (p[2] + T * p[3]));
      for (let i = 0; i < w.length; i += 3) v += w[i + 1] * Math.cos(w[i] * t) + w[i + 2] * Math.sin(w[i] * t);
      return v;
    };
    let re = 0, im = 0;
    const pair = (s) => {
      const p = s[0], w = s[1];
      re = p[0] + T * (p[2] + T * (p[4] + T * p[6])); im = p[1] + T * (p[3] + T * (p[5] + T * p[7]));
      for (let i = 0; i < w.length; i += 3) {
        const c = Math.cos(w[i] * t), s2 = Math.sin(w[i] * t);
        re += w[i + 1] * c - w[i + 2] * s2; im += w[i + 1] * s2 + w[i + 2] * c;
      }
    };
    const lam = ((rec.n * t) % (2 * Math.PI)) + real(sl), a = rec.a * (1 + real(sa));
    pair(sz); const k = re, h = im;
    pair(si); const q = re, p = im;
    let F = lam;   // Kepler's equation in the eccentric longitude
    for (let i = 0; i < 30; i++) {
      const d = (F - k * Math.sin(F) + h * Math.cos(F) - lam) / (1 - k * Math.cos(F) - h * Math.sin(F));
      F -= d;
      if (Math.abs(d) < 1e-9) break;
    }
    const beta = 1 / (1 + Math.sqrt(Math.max(0, 1 - k * k - h * h))), c = Math.cos(F), s = Math.sin(F);
    const X = a * ((1 - h * h * beta) * c + h * k * beta * s - k), Y = a * ((1 - k * k * beta) * s + h * k * beta * c - h);
    const d = 1 + p * p + q * q;
    const u = (X * (1 - p * p + q * q) + Y * 2 * p * q) / d, v = (X * 2 * p * q + Y * (1 + p * p - q * q)) / d, w = (-2 * p * X + 2 * q * Y) / d;
    const M = rec.f;
    o.x = u * M[0] + v * M[3] + w * M[6]; o.y = u * M[1] + v * M[4] + w * M[7]; o.z = u * M[2] + v * M[5] + w * M[8];
    const nu = (2 * p) / d, nv = (-2 * q) / d, nw = (1 - p * p - q * q) / d;
    o.n = { x: nu * M[0] + nv * M[3] + nw * M[6], y: nu * M[1] + nv * M[4] + nw * M[7], z: nu * M[2] + nv * M[5] + nw * M[8] };
    return o;
  }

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

  /* one moon at the astronomy time `time`; J caches JupiterMoons() across a call */
  function place(A, m, ms, time, D, ctx) {
    const o = { id: m.id, parent: m.parent, rKm: m.rKm, major: m.major, exact: true, aKm: m.aKm, periodD: m.periodD, k: m.k, x: 0, y: 0, z: 0, n: null };
    const rec = D && D.moons[m.id];
    if (m.key) {
      const s = (ctx.J || (ctx.J = A.JupiterMoons(time)))[m.key];
      toEcl(s.x, s.y, s.z, o);
      const n = toEcl(s.y * s.vz - s.z * s.vy, s.z * s.vx - s.x * s.vz, s.x * s.vy - s.y * s.vx, {}), l = Math.hypot(n.x, n.y, n.z);
      o.n = { x: n.x / l, y: n.y / l, z: n.z / l };
    } else if (rec) {
      const t = time.tt;
      orbit(rec, t, o);
      if (rec.bary) {                                   // fitted from the Pluto-Charon centre: add Pluto's own swing
        const ch = ctx.charon || (ctx.charon = orbit(D.moons.Charon, t, {}));
        o.x += PLUTO_SHARE * ch.x; o.y += PLUTO_SHARE * ch.y; o.z += PLUTO_SHARE * ch.z;
      }
      o.x /= KM_AU; o.y /= KM_AU; o.z /= KM_AU;
      o.exact = t >= D.from && t <= D.to;
    } else {
      const B = ctx.B || (ctx.B = basis(A, m.parent, ms));
      const th = 2 * Math.PI * (((ms - J2000_MS) / DAY / m.periodD) % 1) * (m.retro ? -1 : 1);
      const r = m.aKm / KM_AU, c = Math.cos(th) * r, s = Math.sin(th) * r;
      toEcl(c * B.U.x + s * B.V.x, c * B.U.y + s * B.V.y, c * B.U.z + s * B.V.z, o);
      o.n = toEcl(B.P.x, B.P.y, B.P.z, {});
      o.exact = false;
    }
    return o;
  }

  /* [{id, parent, major, exact, aKm, periodD, k (drawn spacing), x, y, z (ecliptic AU, from the planet), n (orbit normal)}]
     of the major moons, or of all of them with `all`. The last answer for each planet is kept: several drawings ask
     for the same moment in one frame. */
  const _last = {};
  function positions(A, parent, ms, all) {
    if (!hasMoons(parent) || !A) return [];
    const key = parent + (all ? "*" : ""), c = _last[key], D = data();
    if (c && c.ms === ms && c.A === A && c.D === D) return c.out;
    const time = toTime(A, ms), ctx = {};
    const out = (all ? ALL : MAJOR)[parent].map((m) => place(A, m, ms, time, D, ctx));
    _last[key] = { ms, A, D, out };
    return out;
  }
  /* one moon, by id */
  function position(A, id, ms) {
    const m = byId(id);
    return m && A ? place(A, m, ms, toTime(A, ms), data(), {}) : null;
  }
  /* where a moon stands in its planet's equator (radians from the node, anticlockwise about the IAU north pole) */
  function equatorAngle(A, o, ms) {
    const B = basis(A, o.parent, ms), e = (v) => toEcl(v.x, v.y, v.z, {}), U = e(B.U), V = e(B.V);
    return Math.atan2(o.x * V.x + o.y * V.y + o.z * V.z, o.x * U.x + o.y * U.y + o.z * U.z);
  }

  /* ecliptic unit pole of the planet's equator (for its rings), null for an unknown parent */
  function orbitPole(A, parent, ms) {
    if (!hasMoons(parent) || !A) return null;
    const B = basis(A, parent, ms);
    return toEcl(B.P.x, B.P.y, B.P.z, {});
  }

  /* the counts the daily job found, once they are in (asked for on the first card) */
  let counts = null, asked = false;
  function loadCounts() {
    if (asked || !global.SkyLive) return;
    asked = true;
    global.SkyLive.load("daily").then((d) => { counts = (d && d.counts && d.counts.moons) || null; }, () => {});
  }
  /* "N moons are known; M are shown here" for a planet's card */
  function countLine(parent, en, exact) {
    const n = allFor(parent).length;
    if (!n) return "";
    loadCounts();
    const known = counts && Number(counts[parent]);
    const total = Math.max(n, known > 0 ? Math.round(known) : KNOWN[parent]);
    const line = en ? total + (total > 1 ? " moons known" : " moon known") + ", " + n + " shown here" : "Đã biết " + total + " vệ tinh, ở đây vẽ " + n;
    return exact === false ? line + (en ? " (places are estimates outside 1950–2050)" : " (ngoài 1950–2050 vị trí chỉ là ước tính)") : line;
  }

  /* what else a moon's card says: how it turns, what is odd about it, and what is drawing rather than picture */
  const TUMBLES = ["Hyperion", "Nix", "Hydra", "Kerberos", "Styx"];   // no steady day: chaotic or unlocked spin
  const FREE = ["Himalia", "Phoebe", "Caliban", "Sycorax", "Nereid"];  // captured, far out: they spin on their own
  const NOTES = {
    Janus: ["Cứ khoảng 4 năm lại đổi quỹ đạo với Epimetheus.", "About every 4 years it swaps orbits with Epimetheus."],
    Epimetheus: ["Cứ khoảng 4 năm lại đổi quỹ đạo với Janus.", "About every 4 years it swaps orbits with Janus."],
    Hyperion: ["Xốp như bọt biển.", "Porous like a sponge."],
    Phoebe: ["Có lẽ là một thiên thể bị bắt giữ; rất tối và quay ngược.", "Probably a captured body: very dark, orbiting backwards."],
    Nereid: ["Quỹ đạo rất dẹt: lúc gần, lúc xa gấp bảy lần.", "A very stretched orbit: its farthest is seven times its nearest."],
  };
  function cardText(id, en, exact) {
    const m = byId(id), i = en ? 1 : 0, out = [];
    if (!m) return "";
    out.push(TUMBLES.indexOf(id) >= 0 ? ["Nó quay lộn nhào, không có mặt cố định.", "It tumbles, with no fixed face."][i]
      : FREE.indexOf(id) >= 0 ? ["Nó tự quay riêng, không giữ một mặt về hành tinh.", "It spins on its own, not keeping one face to the planet."][i]
        : ["Một mặt luôn hướng về hành tinh.", "One face always to the planet."][i]);
    if (NOTES[id]) out.push(NOTES[id][i]);
    if (!m.major) out.push(["Hình dạng và màu vẽ theo số đo, không phải ảnh chụp.", "Shape and colour are drawn from measurements, not a photograph."][i]);
    out.push(exact === false ? ["Ngoài 1950–2050 vị trí chỉ là ước tính.", "Outside 1950–2050 the place is an estimate."][i]
      : [m.key ? "Vị trí tính theo Astronomy Engine." : "Vị trí khớp theo JPL Horizons, sai dưới 1°.", m.key ? "Place computed by Astronomy Engine." : "Place fitted to JPL Horizons, within 1°."][i]);
    return out.join(" ");
  }

  const api = { cardText, MOONS, KNOWN, PARENT_KM, AXES_KM, byId, listFor, allFor, hasMoons, positions, position, equatorAngle, orbitPole, countLine };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMoons = api;
})(typeof window !== "undefined" ? window : globalThis);

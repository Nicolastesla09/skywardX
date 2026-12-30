/* SKY-237: comets, interstellar visitors and near-Earth asteroids from assets/live/small-worlds.json (JPL SBDB).
   Pure two-body maths, one solver for ellipse, parabola and hyperbola (universal variables, counted from perihelion),
   so no orbit needs a case of its own. Frame: heliocentric ecliptic J2000, au; time: Julian date (TDB).
   Planets do not pull on these bodies here, and a comet's jets are ignored: the card says so.
   module.exports under node, window.SkySmallWorlds in the browser. */
(function (global) {
  "use strict";
  const K = 0.01720209895, DEG = Math.PI / 180, TAU = 2 * Math.PI, J2000 = 2451545.0;
  const jdOfMs = (ms) => ms / 864e5 + 2440587.5 + 69.2 / 86400;   // UTC -> TDB, to the second
  const msOfJd = (jd) => (jd - 69.2 / 86400 - 2440587.5) * 864e5;

  // Stumpff functions; a series near zero, where the closed forms lose all their digits
  function stumpff(z, out) {
    if (z > 1e-2) { const s = Math.sqrt(z); out[0] = (1 - Math.cos(s)) / z; out[1] = (s - Math.sin(s)) / (z * s); }
    else if (z < -1e-2) { const s = Math.sqrt(-z); out[0] = (Math.cosh(s) - 1) / -z; out[1] = (Math.sinh(s) - s) / (-z * s); }
    else { out[0] = 1 / 2 - z / 24 + z * z / 720 - z * z * z / 40320; out[1] = 1 / 6 - z / 120 + z * z / 5040 - z * z * z / 362880; }
    return out;
  }
  const CS = [0, 0];
  /* the unit vectors towards perihelion (P) and 90 degrees ahead of it (Q), kept on the object */
  function axes(o) {
    if (o._ax) return o._ax;
    const i = o.i * DEG, O = o.om * DEG, w = o.w * DEG;
    const cO = Math.cos(O), sO = Math.sin(O), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(i), si = Math.sin(i);
    return (o._ax = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si, -cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si]);
  }
  /* position (au) dt days after perihelion, in the plane of the orbit: [x towards perihelion, y] */
  function inPlane(q, e, dt, out) {
    const alpha = (1 - e) / q;                                  // 1/a: positive ellipse, 0 parabola, negative hyperbola
    if (alpha > 1e-12) { const P = TAU / (K * Math.pow(alpha, 1.5)); dt -= P * Math.round(dt / P); }
    const want = K * Math.abs(dt);
    // F(x) = e x^3 S + q x - k|dt| rises for ever (its slope is the distance r), so a bracketed Newton cannot miss
    let lo = 0, hi = Math.max(1, want / q);
    if (alpha > 1e-12) hi = Math.min(hi, Math.PI / Math.sqrt(alpha) + 1e-9);   // half a lap
    else { stumpff(alpha * hi * hi, CS); while (e * hi * hi * hi * CS[1] + q * hi < want) { hi *= 2; stumpff(alpha * hi * hi, CS); } }
    let x = Math.min(hi, Math.cbrt(6 * want / Math.max(e, 0.1)), want / q);
    for (let n = 0; n < 80; n++) {
      stumpff(alpha * x * x, CS);
      const F = e * x * x * x * CS[1] + q * x - want, dF = e * x * x * CS[0] + q;
      if (F > 0) hi = x; else lo = x;
      let nx = x - F / dF;
      if (!(nx >= lo && nx <= hi)) nx = (lo + hi) / 2;
      if (Math.abs(nx - x) < 1e-12 * (1 + x)) { x = nx; break; }
      x = nx;
    }
    stumpff(alpha * x * x, CS);
    const v0 = K * Math.sqrt((1 + e) / q);
    out[0] = q - x * x * CS[0];
    out[1] = (dt < 0 ? -1 : 1) * (Math.abs(dt) - x * x * x * CS[1] / K) * v0;
    return out;
  }
  const P2 = [0, 0];
  function fromElements(o, jd, out) {
    inPlane(o.q, o.e, jd - o.tp, P2);
    const a = axes(o);
    out[0] = a[0] * P2[0] + a[3] * P2[1]; out[1] = a[1] * P2[0] + a[4] * P2[1]; out[2] = a[2] * P2[0] + a[5] * P2[1];
    return out;
  }
  /* The famous ones carry a table of JPL's elements at many epochs (assets/catalog/small-world-elements.js): the two
     rows around jd, and how far the second has taken over. Each row serves the times nearest to it, with a smooth
     hand-over in the middle half between two rows so that nothing jumps. */
  function rowsAt(t, jd) {
    let lo = 0, hi = t.length - 1;
    if (jd <= t[0].epoch) return { a: t[0], b: t[0], w: 0 };
    if (jd >= t[hi].epoch) return { a: t[hi], b: t[hi], w: 0 };
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m].epoch <= jd) lo = m; else hi = m; }
    const a = t[lo], b = t[hi], u = Math.min(1, Math.max(0, ((jd - a.epoch) / (b.epoch - a.epoch) - 0.25) / 0.5));
    return { a, b, w: u * u * (3 - 2 * u) };
  }
  /* the orbit in use at jd: the nearest row of the table, else the one orbit of the file */
  function orbitAt(o, jd) {
    if (!o.table) return o;
    const r = rowsAt(o.table, jd);
    return r.w < 0.5 ? r.a : r.b;
  }
  const OTHER = [0, 0, 0];
  function position(o, jd, out) {
    out = out || [0, 0, 0];
    if (!o.table) return fromElements(o, jd, out);
    const r = rowsAt(o.table, jd);
    if (r.w >= 1) return fromElements(r.b, jd, out);
    fromElements(r.a, jd, out);
    if (r.w > 0) { fromElements(r.b, jd, OTHER); for (let k = 0; k < 3; k++) out[k] += r.w * (OTHER[k] - out[k]); }
    return out;
  }
  /* does the table reach jd? Outside it the nearest row is carried on alone */
  const covered = (o, jd) => !!o.table && jd >= o.table[0].epoch - 30 && jd <= o.table[o.table.length - 1].epoch + 30;
  /* table rows are [epoch, q, e, i, node, peri, tp] */
  const tableOf = (rows) => rows.map((r) => ({ epoch: r[0], q: r[1], e: r[2], i: r[3], om: r[4], w: r[5], tp: r[6] }));
  /* au/day -> km/s */
  const speedKms = (o, r) => Math.sqrt(Math.max(0, K * K * (2 / r - (1 - o.e) / o.q))) * 149597870.7 / 86400;
  const periodDays = (o) => (o.e < 1 ? TAU / K * Math.pow(o.q / (1 - o.e), 1.5) : Infinity);
  const periodYears = (o) => periodDays(o) / 365.25;
  /* the next perihelion after jd, or the only one */
  function nextPerihelion(o, jd) {
    if (o.peri && covered(o, jd)) { const t = o.peri.find((x) => x >= jd); if (t) return t; if (oneVisit(o) && o.peri.length) return o.peri[o.peri.length - 1]; }
    o = orbitAt(o, jd);
    const P = periodDays(o);
    return Number.isFinite(P) && P < 365.25 * 1000 ? o.tp + P * Math.ceil((jd - o.tp) / P) : o.tp;
  }
  /* points along the orbit for drawing: [{x,y,z,dt}] out to rMax, dt in days from perihelion */
  function orbitLine(o, rMax, n) {
    const p = o.q * (1 + o.e), a = axes(o), out = new Float64Array((n + 1) * 3);
    const c = o.e > 1e-9 ? (p / rMax - 1) / o.e : -2;
    const nu1 = c <= -1 ? Math.PI : Math.acos(Math.min(1, c));
    for (let k = 0; k <= n; k++) {
      // closer points near perihelion, where the path bends
      const u = (k / n) * 2 - 1, nu = nu1 * Math.sign(u) * Math.pow(Math.abs(u), 1.4);
      const r = p / Math.max(1e-9, 1 + o.e * Math.cos(nu)), x = r * Math.cos(nu), y = r * Math.sin(nu);
      out[k * 3] = a[0] * x + a[3] * y; out[k * 3 + 1] = a[1] * x + a[4] * y; out[k * 3 + 2] = a[2] * x + a[5] * y;
    }
    return out;
  }

  /* ---------------- what kind of thing, and what may be shown ---------------- */
  // one visit: it will not be back in any useful sense
  const oneVisit = (o) => o.e >= 0.98 || periodYears(o) > 1000;
  // destroyed or never seen again: searchable, but not put on the map
  // (the hundreds of tiny sungrazers SOHO saw fall apart at the Sun are among them: their orbits are only assumed parabolas)
  const lost = (o) => o.kind === "comet" && (o.prefix === "D" || (o.prefix === "P" && periodYears(o) < 30 && o.epoch < 2447892.5) || (o.q < 0.03 && o.e >= 0.999999));
  /* a one-visit comet is not drawn decades from its visit, as if anyone knew where it was */
  function drawable(o, jd, r) {
    if (o.kind === "neo") return true;
    if (lost(o) || r > 40) return false;
    return !oneVisit(o) || Math.abs(jd - o.tp) < 365.25 * 30;
  }
  /* Great and well-watched comets: JPL's M1 and K1 miss them by many magnitudes (Hale-Bopp: 5 instead of -1), so near
     those visits a light curve m = M + 5 log delta + K log r is used, its M and K set so that the recorded peak comes
     out. The peaks are commonly quoted figures and sources differ by up to a magnitude (Hale-Bopp -0.7 to -1.8,
     Hyakutake 0 to 0.4; Tsuchinshan-ATLAS about -4.9 on 9 October 2024 from Wikipedia and Astronomy.com). Halley
     in 1986: 2.1 to 2.4; in 1910 the sources disagree too much, so that peak shapes the curve but is not shown. fwd: its dust threw
     sunlight forward that month. Fields: perihelion JD, M, K, recorded peak, year, month. */
  const CURVES = {
    "1P": [{ tp: 2418782, M: 4.6, K: 8, peak: 0, year: 1910, month: 5, unsure: true }, { tp: 2446471, M: 3.1, K: 8, peak: 2.1, year: 1986, month: 3 }],
    "1995 O1": [{ tp: 2450540, M: -1.1, K: 7.5, peak: -0.8, year: 1997, month: 4 }],
    "1996 B2": [{ tp: 2450204, M: 4.8, K: 6, peak: 0, year: 1996, month: 3 }],
    "2020 F3": [{ tp: 2459034, M: 5.95, K: 10, peak: 0.9, year: 2020, month: 7 }],
    "2023 A3": [{ tp: 2460581, M: 5.27, K: 8, peak: -4.9, year: 2024, month: 10, fwd: true }],
  };
  const curveAt = (o, jd) => (CURVES[o.pdes] || []).find((c) => jd != null && Math.abs(jd - c.tp) < 300) || null;
  const recorded = (o) => (CURVES[o.pdes] || []).filter((c) => !c.unsure);
  /* how much brighter dust looks against the light than from the side (Marcus 2007), as a factor; 1 at 90 degrees */
  function forward(cosScatter) {
    const lobe = (g) => Math.pow((1 + g * g) / (1 + g * g - 2 * g * cosScatter), 1.5);
    return 0.5 * (0.95 * lobe(0.9) + 0.05 * lobe(-0.6) + 1);
  }
  /* total magnitude of a comet: JPL's M1 + 5 log delta + K1 log r, or the light curve of a famous visit (jd).
     cosScatter: cosine of the angle the sunlight is turned through on its way to us, when known. */
  function magnitude(o, r, delta, jd, cosScatter) {
    const c = curveAt(o, jd);
    if (c) return c.M + 5 * Math.log10(delta) + c.K * Math.log10(r) - (c.fwd && cosScatter != null ? 2.5 * Math.log10(forward(cosScatter)) : 0);
    if (o.kind === "comet" || o.M1 != null) {
      return o.M1 == null ? null : o.M1 + 5 * Math.log10(delta) + (o.K1 == null ? 10 : o.K1) * Math.log10(r);
    }
    return o.H == null ? null : o.H + 5 * Math.log10(r * delta);
  }
  /* 0..1: how much coma and tail to draw. A drawing: grows as the comet nears the Sun, more for a bright one */
  function activity(o, r, jd) {
    if (o.M1 == null || lost(o) || r > 3.5) return 0;
    const m = magnitude(o, r, 1, jd), near = Math.min(1, Math.max(0, (3.5 - r) / 2.4)), bright = Math.min(1, Math.max(0, (16 - m) / 10));
    return Math.pow(near, 0.7) * bright;
  }
  /* cosine of the scattering angle: Sun -> comet -> Earth */
  function scatter(p, earth) {
    const x = earth[0] - p[0], y = earth[1] - p[1], z = earth[2] - p[2];
    return (p[0] * x + p[1] * y + p[2] * z) / (Math.hypot(p[0], p[1], p[2]) * Math.hypot(x, y, z) || 1);
  }
  /* the brightest comets seen from the Earth at jd, by the usual magnitude law */
  function brightest(list, jd, earth, n) {
    const out = [], p = [0, 0, 0];
    for (const o of list) {
      if (o.M1 == null || lost(o) || o.kind === "neo" || Math.abs(jd - o.tp) > 365.25 * 3) continue;
      position(o, jd, p);
      const r = Math.hypot(p[0], p[1], p[2]), d = Math.hypot(p[0] - earth[0], p[1] - earth[1], p[2] - earth[2]);
      // the law is only good near the Sun: far out it promises brightness nobody sees
      if (r > 6) continue;
      const m = magnitude(o, r, d, jd, scatter(p, earth));
      out.push({ o, m, r, delta: d });
    }
    return out.sort((a, b) => a.m - b.m).slice(0, n);
  }

  /* ---------------- the file ---------------- */
  const FAMOUS = {};
  ["1P", "2P", "9P", "46P", "55P", "67P", "81P", "109P", "1995 O1", "1996 B2", "2020 F3", "2023 A3", "2017 U1", "2019 Q4", "2025 N1", "433", "25143", "65803", "99942", "101955", "162173"].forEach((k) => { FAMOUS[k] = 1; });
  const VISITOR_TAG = { "2017 U1": "1I", "2019 Q4": "2I", "2025 N1": "3I" };
  function label(o) {
    if (o.kind === "visitor") return o.tag + "/" + o.name;
    if (o.kind === "comet") {
      if (/^\d+[PD]$/.test(o.pdes)) return o.pdes + "/" + o.name;
      return o.prefix + "/" + o.pdes + (o.name ? " (" + o.name + ")" : "");
    }
    if (/^\d+$/.test(o.pdes)) return o.name ? o.name : "(" + o.pdes + ")";
    return o.name || o.pdes;
  }
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  function row(kind, r) {
    // comets and visitors: pdes, name, prefix, q, e, i, om, w, tp, epoch, M1, K1 (visitors also H)
    // asteroids: pdes, name, q, e, i, om, w, tp, epoch, H, D, pha
    const o = kind === "neo"
      ? { kind, pdes: String(r[0]), name: String(r[1] || ""), prefix: "", q: r[2], e: r[3], i: r[4], om: r[5], w: r[6], tp: r[7], epoch: r[8], H: num(r[9]), D: num(r[10]), pha: !!r[11] }
      : { kind, pdes: String(r[0]), name: String(r[1] || ""), prefix: String(r[2] || ""), q: r[3], e: r[4], i: r[5], om: r[6], w: r[7], tp: r[8], epoch: r[9], M1: num(r[10]), K1: num(r[11]), H: num(r[12]) };
    if (![o.q, o.e, o.i, o.om, o.w, o.tp].every((v) => num(v) != null) || !(o.q > 0) || !(o.e >= 0)) return null;
    if (kind === "visitor") o.tag = VISITOR_TAG[o.pdes] || "I";
    o.id = "sw:" + o.pdes;
    o.famous = !!FAMOUS[o.pdes];
    o.label = label(o);
    const known = global.SkySmallWorldElements || elements;
    const t = known && known[o.pdes];
    if (t) { o.table = tableOf(t.rows); o.peri = t.peri || null; }
    return o;
  }
  const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  /* every way people write one object */
  function keys(o) {
    const k = [o.pdes, o.label, o.name];
    if (o.kind === "comet") k.push(o.prefix + "/" + o.pdes);
    if (o.kind === "visitor") { k.push(o.tag, "C/" + o.pdes, "A/" + o.pdes); if (o.pdes === "2025 N1") k.push("3I ATLAS"); }
    if (o.kind === "neo" && /^\d+$/.test(o.pdes) && o.name) k.push(o.pdes + " " + o.name);
    return k.map(norm).filter(Boolean);
  }
  let db = null, job = null, elements = null;
  // JPL's orbits of the famous at many epochs (the browser has them as window.SkySmallWorldElements)
  if (typeof module === "object" && module.exports && typeof require === "function") {
    try { elements = require("../../assets/catalog/small-world-elements.js"); } catch (e) { /* the tool that writes it runs first */ }
  }
  function parse(data) {
    const list = [];
    for (const [kind, rows] of [["visitor", data.visitors], ["comet", data.comets], ["neo", data.neos]]) {
      for (const r of rows || []) { const o = row(kind, r); if (o) { if (kind === "neo" && !o.epoch) o.epoch = data.neoEpoch; list.push(o); } }
    }
    const byKey = new Map();
    for (const o of list) { o._k = keys(o); o._k.forEach((k, i) => { if (!byKey.has(k)) byKey.set(k, o); }); }
    return (db = { list, byKey, comets: list.filter((o) => o.kind !== "neo"), neos: list.filter((o) => o.kind === "neo"), made: data.made });
  }
  /* loads the file once; null when there is no copy (the app then looks as before) */
  function load() {
    if (db) return Promise.resolve(db);
    if (!job) job = (global.SkyLive ? global.SkyLive.load("small-worlds") : Promise.resolve(null)).then((d) => (d ? parse(d) : null)).catch(() => null).then((r) => { if (!r) job = null; return r; });
    return job;
  }
  /* one object by designation or name ("1P", "C/1995 O1", "99942", "Apophis", "3I"); null until loaded */
  function find(designation) {
    if (!db) return null;
    const q = norm(designation);
    if (!q) return null;
    const hit = db.byKey.get(q);
    if (hit) return hit;
    // "(2025 AB1)", "99942 Apophis (2004 MN4)": try the parts
    const m = /^(.*?)\s*\((.+)\)\s*$/.exec(String(designation));
    return m ? find(m[2]) || find(m[1]) : null;
  }
  function search(q, limit) {
    if (!db) return [];
    const n = norm(q);
    if (n.length < 2) return [];
    const scored = [];
    for (const o of db.list) {
      let s = 9;
      for (const k of o._k) {
        if (k === n) { s = 0; break; }
        if (n.length >= 3 && k.startsWith(n)) s = Math.min(s, 1);
        else if (n.length >= 4 && (" " + k).includes(" " + n)) s = Math.min(s, 2);
      }
      if (s < 9) scored.push([s, o.famous ? 0 : 1, o.kind === "neo" ? 1 : 0, -o.tp, o]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);
    return scored.slice(0, limit || 8).map((x) => x[4]);
  }
  // "sao chổi", "comets now": the question is for the list of bright ones, not for one name
  const asksComets = (q) => /^(sao choi( sang| hom nay| bay gio| thang nay)?|comets?( now| today| tonight)?)$/.test(norm(q));

  const api = { K, J2000, jdOfMs, msOfJd, inPlane, position, orbitAt, covered, tableOf, speedKms, periodDays, periodYears, nextPerihelion, orbitLine, oneVisit, lost, drawable, magnitude, scatter, recorded, curveAt, activity, brightest, parse, load, find, search, asksComets, norm, get db() { return db; }, forget() { db = null; job = null; } };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkySmallWorlds = api;
})(typeof window !== "undefined" ? window : globalThis);

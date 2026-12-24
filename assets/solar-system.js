/* =====================================================================
   SkySolarSystem - pure maths for the "Solar System" orrery (system3d mode).
   Built on the vendored Astronomy Engine (global.Astronomy).
   UMD-style: module.exports under node (unit tests), window.SkySolarSystem in the browser.
   Frames: EQJ = J2000 equatorial, ECL = J2000 ecliptic (X = vernal equinox, Z = ecliptic north),
           world = (x, z, -y) of ECL, i.e. Y = ecliptic north, X = vernal equinox.
   ===================================================================== */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const A = () => global.Astronomy;
  const RT = () => global.SkyOrbitRealtime;

  const KM_PER_AU = 149597870.7;
  const AU_LIGHT_SEC = 499.004783836;
  const KMS_PER_AUD = KM_PER_AU / 86400;
  const CO = 0.9174821430670688, SO = 0.3977769691083922; // exactly Rotation_EQJ_ECL (obliquity 84381.406")
  const OBL = Math.atan2(SO, CO); // 23.43927944 deg, same as Rotation_EQJ_ECL
  const GM_SUN = 0.00029591220828559115; // AU^3/day^2
  const ORBIT_N = 512;
  const BODIES = [
    { id: "Sun", kind: "star", pxR: 9, color: "#FFD98E", tex: "sun" },
    { id: "Mercury", kind: "planet", pxR: 3.2, color: "#B8C4D4", tex: "mercury", mr: 1 / 6023600, a: 0.387 },
    { id: "Venus", kind: "planet", pxR: 4.6, color: "#F7E7C4", tex: "venus", mr: 1 / 408523.71, a: 0.723 },
    { id: "Earth", kind: "planet", pxR: 4.8, color: "#4DA8FF", tex: "earth", mr: 1 / 328900.56, a: 1.0 },
    { id: "Moon", kind: "moon", pxR: 2.2, color: "#D8D5CC", tex: "moon" },
    { id: "Mars", kind: "planet", pxR: 3.8, color: "#E06A4E", tex: "mars", mr: 1 / 3098708, a: 1.524 },
    { id: "Jupiter", kind: "planet", pxR: 8.2, color: "#E6C79C", tex: "jupiter", mr: 1 / 1047.3486, a: 5.203 },
    { id: "Saturn", kind: "planet", pxR: 7.2, color: "#DFC896", tex: "saturn", mr: 1 / 3497.898, a: 9.537, rings: true },
    { id: "Uranus", kind: "planet", pxR: 5.6, color: "#9FE0E8", tex: null, mr: 1 / 22902.98, a: 19.19 },
    { id: "Neptune", kind: "planet", pxR: 5.4, color: "#5C8CFF", tex: null, mr: 1 / 19412.24, a: 30.07 },
    { id: "Pluto", kind: "dwarf", pxR: 2.4, color: "#C9B8A6", tex: null, mr: 0, a: 39.48 },
  ];
  const byId = {};
  BODIES.forEach((b) => { byId[b.id] = b; });
  const ORBITERS = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
  const SCALES = {
    log: { k: 40, r0: 0.25, frameAU: 30.5 },
    true: { k: 2.75, frameAU: 30.5 },
    inner: { k: 50, frameAU: 1.72, maxA: 3 },
  };
  const GRID_AU = {
    log: [0.5, 1, 2, 5, 10, 20, 30],
    true: [1, 2, 5, 10, 20, 30, 40],
    inner: [0.25, 0.5, 1, 1.5, 2, 2.5, 3],
  };
  const PLUTO_SPIN = 56.3625225; // deg/day about the IAU (positive) pole
  const MOON_PERIOD = 27.321661;
  const MOON_MR = 1 / 328900.56;
  const SIM_MIN_MS = Date.UTC(1600, 0, 1);
  const SIM_MAX_MS = Date.UTC(2400, 0, 1);

  const mod = (a, n) => ((a % n) + n) % n;

  function toDate(x) {
    if (x instanceof Date) return x;
    if (typeof x === "number") return new Date(x);
    if (x && x.date instanceof Date) return x.date;
    return new Date(x);
  }
  function toTime(x) {
    const Ast = A();
    if (x instanceof Ast.AstroTime) return x;
    return new Ast.AstroTime(toDate(x));
  }

  /* ---------------- scale mapping ---------------- */
  function mapRadius(scale, r) {
    const s = SCALES[scale] || SCALES.log;
    return scale === "log" || !SCALES[scale] ? s.k * Math.log10(1 + r / s.r0) : s.k * r;
  }
  function mapEclToWorld(scale, x, y, z, out, o) {
    o = o || 0;
    const r = Math.sqrt(x * x + y * y + z * z);
    const s = r > 1e-12 ? mapRadius(scale, r) / r : 0;
    out[o] = x * s; out[o + 1] = z * s; out[o + 2] = -y * s;
    return out;
  }
  function eqjToEcl(x, y, z, out, o) {
    o = o || 0;
    out[o] = x; out[o + 1] = CO * y + SO * z; out[o + 2] = -SO * y + CO * z;
    return out;
  }
  function eqjToWorld(x, y, z, out, o) {
    o = o || 0;
    const ey = CO * y + SO * z, ez = -SO * y + CO * z;
    out[o] = x; out[o + 1] = ez; out[o + 2] = -ey;
    return out;
  }
  function visibleIn(scale, id, showPluto) {
    if (id === "Pluto" && !showPluto) return false;
    if (id === "Moon") return visibleIn(scale, "Earth", showPluto);
    if (scale === "inner") {
      const b = byId[id];
      if (b && b.a !== undefined && b.a >= SCALES.inner.maxA) return false;
    }
    return true;
  }
  function periodDays(id) {
    if (id === "Moon") return MOON_PERIOD;
    if (id === "Sun") return null;
    return A().PlanetOrbitalPeriod(id);
  }

  /* ---------------- positions ---------------- */
  /* AU, J2000 ecliptic, heliocentric. Moon = Earth + geocentric Moon. */
  function helioEcl(id, date, out) {
    out = out || [0, 0, 0];
    if (id === "Sun") { out[0] = out[1] = out[2] = 0; return out; }
    const Ast = A();
    const t = toTime(date);
    if (id === "Moon") {
      const e = Ast.HelioVector("Earth", t), m = Ast.GeoMoon(t);
      return eqjToEcl(e.x + m.x, e.y + m.y, e.z + m.z, out, 0);
    }
    const v = Ast.HelioVector(id, t);
    return eqjToEcl(v.x, v.y, v.z, out, 0);
  }
  function eclLonDeg(id, date) {
    const p = helioEcl(id, date, [0, 0, 0]);
    return mod(Math.atan2(p[1], p[0]) * RAD, 360);
  }
  function eclLatDeg(id, date) {
    const p = helioEcl(id, date, [0, 0, 0]);
    return Math.atan2(p[2], Math.hypot(p[0], p[1])) * RAD;
  }

  /* ---------------- two-body elements / propagation ---------------- */
  function newElements() {
    return { a: 1, e: 0, n: 0, M0: 0, Px: 1, Py: 0, Pz: 0, Qx: 0, Qy: 1, Qz: 0, b: 1 };
  }
  function elementsFromState(r, v, mu, el) {
    el = el || newElements();
    const rx = r[0], ry = r[1], rz = r[2], vx = v[0], vy = v[1], vz = v[2];
    const rr = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const v2 = vx * vx + vy * vy + vz * vz;
    const rv = rx * vx + ry * vy + rz * vz;
    const hx = ry * vz - rz * vy, hy = rz * vx - rx * vz, hz = rx * vy - ry * vx;
    const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
    const a = 1 / (2 / rr - v2 / mu);
    const k1 = v2 - mu / rr;
    const ex = (k1 * rx - rv * vx) / mu, ey = (k1 * ry - rv * vy) / mu, ez = (k1 * rz - rv * vz) / mu;
    const e = Math.sqrt(ex * ex + ey * ey + ez * ez);
    let Px, Py, Pz;
    if (e > 1e-9) { Px = ex / e; Py = ey / e; Pz = ez / e; } else { Px = rx / rr; Py = ry / rr; Pz = rz / rr; }
    const Wx = hx / hl, Wy = hy / hl, Wz = hz / hl;
    const Qx = Wy * Pz - Wz * Py, Qy = Wz * Px - Wx * Pz, Qz = Wx * Py - Wy * Px;
    let E0;
    if (e > 1e-9) E0 = Math.atan2(rv / (e * Math.sqrt(mu * a)), (1 - rr / a) / e);
    else E0 = Math.atan2(rx * Qx + ry * Qy + rz * Qz, rx * Px + ry * Py + rz * Pz);
    el.a = a; el.e = e;
    el.M0 = E0 - e * Math.sin(E0);
    el.n = Math.sqrt(mu / (a * a * a));
    el.b = a * Math.sqrt(Math.max(0, 1 - e * e));
    el.Px = Px; el.Py = Py; el.Pz = Pz; el.Qx = Qx; el.Qy = Qy; el.Qz = Qz;
    return el;
  }
  function propagate(el, dtDays, out, o) {
    o = o || 0;
    const e = el.e;
    const M = el.M0 + el.n * dtDays;
    let E = M + e * Math.sin(M);
    for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const x = el.a * (Math.cos(E) - e), y = el.b * Math.sin(E);
    out[o] = x * el.Px + y * el.Qx;
    out[o + 1] = x * el.Py + y * el.Qy;
    out[o + 2] = x * el.Pz + y * el.Qz;
    return out;
  }

  /* ---------------- body-fixed bases ---------------- */
  const vcross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const vnorm = (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };

  /* {P, Q, PQ} (EQJ unit {x,y,z}), W (deg), rate (deg/day) */
  function basisOf(id, date) {
    const rt = RT();
    if (rt && rt.supports(id)) {
      const b = rt.bodyBasis(id, date);
      return { P: b.P, Q: b.Q, PQ: b.PQ, W: b.W, rate: rt.SPIN_RATE[id] || 0 };
    }
    const ax = A().RotationAxis(id, toTime(date));
    const P = { x: ax.north.x, y: ax.north.y, z: ax.north.z };
    const Q = vnorm(vcross({ x: 0, y: 0, z: 1 }, P));
    const PQ = vcross(P, Q);
    return { P, Q, PQ, W: mod(ax.spin, 360), rate: id === "Pluto" ? PLUTO_SPIN : 0 };
  }

  /* ---------------- frame + sampler ---------------- */
  function createFrame() {
    const f = {
      pos: {}, moon: new Float64Array(3), moonN: new Float64Array(3),
      orbN: {}, incl: {}, invN: new Float64Array([0, 0, 1]), invIncl: 0, invSeq: 0,
      W: {}, bases: {}, basisSeq: 0, heads: {}, vis: {},
      scale: "log", focusId: "Sun", selectedId: "",
      camLon: 0, camLat: 32, camDist: 400, gain: 1, trailDir: 1,
      show: { orbits: true, grid: true, labels: true, trails: true },
    };
    ORBITERS.forEach((id) => { f.pos[id] = new Float64Array(3); f.heads[id] = 0; f.orbN[id] = new Float64Array([0, 0, 1]); f.incl[id] = 0; });
    ["Sun", "Moon"].concat(ORBITERS).forEach((id) => {
      f.W[id] = 0;
      f.bases[id] = { P: [0, 1, 0], Q: [1, 0, 0], PQ: [0, 0, -1] };
    });
    BODIES.forEach((b) => { f.vis[b.id] = true; });
    f.moonN[2] = 1;
    return f;
  }

  function createSampler(opts) {
    const hz = (opts && opts.hz) || 3;
    const minWall = 1000 / hz;
    const el = {};
    ORBITERS.forEach((id) => { el[id] = newElements(); });
    el.Moon = newElements();
    const r = [0, 0, 0], v = [0, 0, 0];
    const W0 = {}, rate = {};
    const api = { sampledAt: NaN, wallAt: NaN, has: false };
    const bodyIds = ["Sun", "Moon"].concat(ORBITERS);

    function resample(simMs, wallMs, frame) {
      const Ast = A();
      const t = new Ast.AstroTime(new Date(simMs));
      let Lx = 0, Ly = 0, Lz = 0;
      for (let i = 0; i < ORBITERS.length; i++) {
        const id = ORBITERS[i];
        const s = Ast.HelioState(id, t);
        eqjToEcl(s.x, s.y, s.z, r, 0);
        eqjToEcl(s.vx, s.vy, s.vz, v, 0);
        const e1 = elementsFromState(r, v, GM_SUN * (1 + (byId[id].mr || 0)), el[id]);
        // orbit normal (P x Q, ecliptic) and its inclination to the ecliptic
        const nx = e1.Py * e1.Qz - e1.Pz * e1.Qy, ny = e1.Pz * e1.Qx - e1.Px * e1.Qz, nz = e1.Px * e1.Qy - e1.Py * e1.Qx;
        const on = frame.orbN[id];
        if (on) { on[0] = nx; on[1] = ny; on[2] = nz; frame.incl[id] = Math.acos(Math.max(-1, Math.min(1, nz))) * RAD; }
        const m = byId[id].mr || 0;           // invariable plane: total angular momentum, sum of m (r x v)
        Lx += m * (r[1] * v[2] - r[2] * v[1]); Ly += m * (r[2] * v[0] - r[0] * v[2]); Lz += m * (r[0] * v[1] - r[1] * v[0]);
      }
      { const ll = Math.sqrt(Lx * Lx + Ly * Ly + Lz * Lz) || 1; frame.invN[0] = Lx / ll; frame.invN[1] = Ly / ll; frame.invN[2] = Lz / ll; frame.invIncl = Math.acos(Math.max(-1, Math.min(1, Lz / ll))) * RAD; frame.invSeq++; }
      const ms = Ast.GeoMoonState(t);
      eqjToEcl(ms.x, ms.y, ms.z, r, 0);
      eqjToEcl(ms.vx, ms.vy, ms.vz, v, 0);
      elementsFromState(r, v, GM_SUN * MOON_MR, el.Moon);
      for (let i = 0; i < bodyIds.length; i++) {
        const id = bodyIds[i];
        let b;
        try { b = basisOf(id, t.date); } catch (e) { b = { P: { x: 0, y: 0, z: 1 }, Q: { x: 1, y: 0, z: 0 }, PQ: { x: 0, y: -1, z: 0 }, W: 0, rate: 0 }; }
        const fb = frame.bases[id];
        fb.P = [b.P.x, b.P.y, b.P.z]; fb.Q = [b.Q.x, b.Q.y, b.Q.z]; fb.PQ = [b.PQ.x, b.PQ.y, b.PQ.z];
        W0[id] = b.W; rate[id] = b.rate;
      }
      frame.basisSeq++;
      api.sampledAt = simMs; api.wallAt = wallMs; api.has = true;
    }

    api.get = function (simMs, wallMs, frame, freezeSpin) {
      if (!api.has || wallMs - api.wallAt >= minWall || wallMs < api.wallAt || Math.abs(simMs - api.sampledAt) > 400 * 864e5) {
        resample(simMs, wallMs, frame);
      }
      const dd = (simMs - api.sampledAt) / 864e5;
      frame.simMs = simMs;   // for bodies propagated outside the sampler (distant dwarf planets, SkyTno)
      for (let i = 0; i < ORBITERS.length; i++) propagate(el[ORBITERS[i]], dd, frame.pos[ORBITERS[i]], 0);
      propagate(el.Moon, dd, frame.moon, 0);
      // Moon orbit normal (ecliptic), constant between samples
      const m = el.Moon;
      const nx = m.Py * m.Qz - m.Pz * m.Qy, ny = m.Pz * m.Qx - m.Px * m.Qz, nz = m.Px * m.Qy - m.Py * m.Qx;
      const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      frame.moonN[0] = nx / nl; frame.moonN[1] = ny / nl; frame.moonN[2] = nz / nl;
      if (!freezeSpin) {
        for (let i = 0; i < bodyIds.length; i++) frame.W[bodyIds[i]] = mod(W0[bodyIds[i]] + rate[bodyIds[i]] * dd, 360);
      }
      return frame;
    };
    api.reset = function () { api.has = false; api.sampledAt = NaN; api.wallAt = NaN; };
    return api;
  }

  /* ---------------- orbit lines ---------------- */
  function sampleOrbitPoint(id, ms, out, o) {
    const p = helioEcl(id, new Date(ms), [0, 0, 0]);
    out[o] = p[0]; out[o + 1] = p[1]; out[o + 2] = p[2];
    return out;
  }
  function sampleOrbit(id, centerMs, n, out) {
    const P = periodDays(id) * 864e5;
    const t0 = centerMs - P / 2;
    for (let i = 0; i < n; i++) sampleOrbitPoint(id, t0 + (P * i) / n, out, i * 3);
    return { t0Ms: t0, periodMs: P, epochMs: centerMs, n };
  }
  function orbitPhase(meta, simMs) {
    return (((simMs - meta.t0Ms) / meta.periodMs) % 1 + 1) % 1;
  }

  /* ---------------- info card ---------------- */
  function bodyCard(id, date) {
    const Ast = A();
    const t = toTime(date);
    const hp = helioEcl(id, t, [0, 0, 0]);
    const helioAU = Math.hypot(hp[0], hp[1], hp[2]);
    let geo = null; // EQJ geocentric vector
    let earthAU = null, speedKms = 0, speedRef = "sun", sunCon = false;
    if (id === "Moon") {
      const m = Ast.GeoMoon(t);
      geo = { x: m.x, y: m.y, z: m.z };
      earthAU = Math.hypot(m.x, m.y, m.z);
      const s = Ast.GeoMoonState(t);
      speedKms = Math.hypot(s.vx, s.vy, s.vz) * KMS_PER_AUD;
      speedRef = "earth";
    } else if (id === "Sun") {
      const e = Ast.HelioVector("Earth", t);
      geo = { x: -e.x, y: -e.y, z: -e.z };
      earthAU = Math.hypot(e.x, e.y, e.z);
      speedKms = 0;
    } else if (id === "Earth") {
      const e = Ast.HelioVector("Earth", t);
      geo = { x: -e.x, y: -e.y, z: -e.z };
      sunCon = true;
      const s = Ast.HelioState("Earth", t);
      speedKms = Math.hypot(s.vx, s.vy, s.vz) * KMS_PER_AUD;
    } else {
      const g = Ast.GeoVector(id, t, true);
      geo = { x: g.x, y: g.y, z: g.z };
      earthAU = Math.hypot(g.x, g.y, g.z);
      const s = Ast.HelioState(id, t);
      speedKms = Math.hypot(s.vx, s.vy, s.vz) * KMS_PER_AUD;
    }
    let con = null;
    try {
      const eq = Ast.EquatorFromVector(new Ast.Vector(geo.x, geo.y, geo.z, t));
      const c = Ast.Constellation(eq.ra, eq.dec);
      con = { symbol: c.symbol, name: c.name };
    } catch (e) { con = null; }
    return {
      helioAU: id === "Sun" ? 0 : helioAU,
      earthAU,
      lightSec: earthAU === null ? null : earthAU * AU_LIGHT_SEC,
      periodDays: periodDays(id),
      speedKms, speedRef, con, sunCon,
    };
  }

  /* ---------------- upcoming events (run only when a card opens) ---------------- */
  function nextEvents(id, date) {
    const Ast = A();
    const t = toTime(date);
    const out = [];
    const tryPush = (key, fn) => {
      try {
        const r = fn();
        if (r && r.d) out.push({ key, date: r.d, extra: r.extra || null });
      } catch (e) { /* ignore */ }
    };
    const dOf = (at) => (at ? at.date : null);
    if (id === "Mercury" || id === "Venus") {
      tryPush("infConj", () => ({ d: dOf(Ast.SearchRelativeLongitude(id, 0, t)) }));
      tryPush("supConj", () => ({ d: dOf(Ast.SearchRelativeLongitude(id, 180, t)) }));
      tryPush("elong", () => { const e = Ast.SearchMaxElongation(id, t); return { d: e.time.date, extra: { deg: e.elongation, vis: e.visibility === "morning" ? "morning" : "evening" } }; });
    } else if (id === "Earth") {
      tryPush(null, () => {
        const ap = Ast.SearchPlanetApsis("Earth", t);
        out.push({ key: ap.kind === 0 ? "peri" : "aph", date: ap.time.date, extra: { au: ap.dist_au } });
        return null;
      });
    } else if (id === "Moon") {
      tryPush("full", () => ({ d: dOf(Ast.SearchMoonPhase(180, t, 40)) }));
      tryPush("new", () => ({ d: dOf(Ast.SearchMoonPhase(0, t, 40)) }));
    } else if (id === "Sun") {
      tryPush(null, () => {
        const y = t.date.getUTCFullYear();
        const list = [];
        [y, y + 1].forEach((yy) => {
          const s = Ast.Seasons(yy);
          [s.mar_equinox, s.jun_solstice, s.sep_equinox, s.dec_solstice].forEach((x, i) => list.push({ i, d: x.date }));
        });
        const nxt = list.filter((x) => x.d.getTime() > t.date.getTime()).sort((a, b) => a.d - b.d)[0];
        if (nxt) out.push({ key: "season", date: nxt.d, extra: { i: nxt.i } });
        return null;
      });
    } else {
      tryPush("opp", () => ({ d: dOf(Ast.SearchRelativeLongitude(id, 0, t)) }));
      tryPush("conj", () => ({ d: dOf(Ast.SearchRelativeLongitude(id, 180, t)) }));
    }
    out.sort((a, b) => a.date - b.date);
    return out.slice(0, 2);
  }

  /* ---------------- orbit planes ---------------- */
  /* {inclDeg, nodeDeg, nEcl:[x,y,z]} of a planet's osculating orbit at `date` (ecliptic J2000). normal = P x Q. */
  function orbitElements(id, date) {
    const t = toTime(date), s = A().HelioState(id, t), r = [0, 0, 0], v = [0, 0, 0];
    eqjToEcl(s.x, s.y, s.z, r, 0); eqjToEcl(s.vx, s.vy, s.vz, v, 0);
    const e = elementsFromState(r, v, GM_SUN * (1 + (byId[id].mr || 0)));
    const nx = e.Py * e.Qz - e.Pz * e.Qy, ny = e.Pz * e.Qx - e.Px * e.Qz, nz = e.Px * e.Qy - e.Py * e.Qx;
    return { inclDeg: Math.acos(Math.max(-1, Math.min(1, nz))) * RAD, nodeDeg: mod(Math.atan2(nx, -ny) * RAD, 360), nEcl: [nx, ny, nz] };
  }
  /* unit normal of the invariable plane (ecliptic J2000): sum over the planets of m (r x v) */
  function invariableNormal(date) {
    const t = toTime(date), Ast = A(), r = [0, 0, 0], v = [0, 0, 0];
    let Lx = 0, Ly = 0, Lz = 0;
    for (let i = 0; i < ORBITERS.length; i++) {
      const id = ORBITERS[i], m = byId[id].mr || 0;
      if (!m) continue;
      const s = Ast.HelioState(id, t);
      eqjToEcl(s.x, s.y, s.z, r, 0); eqjToEcl(s.vx, s.vy, s.vz, v, 0);
      Lx += m * (r[1] * v[2] - r[2] * v[1]); Ly += m * (r[2] * v[0] - r[0] * v[2]); Lz += m * (r[0] * v[1] - r[1] * v[0]);
    }
    const l = Math.sqrt(Lx * Lx + Ly * Ly + Lz * Lz) || 1;
    return { n: [Lx / l, Ly / l, Lz / l], inclDeg: Math.acos(Lz / l) * RAD, nodeDeg: mod(Math.atan2(Lx / l, -Ly / l) * RAD, 360) };
  }

  /* ---------------- spin axis and precession axis (SKY-040) ----------------
     spin: the body's north pole (basisOf, IAU WGCCRE), flipped to the right-hand-rule pole for retrograde rotators so the
     obliquity reads 177° for Venus and 98° for Uranus, as the fact sheets give it.
     precession axis: the axis the spin axis circles. For the planets it is taken as the normal of the current orbit
     (r x v; the Laplace-plane normal differs by well under a degree); for Earth and the Moon (Cassini state) the ecliptic pole.
     Only measured precession periods are given; the rest are null ("not measured"), never estimated. */
  const RETRO = { Venus: 1, Uranus: 1, Pluto: 1 };
  const PRECESSION = {
    Earth: { yr: 25772, src: "IAU 2006 general precession, 50.29″/yr" },
    Mars: { yr: 171000, src: "InSight RISE (Le Maistre et al. 2023)" },
    Moon: { yr: 18.6, src: "Cassini's laws: follows the 18.6-year regression of the lunar nodes" },
  };
  function axisInfo(id, date) {
    if (!byId[id] || id === "Sun") return null;
    const b = basisOf(id, toDate(date)), sg = RETRO[id] ? -1 : 1;
    const spin = [0, 0, 0];
    eqjToEcl(sg * b.P.x, sg * b.P.y, sg * b.P.z, spin, 0);
    let prec = [0, 0, 1];
    if (id === "Earth" && global.SkyLtp) {   // SKY-057: the ecliptic of date (long-term precession), so the tilt is the obliquity of that year
      try { prec = global.SkyLtp.eclAxes(global.SkyLtp.epochOf(toDate(date).getTime())).prec.slice(); } catch (e) { prec = [0, 0, 1]; }
    } else if (id !== "Earth" && id !== "Moon") {
      const s = A().HelioState(id, toTime(date)), r = [0, 0, 0], v = [0, 0, 0];
      eqjToEcl(s.x, s.y, s.z, r, 0); eqjToEcl(s.vx, s.vy, s.vz, v, 0);
      const n = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]);
      prec = [n[0] / l, n[1] / l, n[2] / l];
    }
    const ls = Math.hypot(spin[0], spin[1], spin[2]);
    spin[0] /= ls; spin[1] /= ls; spin[2] /= ls;
    const c = Math.max(-1, Math.min(1, spin[0] * prec[0] + spin[1] * prec[1] + spin[2] * prec[2]));
    const P = PRECESSION[id] || null;
    return { spinEcl: spin, precEcl: prec, obliquityDeg: Math.acos(c) * RAD, retro: !!RETRO[id], precPeriodYr: P ? P.yr : null, precSrc: P ? P.src : "" };
  }
  /* orbit-line opacity factor from the camera's elevation above the reference plane (deg):
     edge-on, every orbit collapses into a line across the screen, so they are dimmed (never hidden). */
  function edgeOnFade(elevDeg) {
    const k = Math.max(0, Math.min(1, (elevDeg - 3) / 9));
    return k <= 0 ? 0.2 : (k >= 1 ? 1 : 0.2 + 0.8 * k * k * (3 - 2 * k));
  }

  /* orbit-line opacity from a segment's depth in front of the camera, relative to the focus distance: a segment far
     nearer than what the camera looks at (an outer orbit sweeping past the lens when zoomed on Earth) streaks across
     the whole screen, so it fades out. Same constants as SYS_ORBIT_FRAG in sky-webgl.js (0.2 and 0.7). */
  function nearFade(depth, camDist) {
    const k = Math.max(0, Math.min(1, (depth / camDist - 0.2) / 0.5));
    return k * k * (3 - 2 * k);
  }

  const api = {
    axisInfo, edgeOnFade, nearFade, RETRO,
    DEG, RAD, CO, SO, KM_PER_AU, AU_LIGHT_SEC, KMS_PER_AUD, OBL, GM_SUN, ORBIT_N, PLUTO_SPIN,
    BODIES, ORBITERS, SCALES, GRID_AU, byId, SIM_MIN_MS, SIM_MAX_MS,
    mapRadius, mapEclToWorld, eqjToEcl, eqjToWorld, visibleIn, periodDays,
    helioEcl, eclLonDeg, eclLatDeg, elementsFromState, newElements, propagate, basisOf,
    orbitElements, invariableNormal, createFrame, createSampler, sampleOrbitPoint, sampleOrbit, orbitPhase, bodyCard, nextEvents,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkySolarSystem = api;
})(typeof window !== "undefined" ? window : globalThis);

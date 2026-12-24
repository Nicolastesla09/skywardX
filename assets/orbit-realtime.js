/* =====================================================================
   SkyOrbitRealtime - physical rotation / lighting / moon state for orbit3d.
   Pure maths on the vendored Astronomy Engine (global.Astronomy).
   UMD-style: module.exports under node (unit tests), window.SkyOrbitRealtime in the browser.
   All vectors are EQJ (J2000 equatorial), plain {x,y,z} or [x,y,z] where noted.
   Models: IAU WGCCRE (Archinal et al. 2018) via Astronomy.RotationAxis; Earth uses GAST.
   ===================================================================== */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const AU_KM = 149597870.7;
  const A = () => global.Astronomy;

  // IAU rotation rate (deg/day)
  const SPIN_RATE = {
    Sun: 14.1844, Mercury: 6.1385108, Venus: -1.4813688, Earth: 360.98564736629, Moon: 13.17635815,
    Mars: 350.89198226, Jupiter: 870.536, Saturn: 810.7939024, Uranus: -501.1600928, Neptune: 536.3128492, Pluto: 56.3625225,
  };
  // body east longitude at texture u = 0.5 (verified: Earth, Moon, Mars, Pluto; others arbitrary / approximate)
  const TEX_LON0 = { Sun: 0, Mercury: 0, Venus: 0, Earth: 0, Moon: 0, Mars: 0, Jupiter: 0, Saturn: 0, Uranus: 0, Neptune: 0, Pluto: 0 };
  const MEAN_KM = { moon: 384400, io: 421700, europa: 671034, ganymede: 1070412, callisto: 1882709 };
  const NO_SEASONS = { Sun: 1, Mercury: 1, Venus: 1, Jupiter: 1, Moon: 1 };

  // vector helpers
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const len = (a) => Math.sqrt(dot(a, a));
  const norm = (a) => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
  const neg = (a) => ({ x: -a.x, y: -a.y, z: -a.z });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
  const scale = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
  const arr = (a) => [a.x, a.y, a.z];
  const mod = (a, n) => ((a % n) + n) % n;
  const plain = (v) => ({ x: v.x, y: v.y, z: v.z });

  function supports(id) {
    return !!A() && Object.prototype.hasOwnProperty.call(SPIN_RATE, id);
  }

  function toTime(date) {
    return new (A().AstroTime)(date instanceof Date ? date : new Date(date));
  }

  /* Body-fixed basis in EQJ: pole P, node Q = norm(z x P), PQ = P x Q, and prime-meridian angle W (deg). */
  function bodyBasis(id, date) {
    const Ast = A();
    const t = toTime(date);
    let P, W;
    if (id === "Earth") {
      const g = Ast.SiderealTime(t) * 15 * DEG;
      const R = Ast.Rotation_EQD_EQJ(t);
      P = plain(Ast.RotateVector(R, new Ast.Vector(0, 0, 1, t)));
      const M0 = plain(Ast.RotateVector(R, new Ast.Vector(Math.cos(g), Math.sin(g), 0, t)));
      const Q = norm(cross({ x: 0, y: 0, z: 1 }, P));
      const PQ = cross(P, Q);
      W = mod(Math.atan2(dot(M0, PQ), dot(M0, Q)) * RAD, 360);
      return { P, Q, PQ, W };
    }
    const ax = Ast.RotationAxis(id, t);
    P = plain(ax.north);
    const Q = norm(cross({ x: 0, y: 0, z: 1 }, P));
    const PQ = cross(P, Q);
    W = mod(ax.spin, 360);
    return { P, Q, PQ, W };
  }

  /* Body-fixed direction helpers (basis + W) */
  function M(basis, lonRad) {
    const a = basis.W * DEG + lonRad;
    const c = Math.cos(a), s = Math.sin(a);
    return { x: basis.Q.x * c + basis.PQ.x * s, y: basis.Q.y * c + basis.PQ.y * s, z: basis.Q.z * c + basis.PQ.z * s };
  }
  function bodyToEqj(basis, latDeg, lonDeg) {
    const la = latDeg * DEG;
    const m = M(basis, lonDeg * DEG);
    const cl = Math.cos(la), sl = Math.sin(la);
    return { x: m.x * cl + basis.P.x * sl, y: m.y * cl + basis.P.y * sl, z: m.z * cl + basis.P.z * sl };
  }
  function eqjToBody(basis, v) {
    const n = norm(v);
    const lat = Math.asin(Math.max(-1, Math.min(1, dot(n, basis.P)))) * RAD;
    const lon = Math.atan2(dot(n, M(basis, Math.PI / 2)), dot(n, M(basis, 0))) * RAD;
    return { lat, lon };
  }

  function helioOf(id, t) {
    const Ast = A();
    if (id === "Sun") return { x: 0, y: 0, z: 0 };
    if (id === "Moon") return plain(add(Ast.HelioVector("Earth", t), Ast.GeoMoon(t)));
    return plain(Ast.HelioVector(id, t));
  }

  /* Unit vector from the body toward the Sun, or null for the Sun itself */
  function sunDirFrom(id, date) {
    if (id === "Sun") return null;
    return norm(neg(helioOf(id, toTime(date))));
  }

  /* Unit vector from the body toward the Earth (geocentre), or null for Earth */
  function earthDirFrom(id, date) {
    const Ast = A();
    const t = toTime(date);
    if (id === "Earth") return null;
    if (id === "Moon") return norm(neg(plain(Ast.GeoMoon(t))));
    if (id === "Sun") return norm(plain(Ast.HelioVector("Earth", t)));
    return norm(neg(plain(Ast.GeoVector(id, t, true))));
  }

  /* Geocentric J2000 RA/Dec (deg) of the body; Earth -> (0,0) */
  function geoRaDecJ2000(id, date) {
    const Ast = A();
    if (id === "Earth") return { ra: 0, dec: 0 };
    const t = toTime(date);
    const v = id === "Moon" ? Ast.GeoMoon(t) : (id === "Sun" ? neg(plain(Ast.HelioVector("Earth", t))) : Ast.GeoVector(id, t, true));
    const e = Ast.EquatorFromVector(new Ast.Vector(v.x, v.y, v.z, t));
    return { ra: e.ra * 15, dec: e.dec };
  }

  /* Planetocentric solar longitude Ls (deg). Quadrants: 0 spring-equinox of the north hemisphere. */
  function solarLongitude(id, date, basis) {
    const Ast = A();
    if (id === "Sun") return 0;
    const t = toTime(date);
    const hid = id === "Moon" ? "Earth" : id;
    const st = Ast.HelioState(hid, t);
    const r = { x: st.x, y: st.y, z: st.z }, v = { x: st.vx, y: st.vy, z: st.vz };
    const n = norm(cross(r, v));
    const b = basis || bodyBasis(id === "Moon" ? "Earth" : id, date);
    const V = norm(cross(b.P, n));
    const s = neg(norm(r));
    return mod(Math.atan2(dot(cross(n, V), s), dot(V, s)) * RAD, 360);
  }

  const SEASON_KEYS = ["spring", "summer", "autumn", "winter"];
  function seasonOf(ls) { return SEASON_KEYS[Math.floor(mod(ls, 360) / 90) % 4]; }

  function seasonInfo(id, date, basis, sun) {
    const b = basis || bodyBasis(id, date);
    const sd = sun || sunDirFrom(id, date);
    const ls = id === "Sun" ? 0 : solarLongitude(id, date, b);
    const subsolarLat = sd ? Math.asin(Math.max(-1, Math.min(1, dot(sd, b.P)))) * RAD : 0;
    return {
      ls, subsolarLat,
      north: seasonOf(ls), south: seasonOf(ls + 180),
      noSeasons: !!NO_SEASONS[id],
    };
  }

  /* Moons with a real ephemeris in Astronomy Engine (Earth: Moon; Jupiter: Galilean) */
  function moonsState(id, date) {
    const Ast = A();
    const t = toTime(date);
    if (id === "Earth") {
      const s = Ast.GeoMoonState(t);
      return [{ key: "moon", pos: { x: s.x, y: s.y, z: s.z }, vel: { x: s.vx, y: s.vy, z: s.vz } }];
    }
    if (id === "Jupiter") {
      const J = Ast.JupiterMoons(t);
      return ["io", "europa", "ganymede", "callisto"].map((k) => ({
        key: k, pos: { x: J[k].x, y: J[k].y, z: J[k].z }, vel: { x: J[k].vx, y: J[k].vy, z: J[k].vz },
      }));
    }
    return null;
  }

  const PHASE_KEYS = ["moonPhNew", "moonPhWaxingCrescent", "moonPhFirstQuarter", "moonPhWaxingGibbous",
    "moonPhFull", "moonPhWaningGibbous", "moonPhLastQuarter", "moonPhWaningCrescent"];
  function moonPhaseInfo(date) {
    const Ast = A();
    const t = toTime(date);
    const ill = Ast.Illumination("Moon", t);
    const phaseDeg = Ast.MoonPhase(t);
    const idx = Math.floor(mod(phaseDeg + 22.5, 360) / 45) % 8;
    return { fraction: ill.phase_fraction, angle: ill.phase_angle, phaseDeg, nameKey: PHASE_KEYS[idx] };
  }

  // Mars seasonal polar-cap edge (deg latitude, positive magnitude); approximate after MGS TES/MOC recession
  const MARS_LS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360];
  const MARS_N = [60, 65, 72, 80, 82, 82, 78, 68, 62, 58, 56, 56, 60];
  const MARS_S = [72, 62, 57, 53, 51, 50, 55, 60, 70, 80, 85, 85, 72];
  function interp(tab, ls) {
    const x = mod(ls, 360) / 30;
    const i = Math.min(11, Math.floor(x));
    const f = x - i;
    return tab[i] * (1 - f) + tab[i + 1] * f;
  }
  function marsSeason(ls) {
    const l = mod(ls, 360);
    const tri = (x, a, b, c) => (x <= a || x >= c ? 0 : (x < b ? (x - a) / (b - a) : (c - x) / (c - b)));
    return {
      ls: l,
      capNorthEdge: interp(MARS_N, l),
      capSouthEdge: interp(MARS_S, l),
      dustSeason: l >= 180 && l <= 330,
      acb: tri(l, 40, 90, 140),
    };
  }

  /* Cheap sampler: heavy Astronomy calls at most once per wall second (or on body change / big sim jump) */
  function createSampler() {
    let cache = null;
    function sample(id, simMs, wallMs) {
      const date = new Date(simMs);
      const basis = bodyBasis(id, date);
      const sun = sunDirFrom(id, date);
      const earth = earthDirFrom(id, date);
      const ra = geoRaDecJ2000(id, date);
      const moons = moonsState(id, date);
      const rate = SPIN_RATE[id] || 0;
      const season = seasonInfo(id, date, basis, sun);
      let moonBasis = null;
      if (id === "Earth") {
        const mb = bodyBasis("Moon", date);
        moonBasis = { P: arr(mb.P), Q: arr(mb.Q), PQ: arr(mb.PQ), W: mb.W };
      }
      let subsolar = { lat: 0, lon: 0 };
      if (sun) subsolar = eqjToBody(basis, sun);
      return {
        id, sim0: simMs, wall0: wallMs, basis, sun, earth, ra, moons, rate, season, moonBasis, subsolar,
      };
    }
    function build(c, simMs) {
      const dd = (simMs - c.sim0) / 86.4e6;
      const W = mod(c.basis.W + c.rate * dd, 360);
      const out = {
        bodyId: c.id,
        P: arr(c.basis.P), Q: arr(c.basis.Q), PQ: arr(c.basis.PQ), W,
        texLon0: TEX_LON0[c.id] || 0,
        rate: c.rate,
        sun: c.sun ? arr(c.sun) : null,
        earth: c.earth ? arr(c.earth) : null,
        anchor: { ra: c.ra.ra, dec: c.ra.dec },
        moons: null,
        moonBasis: c.moonBasis,
        subsolar: c.subsolar,
        season: c.season,
        sampledAt: c.sim0,
      };
      if (c.moons) {
        out.moons = c.moons.map((m) => {
          const p = { x: m.pos.x + m.vel.x * dd, y: m.pos.y + m.vel.y * dd, z: m.pos.z + m.vel.z * dd };
          const km = len(p) * AU_KM;
          return {
            key: m.key, pos: arr(p), normal: arr(norm(cross(m.pos, m.vel))),
            distRatio: km / (MEAN_KM[m.key] || km),
          };
        });
      }
      // moon-phase-aware moon orientation (Earth target): advance W with the Moon's own rate
      if (out.moonBasis) out.moonBasis = Object.assign({}, out.moonBasis, { W: mod(out.moonBasis.W + SPIN_RATE.Moon * dd, 360) });
      return out;
    }
    return {
      get(id, simMs, wallMs) {
        if (!supports(id)) return null;
        if (!cache || cache.id !== id || wallMs - cache.wall0 >= 1000 || Math.abs(simMs - cache.sim0) > 30 * 60000) {
          cache = sample(id, simMs, wallMs);
        }
        return build(cache, simMs);
      },
      reset() { cache = null; },
    };
  }

  // rt frame (array form from the sampler) -> basis object usable with bodyToEqj / eqjToBody
  function basisFromFrame(rt) {
    const o = (a) => ({ x: a[0], y: a[1], z: a[2] });
    return { P: o(rt.P), Q: o(rt.Q), PQ: o(rt.PQ), W: rt.W + (rt.texLon0 || 0) };
  }
  const vobj = (a) => ({ x: a[0], y: a[1], z: a[2] });

  const api = {
    basisFromFrame, vobj,
    SPIN_RATE, TEX_LON0, MEAN_KM, supports, bodyBasis, bodyToEqj, eqjToBody, sunDirFrom, earthDirFrom,
    geoRaDecJ2000, solarLongitude, seasonInfo, moonsState, moonPhaseInfo, marsSeason, createSampler,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyOrbitRealtime = api;
})(typeof window !== "undefined" ? window : globalThis);

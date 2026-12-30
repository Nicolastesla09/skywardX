/* SKY-229: the numbers behind the spacecraft workshop. SI units, metres, y up from the aft edge, +z is the belly
   (windward) side, the flaps lie along x. Pure: tested in node (tests/ship-core.test.mjs).
   The vehicle is a steel ship 9 m across and 50 m long, drawn from public figures of ships of this kind; it is not
   the maker's drawing. Strengths are representative values for preliminary sizing, never design allowables. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(); else root.ShipCore = make();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const G0 = 9.80665, SB = 5.670374e-8;

  /* ---------- the shape ---------- */
  const RING = 1.83, R = 4.5;
  const GEO = {
    R, RING, L: 50, noseY: 20 * RING, noseP: 1.9, noseQ: 0.72, domeH: 2.7,
    lox: [3 * RING, 8 * RING],      // cylinder part of the oxygen tank (aft dome bulges down, common dome up)
    ch4: [8 * RING, 13 * RING],     // methane tank, closed by the forward dome (bulges up)
    bay: [13 * RING, 20 * RING],
    aftFlap: { y0: 1.2, y1: 9.6, reach: 4.6 }, foreFlap: { y0: 38.4, y1: 44.6, reach: 3.0 },
    engines: { sea: { n: 3, ring: 1.05, exit: 1.3 }, vac: { n: 3, ring: 2.85, exit: 2.3 } },
    rho: { lox: 1141, ch4: 423 },
  };
  /* outer radius at height y */
  function radius(y) {
    if (y <= GEO.noseY) return R;
    const s = Math.min(1, (y - GEO.noseY) / (GEO.L - GEO.noseY));
    return R * Math.pow(Math.max(0, 1 - Math.pow(s, GEO.noseP)), GEO.noseQ);
  }
  const DOME_V = (2 / 3) * Math.PI * R * R * GEO.domeH;
  const cyl = ([a, b]) => Math.PI * R * R * (b - a);
  const tankVolume = (id) => (id === "lox" ? cyl(GEO.lox) + 2 * DOME_V : cyl(GEO.ch4));   // the common dome takes from the methane what the forward dome gives
  const propellant = () => ({ lox: tankVolume("lox") * GEO.rho.lox * 0.97, ch4: tankVolume("ch4") * GEO.rho.ch4 * 0.97 });

  /* ---------- materials ---------- rho kg/m3; E, y (yield or first-crack), u (ultimate) in Pa, at room temperature and at 77-90 K;
     Tmax degC for short service; K toughness MPa sqrt(m) cold; weld = strength kept across a joint; a 1/K; k W/mK; eps emissivity when hot.
     role: "shell" can carry tank and skin loads, "hot" shields or insulates, "engine" chambers and nozzles, "story" is fiction */
  const M = (o) => Object.freeze(o);
  const MATERIALS = [
    M({ id: "steel", role: "shell", rho: 7900, E: 193e9, Ec: 208e9, nu: 0.29, y: 700e6, u: 900e6, yc: 1000e6, uc: 1500e6, Tmax: 815, K: 200, weld: 0.85, a: 17.3e-6, k: 16, eps: 0.8, lox: true }),
    M({ id: "alli", role: "shell", rho: 2710, E: 78e9, Ec: 84e9, nu: 0.33, y: 540e6, u: 580e6, yc: 620e6, uc: 700e6, Tmax: 150, K: 42, weld: 0.7, a: 22.5e-6, k: 88, eps: 0.2, lox: true }),
    M({ id: "titanium", role: "shell", rho: 4430, E: 114e9, Ec: 124e9, nu: 0.34, y: 880e6, u: 950e6, yc: 1400e6, uc: 1500e6, Tmax: 400, K: 55, weld: 0.9, a: 8.6e-6, k: 6.7, eps: 0.5, lox: false }),
    M({ id: "carbon", role: "shell", rho: 1580, E: 58e9, Ec: 60e9, nu: 0.31, y: 240e6, u: 600e6, yc: 240e6, uc: 560e6, Tmax: 150, K: 35, weld: 0.6, a: 2e-6, k: 5, eps: 0.85, lox: false }),
    M({ id: "inconel", role: "engine", rho: 8190, E: 200e9, Ec: 212e9, nu: 0.29, y: 1030e6, u: 1280e6, yc: 1170e6, uc: 1650e6, Tmax: 700, K: 90, weld: 0.85, a: 13e-6, k: 11.4, eps: 0.8, lox: true }),
    M({ id: "copper", role: "engine", rho: 8800, E: 120e9, Ec: 130e9, nu: 0.34, y: 175e6, u: 360e6, yc: 220e6, uc: 460e6, Tmax: 750, K: 100, weld: 0.9, a: 17e-6, k: 320, eps: 0.5, lox: true }),
    M({ id: "ceramic", role: "hot", rho: 3150, E: 410e9, Ec: 415e9, nu: 0.17, y: 400e6, u: 400e6, yc: 400e6, uc: 400e6, Tmax: 1600, K: 4, weld: 0, a: 4.3e-6, k: 110, eps: 0.85, lox: true }),
    M({ id: "cmc", role: "hot", rho: 2800, E: 230e9, Ec: 230e9, nu: 0.18, y: 170e6, u: 320e6, yc: 170e6, uc: 320e6, Tmax: 1300, K: 20, weld: 0, a: 4.6e-6, k: 15, eps: 0.85, lox: true }),
    M({ id: "max", role: "hot", rho: 4110, E: 277e9, Ec: 280e9, nu: 0.19, y: 275e6, u: 275e6, yc: 275e6, uc: 275e6, Tmax: 1250, K: 6.5, weld: 0, a: 8.2e-6, k: 40, eps: 0.8, lox: true }),
    M({ id: "akasha", role: "story", rho: 2650, E: 70e9, Ec: 70e9, nu: 0.25, y: 1850e6, u: 1850e6, yc: 1850e6, uc: 1850e6, Tmax: 1900, K: 10, weld: 1, a: 9e-6, k: 3, eps: 0.85, lox: true }),
  ];
  const material = (id) => MATERIALS.find((m) => m.id === id) || MATERIALS[0];

  /* ---------- hand calculations, used beside and against the finite elements ---------- */
  const hoop = (p, t, r) => p * (r || R) / t;
  const axialP = (p, t, r) => p * (r || R) / (2 * t);
  const mises = (a, b, s) => Math.sqrt(a * a - a * b + b * b + 3 * (s || 0) * (s || 0));
  /* NASA SP-8007, thin unstiffened cylinder squeezed along its axis: share of the classical load that tests allow */
  const knockdown = (t, r) => 1 - 0.901 * (1 - Math.exp(-Math.sqrt((r || R) / t) / 16));
  const classical = (E, nu, t, r) => E * t / ((r || R) * Math.sqrt(3 * (1 - nu * nu)));       // stress
  /* running load (N/m) the wall can take in compression. p helps twice in truth; only its direct pull is counted (safe side).
     st = { A area m2, I about its own middle m4, e offset of its middle from the skin's m, b spacing m } or null */
  function bucklingN(E, nu, t, p, st, r) {
    r = r || R;
    let N;
    if (st) {
      const As = st.A / st.b, z = As * st.e / (As + t), Dx = E * (t * t * t / 12 + t * z * z + st.I / st.b + As * (st.e - z) * (st.e - z));
      N = Math.max(0.65 * 2 / r * Math.sqrt(Dx * E * t), knockdown(t, r) * classical(E, nu, t, r) * t);   // long stringers over a hoop-stiff skin
    } else N = knockdown(t, r) * classical(E, nu, t, r) * t;
    return N + (p || 0) * r / 2;
  }
  /* axial force F (N, squeeze > 0), bending M (N m), pressure p: worst running squeeze round the ring (N/m), before the pressure's help */
  const runningN = (F, Mb, r) => F / (2 * Math.PI * (r || R)) + Math.abs(Mb) / (Math.PI * (r || R) * (r || R));
  /* margin of safety: allowed / (factor x present) - 1 */
  const margin = (allow, present, fs) => (present > 0 ? allow / (fs * present) - 1 : Infinity);
  /* a leaking hole, choked flow: seconds for the pressure in volume V to fall by the factor e */
  const leakTime = (V, area, T, gamma, Rg) => { const g = gamma || 1.4, r = Rg || 287; return V / (0.9 * area * Math.sqrt(g * r * T) * Math.pow(2 / (g + 1), (g + 1) / (2 * (g - 1)))); };

  /* ---------- air, and the way home ---------- */
  /* US Standard Atmosphere 1976 at 0, 10 ... 120 km: density kg/m3 and temperature K; straight line in log density between */
  const RHO = [1.225, 0.41351, 0.088910, 0.018410, 3.9957e-3, 1.0269e-3, 3.0968e-4, 8.2829e-5, 1.8458e-5, 3.416e-6, 5.604e-7, 9.708e-8, 2.222e-8];
  const TEM = [288.15, 223.25, 216.65, 226.51, 250.35, 270.65, 247.02, 219.59, 198.64, 186.87, 195.08, 240, 360];
  function air(h) {
    const x = Math.min(11.9999, Math.max(0, h / 1e4)), i = Math.floor(x), f = x - i;
    const rho = h > 12e4 ? RHO[12] * Math.exp(-(h - 12e4) / 9000) : Math.exp(Math.log(RHO[i]) * (1 - f) + Math.log(RHO[i + 1]) * f), T = TEM[i] * (1 - f) + TEM[i + 1] * f;
    return { rho, T, a: Math.sqrt(1.4 * 287.05 * Math.min(T, 300)) };
  }
  /* Sutton and Graves: heat reaching the nose of a sphere of radius rn, W/m2. A long cylinder lying across the wind takes about 0.71 of it. */
  const heat = (rho, v, rn) => 1.7415e-4 * Math.sqrt(rho / rn) * v * v * v;
  const CYL = Math.SQRT1_2;
  /* a wall that glows away all it receives */
  const glowT = (q, eps) => Math.pow(Math.max(0, q) / (eps * SB), 0.25);
  /* heat over the body against the wind: c = cosine between the outward normal and the wind it faces; the lee side keeps a small share */
  const heatShare = (c) => (c > 0 ? 0.04 + 0.96 * Math.pow(c, 1.5) : 0.04 * Math.exp(3 * c));
  /* flight home, belly first at angle of attack aoa (degrees), from 120 km: every second [t s, h m, v m/s, path angle rad, q W/m2 on the belly line, g load, dyn Pa] */
  function entry(o) {
    const c = Object.assign({ m: 130e3, aoa: 65, v: 7800, h: 12e4, path: -1.2 }, o), RE = 6.371e6, GM = 3.986004e14, a = c.aoa * Math.PI / 180;
    const area = 2 * R * GEO.L * 0.86, CN = 1.35 * Math.sin(a) * Math.sin(a), CL = CN * Math.cos(a), CD = CN * Math.sin(a) + 0.04;
    let { v, h } = c, g = c.path * Math.PI / 180, t = 0; const out = [], dt = 0.25;
    while (t < 2400 && h > 2e4 && v > 300) {
      const A = air(h), dyn = 0.5 * A.rho * v * v, r = RE + h, gr = GM / (r * r), L = dyn * CL * area / c.m, D = dyn * CD * area / c.m;
      if (Math.abs(t - Math.round(t)) < 1e-9) out.push([t, h, v, g, CYL * heat(A.rho, v, R) * Math.pow(Math.sin(a), 1.5), Math.hypot(L, D) / G0, dyn]);
      /* the lift is rolled aside when it would throw the ship back up */
      const lift = g > 0 ? 0.25 * L : L;
      v += (-D - gr * Math.sin(g)) * dt; g += ((lift - gr * Math.cos(g)) / v + v * Math.cos(g) / r) * dt; h += v * Math.sin(g) * dt; t += dt;
    }
    return out;
  }

  return { G0, SB, GEO, radius, tankVolume, propellant, MATERIALS, material, hoop, axialP, mises, knockdown, classical, bucklingN, runningN, margin, leakTime, air, heat, CYL, glowT, heatShare, entry };
});

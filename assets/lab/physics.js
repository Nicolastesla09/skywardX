/* SKY-176: the numbers behind the lab. SI units unless a line says otherwise. Pure: tested in node.
   Surface gravity, radius and air density: NASA planetary fact sheets. Black hole: Schwarzschild metric, lengths in R_s, c = 1.
   Wormhole: James, von Tunzelmann, Franklin and Thorne 2015 (arXiv 1502.03809), equations 5 and A.7. */
(function (root) {
  "use strict";
  const G = 6.6743e-11, C = 299792458, SUN = 1.98847e30, LY = 9.4607304725808e15, YEAR = 31557600;
  const SOUND_MS = 343, AU = 1.495978707e11, HORIZON_LY = 46.5e9, CMB_LY = 45.7e9, L_SUN = 3.828e26, EARTH_POWER_W = 2.0e13;
  const EARTH_KG = 5.9722e24, EARTH_R = 6.371e6, JUPITER_KG = 1.8981e27, JUPITER_R = 6.9911e7;
  /* m kg, R m, g m/s2 at the ground, air kg/m3 */
  const WORLDS = {
    earth: { m: 5.9722e24, R: 6.371e6, g: 9.82, air: 1.217 }, moon: { m: 7.346e22, R: 1.7374e6, g: 1.62, air: 0 }, mars: { m: 6.4171e23, R: 3.3895e6, g: 3.71, air: 0.02 },
    venus: { m: 4.8675e24, R: 6.0518e6, g: 8.87, air: 65 }, mercury: { m: 3.3011e23, R: 2.4397e6, g: 3.7, air: 0 }, titan: { m: 1.3452e23, R: 2.5747e6, g: 1.35, air: 5.4 }, pluto: { m: 1.303e22, R: 1.1883e6, g: 0.62, air: 0 }, jupiter: { m: 1.8981e27, R: 6.9911e7, g: 24.79, air: null },
  };
  /* k in a = g - k rho v^2 */
  const BALL = 0.5 * 0.47 * Math.PI * 0.05 ** 2 / 4, FEATHER = 9.82 / (1.217 * 1.1 ** 2);
  /* one step of a fall: s = { y height, v downward speed }; exact for constant drag factor over the step */
  function fall(s, dt, g, kr) { if (kr <= 0) { s.y -= s.v * dt + 0.5 * g * dt * dt; s.v += g * dt; return s; } const vt = Math.sqrt(g / kr), a = Math.atanh(Math.max(-0.999999, Math.min(0.999999, s.v / vt))) + g * dt / vt, v1 = vt * Math.tanh(a); s.y -= (s.v + v1) / 2 * dt; s.v = v1; return s; }
  /* time and speed at the ground from height h */
  function drop(h, g, kr) { const s = { y: h, v: 0 }; let t = 0; const dt = 1 / 480; while (s.y > 0 && t < 600) { const y = s.y; fall(s, dt, g, kr); t += dt; if (s.y <= 0) { t -= dt * (0 - s.y) / Math.max(1e-9, y - s.y); break; } } return { t, v: s.v }; }
  const JUMP = Math.sqrt(2 * 9.82 * 0.45), jump = (g) => ({ h: JUMP * JUMP / 2 / g, t: 2 * JUMP / g });

  /* flight round a world: r, v as [x, y] */
  const circ = (GM, r) => Math.sqrt(GM / r), esc = (GM, r) => Math.sqrt(2 * GM / r);
  function orbit(GM, R, r, v) {
    const d = Math.hypot(r[0], r[1]), v2 = v[0] ** 2 + v[1] ** 2, E = v2 / 2 - GM / d, h = Math.abs(r[0] * v[1] - r[1] * v[0]), e = Math.sqrt(Math.max(0, 1 + 2 * E * h * h / (GM * GM))), low = h * h / (GM * (1 + e)), out = r[0] * v[0] + r[1] * v[1];
    if (E >= 0) return { kind: low < R && out < 0 ? "hit" : "escape", e, low, high: Infinity, T: Infinity, vInf: Math.sqrt(2 * E) }; const a = -GM / (2 * E); return { kind: low < R ? "hit" : "orbit", e, low, high: a * (1 + e), a, T: 2 * Math.PI * Math.sqrt(a ** 3 / GM) };
  }
  /* kick-drift-kick */
  function swing(GM, s, dt) { const n = Math.max(1, Math.ceil(dt / (0.012 * Math.hypot(s.r[0], s.r[1]) ** 1.5 / Math.sqrt(GM)))), q = dt / n, acc = () => { const k = -GM / Math.hypot(s.r[0], s.r[1]) ** 3; return [s.r[0] * k, s.r[1] * k]; }; let a = acc(); for (let i = 0; i < n; i++) { s.v[0] += a[0] * q / 2; s.v[1] += a[1] * q / 2; s.r[0] += s.v[0] * q; s.r[1] += s.v[1] * q; a = acc(); s.v[0] += a[0] * q / 2; s.v[1] += a[1] * q / 2; } return s; }

  /* black hole. Something thrown at r with speed v (seen by someone standing there), angle a: 0 straight in, 90 sideways, 180 out */
  function thrown(r, v, a, light) { const f = Math.sqrt(1 - 1 / r), g = light ? 1 : 1 / Math.sqrt(1 - v * v), w = light ? 1 : v; return { r, phi: 0, pr: -g * w * Math.cos(a) * (light ? 1 : f) * (light ? 1 : 1), L: r * g * w * Math.sin(a) / (light ? f : 1), E: light ? 1 : g * f, tau: 0, t: 0, light: !!light }; }
  /* d2r/dtau2 for M = 1/2; light uses its own running number instead of time */
  const pull = (r, L, light) => (light ? 0 : -0.5 / (r * r)) + L * L / r ** 3 - 1.5 * L * L / r ** 4;
  function ride(s, h) { const k = (r) => pull(r, s.L, s.light), r0 = s.r, p0 = s.pr, k1r = p0, k1p = k(r0), k2r = p0 + h / 2 * k1p, k2p = k(r0 + h / 2 * k1r), k3r = p0 + h / 2 * k2p, k3p = k(r0 + h / 2 * k2r), k4r = p0 + h * k3p, k4p = k(r0 + h * k3r); const m = Math.max(0.02, r0 + h / 2 * k2r); s.phi += h * s.L / (m * m); if (m > 1) s.t += h * s.E / (1 - 1 / m); s.r = Math.max(0.01, r0 + h / 6 * (k1r + 2 * k2r + 2 * k3r + k4r)); s.pr = p0 + h / 6 * (k1p + 2 * k2p + 2 * k3p + k4p); s.tau += h; return s; }
  const hstep = (r) => 0.012 * Math.min(8, Math.max(0.35, r));
  /* what someone standing at r must do to go round in a circle; none inside 1.5 R_s */
  const circV = (r) => (r > 1.5 ? Math.sqrt(0.5 / (r - 1)) : null), slow = (r) => Math.sqrt(Math.max(0, 1 - 1 / r)), rs = (kg) => 2 * G * kg / (C * C);
  /* distance in R_s at which a star like the Sun is torn apart, and its own size in R_s */
  const tide = (kg) => ({ at: 6.957e8 * Math.cbrt(kg / SUN) / rs(kg), size: 6.957e8 / rs(kg) });
  /* fluid Roche tidal disruption radius for any planet or star, normalized by R_s */
  function rocheBody(bhKg, bodyKg, bodyR) {
    if (!Number.isFinite(bhKg) || !Number.isFinite(bodyKg) || !Number.isFinite(bodyR) || bhKg <= 0 || bodyKg <= 0 || bodyR <= 0) return { at: 0, size: 0 };
    const Rs = rs(bhKg);
    return { at: (2.44 * bodyR * Math.cbrt(bhKg / bodyKg)) / Rs, size: bodyR / Rs };
  }

  /* wormhole: radius of the sphere at distance l along the tunnel; rho throat, a half length, M how gently it opens */
  function worm(l, rho, a, M) { const d = Math.abs(l) - a; if (d <= 0) return { r: rho, dr: 0 }; const x = 2 * d / (Math.PI * M); return { r: rho + M * (x * Math.atan(x) - 0.5 * Math.log(1 + x * x)), dr: Math.sign(l) * 2 / Math.PI * Math.atan(x) }; }
  function wormRay(l, cos, rho, a, M) { let w = worm(l, rho, a, M), p = cos, B = w.r * Math.sqrt(Math.max(0, 1 - cos * cos)), psi = 0; for (let i = 0; i < 6000 && Math.abs(l) < 60 * rho; i++) { const h = 0.01 * w.r, pm = p + h / 2 * B * B * w.dr / w.r ** 3, lm = l + h / 2 * p, m = worm(lm, rho, a, M); psi += h * B / m.r ** 2; p += h * B * B * m.dr / m.r ** 3; l += h * pm; w = worm(l, rho, a, M); } return { l, p, psi, B }; }
  /* Morris–Thorne / James–von Tunzelmann–Franklin–Thorne embedding height z(l) */
  function wormEmbed(l, rho, a, M, steps) {
    const L = Number.isFinite(l) ? l : 0;
    const R = Number.isFinite(rho) && rho > 0 ? rho : 1;
    const A = Number.isFinite(a) && a >= 0 ? a : 0.1;
    const MM = Number.isFinite(M) && M > 0 ? M : 0.1;
    const n = Number.isFinite(steps) && steps > 0 ? Math.max(4, Math.floor(steps)) : 96;
    const w = worm(L, R, A, MM);
    if (L === 0) return { r: w.r, dr: w.dr, z: 0 };
    const absL = Math.abs(L), dl = absL / n;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const lm = (i + 0.5) * dl;
      const dr = worm(lm, R, A, MM).dr;
      sum += Math.sqrt(Math.max(0, 1 - dr * dr));
    }
    return { r: w.r, dr: w.dr, z: Math.sign(L) * sum * dl };
  }
  /* Morris & Thorne (1988) order-of-magnitude exotic negative energy density scale (J/m^3) */
  function wormExoticDensity(rhoMeters) {
    if (!Number.isFinite(rhoMeters) || rhoMeters <= 0) return NaN;
    return -(C ** 4) / (8 * Math.PI * G * rhoMeters * rhoMeters);
  }
  /* Dyson collector harvest power and Kardashev index */
  function dysonHarvest(coverage, efficiency) {
    const cov = Number.isFinite(coverage) ? Math.min(1, Math.max(0, coverage)) : 0;
    const eff = Number.isFinite(efficiency) ? Math.min(1, Math.max(0, efficiency)) : 0.35;
    const watts = cov * eff * L_SUN;
    const earthMultiples = watts / EARTH_POWER_W;
    const kardashev = watts > 0 ? (Math.log10(watts) - 6) / 10 : 0;
    return { coverage: cov, efficiency: eff, watts, earthMultiples, kardashev };
  }

  /* a trip at constant speed */
  const gamma = (b) => 1 / Math.sqrt(1 - b * b), trip = (ly, b) => ({ home: ly / b, ship: ly / b / gamma(b), long: ly / gamma(b) }), seen = (cosShip, b) => (cosShip - b) / (1 - b * cosShip), doppler = (cosShip, b) => 1 / (gamma(b) * (1 - b * cosShip));

  /* continuous velocity slider u in [0, 1]: rest -> Mach 1 -> Mach 10 -> orbital -> 0.01c -> eta=26 */
  const ETA_01 = Math.atanh(0.01), ETA_MAX = 26.0;
  function speedFromControl(u) {
    const x = Number.isFinite(u) ? Math.min(1, Math.max(0, u)) : 0;
    if (x <= 0.0001) return { v: 0, beta: 0, mach: 0, gamma: 1, eta: 0, regime: "rest" };
    let v, beta, eta, gam;
    if (x <= 0.13) {
      const f = (x - 0.0001) / (0.13 - 0.0001);
      v = Math.pow(SOUND_MS, f);
      beta = v / C;
      eta = Math.atanh(Math.min(0.999999999999, beta));
      gam = Math.cosh(eta);
    } else if (x <= 0.24) {
      const f = (x - 0.13) / (0.24 - 0.13);
      v = SOUND_MS * Math.pow(10, f);
      beta = v / C;
      eta = Math.atanh(Math.min(0.999999999999, beta));
      gam = Math.cosh(eta);
    } else if (x <= 0.46) {
      const f = (x - 0.24) / (0.46 - 0.24);
      const v0 = 10 * SOUND_MS, v1 = 0.01 * C;
      v = v0 * Math.pow(v1 / v0, f);
      beta = v / C;
      eta = Math.atanh(beta);
      gam = Math.cosh(eta);
    } else {
      const f = (x - 0.46) / (1 - 0.46);
      eta = ETA_01 + (ETA_MAX - ETA_01) * Math.pow(f, 1.85);
      beta = Math.min(0.999999999999999, Math.tanh(eta));
      gam = Math.cosh(eta);
      v = beta * C;
    }
    const mach = v / SOUND_MS;
    let regime;
    if (v <= 0) regime = "rest";
    else if (mach < 1) regime = "subsonic";
    else if (mach < 5) regime = "supersonic";
    else if (v < 7000) regime = "hypersonic";
    else if (v < 11200) regime = "orbital";
    else if (beta < 0.05) regime = "interplanetary";
    else if (gam < 10) regime = "relativistic";
    else regime = "ultrarelativistic";
    return { v, beta, mach, gamma: gam, eta, regime };
  }

  /* 9 cosmic scale layers from Earth LEO to the 46.5 Gly Particle Horizon */
  const COSMIC_LAYERS = [
    { id: "earth", vi: "Trái Đất & Quỹ đạo thấp", en: "Earth & Low Orbit", minLy: 0, maxLy: 1.5e-5 },
    { id: "moon", vi: "Mặt Trăng (384.400 km)", en: "Moon (384,400 km)", minLy: 1.5e-5, maxLy: 1.5e-4 },
    { id: "solar", vi: "Hệ Mặt Trời", en: "Solar System", minLy: 1.5e-4, maxLy: 0.05 },
    { id: "neigh", vi: "Láng giềng Sao (Proxima…)", en: "Stellar Neighbourhood", minLy: 0.05, maxLy: 200 },
    { id: "galaxy", vi: "Dải Ngân Hà", en: "Milky Way Galaxy", minLy: 200, maxLy: 1.6e5 },
    { id: "local", vi: "Nhóm Địa Phương (Andromeda)", en: "Local Group (Andromeda)", minLy: 1.6e5, maxLy: 1.2e7 },
    { id: "lani", vi: "Siêu đám Laniakea", en: "Laniakea Supercluster", minLy: 1.2e7, maxLy: 8e8 },
    { id: "web", vi: "Mạng lưới Vũ trụ", en: "Cosmic Web", minLy: 8e8, maxLy: 3e10 },
    { id: "horizon", vi: "Chân trời hạt (46,5 tỷ ly)", en: "Particle Horizon (46.5 Gly)", minLy: 3e10, maxLy: Infinity },
  ];
  function cosmicMilestone(ly) {
    const d = Number.isFinite(ly) && ly >= 0 ? ly : 0;
    for (let i = 0; i < COSMIC_LAYERS.length; i++) {
      const m = COSMIC_LAYERS[i];
      if (d < m.maxLy) return m;
    }
    return COSMIC_LAYERS[COSMIC_LAYERS.length - 1];
  }

  const api = {
    G, C, SUN, LY, YEAR, SOUND_MS, AU, HORIZON_LY, CMB_LY, L_SUN, EARTH_POWER_W, EARTH_KG, EARTH_R, JUPITER_KG, JUPITER_R,
    WORLDS, BALL, FEATHER, JUMP, fall, drop, jump, circ, esc, orbit, swing, thrown, ride, hstep, pull, circV, slow, rs,
    tide, rocheBody, worm, wormRay, wormEmbed, wormExoticDensity, dysonHarvest, gamma, trip, seen, doppler,
    speedFromControl, COSMIC_LAYERS, cosmicMilestone,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api; root.LabPhysics = api;
})(typeof window !== "undefined" ? window : globalThis);

/* SKY-176: the numbers behind the lab. SI units unless a line says otherwise. Pure: tested in node.
   Surface gravity, radius and air density: NASA planetary fact sheets. Black hole: Schwarzschild metric, lengths in R_s, c = 1.
   Wormhole: James, von Tunzelmann, Franklin and Thorne 2015 (arXiv 1502.03809), equations 5 and A.7. */
(function (root) {
  "use strict";
  const G = 6.6743e-11, C = 299792458, SUN = 1.98847e30, LY = 9.4607304725808e15, YEAR = 31557600;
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

  /* wormhole: radius of the sphere at distance l along the tunnel; rho throat, a half length, M how gently it opens */
  function worm(l, rho, a, M) { const d = Math.abs(l) - a; if (d <= 0) return { r: rho, dr: 0 }; const x = 2 * d / (Math.PI * M); return { r: rho + M * (x * Math.atan(x) - 0.5 * Math.log(1 + x * x)), dr: Math.sign(l) * 2 / Math.PI * Math.atan(x) }; }
  function wormRay(l, cos, rho, a, M) { let w = worm(l, rho, a, M), p = cos, B = w.r * Math.sqrt(Math.max(0, 1 - cos * cos)), psi = 0; for (let i = 0; i < 6000 && Math.abs(l) < 60 * rho; i++) { const h = 0.01 * w.r, pm = p + h / 2 * B * B * w.dr / w.r ** 3, lm = l + h / 2 * p, m = worm(lm, rho, a, M); psi += h * B / m.r ** 2; p += h * B * B * m.dr / m.r ** 3; l += h * pm; w = worm(l, rho, a, M); } return { l, p, psi, B }; }

  /* a trip at constant speed */
  const gamma = (b) => 1 / Math.sqrt(1 - b * b), trip = (ly, b) => ({ home: ly / b, ship: ly / b / gamma(b), long: ly / gamma(b) }), seen = (cosShip, b) => (cosShip - b) / (1 - b * cosShip), doppler = (cosShip, b) => 1 / (gamma(b) * (1 - b * cosShip));
  const api = { G, C, SUN, LY, YEAR, WORLDS, BALL, FEATHER, JUMP, fall, drop, jump, circ, esc, orbit, swing, thrown, ride, hstep, pull, circV, slow, rs, tide, worm, wormRay, gamma, trip, seen, doppler }; if (typeof module !== "undefined" && module.exports) module.exports = api; root.LabPhysics = api;
})(typeof window !== "undefined" ? window : globalThis);

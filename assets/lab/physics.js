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

  /* ---------- SKY-250: a body torn apart by a black hole ----------
     Lengths in R_s, times in seconds unless a line says otherwise. Sources: Hills 1975 and Rees 1988 (tidal radius,
     half the debris bound, t^-5/3), Evans and Kochanek 1989 (nearly flat spread of energy), Phinney 1989 (fall-back
     rate), Stone, Sari and Loeb 2013 (arXiv 1210.3374: the spread is fixed at r_t whatever the depth), Guillochon and
     Ramirez-Ruiz 2013 (arXiv 1206.2350: how much is torn off), Gezari 2021 (arXiv 2104.14580: fall-back time). */
  const SUN_R = 6.957e8;
  /* r_t = R (M / m)^(1/3), the distance at which the hole's tide beats the body's own gravity; size = R in R_s */
  function tidalBody(bhKg, bodyKg, bodyR) { const Rs = rs(bhKg); return { at: bodyR * Math.cbrt(bhKg / bodyKg) / Rs, size: bodyR / Rs }; }
  /* the spread of orbital energy frozen in at r_t, de = G M R / r_t^2; the most bound gas goes out to 2 amb and is back
     after tfb; the fastest thrown-out gas leaves at vinf */
  function tdeSpread(bhKg, bodyKg, bodyR) {
    const rt = bodyR * Math.cbrt(bhKg / bodyKg), de = G * bhKg * bodyR / (rt * rt), a = G * bhKg / (2 * de);
    return { de, vinf: Math.sqrt(2 * de), amb: a / rs(bhKg), tfb: 2 * Math.PI * Math.sqrt(a ** 3 / (G * bhKg)) };
  }
  /* share of the mass torn off at depth beta = r_t / r_p: the fits C(beta) of Guillochon and Ramirez-Ruiz 2013, appendix A,
     for a polytrope of index 4/3 (a star like the Sun: all of it from beta 1.85) or 5/3 (a small star, or here a planet:
     all of it from beta 0.9) */
  function massStripped(beta, gamma) {
    const soft = gamma > 1.5, lo = soft ? 0.5 : 0.6, full = soft ? 0.9 : 1.85;
    if (!(beta > 0)) return 0; if (beta >= full) return 1; const b = Math.max(lo, beta), b2 = b * b;
    const f = Math.exp(soft ? (3.1647 - 6.3777 * b + 3.1797 * b2) / (1 - 3.4137 * b + 2.4616 * b2) : (12.996 - 31.149 * b + 12.865 * b2) / (1 - 5.3232 * b + 6.4262 * b2));
    return beta < lo ? Math.min(1, f) * Math.max(0, (beta - lo + 0.1) / 0.1) : Math.min(1, f);
  }
  /* share of the body's mass per unit x = E / de. All torn off: flat, soft at the edges, half bound and half not. A core
     left over (share < 0.95): little near x = 0, shaped so that the fall-back goes as t^-9/4 (Coughlin and Nixon 2019) */
  const X_MAX = 1.1, shell = (x) => { const a = Math.abs(x); return a <= 0.9 ? 1 : a >= X_MAX ? 0 : 0.5 * (1 + Math.cos(Math.PI * (a - 0.9) / 0.2)); };
  const lean = (share) => (share < 0.95 ? 7 / 8 : 0);
  const norm = {};
  function dmde(x, share) {
    const p = lean(share);
    if (!(p in norm)) { let s = 0; const n = 4400; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * X_MAX; s += shell(u) * u ** p * X_MAX / n; } norm[p] = s; }
    return share / 2 * shell(x) * Math.abs(x) ** p / norm[p];
  }
  /* gas with x < 0 is back at the hole after t = tfb (-x)^-3/2; so the rate at time t, in bodies per unit of tfb */
  function fallbackRate(t, tfb, share) { if (!(t > 0)) return 0; const x = Math.pow(tfb / t, 2 / 3); return dmde(x, share) * (2 / 3) * x * tfb / t; }

  /* the parabola of the incoming body, an exact Schwarzschild path (pull above) with the closest distance rp: how far round
     it has gone, phi, at each distance. Beyond Newton's parabola it turns by 2 delta. null if it goes in (rp < 2). */
  function parabolaGR(rp) {
    if (!(rp > 2.0001)) return null;
    const L = rp / Math.sqrt(rp - 1), s = { r: rp, pr: 0, phi: 0, L, E: 1, tau: 0, t: 0, light: false }, R = [rp], D = [0], far = Math.max(400 * rp, 2000);
    while (s.r < far) { ride(s, 0.004 * s.r ** 1.5); R.push(s.r); D.push(s.phi - Math.acos(Math.max(-1, 2 * rp / s.r - 1))); }
    /* delta rises as sqrt(1 - rp/r) near the closest point, so it is read on that scale */
    const S = R.map((r) => Math.sqrt(Math.max(0, 1 - rp / r))), top = R[R.length - 1];
    /* far out delta creeps to its limit as 1 / sqrt(r): the limit is read off the last stretch */
    let q = R.length - 1; while (R[q] > top / 4) q--;
    const tail = (D[D.length - 1] - D[q]) / (1 / Math.sqrt(R[q]) - 1 / Math.sqrt(top)), end = D[D.length - 1] + tail / Math.sqrt(top);
    const delta = (r) => {
      if (r <= rp) return 0; const k = Math.sqrt(1 - rp / r); let a = 0, b = S.length - 1;
      if (r >= top) return end - tail / Math.sqrt(r); while (b - a > 1) { const m = (a + b) >> 1; if (S[m] < k) a = m; else b = m; }
      return D[a] + (D[b] - D[a]) * (k - S[a]) / (S[b] - S[a] || 1);
    };
    return { rp, L, delta, precession: 2 * end };
  }
  /* Kepler's motion from the closest point rp, any energy (universal variable; inva = 1/a, mu = GM, in any one set of
     units): distance and true anomaly at time t from that point. turns: whole orbits gone by (bound only). */
  const stumpC = (z) => (z > 1e-6 ? (1 - Math.cos(Math.sqrt(z))) / z : z < -1e-6 ? (Math.cosh(Math.sqrt(-z)) - 1) / -z : 0.5 - z / 24);
  const stumpS = (z) => { if (z > 1e-6) { const q = Math.sqrt(z); return (q - Math.sin(q)) / (q * z); } if (z < -1e-6) { const q = Math.sqrt(-z); return (Math.sinh(q) - q) / (q * -z); } return 1 / 6 - z / 120; };
  function kepler(t, rp, inva, mu) {
    let turns = 0;
    if (inva > 0) { const P = 2 * Math.PI / Math.sqrt(mu * inva ** 3); turns = Math.round(t / P); t -= turns * P; }
    const T = Math.sqrt(mu) * Math.abs(t), k = 1 - inva * rp;
    let hi = Math.cbrt(6 * T) + 1e-12, lo = 0;
    if (rp > 0) hi = Math.min(hi, T / rp + 1e-12) * 1.5;
    if (inva < 0) hi = Math.min(hi, (Math.log(2 * T * (-inva) ** 1.5 / (1 - inva * rp) + 2) + 2) / Math.sqrt(-inva));
    const f = (c) => k * c * c * c * stumpS(inva * c * c) + rp * c - T;
    for (let i = 0; i < 80 && f(hi) < 0; i++) hi *= 1.6;
    let c = hi;
    for (let i = 0; i < 60; i++) {
      const v = f(c); if (v > 0) hi = c; else lo = c;
      const d = rp + c * c * stumpC(inva * c * c) * k; let n = c - v / d;
      if (!(n > lo && n < hi)) n = (lo + hi) / 2;
      if (Math.abs(n - c) < 1e-11 * (n + 1e-9)) { c = n; break; }
      c = n;
    }
    const r = rp + c * c * stumpC(inva * c * c) * k, e = 1 - inva * rp;
    const nu = e > 1e-9 ? Math.acos(Math.max(-1, Math.min(1, (rp * (1 + e) / r - 1) / e))) : 0;
    return { r, nu: t < 0 ? -nu : nu, turns };
  }
  /* one parcel of the torn body: energy x (in units of de), at time t after the closest point. de is de / c^2, lengths in
     R_s and times in R_s / c (mu = 1/2). The bend of Kepler's path by general relativity is that of the parabola. */
  function parcel(path, de, x, t) {
    const inva = -4 * x * de, k = kepler(t, path.rp, inva, 0.5), sign = k.nu < 0 ? -1 : 1;
    const each = k.turns ? 2 * Math.PI + 2 * path.delta(Math.max(path.rp, 2 / inva - path.rp)) : 0;
    return { r: k.r, phi: k.nu + sign * path.delta(k.r) + k.turns * each, turns: k.turns };
  }
  /* where the returning head of the stream runs into the gas still falling in: it has turned on by 2 delta */
  function selfCrossing(path, de) {
    const inva = 4 * de, e = 1 - inva * path.rp, turn = path.delta(2 / inva - path.rp);
    return path.rp * (1 + e) / Math.max(1e-6, 1 - e * Math.cos(turn));
  }

  /* ---------- SKY-250: light from anywhere round a hole to an eye standing still at radius rc ----------
     Light paths lie in a plane and obey u'' = -u + 1.5 u^2 with u = R_s / r. One table holds, for every angle alpha
     between a line of sight and the direction to the hole, u along the path as it goes round (the angle phi at the
     hole). A ray that goes in is carried on as u = 1 + (phi - phi there), one that gets away as u < 0: so at a given phi,
     u falls steadily with alpha and can be searched. rows are packed round the critical angle of the shadow. */
  const PHI_END = 3 * Math.PI, B_CRIT = 1.5 * Math.sqrt(3);
  function lensRows(rc) { const s = Math.min(1, B_CRIT * Math.sqrt(Math.max(0, 1 - 1 / rc)) / rc), a = Math.asin(s); return rc >= 1.5 ? a : Math.PI - a; }
  const lensAlpha = (v, ac) => { const k = 2 * v - 1; return ac + k * k * k * (k < 0 ? ac : Math.PI - ac); };
  const lensV = (alpha, ac) => { const d = alpha - ac, k = Math.cbrt(d / (d < 0 ? ac : Math.PI - ac)); return (k + 1) / 2; };
  function lensTable(rc, rows, cols, out) {
    const u = out && out.u.length === rows * cols ? out.u : new Float32Array(rows * cols), esc = out && out.esc.length === rows ? out.esc : new Float32Array(rows);
    const ac = lensRows(rc), h = PHI_END / (cols - 1), u0 = 1 / rc, f = (v) => -v + 1.5 * v * v;
    for (let i = 0; i < rows; i++) {
      const al = Math.min(Math.PI - 1e-4, Math.max(1e-4, lensAlpha(i / (rows - 1), ac)));
      let y = u0, p = u0 * Math.sqrt(Math.max(0, 1 - u0)) / Math.tan(al), state = 0, at = 0, slope = 0;
      u[i * cols] = u0; esc[i] = -1;
      for (let j = 1; j < cols; j++) {
        const phi = j * h;
        if (!state) {
          const n = Math.max(1, Math.min(24, Math.ceil(Math.abs(p) * h * 12))), q = h / n;
          for (let s = 0; s < n && !state; s++) {
            const y0 = y, k1y = p, k1p = f(y), k2y = p + q / 2 * k1p, k2p = f(y + q / 2 * k1y), k3y = p + q / 2 * k2p, k3p = f(y + q / 2 * k2y), k4y = p + q * k3p, k4p = f(y + q * k3y);
            y += q / 6 * (k1y + 2 * k2y + 2 * k3y + k4y); p += q / 6 * (k1p + 2 * k2p + 2 * k3p + k4p);
            const here = phi - h + (s + 1) * q;
            if (y >= 1) { state = 1; at = here - q * (y - 1) / (y - y0); }
            else if (y <= 0) { state = 2; at = here - q * y / (y - y0); slope = Math.min(-1e-3, (y - y0) / q); esc[i] = at; }
          }
        }
        u[i * cols + j] = !state ? y : state === 1 ? 1 + (phi - at) : slope * (phi - at);
      }
      if (!state) esc[i] = PHI_END;
    }
    return { rc, ac, rows, cols, u, esc };
  }
  /* the angle from the hole at which the eye sees a point at radius r and angle dphi round the hole from the eye
     (dphi over pi: the second, faint image on the other side) */
  function lensFind(t, r, dphi) {
    const { u, rows, cols } = t, x = Math.min(cols - 1.001, Math.max(0, dphi / PHI_END * (cols - 1))), j = Math.floor(x), f = x - j, want = 1 / r;
    const at = (i) => u[i * cols + j] * (1 - f) + u[i * cols + j + 1] * f;
    let a = 0, b = rows - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (at(m) > want) a = m; else b = m; }
    const ua = at(a), ub = at(b), k = Math.max(0, Math.min(1, (ua - want) / (ua - ub || 1)));
    return lensAlpha((a + k) / (rows - 1), t.ac);
  }

  /* wormhole: radius of the sphere at distance l along the tunnel; rho throat, a half length, M how gently it opens */
  function worm(l, rho, a, M) { const d = Math.abs(l) - a; if (d <= 0) return { r: rho, dr: 0 }; const x = 2 * d / (Math.PI * M); return { r: rho + M * (x * Math.atan(x) - 0.5 * Math.log(1 + x * x)), dr: Math.sign(l) * 2 / Math.PI * Math.atan(x) }; }
  function wormRay(l, cos, rho, a, M) { let w = worm(l, rho, a, M), p = cos, B = w.r * Math.sqrt(Math.max(0, 1 - cos * cos)), psi = 0; for (let i = 0; i < 6000 && Math.abs(l) < 60 * rho; i++) { const h = 0.01 * w.r, pm = p + h / 2 * B * B * w.dr / w.r ** 3, lm = l + h / 2 * p, m = worm(lm, rho, a, M); psi += h * B / m.r ** 2; p += h * B * B * m.dr / m.r ** 3; l += h * pm; w = worm(l, rho, a, M); } return { l, p, psi, B }; }
  /* ---- the wormhole's light map (SKY-251) ----
     The same Dneg metric with rho = 1 (eq. 5 of the paper). A ray keeps B (its angular momentum) and p^2 + B^2/r^2 = 1,
     so the angle it sweeps round the wormhole is a plain integral, psi = integral of B dl / (r sqrt(r^2 - B^2)). Lengths:
     x = distance outside a mouth, r(x) = 1 + flare(x). */
  const flare = (x, M) => { const y = 2 * x / (Math.PI * M); return M * (y * Math.atan(y) - 0.5 * Math.log1p(y * y)); };
  const flareSlope = (x, M) => 2 / Math.PI * Math.atan(2 * x / (Math.PI * M));
  const GL_X = [-0.9602898564975363, -0.7966664774136267, -0.5255324099163290, -0.1834346424956498, 0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363];
  const GL_W = [0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.3626837833783620, 0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
  function gauss(f, a, b, width) {
    const n = Math.max(1, Math.ceil((b - a) / width)), h = (b - a) / n / 2;
    let sum = 0;
    for (let k = 0; k < n; k++) { const mid = a + (2 * k + 1) * h; for (let i = 0; i < 8; i++) sum += GL_W[i] * f(mid + h * GL_X[i]) * h; }
    return sum;
  }
  /* where a ray with B = 1 + d > 1 turns back */
  function wormTurn(d, M) {
    let x = Math.max(Math.sqrt(Math.PI * M * d), d);
    for (let i = 0; i < 60; i++) { const s = (flare(x, M) - d) / Math.max(1e-12, flareSlope(x, M)); x -= s; if (Math.abs(s) < 1e-13 * x) break; }
    return x;
  }
  /* the angle swept between distance x1 outside a mouth and infinity by a ray with B = 1 + d; d > 0 turns at wormTurn(d),
     so x1 must not be below it. The singular ends are taken out by x = c sinh v (d < 0) and x = xt cosh v (d > 0). */
  function wormArc(x1, d, M) {
    const B = 1 + d;
    if (B <= 0) return 0;
    const f = (x) => { const g = flare(x, M), r = 1 + g; return B / (r * Math.sqrt(Math.max(1e-300, (g - d) * (r + B)))); };
    const far = 4000 * Math.max(1, M);
    let sum = 0, split;
    if (d > 0) {
      const xt = wormTurn(d, M);
      split = Math.max(4, 4 * M, 4 * xt);
      if (x1 < split) sum += gauss((v) => f(xt * Math.cosh(v)) * xt * Math.sinh(v), x1 > xt ? Math.acosh(x1 / xt) : 0, Math.acosh(split / xt), 1.2);
    } else {
      const c = Math.max(1e-9, Math.sqrt(-Math.PI * M * d));
      split = Math.max(4, 4 * M);
      if (x1 < split) sum += gauss((v) => f(c * Math.sinh(v)) * c * Math.cosh(v), Math.asinh(x1 / c), Math.asinh(split / c), 1.2);
    }
    const from = Math.max(x1, split);
    if (from < far) sum += gauss((w) => { const x = Math.exp(w); return f(x) * x; }, Math.log(from), Math.log(far), 1.4);
    return sum + Math.asin(Math.min(1, B / (1 + flare(Math.max(far, x1), M))));
  }
  /* The camera sits at l (throat: |l| <= a). Angles alpha are counted from the direction of growing l. Rays with alpha below
     the rim end on the sky at l = +infinity (branch 0), the others at -infinity (branch 1). */
  function wormRim(l, a, M) {
    if (Math.abs(l) <= a) return Math.PI / 2;
    const s = Math.asin(1 / (1 + flare(Math.abs(l) - a, M)));
    return l > 0 ? Math.PI - s : s;
  }
  /* psi of the ray that leaves at `off` radians from the rim, into branch 0 or 1 */
  function wormSweep(l, a, M, branch, off) {
    if (Math.abs(l) <= a) {
      const d = -2 * Math.sin(off / 2) ** 2, dist = branch ? a + l : a - l;
      return dist * (1 + d) / Math.max(1e-12, Math.sin(off)) + wormArc(0, d, M);
    }
    if (l < 0) { l = -l; branch = 1 - branch; }   // mirror image
    const xc = l - a, rc = 1 + flare(xc, M), a0 = Math.asin(1 / rc);
    if (branch) { // through the throat
      const d = -2 * rc * Math.cos(a0 - off / 2) * Math.sin(off / 2), B = 1 + d;
      if (B <= 0) return 0;
      return 2 * wormArc(0, d, M) - wormArc(xc, d, M) + 2 * a * B / Math.sqrt(Math.max(1e-300, -d * (2 + d)));
    }
    const d = 2 * rc * Math.cos(a0 + off / 2) * Math.sin(off / 2), alpha = Math.PI - a0 - off;
    if (alpha <= Math.PI / 2 || d <= 0) return wormArc(xc, Math.max(d, -1), M);
    const xt = wormTurn(d, M);
    return 2 * wormArc(xt, d, M) - wormArc(Math.max(xc, xt), d, M);
  }
  /* The map for one camera place: psi against the angle from the rim, on both sides, crowded logarithmically at the rim
     where the sky is wound round and round. Row 0: alpha = rim - off; row 1: alpha = rim + off.
     off(u) = EPS expm1(u K), u = i/(n-1), K = ln(1 + span/EPS). */
  const WORM_EPS = 1e-6, WORM_MOST = 2000;
  function wormMap(l, a, M, n, out) {
    out = out || new Float32Array(n * 2);
    const rim = wormRim(l, a, M), span = [rim, Math.PI - rim], K = span.map((s) => Math.log1p(s / WORM_EPS));
    for (let b = 0; b < 2; b++) {
      let last = WORM_MOST;
      for (let i = 0; i < n; i++) {
        const off = WORM_EPS * Math.expm1(Math.max(i, 0.25) / (n - 1) * K[b]);
        const psi = span[b] < 1e-9 ? 0 : wormSweep(l, a, M, b, Math.min(off, span[b]));
        last = out[b * n + i] = Math.max(0, Math.min(last, psi)); // the sweep only falls away from the rim
      }
    }
    return { rim, K, n, table: out };
  }
  /* psi at any angle alpha, read from the map the way the shader reads it */
  function wormLook(map, alpha) {
    const b = alpha > map.rim ? 1 : 0, off = Math.abs(alpha - map.rim);
    const u = Math.min(1, Math.log1p(off / WORM_EPS) / map.K[b]) * (map.n - 1), i = Math.min(map.n - 2, Math.floor(u)), f = u - i;
    return { branch: b, psi: map.table[b * map.n + i] * (1 - f) + map.table[b * map.n + i + 1] * f };
  }
  /* the other way round, for drawing stars as points: the angle alpha that reaches sweep psi, psi = 0 .. top */
  function wormBack(map, m, top, out) {
    out = out || new Float32Array(m * 2);
    const n = map.n, t = map.table;
    for (let b = 0; b < 2; b++) {
      let i = n - 2;
      for (let k = 0; k < m; k++) {
        const psi = k / (m - 1) * top;
        while (i > 0 && t[b * n + i] < psi) i--;
        const hi = t[b * n + i], lo = t[b * n + i + 1], f = hi > lo ? Math.min(1, Math.max(0, (hi - psi) / (hi - lo))) : 0;
        const off = WORM_EPS * Math.expm1((i + f) / (n - 1) * map.K[b]);
        out[b * m + k] = map.rim + (b ? off : -off);
      }
    }
    return out;
  }
  /* height of the embedding diagram above the throat's middle, z(l) with dz/dl = sqrt(1 - (dr/dl)^2) (eq. 6) */
  function wormHeight(l, a, M) {
    const x = Math.abs(l) - a;
    if (x <= 0) return l;
    const rise = (v) => { const s = flareSlope(v, M); return Math.sqrt(Math.max(0, 1 - s * s)); };
    return Math.sign(l) * (a + gauss(rise, 0, x, Math.max(0.25, M / 2)));
  }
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
    tide, rocheBody, SUN_R, tidalBody, tdeSpread, massStripped, dmde, X_MAX, fallbackRate, parabolaGR, kepler, parcel, selfCrossing,
    PHI_END, lensRows, lensAlpha, lensV, lensTable, lensFind, worm, wormRay, wormEmbed, flare, flareSlope, wormRim, wormSweep, wormMap, wormLook, wormBack, wormHeight, WORM_EPS, wormExoticDensity, dysonHarvest, gamma, trip, seen, doppler,
    speedFromControl, COSMIC_LAYERS, cosmicMilestone,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api; root.LabPhysics = api;
})(typeof window !== "undefined" ? window : globalThis);

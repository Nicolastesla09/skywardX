/* SKY-174: the Milky Way and Andromeda. Two galaxies fall together under gravity: each is a dark halo plus a heavy middle, slowed down where the
   halos overlap (dynamical friction), and thousands of stars move in their joint pull. Start: 770 kpc apart, closing at 110 km/s, 17 km/s sideways
   (van der Marel et al. 2012). This is ONE possible future: Sawala et al. 2025 find about a 50% chance of a merger within 10 billion years.
   Units: kpc, km/s, solar masses, billion years. */
(function (root) {
  "use strict";
  const G = 4.30091e-6, KMS = 1.022712;   // kpc (km/s)² / M☉; 1 km/s = 1.0227 kpc per billion years
  const MW = { M: 1.35e12, a: 38, m: 8e10, b: 3.2, R: 16 }, AN = { M: 1.6e12, a: 42, m: 1.25e11, b: 3.8, R: 22 };
  const FR = 1.6;   // strength of the friction, set so that the merger ends near the published 5.9 billion years
  const pull = (g, r) => G * (g.M / ((r + g.a) * (r + g.a) * r) + g.m / Math.pow(r * r + g.b * g.b, 1.5));   // acceleration / r
  const inside = (g, r) => g.M * r * r / ((r + g.a) * (r + g.a)) + g.m;
  const dens = (g, r) => g.M * g.a / (2 * Math.PI * r * Math.pow(r + g.a, 3)), vc = (g, r) => r * Math.sqrt(pull(g, r));
  /* path of the two centres: rows of [t, xyz of the Milky Way, xyz of Andromeda], every dt billion years */
  function path(T1, dt) {
    const sub = 16, h = dt / sub, mu = 1 / (MW.M + AN.M), x = [-770, 0, 0], v = [110, 17, 0], out = [], acc = (x, v) => { const r = Math.hypot(...x), s = Math.hypot(...v), soft = Math.sqrt(r * r + 20), k = G * (inside(MW, soft) + inside(AN, soft)) / (soft * soft * soft), q = Math.max(r, 6), rho = (dens(MW, q) + dens(AN, q)) * 0.5, m = Math.min(MW.M, inside(MW, Math.max(r, 12))) + 1e10, X = s / 190, e = X * X * X / (1 + X * X * X), f = 4 * Math.PI * G * G * m * rho * FR * e / Math.max(s * s * s, 1e3); return x.map((c, i) => -k * c - f * v[i]); };
    for (let i = 0; i * dt <= T1 + 1e-9; i++) { const r = x, w = AN.M * mu, u = MW.M * mu; out.push([i * dt, r[0] * w, r[1] * w, r[2] * w, -r[0] * u, -r[1] * u, -r[2] * u, Math.hypot(...r)]); for (let j = 0; j < sub; j++) { let a = acc(x, v); for (let c = 0; c < 3; c++) { v[c] += a[c] * h / 2 * KMS; x[c] += v[c] * h * KMS; } a = acc(x, v); for (let c = 0; c < 3; c++) v[c] += a[c] * h / 2 * KMS; } }
    return out;
  }
  /* stars of one galaxy: [x, y, z] in its own disc and the kind: 0 old middle, 1 disc, 2 young, 3 glowing gas */
  function seedDisc(g, n, rnd, far) {
    const o = []; for (let i = 0; i < n; i++) {
      const u = rnd(), gas = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.28319 * rnd());
      if (u < 0.17) { const r = 0.25 + 2.6 * Math.pow(rnd(), 1.5) * (far ? 1.35 : 1), c = rnd() * 2 - 1, a = rnd() * 6.28319, q = Math.sqrt(1 - c * c), bar = far ? 1 : 1.55; o.push([r * q * Math.cos(a) * bar, r * q * Math.sin(a) * 0.85, r * c * 0.6, 0]); continue; }
      let r; do r = -(far ? 5.4 : 3.6) * Math.log(1 - rnd()); while (r > g.R || r < 1.2); if (far && u > 0.80) r = 10.5 + gas() * 1.1; const arms = far ? 2 : 4, young = u > 0.60, wind = far ? 3.2 : 2.9, tight = young ? 0.16 : 0.42, a = Math.floor(rnd() * arms) * 6.28319 / arms + wind * Math.log(r / 2.5) + gas() * tight; o.push([r * Math.cos(a), r * Math.sin(a), gas() * (young ? 0.09 : 0.24) * (1 + r * 0.03), u > 0.955 ? 3 : young ? 2 : 1]);
    } return o;
  }
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* the way the two discs lean, as seen from the plane of their fall */
  const AXES = [[0.25, 0.80, 0.54], [-0.52, 0.62, -0.58]].map((n) => { n = norm(n); const x = norm(cross([0, 0, 1], n)); return [x, cross(n, x), n]; });
  /* moves every star from T0 to T1 and keeps a picture of all places every DT; put(frame, i, x, y, z) stores them */
  function run(n, T0, T1, DT, put, rnd) {
    const sub = 8, h = DT / sub, C = path(T1 + 0.05, h), k0 = Math.round(T0 / h), half = Math.floor(n * 0.46), S = seedDisc(MW, half, rnd).concat(seedDisc(AN, n - half, rnd, true)), X = new Float32Array(n * 3), V = new Float32Array(n * 3), kind = new Uint8Array(n), who = new Uint8Array(n), c0 = C[k0], c1 = C[k0 + 1]; let sun = 0, best = 1e9;
    for (let i = 0; i < n; i++) { const w = i < half ? 0 : 1, g = w ? AN : MW, A = AXES[w], s = S[i], r = Math.hypot(s[0], s[1], s[2]), R = Math.hypot(s[0], s[1]) + 1e-6, v = r * Math.sqrt(pull(g, r)); kind[i] = s[3]; who[i] = w; let e = [-s[1] / R, s[0] / R, 0]; if (s[3] === 0) { const t = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]); e = norm(cross(norm(s.slice(0, 3)), t)); }
      for (let c = 0; c < 3; c++) { X[i * 3 + c] = c0[1 + w * 3 + c] + s[0] * A[0][c] + s[1] * A[1][c] + s[2] * A[2][c]; V[i * 3 + c] = (e[0] * A[0][c] + e[1] * A[1][c] + e[2] * A[2][c]) * v + (c1[1 + w * 3 + c] - c0[1 + w * 3 + c]) / h / KMS; } const q = [c0[4] - X[i * 3], c0[5] - X[i * 3 + 1], c0[6] - X[i * 3 + 2]], m = [c0[1] - X[i * 3], c0[2] - X[i * 3 + 1], c0[3] - X[i * 3 + 2]], d = Math.abs(R - 8.2) + (s[3] === 1 ? 0 : 9) + 6 * Math.abs((q[0] * m[0] + q[1] * m[1] + q[2] * m[2]) / Math.hypot(...q) / Math.hypot(...m) - 0.62);   // a place from which both the middle and Andromeda stand in one view
      if (!w && d < best) { best = d; sun = i; } }
    const frames = Math.round((T1 - T0) / DT) + 1, kick = (c, dt) => { const [ax, ay, az, bx, by, bz] = [c[1], c[2], c[3], c[4], c[5], c[6]], q = dt * KMS, m1 = G * MW.M, m2 = G * MW.m, b2 = MW.b * MW.b, n1 = G * AN.M, n2 = G * AN.m, d2 = AN.b * AN.b; for (let i = 0; i < n * 3; i += 3) { const x = X[i], y = X[i + 1], z = X[i + 2], dx = ax - x, dy = ay - y, dz = az - z, ex = bx - x, ey = by - y, ez = bz - z, r2 = dx * dx + dy * dy + dz * dz + 0.02, s2 = ex * ex + ey * ey + ez * ez + 0.02, r = Math.sqrt(r2), s = Math.sqrt(s2), p2 = r2 + b2, q2 = s2 + d2, f = q * (m1 / ((r + MW.a) * (r + MW.a) * r) + m2 / (p2 * Math.sqrt(p2))), g = q * (n1 / ((s + AN.a) * (s + AN.a) * s) + n2 / (q2 * Math.sqrt(q2))); V[i] += dx * f + ex * g; V[i + 1] += dy * f + ey * g; V[i + 2] += dz * f + ez * g; } }, q = h * KMS;
    for (let f = 0; f < frames; f++) { for (let i = 0; i < n; i++) put(f, i, X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); if (f === frames - 1) break; for (let j = 0; j < sub; j++) { const k = k0 + f * sub + j; kick(C[k], h / 2); for (let i = 0; i < n * 3; i++) X[i] += V[i] * q; kick(C[k + 1], h / 2); } }
    return { path: C, h, frames, kind, who, sun };
  }
  const api = { G, KMS, MW, AN, pull, vc, path, run, AXES }; if (typeof module !== "undefined" && module.exports) module.exports = api; if (!root.FilmKit) return;

  const T = root.THREE, K = root.FilmKit, { ease, key } = K, L = (vi, en) => ({ vi, en }), T0 = 3.4, T1 = 8;
  /* film second -> billion years from now */
  const WHEN = [[0, 0], [12, 0], [26, 2.7], [26.5, 2.75], [40, 3.56], [53, 3.98], [66, 4.75], [78, 5.36], [90, 5.72], [102, 6.15], [126, 8]], when = (t) => { for (let i = 1; i < WHEN.length; i++) if (t <= WHEN[i][0]) { const a = WHEN[i - 1], b = WHEN[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return 8; };
  const CH = [
    [0, L("Nhà của mình", "Our home"), L("Ngân Hà rộng khoảng 100.000 năm ánh sáng, có vài trăm tỷ ngôi sao. Mặt Trời nằm cách tâm khoảng 26.000 năm ánh sáng.", "The Milky Way is about 100,000 light-years wide and holds a few hundred billion stars. The Sun sits about 26,000 light-years from its centre."), "obs"],
    [12, L("Andromeda đang tới", "Andromeda is coming"), L("Andromeda ở cách 2,5 triệu năm ánh sáng và lao về phía ta khoảng 110 km mỗi giây.", "Andromeda is 2.5 million light-years away and rushes towards us at about 110 km every second."), "obs"],
    [26.5, L("Bầu trời nhìn từ Mặt Trời", "The sky seen from the Sun's place"), L("Andromeda lớn dần trên bầu trời đêm, bên cạnh dải Ngân Hà. Lúc này Trái Đất có lẽ đã khô cằn vì Mặt Trời nóng lên.", "Andromeda grows in the night sky beside the band of the Milky Way. By now the Earth is probably dry, because the Sun has grown hotter."), "mod"],
    [40, L("Lướt qua nhau lần đầu", "The first pass"), L("Các ngôi sao gần như không đâm vào nhau vì khoảng cách giữa chúng quá lớn. Lực hấp dẫn kéo sao thành những dải đuôi dài.", "Stars almost never hit each other, because the space between them is so large. Gravity pulls them out into long tails."), "mod"],
    [55, L("Bị kéo quay lại", "Pulled back"), L("Quầng vật chất tối làm hai thiên hà chậm lại. Chúng tách ra, dừng, rồi rơi trở vào nhau.", "The halos of dark matter slow both galaxies down. They move apart, stop, and fall back together."), "mod"],
    [77, L("Hợp nhất", "The merger"), L("Khí bị ép lại, sao mới bùng lên. Hai hố đen khổng lồ ở hai tâm chìm dần vào nhau.", "Gas is squeezed and new stars flare up. The two giant black holes at the centres sink towards each other."), "mod"],
    [101, L("Một thiên hà mới", "One new galaxy"), L("Kết quả là một thiên hà hình elip lớn, có người gọi là Milkomeda. Mặt Trời nhiều khả năng vẫn còn, nhưng ở xa tâm hơn bây giờ.", "The result is one large elliptical galaxy that some call Milkomeda. The Sun will probably survive, but farther from the centre than today."), "mod"],
    [115, L("Có chắc sẽ xảy ra không?", "Is this certain?"), L("Chưa chắc. Nghiên cứu năm 2025 ước tính khả năng hai thiên hà hợp nhất trong 10 tỷ năm tới là khoảng 50%. Phim này chiếu một trong các kịch bản.", "No. A 2025 study puts the chance of a merger within the next 10 billion years at about 50%. This film shows one of the possible futures."), "hyp"],
  ];
  root.FilmCollide = Object.assign(api, {
    id: "collide", dur: 126, name: L("Ngân Hà va vào Andromeda", "The Milky Way meets Andromeda"), sub: L("Một kịch bản cho 8 tỷ năm tới", "One possible future, over the next 8 billion years"), chapters: CH, booms: [[48.4, 0.7], [77.5, 0.8], [88, 1]], mood: (t) => ({ bright: 0.25 + 0.5 * ease(36, 42, t) * (1 - 0.6 * ease(96, 112, t)), air: 0.1 + 0.3 * ease(74, 88, t) * (1 - ease(96, 110, t)), key: t < 40 ? 1 : t < 77 ? 0.8909 : t < 101 ? 0.7937 : 1 }),
    clock(t, lang) { const g = when(t), v = (Math.round(g * 100) / 100).toLocaleString(lang === "en" ? "en-US" : "vi-VN", { minimumFractionDigits: 2 }); return g < 0.01 ? (lang === "en" ? "Today" : "Hôm nay") : lang === "en" ? v + " billion years from now" : v + " tỷ năm nữa"; },
    line(t, lang) { const s = this.set; if (!s) return ""; const d = s.gap(when(t)) * 3261.56, n = Math.round(d / (d > 1e5 ? 1e4 : 1e3)) * (d > 1e5 ? 1e4 : 1e3); return when(t) > 5.95 ? "" : (lang === "en" ? "Distance between the centres: " : "Khoảng cách giữa hai tâm: ") + n.toLocaleString(lang === "en" ? "en-US" : "vi-VN") + (lang === "en" ? " light-years" : " năm ánh sáng"); },
    async build(low) {
      const X = root.FilmCollideFx, side = low ? 88 : 128, n = side * side, DT = low ? 0.025 : 0.02, copies = low ? 3 : 5, half = T.DataUtils.toHalfFloat, frames = Math.round((T1 - T0) / DT) + 1, px = new Uint16Array(n * frames * 4);
      const all = new Float32Array(frames * n * 3), R = run(n, T0, T1, DT, (f, i, x, y, z) => { const o = (f * n + i) * 4; px[o] = half(K.clamp(x, -6e4, 6e4)); px[o + 1] = half(K.clamp(y, -6e4, 6e4)); px[o + 2] = half(K.clamp(z, -6e4, 6e4)); const q = (f * n + i) * 3; all[q] = x; all[q + 1] = y; all[q + 2] = z; }, K.rng(20));
      const C_ = (g) => { const x = Math.min(g / R.h, R.path.length - 1.001), i = Math.floor(x), f = x - i; return [1, 2, 3].map((j) => R.path[i][j] + (R.path[i + 1][j] - R.path[i][j]) * f); };
      /* how crowded each star's surroundings are (stars within about a cell of 3 kpc), kept beside its place */
      { const M = 1 << 17, grid = new Float32Array(M), H = (i, j, k) => (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) & (M - 1), cellSize = 3;
        for (let f = 0; f < frames; f++) { grid.fill(0); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const q = (f * n + i) * 3, x = all[q] / cellSize, y = all[q + 1] / cellSize, z = all[q + 2] / cellSize, X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z), fx = x - X0, fy = y - Y0, fz = z - Z0; let sum = 0;
          for (let c = 0; c < 8; c++) { const a = c & 1, b = (c >> 1) & 1, d = c >> 2, w = (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (d ? fz : 1 - fz), at = H(X0 + a, Y0 + b, Z0 + d); if (pass) sum += grid[at] * w; else grid[at] += w; }
          if (pass) px[(f * n + i) * 4 + 3] = half(Math.min(sum * 2, 2000)); } } }
      /* the way the camera of the elliptical galaxy chapter looks from */
      const lastView = (t) => { const x = (t - 101) / 14; return new T.Vector3(Math.sin(0.1 + 0.55 * x), 0.30 - 0.1 * x, Math.cos(0.1 + 0.55 * x)).normalize(); };
      const sunAt = new Float32Array(frames * 3); for (let f = 0; f < frames; f++) for (let c = 0; c < 3; c++) sunAt[f * 3 + c] = all[(f * n + R.sun) * 3 + c];
      const tex = new T.DataArrayTexture(px, side, side, frames); tex.format = T.RGBAFormat; tex.type = T.HalfFloatType; tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true; const kd = new Uint8Array(n * 4); for (let i = 0; i < n; i++) kd.set([R.kind[i], R.who[i], 0, 255], i * 4); const kt = new T.DataTexture(kd, side, side); kt.minFilter = kt.magFilter = T.NearestFilter; kt.needsUpdate = true;
      const u = { uP: { value: tex }, uKind: { value: kt }, uF: { value: 0 }, uTurn: { value: new T.Vector2() }, uC0: { value: [new T.Vector3(), new T.Vector3()] }, uC: { value: [new T.Vector3(), new T.Vector3()] }, uAx: { value: AXES.map((a) => new T.Vector3(...a[2])) }, uBurst: { value: 0 }, uOld: { value: 0 }, uPx: { value: 800 }, uGain: { value: 1 }, uMaxS: { value: 90 }, uDisc: { value: 1 }, uSmooth: { value: 0 }, uAsp: { value: 1 }, uBodyOn: { value: 0 } };

      /* ---- the scene: back to front ---- */
      const back = new T.Scene(), front = new T.Scene(), sky = K.stars(low ? 1400 : 2600, 5); back.add(sky);
      const deep = X.deepField(); back.add(deep.m);
      const sunMark = X.marker(); back.add(sunMark.m);
      const add = (o, order, scene) => { o.m.renderOrder = order; (scene || back).add(o.m); return o; };
      const halo = [0, 1].map(() => add(X.soft("halo", [0.20, 0.17, 0.52], 0.2), 0));
      const discs = [add(X.disc(0, AXES[0]), 1), add(X.disc(1, AXES[1]), 1)], tails = [add(X.tail(AXES[0], 2.4), 1), add(X.tail(AXES[1], 0.6), 1)];
      const bulge = [add(X.soft("bulge", [1.25, 0.74, 0.36]), 2), add(X.soft("bulge", [1.20, 0.80, 0.46]), 2)];
      const ell = add(X.elliptical(), 2);
      const grains = X.stars({ n, side, frames, copies, u, kind: R.kind }); for (const p of grains) back.add(p);
      const core = add(X.burstCore(), 7);
      const comp = [add(X.soft("irr", [0.50, 0.62, 1.05], 0.13), 8), add(X.soft("irr", [0.46, 0.56, 0.95], 0.71), 8), add(X.soft("ell", [1.0, 0.78, 0.52]), 8), add(X.soft("ell", [0.66, 0.53, 0.40]), 8)];   // the two Clouds of Magellan, M32, M110
      const glob = X.clusters(14, low ? 40 : 70); back.add(glob.m);
      const skyShot = X.sky(low), holeShot = X.holes(), twoShot = X.futures();

      const S = { back, front, gas: null /* set below */, labels: [], expo: 1, bloom: 0.06, fade: 1 }, cen = [new T.Vector3(), new T.Vector3()], mid = new T.Vector3(), C = R.path, here = new T.Vector3(), quat = new T.Quaternion(), m4 = new T.Matrix4();
      const V = () => new T.Vector3(), N = AXES.map((a) => new T.Vector3(...a[2])), UP = new T.Vector3(0, 1, 0);
      const row = (g) => { const x = Math.min(g / R.h, C.length - 1.001), i = Math.floor(x), f = x - i; return C[i].map((v, j) => v + (C[i + 1][j] - v) * f); }; S.gap = (g) => row(g)[7]; const r0 = row(T0); u.uC0.value[0].set(r0[1], r0[2], r0[3]); u.uC0.value[1].set(r0[4], r0[5], r0[6]); S.sim = R;
      const homeAt = (g, o) => { if (g < T0) { o.set(sunAt[0], sunAt[1], sunAt[2]).sub(u.uC0.value[0]).applyAxisAngle(u.uAx.value[0], u.uTurn.value.x).add(cen[0]); } else { const x = Math.min((g - T0) / DT, frames - 1.001), i = Math.floor(x), f = x - i; o.set(...[0, 1, 2].map((c) => sunAt[i * 3 + c] * (1 - f) + sunAt[i * 3 + 3 + c] * f)); } return o; };
      const dir = (x, y, z) => new T.Vector3(x, y, z).normalize();
      /* the camera stands dist away from subject, in direction from; the subject appears at (nx, ny) of the picture and the
         line "axis" of the world points at the angle "ang" on the screen */
      const f0 = V(), rt = V(), upv = V(), r1 = V(), u1 = V(), aimAt = V(), dv = V(), pos = V();
      function aim(view, cam, subject, from, dist, nx, ny, axis, ang, fov) {
        const th = Math.tan(fov * Math.PI / 360); f0.copy(from).negate().normalize(); rt.crossVectors(f0, UP).normalize(); upv.crossVectors(rt, f0);
        const roll = axis ? Math.atan2(axis.dot(upv), axis.dot(rt)) - ang : 0; r1.copy(rt).multiplyScalar(Math.cos(roll)).addScaledVector(upv, Math.sin(roll)); u1.copy(upv).multiplyScalar(Math.cos(roll)).addScaledVector(rt, -Math.sin(roll));
        pos.copy(subject).addScaledVector(from, dist); dv.copy(f0).addScaledVector(r1, -nx * th * cam.aspect).addScaledVector(u1, -ny * th).normalize(); aimAt.copy(pos).addScaledVector(dv, dist); dv.negate();
        view({ at: [aimAt.x, aimAt.y, aimAt.z], dist, yaw: Math.atan2(dv.x, dv.z), pitch: Math.asin(K.clamp(dv.y, -1, 1)), roll, fov, near: true, min: 0.5, max: 1e5, nearPlane: Math.max(0.05, dist * 0.004), far: 12000 });
      }
      /* distance from which a box of half width w and half height h (kpc) just fills the picture */
      const fit = (cam, fov, w, h) => { const th = Math.tan(fov * Math.PI / 360); return Math.max(w / (th * cam.aspect), h / th); };
      const marks = [V(), V(), V()], mark = (cam, i, nx, ny) => { const th = Math.tan(cam.fov * Math.PI / 360); return marks[i].set(nx * th * cam.aspect * 10, ny * th * 10, -10).applyMatrix4(cam.matrixWorld); };
      const over = (cam, i, p, dy) => { dv.copy(p).project(cam); return mark(cam, i, dv.x, dv.y + dy); };
      const CUT = 53.8;   // after it the run's bridge folds into a hard-edged fan: back to the painted galaxies
      const dip = (t) => [12, 26.5, 40, CUT, 63, 70, 77, 90.5, 101, 115].reduce((a, c) => Math.min(a, ease(0.03, 0.45, Math.abs(t - c))), 1);
      front.add(skyShot.scene, holeShot.scene, twoShot.scene);
      /* the first pass (40 to 53.8 s) follows the big run; if its sheets cannot be made the
         painted tails and the small run stay */
      let SH = null; try { SH = await X.sheets([MW, AN], G, KMS, low); for (const d of SH.discs) { d.m.renderOrder = 1.5; d.pts.renderOrder = 3; front.add(d.pts); } } catch (e) { console.warn("collide: " + e.message); }
      const rc = new Float64Array(6), N0 = N.map((v) => v.clone()), NB = X.RUN.axes.map((a) => new T.Vector3(...a[2]));
      if (SH) S.gas = SH.gas;
      /* the distance in the clock line: the big run's from the lake shot on, handed over to the small run before the merger */
      const gc = new Float64Array(6); S.gap = (g) => { const own = row(g)[7], k = g < 3.4 || !SH ? 0 : 1 - ease(4.8, 5.36, g); if (!k) return own; X.centres(g, gc); return K.mix(own, Math.hypot(gc[0] - gc[3], gc[1] - gc[4], gc[2] - gc[5]), k); };
      /* the lake shot's real sky and real mountains; if either does not arrive, the painted ones stay */
      const within = (p) => Promise.race([p, new Promise((ok) => setTimeout(ok, 6000))]);
      if (K.map) { const m = K.map("sky_mw", { linear: true, sizes: ["2k", "4k"] }); skyShot.u.uSkyMap.value = m; await within(m.userData.ready.then(() => { skyShot.u.uMWOn.value = 1; })); }
      await within(new Promise((ok) => new T.TextureLoader().load("./assets/films/data/hd/collide-lake.webp", (m) => { m.wrapS = T.RepeatWrapping; m.generateMipmaps = false; m.minFilter = T.LinearFilter; skyShot.u.uLake.value = m; skyShot.u.uLakeOn.value = 1; ok(); }, undefined, () => ok())));
      /* close on one galaxy with the other beyond it: the camera stands d from "near", and "far" shows at the angle psi from
         it on the screen, in the screen direction ang */
      const toFar = V(), sideQ = V(), fromN = V();
      function beyond(view, cam, near, far, d, psi, q, nx, ny, ang, fov) {
        toFar.subVectors(far, near); const span = toFar.length(); toFar.normalize(); sideQ.copy(q).addScaledVector(toFar, -toFar.dot(q)).normalize(); const phi = Math.min(1.25, psi + Math.asin(K.clamp(d * Math.sin(psi) / span, -1, 1)));
        fromN.copy(toFar).multiplyScalar(-Math.cos(phi)).addScaledVector(sideQ, Math.sin(phi)).normalize(); aim(view, cam, near, fromN, d, nx, ny, toFar, ang, fov);
      }
      /* the side to stand on so that the disc of galaxy w is seen well open, not edge on; turn swings the camera a little */
      const openQ = V();
      const faceOn = (w, near, far, turn) => { openQ.copy(N[w]); if (openQ.dot(toFar.subVectors(far, near)) > 0) openQ.negate(); openQ.x += turn * 0.6; return openQ.normalize(); };
      const cloudAt = [V(), V()];
      const clouds = (cam, port) => { const from = pos.clone().sub(cen[0]).normalize(), f = from.clone().negate(), rr = V().crossVectors(f, UP).normalize(), uu = V().crossVectors(rr, f), th = Math.tan(cam.fov * Math.PI / 360), d = pos.distanceTo(cen[0]);
        [[port ? 0.55 : 0.50, port ? 0.66 : -0.02, 1.35], [port ? 0.76 : 0.62, port ? 0.54 : -0.20, 1.55]].forEach((c, i) => cloudAt[i].copy(pos).addScaledVector(f, d * c[2]).addScaledVector(rr, c[0] * th * cam.aspect * d * c[2]).addScaledVector(uu, c[1] * th * d * c[2]).sub(cen[0])); };
      S.frame = (t, cam, view, s) => {
        const sec = s == null ? t : s, g = when(t), r = row(g); cen[0].set(r[1], r[2], r[3]); cen[1].set(r[4], r[5], r[6]);
        const run_ = !!SH && t >= 40 && t < CUT, ax = run_ ? X.RUN.axes : AXES; if (run_) { X.centres(g, rc); cen[0].set(rc[0], rc[1], rc[2]); cen[1].set(rc[3], rc[4], rc[5]); }
        for (let w = 0; w < 2; w++) { N[w].copy(run_ ? NB[w] : N0[w]); discs[w].u.uA.value.set(...ax[w][0]); discs[w].u.uB.value.set(...ax[w][1]); if (SH) SH.discs[w].m.visible = SH.discs[w].pts.visible = run_; }
        u.uC.value[0].copy(cen[0]); u.uC.value[1].copy(cen[1]); u.uF.value = g < T0 ? -1 : (g - T0) / DT;
        const shot = t < 12 ? 0 : t < 26.5 ? 1 : t < 40 ? 2 : t < CUT ? 3 : t < 77 ? 4 : t < 90.5 ? 5 : t < 101 ? 6 : t < 115 ? 7 : 8, port = cam.aspect < 1;
        const turn = run_ ? -(g - T0) * 1.3 : g < T0 ? (g - T0) * (shot === 2 ? 0.6 : 3.2) : (g - T0) * 1.3; u.uTurn.value.set(run_ ? turn : g < T0 ? turn - t * 0.006 * ease(30, 0, t) : 0, run_ ? turn : g < T0 ? (g - T0) * 2.6 : 0);   // the pattern turns slowly, or the discs would spin like wheels
        /* the painted discs are the bodies of the galaxies until the real merger begins; the stars show what is pulled out of them */
        const old = ease(5.75, 6.6, g), discK = 1 - ease(82.5, 87.5, t);
        u.uBodyOn.value = shot >= 3 ? 1 : 0; u.uOld.value = old; u.uDisc.value = discK; u.uSmooth.value = ease(3.7, 4.15, g) * (1 - old); u.uBurst.value = 0.75 * Math.exp(-(((g - 3.86) / 0.17) ** 2)) + Math.exp(-(((g - 5.55) / 0.24) ** 2));
        homeAt(g, here); if (run_) { const c_ = Math.cos(turn - 2.2) * 8.2, s_ = Math.sin(turn - 2.2) * 8.2; here.set(...[0, 1, 2].map((k) => ax[0][0][k] * c_ + ax[0][1][k] * s_)).add(cen[0]); } mid.copy(cen[0]).add(cen[1]).multiplyScalar(0.5); S.labels.length = 0; S.bloom = 0.06; S.expo = 1 - 0.3 * ease(87.4, 90.4, t); S.fade = ease(0, 0.9, t) * dip(t) * (1 - 0.7 * ease(125.3, 126, t));
        const space = shot !== 2 && shot !== 6 && shot !== 8; back.visible = space; skyShot.scene.visible = shot === 2; holeShot.scene.visible = shot === 6; twoShot.scene.visible = shot === 8;
        const sep = cen[0].distanceTo(cen[1]);

        if (shot === 0) {
          const x = t / 12, al = 0.15 + 0.42 * x, be = 0.90 - 0.14 * x + 0.008 * Math.sin(sec * 0.13), a = new T.Vector3(...AXES[0][0]), b = new T.Vector3(...AXES[0][1]);
          const from = N[0].clone().multiplyScalar(Math.cos(be)).addScaledVector(b, -Math.sin(be) * Math.cos(al - 0.2)).addScaledVector(a, Math.sin(be) * Math.sin(al - 0.2)), axis = V().crossVectors(N[0], from).normalize(); if (axis.dot(a) < 0) axis.negate();
          const d = (port ? fit(cam, 46, 14.2, 20) : fit(cam, 46, 24, 14.5)) * K.mix(1.14, 0.90, x);
          aim(view, cam, cen[0], from, d, 0, port ? 0.17 : 0.18, axis, port ? 1.06 : 0.10, 46);
          clouds(cam, port);
          S.labels.push([here, 0, L("Mặt Trời", "The Sun")]);
        } else if (shot === 1) {
          // a long lens from behind Andromeda: it fills the foreground and the Milky Way waits beyond it; the gap between them closes on the screen
          const x = (t - 12) / 14.5, e = ease(0.1, 1, x), fov = 20, th = Math.tan(fov * Math.PI / 360), d = (port ? 212 : fit(cam, fov, 28, 19)) * K.mix(1.0, 1.20, e) * K.mix(1.12, 1, ease(0, 0.3, x));
          const toMW = V().subVectors(cen[0], cen[1]), span = toMW.length(); toMW.normalize(); const q = V().set(0, 0.2, 0.98).addScaledVector(toMW, -toMW.dot(V().set(0, 0.2, 0.98))).normalize();
          const psi = Math.atan(th * (port ? 0.80 : 0.95)) * K.mix(1, 0.76, e), phi = Math.min(1.1, psi + Math.asin(K.clamp(d * Math.sin(psi) / span, -1, 1))), from = toMW.clone().multiplyScalar(-Math.cos(phi)).addScaledVector(q, Math.sin(phi)).normalize();
          const nx = port ? -0.06 : -0.34, ny = port ? -0.04 : -0.02;
          aim(view, cam, cen[1], from, d, nx, ny, toMW, port ? 1.36 : 0.42, fov);
          if (t > 13) S.labels.push([over(cam, 0, cen[0], port ? -0.13 : 0.07), 0, L("Ngân Hà", "Milky Way")], [over(cam, 1, cen[1], port ? 0.20 : 0.36), 0, L("Andromeda", "Andromeda")]);
        } else if (shot === 2) {
          const x = (t - 26.5) / 13.5, fov = K.mix(50, 31, ease(0, 1, x)), th = Math.tan(fov * (port ? 1.15 : 1) * Math.PI / 360), pitch = Math.atan(0.34 * th), elev = pitch + Math.atan((port ? 0.20 : 0.23) * th);
          // where the Sun is on its way round by then cannot be foretold: a place from which the middle of the Milky Way stands off to one side of Andromeda
          const am = V().subVectors(cen[1], cen[0]).normalize(), a0 = V().set(...AXES[0][0]), a1 = V().set(...AXES[0][1]), th0 = Math.atan2(am.dot(a1), am.dot(a0)) + Math.PI - 0.95; here.copy(cen[0]).addScaledVector(a0, 8.2 * Math.cos(th0)).addScaledVector(a1, 8.2 * Math.sin(th0));
          const to = V().subVectors(cen[1], here), vd = to.clone().normalize(), a = N[0].clone().addScaledVector(vd, -N[0].dot(vd)).normalize(), b = V().crossVectors(vd, a), psi = port ? 1.05 : 0.62, w = a.multiplyScalar(Math.cos(psi)).addScaledVector(b, Math.sin(psi));
          const up = vd.clone().multiplyScalar(Math.sin(elev)).addScaledVector(w, Math.cos(elev)), fw = vd.clone().addScaledVector(up, -vd.dot(up)).normalize(), right = V().crossVectors(fw, up);
          const U2 = skyShot.u; U2.uR.value.copy(right); U2.uU.value.copy(up); U2.uF.value.copy(fw); U2.uBand.value.copy(N[0]); U2.uHeart.value.subVectors(cen[0], here).normalize(); U2.uM.value.copy(to); U2.uMA.value.set(...AXES[1][0]); U2.uMB.value.set(...AXES[1][1]); U2.uMA.value.applyAxisAngle(N[1], u.uTurn.value.y); U2.uMB.value.applyAxisAngle(N[1], u.uTurn.value.y);
          m4.makeBasis(right, up, fw.clone().negate()); quat.setFromRotationMatrix(m4);
          view({ frame: quat, at: [here.x, here.y, here.z], yaw: (port ? 0.015 : 0.09) - x * (port ? 0.03 : 0.08), pitch, fov, nearPlane: 0.05, far: 9000 });
          U2.uAz.value = -0.078 + (port ? 0.11 : 0.36); U2.uFov.value = Math.tan(fov * Math.PI / 360) / Math.tan(25 * Math.PI / 180); U2.uNear.value = (port ? 2.1 : 1) / U2.uFov.value; U2.uS.value = sec; X.aimRay(U2, cam); S.labels.push([cen[1], 0, L("Andromeda", "Andromeda")]); S.bloom = 0.07; S.expo = 1.1;
        } else if (run_) {
          /* the first pass, whole: tails, bridge and both discs, from the side where they spread widest.
             half: how far from the middle the picture reaches, in kpc, along the line between the two galaxies */
          const turnBy = (t - 40) / 15, from = dir(0.36 - 0.13 * turnBy, -0.50 + 0.045 * turnBy, 0.80);
          const half = key([[40, 92], [45, 66], [48.4, 48], [52, 72], [55, 82]], t);
          const d = port ? fit(cam, 40, half * 0.56, half) : fit(cam, 40, half, half * 0.52), axis = V().subVectors(cen[0], cen[1]).normalize();
          aim(view, cam, mid, from, d, 0, port ? 0.14 : 0.12, axis, port ? 1.45 : 0.22, 40);
          if (t > 41 && t < 53) S.labels.push([here, 0, L("Mặt Trời", "The Sun")]);
        } else if (shot === 3) {
          const x = (t - 40) / 15, from = dir(0.30 - 0.45 * x, -0.20 - 0.10 * x, 0.93), axis = dir(-1, 0.75, 0);
          const hs = K.mix(sep, 80, 0.25) * 0.5, d = port ? fit(cam, 46, 24 + 0.1 * hs, hs + 27) : fit(cam, 46, hs + 34, 34);
          aim(view, cam, mid, from, d, 0, port ? 0.16 : 0.15, axis, port ? 1.20 : 0.16, 46);
          if (t > 41 && t < 53) S.labels.push([here, 0, L("Mặt Trời", "The Sun")]);
        } else if (shot === 4) {
          if (t < 63) {
            // low over the Milky Way, its tail in front, Andromeda beyond
            const x = (t - 55) / 8, fov = 40, th = Math.tan(fov * Math.PI / 360), d = (port ? 100 : fit(cam, fov, 46, 26)) * K.mix(1.08, 0.92, x);
            beyond(view, cam, cen[0], cen[1], d, Math.atan(th * (port ? 0.68 : 0.95)), faceOn(0, cen[0], cen[1], 0.25 - 0.5 * x), port ? -0.04 : -0.30, port ? 0.04 : 0.02, port ? 1.38 : 0.40, fov);
            if (t > 56) S.labels.push([over(cam, 0, cen[0], port ? -0.24 : -0.36), 0, L("Ngân Hà", "Milky Way")], [over(cam, 1, cen[1], 0.13), 0, L("Andromeda", "Andromeda")]);
          } else if (t < 70) {
            // both, with the bridge between them and the dark halos around
            const x = (t - 63) / 7, from = dir(0.05 + 0.2 * x, -0.48, 0.86), axis = dir(-0.45, 1, 0);
            let d = (port ? fit(cam, 46, 40, sep * 0.5 + 34) : fit(cam, 46, sep * 0.5 + 45, 44)) * K.mix(1.04, 0.95, x);
            if (!port) { // look along the line between them more, so that they stand closer together and larger
              toFar.subVectors(cen[0], cen[1]).normalize(); from.addScaledVector(toFar, -from.dot(toFar)).normalize().multiplyScalar(Math.cos(1.05)).addScaledVector(toFar, Math.sin(1.05)); d = 250 * K.mix(1.04, 0.95, x); }
            aim(view, cam, mid, from.normalize(), d, 0, 0.14, axis, port ? 1.42 : 0.20, port ? 46 : 18);
            if (t > 63.8) S.labels.push([over(cam, 0, cen[0], port ? -0.20 : -0.34), 0, L("Quầng vật chất tối (vẽ gợi ý)", "Halo of dark matter (suggested)")]);
          } else {
            // falling back: behind Andromeda as the Milky Way comes in again
            const x = (t - 70) / 7, fov = 40, th = Math.tan(fov * Math.PI / 360), d = (port ? 100 : fit(cam, fov, 46, 28)) * K.mix(1.0, 0.9, x);
            beyond(view, cam, cen[1], cen[0], d, Math.atan(th * (port ? 0.64 : 0.90)) * K.mix(1, 0.72, x), faceOn(1, cen[1], cen[0], -0.2 + 0.4 * x), port ? 0.0 : -0.24, port ? -0.02 : 0.0, port ? 1.45 : 0.36, fov);
            if (t > 71) S.labels.push([here, 0, L("Mặt Trời", "The Sun")]);
          }
        } else if (shot === 5) {
          const x = (t - 77) / 13.5, push = ease(87.4, 90.5, t), from = dir(0.36 - 0.5 * x, 0.24 - 0.12 * x, 0.9), axis = dir(-0.2, 1, 0);   // from where both discs are seen open
          const d = (port ? fit(cam, 46, key([[77, 36], [83, 33], [87.4, 26]], t), key([[77, 56], [83, 48], [87.4, 34]], t)) : fit(cam, 46, key([[77, 66], [83, 52], [87.4, 40]], t), key([[77, 40], [83, 35], [87.4, 27]], t))) * K.mix(1, 0.34, push * push);
          aim(view, cam, mid, from, d, 0, 0.15, axis, port ? 1.30 : 0.25, 46);
          S.white = 0;
        } else if (shot === 6) {
          const H = holeShot.u, x = (t - 90.5) / 10.5, xm = 0.80, left = Math.max(0, 1 - x / xm), a = 0.82 * Math.pow(left, 0.34), ph = 17 * (1 - Math.pow(left, 0.55)) + 2.0 * x + 0.5, tm = 90.5 + 10.5 * xm, one = t >= tm;
          view({ at: [0, 0, 0], dist: 10, yaw: 0, pitch: 0, fov: 45, near: true, nearPlane: 0.1, far: 100 });
          const ca = port ? Math.cos(1.05) : Math.cos(0.12), sa = port ? Math.sin(1.05) : Math.sin(0.12), ox = Math.cos(ph), oy = Math.sin(ph) * 0.36, px2 = ox * ca - oy * sa, py2 = ox * sa + oy * ca, big = 0.165, small = 0.082;
          if (!one) { H.uH1.value.set(-px2 * a * 0.24, -py2 * a * 0.24, big); H.uH2.value.set(px2 * a * 0.90, py2 * a * 0.90, small); } else { H.uH1.value.set(0, 0, big * (1.14 + 0.03 * Math.exp(-(t - tm) * 3) * Math.sin((t - tm) * 14))); H.uH2.value.set(0, 0, 0); }
          const zoom = Math.min(1.08, cam.aspect * 1.42) * K.mix(0.90, 1.14, x), my = 0.18;
          H.uAsp.value = cam.aspect; H.uZoom.value = zoom; H.uMid.value.set(0, my); H.uS.value = sec; H.uPhase.value = one ? ph * 2 + (t - tm) * 9 * Math.exp(-(t - tm)) : ph * 2;
          H.uWave.value = one ? Math.exp(-(t - tm) * 1.6) : K.clamp(0.10 + 0.75 * Math.pow(1 - left, 2.2), 0, 1); H.uRing.value = one ? (t - tm) * 1.15 : -1; H.uFlash.value = Math.exp(-(((t - tm) / 0.28) ** 2)) * 0.6;
          X.aimRay(H, cam); S.bloom = 0.012; S.expo = 0.82;
          const sx = (p) => [p.x * zoom / cam.aspect, p.y * zoom + my];
          if (!one && t < 96.5) { const p1 = sx(H.uH1.value), p2 = sx(H.uH2.value); S.labels.push([mark(cam, 0, p1[0], p1[1] - (port ? 0.22 : 0.27) * zoom), 0, L("Hố đen của Andromeda", "Andromeda's black hole")], [mark(cam, 1, p2[0], p2[1] + (port ? 0.10 : 0.20) * zoom), 0, L("Hố đen của Ngân Hà", "The Milky Way's black hole")]); }
          S.labels.push([mark(cam, 2, port ? 0 : -0.52, port ? 0.68 : 0.44), 0, L("Hai hố đen, vẽ phóng to", "The two black holes, drawn enlarged")]);
        } else if (shot === 7) {
          const x = (t - 101) / 14, from = lastView(t);
          const d = (port ? fit(cam, 46, 27, 36) : fit(cam, 46, 52, 30)) * K.mix(1.22, 0.92, x);
          aim(view, cam, mid, from, d, 0, 0.16, null, 0, 46);
          /* a place, not one star (a star swings through the middle again and again): about 22 kpc out, farther than today's 8 */
          dv.set(0, 1, 0).cross(from).normalize(); const a = (port ? 1.02 : 0.36) + 0.12 * x; sunMark.m.position.copy(mid).addScaledVector(dv, 22 * Math.cos(a)); dv.crossVectors(from, dv); sunMark.m.position.addScaledVector(dv, 22 * Math.sin(a));
          if (t > 102.5) S.labels.push([sunMark.m.position, 0, L("Mặt Trời có thể ở quãng này", "The Sun may end up out here")]);
        } else {
          const F = twoShot.u, x = (t - 115) / 11, z = 1 + 0.07 * x;
          view({ at: [0, 0, 0], dist: 10, yaw: 0, pitch: 0, fov: 45, near: true, nearPlane: 0.1, far: 100 });
          F.uAsp.value = cam.aspect; F.uGo.value = 0.12 + 0.88 * ease(0, 1, x);
          if (port) { F.uA.value.set(0, 0.46); F.uB.value.set(0, -0.13); F.uSA.value = 0.50 * z; F.uSB.value = 0.44 * z; } else { const a = cam.aspect; F.uA.value.set(-a * 0.46, 0.16); F.uB.value.set(a * 0.44, 0.16); F.uSA.value = Math.min(0.82, a * 0.36) * z; F.uSB.value = Math.min(0.80, a * 0.35) * z; }
          F.uS.value = sec; X.aimRay(F, cam);
          const A = F.uA.value, B = F.uB.value; S.labels.push([mark(cam, 0, A.x / cam.aspect, port ? 0.64 : 0.72), 0, L("Hợp nhất", "They merge")], [mark(cam, 1, B.x / cam.aspect, port ? 0.0 : 0.72), 0, L("Lướt qua rồi bay xa", "They pass and part")]);
        }
        const k = cam.__h / (2 * Math.tan(cam.fov * Math.PI / 360)); u.uPx.value = k; u.uMaxS.value = shot === 5 ? (low ? 36 : 64) * (1 - 0.5 * ease(87.4, 90, t)) : low ? 64 : 110; u.uGain.value = shot === 7 ? 0.62 : shot === 5 ? 1 - 0.72 * ease(86.8, 90, t) : 1; u.uAsp.value = cam.aspect; glob.u.uPx.value = k;
        if (space) {
          sky.material.uniforms.uK.value = 0.55; sky.material.uniforms.uPx.value = cam.__h / 700; const fw = dv.set(0, 0, -1).applyQuaternion(cam.quaternion), fr = cam.fov * Math.PI / 180; deep.u.uOff.value.set(Math.atan2(fw.x, -fw.z) / fr * 0.6, Math.asin(K.clamp(fw.y, -1, 1)) / fr * 0.6); deep.u.uAsp.value = cam.aspect; deep.u.uPxH.value = cam.__h; deep.u.uK.value = 1;
          sunMark.m.visible = shot === 7 && t > 102.5; sunMark.u.uPx.value = cam.__h / 640;
          for (let w = 0; w < 2; w++) {
            const D = discs[w]; D.u.uC.value.copy(cen[w]); D.u.uTurn.value = w ? u.uTurn.value.y : u.uTurn.value.x; D.u.uK.value = discK * 0.92; D.m.visible = discK > 0.001;
            D.u.uToward.value.subVectors(cen[1 - w], cen[w]).normalize(); D.u.uTide.value = 0.30 * ease(3.66, 3.9, g) * (1 - 0.55 * ease(4.0, 4.5, g)) + 0.22 * ease(5.1, 5.34, g); D.u.uTwo.value = 0.75 * ease(3.84, 4.2, g);
            const Q = tails[w]; Q.u.uC.value.copy(cen[w]); Q.u.uTurn.value = (g - 3.9) * 0.45; Q.u.uLen.value = 0.45 + 0.55 * ease(3.9, 4.55, g); Q.u.uK.value = (w ? 0.45 : 1) * ease(3.9, 4.3, g) * discK; Q.m.visible = !run_ && Q.u.uK.value > 0.001;
            const B = bulge[w]; B.m.position.copy(cen[w]); B.u.uR.value = 8 + w * 1.5; B.u.uK.value = (0.42 - 0.10 * discK) * (1 - old) * (shot === 5 ? 0.6 : 1);
            const H = halo[w]; H.m.position.copy(cen[w]); H.u.uR.value = 66 + w * 8; H.u.uK.value = 0.062 * ease(59.8, 61, t) * (1 - ease(68.5, 70, t)) * (t < 63 ? 0.7 : 1); H.m.visible = H.u.uK.value > 0.001;
            glob.u.uC.value[w].copy(cen[w]).lerp(mid, old);
          }
          for (const p of grains) p.visible = !run_;
          if (SH) SH.gas.on = run_;
          if (run_) SH.set(g, cen, [turn, turn], 0.92, cam.__h / (2 * Math.tan(cam.fov * Math.PI / 360)));
          ell.m.position.copy(mid); ell.u.uK.value = old * 1.15; ell.m.visible = old > 0.001;
          core.m.position.copy(mid); core.u.uS.value = sec; core.u.uR.value = 23; core.u.uK.value = ease(5.38, 5.58, g) * (1 - ease(5.78, 6.05, g)) * (shot === 5 ? 1 : 0.0) * ease(83, 87, t) * (1 - 0.55 * ease(87.6, 90.3, t)); core.m.visible = core.u.uK.value > 0.001;
          const small = 1 - ease(3.2, 3.6, g);
          for (let i = 0; i < 4; i++) {
            const c = comp[i], w = i < 2 ? 0 : 1;
            if (i < 2) { c.m.position.copy(cen[0]).add(cloudAt[i]); c.u.uR.value = i ? 4 : 6.5; c.u.uK.value = (i ? 0.34 : 0.46) * small * (shot === 0 ? 1 : 0); c.u.uAng.value = i ? 1.9 : 0.5; c.u.uQ.value = i ? 0.7 : 0.8; }
            else { const A = AXES[1], o = i === 2 ? [3.5, -8.5, 3] : [-10, 12.5, -3]; dv.set(0, 0, 0); for (let j = 0; j < 3; j++) dv.setComponent(j, A[0][j] * o[0] + A[1][j] * o[1] + A[2][j] * o[2]); dv.applyAxisAngle(N[w], u.uTurn.value.y); c.m.position.copy(cen[1]).add(dv); c.u.uR.value = i === 2 ? 3.6 : 7.5; c.u.uK.value = (i === 2 ? 1.0 : 0.62) * small; c.u.uQ.value = i === 2 ? 0.82 : 0.52; c.u.uAng.value = i === 2 ? 0.3 : -0.8; }
            c.m.visible = small > 0.001;
          }
          glob.u.uK.value = shot === 7 ? 1.5 : 0.9;
        }
      }; this.set = S; return S;
    },
  });
})(typeof window !== "undefined" ? window : globalThis);
